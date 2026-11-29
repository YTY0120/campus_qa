<script setup lang="ts">
import {requestId as newRequestIdValue} from '../requestId'
import {authFetch} from '../auth'
import {onMounted,ref,watch,nextTick} from 'vue'
import type {Campus} from '../api'
import {tickets as liveTickets} from '../ticketFeed'
import { attachPhoto, removePhoto, type RepairPhoto } from '../repairPhoto'
import RepairPhotoStatus from './RepairPhotoStatus.vue'
const props=defineProps<{token:string;campus:Campus;initialQuestion?:string;mode?:'create'|'tickets';sourceId?:string;accountId?:string;photo?:RepairPhoto}>()
export interface Ticket {id:string;location:string;state_label:string;description:string;attachments:{id:string;name:string;size:number}[];events:{seq:number;note:string;new_state:string}[]}
type RepairField = 'campus' | 'location' | 'description'
const fields:{key:RepairField;label:string}[] = [{key:'campus',label:'报修校区'},{key:'location',label:'具体地点'},{key:'description',label:'故障描述'}]
export interface Snapshot {session_id:string;draft_id:string;location_source?:string;changes?:Partial<Record<RepairField,string>>;confirmation_receipt?:{action_id:string;action:string;ticket_id:string};draft:{campus:string;location:string;description:string};pending:null|{id:string;action:string;ticket?:string;location?:string;campus?:string;note?:string;draft?:{campus:string;location:string;description:string}};messages:{role:string;text:string}[];tickets:Ticket[]}
const emit=defineEmits<{view:[value:{messages:{role:string;text:string}[];busy:boolean;phase:string;error:string;pending:boolean;confirmationId?:string;stage:string}]}>()
const data=ref<Snapshot|null>(null),input=ref(''),error=ref(''),busy=ref(false),phase=ref(''),sessions=ref<{id:string;title:string}[]>([]),picked=ref(''),lastRequest=ref<{question:string;request_id:string}|null>(null)
const storageKey=props.sourceId&&props.accountId?'repair-session:'+props.accountId+':'+props.sourceId:''
watch([data,busy,phase,error],()=>emit('view',{messages:data.value?.messages||[],busy:busy.value,phase:phase.value,error:error.value,pending:!!data.value?.pending,confirmationId:data.value?.pending?.id,stage:data.value?.pending?'等待确认':data.value?.tickets.length?'工单进度':'补充信息'}),{deep:true,immediate:true})
const log=ref<HTMLElement>()
watch(()=>data.value?.messages.length,async()=>{await nextTick();if(log.value)log.value.scrollTop=log.value.scrollHeight})
const actions:Record<string,string>={submit:'提交报修',cancel:'取消工单',reopen:'退回处理',close:'确认解决'}
async function api(path:string,body?:object){const r=await authFetch('/api/repair-agent'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+props.token},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(45000)});const d=await r.json();if(!r.ok)throw Error(d?.detail?.message||'办理请求失败，请重试。');return d}
async function run(fn:()=>Promise<void>,label:string){if(busy.value)return;busy.value=true;phase.value=label;error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'请求失败'}finally{busy.value=false;phase.value=''}}
async function list(){sessions.value=await api('/sessions')}
async function send(question=input.value){if(!question.trim())return;await run(async()=>{const plain=question.trim();const q=!data.value&&props.mode!=='tickets'&&props.initialQuestion&&plain!==props.initialQuestion ? props.initialQuestion+'\n补充：'+plain : plain;if(lastRequest.value?.question!==q)lastRequest.value={question:q,request_id:newRequestIdValue()};data.value=await api('/turn',{...lastRequest.value,campus:props.campus,session_id:data.value?.session_id});picked.value=data.value!.session_id;if(props.photo?.status==='pending'){if(!props.photo.draftId)props.photo.draftId=data.value!.draft_id;else if(props.photo.draftId!==data.value!.draft_id)removePhoto(props.photo)}if(storageKey)sessionStorage.setItem(storageKey,picked.value);input.value='';lastRequest.value=null;await list()},'正在核对身份并整理本轮信息…');return !error.value}
async function sendPhoto(ticketId:string) {
 const photo=props.photo
 if(!photo)return
 const updated=await attachPhoto(photo,ticketId)
 if(updated && data.value) data.value.tickets=data.value.tickets.map(t=>t.id===ticketId?updated:t)
}
async function confirm() {
 const before=data.value, action=before?.pending
 if(!before || !action)return
 await run(async()=>{
   const confirmed:Snapshot=await api('/sessions/'+before.session_id+'/confirm',{action_id:action.id})
   data.value=confirmed
   const receipt=confirmed.confirmation_receipt
   if(action.action==='submit' && receipt?.action_id===action.id && props.photo?.status==='pending' && props.photo.draftId===before.draft_id) {
     phase.value='工单已提交，正在上传照片…'
     await sendPhoto(receipt.ticket_id)
   }
 },'正在调用后勤接口，请等待返回结果…')
}
async function restore(){if(!picked.value){data.value=null;return}await run(async()=>{data.value=await api('/sessions/'+picked.value);lastRequest.value=null;input.value=''},'正在恢复本人的办理记录…')}
async function upload(t:Ticket,event:Event){const el=event.target as HTMLInputElement;const file=el.files?.[0];if(!file)return;if(file.size>5*1024*1024){error.value='单个附件不能超过5MB。';el.value='';return}await run(async()=>{const r=await authFetch('/api/logistics/tickets/'+encodeURIComponent(t.id)+'/attachments?name='+encodeURIComponent(file.name),{method:'POST',headers:{Authorization:'Bearer '+props.token},body:file});const d=await r.json();if(!r.ok)throw Error(d?.detail?.message||'附件上传失败');Object.assign(t,d)},'正在向后勤系统上传附件…');el.value=''}
async function download(id:string,name:string){await run(async()=>{const r=await authFetch('/api/logistics/attachments/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+props.token}});if(!r.ok)throw Error('附件不存在或无权下载。');const url=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},'正在获取附件…')}
onMounted(async()=>{await run(list,'正在读取办理记录…');if(!error.value){const saved=storageKey?sessionStorage.getItem(storageKey):null;if(saved&&sessions.value.some(s=>s.id===saved)){picked.value=saved;await restore()}else await send(props.mode==='tickets'?'查询我的工单':props.initialQuestion||'我想报修，请帮我整理信息')}})
defineExpose({send,isBusy:busy})
// Staff updates reach the rail without a manual refresh: overlay the live feed onto this snapshot.
watch(liveTickets,v=>{if(data.value?.tickets?.length&&v.length)data.value={...data.value,tickets:v as unknown as Ticket[]}})
</script>
<template>
<section class="repair-agent" aria-label="办理详情">
  <p v-if="busy" role="status" class="task-status">{{phase}}</p>
  <div v-if="error" class="task-error" role="alert"><p>{{error}}</p><button v-if="!data" :disabled="busy" @click="send(lastRequest?.question||props.initialQuestion||'我想报修')">重新整理信息</button></div>
  <section v-if="data?.pending" class="task-confirm" aria-labelledby="confirm-title"><h3 id="confirm-title">{{actions[data.pending.action]}}前，请核对</h3>
    <dl v-if="data.pending.draft"><div v-for="field in fields" :key="field.key"><dt>{{field.label}}</dt><dd>
      <template v-if="data.changes?.[field.key]"><del>{{data.changes[field.key]}}</del> → </template>{{data.pending.draft[field.key]}}
      <small v-if="data.changes?.[field.key]" class="draft-tag">本轮已更正</small><small v-else-if="field.key==='location' && data.location_source==='profile'" class="draft-tag">来自个人资料</small>
    </dd></div></dl>
    <dl v-else><div><dt>校区</dt><dd>{{data.pending.campus}}</dd></div><div><dt>地点</dt><dd>{{data.pending.location}}</dd></div><div><dt>工单</dt><dd>{{data.pending.ticket}}</dd></div><div v-if="data.pending.note"><dt>说明</dt><dd>{{data.pending.note}}</dd></div></dl>
    <RepairPhotoStatus v-if="photo?.status==='pending' && photo.draftId===data.draft_id && data.pending.action==='submit'" :photo="photo" :busy="busy"/>
    <p class="task-help">需要修改？在对话中继续补充即可。</p><button class="repair-primary task-submit" :disabled="busy" @click="confirm">确认{{actions[data.pending.action]}}</button>
  </section>
  <section v-else-if="data && !data.tickets.length" class="task-draft"><h3>报修草稿</h3><dl><div><dt>校区</dt><dd>{{data.draft.campus}}</dd></div><div><dt>地点</dt><dd :class="{'missing-field':!data.draft.location}">{{data.draft.location||'等待补充'}}</dd></div><div><dt>故障</dt><dd :class="{'missing-field':!data.draft.description}">{{data.draft.description||'等待补充'}}</dd></div></dl><p class="task-help">补齐信息后会出现确认按钮，当前还未提交。</p></section>
  <RepairPhotoStatus v-if="photo?.ticketId" :photo="photo" :busy="busy" @retry="run(()=>sendPhoto(photo!.ticketId),'正在补传照片…')"/>
  <section v-if="data?.tickets.length" class="task-tickets"><div class="repair-heading"><h3>我的工单 <span>{{data.tickets.length}}</span></h3><button class="task-text-button" :disabled="busy" @click="send('查询我的工单')">刷新</button></div>
    <article v-for="t in data.tickets" :key="t.id" class="repair-ticket"><div class="repair-heading"><h4>{{t.location}}</h4><span class="ticket-state">{{t.state_label}}</span></div><small>{{t.id}}</small><p>{{t.description}}</p>
      <details><summary>处理记录与附件</summary><ol class="task-event-list"><li v-for="e in t.events" :key="e.seq">{{e.note}}</li></ol>
      <label>补充附件<input type="file" accept="image/png,image/jpeg,application/pdf" :disabled="busy||['已关闭','已取消'].includes(t.state_label)" @change="upload(t,$event)"></label><p class="task-help">PNG、JPEG 或 PDF，单个不超过5MB。</p><button v-for="f in t.attachments||[]" :key="f.id" class="task-file" :disabled="busy" @click="download(f.id,f.name)">{{f.name}} · {{Math.ceil(f.size/1024)}} KB</button></details>
    </article>
  </section>
  <details class="task-options"><summary>历史办理与其他操作</summary><label>恢复办理会话<select v-model="picked" aria-label="恢复办理会话" :disabled="busy" @change="restore"><option value="">新建办理会话</option><option v-for="s in sessions" :key="s.id" :value="s.id">{{s.title}}</option></select></label><button :disabled="busy" @click="send('查询我的工单')">查询全部工单</button></details>
</section>
</template>

<style scoped>.draft-tag{display:block;font-size:11px;color:#7a3946;margin-top:3px}.task-confirm del{color:#756c69;font-size:.88em}</style>

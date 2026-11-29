<script setup lang="ts">
import {requestId as newRequestIdValue} from '../requestId'
import {currentUser,authFetch,type User} from '../auth'
import {onMounted,onUnmounted,ref,watch} from 'vue'
import RepairAgent from './RepairAgent.vue'
import RepairPhotoStatus from './RepairPhotoStatus.vue'
import { attachPhoto, type RepairPhoto } from '../repairPhoto'
import type {Campus} from '../api'
const emit=defineEmits<{view:[value:{messages:{role:string;text:string}[];busy:boolean;phase:string;error:string;pending:boolean;confirmationId?:string;stage:string}]}>()
const props=defineProps<{campus:Campus;mode?:'create'|'tickets';initialQuestion?:string;sourceId?:string;active?:boolean;photo?:RepairPhoto}>()
interface Event {seq:number;actor_name:string;new_state:string;note:string;created_at:string}
interface Ticket {id:string;campus:Campus;category:string;location:string;description:string;state:string;state_label:string;version:number;department:string;assignee:string;events:Event[]}
const agent=ref<InstanceType<typeof RepairAgent>>()
const agentPending=ref(false)
const conversational=ref(true)
const submitted=ref(props.mode==='tickets')
const labels:Record<string,string>={submitted:'待受理',accepted:'已受理',processing:'处理中',resolved:'待用户确认',closed:'已关闭',cancelled:'已取消'}
const token=ref(''),user=ref<User|null>(null),error=ref(''),busy=ref(false),rows=ref<Ticket[]>([]),selected=ref(''),review=ref(false),location=ref(''),description=ref(''),scope=ref(props.campus),requestId=ref(newRequestIdValue()),note=ref('')
watch([user,busy,error],()=>{if(!user.value)emit('view',{messages:[],busy:busy.value,phase:busy.value?'正在登录后勤服务':'',error:error.value,pending:false,stage:'登录办理'})},{immediate:true})
const profileLocation=ref(false)
watch(scope,()=>{if(profileLocation.value){location.value='';profileLocation.value=false}})
watch(()=>props.campus,c=>{scope.value=c;review.value=false})
watch([scope,location,description],()=>{review.value=false;requestId.value=newRequestIdValue()})
async function api(path:string,body?:object){const response=await authFetch('/api/logistics'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token.value?{Authorization:'Bearer '+token.value}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(18000)});const data=await response.json();if(!response.ok){if(response.status===401){token.value='';user.value=null;sessionStorage.removeItem('assistant-logistics-token')}throw Error(data?.detail?.message||'后勤请求未完成，请稍后重试。')}return data}
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'请求失败'}finally{busy.value=false}}
const workbenchUrl=import.meta.env.VITE_LOGISTICS_WORKBENCH_URL || (window.location.protocol+'//'+window.location.hostname+':8010/')
function newRequestId(){return newRequestIdValue()}
async function refresh(){rows.value=await api('/tickets')}
async function submit(){await run(async()=>{const t:Ticket=await api('/tickets',{campus:scope.value,category:'设施报修',location:location.value,description:description.value,source:'校园助手表单',confirmed:true,request_id:requestId.value});selected.value=t.id;submitted.value=true;if(props.photo?.status==='pending')await attachPhoto(props.photo,t.id);await refresh()})}
async function transition(t:Ticket,action:string){await run(async()=>{await api('/tickets/'+encodeURIComponent(t.id)+'/transitions',{action,version:t.version,note:note.value});note.value='';await refresh()})}
function syncBusiness(){const next=sessionStorage.getItem('assistant-logistics-token')||'';if(next!==token.value){token.value=next;user.value=null;rows.value=[]}if(next&&!user.value&&props.active!==false)void run(async()=>{user.value=await api('/me');const profile=user.value?.profile;if(!location.value&&/宿舍|寝室/.test(props.initialQuestion||'')&&profile?.campus===scope.value&&profile.dorm_building&&profile.dorm_room){location.value=profile.dorm_building+profile.dorm_room;profileLocation.value=true;}await refresh()})}
watch(()=>props.active,active=>{if(active)syncBusiness()})
onMounted(()=>{syncBusiness();window.addEventListener('campus-business-session-change',syncBusiness)})
onUnmounted(()=>window.removeEventListener('campus-business-session-change',syncBusiness))
async function sendFollowup(question:string){
 if(!user.value){error.value='正在确认当前登录身份，请稍后重试。';return 'login'}
 if(!conversational.value){conversational.value=true;await new Promise(resolve=>setTimeout(resolve,0))}
 if(!agent.value||agent.value.isBusy){error.value='办事助手正在处理中，请稍后再发送。';return 'waiting'}
 return await agent.value.send(question)?'sent':'failed'
}
defineExpose({sendFollowup})
</script>
<template>
<section class="repair-desk" aria-label="后勤报修办理"><p v-if="error" class="repair-error" role="alert">{{error}}</p>
<div v-if="!user" class="task-status"><p>正在带入你的登录信息…</p><button v-if="error" @click="syncBusiness">重新读取</button></div>
<template v-else><div class="repair-account"><span>{{user.name}} · {{user.profile.student_id}}</span><span class="repair-caption">已使用当前登录身份</span></div><dl class="repair-profile-summary"><div><dt>联系电话</dt><dd>{{user.profile.phone||'个人主页中尚未填写'}}</dd></div><div><dt>宿舍</dt><dd>{{user.profile.campus}} · {{user.profile.dorm_building}}{{user.profile.dorm_room}}</dd></div></dl>
<button v-if="!conversational" class="task-text-button" @click="conversational=true">返回对话办理</button><RepairAgent @view="agentPending=$event.busy;emit('view',$event)" ref="agent" v-if="conversational" :token="token" :campus="scope" :mode="props.mode" :initial-question="props.initialQuestion" :source-id="props.sourceId" :account-id="user.id" :photo="photo"/><template v-else>
<button v-if="submitted" :disabled="busy||agentPending" @click="submitted=false;review=false;profileLocation=false;location='';description='';requestId=newRequestId()">新建另一张报修单</button>
<form v-if="!submitted" @submit.prevent="review=true"><div class="repair-fields"><label>报修校区<select v-model="scope" :disabled="review||busy||agentPending"><option>通州校区</option><option>中关村校区</option><option>苏州校区</option></select></label><label>具体地点<input v-model="location" @input="profileLocation=false" minlength="2" maxlength="120" required placeholder="例如：学宿区1号楼203室" :disabled="review||busy||agentPending"></label></div><label>故障描述<textarea v-model="description" minlength="5" maxlength="2000" required placeholder="请说明设备和故障情况" :disabled="review||busy||agentPending"></textarea></label><button v-if="!review" :disabled="busy||agentPending">核对提交内容</button><div v-else class="repair-review"><h3>确认报修内容</h3><dl><dt>报修校区</dt><dd>{{scope}}</dd><dt>具体地点</dt><dd>{{location}} <small v-if="profileLocation">来自个人资料</small></dd><dt>故障描述</dt><dd>{{description}}</dd></dl><RepairPhotoStatus v-if="photo?.status==='pending'" :photo="photo" :busy="busy"/><p class="repair-caption">提交到课程模拟后勤系统，不是学校正式报修平台。</p><div class="repair-buttons"><button type="button" class="repair-primary" :disabled="busy||agentPending" @click="submit">{{busy?'正在提交…':'确认提交报修'}}</button><button type="button" :disabled="busy||agentPending" @click="review=false">返回修改</button></div></div></form>
<RepairPhotoStatus v-if="photo?.ticketId" :photo="photo" :busy="busy" @retry="run(async()=>{await attachPhoto(photo!,photo!.ticketId);await refresh()})"/>
<div class="repair-heading repair-history"><h3>我的工单</h3><button :disabled="busy||agentPending" @click="run(refresh)">刷新进度</button></div><p v-if="!rows.length" class="repair-caption">暂无工单，确认提交后会显示在这里。</p><article v-for="t in rows" :key="t.id" class="repair-ticket"><button class="repair-ticket-toggle" :aria-expanded="selected===t.id" @click="selected=selected===t.id?'':t.id"><span>{{t.location}}<small>{{t.id}}</small></span><span>{{t.state_label}}</span></button><div v-if="selected===t.id"><p>{{t.description}}</p><p class="repair-caption">{{t.campus}} · {{t.department}} · {{t.assignee||'尚未安排处理人员'}}</p><ol class="repair-events"><li v-for="e in t.events" :key="e.seq"><strong>{{labels[e.new_state]}} · {{e.actor_name}}</strong><small>{{new Date(e.created_at).toLocaleString('zh-CN')}}</small><p>{{e.note}}</p></li></ol><a :href="workbenchUrl+'?ticket='+encodeURIComponent(t.id)"  target="_blank" rel="noopener noreferrer">在后勤系统查看详情</a><template v-if="t.state==='resolved'"><label>补充说明<textarea v-model="note" maxlength="1000" placeholder="未解决时，请说明原因（至少5字）"></textarea></label><div class="repair-buttons"><button :disabled="busy||agentPending" @click="transition(t,'close')">确认已解决</button><button :disabled="busy||agentPending" @click="transition(t,'reopen')">仍未解决</button></div></template><button v-if="['submitted','accepted'].includes(t.state)" :disabled="busy||agentPending" @click="transition(t,'cancel')">取消此工单</button></div></article>
</template><details class="task-options"><summary>手工填写与服务入口</summary><button :disabled="busy||agentPending" @click="conversational=false">使用手工表单</button><a :href="workbenchUrl" target="_blank" rel="noopener noreferrer">打开后勤工作台</a></details></template><p class="task-disclosure">课程模拟服务，工单保存在本机后勤系统。</p></section>
</template>

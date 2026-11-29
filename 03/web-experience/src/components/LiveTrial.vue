<script setup>
import { onBeforeUnmount,onMounted,ref,computed,watch } from 'vue'
import Insights from './Insights.vue'
const props=defineProps({hosted:Boolean})
const emit=defineEmits(['leave'])
const roleTitles={staff:'工作人员',student:'学生'}
const states={submitted:'待受理',accepted:'已受理',processing:'处理中',resolved:'待学生确认',closed:'已办结'}
const campuses=['通州校区','中关村校区','苏州校区']
const kinds=['设施维修','教室设备','网络服务','校园卡','餐饮服务','环境秩序','其他事项']
const types=['报修','咨询','建议','投诉','表扬']
const role=ref(''),room=ref(''),key=ref(''),participant=ref(''),studentKey=ref('')
const expires=ref(''),state=ref('loading'),rows=ref([]),selected=ref(''),network=ref(''),notice=ref(''),busy=ref(false),manual=ref(''),invitation=ref('')
const draft=ref(false),campus=ref(campuses[0]),type=ref(types[0]),category=ref(kinds[0]),locationText=ref(''),description=ref('')
const note=ref(''),score=ref(5),returning=ref(false)
const showInsights=ref(false)
const ticket=computed(()=>rows.value.find(x=>x.id===selected.value))
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)))
let timer=0,generation=0,sequence=0,requestKey='',requestSnapshot=''
function participantId(name){
 const id='campus.trial.participant.'+name
 try{
  let val=localStorage.getItem(id)
  if(!/^[a-f0-9]{64}$/.test(val||'')){val=random(32); localStorage.setItem(id,val)}
  return val
 }catch{throw Error('请允许此页面保存设备凭证，然后重新打开学生邀请。')}
}
function params(link){
 const url=new URL(link,window.location.href)
 if(url.origin!==window.location.origin || url.pathname!==window.location.pathname)throw Error('请使用本试用网站的邀请链接。')
 const p=new URLSearchParams(url.hash.replace(/^#/,'')),id=p.get('trial'),k=p.get('key'),r=p.get('role')
 if(!/^[a-f0-9]{24}$/.test(id||'') || !/^[a-f0-9]{64}$/.test(k||'') || !['staff','student'].includes(r))throw Error('邀请链接不完整，请从创建者处重新复制。')
 return {id,k,r}
}
function linkFor(which){
 const s=which==='staff'?key.value:studentKey.value
 if(!s || !room.value)return ''
 return window.location.origin+window.location.pathname+'#'+new URLSearchParams({trial:room.value,role:which,key:s})
}
function setLink(url){ window.history.replaceState(null,'',url) }
watch(()=>ticket.value?.state,(next,previous)=>{if(next!==previous){note.value='';returning.value=false;score.value=5}})
function openMatch(id){showInsights.value=false;select(id)}
function clearRoom(){
 showInsights.value=false;generation++;sequence++;room.value='';key.value='';role.value='';studentKey.value='';participant.value='';rows.value=[];selected.value='';state.value='idle';invitation.value='';manual.value='';network.value='';notice.value='';draft.value=false;returning.value=false;note.value='';locationText.value='';description.value='';requestKey='';requestSnapshot=''
}
function leave(){clearRoom();if(new URLSearchParams(window.location.hash.slice(1)).has('trial'))setLink(window.location.pathname+window.location.search)}
function select(id){selected.value=id;note.value='';returning.value=false;score.value=5;notice.value=''}
async function api(path,opts={}){
 const headers={'Accept':'application/json'}
 if(opts.post)headers['Content-Type']='application/json'
 if(!opts.anonymous){headers.Authorization='Bearer '+key.value;if(role.value==='student')headers['X-Trial-Participant']=participant.value}
 const res=await fetch('/api/trial/'+path,{method:opts.post?'POST':'GET',headers,body:opts.post?JSON.stringify(opts.post):undefined,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
 let data
 try{data=await res.json()}catch{throw Error('联机服务尚未连接，请稍后再试。')}
 if(!res.ok){const e=Error(data.error||'请求未完成，请稍后重试。');e.code=res.status;throw e}
 return data
}
async function refresh(){
 if(!room.value)return
 const gen=generation,seq=++sequence
 try{
   const data=await api('rooms/'+room.value)
   if(gen!==generation||seq!==sequence)return
   if(data.role!==role.value)throw Error('邀请角色与访问凭证不一致。')
   state.value='ready';network.value='';expires.value=data.expiresAt;rows.value=data.tickets
   if(!rows.value.some(t=>t.id===selected.value))select(rows.value[0]?.id||'')
 }catch(e){if(gen!==generation||seq!==sequence)return
   network.value=e.message
   if(e.code===403||e.code===404){state.value='invalid';rows.value=[];selected.value=''}
 }
}
async function enter(link){
 let d
 try{d=params(link)}catch(e){network.value=e.message;return}
 clearRoom()
 const gen=generation
 room.value=d.id;key.value=d.k;role.value=d.r;state.value='loading'
 try{
   if(d.r==='student')participant.value=participantId(d.id)
   else studentKey.value=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('student-invite:'+d.k)))
   if(gen!==generation)return
   setLink(linkFor(d.r) || link)
   await refresh()
 }catch(e){if(gen===generation){network.value=e.message;state.value='invalid'}}
}
async function create(){
 if(busy.value)return
 busy.value=true;network.value=''
 try{
  const g=await api('rooms',{anonymous:true,post:{}})
  await enter(window.location.origin+window.location.pathname+'#'+new URLSearchParams({trial:g.room,role:'staff',key:g.staffKey}))
  notice.value='小组已建立。复制学生邀请，在另一台设备上体验提交。'
 }catch(e){network.value=e.message}finally{busy.value=false}
}
async function copy(which){
 const link=linkFor(which);if(!link)return
 try{await navigator.clipboard.writeText(link);notice.value=(which==='staff'?'工作人员':'学生')+'邀请已复制。';manual.value=''}
 catch{manual.value=link;notice.value='请选中下方邀请链接并复制。'}
}
async function write(path,body,msg,created=false){
 if(busy.value)return
 const gen=generation;busy.value=true;notice.value='';network.value=''
 try{
  const saved=await api(path,{post:body})
  if(gen!==generation)return
  await refresh()
  if(gen!==generation)return
  select(saved.id);notice.value=msg
  if(created){draft.value=false;locationText.value='';description.value='';requestKey='';requestSnapshot=''}
 }catch(e){if(gen===generation){if(e.code===409)await refresh();network.value=e.message}}
 finally{busy.value=false}
}
function submit(){
 const body={campus:campus.value,type:type.value,category:category.value,location:locationText.value.trim(),description:description.value.trim()}
 if(body.location.length<2||body.description.length<5)return
 const snapshot=JSON.stringify(body)
 if(!requestKey||snapshot!==requestSnapshot){requestKey=random(16);requestSnapshot=snapshot}
 return write('rooms/'+room.value+'/tickets',{...body,key:requestKey},'已提交，工作人员端可刷新查看。',true)
}
function act(action){
 const t=ticket.value;if(!t)return
 return write('rooms/'+room.value+'/tickets/'+t.id,{rev:t.rev,action,text:note.value.trim(),score:score.value},'已保存，另一端将显示最新结果。')
}
function time(iso){const d=new Date(iso);return Number.isNaN(+d)?'':new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(d)}
function hashChanged(){if(new URLSearchParams(window.location.hash.slice(1)).has('trial'))void enter(window.location.href);else clearRoom()}
onMounted(()=>{
 if(!props.hosted){state.value='offline';return}
 hashChanged();timer=window.setInterval(()=>{if(!document.hidden&&room.value&&state.value!=='invalid'&&!busy.value)void refresh()},7000)
 window.addEventListener('hashchange',hashChanged)
})
onBeforeUnmount(()=>{generation++;window.clearInterval(timer);window.removeEventListener('hashchange',hashChanged)})
</script>
<template>
<section class="trial">
  <header class="lt-head"><div><h1>联机试办</h1><p>邀请同学使用另一台设备，在同一张演示工单上协作。</p></div><button v-if="room && !busy" @click="leave">退出本组</button></header>
  <p v-if="network" class="lt-error" role="alert">{{network}}</p>
  <p v-if="notice" class="lt-notice" role="status">{{notice}}</p>
  <div v-if="state==='offline'" class="lt-box"><h2>请打开在线试用网址</h2><p>联机工单需要连接服务端。在离线预览中，可从“我的工单”和“工单工作台”体验同一浏览器内的双角色办理。</p></div>
  <template v-else-if="!room">
    <div class="lt-entrance"><section class="lt-box"><h2>创建试办小组</h2><p>你将成为本组的工作人员。学生使用专属邀请进入，各自查看自己的工单。每组可使用 72 小时，最多提交 60 张演示工单。</p><button class="lt-primary" :disabled="busy" @click="create">{{busy?'正在创建…':'创建小组'}}</button></section>
      <section class="lt-box"><h2>已有邀请</h2><p>直接打开邀请链接，或把完整链接粘贴在这里。</p><form @submit.prevent="enter(invitation)"><label>邀请链接<input type="url" v-model.trim="invitation" required placeholder="粘贴同学发来的邀请"></label><button>进入小组</button></form></section></div>
    <p class="lt-tip">请使用虚构地点和问题。联机记录保存在此试办小组，个人演示看板单独统计。</p>
  </template>
  <section v-else-if="state!=='ready'" class="lt-box"><h2>{{state==='invalid'?'邀请无法使用':'读取试办小组'}}</h2><p>可重新核对邀请或回到小组首页。</p><button @click="refresh">重新读取</button> <button @click="leave">小组首页</button></section>
  <template v-else>
    <section class="lt-box"><div class="lt-row"><div><h2>{{roleTitles[role]}}工作区</h2><p>本组编号 {{room.slice(0,8).toUpperCase()}} · {{time(expires)}} 到期（北京时间）</p></div><button :disabled="busy" @click="refresh">刷新工单</button></div>
      <div v-if="role==='staff'" class="lt-invites"><button class="lt-primary" @click="copy('student')">复制学生邀请</button><button :aria-pressed="showInsights" @click="showInsights=!showInsights">{{showInsights?'返回本组工单':'查看本组数据'}}</button><details><summary>邀请工作人员协办</summary><p>持有此链接的人可查看并办理本组全部演示工单。</p><button @click="copy('staff')">复制工作人员邀请</button></details></div>
      <label v-if="manual">可复制的邀请链接<input :value="manual" readonly @focus="$event.target.select()"></label>
      <p class="lt-tip">仅填写虚构示例。页面每 7 秒刷新，学生工单归属由当前浏览器的设备凭证识别。</p>
    </section>
    <section v-if="role==='staff' && showInsights" class="lt-analytics" aria-label="本组数据"><p class="lt-tip">下列图表和导出采用本组实际提交的联机演示工单。点击工单编号可返回办理记录。</p><Insights :key="room" :tickets="rows" :scope-key="'live-'+room" @open-ticket="openMatch"/></section>
    <section v-else class="lt-box">
      <div class="lt-row"><h2>{{role==='staff'?'本组工单':'我的联机工单'}} <small>{{rows.length}}</small></h2><button v-if="role==='student'" @click="draft=!draft">{{draft?'收起':'新建联机工单'}}</button></div>
      <form v-if="draft && role==='student'" class="lt-form" @submit.prevent="submit"><label>校区<select v-model="campus"><option v-for="x in campuses" :key="x">{{x}}</option></select></label><label>诉求类型<select v-model="type"><option v-for="x in types" :key="x">{{x}}</option></select></label><label>事项类别<select v-model="category"><option v-for="x in kinds" :key="x">{{x}}</option></select></label><label>演示地点<input required minlength="2" maxlength="80" v-model.trim="locationText" placeholder="如演示教学楼 A 室"></label><label class="lt-wide">诉求描述<textarea required minlength="5" maxlength="800" v-model.trim="description" placeholder="如演示教学楼的走廊灯不亮"></textarea></label><button class="lt-primary" :disabled="busy">提交联机工单</button></form>
      <p v-if="!rows.length" class="lt-tip">{{role==='staff'?'等学生在另一台设备提交后，即可在这里受理。':'暂未提交联机工单。'}}</p>
      <div v-else class="lt-body"><div class="lt-list"><button v-for="t in rows" :key="t.id" :class="{chosen:selected===t.id}" @click="select(t.id)"><b>{{t.location}}</b><small>{{states[t.state]}} · {{t.category}}</small></button></div>
        <article v-if="ticket" class="lt-detail"><small>{{ticket.id}} · {{states[ticket.state]}}</small><h2>{{ticket.location}}</h2><p>{{ticket.campus}} · {{ticket.department}} · {{ticket.type}}</p><p>{{ticket.description}}</p>
          <p v-if="ticket.assignee">处理岗位 · {{ticket.assignee}}</p><p v-if="ticket.result">处理结果 · {{ticket.result}}</p><p v-if="ticket.rating">服务评价 · {{ticket.rating}} 星</p>
          <button v-if="role==='staff' && ticket.state==='submitted'" :disabled="busy" class="lt-primary" @click="act('accept')">受理工单</button>
          <form v-if="role==='staff' && ['accepted','processing'].includes(ticket.state)" :key="ticket.id+ticket.state" @submit.prevent="act(ticket.state==='accepted'?'assign':'resolve')"><label>{{ticket.state==='accepted'?'指定岗位':'办理结果'}}<input required :minlength="ticket.state==='accepted'?1:3" :maxlength="ticket.state==='accepted'?30:400" v-model.trim="note"></label><button :disabled="busy" class="lt-primary">{{ticket.state==='accepted'?'分派办理':'提交处理结果'}}</button></form>
          <div v-if="role==='student' && ticket.state==='resolved'"><button class="lt-primary" :disabled="busy" @click="act('close')">确认解决</button> <button :disabled="busy" @click="returning=!returning">仍未解决</button><form v-if="returning" @submit.prevent="act('return')"><label>请说明还需处理的情况<input required maxlength="250" v-model.trim="note"></label><button :disabled="busy">退回处理</button></form></div>
          <form v-if="role==='student' && ticket.state==='closed'&&!ticket.rating" @submit.prevent="act('rate')"><label>服务评价<select v-model.number="score"><option v-for="s in 5" :value="s" :key="s">{{s}} 星</option></select></label><button :disabled="busy">提交评价</button></form>
          <h3>办理记录</h3><ol><li v-for="(h,i) in ticket.history" :key="i"><span>{{h.label}}</span><small>{{time(h.at)}}</small></li></ol>
        </article></div>
    </section>
  </template>
</section>
</template>
<style scoped>
.trial{min-width:0;color:#3c3032}.lt-head,.lt-row,.lt-invites{display:flex;align-items:center;justify-content:space-between;gap:12px}.lt-head{margin-bottom:16px}.lt-head h1{font:700 clamp(26px,3vw,36px)/1.35 "Songti SC",SimSun,serif;margin:0;color:#412932}.trial h2{font-size:19px;margin:0 0 6px}.trial h3{font-size:15px;margin:15px 0 8px}.trial p{line-height:1.6;font-size:14px;overflow-wrap:anywhere;margin:5px 0 12px}.lt-head p,.lt-tip,.trial small{color:#796b64}.lt-box{padding:18px;border:1px solid #e1d8ce;border-radius:12px;background:#fffdf9;min-width:0;margin-bottom:14px}.lt-entrance{display:grid;grid-template-columns:1fr 1fr;gap:14px}.lt-invites{justify-content:flex-start;align-items:flex-start;flex-wrap:wrap}.lt-invites summary{cursor:pointer;font-size:13px;padding:8px}.trial form{display:grid;gap:8px}.trial .lt-form{grid-template-columns:1fr 1fr;padding:14px 0}.trial form button{justify-self:start}.trial .lt-wide{grid-column:1/-1}.trial label{display:grid;gap:4px;min-width:0;font-size:12px;color:#645451}.trial input,.trial select,.trial textarea{width:100%;max-width:100%;box-sizing:border-box;color:#342c2a;font:inherit;font-size:14px;padding:8px;border:1px solid #d7c9be;border-radius:6px;background:white}.trial textarea{min-height:64px}.trial button{font-size:13px}.trial .lt-primary{background:#7d3042;color:white;border:1px solid #7d3042}.lt-body{display:grid;grid-template-columns:minmax(145px,.7fr) minmax(0,1.6fr);gap:16px;margin-top:12px}.lt-list{max-height:440px;overflow:auto}.lt-list button{display:block;text-align:left;width:100%;border:0;border-bottom:1px solid #e3d9d0;border-radius:0;margin-bottom:3px}.lt-list small,.lt-detail li small{display:block;font-size:12px}.lt-list .chosen{background:#f5e8e4;border-left:3px solid #813146}.lt-detail{min-width:0;overflow-wrap:anywhere;border:1px solid #e3d9d0;border-radius:8px;padding:13px}.lt-detail>small{font-family:monospace}.lt-detail ol{padding-left:19px;font-size:13px}.lt-detail li{padding:5px 0}.trial .lt-tip{font-size:12px;margin-top:12px}.trial .lt-notice,.trial .lt-error{background:#f3e6de;border-left:3px solid #985a4a;padding:8px 14px}.trial .lt-error{color:#8d2c32}.trial button:disabled{opacity:.5;cursor:default}@media(max-width:760px){.lt-entrance,.lt-body{grid-template-columns:1fr}.lt-entrance{gap:0}.lt-list{max-height:170px}.lt-box{padding:13px}.lt-head,.lt-row{align-items:flex-start}.lt-row button,.lt-head button{flex:none}}
</style>

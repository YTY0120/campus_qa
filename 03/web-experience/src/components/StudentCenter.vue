<script setup>
import { computed, ref, watch } from 'vue'
import Icon from './AppIcon.vue'
import { saveAnswer, shortDate, studentSpace, ticketState } from '../student-utils'

const props=defineProps({db:{type:Object,required:true},campus:{type:String,required:true},mine:{type:String,required:true}})
const emit=defineEmits(['open-ticket','service','ask','new-ticket','map','answers'])
const space=computed(()=>studentSpace(props.db,props.mine))
const own=computed(()=>props.db.tickets.filter(t=>t.owner===props.mine).slice().sort((a,b)=>String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||''))))
const pending=computed(()=>own.value.filter(t=>t.state==='resolved'))
const toRate=computed(()=>own.value.filter(t=>t.state==='closed'&&!t.rating))
const active=computed(()=>own.value.filter(t=>['submitted','accepted','processing'].includes(t.state)))
const queue=ref('pending'),collection=ref('saved'),query=ref(''),incidentView=ref('campus'),showAll=ref(false)
const queues=computed(()=>[{id:'pending',label:'待我确认',count:pending.value.length},{id:'rating',label:'可评价',count:toRate.value.length},{id:'active',label:'办理中',count:active.value.length}])
const ticketRows=computed(()=>({pending:pending.value,rating:toRate.value,active:active.value})[queue.value]||[])
const incidents=computed(()=>props.db.incidents.filter(i=>incidentView.value==='watched'?space.value.watched.includes(i.id):i.campus===props.campus).slice().sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||''))))
const records=computed(()=>space.value[collection.value].filter(r=>(r.question+' '+r.answer+' '+r.campus+' '+r.source).toLowerCase().includes(query.value.trim().toLowerCase())))
const recent=computed(()=>own.value.flatMap(t=>{
 const valid=(t.history||[]).filter(h=>h.at&&h.label)
 if(valid.length)return valid.map((h,i)=>({ticket:t.id,key:t.id+'-'+i,at:h.at,title:h.label,location:t.location}))
 return [{ticket:t.id,key:t.id,at:t.updatedAt||t.createdAt,title:ticketState(t.state),location:t.location}]
}).sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))).slice(0,5))
function resume(r){space.value.resumeId=r.id;emit('ask',r.question)}
function follow(id){
 const list=space.value.watched,idx=list.indexOf(id)
 if(idx<0)list.push(id);else list.splice(idx,1)
}
watch([collection,query],()=>showAll.value=false)
watch(()=>props.mine,()=>{queue.value='pending';collection.value='saved';incidentView.value='campus';query.value='';showAll.value=false})
</script>
<template><section class="sc" aria-labelledby="sc-title">
  <header class="sc-head"><div><h1 id="sc-title">我的服务中心</h1><p>查看需要你处理的事项，跟进校园通报，重新打开办事资料。</p></div><button class="sc-primary" @click="emit('new-ticket')"><Icon name="plus"/>提交新工单</button></header>
  <div class="sc-grid"><div class="sc-column">
    <section class="sc-card"><div class="sc-heading"><h2><Icon name="wrench"/>我的待办</h2><small>本人提交的工单 · 全部校区</small></div>
      <div class="sc-counts" role="group" aria-label="我的待办分类"><button v-for="t in queues" :key="t.id" :aria-pressed="queue===t.id" :class="{on:queue===t.id}" @click="queue=t.id"><b>{{t.count}}</b><span>{{t.label}}</span></button></div>
      <p v-if="!ticketRows.length" class="sc-empty">{{queue==='pending'?'暂时没有等待你确认的处理结果。':queue==='rating'?'暂无等待评价的已办结工单。':'目前没有正在受理或处理的工单。'}}</p>
      <button v-for="t in ticketRows" :key="t.id" class="sc-row" @click="emit('open-ticket',t.id)"><div><span>{{t.campus}} · {{t.id}}</span><b>{{t.location}} · {{t.category||'设施报修'}}</b></div><em>{{queue==='pending'?'核对结果':queue==='rating'?'去评价':'看进度'}} →</em></button>
    </section>
    <section class="sc-card"><div class="sc-heading"><h2><Icon name="bell"/>校园通报关注</h2><button class="sc-link" @click="emit('service','incidents',campus)">全部通报 →</button></div>
      <div class="sc-switch" role="group" aria-label="通报范围"><button :class="{on:incidentView==='campus'}" @click="incidentView='campus'">{{campus}}</button><button :class="{on:incidentView==='watched'}" @click="incidentView='watched'">已关注 {{space.watched.length}}</button></div>
      <p v-if="!incidents.length" class="sc-empty">{{incidentView==='watched'?'还没有关注的通报。切到当前校区，可关注正在处理的事项。':'当前校区暂无公开通报。'}}</p>
      <article v-for="i in incidents" :key="i.id" class="sc-incident"><div class="sc-incident-top"><span class="sc-pill" :class="{done:i.status!=='active'}">{{i.status==='active'?'处理中':'已恢复'}}</span><small>{{i.campus}} · {{i.area}}</small></div><h3>{{i.title}}</h3><p>{{i.detail}}</p><footer><small>{{i.updated_at?'更新于 '+shortDate(i.updated_at):i.department}}</small><button class="sc-mini" :aria-pressed="space.watched.includes(i.id)" @click="follow(i.id)">{{space.watched.includes(i.id)?'已关注':'关注进展'}}</button></footer></article>
    </section>
  </div><div class="sc-column">
    <section class="sc-card"><div class="sc-heading"><h2><Icon name="book"/>我的资料</h2><button class="sc-link" @click="emit('answers')">去咨询 →</button></div>
      <div class="sc-switch" role="group" aria-label="资料类型"><button :class="{on:collection==='saved'}" @click="collection='saved'">回答收藏 {{space.saved.length}}</button><button :class="{on:collection==='history'}" @click="collection='history'">咨询记录 {{space.history.length}}</button></div>
      <input v-model="query" class="sc-search" type="search" placeholder="搜索问题、回答或校区" aria-label="搜索我的资料">
      <p v-if="!records.length" class="sc-empty">{{query?'没有匹配的记录。':collection==='saved'?'在知识问答里点“收藏回答”，即可在这里回看当时的回答和依据。':'还没有咨询记录。'}}</p>
      <div v-for="r in (showAll?records:records.slice(0,5))" :key="r.id" class="sc-saved"><button class="sc-row" @click="resume(r)"><div><span>{{r.campus}} · {{r.source}}</span><b>{{r.question}}</b></div><Icon name="right"/></button><button v-if="collection==='saved'" class="sc-remove" :aria-label="'移除收藏：'+r.question" @click="saveAnswer(space,r)">移除收藏</button></div>
      <button v-if="records.length>5" class="sc-mini" @click="showAll=!showAll">{{showAll?'收起':'展开全部 '+records.length+' 条'}}</button>
    </section>
    <section class="sc-card"><div class="sc-heading"><h2><Icon name="trace"/>办理动态</h2><small>最近 5 次</small></div><p v-if="!recent.length" class="sc-empty">提交后，可在这里回看工单的办理记录。</p>
      <ol class="sc-timeline"><li v-for="e in recent" :key="e.key"><button @click="emit('open-ticket',e.ticket)"><small>{{shortDate(e.at)}} · {{e.location}}</small><b>{{e.title}}</b></button></li></ol>
    </section>
  </div></div>
</section></template>
<style scoped>
.sc{color:#392a2d}.sc *{box-sizing:border-box}.sc h1,.sc h2,.sc h3,.sc p,.sc ol{margin:0}.sc h1{font:650 clamp(28px,3vw,42px)/1.25 "Songti SC","Noto Serif SC",serif}.sc svg{width:17px;height:17px;flex:none}.sc h2{font-size:19px}.sc-head,.sc-heading,.sc-incident-top,.sc-incident footer{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.sc-head{margin:4px 0 22px}.sc-head p{margin-top:8px;color:#766d67}.sc-primary,.sc h2{display:inline-flex;align-items:center;gap:8px}.sc-primary{background:#803045;color:white;border-color:#803045}.sc-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:16px}.sc-column{min-width:0;display:grid;gap:15px;align-content:start}.sc-card{padding:clamp(16px,2vw,25px);border:1px solid #e3dad0;border-radius:13px;background:#fffefb;min-width:0}.sc-heading>small,.sc small,.sc-row span{font-size:12px;color:#776d68}.sc-heading h2 svg{color:#854453}.sc-counts{margin:17px 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.sc-counts button{padding:12px 8px;text-align:left;background:#f6f2eb;border:1px solid #ece3da}.sc-counts button.on,.sc-switch button.on,.sc-mini[aria-pressed=true]{color:#772b3c;background:#f5e8eb;border-color:#ba8d95}.sc-counts b,.sc-counts span,.sc-row span,.sc-row b,.sc-timeline b{display:block}.sc-counts b{font:650 29px/1.1 Georgia,serif}.sc-counts span{font-size:12px;margin-top:7px}.sc-empty,.sc-incident p{font-size:13px;line-height:1.7;color:#786c67}.sc-row{width:100%;text-align:left;display:flex;justify-content:space-between;align-items:center;gap:9px;border:0;border-top:1px solid #ece4dc;border-radius:0;background:transparent;padding:12px 0;color:#49353b}.sc-row div{min-width:0}.sc-row b,.sc-timeline b{font-size:14px;line-height:1.5;margin-top:4px;overflow-wrap:anywhere}.sc-row em{font-size:12px;font-style:normal;white-space:nowrap;color:#84374b}.sc-switch{display:flex;flex-wrap:wrap;gap:6px;margin:15px 0 12px}.sc-switch button,.sc-mini{font-size:12px;padding:5px 8px}.sc-link,.sc-remove{background:none;border:0;color:#834354;padding:4px 0;font-size:12px}.sc-search{width:100%;padding:8px;border:1px solid #d9d0c7;border-radius:6px;background:#fff;margin-bottom:9px;min-width:0}.sc-saved .sc-row{padding-bottom:6px}.sc-remove{color:#71615f;margin-bottom:5px}.sc-incident+.sc-incident{margin-top:14px}.sc-incident{border-top:1px solid #ece4dc;padding-top:12px}.sc-incident-top{justify-content:flex-start}.sc-pill{font-size:11px;border-radius:5px;padding:3px 6px;background:#f4e6d7;color:#73491d}.sc-pill.done{background:#e8eee7;color:#436349}.sc-incident h3{font-size:15px;margin-top:9px}.sc-incident p{margin:5px 0 8px;color:#574f49}.sc-timeline{list-style:none;padding:14px 0 0}.sc-timeline li{position:relative;border-left:1px solid #decec5;padding:0 0 12px 13px;margin-left:4px}.sc-timeline li:before{content:"";position:absolute;background:#9e6771;width:7px;height:7px;left:-4px;top:6px;border-radius:50%}.sc-timeline li:last-child{padding-bottom:1px}.sc-timeline button{display:block;text-align:left;border:0;background:transparent;padding:0}.sc-row:hover b,.sc-timeline button:hover b,.sc-link:hover,.sc-remove:hover{text-decoration:underline;text-underline-offset:3px}
@media(max-width:850px){.sc-grid{grid-template-columns:1fr}}@media(max-width:460px){.sc-primary{font-size:13px}.sc-card{padding:15px}.sc-head{align-items:flex-start}.sc-counts{gap:5px}}
</style>

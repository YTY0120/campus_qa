<script setup>
import {computed,ref,onMounted,onBeforeUnmount} from 'vue'
import Icon from './components/AppIcon.vue'
import Magnolia from './components/MagnoliaArt.vue'
import Services from './components/CampusServices.vue'
import MapDesk from './components/MapDesk.vue'
import TicketDesk from './components/TicketDesk.vue'
import StudentCenter from './components/StudentCenter.vue'
import StudentKnowledge from './components/StudentKnowledge.vue'
import Insights from './components/Insights.vue'
import Operations from './components/Operations.vue'
import ReviewDesk from './components/ReviewDesk.vue'
import Usage from './components/Usage.vue'
import DataManager from './components/DataManager.vue'
import LiveTrial from './components/LiveTrial.vue'
import {campuses,db,catalog,saveError} from './store'
import {statusLabels} from './demoData'
import {assetPath} from './assets'
import maps from './places.json'
const mine='student01'
const role=ref('学生'),page=ref('home'),tab=ref('incidents'),campus=ref('通州校区'),selectedId=ref(''),initialState=ref(''),launchNew=ref(false),query=ref(''),question=ref(''),qIndex=ref(0),candidate=ref(null),mapSeed=ref(null),mobileNav=ref(false)
const student=computed(()=>role.value==='学生')
const liveEnabled=location.protocol!=='file:' && Boolean(globalThis.__CAMPUS_LIVE__)
const studentNav=[['home','home','服务首页'],['personal','person','我的服务中心'],['tickets','wrench','我的工单'],['services','book','校园服务台'],['answers','chat','知识问答'],['map','map','校园地图']]
const staffNav=[['home','home','工作首页'],['tickets','wrench','工单办理'],['insights','trace','数据看板'],['data','copy','数据管理'],['operations','bell','运行与值班'],['knowledge','book','知识审核'],['usage','card','维修耗材']]
const nav=computed(()=>[...(student.value?studentNav:staffNav),...(liveEnabled?[['live','person','联机试办']]:[])])
const currentName=computed(()=>nav.value.find(r=>r[0]===page.value)?.[2]||'校园服务台')
function readRoute(){
 const h=location.hash.slice(1)
 if(h.startsWith('trial=') && liveEnabled){page.value='live';role.value=new URLSearchParams(h).get('role')==='staff'?'工作人员':'学生';return}
 if(!h.startsWith('/'))return
 const [who,next]=h.slice(1).split('/')
 if(!['student','staff'].includes(who))return
 role.value=who==='staff'?'工作人员':'学生';page.value=nav.value.some(r=>r[0]===next)?next:'home';mobileNav.value=false
}
function go(next){
 mobileNav.value=false;page.value=next;const hash='/'+(student.value?'student':'staff')+'/'+next
 if(location.hash!=='#'+hash && !(next==='live'&&location.hash.startsWith('#trial=')))location.hash=hash
 window.scrollTo({top:0,behavior:'instant'})
}
function navTo(k){selectedId.value='';initialState.value='';launchNew.value=false;candidate.value=null;question.value='';mapSeed.value=null;go(k)}
function switchRole(v){role.value=v;navTo('home')}
function tickets(state='',id='',newForm=false){initialState.value=state;selectedId.value=id;launchNew.value=newForm;go('tickets')}
function show(t,c){if(campuses.includes(c))campus.value=c;tab.value=t;go('services')}
function ask(q){question.value=typeof q==='string'?q.trim():'';qIndex.value++;go('answers')}
function map(n){mapSeed.value=n||null;if(n && maps[n.map_id])campus.value=maps[n.map_id].campus;go('map')}
function draft(t){candidate.value=t;go('knowledge')}
function created(t){if(!db.tickets.some(x=>x.id===t.id))db.tickets.unshift(t);selectedId.value=t.id;launchNew.value=false;initialState.value=''}
const own=computed(()=>db.tickets.filter(t=>t.owner===mine)),pool=computed(()=>student.value?own.value:db.tickets)
const actionable=computed(()=>pool.value.filter(t=>student.value?t.state==='resolved':['submitted','accepted'].includes(t.state)))
const open=computed(()=>pool.value.filter(t=>['submitted','accepted','processing'].includes(t.state)))
const unrated=computed(()=>own.value.filter(t=>t.state==='closed'&&!t.rating))
const active=computed(()=>db.incidents.filter(i=>i.campus===campus.value&&i.status==='active'))
const recent=computed(()=>[...pool.value].sort((a,b)=>(b.updatedAt||b.createdAt||'').localeCompare(a.updatedAt||a.createdAt||'')).slice(0,3))
const studentTools=[['wrench','提交校园诉求','报修、建议、咨询、投诉或表扬','new'],['book','空闲教室','按日期查连续空闲节次','rooms'],['bell','故障通报','查看影响地点和进展','incidents'],['person','服务值班','查当班窗口和到访时间','duties'],['card','校园卡指南','比对校区并查看资料出处','guides'],['map','校园地图','选起终点，查看示意路线','map']]
const staffTools=[['wrench','工单办理','受理、安排人员、反馈处理结果','tickets'],['trace','数据看板','自定义专题、趋势与明细下钻','insights'],['copy','数据管理','校验 CSV、导入和导出台账','data'],['bell','运行与值班','发布通报、登记窗口排班','operations'],['book','知识审核','将已办结问题整理成解答','knowledge'],['card','维修耗材','按月份和校区追溯使用记录','usage']]
function tool(k){if(k==='new')tickets('','',true);else if(['rooms','duties','guides','incidents'].includes(k))show(k);else navTo(k)}
const day=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'}).format(new Date())
onMounted(()=>{readRoute();window.addEventListener('hashchange',readRoute)})
onBeforeUnmount(()=>window.removeEventListener('hashchange',readRoute))
</script>
<template><div class="shell">
<header class="mast"><div class="mastbrand"><img :src="assetPath('/brand/ruc-emblem.svg')" alt=""><div><b>中国人民大学</b><small>校园服务工作台 · 课程试用</small></div></div><div class="roles" aria-label="预览身份"><button v-for="r in ['学生','工作人员']" :aria-pressed="role===r" :class="{on:role===r}" @click="switchRole(r)">{{r}}端</button></div></header>
<div class="layout"><aside class="rail"><div class="rail-label">{{student?'学生服务':'工作人员服务'}}</div><button class="mobile-toggle" :aria-expanded="mobileNav" @click="mobileNav=!mobileNav"><span><Icon name="menu"/> {{currentName}}</span><span>{{mobileNav?'收起菜单':'全部功能'}}</span></button><nav aria-label="功能导航" :class="{expanded:mobileNav}"><button v-for="[key,icon,label] in nav" :key="key" :class="{selected:key===page}" :aria-current="key===page?'page':undefined" @click="navTo(key)"><Icon :name="icon"/>{{label}}</button></nav><div class="railfoot"><div class="avatar">{{student?'学':'勤'}}</div><div><b>{{student?'学生试用账号':'综合服务工作台'}}</b><small>{{student?'个人事项与办理进度':'试用数据 · 多部门'}}</small></div></div></aside>
<main><div class="crumb"><span>校园服务 / {{currentName}}</span><label v-if="['home','services','answers','personal','map','operations'].includes(page)">校区 <select v-model="campus"><option v-for="c in campuses">{{c}}</option></select></label></div>
<p v-if="saveError" role="alert" class="feedback">{{saveError}}</p>
<template v-if="page==='home'"><section class="hero"><div class="hero-text"><p class="dateline">{{day}} · {{campus}}</p><h1>{{student?'同学，欢迎回来。':'校园运行工作台'}}</h1><p>{{student?'查校园服务，跟进自己提交的每一件事。':'从待办工单开始，按校区、专题和办理环节查看数据。'}}</p><form v-if="student" class="home-query" @submit.prevent="ask(query)"><Icon name="chat"/><input required v-model="query" aria-label="向校园助手提问" placeholder="今天第三、四节有哪些空闲教室？"><button>查询</button></form><button v-else class="hero-open" @click="go('insights')">打开数据看板 →</button></div><Magnolia class="flower"/></section>
<div class="metrics"><button @click="tickets(student?'resolved':'submitted')"><span>{{student?'等我确认':'待受理原单'}}</span><b>{{student?actionable.length:db.tickets.filter(t=>t.state==='submitted').length}}</b></button><button @click="tickets(student?'open':'handling')"><span>{{student?'正在办理':'已受理或处理中'}}</span><b>{{student?open.length+actionable.length:db.tickets.filter(t=>['accepted','processing'].includes(t.state)).length}}</b></button><button @click="student?tickets('unrated'):go('knowledge')"><span>{{student?'等我评价':'待审核经验'}}</span><b>{{student?unrated.length:db.knowledge.filter(x=>x.status==='pending').length}}</b></button><button @click="student?show('incidents'):go('insights')"><span>{{student?'本校区进行中通报':'试用数据原单'}}</span><b>{{student?active.length:db.tickets.length}}</b></button></div>
<h2 class="home-label">{{student?'校园服务':'工作入口'}}</h2><div class="tiles"><button v-for="[icon,label,desc,key] in (student?studentTools:staffTools)" @click="tool(key)"><i><Icon :name="icon"/></i><strong>{{label}}</strong><small>{{desc}}</small><span>↗</span></button></div>
<div class="home-panes"><section class="panel"><div class="hd"><h2>{{student?'我的待办':'近期需要受理或安排'}}</h2><button class="link" @click="student?go('personal'):tickets()">查看全部 →</button></div><button class="ticket-row" v-for="t in actionable.slice(0,3)" @click="tickets('',t.id)"><span>{{t.location}} · {{t.category}}</span><em>{{statusLabels[t.state]}}</em></button><p v-if="!actionable.length" class="muted">当前没有此类待办。</p></section><section class="panel"><div class="hd"><h2>最近工单动态</h2><button class="link" @click="tickets()">查看工单 →</button></div><button v-for="t in recent" class="ticket-row" @click="tickets('',t.id)"><span>{{t.location}}<small class="rowid">{{t.id}}</small></span><em>{{statusLabels[t.state]}}</em></button></section></div>
<section v-if="liveEnabled" class="live-link"><div><b>和同学联机试办</b><p>创建独立试用房间，在两台设备上提交和处理同一张测试工单。</p></div><button @click="go('live')">进入联机试办 →</button></section></template>
<Services v-else-if="page==='services'" :initial-tab="tab" :default-campus="campus" @ask="ask" @map="map"/>
<MapDesk v-else-if="page==='map'" :seed="mapSeed" :campus="campus" @service="show"/>
<StudentCenter v-else-if="page==='personal'&&student" :db="db" :campus="campus" :mine="mine" @open-ticket="id=>tickets('',id)" @service="show" @ask="ask" @new-ticket="tickets('','',true)" @map="map" @answers="ask('')"/>
<StudentKnowledge v-else-if="page==='answers'&&student" :key="qIndex" :db="db" :campus="campus" :mine="mine" :initial-question="question" @service="show" @map="map" @new-ticket="tickets('','',true)"/>
<TicketDesk v-else-if="page==='tickets'" :tickets="db.tickets" :student="student" :campus="campus" :mine="mine" :selected-id="selectedId" :launch-new="launchNew" :catalog="catalog" :initial-state="initialState" :knowledge="db.knowledge" @select="id=>selectedId=id" @created="created" @draft="draft"/>
<Insights v-else-if="page==='insights'&&!student" :tickets="db.tickets" @open-ticket="id=>tickets('',id)"/>
<DataManager v-else-if="page==='data'&&!student" :db="db" @analyze="go('insights')"/>
<Operations v-else-if="page==='operations'&&!student" :campus="campus"/>
<Usage v-else-if="page==='usage'&&!student" @tickets="tickets()" @open-ticket="id=>tickets('',id)"/>
<ReviewDesk v-else-if="page==='knowledge'&&!student" :candidate="candidate" :campus="campus" @open-ticket="id=>tickets('',id)" @pick="tickets('closed')"/>
<LiveTrial v-else-if="page==='live'" :hosted="liveEnabled"/>
<footer class="site-foot">课程试用 · 校园业务与排班均使用演示数据。{{page==='live'?'联机记录仅在当前试用房间内共享。':'此工作区的操作保存在当前浏览器。'}}</footer>
</main></div></div></template>

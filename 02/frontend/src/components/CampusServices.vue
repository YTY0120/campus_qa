<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { authFetch } from '../auth'
import {changingWatch,loadWatches,setWatch,watchedIds,watchesReady,watchesError,type Incident} from '../incidentWatches'
import CampusCardGuides from './CampusCardGuides.vue'
import {dutySlot} from '../serviceDetails'
import type {Navigation} from '../mapApi'

type Tab = 'incidents' | 'rooms' | 'duties' | 'guides'
interface Room { id: number; campus: string; building: string; label: string; seats: number }
interface Duty { id: string; campus: string; role: string; location: string; tasks: string; start: string; end: string; department: string; channel: string }
const props = defineProps<{ initialTab?: Tab; defaultCampus?: string }>()
const emit = defineEmits<{ ask: [question: string]; map: [navigation:Navigation] }>()
const tabs: { key: Tab; name: string }[] = [
  { key: 'incidents', name: '故障通报' }, { key: 'rooms', name: '空闲教室' }, { key: 'duties', name: '服务值班' }, {key:'guides',name:'办事指南'}
]
const campuses = ['通州校区','中关村校区','苏州校区']
const initialDay = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date())
const tab = ref<Tab>(props.initialTab || 'incidents')
const campus = ref(props.defaultCampus || '通州校区')
const day = ref(initialDay), first = ref(3), last = ref(4), visitTime = ref('')
const incidents = ref<Incident[]>([]), rooms = ref<Room[]>([]), duties = ref<Duty[]>([])
const loading = ref(true), error = ref(''), building = ref(''), reload = ref(0)
const buildings = computed(() => [...new Set(rooms.value.map(r => r.building))])
const visibleRooms = computed(() => rooms.value.filter(r => !building.value || r.building === building.value))
watch(() => props.initialTab, val => { if (val) tab.value = val })
watch(() => props.defaultCampus, val => { if (val) campus.value = val })
watch([tab, campus, day, first, last, reload], async (_, __, onCleanup) => {
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  loading.value = true
  error.value = ''
  if(tab.value==='guides'){loading.value=false;return}
  const params = new URLSearchParams({campus:campus.value})
  if (tab.value !== 'incidents') params.set('day',day.value)
  if (tab.value === 'rooms') {
    params.set('first',String(first.value)); params.set('last',String(last.value))
  }
  const selected = tab.value
  try {
    if (selected !== 'incidents' && !day.value) throw Error('请选择日期。')
    if (selected === 'rooms' && first.value > last.value) throw Error('结束节次须等于或晚于开始节次。')
    const response = await authFetch('/api/services/' + selected + '?' + params, {signal:controller.signal})
    if (!response.ok) throw Error('暂时无法读取服务信息，请稍后重试。')
    const data = await response.json()
    if (controller.signal.aborted) return
    if (selected === 'incidents') incidents.value = data
    if (selected === 'duties') duties.value = data
    if (selected === 'rooms') {
      rooms.value = data
      if (!buildings.value.includes(building.value)) building.value = ''
    }
  } catch (failure) {
    if (!controller.signal.aborted) error.value = failure instanceof Error ? failure.message : '读取失败，请重试。'
  } finally {
    if (!controller.signal.aborted) loading.value = false
  }
}, {immediate:true})
function formatted(iso:string) {
  return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(iso))
}
</script>
<template>
<section class="services" aria-labelledby="campus-services-title">
  <header class="services-head">
    <div><h1 id="campus-services-title">校园运行服务</h1><p>查询设施通报、空闲教室、窗口值班和校园卡办事资料。</p></div>
    <label>查询校区<select v-model="campus"><option v-for="c in campuses" :key="c">{{c}}</option></select></label>
  </header>
  <nav class="services-tabs" aria-label="校园服务分类">
    <button v-for="item in tabs" :key="item.key" :aria-current="item.key===tab?'page':undefined"
      :class="{active:item.key===tab}" @click="tab=item.key">{{item.name}}</button>
  </nav>
  <CampusCardGuides v-if="tab==='guides'" :campus="campus" @ask="q=>emit('ask',q)" @map="m=>emit('map',m)"/>
  <div v-if="tab==='rooms'||tab==='duties'" class="service-filters">
    <label>查询日期<input v-model="day" type="date"></label>
    <label v-if="tab==='duties'">计划到访时间<input v-model="visitTime" type="time" aria-label="计划到访时间"></label>
    <template v-if="tab==='rooms'">
      <label>开始节次<select v-model.number="first"><option v-for="i in 12" :key="i" :value="i">第 {{i}} 节</option></select></label>
      <label>结束节次<select v-model.number="last"><option v-for="i in 12" :key="i" :value="i">第 {{i}} 节</option></select></label>
      <label>教学楼<select v-model="building"><option value="">全部教学楼</option><option v-for="b in buildings" :key="b">{{b}}</option></select></label>
    </template>
  </div>
  <div v-if="tab!=='guides'" class="service-body" :aria-busy="loading">
    <p v-if="loading" role="status" class="service-message">正在读取…</p>
    <div v-else-if="error" role="alert" class="service-message">{{error}} <button class="service-link" @click="reload++">重试</button></div>
    <template v-else-if="tab==='incidents'">
      <h2>本校区通报 <span>{{incidents.length}}</span></h2>
      <p v-if="watchesError" role="status" class="service-message">{{watchesError}} <button @click="loadWatches">重新读取</button></p>
      <article v-for="i in incidents" :key="i.id" class="service-record">
        <div class="service-meta"><span class="status" :class="{done:i.status==='resolved'}">{{i.status==='resolved'?'已恢复':'处理中'}}</span><span>{{i.kind}}</span><span>{{i.area}}</span></div>
        <h3>{{i.title}}</h3><p><template v-if="i.status==='resolved'">恢复前记录：</template>{{i.detail}}</p><small>{{i.department}} · {{formatted(i.updated_at)}} 更新</small>
        <button class="incident-follow" :disabled="!watchesReady||changingWatch.includes(i.id)" :aria-pressed="watchedIds.has(i.id)" @click="setWatch(i.id,!watchedIds.has(i.id))">{{watchedIds.has(i.id)?'已关注':'关注进展'}}</button>
      </article>
      <p v-if="!incidents.length" class="service-message">当前校区暂无故障通报。</p>
      <button class="service-link" @click="emit('ask',campus+'，我要报修')">我的情况不同，发起报修 →</button>
    </template>
    <template v-else-if="tab==='rooms'">
      <h2>整段空闲的教室 <span>{{visibleRooms.length}}</span></h2>
      <p class="service-hint">所选日期的第 {{first}} 至 {{last}} 节均在开放范围内且没有排课。实际开放及占用以现场为准。</p>
      <div class="service-grid"><article v-for="room in visibleRooms" :key="room.id" class="service-record room"><small>{{room.building}}</small><h3>{{room.label}} <span>室</span></h3><p>可容纳 {{room.seats}} 人</p>
        <button class="service-link" @click="emit('ask',campus+room.building+'怎么走？')">前往教学楼 →</button></article></div>
      <p v-if="!visibleRooms.length" class="service-message">该条件下没有可列出的演示教室，试试其他校区或节次。</p>
    </template>
    <template v-else>
      <h2>当日岗位 <span>{{duties.length}}</span></h2>
      <p v-if="visitTime && duties.length" class="service-hint">按 {{day}} {{visitTime}} 已发布的演示排班试算，临时调班请以窗口最新信息为准。</p>
      <article v-for="d in duties" :key="d.id" class="service-record"><div class="service-meta"><span>{{d.department}}</span><span>{{d.start}} – {{d.end}}</span></div><h3>{{d.role}}</h3><p v-if="visitTime" class="visit-answer"><strong>{{dutySlot(d.start,d.end,visitTime)}}</strong> · 计划 {{visitTime}} 到访</p>
        <dl><div><dt>值班地点</dt><dd>{{d.location}}</dd></div><div><dt>受理事项</dt><dd>{{d.tasks}}</dd></div><div><dt>联系渠道</dt><dd>{{d.channel}}</dd></div></dl></article>
      <p v-if="!duties.length" class="service-message">该校区当日暂无已发布的值班安排，能否办理待核实。</p>
    </template>
  </div>
  <p v-if="tab!=='guides'" class="service-note">课程演示数据 · {{tab==='rooms'?'示例周课表，不代表学校实际排课。':'由模拟后勤工作台维护。'}}</p>
</section>
</template>
<style scoped>
.incident-follow{font:inherit;font-size:12px;margin-left:12px;border:1px solid #d8bdc0;border-radius:5px;padding:4px 9px;background:white;color:#83384a;cursor:pointer}.incident-follow[aria-pressed=true]{background:#f6e8eb}

.services{width:min(1040px,100%);padding:clamp(22px,4vw,52px);margin-inline:auto;color:#302c2b}
.services-head{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;flex-wrap:wrap}
.services h1,.services h2,.services h3{margin:0;color:#392425}
.services h1{font:600 clamp(25px,3vw,41px)/1.25 'Noto Serif SC','Songti SC',serif}
.services-head p,.service-hint,.service-note,.service-message{color:#706661;line-height:1.7}
.services label{display:grid;gap:6px;font-size:12px;color:#655b56}
.services select,.services input{padding:8px 10px;border:1px solid #d4c9be;color:inherit;background:white;border-radius:5px;font:inherit;min-height:38px}
.services-tabs{display:flex;gap:18px;flex-wrap:wrap;margin-top:25px;border-bottom:1px solid #d9cfc6}
.services-tabs button,.service-link{border:0;background:transparent;font:inherit;color:#86343e;cursor:pointer;padding:10px 0}
.services-tabs button{border-bottom:3px solid transparent;color:#655b56}
.services-tabs button.active{border-color:#8e293b;color:#812537;font-weight:700}
.service-filters{display:flex;align-items:end;gap:14px;flex-wrap:wrap;padding:18px 0 5px}
.service-body{padding:22px 0 0}
.services h2{font-size:19px;margin-bottom:14px}.services h2 span{color:#827269;font-weight:400;font-size:14px}
.service-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr));gap:12px}
.service-record{border:1px solid #dfd6cf;border-radius:8px;padding:17px 20px;background:#fff;margin:0 0 10px;overflow-wrap:anywhere}
.service-meta{display:flex;align-items:center;gap:12px;color:#75665e;font-size:12px;flex-wrap:wrap}
.status{background:#f8e8dc;color:#7b4629;padding:3px 7px;border-radius:4px}.status.done{background:#e7eee9;color:#3e6450}
.services h3{font-size:18px;margin:8px 0}.service-record small,.service-note{font-size:12px;color:#746a64}
.service-record p{margin:6px 0 12px;line-height:1.65}.room h3{font-size:29px;color:#852d3c}.room h3 span{font-size:14px}
.service-record dl,.service-record dd{margin:0}.service-record dl div{display:flex;gap:15px;margin:6px 0}.service-record dt{font-size:13px;color:#786d65;white-space:nowrap}
.service-link{font-size:14px;text-decoration:underline;text-underline-offset:3px}.service-note{margin-top:18px}
@media(max-width:650px){.services{padding:20px 14px}.service-filters{gap:10px}.service-record{padding:14px}.services-tabs{gap:14px}.service-filters label{flex:1;min-width:85px}.service-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>

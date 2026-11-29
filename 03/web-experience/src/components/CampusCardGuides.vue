<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {authFetch} from '../auth'
import type {Navigation} from '../mapApi'

interface Guide {
  id:string; question:string; answer:string; campuses:string[]; topics:string[]; kind:'trial'|'reviewed'
  sources:{title:string;url:string;date:string}[]
  places:Record<string,{id:string;map_id:string;name:string}>
}
const props=defineProps<{campus:string}>()
const emit=defineEmits<{map:[value:Navigation]; ask:[question:string]}>()
const campuses=['通州校区','中关村校区','苏州校区']
const topics=['挂失','补办','充值','刷卡']
const topic=ref('挂失'), query=ref(''), comparison=ref(''), rows=ref<Guide[]>([]), busy=ref(true), error=ref('')
let controller:AbortController|undefined
const groups=computed(()=>[props.campus,...(comparison.value&&comparison.value!==props.campus?[comparison.value]:[])].map(campus=>({
  campus, rows:rows.value.filter(r=>r.topics.includes(topic.value)&&r.campuses.includes(campus)&&(r.question+r.answer).includes(query.value.trim()))
})))
watch(()=>props.campus,()=>{if(comparison.value===props.campus)comparison.value=''})
async function load(){
  controller?.abort();controller=new AbortController()
  busy.value=true; error.value=''
  try{
    const r=await authFetch('/api/services/guides',{signal:controller.signal})
    if(!r.ok)throw Error('办事指南暂时无法读取。')
    rows.value=await r.json()
  }catch(e){if(!controller.signal.aborted)error.value=e instanceof Error?e.message:'读取失败。'}
  finally{busy.value=false}
}
function map(row:Guide,campus:string){
  const place=row.places[campus]
  if(place) emit('map',{map_id:place.map_id,origin:null,destination:place.id,route:null})
}
function ask(row:Guide,campus:string){
  const question=row.question.includes(campus.replace('校区',''))? row.question : campus+'：'+row.question
  emit('ask',question)
}
onMounted(load);onBeforeUnmount(()=>controller?.abort())
</script>
<template><div class="guide">
  <h2>校园卡办事指南</h2>
  <div class="guide-tools"><label>办理事项<select v-model="topic"><option v-for="t in topics" :key="t">{{t}}</option></select></label>
    <label>搜索指南<input v-model="query" type="search" placeholder="输入问题或关键词"></label>
    <label>对比校区<select v-model="comparison"><option value="">仅当前校区</option><option v-for="c in campuses.filter(c=>c!==campus)" :key="c">{{c}}</option></select></label></div>
  <p v-if="busy" role="status">正在读取指南…</p><p v-else-if="error" role="alert">{{error}} <button @click="load">重试</button></p>
  <div v-else class="guide-groups" :class="{compare:groups.length>1}"><section v-for="g in groups" :key="g.campus">
    <h3>{{g.campus}} <small>{{g.rows.length}} 条</small></h3>
    <article v-for="r in g.rows" :key="r.id"><small>{{r.kind==='trial'?'初始试用资料':'官网资料 · 人工审核入库'}}</small><h4>{{r.question}}</h4><p>{{r.answer}}</p>
      <details v-if="r.sources.length"><summary>资料依据 · {{r.sources.length}} 项</summary><ul><li v-for="s in r.sources" :key="s.url">
        <a :href="s.url" target="_blank" rel="noopener noreferrer">{{s.title||'打开原文'}}</a><small v-if="s.date">　{{s.date}}</small>
      </li></ul></details>
      <footer><button v-if="r.places[g.campus]" @click="map(r,g.campus)">在地图查看{{r.places[g.campus].name}}</button><button @click="ask(r,g.campus)">在咨询中提问</button></footer>
    </article><p v-if="!g.rows.length" class="guide-empty">此校区暂无符合该条件的资料。</p>
  </section></div><p class="guide-note">请以原文和学校最新通知为准。资料发布日期仅供核对时效。</p>
</div></template>
<style scoped>
.guide{padding:20px 0}.guide h2,.guide h3,.guide h4{color:#392528;margin:0 0 12px}.guide h2{font-size:21px}.guide h3{font-size:17px}.guide h3 small{font-size:12px;font-weight:400}
.guide-tools{display:flex;gap:12px;flex-wrap:wrap;margin:15px 0 22px}.guide-tools label{display:grid;gap:5px;font-size:12px;color:#70635e}
.guide-tools input,.guide-tools select{background:white;border:1px solid #d8cdc2;border-radius:5px;padding:8px;color:#42332e;font:inherit}
.guide-groups{display:grid;gap:16px}.guide-groups.compare{grid-template-columns:repeat(2,minmax(0,1fr))}.guide article{border:1px solid #dfd4ce;background:#fff;padding:16px;margin-bottom:10px;border-radius:7px;overflow-wrap:anywhere}
.guide h4{font-size:16px;margin:7px 0}.guide p{line-height:1.65;margin:7px 0 12px}.guide small,.guide-note,.guide-empty{color:#796c65}.guide-note{font-size:12px}
.guide summary{color:#6d5a50;font-size:13px;cursor:pointer}.guide a,.guide footer button{color:#842c3d}.guide footer{display:flex;gap:15px;flex-wrap:wrap;margin-top:10px}
.guide footer button{font:inherit;font-size:13px;cursor:pointer;border:0;background:none;text-decoration:underline;padding:4px 0}
@media(max-width:720px){.guide-groups.compare{grid-template-columns:1fr}.guide-tools label{flex:1;min-width:110px}}
</style>

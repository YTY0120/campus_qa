<script setup lang="ts">
import { computed } from 'vue'
import { tickets, feedReady } from '../ticketFeed'
import type { CampusMapData, MapPlace } from '../mapApi'
import { inCampusPlace } from '../serviceDetails'
const props=defineProps<{map:CampusMapData;place:MapPlace}>()
const emit=defineEmits<{ask:[question:string];ticket:[id:string]}>()
const history=computed(()=>tickets.value.filter(t=>inCampusPlace(t.campus,t.location,props.map.campus,[props.place.name,...props.place.aliases])).sort((a,b)=>b.created_at.localeCompare(a.created_at)))
const prompt=computed(()=>{
  const base=props.map.campus+props.place.name
  if(props.place.kind==='教学楼')return base+'今天第三到第四节有哪些空闲教室？'
  if(props.place.kind==='服务中心')return base+'今天有哪些窗口值班？'
  if(props.place.kind==='食堂')return base+'有哪些餐饮服务资料？'
  return '怎么去'+base+'？'
})
</script>
<template><section class="place-info" :aria-label="place.name+'地点详情'">
  <small>{{map.campus}} · {{place.kind}}</small><h2>{{place.name}}</h2>
  <p v-if="place.aliases.length">又称{{place.aliases.join('、')}}</p>
  <p>图中定位：{{map.nodes[place.node]?.label || '建筑邻近路段'}}。</p>
  <button class="place-ask" @click="emit('ask',prompt)">问这个地点 →</button>
  <details class="place-history"><summary>我在此处的工单 <span v-if="feedReady">（{{history.length}}）</span></summary>
    <p v-if="!feedReady">正在读取本人工单…</p>
    <p v-else-if="!history.length">本人的工单里没有匹配到此地点名称的记录。</p>
    <button v-for="t in history" :key="t.id" @click="emit('ticket',t.id)">{{t.description}} <small>{{t.state_label}}</small></button>
  </details>
</section></template>
<style scoped>
.place-info{border:1px solid #ded1c7;background:#fffaf6;border-radius:7px;padding:14px 17px;margin:15px 0;line-height:1.55}
.place-info h2{font-size:18px;margin:4px 0;color:#412c2c}.place-info p{margin:3px 0;font-size:13px;color:#71635c}
.place-info small{font-size:12px;color:#78675e}.place-info button{background:transparent;color:#822d3d;border:0;cursor:pointer;font:inherit;text-align:start}
.place-info .place-ask{padding:8px 0;text-decoration:underline;text-underline-offset:3px}
.place-history{border-top:1px solid #e4d7ce;padding-top:8px}.place-history summary{cursor:pointer;font-size:13px}
.place-history button{padding:5px 0;display:block;overflow-wrap:anywhere}
</style>

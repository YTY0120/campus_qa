<script setup lang="ts">
import {computed,onMounted,onBeforeUnmount,ref} from 'vue'
import {tickets,feedReady,focusTicket,unreadIds} from '../ticketFeed'
import {watchedIncidents,changingWatch,watchesReady,watchesError,loadWatches,setWatch} from '../incidentWatches'
const emit=defineEmits<{tickets:[];incidents:[]}>()
const filter=ref<'resolved'|'rating'|'replies'>('resolved')
const groups=computed(()=>({
 resolved:tickets.value.filter(t=>t.state==='resolved'),
 rating:tickets.value.filter(t=>t.state==='closed'&&!t.rating),
 replies:tickets.value.filter(t=>unreadIds.value.includes(t.id))
}))
const filters=[{id:'resolved',label:'待确认结果'},{id:'rating',label:'可评价'},{id:'replies',label:'未读更新'}] as const
function open(id:string){focusTicket.value=id;emit('tickets')}
let timer=0
function refreshVisible(){if(document.visibilityState==='visible')void loadWatches()}
onMounted(()=>{refreshVisible();timer=window.setInterval(refreshVisible,30000);document.addEventListener('visibilitychange',refreshVisible)})
onBeforeUnmount(()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',refreshVisible)})
</script>
<template><section class="personal-progress"><header><h2>我的办理待办</h2><button @click="emit('tickets')">全部工单 →</button></header>
<div class="ps-filters" role="group" aria-label="办理待办类型"><button v-for="f in filters" :key="f.id" :aria-pressed="f.id===filter" @click="filter=f.id">{{f.label}} · {{ feedReady?groups[f.id].length:'…' }}</button></div>
<p v-if="!feedReady">正在读取个人工单…</p><p v-else-if="!groups[filter].length">暂无这类事项。</p>
<button v-for="t in groups[filter]" :key="t.id" class="ps-row" @click="open(t.id)"><b>{{t.location}} · {{t.category}}</b><span>{{t.state_label}} · {{t.id}} →</span></button>
</section><section class="personal-progress"><header><h2>我关注的通报</h2><button @click="emit('incidents')">查看校园通报 →</button></header>
<p v-if="watchesError" role="alert">{{watchesError}} <button @click="loadWatches">重新读取</button></p><p v-else-if="!watchesReady">正在读取…</p><p v-else-if="!watchedIncidents.length">在校园运行服务的楼栋通报中点击“关注进展”，可在这里查看最新状态。</p>
<article v-for="i in watchedIncidents" :key="i.id"><small>{{i.campus}} · {{i.area}} · {{ i.status==='active'?'处理中':'已恢复' }}</small><h3>{{i.title}}</h3><p>{{i.detail}}</p><button :disabled="changingWatch.includes(i.id)" @click="setWatch(i.id,false)">取消关注</button></article>
</section></template>
<style scoped>
.personal-progress{margin:18px 0;padding:18px 20px;border:1px solid #e5dcd1;border-radius:12px;background:#fffdf8;color:#45343b}.personal-progress header{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.personal-progress h2{font-size:18px;margin:0}.personal-progress h3{margin:5px 0;font-size:15px}.personal-progress p,.personal-progress small{font-size:13px;color:#746b64;line-height:1.6}.personal-progress button{cursor:pointer;border:1px solid #dccfc5;border-radius:6px;background:#fff;color:#7e3b4b;padding:5px 9px;font:inherit;font-size:12px}.ps-filters{display:flex;flex-wrap:wrap;gap:6px;margin:13px 0}.ps-filters button[aria-pressed=true]{background:#f6e8eb;border-color:#ca9ba5}.personal-progress .ps-row{border:0;border-top:1px solid #e9dfd6;border-radius:0;display:flex;justify-content:space-between;width:100%;text-align:left;gap:6px;flex-wrap:wrap;padding:10px 0;background:transparent}.ps-row b{font-size:14px}.personal-progress article{border-top:1px solid #e6ddd3;padding:12px 0;margin-top:8px}
</style>

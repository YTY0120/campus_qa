<script setup lang="ts">
import {computed,onBeforeUnmount,ref} from 'vue'
import {authFetch} from '../auth'
import {type Answer,type Campus} from '../api'

const modules = {knowledge:'有依据的问答', map:'校园地图', repair:'进入报修核对', rooms:'空闲教室', duties:'值班信息', incidents:'故障通报', clarify:'校区待确认', empty:'无匹配依据'}
type Module = keyof typeof modules
interface Fixture {title:string; question:string; campus:Campus; expected:Module; target:Campus; first?:string; firstCampus?:Campus}
const fixtures:Fixture[] = [
 {title:'校园卡办事地点',question:'中关村校区在哪里补办饭卡？',campus:'通州校区',expected:'knowledge',target:'中关村校区'},
 {title:'两个地标间问路',question:'从中关村东门到图书馆怎么走？',campus:'通州校区',expected:'map',target:'中关村校区'},
 {title:'报修意图',question:'宿舍水龙头漏水，帮我报修',campus:'通州校区',expected:'repair',target:'通州校区'},
 {title:'跨校区追问',first:'通州饭卡刷不了联系谁？', firstCampus:'通州校区',question:'中关村呢？',campus:'通州校区',expected:'knowledge',target:'中关村校区'},
 {title:'连续空闲节次',question:'今天通州有哪些教室第三、四节连续空闲？',campus:'中关村校区',expected:'rooms',target:'通州校区'},
 {title:'查询当天值班',question:'今天通州维修服务的值班岗位是谁？',campus:'通州校区',expected:'duties',target:'通州校区'},
 {title:'楼栋故障通报',question:'通州学宿1号楼停水了，有故障通报吗？',campus:'通州校区',expected:'incidents',target:'通州校区'}
]
const campuses:Campus[]=['通州校区','中关村校区','苏州校区']
const selected=ref(0),question=ref(''),campus=ref<Campus>('通州校区'),target=ref<Campus>('通州校区'),expected=ref<Module>('knowledge')
const response=ref<Answer|null>(null),error=ref(''),busy=ref(false)
let controller:AbortController|null=null
function choose(index:number){
 const item=fixtures[index]
 selected.value=index;question.value=item.question;campus.value=item.campus;expected.value=item.expected;target.value=item.target
 response.value=null;error.value=''
}
choose(0)
const resultModule=computed<Module|null>(()=>{
 const r=response.value
 if(!r) return null
 if(r.service_kind) return r.service_kind
 if(r.action==='map'||r.action==='repair')return r.action
 if(r.status==='needs_clarification')return 'clarify'
 if(r.evidence.length || r.web_sources?.length) return 'knowledge'
 return 'empty'
})
const storedExpectation=ref({module:expected.value,campus:target.value})
const passed=computed(()=>{
 const r=response.value, e=storedExpectation.value
 const requiredStatus=e.module==='clarify'?'needs_clarification':e.module==='empty'?'no_evidence':'answered'
 return !!r && resultModule.value===e.module && r.campus===e.campus && r.status===requiredStatus &&
   (e.module!=='map'||!!r.navigation?.route) && (e.module!=='repair'||r.repair_mode==='create')
})
async function run(){
 if(busy.value || !question.value.trim()) return
 busy.value=true;response.value=null;error.value=''
 storedExpectation.value={module:expected.value,campus:target.value}
 const fixture=fixtures[selected.value], params=new URLSearchParams({evaluation:'true'})
 if(fixture.first && fixture.firstCampus){params.set('previous_question',fixture.first);params.set('previous_campus',fixture.firstCampus)}
 const abort=new AbortController();controller=abort
 const timer=setTimeout(()=>abort.abort(),150000)
 try{
   const r=await authFetch('/api/chat?'+params,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({campus:campus.value,question:question.value.trim()}),signal:abort.signal})
   const d=await r.json();if(!r.ok)throw Error(d?.detail?.message||'问答接口暂未返回结果。')
   response.value=d
 }catch(e){error.value=e instanceof Error?e.message:'未能完成本次验收。'}
 finally{clearTimeout(timer);busy.value=false;controller=null}
}
onBeforeUnmount(()=>controller?.abort())
</script>
<template><section class="route-lab">
<header><h1>问答验收台</h1><p>选择场景或改写问题，比较预期模块与问答接口的实际返回。每次单独运行，不保存咨询、偏好或工单。</p></header>
<div class="lab-grid"><aside aria-label="验收场景"><h2>场景</h2><button v-for="(f,i) in fixtures" :key="f.title" :aria-pressed="i===selected" :disabled="busy" @click="choose(i)">{{f.title}}</button></aside>
<div class="lab-work"><form @submit.prevent="run">
<p v-if="fixtures[selected].first" class="lab-first">前一轮先问「{{fixtures[selected].first}}」</p>
<label>测试问题<textarea v-model="question" required maxlength="2000" rows="3" :disabled="busy" @input="response=null"/></label>
<div class="lab-fields"><label>输入框当前校区<select v-model="campus" :disabled="busy" @change="response=null"><option v-for="c in campuses" :key="c">{{c}}</option></select></label>
<label>预期模块<select v-model="expected" :disabled="busy" @change="response=null"><option v-for="(label,value) in modules" :key="value" :value="value">{{label}}</option></select></label>
<label>预期回答校区<select v-model="target" :disabled="busy" @change="response=null"><option v-for="c in campuses" :key="c">{{c}}</option></select></label></div>
<button class="lab-run" :disabled="busy||!question.trim()">{{busy?'正在运行…':'运行本次验收'}}</button></form>
<p v-if="error" role="alert">{{error}}</p>
<section v-if="response && resultModule" class="lab-result" aria-live="polite">
<h2>{{passed?'符合预期':'与预期有差异'}}</h2>
<dl><div><dt>实际模块</dt><dd>{{modules[resultModule]}}</dd></div><div><dt>实际校区</dt><dd>{{response.campus}}</dd></div></dl>
<p v-if="response.navigation?.route">{{response.navigation.route.origin.name}} → {{response.navigation.route.destination.name}}</p>
<p v-if="resultModule==='repair'">已识别报修入口。本次未调用工单提交接口。</p>
<details open><summary>接口答复</summary><p class="lab-text">{{response.answer}}</p></details>
<ul v-if="response.evidence.length"><li v-for="e in response.evidence" :key="e.qa_id">{{e.question}} · {{e.sources[0]?.title || e.qa_id}}</li></ul>
<p v-if="response.web_sources?.length">官网检索依据：{{response.web_sources.map(s=>s.title).join('、')}}</p>
<small>本次比较分流、校区与所需结果是否返回；回答内容可结合资料继续核对。</small>
</section></div></div></section></template>
<style scoped>
.route-lab{margin:0 auto;width:100%;max-width:1180px;padding:clamp(18px,4vw,52px);overflow:auto}
.route-lab h1{font-family:"Noto Serif SC",serif;font-size:clamp(27px,3.5vw,41px);margin:0 0 8px;color:#632e36}
.route-lab header>p{font-size:15px;line-height:1.75;color:#6b625c;margin:0 0 23px}
.lab-grid{display:grid;grid-template-columns:minmax(140px,200px) minmax(0,1fr);gap:16px}
.lab-grid aside,.lab-work{min-width:0;align-self:start;background:#fff;border:1px solid #e2dad3;padding:16px;border-radius:12px}
.lab-grid h2{font-size:16px;margin:0 0 12px}
.lab-grid aside button{width:100%;text-align:left;border:0;background:transparent;border-radius:6px;padding:9px 11px;font:inherit;font-size:14px;cursor:pointer}
.lab-grid aside button[aria-pressed=true]{background:#f8ebed;color:#8d293a;font-weight:600}.lab-work label{font-size:13px;display:grid;gap:5px}
.lab-work textarea,.lab-work select{width:100%;min-width:0;font:inherit;padding:9px;border:1px solid #d8cec7;border-radius:7px;background:#fff}
.lab-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:13px 0}
.lab-run{border:0;background:#8b293b;color:white;border-radius:8px;padding:9px 16px;font:inherit;font-weight:600;cursor:pointer}
.lab-result{margin-top:18px;padding-top:15px;border-top:1px solid #ddd3cb}.lab-result dl{display:flex;gap:28px}.lab-result dt,.lab-result small,.lab-first{font-size:12px;color:#756761}
.lab-result dd{margin:3px 0}.lab-text{white-space:pre-wrap;line-height:1.7}.route-lab [role=alert]{color:#9a2633}
@media(max-width:780px){.lab-grid{grid-template-columns:1fr}.lab-grid aside{display:flex;flex-wrap:wrap;gap:4px}.lab-grid aside h2{width:100%}.lab-grid aside button{width:auto}.lab-fields{grid-template-columns:1fr 1fr}}
</style>

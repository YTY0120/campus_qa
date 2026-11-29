<script setup>
import { computed, ref, watch } from 'vue'
import Icon from './AppIcon.vue'
import { answerFor, followUp, knowledgeCatalog, saveAnswer, shortDate, studentSpace } from '../student-utils'

const props=defineProps({db:{type:Object,required:true},campus:{type:String,required:true},mine:{type:String,required:true},initialQuestion:{type:String,default:''}})
const emit=defineEmits(['service','new-ticket','map'])
const space=computed(()=>studentSpace(props.db,props.mine))
const query=ref(''),current=ref(null),message=ref(''),topic=ref('全部'),libraryQuery=ref(''),showAll=ref(false)
const topics=['全部','校园卡','餐饮','后勤经验']
const items=computed(()=>knowledgeCatalog(props.db,props.campus))
const catalog=computed(()=>items.value.filter(r=>{
  const isCard=/卡|消费限额|二维码|密码|NFC/.test(r.category)
  const fits=topic.value==='全部'||(topic.value==='后勤经验'?r.kind==='后勤审核经验':r.kind!=='后勤审核经验'&&(topic.value==='校园卡'?isCard:!isCard))
  return fits&&(r.question+' '+r.answer).toLowerCase().includes(libraryQuery.value.trim().toLowerCase())
}))
const visibleItems=computed(()=>showAll.value?catalog.value:catalog.value.slice(0,5))
const saved=computed(()=>!!current.value&&space.value.saved.some(r=>r.id===current.value.id))
const prompts=['饭卡丢了怎么办？','今天第三到第四节有哪些空闲教室？','今天维修服务有什么值班岗位？','学宿1号楼有停水通报吗？']
function showEntry(entry){current.value=entry;query.value=entry.question;message.value=''}
function run(value=query.value,scope=props.campus){
 const text=value.trim().slice(0,500)
 if(!text)return
 const context=followUp(current.value,text)
 const answer=answerFor(context||text,scope,props.db)
 if(context){answer.contextQuestion=context;answer.question=text}
 const existing=space.value.history.find(e=>e.campus===answer.campus&&e.question===text&&e.answer===answer.answer&&e.source===answer.source)
 const entry={...answer,id:existing?.id||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''),at:new Date().toISOString()}
 space.value.history=[entry,...space.value.history.filter(e=>e.id!==entry.id)].slice(0,90)
 showEntry(entry)
}
function openInitial(q){
 const s=space.value,id=s.resumeId
 if(id){
   const entry=[...s.history,...s.saved].find(r=>r.id===id)
   s.resumeId=''
   if(entry&&(!q||q===entry.question)){showEntry(entry);return}
 }
 if(q?.trim())run(q)
}
watch(()=>[props.mine,props.initialQuestion],([,q])=>{current.value=null;query.value='';openInitial(q)},{immediate:true})
watch(()=>props.campus,()=>{current.value=null;query.value='';message.value='';libraryQuery.value='';topic.value='全部';showAll.value=false})
watch([topic,libraryQuery],()=>showAll.value=false)
function nextAction(a){
 if(a.type==='map')emit('map',a.nav)
 else if(a.type==='service')emit('service',a.tab,current.value.campus)
 else if(a.type==='new-ticket')emit('new-ticket')
}
function toggleSave(){if(!current.value)return;message.value=saveAnswer(space.value,current.value)?'已保存，可在个人中心回看。':'已取消收藏。'}
async function copy(){
 const e=current.value
 if(!e)return
 const text=[e.question,e.campus,e.answer,e.source,...e.sources.map(s=>s.title+' '+s.url)].join('\n')
 try {
  if(navigator.clipboard?.writeText) await navigator.clipboard.writeText(text)
  else { const tmp=document.createElement('textarea');tmp.value=text;tmp.style.position='fixed';tmp.style.left='-120vw';document.body.append(tmp);tmp.select();const ok=document.execCommand('copy');tmp.remove();if(!ok)throw Error() }
  message.value='回答和依据已复制。'
 }catch{message.value='浏览器未允许复制，可以选中回答和来源手动复制。'}
}
</script>
<template><section class="sk" aria-labelledby="sk-title">
  <header class="sk-head"><div><h1 id="sk-title">校园知识问答</h1><p>查办事依据、找服务窗口，或接着上次的问题提问。</p></div><span><Icon name="map"/>{{campus}}</span></header>
  <div class="sk-layout"><div class="sk-main">
    <div class="sk-search"><form @submit.prevent="run()"><Icon name="chat"/><input v-model="query" type="search" aria-label="咨询问题" placeholder="输入事项、地点或想了解的办理环节" maxlength="500" required><button class="sk-primary" type="submit">查询</button></form>
      <div class="sk-examples"><button v-for="p in prompts" :key="p" @click="run(p)">{{p}}</button></div>
    </div>
    <article v-if="current" class="sk-answer" aria-live="polite"><header><span class="sk-tag">{{current.source}}</span><small>{{current.campus}}</small></header>
      <h2>{{current.question}}</h2><p v-if="current.matchedTitle&&current.question!==current.matchedTitle" class="sk-match">匹配条目 · {{current.matchedTitle}}</p>
      <p v-if="current.contextQuestion" class="sk-match">沿用咨询事项 · {{current.contextQuestion}}</p><p class="sk-body">{{current.answer}}</p>
      <div v-if="current.sources.length" class="sk-sources"><h3>回答依据</h3><a v-for="s in current.sources" :key="s.url" :href="s.url" target="_blank" rel="noopener noreferrer">{{s.title||'打开原文'}} <Icon name="external"/></a></div>
      <div class="sk-actions"><button v-if="current.action" @click="nextAction(current.action)">{{current.action.label}} →</button><button @click="toggleSave" :aria-pressed="saved"><Icon name="star"/>{{saved?'已收藏':'收藏回答'}}</button><button @click="copy"><Icon name="copy"/>带来源复制</button></div>
      <small v-if="message" role="status">{{message}}</small>
      <div v-if="current.related.length" class="sk-follow"><b>继续了解</b><button v-for="p in current.related" :key="p" @click="run(p,current.campus)">{{p}} <span>→</span></button></div>
    </article>
    <section class="sk-library"><header><h2>按事项找资料</h2><small>{{catalog.length}} 条</small></header>
      <div class="sk-filter"><div role="group" aria-label="资料主题"><button v-for="t in topics" :key="t" :class="{active:t===topic}" :aria-pressed="t===topic" @click="topic=t">{{t}}</button></div><input v-model="libraryQuery" type="search" aria-label="筛选资料" placeholder="筛选资料标题或正文"></div>
      <div v-if="!catalog.length" class="sk-empty">当前条件下暂无资料。</div>
      <button v-for="r in visibleItems" class="sk-item" :key="r.id" @click="run(r.question)"><div><span>{{r.category}} · {{r.kind}}</span><b>{{r.question}}</b></div><Icon name="right"/></button>
      <button v-if="catalog.length>5" class="sk-link" @click="showAll=!showAll">{{showAll?'收起':'查看其余 '+(catalog.length-5)+' 条'}}</button>
    </section>
  </div><aside class="sk-history"><h2><Icon name="trace"/>最近咨询</h2><p v-if="!space.history.length" class="sk-empty">查询过的问题会保存在这里。</p>
    <button v-for="r in space.history.slice(0,7)" :key="r.id" class="sk-item" @click="showEntry(r)"><div><span>{{r.campus}} · {{shortDate(r.at)}}</span><b>{{r.question}}</b></div></button>
  </aside></div>
</section></template>
<style scoped>
.sk{color:#36272b}.sk *, .sk *:after,.sk *:before{box-sizing:border-box}.sk h1,.sk h2,.sk h3,.sk p{margin:0}.sk h1{font:650 clamp(28px,3vw,42px)/1.25 "Noto Serif SC","Songti SC",serif}.sk h2{font-size:19px;line-height:1.5}.sk h3{font-size:14px}.sk svg{width:17px;height:17px;flex:none}.sk-head,.sk-answer>header,.sk-library>header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.sk-head{margin:4px 0 22px}.sk-head p{margin-top:8px;color:#766d67}.sk-head>span,.sk-tag,.sk-history h2,.sk-actions button,.sk-sources a{display:inline-flex;align-items:center;gap:7px}.sk-head>span{font-size:13px;color:#704850}.sk-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(190px,.34fr);gap:16px}.sk-main{display:grid;align-content:start;gap:15px;min-width:0}.sk-search,.sk-history,.sk-answer,.sk-library{border:1px solid #e2d9d1;border-radius:13px;padding:clamp(16px,2vw,26px);background:#fffefb;min-width:0}.sk-history{align-self:start}.sk-search form{display:flex;align-items:center;gap:8px}.sk-search input,.sk-filter input{min-width:0;border:1px solid #d8cfc8;border-radius:6px;background:#fff;padding:10px;color:#372c2d}.sk-search input{width:100%;flex:1}.sk button{font:inherit}.sk-primary{background:#823348;color:#fff;border-color:#823348}.sk-examples,.sk-actions,.sk-filter,.sk-filter>div{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.sk-examples{margin-top:13px}.sk-examples button,.sk-filter button{font-size:12px;border:1px solid #e3d9d1;padding:5px 8px;background:#faf7f2}.sk-filter button.active,.sk-actions button[aria-pressed=true]{background:#f3e5e8;color:#792b3e;border-color:#b9808b}.sk-filter{justify-content:space-between;margin:14px 0}.sk-filter input{max-width:100%;padding:7px;font-size:13px}.sk-tag{background:#f3e5e8;color:#772f40;border-radius:5px;padding:4px 8px;font-size:12px}.sk-answer h2{margin-top:12px}.sk-answer small,.sk-library small,.sk-match,.sk-item span{font-size:12px;color:#786a69}.sk-match{margin-top:4px!important}.sk-body{white-space:pre-line;line-height:1.8;margin:14px 0!important;overflow-wrap:anywhere}.sk-sources{display:grid;gap:6px;padding:12px;border-left:3px solid #a27755;background:#f7f3ec}.sk-sources a{color:#684039;font-size:13px;overflow-wrap:anywhere}.sk-actions{margin:16px 0 6px}.sk-actions button,.sk-link{font-size:13px;padding:6px 10px}.sk-follow{margin-top:14px;padding-top:12px;border-top:1px solid #e8dfd8;display:grid;gap:5px}.sk-follow b{font-size:12px;color:#746861}.sk-follow button,.sk-item{border:0;border-radius:0;background:transparent;text-align:left;padding:8px 0;width:100%;color:#4f383e;display:flex;align-items:center;justify-content:space-between;gap:12px}.sk-follow button{font-size:13px}.sk-item{padding:12px 0;border-top:1px solid #ece4dd}.sk-item>div{min-width:0}.sk-item span,.sk-item b{display:block;overflow-wrap:anywhere}.sk-item b{font-size:14px;margin-top:4px;line-height:1.55}.sk-item svg{color:#97747a}.sk-empty{font-size:13px;color:#796d66;line-height:1.7;padding:10px 0}.sk-history h2{margin-bottom:12px}.sk-link{margin-top:8px}.sk button:hover{text-decoration:underline;text-underline-offset:3px}.sk-search form>svg{color:#8c4b59}
@media(max-width:850px){.sk-layout{grid-template-columns:1fr}.sk-history{width:100%}}@media(max-width:460px){.sk-search form>svg{display:none}.sk-filter input{width:100%}.sk-head{align-items:flex-start}.sk-search,.sk-answer,.sk-history,.sk-library{padding:14px}}
</style>

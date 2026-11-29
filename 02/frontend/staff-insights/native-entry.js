import {createApp, h, ref} from 'vue'
import Insights from './components/Insights.vue'
import './native.css'

const mountPoint=document.getElementById('insights-app')
const bridge=window.campusInsightsBridge
const rows=ref([]),error=ref(''),busy=ref(false),loaded=ref(false)
let account=null,app=null,active=false,version=0
async function refresh(){
 const request=++version,id=bridge.accountId()
 if(!id||!active)return
 busy.value=true;error.value=''
 try {
  const result=await bridge.rows()
  if(request!==version||!active||bridge.accountId()!==id)return
  rows.value=result;loaded.value=true
 } catch(failure) {
  if(request===version)error.value=failure.message||'读取失败，请重试。'
 } finally {
  if(request===version)busy.value=false
 }
}
function release(){
 version++;if(app)app.unmount()
 app=null;account=null;rows.value=[];loaded.value=false;error.value='';busy.value=false
}
function toggle(tab){
 const id=bridge.accountId()
 if(account&&account!==id)release()
 active=tab==='insights'&&!!id
 if(!active){version++;busy.value=false;return}
 if(!app){
  account=id
  app=createApp({
   setup(){return ()=>[
    h('div',{class:'ins-native-toolbar'},[h('small','统计范围为当前账号所属部门'),h('button',{onClick:refresh,disabled:busy.value},busy.value?'正在读取…':'刷新数据')]),
    error.value ? h('p',{role:'alert'},error.value) : null,
    loaded.value ? h(Insights,{tickets:rows.value,scopeKey:account,onOpenTicket:id=>bridge.open(id)}) : null
   ]}
  })
  app.mount(mountPoint)
 }
 refresh()
}
window.addEventListener('campus:staff-tab',e=>toggle(e.detail))
if(!mountPoint.hidden)toggle('insights')

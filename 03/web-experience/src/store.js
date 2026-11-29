import { reactive, ref, watch } from 'vue'
import fixtures from './fixtures.json'

import { demonstrationTickets, normalizeLegacy, campuses } from './demoData'
export { campuses }
export function dayISO(d=new Date()){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}
export const today=dayISO()
const stamp=()=>new Date().toISOString()
const key='ruc-campus-interactive-v3'
const plusDay=(n)=>dayISO(new Date(Date.now()+n*86400000))
function initial(){
 return {incidents:fixtures.incidents.map(i=>({...i,updated_at:stamp()})),duties:fixtures.duties.map(d=>({...d,day:plusDay(d.offset)})),
 tickets:[{id:'HQ-DEMO-01',campus:campuses[0],location:'公学一楼 101 室',description:'投影仪打开后显示无信号。',state:'processing',materials:[],comments:[],events:['学生已提交','工作人员已受理','已安排演示维修员']},
 {id:'HQ-DEMO-02',campus:campuses[0],location:'学宿1号楼公共区域',description:'公共走廊的照明灯不亮。',state:'closed',materials:[],comments:[],events:['已提交','已受理','已完成检修','学生已确认解决']}],
 knowledge:[], profile:{}}
}
let stored
try{stored=JSON.parse(localStorage.getItem(key))}catch{}
const snapshot=stored?.tickets && Array.isArray(stored?.incidents) ? stored : initial()
if(snapshot.schemaVersion!==4){
 snapshot.tickets=snapshot.tickets.map(normalizeLegacy)
 const seen=new Set(snapshot.tickets.map(t=>t.id))
 snapshot.tickets.push(...demonstrationTickets().filter(t=>!seen.has(t.id)))
 snapshot.schemaVersion=4
}
export const db=reactive(snapshot)
export const saveError=ref('')
function persist(){
 try{localStorage.setItem(key,JSON.stringify(db));saveError.value=''}
 catch{saveError.value='当前浏览器未能保存最近操作。请在关闭前到数据管理导出工作区备份，或释放浏览器存储空间。'}
}
persist()
watch(db,persist,{deep:true,flush:'post'})
export const catalog=fixtures.catalog
export function available(campus,day,first,last){
 const weekday=new Date(day+'T12:00:00Z').getUTCDay()||7
 return fixtures.rooms.filter(r=>r.campus===campus && first>=r.opens && last<=r.closes && first<=last && !fixtures.lessons.some(l=>l.room_id===r.id&&l.weekday===weekday&&l.period>=first&&l.period<=last))
}
export const trial=fixtures.trial
export function guideData(params){
 const q=params.get('topic')||params.get('category')||'',campus=params.get('campus')
 const word=({loss:'挂失',replacement:'补办',recharge:'充值',failure:'刷不了'})[q]||q
 return trial.filter(r=>(!campus || r.campuses.includes(campus)) && (!word||word==='全部'||r.question.includes(word)||r.category.includes(word)))
}
const original=window.fetch.bind(window)
window.fetch=async(input,init)=>{
 const url=new URL(input instanceof Request?input.url:String(input),location.href),p=url.searchParams
 if((location.protocol!=='file:' && url.origin!==location.origin)||!url.pathname.startsWith('/api/services/'))return original(input,init)
 const campus=p.get('campus'),day=p.get('day')
 let result
 switch(url.pathname.split('/').at(-1)){
 case 'incidents': result=db.incidents.filter(x=>x.campus===campus);break
 case 'duties': result=db.duties.filter(x=>x.campus===campus&&x.day===day);break
 case 'rooms': result=available(campus,day,Number(p.get('first')),Number(p.get('last')));break
 case 'guides': result=fixtures.guides;break
 default: result=[]
 }
 return Response.json(result)
}
export const uid=()=>globalThis.crypto?.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')

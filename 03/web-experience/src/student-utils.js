import fixtures from './fixtures.json'
import maps from './places.json'

const campuses = ['通州校区', '中关村校区', '苏州校区']
const dayMs = 86400000
const stateLabels = {submitted:'待受理', accepted:'已受理', processing:'处理中', resolved:'待本人确认', closed:'已办结', cancelled:'已取消'}
export const ticketState = state => stateLabels[state] || '待核对'

export function studentSpace(db, id) {
  if (!db.studentDesk) db.studentDesk = {}
  if (!db.studentDesk[id]) db.studentDesk[id] = {history:[], saved:[], watched:[], resumeId:''}
  return db.studentDesk[id]
}
export function shortDate(iso) {
  const date = new Date(iso)
  if (!iso || Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('zh-CN', {month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Shanghai',hour12:false})
}
function dayISO(date) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(date)
}
function requestedDay(q) {
  const explicit=q.match(/\b(\d{4}-\d{2}-\d{2})\b/)
  if(explicit) return explicit[1]
  const offset=q.includes('后天')?2:q.includes('明天')?1:q.includes('昨天')?-1:0
  return dayISO(new Date(Date.now()+dayMs*offset))
}
function period(n) {
  const digits='〇一二三四五六七八九十'
  if (/^\d+$/.test(n)) return Number(n)
  if (n.startsWith('十')) return 10+(digits.indexOf(n[1])>0?digits.indexOf(n[1]):0)
  return digits.indexOf(n)
}
export function periodRange(q) {
  const range=q.match(/第?([一二三四五六七八九十\d]+)\s*节?\s*(?:到|至|和|、|与|[-－~～—])\s*第?([一二三四五六七八九十\d]+)\s*节/)
  if(range)return [period(range[1]),period(range[2])]
  const one=q.match(/第([一二三四五六七八九十\d]+)\s*节/)
  return one?[period(one[1]),period(one[1])]:null
}
const terms = [
  ['饭卡','校园卡','餐卡'],['丢了','丢失','弄丢','遗失','挂失'],['补卡','换卡','补办','补领'],
  ['没有到账','没到账','未到账'],['发票','票据'],['刷不了','用不了','异常','不成功'],['热线','电话','联系'],
  ['灯不亮','灯坏','灯管','照明','路灯'],['漏水','渗水','滴水'],['投影仪','投影设备','投影'],
  ['虚拟卡','二维码'],['食堂','餐厅'],['余额','余款']
]
function norm(x) {
  let s=(x||'').toLowerCase().normalize('NFKC')
  for(const c of campuses)s=s.replaceAll(c,'').replaceAll(c.replace('校区',''),'')
  for(const synonyms of terms) for(const word of [...synonyms].sort((a,b)=>b.length-a.length))s=s.replaceAll(word, synonyms[0])
  return s.replace(/[\s\p{P}\p{S}]/gu,'').replace(/请问|我想问|怎么办|如何|可以|怎么|什么|哪些|哪里|怎样|在哪儿|能否|有没有|吗|呢|请帮我|今天|明天|的/g,'')
}
function score(question,text,category) {
  const q=norm(question),title=norm(text),cat=norm(category)
  if (!q||!title)return 0
  if(q===title)return 1000
  if(q.length>=3&&title.includes(q))return 80+q.length
  if(title.length>=3&&q.includes(title))return 85+title.length
  const meaningful=q.replaceAll('饭卡','')
  if(meaningful.length<2)return 0
  const grams=new Set(Array.from({length:meaningful.length-1},(_,i)=>meaningful.slice(i,i+2)))
  let overlap=0
  for(const gram of grams) if(title.includes(gram))overlap+=1;else if(cat.includes(gram))overlap+=.55
  if(overlap<1 || overlap/grams.size<.18)return 0
  return 6*overlap/Math.sqrt(Math.max(3,title.length)) + (title.includes('饭卡')&&q.includes('饭卡')?.28:0)
}
export function knowledgeCatalog(db,campus) {
  const guides=new Map(fixtures.guides.map(x=>[x.id,x]))
  return [
    ...(db.knowledge||[]).filter(k=>k.status==='approved'&&(k.campus===campus||k.campuses?.includes(campus))).map(k=>({...k,id:'staff-'+k.id,kind:'后勤审核经验',category:'后勤处理',sources:[],place:null})),
    ...fixtures.trial.filter(row=>row.campuses.includes(campus)).map(row=>({...row,id:row.qa_id,kind:'校园试用资料',place:guides.get(row.qa_id)?.places?.[campus]||null}))
  ]
}
export function followUp(previous, question) {
  if (!previous) return null
  const text=question.trim(),currentCampus=campuses.find(c=>text.includes(c.replace('校区','')))
  const rest=text.replace(/中关村(?:校区)?|通州(?:校区)?|苏州(?:校区)?|[\s，。？?！!]|那|换成|换到|呢|的情况|如果是/g,'')
  const day=rest.match(/今天|明天|后天|昨天|\d{4}-\d{2}-\d{2}/)?.[0]
  const justTime=day&&rest===day,justCampus=currentCampus&&!rest
  if(!justCampus&&!(justTime&&['rooms','duties'].includes(previous.action?.tab)))return null
  let prior=(previous.contextQuestion||previous.question).replace(/中关村(?:校区)?|通州(?:校区)?|苏州(?:校区)?/g,'')
  if(day)prior=day+prior.replace(/今天|明天|后天|昨天|\d{4}-\d{2}-\d{2}/g,'')
  return (currentCampus||previous.campus)+' '+prior
}

export function answerFor(question,defaultCampus,db) {
  const q=question.trim(), explicit=campuses.find(c=>q.includes(c.replace('校区','')))
  const campus=explicit||defaultCampus,day=requestedDay(q)
  const base={campus,question:q,answer:'',source:'',sources:[],action:null,related:[],matchedTitle:''}
  const service=(kind,label,text,source,more=[])=>({...base,answer:text,source,action:{type:'service',tab:kind,label},related:more})
  if(/帮我报修|我要报修|提交报修|发起报修|新建报修|申请报修/.test(q))
    return {...base,answer:'请填写地点和故障现象，也可以附上照片。提交后可在自己的工单里查看办理进度、补充说明和确认处理结果。',source:'校园服务办理说明',action:{type:'new-ticket',label:'填写报修单'}}
  if(/空闲教室|自习室|自习|空教室|教室.{0,9}空/.test(q)){
    const range=periodRange(q)
    if(!range) return service('rooms','选择日期与节次','请指定日期和希望连续使用的节次。系统会同时检查教室开放范围和演示周课表。','示例教室与周课表',['今天第三到第四节有哪些空闲教室？','明天第七节有哪些空闲教室？'])
    const [a,b]=range, date=new Date(day+'T12:00:00Z'), weekday=date.getUTCDay()||7
    if(Number.isNaN(date.getTime())||dayISO(date)!==day)return service('rooms','调整日期','这个日期无效，请重新输入有效日期。','演示课表查询条件')
    if(a<1||b>12||a>b||!/^\d{4}-\d{2}-\d{2}$/.test(day))return service('rooms','调整查询条件','请输入 1 至 12 节范围内的起止节次，结束节次应晚于或等于开始节次。','演示课表查询条件')
    const rooms=fixtures.rooms.filter(r=>r.campus===campus&&r.opens<=a&&r.closes>=b&&!fixtures.lessons.some(l=>l.room_id===r.id&&l.weekday===weekday&&l.period>=a&&l.period<=b))
    const list=rooms.map(r=>r.building+' '+r.label+' 室（'+r.seats+' 座）').join('、')
    return service('rooms','打开教室查询',day+' 第 '+a+' 至 '+b+' 节'+(rooms.length?'整段空闲的示例教室共 '+rooms.length+' 间：'+list+'。':'没有查到整段空闲的示例教室。')+' 实际开放情况以现场为准。','示例教室与周课表')
  }
  if(/故障通报|停水|没水|断电|停电|断网|供水检修|通报/.test(q)){
    const candidates=(db.incidents||[]).filter(i=>i.campus===campus)
    const area=q.match(/(?:学宿|宿舍|教学)?\s*[一二三四五六七八九十\d]+\s*(?:号楼|栋)/)?.[0]
    const kind=/水/.test(q)?'水':/电/.test(q)?'电':/网/.test(q)?'网':''
    const rows=candidates.filter(i=>(!area||String(i.area).includes(area))&&(!kind||(i.kind+i.title+i.detail).includes(kind)))
    const content=rows.map(i=>i.area+' · '+i.title+'（'+(i.status==='active'?'处理中':'已恢复')+'）\n'+i.detail).join('\n\n')
    return service('incidents','查看校园通报',content||'该校区暂时没有匹配这个地点或事项的公开通报。若现场仍有故障，可以提交工单。','公开故障通报 · 课程演示',['我要报修'])
  }
  if(/值班|当班|服务窗口.*几点|几点.*值班/.test(q)){
    const all=(db.duties||[]).filter(d=>d.campus===campus&&d.day===day)
    const dept=['维修服务','校园卡服务','综合服务'].find(d=>q.includes(d))
    const rows=all.filter(r=>!dept||r.department===dept)
    return service('duties','查看值班与到访时间',day+'\n'+(rows.map(d=>d.role+'　'+d.start+'—'+d.end+'　'+d.location).join('\n')||'这一天没有查到符合条件的演示班次，请向窗口核实。'),'已发布班次 · 课程演示')
  }
  const map=Object.values(maps).find(m=>m.campus===campus)
  const place=map?.places.find(p=>[p.name,...(p.aliases||[])].some(n=>q.includes(n)))
  if(place&&/怎么走|在哪|地图|如何走|路线/.test(q)){
    return {...base,answer:place.name+'已标注在'+campus+'示意图。点击下方查看位置，实际入口和通行情况请以现场为准。',source:map.source_title||'校园示意图',action:{type:'map',nav:{map_id:map.id,origin:null,destination:place.id,route:null},label:'在地图上查看'+place.name}}
  }
  const items=knowledgeCatalog(db,campus)
  const ranked=items.map(row=>({row,rank:score(q,row.question,row.category)})).filter(i=>i.rank>0).sort((a,b)=>b.rank-a.rank)
  if(ranked.length){
    const item=ranked[0].row
    const action=item.place?{type:'map',label:'查看'+item.place.name,nav:{map_id:item.place.map_id,origin:null,destination:item.place.id,route:null}}:item.category?.includes('校园卡')||/饭卡|校园卡/.test(item.question)?{type:'service',tab:'guides',label:'查看办事指南'}:null
    return {...base,answer:item.answer,source:item.kind,matchedTitle:item.question,sources:(item.sources||[]).filter(s=>/^https?:\/\//i.test(s.url)),action,related:ranked.slice(1,4).map(r=>r.row.question)}
  }
  return {...base,answer:'当前校区的资料中没有找到匹配回答。可以把事项、地点或办理环节写得更具体，或到服务台核对窗口。',source:'当前校区资料检索',action:{type:'service',tab:'duties',label:'查看服务窗口'}}
}

export function saveAnswer(space,entry) {
  const index=space.saved.findIndex(item=>item.id===entry.id)
  if(index>=0){space.saved.splice(index,1);return false}
  space.saved.unshift({...entry, savedAt:new Date().toISOString()})
  return true
}

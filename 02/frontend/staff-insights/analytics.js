export const labels = {submitted:'待受理',accepted:'已受理',processing:'处理中',resolved:'待学生确认',closed:'已办结',cancelled:'已撤销'}
export const emptyFilter = () => ({from:'',to:'',campus:'',department:'',category:'',source:'',state:'',include:'',exclude:'',match:'any'})
const unknown='未记录'
export const valueOf = (t,key) => t[key] == null || t[key] === '' ? unknown : String(t[key])
const normalize = s => String(s||'').normalize('NFKC').toLowerCase().trim()
const splitTerms = s => [...new Set(normalize(s).split(/[\s,，、;；]+/).filter(Boolean))]
const stamp = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'})
export function calendarDay(raw) {
  if (!raw) return ''
  const s=String(raw)
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const withZone=/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s) ? s.replace(' ','T')+'+08:00' : s
  const d=new Date(withZone)
  return Number.isNaN(+d) ? '' : stamp.format(d)
}
export function uniqueTickets(rows) {
  const byId=new Map()
  for(const row of rows||[]) {
    if (!row?.id) continue
    const previous=byId.get(row.id)
    if(!previous||String(row.updatedAt||'')>String(previous.updatedAt||'')) byId.set(row.id,row)
  }
  return [...byId.values()]
}
export function selectRows(rows,f) {
  const include=splitTerms(f.include),exclude=splitTerms(f.exclude)
  return rows.filter(t=>{
    if(['campus','department','category','state','source'].some(key=>f[key] && f[key]!==valueOf(t,key)))return false
    const day=calendarDay(t.createdAt)
    if((f.from||f.to)&&(!day||f.from && day<f.from||f.to && day>f.to))return false
    const content=normalize([t.id,t.description,t.location,t.category,...(Array.isArray(t.tags)?t.tags:[])].filter(Boolean).join(' '))
    if(exclude.some(term=>content.includes(term)))return false
    if(!include.length)return true
    return f.match==='all' ? include.every(term=>content.includes(term)) : include.some(term=>content.includes(term))
  })
}
const assignActions=new Set(['assign','dispatch','reassign','派单','转派'])
export function assignments(t){
  const events=(Array.isArray(t.history)?t.history:[]).filter(e=>e&&assignActions.has(e.action))
  return events.length || (t.assignedAt?1:0)
}
export function validRating(t){
  const value=typeof t.rating==='object'&&t.rating!==null?t.rating.score:t.rating
  return t.state==='closed' && Number.isInteger(value) && value>=1 && value<=5 ? value : null
}
export function stats(rows){
  const ratings=rows.map(validRating).filter(s=>s!==null),closed=rows.filter(t=>t.state==='closed').length
  return {total:rows.length,closed,pending:rows.filter(t=>['submitted','accepted','processing','resolved'].includes(t.state)).length,
    dispatches:rows.reduce((n,t)=>n+assignments(t),0),rated:ratings.length,unrated:closed-ratings.length,
    avg:ratings.length?(ratings.reduce((a,b)=>a+b,0)/ratings.length).toFixed(1):null}
}
export const percent=(a,b)=>b?(a/b*100).toFixed(1).replace(/\.0$/,'')+'%':'—'
export function breakdown(rows,key){
  const counts=new Map()
  for(const row of rows) {const name=valueOf(row,key);counts.set(name,(counts.get(name)||0)+1)}
  return [...counts].map(([key,n])=>({key,n})).sort((a,b)=>b.n-a.n||a.key.localeCompare(b.key,'zh-CN'))
}
const dayMS=86400000
function addDays(iso,offset){return new Date(Date.parse(iso+'T12:00:00Z')+offset*dayMS).toISOString().slice(0,10)}
export function bucket(day,mode){
  if(!day)return ''
  if(mode==='month')return day.slice(0,7)
  const dow=new Date(day+'T12:00:00Z').getUTCDay() || 7
  return addDays(day,1-dow)
}
export function trend(rows,mode,from='',to=''){
  const counts=new Map()
  for(const t of rows){
    const key=bucket(calendarDay(t.createdAt),mode)
    if(key)counts.set(key,(counts.get(key)||0)+1)
  }
  const keys=[...counts.keys()].sort()
  let left=from?bucket(from,mode):keys[0],right=to?bucket(to,mode):keys.at(-1)
  if(!left||!right||right<left)return []
  const spans=mode==='week'?(Date.parse(right)-Date.parse(left))/(7*dayMS):
    (Number(right.slice(0,4))-Number(left.slice(0,4)))*12+Number(right.slice(5))-Number(left.slice(5))
  if(spans>125) return keys.map(key=>({key,n:counts.get(key)}))
  const output=[]
  for(let k=left;k<=right;){
    output.push({key:k,n:counts.get(k)||0})
    if(mode==='week')k=addDays(k,7)
    else {const d=new Date(k+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);k=d.toISOString().slice(0,7)}
  }
  return output
}
export const dimensions={campus:'校区',department:'承办部门',category:'事项类别',state:'办理状态',source:'提交来源'}
export function describeFilter(f){
  const parts=[f.from||f.to?`提出日期 ${f.from||'不限'} 至 ${f.to||'不限'}`:'提出日期不限']
  for(const [key,label] of Object.entries(dimensions)) if(f[key])parts.push(label+' '+(key==='state'?(labels[f[key]]||f[key]):f[key]))
  if(f.include.trim())parts.push((f.match==='all'?'全部包含 ':'任一包含 ')+f.include.trim())
  if(f.exclude.trim())parts.push('排除 '+f.exclude.trim())
  return parts.join(' · ')
}
function safeCsvCell(value){
  let s=String(value??'')
  if(/^[\s\u0000-\u001F\uFEFF]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
}
export function csv(rows){
  const header=['工单号','提出日期（北京时间）','校区','事项','提交来源','承办部门','状态','派单次数','学生评分']
  return '\ufeff'+[header,...rows.map(t=>[t.id,calendarDay(t.createdAt),t.campus,t.category,t.source,t.department,labels[t.state]||t.state,assignments(t),validRating(t)??''])].map(line=>line.map(safeCsvCell).join(',')).join('\r\n')
}
export function managementBrief(rows,filterLabel,mode){
 const s=stats(rows),categories=breakdown(rows,'category'),sources=breakdown(rows,'source')
 const clear=rows.filter(t=>calendarDay(t.createdAt)).map(t=>calendarDay(t.createdAt)).sort()
 const dates=clear.length?clear[0]+' 至 '+clear.at(-1):'无已知日期'
 const tables=[
  {title:'办理情况',lines:[['原始工单','派单动作（次）','办理中或待确认','已办结','已评价','已办结未评价'],[s.total,s.dispatches,s.pending,s.closed,s.rated,s.unrated]]},
  {title:'事项分布',lines:[['事项','工单数','占筛选工单比例'],...categories.map(v=>[v.key,v.n,percent(v.n,s.total)])]},
  {title:'提交来源',lines:[['来源','工单数','占筛选工单比例'],...sources.map(v=>[v.key,v.n,percent(v.n,s.total)])]},
  {title:mode==='month'?'月度提出量':'周度提出量（周一起）',lines:[['期间','原始工单数'],...trend(rows,mode).map(v=>[v.key,v.n])]}
 ]
 const notes=['筛选条件：'+filterLabel,'明细最早至最晚提出日期：'+dates,
   s.total?`本范围共 ${s.total} 张原始工单，当前办结率为 ${percent(s.closed,s.total)}。已评价 ${s.rated} 张，已办结工单评价覆盖率为 ${percent(s.rated,s.closed)}，有效评分均值为 ${s.avg??'—'}。`:'当前条件未匹配到工单。',
   '提出量按工单号去重，用北京时间的提出日期归组。派单按每次派单或转派事件计次；旧记录只有派单时间时计一次。办理状态取当前值。',
   '办结率＝已办结原单数÷筛选原单数。评分均值仅取已办结工单中有效的 1 至 5 星评价。空分母显示“—”。']
 return {title:'校园服务诉求分析简报',notes,tables}
}

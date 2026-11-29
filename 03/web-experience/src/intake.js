import { campuses, departments, statusLabels } from './demoData.js'

const headings=['工单编号','校区','办理地点','诉求类别','承办部门','诉求类型','来源','状态','提出时间','问题描述','星级']
const types=['报修','咨询','建议','投诉','表扬']
const sources=['线上提交','服务热线','窗口登记','上级派单']
export function csvText(cells){
 const encode=v=>{
  let text=String(v??'')
  if(/^[\s]*[=+@\-\t\r]/.test(text))text="'"+text
  return '"'+text.replaceAll('"','""')+'"'
 }
 return '\uFEFF'+cells.map(row=>row.map(encode).join(',')).join('\r\n')
}
function parseRows(input){
 const text=input.replace(/^\uFEFF/,'')
 const rows=[];let row=[],field='',quoted=false,afterQuote=false
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(quoted){
   if(c==='"' && text[i+1]==='"'){field+='"';i++}
   else if(c==='"'){quoted=false;afterQuote=true}
   else field+=c
  } else if(c===',' || c==='\n' || c==='\r'){
   row.push(field);field='';afterQuote=false
   if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;if(row.some(f=>f.trim()))rows.push(row);row=[]}
  } else if(c==='"' && !field && !afterQuote)quoted=true
  else if(afterQuote || c==='"')throw Error('CSV 引号格式有误。请使用模板并按 CSV UTF-8 格式另存。')
  else field+=c
 }
 if(quoted)throw Error('CSV 引号未闭合。')
 row.push(field);if(row.some(f=>f.trim()))rows.push(row)
 return rows
}
export function importPlan(text, current){
 const rows=parseRows(text)
 if(!rows.length || rows[0].length!==headings.length || rows[0].some((v,i)=>v.trim()!==headings[i]))throw Error('表头与模板不一致。请下载固定模板，保留表头及列顺序。')
 if(rows.length>1001)throw Error('每批最多导入 1000 条记录。')
 const seen=new Set(current.map(t=>t.id));const result={valid:[],issues:[],duplicates:0,total:rows.length-1}
 for(const [i,row] of rows.slice(1).entries()){
  const [id,campus,location,category,department,type,source,stateName,stamp,description,star]=row.map(x=>x.trim())
  const state=Object.keys(statusLabels).find(k=>k===stateName||statusLabels[k]===stateName)
  const format=/^(\d{4}-\d{2}-\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/.exec(stamp)
  const dateOnly=format?.[1]||''
  const dayCheck=new Date(dateOnly+'T12:00:00Z')
  const time=new Date(stamp===dateOnly?dateOnly+'T00:00:00+08:00':stamp)
  const validTime=!!format && Number.isFinite(+dayCheck) && dayCheck.toISOString().slice(0,10)===dateOnly && Number.isFinite(+time)
  const why=row.length!==headings.length?'列数错误':!/^[-A-Za-z0-9_]{1,64}$/.test(id)?'编号须为字母、数字、下划线或短横线':!campuses.includes(campus)?'校区不在可选范围':!departments.includes(department)?'承办部门无效':!types.includes(type)?'诉求类型无效':!sources.includes(source)?'来源无效':!state?'状态无效':!validTime?'日期或时区无效':!location||!category||!description?'地点、类别和描述均须填写':location.length>140||category.length>50||description.length>2000?'字段内容过长':star&&(!/^[1-5]$/.test(star)||state!=='closed')?'仅已办结单可填 1 至 5 星':''
  if(why){result.issues.push({line:i+2,reason:why});continue}
  if(seen.has(id)){result.duplicates++;continue}
  seen.add(id)
  result.valid.push({id,campus,location,category,department,type,source,state,description,createdAt:time.toISOString(),updatedAt:'',owner:'imported',rating:star?Number(star):null,history:[],comments:[],materials:[],events:[]})
 }
 return result
}
export function templateCSV(example=false){
 const sample=[['IMPORT-EXAMPLE-1','通州校区','公学一楼','教室设备','维修服务','报修','窗口登记','待受理','2026-09-02','仅供试用的示例：教室投影无信号。',''],['IMPORT-EXAMPLE-2','中关村校区','办事窗口','校园卡','校园卡服务','咨询','服务热线','已办结','2026-09-08','仅供试用的示例：咨询补办流程。','4']]
 return csvText(example?[headings,...sample]:[headings])
}
export function download(name,data,type){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}

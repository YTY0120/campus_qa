export const campuses = ['通州校区','中关村校区','苏州校区']
export const departments = ['维修服务','校园卡服务','综合服务']
export const statusLabels = { submitted:'待受理',accepted:'已受理',processing:'处理中',resolved:'待学生确认',closed:'已办结',cancelled:'已撤销' }
const cases = [
 ['设施维修','维修服务','报修','自习区照明灯闪烁，晚间阅读时看不清。','灯具已检修，现场试亮正常。'],
 ['校园卡','校园卡服务','咨询','校园卡充值后，余额在读卡器上还没有更新。','已核对充值记录，说明了余额同步操作。'],
 ['餐饮服务','综合服务','建议','午餐时段取餐队伍较长，希望增设取餐提示。','已调整取餐指示，并请窗口观察午间排队情况。'],
 ['教室设备','维修服务','报修','投影仪开机后无信号，切换信号源后仍无画面。','已更换转接头，并完成投影输入测试。'],
 ['环境秩序','综合服务','投诉','晚上有施工声音，在寝室也能听到，希望核查宿舍噪音。','已核对施工时段并调整夜间安排。'],
 ['设施维修','维修服务','报修','洗手池水龙头关紧后仍在滴水。','已更换阀芯，现场复查供水正常。'],
 ['网络服务','维修服务','报修','无线网络连接后频繁掉线。','已复查接入点并重新测试该区域连接。'],
 ['校园卡','校园卡服务','咨询','校园卡丢失，想了解挂失后如何补办。','已提供校区挂失、补办的办事指引。'],
 ['餐饮服务','综合服务','表扬','食堂取餐口新增的菜品说明很清楚，感谢工作人员。','已向窗口转达反馈。']
]
const offices=[['公学一楼','综合服务中心','禾园食堂','公学一楼','学宿1号楼','学宿1号楼','公学一楼','综合服务中心','禾园食堂'],['教学二楼','校园卡服务点','食堂服务区','教学二楼','学生宿舍','图书馆','图书馆','校园卡服务点','食堂服务区'],['自习室','服务窗口','食堂服务区','教学区','学生宿舍','公共洗手区','阅览区','服务窗口','食堂服务区']]
const times={ submit:0,accept:2,assign:5,resolve:11,close:20 }
export function demonstrationTickets(now=new Date()){
 const rows=[]
 for(let i=0;i<54;i++){
  const index=(i*5+Math.floor(i/9))%cases.length
  const [category,department,type,description,solution]=cases[index]
  const c=i%7===0?2:i%3===0?1:0
  const state=['submitted','accepted','processing','resolved','closed','closed','closed','processing','closed'][i%9]
  const date=new Date(now.valueOf()-(1+i*1.82)*86400000)
  const history=[]
  const add=(action,label)=>history.push({action,label,at:new Date(date.valueOf()+times[action]*3600000).toISOString()})
  add('submit','学生已提交诉求')
  if(state!=='submitted')add('accept','部门已受理')
  if(['processing','resolved','closed'].includes(state))add('assign','已安排值班人员')
  if(['resolved','closed'].includes(state))add('resolve','已提交处理结果')
  if(state==='closed')add('close','学生已确认解决')
  const get=a=>history.find(h=>h.action===a)?.at||''
  const materials= (index===0||index===3||index===5)&&get('resolve')?[{id:['MAT-01','MAT-04','MAT-02'][[0,3,5].indexOf(index)],name:['LED 灯管','HDMI 转接头','水龙头阀芯'][[0,3,5].indexOf(index)],unit:['支','个','个'][[0,3,5].indexOf(index)],quantity:1,day:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(get('resolve')))}]:[]
  rows.push({id:'EX-'+String(i+1).padStart(4,'0'),owner:i<7?'student01':'example-'+String(i%14+2),campus:campuses[c],location:offices[c][index],category,department,type,description,source:['线上提交','线上提交','服务热线','窗口登记'][i%4],state,createdAt:get('submit'),updatedAt:history.at(-1).at,acceptedAt:get('accept'),assignedAt:get('assign'),closedAt:get('close'),resolvedAt:get('resolve'),result:get('resolve')?solution:'',assignee:get('assign')?'当班人员 '+(i%3+1):'',rating:state==='closed'&&i%4!==0?3+i%3:null,history,events:history.map(h=>h.label),comments:[],materials})
 }
 return rows
}
export function normalizeLegacy(t){
 const history=Array.isArray(t.history)?t.history:(t.events||[]).map(label=>({label,at:'',action:/安排/.test(label)?'assign':/受理/.test(label)?'accept':/已确认解决/.test(label)?'close':''}))
 return {owner:'student01',department:'维修服务',category:'设施维修',type:'报修',source:'线上提交',createdAt:'',updatedAt:'',acceptedAt:'',assignedAt:'',closedAt:'',rating:null,comments:[],events:[],materials:[],...t,history}
}

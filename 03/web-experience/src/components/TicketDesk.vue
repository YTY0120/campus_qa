<script setup>
import { computed, nextTick, ref, watch } from 'vue'

const props = defineProps({
  tickets: { type: Array, required: true },
  student: Boolean,
  campus: String,
  selectedId: String,
  mine: { type: String, default: 'student01' },
  launchNew: Boolean,
  catalog: { type: Array, default: () => [] },
  initialState: String,
  knowledge: { type: Array, default: () => [] },
  staffDepartment: { type: String, default: '' }
})
const emit = defineEmits(['select', 'created', 'draft'])
const states = { submitted: '待受理', accepted: '已受理', processing: '处理中', resolved: '待学生确认', closed: '已办结', cancelled: '已撤回' }
const departments = { '设施维修': '维修服务', '教室设备': '维修服务', '网络服务': '维修服务', '校园卡': '校园卡服务', '餐饮服务': '综合服务', '环境秩序': '综合服务', '其他事项': '综合服务' }
const requestTypes = ['报修','咨询','建议','投诉','表扬']
const campuses = ['通州校区', '中关村校区', '苏州校区']
const status = ref(props.initialState || '')
const scope = ref('')
const kind = ref('')
const dept = ref('')
const search = ref('')
const page = ref(1)
const selected = ref(props.selectedId || '')
const creating = ref(Boolean(props.student && props.launchNew))
const category = ref('设施维修')
const requestType = ref('报修')
const cancelling = ref(false)
const serviceCampus = ref(props.campus || campuses[0])
const place = ref('')
const description = ref('')
const photo = ref(null)
const reading = ref(false)
let imageVersion = 0
const photoError = ref('')
const fileControl = ref(null)
const message = ref('')
const assignee = ref('')
const result = ref('')
const materialId = ref('')
const quantity = ref(1)
const comment = ref('')
const returnNote = ref('')
const returnForm = ref(false)
const showHistory = ref(false)
const rating = ref(0)
const ratingNote = ref('')
const draftRef = ref(null)
const detailRef = ref(null)
const id = () => 'HQ-' + (crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g,'').slice(0,12).toUpperCase()
const scoped = computed(() => props.tickets.filter(t => props.student ? t.owner === props.mine : !props.staffDepartment || t.department === props.staffDepartment))
const isPendingRating = t => t.state === 'closed' && !t.rating
const isOpen = t => ['submitted','accepted','processing','resolved'].includes(t.state)
function matchesState(t, value) {
  return !value || (value === 'unrated' ? isPendingRating(t) : value === 'open' ? isOpen(t) : value === 'handling' ? ['accepted','processing'].includes(t.state) : t.state === value)
}
const choices = computed(() => {
  const names = props.student
    ? [['','全部'],['open','办理中'],['resolved','待我确认'],['unrated','待评价']]
    : [['','全部'],['submitted','待受理'],['handling','办理中'],['resolved','待学生确认']]
  return names.map(([value,label]) => ({value, label, n: scoped.value.filter(t => matchesState(t,value)).length}))
})
const allKinds = computed(() => [...new Set([...Object.keys(departments), ...scoped.value.map(t => t.category).filter(Boolean)])])
const filtered = computed(() => {
  const term = search.value.trim().toLocaleLowerCase()
  return scoped.value.filter(t => matchesState(t,status.value)
    && (!scope.value || t.campus === scope.value) && (!kind.value || t.category === kind.value)
    && (!dept.value || t.department === dept.value)
    && (!term || [t.id,t.location,t.description,t.assignee,t.category,t.result,...(t.comments||[]).map(c=>c.text)].some(s => String(s||'').toLocaleLowerCase().includes(term))))
    .slice().sort((a,b) => String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||'')))
})
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length/7)))
const shown = computed(() => filtered.value.slice((page.value-1)*7, page.value*7))
const ticket = computed(() => scoped.value.find(t=>t.id===selected.value) || null)
const knowledgeRecord = computed(() => props.knowledge.find(k => k.ticket === ticket.value?.id || k.ticketId === ticket.value?.id))
const history = computed(() => ticket.value?.history?.length ? ticket.value.history : (ticket.value?.events||[]).map(label=>({label})))
const visibleHistory = computed(() => showHistory.value ? history.value : history.value.slice(-4))
const related = computed(() => {
  const t=ticket.value
  if (!t || props.student) return []
  return scoped.value.filter(x=>x.id!==t.id && x.campus===t.campus && x.location?.trim()===t.location?.trim()).slice(0,4)
})
watch(() => props.launchNew, val => { if(val && props.student) startNew() })
watch(() => props.initialState, val => { status.value=val||''; page.value=1 })
watch(() => props.campus, val => { if(!creating.value) serviceCampus.value=val })
watch(() => props.selectedId, val => {
  if(!val || val === selected.value || !scoped.value.some(t=>t.id===val)) return
  if(!filtered.value.some(t=>t.id===val)) resetFilters()
  selected.value=val
  const n=filtered.value.findIndex(t=>t.id===val)
  if(n>=0) page.value=Math.floor(n/7)+1
})
watch([status,scope,kind,dept,search], () => {
  page.value=1
  if(!filtered.value.some(t=>t.id===selected.value)) selected.value=filtered.value[0]?.id || ''
})
watch(pageCount, count => { if(page.value>count) page.value=count })
watch(() => [props.student,props.mine,props.staffDepartment], () => {
  resetFilters(); selected.value=''; creating.value=false; resetInput()
})
watch(scoped, list => {
  if(!list.some(t=>t.id===selected.value)) selected.value=filtered.value[0]?.id || ''
},{immediate:true})
watch(selected, () => { resetInput(); message.value='' })
function resetFilters(){ status.value=''; scope.value=''; kind.value=''; dept.value=''; search.value=''; page.value=1 }
function resetInput(){ cancelling.value=false; assignee.value=''; result.value=''; materialId.value=''; quantity.value=1; comment.value=''; returnNote.value=''; returnForm.value=false; rating.value=0; ratingNote.value=''; showHistory.value=false }
function changePage(n){
  page.value=n
  const first=shown.value[0]
  if(first && !shown.value.some(t=>t.id===selected.value)) select(first)
}
function select(t, scroll=false) {
  if(!scoped.value.some(x=>x.id===t.id)) return
  selected.value=t.id; emit('select',t.id)
  if(scroll && window.matchMedia('(max-width:850px)').matches) nextTick(()=>detailRef.value?.scrollIntoView({block:'start'}))
}
function startNew(){
  if(!props.student) return
  creating.value=true; serviceCampus.value=props.campus || campuses[0]; message.value=''
  nextTick(()=>draftRef.value?.scrollIntoView({block:'start'}))
}
function erasePhoto(){
  imageVersion++; photo.value=null; reading.value=false; photoError.value=''
  if(fileControl.value)fileControl.value.value=''
}
async function attach(event){
  eraseCurrent()
  const file=event.target.files?.[0]; if(!file) return
  if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>5*1024*1024){ photoError.value='请选择 5 MB 以内的 JPG、PNG 或 WebP 图片。';return }
  const current=++imageVersion
  const objectUrl=URL.createObjectURL(file)
  reading.value=true
  try{
    const img=new Image();img.src=objectUrl;await img.decode()
    if(current!==imageVersion) return
    const scale=Math.min(1,920/Math.max(img.naturalWidth,img.naturalHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height)
    let quality=.78, data=canvas.toDataURL('image/jpeg',quality)
    while(data.length>175000 && quality>.28){quality-=.12;data=canvas.toDataURL('image/jpeg',quality)}
    if(data.length>200000) throw Error('图片细节过多，请缩小图片后重试。')
    const size=props.tickets.reduce((total,t)=>total+(t.photos||[]).reduce((n,p)=>n+(p.data?.length||0),0),0)
    if(size+data.length>1450000)throw Error('这个浏览器已达到示例照片容量，仍可提交文字说明。')
    photo.value={name:file.name.slice(0,100),data}
  }catch(e){if(current===imageVersion)photoError.value=e?.message?.includes('图片')||e?.message?.includes('浏览器') ? e.message : '无法读取这张图片，请重新选择。'}
  finally{URL.revokeObjectURL(objectUrl);if(current===imageVersion)reading.value=false}
}
function eraseCurrent(){imageVersion++;photo.value=null;photoError.value='';reading.value=false}
function createTicket(){
  if(!props.student || reading.value || place.value.trim().length<2 || description.value.trim().length<5)return
  const at=new Date().toISOString()
  const t={id:id(),owner:props.mine,campus:serviceCampus.value,location:place.value.trim(),description:description.value.trim(),
    type:requestType.value,category:category.value,source:'线上提交',department:departments[category.value],state:'submitted',assignee:'',result:'',
    createdAt:at,updatedAt:at,acceptedAt:null,assignedAt:null,resolvedAt:null,closedAt:null,rating:null,materials:[],comments:[],
    photos:photo.value?[photo.value]:[],events:['学生提交诉求'],history:[{at,action:'submit',label:'学生提交诉求'}]}
  resetFilters();emit('created',t);selected.value=t.id;emit('select',t.id);creating.value=false
  place.value='';description.value='';category.value='设施维修';requestType.value='报修';erasePhoto()
  nextTick(()=>{message.value='工单已提交，可在下方跟进办理记录。';detailRef.value?.focus()})
}
function record(t, at, action, label) {
  t.history ||= [];t.events ||= []
  t.history.push({at,action,label}); t.events.push(label);t.updatedAt=at
}
function transition(from,to,action,label,extra={}){
  const t=ticket.value
  const studentAction=['return','close','cancel'].includes(action)
  if(!t || t.state!==from || props.student!==studentAction) return
  const at=new Date().toISOString()
  const timeKey={accept:'acceptedAt',assign:'assignedAt',resolve:'resolvedAt',close:'closedAt',cancel:'cancelledAt'}[action]
  if(timeKey)t[timeKey]=at
  Object.assign(t,extra);t.state=to
  record(t,at,action,label);message.value=label
  if(status.value && !matchesState(t,status.value))status.value=''
}
function assign(){const name=assignee.value.trim();if(name)transition('accepted','processing','assign','已分派给'+name,{assignee:name})}
function resolve(){
  const t=ticket.value
  const note=result.value.trim();if(!t || props.student || t.state!=='processing' || note.length<3) return
  const m=props.catalog.find(x=>x.id===materialId.value)
  if(materialId.value && (!m || !Number.isInteger(quantity.value) || quantity.value<1 || quantity.value>999))return
  if(m){
    const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
    t.materials ||= [];t.materials.push({id:m.id,name:m.name,unit:m.unit,quantity:quantity.value,day})
  }
  transition('processing','resolved','resolve','已提交处理结果：'+note,{result:note})
  result.value='';materialId.value='';quantity.value=1
}
function returnTicket(){
  const note=returnNote.value.trim();if(!note)return
  transition('resolved','processing','return','学生反馈仍需处理：'+note)
  returnNote.value='';returnForm.value=false
}
function sendComment(){
  const t=ticket.value;const text=comment.value.trim()
  if(!t || !text || ['cancelled','closed'].includes(t.state))return
  const at=new Date().toISOString();t.comments ||= []
  t.comments.push({text,role:props.student?'学生':'工作人员',at})
  record(t,at,'comment',props.student?'学生补充说明':'工作人员回复留言')
  comment.value='';message.value='留言已加入工单。'
}
function rate(){
  const t=ticket.value
  if(!props.student || !t || !isPendingRating(t) || !Number.isInteger(rating.value) || rating.value<1 || rating.value>5)return
  t.rating=rating.value;t.ratingNote=ratingNote.value.trim()
  record(t,new Date().toISOString(),'rate','学生提交评价：'+rating.value+' 星')
  message.value='服务评价已记录。'
}
function format(at) {
  if(!at || !Number.isFinite(Date.parse(at))) return '时间未记录'
  return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(at))
}
function printReceipt(){window.print()}
function openRelated(t){resetFilters();select(t,true)}
</script>

<template>
<section class="ticket-desk" aria-labelledby="desk-heading">
  <header class="desk-heading"><div><h1 id="desk-heading">{{student?'我的工单':'工单工作台'}}</h1><p>{{student?'提交校园服务诉求，查看进度、确认结果和评价。':(staffDepartment||'各服务部门')+'的受理、分派、办理与回访记录。'}}</p></div><button v-if="student" class="desk-primary" type="button" @click="creating?creating=false:startNew()">{{creating?'收起表单':'新建工单'}}</button></header>

  <form v-if="student && creating" ref="draftRef" class="desk-box create-desk" @submit.prevent="createTicket">
    <h2>提交校园服务诉求</h2>
    <div class="desk-form">
      <label>诉求类型<select v-model="requestType"><option v-for="v in requestTypes" :key="v">{{v}}</option></select></label>
      <label>事项类别<select v-model="category"><option v-for="(_,c) in departments" :key="c">{{c}}</option></select></label>
      <label>所属校区<select v-model="serviceCampus"><option v-for="c in campuses" :key="c">{{c}}</option></select></label>
      <label class="wide">事项地点<input v-model.trim="place" required minlength="2" maxlength="80" placeholder="如公学一楼 101 室、综合服务大厅"></label>
      <label class="wide">诉求描述<textarea v-model.trim="description" required minlength="5" maxlength="1200" rows="3" placeholder="请描述发生了什么、希望获得什么帮助"></textarea></label>
      <label class="wide">现场照片（选填）<input ref="fileControl" type="file" accept="image/jpeg,image/png,image/webp" @change="attach"></label>
      <p v-if="reading || photoError" class="wide support" role="status">{{reading?'正在处理照片…':photoError}}</p>
      <div v-if="photo" class="wide thumb"><img :src="photo.data" alt="准备提交的现场照片"><span>{{photo.name}}</span><button type="button" @click="erasePhoto">移除</button></div>
      <div class="wide action-line"><span>受理部门 · {{ departments[category] }}</span><button class="desk-primary" :disabled="reading">确认提交</button></div>
    </div>
  </form>

  <div class="desk-tabs" aria-label="工单队列"><button v-for="item in choices" :key="item.value" type="button" :class="{current:status===item.value}" :aria-pressed="status===item.value" @click="status=item.value">{{item.label}} <b>{{item.n}}</b></button></div>
  <div class="desk-tools">
    <label class="search">搜索工单<input v-model="search" type="search" placeholder="工单号、地点、诉求或说明"></label>
    <label>状态<select v-model="status"><option value="">全部状态</option><option v-for="(text,key) in states" :key="key" :value="key">{{text}}</option><option value="open">未办结</option><option value="handling">受理或处理中</option><option value="unrated">待评价</option></select></label>
    <label>校区<select v-model="scope"><option value="">全部校区</option><option v-for="c in campuses" :key="c">{{c}}</option></select></label>
    <label>类别<select v-model="kind"><option value="">全部类别</option><option v-for="c in allKinds" :key="c">{{c}}</option></select></label>
    <label v-if="!student && !staffDepartment">部门<select v-model="dept"><option value="">全部部门</option><option v-for="d in [...new Set(Object.values(departments))]" :key="d">{{d}}</option></select></label>
    <button v-if="status || scope || kind || dept || search" class="clear" @click="resetFilters">清除筛选</button>
  </div>
  <div class="desk-body">
    <section class="desk-list desk-box" aria-label="工单列表"><h2>匹配工单 <span>{{filtered.length}}</span></h2>
      <p v-if="!filtered.length" class="empty-list">当前条件下没有工单。</p>
      <button v-for="t in shown" :key="t.id" class="list-ticket" :class="{chosen:t.id===selected}" :aria-pressed="t.id===selected" @click="select(t,true)">
        <span class="ticket-line"><b>{{t.location}}</b><i :data-s="t.state">{{states[t.state]||t.state}}</i></span>
        <span class="clip">{{t.description}}</span><small>{{t.campus}} · {{t.category||'待分类'}}</small>
      </button>
      <div v-if="pageCount>1" class="pages"><button :disabled="page===1" @click="changePage(page-1)">上一页</button><span>{{page}} / {{pageCount}}</span><button :disabled="page===pageCount" @click="changePage(page+1)">下一页</button></div>
    </section>
    <article v-if="ticket" ref="detailRef" tabindex="-1" class="detail desk-box" aria-label="工单详情">
      <header class="details-title"><div><small>{{ticket.id}}</small><h2>{{ticket.location}}</h2></div><i :data-s="ticket.state">{{states[ticket.state]||ticket.state}}</i></header>
      <dl class="metadata"><div><dt>校区与类别</dt><dd>{{ticket.campus}} · {{ticket.category||'待分类'}}</dd></div><div><dt>类型与来源</dt><dd>{{ticket.type||'未记录'}} · {{ticket.source||'未记录'}}</dd></div><div><dt>受理部门</dt><dd>{{ticket.department||'待确定'}}</dd></div><div><dt>当前处理人</dt><dd>{{ticket.assignee||'待分派'}}</dd></div><div><dt>提交时间</dt><dd>{{format(ticket.createdAt)}}</dd></div></dl>
      <section class="detail-part print-section"><h3>诉求内容</h3><p class="long">{{ticket.description}}</p><div v-if="ticket.photos?.length" class="photo-list"><details v-for="(p,i) in ticket.photos" :key="i"><summary>查看现场照片 · {{p.name||i+1}}</summary><img :src="p.data" :alt="p.name||'现场照片'"></details></div></section>
      <section v-if="ticket.result||ticket.materials?.length" class="detail-part print-section"><h3>办理结果</h3><p v-if="ticket.result" class="long">{{ticket.result}}</p><ul v-if="ticket.materials?.length" class="simple-list"><li v-for="(m,i) in ticket.materials" :key="i">{{m.name}} · {{m.quantity}}{{m.unit}} <small>{{m.day}}</small></li></ul></section>

      <div v-if="!student && ticket.state==='submitted'" class="next-action"><h3>受理工单</h3><button class="desk-primary" @click="transition('submitted','accepted','accept','工作人员已受理')">确认受理</button></div>
      <form v-if="!student && ticket.state==='accepted'" class="next-action" @submit.prevent="assign"><label>指定处理人<input v-model.trim="assignee" required maxlength="40" placeholder="如维修一组"></label><button class="desk-primary">分派并开始处理</button></form>
      <form v-if="!student && ticket.state==='processing'" class="next-action" @submit.prevent="resolve"><h3>提交办理结果</h3><label>处理说明<textarea v-model.trim="result" required minlength="3" maxlength="1200" rows="2" placeholder="写下已采取的措施和处理结果"></textarea></label><div class="desk-form"><label>使用耗材（选填）<select v-model="materialId"><option value="">未使用</option><option v-for="m in catalog" :key="m.id" :value="m.id">{{m.name}} · {{m.unit}}</option></select></label><label v-if="materialId">数量<input v-model.number="quantity" required type="number" min="1" max="999" step="1"></label></div><button class="desk-primary">提交结果，待学生确认</button></form>
      <div v-if="student && ticket.state==='resolved'" class="next-action"><h3>核对办理结果</h3><div class="buttons"><button class="desk-primary" @click="transition('resolved','closed','close','学生已确认解决')">确认已解决</button><button @click="returnForm=!returnForm">仍未解决</button></div>
        <form v-if="returnForm" class="action-form" @submit.prevent="returnTicket"><label>还需处理的情况<textarea v-model.trim="returnNote" required maxlength="600" rows="2"></textarea></label><button>退回继续处理</button></form>
      </div>
      <form v-if="student && isPendingRating(ticket)" class="next-action" @submit.prevent="rate"><h3>服务评价</h3><div class="stars" aria-label="选择一到五星的评价"><button type="button" v-for="s in 5" :key="s" :aria-label="s+' 星'" :aria-pressed="rating===s" :class="{filled:rating>=s}" @click="rating=s">★</button><small>{{rating?rating+' 星':'点击选择'}}</small></div><label>评价留言（选填）<input v-model.trim="ratingNote" maxlength="400"></label><button :disabled="!rating">提交评价</button></form>
      <section v-if="ticket.rating" class="detail-part print-section"><h3>学生评价 · {{ticket.rating}} 星</h3><p v-if="ticket.ratingNote" class="long">{{ticket.ratingNote}}</p></section>

      <section class="detail-part print-section"><div class="part-head"><h3>办理时间线</h3><button v-if="history.length>4" @click="showHistory=!showHistory">{{showHistory?'收起':'查看全部 '+history.length+' 条'}}</button></div><ol class="timeline"><li v-for="(e,i) in visibleHistory" :key="i"><span>{{e.label}}</span><small>{{format(e.at)}}</small></li></ol><p v-if="!history.length" class="support">暂无办理记录。</p></section>
      <section class="detail-part"><h3>工单留言 <small>{{ticket.comments?.length||0}}</small></h3><div v-for="(c,i) in ticket.comments" :key="i" class="comment"><div><b>{{c.role}}</b><small v-if="c.at">{{format(c.at)}}</small></div><p class="long">{{c.text}}</p></div><p v-if="!ticket.comments?.length" class="support">暂无补充说明。</p>
        <form v-if="!['closed','cancelled'].includes(ticket.state)" class="action-form" @submit.prevent="sendComment"><label>补充说明<input v-model.trim="comment" required maxlength="600" placeholder="补充现场情况或询问进展"></label><button>发送留言</button></form>
      </section>
      <section v-if="related.length" class="detail-part"><h3>同地点历史工单</h3><button v-for="r in related" :key="r.id" class="related" @click="openRelated(r)">{{r.id}} · {{r.category||'其他'}} · {{states[r.state]}} →</button></section>
      <div class="desk-bottom"><button @click="printReceipt">打印回执</button><button v-if="student && ticket.state==='submitted' && !cancelling" @click="cancelling=true">撤回工单</button><template v-if="student && cancelling && ticket.state==='submitted'"><small>确定撤回这张尚未受理的工单？</small><button @click="transition('submitted','cancelled','cancel','学生撤回工单');cancelling=false">确认撤回</button><button @click="cancelling=false">继续保留</button></template><button v-if="!student && ticket.state==='closed' && !knowledgeRecord" @click="emit('draft',ticket)">整理为常见问题</button><small v-if="!student && knowledgeRecord">关联知识 · {{ ({pending:'待审核',approved:'已发布',rejected:'已驳回'})[knowledgeRecord.status]||'已关联' }}</small></div>
    </article>
    <div v-else class="desk-box no-selection">选择工单查看办理明细。</div>
  </div>
  <p v-if="message" role="status" class="desk-notice">{{message}}</p>

  <section v-if="ticket" class="receipt" aria-hidden="true"><h1>校园服务工单回执</h1><p>{{ticket.id}}　{{states[ticket.state]}}</p><p>{{ticket.campus}} · {{ticket.location}} · {{ticket.category}} · {{ticket.department}}</p><p>提交时间 {{format(ticket.createdAt)}}　处理人 {{ticket.assignee||'待分派'}}</p><h2>诉求与处理</h2><p>{{ticket.description}}</p><p>{{ticket.result||'暂未登记处理结果'}}</p><p v-for="(m,i) in ticket.materials" :key="i">{{m.name}}：{{m.quantity}}{{m.unit}}</p><h2>办理记录</h2><p v-for="(h,i) in history" :key="i">{{format(h.at)}}　{{h.label}}</p><p v-if="ticket.rating">学生评价：{{ticket.rating}} 星　{{ticket.ratingNote}}</p><small>课程演示工单</small></section>
</section>
</template>

<style scoped>
.ticket-desk{--d-wine:#792e40;--d-line:#e3dad2;color:#392f30;min-width:0}.desk-heading,.details-title,.action-line,.part-head,.desk-bottom,.pages,.ticket-line,.buttons{display:flex;align-items:center;justify-content:space-between;gap:10px}.desk-heading{align-items:flex-end;margin-bottom:18px}.desk-heading h1,.desk-box h2,.ticket-desk h3{margin:0;color:#3d2930}.desk-heading h1{font:700 clamp(26px,3vw,36px)/1.3 "Songti SC",SimSun,serif}.desk-heading p{color:#746964;font-size:14px;margin:6px 0 0}.ticket-desk button{font-size:13px;line-height:1.45}.ticket-desk .desk-primary{background:var(--d-wine);color:#fff;border-color:var(--d-wine);font-weight:600}.ticket-desk button:disabled{opacity:.5;cursor:default}.desk-tabs{display:flex;flex-wrap:wrap;gap:7px;margin:18px 0 10px}.desk-tabs button{padding:8px 12px;border-radius:100px}.desk-tabs b{margin-left:3px;font-size:12px;font-variant-numeric:tabular-nums}.desk-tabs .current{background:#f3e3e4;border-color:#c59aa4;color:#762e40}.desk-box,.desk-tools{background:#fffefa;border:1px solid var(--d-line);border-radius:12px}.desk-tools{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;padding:13px 15px;margin-bottom:14px}.ticket-desk label{display:grid;gap:4px;font-size:12px;font-weight:600;color:#655950;min-width:0}.ticket-desk input,.ticket-desk select,.ticket-desk textarea{min-width:0;width:100%;max-width:100%;border:1px solid #d9cfc8;border-radius:6px;padding:7px 8px;background:white;line-height:1.45;color:#3d3331}.ticket-desk input,.ticket-desk select,.ticket-desk textarea{font-family:inherit;font-size:14px;font-weight:400}.ticket-desk textarea{resize:vertical}.desk-tools .search{flex:2 1 180px}.desk-tools label:not(.search){flex:1 1 92px}.desk-tools .clear,.part-head button{background:transparent;border:0;color:var(--d-wine);padding:6px}.desk-body{display:grid;grid-template-columns:minmax(195px,.74fr) minmax(0,1.65fr);gap:14px;align-items:start}.desk-list,.detail,.create-desk{padding:17px}.desk-box h2{font-size:18px}.desk-box h2 span,.ticket-desk h3 small{color:#81736c;font-weight:500;font-size:13px}.list-ticket{display:block;text-align:left;background:transparent;border:0;border-bottom:1px solid var(--d-line);padding:13px 8px;width:100%;border-radius:0}.list-ticket.chosen{border-left:3px solid var(--d-wine);background:#f7eeeb;border-radius:4px}.list-ticket small,.details-title small,.timeline small,.simple-list small,.comment small,.desk-bottom small,.support,.empty-list{color:#736760;font-size:12px}.ticket-line{align-items:baseline;gap:6px}.ticket-line b{font-size:14px;line-height:1.5;overflow-wrap:anywhere}.ticket-desk i[data-s]{display:inline-block;flex:none;font-weight:600;line-height:1.5;font-family:inherit;font-style:normal;font-size:11px;color:#735847;background:#f3ebe3;border-radius:4px;padding:2px 5px}.ticket-desk i[data-s=closed]{background:#e7eee5;color:#416045}.ticket-desk i[data-s=resolved],.ticket-desk i[data-s=submitted]{background:#f6e5db;color:#8b472b}.ticket-desk .clip{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#6f625c;font-size:12px;margin:3px 0}.pages{margin-top:12px;font-size:12px}.pages button{padding:5px 7px}.detail,.create-desk{scroll-margin:15px}.detail:focus{outline:none}.details-title h2{margin:4px 0}.metadata{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px 12px;border-block:1px solid var(--d-line);padding:14px 0;margin:12px 0}.metadata dt{color:#786a62;font-size:11px}.metadata dd{margin:2px 0 0;font-size:13px;overflow-wrap:anywhere}.detail-part{padding:12px 0;border-bottom:1px solid var(--d-line)}.ticket-desk h3{font-size:15px}.long,.timeline span,.receipt p,.comment p{white-space:pre-wrap;overflow-wrap:anywhere}.long{font-size:14px;line-height:1.65;margin:7px 0}.desk-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.desk-form .wide{grid-column:1/-1}.create-desk h2{margin-bottom:12px}.action-line span{font-size:13px;color:#79655b}.thumb,.photo-list details{font-size:13px}.thumb{display:flex;align-items:center;gap:10px;overflow-wrap:anywhere}.thumb img{width:68px;height:52px;object-fit:cover;border-radius:5px}.photo-list img{display:block;max-width:100%;max-height:330px;object-fit:contain;margin:8px 0}.photo-list summary{cursor:pointer;color:var(--d-wine)}.next-action{background:#f8f2ed;border:1px solid #e6d9ce;border-radius:8px;display:grid;gap:9px;padding:13px;margin:12px 0}.next-action>button,.action-form>button{justify-self:start}.buttons,.desk-bottom{justify-content:flex-start;flex-wrap:wrap}.action-form{display:grid;gap:6px;margin-top:8px}.stars{display:flex;align-items:center;flex-wrap:wrap}.stars button{border:0;background:transparent;color:#8c8179;padding:1px 4px;font-size:25px}.stars button.filled{color:#995f1b}.stars small{color:#766558;margin-left:7px}.timeline{list-style:none;margin:12px 0 0;padding:0 0 0 8px}.timeline li{position:relative;border-left:1px solid #d8c4bb;padding:0 0 12px 12px;font-size:13px}.timeline li:last-child{padding-bottom:2px}.timeline li:before{content:"";position:absolute;left:-3px;top:5px;width:5px;height:5px;border-radius:50%;background:#9b665e}.timeline small{display:block}.simple-list{margin:6px 0;padding-left:18px;font-size:14px}.comment{margin:8px 0;background:#f6f3ef;border-radius:6px;padding:8px}.comment b,.comment p{font-size:13px}.comment div{display:flex;justify-content:space-between;gap:8px}.comment .long{margin:3px 0 0}.related{display:block;text-align:left;margin:5px 0}.desk-bottom{margin-top:12px}.desk-notice{border-left:3px solid #9a6d57;padding:8px 12px;color:var(--d-wine);background:#f5eae2;font-size:13px}.no-selection{padding:28px;color:#78685c;text-align:center}.receipt{display:none}
@media(max-width:850px){.desk-body{grid-template-columns:1fr}.desk-list{max-height:320px;overflow:auto}.desk-heading{align-items:center}.desk-heading p{font-size:13px}.desk-heading>button{flex:none}.desk-tools .search{flex-basis:100%}.desk-box{padding:13px}.desk-tools,.desk-body,.desk-form{gap:8px}.desk-tabs button{padding:6px 9px}.desk-form label{min-width:0}}
@media(max-width:410px){.desk-tools label:not(.search){flex-basis:42%}.desk-heading h1{font-size:25px}.desk-tabs{gap:4px}.desk-tabs button{font-size:12px}.metadata{column-gap:5px}.desk-body{gap:8px}.desk-form{grid-template-columns:1fr}}
@media print{body:has(.ticket-desk) .mast,body:has(.ticket-desk) .rail,body:has(.ticket-desk) .crumb,body:has(.ticket-desk) footer{display:none!important}.ticket-desk>*:not(.receipt){display:none!important}.receipt{display:block;color:#000}.receipt h1{font:700 25px serif}.receipt h2{font:600 18px serif}.receipt p{font-size:13px}.receipt h2,.receipt p{break-inside:avoid}.ticket-desk{border:0}}
</style>
<style>
@media print{body:has(.ticket-desk) .mast,body:has(.ticket-desk) .rail,body:has(.ticket-desk) .crumb,body:has(.ticket-desk) .shell>header,body:has(.ticket-desk) main>footer{display:none!important}body:has(.ticket-desk) .layout{display:block!important}body:has(.ticket-desk) main{padding:0!important}}
</style>

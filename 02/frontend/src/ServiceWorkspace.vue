<script setup lang="ts">
import {requestId as newRequestIdValue} from './requestId'
import {authFetch} from './auth'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { askStream, safeUrl, listConversations, getConversation, createConversation, deleteConversation, type Answer, type Campus } from './api'
import Icon from './components/AppIcon.vue'
import RetrievalTrace from './components/RetrievalTrace.vue'
import RepairDesk from './components/RepairDesk.vue'
import MyTickets from './components/MyTickets.vue'
import MapPlanner from './components/MapPlanner.vue'
import {currentUser,logout} from './auth'
import ProfilePage from './components/ProfilePage.vue'
import MagnoliaArt from './components/MagnoliaArt.vue'
import FallingLeaves from './components/FallingLeaves.vue'
import HomePage from './components/HomePage.vue'
import CampusServices from './components/CampusServices.vue'
import ToastStack from './components/ToastStack.vue'
import RoutingLab from './components/RoutingLab.vue'
import AnswerTools from './components/AnswerTools.vue'
import VoiceButton from './components/VoiceButton.vue'
import PhotoRepair from './components/PhotoRepair.vue'
import { preparePhoto, type RepairPhoto } from './repairPhoto'
import {startFeed,stopFeed,unreadCount,focusTicket} from './ticketFeed'
import type {Navigation} from './mapApi'
interface Message { photo?:RepairPhoto; id: number; role: 'user' | 'assistant'; text: string; campus: Campus; state?: 'loading' | 'error' | 'done'; result?: Answer; question?: string; requestId?: string; phase?: string }
interface Consultation { id: number; serverId?: string; title: string; messages: Message[]; campus: Campus; turnCount: number; updatedAt: string; loaded: boolean }
const consultations = ref<Consultation[]>([{ id: 1, title: '新咨询', messages: [], campus: '通州校区', turnCount: 0, updatedAt: '', loaded: true }])
const historyLoading = ref(true), historyError = ref(''), deleteTarget = ref<number | null>(null)
function remember(id?: string) { try { if (id) localStorage.setItem('campus-active-conversation:'+currentUser.value!.id, id); else localStorage.removeItem('campus-active-conversation:'+currentUser.value!.id) } catch { /* Server history remains available. */ } }
type Page = 'home'|'chat'|'tickets'|'map'|'profile'|'services'|'lab'
type ServiceTab = 'incidents' | 'rooms' | 'duties' | 'guides'
const serviceTab = ref<ServiceTab>('incidents')
function openService(tab:ServiceTab){ serviceTab.value=tab; navigate('services') }
function hashPage():Page{return location.hash==='#/lab'?'lab':location.hash==='#/services'?'services':location.hash==='#/profile'?'profile':location.hash==='#/tickets'?'tickets':location.hash==='#/map'?'map':location.hash==='#/chat'?'chat':'home'}
const page=ref<Page>(hashPage())
const mapSeed=ref<Navigation|null>(null)
const memoryFocus=ref(false)
function manageMemory(){memoryFocus.value=true;navigate('profile')}
const mapMessage=computed(()=>{const last=[...current.value.messages].reverse().find(m=>m.result);return last?.result?.action==='map'&&last.result.navigation?last:undefined})
function expandMap(value:Navigation){mapSeed.value=value;navigate('map')}
const ticketBusy=ref(false)
function syncPage(){page.value=hashPage();taskDialog.value?.close();closeNavigation(false);showHelp.value=false}
function navigate(target:Page){if(interactionBusy.value)return;if(target!=='profile')memoryFocus.value=false;location.hash='/'+target;page.value=target;taskDialog.value?.close();closeNavigation(false);showHelp.value=false}
onMounted(()=>window.addEventListener('hashchange',syncPage))
onUnmounted(()=>window.removeEventListener('hashchange',syncPage))
const activeId = ref(1), nextId = ref(2), text = ref(''), campus = ref<Campus>(currentUser.value?.profile.campus||'通州校区')
const logoutError=ref('')
async function signOut(){if(interactionBusy.value)return;try{await logout()}catch(e){logoutError.value=e instanceof Error?e.message:'退出未完成，请重试。'}}
let activeController: AbortController | null = null
function stopAnswer(){activeController?.abort()}
const busy = ref(false), mobileOpen = ref(false), showHelp = ref(false), health = ref('checking'), copied = ref<number | null>(null)
const textarea = ref<HTMLTextAreaElement>(), bottom = ref<HTMLDivElement>()
const nav = ref<HTMLElement>(), menuTrigger = ref<HTMLButtonElement>(), navClose = ref<HTMLButtonElement>()
const compactQuery = matchMedia('(max-width: 1100px)')
const isCompact = ref(compactQuery.matches)
function closeNavigation(restore = true) {
  mobileOpen.value = false
  if (restore) nextTick(() => menuTrigger.value?.focus())
}
function onBreakpoint(event: MediaQueryListEvent) { isCompact.value = event.matches; if (!event.matches) {closeNavigation(false);taskDialog.value?.close()} }
function navKeys(event: KeyboardEvent) {
  if (!mobileOpen.value || !isCompact.value) return
  if (event.key === 'Escape') { event.preventDefault(); closeNavigation(); return }
  if (event.key !== 'Tab') return
  const items = [...(nav.value?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)') || [])].filter(el => el.getClientRects().length)
  const first = items[0], last = items.at(-1)
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
}
watch(mobileOpen, async open => {
  document.body.style.overflow = open && isCompact.value ? 'hidden' : ''
  if (open) { await nextTick(); navClose.value?.focus() }
})
onMounted(() => compactQuery.addEventListener('change', onBreakpoint))
onUnmounted(() => { compactQuery.removeEventListener('change', onBreakpoint); document.body.style.overflow = '' })
const current = computed(() => consultations.value.find(s => s.id === activeId.value)!)
interface AgentView {messages:{role:string;text:string}[];busy:boolean;phase:string;error:string;pending:boolean;confirmationId?:string;stage:string}
const agentViews=ref<Record<number,AgentView>>({})
const agentView=computed(()=>agentViews.value[current.value.id])
const agentWorking=computed(()=>agentView.value?.busy||false)
const interactionBusy=computed(()=>busy.value||agentWorking.value||ticketBusy.value)
const messagesPane=ref<HTMLElement>()
const taskDialog=ref<HTMLDialogElement>(),taskTrigger=ref<HTMLButtonElement>()
function openTask(){if(page.value!=='chat')return;closeNavigation(false);nextTick(()=>{if(!taskDialog.value?.open)taskDialog.value?.showModal()})}
function closeTask(){taskDialog.value?.close();nextTick(()=>taskTrigger.value?.focus())}
function updateAgent(id:number,value:AgentView){const old=agentViews.value[id];agentViews.value[id]=value;if(id===current.value.id&&old?.messages.length!==value.messages.length){const pane=messagesPane.value;if(!pane||pane.scrollTop+pane.clientHeight>=pane.scrollHeight-180)void scrollBottom()}if(id===current.value.id&&isCompact.value&&value.pending&&value.confirmationId!==old?.confirmationId)openTask()}
const repairDesks=new Map<number,InstanceType<typeof RepairDesk>>()
function setRepairDesk(id:number,el:unknown){if(el)repairDesks.set(id,el as InstanceType<typeof RepairDesk>);else repairDesks.delete(id)}
// On unmount (e.g. after switching consultations) repairMessage is already gone, so remember which desk is mounted.
let mountedDeskId:number|undefined
function deskRef(el:unknown){const id=el?repairMessage.value?.id:mountedDeskId;if(id===undefined)return;mountedDeskId=el?id:undefined;setRepairDesk(id,el)}
const pausedRepairs=ref(new Set<number>())
const repairMessage=computed(()=>[...current.value.messages].reverse().find(m=>m.result?.action==='repair'))
const repairActive=computed(()=>!!repairMessage.value&&!pausedRepairs.value.has(current.value.id))
const agentMessages=computed(()=>agentView.value?.messages.filter((m,i)=>!(i===0&&m.role==='user'))||[])
watch(()=>repairMessage.value?.id,()=>{if(isCompact.value&&repairMessage.value)openTask()})
const hasMessages = computed(() => current.value.messages.length > 0)
const recent = computed(() => consultations.value.filter(s => s.turnCount || s.messages.length).slice().sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)))
const historySearch=ref('')
const matchingRecent=computed(()=>recent.value.filter(s=>(s.title+' '+s.campus).includes(historySearch.value.trim())))
function openSaved(cid:string){const item=consultations.value.find(s=>s.serverId===cid);if(item)void selectConsultation(item.id)}
const historyIds=computed(()=>consultations.value.flatMap(c=>c.serverId?[c.serverId]:[]))
const prompts = ['饭卡丢了怎么办？', '微信怎么给饭卡充值？', '饭卡刷不了，应该联系哪个IT电话？', '实体卡和虚拟卡需要分别充值吗？', '通州深夜食堂最晚供应到几点？', '通州先锋早餐几点之前有优惠？', '宿舍水龙头漏水，帮我报修', '从通州西南门到禾园食堂怎么走？']
const suggestedQuestions = computed(() => {
  if (!hasMessages.value) return prompts
  const lastAnswer = [...current.value.messages].reverse().find(m => m.result)
  const lastQuestion = [...current.value.messages].reverse().find(m => m.role === 'user')
  const topic = lastAnswer?.result?.retrieval_query || lastQuestion?.text || ''
  if (/IT|电话|热线|刷不了/.test(topic)) return [campus.value === '中关村校区' ? '那通州呢？' : '中关村呢？', '人工服务窗口在哪里？', '人工服务什么时间上班？']
  if (/充值|余额|交通卡|账户/.test(topic)) return ['那实体卡和虚拟卡要各充一次吗？', '给电子交通卡充的钱，饭卡能直接用吗？', '充值没有到账怎么办？']
  if (/挂失|丢|不见|找回/.test(topic)) return ['挂失后还能用虚拟卡吃饭吗？', '那原来的卡又找回来了呢？', '自助补卡有没有暂停办理的时段？']
  if (/早餐|优惠/.test(topic)) return ['这个优惠每人每天最多能用多少额度？', '哪些人可以享受这个优惠？']
  if (/食堂|餐饮/.test(topic)) return ['通州食堂有哪些餐饮类型？', '通州先锋早餐几点之前有优惠？', '宿舍水龙头漏水，帮我报修']
  return prompts.slice(0, 3)
})
const statusText = computed(() => ({ checking: '正在连接服务', ready: '服务已连接', missing_api_key: '服务待配置', offline: '服务暂未连接' }[health.value]))
async function checkHealth() {
  health.value = 'checking'
  try { const r = await authFetch('/api/health', { signal: AbortSignal.timeout(5000) }); if (!r.ok) throw Error(); const d = await r.json(); health.value = d.status === 'ready' ? 'ready' : 'missing_api_key' } catch { health.value = 'offline' }
}
function focusInput() { nextTick(() => textarea.value?.focus()) }
function newConsultation() {
  if(ticketBusy.value)return
  navigate('chat')
  if (busy.value || agentWorking.value || historyLoading.value) return
  if (current.value.serverId || hasMessages.value) { const id = nextId.value++; consultations.value.push({ id, title: '新咨询', messages: [], campus: campus.value, turnCount: 0, updatedAt: '', loaded: true }); activeId.value = id }
  remember(); deleteTarget.value = null
  text.value = ''; closeNavigation(false); showHelp.value = false; focusInput()
}
async function loadConsultation(item: Consultation) {
  if (!item.serverId) return
  const data = await getConversation(item.serverId)
  item.messages = data.turns.flatMap(turn => [
    { id: nextId.value++, role: 'user' as const, text: turn.question, campus: turn.campus },
    { id: nextId.value++, role: 'assistant' as const, text: turn.response.answer, campus: turn.campus, state: 'done' as const, result: turn.response, question: turn.question, requestId: turn.request_id }
  ])
  item.title = data.title; item.campus = data.campus; item.turnCount = data.turn_count; item.updatedAt = data.updated_at; item.loaded = true
}
async function selectConsultation(id: number) {
  if(ticketBusy.value)return
  navigate('chat')
  if (busy.value || agentWorking.value || historyLoading.value) return
  const item = consultations.value.find(s => s.id === id)!
  historyLoading.value = true; historyError.value = ''
  try { if (!item.loaded) await loadConsultation(item); activeId.value = id; campus.value = item.campus; remember(item.serverId); deleteTarget.value = null; closeNavigation(); showHelp.value = false; await scrollBottom() }
  catch (error) { historyError.value = error instanceof Error ? error.message : '无法恢复咨询记录，请重试。' }
  finally { historyLoading.value = false }
}
async function restoreHistory() {
  if (busy.value) return
  historyLoading.value = true; historyError.value = ''
  try {
    const rows = await listConversations()
    for (const row of rows) {
      const existing = consultations.value.find(s => s.serverId === row.id)
      if (existing) { existing.turnCount = row.turn_count; existing.updatedAt = row.updated_at; existing.title = row.title }
      else consultations.value.push({ id: nextId.value++, serverId: row.id, title: row.title, campus: row.campus, turnCount: row.turn_count, updatedAt: row.updated_at, messages: [], loaded: false })
    }
    let saved: string | null = null
    try { saved = localStorage.getItem('campus-active-conversation:'+currentUser.value!.id) } catch { /* Browser storage unavailable. */ }
    const item = consultations.value.find(s => s.serverId === saved)
    if (item) { await loadConsultation(item); activeId.value = item.id; campus.value = item.campus }
  } catch (error) { historyError.value = error instanceof Error ? error.message : '无法读取咨询记录。' }
  finally { historyLoading.value = false }
}
async function removeConsultation(item: Consultation) {
  if (busy.value || historyLoading.value || !item.serverId) return
  historyLoading.value = true; historyError.value = ''
  try {
    await deleteConversation(item.serverId)
    consultations.value = consultations.value.filter(s => s.id !== item.id)
    if (activeId.value === item.id) { const id = nextId.value++; consultations.value.push({ id, title: '新咨询', messages: [], campus: campus.value, turnCount: 0, updatedAt: '', loaded: true }); activeId.value = id; remember() }
    deleteTarget.value = null
  } catch (error) { historyError.value = error instanceof Error ? error.message : '删除失败，请重试。' }
  finally { historyLoading.value = false }
}
function openTickets(){navigate('tickets')}
function usePrompt(prompt: string) { text.value = prompt; focusInput() }
function resize() { const el = textarea.value; if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 160) + 'px' } }
function keydown(event: KeyboardEvent) { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); void send() } }
async function scrollBottom() { await nextTick(); const pane=messagesPane.value;if(pane)pane.scrollTop=pane.scrollHeight;else bottom.value?.scrollIntoView({behavior:'instant',block:'end'}) }
async function resolve(message: Message, question: string, scope: Campus, consultation: Consultation) {
  busy.value = true; message.state = 'loading'; message.text = ''; message.result = undefined; await scrollBottom()
  try {
    if (!consultation.serverId) { const created = await createConversation(scope); consultation.serverId = created.id }
    remember(consultation.serverId); message.requestId ||= newRequestIdValue()
    activeController=new AbortController()
    message.result = await askStream(question, scope, consultation.serverId, message.requestId,activeController,(event,data)=>{if(event==='status')message.phase=data.label;if(event==='delta')message.text=data.text})
    message.text = message.result.answer; message.state = 'done'; health.value = 'ready'
    const actualCampus = message.result.campus || scope
    message.campus = actualCampus
    const index = consultation.messages.findIndex(m => m.id === message.id)
    const user = consultation.messages[index - 1]
    if (user?.role === 'user') user.campus = actualCampus
    if (current.value.id === consultation.id) campus.value = actualCampus
    consultation.turnCount++; consultation.campus = actualCampus; consultation.updatedAt = new Date().toISOString()
  }
  catch (error) { message.text = error instanceof DOMException && error.name==='AbortError' ? '已停止接收本轮回答。可重试或发起新咨询；已完成的业务操作不会被撤销。' : error instanceof Error ? error.message : '暂时无法获得回答，请稍后重试。'; message.state = 'error' }
  finally { activeController=null;busy.value = false; await scrollBottom(); focusInput() }
}
async function send(photo?: RepairPhoto) {
  const question = text.value.trim(); if (!question || busy.value || agentWorking.value || historyLoading.value || question.length > 2000 || current.value.messages.some(m => m.state === 'error')) return
  if(repairActive.value&&repairMessage.value){
    const desk=repairDesks.get(repairMessage.value.id)
    if(desk){busy.value=true;try{const outcome=await desk.sendFollowup(question);if(outcome==='sent'){text.value='';await nextTick();resize();await scrollBottom()}else if(isCompact.value&&outcome==='login')openTask()}finally{busy.value=false}return}
    return
  }
  const s = current.value; if (!s.messages.length) s.title = question
  const scope = campus.value
  s.messages.push({ id: nextId.value++, role: 'user', text: question, campus: scope })
  const id = nextId.value++; s.messages.push({ id, role: 'assistant', text: '', campus: scope, question, state: 'loading', photo })
  text.value = ''; await nextTick(); resize()
  await resolve(s.messages.find(m => m.id === id)!, question, scope, s)
}
async function retry(message: Message) { if (!busy.value && message.question) await resolve(message, message.question, message.campus, current.value) }
async function copy(message: Message) { try { await navigator.clipboard.writeText(message.text); copied.value = message.id; setTimeout(() => { copied.value = null }, 2000) } catch { /* Answer stays selectable when clipboard permissions are unavailable. */ } }
onMounted(() => { void checkHealth(); void restoreHistory(); startFeed() })
onUnmounted(() => stopFeed())
const photoOpen = ref(false)
function openTicketFromToast(id: string) { focusTicket.value = id; navigate('tickets') }
async function askFromHome(question: string, photoFile?: File) {
  if (interactionBusy.value || historyLoading.value) return
  // Switch to a fresh consultation before showing the chat page, so a restored repair
  // session in the previous consultation cannot capture (or block) this question.
  if (current.value.serverId || hasMessages.value) {
    const id = nextId.value++
    consultations.value.push({ id, title: '新咨询', messages: [], campus: campus.value, turnCount: 0, updatedAt: '', loaded: true })
    activeId.value = id
  }
  remember(); deleteTarget.value = null
  navigate('chat')
  text.value = question
  await nextTick()
  await send(photoFile ? preparePhoto(photoFile) : undefined)
}
function onVoice(value: string) { text.value = value; nextTick(resize) }
</script>

<template>
  <a class="skip-link" href="#question">跳到问题输入</a>
  <div class="app-shell">
    <button v-if="mobileOpen" class="sidebar-scrim" aria-label="关闭导航" tabindex="-1" @click="closeNavigation()"></button>
    <aside id="consultation-nav" ref="nav" class="sidebar" :class="{ open: mobileOpen }" :role="isCompact ? 'dialog' : undefined" :aria-modal="isCompact && mobileOpen ? true : undefined" aria-label="咨询导航" @keydown="navKeys"><button ref="navClose" class="icon-button nav-close" aria-label="关闭咨询导航" @click="closeNavigation()"><Icon name="close"/></button>
      <a class="brand" href="#" @click.prevent="navigate('home')"><img class="brand-emblem" src="/brand/ruc-emblem.svg" alt="" width="52" height="52"><span class="brand-text"><span class="brand-name">中国人民大学</span><span class="brand-service">校园服务助手</span></span></a>
      <button class="new-button" :disabled="interactionBusy || historyLoading" @click="newConsultation"><Icon name="plus"/>发起新咨询</button>
      <nav><button class="nav-link" :class="{selected:page==='home'}" :aria-current="page==='home'?'page':undefined" :disabled="interactionBusy" @click="navigate('home')"><Icon name="home"/>首页</button><button class="nav-link" :class="{selected:page==='chat'}" :aria-current="page==='chat'?'page':undefined" :disabled="interactionBusy" @click="navigate('chat')"><Icon name="chat"/>服务咨询<span class="nav-dot"></span></button><button class="nav-link" :class="{selected:page==='tickets'}" :aria-current="page==='tickets'?'page':undefined" :disabled="interactionBusy" @click="openTickets"><Icon name="book"/>我的工单<span v-if="unreadCount" class="nav-badge" :aria-label="`${unreadCount} 条新动态`">{{unreadCount}}</span></button><button class="nav-link" :class="{selected:page==='services'}" :aria-current="page==='services'?'page':undefined" :disabled="interactionBusy" @click="navigate('services')"><Icon name="book"/>校园服务台</button><button class="nav-link" :class="{selected:page==='map'}" :aria-current="page==='map'?'page':undefined" :disabled="interactionBusy" @click="navigate('map')"><Icon name="map"/>校园地图</button><button class="nav-link" :class="{selected:page==='profile'}" :aria-current="page==='profile'?'page':undefined" :disabled="interactionBusy" @click="navigate('profile')"><Icon name="person"/>个人主页</button></nav>
      <div class="recent-section"><h2>最近咨询</h2><input v-if="recent.length" v-model="historySearch" class="history-search" aria-label="按标题或校区搜索咨询" placeholder="搜索标题或校区"><p v-if="historySearch && !matchingRecent.length" class="history-note">没有匹配的咨询。</p><p v-if="!recent.length" class="empty-history">从一个问题开始，<br>让校园生活更从容。</p><p v-if="historyLoading" class="history-note" role="status">正在读取咨询记录…</p><div v-for="item in matchingRecent" :key="item.id" class="history-row"><button class="history-item" :class="{ active: activeId === item.id }" :title="item.title" :disabled="interactionBusy || historyLoading" @click="selectConsultation(item.id)">{{ item.title }}</button><button v-if="item.serverId" class="icon-button history-delete" :disabled="interactionBusy || historyLoading" :aria-label="`删除咨询：${item.title}`" @click="deleteTarget = deleteTarget === item.id ? null : item.id"><Icon name="close"/></button><div v-if="deleteTarget === item.id" class="delete-confirm"><p>删除咨询记录？已提交工单会保留。</p><button :disabled="historyLoading" @click="removeConsultation(item)">确认删除</button><button @click="deleteTarget = null">取消</button></div></div><p v-if="recent.length" class="history-note">当前账号的咨询记录</p><div v-if="historyError" class="history-error" role="alert"><p>{{ historyError }}</p><button class="text-button" :disabled="interactionBusy || historyLoading" @click="restoreHistory">重新读取记录</button></div></div>
      <div class="sidebar-bottom"><button class="help-link" :disabled="interactionBusy" @click="navigate('lab')"><Icon name="trace"/>问答验收台</button><div class="sidebar-account"><button class="account-profile-link" :disabled="interactionBusy" @click="navigate('profile')"><strong>{{currentUser!.name}}</strong><span>{{currentUser!.profile.grade}} · {{currentUser!.profile.major}}</span></button><button class="account-logout" :disabled="interactionBusy" @click="signOut">退出登录</button><p v-if="logoutError" class="auth-error" role="alert">{{logoutError}}</p></div><button class="help-link" @click="showHelp = !showHelp; closeNavigation()"><Icon name="book"/>使用说明</button><a href="https://www.ruc.edu.cn/" target="_blank" rel="noopener noreferrer" class="official-link">中国人民大学官网<Icon name="external"/></a><p>信息系统分析与设计 · 课程项目</p></div>
    </aside>
    <main class="workspace" :class="{ 'is-welcome': (page==='chat' && !hasMessages) || page==='home' }" :inert="mobileOpen && isCompact"><div v-if="(page==='chat' && !hasMessages) || page==='home'" class="workspace-decor" aria-hidden="true"><div class="decor-glow"></div><MagnoliaArt class="decor-magnolia"/><FallingLeaves class="decor-leaves" :density=".8"/></div>
      <header class="topbar"><div class="header-title"><button ref="menuTrigger" class="icon-button mobile-menu" aria-label="打开导航" :aria-expanded="mobileOpen" aria-controls="consultation-nav" @click="mobileOpen = true"><Icon name="menu"/></button><span>{{page==='lab'?'问答验收台':page==='home'?'首页':page==='services'?'校园服务台':page==='tickets'?'我的工单':page==='map'?'校园地图':page==='profile'?'个人主页':'校园服务咨询'}}</span></div><button v-if="page==='chat' && repairMessage && isCompact" ref="taskTrigger" class="task-open" @click="openTask">办理详情<span v-if="agentView?.pending" class="task-attention">待确认</span></button><label v-if="page==='chat'||page==='home'" class="campus-select"><span>所在校区</span><select v-model="campus" :disabled="interactionBusy" aria-label="所在校区"><option>通州校区</option><option>中关村校区</option><option>苏州校区</option></select></label></header>
      <div v-if="showHelp && page==='chat'" class="help-panel"><div class="help-heading"><h2>关于这份校园服务助手</h2><button class="icon-button" aria-label="关闭使用说明" @click="showHelp = false"><Icon name="close"/></button></div><p>选择所在校区，描述你想了解的问题。回答会附上所采用的资料，方便你进一步核实。报修时在同一输入框补充信息，在办理详情中核对并确认；手机可从顶部打开办理详情。</p><p>当前试用知识主要覆盖餐食与校园卡服务，其他校园服务资料将逐步补充。同一咨询中可结合最近六轮对话理解追问。问题明确提到的校区优先于页面选择；跨校区追问承接问题主题，并重新查找目标校区资料。发起新咨询会开启独立对话。</p><p>咨询记录按当前登录账号保存在本机，刷新后可恢复，也可在侧栏删除。较早记录可查看，但不一定参与当前追问理解。本项目为课程原型，办理前请以学校最新通知与实际安排为准。</p></div>
      <HomePage v-if="page==='home'" :recent="recent" :busy="interactionBusy || historyLoading" @ask="askFromHome" @navigate="navigate" @open-consultation="selectConsultation" @photo="photoOpen=true" @service="openService"/><CampusServices v-if="page==='services'" :initial-tab="serviceTab" :default-campus="campus" @ask="askFromHome" @map="expandMap"/><RoutingLab v-if="page==='lab'"/><ProfilePage @incidents="openService('incidents')" :history-ids="historyIds" @open-saved="openSaved" v-if="page==='profile'" :focus-memory="memoryFocus" @busy="ticketBusy=$event" @tickets="navigate('tickets')"/><MapPlanner v-if="page==='map'" @ask="askFromHome" @ticket="openTicketFromToast" :initial="mapSeed" :default-campus="campus" @campus="campus=$event as Campus;mapSeed=null"/><MyTickets v-if="page==='tickets'" @busy="ticketBusy=$event"/><div v-show="page==='chat'" class="content" :class="{ 'with-messages': hasMessages, 'has-task': !!repairMessage || !!mapMessage }"><div class="conversation-column">
        <section v-if="!hasMessages" class="welcome" aria-labelledby="welcome-title"><p class="welcome-eyebrow">中国人民大学 · 校园服务助手</p><div class="welcome-title"><span class="welcome-mark" aria-hidden="true">问</span><h1 id="welcome-title">校园里的事，在这里问。</h1></div><p class="welcome-description">从日常所需，到办事指引。让每个问题，都有据可循。</p></section>
        <h1 v-else class="sr-only">校园服务咨询记录</h1>
        <section v-if="hasMessages" ref="messagesPane" class="messages" aria-label="咨询记录" aria-live="polite" aria-relevant="additions text">
          <article v-for="message in current.messages" :key="message.id" class="message" :class="message.role">
            <div v-if="message.result?.action!=='repair'" class="message-heading"><span>{{ message.role === 'user' ? '你' : '校园服务助手' }}</span><span v-if="message.role === 'user'" class="message-campus">{{ message.campus }}</span></div>
            <div v-if="message.state === 'loading'" class="loading-answer" role="status"><span>{{message.phase||'正在理解问题、查找资料并整理回答'}}</span><p v-if="message.text" class="message-text">{{message.text}}</p><div v-else class="loading-lines"><i></i><i></i><i></i></div></div>
            <div v-else-if="message.state === 'error'" class="error-answer" role="alert"><p>{{ message.text }}</p><button :disabled="interactionBusy" class="text-button" @click="retry(message)"><Icon name="retry"/>重新尝试</button></div>
            <template v-else><p v-if="message.result?.answer_source==='web'" class="web-badge"><Icon name="external"/>来自人大官网联网检索 · 未经人工审核</p><p v-if="message.result?.action!=='repair'" class="message-text">{{ message.text }}</p><template v-if="message.result"><details v-if="message.result.evidence.length" class="evidence"><summary><Icon name="book"/><span>查看回答依据</span><span class="evidence-count">{{ message.result.evidence.length }} 条资料</span><Icon name="chevron"/></summary><div class="evidence-list"><div v-for="e in message.result.evidence" :key="e.qa_id" class="evidence-item"><h3>{{ e.question }}</h3><p v-if="e.issue">{{ e.issue }}</p><div v-for="source in e.sources" :key="source.source_key" class="source"><a v-if="safeUrl(source.url)" :href="safeUrl(source.url)" target="_blank" rel="noopener noreferrer">{{ source.title }}<Icon name="external"/></a><span v-else>{{ source.title }}</span><p>{{ source.source_type }}</p><p v-if="source.limitations">{{ source.limitations }}</p></div></div></div></details><details v-if="message.result.web_sources?.length" class="evidence web-evidence" open><summary><Icon name="external"/><span>官网页面来源</span><span class="evidence-count">{{ message.result.web_sources.length }} 个页面 · ruc.edu.cn</span><Icon name="chevron"/></summary><ol class="web-source-list"><li v-for="w in message.result.web_sources" :key="w.web_id"><a v-if="safeUrl(w.url)" :href="safeUrl(w.url)" target="_blank" rel="noopener noreferrer">{{ w.title }}<Icon name="external"/></a><span class="web-source-meta">{{ w.site || '中国人民大学' }}<template v-if="w.date"> · {{ w.date }}</template><template v-if="w.full_text===false"> · 仅摘要</template></span></li></ol><p class="web-source-note">页面内容可能已过时，请以原文与学校最新通知为准。</p></details><p v-if="message.result.navigation && message.id===mapMessage?.id && !isCompact" class="map-chat-status">{{message.result.navigation.route?'路线已显示在右侧地图，可拖动或放大查看。':'右侧已显示对应校区地图，补充起终点后可规划路线。'}}</p><button v-if="message.result.navigation" class="map-chat-link" @click="expandMap(message.result.navigation)">打开完整地图<Icon name="external"/></button><details v-if="message.result.personal_memory && (message.result.personal_memory.saved.length||message.result.personal_memory.used.length||message.result.personal_memory.sources.length)" class="personal-memory-note"><summary>{{message.result.personal_memory.saved.length?'本轮记录了个人偏好':'本轮参考了跨对话记忆'}}</summary><p v-for="item in message.result.personal_memory.saved" :key="'saved:'+item.kind">本轮记录：{{item.content}}</p><p v-for="item in message.result.personal_memory.used" :key="'used:'+item.kind">参考偏好：{{item.content}}</p><p v-for="item in message.result.personal_memory.sources" :key="item.conversation_id">参考过往咨询主题：{{item.question}}（{{item.campus}}）</p><button class="text-button" :disabled="interactionBusy" @click="manageMemory">管理跨对话记忆</button><p>以上记录反映本轮使用情况，当前保存状态以个人主页为准。</p></details><RetrievalTrace v-if="message.result.trace" :trace="message.result.trace"/><div v-if="message.result.action!=='repair'" class="answer-bottom"><p>{{ message.result.notice }}</p><button class="icon-button" :aria-label="copied === message.id ? '已复制回答' : '复制回答'" @click="copy(message)"><Icon :name="copied === message.id ? 'check' : 'copy'"/></button></div><AnswerTools v-if="message.result.action!=='repair'" :answer="message.result" :question="message.question || ''" :cid="current.serverId" :rid="message.requestId"/></template></template>
          <template v-if="message.id===repairMessage?.id"><p v-if="!agentMessages.length" class="task-handoff">{{isCompact?'打开办理详情，核对报修信息。':'正在带入你的身份与资料，整理报修信息。'}}</p><article v-for="(entry,index) in agentMessages" :key="index" class="message agent-entry" :class="entry.role"><div class="message-heading">{{entry.role==='user'?'你':'校园服务助手'}}</div><p class="message-text">{{entry.text}}</p></article><p v-if="agentView?.busy" class="agent-live" role="status">{{agentView.phase}}</p><p v-if="agentView?.error" class="task-inline-error" role="alert">{{agentView.error}} 输入内容已保留，可重试。</p></template></article><div ref="bottom"></div>
        </section>
        <div v-if="repairMessage" class="repair-routing"><span>{{repairActive?'正在办理后勤报修':'普通咨询 · 报修草稿已保留'}}</span><button v-if="repairActive" :disabled="interactionBusy" @click="pausedRepairs.add(current.id)">返回普通咨询</button><button v-else :disabled="interactionBusy" @click="pausedRepairs.delete(current.id)">继续报修</button></div><form class="composer" @submit.prevent="send()"><label for="question" class="sr-only">你的校园服务问题</label><textarea id="question" ref="textarea" v-model="text" rows="2" maxlength="2000" :placeholder="repairActive?'继续补充报修信息，例如：学宿1号楼203室':'想了解什么校园服务？'" :disabled="interactionBusy || historyLoading" @input="resize" @keydown="keydown"></textarea><div class="composer-toolbar"><span class="composer-hint">{{ busy ? '正在整理回答，请稍候' : historyLoading ? '正在读取咨询记录' : current.messages.some(m => m.state === 'error') ? '请先重试失败的回答，或发起新咨询' : 'Enter 发送 · Shift + Enter 换行' }}</span><span class="composer-tools"><VoiceButton :disabled="interactionBusy || historyLoading" @text="onVoice"/><button type="button" class="icon-button composer-tool" :disabled="interactionBusy" aria-label="拍照报修（演示）" title="拍照报修（演示）" @click="photoOpen=true"><Icon name="camera"/></button></span><button v-if="busy && !repairActive" type="button" class="text-button" @click="stopAnswer">停止接收</button><button class="send-button" type="submit" :disabled="interactionBusy || historyLoading || !text.trim() || current.messages.some(m => m.state === 'error')" aria-label="发送问题"><Icon name="arrow"/></button></div></form>
        <section v-if="!repairActive" class="suggestions" aria-labelledby="suggestion-title"><h2 id="suggestion-title">{{ hasMessages ? '继续问问' : '也可以这样问' }}</h2><div class="suggestion-list"><button v-for="prompt in suggestedQuestions" :key="prompt" :disabled="interactionBusy || historyLoading" @click="usePrompt(prompt)">{{ prompt }}<Icon name="plus"/></button></div></section>
        <footer class="content-footer"><p>回答来自已有资料，具体办理请以学校最新安排为准。</p><button class="connection-status" :class="{ connected: health === 'ready' }" @click="checkHealth" :disabled="health === 'checking'" aria-label="重新检查服务连接"><span></span>{{ statusText }}</button></footer>
        </div><aside id="task-rail" v-show="repairMessage && !mapMessage && !isCompact" class="task-rail" aria-label="办理详情"><div class="task-rail-heading"><h2>办理详情</h2><span>{{agentView?.stage||'后勤报修'}}</span></div><div id="task-desktop-slot"></div></aside>
      <aside v-if="mapMessage && !isCompact" class="map-chat-rail" aria-label="问路地图"><MapPlanner compact :initial="mapMessage.result?.navigation" @expand="expandMap"/></aside></div>
    </main>
  </div>
  <ToastStack @open="openTicketFromToast"/>
  <PhotoRepair v-model:open="photoOpen" @report="askFromHome"/>
  <dialog ref="taskDialog" class="task-dialog" aria-labelledby="mobile-task-title"><div class="task-dialog-heading"><h2 id="mobile-task-title">办理详情</h2><button class="icon-button" aria-label="关闭办理详情" @click="closeTask"><Icon name="close"/></button></div><div id="task-mobile-slot"></div></dialog>
  <Teleport v-if="repairMessage" :to="isCompact?'#task-mobile-slot':'#task-desktop-slot'"><RepairDesk :key="repairMessage.requestId||repairMessage.id" :ref="deskRef" :active="page==='chat'" :campus="repairMessage.result?.campus||repairMessage.campus" :mode="repairMessage.result?.repair_mode" :initial-question="repairMessage.question" :source-id="repairMessage.requestId" :photo="repairMessage.photo" @view="updateAgent(current.id,$event)"/></Teleport>
</template>

<style scoped>.history-search{width:100%;margin:2px 0 8px;padding:6px 9px;border:1px solid #d9cfc9;border-radius:6px;background:#fff;font-size:12px;color:#382f30}</style>

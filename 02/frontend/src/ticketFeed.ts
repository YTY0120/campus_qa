// Live ticket feed: polls the student's tickets, detects changes made by staff,
// raises toasts and keeps an unread count. Polling pauses while the tab is hidden.
import { computed, ref } from 'vue'
import { authFetch, currentUser } from './auth'

export interface TicketEvent { seq: number; action: string; new_state: string; old_state?: string; actor: string; actor_name: string; note: string; created_at: string }
export interface Ticket {
  id: string; campus: string; category: string; location: string; description: string; state: string; state_label: string
  department: string; assignee: string; version: number; created_at: string; updated_at?: string; owner?: string
  events: TicketEvent[]; attachments: { id: string; name: string; size: number }[]
  comments?: {id: string; actor_name: string; text: string; created_at: string}[]
  materials?: {name:string;quantity:number;unit:string}[]
  reporter?: { name?: string; student_id?: string; phone?: string }
  rating?: { score: number; comment: string; created_at: string } | null
}
export interface Toast { id: number; ticketId: string; title: string; body: string; tone: 'info' | 'success' | 'action' }

export const STAGES = [
  { state: 'submitted', label: '已提交' },
  { state: 'accepted', label: '已受理' },
  { state: 'processing', label: '处理中' },
  { state: 'resolved', label: '待确认' },
  { state: 'closed', label: '已完成' }
]
export function stageIndex(state: string) { return STAGES.findIndex(s => s.state === state) }

export const tickets = ref<Ticket[]>([])
export const toasts = ref<Toast[]>([])
export const feedReady = ref(false)
export const focusTicket = ref('')
const seen = ref<Record<string, number>>({})
let timer = 0, toastId = 1, running = false, inFlight = false

const POLL_MS = 3000
function seenKey() { return 'campus-ticket-seen:' + (currentUser.value?.id || '') }
function loadSeen() { try { seen.value = JSON.parse(localStorage.getItem(seenKey()) || '{}') } catch { seen.value = {} } }
function saveSeen() { try { localStorage.setItem(seenKey(), JSON.stringify(seen.value)) } catch { /* storage unavailable */ } }

// A ticket is unread when someone else changed it after the student last looked.
function lastForeignVersion(t: Ticket) {
  const me = currentUser.value?.id
  const foreign = t.events.filter(e => e.actor !== me).length
  return foreign ? t.version : 0
}
export const unreadIds = computed(() => tickets.value.filter(t => {
  const foreign = lastForeignVersion(t)
  return foreign > 0 && (seen.value[t.id] ?? 0) < foreign && t.events.at(-1)?.actor !== currentUser.value?.id
}).map(t => t.id))
export const unreadCount = computed(() => unreadIds.value.length)
export const needsMe = computed(() => tickets.value.filter(t => t.state === 'resolved' || (t.state === 'closed' && !t.rating && t.events.at(-1)?.actor === currentUser.value?.id)))

export function markSeen(id: string) {
  const t = tickets.value.find(x => x.id === id)
  if (!t) return
  seen.value = { ...seen.value, [id]: t.version }
  saveSeen()
}

function message(t: Ticket, e: TicketEvent): Omit<Toast, 'id' | 'ticketId'> | null {
  const where = t.location
  if(e.action==='comment')return {title:'工单有新的补充说明',body:where,tone:'info'}
  switch (e.new_state) {
    case 'accepted': return { title: '你的报修已被受理', body: `${where} · ${e.actor_name}`, tone: 'info' }
    case 'processing':
      return e.old_state === 'resolved'
        ? { title: '工单已退回继续处理', body: where, tone: 'info' }
        : { title: `${t.assignee || '维修人员'} 已开始处理`, body: where, tone: 'info' }
    case 'resolved': return { title: '报修已处理完成，请确认是否解决', body: e.note ? `处理结果：${e.note}` : where, tone: 'action' }
    case 'closed': return { title: '工单已完成', body: `${where} · 欢迎为本次服务打分`, tone: 'success' }
    case 'cancelled': return { title: '工单已取消', body: where, tone: 'info' }
    default: return null
  }
}

export function pushToast(t: Omit<Toast, 'id'>) {
  const toast = { ...t, id: toastId++ }
  toasts.value = [...toasts.value.slice(-2), toast]
  window.setTimeout(() => dismissToast(toast.id), 7000)
}
export function dismissToast(id: number) { toasts.value = toasts.value.filter(t => t.id !== id) }

function diff(previous: Ticket[], next: Ticket[]) {
  const me = currentUser.value?.id
  const before = new Map(previous.map(t => [t.id, t]))
  for (const t of next) {
    const old = before.get(t.id)
    if (!old || old.version === t.version) continue
    const fresh = t.events.filter(e => e.seq > (old.events.at(-1)?.seq ?? 0) && e.actor !== me)
    const last = fresh.at(-1)
    const text = last && message(t, last)
    if (text) pushToast({ ticketId: t.id, ...text })
  }
}

export async function refreshTickets() {
  if (inFlight || !currentUser.value) return
  inFlight = true
  try {
    const r = await authFetch('/api/logistics/tickets', { signal: AbortSignal.timeout(10000) })
    if (!r.ok) return
    const next: Ticket[] = await r.json()
    if (!Array.isArray(next)) return
    if (feedReady.value) diff(tickets.value, next)
    tickets.value = next
    feedReady.value = true
  } catch { /* transient: next poll retries */ }
  finally { inFlight = false }
}

function tick() {
  if (!running) return
  if (!document.hidden) void refreshTickets()
  timer = window.setTimeout(tick, POLL_MS)
}
function onVisible() { if (!document.hidden) void refreshTickets() }

export function startFeed() {
  if (running) return
  running = true
  loadSeen()
  document.addEventListener('visibilitychange', onVisible)
  tick()
}
export function stopFeed() {
  running = false
  window.clearTimeout(timer)
  document.removeEventListener('visibilitychange', onVisible)
  tickets.value = []; toasts.value = []; feedReady.value = false
}

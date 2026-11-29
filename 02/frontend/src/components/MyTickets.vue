<script setup lang="ts">
import { requestId as newRequestIdValue } from '../requestId'
import { currentUser, authFetch } from '../auth'
import { computed, onMounted, ref, watch } from 'vue'
import { tickets, refreshTickets, feedReady, focusTicket, markSeen, unreadIds, type Ticket } from '../ticketFeed'
import TicketProgress from './TicketProgress.vue'
import TicketExtras from './TicketExtras.vue'
const emit = defineEmits<{ busy: [value: boolean] }>()
const selected = ref(''), search = ref(''), filter = ref(''), busy = ref(false), error = ref(''), pending = ref(''), note = ref('')
const stars = ref(0), hover = ref(0), comment = ref(''), justRated = ref('')
const operationId = ref(newRequestIdValue())
watch([pending, selected, note], () => operationId.value = newRequestIdValue())
const states: Record<string, string> = { submitted: '待受理', accepted: '已受理', processing: '处理中', resolved: '待用户确认', closed: '已关闭', cancelled: '已取消' }
const rows = computed(() => tickets.value)
const filtered = computed(() => rows.value.filter(t => (!filter.value || t.state === filter.value) && (!search.value.trim() || (t.id + t.location + t.description).includes(search.value.trim()))))
const detail = computed(() => rows.value.find(t => t.id === selected.value))
const handlingHint = computed(() => {
  const ticket = detail.value
  if (!ticket) return ''
  const department = ticket.department || '工作人员'
  switch (ticket.state) {
    case 'submitted': return `等待${department}受理工单。`
    case 'accepted': return `下一步由${department}安排处理人员。`
    case 'processing': return `${ticket.assignee || department}正在处理，处理结果会显示在这里。`
    default: return ''
  }
})
const statusUpdatedAt = computed(() => {
  const ticket = detail.value
  return ticket?.updated_at || ticket?.events.at(-1)?.created_at || ticket?.created_at
})
const starWords = ['', '很不满意', '不太满意', '一般', '满意', '非常满意']

async function api(path: string, body?: object) {
  const r = await authFetch('/api/logistics' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(18000) })
  const d = await r.json().catch(() => null)
  if (!r.ok) throw Error(d?.detail?.message || '工单请求失败，请重试。')
  return d
}
async function run(fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = true; emit('busy', true); error.value = ''
  try { await fn() } catch (e) { error.value = e instanceof Error ? e.message : '请求失败' } finally { busy.value = false; emit('busy', false) }
}
async function refresh() { await refreshTickets(); if (selected.value && !rows.value.some(t => t.id === selected.value)) selected.value = ''; pending.value = '' }
function choose(t: Ticket) { selected.value = t.id; pending.value = ''; note.value = ''; error.value = ''; stars.value = 0; comment.value = ''; markSeen(t.id) }
async function confirm() {
  if (!detail.value || !pending.value) return
  const t = detail.value
  if (pending.value === 'reopen' && note.value.trim().length < 5) { error.value = '请填写至少5个字的未解决原因。'; return }
  await run(async () => {
    await api('/tickets/' + encodeURIComponent(t.id) + '/transitions', { action: pending.value, version: t.version, note: note.value, request_id: operationId.value })
    await refresh(); markSeen(t.id)
  })
}
async function rate() {
  const t = detail.value
  if (!t || !stars.value) { error.value = '请先选择星级。'; return }
  await run(async () => {
    await api('/tickets/' + encodeURIComponent(t.id) + '/rating', { score: stars.value, comment: comment.value.trim() })
    justRated.value = t.id; await refresh(); markSeen(t.id)
  })
}
async function download(id: string, name: string) {
  await run(async () => {
    const r = await authFetch('/api/logistics/attachments/' + encodeURIComponent(id))
    if (!r.ok) throw Error('附件不存在或无权下载。')
    const url = URL.createObjectURL(await r.blob())
    const a = document.createElement('a'); a.href = url; a.download = name; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
}
// Opening from a notification selects that ticket; live updates to the open ticket count as read.
watch(focusTicket, id => { if (id) { const t = rows.value.find(x => x.id === id); if (t) choose(t); focusTicket.value = '' } }, { immediate: true })
watch(rows, () => { if (selected.value) markSeen(selected.value); if (focusTicket.value) { const t = rows.value.find(x => x.id === focusTicket.value); if (t) { choose(t); focusTicket.value = '' } } })
onMounted(() => { void run(refresh) })
</script>
<template><section class="my-tickets" aria-labelledby="tickets-title">
  <div class="tickets-heading"><div><h1 id="tickets-title">我的工单</h1><p>可查看处理进度、核对结果和评价服务。</p></div>
    <div v-if="currentUser" class="tickets-account"><span>页面打开时自动刷新</span><button :disabled="busy" @click="run(refresh)">{{ busy ? '正在读取…' : '刷新工单' }}</button></div></div>
  <p v-if="error" role="alert" class="tickets-error">{{ error }}</p>
  <p v-if="!feedReady && !error" role="status">正在读取工单…</p>
  <template v-else>
    <div class="tickets-toolbar"><input v-model="search" aria-label="搜索我的工单" placeholder="搜索工单号、地点或问题"><select v-model="filter" aria-label="筛选工单状态"><option value="">全部状态</option><option v-for="(label, state) in states" :key="state" :value="state">{{ label }}</option></select><span>{{ filtered.length }} 条工单</span></div>
    <div class="tickets-layout" :class="{ 'show-detail': !!detail }">
      <section class="tickets-list" aria-label="我的工单列表">
        <p v-if="!filtered.length" class="tickets-empty">{{ rows.length ? '没有符合条件的工单，请调整筛选。' : '还没有工单。可返回服务咨询，描述需要报修的问题。' }}</p>
        <button v-for="t in filtered" :key="t.id" class="tickets-row" :class="{ selected: t.id === selected, unread: unreadIds.includes(t.id) }" :aria-pressed="t.id === selected" @click="choose(t)">
          <span class="tickets-row-top"><strong>{{ t.location }}</strong><span><i v-if="unreadIds.includes(t.id)" class="row-new">新动态</i>{{ t.state_label }}</span></span>
          <span class="tickets-desc">{{ t.description }}</span>
          <TicketProgress :state="t.state" compact/>
          <span class="tickets-row-meta">{{ t.campus }} · {{ t.category }} · {{ new Date(t.created_at).toLocaleDateString('zh-CN') }}<template v-if="t.rating"> · {{ '★'.repeat(t.rating.score) }}</template></span>
        </button>
      </section>
      <section class="tickets-detail" aria-label="工单详情"><template v-if="detail">
        <button class="tickets-back" @click="selected = ''; pending = ''">返回工单列表</button>
        <small>{{ detail.id }}</small>
        <div class="tickets-row-top"><h2>{{ detail.location }}</h2><span>{{ detail.state_label }}</span></div>
        <TicketProgress :state="detail.state"/>
        <p v-if="handlingHint">{{ handlingHint }}</p>
        <div v-if="detail.state === 'resolved'" class="tickets-callout">
          <strong>请核对处理结果</strong>
          <p v-if="detail.events.at(-1)?.note">{{ detail.events.at(-1)?.note }}</p>
          <p>问题解决后可确认完成，仍有问题可退回继续处理。</p>
        </div>
        <dl>
          <div><dt>校区</dt><dd>{{ detail.campus }}</dd></div>
          <div><dt>负责部门</dt><dd>{{ detail.department }}</dd></div>
          <div><dt>处理人员</dt><dd>{{ detail.assignee || '尚未安排' }}</dd></div>
          <div v-if="statusUpdatedAt"><dt>状态更新</dt><dd><time :datetime="statusUpdatedAt">{{ new Date(statusUpdatedAt).toLocaleString('zh-CN') }}</time></dd></div>
        </dl>
        <template v-if="detail.reporter?.name"><h3>申请人</h3><p>{{ detail.reporter.name }} · {{ detail.reporter.student_id }}<br>联系电话：{{ detail.reporter.phone || '未填写' }}</p></template>
        <h3>问题描述</h3><p>{{ detail.description }}</p>
        <div v-if="detail.state === 'closed'" class="rating-panel">
          <template v-if="detail.rating"><h3>你的评价</h3><p class="rating-stars" :aria-label="`${detail.rating.score} 星`">{{ '★'.repeat(detail.rating.score) }}<span>{{ '★'.repeat(5 - detail.rating.score) }}</span></p><p v-if="detail.rating.comment">{{ detail.rating.comment }}</p><p v-if="justRated === detail.id" class="rating-thanks">感谢评价，后勤服务中心已收到。</p></template>
          <form v-else @submit.prevent="rate"><h3>为本次服务打分</h3>
            <div class="star-input" role="radiogroup" aria-label="服务评分" @mouseleave="hover = 0">
              <button v-for="n in 5" :key="n" type="button" role="radio" :aria-checked="stars === n" :aria-label="`${n} 星，${starWords[n]}`" :class="{ on: n <= (hover || stars) }" @mouseenter="hover = n" @click="stars = n">★</button>
              <span class="star-word">{{ starWords[hover || stars] || '点击星星评分' }}</span>
            </div>
            <label>评价内容（可选）<textarea v-model="comment" maxlength="300" placeholder="例如：响应及时，问题已经解决" :disabled="busy"></textarea></label>
            <button class="tickets-primary" :disabled="busy">提交评价</button></form>
        </div>
        <h3>处理记录</h3>
        <ol class="tickets-events"><li v-for="e in [...detail.events].reverse()" :key="e.seq"><strong>{{ states[e.new_state] }} · {{ e.actor_name }}</strong><small>{{ new Date(e.created_at).toLocaleString('zh-CN') }}</small><p>{{ e.note }}</p></li></ol>
        <h3>附件</h3><p v-if="!detail.attachments.length" class="tickets-muted">暂无附件</p>
        <button v-for="f in detail.attachments" :key="f.id" :disabled="busy" @click="download(f.id, f.name)">{{ f.name }} · {{ Math.ceil(f.size / 1024) }} KB</button>
        <TicketExtras :key="detail.id" :ticket="detail"/><div class="tickets-actions"><button v-if="['submitted', 'accepted'].includes(detail.state)" :disabled="busy" @click="pending = 'cancel'">取消工单</button><template v-if="detail.state === 'resolved'"><button class="tickets-primary" :disabled="busy" @click="pending = 'close'">确认已解决</button><button :disabled="busy" @click="pending = 'reopen'">仍未解决</button></template></div>
        <form v-if="pending" class="tickets-confirm" @submit.prevent="confirm"><h3>{{ pending === 'cancel' ? '确认取消这张工单？' : pending === 'close' ? '确认问题已解决？' : '退回继续处理' }}</h3><p>{{ detail.location }} · {{ detail.id }}</p><label v-if="pending === 'reopen'">未解决原因（至少5个字）<textarea v-model="note" required minlength="5" maxlength="1000" :disabled="busy"></textarea></label><button class="tickets-primary" :disabled="busy">确认{{ pending === 'cancel' ? '取消' : pending === 'close' ? '解决' : '退回' }}</button><button type="button" :disabled="busy" @click="pending = ''">暂不操作</button></form>
      </template><p v-else class="tickets-empty">选择一张工单，查看进度和处理详情。</p></section>
    </div>
  </template>
  <p class="tickets-disclosure">课程模拟服务，数据来自独立后勤系统。</p>
</section></template>

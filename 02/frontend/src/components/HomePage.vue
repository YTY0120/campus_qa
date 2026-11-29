<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { currentUser } from '../auth'
import { tickets, feedReady, unreadIds, focusTicket, type Ticket } from '../ticketFeed'
import Icon from './AppIcon.vue'
import VoiceButton from './VoiceButton.vue'
import TicketProgress from './TicketProgress.vue'
type Page = 'home' | 'chat' | 'tickets' | 'map' | 'profile'
const props = defineProps<{ recent: { id: number; title: string; campus: string; updatedAt: string; turnCount: number }[]; busy: boolean }>()
const emit = defineEmits<{ ask: [question: string]; navigate: [page: Page]; openConsultation: [id: number]; photo: []; service: [tab: 'rooms'|'duties'|'incidents'|'guides'] }>()

const now = ref(new Date())
const clock = window.setInterval(() => now.value = new Date(), 60000)
onBeforeUnmount(() => window.clearInterval(clock))
const greeting = computed(() => { const h = now.value.getHours(); return h < 6 ? '夜深了' : h < 11 ? '上午好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好' })
const today = computed(() => now.value.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }))
const name = computed(() => currentUser.value?.name || '同学')
const profile = computed(() => currentUser.value?.profile)

const active = computed(() => tickets.value.filter(t => ['submitted', 'accepted', 'processing'].includes(t.state)))
const waiting = computed(() => tickets.value.filter(t => t.state === 'resolved'))
const toRate = computed(() => tickets.value.filter(t => t.state === 'closed' && !t.rating))
const tasks = computed(() => [...waiting.value, ...toRate.value].slice(0, 3))
const finished = computed(() => tickets.value.filter(t => t.state === 'closed'))
const summary = computed(() => {
  if (!feedReady.value) return '正在读取你的工单…'
  const parts: string[] = []
  if (waiting.value.length) parts.push(`${waiting.value.length} 张工单等你确认`)
  if (active.value.length) parts.push(`${active.value.length} 张工单正在办理`)
  if (toRate.value.length) parts.push(`${toRate.value.length} 张已办结工单可评价`)
  return parts.length ? '你有 ' + parts.join('、') + '。' : '今天一切顺利，有什么校园事务都可以问我。'
})
const feed = computed(() => tickets.value
  .flatMap(t => t.events.map(e => ({ t, e })))
  .sort((a, b) => b.e.created_at.localeCompare(a.e.created_at))
  .slice(0, 4))
const featured = computed<Ticket | undefined>(() => waiting.value[0] || active.value[0] || tickets.value[0])
const recentTop = computed(() => props.recent.slice(0, 4))

const question = ref('')
function submit() { const q = question.value.trim(); if (!q || props.busy) return; emit('ask', q); question.value = '' }
function openTicket(id: string) { focusTicket.value = id; emit('navigate', 'tickets') }
const commonQuestions = ['饭卡丢了怎么办？', '中关村饭卡刷不了联系谁？', '今天第三、四节有哪些空闲教室？', '从通州西南门到禾园食堂怎么走？']
const services = [
  { key: 'repair', icon: 'wrench', title: '我要报修', desc: '对话填单，进度实时可见' },
  { key: 'photo', icon: 'camera', title: '拍照报修', desc: '拍下故障，自动生成描述', tag: '演示' },
  { key: 'map', icon: 'map', title: '校园地图', desc: '双校区问路与路线' },
  { key: 'card', icon: 'card', title: '饭卡挂失指南', desc: '查询挂失、补办和解挂步骤' },
  { key: 'tickets', icon: 'book', title: '我的工单', desc: '查看进度与评价服务' },
  { key: 'profile', icon: 'person', title: '个人主页', desc: '资料与跨对话记忆' }
] as const
function service(key: typeof services[number]['key']) {
  if (key === 'repair') emit('ask', '我要报修')
  else if (key === 'photo') emit('photo')
  else if (key === 'card') emit('service', 'guides')
  else emit('navigate', key)
}
function ago(iso: string) {
  const m = Math.max(0, Math.round((now.value.getTime() - new Date(iso).getTime()) / 60000))
  return m < 1 ? '刚刚' : m < 60 ? `${m} 分钟前` : m < 1440 ? `${Math.round(m / 60)} 小时前` : new Date(iso).toLocaleDateString('zh-CN')
}
const stateWords: Record<string, string> = { submitted: '提交了工单', accepted: '受理了工单', processing: '开始处理', resolved: '提交了处理结果', closed: '确认已解决', cancelled: '取消了工单' }
</script>
<template>
  <section class="home-page" aria-labelledby="home-title">
    <header class="home-hero">
      <p class="home-date">{{ today }}<span v-if="profile"> · {{ profile.campus }}</span></p>
      <h1 id="home-title"><span>{{ name }}</span>，{{ greeting }}！</h1>
      <p class="home-summary">{{ summary }}</p>
      <form class="home-ask" @submit.prevent="submit">
        <Icon name="spark"/>
        <label for="home-question" class="sr-only">向校园服务助手提问</label>
        <input id="home-question" v-model="question" maxlength="2000" autocomplete="off" placeholder="有什么可以帮你？试试“宿舍灯坏了帮我报修”" :disabled="busy">
        <VoiceButton :disabled="busy" @text="v => question = v"/>
        <button type="button" class="icon-button" aria-label="拍照报修（演示）" title="拍照报修（演示）" @click="emit('photo')"><Icon name="camera"/></button>
        <button class="home-ask-send" :disabled="busy || !question.trim()">问 AI</button>
      </form>
      <div class="home-hot"><span>常见问题</span><button v-for="q in commonQuestions" :key="q" type="button" :disabled="busy" @click="emit('ask', q)">{{ q }}</button></div>
    </header>

    <div class="home-campus-tools" aria-label="校园服务台">
      <button @click="emit('service','incidents')"><Icon name="bell"/><span><strong>故障通报</strong><small>查看影响范围与恢复进展</small></span><Icon name="right"/></button>
      <button @click="emit('service','rooms')"><Icon name="book"/><span><strong>空闲教室</strong><small>查询连续节次的可用教室</small></span><Icon name="right"/></button>
      <button @click="emit('service','duties')"><Icon name="person"/><span><strong>服务值班表</strong><small>查岗位、窗口和联系方式</small></span><Icon name="right"/></button>
    </div>
    <div class="home-stats">
      <button class="stat" @click="emit('navigate', 'tickets')"><strong>{{ feedReady ? active.length : '—' }}</strong><span>办理中的工单</span></button>
      <button class="stat" :class="{ alert: waiting.length }" @click="waiting[0] ? openTicket(waiting[0].id) : emit('navigate', 'tickets')"><strong>{{ feedReady ? waiting.length : '—' }}</strong><span>待我确认</span></button>
      <button class="stat" @click="emit('navigate', 'tickets')"><strong>{{ feedReady ? finished.length : '—' }}</strong><span>已完成</span></button>
      <button class="stat" @click="emit('navigate', 'chat')"><strong>{{ recent.length }}</strong><span>咨询记录</span></button>
    </div>

    <section class="home-services" aria-label="常用服务">
      <button v-for="s in services" :key="s.key" class="service-card" @click="service(s.key)">
        <span class="service-icon"><Icon :name="s.icon"/></span>
        <strong>{{ s.title }}<i v-if="'tag' in s">{{ s.tag }}</i></strong>
        <small>{{ s.desc }}</small>
      </button>
    </section>

    <section v-if="feedReady && tasks.length" class="home-panel home-tasks" aria-labelledby="home-task-title">
      <div class="panel-head"><h2 id="home-task-title"><Icon name="book"/>需要我处理</h2><button class="text-button" @click="emit('navigate','tickets')">查看工单</button></div>
      <ul class="recent-list">
        <li v-for="t in tasks" :key="t.id"><button @click="openTicket(t.id)"><span>{{t.location}} · {{t.category}}</span><small>{{t.state === 'resolved' ? '核对处理结果 →' : '评价本次服务 →'}}</small></button></li>
      </ul>
    </section>

    <div class="home-columns">
      <section class="home-panel" aria-labelledby="home-tickets">
        <div class="panel-head"><h2 id="home-tickets"><Icon name="bell"/>工单动态</h2><button class="text-button" @click="emit('navigate', 'tickets')">全部工单</button></div>
        <p v-if="!feedReady" class="panel-empty">正在读取工单…</p>
        <template v-else-if="featured">
          <button class="featured-ticket" @click="openTicket(featured.id)">
            <span class="ft-top"><strong>{{ featured.location }}</strong><span>{{ featured.state_label }}</span></span>
            <TicketProgress :state="featured.state"/>
          </button>
          <ol class="activity">
            <li v-for="{ t, e } in feed" :key="t.id + e.seq" :class="{ unread: unreadIds.includes(t.id) }">
              <button @click="openTicket(t.id)"><span class="act-dot" aria-hidden="true"></span><span class="act-text"><strong>{{ e.actor_name }}</strong> {{ e.action === 'reopen' ? '退回了工单' : (stateWords[e.new_state] || '更新了工单') }} · {{ t.location }}</span><time :datetime="e.created_at">{{ ago(e.created_at) }}</time></button>
            </li>
          </ol>
        </template>
        <p v-else class="panel-empty">还没有工单。遇到宿舍设施问题，可以从“我要报修”开始。</p>
      </section>
      <section class="home-panel" aria-labelledby="home-recent">
        <div class="panel-head"><h2 id="home-recent"><Icon name="chat"/>最近咨询</h2><button class="text-button" @click="emit('navigate', 'chat')">去咨询</button></div>
        <p v-if="!recentTop.length" class="panel-empty">还没有咨询记录，从上方输入框问第一个问题吧。</p>
        <ul v-else class="recent-list">
          <li v-for="c in recentTop" :key="c.id"><button @click="emit('openConsultation', c.id)"><span>{{ c.title }}</span><small>{{ c.campus }}<template v-if="c.updatedAt"> · {{ ago(c.updatedAt) }}</template></small></button></li>
        </ul>
      </section>
    </div>
    <p class="home-foot">课程演示系统 · 咨询资料包括试用知识、人工审核条目和人大官网公开页面，办理以学校最新通知为准。</p>
  </section>
</template>

<style scoped>
.home-campus-tools{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:18px 0}
.home-campus-tools button{display:flex;align-items:center;gap:12px;text-align:left;padding:15px 14px;border:1px solid #e3d7cf;border-radius:12px;background:#fffdf8;color:#5b2633;cursor:pointer}
.home-campus-tools button:hover{border-color:#9e535d;background:#fff8f3}.home-campus-tools svg{width:20px;flex:none}.home-campus-tools svg:last-child{width:14px;margin-left:auto}
.home-campus-tools span{display:grid;gap:4px}.home-campus-tools small{color:#6e625d;font-size:12px}
@media(max-width:720px){.home-campus-tools{grid-template-columns:1fr;gap:7px}.home-campus-tools button{padding:11px 14px}.home-campus-tools span{display:flex;align-items:center;flex-wrap:wrap;gap:10px}}
</style>

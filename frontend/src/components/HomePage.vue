<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { currentUser } from '../auth'
import { tickets, feedReady, unreadIds, focusTicket, type Ticket } from '../ticketFeed'
import Icon from './AppIcon.vue'
import VoiceButton from './VoiceButton.vue'
import TicketProgress from './TicketProgress.vue'
type Page = 'home' | 'chat' | 'tickets' | 'map' | 'profile'
const props = defineProps<{ recent: { id: number; title: string; campus: string; updatedAt: string; turnCount: number }[]; busy: boolean }>()
const emit = defineEmits<{ ask: [question: string]; navigate: [page: Page]; openConsultation: [id: number]; photo: [] }>()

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
const finished = computed(() => tickets.value.filter(t => t.state === 'closed'))
const summary = computed(() => {
  const parts: string[] = []
  if (waiting.value.length) parts.push(`${waiting.value.length} 个工单等你确认`)
  if (active.value.length) parts.push(`${active.value.length} 个报修正在处理`)
  if (toRate.value.length) parts.push(`${toRate.value.length} 个服务待评价`)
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
const hot = ['饭卡丢了怎么办？', '中关村饭卡刷不了联系谁？', '介绍一下人大图灵班', '从通州西南门到禾园食堂怎么走？']
const services = [
  { key: 'repair', icon: 'wrench', title: '我要报修', desc: '对话填单，进度实时可见' },
  { key: 'photo', icon: 'camera', title: '拍照报修', desc: '拍下故障，自动生成描述', tag: '演示' },
  { key: 'map', icon: 'map', title: '校园地图', desc: '双校区问路与路线' },
  { key: 'card', icon: 'card', title: '饭卡挂失', desc: '挂失、补办与解挂' },
  { key: 'tickets', icon: 'book', title: '我的工单', desc: '查看进度与评价服务' },
  { key: 'profile', icon: 'person', title: '个人主页', desc: '资料与跨对话记忆' }
] as const
function service(key: typeof services[number]['key']) {
  if (key === 'repair') emit('ask', '我要报修')
  else if (key === 'photo') emit('photo')
  else if (key === 'card') emit('ask', '饭卡丢了怎么办？')
  else emit('navigate', key)
}
function ago(iso: string) {
  const m = Math.max(0, Math.round((now.value.getTime() - new Date(iso).getTime()) / 60000))
  return m < 1 ? '刚刚' : m < 60 ? `${m} 分钟前` : m < 1440 ? `${Math.round(m / 60)} 小时前` : new Date(iso).toLocaleDateString('zh-CN')
}
const stateWords: Record<string, string> = { submitted: '提交了报修', accepted: '受理了工单', processing: '开始处理', resolved: '提交了处理结果', closed: '确认已解决', cancelled: '取消了工单' }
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
      <div class="home-hot"><span>大家都在问</span><button v-for="q in hot" :key="q" type="button" :disabled="busy" @click="emit('ask', q)">{{ q }}</button></div>
    </header>

    <div class="home-stats">
      <button class="stat" @click="emit('navigate', 'tickets')"><strong>{{ active.length }}</strong><span>处理中的报修</span></button>
      <button class="stat" :class="{ alert: waiting.length }" @click="waiting[0] ? openTicket(waiting[0].id) : emit('navigate', 'tickets')"><strong>{{ waiting.length }}</strong><span>待我确认</span></button>
      <button class="stat" @click="emit('navigate', 'tickets')"><strong>{{ finished.length }}</strong><span>已完成</span></button>
      <button class="stat" @click="emit('navigate', 'chat')"><strong>{{ recent.length }}</strong><span>咨询记录</span></button>
    </div>

    <section class="home-services" aria-label="常用服务">
      <button v-for="s in services" :key="s.key" class="service-card" @click="service(s.key)">
        <span class="service-icon"><Icon :name="s.icon"/></span>
        <strong>{{ s.title }}<i v-if="'tag' in s">{{ s.tag }}</i></strong>
        <small>{{ s.desc }}</small>
      </button>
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
              <button @click="openTicket(t.id)"><span class="act-dot" aria-hidden="true"></span><span class="act-text"><strong>{{ e.actor_name }}</strong> {{ stateWords[e.new_state] || '更新了工单' }} · {{ t.location }}</span><time :datetime="e.created_at">{{ ago(e.created_at) }}</time></button>
            </li>
          </ol>
        </template>
        <p v-else class="panel-empty">还没有报修记录。遇到宿舍设施问题，直接说“帮我报修”就行。</p>
      </section>
      <section class="home-panel" aria-labelledby="home-recent">
        <div class="panel-head"><h2 id="home-recent"><Icon name="chat"/>最近咨询</h2><button class="text-button" @click="emit('navigate', 'chat')">去咨询</button></div>
        <p v-if="!recentTop.length" class="panel-empty">还没有咨询记录，从上方输入框问第一个问题吧。</p>
        <ul v-else class="recent-list">
          <li v-for="c in recentTop" :key="c.id"><button @click="emit('openConsultation', c.id)"><span>{{ c.title }}</span><small>{{ c.campus }}<template v-if="c.updatedAt"> · {{ ago(c.updatedAt) }}</template></small></button></li>
        </ul>
      </section>
    </div>
    <p class="home-foot">课程演示系统 · 回答来自已审核资料与人大官网公开页面，办理以学校最新通知为准。</p>
  </section>
</template>

import { computed, ref, watch } from 'vue'
import { currentUser, authFetch } from './auth'
import { safeUrl, type Answer } from './api'

export interface Bookmark {
  conversation_id: string
  request_id: string
  campus: string
  question: string
  answer: string
  sources: {title:string; url:string; label:string}[]
  created_at: string
}
export const bookmarks = ref<Bookmark[]>([])
export const bookmarkError = ref('')
export const bookmarkReady = ref(false)
const busyKeys = ref<string[]>([])
let revision = 0
export const keys = computed(() => new Set(bookmarks.value.map(x => x.conversation_id + '/' + x.request_id)))
export const isChanging = (key:string) => busyKeys.value.includes(key)

export async function loadBookmarks() {
  const id = currentUser.value?.id, seq = ++revision
  if (!id) return
  try {
    const r = await authFetch('/api/bookmarks', {signal:AbortSignal.timeout(10000)})
    if (!r.ok) throw Error('收藏暂未读到，请重试。')
    const result: Bookmark[] = await r.json()
    if (seq === revision && currentUser.value?.id === id) {
      bookmarks.value = result; bookmarkReady.value = true; bookmarkError.value = ''
    }
  } catch {
    if (seq === revision && currentUser.value?.id === id) bookmarkError.value = '收藏暂未读到，请重试。'
  }
}
watch(() => currentUser.value?.id, id => {
  ++revision; bookmarks.value = []; busyKeys.value = []; bookmarkReady.value = false; bookmarkError.value = ''
  if (id) void loadBookmarks()
}, {immediate:true})

export async function setBookmark(cid:string, rid:string, saved:boolean) {
  const id = currentUser.value?.id, key = cid + '/' + rid
  if (!id || isChanging(key)) return
  busyKeys.value = [...busyKeys.value, key]
  try {
    const r = await authFetch('/api/bookmarks/' + encodeURIComponent(cid) + '/' + encodeURIComponent(rid),
                              {method:saved ? 'PUT' : 'DELETE', signal:AbortSignal.timeout(12000)})
    if (!r.ok) throw Error((await r.json().catch(() => null))?.detail?.message || '收藏操作失败，请重试。')
    if (currentUser.value?.id === id) await loadBookmarks()
  } finally {
    if (currentUser.value?.id === id) busyKeys.value = busyKeys.value.filter(k => k !== key)
  }
}

export function citedText(result:Answer, question:string) {
  const refs = new Set<string>()
  for (const item of result.evidence) for (const source of item.sources) {
    refs.add([source.title, source.source_type, safeUrl(source.url)].filter(Boolean).join(' · '))
  }
  for (const page of result.web_sources || []) refs.add([page.title,'官网联网资料',safeUrl(page.url)].filter(Boolean).join(' · '))
  return [question, result.campus, result.answer, result.notice, ...refs].filter(Boolean).join('\n\n')
}

export async function copyText(text:string) {
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); return } catch { /* Try the legacy selection clipboard on LAN. */ }
  }
  const area = document.createElement('textarea')
  area.value = text; area.style.cssText = 'position:fixed;left:-9999px;top:0'
  document.body.appendChild(area); area.select()
  const ok = document.execCommand('copy')
  area.remove()
  if (!ok) throw Error('浏览器暂未允许复制，可直接选中文字。')
}

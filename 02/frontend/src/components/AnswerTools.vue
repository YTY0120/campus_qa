<script setup lang="ts">
import {computed, ref} from 'vue'
import {type Answer} from '../api'
import {keys,isChanging,setBookmark,copyText,citedText,bookmarkReady} from '../bookmarks'
const props = defineProps<{answer:Answer; question:string; cid?:string; rid?:string}>()
const status = ref('')
const key = computed(() => props.cid + '/' + props.rid)
async function toggle() {
  if (!props.cid || !props.rid) return
  try {
    const wanted = !keys.value.has(key.value)
    await setBookmark(props.cid, props.rid, wanted)
    status.value = wanted ? '已保存到个人主页。' : '已移除收藏。'
  } catch (e) {status.value = e instanceof Error ? e.message : '操作未完成。'}
}
async function copy() {
  try { await copyText(citedText(props.answer, props.question)); status.value = '已复制回答和来源。' }
  catch(e) {status.value = e instanceof Error ? e.message : '复制未完成。'}
}
</script>
<template><div class="answer-tools">
  <button v-if="cid && rid" type="button" :disabled="!bookmarkReady || isChanging(key)" :aria-pressed="keys.has(key)" @click="toggle">{{ keys.has(key)?'已收藏':'收藏回答' }}</button>
  <button v-if="answer.evidence.length || answer.web_sources?.length" type="button" @click="copy">带来源复制</button>
  <small role="status">{{ status }}</small>
</div></template>
<style scoped>
.answer-tools{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:6px}
.answer-tools button{font:inherit;font-size:12px;padding:4px 10px;border-radius:20px;background:transparent;border:1px solid #d9d1ca;color:#785459;cursor:pointer}
.answer-tools button[aria-pressed=true]{background:#f8eced;color:#8a2433}.answer-tools small{color:#6d655e}
</style>

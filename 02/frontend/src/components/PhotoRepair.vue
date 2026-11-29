<script setup lang="ts">
// Photo-to-repair flow. The backend currently has no vision model, so it answers in clearly
// labelled demo mode; replacing the backend analyser keeps this UI unchanged.
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { authFetch } from '../auth'
import Icon from './AppIcon.vue'
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ 'update:open': [value: boolean]; report: [text: string, photo: File] }>()
interface Analysis { mode: 'demo' | 'model'; model: string; notice: string; result: { category: string; part: string; severity: string; description: string; tips: string[] } }
const dialog = ref<HTMLDialogElement>(), input = ref<HTMLInputElement>()
const preview = ref(''), fileName = ref(''), stage = ref<'pick' | 'analysing' | 'done'>('pick'), error = ref(''), analysis = ref<Analysis | null>(null)
let file: File | null = null

watch(() => props.open, async open => {
  await nextTick()
  if (open && !dialog.value?.open) { reset(); dialog.value?.showModal() }
  if (!open && dialog.value?.open) dialog.value.close()
})
function close() { emit('update:open', false) }
function reset() { if (preview.value) URL.revokeObjectURL(preview.value); preview.value = ''; fileName.value = ''; stage.value = 'pick'; error.value = ''; analysis.value = null; file = null }
function choose(event: Event) {
  const f = (event.target as HTMLInputElement).files?.[0]
  if (!f) return
  if (!['image/png', 'image/jpeg'].includes(f.type)) { error.value = '请选择 PNG 或 JPEG 图片。'; return }
  if (f.size > 5 * 1024 * 1024) { error.value = '图片不能超过 5MB。'; return }
  reset(); file = f; fileName.value = f.name; preview.value = URL.createObjectURL(f)
  void analyse()
}
async function analyse() {
  if (!file) return
  stage.value = 'analysing'; error.value = ''
  try {
    const started = Date.now()
    const r = await authFetch('/api/vision/repair-demo?name=' + encodeURIComponent(file.name), { method: 'POST', body: file, signal: AbortSignal.timeout(20000) })
    const d = await r.json().catch(() => null)
    if (!r.ok) throw Error(d?.detail?.message || '图片识别未完成，请重试。')
    const wait = 1400 - (Date.now() - started)
    if (wait > 0) await new Promise(res => setTimeout(res, wait))
    analysis.value = d; stage.value = 'done'
  } catch (e) { error.value = e instanceof Error ? e.message : '图片识别未完成，请重试。'; stage.value = 'pick' }
}
function report() { if (!analysis.value || !file) return; const text = analysis.value.result.description + '，帮我报修'; close(); emit('report', text, file) }
onBeforeUnmount(reset)
</script>
<template>
  <dialog ref="dialog" class="photo-dialog" aria-labelledby="photo-title" @close="close" @cancel.prevent="close">
    <div class="photo-head"><h2 id="photo-title">拍照报修</h2><span class="demo-chip">演示模式</span><button class="icon-button" aria-label="关闭" @click="close"><Icon name="close"/></button></div>
    <p class="photo-intro">拍下故障部位，系统识别故障类型并生成报修描述，确认后进入正常报修流程。</p>
    <label class="photo-drop" :class="{ has: !!preview }">
      <input ref="input" type="file" accept="image/png,image/jpeg" capture="environment" class="sr-only" @change="choose">
      <img v-if="preview" :src="preview" alt="待识别的故障照片">
      <span v-else class="photo-empty"><Icon name="camera"/><strong>点击拍照或选择图片</strong><small>支持 PNG、JPEG，5MB 以内</small></span>
      <span v-if="stage === 'analysing'" class="photo-scan" aria-hidden="true"></span>
    </label>
    <p v-if="error" class="photo-error" role="alert">{{ error }}</p>
    <p v-if="stage === 'analysing'" class="photo-status" role="status">正在识别图片中的故障…</p>
    <section v-if="stage === 'done' && analysis" class="photo-result" aria-label="识别结果">
      <p class="photo-mode"><Icon name="spark"/>{{ analysis.model }}</p>
      <dl>
        <div><dt>故障类型</dt><dd>{{ analysis.result.category }}</dd></div>
        <div><dt>故障部位</dt><dd>{{ analysis.result.part }}</dd></div>
        <div><dt>紧急程度</dt><dd>{{ analysis.result.severity }}</dd></div>
        <div><dt>报修描述</dt><dd>{{ analysis.result.description }}</dd></div>
      </dl>
      <ul><li v-for="tip in analysis.result.tips" :key="tip">{{ tip }}</li></ul>
      <p class="photo-notice">{{ analysis.notice }}</p>
      <div class="photo-actions"><button class="photo-primary" @click="report">带照片和描述发起报修</button><button @click="input?.click()">换一张照片</button></div>
    </section>
  </dialog>
</template>

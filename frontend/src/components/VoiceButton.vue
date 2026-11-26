<script setup lang="ts">
// Browser speech recognition (Web Speech API). Chrome sends audio to Google's service,
// which may be unreachable on some networks; Edge uses Microsoft's. Unsupported browsers hide the button.
import { onBeforeUnmount, ref } from 'vue'
import Icon from './AppIcon.vue'
defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ text: [value: string] }>()
type Recognition = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null }
const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
const supported = !!Ctor
const listening = ref(false), hint = ref('')
let rec: Recognition | null = null, hintTimer = 0
const errors: Record<string, string> = {
  'not-allowed': '麦克风权限被拒绝，请在浏览器地址栏允许使用麦克风。',
  'service-not-allowed': '浏览器不允许语音识别服务。',
  'network': '语音识别服务连接失败。Chrome 的识别服务在部分网络下不可用，可改用 Edge 浏览器。',
  'no-speech': '没有听到声音，请再试一次。',
  'audio-capture': '没有找到可用的麦克风。'
}
function say(text: string) { hint.value = text; window.clearTimeout(hintTimer); hintTimer = window.setTimeout(() => hint.value = '', 5000) }
function toggle() {
  if (listening.value) { rec?.stop(); return }
  rec = new Ctor() as Recognition
  rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = false
  rec.onresult = e => {
    let text = ''
    for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript
    emit('text', text)
  }
  rec.onerror = e => say(errors[e.error] || '语音识别未完成，请重试。')
  rec.onend = () => { listening.value = false }
  try { rec.start(); listening.value = true; say('正在聆听，请说出你的问题…') } catch { say('语音识别暂时无法启动。') }
}
onBeforeUnmount(() => { rec?.abort(); window.clearTimeout(hintTimer) })
</script>
<template>
  <span v-if="supported" class="voice-wrap">
    <button type="button" class="icon-button voice-button" :class="{ listening }" :disabled="disabled && !listening"
            :aria-label="listening ? '停止语音输入' : '语音输入'" :aria-pressed="listening" :title="listening ? '停止语音输入' : '语音输入'" @click="toggle">
      <Icon name="mic"/>
    </button>
    <span v-if="hint" class="voice-hint" role="status">{{ hint }}</span>
  </span>
</template>

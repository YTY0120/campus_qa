<script setup lang="ts">
import { ref, watch } from 'vue'
import { authFetch } from '../auth'
import { requestId } from '../requestId'
import { refreshTickets, type Ticket } from '../ticketFeed'
const props = defineProps<{ ticket: Ticket }>()
const text = ref(''), error = ref(''), working = ref(false), sent = ref('')
const operation = ref(requestId())
watch(() => props.ticket.id, () => { text.value = ''; error.value = ''; sent.value = '' })
watch(text, () => { operation.value = requestId() })
async function post(path: string, body: BodyInit, headers?: HeadersInit) {
  working.value = true; error.value = ''; sent.value = ''
  try {
    const r = await authFetch('/api/logistics/tickets/'+encodeURIComponent(props.ticket.id)+'/'+path,{method:'POST',headers,body})
    if (!r.ok) { const d=await r.json(); throw Error(d.detail?.message || '保存失败，请重试。') }
    await refreshTickets()
    return true
  } catch (e) {error.value=e instanceof Error ? e.message : '连接失败，请重试。';return false}
  finally {working.value=false}
}
async function message() {
  if (!text.value.trim() || working.value) return
  if (await post('comments',JSON.stringify({text:text.value.trim(),request_id:operation.value}),{'Content-Type':'application/json'})) {
    text.value=''; sent.value='说明已发送。'
  }
}
async function upload(e:Event) {
  const el=e.target as HTMLInputElement, file=el.files?.[0]; if(!file)return
  if(await post('attachments?name='+encodeURIComponent(file.name),file))sent.value='附件已保存。'
  el.value=''
}
function printReceipt(){window.print()}
</script>
<template>
 <section class="ticket-extras">
  <h3>补充沟通</h3>
  <p v-if="!ticket.comments?.length" class="tickets-muted">暂无补充说明</p>
  <p v-for="m in ticket.comments" :key="m.id"><b>{{m.actor_name}}</b> <small>{{new Date(m.created_at).toLocaleString('zh-CN')}}</small><br>{{m.text}}</p>
  <form v-if="!['closed','cancelled'].includes(ticket.state)" @submit.prevent="message">
   <label>补充现场情况<textarea v-model="text" maxlength="800" placeholder="例如：设备能开机，但屏幕显示无信号。"/></label>
   <div><button type="submit" :disabled="working||!text.trim()">发送说明</button><label class="extra-file">补充附件<input type="file" accept="image/jpeg,image/png,application/pdf" :disabled="working" @change="upload"/></label></div>
  </form>
  <p v-if="error" role="alert">{{error}}</p><p v-if="sent" role="status">{{sent}}</p>
  <template v-if="ticket.materials?.length"><h3>维修耗材</h3><p v-for="(m,i) in ticket.materials" :key="i">{{m.name}} · {{m.quantity}}{{m.unit}}</p></template>
  <button v-if="ticket.state==='closed'" class="receipt-print" @click="printReceipt">打印服务回执</button>
 </section>
</template>
<style scoped>
.ticket-extras form{display:grid;gap:8px}.ticket-extras textarea{display:block;width:100%;min-height:54px;margin:5px 0}.ticket-extras form>div{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.extra-file{cursor:pointer;position:relative;color:#802d3c;text-decoration:underline}.extra-file input{position:absolute;width:1px;opacity:0}.extra-file:focus-within{outline:2px solid}.ticket-extras small{color:#766a66}
</style>
<style>
@media print{body:has(.receipt-print) :is(.sidebar,.topbar,.tickets-heading,.tickets-toolbar,.tickets-list,.tickets-back,.tickets-actions,.tickets-disclosure,.receipt-print,.menu-backdrop,.tickets-detail button,.workspace-decor){display:none!important}body:has(.receipt-print) :is(.app-shell,.workspace,.my-tickets,.tickets-layout,.tickets-detail){display:block!important;position:static!important;width:100%!important;margin:0!important;overflow:visible!important;height:auto!important;max-height:none!important}.tickets-detail:has(.receipt-print):before{content:"校园服务 · 办结回执";display:block;font-weight:bold;font-size:22px}}
</style>

<script setup lang="ts">
import { toasts, dismissToast, type Toast } from '../ticketFeed'
import Icon from './AppIcon.vue'
const emit = defineEmits<{ open: [ticketId: string] }>()
function open(t: Toast) { dismissToast(t.id); emit('open', t.ticketId) }
</script>
<template>
  <div class="toast-stack" aria-live="polite" aria-relevant="additions">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast-card" :class="t.tone" role="status">
        <span class="toast-icon" aria-hidden="true"><Icon :name="t.tone === 'success' ? 'check' : t.tone === 'action' ? 'retry' : 'book'"/></span>
        <button class="toast-body" @click="open(t)">
          <strong>{{ t.title }}</strong>
          <span>{{ t.body }}</span>
          <small>点击查看工单</small>
        </button>
        <button class="toast-close" aria-label="关闭通知" @click="dismissToast(t.id)"><Icon name="close"/></button>
      </div>
    </TransitionGroup>
  </div>
</template>

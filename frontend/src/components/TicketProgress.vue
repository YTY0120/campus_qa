<script setup lang="ts">
import { computed } from 'vue'
import { STAGES, stageIndex } from '../ticketFeed'
const props = withDefaults(defineProps<{ state: string; compact?: boolean }>(), { compact: false })
const current = computed(() => stageIndex(props.state))
const cancelled = computed(() => props.state === 'cancelled')
</script>
<template>
  <div class="ticket-progress" :class="{ compact, cancelled }" role="img"
       :aria-label="cancelled ? '工单已取消' : `进度：${STAGES[current]?.label || ''}，共 ${STAGES.length} 步中的第 ${current + 1} 步`">
    <div class="tp-track">
      <span v-for="(s, i) in STAGES" :key="s.state" class="tp-seg"
            :class="{ done: !cancelled && i < current, now: !cancelled && i === current }"></span>
    </div>
    <div v-if="!compact" class="tp-labels">
      <span v-for="(s, i) in STAGES" :key="s.state" :class="{ now: !cancelled && i === current, done: !cancelled && i < current }">{{ s.label }}</span>
    </div>
    <p v-if="cancelled && !compact" class="tp-cancelled">工单已取消</p>
  </div>
</template>

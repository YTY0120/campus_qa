<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Trace } from '../api'
import Icon from './AppIcon.vue'
const props = defineProps<{ trace: Trace }>()
const open = ref(false)
const usedCount = computed(() => props.trace.candidates.filter(c => c.used).length)
function time(ms: number) { return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms.toFixed(ms < 1 ? 2 : 1)} ms` }
function pos(score: number) { return (Math.max(-1, Math.min(1, score)) + 1) * 50 }
</script>
<template>
  <details class="retrieval-trace" @toggle="open = ($event.target as HTMLDetailsElement).open">
    <summary><Icon name="trace"/><span>检索过程</span><span class="trace-summary">{{ trace.candidates.length }} 条候选 · {{ time(trace.total_ms) }}</span><Icon name="chevron"/></summary>
    <div v-if="open" class="trace-body">
      <div class="trace-intro"><h3>这个答案是怎样找到的</h3><span class="trace-engine">{{ trace.engine }}</span></div>
      <p class="trace-description">本次请求的真实记录，包含筛选、相似度与模型声明引用。以下动画为过程回顾。</p>
      <p v-if="trace.history_turns" class="trace-query"><span>结合最近 {{ trace.history_turns }} 轮对话，本次检索：</span>{{ trace.query }}</p>
      <ol class="trace-steps"><li v-for="(step,index) in trace.steps" :key="step.key" :style="{ '--delay': `${index * 55}ms` }"><span class="step-dot" aria-hidden="true"></span><div><div class="step-heading"><span>{{ step.label }}</span><span class="trace-time">{{ time(step.duration_ms) }}</span></div><p>{{ step.detail }}</p></div></li></ol>
      <div class="trace-funnel"><span>知识库 <strong>{{ trace.collection_count }}</strong> 条</span><Icon name="right"/><span>符合条件 <strong>{{ trace.eligible_count }}</strong> 条</span><Icon name="right"/><span>召回 <strong>{{ trace.candidates.length }}</strong> 条</span><Icon name="right"/><span>声明引用 <strong>{{ usedCount }}</strong> 条</span></div>
      <div class="candidate-heading"><h3>候选知识排序</h3><span>余弦相似度，非正确率</span></div>
      <div v-if="trace.candidates.length" class="trace-candidates"><article v-for="candidate in trace.candidates" :key="candidate.qa_id" class="trace-candidate"><div class="candidate-top"><h4>{{ candidate.question }}</h4><span class="candidate-use" :class="{ used: candidate.used }">{{ candidate.used ? '模型声明引用' : '未引用' }}</span></div><div class="score-row"><div class="score-track" role="meter" :aria-label="`${candidate.question}的余弦相似度`" aria-valuemin="-1" aria-valuemax="1" :aria-valuenow="candidate.score"><span class="score-mid"></span><span class="score-fill" :class="{ used: candidate.used }" :style="{ left: `${Math.min(50, pos(candidate.score))}%`, width: `${Math.abs(pos(candidate.score) - 50)}%` }"></span><span class="score-dot" :class="{ used: candidate.used }" :style="{ '--position': `${pos(candidate.score)}%` }"></span></div><span class="score-value">{{ candidate.score.toFixed(4) }}</span></div><div class="candidate-meta"><span>{{ candidate.campus }}</span><span class="candidate-id">{{ candidate.qa_id }}</span></div><details class="candidate-preview"><summary>查看知识内容<Icon name="chevron"/></summary><p>{{ candidate.answer }}</p></details></article></div>
      <p v-else class="trace-description">没有符合条件的候选知识，未调用生成模型。</p>
      <div class="trace-bottom"><details class="index-details"><summary>索引信息<Icon name="chevron"/></summary><dl><div><dt>向量模型</dt><dd>{{ trace.embedding_model }}</dd></div><div><dt>向量维度</dt><dd>{{ trace.dimension }}</dd></div><div><dt>相似度算法</dt><dd>Cosine（余弦相似度）</dd></div><div><dt>最多召回</dt><dd>{{ trace.top_k }} 条</dd></div><div><dt>集合名称</dt><dd>{{ trace.collection }}</dd></div><div><dt>请求标识</dt><dd>{{ trace.request_id }}</dd></div></dl></details><p>评分范围 −1 至 1，越高表示向量越相近。候选不一定被引用，引用也不等于事实已核验。耗时来自服务端，不包含浏览器网络传输。</p></div>
    </div>
  </details>
</template>

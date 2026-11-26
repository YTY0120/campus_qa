<script setup lang="ts">
import {computed} from 'vue'
import {amapDestination} from '../amap'
const props=defineProps<{campus:string;destination:string}>()
const target=computed(()=>amapDestination(props.campus,props.destination))
</script>

<template>
  <section class="amap-navigation" aria-label="高德导航">
    <div class="amap-destination">
      <strong>前往{{destination}}</strong>
      <span>{{campus}}</span>
    </div>
    <a :href="target.url" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"
       :aria-label="`用高德导航至${campus}${destination}（新窗口打开）`">
      用高德导航
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M10 4H4v16h16v-6"/></svg>
    </a>
    <p>在高德中确认目的地，再选择“路线”或“导航”。起点请在高德中选择。</p>
    <details><summary>打开方式与地点说明</summary><p>将搜索“{{target.keyword}}”。手机会尝试打开高德 App，电脑使用高德网页；未安装或浏览器限制时可继续使用网页。若没有对应地点，请在高德中手动搜索或选点。本系统的示意路线不会传入高德。</p></details>
  </section>
</template>

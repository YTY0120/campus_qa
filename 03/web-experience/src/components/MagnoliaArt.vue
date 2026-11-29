<script setup lang="ts">
// Hand-drawn magnolia (玉兰, the university's flower) branch used as quiet decoration.
withDefaults(defineProps<{ tone?: 'warm' | 'light' }>(), { tone: 'warm' })
const uid = Math.random().toString(36).slice(2, 8)
const flowers = [
  { x: 372, y: 92, r: -18, s: 1.05 },
  { x: 222, y: 214, r: 14, s: .86 },
  { x: 452, y: 236, r: 34, s: .72 },
  { x: 96, y: 318, r: -6, s: .62 }
]
const buds = [
  { x: 300, y: 152, r: 28, s: .9 },
  { x: 150, y: 266, r: -30, s: .8 },
  { x: 418, y: 158, r: 52, s: .7 }
]
</script>
<template>
  <svg class="magnolia-art" :class="tone" viewBox="0 0 520 420" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient :id="`petal-${uid}`" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" :stop-color="tone === 'light' ? '#ffffff' : '#e7a7b0'" :stop-opacity="tone === 'light' ? .32 : 1" />
        <stop offset=".55" :stop-color="tone === 'light' ? '#ffffff' : '#f8dfe2'" :stop-opacity="tone === 'light' ? .16 : 1" />
        <stop offset="1" :stop-color="tone === 'light' ? '#ffffff' : '#fffaf7'" :stop-opacity="tone === 'light' ? .08 : 1" />
      </linearGradient>
      <linearGradient :id="`back-${uid}`" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" :stop-color="tone === 'light' ? '#ffffff' : '#d98793'" :stop-opacity="tone === 'light' ? .22 : 1" />
        <stop offset="1" :stop-color="tone === 'light' ? '#ffffff' : '#f3d3d7'" :stop-opacity="tone === 'light' ? .06 : 1" />
      </linearGradient>
    </defs>
    <g class="magnolia-branch" fill="none" stroke-linecap="round">
      <path d="M8 412C70 360 118 330 170 292S262 222 318 168 410 96 506 40" stroke-width="7" />
      <path d="M170 292c-30-18-52-40-74-28M262 222c-12-28-30-48-40-8M318 168c10-26 4-52-18-16M402 102c34 8 56 40 50 134M372 92l-6-24" stroke-width="3.4" />
    </g>
    <g v-for="(b, i) in buds" :key="'b' + i" :transform="`translate(${b.x} ${b.y}) rotate(${b.r}) scale(${b.s})`">
      <path class="magnolia-calyx" d="M-6 6c2-8 10-8 12 0l-2 10h-8Z" />
      <path :fill="`url(#petal-${uid})`" class="magnolia-petal" d="M0 4C-12-6-12-30 0-46 12-30 12-6 0 4Z" />
    </g>
    <g v-for="(f, i) in flowers" :key="'f' + i" class="magnolia-flower" :transform="`translate(${f.x} ${f.y}) rotate(${f.r}) scale(${f.s})`">
      <path :fill="`url(#back-${uid})`" class="magnolia-petal back" transform="rotate(-14)" d="M0 0C-16-20-16-64 0-90 16-64 16-20 0 0Z" />
      <path :fill="`url(#back-${uid})`" class="magnolia-petal back" transform="rotate(14)" d="M0 0C-16-20-16-64 0-90 16-64 16-20 0 0Z" />
      <path :fill="`url(#petal-${uid})`" class="magnolia-petal" transform="rotate(-34)" d="M0 0C-20-18-24-58-6-82 10-62 16-24 0 0Z" />
      <path :fill="`url(#petal-${uid})`" class="magnolia-petal" transform="rotate(34)" d="M0 0C20-18 24-58 6-82-10-62-16-24 0 0Z" />
      <path :fill="`url(#petal-${uid})`" class="magnolia-petal" d="M0 2C-22-18-22-66 0-96 22-66 22-18 0 2Z" />
      <path class="magnolia-vein" fill="none" d="M0-6V-80M-8-14C-16-34-16-52-10-66M8-14C16-34 16-52 10-66" />
      <path class="magnolia-calyx" d="M-10 4c4-10 16-10 20 0l-4 12h-12Z" />
    </g>
  </svg>
</template>

<script setup lang="ts">
// Slowly drifting ginkgo leaves on a canvas. Decorative only: no pointer events,
// paused while the tab is hidden, and static when reduced motion is preferred.
import { onBeforeUnmount, onMounted, ref } from 'vue'
const props = withDefaults(defineProps<{ density?: number; palette?: 'gold' | 'light' }>(), { density: 1, palette: 'gold' })
const canvas = ref<HTMLCanvasElement | null>(null)
type Leaf = { x: number; y: number; vy: number; sway: number; phase: number; rot: number; spin: number; size: number; color: string }
const golds = ['#e2b24a', '#d99f37', '#ecc566', '#cf8f2e']
const lights = ['#ffffff', '#f7e3b0', '#f2d48c']
let leaves: Leaf[] = [], frame = 0, width = 0, height = 0, last = 0, observer: ResizeObserver | null = null
const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const leafPath = typeof Path2D === 'function'
  ? new Path2D('M0 0C-3-4-14-10-17-22-9-26-4-23-1-30 0-27 1-27 1-30 4-23 9-26 17-22 14-10 3-4 0 0Z')
  : null

function spawn(top = false): Leaf {
  const colors = props.palette === 'light' ? lights : golds
  return {
    x: Math.random() * width,
    y: top ? -40 - Math.random() * height * .4 : Math.random() * height,
    vy: 14 + Math.random() * 22,
    sway: 18 + Math.random() * 34,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    spin: (Math.random() - .5) * 1.1,
    size: .55 + Math.random() * .7,
    color: colors[Math.floor(Math.random() * colors.length)]
  }
}

function resize() {
  const el = canvas.value
  if (!el) return
  const rect = el.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2)
  width = rect.width; height = rect.height
  el.width = Math.round(width * dpr); el.height = Math.round(height * dpr)
  el.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
  const count = Math.round(Math.min(18, Math.max(5, width * height / 70000)) * props.density)
  while (leaves.length < count) leaves.push(spawn())
  leaves.length = count
  if (reduce) draw(0)
}

function draw(dt: number) {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx || !leafPath) return
  ctx.clearRect(0, 0, width, height)
  for (const leaf of leaves) {
    leaf.y += leaf.vy * dt; leaf.phase += dt * .9; leaf.rot += leaf.spin * dt
    if (leaf.y > height + 40) Object.assign(leaf, spawn(true))
    const x = leaf.x + Math.sin(leaf.phase) * leaf.sway
    ctx.save()
    ctx.translate(x, leaf.y); ctx.rotate(leaf.rot + Math.sin(leaf.phase) * .5); ctx.scale(leaf.size, leaf.size)
    ctx.globalAlpha = props.palette === 'light' ? .38 : .72
    ctx.fillStyle = leaf.color; ctx.fill(leafPath)
    ctx.globalAlpha *= .6; ctx.strokeStyle = props.palette === 'light' ? '#ffffff' : '#b97a22'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 10); ctx.stroke()
    ctx.restore()
  }
}

function tick(now: number) {
  const dt = last ? Math.min((now - last) / 1000, .05) : 0
  last = now; draw(dt); frame = requestAnimationFrame(tick)
}

function visibility() {
  cancelAnimationFrame(frame); last = 0
  if (!document.hidden && !reduce) frame = requestAnimationFrame(tick)
}

onMounted(() => {
  observer = new ResizeObserver(resize)
  if (canvas.value) observer.observe(canvas.value)
  resize()
  document.addEventListener('visibilitychange', visibility)
  visibility()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame); observer?.disconnect()
  document.removeEventListener('visibilitychange', visibility)
})
</script>
<template><canvas ref="canvas" class="falling-leaves" aria-hidden="true"></canvas></template>

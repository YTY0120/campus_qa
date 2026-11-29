<script setup lang="ts">
import { ref, watch } from 'vue'
import { removePhoto, type RepairPhoto } from '../repairPhoto'
const props = defineProps<{photo:RepairPhoto; busy?:boolean}>()
const emit = defineEmits<{retry:[]}>()
const preview = ref('')
watch(()=>props.photo.file, (file,_old,onCleanup)=>{
  if (!file) {preview.value='';return}
  const url=URL.createObjectURL(file)
  preview.value=url
  onCleanup(()=>URL.revokeObjectURL(url))
},{immediate:true})
</script>
<template>
  <section v-if="photo.status!=='removed'" class="photo-handoff" aria-label="随单照片">
    <img v-if="preview" :src="preview" alt="随工单发送的现场照片">
    <div><strong>{{photo.status==='pending'?'待随单发送的照片':photo.status==='sent'?'照片已送达工单':photo.status==='failed'?'工单已提交，照片待补传':'正在上传照片'}}</strong>
      <small>{{photo.name}}</small><p v-if="photo.status==='failed'" role="alert">{{photo.ticketId}} · {{photo.error}}</p>
      <button v-if="photo.status==='pending'" type="button" :disabled="busy" @click="removePhoto(photo)">移除照片</button>
      <button v-if="photo.status==='failed'" type="button" :disabled="busy" @click="emit('retry')">只重传照片</button>
    </div>
  </section>
</template>
<style scoped>
.photo-handoff{display:flex;align-items:center;gap:12px;min-width:0;margin:12px 0;padding:12px;border:1px solid #ded8d2;border-radius:8px;background:#fff}
.photo-handoff img{width:64px;height:64px;border-radius:5px;object-fit:cover}.photo-handoff div{min-width:0}.photo-handoff strong,.photo-handoff small{display:block;overflow-wrap:anywhere}.photo-handoff small{font-size:12px;color:#716b68}.photo-handoff button{margin-top:5px;font-size:12px}
</style>

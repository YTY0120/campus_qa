<script setup lang="ts">
import {computed,ref} from 'vue'
import {bookmarks,bookmarkReady,bookmarkError,loadBookmarks,setBookmark,isChanging} from '../bookmarks'
import {safeUrl} from '../api'
const emit=defineEmits<{open:[conversation:string]}>()
const props=defineProps<{historyIds:string[]}>()
const query=ref(''),issue=ref('')
const visible=computed(()=>bookmarks.value.filter(x=>(x.question+' '+x.campus+' '+x.answer).includes(query.value.trim())))
async function remove(cid:string,rid:string){try{issue.value='';await setBookmark(cid,rid,false)}catch(e){issue.value=e instanceof Error?e.message:'操作未完成。'}}
</script>
<template><section class="saved-answers">
<h2>我的收藏 <small>{{bookmarks.length}}</small></h2>
<p v-if="bookmarkError" role="alert">{{bookmarkError}} <button @click="loadBookmarks">重新读取</button></p>
<p v-else-if="!bookmarkReady">正在读取收藏…</p>
<p v-else-if="!bookmarks.length">在咨询回答下点击“收藏回答”，即可在这里查阅。</p>
<template v-else><label>搜索收藏<input v-model="query" placeholder="输入关键词或校区"></label><p v-if="!visible.length">没有匹配的收藏。</p>
<details v-for="b in visible" :key="b.conversation_id+b.request_id"><summary>{{b.question}} <small>{{b.campus}}</small></summary>
<small>收藏于 {{new Date(b.created_at).toLocaleDateString('zh-CN')}} · 以下为收藏时的回答</small><p class="saved-body">{{b.answer}}</p>
<ul v-if="b.sources.length"><li v-for="(s,i) in b.sources" :key="i"><a v-if="safeUrl(s.url)" :href="safeUrl(s.url)" target="_blank" rel="noopener noreferrer">{{s.title}}</a><span v-else>{{s.title}}</span> · {{s.label}}</li></ul>
<div><button v-if="props.historyIds.includes(b.conversation_id)" @click="emit('open',b.conversation_id)">打开原咨询</button><button :disabled="isChanging(b.conversation_id+'/'+b.request_id)" @click="remove(b.conversation_id,b.request_id)">移除收藏</button></div>
</details></template><p v-if="issue" role="alert">{{issue}}</p></section></template>
<style scoped>
.saved-answers{padding:20px;border:1px solid #ded7cf;border-radius:12px;background:#fff;margin:16px 0}
.saved-answers h2{font-size:18px;margin:0 0 10px}.saved-answers small{font-size:12px;color:#6f6863}.saved-answers label{display:grid;gap:4px;font-size:13px}
.saved-answers input{padding:8px 10px;border:1px solid #d9d1ca;border-radius:8px}
.saved-answers details{border-top:1px solid #e7e0d9;padding:10px 0}.saved-answers summary{cursor:pointer}.saved-body{white-space:pre-wrap}
.saved-answers button{font:inherit;font-size:13px;border:1px solid #d5c9c2;background:white;color:#8d293a;border-radius:7px;cursor:pointer;padding:5px 9px;margin-right:6px}.saved-answers a{color:#8d293a}
</style>

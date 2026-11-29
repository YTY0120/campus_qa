<script setup>
import{computed,ref,watch}from'vue'
import{db,uid}from'../store'
const props=defineProps({candidate:Object,campus:String}),emit=defineEmits(['open-ticket','pick'])
const q=ref(''),answer=ref(''),error=ref(''),scope=ref(''),focus=ref(''),query=ref(''),reason=ref('')
const names={pending:'待审核',approved:'已发布',rejected:'已退回'}
watch(()=>props.candidate,t=>{q.value='';answer.value='';error.value='';focus.value=t?.id||''},{immediate:true})
const list=computed(()=>db.knowledge.filter(k=>(!scope.value||k.status===scope.value)&&[k.question,k.answer,k.ticket,k.campus].join(' ').includes(query.value.trim())))
function save(){const t=props.candidate;if(!t||t.state!=='closed')return
 if(db.knowledge.some(x=>x.ticket===t.id)){error.value='该工单已有候选条目。';return}
 db.knowledge.unshift({id:uid(),ticket:t.id,campus:t.campus,question:q.value.trim(),answer:answer.value.trim(),status:'pending',createdAt:new Date().toISOString()});focus.value='';scope.value='pending';q.value='';answer.value='';error.value='草稿已保存，等待审核。'}
function act(k,state){if(state==='rejected'&&!reason.value.trim()){error.value='请填写退回原因。';return}k.status=state;k.reviewedAt=new Date().toISOString();k.reason=state==='rejected'?reason.value.trim():'';reason.value='';error.value='状态已更新。'}
</script><template><section class="panel"><h1>知识审核</h1><p>从已办结工单提取可复用的做法。通过审核后，同校区学生可以在知识问答中查到。</p>
<form v-if="candidate&&focus===candidate.id" class="formgrid" @submit.prevent="save"><h2 class="wide">从 {{candidate.id}} 整理常见问题</h2><label class="wide">通用问题<input v-model.trim="q" required minlength="4" maxlength="160" placeholder="用通用情形描述，省略姓名和房间号"></label><label class="wide">处理经验<textarea v-model.trim="answer" required minlength="10" maxlength="1600"></textarea></label><button class="primary">送交审核</button><button type="button" @click="focus=''">收起</button></form>
<div class="formline"><label>状态 <select v-model="scope"><option value="">全部</option><option v-for="(n,k) in names" :value="k">{{n}}</option></select></label><input v-model.trim="query" aria-label="搜索知识候选" placeholder="按问题、校区或原单号搜索"></div><p role="status">{{error}}</p>
<article v-for="k in list" class="item"><small>{{k.campus}} · {{names[k.status]}}</small><h3>{{k.question}}</h3><p>{{k.answer}}</p><button class="link" @click="emit('open-ticket',k.ticket)">来源工单 {{k.ticket}}</button><div v-if="k.status==='pending'" class="formline"><button @click="act(k,'approved')">审核通过</button><input v-model="reason" aria-label="退回原因" placeholder="退回原因"><button @click="act(k,'rejected')">退回</button></div><div v-if="k.status==='rejected'"><p>退回原因：{{k.reason}}</p><label>修改经验<textarea v-model="k.answer"></textarea></label> <button :disabled="k.answer.trim().length<10" @click="act(k,'pending')">重新送审</button></div><button v-if="k.status==='approved'" @click="act(k,'pending')">撤回至待审核</button></article>
<p v-if="!list.length" class="empty">该条件下暂无知识条目。可打开一张已办结工单，选择“整理为常见问题”。</p><button @click="emit('pick')">查看已办结工单</button></section></template>

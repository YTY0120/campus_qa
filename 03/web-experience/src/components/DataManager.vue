<script setup>
import{computed,ref}from'vue'
import{download,importPlan,templateCSV}from'../intake'
const props=defineProps({db:{type:Object,required:true}})
const emit=defineEmits(['analyze'])
const phase=ref(null),name=ref(''),err=ref(''),success=ref(''),ready=ref(false)
let sequence=0
const batches=computed(()=>props.db.importBatches||[])
function template(sample){download(sample?'示例诉求.csv':'诉求导入模板.csv',templateCSV(sample),'text/csv;charset=utf-8')}
async function read(e){
 const n=++sequence,file=e.target.files?.[0];e.target.value='';phase.value=null;success.value='';err.value='';ready.value=false
 if(!file)return
 name.value=file.name
 try{if(file.size>1024*1024)throw Error('每个 CSV 最大 1 MB。');const plan=importPlan(await file.text(),props.db.tickets);if(n===sequence){phase.value=plan;ready.value=true}}catch(x){if(n===sequence)err.value=x.message}
}
function apply(){
 if(!ready.value||!phase.value)return
 const ids=new Set(props.db.tickets.map(t=>t.id)),rows=phase.value.valid.filter(x=>!ids.has(x.id))
 if(!rows.length)return
 const batch={id:'B-'+Date.now().toString(36),name:name.value,at:new Date().toISOString(),count:rows.length,skipped:phase.value.total-rows.length}
 props.db.tickets.push(...rows.map(r=>({...r,batch:batch.id})))
 ;(props.db.importBatches??=[]).unshift(batch)
 success.value='已导入 '+rows.length+' 张原单，原有工单及历史记录均保留。';phase.value=null;ready.value=false
}
function ledger(){
 const rows=props.db.tickets.map(t=>({id:t.id,campus:t.campus,department:t.department,category:t.category,type:t.type,state:t.state,source:t.source,createdAt:t.createdAt||null,rating:t.rating??null,batch:t.batch||null}))
 download('校园服务-数据台账.json',JSON.stringify({schema:1,exportedAt:new Date().toISOString(),rows},null,2),'application/json')
}
const missingDate=computed(()=>props.db.tickets.filter(t=>!t.createdAt).length)
const missingRating=computed(()=>props.db.tickets.filter(t=>t.state==='closed'&&!t.rating).length)
</script>
<template><section class="panel datamgr"><h1>数据管理</h1><p>导入试用数据前可以检查字段、重复编号和错误行。导入仅保存在当前浏览器。</p>
<div class="dm-cards"><div><small>原单记录</small><b>{{db.tickets.length}}</b></div><div><small>缺少提出时间</small><b>{{missingDate}}</b></div><div><small>已办结、待评价</small><b>{{missingRating}}</b></div></div>
<h2>批量导入原单</h2><p>仅使用合成或已获授权的脱敏数据。导入的记录进入工作人员台账和统计，不归到当前学生名下。</p>
<div class="dm-actions"><button @click="template(false)">下载 CSV 空白模板</button><button @click="template(true)">下载两条示例</button><label class="dm-file">选择 CSV 文件<input type="file" accept=".csv,text/csv" @change="read"></label></div>
<details><summary>查看字段填写要求</summary><p>校区为通州、中关村或苏州校区。承办部门填维修服务、校园卡服务或综合服务。诉求类型支持报修、咨询、建议、投诉、表扬，来源支持线上提交、服务热线、窗口登记、上级派单。日期填 YYYY-MM-DD 或带时区的 ISO 时间，只有已办结记录可以填写星级。派单日期、处理过程和办结时间仅以实际记录为准。</p></details>
<p v-if="err" role="alert">{{err}}</p><section v-if="phase" class="dm-preview"><h3>{{name}} · 导入预览</h3><p>读取 {{phase.total}} 行，可新增 {{phase.valid.length}} 行，重复 {{phase.duplicates}} 行，错误 {{phase.issues.length}} 行。</p><ul v-if="phase.issues.length"><li v-for="i in phase.issues.slice(0,12)">第 {{i.line}} 行 · {{i.reason}}</li></ul><p v-for="r in phase.valid.slice(0,3)">{{r.id}} · {{r.campus}} · {{r.category}}</p><button class="primary" :disabled="!phase.valid.length" @click="apply">确认导入 {{phase.valid.length}} 条有效记录</button></section>
<p v-if="success" role="status">{{success}} <button @click="emit('analyze')">查看数据看板</button></p>
<h2>导入批次</h2><p v-if="!batches.length">当前还没有导入批次。</p><article v-for="b in batches" class="item"><b>{{b.name}}</b><p>{{new Date(b.at).toLocaleString('zh-CN')}} · 新增 {{b.count}} 条 · 跳过 {{b.skipped}} 条</p></article>
<h2>导出数据台账</h2><p>导出当前原单的编号、分类、部门、状态和评价等结构化字段。专题明细和 Word 简报可在「数据看板」按筛选条件导出。</p><button @click="ledger">下载台账 JSON</button></section></template>
<style scoped>.datamgr{max-width:1250px}.datamgr h2{margin:25px 0 8px}.datamgr p{line-height:1.65}.dm-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.dm-cards>div,.dm-preview{padding:14px 16px;background:#f7f2ea;border:1px solid #dfd8ce;border-radius:9px}.dm-cards b{display:block;font-size:28px;color:#772f40}.dm-cards small{color:#645753}.dm-actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:15px 0}.dm-file{position:relative;overflow:hidden;cursor:pointer;background:#702b3e;color:white;border-radius:7px;padding:9px 14px}.dm-file input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.dm-file:focus-within{outline:2px solid #702b3e;outline-offset:2px}.dm-preview{margin:14px 0}.dm-preview ul{color:#872d3f}.datamgr details{margin:12px 0}.datamgr summary{cursor:pointer}@media(max-width:620px){.dm-cards{gap:5px}.dm-cards>div{padding:9px}.dm-cards small{font-size:11px}}</style>

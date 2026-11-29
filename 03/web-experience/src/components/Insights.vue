<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { assignments, breakdown, bucket, calendarDay, csv, describeFilter, dimensions, emptyFilter, labels, managementBrief, percent, selectRows, stats, trend, uniqueTickets, validRating, valueOf } from '../analytics.js'
import { makeDocx } from '../briefDocx.js'

const props=defineProps({tickets:{type:Array,required:true},campus:{type:String,default:''},scopeKey:{type:String,default:''}})
const emit=defineEmits(['open-ticket'])
const initialCampus=()=>['全部','全部校区'].includes(props.campus)?'':(props.campus||'')
const filter=reactive({...emptyFilter(),campus:initialCampus()})
const mode=ref('month'),slice=ref(null),page=ref(1),showBrief=ref(false),showRules=ref(false),recordsNode=ref(null),notice=ref(''),themeName=ref('')
const themeKey='campus-insight-themes-v1'+(props.scopeKey?':'+props.scopeKey:'')
let saved=[]
try{const parsed=JSON.parse(localStorage.getItem(themeKey)||'[]');if(Array.isArray(parsed))saved=parsed.filter(t=>typeof t?.name==='string'&&typeof t.include==='string')}catch{}
const themes=ref(saved)
const collection=computed(()=>uniqueTickets(props.tickets))
const options=computed(()=>Object.fromEntries(Object.keys(dimensions).map(k=>[k,[...new Set([...collection.value.map(r=>valueOf(r,k)),...(filter[k]?[filter[k]]:[])])].sort((a,b)=>a.localeCompare(b,'zh-CN'))])))
const invalidDates=computed(()=>filter.from&&filter.to&&filter.from>filter.to)
const matched=computed(()=>invalidDates.value?[]:selectRows(collection.value,filter))
const summary=computed(()=>stats(matched.value))
const categories=computed(()=>breakdown(matched.value,'category'))
const campuses=computed(()=>breakdown(matched.value,'campus').map(i=>i.key))
const sources=computed(()=>breakdown(matched.value,'source'))
const trendPoints=computed(()=>trend(matched.value,mode.value,filter.from,filter.to))
const missingDates=computed(()=>matched.value.filter(x=>!calendarDay(x.createdAt)).length)
const maxTrend=computed(()=>Math.max(1,...trendPoints.value.map(r=>r.n)))
const heat=computed(()=>{
 const rows=new Map()
 for(const t of matched.value){const cat=valueOf(t,'category'),camp=valueOf(t,'campus');if(!rows.has(cat))rows.set(cat,new Map());const line=rows.get(cat);line.set(camp,(line.get(camp)||0)+1)}
 return rows
})
const countCell=(cat,camp)=>heat.value.get(cat)?.get(camp)||0
const maxCell=computed(()=>Math.max(1,...[...heat.value.values()].flatMap(m=>[...m.values()])))
const shade=(n)=>n?1+Math.min(3,Math.floor((n-1)*4/maxCell.value)):0
const pointLabel=k=>mode.value==='week'?k+' 周起':k
function labelOf(s){
 if(!s)return ''
 if(s.kind==='period')return pointLabel(s.key)
 if(s.kind==='cell')return s.campus+' · '+s.category
 if(s.kind==='source')return '来源 · '+s.key
 return ({total:'全部原单',dispatch:'有派单动作的工单',pending:'办理中或待确认',closed:'已办结',rated:'已评价办结工单'})[s.key]||''
}
const selectedLabel=computed(()=>labelOf(slice.value))
function matchesSlice(t,s){
 if(!s)return true
 if(s.kind==='period')return bucket(calendarDay(t.createdAt),mode.value)===s.key
 if(s.kind==='cell')return valueOf(t,'campus')===s.campus&&valueOf(t,'category')===s.category
 if(s.kind==='source')return valueOf(t,'source')===s.key
 if(s.key==='dispatch')return assignments(t)>0
 if(s.key==='closed')return t.state==='closed'
 if(s.key==='pending')return ['submitted','accepted','processing','resolved'].includes(t.state)
 if(s.key==='rated')return validRating(t)!==null
 return true
}
const detail=computed(()=>matched.value.filter(t=>matchesSlice(t,slice.value)).sort((a,b)=>String(calendarDay(b.createdAt)).localeCompare(calendarDay(a.createdAt))||String(a.id).localeCompare(String(b.id))))
const pages=computed(()=>Math.max(1,Math.ceil(detail.value.length/12)))
const visible=computed(()=>detail.value.slice((page.value-1)*12,page.value*12))
const scopeText=computed(()=>describeFilter(filter)+(selectedLabel.value?' · 图表选中 '+selectedLabel.value:''))
const brief=computed(()=>managementBrief(detail.value,scopeText.value,mode.value))
const cards=computed(()=>{
 const s=summary.value
 return [{key:'total',label:'接收原单',n:s.total,unit:'张',note:'按工单号去重'}, {key:'dispatch',label:'派单动作',n:s.dispatches,unit:'次',note:'含再次派单'}, {key:'pending',label:'办理中或待确认',n:s.pending,unit:'张',note:'从提交至确认解决前'}, {key:'closed',label:'当前办结率',n:percent(s.closed,s.total),unit:'',note:s.closed+' 张已办结 / '+s.total+' 张原单'}, {key:'rated',label:'学生评分均值',n:s.avg||'—',unit:s.avg?' / 5':'',note:s.rated+' 张已评 · '+s.unrated+' 张办结未评'}]
})
function selectSlice(value){
 slice.value=JSON.stringify(slice.value)===JSON.stringify(value)?null:value;page.value=1
 recordsNode.value?.scrollIntoView({behavior:'smooth',block:'start'})
}
function reset(){Object.assign(filter,emptyFilter());slice.value=null;themeName.value='';notice.value=''}
function writeThemes(list){
 try{localStorage.setItem(themeKey,JSON.stringify(list));themes.value=list;return true}catch{notice.value='当前浏览器暂时无法保存专题。';return false}
}
function saveTheme(){
 const name=themeName.value.trim()
 if(!name||!(filter.include.trim()||filter.exclude.trim()))return
 const next=themes.value.filter(t=>t.name!==name)
 if(writeThemes([...next,{name,include:filter.include,exclude:filter.exclude,match:filter.match}]))notice.value='已保存专题“'+name+'”。'
}
function loadTheme(t){filter.include=t.include;filter.exclude=t.exclude||'';filter.match=t.match==='all'?'all':'any';themeName.value=t.name;notice.value='已套用专题“'+t.name+'”。'}
function removeTheme(t){if(writeThemes(themes.value.filter(row=>row.name!==t.name)))notice.value='已移除专题“'+t.name+'”。'}
function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),9000)
}
function exportCsv(){download(new Blob([csv(detail.value)],{type:'text/csv;charset=utf-8;'}),'校园服务_工单明细.csv')}
function exportBrief(){download(makeDocx(brief.value),'校园服务_诉求分析简报.docx')}
watch(filter,()=>{slice.value=null;page.value=1})
watch(mode,()=>{if(slice.value?.kind==='period'){slice.value=null;page.value=1}})
watch(()=>props.campus,()=>{filter.campus=initialCampus()})
watch(pages,n=>{if(page.value>n)page.value=n})
</script>
<template>
<section class="insights" aria-labelledby="insights-title">
 <header class="ins-head"><div><h1 id="insights-title">诉求数据分析</h1><p>按提交日期查原单，点击图表可核对构成这项数字的工单。</p></div><button @click="showRules=!showRules" :aria-expanded="showRules">统计口径</button></header>
 <div v-if="showRules" class="rules"><strong>取数说明</strong><p>按北京时间和工单提出日期筛选。同一工单号计一张，办理状态取当前值。派单动作按已记录的派单、转派次数统计，旧工单只有派单时间时计一次。点击该指标可查看涉及的原单。</p>
 <p>办结率以筛选原单为分母，学生评分取已办结工单的有效 1 至 5 星评分。未评价单单独列出，空分母以“—”表示。缺失的分类和来源单列为“未记录”。</p></div>
 <section class="ins-filter"><div class="ins-cap"><h2>分析范围</h2><button type="button" class="minor" @click="reset">清空筛选</button></div>
 <div class="filter-grid"><label>提出日期从<input v-model="filter.from" type="date"></label><label>提出日期至<input v-model="filter.to" type="date"></label>
 <label v-for="(text,key) in dimensions" :key="key">{{text}}<select v-model="filter[key]"><option value="">全部</option><option v-for="v in options[key]" :key="v" :value="v">{{key==='state'?(labels[v]||v):v}}</option></select></label></div>
 <p v-if="invalidDates" role="alert" class="alert">结束日期须等于或晚于开始日期。</p>
 <details class="topics"><summary>自定义关键词专题<span v-if="filter.include||filter.exclude"> · {{filter.include||'排除 '+filter.exclude}}</span></summary>
 <div class="topic-grid"><label>包含词<input v-model="filter.include" placeholder="如：照明 灯管" maxlength="160"></label><label>匹配方式<select v-model="filter.match"><option value="any">满足任一词</option><option value="all">同时满足所有词</option></select></label><label>排除词<input v-model="filter.exclude" placeholder="如：投影灯" maxlength="160"></label></div>
 <p class="dim">在工单号、描述、地点、事项和标签中检索。多个词用空格或逗号分隔，命中排除词的工单会被移出。</p>
 <div class="save-theme"><label>专题名称<input v-model="themeName" placeholder="如：公共照明" maxlength="32"></label><button @click="saveTheme" :disabled="!themeName.trim()||!(filter.include.trim()||filter.exclude.trim())">保存专题</button></div>
 <div class="tagline" v-if="themes.length"><span v-for="t in themes" :key="t.name"><button @click="loadTheme(t)" :title="'套用专题 '+t.name">{{t.name}}</button><button @click="removeTheme(t)" :aria-label="'移除专题 '+t.name">×</button></span></div><p v-if="notice" role="status">{{notice}}</p>
 </details></section>
 <div class="stat-grid"><button v-for="c in cards" :key="c.key" class="stat" :aria-pressed="slice?.kind==='metric'&&slice?.key===c.key" @click="selectSlice({kind:'metric',key:c.key})"><span>{{c.label}}</span><b>{{c.n}}<small>{{c.unit}}</small></b><em>{{c.note}}</em></button></div>
 <div class="charts">
 <section class="chart trend-chart"><div class="ins-cap"><h2>诉求提出趋势</h2><div class="seg"><button :aria-pressed="mode==='month'" @click="mode='month'">按月</button><button :aria-pressed="mode==='week'" @click="mode='week'">按周</button></div></div><p class="dim">{{mode==='week'?'每周一至周日':'每个自然月'}}的原单数（张）<span v-if="missingDates"> · {{missingDates}} 张缺少提出日期</span></p>
 <div class="bars" v-if="trendPoints.length"><button v-for="b in trendPoints" :key="b.key" class="bar" :aria-label="pointLabel(b.key)+'，'+b.n+'张，查看明细'" :aria-pressed="slice?.kind==='period'&&slice.key===b.key" @click="selectSlice({kind:'period',key:b.key})"><b>{{b.n}}</b><i :style="{height: b.n?Math.max(4,b.n/maxTrend*86)+'px':'2px'}"></i><span>{{b.key}}</span></button></div><p v-else class="empty">当前范围没有带提出日期的工单。</p></section>
 <section class="chart"><div class="ins-cap"><h2>提交来源</h2><small>占筛选原单</small></div><div class="sources" v-if="sources.length"><button v-for="s in sources" :key="s.key" @click="selectSlice({kind:'source',key:s.key})" :aria-pressed="slice?.kind==='source'&&slice.key===s.key"><span>{{s.key}}</span><b>{{s.n}} 张 · {{percent(s.n,summary.total)}}</b><i><em :style="{width:s.n/summary.total*100+'%'}"></em></i></button></div><p v-else class="empty">暂无来源统计。</p></section>
 <section class="chart wide"><div class="ins-cap"><h2>校区与事项分布</h2><small>格内数字为原单张数</small></div><div v-if="categories.length" class="table-scroll"><table class="heat"><thead><tr><th scope="col">事项 / 校区</th><th v-for="c in campuses" :key="c" scope="col">{{c}}</th></tr></thead><tbody><tr v-for="k in categories" :key="k.key"><th scope="row">{{k.key}}</th><td v-for="c in campuses" :key="c"><button :class="'h'+shade(countCell(k.key,c))" :aria-label="c+' '+k.key+' '+countCell(k.key,c)+' 张'" :aria-pressed="slice?.kind==='cell'&&slice.campus===c&&slice.category===k.key" @click="selectSlice({kind:'cell',category:k.key,campus:c})">{{countCell(k.key,c)}}</button></td></tr></tbody></table></div><p v-else class="empty">没有匹配工单。可清空筛选或调整专题词。</p><p v-if="categories.length" class="dim">颜色随工单数加深，当前最高为 {{maxCell}} 张。点击格子可查看工单。</p></section>
 </div>
 <section ref="recordsNode" class="chart ins-detail" aria-labelledby="ins-details"><div class="ins-cap"><div><h2 id="ins-details">工单明细 <small>{{detail.length}} 张</small></h2><p class="dim">{{scopeText}}</p></div><button v-if="slice" class="minor" @click="slice=null;page=1">取消图表选择</button></div>
 <div class="exports"><button @click="exportCsv" :disabled="!detail.length">导出明细 CSV</button><button @click="showBrief=!showBrief">{{showBrief?'收起简报':'预览简报'}}</button><button @click="exportBrief">下载 Word 简报</button></div>
 <article class="brief" v-if="showBrief"><h3>{{brief.title}}</h3><p v-for="line in brief.notes" :key="line">{{line}}</p><div v-for="t in brief.tables" :key="t.title"><h4>{{t.title}}</h4><div class="table-scroll"><table><thead><tr><th v-for="c in t.lines[0]" :key="c">{{c}}</th></tr></thead><tbody><tr v-for="(row,index) in t.lines.slice(1)" :key="index"><td v-for="(v,j) in row" :key="j">{{v}}</td></tr></tbody></table></div></div></article>
 <div v-if="visible.length" class="table-scroll"><table class="records"><thead><tr><th>工单号 / 事项</th><th>提出日期</th><th>校区 / 地点</th><th>承办部门</th><th>办理状态</th></tr></thead><tbody><tr v-for="t in visible" :key="t.id"><td><button class="ticket-key" @click="emit('open-ticket',t.id)">{{t.id}}</button><small>{{valueOf(t,'category')}}</small></td><td>{{calendarDay(t.createdAt)||'未记录'}}</td><td>{{valueOf(t,'campus')}}<small>{{t.location||'未记录'}}</small></td><td>{{valueOf(t,'department')}}</td><td>{{labels[t.state]||valueOf(t,'state')}}</td></tr></tbody></table></div><p v-else class="empty">当前选择没有工单。</p>
 <div class="pager" v-if="pages>1"><button :disabled="page===1" @click="page--">上一页</button><span>{{page}} / {{pages}}</span><button :disabled="page===pages" @click="page++">下一页</button></div>
 </section>
</section>
</template>
<style scoped>
.insights{color:#32292b;--line:#e0d8cf;--accent:#80384a;--sub:#746a68;min-width:0}.insights h1,.insights h2,.insights h3,.insights h4{margin:0;color:#4f2c36}.insights h1{font:600 clamp(28px,3vw,39px)/1.25 'Songti SC',SimSun,serif}.insights h2{font-size:17px}.insights .dim,.insights .ins-cap small,.ins-head p{color:var(--sub);font-size:13px;line-height:1.55}.ins-head,.ins-cap,.save-theme,.exports,.pager{display:flex;align-items:center;justify-content:space-between;gap:12px}.ins-head{margin-bottom:16px}.ins-head p{margin:7px 0}.insights button{color:#603842;cursor:pointer}.insights button:disabled{opacity:.5;cursor:default}.rules,.ins-filter,.stat,.chart{background:#fffdf9;border:1px solid var(--line);border-radius:13px}.rules{padding:15px 18px;margin:0 0 12px;font-size:14px}.rules p{margin:7px 0;line-height:1.6}.ins-filter,.chart{padding:clamp(14px,2vw,21px)}.insights .minor,.insights .ticket-key{border:0;background:transparent;color:var(--accent);padding:3px 0;text-decoration:underline;text-underline-offset:3px}.filter-grid,.topic-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:12px;margin-top:16px}.insights label{display:grid;gap:5px;color:#655953;font-size:12px}.insights input,.insights select{width:100%;min-width:0;border:1px solid #d7cfc6;background:white;padding:8px 7px;border-radius:6px;color:#332629}.topics{margin-top:15px;border-top:1px solid var(--line);padding-top:11px}.topics summary{cursor:pointer;color:var(--accent);font-weight:600;font-size:14px;overflow-wrap:anywhere}.save-theme,.exports,.pager{justify-content:flex-start;flex-wrap:wrap}.save-theme{align-items:flex-end}.save-theme label{width:min(240px,100%)}.tagline{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.tagline span{border-radius:5px;border:1px solid #dccbc5;display:flex}.tagline button{border:none;background:transparent;padding:4px 8px}.alert{color:#9a2242}.stat-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:14px 0}.stat{text-align:left;padding:13px 12px;display:grid;gap:9px}.stat span{font-size:13px;color:var(--sub)}.stat b{display:block;color:#662f3c;font:600 clamp(22px,2.8vw,36px)/1.1 Georgia,serif}.stat b small{font:13px system-ui;margin-left:3px}.stat em{font:normal 12px/1.45 system-ui;color:var(--sub)}.stat[aria-pressed=true]{border-color:var(--accent);background:#f7eeec}.charts{display:grid;grid-template-columns:minmax(0,1.38fr) minmax(0,1fr);gap:12px}.chart{min-width:0}.wide{grid-column:1/-1}.ins-cap{flex-wrap:wrap}.seg{display:flex;gap:0;background:#f1ece5;padding:2px;border-radius:6px}.seg button{border:0;background:transparent;padding:4px 8px;font-size:12px}.seg button[aria-pressed=true]{background:white;color:var(--accent)}.bars{display:flex;align-items:flex-end;gap:8px;max-width:100%;overflow-x:auto;min-height:138px;padding:6px 2px}.bar{background:none;border:0;padding:0;display:grid;flex:1 0 46px;max-width:118px;min-width:46px;justify-items:center;gap:4px}.bar b{font:600 12px system-ui}.bar span{font-size:10px;white-space:nowrap}.bar i{background:#a96470;min-width:7px;width:64%;max-width:36px;border-radius:3px 3px 0 0}.bar[aria-pressed=true] i,.bar:hover i{background:var(--accent)}.sources{display:grid;gap:7px;margin-top:11px}.sources button{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:5px 9px;text-align:left;background:transparent;border:1px solid transparent;padding:5px}.sources button[aria-pressed=true]{border-color:#9c6f75}.sources span,.sources b{font-size:13px}.sources i{grid-column:1/-1;height:6px;border-radius:3px;background:#f0e9e3;overflow:hidden}.sources em{display:block;background:#a46671;height:100%}.table-scroll{width:100%;overflow-x:auto;overscroll-behavior-x:contain}.insights table{width:100%;border-collapse:collapse;font-size:13px}.insights th,.insights td{text-align:left;padding:8px 6px;border-bottom:1px solid #e9e1db}.insights th{color:#695c57;font-weight:600}.heat{margin-top:12px}.heat th{text-align:center}.heat th:first-child{text-align:left}.heat td{padding:2px 3px;border:0}.heat td button{min-width:52px;width:100%;border:1px solid #e8ddd8;border-radius:4px;padding:7px}.heat td button[aria-pressed=true]{outline:2px solid #592d39;outline-offset:-3px}.h0{background:#f8f5f0!important;color:#625752!important}.h1{background:#f3dce0!important;color:#51333a!important}.h2{background:#e3b5be!important;color:#512e36!important}.h3{background:#b36b7b!important;color:#261a1d!important}.h4{background:#83374a!important;color:white!important}.ins-detail{margin-top:12px;scroll-margin-top:12px}.exports{margin:10px 0 12px}.exports button,.pager button{font-size:13px}.empty{color:var(--sub);font-size:14px;padding:12px 0}.records{min-width:540px}.records td small{display:block;color:var(--sub);margin-top:3px}.pager{justify-content:flex-end;margin-top:12px;font-size:13px}.brief{background:#f8f4eb;border:1px solid #ded5c6;padding:18px;margin:12px 0;border-radius:6px}.brief p{font-size:13px;line-height:1.65}.brief h4{margin:13px 0 5px}
@media(max-width:930px){.stat-grid{grid-template-columns:repeat(auto-fit,minmax(120px,1fr))}.charts{grid-template-columns:minmax(0,1fr)}}
@media(max-width:560px){.filter-grid,.topic-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.ins-head{align-items:flex-start}.ins-head button{white-space:nowrap}.stat-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.stat{gap:6px}.stat:last-child{grid-column:1/-1;grid-template-columns:1fr auto;align-items:center}.stat:last-child em{grid-column:1/-1}.chart,.ins-filter{padding:13px}.exports{gap:6px}.exports button{padding:7px}.insights .ins-cap{gap:6px}.insights .ins-cap h2{font-size:16px}}
</style>

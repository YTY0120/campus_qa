<script setup>
import{ref,computed}from'vue'
import{db,catalog,today,campuses}from'../store'
const emit=defineEmits(['tickets','open-ticket'])
const month=ref(today.slice(0,7)),scope=ref('')
const usage=computed(()=>db.tickets.filter(t=>!scope.value||t.campus===scope.value).flatMap(t=>(t.materials||[]).map(m=>({...m,location:t.location,campus:t.campus,tid:t.id}))).filter(m=>m.day?.startsWith(month.value)))
const usageTotals=computed(()=>catalog.map(m=>({...m,qty:usage.value.filter(x=>x.id===m.id).reduce((sum,x)=>sum+x.quantity,0)})).filter(m=>m.qty))
</script><template><section class="panel"><h1>维修耗材汇总</h1><label>统计月份 <input type="month" v-model="month"></label><label class="mfilter">校区筛选 <select v-model="scope"><option value="">全部校区</option><option v-for="c in campuses">{{c}}</option></select></label><div class="tiles totals"><div v-for="m in usageTotals"><small>{{m.name}}</small><strong>{{m.qty}} {{m.unit}}</strong></div></div><article class="item" v-for="m in usage"><strong>{{m.name}} · {{m.quantity}}{{m.unit}}</strong><p>{{m.campus}} / {{m.location}} / {{m.day}} · <button class="link" @click="emit('open-ticket',m.tid)">查看工单 {{m.tid}}</button></p></article><div v-if="!usage.length" class="empty">该月当前筛选范围没有耗材记录。<button class="link" @click="emit('tickets')">在处理工单中登记 →</button></div></section>
</template><style scoped>.mfilter{margin-left:10px}</style>
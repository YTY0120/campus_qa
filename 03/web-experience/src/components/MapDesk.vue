<script setup>
import{computed,ref,watch}from'vue'
import maps from '../places.json'
import routes from '../routes.json'
import{assetPath}from'../assets'
import CampusMap from './CampusMap.vue'
const props=defineProps({campus:String,seed:Object}),emit=defineEmits(['service'])
const map=computed(()=>{const m=Object.values(maps).find(x=>x.campus===props.campus);return m&&{...m,image:assetPath(m.image)}})
const from=ref(''),to=ref(''),point=ref('')
watch([map,()=>props.seed],()=>{from.value=props.seed?.origin||'';to.value=props.seed?.destination||'';point.value=to.value},{immediate:true})
const route=computed(()=>map.value&&routes[map.value.id+'/'+from.value+'/'+to.value])
const selected=computed(()=>map.value?.places.find(p=>p.id===point.value))
</script><template><section class="panel mapdesk"><h1>校园地图与路线</h1><p v-if="!map">该校区暂未收录可核对的示意路网，可切换至通州或中关村校区。</p><template v-else><div class="mapselectors"><label>起点<select v-model="from"><option value="">选择起点</option><option v-for="p in map.places" :value="p.id">{{p.name}}</option></select></label><button aria-label="交换起终点" @click="[from,to]=[to,from]">交换</button><label>终点<select v-model="to" @change="point=to"><option value="">选择终点</option><option v-for="p in map.places" :value="p.id">{{p.name}}</option></select></label></div>
<CampusMap :key="map.id" :map="map" :route="route" @select="id=>point=id"/>
<div v-if="selected" class="item"><strong>{{selected.name}}</strong> · {{selected.kind}} <button @click="from=point">设为起点</button> <button @click="to=point">设为终点</button> <button v-if="selected.kind==='教学楼'" @click="emit('service','rooms')">查空闲教室</button></div>
<p v-if="from&&from===to">起点和终点是同一地点。</p><ol v-else-if="route"><li v-for="step in route.steps">{{step}}</li></ol><p>{{map.notice}}</p></template></section></template>
<style>.mapdesk .mapselectors{display:flex;flex-wrap:wrap;align-items:end;gap:12px;margin-bottom:14px}.mapselectors label{display:grid;gap:6px}.mapselectors select{padding:8px;border:1px solid #cdbfb6;border-radius:6px}.mapdesk .campus-map-canvas{min-width:0}.mapdesk .campus-map-canvas svg{display:block;width:100%;height:auto;max-height:59vh;touch-action:none;background:#f4efe7;margin:8px 0}.mapdesk .map-view-controls{display:flex;gap:5px;flex-wrap:wrap}.mapdesk svg .map-location{cursor:pointer}.mapdesk svg .map-location text{font-weight:650;paint-order:stroke;stroke:white;stroke-width:5px;fill:#46242c}.mapdesk li{margin:5px 0}</style>

import {computed, ref, watch} from 'vue'
import {authFetch, currentUser} from './auth'

export interface Incident {
  id:string; campus:string; area:string; kind:string; title:string; detail:string
  department:string; status:string; updated_at:string
}
export const watchedIncidents=ref<Incident[]>([])
export const watchesReady=ref(false),watchesError=ref('')
export const changingWatch=ref<string[]>([])
export const watchedIds=computed(()=>new Set(watchedIncidents.value.map(i=>i.id)))
let revision=0
export async function loadWatches(){
  const owner=currentUser.value?.id, seq=++revision
  if(!owner)return
  try {
    const resp=await authFetch('/api/services/watches',{signal:AbortSignal.timeout(10000)})
    if(!resp.ok)throw Error()
    const list:Incident[]=await resp.json()
    if(seq===revision&&owner===currentUser.value?.id){watchedIncidents.value=list;watchesReady.value=true;watchesError.value=''}
  }catch{if(seq===revision&&owner===currentUser.value?.id)watchesError.value='关注列表暂时没有读取成功。'}
}
export async function setWatch(id:string,enabled:boolean){
  const owner=currentUser.value?.id
  if(!owner||changingWatch.value.includes(id))return
  changingWatch.value=[...changingWatch.value,id]
  try{
    const resp=await authFetch('/api/services/watches/'+encodeURIComponent(id),{method:enabled?'PUT':'DELETE',signal:AbortSignal.timeout(10000)})
    if(!resp.ok)throw Error()
    if(owner===currentUser.value?.id)await loadWatches()
  }catch{if(owner===currentUser.value?.id)watchesError.value='关注状态保存失败，请重试。'}
  finally{if(owner===currentUser.value?.id)changingWatch.value=changingWatch.value.filter(x=>x!==id)}
}
watch(()=>currentUser.value?.id,owner=>{
  revision++;watchedIncidents.value=[];watchesReady.value=false;changingWatch.value=[];watchesError.value=''
  if(owner)void loadWatches()
},{immediate:true})

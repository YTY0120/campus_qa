import {ref} from 'vue'
export interface Profile {student_id:string;age:number;grade:string;college:string;major:string;campus:'通州校区'|'中关村校区'|'苏州校区';dorm_building:string;dorm_room:string;phone:string;email:string}
export interface User {id:string;name:string;role:string;department:string;profile:Profile}
const KEY='assistant-logistics-token'
export const currentUser=ref<User|null>(null)
export const authError=ref('')
export function token(){return sessionStorage.getItem(KEY)||''}
export function clearAuth(){sessionStorage.removeItem(KEY);for(const key of Object.keys(sessionStorage))if(key.startsWith('repair-session:'))sessionStorage.removeItem(key);currentUser.value=null;window.dispatchEvent(new Event('campus-business-session-change'))}
export async function authFetch(input:RequestInfo|URL,options:RequestInit={}){const headers=new Headers(options.headers);if(token())headers.set('Authorization','Bearer '+token());const r=await fetch(input,{...options,headers});if(r.status===401){authError.value='登录已失效，请重新登录。';clearAuth()}return r}
async function unpack(r:Response){
  const d=await r.json().catch(()=>null)
  if(!r.ok)throw Error(d?.detail?.message||(r.status>=500?'暂时无法连接登录服务，请确认问答后端（8000）和后勤服务（8010）已启动，再重试。':'请求未完成，请稍后重试。'))
  if(!d||typeof d!=='object'||Array.isArray(d))throw Error('登录服务返回的数据不完整，请稍后重试。')
  return d
}
export async function restoreAuth(){if(!token())return;try{currentUser.value=await unpack(await authFetch('/api/auth/me',{signal:AbortSignal.timeout(18000)}))}catch(e){authError.value=e instanceof Error?e.message:'暂时无法连接登录服务。'}}
export async function login(username:string,password:string){
  let response:Response
  try{response=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password}),signal:AbortSignal.timeout(18000)})}
  catch(e){if(e instanceof DOMException&&(e.name==='TimeoutError'||e.name==='AbortError'))throw Error('登录等待超时，请确认本地服务已启动，再重试。');if(e instanceof TypeError)throw Error('无法连接登录服务，请确认本地服务已启动，再重试。');throw e}
  const data=await unpack(response)
  if(typeof data.token!=='string'||!data.token||typeof data.user?.id!=='string'||!data.user.id)throw Error('登录服务返回的数据不完整，请稍后重试。')
  sessionStorage.setItem(KEY,data.token);currentUser.value=data.user;authError.value='';window.dispatchEvent(new Event('campus-business-session-change'))
}
export async function logout(){await unpack(await authFetch('/api/auth/logout',{method:'POST',signal:AbortSignal.timeout(18000)}));clearAuth()}
export async function saveProfile(profile:Omit<Profile,'student_id'>){currentUser.value=await unpack(await authFetch('/api/auth/profile',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(profile),signal:AbortSignal.timeout(18000)}))}

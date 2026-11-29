import {handleTrial} from './trial.mjs'
export default {
 async fetch(request,env){
  const {pathname}=new URL(request.url)
  if(pathname.startsWith('/api/trial/'))return handleTrial(request,env)
  if(request.method!=='GET' && request.method!=='HEAD')return new Response(null,{status:405})
  const item=publicAssets[pathname==='/'?'/index.html':pathname]
  if(!item)return new Response('页面不存在',{status:404})
  const [type,data,binary]=item
  const headers={'Content-Type':type,'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cache-Control':pathname.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache'}
  if(request.method==='HEAD')return new Response(null,{headers})
  const body=binary?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):data
  return new Response(body,{headers})
 }
}

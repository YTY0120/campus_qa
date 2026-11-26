// LAN_URL=http://<Mac Wi-Fi IP>:5174 node check-lan.mjs
// Uses a temporary map conversation, deletes it and revokes the test login afterward.
import assert from 'node:assert/strict'
import {chromium} from '/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
const base=process.env.LAN_URL
if(!base)throw Error('Set LAN_URL to the running frontend LAN HTTP address.')
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
let p,created=[]
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message))
 p.on('response',async r=>{if(r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/conversations'&&r.ok())created.push((await r.json()).id)})
 await p.goto(base)
 const ids=await p.evaluate(async()=>{
  if(isSecureContext||typeof crypto.randomUUID!=='undefined')throw Error('Test must run on actual non-localhost HTTP, without a security override.')
  const {requestId}=await import('/src/requestId.ts')
  return Array.from({length:10000},()=>requestId())
 })
 assert.equal(new Set(ids).size,ids.length)
 assert(ids.every(id=>/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)))
 await p.getByLabel('账号',{exact:true}).fill('student01');await p.getByLabel('密码',{exact:true}).fill('Demo123!');await p.getByRole('button',{name:'登录',exact:true}).click()
 await p.locator('#question').waitFor()
 await p.getByRole('button',{name:'打开导航',exact:true}).click()
 await p.getByRole('button',{name:'发起新咨询',exact:true}).click()
 await p.locator('#question').fill('从通州西南门到禾园食堂怎么走？');await p.getByRole('button',{name:'发送问题',exact:true}).click()
 await p.locator('.message.assistant').last().getByRole('button',{name:'打开完整地图',exact:true}).waitFor()
 const received=await p.evaluate(async()=>{const {requestId}=await import('/src/requestId.ts');return requestId()});assert.match(received,/^[0-9a-f-]{36}$/)
 await p.getByRole('button',{name:'打开导航',exact:true}).click();await p.getByRole('button',{name:'我的工单',exact:true}).click();await p.getByRole('heading',{name:'我的工单',exact:true}).waitFor()
 assert.equal(errors.length,0,errors.join(';'))
 console.log('PASS actual insecure LAN HTTP: 10000 valid unique UUID v4 IDs, mobile login, map question and tickets page; no randomUUID dependency')
}finally{
 if(p)await p.evaluate(async ids=>{const token=sessionStorage.getItem('assistant-logistics-token');if(!token)return;const headers={Authorization:'Bearer '+token};for(const id of ids)await fetch('/api/conversations/'+encodeURIComponent(id),{method:'DELETE',headers});await fetch('/api/auth/logout',{method:'POST',headers})},created).catch(()=>{})
 await browser.close()
}

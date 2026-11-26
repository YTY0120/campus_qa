// Browser verification with isolated API fixtures: no real account writes or paid calls.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from '/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
const fixture=JSON.parse(execFileSync(fileURLToPath(new URL('../.venv/bin/python',import.meta.url)),['-c',"import json; from app.campus_maps import catalog,plan_route; print(json.dumps({'maps':[catalog('tongzhou'),catalog('zhongguancun')],'route':plan_route('east-gate','library','zhongguancun')}))"],{cwd:fileURLToPath(new URL('..',import.meta.url)),encoding:'utf8'}))
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
  const ctx=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
  const user={id:'amap-browser-fixture',name:'演示学生',role:'student',department:'',profile:{student_id:'2024200101',campus:'通州校区',age:20,grade:'2024级',college:'信息学院',major:'计算机',dorm_building:'学宿1号楼',dorm_room:'203',phone:'',email:''}}
  const errors=[],opened=[]
  await ctx.route('https://uri.amap.com/**',async r=>{opened.push(r.request().url());await r.fulfill({contentType:'text/html',body:'<title>External destination intercepted for verification</title>'})})
  await ctx.route('**/api/**',async r=>{
    const path=new URL(r.request().url()).pathname,method=r.request().method()
    let data
    if(path==='/api/auth/login')data={token:'browser-fixture-only',user}
    else if(path==='/api/auth/me')data=user
    else if(path==='/api/health')data={status:'ready'}
    else if(path==='/api/maps')data=fixture.maps
    else if(path==='/api/conversations'&&method==='GET')data=[]
    else if(path==='/api/conversations'&&method==='POST')data={id:'amap-fixture-chat',title:'新咨询',campus:'中关村校区',turn_count:0,updated_at:new Date().toISOString()}
    else if(path==='/api/chat/stream')data={status:'answered',action:'map',answer:'东门到图书馆的示意路线已显示在右侧。',campus:'中关村校区',evidence:[],notice:'示意路线，未经实地核验。',navigation:{map_id:'zhongguancun',origin:'east-gate',destination:'library',route:fixture.route}}
    else {throw Error(`Unexpected fixture request: ${method} ${path}`)}
    await r.fulfill({json:data})
  })
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message))
  await p.goto('http://127.0.0.1:5173/#/map')
  await p.getByLabel('账号',{exact:true}).fill('student01');await p.getByLabel('密码',{exact:true}).fill('Demo123!');await p.getByRole('button',{name:'登录',exact:true}).click()
  await p.getByLabel('地图校区',{exact:true}).waitFor()
  assert.equal(await p.locator('.amap-navigation').count(),0)
  await p.getByLabel('终点',{exact:true}).selectOption('heyuan')
  let link=p.getByRole('link',{name:'用高德导航至通州校区禾园食堂（新窗口打开）',exact:true})
  const url=new URL(await link.getAttribute('href'))
  assert.equal(url.origin,'https://uri.amap.com');assert.equal(url.pathname,'/search');assert.equal(url.searchParams.get('keyword'),'中国人民大学通州校区 禾园食堂');assert.equal(url.searchParams.get('callnative'),'1');assert.equal(url.searchParams.get('city'),'北京')
  assert.equal(await link.getAttribute('rel'),'noopener noreferrer')
  const popupPromise=ctx.waitForEvent('page');await link.click();const popup=await popupPromise;await popup.waitForLoadState();assert.equal(opened.length,1);assert.equal(opened[0],url.href);await popup.close()
  await p.screenshot({path:'.impeccable/review/amap-desktop.png',fullPage:true})
  await p.getByLabel('地图校区',{exact:true}).selectOption('zhongguancun');assert.equal(await p.locator('.amap-navigation').count(),0)
  await p.getByLabel('终点',{exact:true}).selectOption('library')
  assert.equal(new URL(await p.locator('.amap-navigation a').getAttribute('href')).searchParams.get('keyword'),'中国人民大学中关村校区 图书馆')
  await p.getByRole('button',{name:'服务咨询',exact:true}).click();await p.locator('#question').fill('从中关村东门到图书馆怎么走？');await p.getByRole('button',{name:'发送问题',exact:true}).click()
  await p.locator('.map-chat-rail .amap-navigation a').waitFor()
  assert.equal(await p.locator('.map-chat-rail .amap-navigation').count(),1)
  await p.screenshot({path:'.impeccable/review/amap-chat.png',fullPage:true})
  await p.locator('.map-chat-rail').getByRole('button',{name:'打开完整地图',exact:true}).click()
  const fullMap=p.locator('.map-planner:not(.map-compact)')
  await p.getByLabel('地图校区',{exact:true}).waitFor();await fullMap.locator('.amap-navigation a').waitFor()
  for(const [name,width,height] of [['tablet',768,1024],['mobile',390,844]]){
    await p.setViewportSize({width,height});await p.getByLabel('地图校区',{exact:true}).waitFor();await fullMap.locator('.amap-navigation a').waitFor();await fullMap.locator('.amap-navigation').scrollIntoViewIfNeeded()
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
    await p.screenshot({path:`.impeccable/review/amap-${name}.png`,fullPage:true})
    assert.equal(new URL(await fullMap.locator('.amap-navigation a').getAttribute('href')).searchParams.get('keyword'),'中国人民大学中关村校区 图书馆')
  }
  const encoded=await p.evaluate(async()=>{const {amapDestination}=await import('/src/amap.ts');return amapDestination('通州校区','禾园&图书馆 #入口?')})
  assert.equal(new URL(encoded.url).searchParams.get('keyword'),'中国人民大学通州校区 禾园&图书馆 #入口?')
  assert.equal(errors.length,0,errors.join(';'))
  console.log('PASS: destination-only handoff; campus reset; chat and full-map entries; safe popup link; desktop/tablet/mobile; no real API writes or external navigation requests')
}finally{await browser.close()}

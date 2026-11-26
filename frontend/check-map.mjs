import {chromium} from '/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try{
 const ctx=await b.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];
 await ctx.route('**/api/**',async r=>{const response=await r.fetch({url:r.request().url().replace('http://127.0.0.1:4174','http://127.0.0.1:8002')});await r.fulfill({response})});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:4174/#/map');await p.getByLabel('账号',{exact:true}).fill('student01');await p.getByLabel('密码',{exact:true}).fill('Demo123!');await p.getByRole('button',{name:'登录',exact:true}).click();
 const origin=p.getByLabel('起点',{exact:true}),dest=p.getByLabel('终点',{exact:true});await origin.selectOption('southwest-gate');await dest.selectOption('heyuan');await p.getByRole('button',{name:'查看路线',exact:true}).click();await p.locator('.map-instructions').waitFor();
 if(await p.locator('.map-route-line').count()!==1)throw Error('no drawn path');
 const before=await p.locator('.campus-map-canvas svg').getAttribute('viewBox');await p.getByRole('button',{name:'全图',exact:true}).click();if(before===await p.locator('.campus-map-canvas svg').getAttribute('viewBox'))throw Error('fit');await p.getByRole('button',{name:'适配路线',exact:true}).click();
 await p.screenshot({path:'.impeccable/review/map-desktop.png',fullPage:true});
 await p.getByRole('button',{name:'交换起终点',exact:true}).click();if(await p.locator('.map-route-line').count())throw Error('stale route');if(await origin.inputValue()!=='heyuan')throw Error('swap');await p.getByRole('button',{name:'查看路线',exact:true}).click();await p.locator('.map-instructions').waitFor();
 await p.setViewportSize({width:768,height:1024});await p.waitForTimeout(250);await p.screenshot({path:'.impeccable/review/map-tablet.png',fullPage:true});
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(250);if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('mobile overflow');await p.screenshot({path:'.impeccable/review/map-mobile.png',fullPage:true});
 await p.setViewportSize({width:1440,height:1000});await p.getByRole('button',{name:'服务咨询',exact:true}).click();await p.locator('#question').fill('从通州西南门到禾园食堂怎么走？');await p.getByRole('button',{name:'发送问题',exact:true}).click();await p.locator('.map-chat-rail .map-route-line').waitFor();
 async function send(text){await p.locator('#question').fill(text);await p.getByRole('button',{name:'发送问题',exact:true}).click();await p.waitForFunction(()=>!document.querySelector('#question').disabled)}
 await send('那去综合服务中心呢？');await p.locator('.map-chat-rail h3').filter({hasText:'西南门 → 综合服务中心'}).waitFor();await p.screenshot({path:'.impeccable/review/map-chat-desktop.png',fullPage:true});
 await p.reload();await p.locator('.map-chat-rail h3').filter({hasText:'西南门 → 综合服务中心'}).waitFor();await p.locator('.map-chat-rail').getByRole('button',{name:'打开完整地图',exact:true}).click();await p.getByRole('heading',{name:'校园地图',exact:true}).waitFor();if(await p.getByLabel('终点',{exact:true}).inputValue()!=='service-center')throw Error('chat transfer');
 const svg=p.locator('.map-planner:visible .campus-map-canvas svg').first();const rect=await svg.boundingBox();const old=await svg.getAttribute('viewBox');await p.mouse.move(rect.x+40,rect.y+40);await p.mouse.down();await p.mouse.move(rect.x+90,rect.y+70);await p.mouse.up();if(old===await svg.getAttribute('viewBox'))throw Error('drag');
 await p.locator('.map-planner:visible').getByRole('button',{name:'全图',exact:true}).click();await p.locator('.map-planner:visible .map-location').first().locator('circle').last().click();await p.getByRole('button',{name:'设为起点',exact:true}).waitFor();await p.getByRole('button',{name:'取消',exact:true}).click();await p.locator('.map-planner:visible .map-location').first().focus();await p.keyboard.press('Enter');await p.getByRole('button',{name:'设为起点',exact:true}).waitFor();

 if(errors.length)throw Error(errors.join('\n'));console.log('PASS: route API, polyline, fit/zoom, swap clears route, desktop/tablet/mobile, chat followup, saved map answer, expand transfers endpoints');
}finally{await b.close()}

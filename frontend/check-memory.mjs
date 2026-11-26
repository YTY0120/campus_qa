// Uses a real FastAPI/SQLite test server with model and retrieval substitutes.
import { chromium } from '/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import fs from 'node:fs/promises';
const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror', e=>errors.push(e.message));
const calls=[];let failOnce=false;
await page.route('**/api/**',async route=>{
  const request=route.request();
  if(/\/api\/chat(?:\/stream)?$/.test(request.url())){calls.push(request.postDataJSON());if(failOnce){failOnce=false;return route.fulfill({status:504,json:{detail:{message:'测试超时，请重新尝试。'}}});}}
  const response=await route.fetch({url:request.url().replace('http://127.0.0.1:4174','http://127.0.0.1:8001')});await route.fulfill({response});
});
await page.goto('http://127.0.0.1:4174');
async function send(q){await page.locator('#question').fill(q);await page.getByRole('button',{name:'发送问题',exact:true}).click();await page.locator('.loading-answer').waitFor({state:'hidden'});}
await send('饭卡丢了怎么办？');await send('那找回来呢？');
if(calls[0].conversation_id!==calls[1].conversation_id)throw Error('session mismatch');
await page.locator('.retrieval-trace>summary').last().click();await page.getByText('结合最近 1 轮对话，本次检索：',{exact:true}).waitFor();
await page.waitForFunction(()=>document.getAnimations().every(a=>a.playState==='finished'));await page.evaluate(()=>window.scrollTo(0,0));
await page.screenshot({path:'.impeccable/review/memory-desktop.png',fullPage:true});
await page.reload();await page.locator('.message.assistant').nth(1).waitFor();
if(await page.locator('.message').count()!==4)throw Error('restore');
await page.getByRole('button',{name:'发起新咨询',exact:true}).click();await send('充值怎么弄？');
if(calls[2].conversation_id===calls[1].conversation_id)throw Error('new session not isolated');
await page.getByRole('button',{name:'饭卡丢了怎么办？',exact:true}).click();
if(await page.locator('.message').count()!==4)throw Error('switch session');
failOnce=true;await send('还能继续用吗？');await page.getByRole('button',{name:'重新尝试',exact:true}).waitFor();
await page.getByRole('button',{name:'重新尝试',exact:true}).click();await page.locator('.loading-answer').waitFor({state:'hidden'});
if(calls.at(-1).request_id!==calls.at(-2).request_id)throw Error('retry id mismatch');
await page.reload();await page.locator('.message.assistant').nth(2).waitFor();
if(await page.locator('.message').count()!==6)throw Error('retry persistence');
await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>getComputedStyle(document.querySelector('.sidebar')).visibility==='hidden');
await page.getByRole('button',{name:'打开导航',exact:true}).click();await page.getByRole('button',{name:'删除咨询：饭卡丢了怎么办？',exact:true}).click();
await page.getByRole('button',{name:'确认删除',exact:true}).click();await page.getByRole('button',{name:'关闭咨询导航',exact:true}).click();
await page.waitForFunction(()=>getComputedStyle(document.querySelector('.sidebar')).visibility==='hidden');
if(await page.locator('.message').count()!==0)throw Error('delete current session');
await page.getByRole('button',{name:'打开导航',exact:true}).click();await page.getByRole('button',{name:'充值怎么弄？',exact:true}).click();
await page.waitForFunction(()=>getComputedStyle(document.querySelector('.sidebar')).visibility==='hidden');
if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('mobile overflow');
await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'.impeccable/review/memory-mobile.png',fullPage:true});
if(errors.length)throw Error(errors.join('\n'));
await fs.writeFile('.impeccable/review/memory-check.json',JSON.stringify({passed:true,model:'test substitute',database:'temporary real SQLite',checks:['followup rewritten before retrieval','refresh restores messages','new session isolated','history switching','retry keeps request ID','delete current consultation','mobile no overflow']},null,2));
await browser.close();console.log('Memory UI checks passed');

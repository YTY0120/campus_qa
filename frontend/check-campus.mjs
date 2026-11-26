// Real temporary FastAPI/SQLite, substitute model/retrieval; no paid API calls.
import {chromium} from '/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import fs from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/api/**',async r=>{const res=await r.fetch({url:r.request().url().replace('http://127.0.0.1:4174','http://127.0.0.1:8001')});await r.fulfill({response:res});});
await page.goto('http://127.0.0.1:4174');
async function send(q){await page.locator('#question').fill(q);await page.getByRole('button',{name:'发送问题',exact:true}).click();await page.locator('.loading-answer').waitFor({state:'hidden'});}
await send('饭卡刷不了，应该联系哪个IT电话？');
if(!(await page.locator('.message.assistant').last().innerText()).includes('010-80688068'))throw Error('first campus');
await send('中关村呢');
if(await page.getByLabel('所在校区',{exact:true}).inputValue()!=='中关村校区')throw Error('selector not synchronized');
const answer=await page.locator('.message.assistant').last().innerText();
if(!answer.includes('010-62516251')||answer.includes('010-80688068'))throw Error('wrong campus answer');
if(await page.locator('.message.user .message-campus').last().innerText()!=='中关村校区')throw Error('message label');
await page.locator('.retrieval-trace>summary').last().click();await page.locator('.trace-query').last().waitFor();if(!(await page.locator('.trace-query').last().innerText()).includes('中关村校区饭卡刷不了，应该联系哪个IT电话？'))throw Error('rewritten query lost topic');
await page.waitForFunction(()=>document.getAnimations().every(a=>a.playState==='finished'));await page.evaluate(()=>scrollTo(0,0));
await page.screenshot({path:'.impeccable/review/campus-followup.png',fullPage:true});
await page.reload();await page.locator('.message.assistant').nth(1).waitFor();
if(await page.getByLabel('所在校区',{exact:true}).inputValue()!=='中关村校区')throw Error('restored campus');
await send('那通州呢');
if(!(await page.locator('.message.assistant').last().innerText()).includes('010-80688068'))throw Error('switch back');
if(await page.getByLabel('所在校区',{exact:true}).inputValue()!=='通州校区')throw Error('switch back selector');
if(errors.length)throw Error(errors.join('\n'));
await fs.writeFile('.impeccable/review/campus-check.json',JSON.stringify({passed:true,model:'substitute',checks:['explicit campus overrides selector','phone from target campus','selector and message scope synchronized','trace preserves topic','reload restores scope','switch back preserves topic']},null,2));
await browser.close();console.log('Cross-campus browser checks passed');

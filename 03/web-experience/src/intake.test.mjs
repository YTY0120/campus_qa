import assert from 'node:assert/strict'
import {csvText, importPlan, templateCSV} from './intake.js'
const example=templateCSV(true)
const sample=importPlan(example,[])
assert.equal(sample.valid.length,2);assert.equal(sample.valid[1].rating,4)
const repeated=importPlan(example+'\r\n'+example.split('\r\n')[1],[sample.valid[1]])
assert.equal(repeated.duplicates,2);assert.equal(repeated.valid.length,1)
const header=templateCSV(false), base=['K01','通州校区','校园服务中心','校园卡','校园卡服务','咨询','窗口登记','已办结','2024-02-29','一段"带引号"且包含,逗号\n并且跨行的描述','4']
const plan=(update,index)=>{const row=[...base];row[index]=update;return importPlan(header+'\r\n'+csvText([row]).slice(1),[])}
assert.equal(plan('2026-02-30T09:00:00+08:00',8).valid.length,0)
assert.equal(plan('2026-02-29',8).issues.length,1)
assert.equal(plan('2024-02-29T09:00:00+08:00',8).valid[0].createdAt,'2024-02-29T01:00:00.000Z')
assert.equal(plan('2026-03-01T09:00:00',8).valid.length,0)
assert.equal(plan('2026-03-01T24:00:00Z',8).valid.length,0)
assert.equal(plan('2024-02-29',8).valid[0].createdAt,'2024-02-28T16:00:00.000Z')
assert.equal(plan(base[9],9).valid[0].description,base[9])
assert.equal(plan('待受理',7).issues.length,1);assert.equal(plan('99',10).issues.length,1)
assert.throws(()=>importPlan(header+'\r\n"oops',[]));assert.throws(()=>importPlan('bad-header',[]))
assert.throws(()=>importPlan(example+'\r\n'+Array(1001).fill(example.split('\r\n')[1]).join('\r\n'),[]))
assert.ok(csvText([['@bad','=bad','   -bad']]).includes("'@bad"));console.log('PASS: CSV shape, 1000-row bound, duplicate IDs, escaped multiline text, state/rating, invalid dates with and without zones, local midnight, spreadsheet-safe strings')

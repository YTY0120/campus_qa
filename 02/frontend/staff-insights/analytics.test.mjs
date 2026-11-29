import assert from 'node:assert/strict'
import { assignments,bucket,calendarDay,csv,emptyFilter,managementBrief,selectRows,stats,trend,uniqueTickets } from './analytics.js'
import { makeDocx } from './briefDocx.js'
import { writeFile } from 'node:fs/promises'
const one={id:'1',campus:'通州校区',category:'照明',description:'公共走廊照明灯管不亮',location:'西侧',state:'closed',createdAt:'2026-09-13T19:00:00Z',updatedAt:'2026-10-02',rating:4,history:[{action:'assign'},{action:'reassign'}],assignedAt:'2026-09-15'}
const two={id:'2',campus:'中关村校区',category:'多媒体',description:'教室投影灯不亮',state:'closed',createdAt:'2026-11-02T10:00:00+08:00',rating:null,source:'学生端',assignedAt:'2026-11-03'}
const three={id:'3',campus:'通州校区',state:'submitted',category:'其他',description:'—',rating:5}
const arr=uniqueTickets([{...one,state:'processing',updatedAt:'2026-09-14'},one,two,three])
assert.equal(arr.length,3);assert.equal(arr[0].state,'closed');assert.equal(calendarDay(one.createdAt),'2026-09-14')
assert.equal(bucket('2026-09-13','week'),'2026-09-07')
assert.equal(assignments(one),2); assert.equal(assignments(two),1)
assert.deepEqual(stats(arr),{total:3,closed:2,pending:1,dispatches:3,rated:1,unrated:1,avg:'4.0'})
const filter={...emptyFilter(),from:'2026-09-01',to:'2026-11-30', include:'灯',exclude:'投影'}
assert.deepEqual(selectRows(arr,filter).map(t=>t.id),['1'])
assert.deepEqual(selectRows(arr,{...emptyFilter(),include:'照明,灯管',match:'all'}).map(t=>t.id),['1'])
assert.deepEqual(selectRows(arr,{...emptyFilter(),source:'未记录'}).map(t=>t.id),['1','3'])
assert.deepEqual(trend(arr,'month').map(r=>r.n),[1,0,1]);assert.deepEqual(trend([],'month'),[])
assert.equal(stats([]).avg,null);assert.ok(csv([{...one,id:'=SUM(1)'}]).startsWith('\ufeff'));assert.ok(csv([{...one,id:'=1'}]).includes("'=1"))
const brief=managementBrief(arr,'全部条件','month')
const bytes=new Uint8Array(await makeDocx(brief).arrayBuffer());assert.equal(new DataView(bytes.buffer).getUint32(0,true),0x04034b50)
if(process.argv[2])await writeFile(process.argv[2],bytes)
console.log('PASS: unique submissions, dispatch actions, rating denominator, cross-midnight dates, topic selection, empty buckets, safe CSV and DOCX')

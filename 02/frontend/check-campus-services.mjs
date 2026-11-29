// Node 22.18+ can run this small, offline check directly, without Vue or a live server.
import assert from 'node:assert/strict'
import { dutySlot, inCampusPlace } from './src/serviceDetails.ts'
assert.equal(dutySlot('09:00','17:00','08:59'),'尚未开始')
assert.equal(dutySlot('09:00','17:00','09:00'),'在当班时段内')
assert.equal(dutySlot('09:00','17:00','16:59'),'在当班时段内')
assert.equal(dutySlot('09:00','17:00','17:00'),'当班时段已结束')
assert.equal(dutySlot('09:00','17:00',''),null)
assert.ok(inCampusPlace('通州校区','公学1楼302教室','通州校区',['公学一楼','公学1楼']))
assert.equal(inCampusPlace('通州校区','公学10楼302','通州校区',['公学1楼']),false)
assert.equal(inCampusPlace('通州校区','公学十一楼302','通州校区',['公学十']),false)
assert.equal(inCampusPlace('中关村校区','综合服务中心大厅','通州校区',['综合服务中心']),false)
console.log('PASS: shift interval boundaries and campus-scoped place aliases')

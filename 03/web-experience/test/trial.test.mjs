import test from 'node:test'
import assert from 'node:assert/strict'
import {handleTrial} from '../worker/trial.mjs'
import {fixtureDb} from './trial-d1-fixture.mjs'
test('rooms, student isolation, versions, transitions, ratings, retention and bounds',async()=>{
 const {conn,env}=fixtureDb()
 const base='https://example.test/api/trial/'
 const get=async(path,key,participant,body,extra={})=>{
   const headers={Accept:'application/json',...(key?{Authorization:'Bearer '+key}:{}),...(participant?{'X-Trial-Participant':participant}:{}),...extra}
   if(body)headers['Content-Type']='application/json'
   const res=await handleTrial(new Request(base+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined}),env)
   return [res.status,await res.json()]
 }
 const [s,{room,staffKey,studentKey}]=await get('rooms',null,null,{})
 assert.equal(s,201)
 const root='rooms/'+room, coll=root+'/tickets'
 const deviceA='a'.repeat(64),deviceB='b'.repeat(64)
 const submission={campus:'通州校区',type:'报修',category:'教室设备',location:'虚构教学楼甲',description:'虚构教学楼灯具报修演示',key:'c'.repeat(32)}
 const [made,t]=await get(coll,studentKey,deviceA,submission)
 assert.equal(made,201);assert.ok(t.id);assert.equal(t.rev,1)
 assert.equal((await get(coll,studentKey,deviceA,submission))[1].id,t.id)
 assert.equal((await get(root,studentKey,deviceA))[1].tickets.length,1)
 assert.equal((await get(root,studentKey,deviceB))[1].tickets.length,0)
 assert.equal((await get(root,staffKey))[1].tickets.length,1)
 assert.equal((await get(root,studentKey))[0],403)
 const one=coll+'/'+t.id
 assert.equal((await get(one,studentKey,deviceB,{rev:1,action:'close'}))[0],404)
 assert.equal((await get(one,studentKey,deviceA,{rev:1,action:'accept'}))[0],403)
 assert.equal((await get(one,staffKey,null,{rev:1,action:'resolve',text:'故障已修复'}))[0],409)
 const racing=await Promise.all([get(one,staffKey,null,{rev:1,action:'accept'}),get(one,staffKey,null,{rev:1,action:'accept'})])
 assert.deepEqual(racing.map(x=>x[0]).sort(),[200,409])
 const act=(rev,action,who,text,score)=>get(one,who==='staff'?staffKey:studentKey,who==='staff'?'':deviceA,{rev,action,text,score})
 assert.equal((await act(2,'assign','staff','演示值班岗'))[0],200)
 assert.equal((await act(3,'resolve','staff','已检查灯具'))[1].state,'resolved')
 assert.equal((await act(4,'return','student','仍需调整角度'))[0],200)
 assert.equal((await act(5,'resolve','staff','已更换灯具并调整角度'))[0],200)
 assert.equal((await act(6,'close','student'))[0],200)
 assert.equal((await act(7,'rate','student','',6))[0],400)
 const [rc,done]=await act(7,'rate','student','',4)
 assert.equal(rc,200);assert.equal(done.rating,4);assert.equal(done.history.length,8)
 assert.equal((await act(8,'rate','student','',5))[0],409)
 assert.equal((await get(coll,studentKey,deviceA,{...submission,description:'x'.repeat(9000)}))[0],413)
 assert.equal((await get('rooms',null,null,{}, {Origin:'https://other.test'}))[0],403)
 assert.ok(!JSON.stringify(conn.prepare('SELECT * FROM trial_rooms').get()).includes(staffKey))
 const row=conn.prepare('SELECT * FROM trial_tickets').get();assert.notEqual(row.owner,deviceA)
 conn.prepare('UPDATE trial_rooms SET expires=0 WHERE id=?').run(room)
 assert.equal((await get(root,staffKey))[0],404)
 await get('rooms',null,null,{})
 assert.equal(conn.prepare('SELECT count(*) AS n FROM trial_tickets').get().n,0)
 conn.close()
})

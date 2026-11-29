const campuses = new Set(['通州校区','中关村校区','苏州校区'])
const types = new Set(['报修','咨询','建议','投诉','表扬'])
const departments = {设施维修:'维修服务',教室设备:'维修服务',网络服务:'维修服务',校园卡:'校园卡服务',餐饮服务:'综合服务',环境秩序:'综合服务',其他事项:'综合服务'}
const ttl = 72*3600000
const hex = buffer => Array.from(new Uint8Array(buffer),x=>x.toString(16).padStart(2,'0')).join('')
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)))
const hash = async s => hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))
const pack = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}})
class ApiError extends Error {constructor(status,msg){super(msg);this.status=status}}
function fail(code,text){throw new ApiError(code,text)}
function value(s,min,max,label){if(typeof s!=='string' || s.trim().length<min || s.trim().length>max)fail(400,'请检查'+label+'的内容或长度。');return s.trim()}
async function readInput(request){
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))fail(415,'请使用 JSON 提交。')
 if(Number(request.headers.get('content-length')||0)>8192)fail(413,'提交内容过长。')
 const reader=request.body?.getReader()
 if(!reader) fail(400,'请求内容为空。')
 const decoder=new TextDecoder();let string='',length=0
 for(;;){
   const part=await reader.read();if(part.done)break
   length+=part.value.byteLength
   if(length>8192){await reader.cancel();fail(413,'提交内容过长。')}
   string+=decoder.decode(part.value,{stream:true})
 }
 let obj
 try{obj=JSON.parse(string+decoder.decode())}catch{fail(400,'请求格式有误。')}
 if(!obj || typeof obj!=='object' || Array.isArray(obj))fail(400,'请求格式有误。')
 return obj
}
async function beginRoom(db,request){
 const now=Date.now(),slot=Math.floor(now/3600000)
 const creatorKey=await hash('trial:'+slot+':'+(request.headers.get('CF-Connecting-IP')||'shared'))
 await db.batch([db.prepare('DELETE FROM trial_rooms WHERE expires <= ?').bind(now),db.prepare('DELETE FROM trial_limits WHERE until <= ?').bind(now)])
 const limit=await db.prepare('INSERT INTO trial_limits(id,n,until) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=n+1 WHERE n<18 RETURNING n').bind(creatorKey,(slot+1)*3600000).first()
 if(!limit)fail(429,'该网络本小时创建的小组较多，请使用已有小组或稍后再试。')
 const room=random(12),staffKey=random(32),studentKey=await hash('student-invite:'+staffKey)
 const [sh,fh]=await Promise.all([hash(studentKey),hash(staffKey)])
 const insert=await db.prepare('INSERT INTO trial_rooms(id,student_hash,staff_hash,created,expires) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM trial_rooms WHERE expires>?)<500').bind(room,sh,fh,now,now+ttl,now).run()
 if(insert.meta.changes!==1)fail(429,'当前演示小组已满，请稍后重试。')
 return pack({room,studentKey,staffKey,expiresAt:new Date(now+ttl).toISOString()},201)
}
async function access(db,id,req){
 const credential=(req.headers.get('Authorization')||'').replace(/^Bearer /,'')
 if(!/^[a-f0-9]{64}$/.test(credential))fail(403,'邀请链接无效或已失效。')
 const room=await db.prepare('SELECT student_hash,staff_hash,expires FROM trial_rooms WHERE id=? AND expires>?').bind(id,Date.now()).first()
 if(!room)fail(404,'小组已过期或不存在。')
 const digest=await hash(credential)
 if(digest===room.staff_hash)return {staff:true,owner:null,expiresAt:new Date(room.expires).toISOString()}
 const participant=req.headers.get('X-Trial-Participant')||''
 if(digest!==room.student_hash || !/^[a-f0-9]{64}$/.test(participant))fail(403,'邀请或设备凭证无效。')
 return {staff:false,owner:await hash(id+':'+participant),expiresAt:new Date(room.expires).toISOString()}
}
const serialize = row=>Object.assign(JSON.parse(row.data),{rev:row.rev})
async function listing(db,room,session){
 const stmt=session.staff?db.prepare('SELECT data,rev FROM trial_tickets WHERE room=? ORDER BY rowid DESC').bind(room):db.prepare('SELECT data,rev FROM trial_tickets WHERE room=? AND owner=? ORDER BY rowid DESC').bind(room,session.owner)
 const results=(await stmt.all()).results
 return pack({role:session.staff?'staff':'student',expiresAt:session.expiresAt,tickets:results.map(serialize)})
}
async function submit(db,room,session,body){
 if(session.staff)fail(403,'请使用学生入口提交诉求。')
 const campus=value(body.campus,2,12,'校区'),category=value(body.category,2,20,'事项类别'),type=value(body.type,2,8,'诉求类型')
 if(!campuses.has(campus)||!Object.hasOwn(departments,category)||!types.has(type))fail(400,'请选择有效的校区、事项类别及诉求类型。')
 const location=value(body.location,2,80,'演示地点'),description=value(body.description,5,800,'诉求描述')
 if(!/^[a-f0-9]{32}$/.test(body.key||''))fail(400,'提交编号有误，请刷新重试。')
 const id='LX-'+(await hash(room+session.owner+body.key)).slice(0,18).toUpperCase()
 const at=new Date().toISOString()
 const t={id,campus,category,type,location,description,department:departments[category],source:'联机试办',state:'submitted',assignee:'',result:'',rating:null,createdAt:at,updatedAt:at,history:[{at,action:'submit',label:'学生提交诉求'}]}
 const m=await db.prepare('INSERT INTO trial_tickets(id,room,owner,rev,data) SELECT ?,?,?,1,? WHERE (SELECT COUNT(*) FROM trial_tickets WHERE room=?)<60 ON CONFLICT(id) DO NOTHING').bind(id,room,session.owner,JSON.stringify(t),room).run()
 if(m.meta.changes===1)return pack({...t,rev:1},201)
 const duplicate=await db.prepare('SELECT data,rev FROM trial_tickets WHERE id=? AND room=? AND owner=?').bind(id,room,session.owner).first()
 if(duplicate)return pack(serialize(duplicate))
 fail(429,'小组的 60 张演示工单已满。')
}
async function update(db,room,session,id,body){
 if(!Number.isSafeInteger(body.rev) || body.rev<1)fail(400,'缺少工单版本。')
 const row=await (session.staff?db.prepare('SELECT rev,data FROM trial_tickets WHERE id=? AND room=?').bind(id,room):db.prepare('SELECT rev,data FROM trial_tickets WHERE id=? AND room=? AND owner=?').bind(id,room,session.owner)).first()
 if(!row)fail(404,'此工单不可用。')
 if(row.rev!==body.rev)fail(409,'记录已被更新，已重新读取，请核对后再操作。')
 const t=JSON.parse(row.data),at=new Date().toISOString(),action=body.action
 const actions={accept:[true,'submitted','accepted'],assign:[true,'accepted','processing'],resolve:[true,'processing','resolved'],close:[false,'resolved','closed'],return:[false,'resolved','processing'],rate:[false,'closed','closed']}
 if(typeof action!=='string'||!Object.hasOwn(actions,action))fail(400,'未知操作。')
 const [staff,before,after]=actions[action]
 if(staff!==session.staff)fail(403,'当前身份不能执行此操作。')
 if(t.state!==before || (action==='rate' && t.rating))fail(409,'当前状态不支持这项操作，请刷新工单。')
 if(t.history.length>=80)fail(429,'该工单已达到演示操作上限。')
 let label
 switch(action){
  case 'accept':label='工作人员已受理';t.acceptedAt=at;break
  case 'assign':t.assignee=value(body.text,1,30,'处理岗位');label='已分派给'+t.assignee;t.assignedAt=at;break
  case 'resolve':t.result=value(body.text,3,400,'办理结果');label='办理结果：'+t.result;t.resolvedAt=at;break
  case 'return':label='学生反馈仍需处理：'+value(body.text,1,250,'退回说明');break
  case 'close':label='学生已确认解决';t.closedAt=at;break
  case 'rate':if(!Number.isInteger(body.score)||body.score<1||body.score>5)fail(400,'请选择 1 至 5 星。');t.rating=body.score;label='学生评价：'+body.score+' 星';break
 }
 t.state=after;t.updatedAt=at;t.history.push({at,action,label})
 const write=await db.prepare('UPDATE trial_tickets SET data=?,rev=rev+1 WHERE id=? AND room=? AND rev=?').bind(JSON.stringify(t),id,room,row.rev).run()
 if(write.meta.changes!==1)fail(409,'记录已被更新，已重新读取，请核对后再操作。')
 return pack({...t,rev:row.rev+1})
}
export async function handleTrial(request,env){
 try{
  const u=new URL(request.url),db=env?.DB
  if(!db)fail(503,'当前站点未启用联机试办服务。')
  if(request.method==='POST'){
   const origin=request.headers.get('origin')
   if(origin && origin!==u.origin)fail(403,'请求来源无效。')
  }
  if(u.pathname==='/api/trial/status' && request.method==='GET'){
   await db.prepare('SELECT id FROM trial_rooms LIMIT 1').first()
   return pack({available:true})
  }
  if(u.pathname==='/api/trial/rooms' && request.method==='POST'){await readInput(request);return await beginRoom(db,request)}
  const match=/^\/api\/trial\/rooms\/([a-f0-9]{24})(?:\/(tickets)(?:\/(LX-[A-F0-9]{18}))?)?$/.exec(u.pathname)
  if(!match)fail(404,'此接口不存在。')
  const [,room,collection,id]=match,s=await access(db,room,request)
  if(request.method==='GET'&&!collection)return await listing(db,room,s)
  if(request.method==='POST'&&collection){const input=await readInput(request);return id?await update(db,room,s,id,input):await submit(db,room,s,input)}
  fail(405,'此接口不支持当前方法。')
 }catch(error){return pack({error:error instanceof ApiError?error.message:'联机服务暂时不可用，请稍后刷新。'},error instanceof ApiError?error.status:503)}
}

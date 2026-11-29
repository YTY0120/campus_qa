"""Independent course-demo logistics service. Run on 127.0.0.1:8010."""
import hashlib
import hmac
import json
import secrets
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
from uuid import UUID, uuid4
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from logistics import workbench

BASE = Path(__file__).resolve().parent
DEFAULT_DB = BASE / 'data' / 'logistics.sqlite'
CAMPUS = Literal['通州校区', '中关村校区', '苏州校区']
STATES = {'submitted':'待受理','accepted':'已受理','processing':'处理中','resolved':'待用户确认','closed':'已关闭','cancelled':'已取消'}
DEMO_USERS = [('student01','学生演示账号','student',''), ('student02','第二位学生','student',''),
              ('staff01','维修服务值班员','staff','维修服务'), ('staff02','校园卡服务值班员','staff','校园卡服务')]


def now():
    return datetime.now(timezone.utc).isoformat()


def password_hash(password, salt):
    return hashlib.pbkdf2_hmac('sha256', password.encode(), salt.encode(), 180000).hex()


class Store:
    def __init__(self, path):
        self.path=Path(path); self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.db() as db:
            db.executescript('''
            CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT,role TEXT,department TEXT,salt TEXT,password TEXT);
            CREATE TABLE IF NOT EXISTS user_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id),data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),expires REAL);
            CREATE TABLE IF NOT EXISTS tickets(id TEXT PRIMARY KEY,owner TEXT REFERENCES users(id),campus TEXT,
              category TEXT,department TEXT,location TEXT,description TEXT,state TEXT,assignee TEXT,
              version INTEGER,created_at TEXT,updated_at TEXT,request_id TEXT,payload_hash TEXT,UNIQUE(owner,request_id));
            CREATE TABLE IF NOT EXISTS operation_receipts(actor TEXT,request_id TEXT,ticket_id TEXT,payload_hash TEXT,PRIMARY KEY(actor,request_id));
            CREATE TABLE IF NOT EXISTS attachments(id TEXT PRIMARY KEY,ticket_id TEXT REFERENCES tickets(id),name TEXT,mime TEXT,size INTEGER,digest TEXT,data BLOB,created_at TEXT);
            CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT,ticket_id TEXT REFERENCES tickets(id),
              actor TEXT REFERENCES users(id),action TEXT,old_state TEXT,new_state TEXT,note TEXT,created_at TEXT);
            CREATE TABLE IF NOT EXISTS ratings(ticket_id TEXT PRIMARY KEY REFERENCES tickets(id),score INTEGER NOT NULL,
              comment TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL);
            ''')
            workbench.setup(db)
            for uid,name,role,department in DEMO_USERS:
                if not db.execute('SELECT id FROM users WHERE id=?',(uid,)).fetchone():
                    salt=secrets.token_hex(16)
                    db.execute('INSERT INTO users VALUES(?,?,?,?,?,?)',(uid,name,role,department,salt,password_hash('Demo123!',salt)))
            if 'reporter_json' not in [r[1] for r in db.execute('PRAGMA table_info(tickets)')]:
                db.execute("ALTER TABLE tickets ADD COLUMN reporter_json TEXT NOT NULL DEFAULT '{}'")
            if 'submission_source' not in [r[1] for r in db.execute('PRAGMA table_info(tickets)')]:
                db.execute('ALTER TABLE tickets ADD COLUMN submission_source TEXT')
            profiles = {
                'student01': dict(student_id='2024200101',age=20,grade='2024级',college='信息学院',major='计算机科学与技术',campus='通州校区',dorm_building='学宿1号楼',dorm_room='203室',phone='13800000001',email='student01@example.com'),
                'student02': dict(student_id='2023200102',age=21,grade='2023级',college='商学院',major='工商管理',campus='中关村校区',dorm_building='品园2楼',dorm_room='205室',phone='13800000002',email='student02@example.com')}
            for uid, profile in profiles.items():
                db.execute('INSERT OR IGNORE INTO user_profiles VALUES(?,?)',(uid,json.dumps(profile,ensure_ascii=False)))
        self.path.chmod(0o600)

    @contextmanager
    def db(self, write=False):
        db=sqlite3.connect(self.path, timeout=10); db.row_factory=sqlite3.Row; db.execute('PRAGMA foreign_keys=ON')
        try:
            with db:
                if write: db.execute('BEGIN IMMEDIATE')
                yield db
        finally: db.close()


def public_user(row):
    return {k:row[k] for k in ('id','name','role','department')}


def visible(user, ticket):
    return ticket['owner']==user['id'] if user['role']=='student' else ticket['department']==user['department']


class Input(BaseModel):
    model_config=ConfigDict(str_strip_whitespace=True,extra='forbid')


class Login(Input):
    username: str=Field(min_length=1,max_length=50)
    password: str=Field(min_length=1,max_length=100)


class ProfileUpdate(Input):
    age: int=Field(ge=16,le=100)
    grade: str=Field(min_length=2,max_length=30)
    college: str=Field(min_length=2,max_length=60)
    major: str=Field(min_length=2,max_length=60)
    campus: CAMPUS
    dorm_building: str=Field(default='',max_length=60)
    dorm_room: str=Field(default='',max_length=30)
    phone: str=Field(default='',pattern=r'^$|^1[3-9]\d{9}$')
    email: str=Field(default='',max_length=120,pattern=r'^$|^[^\s@]+@[^\s@]+\.[^\s@]+$')


class CreateTicket(Input):
    campus: CAMPUS
    category: Literal['设施报修','校园卡咨询']='设施报修'
    location: str=Field(min_length=2,max_length=120)
    description: str=Field(min_length=5,max_length=2000)
    request_id: UUID
    confirmed: Literal[True]
    source: Literal['后勤工单表单', '校园助手对话', '校园助手表单'] | None = None


class Rating(Input):
    score: int=Field(ge=1,le=5)
    comment: str=Field(default='',max_length=300)


class Transition(Input):
    request_id: UUID | None = None
    action: Literal['accept','start','resolve','close','reopen','cancel']
    version: int=Field(ge=1)
    note: str=Field(default='',max_length=1000)
    assignee: str=Field(default='',max_length=40)
    supplies: list[workbench.Supply] = Field(default_factory=list,max_length=20)
    asset_id: str|None = Field(default=None,max_length=80)
    building: str = Field(default='',max_length=80)


def create_app(db_path=DEFAULT_DB):
    store=Store(db_path)
    app=FastAPI(title='校园后勤工单系统（课程模拟）',version='1.0')
    bearer=HTTPBearer(auto_error=False)

    def profile(uid):
        with store.db() as db:
            row=db.execute('SELECT data FROM user_profiles WHERE user_id=?',(uid,)).fetchone()
        return json.loads(row['data']) if row else None

    def user(credentials: HTTPAuthorizationCredentials|None=Depends(bearer)):
        if not credentials: raise HTTPException(401,'请登录演示业务系统。')
        digest=hashlib.sha256(credentials.credentials.encode()).hexdigest()
        with store.db() as db:
            row=db.execute('SELECT u.* FROM sessions s JOIN users u ON s.user_id=u.id WHERE token_hash=? AND expires>?',(digest,time.time())).fetchone()
        if not row: raise HTTPException(401,'登录已失效，请重新登录。')
        return public_user(row) | {'profile':profile(row['id'])}

    def ticket(db,tid,u):
        row=db.execute('SELECT * FROM tickets WHERE id=?',(tid,)).fetchone()
        if not row or not visible(u,row): raise HTTPException(404,'工单不存在或无权查看。')
        data=dict(row); data.pop('payload_hash'); data.pop('request_id')
        data['reporter']=json.loads(data.pop('reporter_json','{}'))
        data['state_label']=STATES[data['state']]
        data['events']=[dict(r) for r in db.execute('''SELECT e.*,u.name AS actor_name FROM events e JOIN users u ON e.actor=u.id WHERE ticket_id=? ORDER BY seq''',(tid,))]
        data['attachments']=[dict(r) for r in db.execute('SELECT id,name,mime,size,created_at FROM attachments WHERE ticket_id=? ORDER BY created_at',(tid,))]
        rating=db.execute('SELECT score,comment,created_at FROM ratings WHERE ticket_id=?',(tid,)).fetchone()
        data['rating']=dict(rating) if rating else None
        data.update(workbench.details(db, tid))
        return data

    app.include_router(workbench.create_workbench_router(store, user, ticket, now))

    @app.get('/api/health')
    def health(): return dict(status='ready',system='校园后勤工单系统',demo=True)

    @app.post('/api/login')
    def login(body:Login):
        with store.db() as db:
            row=db.execute('SELECT * FROM users WHERE id=?',(body.username,)).fetchone()
            if not row or not hmac.compare_digest(row['password'],password_hash(body.password,row['salt'])):
                raise HTTPException(401,'账号或密码不正确。')
            token=secrets.token_urlsafe(32)
            db.execute('INSERT INTO sessions VALUES(?,?,?)',(hashlib.sha256(token.encode()).hexdigest(),row['id'],time.time()+8*3600))
        return dict(token=token,user=public_user(row) | {'profile':profile(row['id'])},demo=True)

    @app.post('/api/logout')
    def logout(u=Depends(user),credentials=Depends(bearer)):
        with store.db() as db: db.execute('DELETE FROM sessions WHERE token_hash=?',(hashlib.sha256(credentials.credentials.encode()).hexdigest(),))
        return dict(logged_out=True)

    @app.get('/api/me')
    def me(u=Depends(user)): return u

    @app.put('/api/profile')
    def update_profile(body:ProfileUpdate,u=Depends(user)):
        if u['role']!='student': raise HTTPException(403,'只有学生账号可以修改个人资料。')
        data=body.model_dump() | {'student_id':u['profile']['student_id']}
        with store.db() as db:
            db.execute('UPDATE user_profiles SET data=? WHERE user_id=?',(json.dumps(data,ensure_ascii=False),u['id']))
        return u | {'profile':data}

    @app.get('/api/tickets')
    def listing(u=Depends(user)):
        with store.db() as db:
            key='owner' if u['role']=='student' else 'department'
            value=u['id'] if key=='owner' else u['department']
            rows=db.execute(f'SELECT id FROM tickets WHERE {key}=? ORDER BY created_at DESC',(value,)).fetchall()
            return [ticket(db,r['id'],u) for r in rows]

    @app.get('/api/tickets/{tid}')
    def detail(tid:str,u=Depends(user)):
        with store.db() as db: return ticket(db,tid,u)

    @app.post('/api/tickets')
    def create(body:CreateTicket,u=Depends(user)):
        if u['role']!='student': raise HTTPException(403,'请使用师生账号提交。')
        payload=body.model_dump(mode='json',exclude={'request_id','confirmed','source'})
        digest=hashlib.sha256(json.dumps(payload,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
        with store.db(write=True) as db:
            old=db.execute('SELECT * FROM tickets WHERE owner=? AND request_id=?',(u['id'],str(body.request_id))).fetchone()
            if old:
                if old['payload_hash']!=digest: raise HTTPException(409,'该提交标识已使用，请核对后重新确认。')
                return ticket(db,old['id'],u)
            tid='HQ-'+datetime.now(timezone.utc).strftime('%Y%m%d')+'-'+uuid4().hex[:10].upper()
            department='维修服务' if body.category=='设施报修' else '校园卡服务'
            stamp=now()
            db.execute('INSERT INTO tickets(id,owner,campus,category,department,location,description,state,assignee,version,created_at,updated_at,request_id,payload_hash,reporter_json,submission_source) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                (tid,u['id'],body.campus,body.category,department,body.location,body.description,'submitted','',1,stamp,stamp,str(body.request_id),digest,json.dumps({'id':u['id'],'name':u['name'],**(u.get('profile') or {})},ensure_ascii=False),body.source))
            db.execute('INSERT INTO events(ticket_id,actor,action,old_state,new_state,note,created_at) VALUES(?,?,?,?,?,?,?)',
                (tid,u['id'],'create','','submitted','用户已确认提交，进入'+department,stamp))
            return ticket(db,tid,u)

    @app.post('/api/tickets/{tid}/transitions')
    def transition(tid:str,body:Transition,u=Depends(user)):
        with store.db(write=True) as db:
            current=ticket(db,tid,u)
            receipt_body = body.model_dump(mode='json', exclude={'request_id'})
            # Preserve hashes of pre-upgrade transitions, whose models lacked the new optional fields.
            for key in ('supplies', 'asset_id', 'building'):
                if not receipt_body[key]:
                    del receipt_body[key]
            digest=hashlib.sha256(json.dumps(receipt_body,sort_keys=True).encode()).hexdigest()
            if body.request_id:
                receipt=db.execute('SELECT * FROM operation_receipts WHERE actor=? AND request_id=?',(u['id'],str(body.request_id))).fetchone()
                if receipt:
                    if receipt['ticket_id']!=tid or receipt['payload_hash']!=digest:raise HTTPException(409,'操作标识已使用。')
                    return current
            if current['version']!=body.version: raise HTTPException(409,'工单已更新，请刷新详情后再操作。')
            staff={'accept':('submitted','accepted'),'start':('accepted','processing'),'resolve':('processing','resolved')}
            student={'close':('resolved','closed'),'reopen':('resolved','processing')}
            allowed=staff if u['role']=='staff' else student
            if body.action=='cancel' and u['role']=='student' and current['state'] in ('submitted','accepted'):
                target='cancelled'
            elif body.action in allowed and current['state']==allowed[body.action][0]:
                target=allowed[body.action][1]
            else: raise HTTPException(409,'当前角色或工单状态不允许此操作。')
            if body.action=='start' and not body.assignee: raise HTTPException(422,'开始处理前请填写负责人员。')
            if body.action in ('resolve','reopen') and len(body.note)<5: raise HTTPException(422,'请填写至少5字的处理结果或未解决原因。')
            assignee=body.assignee if body.action=='start' else current['assignee']
            stamp=now()
            db.execute('UPDATE tickets SET state=?,assignee=?,version=version+1,updated_at=? WHERE id=?',(target,assignee,stamp,tid))
            note=body.note or {'accept':'工作人员已受理','start':'安排处理人员：'+assignee,'close':'用户确认已解决','cancel':'用户取消工单'}.get(body.action,'')
            event=db.execute('INSERT INTO events(ticket_id,actor,action,old_state,new_state,note,created_at) VALUES(?,?,?,?,?,?,?)',
                (tid,u['id'],body.action,current['state'],target,note,stamp))
            workbench.record_usage(db, event.lastrowid, current, body, stamp)
            if body.request_id:
                db.execute('INSERT INTO operation_receipts VALUES(?,?,?,?)',(u['id'],str(body.request_id),tid,digest))
            return ticket(db,tid,u)

    @app.post('/api/tickets/{tid}/rating')
    def rate(tid:str,body:Rating,u=Depends(user)):
        if u['role']!='student':raise HTTPException(403,'只有提交工单的学生可以评价。')
        with store.db(write=True) as db:
            t=ticket(db,tid,u)
            if t['state']!='closed':raise HTTPException(409,'工单确认解决后才能评价。')
            if t['rating']:raise HTTPException(409,'这张工单已经评价过了。')
            db.execute('INSERT INTO ratings VALUES(?,?,?,?)',(tid,body.score,body.comment,now()))
            return ticket(db,tid,u)

    @app.post('/api/tickets/{tid}/attachments')
    async def upload(tid:str,request:Request,name:str,u=Depends(user)):
        if not name.strip() or len(name)>120 or any(c in name for c in ('/','\\','\r','\n')):raise HTTPException(422,'附件名称不合法。')
        data=bytearray()
        async for chunk in request.stream():
            data.extend(chunk)
            if len(data)>5*1024*1024:raise HTTPException(413,'单个附件不能超过5MB。')
        blob=bytes(data)
        mime='image/png' if blob.startswith(b'\x89PNG\r\n\x1a\n') else 'image/jpeg' if blob.startswith(b'\xff\xd8\xff') else 'application/pdf' if blob.startswith(b'%PDF-') else None
        if not mime:raise HTTPException(415,'只支持PNG、JPEG图片或PDF文件。')
        digest=hashlib.sha256(blob).hexdigest()
        with store.db(write=True) as db:
            t=ticket(db,tid,u)
            if t['state'] in ('closed','cancelled'):raise HTTPException(409,'工单已结束，不能继续上传附件。')
            old=db.execute('SELECT id FROM attachments WHERE ticket_id=? AND digest=? AND name=?',(tid,digest,name)).fetchone()
            if not old:
                if len(t['attachments'])>=8:raise HTTPException(409,'每张工单最多8个附件。')
                db.execute('INSERT INTO attachments VALUES(?,?,?,?,?,?,?,?)',(uuid4().hex,tid,name,mime,len(blob),digest,blob,now()))
            return ticket(db,tid,u)

    @app.get('/api/attachments/{aid}')
    def download(aid:str,u=Depends(user)):
        with store.db() as db:
            row=db.execute('SELECT * FROM attachments WHERE id=?',(aid,)).fetchone()
            if not row:raise HTTPException(404,'附件不存在。')
            ticket(db,row['ticket_id'],u)
            return Response(content=row['data'],media_type=row['mime'],headers={'Content-Disposition':'attachment','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'})

    app.mount('/static',StaticFiles(directory=BASE/'static'),name='static')
    @app.get('/',include_in_schema=False)
    def home(): return FileResponse(BASE/'static/index.html')
    return app


app=create_app()

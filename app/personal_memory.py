"""Account-scoped, editable explicit preferences; no model extraction of private profiles."""
import json
import re
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal

Kind = Literal['spiciness','flavor','diet','reply_style','frequent_place']
LABELS = {'spiciness':'辣度偏好','flavor':'口味偏好','diet':'其他饮食偏好','reply_style':'回答习惯','frequent_place':'常用地点'}
SENSITIVE = re.compile(r'sk-[a-zA-Z0-9]{8,}|密码|密钥|身份证|银行卡|(?:电话|手机)号码|1[3-9]\d{9}|\b\d{15,19}\b|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}',re.I)

def stamp():return datetime.now(timezone.utc).isoformat()

def validate_text(value):
    if SENSITIVE.search(value):raise ValueError('密码、密钥、证件和联系电话不存入聊天记忆；住宿及联系方式请使用个人主页。')
    return value

class MemoryInput(BaseModel):
    model_config=ConfigDict(str_strip_whitespace=True,extra='forbid')
    kind: Kind
    content: str=Field(min_length=2,max_length=160)

class MemorySettings(BaseModel):
    model_config=ConfigDict(extra='forbid')
    enabled: bool

class MemoryStore:
    def __init__(self,path):
        self.path=path
        with self.db() as db:
            db.executescript('''CREATE TABLE IF NOT EXISTS personal_memories(owner TEXT NOT NULL,kind TEXT NOT NULL,content TEXT NOT NULL,source_conversation TEXT,source_question TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(owner,kind));
            CREATE TABLE IF NOT EXISTS memory_settings(owner TEXT PRIMARY KEY,enabled INTEGER NOT NULL DEFAULT 1);''')
    @contextmanager
    def db(self):
        db=sqlite3.connect(self.path,timeout=10);db.row_factory=sqlite3.Row
        try:
            with db:yield db
        finally:db.close()
    def enabled(self,owner):
        with self.db() as db:r=db.execute('SELECT enabled FROM memory_settings WHERE owner=?',(owner,)).fetchone()
        return bool(r[0]) if r else True
    def listing(self,owner):
        with self.db() as db:rows=db.execute('SELECT kind,content,source_conversation,source_question,updated_at FROM personal_memories WHERE owner=? ORDER BY updated_at DESC',(owner,)).fetchall()
        return [dict(r)|{'label':LABELS[r['kind']]} for r in rows]
    def set_enabled(self,owner,enabled):
        with self.db() as db:db.execute('INSERT INTO memory_settings VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET enabled=excluded.enabled',(owner,int(enabled)))
    def put(self,owner,kind,content,cid=None,question='个人主页手动编辑'):
        validate_text(content)
        with self.db() as db:db.execute('INSERT INTO personal_memories VALUES(?,?,?,?,?,?) ON CONFLICT(owner,kind) DO UPDATE SET content=excluded.content,source_conversation=excluded.source_conversation,source_question=excluded.source_question,updated_at=excluded.updated_at',(owner,kind,content,cid,question[:240],stamp()))
    def delete(self,owner,kind=None):
        with self.db() as db:
            if kind:db.execute('DELETE FROM personal_memories WHERE owner=? AND kind=?',(owner,kind))
            else:db.execute('DELETE FROM personal_memories WHERE owner=?',(owner,))
    def topics(self,owner,cid,campus,question):
        """Recent questions only, never prior answers or another user's records."""
        with self.db() as db:
            rows=db.execute('''SELECT t.question,t.response,t.campus,c.id AS conversation_id,t.created_at FROM turns t JOIN conversations c ON c.id=t.conversation_id WHERE c.owner=? AND c.id!=? AND t.campus=? ORDER BY t.seq DESC LIMIT 40''',(owner,cid or '',campus)).fetchall()
        candidates=[]
        for row in rows:
            response=json.loads(row['response'])
            if response.get('action') in ('repair','map','memory') or SENSITIVE.search(row['question']) or extract_preferences(row['question']):continue
            # User preferences are not recovered from old messages after deletion.
            if re.search(r'记住|偏好|口味|喜欢|不吃|常用地点|习惯',row['question']):continue
            candidates.append(dict(question=row['question'],campus=row['campus'],conversation_id=row['conversation_id'],created_at=row['created_at']))
        if not candidates:return []
        # Prefer matching business subject. No global vector collection of private chats.
        groups=['饭卡|校园卡|挂失|补卡|充值|解挂','食堂|早餐|餐饮|夜宵','工单|报修','图书馆|座位']
        active=next((g for g in groups if re.search(g,question)),None)
        if active:
            candidates=[r for r in candidates if re.search(active,r['question'])]
        return candidates[:1]

def extract_preferences(question):
    if SENSITIVE.search(question) or re.search(r'如果|假如|比如|例如|他说|她说|同学说|室友|朋友|不要记|别记|忘记|不代表我|[“”「」\"]',question):return []
    first=re.split('[，,。；;]',question)[0].strip()
    # Strip an explicit save request, never arbitrary instructions or questions.
    first=re.sub(r'^(?:请)?(?:帮我)?(?:记住|记一下|记得)[：:、\s]*','',first)
    if not first or first in ('请记住','记住','帮我记住','记一下'):
        parts=re.split('[，,：:]',question,maxsplit=1);first=parts[-1].strip('。！! ')
    first=first.strip('。！! ')
    patterns=[
        ('spiciness',r'我(?:平时|一直|以后|现在)?(?:不吃辣|不能吃辣|不喜欢吃辣|不喜欢辣的|喜欢不辣的)','不吃辣'),
        ('spiciness',r'我(?:现在|以后|平时)?(?:喜欢吃辣|喜欢辣的|爱吃辣)','喜欢吃辣'),
        ('spiciness',r'我(?:平时)?(?:喜欢微辣|只吃微辣|喜欢少辣)','偏好微辣'),
        ('spiciness',r'我(?:现在|以后|平时)?能吃辣','能吃辣'),
        ('flavor',r'我(?:平时)?(?:喜欢清淡|口味清淡|喜欢清淡的饭菜|喜欢清淡的)','喜欢清淡口味'),
        ('diet',r'我(?:平时|一直)?(?:吃素|是素食者|只吃素食)','偏好素食'),
        ('reply_style',r'(?:我希望|我喜欢|以后请|以后)(?:你)?(?:回答|回复)(?:得)?(?:简短一点|简洁一点|简短些|简洁些)','偏好简洁回答'),
        ('reply_style',r'(?:我希望|我喜欢|以后请|以后)(?:你)?(?:回答|回复)(?:得)?(?:详细一点|详细些|具体一点)','偏好详细回答')]
    for kind,pattern,content in patterns:
        if re.fullmatch(pattern,first):return [{'kind':kind,'content':content}]
    match=re.fullmatch(r'我(?:的)?常用(?:出发点|地点)(?:是|在)[：:]?(.{2,40})',first)
    if match and not re.search(r'\d|宿舍|寝室',match[1]):return [{'kind':'frequent_place','content':match[1]}]
    return []

def relevant(records,question):
    kinds={'reply_style'}
    if re.search(r'食堂|餐|饭|吃|早餐|夜宵|辣|口味',question):kinds.update(('spiciness','flavor','diet'))
    if re.search(r'地点|位置|出发|路线|怎么走|怎么去|导航',question):kinds.add('frequent_place')
    return [r for r in records if r['kind'] in kinds]

def recall_request(question):
    return bool(re.search(r'(?:还)?记得我(?:吗|什么|哪些|的(?:偏好|习惯|口味|常用|饮食))|我的.*(?:偏好|习惯|口味|常用地点|出发点)|我(?:之前|上次)说.*(?:偏好|习惯|口味|吃辣)|我(?:吃不吃辣|喜欢吃什么)|我不吃什么',question))

def reference_request(question):
    return bool(re.search(r'上次|之前|接着|那个问题|它|挂失后|找回.*呢|那.*呢|补办.*呢',question))

def create_memory_router():
    router=APIRouter(prefix='/api/memories',tags=['跨对话记忆'])
    def uid(request):
        user=getattr(request.state,'user',None)
        if not user:raise HTTPException(401,detail={'message':'请先登录后管理记忆。'})
        return user['id']
    @router.get('')
    def listing(request:Request):
        owner=uid(request);store=request.app.state.memories
        return dict(enabled=store.enabled(owner),items=store.listing(owner))
    @router.put('/settings')
    def settings(body:MemorySettings,request:Request):
        request.app.state.memories.set_enabled(uid(request),body.enabled)
        return listing(request)
    @router.put('')
    def save(body:MemoryInput,request:Request):
        try:request.app.state.memories.put(uid(request),body.kind,body.content)
        except ValueError as e:raise HTTPException(422,detail={'message':str(e)}) from None
        return listing(request)
    @router.delete('')
    def clear(request:Request):request.app.state.memories.delete(uid(request));return listing(request)
    @router.delete('/{kind}')
    def remove(kind:Kind,request:Request):request.app.state.memories.delete(uid(request),kind);return listing(request)
    return router


def preference_only(question):
    text=re.sub(r'^(?:请)?(?:帮我)?(?:记住|记一下|记得)[，,：:、\s]*','',question).strip('。！! ')
    return bool(extract_preferences(text)) and not re.search(r'[，,。；;？?]',text)

"""Campus operations in the course simulator. All room timetables and duty data are illustrative."""
import json
import re
import sqlite3
from contextlib import contextmanager
from functools import lru_cache
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator

Campus = Literal['通州校区', '中关村校区', '苏州校区']
Kind = Literal['供水', '供电', '网络', '设施', '校园卡']
CAMPUSES = ('通州校区', '中关村校区', '苏州校区')
CHINA = timezone(timedelta(hours=8))
NOTICE = '课程模拟服务。教室结果依据演示课表和开放节次，未核验现场占用；通报和值班信息来自本机演示后勤台。'
PERIODS = 12
ROOMS = [
    ('通州校区', '公学一楼', '101', 42, 1, 10), ('通州校区', '公学一楼', '103', 60, 1, 12),
    ('通州校区', '公学一楼', '205', 36, 3, 10), ('通州校区', '公学一楼', '302', 80, 1, 12),
    ('中关村校区', '教学二楼', '201', 48, 1, 10), ('中关村校区', '教学二楼', '203', 72, 1, 12),
    ('中关村校区', '教学二楼', '305', 36, 3, 10), ('中关村校区', '教学二楼', '401', 96, 1, 12),
]
KEYWORDS = {'供水': ('停水', '没水', '没有水', '断水', '供水'), '供电': ('停电', '断电', '没电', '供电'),
            '网络': ('断网', '网络中断', '校园网故障', '校园网连不上'), '校园卡': ('校园卡系统故障', '校园卡系统异常'),
            '设施': ('电梯停运', '设施停用')}


def now():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')


def local_today():
    return datetime.now(CHINA).date()


class Input(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)


class IncidentInput(Input):
    campus: Campus
    area: str = Field(min_length=2, max_length=80)
    kind: Kind
    title: str = Field(min_length=3, max_length=100)
    detail: str = Field(min_length=5, max_length=800)


class DutyInput(Input):
    campus: Campus
    day: date
    role: str = Field(min_length=2, max_length=60)
    location: str = Field(min_length=2, max_length=90)
    channel: str = Field(min_length=2, max_length=100)
    tasks: str = Field(min_length=2, max_length=180)
    start: str = Field(pattern=r'^(?:[01]\d|2[0-3]):[0-5]\d$')
    end: str = Field(pattern=r'^(?:[01]\d|2[0-3]):[0-5]\d$')

    @model_validator(mode='after')
    def time_order(self):
        if self.end <= self.start:
            raise ValueError('结束时间须晚于开始时间。')
        return self


class Revision(Input):
    version: int = Field(ge=1)


class IncidentEdit(IncidentInput, Revision):
    pass


class DutyEdit(DutyInput, Revision):
    pass


class ServiceConflict(Exception):
    pass


class CampusServiceStore:
    def __init__(self, path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.db() as db:
            db.executescript("""
            CREATE TABLE IF NOT EXISTS services_meta(key TEXT PRIMARY KEY);
            CREATE TABLE IF NOT EXISTS incidents (
              id TEXT PRIMARY KEY, campus TEXT, area TEXT, kind TEXT, title TEXT, detail TEXT,
              department TEXT, status TEXT, created_at TEXT, updated_at TEXT, version INTEGER);
            CREATE INDEX IF NOT EXISTS incidents_campus ON incidents(campus,status);
            CREATE TABLE IF NOT EXISTS incident_watches (
              owner TEXT NOT NULL,incident_id TEXT NOT NULL REFERENCES incidents(id),
              PRIMARY KEY(owner,incident_id));
            CREATE TABLE IF NOT EXISTS duties (
              id TEXT PRIMARY KEY, campus TEXT, day TEXT, role TEXT, location TEXT, channel TEXT,
              tasks TEXT, start TEXT, end TEXT, department TEXT, version INTEGER);
            CREATE INDEX IF NOT EXISTS duties_day ON duties(day,campus);
            CREATE TABLE IF NOT EXISTS rooms (
              id INTEGER PRIMARY KEY,campus TEXT,building TEXT,label TEXT,seats INTEGER,
              opens INTEGER,closes INTEGER);
            CREATE TABLE IF NOT EXISTS lessons (
              room_id INTEGER REFERENCES rooms(id),weekday INTEGER,period INTEGER,
              PRIMARY KEY(room_id,weekday,period));
            """)
            db.execute('BEGIN IMMEDIATE')
            if not db.execute("SELECT 1 FROM services_meta WHERE key='seed-v1'").fetchone():
                self.seed(db)
                db.execute("INSERT INTO services_meta VALUES ('seed-v1')")

    @contextmanager
    def db(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    def seed(self, db):
        for number, values in enumerate(ROOMS, 1):
            db.execute('INSERT INTO rooms VALUES(?,?,?,?,?,?,?)', (number, *values))
            for weekday in range(1, 8):
                occupied = [(3, 4), (1, 2, 7, 8), (5, 6), (2, 4, 9)][(number + weekday - 2) % 4]
                db.executemany('INSERT INTO lessons VALUES(?,?,?)', [(number, weekday, period) for period in occupied])
        stamp = now()
        db.execute("INSERT INTO incidents VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                   ('example-water', '通州校区', '学宿1号楼', '供水', '学宿1号楼供水检修',
                    '楼内供水压力不稳，演示维修组正在检查管线，恢复时间待确认。', '维修服务', 'active', stamp, stamp, 1))
        start_day = local_today()
        for offset in range(14):
            day = (start_day + timedelta(days=offset)).isoformat()
            for campus, building in [(CAMPUSES[0], '综合服务中心'), (CAMPUSES[1], '综合服务大厅')]:
                for department, role, tasks in [('维修服务', '设施值班岗', '设施故障登记与在办工单查询'),
                                                ('校园卡服务', '校园卡咨询岗', '挂失指引、补办材料及卡务咨询')]:
                    db.execute('INSERT INTO duties VALUES(?,?,?,?,?,?,?,?,?,?,?)',
                               (uuid4().hex, campus, day, role, building + '（演示窗口）', '现场演示服务窗口',
                                tasks, '09:00', '17:00', department, 1))

    def incidents(self, campus=None, department=None):
        with self.db() as db:
            return [dict(r) for r in db.execute(
                """SELECT * FROM incidents WHERE (? IS NULL OR campus=?) AND (? IS NULL OR department=?)
                   ORDER BY (status='active') DESC,updated_at DESC,id""", (campus,campus,department,department))]

    def watched_incidents(self, owner):
        with self.db() as db:
            return [dict(row) for row in db.execute("""
                SELECT i.* FROM incident_watches w JOIN incidents i ON i.id=w.incident_id
                WHERE w.owner=? ORDER BY i.updated_at DESC,i.id""", (owner,))]

    def set_watch(self, owner, item_id, enabled):
        with self.db() as db:
            if enabled:
                cursor = db.execute("""INSERT OR IGNORE INTO incident_watches(owner,incident_id)
                    SELECT ?,id FROM incidents WHERE id=?""", (owner,item_id))
                if not cursor.rowcount and not db.execute('SELECT 1 FROM incidents WHERE id=?',(item_id,)).fetchone():
                    raise KeyError(item_id)
            else:
                db.execute('DELETE FROM incident_watches WHERE owner=? AND incident_id=?',(owner,item_id))
        return {'watched': enabled}

    def duties(self, day, campus=None, department=None):
        with self.db() as db:
            return [dict(r) for r in db.execute(
                """SELECT * FROM duties WHERE day=? AND (? IS NULL OR campus=?) AND (? IS NULL OR department=?)
                   ORDER BY start,campus,role,id""", (day.isoformat(),campus,campus,department,department))]

    def rooms(self, campus, day, first, last):
        if not 1 <= first <= last <= PERIODS:
            raise ValueError('请选择 1 至 12 节内起止顺序正确的连续节次。')
        with self.db() as db:
            return [dict(r) for r in db.execute(
                """SELECT r.id,r.campus,r.building,r.label,r.seats FROM rooms r
                   WHERE r.campus=? AND r.opens<=? AND r.closes>=?
                   AND NOT EXISTS (SELECT 1 FROM lessons l WHERE l.room_id=r.id AND l.weekday=?
                                   AND l.period BETWEEN ? AND ?) ORDER BY r.building,r.label""",
                (campus,first,last,day.isoweekday(),first,last))]

    def save(self, table, department, body, item_id=None):
        assert table in ('incidents', 'duties')
        values = body.model_dump(mode='json')
        version = values.pop('version', None)
        stamp = now()
        with self.db() as db:
            if item_id is None:
                item_id = uuid4().hex
                values.update(id=item_id, department=department, version=1)
                if table == 'incidents':
                    values.update(status='active', created_at=stamp, updated_at=stamp)
                db.execute(f"INSERT INTO {table} ({','.join(values)}) VALUES ({','.join('?' for _ in values)})",
                           tuple(values.values()))
            else:
                if table == 'incidents':
                    values['updated_at'] = stamp
                assignments = ','.join(k+'=?' for k in values)
                active = " AND status='active'" if table=='incidents' else ''
                written = db.execute(f'UPDATE {table} SET {assignments},version=version+1 '
                                     f'WHERE id=? AND department=? AND version=?{active}',
                                     (*values.values(), item_id,department,version)).rowcount
                if not written:
                    self.failed(db,table,item_id,department)
            return dict(db.execute(f'SELECT * FROM {table} WHERE id=?',(item_id,)).fetchone())

    @staticmethod
    def failed(db,table,item_id,department):
        if not db.execute(f'SELECT id FROM {table} WHERE id=? AND department=?',(item_id,department)).fetchone():
            raise KeyError(item_id)
        raise ServiceConflict('记录已更新，请刷新后操作。')

    def close(self, table, item_id, department, version):
        assert table in ('incidents','duties')
        with self.db() as db:
            if table == 'incidents':
                changed = db.execute("""UPDATE incidents SET status='resolved', updated_at=?, version=version+1
                                      WHERE id=? AND department=? AND version=? AND status='active'""",
                                     (now(),item_id,department,version)).rowcount
            else:
                changed = db.execute('DELETE FROM duties WHERE id=? AND department=? AND version=?',
                                     (item_id,department,version)).rowcount
            if not changed:
                self.failed(db,table,item_id,department)
        return {'id': item_id}


def campus_service_router():
    router = APIRouter(prefix='/api/services', tags=['校园运行服务'])

    def department(request):
        user = getattr(request.state,'user',None)
        if not user or user.get('role') != 'staff' or not user.get('department'):
            raise HTTPException(403,detail={'message':'请使用本部门工作人员账号。'})
        return user['department']

    def write(method,*args):
        try:
            return method(*args)
        except KeyError:
            raise HTTPException(404,detail={'message':'本部门未找到这条记录。'}) from None
        except ServiceConflict as exc:
            raise HTTPException(409,detail={'message':str(exc)}) from None

    def student(request):
        user = getattr(request.state, 'user', None)
        if not user or user.get('role') != 'student' or not user.get('id'):
            raise HTTPException(401, detail={'message':'请使用自己的学生账号登录。'})
        return user['id']

    @router.get('/watches')
    def watches(request: Request):
        return request.app.state.services.watched_incidents(student(request))

    @router.put('/watches/{item_id}')
    def follow_incident(item_id: str, request: Request):
        try:
            return request.app.state.services.set_watch(student(request),item_id,True)
        except KeyError:
            raise HTTPException(404, detail={'message':'未找到这条通报。'}) from None

    @router.delete('/watches/{item_id}')
    def unfollow_incident(item_id: str, request: Request):
        return request.app.state.services.set_watch(student(request),item_id,False)

    @router.get('/guides')
    def guides(request: Request):
        return campus_card_guides(getattr(request.app.state, 'review', None))

    @router.get('/incidents')
    def incidents(request: Request, campus: Campus):
        return request.app.state.services.incidents(campus)

    @router.get('/duties')
    def duties(request: Request, campus: Campus, day: date):
        return request.app.state.services.duties(day,campus)

    @router.get('/rooms')
    def rooms(request: Request,campus: Campus,day: date,first: int=Query(ge=1,le=12),last: int=Query(ge=1,le=12)):
        try:
            return request.app.state.services.rooms(campus,day,first,last)
        except ValueError as exc:
            raise HTTPException(422,detail={'message':str(exc)}) from None

    @router.get('/staff/records')
    def records(request: Request,day: date):
        team=department(request)
        store=request.app.state.services
        return dict(department=team,incidents=store.incidents(department=team),duties=store.duties(day,department=team))

    @router.post('/staff/incidents')
    def create_incident(body: IncidentInput,request: Request):
        return write(request.app.state.services.save,'incidents',department(request),body)

    @router.post('/staff/incidents/{item_id}/edit')
    def edit_incident(item_id: str,body: IncidentEdit,request: Request):
        return write(request.app.state.services.save,'incidents',department(request),body,item_id)

    @router.post('/staff/incidents/{item_id}/resolve')
    def resolve(item_id: str,body: Revision,request: Request):
        return write(request.app.state.services.close,'incidents',item_id,department(request),body.version)

    @router.post('/staff/duties')
    def create_duty(body: DutyInput,request: Request):
        return write(request.app.state.services.save,'duties',department(request),body)

    @router.post('/staff/duties/{item_id}/edit')
    def edit_duty(item_id: str,body: DutyEdit,request: Request):
        return write(request.app.state.services.save,'duties',department(request),body,item_id)

    @router.post('/staff/duties/{item_id}/remove')
    def remove_duty(item_id: str,body: Revision,request: Request):
        return write(request.app.state.services.close,'duties',item_id,department(request),body.version)
    return router


_NUMS = {'一':1, '二':2, '两':2, '三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,'十一':11,'十二':12}
_NR = r'(?:十二|十一|十|[一二两三四五六七八九]|\d{1,2})'


def number(text):
    return int(text) if text.isdigit() else _NUMS[text]


def query_date(text):
    today = local_today()
    iso = re.search(r'\d{4}-\d{1,2}-\d{1,2}', text)
    if iso:
        return date(*map(int,iso[0].split('-')))
    md = re.search(r'(\d{1,2})月(\d{1,2})[日号]?',text)
    if md:
        return date(today.year,int(md[1]),int(md[2]))
    weekday = re.search(r'(下|本|这)?(?:星期|周)([一二三四五六日天])', text)
    if weekday:
        target = '一二三四五六日'.index(weekday[2].replace('天','日'))
        delta = target-today.weekday()
        if weekday[1]=='下':
            delta+=7
        elif weekday[1] is None and delta<0:
            delta+=7
        return today+timedelta(days=delta)
    delta = 2 if '后天' in text else 1 if '明天' in text else -1 if '昨天' in text else 0
    return today+timedelta(days=delta)


def period_range(text):
    pair = re.search(r'第?('+_NR+r')\s*节?\s*(?:到|至|、|和|跟|—|–|~|-)\s*第?('+_NR+r')\s*节',text)
    if pair:
        return number(pair[1]),number(pair[2])
    adjacent = re.search(r'第?([一二三四五六七八九])([一二三四五六七八九])节',text)
    if adjacent:
        return number(adjacent[1]),number(adjacent[2])
    single = re.search(r'第?('+_NR+r')\s*节',text)
    if single:
        value=number(single[1])
        return value,value
    if '上午' in text: return 1,4
    if '下午' in text: return 5,8
    if '晚上' in text: return 9,12
    return None


def normalized_area(text):
    text = re.sub(r'[一二两三四五六七八九十]{1,3}',lambda m:str(_NUMS.get(m[0],m[0])),text)
    return re.sub(r'[\s号栋楼幢]','',text)


def service_answer(store,question,campus,turns=()):
    """Use explicit timetable, notice and roster records; no model or external service needed."""
    query = question
    if turns:
        previous=turns[-1]
        response=previous.get('response') or {}
        if (previous.get('campus')==campus and response.get('notice')==NOTICE
                and response.get('status')=='needs_clarification' and len(question)<48
                and re.search(r'号楼|\d+楼|\d+栋|服务中心|教[学二]|食堂|宿舍|学宿|品园|节|上午|下午|晚上',question)
                and not re.search('报修|路线|怎么走|怎么去|地图|挂失',question)):
            query=previous.get('question','')+' '+question

    def result(answer,status='answered'):
        service_kind='duties' if duty else 'rooms' if rooms else 'incidents'
        return dict(answer=answer,status=status,evidence=[],notice=NOTICE,service_kind=service_kind)

    rooms = ('教室' in query or '自习' in query) and any(x in query for x in ('空闲','空教室','空着','自习','没课','空的','没有课','可用教室'))
    duty = ('值班' in query or '当班' in query) and not re.search(r'我[在是].{0,2}值班',query)
    if rooms or duty:
        try: day = query_date(query)
        except ValueError: return result('请核对查询日期，例如 2026-12-01。','needs_clarification')
        if duty:
            rows = store.duties(day,campus)
            team = '校园卡服务' if re.search('校园卡|饭卡|卡务',query) else '维修服务' if re.search('维修|设施|后勤维修',query) else None
            if team: rows = [r for r in rows if r['department']==team]
            location=next((name for name in ('综合服务中心','综合服务大厅') if name in query),None)
            if location: rows=[r for r in rows if location in r['location']]
            if not rows: return result(f'{campus}在 {day} 暂无符合条件的演示排班。可到校园服务页切换日期或校区。')
            detail='\n'.join(f"• {r['department']}　{r['role']}，{r['start']}–{r['end']}，{r['location']}。事项：{r['tasks']}。联系：{r['channel']}。" for r in rows)
            return result(f'{campus} · {day} 的服务值班如下。\n{detail}')
        periods=period_range(query)
        if not periods: return result('你想查询哪几个连续节次？例如“第三到第四节”。也可以在空闲教室页选择日期和节次。','needs_clarification')
        try: rows=store.rooms(campus,day,*periods)
        except ValueError as exc: return result(str(exc),'needs_clarification')
        building_filter=re.search(r'(教学二楼|教二|公学一楼|公学一号楼)',query)
        if building_filter:
            building={'教二':'教学二楼','公学一号楼':'公学一楼'}.get(building_filter[0],building_filter[0])
            rows=[r for r in rows if r['building']==building]
        detail='、'.join(f"{r['building']}{r['label']}（{r['seats']}座）" for r in rows)
        prefix=f'{campus} · {day}，第 {periods[0]} 至 {periods[1]} 节'
        if not rows: return result(prefix+'。演示课表中没有符合整段条件的开放教室，可换节次或校区查询。')
        return result(prefix+'按演示课表连续空闲的教室有：'+detail+'。到场后请以实际开放及占用为准。')

    kind=next((k for k, words in KEYWORDS.items() if any(word in query for word in words)),None)
    notice_query=any(s in query for s in ('故障通报','故障公告','停运通报','停水通报','校园通报'))
    if not kind and not notice_query: return None
    rows=store.incidents(campus)
    if kind: rows=[r for r in rows if r['kind']==kind]
    if not notice_query:
        norm=normalized_area(query)
        matches=[]
        for row in rows:
            place=normalized_area(row['area'])
            boundary=r'(?!\d)' if place and place[-1].isdigit() else ''
            if place and re.search(re.escape(place)+boundary,norm):
                matches.append(row)
        if not matches:
            if not re.search(r'[零一二三四五六七八九十\d]+[号栋幢]?楼|[零一二三四五六七八九十\d]+栋|食堂|教学楼|大厅|中心|图书馆',query):
                return result(f'请告诉我你在{campus}的哪栋楼或哪个区域，例如“学宿1号楼”，我来核对{kind}通报。','needs_clarification')
            return result(f'没有查到覆盖该地点的{kind}通报。如果故障持续，可通过“我要报修”提交具体情况。')
        rows=matches
    if not rows: return result(f'{campus}当前暂无符合条件的演示通报。遇到具体故障可继续报修。')
    detail='\n'.join(f"• {'处理中' if r['status']=='active' else '已恢复'}｜{r['title']}（{r['area']}）\n"
                     + ('恢复前记录：' if r['status']=='resolved' else '') + r['detail'] for r in rows[:4])
    return result(f'{campus}的后勤通报如下。\n{detail}\n如仅个人房间或设备存在异常，可继续提交报修。')

_GUIDE_TOPICS = {'挂失': r'挂失|解挂|卡丢', '补办': r'补办|补卡|补饭卡', '充值': r'充值|充钱|到账',
                 '刷卡': r'刷卡|刷饭卡|刷不了|饭卡使用异常|校园卡IT人工服务'}
DATA = Path(__file__).resolve().parents[1] / 'data'


@lru_cache(maxsize=1)
def seed_guides():
    names={'zhongguancun':CAMPUSES[1],'tongzhou':CAMPUSES[0],'suzhou':CAMPUSES[2]}
    records=[]
    for line in (DATA/'prepared'/'knowledge_trial.jsonl').read_text(encoding='utf-8').splitlines():
        if line.strip():
            row=json.loads(line)
            record=guide_record(row['qa_id'],row['question'],row['answer'],[names[c] for c in row['campus_codes']],
                                row['sources'],'trial',row['category'])
            if record: records.append(record)
    return records


@lru_cache(maxsize=1)
def map_places():
    records={}
    for code in ('tongzhou','zhongguancun'):
        row=json.loads((DATA/'maps'/f'{code}.json').read_text(encoding='utf-8'))
        records[row['campus']]=[(place['name'],dict(id=place['id'],name=place['name'],map_id=code)) for place in row['places']]
    return records


def guide_record(qa_id,question,answer,campuses,sources,kind,category=''):
    title=category+' '+question
    if not re.search(r'卡|充值',title): return None
    topics=[topic for topic,pattern in _GUIDE_TOPICS.items() if re.search(pattern,title)]
    if not topics: return None
    links=[dict(title=s.get('title',''),url=s['url'],date=s.get('published_at') or s.get('date') or '')
           for s in sources if str(s.get('url','')).startswith('https://')]
    places={}
    for campus in campuses:
        matches=[place for name,place in map_places().get(campus,[]) if name in answer]
        if len(matches)==1: places[campus]=matches[0]
    return dict(id=qa_id,question=question,answer=answer,campuses=campuses,topics=topics,
                sources=links,kind=kind,places=places)


def campus_card_guides(review=None):
    records=[]
    if review is not None:
        for row in review.listing()['entries']:
            if row.get('source_kind')!='web': continue
            record=guide_record(row['qa_id'],row['question'],row['answer'],row['campuses'],row['sources'],'reviewed')
            if record: records.append(record)
    return records+seed_guides()

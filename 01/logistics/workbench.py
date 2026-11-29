"""Department-scoped maintenance records and reporting for the work-order service."""
from datetime import datetime, timedelta, timezone
from statistics import median
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

REPAIR = '维修服务'
CAMPUS_TIME = timezone(timedelta(hours=8))
MATERIALS = [('MAT-01', 'LED 灯管', '支'), ('MAT-02', '水龙头阀芯', '个'),
             ('MAT-03', '密封垫圈', '个'), ('MAT-04', 'HDMI 转接头', '个'),
             ('MAT-05', '照明开关', '个'), ('MAT-06', '门锁组件', '套')]
ASSETS = [
    ('TZ-GX-101', '教室投影仪', '通州校区', '公学一楼', '101教室'),
    ('TZ-HY-01', '公共洗手池', '通州校区', '禾园食堂', '一层洗手区'),
    ('ZGC-J2-201', '教室投影仪', '中关村校区', '教学二楼', '201教室'),
    ('ZGC-LIB-01', '阅览区照明', '中关村校区', '图书馆', '一层阅览区'),
]


class Supply(BaseModel):
    model_config = ConfigDict(extra='forbid')
    item_id: str = Field(min_length=1, max_length=40)
    quantity: int = Field(strict=True, ge=1, le=9999)


class AssetRegistration(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    id: str = Field(min_length=3,max_length=40,pattern=r'^[A-Z0-9][A-Z0-9_-]{2,39}$')
    name: str = Field(min_length=2,max_length=80)
    campus: Literal['通州校区','中关村校区','苏州校区']
    building: str = Field(min_length=2,max_length=80)
    location: str = Field(min_length=1,max_length=80)


class Comment(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    text: str = Field(min_length=1, max_length=1000)
    request_id: UUID


def setup(db):
    db.executescript('''
        CREATE TABLE IF NOT EXISTS material_catalog (
            item_id TEXT PRIMARY KEY, name TEXT NOT NULL, unit TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS facility_assets (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, campus TEXT NOT NULL, building TEXT NOT NULL,
            location TEXT NOT NULL, department TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ticket_facilities (
            ticket_id TEXT PRIMARY KEY REFERENCES tickets(id), asset_id TEXT NOT NULL REFERENCES facility_assets(id)
        );
        CREATE TABLE IF NOT EXISTS material_usage (
            event_id INTEGER NOT NULL REFERENCES events(seq), ticket_id TEXT NOT NULL REFERENCES tickets(id),
            item_id TEXT NOT NULL REFERENCES material_catalog(item_id), quantity INTEGER NOT NULL CHECK(quantity>0),
            building TEXT NOT NULL, asset_id TEXT REFERENCES facility_assets(id), created_at TEXT NOT NULL,
            PRIMARY KEY (event_id, item_id)
        );
        CREATE INDEX IF NOT EXISTS usage_ticket ON material_usage(ticket_id);
        CREATE INDEX IF NOT EXISTS usage_time ON material_usage(created_at);
        CREATE TABLE IF NOT EXISTS ticket_comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id TEXT NOT NULL REFERENCES tickets(id),
            actor TEXT NOT NULL REFERENCES users(id), text TEXT NOT NULL, created_at TEXT NOT NULL,
            request_id TEXT NOT NULL, UNIQUE(actor,request_id)
        );
        CREATE INDEX IF NOT EXISTS comments_ticket ON ticket_comments(ticket_id,id);
    ''')
    db.executemany('INSERT OR IGNORE INTO material_catalog VALUES(?,?,?)', MATERIALS)
    db.executemany('INSERT OR IGNORE INTO facility_assets VALUES(?,?,?,?,?,?)',
                   [(*row, REPAIR) for row in ASSETS])


def details(db, ticket_id):
    comments = db.execute('''SELECT c.id,c.actor,u.name actor_name,u.role,c.text,c.created_at
        FROM ticket_comments c JOIN users u ON u.id=c.actor WHERE c.ticket_id=? ORDER BY c.id''', (ticket_id,))
    materials = db.execute('''SELECT m.item_id,c.name,c.unit,m.quantity,m.building,m.asset_id,m.created_at
        FROM material_usage m JOIN material_catalog c USING(item_id) WHERE m.ticket_id=?
        ORDER BY m.event_id,m.item_id''', (ticket_id,))
    asset = db.execute('''SELECT a.* FROM ticket_facilities f JOIN facility_assets a ON f.asset_id=a.id
        WHERE f.ticket_id=?''', (ticket_id,)).fetchone()
    return dict(comments=[dict(r) for r in comments], materials=[dict(r) for r in materials],
                asset=dict(asset) if asset else None)


def record_usage(db, event_id, ticket, body, timestamp):
    """Resolve and its ledger lines share a transaction. A reopened repair starts a new batch."""
    if not (body.supplies or body.asset_id or body.building):
        return
    if body.action != 'resolve' or ticket['department'] != REPAIR:
        raise HTTPException(422, '耗材与设施只可随维修服务的处理结果登记。')
    ids = [line.item_id for line in body.supplies]
    if len(ids) != len(set(ids)):
        raise HTTPException(422, '同一配件请合并数量后填写。')
    known = {r[0] for r in db.execute('SELECT item_id FROM material_catalog')}
    if not set(ids).issubset(known):
        raise HTTPException(422, '请选择耗材目录中的配件。')
    existing_asset = ticket.get('asset') or {}
    asset_id = body.asset_id or existing_asset.get('id')
    building = body.building
    if asset_id:
        asset = db.execute('SELECT * FROM facility_assets WHERE id=? AND department=? AND campus=?',
                           (asset_id, ticket['department'], ticket['campus'])).fetchone()
        if not asset:
            raise HTTPException(422, '请选择本校区、本部门的设施。')
        if existing_asset and asset_id != existing_asset['id']:
            raise HTTPException(409, '此单已关联设施，请检查记录。')
        building = asset['building']
        db.execute('INSERT OR IGNORE INTO ticket_facilities VALUES(?,?)', (ticket['id'], asset_id))
    db.executemany('INSERT INTO material_usage VALUES(?,?,?,?,?,?,?)',
                   [(event_id, ticket['id'], line.item_id, line.quantity, building, asset_id, timestamp)
                    for line in body.supplies])


def month_range(month):
    month = month or datetime.now(CAMPUS_TIME).strftime('%Y-%m')
    try:
        start = datetime.strptime(month, '%Y-%m').replace(tzinfo=CAMPUS_TIME)
        end = (start.replace(day=28) + timedelta(days=4)).replace(day=1)
    except (ValueError, OverflowError):
        raise HTTPException(422, '月份应为有效的 YYYY-MM。') from None
    return month, start.astimezone(timezone.utc).isoformat(), end.astimezone(timezone.utc).isoformat()


def create_workbench_router(store, user, get_ticket, now):
    router = APIRouter(prefix='/api')

    def staff(account=Depends(user)):
        if account['role'] != 'staff':
            raise HTTPException(403, '请使用部门工作人员账号。')
        return account

    @router.post('/tickets/{tid}/comments')
    def comment(tid: str, body: Comment, account=Depends(user)):
        with store.db(write=True) as db:
            ticket = get_ticket(db, tid, account)
            rid = str(body.request_id)
            old = db.execute('SELECT ticket_id,text FROM ticket_comments WHERE actor=? AND request_id=?',
                             (account['id'], rid)).fetchone()
            if old:
                if old['ticket_id'] != tid or old['text'] != body.text:
                    raise HTTPException(409, '该留言编号已使用。')
                return ticket
            if ticket['state'] in ('cancelled','closed'):
                raise HTTPException(409, '已结束的工单仅供查看。')
            db.execute('INSERT INTO ticket_comments(ticket_id,actor,text,created_at,request_id) VALUES(?,?,?,?,?)',
                       (tid, account['id'], body.text, now(), rid))
            return get_ticket(db, tid, account)

    @router.get('/workbench/insights')
    def insights(account=Depends(staff)):
        """Each row is one department-visible original. Attach only actual dispatch events."""
        with store.db() as db:
            db.execute('BEGIN')
            args = (account['department'],)
            tickets = {row['id']: dict(row) | {'history': []} for row in db.execute(
                """SELECT t.id,t.campus,t.department,t.category,t.state,t.created_at createdAt,
                          t.updated_at updatedAt,t.submission_source source,t.location,t.description,r.score rating
                   FROM tickets t LEFT JOIN ratings r ON r.ticket_id=t.id
                   WHERE t.department=? ORDER BY t.created_at DESC,t.id""", args)}
            for event in db.execute(
                """SELECT e.ticket_id,e.created_at FROM events e JOIN tickets t ON t.id=e.ticket_id
                   WHERE t.department=? AND e.action='start' ORDER BY e.seq""", args):
                tickets[event['ticket_id']]['history'].append({'action':'assign','at':event['created_at']})
            return list(tickets.values())

    @router.get('/workbench/catalog')
    def catalog(account=Depends(staff)):
        with store.db() as db:
            items = db.execute('SELECT * FROM material_catalog ORDER BY item_id') if account['department'] == REPAIR else []
            assets = db.execute('SELECT * FROM facility_assets WHERE department=? ORDER BY campus,id', (account['department'],))
            return dict(materials=[dict(r) for r in items], assets=[dict(r) for r in assets])

    @router.post('/workbench/assets')
    def register_asset(body: AssetRegistration, account=Depends(staff)):
        department=account['department']
        if department != REPAIR:
            raise HTTPException(403,'公共设施由维修服务部门登记。')
        expected=body.model_dump() | {'department':department}
        with store.db(write=True) as db:
            old=db.execute('SELECT * FROM facility_assets WHERE id=?',(body.id,)).fetchone()
            if old and dict(old)!=expected:
                raise HTTPException(409,'设备编号已使用，请核对编号。')
            db.execute('''INSERT OR IGNORE INTO facility_assets(id,name,campus,building,location,department)
                VALUES(:id,:name,:campus,:building,:location,:department)''',expected)
        return expected

    @router.get('/tickets/{tid}/related')
    def same_location(tid:str, account=Depends(staff)):
        with store.db() as db:
            ticket=get_ticket(db,tid,account)
            # Only exact locations after normalizing spacing; neighboring rooms remain distinct.
            rows=db.execute('''SELECT id,location,description,state,created_at,
                    (SELECT note FROM events WHERE ticket_id=t.id AND action='resolve' ORDER BY seq DESC LIMIT 1) result,
                    (SELECT count(*) FROM events WHERE ticket_id=t.id AND action='reopen') reopens
                FROM tickets t WHERE department=? AND campus=? AND id<>? AND
                    replace(replace(trim(location),' ',''),'　','')=replace(replace(trim(?),' ',''),'　','')
                ORDER BY created_at DESC LIMIT 20''',(account['department'],ticket['campus'],tid,ticket['location']))
            return [dict(r) for r in rows]

    @router.get('/workbench/assets/{asset_id}/history')
    def history(asset_id: str, account=Depends(staff)):
        with store.db() as db:
            asset = db.execute('SELECT * FROM facility_assets WHERE id=? AND department=?',
                               (asset_id,account['department'])).fetchone()
            if not asset:
                raise HTTPException(404, '设施不存在或无权访问。')
            rows = db.execute('''SELECT t.id,t.description,t.state,t.created_at,t.updated_at,
                    (SELECT note FROM events WHERE ticket_id=t.id AND action='resolve' ORDER BY seq DESC LIMIT 1) result
                FROM tickets t JOIN ticket_facilities f ON f.ticket_id=t.id
                WHERE f.asset_id=? AND t.department=? ORDER BY t.updated_at DESC''', (asset_id,account['department']))
            return dict(asset=dict(asset),tickets=[dict(r) for r in rows])

    @router.get('/workbench/summary')
    def summary(month: str|None=Query(None,pattern=r'^\d{4}-\d{2}$'), account=Depends(staff)):
        month,start,end = month_range(month)
        department = account['department']
        with store.db() as db:
            args = (department,start,end)
            total = db.execute('SELECT count(*) FROM tickets WHERE department=? AND created_at>=? AND created_at<?',args).fetchone()[0]
            closed = db.execute('''SELECT count(*) FROM events e JOIN tickets t ON t.id=e.ticket_id
                   WHERE t.department=? AND e.created_at>=? AND e.created_at<? AND e.action='close' ''',args).fetchone()[0]
            counts = {r['state']:r['n'] for r in db.execute('SELECT state,count(*) n FROM tickets WHERE department=? GROUP BY state',(department,))}
            times = [r[0] for r in db.execute('''SELECT (julianday(e.created_at)-julianday(t.created_at))*1440
                FROM events e JOIN tickets t ON t.id=e.ticket_id WHERE t.department=? AND e.created_at>=? AND e.created_at<? AND e.action='accept' ''',args)]
            durations = {'待受理':times, '受理到安排':[], '提交结果到确认':[]}
            phase_rows = db.execute('''WITH steps AS (
                SELECT e.action, e.created_at, LAG(e.action) OVER ticket_order previous_action,
                       LAG(e.created_at) OVER ticket_order previous_time
                FROM events e JOIN tickets t ON t.id=e.ticket_id WHERE t.department=?
                WINDOW ticket_order AS (PARTITION BY e.ticket_id ORDER BY e.seq)
            ) SELECT action,previous_action,(julianday(created_at)-julianday(previous_time))*1440 minutes
                FROM steps WHERE created_at>=? AND created_at<? AND action IN ('start','close')''', args)
            for row in phase_rows:
                if row['action']=='start' and row['previous_action']=='accept':
                    durations['受理到安排'].append(row['minutes'])
                if row['action']=='close' and row['previous_action']=='resolve':
                    durations['提交结果到确认'].append(row['minutes'])
            phase_summary = [{'stage':name,'count':len(values),'median_minutes':round(median(values),1) if values else None}
                             for name,values in durations.items()]
            first_day = datetime.fromisoformat(start).astimezone(CAMPUS_TIME).date()
            limit_day = datetime.fromisoformat(end).astimezone(CAMPUS_TIME).date()
            daily = {(first_day+timedelta(days=i)).isoformat():{'new':0,'closed':0}
                     for i in range((limit_day-first_day).days)}
            for row in db.execute('''SELECT date(e.created_at,'+8 hours') day,e.action,count(*) total
                    FROM events e JOIN tickets t ON t.id=e.ticket_id
                    WHERE t.department=? AND e.created_at>=? AND e.created_at<? AND e.action IN ('create','close')
                    GROUP BY day,e.action''',args):
                daily[row['day']]['new' if row['action']=='create' else 'closed']=row['total']
            pending = [dict(r) for r in db.execute('''SELECT id,campus,location,state,created_at,updated_at FROM tickets
                    WHERE department=? AND state IN ('submitted','processing','resolved') ORDER BY updated_at LIMIT 12''',(department,))]
            materials = [dict(r) for r in db.execute('''SELECT c.item_id,c.name,c.unit,t.campus,m.building,m.asset_id,
                  a.name asset_name,SUM(m.quantity) quantity FROM material_usage m JOIN material_catalog c USING(item_id)
                  JOIN tickets t ON t.id=m.ticket_id LEFT JOIN facility_assets a ON a.id=m.asset_id
                  WHERE t.department=? AND m.created_at>=? AND m.created_at<?
                  GROUP BY c.item_id,t.campus,m.building,m.asset_id ORDER BY quantity DESC,c.name''',args)]
            return dict(month=month,department=department,created=total,closed=closed,states=counts,
                        first_response_minutes=round(median(times),1) if times else None,
                        first_response_samples=len(times),pending=pending,materials=materials,
                        trends=[{'date':date,**values} for date,values in daily.items()],phases=phase_summary)
    return router

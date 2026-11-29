"""Human-reviewed university sources and anonymised facilities-service experience."""
import json
import re
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

CAMPUS_CODES = {'通州校区': 'tongzhou', '中关村校区': 'zhongguancun', '苏州校区': 'suzhou'}
SCOPES = {'全部校区': list(CAMPUS_CODES.values()), **{k: [v] for k, v in CAMPUS_CODES.items()}}
MIN_SCORE = 0.55
TICKET_TITLE = '后勤处理经验 · 人工审核'
TICKET_LIMIT = '仅供常见故障初步排查。正式政策、收费和办理要求请查学校发布的资料。'


def now():
    return datetime.now(timezone.utc).isoformat()


def normalise(question):
    question = re.sub(r'^(通州校区|中关村校区|苏州校区)[：:]\s*', '', question.strip())
    return re.sub(r'[\s，,。.？?！!、；;：:“”"\'（）()]+', '', question).lower()


def campus_scope(scope):
    if isinstance(scope, str) and scope in SCOPES:
        return scope, SCOPES[scope]
    if not isinstance(scope, list) or not scope or any(name not in CAMPUS_CODES for name in scope):
        raise ValueError('请选择至少一个有效校区。')
    names = [name for name in CAMPUS_CODES if name in scope]
    label = '全部校区' if len(names) == len(CAMPUS_CODES) else '、'.join(names)
    return label, [CAMPUS_CODES[name] for name in names]


def validate_experience(question, answer, ticket=None):
    """No raw ticket text is copied. Reject recognizable personal identifiers in edited text."""
    text = question + '\n' + answer
    if re.search(r'(?i)HQ-\d{8}-[a-z\d]+|\b[\w.+-]+@[\w.-]+\.\w+|(?<!\d)1[3-9]\d{9}(?!\d)|(?<!\d)\d{10,18}[Xx]?(?!\d)|\d{2,4}\s*(?:室|房间|寝室)', text):
        raise ValueError('请去掉工单号、学号、电话、邮箱及具体房间等个人信息。')
    if ticket:
        reporter = ticket.get('reporter') or {}
        restricted = [reporter.get(k) for k in ('name', 'student_id', 'phone', 'email', 'dorm_room', 'id')]
        restricted.extend([ticket.get('id'), ticket.get('owner')])
        if any(value and str(value) in text for value in restricted):
            raise ValueError('请使用通用描述，删除申请人身份、联系方式和房间信息。')


class KnowledgeReview:
    def __init__(self, path, encoder_id="default"):
        self.encoder_id = encoder_id
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        with self.db() as db:
            db.executescript('''
                CREATE TABLE IF NOT EXISTS candidates(id TEXT PRIMARY KEY, question TEXT NOT NULL, norm TEXT NOT NULL,
                  answer TEXT NOT NULL, campus TEXT NOT NULL, sources TEXT NOT NULL, asked INTEGER NOT NULL DEFAULT 1,
                  status TEXT NOT NULL DEFAULT 'pending', reviewer TEXT, qa_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
                CREATE INDEX IF NOT EXISTS candidates_norm ON candidates(norm,status);
                CREATE TABLE IF NOT EXISTS entries(qa_id TEXT PRIMARY KEY, candidate_id TEXT, question TEXT NOT NULL, answer TEXT NOT NULL,
                  scope TEXT NOT NULL, campus_codes TEXT NOT NULL, sources TEXT NOT NULL, text TEXT NOT NULL, vector TEXT,
                  reviewer TEXT, created_at TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS knowledge_versions(
                  candidate_id TEXT NOT NULL, version INTEGER NOT NULL, qa_id TEXT NOT NULL UNIQUE,
                  question TEXT NOT NULL, answer TEXT NOT NULL, scope TEXT NOT NULL, sources TEXT NOT NULL,
                  reviewer TEXT, approved_at TEXT NOT NULL, retired_at TEXT,
                  PRIMARY KEY(candidate_id, version));
            ''')
            columns = {row['name'] for row in db.execute('PRAGMA table_info(candidates)')}
            for name, definition in {'source_kind':"TEXT NOT NULL DEFAULT 'web'", 'ticket_id':'TEXT', 'department':'TEXT'}.items():
                if name not in columns:
                    db.execute(f'ALTER TABLE candidates ADD COLUMN {name} {definition}')
            entry_columns = {row['name'] for row in db.execute('PRAGMA table_info(entries)')}
            if 'encoder_id' not in entry_columns:
                db.execute("ALTER TABLE entries ADD COLUMN encoder_id TEXT")
            db.execute('CREATE UNIQUE INDEX IF NOT EXISTS candidate_ticket ON candidates(ticket_id) WHERE ticket_id IS NOT NULL')
            db.execute('''INSERT OR IGNORE INTO knowledge_versions
                          SELECT candidate_id,1,qa_id,question,answer,scope,sources,reviewer,created_at,NULL FROM entries''')

    @contextmanager
    def db(self, write=False):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            with db:
                if write:
                    db.execute('BEGIN IMMEDIATE')
                yield db
        finally:
            db.close()

    def record(self, question, answer, campus, sources):
        norm = normalise(question)
        if not norm:
            return None
        clean_question = re.sub(r'^(通州校区|中关村校区|苏州校区)[：:]\s*', '', question.strip())
        with self.lock, self.db(write=True) as db:
            row = db.execute("""SELECT id FROM candidates WHERE norm=? AND campus=?
                                AND source_kind='web' AND status='pending'""", (norm, campus)).fetchone()
            stamp = now()
            if row:
                db.execute('UPDATE candidates SET asked=asked+1, answer=?, sources=?, updated_at=? WHERE id=?',
                           (answer, json.dumps(sources, ensure_ascii=False), stamp, row['id']))
                return row['id']
            cid = uuid4().hex[:12]
            db.execute('INSERT INTO candidates(id,question,norm,answer,campus,sources,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
                       (cid, clean_question, norm, answer, campus, json.dumps(sources, ensure_ascii=False), stamp, stamp))
            return cid

    def ticket_draft(self, ticket, question, answer):
        if ticket['state'] != 'closed':
            raise ValueError('仅学生已确认办结的工单可以整理为知识草稿。')
        if ticket['category'] != '设施报修':
            raise ValueError('后勤处理经验仅用于设施排查。校园卡办理规则请引用学校发布的资料。')
        validate_experience(question, answer, ticket)
        with self.lock, self.db(write=True) as db:
            existing = db.execute('SELECT id,status FROM candidates WHERE ticket_id=?', (ticket['id'],)).fetchone()
            if existing:
                if existing['status'] == 'rejected':
                    db.execute("""UPDATE candidates SET question=?,norm=?,answer=?,status='pending',
                                  reviewer=NULL,updated_at=? WHERE id=?""",
                               (question, normalise(question), answer, now(), existing['id']))
                    return existing['id'], True
                return existing['id'], False
            cid, stamp = uuid4().hex[:12], now()
            sources = [{'title': '已办结设施工单 · 工作人员整理', 'url': '', 'date': stamp[:10]}]
            db.execute('''INSERT INTO candidates(id,question,norm,answer,campus,sources,asked,created_at,updated_at,source_kind,ticket_id,department)
                          VALUES(?,?,?,?,?,?,0,?,?,'ticket',?,?)''',
                       (cid, question, normalise(question), answer, ticket['campus'], json.dumps(sources, ensure_ascii=False),
                        stamp, stamp, ticket['id'], ticket['department']))
            return cid, True

    def candidate(self, cid, department=None):
        with self.db() as db:
            return self._candidate(db, cid, department)

    @staticmethod
    def _candidate(db, cid, department):
        row = db.execute('SELECT * FROM candidates WHERE id=?', (cid,)).fetchone()
        if not row or (row['source_kind'] == 'ticket' and row['department'] != department):
            raise KeyError(cid)
        return dict(row)

    def listing(self, department=None):
        where = "(c.source_kind='web' OR c.department=?)"
        with self.db() as db:
            rows = [dict(r) for r in db.execute(f"""SELECT c.* FROM candidates c WHERE {where}
                                ORDER BY CASE WHEN status='pending' THEN 0 ELSE 1 END, updated_at DESC""", (department,))]
            entries = [dict(r) for r in db.execute(f"""SELECT e.qa_id,e.candidate_id,e.question,e.answer,e.scope,e.campus_codes,
                                e.sources,e.reviewer,e.created_at,c.source_kind FROM entries e
                                JOIN candidates c ON c.id=e.candidate_id WHERE {where} ORDER BY e.created_at DESC""", (department,))]
            versions = [dict(r) for r in db.execute(f"""SELECT v.* FROM knowledge_versions v JOIN candidates c
                                ON c.id=v.candidate_id WHERE {where} ORDER BY v.version DESC""", (department,))]
        history = {}
        for version in versions:
            version['sources'] = json.loads(version['sources'])
            history.setdefault(version['candidate_id'], []).append(version)
        for row in rows:
            row['sources'] = json.loads(row['sources'])
            row.pop('norm', None)
            row['versions'] = history.get(row['id'], [])
        for entry in entries:
            entry['sources'] = json.loads(entry['sources'])
            codes = json.loads(entry.pop('campus_codes'))
            entry['campuses'] = [name for name, code in CAMPUS_CODES.items() if code in codes]
            entry['versions'] = history.get(entry['candidate_id'], [])
        return {'pending':[r for r in rows if r['status'] == 'pending'],
                'reviewed':[r for r in rows if r['status'] != 'pending'], 'entries':entries}

    def coverage(self, department=None):
        """Entries visible in the staff desk; references group by the published document URL."""
        path = Path(__file__).resolve().parents[1] / 'data' / 'prepared' / 'knowledge_trial.jsonl'
        items = []
        if path.is_file():
            for line in path.read_text(encoding='utf-8').splitlines():
                if not line.strip():
                    continue
                record = json.loads(line)
                items.append(dict(qa_id=record['qa_id'], question=record['question'], kind='初始试用',
                                  category=record['category'], campuses=[k for k,v in CAMPUS_CODES.items() if v in record['campus_codes']],
                                  sources=[{'title':s.get('title',''), 'url':s.get('url','')} for s in record['sources']]))
        for entry in self.listing(department)['entries']:
            items.append(dict(qa_id=entry['qa_id'], question=entry['question'], kind='审核入库', campuses=entry['campuses'],
                              category=TICKET_TITLE if entry['source_kind'] == 'ticket' else '官网审核知识',
                              sources=[{'title':s.get('title',''), 'url':s.get('url','')} for s in entry['sources']]))
        return {'items':items}

    def count(self):
        with self.db() as db:
            return db.execute('SELECT COUNT(*) FROM entries').fetchone()[0]

    def approve(self, cid, question, answer, scope, reviewer, encoder=None, department=None, current_qa_id=None):
        label, codes = campus_scope(scope)
        question, answer = question.strip(), answer.strip()
        if len(question) < 4 or len(answer) < 10:
            raise ValueError('问题至少4个字，答案至少10个字。')
        with self.lock, self.db(write=True) as db:
            row = self._candidate(db, cid, department)
            if current_qa_id:
                if row['status'] != 'approved' or row['qa_id'] != current_qa_id:
                    raise ValueError('当前版本已变更，请刷新后重试。')
            elif row['status'] != 'pending':
                raise ValueError('这条候选已经处理过了。')
            qa_id = 'REVIEWED-' + uuid4().hex[:12]
            stamp = now()
            if row['source_kind'] == 'ticket':
                validate_experience(question, answer)
                sources = [dict(source_key='experience', title=TICKET_TITLE, url='', source_type=TICKET_TITLE,
                                published_at=stamp[:10], limitations=TICKET_LIMIT)]
            else:
                sources = [dict(source_key=f'web{i}', title=s.get('title', ''), url=s.get('url', ''),
                                source_type='人大官网公开页面 · 人工审核入库', published_at=s.get('date', ''),
                                limitations=f"页面日期 {s['date']}，内容可能已更新" if s.get('date') else '页面日期未知')
                           for i, s in enumerate(json.loads(row['sources']), 1)]
            text = f'适用校区：{label}\n问题：{question}\n答案：{answer}'
            vector = encoder([text])[0] if encoder else None
            if current_qa_id:
                db.execute('DELETE FROM entries WHERE qa_id=?', (current_qa_id,))
                db.execute('UPDATE knowledge_versions SET retired_at=? WHERE qa_id=?', (stamp, current_qa_id))
            serialized = json.dumps(sources, ensure_ascii=False)
            db.execute('''INSERT INTO entries(qa_id,candidate_id,question,answer,scope,campus_codes,sources,text,vector,reviewer,created_at,encoder_id)
                          VALUES(?,?,?,?,?,?,?,?,?,?,?,?)''',
                       (qa_id, cid, question, answer, label, json.dumps(codes), serialized,
                        text, json.dumps(vector) if vector is not None else None, reviewer, stamp, self.encoder_id))
            version = db.execute('SELECT COALESCE(MAX(version),0)+1 FROM knowledge_versions WHERE candidate_id=?', (cid,)).fetchone()[0]
            db.execute('INSERT INTO knowledge_versions VALUES(?,?,?,?,?,?,?,?,?,NULL)',
                       (cid, version, qa_id, question, answer, label, serialized, reviewer, stamp))
            db.execute("UPDATE candidates SET status='approved', reviewer=?, qa_id=?, updated_at=? WHERE id=?", (reviewer, qa_id, stamp, cid))
            return qa_id

    def reject(self, cid, reviewer, department=None):
        with self.lock, self.db(write=True) as db:
            self._candidate(db, cid, department)
            changed = db.execute("UPDATE candidates SET status='rejected', reviewer=?, updated_at=? WHERE id=? AND status='pending'",
                                 (reviewer, now(), cid)).rowcount
            if not changed:
                raise KeyError(cid)

    def withdraw(self, qa_id, department=None):
        with self.lock, self.db(write=True) as db:
            row = db.execute('SELECT candidate_id FROM entries WHERE qa_id=?', (qa_id,)).fetchone()
            if not row:
                raise KeyError(qa_id)
            self._candidate(db, row['candidate_id'], department)
            stamp = now()
            db.execute('DELETE FROM entries WHERE qa_id=?', (qa_id,))
            db.execute('UPDATE knowledge_versions SET retired_at=? WHERE qa_id=?', (stamp, qa_id))
            db.execute("UPDATE candidates SET status='pending', qa_id=NULL, updated_at=? WHERE id=?", (stamp, row['candidate_id']))

    def search(self, query, campus, limit, encoder, query_encoder):
        code = CAMPUS_CODES.get(campus)
        with self.lock, self.db() as db:
            rows = [dict(r) for r in db.execute('SELECT e.*, c.source_kind FROM entries e JOIN candidates c ON c.id=e.candidate_id')]
            missing = [r for r in rows if not r['vector'] or r['encoder_id'] != self.encoder_id]
            if missing and encoder:
                for row, vector in zip(missing, encoder([r['text'] for r in missing])):
                    row['vector'] = json.dumps(vector)
                    row['encoder_id'] = self.encoder_id
                    db.execute('UPDATE entries SET vector=?, encoder_id=? WHERE qa_id=?', (row['vector'], self.encoder_id, row['qa_id']))
        rows = [row for row in rows if row['vector'] and row['encoder_id'] == self.encoder_id and code in json.loads(row['campus_codes'])]
        if not rows:
            return [], 0
        q = query_encoder(query)
        scored = []
        for row in rows:
            score = sum(a * b for a, b in zip(q, json.loads(row['vector'])))
            if score >= MIN_SCORE:
                experience = row['source_kind'] == 'ticket'
                scored.append(dict(qa_id=row['qa_id'], question=row['question'], answer=row['answer'],
                                   campus_raw=f"{row['scope']}（人工审核入库）",
                                   issue=TICKET_TITLE if experience else '人工审核入库：来自人大官网公开页面，经工作人员审核',
                                   answer_usage=TICKET_LIMIT if experience else '人工审核入库，保留时效提示',
                                   requires_time_caveat=True, sources=json.loads(row['sources']), score=round(score,6),
                                   knowledge_state='reviewed'))
        scored.sort(key=lambda row: row['score'], reverse=True)
        return scored[:limit], len(rows)

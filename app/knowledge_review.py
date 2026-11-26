"""Knowledge that grows through human review.

Answers produced by the official-site web fallback are queued here. A staff reviewer can edit
and approve one; it then becomes a reviewed knowledge entry with its own embedding and is
retrieved next to the base Qdrant index (the base index and its fingerprint stay untouched).
"""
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


def now():
    return datetime.now(timezone.utc).isoformat()


def normalise(question):
    question = re.sub(r'^(通州校区|中关村校区|苏州校区)[：:]\s*', '', question.strip())
    return re.sub(r'[\s，,。.？?！!、；;：:“”"\'（）()]+', '', question).lower()


class KnowledgeReview:
    def __init__(self, path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self._vectors = None  # cache: list[(qa_id, vector)]
        with self.db() as db:
            db.executescript('''
            CREATE TABLE IF NOT EXISTS candidates(id TEXT PRIMARY KEY, question TEXT NOT NULL, norm TEXT NOT NULL,
              answer TEXT NOT NULL, campus TEXT NOT NULL, sources TEXT NOT NULL, asked INTEGER NOT NULL DEFAULT 1,
              status TEXT NOT NULL DEFAULT 'pending', reviewer TEXT, qa_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS candidates_norm ON candidates(norm, status);
            CREATE TABLE IF NOT EXISTS entries(qa_id TEXT PRIMARY KEY, candidate_id TEXT, question TEXT NOT NULL, answer TEXT NOT NULL,
              scope TEXT NOT NULL, campus_codes TEXT NOT NULL, sources TEXT NOT NULL, text TEXT NOT NULL, vector TEXT,
              reviewer TEXT, created_at TEXT NOT NULL);
            ''')

    @contextmanager
    def db(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    # ----- queue -----
    def record(self, question, answer, campus, sources):
        """Queue a web-sourced answer; repeated questions bump the counter instead of duplicating."""
        norm = normalise(question)
        if not norm:
            return None
        clean_q = re.sub(r'^(通州校区|中关村校区|苏州校区)[：:]\s*', '', question.strip())
        with self.lock, self.db() as db:
            row = db.execute("SELECT id FROM candidates WHERE norm=? AND status='pending'", (norm,)).fetchone()
            if row:
                db.execute('UPDATE candidates SET asked=asked+1, answer=?, sources=?, updated_at=? WHERE id=?',
                           (answer, json.dumps(sources, ensure_ascii=False), now(), row['id']))
                return row['id']
            cid = uuid4().hex[:12]
            db.execute('INSERT INTO candidates(id,question,norm,answer,campus,sources,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
                       (cid, clean_q, norm, answer, campus, json.dumps(sources, ensure_ascii=False), now(), now()))
            return cid

    def listing(self):
        with self.db() as db:
            rows = [dict(r) for r in db.execute('SELECT * FROM candidates ORDER BY CASE status WHEN \'pending\' THEN 0 ELSE 1 END, updated_at DESC LIMIT 100')]
            entries = [dict(r) for r in db.execute('SELECT qa_id,candidate_id,question,answer,scope,sources,reviewer,created_at FROM entries ORDER BY created_at DESC')]
        for r in rows:
            r['sources'] = json.loads(r['sources']); r.pop('norm', None)
        for e in entries:
            e['sources'] = json.loads(e['sources'])
        return dict(pending=[r for r in rows if r['status'] == 'pending'],
                    reviewed=[r for r in rows if r['status'] != 'pending'], entries=entries)

    def count(self):
        with self.db() as db:
            return db.execute('SELECT COUNT(*) FROM entries').fetchone()[0]

    # ----- review actions -----
    def approve(self, cid, question, answer, scope, reviewer, encoder=None):
        if scope not in SCOPES:
            raise ValueError('适用校区无效。')
        question, answer = question.strip(), answer.strip()
        if len(question) < 4 or len(answer) < 10:
            raise ValueError('问题至少4个字，答案至少10个字。')
        with self.lock, self.db() as db:
            row = db.execute('SELECT * FROM candidates WHERE id=?', (cid,)).fetchone()
            if not row:
                raise KeyError(cid)
            if row['status'] != 'pending':
                raise ValueError('这条候选已经处理过了。')
            qa_id = 'REVIEWED-' + uuid4().hex[:10]
            sources = [dict(source_key=f'web{i}', title=s.get('title', ''), url=s.get('url', ''),
                            source_type='人大官网公开页面 · 人工审核入库', published_at=s.get('date', ''),
                            limitations=f"页面日期 {s['date']}，内容可能已更新" if s.get('date') else '页面日期未知')
                       for i, s in enumerate(json.loads(row['sources']), 1)]
            text = f'适用校区：{scope}\n问题：{question}\n答案：{answer}'
            vector = encoder([text])[0] if encoder else None
            db.execute('INSERT INTO entries VALUES(?,?,?,?,?,?,?,?,?,?,?)',
                       (qa_id, cid, question, answer, scope, json.dumps(SCOPES[scope]), json.dumps(sources, ensure_ascii=False),
                        text, json.dumps(vector) if vector is not None else None, reviewer, now()))
            db.execute("UPDATE candidates SET status='approved', reviewer=?, qa_id=?, updated_at=? WHERE id=?", (reviewer, qa_id, now(), cid))
            self._vectors = None
            return qa_id

    def reject(self, cid, reviewer):
        with self.lock, self.db() as db:
            changed = db.execute("UPDATE candidates SET status='rejected', reviewer=?, updated_at=? WHERE id=? AND status='pending'",
                                 (reviewer, now(), cid)).rowcount
        if not changed:
            raise KeyError(cid)

    def withdraw(self, qa_id):
        """Take an approved entry back out of retrieval; its candidate returns to the queue."""
        with self.lock, self.db() as db:
            row = db.execute('SELECT candidate_id FROM entries WHERE qa_id=?', (qa_id,)).fetchone()
            if not row:
                raise KeyError(qa_id)
            db.execute('DELETE FROM entries WHERE qa_id=?', (qa_id,))
            db.execute("UPDATE candidates SET status='pending', qa_id=NULL, updated_at=? WHERE id=?", (now(), row['candidate_id']))
            self._vectors = None

    # ----- retrieval -----
    def search(self, query, campus, limit, encoder, query_encoder):
        """Cosine search over reviewed entries for this campus; embeds any entry still missing a vector."""
        code = CAMPUS_CODES.get(campus)
        with self.lock, self.db() as db:
            rows = [dict(r) for r in db.execute('SELECT * FROM entries')]
            missing = [r for r in rows if not r['vector']]
            if missing and encoder:
                for r, v in zip(missing, encoder([r['text'] for r in missing])):
                    r['vector'] = json.dumps(v)
                    db.execute('UPDATE entries SET vector=? WHERE qa_id=?', (r['vector'], r['qa_id']))
        rows = [r for r in rows if r['vector'] and code in json.loads(r['campus_codes'])]
        if not rows:
            return [], 0
        q = query_encoder(query)
        scored = []
        for r in rows:
            v = json.loads(r['vector'])
            score = sum(a * b for a, b in zip(q, v))
            if score >= MIN_SCORE:
                scored.append(dict(qa_id=r['qa_id'], question=r['question'], answer=r['answer'], campus_raw=f"{r['scope']}（人工审核入库）",
                                   issue='人工审核入库：来自人大官网公开页面，经工作人员审核', answer_usage='人工审核入库，保留时效提示',
                                   requires_time_caveat=True, sources=json.loads(r['sources']), score=round(score, 6),
                                   knowledge_state='reviewed'))
        scored.sort(key=lambda r: r['score'], reverse=True)
        return scored[:limit], len(rows)

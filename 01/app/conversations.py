"""Local conversation persistence. Completed turns are saved atomically."""
import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from uuid import uuid4

DEFAULT_PATH = Path(__file__).resolve().parents[1] / 'data' / 'conversations.sqlite'


class ConversationStore:
    def __init__(self, path=DEFAULT_PATH):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._guard = Lock()
        self._locks = {}
        with self.connect() as db:
            db.executescript('''
                CREATE TABLE IF NOT EXISTS conversations (
                    id TEXT PRIMARY KEY, title TEXT NOT NULL, campus TEXT NOT NULL,
                    created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS turns (
                    seq INTEGER PRIMARY KEY AUTOINCREMENT,
                    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
                    request_id TEXT NOT NULL, question TEXT NOT NULL, campus TEXT NOT NULL,
                    response TEXT NOT NULL, created_at TEXT NOT NULL,
                    UNIQUE(conversation_id, request_id));
                CREATE INDEX IF NOT EXISTS turns_conversation ON turns(conversation_id, seq);
            ''')
            if 'owner' not in [r[1] for r in db.execute('PRAGMA table_info(conversations)')]:
                db.execute('ALTER TABLE conversations ADD COLUMN owner TEXT')
            db.execute('CREATE INDEX IF NOT EXISTS conversations_owner ON conversations(owner)')
        self.path.chmod(0o600)

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA foreign_keys=ON')
        try:
            with db:
                yield db
        finally:
            db.close()

    def lock(self, conversation_id):
        with self._guard:
            return self._locks.setdefault(conversation_id, Lock())

    def create(self, campus, owner=None):
        now = datetime.now(timezone.utc).isoformat()
        item = dict(id=str(uuid4()), title='新咨询', campus=campus, created_at=now, updated_at=now)
        with self.connect() as db:
            db.execute('INSERT INTO conversations(id,title,campus,created_at,updated_at,owner) VALUES (:id,:title,:campus,:created_at,:updated_at,:owner)', item | dict(owner=owner))
        return item | dict(turn_count=0)

    def list(self, owner=None):
        with self.connect() as db:
            return [dict(r) for r in db.execute('''SELECT c.*, COUNT(t.seq) AS turn_count
                FROM conversations c LEFT JOIN turns t ON c.id=t.conversation_id
                WHERE (? IS NULL OR c.owner=?) GROUP BY c.id ORDER BY c.updated_at DESC''',(owner,owner))]

    def get(self, cid, owner=None):
        with self.connect() as db:
            row = db.execute('SELECT * FROM conversations WHERE id=? AND (? IS NULL OR owner=?)', (cid,owner,owner)).fetchone()
            if row is None:
                return None
            turns = [dict(r) for r in db.execute('SELECT request_id,question,campus,response,created_at FROM turns WHERE conversation_id=? ORDER BY seq', (cid,))]
        for turn in turns:
            turn['response'] = json.loads(turn['response'])
        return dict(row) | dict(turn_count=len(turns), turns=turns)

    def save(self, cid, request_id, question, campus, response):
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            count = db.execute('SELECT COUNT(*) FROM turns WHERE conversation_id=?', (cid,)).fetchone()[0]
            db.execute('INSERT INTO turns(conversation_id,request_id,question,campus,response,created_at) VALUES (?,?,?,?,?,?)',
                       (cid, request_id, question, campus, json.dumps(response, ensure_ascii=False), now))
            db.execute('UPDATE conversations SET title=CASE WHEN ?=0 THEN ? ELSE title END,campus=?,updated_at=? WHERE id=?',
                       (count, question[:80], campus, now, cid))

    def delete(self, cid, owner=None):
        with self.connect() as db:
            return db.execute('DELETE FROM conversations WHERE id=? AND (? IS NULL OR owner=?)', (cid,owner,owner)).rowcount > 0


def recent_context(turns, campus, max_turns=6, max_chars=12000):
    """Only the latest uninterrupted campus segment is eligible as memory."""
    result, size = [], 0
    for turn in reversed(turns):
        if turn['campus'] != campus or len(result) >= max_turns:
            break
        item = dict(question=turn['question'], answer=turn['response']['answer'])
        cost = len(item['question']) + len(item['answer'])
        if size + cost > max_chars:
            break
        result.append(item)
        size += cost
    return list(reversed(result))


def topic_context(turns, max_turns=6, max_chars=12000):
    """Across campuses, carry questions/intents only; never carry prior answers."""
    result, size = [], 0
    for turn in reversed(turns):
        response = turn['response']
        query = response.get('retrieval_query') or (response.get('trace') or {}).get('query') or turn['question']
        if len(result) >= max_turns or size + len(query) > max_chars:
            break
        result.append(dict(question=query, campus=turn['campus']))
        size += len(query)
    return list(reversed(result))

"""Private snapshots of answers the signed-in student chose to keep."""
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request


def bookmark_router(path):
    router = APIRouter(prefix='/api/bookmarks', tags=['回答收藏'])
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(path) as db:
        db.execute('''CREATE TABLE IF NOT EXISTS answer_bookmarks(
            owner TEXT NOT NULL, conversation_id TEXT NOT NULL, request_id TEXT NOT NULL,
            question TEXT NOT NULL, campus TEXT NOT NULL, answer TEXT NOT NULL, sources TEXT NOT NULL,
            created_at TEXT NOT NULL, PRIMARY KEY(owner,conversation_id,request_id))''')

    def owner(request):
        user = request.state.user
        if not user or user['role'] != 'student':
            raise HTTPException(401, detail={'message':'请使用自己的学生账号登录。'})
        return user['id']

    @router.get('')
    def listing(request: Request):
        uid = owner(request)
        with sqlite3.connect(path) as db:
            db.row_factory = sqlite3.Row
            rows = [dict(r) for r in db.execute('''SELECT conversation_id,request_id,question,campus,answer,sources,created_at
                         FROM answer_bookmarks WHERE owner=? ORDER BY created_at DESC''', (uid,))]
        for row in rows:
            row['sources'] = json.loads(row['sources'])
        return rows

    @router.put('/{conversation_id}/{request_id}')
    def save(conversation_id: UUID, request_id: UUID, request: Request):
        uid = owner(request)
        cid, rid = str(conversation_id), str(request_id)
        with sqlite3.connect(path, timeout=10) as db:
            db.execute('BEGIN IMMEDIATE')
            if db.execute('SELECT 1 FROM answer_bookmarks WHERE owner=? AND conversation_id=? AND request_id=?', (uid,cid,rid)).fetchone():
                return {'saved':True}
            row = db.execute('''SELECT t.question,t.campus,t.response FROM turns t JOIN conversations c ON t.conversation_id=c.id
                                WHERE c.id=? AND c.owner=? AND t.request_id=?''', (cid,uid,rid)).fetchone()
            if not row:
                raise HTTPException(404, detail={'message':'这条回答不存在或无权收藏。'})
            result = json.loads(row[2])
            sources = []
            for item in result.get('evidence') or []:
                for s in item.get('sources') or []:
                    src = {'title':s.get('title',''), 'url':s.get('url',''), 'label':s.get('source_type','')}
                    if src not in sources:
                        sources.append(src)
            for s in result.get('web_sources') or []:
                src = {'title':s.get('title',''), 'url':s.get('url',''), 'label':'官网联网检索 · 未经人工审核'}
                if src not in sources:
                    sources.append(src)
            db.execute('INSERT INTO answer_bookmarks VALUES(?,?,?,?,?,?,?,?)',
                       (uid,cid,rid,row[0],row[1],result['answer'],json.dumps(sources,ensure_ascii=False),datetime.now(timezone.utc).isoformat()))
        return {'saved':True}

    @router.delete('/{conversation_id}/{request_id}')
    def remove(conversation_id: UUID, request_id: UUID, request: Request):
        uid = owner(request)
        with sqlite3.connect(path) as db:
            db.execute('DELETE FROM answer_bookmarks WHERE owner=? AND conversation_id=? AND request_id=?',
                       (uid,str(conversation_id),str(request_id)))
        return {'saved':False}

    return router

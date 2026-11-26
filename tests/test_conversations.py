import os
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Event
from unittest.mock import patch
from uuid import uuid4
from fastapi.testclient import TestClient
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import create_app as _create_app
from functools import partial
create_app=partial(_create_app,auth_required=False)
from app.conversations import recent_context
from deepseek_client import DeepSeekError


class Retriever:
    def __init__(self):
        self.queries = []

    def search(self, question, campus, limit):
        self.queries.append((question, campus))
        return [dict(qa_id='a', question='如何挂失', answer='可自助挂失', campus_raw='双校区', sources=[])]

    def close(self):
        pass


class ConversationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / 'history.sqlite'
        self.retriever = Retriever()
        self.rewrites, self.generations = [], []
        def rewrite(question, campus, history, key):
            self.rewrites.append((question, campus, history))
            return '饭卡挂失后找回了，是否还能用？'
        def generate(question, campus, candidates, key):
            self.generations.append(question)
            return dict(answer='尚未补新卡时可解挂后使用。', evidence_ids=['a'])
        self.rewrite, self.generate = rewrite, generate
        self.env = patch.dict(os.environ, {'DEEPSEEK_API_KEY': 'test-only'})
        self.env.start()
        self.addCleanup(self.env.stop)

    def app(self, generator=None, rewriter=None):
        return create_app(lambda: self.retriever, generator or self.generate,
                          rewriter or self.rewrite, self.path)

    def new(self, client):
        return client.post('/api/conversations', json=dict(campus='通州校区')).json()['id']

    def ask(self, client, cid, question='饭卡丢了怎么办？', campus='通州校区', request_id=None):
        return client.post('/api/chat', json=dict(question=question, campus=campus,
            conversation_id=cid, request_id=request_id or str(uuid4())))

    def test_followup_rewrites_before_retrieval_and_new_session_isolated(self):
        with TestClient(self.app()) as c:
            cid = self.new(c)
            self.assertEqual(self.ask(c, cid).status_code, 200)
            self.assertEqual(self.rewrites, [])
            response = self.ask(c, cid, '那找回来呢？')
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()['conversation_id'], cid)
            self.assertEqual(self.rewrites[0][2][0]['question'], '饭卡丢了怎么办？')
            self.assertEqual(self.retriever.queries[-1][0], '通州校区：饭卡挂失后找回了，是否还能用？')
            self.assertEqual(self.generations[-1], self.retriever.queries[-1][0])
            self.ask(c, self.new(c), '那找回来呢？')
            self.assertEqual(len(self.rewrites), 1)
            self.assertEqual(self.retriever.queries[-1][0], '那找回来呢？')

    def test_persistence_restart_restore_and_delete(self):
        with TestClient(self.app()) as c:
            cid = self.new(c)
            self.ask(c, cid)
        with TestClient(self.app()) as c:
            rows = c.get('/api/conversations').json()
            self.assertEqual(rows[0]['turn_count'], 1)
            detail = c.get(f'/api/conversations/{cid}').json()
            self.assertEqual(detail['turns'][0]['response']['evidence'][0]['qa_id'], 'a')
            self.ask(c, cid, '那找回来呢？')
            self.assertEqual(len(self.rewrites[-1][2]), 1)
            self.assertEqual(c.delete(f'/api/conversations/{cid}').status_code, 200)
            self.assertEqual(c.get(f'/api/conversations/{cid}').status_code, 404)
            self.assertEqual(self.ask(c, cid).status_code, 404)
            self.assertEqual(c.get('/api/conversations').json(), [])

    def test_campus_switch_transfers_questions_but_not_answers(self):
        with TestClient(self.app()) as c:
            cid = self.new(c)
            self.ask(c, cid)
            response = self.ask(c, cid, '中关村怎么挂失？', '中关村校区')
            self.assertEqual(response.status_code, 200)
            self.assertEqual(len(self.rewrites), 1)
            self.assertNotIn('answer', self.rewrites[0][2][0])
            self.assertEqual(self.rewrites[0][1], '中关村校区')
            self.ask(c, cid, '那找回来呢？', '中关村校区')
            self.assertEqual(len(self.rewrites), 2)
            self.assertIn('answer', self.rewrites[-1][2][0])
            self.ask(c, cid, '回到通州怎么挂失？')
            self.assertEqual(len(self.rewrites), 3)
            self.assertTrue(all('answer' not in t for t in self.rewrites[-1][2]))

    def test_retry_is_idempotent_and_conflicting_retry_rejected(self):
        with TestClient(self.app()) as c:
            cid, rid = self.new(c), str(uuid4())
            first = self.ask(c, cid, request_id=rid)
            second = self.ask(c, cid, request_id=rid)
            self.assertEqual(first.json(), second.json())
            self.assertEqual(len(self.generations), 1)
            self.assertEqual(self.ask(c, cid, '不同问题', request_id=rid).status_code, 409)
            self.assertEqual(c.get(f'/api/conversations/{cid}').json()['turn_count'], 1)

    def test_failure_not_saved_and_failed_turn_can_retry(self):
        failed = [True]
        def generate(*args):
            if failed[0]:
                raise DeepSeekError('timeout', 'upstream_timeout', 504)
            return self.generate(*args)
        with TestClient(self.app(generator=generate)) as c:
            cid, rid = self.new(c), str(uuid4())
            self.assertEqual(self.ask(c, cid, request_id=rid).status_code, 504)
            self.assertEqual(c.get(f'/api/conversations/{cid}').json()['turn_count'], 0)
            failed[0] = False
            self.assertEqual(self.ask(c, cid, request_id=rid).status_code, 200)
            self.assertEqual(c.get(f'/api/conversations/{cid}').json()['turn_count'], 1)

    def test_concurrent_same_session_rejected(self):
        entered, release = Event(), Event()
        def generate(*args):
            entered.set()
            self.assertTrue(release.wait(5))
            return self.generate(*args)
        with TestClient(self.app(generator=generate)) as c, ThreadPoolExecutor(1) as pool:
            cid = self.new(c)
            future = pool.submit(self.ask, c, cid)
            self.assertTrue(entered.wait(5))
            try:
                self.assertEqual(self.ask(c, cid).status_code, 409)
                self.assertEqual(c.delete(f'/api/conversations/{cid}').status_code, 409)
            finally:
                release.set()
            self.assertEqual(future.result().status_code, 200)

    def test_memory_bounded_and_malformed_rewrite_never_searches(self):
        turns = [dict(question=str(i), campus='通州校区', response=dict(answer='a')) for i in range(20)]
        self.assertEqual([x['question'] for x in recent_context(turns, '通州校区')], list(map(str, range(14, 20))))
        self.assertLessEqual(sum(len(t['question']) + len(t['answer']) for t in recent_context(turns, '通州校区', max_chars=6)), 6)
        with TestClient(self.app(rewriter=lambda *args: '')) as c:
            cid = self.new(c)
            self.ask(c, cid)
            self.assertEqual(self.ask(c, cid, '那找回来呢？').status_code, 502)
            self.assertEqual(len(self.retriever.queries), 1)
            self.assertEqual(c.get(f'/api/conversations/{cid}').json()['turn_count'], 1)


if __name__ == '__main__':
    unittest.main()

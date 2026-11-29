"""Ticket rating, reviewed-knowledge loop and photo demo. No network, no API key."""
import hashlib
import math
import os
import sys
import tempfile
import unittest
from functools import partial
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from logistics.main import create_app as logistics_app
from app.main import create_app as _assistant_app
from app.knowledge_review import KnowledgeReview, normalise

assistant_app = partial(_assistant_app, auth_required=False)


class Rating(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(self.temp.cleanup)
        self.client = TestClient(logistics_app(Path(self.temp.name) / 'b.sqlite'))
        self.addCleanup(self.client.close)
        self.h = {}
        for u in ('student01', 'student02', 'staff01'):
            self.h[u] = {'Authorization': 'Bearer ' + self.client.post('/api/login', json={'username': u, 'password': 'Demo123!'}).json()['token']}
        self.t = self.client.post('/api/tickets', json=dict(campus='通州校区', location='学宿1号楼203室', description='水龙头持续漏水。',
                                  request_id=str(uuid4()), confirmed=True), headers=self.h['student01']).json()

    def move(self, user, action, **extra):
        r = self.client.post(f"/api/tickets/{self.t['id']}/transitions", json=dict(action=action, version=self.t['version'], **extra), headers=self.h[user])
        self.assertEqual(r.status_code, 200, r.text)
        self.t = r.json()

    def rate(self, user, **body):
        return self.client.post(f"/api/tickets/{self.t['id']}/rating", json=body, headers=self.h[user])

    def test_rating_only_after_close_once_and_by_owner(self):
        self.assertEqual(self.rate('student01', score=5).status_code, 409)
        self.move('staff01', 'accept'); self.move('staff01', 'start', assignee='张师傅'); self.move('staff01', 'resolve', note='更换阀芯，已不漏水。')
        self.move('student01', 'close')
        self.assertEqual(self.rate('student01', score=6).status_code, 422)
        self.assertEqual(self.rate('staff01', score=5).status_code, 403)
        self.assertEqual(self.rate('student02', score=5).status_code, 404)
        ok = self.rate('student01', score=5, comment='很及时')
        self.assertEqual(ok.status_code, 200, ok.text)
        self.assertEqual(ok.json()['rating']['score'], 5)
        self.assertEqual(self.rate('student01', score=4).status_code, 409)
        staff_view = self.client.get(f"/api/tickets/{self.t['id']}", headers=self.h['staff01']).json()
        self.assertEqual(staff_view['rating']['comment'], '很及时')

    def test_note_length_is_enforced_server_side(self):
        self.move('staff01', 'accept'); self.move('staff01', 'start', assignee='张师傅')
        r = self.client.post(f"/api/tickets/{self.t['id']}/transitions", json=dict(action='resolve', version=self.t['version'], note='完美'), headers=self.h['staff01'])
        self.assertEqual(r.status_code, 422)


def embed(text):
    """Deterministic toy embedding: character-bigram hashing, normalised."""
    v = [0.0] * 64
    for a, b in zip(text, text[1:]):
        v[int(hashlib.md5((a + b).encode()).hexdigest(), 16) % 64] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1
    return [x / n for x in v]


class ToyRetriever:
    """No base knowledge; exposes encode() like LocalRetriever."""
    def search(self, *args):
        return []

    def encode(self, texts, query=False):
        return [embed(t.replace('问题：', '').replace('答案：', '')) for t in texts]

    def close(self):
        pass


SOURCES = [dict(web_id='W1', title='图灵班介绍', url='https://news.ruc.edu.cn/1.html', date='2023-09-05', site='教务处', full_text=True)]


class ReviewStore(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(self.temp.cleanup)
        self.store = KnowledgeReview(Path(self.temp.name) / 'r.sqlite')

    def test_dedupes_repeated_questions_and_strips_campus_prefix(self):
        a = self.store.record('中关村校区：介绍一下图灵班？', '答案一', '中关村校区', SOURCES)
        b = self.store.record('介绍一下 图灵班', '答案二', '通州校区', SOURCES)
        self.assertNotEqual(a, b)
        again = self.store.record('介绍一下 图灵班', '答案三', '中关村校区', SOURCES)
        self.assertEqual(again, a)
        pending = {r['id']: r for r in self.store.listing()['pending']}
        self.assertEqual((len(pending), pending[a]['asked'], pending[a]['question']), (2, 2, '介绍一下图灵班？'))
        self.assertEqual((pending[b]['asked'], pending[b]['campus'], pending[b]['answer']), (1, '通州校区', '答案二'))
        self.assertEqual(normalise('通州校区：饭卡？'), '饭卡')

    def test_approve_reject_withdraw(self):
        cid = self.store.record('介绍一下图灵班', '图灵班是信息学院的计算机拔尖人才培养项目。', '中关村校区', SOURCES)
        with self.assertRaises(ValueError):
            self.store.approve(cid, '图灵班', '太短', '全部校区', 'r')
        qa = self.store.approve(cid, '人大图灵班是什么？', '图灵班是信息学院的计算机拔尖人才培养项目。', '中关村校区', 'r', ToyRetriever().encode)
        listing = self.store.listing()
        self.assertEqual((listing['pending'], listing['entries'][0]['qa_id']), ([], qa))
        self.assertEqual(listing['entries'][0]['sources'][0]['url'], 'https://news.ruc.edu.cn/1.html')
        with self.assertRaises(ValueError):
            self.store.approve(cid, '人大图灵班是什么？', '图灵班是信息学院的计算机拔尖人才培养项目。', '全部校区', 'r')
        self.store.withdraw(qa)
        self.assertEqual(len(self.store.listing()['pending']), 1)
        self.store.reject(cid, 'r')
        with self.assertRaises(KeyError):
            self.store.reject(cid, 'r')


class ReviewLoopApi(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(self.temp.cleanup)
        env = patch.dict(os.environ, {'DEEPSEEK_API_KEY': 'test-only'}); env.start(); self.addCleanup(env.stop)
        self.generated = []

        def generate(question, campus, candidates, key):
            self.generated.append([c['qa_id'] for c in candidates])
            return dict(answer='根据审核知识回答。', evidence_ids=[c['qa_id'] for c in candidates][:1])

        def web(*args):
            return dict(keywords=['图灵班'], keyword_ms=1.0,
                        found=dict(pages=[dict(SOURCES[0], content='...')], keyword='图灵班', result_count=1, search_ms=1.0, fetch_ms=1.0),
                        result=dict(answer='图灵班是信息学院的计算机拔尖人才培养项目。', web_ids=['W1']), generation_ms=1.0)
        self.app = assistant_app(lambda: ToyRetriever(), generate, store_path=Path(self.temp.name) / 'h.sqlite', web_fallback=web)

    def ask(self, client, question, campus='中关村校区'):
        r = client.post('/api/chat', json=dict(question=question, campus=campus))
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()

    def test_web_answer_is_queued_then_approved_answer_is_retrieved(self):
        with TestClient(self.app) as c:
            first = self.ask(c, '介绍一下人大图灵班')
            self.assertEqual(first['answer_source'], 'web')
            pending = c.get('/api/knowledge/review').json()['pending']
            self.assertEqual(len(pending), 1)
            approved = c.post(f"/api/knowledge/review/{pending[0]['id']}/approve",
                              json=dict(question='介绍一下人大图灵班', answer='图灵班是信息学院的计算机拔尖人才培养项目。', scope='全部校区'))
            self.assertEqual(approved.status_code, 200, approved.text)
            qa_id = approved.json()['qa_id']
            second = self.ask(c, '介绍一下人大图灵班')
            self.assertEqual((second['answer_source'], second['evidence'][0]['qa_id']), ('knowledge', qa_id))
            self.assertIn('人工审核入库', second['evidence'][0]['sources'][0]['source_type'])
            # Scope is respected: an entry limited to 通州 is not retrieved for 中关村.
            c.post(f'/api/knowledge/entries/{qa_id}/withdraw')
            again = c.get('/api/knowledge/review').json()['pending'][0]
            c.post(f"/api/knowledge/review/{again['id']}/approve", json=dict(question='介绍一下人大图灵班', answer='图灵班是信息学院的计算机拔尖人才培养项目。', scope='通州校区'))
            self.assertEqual(self.ask(c, '介绍一下人大图灵班')['answer_source'], 'web')

    def test_unrelated_question_does_not_pick_up_reviewed_entry(self):
        with TestClient(self.app) as c:
            self.ask(c, '介绍一下人大图灵班')
            cid = c.get('/api/knowledge/review').json()['pending'][0]['id']
            c.post(f'/api/knowledge/review/{cid}/approve', json=dict(question='介绍一下人大图灵班', answer='图灵班是信息学院的计算机拔尖人才培养项目。', scope='全部校区'))
            self.generated.clear()
            self.ask(c, '明德楼几点开门')
            self.assertEqual(self.generated, [])


class PhotoDemo(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(self.temp.cleanup)

    def test_validates_image_and_labels_demo_mode(self):
        png = b'\x89PNG\r\n\x1a\n' + b'0' * 32
        with TestClient(assistant_app(lambda: ToyRetriever(), store_path=Path(self.temp.name) / 'h.sqlite')) as c:
            r = c.post('/api/vision/repair-demo?name=desk_light.png', content=png)
            self.assertEqual(r.status_code, 200)
            self.assertEqual((r.json()['mode'], r.json()['result']['part']), ('demo', '宿舍顶灯'))
            self.assertIn('演示模式', r.json()['notice'])
            self.assertEqual(c.post('/api/vision/repair-demo?name=x.png', content=png).json()['result']['category'], '给排水')
            self.assertEqual(c.post('/api/vision/repair-demo?name=x.gif', content=b'GIF89a').status_code, 415)


if __name__ == '__main__':
    unittest.main()

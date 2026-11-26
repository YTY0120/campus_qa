import os
import sys
import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import create_app as _create_app
from functools import partial
create_app=partial(_create_app,auth_required=False)
from deepseek_client import DeepSeekError


class FakeRetriever:
    def __init__(self):
        self.closed = False
        self.calls = 0
        self.records = [dict(qa_id='a', question='如何挂失', campus_raw='双校区',
            issue='试用限制', sources=[dict(source_key='card', title='指南',
            url='https://example.edu.cn', source_type='学校官方，正文已读取', limitations='资料限制')])]

    def search(self, *args):
        self.calls += 1
        return self.records

    def close(self):
        self.closed = True


class APITests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.retriever = FakeRetriever()
        self.generated = 0
        def generate(*args):
            self.generated += 1
            return dict(answer='可挂失。', evidence_ids=['a'])
        self.generate = generate
        self.body = dict(question='饭卡丢了怎么办？', campus='通州校区')

    def make_app(self, *args):
        return create_app(*args, store_path=Path(self.temp.name) / "history.sqlite")

    def test_reuses_retriever_and_closes_it(self):
        with patch.dict(os.environ, {'DEEPSEEK_API_KEY': 'test-only'}):
            with TestClient(self.make_app(lambda: self.retriever, self.generate)) as client:
                for _ in range(2):
                    response = client.post('/api/chat', json=self.body)
                    self.assertEqual(response.status_code, 200)
                    data = response.json()
                    self.assertEqual(data['status'], 'answered')
                    self.assertEqual(data['evidence'][0]['sources'][0]['limitations'], '资料限制')
                    self.assertNotIn('test-only', response.text)
                self.assertEqual(self.retriever.calls, 2)
                self.assertFalse(self.retriever.closed)
            self.assertTrue(self.retriever.closed)

    def test_trace_marks_only_declared_evidence(self):
        self.retriever.records[0].update(answer='通过自助机挂失', score=0.657)
        self.retriever.records.append(dict(self.retriever.records[0], qa_id='b', score=0.4))
        def traced(*args):
            return self.retriever.records, dict(engine='Qdrant 本地模式', collection='trial',
                embedding_model='test', dimension=512, metric='cosine', collection_count=38,
                eligible_count=35, top_k=3, query_prefix='前缀', steps=[])
        self.retriever.search_with_trace = traced
        with patch.dict(os.environ, {'DEEPSEEK_API_KEY': 'test-only'}):
            with TestClient(self.make_app(lambda: self.retriever, self.generate)) as client:
                data=client.post('/api/chat',json=self.body).json()
                trace=data['trace']
                self.assertEqual([r['used'] for r in trace['candidates']],[True,False])
                self.assertEqual(trace['candidates'][0]['score'],0.657)
                self.assertEqual(trace['steps'][0]['key'],'generation')
                self.assertGreaterEqual(trace['total_ms'],0)
                self.assertEqual(trace['campus'],'通州校区')
                self.assertNotIn('test-only',str(data))

    def test_sse_status_and_final_result(self):
        with patch.dict(os.environ, {'DEEPSEEK_API_KEY': 'test-only'}):
            with TestClient(self.make_app(lambda:self.retriever,self.generate)) as c:
                response=c.post('/api/chat/stream',json=self.body)
                self.assertEqual(response.status_code,200)
                self.assertIn('event: status',response.text)
                self.assertIn('event: result',response.text)
                self.assertNotIn('event: error',response.text)

    def test_validation(self):
        with TestClient(self.make_app(lambda: self.retriever, self.generate)) as client:
            for body in [dict(question='   ', campus='通州校区'),
                         dict(question='问题', campus='不存在'),
                         self.body | dict(limit=0)]:
                self.assertEqual(client.post('/api/chat', json=body).status_code, 422)
            self.assertEqual(self.retriever.calls, 0)

    def test_missing_key(self):
        with patch.dict(os.environ, {'DEEPSEEK_API_KEY': ''}):
            with TestClient(self.make_app(lambda: self.retriever, self.generate)) as client:
                self.assertEqual(client.get('/api/health').json()['status'], 'missing_api_key')
                self.assertEqual(client.post('/api/chat', json=self.body).status_code, 503)
                self.assertEqual(self.retriever.calls, 0)

    def test_no_data_does_not_call_model(self):
        self.retriever.records = []
        with patch.dict(os.environ, {'DEEPSEEK_API_KEY': 'test-only'}):
            with TestClient(self.make_app(lambda: self.retriever, self.generate)) as client:
                response = client.post('/api/chat', json=self.body)
                self.assertEqual(response.json()['status'], 'no_evidence')
                self.assertEqual(self.generated, 0)

    def test_timeout(self):
        def timeout(*args):
            raise DeepSeekError('请求超时', 'upstream_timeout', 504)
        with patch.dict(os.environ, {'DEEPSEEK_API_KEY': 'test-only'}):
            with TestClient(self.make_app(lambda: self.retriever, timeout)) as client:
                response = client.post('/api/chat', json=self.body)
                self.assertEqual(response.status_code, 504)
                self.assertEqual(response.json()['detail']['code'], 'upstream_timeout')

    def test_changed_index(self):
        def changed(*args):
            raise ValueError('changed')
        self.retriever.search = changed
        with patch.dict(os.environ, {'DEEPSEEK_API_KEY': 'test-only'}):
            with TestClient(self.make_app(lambda: self.retriever, self.generate)) as client:
                self.assertEqual(client.post('/api/chat', json=self.body).status_code, 409)


if __name__ == '__main__':
    unittest.main()

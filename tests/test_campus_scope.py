import os
import sys
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4
from unittest.mock import patch
from fastapi.testclient import TestClient
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.campus_scope import explicit_campus
from app.main import create_app as _create_app
from functools import partial
create_app=partial(_create_app,auth_required=False)


class CampusScopeTests(unittest.TestCase):
    def test_explicit_campus_resolution(self):
        self.assertEqual(explicit_campus('中关村呢'), ('中关村校区', False))
        self.assertEqual(explicit_campus('那苏州校区呢？'), ('苏州校区', False))
        self.assertEqual(explicit_campus('不是通州，是中关村'), ('中关村校区', False))
        self.assertEqual(explicit_campus('中关村和通州都说下'), (None, True))
        self.assertEqual(explicit_campus('不是通州'), (None, True))
        self.assertEqual(explicit_campus('饭卡丢了怎么办'), (None, False))

    def test_cross_campus_followup_filters_new_campus_without_carrying_phone(self):
        queries, rewrites = [], []
        class Retriever:
            def close(self):
                pass
            def search_with_trace(self, query, campus, limit):
                queries.append((query, campus))
                phone = '010-80688068' if campus == '通州校区' else '010-62516251'
                return [dict(qa_id=campus, question='饭卡刷不了联系哪个IT电话', answer=phone,
                    campus_raw=campus, score=0.8, sources=[])], dict(engine='test', collection='test',
                    embedding_model='test', dimension=512, metric='cosine', collection_count=2,
                    eligible_count=1, top_k=limit, query_prefix='', steps=[])
        def rewrite(question, campus, history, key):
            rewrites.append((campus, history))
            return f'{campus}饭卡刷不了，应该联系哪个IT电话？'
        def generate(question, campus, candidates, key):
            return dict(answer=candidates[0]['answer'], evidence_ids=[campus])
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {'DEEPSEEK_API_KEY':'test'}):
            with TestClient(create_app(Retriever, generate, rewrite, Path(directory)/'history.sqlite')) as c:
                cid = c.post('/api/conversations', json={'campus':'通州校区'}).json()['id']
                def ask(q, campus='通州校区', rid=None):
                    return c.post('/api/chat', json=dict(question=q, campus=campus,
                        conversation_id=cid, request_id=rid or str(uuid4())))
                self.assertEqual(ask('饭卡刷不了，应该联系哪个IT电话？').json()['answer'], '010-80688068')
                rid = str(uuid4())
                result = ask('中关村呢', rid=rid).json()
                self.assertEqual(result['campus'], '中关村校区')
                self.assertEqual(result['requested_campus'], '通州校区')
                self.assertEqual(result['answer'], '010-62516251')
                self.assertEqual(queries[-1][1], '中关村校区')
                self.assertIn('饭卡刷不了', queries[-1][0])
                self.assertEqual(rewrites[-1][0], '中关村校区')
                self.assertTrue(all('answer' not in h for h in rewrites[-1][1]))
                self.assertNotIn('010-80688068', str(rewrites[-1][1]))
                self.assertEqual(result['trace']['context_mode'], 'topic_transfer')
                self.assertIn('不沿用其他校区', result['trace']['steps'][0]['detail'])
                self.assertEqual(ask('中关村呢', rid=rid).json(), result)
                self.assertEqual(len(queries), 2)
                detail = c.get(f'/api/conversations/{cid}').json()
                self.assertEqual(detail['campus'], '中关村校区')
                self.assertEqual(detail['turns'][-1]['campus'], '中关村校区')
                back = ask('那通州呢', campus='中关村校区').json()
                self.assertEqual(back['answer'], '010-80688068')
                self.assertIn('饭卡刷不了', rewrites[-1][1][-1]['question'])
                count = len(queries)
                clarify = ask('通州和中关村呢').json()
                self.assertEqual(clarify['status'], 'needs_clarification')
                self.assertEqual(len(queries), count)

    def test_rewriter_cannot_change_resolved_campus(self):
        class Retriever:
            calls = 0
            def close(self):
                pass
            def search(self, *args):
                self.calls += 1
                return []
        retriever=Retriever()
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {'DEEPSEEK_API_KEY':'test'}):
            with TestClient(create_app(lambda:retriever, rewriter=lambda *args:'通州校区饭卡IT电话', store_path=Path(directory)/'test.sqlite')) as c:
                cid=c.post('/api/conversations',json={'campus':'通州校区'}).json()['id']
                c.post('/api/chat',json=dict(question='饭卡IT电话',campus='通州校区',conversation_id=cid,request_id=str(uuid4())))
                response=c.post('/api/chat',json=dict(question='中关村呢',campus='通州校区',conversation_id=cid,request_id=str(uuid4())))
                self.assertEqual(response.status_code,502)
                self.assertEqual(retriever.calls,1)

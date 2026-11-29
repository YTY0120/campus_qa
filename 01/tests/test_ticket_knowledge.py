"""Test the same ticket, staff review and student retrieval endpoints used by the UI."""
import httpx
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient
from app.main import create_app
from app.local_demo import DemoRetriever, answer, rewrite
from logistics.main import create_app as logistics_app


class TicketKnowledge(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        root = Path(self.directory.name)
        self.business = TestClient(logistics_app(root / 'business.sqlite'))
        self.addCleanup(self.business.close)

        def transport(request):
            r = self.business.request(request.method, request.url.raw_path.decode(),
                                      headers=dict(request.headers), content=request.content)
            return httpx.Response(r.status_code, content=r.content, headers=dict(r.headers))

        network = httpx.Client(transport=httpx.MockTransport(transport))
        self.addCleanup(network.close)
        self.client = self.enterContext(TestClient(create_app(DemoRetriever, answer, rewrite,
                                   store_path=root / 'history.sqlite', logistics_client=network, local_demo=True)))
        self.auth = {}
        for name in ('student01', 'staff01', 'staff02'):
            token = self.business.post('/api/login', json={'username':name,'password':'Demo123!'}).json()['token']
            self.auth[name] = {'Authorization':'Bearer ' + token}
        self.ticket = self.business.post('/api/tickets', headers=self.auth['student01'], json={
            'campus':'通州校区','location':'学宿1号楼203室','description':'投影仪提示无信号，需要检查。',
            'confirmed':True,'request_id':str(uuid4())}).json()
        self.draft = {'question':'教室投影仪提示无信号怎么办？',
                      'answer':'核对所用视频线和信号源选择，仍无画面时请联系维修人员。'}

    def test_closed_only_restricted_idempotent_approval_and_atomic_revision(self):
        tid = self.ticket['id']
        url = '/api/knowledge/tickets/' + tid + '/draft'
        self.assertEqual(self.client.post(url, headers=self.auth['student01'], json=self.draft).status_code, 403)
        self.assertEqual(self.client.post(url, headers=self.auth['staff02'], json=self.draft).status_code, 404)
        self.assertEqual(self.client.post(url, headers=self.auth['staff01'], json=self.draft).status_code, 422)
        for who, act, extra in [('staff01','accept',{}), ('staff01','start',{'assignee':'演示维修员'}),
                                ('staff01','resolve',{'note':'更换了演示接线，画面恢复。'}), ('student01','close',{})]:
            self.ticket = self.business.post('/api/tickets/' + tid + '/transitions', headers=self.auth[who],
                         json={'version':self.ticket['version'], 'action':act, **extra}).json()
        forbidden = dict(self.draft, answer='请把问题报告给学生家长，电话为13800000001。')
        self.assertEqual(self.client.post(url, headers=self.auth['staff01'], json=forbidden).status_code, 422)
        d = self.client.post(url, headers=self.auth['staff01'], json=self.draft).json()
        cid = d['candidate_id']
        self.assertTrue(d['created'])
        self.assertFalse(self.client.post(url, headers=self.auth['staff01'], json=self.draft).json()['created'])
        self.assertEqual((d['pending'][0]['source_kind'], d['entries']), ('ticket', []))
        self.assertEqual(self.client.get('/api/knowledge/review', headers=self.auth['staff02']).json()['pending'], [])
        approve = '/api/knowledge/review/' + cid + '/approve'
        data = dict(self.draft, scope=['通州校区','中关村校区'])
        self.assertEqual(self.client.post(approve, headers=self.auth['staff02'], json=data).status_code, 404)
        v1 = self.client.post(approve, headers=self.auth['staff01'], json=data).json()
        self.assertEqual(len(v1['entries']), 1)
        def ask(campus):
            reply = self.client.post('/api/chat', headers=self.auth['student01'],
                                     json={'question':self.draft['question'],'campus':campus})
            self.assertEqual(reply.status_code, 200, reply.text)
            return reply.json()
        for campus in ('通州校区','中关村校区'):
            response = ask(campus)
            evidence = response['evidence'][0]
            self.assertEqual(evidence['qa_id'], v1['qa_id'])
            self.assertIn('后勤处理经验', evidence['sources'][0]['source_type'])
            self.assertEqual(evidence['sources'][0]['url'], '')
            self.assertNotIn(tid, json.dumps(response, ensure_ascii=False))
            self.assertNotIn('203室', json.dumps(response, ensure_ascii=False))
        self.assertFalse(ask('苏州校区')['evidence'])
        revised = dict(data, current_qa_id=v1['qa_id'], scope=['通州校区'],
                       answer='请先检查显示源并连接好视频线，仍无法使用时请联系维修服务。')
        v2 = self.client.post(approve, headers=self.auth['staff01'], json=revised).json()
        self.assertNotEqual(v1['qa_id'], v2['qa_id'])
        self.assertEqual(len(v2['entries']), 1)
        versions = v2['entries'][0]['versions']
        self.assertEqual([v['version'] for v in versions], [2,1])
        self.assertTrue(versions[1]['retired_at'])
        self.assertEqual(self.client.post(approve, headers=self.auth['staff01'], json=revised).status_code, 409)
        self.assertEqual(ask('通州校区')['evidence'][0]['qa_id'], v2['qa_id'])
        self.assertNotIn(v1['qa_id'], [e['qa_id'] for e in ask('中关村校区')['evidence']])
        r = self.client.post('/api/knowledge/entries/' + v2['qa_id'] + '/withdraw', headers=self.auth['staff01'])
        self.assertEqual(len(r.json()['pending'][0]['versions']), 2)
        self.assertNotIn(v2['qa_id'], [e['qa_id'] for e in ask('通州校区')['evidence']])

    def test_upgrades_preversioned_database_without_losing_published_entry(self):
        from app.knowledge_review import KnowledgeReview
        path = Path(self.directory.name) / 'legacy.sqlite'
        with sqlite3.connect(path) as db:
            db.executescript("""
              CREATE TABLE candidates(id TEXT PRIMARY KEY,question TEXT,norm TEXT,answer TEXT,campus TEXT,
                  sources TEXT,asked INTEGER,status TEXT,reviewer TEXT,qa_id TEXT,created_at TEXT,updated_at TEXT);
              CREATE TABLE entries(qa_id TEXT PRIMARY KEY,candidate_id TEXT,question TEXT,answer TEXT,
                  scope TEXT,campus_codes TEXT,sources TEXT,text TEXT,vector TEXT,reviewer TEXT,created_at TEXT);
            """)
            db.execute("INSERT INTO candidates VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", ('c','示例问题','q','可用答案','通州校区','[]',1,'approved','演示审核员','q','2020','2020'))
            db.execute("INSERT INTO entries VALUES(?,?,?,?,?,?,?,?,?,?,?)", ('q','c','示例问题','可用答案','通州校区','["tongzhou"]','[]','示例材料','[0,1]','演示审核员','2020'))
        upgraded = KnowledgeReview(path, 'demonstration')
        self.assertEqual(upgraded.listing()['entries'][0]['versions'][0]['version'], 1)
        matches, _ = upgraded.search('示例', '通州校区', 1, lambda _: [[1.,0.]], lambda _: [1.,0.])
        self.assertEqual(matches[0]['score'], 1.)
        self.assertEqual(len(KnowledgeReview(path, 'demonstration').listing()['entries'][0]['versions']), 1)

    def test_coverage_is_counted_per_campus_and_document(self):
        data = self.client.get('/api/knowledge/coverage', headers=self.auth['staff01']).json()['items']
        self.assertEqual(len(data), 38)
        self.assertEqual([sum(campus in item['campuses'] for item in data)
                          for campus in ('通州校区','中关村校区','苏州校区')], [34,30,0])
        self.assertTrue(any(item['sources'] for item in data))

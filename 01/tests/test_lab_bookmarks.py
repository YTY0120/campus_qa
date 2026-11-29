"""Exercise the student lab and private answer snapshots using authenticated HTTP."""
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient

from app.local_demo import DemoRetriever, answer, rewrite
from app.main import create_app
from logistics.main import create_app as logistics_app


class LabAndBookmarks(TestCase):
    def setUp(self):
        tmp = self.enterContext(TemporaryDirectory())
        root = Path(tmp)
        self.business = self.enterContext(TestClient(logistics_app(root / 'logistics.sqlite')))

        def forward(request):
            r = self.business.request(request.method, request.url.raw_path.decode(),
                                     headers=dict(request.headers), content=request.content)
            return httpx.Response(r.status_code, content=r.content, headers=dict(r.headers))

        network = self.enterContext(httpx.Client(transport=httpx.MockTransport(forward)))
        self.client = self.enterContext(TestClient(create_app(DemoRetriever, answer, rewrite,
                    logistics_client=network, store_path=root / 'fresh' / 'history.sqlite', local_demo=True)))
        self.users = {}
        for name in ('student01', 'student02', 'staff01'):
            token = self.business.post('/api/login', json={'username':name,'password':'Demo123!'}).json()['token']
            self.users[name] = {'Authorization':'Bearer ' + token}

    def test_authenticated_live_scenarios_leave_no_records(self):
        c = self.client
        h = self.users['student01']
        fixtures = [
            ('中关村校区在哪里补办饭卡？', '通州校区','中关村校区','knowledge'),
            ('从中关村东门到图书馆怎么走？', '通州校区','中关村校区','map'),
            ('宿舍水龙头漏水，帮我报修', '通州校区','通州校区','repair'),
            ('中关村呢？', '通州校区','中关村校区','followup'),
            ('今天通州有哪些教室第三、四节连续空闲？', '中关村校区','通州校区','rooms'),
            ('今天通州维修服务的值班岗位是谁？', '通州校区','通州校区','duties'),
            ('通州学宿1号楼停水了，有故障通报吗？', '通州校区','通州校区','incidents'),
        ]
        self.assertEqual(c.post('/api/chat?evaluation=true',json={'campus':'通州校区','question':'报修'}).status_code,401)
        for q, campus, target, mode in fixtures:
            with self.subTest(q=q):
                params = {'evaluation':'true'}
                if mode == 'followup':
                    params.update(previous_campus='通州校区', previous_question='通州饭卡刷不了联系谁？')
                r = c.post('/api/chat', params=params, headers=h, json={'campus':campus,'question':q})
                self.assertEqual(r.status_code, 200, r.text)
                a = r.json()
                self.assertEqual((a['campus'], a['status']), (target,'answered'), a['answer'])
                if mode == 'repair':
                    self.assertEqual((a['action'],a['repair_mode']),('repair','create'))
                elif mode == 'map':
                    self.assertEqual(a['action'],'map')
                    self.assertTrue(a['navigation']['route'])
                elif mode in ('knowledge','followup'):
                    self.assertTrue(a['evidence'])
                    if mode == 'followup':
                        self.assertIn('刷不了',a['retrieval_query'])
                else:
                    self.assertEqual(a['service_kind'], mode)
                self.assertIsNone(a['conversation_id'])
        pref = {'kind':'reply_style','content':'回答简洁'}
        stored = c.put('/api/memories',headers=h,json=pref)
        self.assertEqual(stored.status_code,200,stored.text)
        c.post('/api/chat?evaluation=true',headers=h,json={'campus':'通州校区','question':'忘掉我的所有记忆'})
        self.assertEqual(c.get('/api/memories',headers=h).json(),stored.json())
        self.assertFalse(c.get('/api/conversations',headers=h).json())
        self.assertFalse(self.business.get('/api/tickets',headers=h).json())
        self.assertFalse(c.get('/api/knowledge/review',headers=self.users['staff01']).json()['pending'])

    def test_bookmark_private_snapshot_survives_original_deletion(self):
        c = self.client
        owner, other = self.users['student01'], self.users['student02']
        q = '中关村校区在哪里补办饭卡？'
        cid = c.post('/api/conversations', headers=owner, json={'campus':'通州校区'}).json()['id']
        rid = str(uuid4())
        r = c.post('/api/chat',headers=owner,json={'question':q,'campus':'通州校区','conversation_id':cid,'request_id':rid}).json()
        url = f'/api/bookmarks/{cid}/{rid}'
        self.assertEqual(c.put(url,headers=other).status_code,404)
        self.assertEqual(c.put(url,headers=owner).status_code,200)
        self.assertEqual(c.put(url,headers=owner).status_code,200)
        self.assertEqual(c.get('/api/bookmarks',headers=other).json(), [])
        c.delete(url, headers=other)
        items = c.get('/api/bookmarks',headers=owner).json()
        self.assertEqual(len(items),1)
        self.assertEqual((items[0]['question'],items[0]['campus'],items[0]['answer']),(q,'中关村校区',r['answer']))
        self.assertEqual(items[0]['sources'][0]['url'], r['evidence'][0]['sources'][0]['url'])
        self.assertEqual(c.delete('/api/conversations/'+cid, headers=owner).status_code,200)
        self.assertEqual(c.get('/api/bookmarks',headers=owner).json(), items)
        self.assertEqual(c.delete(url,headers=owner).status_code,200)
        self.assertEqual(c.get('/api/bookmarks',headers=owner).json(), [])

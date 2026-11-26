import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4
import httpx
from fastapi.testclient import TestClient
from logistics.main import create_app as logistics_app
from app.main import create_app
from app.conversations import ConversationStore

class Retriever:
    def close(self):pass
    def search(self,*args):raise AssertionError('No paid model or retrieval is needed')

class UnifiedAuthTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        self.legacy=ConversationStore(self.root/'chat.sqlite').create('通州校区')['id']
        self.business=TestClient(logistics_app(self.root/'business.sqlite'));self.addCleanup(self.business.close)
        def request(r):
            response=self.business.request(r.method,r.url.path+('?' + r.url.query.decode() if r.url.query else ''),content=r.content,headers=dict(r.headers))
            return httpx.Response(response.status_code,content=response.content,headers=response.headers)
        self.http=httpx.Client(transport=httpx.MockTransport(request));self.addCleanup(self.http.close)
        self.client=TestClient(create_app(Retriever,store_path=self.root/'chat.sqlite',logistics_client=self.http,repair_extractor=lambda *a:{'intent':'submit','description':'宿舍水龙头持续漏水，需要维修'}))
        self.client.__enter__();self.addCleanup(self.client.__exit__,None,None,None)
    def login(self,name='student01'):
        r=self.client.post('/api/auth/login',json={'username':name,'password':'Demo123!'})
        self.assertEqual(r.status_code,200,r.text)
        return {'Authorization':'Bearer '+r.json()['token']},r.json()['user']
    def test_required_auth_and_role(self):
        for path in ['/api/conversations','/api/maps','/api/auth/me','/api/logistics/tickets']:
            self.assertEqual(self.client.get(path).status_code,401)
        self.assertEqual(self.client.post('/api/chat',json={'question':'怎么走','campus':'通州校区'}).status_code,401)
        self.assertEqual(self.client.post('/api/auth/login',json={'username':'student01','password':'wrong'}).status_code,401)
        self.assertEqual(self.client.post('/api/auth/login',json={'username':'staff01','password':'Demo123!'}).status_code,403)
        h,u=self.login();self.assertEqual(u['profile']['dorm_room'],'203室')
        self.assertEqual(self.client.get('/api/logistics/me',headers=h).json()['id'],u['id'])
        self.assertNotIn('password',json.dumps(u));self.assertNotIn('salt',json.dumps(u))
    def test_conversations_are_private_and_legacy_is_preserved(self):
        a,_=self.login();b,_=self.login('student02')
        self.assertEqual(self.client.get('/api/conversations',headers=a).json(),[])
        cid=self.client.post('/api/conversations',json={'campus':'通州校区'},headers=a).json()['id']
        body={'question':'从西南门到禾园食堂怎么走？','campus':'通州校区','conversation_id':cid,'request_id':str(uuid4())}
        self.assertEqual(self.client.post('/api/chat',json=body,headers=a).status_code,200)
        self.assertEqual(self.client.get('/api/conversations',headers=b).json(),[])
        for path in [cid,self.legacy]:
            self.assertEqual(self.client.get('/api/conversations/'+path,headers=b).status_code,404)
            self.assertEqual(self.client.delete('/api/conversations/'+path,headers=b).status_code,404)
        self.assertEqual(self.client.post('/api/chat',json=body,headers=b).status_code,404)
        self.assertIsNotNone(ConversationStore(self.root/'chat.sqlite').get(self.legacy))
    def test_profile_persists_and_ticket_identity_is_server_supplied(self):
        a,u=self.login();b,v=self.login('student02')
        data={k:x for k,x in u['profile'].items() if k!='student_id'};data['dorm_room']='305室';data['phone']='13800000009'
        self.assertEqual(self.client.put('/api/auth/profile',json=data,headers=a).status_code,200)
        self.assertEqual(self.client.get('/api/auth/me',headers=b).json()['profile']['dorm_room'],v['profile']['dorm_room'])
        self.assertEqual(self.client.put('/api/auth/profile',json=data|{'student_id':'forged'},headers=a).status_code,422)
        body={'campus':'通州校区','location':'学宿1号楼305室','description':'水龙头持续漏水，请安排维修','confirmed':True,'request_id':str(uuid4())}
        ticket=self.client.post('/api/logistics/tickets',json=body,headers=a).json()
        self.assertEqual(ticket['reporter']['id'],'student01');self.assertEqual(ticket['reporter']['phone'],'13800000009')
        self.assertEqual(self.client.get('/api/logistics/tickets/'+ticket['id'],headers=b).status_code,404)
        data['phone']='13800000008';self.client.put('/api/auth/profile',json=data,headers=a)
        self.assertEqual(self.client.get('/api/logistics/tickets/'+ticket['id'],headers=a).json()['reporter']['phone'],'13800000009')
        with TestClient(logistics_app(self.root/'business.sqlite')) as restart:
            self.assertEqual(restart.get('/api/me',headers=a).json()['profile']['dorm_room'],'305室')
    def test_repair_prefill_and_logout_revocation(self):
        a,_=self.login()
        d=self.client.post('/api/repair-agent/turn',json={'question':'宿舍水龙头漏水，帮我报修','campus':'通州校区','request_id':str(uuid4())},headers=a).json()
        self.assertEqual(d['draft']['location'],'学宿1号楼203室')
        self.assertEqual(d['pending']['draft']['location'],'学宿1号楼203室')
        self.assertEqual(self.client.get('/api/logistics/tickets',headers=a).json(),[])
        self.assertEqual(self.client.post('/api/auth/logout',headers=a).status_code,200)
        self.assertEqual(self.client.get('/api/auth/me',headers=a).status_code,401)
        self.assertEqual(self.client.get('/api/logistics/tickets',headers=a).status_code,401)

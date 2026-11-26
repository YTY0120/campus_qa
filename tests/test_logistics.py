import sys
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4
import httpx
from fastapi.testclient import TestClient
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from logistics.main import create_app
from app.main import create_app as _assistant_app
from functools import partial
assistant_app=partial(_assistant_app,auth_required=False)

class LogisticsTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.app=create_app(Path(self.temp.name)/'business.sqlite')
        self.client=TestClient(self.app);self.addCleanup(self.client.close)
        self.headers={}
        for username in ('student01','student02','staff01','staff02'):
            result=self.client.post('/api/login',json={'username':username,'password':'Demo123!'})
            self.assertEqual(result.status_code,200)
            self.headers[username]={'Authorization':'Bearer '+result.json()['token']}
        self.body=dict(campus='通州校区',category='设施报修',location='演示1号楼203室',description='水龙头持续漏水，需要维修。',request_id=str(uuid4()),confirmed=True)

    def create(self):
        result=self.client.post('/api/tickets',json=self.body,headers=self.headers['student01'])
        self.assertEqual(result.status_code,200,result.text)
        return result.json()

    def transition(self,t,user,action,**extra):
        return self.client.post('/api/tickets/'+t['id']+'/transitions',json=dict(action=action,version=t['version'],**extra),headers=self.headers[user])

    def test_complete_flow_real_state_events_and_restart(self):
        t=self.create();self.assertEqual(t['state'],'submitted')
        for action,extra in [('accept',{}),('start',{'assignee':'演示维修员'}),('resolve',{'note':'更换水龙头垫圈，检查无漏水。'})]:
            r=self.transition(t,'staff01',action,**extra);self.assertEqual(r.status_code,200,r.text);t=r.json()
        self.assertEqual(t['state'],'resolved')
        t=self.transition(t,'student01','close').json();self.assertEqual(t['state'],'closed');self.assertEqual(len(t['events']),5)
        with TestClient(create_app(Path(self.temp.name)/'business.sqlite')) as restart:
            result=restart.get('/api/tickets/'+t['id'],headers=self.headers['student01'])
            self.assertEqual(result.json()['state'],'closed')

    def test_user_and_department_isolation(self):
        t=self.create()
        for user in ('student02','staff02'):
            self.assertEqual(self.client.get('/api/tickets/'+t['id'],headers=self.headers[user]).status_code,404)
            self.assertEqual(self.client.get('/api/tickets',headers=self.headers[user]).json(),[])
        self.assertEqual(self.transition(t,'student01','accept').status_code,409)
        self.assertEqual(self.client.get('/api/tickets').status_code,401)
        self.assertEqual(self.client.post('/api/tickets',json=self.body,headers=self.headers['staff01']).status_code,403)

    def test_confirmation_validation_idempotency_and_stale_version(self):
        self.assertEqual(self.client.post('/api/tickets',json=self.body|{'confirmed':False},headers=self.headers['student01']).status_code,422)
        self.assertEqual(self.client.post('/api/tickets',json=self.body|{'location':'  '},headers=self.headers['student01']).status_code,422)
        t=self.create();self.assertEqual(self.create()['id'],t['id'])
        self.assertEqual(self.client.post('/api/tickets',json=self.body|{'location':'另一栋楼'},headers=self.headers['student01']).status_code,409)
        self.assertEqual(self.transition(t,'staff01','resolve',note='不能跳过处理步骤').status_code,409)
        accepted=self.transition(t,'staff01','accept').json()
        self.assertEqual(self.transition(t,'staff01','accept').status_code,409)
        self.assertEqual(self.transition(accepted,'staff01','start').status_code,422)
        processing=self.transition(accepted,'staff01','start',assignee='演示维修员').json()
        self.assertEqual(self.transition(processing,'staff01','resolve',note='完成').status_code,422)

    def test_reopen_cancel_and_logout(self):
        t=self.create();t=self.transition(t,'student01','cancel').json();self.assertEqual(t['state'],'cancelled')
        self.assertEqual(self.transition(t,'staff01','accept').status_code,409)
        self.body['request_id']=str(uuid4());t=self.create()
        t=self.transition(t,'staff01','accept').json();t=self.transition(t,'staff01','start',assignee='维修员').json()
        t=self.transition(t,'staff01','resolve',note='已经更换并检查阀门。').json()
        t=self.transition(t,'student01','reopen',note='仍然漏水，请再检查。').json();self.assertEqual(t['state'],'processing')
        self.client.post('/api/logout',json={},headers=self.headers['student01'])
        self.assertEqual(self.client.get('/api/me',headers=self.headers['student01']).status_code,401)
        self.assertEqual(self.client.post('/api/login',json={'username':'student01','password':'wrong'}).status_code,401)

    def test_assistant_adapter_calls_business_api(self):
        requests=[]
        def route(request):
            requests.append((request.method,request.url.path))
            response=self.client.request(request.method,request.url.path,headers=dict(request.headers),content=request.content)
            return httpx.Response(response.status_code,json=response.json())
        class Retriever:
            def close(self):pass
        with httpx.Client(transport=httpx.MockTransport(route)) as transport:
            with TestClient(assistant_app(Retriever,store_path=Path(self.temp.name)/'chat.sqlite',logistics_client=transport)) as a:
                result=a.post('/api/chat',json={'question':'宿舍水龙头漏水，帮我报修','campus':'通州校区'})
                self.assertEqual(result.status_code,200,result.text);self.assertEqual(result.json()['action'],'repair')
                progress=a.post('/api/chat',json={'question':'我的报修进度怎么样了','campus':'通州校区'})
                self.assertEqual(progress.json()['repair_mode'],'tickets')
                login=a.post('/api/logistics/login',json={'username':'student01','password':'Demo123!'})
                auth={'Authorization':'Bearer '+login.json()['token']}
                created=a.post('/api/logistics/tickets',json=self.body,headers=auth)
                self.assertEqual(created.status_code,200,created.text);t=created.json()
                self.assertEqual(self.client.get('/api/tickets/'+t['id'],headers=self.headers['staff01']).status_code,200)
                accepted=self.transition(t,'staff01','accept').json()
                result=a.get('/api/logistics/tickets/'+t['id'],headers=auth)
                self.assertEqual(result.json()['state'],'accepted')
                self.assertEqual(a.post('/api/logistics/tickets/'+t['id']+'/transitions',json={'action':'resolve','version':accepted['version']},headers=auth).status_code,403)
                self.assertEqual(a.post('/api/logistics/login',json={'username':'staff01','password':'Demo123!'}).status_code,403)
        self.assertIn(('POST','/api/tickets'),requests)

    def test_gateway_timeout_does_not_claim_success(self):
        def timeout(request):
            raise httpx.ReadTimeout('temporary',request=request)
        class Retriever:
            def close(self):pass
        with httpx.Client(transport=httpx.MockTransport(timeout)) as transport:
            with TestClient(assistant_app(Retriever,store_path=Path(self.temp.name)/'other-chat.sqlite',logistics_client=transport)) as a:
                response=a.post('/api/logistics/login',json={'username':'student01','password':'Demo123!'})
                self.assertEqual(response.status_code,504)
                self.assertEqual(response.json()['detail']['code'],'logistics_timeout')
                self.assertNotIn('token',response.json())

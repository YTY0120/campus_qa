import json
import os
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient
from app.main import create_app
from logistics.main import create_app as logistics_app
from app.personal_memory import extract_preferences
from deepseek_client import make_payload
from deepseek_client import PERSONAL_CONTEXT

class PersonalMemoryTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup);root=Path(self.temp.name)
        self.business=TestClient(logistics_app(root/'business.sqlite'));self.addCleanup(self.business.close)
        def request(r):
            out=self.business.request(r.method,r.url.path,content=r.content,headers=dict(r.headers))
            return httpx.Response(out.status_code,content=out.content,headers=out.headers)
        self.http=httpx.Client(transport=httpx.MockTransport(request));self.addCleanup(self.http.close)
        self.calls=[];self.rewrites=[]
        def generator(q,c,rows,key):
            self.calls.append({'query':q,'preferences':list(PERSONAL_CONTEXT.get())})
            return {'answer':'根据资料回答。','evidence_ids':['test']}
        def rewrite(q,c,history,key):
            self.rewrites.append(history)
            return c+'饭卡挂失后找回了还能使用吗？'
        class Retriever:
            def close(self):pass
            def search(self,*a):return [{'qa_id':'test','question':'校园卡挂失','answer':'示例资料','campus_raw':'双校区','sources':[]}]
        env=patch.dict(os.environ,{'DEEPSEEK_API_KEY':'unit-test-only'});env.start();self.addCleanup(env.stop)
        self.client=TestClient(create_app(Retriever,generator,rewrite,root/'chat.sqlite',logistics_client=self.http));self.client.__enter__();self.addCleanup(self.client.__exit__,None,None,None)
        self.auth={}
        for name in ('student01','student02'):
            data=self.client.post('/api/auth/login',json={'username':name,'password':'Demo123!'}).json();self.auth[name]={'Authorization':'Bearer '+data['token']}
    def new(self,name='student01',campus='通州校区'):
        return self.client.post('/api/conversations',json={'campus':campus},headers=self.auth[name]).json()['id']
    def ask(self,q,cid=None,name='student01',rid=None,campus='通州校区'):
        body={'question':q,'campus':campus,'conversation_id':cid or self.new(name,campus),'request_id':rid or str(uuid4())}
        r=self.client.post('/api/chat',json=body,headers=self.auth[name]);self.assertEqual(r.status_code,200,r.text);return r.json()
    def memories(self,name='student01'):
        return self.client.get('/api/memories',headers=self.auth[name]).json()
    def test_explicit_preference_survives_new_chat_and_is_private(self):
        a=self.ask('请记住，我不吃辣。')
        self.assertEqual(a['action'],'memory');self.assertEqual(a['personal_memory']['saved'][0]['content'],'不吃辣')
        b=self.ask('你还记得我的口味偏好吗？')
        self.assertIn('不吃辣',b['answer']);self.assertEqual(b['personal_memory']['used'][0]['content'],'不吃辣')
        self.assertEqual(self.memories('student02')['items'],[])
        self.assertNotIn('不吃辣',self.ask('你还记得我的口味偏好吗？',name='student02')['answer'])
        self.ask('我现在喜欢吃辣');self.assertEqual(len(self.memories()['items']),1)
        self.assertEqual(self.memories()['items'][0]['content'],'喜欢吃辣')
    def test_delete_does_not_relearn_from_old_history_or_replay(self):
        cid=self.new();rid=str(uuid4());self.ask('我不吃辣',cid,rid=rid)
        self.client.delete('/api/memories/spiciness',headers=self.auth['student01'])
        self.ask('我不吃辣',cid,rid=rid) # idempotent retry must not re-create deleted memory
        self.assertEqual(self.memories()['items'],[])
        self.assertEqual(self.ask('我的口味偏好是什么？')['personal_memory']['used'],[])
        self.ask('上次那个问题呢？')
        self.assertEqual(self.memories()['items'],[])
    def test_disabling_blocks_capture_and_cross_conversation_reads(self):
        self.ask('我不吃辣');self.ask('饭卡丢了怎么办？')
        self.client.put('/api/memories/settings',json={'enabled':False},headers=self.auth['student01'])
        self.assertEqual(self.ask('我喜欢清淡')['personal_memory']['saved'],[])
        reply=self.ask('你还记得我的偏好吗？');self.assertEqual(reply['personal_memory']['used'],[])
        self.assertEqual(self.ask('上次我问了什么？')['personal_memory']['sources'],[])
        self.assertEqual(len(self.memories()['items']),1)
        self.client.put('/api/memories/settings',json={'enabled':True},headers=self.auth['student01'])
        self.assertIn('不吃辣',self.ask('你还记得我吗？')['answer'])
    def test_actual_generation_receives_relevant_preferences_as_data(self):
        self.ask('我不吃辣');self.ask('我希望回答简短一点')
        result=self.ask('食堂有什么饭可以吃？')
        self.assertEqual({r['kind'] for r in self.calls[-1]['preferences']},{'spiciness','reply_style'})
        self.assertEqual(len(result['personal_memory']['used']),2)
        self.ask('校园卡怎么挂失？')
        self.assertEqual([r['kind'] for r in self.calls[-1]['preferences']],['reply_style'])
        self.assertEqual(PERSONAL_CONTEXT.get(),[])
        token=PERSONAL_CONTEXT.set([{'kind':'spiciness','content':'不吃辣'}])
        try:
            payload=make_payload('食堂吃什么','通州校区',[])
            self.assertEqual(json.loads(payload['messages'][1]['content'])['personal_preferences'][0]['content'],'不吃辣')
        finally:PERSONAL_CONTEXT.reset(token)
    def test_other_chat_question_used_for_followup_but_never_answer(self):
        cid=self.new();self.ask('饭卡丢了怎么办？',cid)
        result=self.ask('挂失后又找回来了呢？')
        self.assertEqual(result['personal_memory']['sources'][0]['conversation_id'],cid)
        self.assertEqual(self.rewrites[-1][0]['question'],'饭卡丢了怎么办？')
        self.assertNotIn('answer',self.rewrites[-1][0])
        foreign=self.ask('挂失后又找回来了呢？',name='student02')
        self.assertEqual(foreign['personal_memory']['sources'],[])
        summary=self.ask('上次我问了什么？')
        self.assertEqual(summary['action'],'memory');self.assertTrue(summary['personal_memory']['sources'])
    def test_manual_edit_sensitive_rejection_and_clear(self):
        a=self.auth['student01']
        r=self.client.put('/api/memories',json={'kind':'spiciness','content':'偏好微辣'},headers=a);self.assertEqual(r.status_code,200)
        for text in ['我的密码是123456','手机号码13800000001','sk-test123456789']:
            self.assertEqual(self.client.put('/api/memories',json={'kind':'diet','content':text},headers=a).status_code,422)
        self.assertEqual(self.client.put('/api/memories',json={'kind':'diet','content':'素食','owner':'student02'},headers=a).status_code,422)
        self.assertEqual(self.client.get('/api/memories').status_code,401)
        self.client.delete('/api/memories',headers=self.auth['student02'])
        self.assertEqual(len(self.memories()['items']),1)
        self.ask('清空我的记忆');self.assertEqual(self.memories()['items'],[])
    def test_examples_not_saved_and_repair_intent_not_swallowed(self):
        for q in ['如果我不吃辣怎么办？','朋友不吃辣','室友说我不吃辣','例如我不吃辣','我不吃辣吗？','不要记住我不吃辣']:
            self.assertEqual(extract_preferences(q),[],q)
        result=self.ask('我不吃辣，宿舍水龙头漏水帮我报修')
        self.assertEqual(result['action'],'repair');self.assertEqual(len(result['personal_memory']['saved']),1)
        profile=self.client.get('/api/auth/me',headers=self.auth['student01']).json()['profile']
        self.assertEqual(profile['dorm_room'],'203室')

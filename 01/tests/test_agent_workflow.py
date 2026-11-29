import sys
import base64
import json
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4
import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient
from logistics.main import create_app as business_app
from app.agent_workflow import create_agent_router, extract_fields, Extraction
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from deepseek_client import generate_stream,partial_answer
from progress import CALLBACK

PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=')

class AgentTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.business=TestClient(business_app(Path(self.temp.name)/'business.sqlite'));self.addCleanup(self.business.close)
        self.auth={}
        for uid in ('student01','student02','staff01','staff02'):
            d=self.business.post('/api/login',json={'username':uid,'password':'Demo123!'}).json();self.auth[uid]={'Authorization':'Bearer '+d['token']}
        def transport(request):
            r=self.business.request(request.method,request.url.raw_path.decode(),headers=dict(request.headers),content=request.content)
            return httpx.Response(r.status_code,content=r.content,headers=dict(r.headers))
        self.http=httpx.Client(transport=httpx.MockTransport(transport));self.addCleanup(self.http.close)
        def extract(q,draft,history):
            if '取消' in q:return {'intent':'cancel','ticket_id':q.split()[-1]}
            if '未解决' in q:return {'intent':'reopen','ticket_id':q.split()[-1],'note':'仍然持续漏水，请重新检查'}
            if '查询' in q:return {'intent':'query'}
            if '放弃' in q:return {'intent':'abandon'}
            if '205' in q:return {'intent':'update','location':'1号楼205室'}
            if '203' in q:return {'intent':'update','location':'1号楼203室'}
            return {'intent':'submit','description':'水龙头持续漏水，需要维修'}
        self.app=FastAPI();self.app.include_router(create_agent_router(Path(self.temp.name)/'agent.sqlite',self.http,extract))
        self.client=TestClient(self.app);self.addCleanup(self.client.close)

    def turn(self,q,sid=None,uid='student01',rid=None):
        return self.client.post('/api/repair-agent/turn',json={'question':q,'campus':'通州校区','session_id':sid,'request_id':rid or str(uuid4())},headers=self.auth[uid])

    def confirm(self,sid,aid):
        return self.client.post('/api/repair-agent/sessions/'+sid+'/confirm',json={'action_id':aid},headers=self.auth['student01'])

    def test_collect_correct_invalidate_confirm_and_restore(self):
        d=self.turn('帮我报修水龙头漏水').json();sid=d['session_id']
        self.assertIsNone(d['pending']);self.assertIn('具体楼栋',d['messages'][-1]['text'])
        d=self.turn('1号楼203',sid).json();old=d['pending']['id']
        d=self.turn('改成205',sid).json();self.assertEqual(d['draft']['location'],'1号楼205室')
        self.assertEqual(self.confirm(sid,old).status_code,409)
        aid=d['pending']['id'];d=self.confirm(sid,aid).json();tid=d['tickets'][0]['id']
        self.assertEqual(d['tickets'][0]['location'],'1号楼205室')
        self.assertEqual(self.confirm(sid,aid).json()['tickets'][0]['id'],tid)
        self.assertEqual(len(self.business.get('/api/tickets',headers=self.auth['student01']).json()),1)
        self.assertEqual(self.client.get('/api/repair-agent/sessions/'+sid,headers=self.auth['student02']).status_code,404)
        self.assertEqual(self.client.get('/api/repair-agent/sessions',headers=self.auth['student02']).json(),[])
        self.assertEqual(self.client.get('/api/repair-agent/sessions/'+sid,headers=self.auth['student01']).json()['tickets'][0]['id'],tid)

    def test_profile_origin_correction_and_exact_confirmation_receipt(self):
        first=self.turn('宿舍水龙头漏水，帮我报修').json()
        self.assertEqual(first['location_source'],'profile')
        self.assertEqual(first['draft']['location'],'学宿1号楼203室')
        self.assertFalse(first['changes'])
        corrected=self.turn('房间改为205',first['session_id']).json()
        self.assertEqual(corrected['draft_id'], first['draft_id'])
        self.assertEqual(corrected['location_source'],'user')
        self.assertEqual(corrected['changes'],{'location':first['draft']['location']})
        finished=self.confirm(first['session_id'],corrected['pending']['id']).json()
        self.assertEqual(finished['confirmation_receipt']['ticket_id'],finished['tickets'][0]['id'])
        self.assertEqual(finished['confirmation_receipt']['action_id'],corrected['pending']['id'])
        self.assertNotEqual(finished['draft_id'], first['draft_id'])

    def test_query_cancel_and_double_confirmation(self):
        d=self.turn('报修漏水').json();sid=d['session_id'];d=self.turn('203室',sid).json();d=self.confirm(sid,d['pending']['id']).json();tid=d['tickets'][0]['id']
        rid=str(uuid4());d=self.turn('查询工单',sid,rid=rid).json()
        self.assertEqual(self.turn('查询工单',sid,rid=rid).json(),d)
        d=self.turn('取消 '+tid,sid).json();aid=d['pending']['id']
        self.assertEqual(self.business.get('/api/tickets/'+tid,headers=self.auth['student01']).json()['state'],'submitted')
        self.assertEqual(self.confirm(sid,aid).json()['tickets'][0]['state'],'cancelled')
        self.assertEqual(self.confirm(sid,aid).status_code,200)
        d=self.turn('再帮我报修',sid).json();self.assertIsNone(d['pending'])
        self.assertEqual(d['draft']['location'],'')

    def test_attachments_access_dedupe_and_type_limits(self):
        t=self.business.post('/api/tickets',json={'campus':'通州校区','location':'1号楼203室','description':'水龙头持续漏水','request_id':str(uuid4()),'confirmed':True},headers=self.auth['student01']).json();url='/api/tickets/'+t['id']+'/attachments?name=漏水.png'
        d=self.business.post(url,content=PNG,headers=self.auth['student01']).json();aid=d['attachments'][0]['id']
        self.assertEqual(len(self.business.post(url,content=PNG,headers=self.auth['student01']).json()['attachments']),1)
        self.assertEqual(self.business.get('/api/attachments/'+aid,headers=self.auth['staff01']).content,PNG)
        for uid in ('student02','staff02'):
            self.assertEqual(self.business.get('/api/attachments/'+aid,headers=self.auth[uid]).status_code,404)
        self.assertEqual(self.business.post(url,content=b'<html>bad</html>',headers=self.auth['student01']).status_code,415)
        self.assertEqual(self.business.post(url,content=b'x'*(5*1024*1024+1),headers=self.auth['student01']).status_code,413)
        self.assertEqual(self.business.post('/api/tickets/'+t['id']+'/attachments?name=../bad.png',content=PNG,headers=self.auth['student01']).status_code,422)

    def test_transition_receipt_handles_lost_response(self):
        t=self.business.post('/api/tickets',json={'campus':'通州校区','location':'1号楼203室','description':'水龙头持续漏水','request_id':str(uuid4()),'confirmed':True},headers=self.auth['student01']).json()
        b={'action':'cancel','version':t['version'],'request_id':str(uuid4())}
        first=self.business.post('/api/tickets/'+t['id']+'/transitions',json=b,headers=self.auth['student01'])
        again=self.business.post('/api/tickets/'+t['id']+'/transitions',json=b,headers=self.auth['student01'])
        self.assertEqual(first.json(),again.json());self.assertEqual(len(again.json()['events']),2)

class ExtractionTests(unittest.TestCase):
    def test_provider_null_note_is_a_valid_optional_field(self):
        payload={'intent':'submit','location':None,'description':'宿舍水龙头漏水','ticket_id':None,'note':None}
        def handler(request):
            return httpx.Response(200,json={'choices':[{'finish_reason':'stop','message':{'content':json.dumps(payload,ensure_ascii=False)}}]})
        c=httpx.Client(transport=httpx.MockTransport(handler));self.addCleanup(c.close)
        with patch('app.agent_workflow.httpx.Client',return_value=c), patch.dict('os.environ',{'DEEPSEEK_API_KEY':'test-only'}):
            result=extract_fields('宿舍水龙头漏水，帮我报修',{'campus':'通州校区','location':'','description':''},[])
        self.assertEqual(result['note'],'')
        self.assertEqual(result['description'],'宿舍水龙头漏水')
        self.assertIsNone(result['location'])

class StreamTests(unittest.TestCase):
    def test_real_sse_parser_and_citation_validation(self):
        captured=[]
        raw=json.dumps({'answer':'你好，校园服务。','evidence_ids':['a']},ensure_ascii=False)
        events=[{'choices':[{'delta':{'reasoning_content':'不得显示'}}]}]
        events += [{'choices':[{'delta':{'content':c}}]} for c in raw]
        events += [{'choices':[{'delta':{},'finish_reason':'stop'}]}]
        content=''.join('data: '+json.dumps(e,ensure_ascii=False)+'\n\n' for e in events)+'data: [DONE]\n\n'
        with httpx.Client(transport=httpx.MockTransport(lambda r:httpx.Response(200,content=content.encode()))) as client:
            tok=CALLBACK.set(lambda e,d:captured.append((e,d)))
            try:result=generate_stream('问题','通州校区',[{'qa_id':'a','sources':[]}],'test-only',client)
            finally:CALLBACK.reset(tok)
        self.assertEqual(result['answer'],'你好，校园服务。');self.assertEqual(captured[-1][1]['text'],result['answer']);self.assertNotIn('不得显示',str(captured))
        with httpx.Client(transport=httpx.MockTransport(lambda r:httpx.Response(200,content=content.replace('["a"]','["bad"]').encode()))) as client:
            # Citation rejection tested using a whole JSON delta below.
            bad='data: '+json.dumps({'choices':[{'delta':{'content':'{"answer":"答案","evidence_ids":["bad"]}'},'finish_reason':'stop'}]})+'\n\ndata: [DONE]\n\n'
            with httpx.Client(transport=httpx.MockTransport(lambda r:httpx.Response(200,content=bad.encode()))) as c:
                with self.assertRaises(ValueError):generate_stream('问','通州校区',[{'qa_id':'a'}],'test',c)
        self.assertEqual(partial_answer('{"answer":"你好\\'), '你好')

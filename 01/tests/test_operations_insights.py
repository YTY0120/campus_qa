import tempfile
import unittest
from pathlib import Path
from uuid import uuid4
from fastapi.testclient import TestClient
from logistics.main import create_app


class InsightsTests(unittest.TestCase):
    def test_department_scope_and_projections(self):
        with tempfile.TemporaryDirectory() as d, TestClient(create_app(Path(d)/'service.sqlite')) as c:
            def auth(uid):
                return {'Authorization':'Bearer '+c.post('/api/login',json={'username':uid,'password':'Demo123!'}).json()['token']}
            student,repair,card=map(auth,['student01','staff01','staff02'])
            def submit(category,source=None):
                body=dict(campus='通州校区',category=category,location='教学楼一层',description='测试中发现待处理的问题',
                          request_id=str(uuid4()),confirmed=True)
                if source:body['source']=source
                result=c.post('/api/tickets',headers=student,json=body)
                self.assertEqual(result.status_code,200)
                self.assertEqual(c.post('/api/tickets',headers=student,json=body).json()['id'],result.json()['id'])
                return result.json()
            a=submit('设施报修','校园助手对话');b=submit('校园卡咨询')
            for action in ['accept','start','resolve']:
                result=c.post('/api/tickets/'+a['id']+'/transitions',headers=repair,json={'action':action,'version':a['version'],'assignee':'测试人员','note':'已完成演示检查工作'})
                self.assertEqual(result.status_code,200);a=result.json()
            a=c.post('/api/tickets/'+a['id']+'/transitions',headers=student,json={'action':'close','version':a['version']}).json()
            self.assertEqual(c.post('/api/tickets/'+a['id']+'/rating',headers=student,json={'score':4}).status_code,200)
            url='/api/workbench/insights'
            self.assertEqual(c.get(url,headers=student).status_code,403)
            self.assertEqual(c.get(url).status_code,401)
            card_rows=c.get(url,headers=card).json()
            self.assertEqual([t['id'] for t in card_rows],[b['id']])
            self.assertIsNone(card_rows[0]['source'])
            rows=c.get(url,headers=repair).json()
            self.assertEqual([t['id'] for t in rows],[a['id']])
            self.assertEqual((rows[0]['source'],rows[0]['rating'],rows[0]['state']),('校园助手对话',4,'closed'))
            self.assertEqual([e['action'] for e in rows[0]['history']],['assign'])
            self.assertNotIn('reporter',rows[0]);self.assertNotIn('owner',rows[0])

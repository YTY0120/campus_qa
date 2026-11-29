import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient

from logistics.main import create_app
from logistics.workbench import CAMPUS_TIME


class MaintenanceLedgerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.client = TestClient(create_app(Path(self.temp.name)/'business.sqlite'))
        self.addCleanup(self.client.close)
        self.headers = {uid: {'Authorization': 'Bearer ' + self.client.post('/api/login',
            json={'username':uid,'password':'Demo123!'}).json()['token']}
            for uid in ('student01','student02','staff01','staff02')}
        self.ticket = self.client.post('/api/tickets',headers=self.headers['student01'],json=dict(
            campus='通州校区',location='公学一楼101教室',description='投影仪不能输入信号',
            confirmed=True,request_id=str(uuid4()))).json()
        self.url = '/api/tickets/' + self.ticket['id']

    def move(self, actor, action, **fields):
        body = {'action':action, 'version':self.ticket['version'], **fields}
        response = self.client.post(self.url+'/transitions',headers=self.headers[actor],json=body)
        if response.is_success:
            self.ticket = response.json()
        return response

    def process(self):
        self.assertEqual(self.move('staff01','accept').status_code,200)
        self.assertEqual(self.move('staff01','start',assignee='维修人员').status_code,200)

    def test_ledger_is_atomic_retryable_and_scoped(self):
        self.process()
        invalid = self.move('staff01','resolve',note='更换转接头已恢复显示',
            supplies=[{'item_id':'BAD','quantity':1}])
        self.assertEqual(invalid.status_code,422)
        self.assertEqual(self.client.get(self.url,headers=self.headers['staff01']).json()['state'],'processing')
        self.assertEqual(self.move('staff01','resolve',note='更换转接头已恢复显示',asset_id='ZGC-LIB-01').status_code,422)
        original_version=self.ticket['version']
        request_id=str(uuid4())
        fields=dict(note='更换转接头已恢复显示',supplies=[{'item_id':'MAT-04','quantity':2}],
                    asset_id='TZ-GX-101',request_id=request_id)
        self.assertEqual(self.move('staff01','resolve',**fields).status_code,200)
        self.assertEqual(self.move('staff01','resolve',version=original_version,**fields).status_code,200)
        self.assertEqual(len(self.ticket['materials']),1)
        self.assertEqual(self.ticket['asset']['building'],'公学一楼')
        self.assertEqual(self.ticket['materials'][0]['quantity'],2)
        summary=self.client.get('/api/workbench/summary',headers=self.headers['staff01']).json()
        self.assertEqual(summary['month'],datetime.now(CAMPUS_TIME).strftime('%Y-%m'))
        self.assertEqual(summary['materials'][0]['quantity'],2)
        self.assertEqual(summary['first_response_samples'],1)
        self.assertEqual(sum(day['new'] for day in summary['trends']),1)
        self.assertEqual({row['stage']:row['count'] for row in summary['phases']},
                         {'待受理':1, '受理到安排':1, '提交结果到确认':0})
        self.assertEqual(self.client.get('/api/workbench/summary',headers=self.headers['student01']).status_code,403)
        self.assertEqual(self.client.get('/api/workbench/summary',headers=self.headers['staff02']).json()['materials'],[])
        history='/api/workbench/assets/TZ-GX-101/history'
        self.assertEqual(self.client.get(history,headers=self.headers['staff01']).json()['tickets'][0]['id'],self.ticket['id'])
        self.assertEqual(self.client.get(history,headers=self.headers['staff02']).status_code,404)
        self.move('student01','reopen',note='新的连接线依然松动')
        self.move('staff01','resolve',note='更换备用配件再次修复',supplies=[{'item_id':'MAT-04','quantity':1}])
        summary=self.client.get('/api/workbench/summary',headers=self.headers['staff01']).json()
        self.assertEqual(summary['materials'][0]['quantity'],3)
        self.assertEqual(summary['materials'][0]['asset_id'],'TZ-GX-101')

    def test_asset_registration_and_related_tickets_are_scoped(self):
        url = '/api/workbench/assets'
        body = dict(id='TZ-NEW-10', name='实验室显示器', campus='通州校区', building='理学楼', location='104室')
        for uid in ('student01', 'staff02'):
            self.assertEqual(self.client.post(url, headers=self.headers[uid], json=body).status_code,403)
        for _ in range(2):
            self.assertEqual(self.client.post(url,headers=self.headers['staff01'],json=body).status_code,200)
        self.assertEqual(self.client.post(url,headers=self.headers['staff01'],json=body|{'name':'别的设备'}).status_code,409)
        catalog=self.client.get('/api/workbench/catalog',headers=self.headers['staff01']).json()
        self.assertEqual([r['id'] for r in catalog['assets']].count(body['id']),1)
        matches = []
        for location in ('公学一楼 101教室','公学一楼102教室'):
            result=self.client.post('/api/tickets',headers=self.headers['student02'],json=dict(campus='通州校区',
                location=location, description='教室显示屏无法点亮', confirmed=True,request_id=str(uuid4())))
            self.assertEqual(result.status_code,200)
            matches.append(result.json()['id'])
        related=self.url+'/related'
        self.assertEqual([r['id'] for r in self.client.get(related,headers=self.headers['staff01']).json()],[matches[0]])
        self.assertEqual(self.client.get(related,headers=self.headers['staff02']).status_code,404)
        self.assertEqual(self.client.get(related,headers=self.headers['student01']).status_code,403)

    def test_comment_visibility_and_replay(self):
        body=dict(text='请补充屏幕上显示的内容。',request_id=str(uuid4()))
        res=self.client.post(self.url+'/comments',headers=self.headers['staff01'],json=body)
        self.assertEqual(res.status_code,200)
        self.assertEqual(res.json()['version'],self.ticket['version'])
        self.assertEqual(res.json()['comments'][0]['role'],'staff')
        for uid in ('staff02','student02'):
            self.assertEqual(self.client.post(self.url+'/comments',headers=self.headers[uid],json=body).status_code,404)
        self.assertEqual(len(self.client.post(self.url+'/comments',headers=self.headers['staff01'],json=body).json()['comments']),1)
        self.assertEqual(self.client.post(self.url+'/comments',headers=self.headers['staff01'],json=body|{'text':'其他消息'}).status_code,409)
        self.assertEqual(len(self.client.get(self.url,headers=self.headers['student01']).json()['comments']),1)
        self.move('student01','cancel')
        self.assertEqual(self.client.post(self.url+'/comments',headers=self.headers['student01'],json=body).status_code,409)

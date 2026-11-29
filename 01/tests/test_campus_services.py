import tempfile
import unittest
from datetime import timedelta
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.testclient import TestClient

from app.campus_services import campus_card_guides, CampusServiceStore, campus_service_router, local_today, service_answer


class CampusServicesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.store = CampusServiceStore(Path(self.tmp.name)/'services.sqlite')
        app = FastAPI()
        app.state.services = self.store
        @app.middleware('http')
        async def user(request:Request, next_handler):
            role = request.headers.get('x-role', 'student')
            request.state.user = dict(role=role,department='校园卡服务' if request.headers.get('x-dept')=='cards' else '维修服务')
            return await next_handler(request)
        app.include_router(campus_service_router())
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.staff = {'x-role':'staff'}
        self.campus = '通州校区'

    def test_consecutive_periods_and_open_bounds(self):
        day = local_today()
        def available(a,b):
            return {r['id'] for r in self.store.rooms(self.campus,day,a,b)}
        self.assertEqual(available(3,4),available(3,3)&available(4,4))
        self.assertFalse(available(1,12) - available(1,1))
        r=self.client.get('/api/services/rooms',params={'campus':self.campus,'day':str(day),'first':4,'last':3})
        self.assertEqual(r.status_code,422)
        self.assertEqual(self.store.rooms('苏州校区',day,3,4),[])
        for q in ['今天第三至第四节有哪些空闲教室？','今天第三、四节有空教室吗？','今天三四节能去哪自习？']:
            a=service_answer(self.store,q,self.campus)
            self.assertIn('第 3 至 4 节',a['answer'])
        self.assertIn('哪几个',service_answer(self.store,'明天有哪些空闲教室',self.campus)['answer'])

    def test_incident_department_and_location(self):
        url='/api/services/staff/incidents'
        body=dict(campus=self.campus,area='测试楼',kind='网络',title='校园网设备检修',detail='网络设备升级中，预计时间待核实。')
        self.assertEqual(self.client.post(url,json=body).status_code,403)
        r=self.client.post(url,json=body,headers=self.staff)
        self.assertEqual(r.status_code,200,r.text)
        row=r.json(); path=url+'/'+row['id']
        def change(action,data,team='maintenance'):
            return self.client.post(path+'/'+action,json=data,headers={'x-role':'staff','x-dept':team})
        self.assertEqual(change('resolve',{'version':1},'cards').status_code,404)
        self.assertEqual(change('edit',{**body,'detail':'现场设备已到位，正在更换。','version':1}).status_code,200)
        self.assertEqual(change('resolve',{'version':1}).status_code,409)
        self.assertIn('正在更换',service_answer(self.store,'测试楼断网了',self.campus)['answer'])
        self.assertEqual(change('resolve',{'version':2}).status_code,200)
        self.assertIn('已恢复',service_answer(self.store,'测试楼断网了',self.campus)['answer'])
        q='我们宿舍怎么没水了？'
        first=service_answer(self.store,q,self.campus)
        self.assertEqual(first['status'],'needs_clarification')
        second=service_answer(self.store,'学宿一号楼',self.campus,[dict(question=q,campus=self.campus,response=first)])
        self.assertIn('供水检修',second['answer'])
        self.assertNotIn('供水检修',service_answer(self.store,'学宿2号楼没水了',self.campus)['answer'])
        self.assertNotIn('供水检修',service_answer(self.store,'学宿10号楼没水了',self.campus)['answer'])
        self.assertIsNone(service_answer(self.store,'从东门到图书馆怎么走',self.campus))

    def test_duty_date_permissions_and_edit(self):
        future = local_today()+timedelta(days=90)
        body=dict(campus=self.campus,day=str(future),role='维修登记岗',location='演示服务台',channel='现场窗口',tasks='报修登记',start='08:00',end='11:30')
        base='/api/services/staff/duties'
        self.assertEqual(self.client.post(base,json={**body,'end':'07:00'},headers=self.staff).status_code,422)
        row=self.client.post(base,json=body,headers=self.staff).json()
        self.assertEqual(self.store.duties(future,self.campus)[0]['id'],row['id'])
        path=base+'/'+row['id']
        self.assertEqual(self.client.post(path+'/edit',json={**body,'end':'12:00','version':1},headers=self.staff).status_code,200)
        self.assertIn('12:00',service_answer(self.store,str(future)+'维修值班是几点',self.campus)['answer'])
        self.assertEqual(self.client.post(path+'/remove',json={'version':1},headers=self.staff).status_code,409)
        self.assertEqual(self.client.post(path+'/remove',json={'version':2},headers=self.staff).status_code,200)
        self.assertEqual(self.store.duties(future,self.campus),[])


    def test_guide_campus_and_map_links(self):
        rows=campus_card_guides()
        z=next(r for r in rows if r['question']=='中关村校区在哪里补办饭卡？')
        self.assertEqual(z['campuses'],['中关村校区'])
        self.assertNotIn('中关村校区',z['places'])
        t=next(r for r in rows if r['question']=='通州校区哪些校园卡可在自助机补办？')
        self.assertEqual(t['places']['通州校区']['id'],'service-center')
        self.assertTrue(t['sources'][0]['url'].startswith('https://'))
        self.assertTrue(all(r['kind']=='trial' for r in rows))
        self.assertEqual(self.client.get('/api/services/guides').status_code,200)

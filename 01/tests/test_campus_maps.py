import itertools
import tempfile
import unittest
from pathlib import Path
from fastapi.testclient import TestClient
from app.campus_maps import load_map, plan_route, map_intent
from app.main import create_app as _create_app
from functools import partial
create_app=partial(_create_app,auth_required=False)

class NoRetrieval:
    def search(self,*a):
        raise AssertionError('Map requests must not retrieve meal knowledge')
    def close(self): pass

class MapTests(unittest.TestCase):
    def test_graph_routes_join_valid_edges_and_reverse(self):
        m=load_map(); edges={frozenset([e['from'],e['to']]) for e in m['edges']}
        for a,b in itertools.product(m['places'],repeat=2):
            r=plan_route(a['id'],b['id'])
            self.assertEqual(r['node_ids'][0],a['node'])
            self.assertEqual(r['node_ids'][-1],b['node'])
            self.assertEqual(r['points'],list(reversed(plan_route(b['id'],a['id'])['points'])))
            for u,v in zip(r['node_ids'],r['node_ids'][1:]):self.assertIn(frozenset([u,v]),edges)
            for x,y in r['points']:self.assertTrue(0<=x<=m['width'] and 0<=y<=m['height'])
            self.assertIsNone(r['distance_m']);self.assertFalse(r['verified'])

    def test_unknown_id_rejected(self):
        with self.assertRaises(ValueError):plan_route('library','heyuan')

    def test_chat_persistence_followup_and_api_no_model(self):
        with tempfile.TemporaryDirectory() as d,TestClient(create_app(NoRetrieval,store_path=Path(d)/'history.sqlite')) as c:
            cid=c.post('/api/conversations',json={'campus':'通州校区'}).json()['id']
            import uuid
            def ask(q,campus='通州校区'):
                r=c.post('/api/chat',json={'question':q,'campus':campus,'conversation_id':cid,'request_id':str(uuid.uuid4())})
                self.assertEqual(r.status_code,200,r.text);return r.json()
            first=ask('从通州西南门到禾园食堂怎么走？')
            self.assertEqual(first['navigation']['route']['destination']['id'],'heyuan')
            second=ask('那去综合服务中心呢？')
            self.assertEqual(second['navigation']['origin'],'southwest-gate')
            self.assertEqual(second['navigation']['destination'],'service-center')
            unknown=ask('从图书馆到禾园食堂怎么走？')
            self.assertIsNone(unknown['navigation']['route'])
            self.assertEqual(unknown['status'],'needs_clarification')
            foreign=ask('从西南门到禾园食堂怎么走？','中关村校区')
            self.assertIsNone(foreign['navigation']['route'])
            restored=c.get('/api/conversations/'+cid).json()
            self.assertEqual(restored['turns'][0]['response']['navigation'],first['navigation'])
            maps=c.get('/api/maps').json();self.assertEqual(maps[0]['id'],'tongzhou')
            self.assertEqual(c.post('/api/maps/route',json={'origin':'bad','destination':'heyuan'}).status_code,422)
            self.assertEqual(c.post('/api/maps/route',json={'origin':'southwest-gate','destination':'heyuan','map_id':'other'}).status_code,404)
            self.assertEqual(c.post('/api/maps/route',json={'origin':'southwest-gate','destination':'heyuan'}).status_code,200)
            stream=c.post('/api/chat/stream',json={'question':'从西南门到禾园食堂怎么走？','campus':'通州校区'})
            self.assertIn('event: result',stream.text);self.assertIn('"action": "map"',stream.text)

    def test_missing_origin_then_reply_and_other_topics(self):
        pending=map_intent('怎么去禾园食堂？','通州校区',[])
        self.assertIsNone(pending['navigation']['origin'])
        turns=[{'campus':'通州校区','response':dict(pending,action='map')}]
        result=map_intent('西南门','通州校区',turns)
        # A bare location after a destination clarification is the missing origin.
        self.assertEqual(result['navigation']['origin'],'southwest-gate')
        self.assertEqual(result['navigation']['destination'],'heyuan')
        for q in ['西南门怎么去图书馆？','西南门到图书馆怎么走？','去图书馆，从西南门出发']:
            self.assertIsNone(map_intent(q,'通州校区',turns)['navigation']['route'])
        self.assertIsNone(map_intent('饭卡丢了怎么办？','通州校区',turns))
        self.assertIsNone(map_intent('禾园食堂有哪些菜？','通州校区',turns))

    def test_service_location_uses_knowledge_instead_of_map(self):
        campus = '中关村校区'
        previous = map_intent('从东门到图书馆怎么走？', campus, [])
        after_route = [{'campus': campus, 'response': dict(previous, action='map')}]
        for question in ('中关村校区在哪里补办饭卡？', '中关村饭卡刷不了，IT热线和窗口在哪里？',
                         '人工服务窗口在哪里？', '那去哪里补卡呢？'):
            for turns in ([], after_route):
                with self.subTest(question=question, after_route=bool(turns)):
                    self.assertIsNone(map_intent(question, campus, turns))
        self.assertIsNone(map_intent('苏州校区在哪里补办校园卡？', '苏州校区', []))

    def test_landmark_lookup_and_explicit_route_still_use_map(self):
        place = map_intent('图书馆在哪里？', '中关村校区', [])
        self.assertEqual(place['navigation']['destination'], 'library')
        route = map_intent('我想补办饭卡，从西南门到综合服务中心怎么走？', '通州校区', [])
        self.assertEqual(route['navigation']['route']['destination']['id'], 'service-center')
        unknown = map_intent('补卡窗口在哪里？从东门到补卡窗口怎么走？', '中关村校区', [])
        self.assertEqual(unknown['status'], 'needs_clarification')
        self.assertIsNone(unknown['navigation']['route'])


class MultiCampusMapTests(unittest.TestCase):
    def test_all_routes_stay_in_selected_map(self):
        for map_id in ['tongzhou','zhongguancun']:
            m=load_map(map_id)
            for a,b in itertools.product(m['places'],repeat=2):
                route=plan_route(a['id'],b['id'],map_id)
                self.assertEqual(route['map_id'],map_id)
                for x,y in route['points']:
                    self.assertTrue(0<=x<=m['width'] and 0<=y<=m['height'])
                self.assertEqual(route['points'],list(reversed(plan_route(b['id'],a['id'],map_id)['points'])))
        with self.assertRaises(ValueError):plan_route('southwest-gate','library','zhongguancun')
        with self.assertRaises(ValueError):load_map('../source/tongzhou')

    def test_chat_switch_drops_endpoints_and_accepts_plain_route(self):
        result=map_intent('我在东门，想去图书馆','中关村校区',[])
        self.assertEqual(result['navigation']['map_id'],'zhongguancun')
        self.assertEqual(result['navigation']['origin'],'east-gate')
        self.assertEqual(result['navigation']['destination'],'library')
        turns=[{'campus':'中关村校区','response':dict(result,action='map')}]
        follow=map_intent('那去东区食堂呢？','中关村校区',turns)
        self.assertEqual(follow['navigation']['origin'],'east-gate')
        self.assertEqual(follow['navigation']['destination'],'east-dining')
        changed=map_intent('那通州呢？','通州校区',turns)
        self.assertEqual(changed['navigation']['map_id'],'tongzhou')
        self.assertIsNone(changed['navigation']['origin'])
        self.assertIsNone(changed['navigation']['route'])
        unsupported=map_intent('苏州地图怎么走？','苏州校区',turns)
        self.assertIsNone(unsupported['navigation'])
        opened=map_intent('打开中关村地图','中关村校区',[])
        self.assertEqual(opened['navigation']['map_id'],'zhongguancun')

    def test_api_explicit_campus_beats_dropdown(self):
        with tempfile.TemporaryDirectory() as d,TestClient(create_app(NoRetrieval,store_path=Path(d)/'history.sqlite')) as c:
            self.assertEqual(len(c.get('/api/maps').json()),2)
            data=c.post('/api/chat',json={'question':'从中关村东门到图书馆怎么走？','campus':'通州校区'}).json()
            self.assertEqual(data['campus'],'中关村校区')
            self.assertEqual(data['navigation']['route']['map_id'],'zhongguancun')
            route=c.post('/api/maps/route',json={'map_id':'zhongguancun','origin':'east-gate','destination':'library'})
            self.assertEqual(route.status_code,200)
            mixed=c.post('/api/maps/route',json={'map_id':'tongzhou','origin':'east-gate','destination':'heyuan'})
            self.assertEqual(mixed.status_code,422)

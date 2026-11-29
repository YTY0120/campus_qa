import tempfile
import unittest
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.testclient import TestClient

from app.campus_services import CampusServiceStore, campus_service_router


class StudentIncidentWatchTest(unittest.TestCase):
    def test_account_scope_idempotency_reopen_and_live_status(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'campus.sqlite'
            app = FastAPI()
            app.state.services = CampusServiceStore(path)

            @app.middleware('http')
            async def identity(request: Request, next_handler):
                uid=request.headers.get('x-student')
                request.state.user={'id':uid,'role':'student'} if uid else None
                return await next_handler(request)

            app.include_router(campus_service_router())
            client = TestClient(app)
            base = '/api/services/watches'
            path_to_watch = base + '/example-water'
            one={'x-student':'one'}
            two={'x-student':'two'}
            self.assertEqual(client.get(base).status_code,401)
            self.assertEqual(client.put(base+'/missing',headers=one).status_code,404)
            self.assertEqual(client.put(path_to_watch,headers=one).status_code,200)
            self.assertEqual(client.put(path_to_watch,headers=one).status_code,200)
            app.state.services = CampusServiceStore(path)
            self.assertEqual([r['id'] for r in client.get(base,headers=one).json()],['example-water'])
            self.assertEqual(client.get(base,headers=two).json(),[])
            self.assertEqual(client.delete(path_to_watch,headers=two).status_code,200)
            with app.state.services.db() as db:
                db.execute("UPDATE incidents SET status='resolved' WHERE id='example-water'")
            self.assertEqual(client.get(base,headers=one).json()[0]['status'],'resolved')
            self.assertEqual(client.delete(path_to_watch,headers=one).status_code,200)
            self.assertEqual(client.get(base,headers=one).json(),[])

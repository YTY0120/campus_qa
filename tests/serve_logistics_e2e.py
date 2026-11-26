"""Two actual HTTP servers with temporary databases. No model calls."""
import os
import sys
import tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import uvicorn
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as directory:
        if sys.argv[1]=='business':
            from logistics.main import create_app
            app=create_app(Path(directory)/'business.sqlite');port=8011
        else:
            os.environ['LOGISTICS_URL']='http://127.0.0.1:8011'
            from app.main import create_app
            class Retriever:
                def close(self):pass
                def search(self,*args):return []
            def extract(q,draft,history):
                import re
                if '取消' in q:return {'intent':'cancel','ticket_id':re.search(r'HQ-[A-Z0-9-]+',q).group() if re.search(r'HQ-[A-Z0-9-]+',q) else None}
                if '没修好' in q or '仍未' in q:return {'intent':'reopen','note':'水龙头仍然持续漏水，请再次检查'}
                if '查' in q or '进度' in q or '有人接' in q:return {'intent':'query'}
                if '205' in q:return {'intent':'update','location':'学宿1号楼205室'}
                if '203' in q:return {'intent':'update','location':'学宿1号楼203室'}
                return {'intent':'submit','description':'宿舍水龙头持续漏水，需要维修'}
            app=create_app(Retriever,store_path=Path(directory)/'chat.sqlite',repair_extractor=extract);port=8002
        uvicorn.run(app,host='127.0.0.1',port=port,log_level='warning')

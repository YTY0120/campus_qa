"""Temporary UI verification server; no real model calls or project history writes."""
import sys
import tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import uvicorn
from app.main import create_app as _create_app
from functools import partial
create_app=partial(_create_app,auth_required=False)

class Retriever:
    def close(self):
        pass
    def search_with_trace(self, question, campus, limit):
        records = [dict(qa_id='ui-test-card', question='饭卡挂失后找回了还能用吗？', answer='尚未补新卡时，可解挂后继续使用原卡。',
            campus_raw='双校区', sources=[], score=0.65)]
        if 'IT' in question or '电话' in question:
            records[0]['answer'] = '010-62516251' if campus == '中关村校区' else '010-80688068'
        return records, dict(engine='Qdrant 测试替身', collection='ui_test', embedding_model='test', dimension=512,
            metric='cosine', collection_count=1, eligible_count=1, top_k=limit, query_prefix='',
            steps=[dict(key='search', label='向量相似度检索', duration_ms=0.1, detail='界面测试替身')])

def generate(question, campus, candidates, key):
    if 'IT' in question or '电话' in question:
        return dict(answer=candidates[0]['answer'], evidence_ids=['ui-test-card'])
    return dict(answer='尚未补新卡时，可解挂后继续使用原卡。' if '找回' in question else '可通过虚拟校园卡或自助服务机挂失。', evidence_ids=['ui-test-card'])

def rewrite(question, campus, history, key):
    if any('IT' in h['question'] or '电话' in h['question'] for h in history):
        return f'{campus}饭卡刷不了，应该联系哪个IT电话？'
    return '饭卡挂失后找回了还能用吗？' if '找回' in question else question

if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as directory:
        uvicorn.run(create_app(Retriever, generate, rewrite, Path(directory) / 'test.sqlite'), host='127.0.0.1', port=8001, log_level='warning')

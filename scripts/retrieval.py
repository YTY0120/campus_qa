"""Reusable local retrieval; API holds one instance for its lifetime."""
import hashlib
import json
from time import perf_counter
from threading import Lock
from rag_common import CAMPUS_CODES, DATA, MODEL, QUERY_PREFIX, load_model


class LocalRetriever:
    def __init__(self):
        path = DATA / 'active_index.json'
        if not path.exists():
            raise ValueError('还没有索引，请先运行 scripts/build_index.py。')
        self.meta = json.loads(path.read_text(encoding='utf-8'))
        self._check_snapshot()
        if self.meta['model'] != MODEL or self.meta['query_prefix'] != QUERY_PREFIX:
            raise ValueError('模型配置已变化，请重新建立索引。')
        self.model = load_model(revision=self.meta['model_revision'])
        from qdrant_client import QdrantClient
        self.client = QdrantClient(path=str(DATA / 'qdrant'))
        self.lock = Lock()

    def _check_snapshot(self):
        digest = hashlib.sha256((DATA / 'prepared/knowledge_trial.jsonl').read_bytes()).hexdigest()
        if digest != self.meta['source_sha256']:
            raise ValueError('知识文件已更新，请停止服务、重新建库后重启。')
        active = json.loads((DATA / 'active_index.json').read_text(encoding='utf-8'))
        if active != self.meta:
            raise ValueError('当前索引已切换，请重启服务。')

    def search(self, question, campus, limit=3):
        records, _ = self.search_with_trace(question, campus, limit)
        return records

    def search_with_trace(self, question, campus, limit=3):
        if not question.strip() or campus not in CAMPUS_CODES or not 1 <= limit <= 20:
            raise ValueError('请提供非空问题、有效校区，以及 1–20 的候选数量。')
        from qdrant_client import models
        with self.lock:
            self._check_snapshot()
            started = perf_counter()
            vector = self.model.encode(QUERY_PREFIX + question, normalize_embeddings=True).tolist()
            embedding_ms = (perf_counter() - started) * 1000
            query_filter = models.Filter(must=[
                    models.FieldCondition(key='campus_codes', match=models.MatchValue(value=CAMPUS_CODES[campus])),
                    models.FieldCondition(key='knowledge_state', match=models.MatchValue(value='trial')),
                ])
            started = perf_counter()
            total_count = self.client.count(self.meta['collection'], exact=True).count
            eligible_count = self.client.count(self.meta['collection'], count_filter=query_filter, exact=True).count
            filter_ms = (perf_counter() - started) * 1000
            started = perf_counter()
            results = self.client.query_points(collection_name=self.meta['collection'], query=vector,
                query_filter=query_filter, limit=limit, with_payload=True).points
            search_ms = (perf_counter() - started) * 1000
            records = [dict(score=r.score, **r.payload) for r in results]
            trace = dict(engine='Qdrant 本地模式', collection=self.meta['collection'],
                         embedding_model=self.meta['model'], dimension=self.meta['dimension'],
                         metric='cosine', collection_count=total_count, eligible_count=eligible_count,
                         top_k=limit, query_prefix=QUERY_PREFIX,
                         steps=[dict(key='embedding', label='问题向量化', duration_ms=round(embedding_ms, 3),
                                     detail=f'将问题编码为 {self.meta["dimension"]} 维向量'),
                                dict(key='filter', label='校区条件筛选', duration_ms=round(filter_ms, 3),
                                     detail=f'{total_count} 条知识中，{eligible_count} 条符合校区及试用状态条件（计数耗时）'),
                                dict(key='search', label='向量相似度检索', duration_ms=round(search_ms, 3),
                                     detail=f'返回 {len(records)} 条候选，最多取 {limit} 条')])
            return records, trace

    def encode(self, texts, query=False):
        """Normalised embeddings with the same model as the index (used for reviewed knowledge)."""
        with self.lock:
            prefix = QUERY_PREFIX if query else ''
            return self.model.encode([prefix + t for t in texts], normalize_embeddings=True).tolist()

    def close(self):
        self.client.close()


def retrieve(question, campus, limit=3):
    retriever = LocalRetriever()
    try:
        return retriever.search(question, campus, limit)
    finally:
        retriever.close()

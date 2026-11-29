"""Embed the prepared trial questions and persist them to local Qdrant."""
import hashlib
import json
from datetime import datetime, timezone

from rag_common import DATA, MODEL, QUERY_PREFIX, load_model, load_records


def main():
    from qdrant_client import QdrantClient, models
    records = load_records()
    raw = (DATA / 'prepared/knowledge_trial.jsonl').read_bytes()
    fingerprint = hashlib.sha256(raw).hexdigest()
    print(f'准备为 {len(records)} 条试用知识生成向量。首次运行需要下载模型。', flush=True)
    model = load_model()
    revision = model.rag_revision
    if not revision:
        raise RuntimeError('无法确定模型版本，停止建库以避免混用向量。')
    dimension = model.get_sentence_embedding_dimension()
    vectors = model.encode([r['text'] for r in records], normalize_embeddings=True,
                           batch_size=16, show_progress_bar=True)
    # A new source snapshot/model gets a new collection; old indexes stay intact.
    key = hashlib.sha256(f'{MODEL}:{revision}:{fingerprint}'.encode()).hexdigest()[:20]
    collection = 'campus_trial_' + key
    client = QdrantClient(path=str(DATA / 'qdrant'))
    try:
        if not client.collection_exists(collection):
            client.create_collection(collection, vectors_config=models.VectorParams(
                size=dimension, distance=models.Distance.COSINE))
        # Local mode filters payloads directly; indexes are relevant in server mode.
        client.upsert(collection_name=collection, wait=True, points=[
            models.PointStruct(id=r['point_id'], vector=v.tolist(), payload=r)
            for r, v in zip(records, vectors)
        ])
        count = client.count(collection, exact=True).count
        if count != len(records):
            raise RuntimeError(f'入库数量不一致：{count} / {len(records)}')
    finally:
        client.close()
    metadata = dict(collection=collection, model=MODEL, model_revision=revision,
                    query_prefix=QUERY_PREFIX, dimension=dimension, records=count,
                    source_sha256=fingerprint, built_at=datetime.now(timezone.utc).isoformat())
    temp = DATA / 'active_index.json.tmp'
    temp.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    temp.replace(DATA / 'active_index.json')
    print(f'索引建立成功：{count} 条，向量维度 {dimension}。')
    print('下一步：python scripts/search_knowledge.py "饭卡丢了怎么办？" --campus 通州校区')


if __name__ == '__main__':
    main()

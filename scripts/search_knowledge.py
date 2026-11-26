"""Inspect retrieved candidates. This does not generate or approve an answer."""
import argparse
import hashlib
import json

from rag_common import CAMPUS_CODES, DATA, MODEL, QUERY_PREFIX, load_model


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('question')
    parser.add_argument('--campus', choices=list(CAMPUS_CODES), required=True)
    parser.add_argument('--limit', type=int, default=3)
    args = parser.parse_args()
    if not args.question.strip() or not 1 <= args.limit <= 20:
        parser.error('问题不能为空，limit 必须在 1 到 20 之间。')
    path = DATA / 'active_index.json'
    if not path.exists():
        parser.error('还没有索引，请先运行 scripts/build_index.py。')
    meta = json.loads(path.read_text(encoding='utf-8'))
    fingerprint = hashlib.sha256((DATA / 'prepared/knowledge_trial.jsonl').read_bytes()).hexdigest()
    if fingerprint != meta['source_sha256']:
        parser.error('知识文件已更新，请重新运行 build_index.py。')
    if meta['model'] != MODEL or meta['query_prefix'] != QUERY_PREFIX:
        parser.error('模型配置已变化，请重新建立索引。')
    model = load_model(revision=meta['model_revision'])
    vector = model.encode(QUERY_PREFIX + args.question, normalize_embeddings=True).tolist()
    from qdrant_client import QdrantClient, models
    client = QdrantClient(path=str(DATA / 'qdrant'))
    try:
        results = client.query_points(collection_name=meta['collection'], query=vector,
            query_filter=models.Filter(must=[
                models.FieldCondition(key='campus_codes', match=models.MatchValue(value=CAMPUS_CODES[args.campus])),
                models.FieldCondition(key='knowledge_state', match=models.MatchValue(value='trial')),
            ]), limit=args.limit, with_payload=True).points
    finally:
        client.close()
    print('\n以下为试用检索候选，分数不是正确率；资料当前有效性仍需核实。')
    if not results:
        print('未找到符合校区条件的知识。')
    for i, result in enumerate(results, 1):
        r = result.payload
        print(f'\n{i}. 分数 {result.score:.4f} | {r["qa_id"]}')
        print('问题：', r['question'])
        print('参考答案：', r['answer'])
        print('适用校区：', r['campus_raw'])
        if r.get('issue'):
            print('数据备注：', r['issue'])
        for source in r['sources']:
            print('来源：', source['title'], source['url'])
            print('读取情况：', source['source_type'])
            if source.get('limitations'):
                print('来源限制：', source['limitations'])


if __name__ == '__main__':
    main()

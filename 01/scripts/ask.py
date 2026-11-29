"""Retrieve local meal knowledge, then generate an answer through DeepSeek."""
import argparse
import json
import os
from rag_common import CAMPUS_CODES
from retrieval import retrieve
from deepseek_client import generate, make_payload


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('question')
    parser.add_argument('--campus', required=True, choices=list(CAMPUS_CODES))
    parser.add_argument('--limit', type=int, default=3)
    parser.add_argument('--dry-run', action='store_true', help='仅查看提交给模型的内容，不调用 API')
    args = parser.parse_args()
    key = os.getenv('DEEPSEEK_API_KEY', '')
    if not args.dry_run and not key.strip():
        parser.exit(1, '请先设置 DEEPSEEK_API_KEY。配置方法见 README，不要在聊天里提供密钥。\n')
    try:
        candidates = retrieve(args.question, args.campus, args.limit)
        if args.dry_run:
            print(json.dumps(make_payload(args.question, args.campus, candidates), ensure_ascii=False, indent=2))
            return
        print('\n正在根据本地知识调用 DeepSeek……', flush=True)
        result = generate(args.question, args.campus, candidates, key)
        print('\n' + result['answer'])
        print('\n提示：以下回答基于试用资料，办理前仍需核实时效。')
        used = [r for r in candidates if r['qa_id'] in result['evidence_ids']]
        if not used:
            print('模型未声明采用具体资料，请勿将回答视为有来源的办理指引。')
        seen = set()
        for r in used:
            print('\n采用知识：', r['qa_id'], r['question'])
            if r.get('issue'):
                print('资料备注：', r['issue'])
            for s in r['sources']:
                identity = (s['source_key'], s.get('limitations'))
                if identity not in seen:
                    seen.add(identity)
                    print('来源：', s['title'], s['url'])
                    print('读取情况：', s['source_type'])
                    if s.get('limitations'):
                        print('来源限制：', s['limitations'])
    except ValueError as exc:
        parser.exit(1, str(exc) + '\n')


if __name__ == '__main__':
    main()

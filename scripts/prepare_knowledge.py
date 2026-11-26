"""Prepare a reviewable RAG dataset without modifying the source SQLite file."""
import argparse
import hashlib
import json
import sqlite3
import uuid
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = ROOT / 'outputs/餐食问答库_联网补充版_20261103/餐食问答库.sqlite'
ALLOW_USAGE = '可据官方资料试用，保留时效提示'
CAMPUS_MAP = {
    '中关村校区': ['zhongguancun'],
    '通州校区': ['tongzhou'],
    '苏州校区': ['suzhou'],
    # Explicit mapping for this dataset; review against the source before release.
    '双校区': ['zhongguancun', 'tongzhou'],
    '中关村校区、通州校区': ['zhongguancun', 'tongzhou'],
}


def rejection_reasons(row, sources):
    reasons = []
    if row['usage'] != ALLOW_USAGE:
        reasons.append('answer_policy_not_allowlisted')
    if row['status'] != '官方资料已核对':
        reasons.append('status_not_allowlisted')
    if not (row['question'] or '').strip() or not (row['answer'] or '').strip():
        reasons.append('empty_question_or_answer')
    if not sources:
        reasons.append('missing_web_evidence')
    elif any(not (s['source_type'] or '').startswith('学校官方') or
             not (s['url'] or '').startswith('https://') for s in sources):
        reasons.append('source_not_official_https')
    return reasons


def prepare(db_path, output):
    db_path = Path(db_path).resolve()
    output = Path(output).resolve()
    before = hashlib.sha256(db_path.read_bytes()).hexdigest()
    accepted, excluded = [], []
    with sqlite3.connect(db_path.as_uri() + '?mode=ro', uri=True) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute('''SELECT q.*, p.usage, p.reason AS policy_reason
            FROM qa q LEFT JOIN answer_policy p ON p.qa_id=q.id ORDER BY q.id''').fetchall()
        for record in rows:
            row = dict(record)
            sources = [dict(x) for x in conn.execute('''
                SELECT s.*, e.section, e.limitations
                FROM qa_web_evidence e JOIN web_sources s ON s.source_key=e.source_key
                WHERE e.qa_id=? ORDER BY s.source_key''', (row['id'],))]
            reasons = rejection_reasons(row, sources)
            if reasons:
                excluded.append({'qa_id': row['id'], 'question': row['question'],
                                 'status': row['status'], 'usage': row['usage'],
                                 'reasons': reasons})
                continue
            text = '\n'.join(f'{label}：{row[key] or ""}' for label, key in [
                ('分类', 'category'), ('业务背景', 'context'),
                ('适用校区（源数据）', 'campus'), ('问题', 'question'), ('答案', 'answer')])
            accepted.append({
                'point_id': str(uuid.uuid5(uuid.NAMESPACE_URL, 'campus-qa:' + row['id'])),
                'qa_id': row['id'], 'question': row['question'], 'answer': row['answer'],
                'category': row['category'], 'context': row['context'],
                'campus_raw': row['campus'],
                'campus_codes': CAMPUS_MAP.get(row['campus'], []),
                'campus_scope_known': row['campus'] in CAMPUS_MAP,
                'text': text, 'content_hash': hashlib.sha256(text.encode()).hexdigest(),
                'source_status': row['status'], 'answer_usage': row['usage'],
                'issue': row['issue'], 'sources': sources,
                'source_keys': [s['source_key'] for s in sources],
                'knowledge_state': 'trial', 'requires_time_caveat': True,
                'valid_from': None, 'valid_until': None,
            })
    after = hashlib.sha256(db_path.read_bytes()).hexdigest()
    if before != after:
        raise RuntimeError('Source changed during preparation; rerun against a stable snapshot.')
    ids = [x['point_id'] for x in accepted]
    if len(ids) != len(set(ids)):
        raise ValueError('Duplicate point IDs')
    output.mkdir(parents=True, exist_ok=True)
    def write_jsonl(name, records):
        (output / name).write_text(''.join(json.dumps(r, ensure_ascii=False) + '\n'
                                         for r in records), encoding='utf-8')
    write_jsonl('knowledge_trial.jsonl', accepted)
    write_jsonl('excluded.jsonl', excluded)
    manifest = {
        'schema_version': 1, 'source_db': str(db_path), 'source_sha256': before,
        'total_qa': len(rows), 'trial_records': len(accepted), 'excluded_records': len(excluded),
        'unknown_campus_records': sum(not x['campus_scope_known'] for x in accepted),
        'exclusion_reasons': dict(Counter(r for x in excluded for r in x['reasons'])),
        'source_types_in_trial': dict(Counter(s['source_type'] for x in accepted for s in x['sources'])),
        'campus_mapping': CAMPUS_MAP,
        'limitations': [
            'Selection follows existing database labels; no new web or business verification performed.',
            'Trial records are not production-approved knowledge.',
            'No effective dates inferred from publication or checking dates.',
            'Unknown campus is not treated as universally applicable.',
            'Generated question variants and article titles/summaries are not embedded at this stage.',
            'content_hash identifies text changes; it is not an approved business version ID.',
        ],
    }
    (output / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(manifest, ensure_ascii=False, indent=2))
    return manifest


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db', type=Path, default=DEFAULT_DB)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'data/prepared')
    args = parser.parse_args()
    prepare(args.db, args.output)

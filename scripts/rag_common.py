"""Shared paths and model loading for the local retrieval prototype."""
import json
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
DATA = BASE / 'data'
MODEL = 'BAAI/bge-small-zh-v1.5'
QUERY_PREFIX = '为这个句子生成表示以用于检索相关文章：'
CAMPUS_CODES = {'通州校区': 'tongzhou', '中关村校区': 'zhongguancun', '苏州校区': 'suzhou'}


def load_model(revision=None):
    from sentence_transformers import SentenceTransformer
    cached_only = revision is not None
    if revision is None:
        from huggingface_hub import HfApi
        revision = HfApi().model_info(MODEL).sha
    model = SentenceTransformer(MODEL, revision=revision,
                                cache_folder=str(DATA / 'models'), device='cpu',
                                local_files_only=cached_only)
    model.rag_revision = revision
    return model


def load_records():
    path = DATA / 'prepared/knowledge_trial.jsonl'
    records = [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines() if line.strip()]
    if not records:
        raise ValueError('试用知识为空，请先运行 prepare_knowledge.py。')
    if len({r['point_id'] for r in records}) != len(records):
        raise ValueError('知识 point_id 重复。')
    if any(r['knowledge_state'] != 'trial' or not r['text'].strip() for r in records):
        raise ValueError('知识状态或正文不符合试用索引要求。')
    return records

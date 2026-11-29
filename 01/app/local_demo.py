"""Explicit no-key presentation mode. Uses the bundled source records and local rules."""
import hashlib
import json
import math
import re
from collections import Counter
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'data' / 'prepared' / 'knowledge_trial.jsonl'
CODES = {'通州校区':'tongzhou', '中关村校区':'zhongguancun', '苏州校区':'suzhou'}


def normalized(text):
    text = re.sub(r'(?:通州|中关村|苏州)(?:校区)?', '', text)
    for old, new in [('校园卡','饭卡'),('不见了','挂失'),('丢了','挂失'),('怎么办理','办理'),('无信号','没有信号')]:
        text = text.replace(old, new)
    return ''.join(re.findall(r'[\w\u4e00-\u9fff]+', text.lower()))


def vector(text):
    # Review entries include an answer, but lookup is based on the editor's question.
    text = normalized(text.split('问题：')[-1].split('\n答案：')[0])
    features = Counter(text[i:i+2] for i in range(len(text)-1))
    features.update({'word/'+word:3 for word in ('饭卡','挂失','充值','补办','刷不了','热线','投影','信号','食堂') if word in text})
    vec = [0.] * 512
    for word, count in features.items():
        idx = int.from_bytes(hashlib.blake2s(word.encode(),digest_size=4).digest(), 'big') % len(vec)
        vec[idx] += count
    norm = math.sqrt(sum(v*v for v in vec)) or 1
    return [v / norm for v in vec]


class DemoRetriever:
    def __init__(self):
        self.records = [json.loads(line) for line in DATA.read_text(encoding='utf-8').splitlines() if line.strip()]
        self.vectors = [vector(r['question']) for r in self.records]

    def encode(self, texts, query=False):
        return [vector(text) for text in texts]

    def search(self, question, campus, limit):
        q = vector(question)
        rows = []
        for record,v in zip(self.records,self.vectors):
            if CODES[campus] in record['campus_codes']:
                score = sum(a*b for a,b in zip(q,v))
                if score >= .30:
                    rows.append(dict(record,score=score))
        return sorted(rows,key=lambda r:r['score'],reverse=True)[:limit]

    def close(self):
        pass


def answer(question, campus, candidates, unused_key):
    if not candidates or candidates[0]['score'] < .38:
        return dict(answer='本地演示资料中暂未找到匹配条目。可以换个问法，或使用校园服务台查询。', evidence_ids=[])
    item = candidates[0]
    return dict(answer=item['answer'], evidence_ids=[item['qa_id']])


def rewrite(question, campus, history, unused_key):
    if history and re.fullmatch(r'(?:那|换|那么)?(?:通州|中关村|苏州)(?:校区)?(?:呢|怎么样)?[？?。 ]*', question.strip()):
        return campus + '：' + re.sub(r'(?:通州|中关村|苏州)(?:校区)?', '', history[-1]['question'])
    return question


def extract(question, draft, history):
    q = question.strip()
    ticket = re.search(r'HQ-[\dA-Z-]+',q)
    for keywords,intent in [(('放弃草稿',),'abandon'),(('取消','撤销工单'),'cancel'),(('仍未','没修好','未解决'),'reopen'),(('确认修好','确认解决'),'close'),(('查进度','查询工单','查工单'),'query')]:
        if any(k in q for k in keywords):
            return dict(intent=intent,ticket_id=ticket.group() if ticket else None,note=q if intent=='reopen' else '')
    loc = re.search(r'(?:学宿|品园|知行|公寓|宿舍|教学|公学)?[一二三四五六七八九十0-9]+(?:号楼|楼|舍)[－\- ]*(?:\d{2,4}室?)?',q)
    room = re.search(r'(?:房间(?:号)?(?:改为|改成|是)?|改成|改为|是)\s*(\d{2,4})(?:室)?',q)
    location = loc.group().strip() if loc else None
    if room and not loc:
        location = re.sub(r'\d{2,4}室?$', '', draft.get('location','')) + room.group(1) + '室'
    issue = re.sub(r'[,，。 ]*(?:帮我|我要|请)?(?:提交)?报修[。！! ]*$', '', q).strip('，, 。')
    if not re.search(r'漏|坏|故障|异常|损坏|不亮|没亮|不通|不制冷|不工作|无信号|没信号|无法|损|松动|破|滴水|堵',issue):
        issue = None
    elif len(issue) < 5:
        issue = '设施故障：' + issue
    return dict(intent='update',location=location,description=issue)

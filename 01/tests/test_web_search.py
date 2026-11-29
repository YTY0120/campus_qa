"""Official-site web fallback: allowlist, extraction, API integration. No real network or API key."""
import json
import os
import sys
import tempfile
import unittest
from functools import partial
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from app import web_search
from app.main import create_app as _create_app
from deepseek_client import generate_web, DeepSeekError

create_app = partial(_create_app, auth_required=False)


class UrlRules(unittest.TestCase):
    def test_link_rule_matches_official_search_page(self):
        self.assertEqual(web_search.result_url({'isOutLink': 0, 'url': '1.html', 'appId': ['30']}), 'https://news.ruc.edu.cn/1.html')
        self.assertEqual(web_search.result_url({'isOutLink': 0, 'url': '2.html', 'appId': ['1']}), 'https://www.ruc.edu.cn/2.html')
        self.assertEqual(web_search.result_url({'isOutLink': 0, 'url': '3.html', 'appId': ['1', '30']}), 'https://news.ruc.edu.cn/3.html')
        self.assertEqual(web_search.result_url({'isOutLink': 1, 'outLinkUrl': 'https://info.ruc.edu.cn/a.html'}), 'https://info.ruc.edu.cn/a.html')

    def test_rejects_anything_off_the_official_domain(self):
        self.assertIsNone(web_search.result_url({'isOutLink': 1, 'outLinkUrl': 'https://mp.weixin.qq.com/s/x'}))
        self.assertIsNone(web_search.result_url({'isOutLink': 1, 'outLinkUrl': 'http://news.ruc.edu.cn/a.html'}))
        self.assertIsNone(web_search.result_url({'isOutLink': 0, 'url': 'javascript:alert(1)', 'appId': ['30']}))
        for url in ('https://evilruc.edu.cn/', 'https://ruc.edu.cn.evil.com/', 'ftp://ruc.edu.cn/'):
            self.assertFalse(web_search.allowed_url(url), url)
        self.assertTrue(web_search.allowed_url('https://ruc.edu.cn/x'))

    def test_extracts_article_body_and_centres_on_keyword(self):
        page = ('<html><body><nav>导航菜单</nav><div class="page-content"><p>' + '前文。' * 1500
                + '图灵班每年招收约30人。</p><!-- 隐藏旧稿 --></div><script>var x=1</script></body></html>')
        text = web_search.extract_text(page, ['图灵班'])
        self.assertIn('图灵班每年招收约30人', text)
        self.assertNotIn('导航菜单', text)
        self.assertNotIn('隐藏旧稿', text)
        self.assertLessEqual(len(text), web_search.MAX_PAGE_CHARS)


def site(handler_pages, rows):
    def handler(request):
        if request.url.path.endswith('/search/v1/contents'):
            return httpx.Response(200, json={'result': True, 'data': {'total': len(rows), 'rows': rows}})
        if str(request.url) in handler_pages:
            return handler_pages[str(request.url)]
        return httpx.Response(404, text='missing')
    return httpx.Client(transport=httpx.MockTransport(handler))


class Gather(unittest.TestCase):
    def test_reads_pages_and_falls_back_to_snippet(self):
        rows = [
            {'title': '<span>图灵班</span>介绍', 'url': '1.html', 'appId': ['30'], 'isOutLink': 0, 'contentDate': '2023-09-05 00:00:00', 'dataSource': '教务处', 'description': '摘要一'},
            {'title': '外部转载', 'outLinkUrl': 'https://example.com/x', 'isOutLink': 1, 'description': '不应出现'},
            {'title': '页面打不开', 'url': '2.html', 'appId': ['1'], 'isOutLink': 0, 'description': '只有摘要'},
        ]
        pages = {'https://news.ruc.edu.cn/1.html': httpx.Response(200, headers={'content-type': 'text/html; charset=utf-8'},
                 text='<div class="page-content"><p>' + '图灵实验班培养计算机领军人才。' * 8 + '</p></div>')}
        found = web_search.gather(['图灵班 介绍'], client=site(pages, rows))
        self.assertEqual([p['web_id'] for p in found['pages']], ['W1', 'W2'])
        first, second = found['pages']
        self.assertEqual((first['title'], first['date'], first['site'], first['full_text']), ('图灵班介绍', '2023-09-05', '教务处', True))
        self.assertIn('领军人才', first['content'])
        self.assertEqual((second['url'], second['content'], second['full_text']), ('https://www.ruc.edu.cn/2.html', '只有摘要', False))
        self.assertNotIn('example.com', json.dumps(found))

    def test_search_failure_is_reported_not_raised_as_http_error(self):
        client = httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(500)))
        with self.assertRaises(web_search.WebSearchError):
            web_search.gather(['图灵班'], client=client)


class Citations(unittest.TestCase):
    def reply(self, content):
        body = {'choices': [{'finish_reason': 'stop', 'message': {'content': json.dumps(content, ensure_ascii=False)}}]}
        return httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, json=body)))

    def test_only_supplied_page_ids_are_accepted(self):
        pages = [dict(web_id='W1', title='t', date='', site='', content='c')]
        ok = generate_web('q', '通州校区', pages, 'k', client=self.reply({'answer': '好', 'web_ids': ['W1', 'W1']}))
        self.assertEqual(ok['web_ids'], ['W1'])
        with self.assertRaises(ValueError):
            generate_web('q', '通州校区', pages, 'k', client=self.reply({'answer': '好', 'web_ids': ['W9']}))


class EmptyRetriever:
    def search(self, *args):
        return []

    def close(self):
        pass


class KnowledgeRetriever(EmptyRetriever):
    def search(self, *args):
        return [dict(qa_id='a', question='如何挂失', campus_raw='双校区', issue=None,
                     sources=[dict(source_key='s', title='指南', url='https://example.edu.cn', source_type='学校官方')])]


WEB_PAGE = dict(web_id='W1', title='图灵班介绍', url='https://news.ruc.edu.cn/1.html', date='2023-09-05', site='教务处', full_text=True, content='...')


def web_outcome(ids=('W1',)):
    return dict(keywords=['图灵班'], keyword_ms=5.0,
                found=dict(pages=[WEB_PAGE], keyword='图灵班', result_count=3, search_ms=10.0, fetch_ms=20.0),
                result=dict(answer='图灵班是计算机拔尖班。', web_ids=list(ids)), generation_ms=30.0)


class ApiFallback(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(self.temp.cleanup)
        self.calls = []
        self.env = patch.dict(os.environ, {'DEEPSEEK_API_KEY': 'test-only'})
        self.env.start()
        self.addCleanup(self.env.stop)

    def ask(self, retriever, generator=None, fallback=None, question='介绍一下图灵班'):
        def record(*args):
            self.calls.append(args)
            return fallback(*args)
        kwargs = dict(store_path=Path(self.temp.name) / 'h.sqlite', web_fallback=record if fallback else None)
        if generator:
            kwargs['generator'] = generator
        with TestClient(create_app(lambda: retriever, **kwargs)) as client:
            response = client.post('/api/chat', json=dict(question=question, campus='中关村校区'))
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_uses_official_site_when_no_local_candidates(self):
        data = self.ask(EmptyRetriever(), fallback=lambda *a: web_outcome())
        self.assertEqual((data['status'], data['answer_source'], data['answer']), ('answered', 'web', '图灵班是计算机拔尖班。'))
        self.assertEqual(data['web_sources'][0]['url'], 'https://news.ruc.edu.cn/1.html')
        self.assertEqual(data['evidence'], [])
        self.assertIn('未经人工审核', data['notice'])
        self.assertEqual(self.calls[0][1:], ('中关村校区', 'test-only'))

    def test_uses_official_site_when_model_declared_no_evidence(self):
        data = self.ask(KnowledgeRetriever(), generator=lambda *a: dict(answer='没有资料。', evidence_ids=[]), fallback=lambda *a: web_outcome())
        self.assertEqual(data['answer_source'], 'web')

    def test_not_called_when_local_knowledge_answers(self):
        data = self.ask(KnowledgeRetriever(), generator=lambda *a: dict(answer='可挂失。', evidence_ids=['a']), fallback=lambda *a: web_outcome())
        self.assertEqual((data['answer_source'], data['web_sources']), ('knowledge', []))
        self.assertEqual(self.calls, [])

    def test_failures_keep_the_local_reply(self):
        def broken(*args):
            raise web_search.WebSearchError('down')
        for fallback in (broken, lambda *a: web_outcome(ids=()), lambda *a: dict(found=None, keywords=[], keyword_ms=1.0)):
            data = self.ask(EmptyRetriever(), fallback=fallback)
            self.assertEqual((data['status'], data['web_sources'], data['answer_source']), ('no_evidence', [], None))
            self.assertEqual(data['answer'], '现有试用知识没有适用于该校区的资料。')

    def test_disabled_by_default_for_create_app(self):
        data = self.ask(EmptyRetriever())
        self.assertEqual(data['status'], 'no_evidence')


if __name__ == '__main__':
    unittest.main()

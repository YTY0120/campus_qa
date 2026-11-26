import json
import sys
import unittest
from pathlib import Path
import httpx
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from deepseek_client import generate, make_payload


class GenerationTests(unittest.TestCase):
    candidates = [dict(qa_id='a', question='如何挂失', answer='通过自助机挂失', sources=[])]

    def client(self, content, status=200, finish='stop'):
        def handler(request):
            self.assertEqual(request.url.host, 'api.deepseek.com')
            self.assertNotIn('test-key', request.content.decode())
            return httpx.Response(status, json={'choices': [dict(finish_reason=finish,
                message={'content': json.dumps(content)})]})
        return httpx.Client(transport=httpx.MockTransport(handler))

    def test_success(self):
        with self.client(dict(answer='请使用自助机挂失。', evidence_ids=['a'])) as c:
            self.assertEqual(generate('挂失', '通州校区', self.candidates, 'test-key', c)['evidence_ids'], ['a'])

    def test_unknown_citation_rejected(self):
        with self.client(dict(answer='答案', evidence_ids=['invented'])) as c:
            with self.assertRaisesRegex(ValueError, '无效的知识引用'):
                generate('问题', '通州校区', self.candidates, 'test-key', c)

    def test_truncated_answer_rejected(self):
        with self.client(dict(answer='截断', evidence_ids=['a']), finish='length') as c:
            with self.assertRaisesRegex(ValueError, '未正常完成'):
                generate('问题', '通州校区', self.candidates, 'test-key', c)

    def test_auth_failure(self):
        with self.client({}, status=401) as c:
            with self.assertRaisesRegex(ValueError, 'API Key 无效'):
                generate('问题', '通州校区', self.candidates, 'test-key', c)

    def test_no_candidates_does_not_need_key(self):
        self.assertEqual(generate('问题', '通州校区', [], '')['evidence_ids'], [])

    def test_missing_key(self):
        with self.assertRaisesRegex(ValueError, '未设置'):
            generate('问题', '通州校区', self.candidates, '')


if __name__ == '__main__':
    unittest.main()

class RewriteTests(unittest.TestCase):
    def test_history_is_data_and_key_never_in_payload(self):
        from deepseek_client import rewrite_question
        def handler(request):
            data = json.loads(request.content)
            self.assertNotIn('rewrite-test-key', request.content.decode())
            user = json.loads(data['messages'][1]['content'])
            self.assertEqual(user['history'][0]['question'], '饭卡丢了怎么办')
            self.assertEqual(user['current_question'], '那找回来呢')
            return httpx.Response(200, json={'choices': [dict(finish_reason='stop', message=dict(content=json.dumps({'query': '饭卡挂失后又找回了能用吗'})))]})
        with httpx.Client(transport=httpx.MockTransport(handler)) as client:
            self.assertEqual(rewrite_question('那找回来呢', '通州校区', [dict(question='饭卡丢了怎么办', answer='挂失')], 'rewrite-test-key', client), '饭卡挂失后又找回了能用吗')

    def test_invalid_query_rejected(self):
        from deepseek_client import rewrite_question
        for query in ['', 'x' * 2001, 42]:
            with httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, json={'choices': [dict(finish_reason='stop', message=dict(content=json.dumps({'query': query})))]}))) as client:
                with self.assertRaises(ValueError):
                    rewrite_question('追问', '通州校区', [{'question': '前文', 'answer': '答案'}], 'test-key', client)

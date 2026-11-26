import unittest
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from prepare_knowledge import rejection_reasons, ALLOW_USAGE, CAMPUS_MAP


class EligibilityTests(unittest.TestCase):
    def setUp(self):
        self.row = dict(usage=ALLOW_USAGE, status='官方资料已核对', question='问题', answer='答案')
        self.sources = [dict(source_type='学校官方，正文已读取', url='https://example.edu.cn/a')]

    def test_trial_eligible(self):
        self.assertEqual(rejection_reasons(self.row, self.sources), [])

    def test_conflict_excluded_even_when_policy_allows(self):
        self.row['status'] = '待核对冲突'
        self.assertIn('status_not_allowlisted', rejection_reasons(self.row, self.sources))

    def test_missing_policy_fails_closed(self):
        self.row['usage'] = None
        self.assertIn('answer_policy_not_allowlisted', rejection_reasons(self.row, self.sources))

    def test_missing_or_reprinted_source_excluded(self):
        self.assertIn('missing_web_evidence', rejection_reasons(self.row, []))
        self.sources[0]['source_type'] = '公开转载，待学校原文复核'
        self.assertIn('source_not_official_https', rejection_reasons(self.row, self.sources))

    def test_unknown_campus_is_not_all_campuses(self):
        self.assertEqual(CAMPUS_MAP.get('原文未明确', []), [])


if __name__ == '__main__':
    unittest.main()

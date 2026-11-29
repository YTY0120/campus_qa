import sys
import unittest
from pathlib import Path
from threading import Lock
import numpy as np
from qdrant_client import QdrantClient, models
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from retrieval import LocalRetriever


class RetrievalTraceTests(unittest.TestCase):
    def test_counts_filter_scores_and_timings(self):
        r = LocalRetriever.__new__(LocalRetriever)
        r.meta = dict(collection='test', model='test-model', dimension=2)
        r.lock = Lock()
        r._check_snapshot = lambda: None
        class Model:
            def encode(self, *args, **kwargs):
                return np.array([1., 0.])
        r.model = Model()
        r.client = QdrantClient(':memory:')
        r.client.create_collection('test', vectors_config=models.VectorParams(size=2, distance=models.Distance.COSINE))
        r.client.upsert('test', points=[models.PointStruct(id=i, vector=v,
            payload=dict(qa_id=str(i),campus_codes=[campus],knowledge_state='trial'))
            for i,v,campus in [(1,[1.,0.],'tongzhou'),(2,[0.,1.],'tongzhou'),(3,[1.,0.],'suzhou')]])
        try:
            records, trace = r.search_with_trace('问题','通州校区',1)
            self.assertEqual(trace['collection_count'],3)
            self.assertEqual(trace['eligible_count'],2)
            self.assertEqual(len(records),1)
            self.assertEqual(records[0]['qa_id'],'1')
            self.assertAlmostEqual(records[0]['score'],1.)
            self.assertEqual([s['key'] for s in trace['steps']],['embedding','filter','search'])
            self.assertTrue(all(s['duration_ms']>=0 for s in trace['steps']))
            empty, trace = r.search_with_trace('问题','中关村校区',3)
            self.assertEqual(empty,[])
            self.assertEqual(trace['eligible_count'],0)
        finally:
            r.close()

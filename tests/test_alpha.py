"""Public ALPHA artifact is an explicit facts-only/synthetic projection."""
import json,tempfile,unittest
from pathlib import Path
from alpha.build import ROOT,STATIC,build,facts,generate

class AlphaBundleTests(unittest.TestCase):
    def test_generated_projection_current_and_price_free(self):
        for name,value in generate().items():self.assertEqual(json.loads((ROOT/name).read_text()),value)
        data=facts();self.assertGreaterEqual(len(data['events']),24)
        for event in data['events']:
            self.assertEqual(event['reactions']['markets'],{'brent':[],'wti':[]})
            self.assertNotIn('prices',event);self.assertNotIn('change_percent',json.dumps(event))
            self.assertTrue(event['evidence']);self.assertTrue(all(e['reuse_note'] for e in event['evidence']))
    def test_allowlist_contains_complete_runtime_not_private_payloads(self):
        with tempfile.TemporaryDirectory() as folder:
            target=Path(folder)/'public';m=build(target)
            self.assertFalse(m['private_data_included']);self.assertFalse(m['live_orders']);self.assertFalse(m['analytics'])
            self.assertEqual(m['files'],sorted(p.relative_to(target).as_posix() for p in target.rglob('*') if p.is_file()))
            for name in m['files']:
                self.assertFalse(any(p in name.split('/') for p in ['work','data','.git','stooq']))
                self.assertNotIn(Path(name).suffix,['.csv','.sqlite','.db'])
            self.assertTrue(json.loads((target/'alpha/signals-demo.json').read_text())['synthetic'])
            for name in STATIC:self.assertEqual((ROOT/name).read_bytes(),(target/name).read_bytes())
            with self.assertRaises(ValueError):build(target)
    def test_never_build_into_original_data(self):
        with self.assertRaises(ValueError):build(ROOT/'data')

if __name__=='__main__':unittest.main()

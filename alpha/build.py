"""Strict public preview allowlist: no vendor prices, private reports or runtime state."""
import argparse,json,shutil
from pathlib import Path
from event_history.library import require
from signal_ratings.demo import screen_fixture
ROOT=Path(__file__).resolve().parents[1]

STATIC=['alpha/index.html','alpha/style.css','alpha/app.mjs','alpha/demo.mjs','alpha/practice.mjs','alpha/journal.mjs',
        'trading/core.mjs','trading/storage.mjs','matching/engine.mjs','matching/design.css',
        'signals/contract.mjs','signal_ratings/policy.json']


def facts():
    source=json.loads((ROOT/'matching/catalog.json').read_text())
    events=source['events']
    projected=[]
    for e in events:
        # Authored summaries and public citation metadata only. All numeric
        # price reactions, source rows and price payload fingerprints omitted.
        projected.append({k:e[k] for k in ('id','title','category','description','geography','affected_commodities','occurred','first_public','evidence','features')}|
             dict(reactions={'anchor':e['reactions']['anchor'],'markets':{'brent':[],'wti':[]}}))
    return dict(schema_version=1,kind='project_authored_event_facts_only',events=projected,
                note='Public event summaries/citation facts from existing research. No price series or measured returns are included. Not a forecast.')


def generate():
    return {'alpha/history.json':facts(),'alpha/signals-demo.json':screen_fixture()}


def build(target):
    target=Path(target).resolve()
    require(target!=ROOT and not target.is_relative_to(ROOT/'data'),'Dedicated preview output required')
    target.mkdir(parents=True,exist_ok=True)
    require(not any(target.iterdir()),'Use a new empty preview directory; never overwrite prior output')
    for name in STATIC:
        p=target/name;p.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/name,p)
    for name,data in generate().items():
        p=target/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(data,indent=2)+'\n')
    # Site root is ALPHA, so every dependency stays at its original relative URL.
    (target/'index.html').write_text('<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=alpha/"><title>Market Ripple Alpha 1</title><a href="alpha/">Open Market Ripple Alpha 1</a>\n')
    manifest=dict(schema_version=1,entrypoint='/alpha/',files=sorted(STATIC+list(generate())+['index.html','PUBLIC-MANIFEST.json']),
                  private_data_included=False,credentials_included=False,synthetic_price_fixture='alpha/demo.mjs',
                  price_policy='Synthetic practice numbers only; historical event export contains authored facts and links, no price reactions.',
                  private_imports='Browser-local memory only; never uploaded or bundled.',live_orders=False,analytics=False)
    (target/'PUBLIC-MANIFEST.json').write_text(json.dumps(manifest,indent=2)+'\n')
    require(sorted(p.relative_to(target).as_posix() for p in target.rglob('*') if p.is_file())==manifest['files'],'Unexpected deployment file')
    return manifest


def main():
    p=argparse.ArgumentParser();p.add_argument('--output');p.add_argument('--write-generated',action='store_true');p.add_argument('--check',action='store_true');a=p.parse_args()
    generated=generate()
    if a.write_generated:
        for name,data in generated.items():(ROOT/name).write_text(json.dumps(data,indent=2)+'\n')
    if a.check:
        for name,data in generated.items():require(json.loads((ROOT/name).read_text())==data,'Generated public fixture changed')
        print('PASS: ALPHA fact-only/synthetic preview fixtures and explicit source allowlist')
    if a.output:print(json.dumps({'public_files':len(build(a.output)['files']),'private_data_included':False}))

if __name__=='__main__':main()

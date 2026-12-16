"""Fixed exploratory price-pattern table from the reviewed public EIA capture.

No tuning to outcomes. All rule/sign/horizon combinations retained. Price
changes are from observed spot values, not executable returns. For cross-oil
comparisons, align actual joint reporting dates before measuring either leg.
Historical release clocks are unknown; a one-observation lag is a sensitivity,
not proof that a price would have been available. No private input.
"""
import csv, hashlib, json, statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RULES = (
    dict(lookback=1, threshold=1.5, horizon=3),
    dict(lookback=5, threshold=1.0, horizon=5),
    dict(lookback=20, threshold=4.0, horizon=10),
    dict(lookback=30, threshold=6.0, horizon=10),
)
COST = 0.5  # percentage-point move-size sensitivity, not an actual fee quote
SOURCE_HASHES = {
    "BRENT":"fdbbd3af38c301d86dbc1ab43937614aaf7b286823f2794275af27870dcf2a9d",
    "WTI":"6db70699cc349e75fb39bf2ca7f9d243493c1bcd8fab21ad316922f0728fdbc6"
}
PERIODS = (("2006–2015","2006-01-01","2015-12-31"),("2016–2026","2016-01-01","2026-11-06"))

def rows(market):
    path = ROOT / f"verification/sources/eia-{market.lower()}.csv"
    if hashlib.sha256(path.read_bytes()).hexdigest() != SOURCE_HASHES[market]:
        raise ValueError("Historical source hash changed")
    with path.open(newline="") as file:
        result = [(r["date"], float(r["value"])) for r in csv.DictReader(file) if r["status"] == "numeric"]
    assert all(a[0] < b[0] for a,b in zip(result,result[1:]))
    return dict(result)

def move(a,b): return 100*(b/a-1)

def summarize(cases):
    vals = [r["after"] for r in cases]
    return dict(n=len(vals),up=sum(v>0 for v in vals),down=sum(v<0 for v in vals),
                upBeyond=sum(v>COST for v in vals),downBeyond=sum(v<-COST for v in vals),
                median=round(statistics.median(vals),3) if vals else None)

def cohort(dates, lead, target, rule, side, lag, start, end):
    l,h,t=rule["lookback"],rule["horizon"],rule["threshold"]
    cases=[]; last_end=-1
    for i in range(l,len(dates)-lag-h):
        j=i-l; f=i+lag+h
        if j<=last_end or dates[j]<start or dates[f]>end:continue
        # Positive spot observations only throughout the full used window.
        # Negative WTI prices are real; exclude rather than turn ratios into nonsense.
        if min(lead[k] for k in range(j,f+1))<=0 or min(target[k] for k in range(j,f+1))<=0:continue
        before=move(lead[j],lead[i])
        if side=="up" and before<t:continue
        if side=="down" and before>-t:continue
        after=move(target[i+lag],target[f])
        cases.append(dict(start=dates[j],signal=dates[i],entry=dates[i+lag],end=dates[f],before=before,after=after,entryPrice=target[i+lag],endPrice=target[f]))
        last_end=f
    return cases

def build():
    data={m:rows(m) for m in SOURCE_HASHES}
    out={}
    for source,target in ((a,b) for a in data for b in data):
        dates=sorted(set(data[source])&set(data[target]))
        a=[data[source][d] for d in dates]; b=[data[target][d] for d in dates]
        for rule in RULES:
            for side in ("up","down"):
                key=f"{source}:{target}:{rule['lookback']}:{side}"
                periods=[]; allcases=[]; lagzero=[]
                for name,start,end in PERIODS:
                    cases=cohort(dates,a,b,rule,side,1,start,end)
                    allcases+=cases
                    lagzero+=cohort(dates,a,b,rule,side,0,start,end)
                    periods.append(dict(period=name,**summarize(cases)))
                out[key]=dict(**summarize(allcases),periods=periods,noLag=summarize(lagzero),
                    examples=[{**r,"before":round(r["before"],3),"after":round(r["after"],3)} for r in allcases[-3:]])
    return dict(captured="2026-11-13",through="2026-11-06",sourceHashes=SOURCE_HASHES,cost=COST,
                rules=list(RULES),evidence=out)

if __name__=="__main__":
    import argparse
    p=argparse.ArgumentParser();p.add_argument("--check",action="store_true");args=p.parse_args()
    output=ROOT/"alpha2/movement-evidence.mjs"
    content="// Generated from pinned public EIA spot observations; see generate_movement_evidence.py.\nexport const movementEvidence = "+json.dumps(build(),separators=(",",":"),ensure_ascii=False)+";\n"
    if args.check:
        if output.read_text()!=content:raise SystemExit("Movement evidence differs from reproducible source")
    else:output.write_text(content)
    print("PASS: 32 fixed own-market and cross-oil pattern/sign comparisons")

import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,events} from '../alpha2/data.mjs';
import {DAY,blank,cash,enter,close,pnl,watch,bindWatch,finishWatch,assessment,change,validSeries,validState,quote} from '../alpha2/model.mjs';
import {parseEia,refreshMarket} from '../alpha2/feed.mjs';
const now=Date.parse('2026-12-15T20:00:00Z'), source='https://example.test/fixture';
const q=(price,at=now)=>({price,at,source});
const trade={event:events[0].id,symbol:'DAL',amount:5,q:q(20),consent:true};
test('Dated EIA seed has real source provenance, missing WTI holiday omitted',()=>{
  for(const s of Object.values(seed))assert.ok(validSeries(s,now));
  assert.equal(seed.BRENT.rows.at(-1).price,101.36);
  assert.equal(seed.WTI.rows.at(-1).price,84.21);
  assert.equal(seed.WTI.rows.find(r=>r.date==='2026-11-26'),undefined);
  assert.equal(change(seed.BRENT,1).toFixed(2),'6.48');
});
test('Short-term flag is exploratory, long horizons calculated only when available',()=>{
  assert.equal(assessment(seed.BRENT,now).rating,'Possible');
  assert.equal(assessment(seed.WTI,now).rating,'Watch');
  assert.equal(change(seed.WTI,100),null);
  assert.equal(assessment(seed.BRENT,now+3*DAY).rating,'No action');
  assert.equal(assessment({rows:[]},now).rating,'No action');
});
test('Explicit consent, cash and paper price restrictions',()=>{
  assert.throws(()=>enter(blank(),{...trade,consent:false},now));
  assert.throws(()=>enter(blank(),{...trade,amount:11},now));
  assert.throws(()=>enter(blank(),{...trade,q:q(20,now-DAY-1)},now));
  assert.throws(()=>enter(blank(),{...trade,q:q(20,now+1)},now));
  assert.throws(()=>enter(blank(),{...trade,q:q(0)},now));
  assert.throws(()=>quote({...q(20),source:'javascript:alert(1)'},now));
  let s=blank(); for(let i=0;i<5;i++)s=enter(s,{...trade,amount:10},now);
  assert.equal(cash(s),0);assert.throws(()=>enter(s,trade,now));
});
test('Entry and exit, immutable baseline, negative outcomes retained',()=>{
  const s=enter(blank(),trade,now);assert.equal(cash(s),45);assert.equal(pnl(s.trades[0]),null);assert.ok(validState(s));
  assert.throws(()=>close(s,s.trades[0].id,q(18,now),true,now));
  assert.throws(()=>close(s,s.trades[0].id,q(18,now+1000),false,now+1000));
  const c=close(s,s.trades[0].id,q(18,now+1000),true,now+1000);
  assert.equal(s.trades[0].exit,undefined);assert.equal(c.trades[0].entry.price,20);
  assert.ok(Math.abs(pnl(c.trades[0])+0.5)<1e-9);assert.equal(cash(c),49.5);
  assert.throws(()=>close(c,c.trades[0].id,q(19,now+2000),true,now+2000));
  assert.ok(validState(c));
});
test('Prospective watches require future baseline and full review interval',()=>{
  let s=watch(blank(),events[0].id,'DAL',now,'down');const id=s.watches[0].id;
  assert.throws(()=>watch(s,events[0].id,'DAL',now,'down'));
  assert.throws(()=>bindWatch(s,id,q(20,now-1000),now));
  s=bindWatch(s,id,q(20,now+1000),now+1000);
  assert.throws(()=>bindWatch(s,id,q(21,now+2000),now+2000));
  assert.throws(()=>finishWatch(s,id,q(18,now+DAY),now+DAY));
  s=finishWatch(s,id,q(21,now+3*DAY+1000),now+3*DAY+1000);
  assert.equal(s.watches[0].outcome.matched,false);assert.ok(validState(s));
  assert.throws(()=>finishWatch(s,id,q(18,now+4*DAY),now+4*DAY));
});
test('Corrupt and forged state does not pass validation',()=>{
  assert.equal(validState({version:1,trades:[{}],watches:[]}),false);
  const s=enter(blank(),trade,now);
  assert.equal(validState({...s,trades:[{...s.trades[0],entry:{price:0}}]}),false);
});
test('EIA parser refuses wrong series, missing data, future dates',()=>{
  class Parser{parseFromString(){return {body:{textContent:'wrong'},querySelectorAll:()=>[]}}}
  assert.throws(()=>parseEia('', 'BRENT', now,Parser));
  class Fixture{parseFromString(){return {body:{textContent:'Europe Brent Spot Price FOB Release Date: 12/9/2026 Next Release Date: 12/16/2026'},querySelectorAll:()=>[
    {querySelectorAll:()=>['2026 Dec- 7 to Dec-11','95.19','101.36','','',''].map(textContent=>({textContent}))}
  ]}}}
  const s=parseEia('', 'BRENT', now,Fixture);assert.equal(s.rows.length,2);assert.equal(s.rows[1].date,'2026-12-08');assert.equal(s.release,'2026-12-09');
});
test('Failed external request leaves previous series unchanged',async()=>{
  await assert.rejects(refreshMarket('BRENT',seed.BRENT,async()=>({ok:false}),now));
  assert.equal(seed.BRENT.rows.at(-1).price,101.36);
});

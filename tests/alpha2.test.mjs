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

import {movementIdeas,historical,evidenceTier,describeMovement} from '../alpha2/moves.mjs';
test('Reproducible signal evidence includes small moves and mixed directions',()=>{
  assert.equal(Object.keys(historical.evidence).length,32);
  const ideas=movementIdeas(seed,now);
  const find=(m,n)=>ideas.find(x=>x.market===m&&x.lookback===n);
  assert.equal(find('BRENT',5).move.toFixed(2),'3.13');
  assert.equal(find('WTI',5).move.toFixed(2),'-2.89');
  assert.equal(find('WTI',5).rating,'Watch');
  assert.equal(find('WTI',5).bias,null);
  assert.equal(find('WTI',5).stats.n,313);
  assert.equal(find('BRENT',30).bias,'up');
  assert.equal(find('BRENT',30).rating,'Possible');
  assert.equal(find('BRENT',30).stats.n,75);
  assert.equal(find('BRENT',30).stats.up,48);
  assert.equal(find('BRENT',30).stats.median.toFixed(2),'1.78');
  assert.equal(find('WTI',20).rating,'Possible');
  assert.ok(find('BRENT',30).cross);
  assert.equal(describeMovement(find('BRENT',30).id).side,'down');
  assert.ok(ideas.every(x=>!x.stale));
  assert.ok(movementIdeas(seed,now+3*DAY).every(x=>x.stale));
  assert.ok(ideas.every(x=>x.rating!=='Likely'));
  assert.deepEqual(evidenceTier(null),{rating:'Watch',bias:null});
});
test('Custom review intervals and prior journal remain compatible',()=>{
  const old=enter(blank(),trade,now);
  delete old.trades[0].reviewDays;
  assert.ok(validState(old));
  const s=watch(old,'movement:BRENT:30:down:2026-12-08','BRENT',now,'up',10);
  const id=s.watches[0].id,base=bindWatch(s,id,q(20,now+1000),now+1000);
  assert.ok(validState(base));
  assert.throws(()=>finishWatch(base,id,q(21,now+5*DAY),now+5*DAY));
  assert.ok(validState(finishWatch(base,id,q(21,now+10*DAY+1000),now+10*DAY+1000)));
});

import {rankPossible,historicalSupport} from '../alpha2/moves.mjs';
import {pendingReviews,calendarReminder} from '../alpha2/reminders.mjs';
test('Ranked ideas favour historical hurdle hits with sample-size adjustment, not move size',()=>{
  const ideas=movementIdeas(seed,now),ranked=rankPossible(ideas);
  assert.deepEqual(ranked.map(i=>[i.market,i.lookback]),[['BRENT',30],['BRENT',20],['WTI',20]]);
  assert.equal(historicalSupport(ranked[0]).hits,47);
  assert.equal(historicalSupport(ranked[0]).n,75);
  assert.ok(historicalSupport(ranked[0]).score>historicalSupport(ranked[1]).score);
  assert.equal(rankPossible(movementIdeas(seed,now+3*DAY)).length,0);
  assert.equal(rankPossible(ideas.filter(i=>i.rating==='Watch')).length,0);
});
test('Calendar review export fixes the stored UTC review date and includes a local alert',()=>{
  let s=enter(blank(),{...trade,days:10},now);
  assert.equal(pendingReviews(s).length,1);
  const r=pendingReviews(s)[0];
  const ics=calendarReminder(r,now,'https://example.test/');
  assert.ok(ics.includes('DTSTART:20261225T200000Z\r\n'));
  assert.ok(ics.includes('TRIGGER:PT0S\r\nACTION:DISPLAY'));
  assert.ok(ics.includes('URL:https://example.test/'));
  assert.throws(()=>calendarReminder(r,r.review));
  assert.equal(pendingReviews(close(s,r.id,q(21,now+1000),true,now+1000)).length,0);
  s=watch(blank(),events[0].id,'DAL',now,'down',5);
  assert.equal(pendingReviews(s).length,0);
  s=bindWatch(s,s.watches[0].id,q(20,now+1000),now+1000);
  assert.equal(pendingReviews(s)[0].review,now+1000+5*DAY);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {startPractice,practiceOperation as op,practiceValue,restorePractice} from '../alpha/practice.mjs';
import {DATES} from '../alpha/demo.mjs';
import {emptyJournal,recordObservation as capture,recordComparison as compare,validateJournal,observationSummary,publicURL} from '../alpha/journal.mjs';
const buy=(s,amount=5)=>op(s,{kind:'buy',amount,manual:true,confirmed:true});
const next=s=>op(s,{kind:'advance'});
const close=s=>op(s,{kind:'close',confirmed:true});
const input={title:'An observation',market:'NVDA',direction:'UNCERTAIN',horizon:5,currency:'USD',source_url:'https://example.org/release',reference:100,spy_reference:200,published_at:'2026-12-01T10:00:00Z'};
const start='2026-12-01T12:00:00.000Z',later='2026-12-02T12:00:00.000Z';
test('ALPHA reuses accounting, small £50 balances, positive and negative exits',()=>{
 const s=startPractice(),b=buy(s);assert.equal(s.account.cash,50);assert.equal(b.account.cash,45);assert.equal(practiceValue(b).equity,50);
 const win=close(next(b));assert.ok(Math.abs(win.account.cash-50.05)<1e-9);assert.ok(win.account.realised>0);
 const loss=close(next(next(b)));assert.ok(Math.abs(loss.account.cash-49.9)<1e-9);assert.ok(loss.account.realised<0);
 assert.deepEqual(restorePractice(loss),loss);
});
test('ratings, absent consent, leverage, excessive and malformed allocations never buy',()=>{
 for(const manual of [false,undefined])assert.throws(()=>op(startPractice(),{kind:'buy',amount:5,confirmed:true,manual,rating:'POSSIBLE'}));
 assert.throws(()=>op(startPractice(),{kind:'buy',amount:5,manual:true}));
 for(const n of [-1,0,0.5,5.001,11,51,NaN,Infinity,'5'])assert.throws(()=>buy(startPractice(),n));
 assert.throws(()=>buy(buy(startPractice())));
 assert.throws(()=>op(startPractice(),{kind:'close',confirmed:true}));
});
test('missing synthetic quote blocks fills and valuation, never carries forward',()=>{
 let s=buy(startPractice());for(let i=0;i<4;i++)s=next(s);
 assert.equal(s.account.cursor,'2024-01-08');assert.equal(practiceValue(s).equity,null);assert.equal(practiceValue(s).quote,null);
 assert.throws(()=>close(s),/missing/);assert.throws(()=>buy({...s,account:{...s.account,positions:[]}}),/missing/);
 assert.notEqual(practiceValue(next(s)).equity,null);
 let end=startPractice();for(let i=1;i<DATES.length;i++)end=next(end);assert.throws(()=>next(end));
});
test('restore reconstructs cash and units, rejects fabricated quotes and old accounts',()=>{
 const s=buy(startPractice()),forged=structuredClone(s);forged.account.cash=999;forged.account.positions[0].units=999;
 assert.deepEqual(restorePractice(forged),s);
 forged.account.journal[0].quote.price=999;assert.throws(()=>restorePractice(forged),/fixed synthetic/);
 for(const raw of [null,{}, {version:1}, {...s,account:{...s.account,initial:100}}])assert.throws(()=>restorePractice(raw));
});
test('capture is frozen before outcomes, later comparison appends both wins and losses',async()=>{
 const empty=emptyJournal(),one=await capture(empty,input,start),frozen=JSON.stringify(one.entries[0]);
 const two=await compare(one,one.entries[0].id,{observed_at:later,reference:90,spy_reference:210,source_url:'https://example.org/later'},later);
 assert.equal(empty.entries.length,0);assert.equal(one.entries.length,1);assert.equal(JSON.stringify(two.entries[0]),frozen);
 assert.ok(Math.abs(two.entries[1].payload.change_percent+10)<1e-8);assert.ok(Math.abs(two.entries[1].payload.excess_pp+15)<1e-8);
 assert.equal(two.entries[1].payload.horizon_settled,false);assert.equal(two.entries[1].payload.independently_validated,false);
 assert.equal((await validateJournal(JSON.parse(JSON.stringify(two)))).entries.length,2);
 assert.equal(observationSummary(two)[0].comparisons.length,1);
});
test('missing references stay missing: later values cannot repair frozen baseline',async()=>{
 const j=await capture(emptyJournal(),{...input,reference:null,spy_reference:null},start);
 const c=await compare(j,j.entries[0].id,{observed_at:later,reference:120,spy_reference:220,source_url:'https://example.org/later'},later);
 assert.equal(c.entries[1].payload.change_percent,null);assert.equal(c.entries[1].payload.excess_pp,null);assert.equal(c.entries[1].payload.status,'unsettled_missing_reference');
 assert.equal(c.entries[0].payload.reference,null);assert.equal(c.entries[0].payload.rating,'NO ACTION');
});
test('future, same-time, backdated, changed or deleted journal records fail closed',async()=>{
 const j=await capture(emptyJournal(),input,start),base={reference:101,spy_reference:null,source_url:'https://example.org/later'};
 for(const observed_at of [start,'2026-11-30T12:00:00Z','2027-01-01T00:00:00Z'])await assert.rejects(compare(j,j.entries[0].id,{...base,observed_at},later));
 await assert.rejects(capture(j,{...input,published_at:'2027-01-01T00:00:00Z'},later));
 await assert.rejects(capture(j,input,'2026-11-30T12:00:00Z'));
 const changed=structuredClone(j);changed.entries[0].payload.reference=123;await assert.rejects(validateJournal(changed),/chain changed/);
 const c=await compare(j,j.entries[0].id,{...base,observed_at:later},later);c.entries.shift();await assert.rejects(validateJournal(c));
});
test('credential URLs, script URLs, negative and unknown inputs are rejected',async()=>{
 for(const url of ['javascript:alert(1)','http://example.org','https://name:password@example.org','https://example.org?api_key=x','https://example.org?access_token=x'])assert.throws(()=>publicURL(url));
 for(const changes of [{market:'UNKNOWN'},{direction:'LIKELY'},{reference:-1},{spy_reference:0},{horizon:3}])await assert.rejects(capture(emptyJournal(),{...input,...changes},start));
});

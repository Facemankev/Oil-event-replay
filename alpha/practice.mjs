/** ALPHA adapter around the unchanged PR #2 accounting engine. */
import {newAccount,buy,close,advance,restore,clone,ASSUMPTIONS} from '../trading/core.mjs';
import {DEMO_ID,DATES,demoQuote} from './demo.mjs';
const check=(ok,message)=>{if(!ok)throw Error(message)};
export function startPractice(){return {version:1,demo_id:DEMO_ID,account:newAccount(50,'historical',DATES[0])}}
export function practiceQuote(state){return demoQuote(state.account.cursor)}
export function practiceValue(state){
 const quote=practiceQuote(state);
 return {cash:state.account.cash,invested:state.account.positions.reduce((s,p)=>s+p.cost,0),
  equity:quote?state.account.cash+state.account.positions.reduce((s,p)=>s+p.units*quote.price,0):null,
  realised:state.account.realised,quote};
}
export function practiceOperation(previous,operation,now=Date.now()){
 check(previous?.demo_id===DEMO_ID,'Unsupported practice snapshot.');
 const state=clone(previous),q=practiceQuote(state);
 if(operation.kind==='advance')state.account=advance(state.account,DATES);
 else if(operation.kind==='buy'){
  check(operation.manual===true&&operation.confirmed===true,'Manual synthetic practice needs explicit confirmation. Ratings cannot authorise entry.');
  check(!state.account.positions.length,'Close the current virtual position first.');
  check(q,'The synthetic quote is missing. No earlier price is substituted.');
  check(typeof operation.amount==='number'&&operation.amount<=10,'Use a small allocation, at most £10.');
  state.account=buy(state.account,'BRENT',operation.amount,q,'User-confirmed SYNTHETIC exercise, not an evidence-authorised entry',now);
 }else if(operation.kind==='close'){
  check(operation.confirmed===true,'Confirm the virtual sale.');
  check(q,'The synthetic quote is missing; a sale cannot use a stale price.');
  check(state.account.positions.length===1,'No virtual position is open.');
  state.account=close(state.account,state.account.positions[0].id,q,now);
 }else throw Error('Unsupported practice operation.');
 return state;
}
export function restorePractice(raw){
 check(raw?.version===1&&raw.demo_id===DEMO_ID&&raw.account?.mode==='historical'&&raw.account.initial===50,'Keep this backup separately: it is not an ALPHA synthetic £50 practice.');
 let balance=50,open=false;
 for(const j of raw.account.journal||[]){
  check(JSON.stringify(j.quote)===JSON.stringify(demoQuote(j.replayDate)),'Backup quote differs from the fixed synthetic fixture.');
  if(j.action==='buy'){check(!open&&j.amountGBP<=10&&j.amountGBP<=balance,'Invalid practice allocation or overlapping positions.');balance-=j.amountGBP;open=true}
  else if(j.action==='close'){check(open,'No position to close.');balance+=j.amountGBP;open=false}
  else throw Error('Unsupported paper ledger operation.');
 }
 const account=restore(raw.account,DATES);
 check(account.positions.length<=1,'Only one reference position is supported.');
 return {version:1,demo_id:DEMO_ID,account};
}
export {ASSUMPTIONS};

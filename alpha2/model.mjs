export const START = 50;
export const DAY = 86400000;
export const percent = (start,end) => 100*(end/start-1);
export const isDate = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export const dateISO = t => new Date(t).toISOString().slice(0,10);
export const goodUrl = s => {
  try { const u=new URL(s); return u.protocol==='https:' && !!u.hostname && !u.username && !u.password; }
  catch {return false;}
};
export const latest = s => s.rows.at(-1);
export function change(s,n) {
  const a=s.rows.at(-1-n), b=latest(s);
  return a && b ? percent(a.price,b.price) : null;
}
export function validSeries(s,now=Date.now()) {
  if(!s || !isDate(s.release)||!isDate(s.checked)||s.release>s.checked||s.checked>dateISO(now)||!goodUrl(s.source)||!Array.isArray(s.rows)||s.rows.length<2||s.rows.length>30000) return false;
  return s.rows.every((r,i)=>isDate(r.date)&&r.date<=s.release&&Number.isFinite(r.price)&&r.price>0&&(!i||r.date>s.rows[i-1].date));
}
// Signals are exploratory observation flags, not forecasts. Never turn a missing value into zero.
export function assessment(s, now=Date.now()) {
  if(!validSeries(s,now)) return {rating:'No action',reason:'Market observations unavailable.'};
  if(now-Date.parse(s.release+'T00:00:00Z')>8*DAY) return {rating:'No action',reason:'Published data is stale. Check the source.'};
  const one=change(s,1);
  return Math.abs(one)>=5
   ? {rating:'Possible',reason:'A move of at least 5% between published observations merits research; not a validated trading rule.'}
   : {rating:'Watch',reason:'No 5% observation-to-observation move. Monitor rather than infer a direction.'};
}
export function blank(){return {version:1,watches:[],trades:[]};}
export function cash(s){return START-s.trades.reduce((a,t)=>a+t.amount-(t.exit?t.amount*t.exit.price/t.entry.price:0),0);}
export function quote(q,now=Date.now(),after=0){
  if(!q||!Number.isFinite(q.price)||q.price<=0||!goodUrl(q.source)||!Number.isFinite(q.at)||q.at>now||q.at<=after||now-q.at>DAY) throw Error('Use a positive USD quote observed in the last 24 hours, with its HTTPS source and a valid time.');
  return {price:q.price,source:q.source,at:q.at};
}
export const reviewDays = w => w.reviewDays ?? 3;
const validReviewDays = n => [3,5,10,20].includes(n);
export function watch(s,event,market,now=Date.now(),direction='up',days=3){
  now=Math.floor(now/1000)*1000;
  if(!event||!market||!['up','down'].includes(direction)||!validReviewDays(days)) throw Error('Choose an event, market and direction.');
  if(s.watches.some(w=>w.event===event&&w.market===market&&w.direction===direction&&!w.outcome)) throw Error('Already watching this ripple.');
  return {...s,watches:[...s.watches,{id:crypto.randomUUID(),event,market,direction,created:now,reviewDays:days,review:now+days*DAY}]};
}
export function bindWatch(s,id,q,now=Date.now()){
  const w=s.watches.find(x=>x.id===id);
  if(!w||w.baseline||w.outcome) throw Error('Baseline is already set or watch missing.');
  // No backdated baseline. Quote must be observed at or after this watch was created.
  const base=quote(q,now,w.created-1);
  return {...s,watches:s.watches.map(x=>x.id===id?{...x,baseline:base,review:base.at+reviewDays(w)*DAY}:x)};
}
export function finishWatch(s,id,q,now=Date.now()){
  const w=s.watches.find(x=>x.id===id);
  if(!w?.baseline||w.outcome) throw Error('Record a baseline before the later observation.');
  const later=quote(q,now,w.baseline.at);
  if(later.at<w.review) throw Error('The scheduled calendar-day review is not due yet.');
  const move=percent(w.baseline.price,later.price);
  return {...s,watches:s.watches.map(x=>x.id===id?{...x,outcome:{...later,move,matched:w.direction==='up'?move>0:move<0}}:x)};
}
export function enter(s, {event,symbol,amount,q,consent,days=3},now=Date.now()){
  if(!consent||!event||!validReviewDays(days)||typeof symbol!=='string'||!/^[A-Z0-9.:-]{1,20}$/.test(symbol)||!Number.isFinite(amount)||amount<1||amount>10||amount>cash(s)+1e-8) throw Error('Confirm paper-only, a valid USD ticker and a $1–$10 amount within virtual cash.');
  const entry=quote(q,now);
  return {...s,trades:[...s.trades,{id:crypto.randomUUID(),event,symbol,amount,entry,created:now,reviewDays:days,review:now+days*DAY}]};
}
export function close(s,id,q,consent,now=Date.now()){
  const t=s.trades.find(x=>x.id===id);
  if(!consent||!t||t.exit) throw Error('Confirm the open paper position.');
  const exit=quote(q,now,Math.max(t.created,t.entry.at));
  return {...s,trades:s.trades.map(x=>x.id===id?{...x,exit}:x)};
}
export function pnl(t){return t.exit?t.amount*(t.exit.price/t.entry.price-1):null;}
export function validState(s){
  if(!s||s.version!==1||!Array.isArray(s.watches)||!Array.isArray(s.trades)) return false;
  const q=x=>x&&Number.isFinite(x.price)&&x.price>0&&Number.isFinite(x.at)&&goodUrl(x.source);
  return s.trades.every(t=>typeof t.id==='string'&&typeof t.event==='string'&&/^[A-Z0-9.:-]{1,20}$/.test(t.symbol)&&t.amount>=1&&t.amount<=10&&q(t.entry)&&Number.isFinite(t.created)&&validReviewDays(reviewDays(t))&&t.review===t.created+reviewDays(t)*DAY&&(!t.exit||q(t.exit)&&t.exit.at>Math.max(t.created,t.entry.at))) &&
  s.watches.every(w=>typeof w.id==='string'&&typeof w.event==='string'&&typeof w.market==='string'&&['up','down'].includes(w.direction)&&Number.isFinite(w.created)&&Number.isFinite(w.review)&&validReviewDays(reviewDays(w))&&w.review===(w.baseline?w.baseline.at:w.created)+reviewDays(w)*DAY&&(!w.baseline||q(w.baseline)&&w.baseline.at>=w.created)&&(!w.outcome||w.baseline&&q(w.outcome)&&w.outcome.at>=w.review&&w.outcome.move===percent(w.baseline.price,w.outcome.price)&&w.outcome.matched===(w.direction==='up'?w.outcome.move>0:w.outcome.move<0))) &&
  new Set([...s.trades,...s.watches].map(x=>x.id)).size===s.trades.length+s.watches.length&&cash(s)>=-1e-8;
}

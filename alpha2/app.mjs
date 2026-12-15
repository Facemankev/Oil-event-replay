import {seed,events,sources,checked as seedChecked} from './data.mjs';
import {assessment,blank,cash,change,close,DAY,enter,finishWatch,bindWatch,latest,pnl,validState,watch} from './model.mjs';
import {refreshMarket} from './feed.mjs';
const $=s=>document.querySelector(s);
const key='market-ripple-alpha2-v1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>(v<0?'-':'')+'$'+Math.abs(v).toFixed(2);
const pct=v=>v===null?'—':(v>0?'+':'')+v.toFixed(2)+'%';
const dir=v=>v>0?'direction-up':v<0?'direction-down':'';
const d=v=>new Date(typeof v==='string'&&v.length===10?v+'T12:00:00Z':v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const time=v=>new Date(v).toLocaleString('en-GB');
const label={BRENT:'Brent',WTI:'WTI'};
const eventName=id=>events.find(e=>e.id===id)?.title||id;
let ledger=blank(),storage=true,corrupt=false,raw=null;
try {raw=localStorage.getItem(key);if(raw){ledger=JSON.parse(raw);if(!validState(ledger))throw Error('Invalid saved ledger');}}
catch(e){if(raw){corrupt=true;ledger=blank();}else storage=false;}
let page='today',market='BRENT',windowSize=20,series=structuredClone(seed),fetching=false,feedMessage='Manually sourced snapshot · checked '+d(seedChecked);
function announce(s){$('#notice').textContent=s;$('#notice').hidden=false;}
function save(next){if(corrupt)throw Error('Saved ledger is invalid. Export original before clearing browser data.');ledger=next;try{localStorage.setItem(key,JSON.stringify(ledger));}catch{storage=false;}render();}
function link(href,name){return '<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>';}
function btn(name,act,extra='',primary=false){return '<button class="mr-btn '+(primary?'mr-btn-primary':'')+'" data-act="'+act+'" '+extra+'>'+esc(name)+'</button>';}
function header(title,subtitle){return '<section class="intro"><h1>'+esc(title)+'</h1><p>'+esc(subtitle)+'</p></section>';}
function card(e){
  const result=e.market?(latest(series[e.market]).date===e.date?assessment(series[e.market]):{rating:'No action',reason:'The latest price observation is no longer aligned with this event. Recheck news.'}):{rating:'No action',reason:'No matched current prices or historical market evidence.'};
  return '<article class="mr-panel mr-glass"><div class="headline-row cardhead"><div><div class="meta">'+esc(d(e.date))+'</div><h2>'+esc(e.title)+'</h2></div><span class="rating '+(result.rating==='Possible'?'possible':'')+'">'+esc(result.rating)+'</span></div>'+
  '<div class="answer-grid"><div><h4>What happened</h4><p>'+esc(e.what)+'</p></div><div><h4>Potential ripple</h4><p>'+esc(e.outlook)+'</p></div><div><h4>Next action</h4><p>'+esc(result.rating==='No action'?'No action — '+result.reason:e.action)+'</p></div></div>'+
  '<div class="ripple-map" aria-label="Potential ripple chain">'+e.links.map((x,i)=>(i?'<span class="connector" aria-hidden="true">→</span>':'')+'<span class="node">'+esc(x)+'</span>').join('')+'</div>'+
  '<div class="actionbar">'+(e.market&&result.rating!=='No action'?btn('Track ripple','watch','data-event="'+e.id+'"',true)+btn('Paper trade','trade','data-event="'+e.id+'"'):'')+
  link(e.source,e.publisher)+'</div>'+
  '<details><summary>Historical evidence'+(e.history.length?' ('+e.history.length+' events)':'')+'</summary><p class="subtle">'+esc(result.reason)+'</p>'+
  (e.history.length?'<ul class="history-list">'+e.history.map(h=>'<li><details><summary><span>'+esc(h.title)+'</span><span class="meta">'+esc(d(h.date))+'</span></summary><p><strong>'+esc(h.summary)+'</strong></p><p>'+esc(h.detail)+'</p><div class="table-wrap"><table><thead><tr><th>Observed date</th><th>Brent USD/bbl</th></tr></thead><tbody>'+h.prices.map(r=>'<tr><td>'+esc(d(r[0]))+'</td><td>'+money(r[1])+'</td></tr>').join('')+'</tbody></table></div><div class="links">'+link(sources.BRENT,'EIA spot prices')+link(h.source,'Event context')+(h.extra?link(h.extra,'Airline market report'):'')+'</div></details></li>').join('')+'</ul><p class="subtle">Selected examples, not a validated forecast or a complete historical sample.</p>':'<p>No measured historical comparison available yet.</p>')+'</details></article>';
}
function pricePanel(){
  const s=series[market],last=latest(s),c=change(s,1);
  return '<section class="mr-panel mr-glass mr-chart-card data-panel"><div class="headline-row"><h2>Price timeline</h2><div class="market-tabs">'+['BRENT','WTI'].map(x=>btn(label[x],'market','data-market="'+x+'" aria-pressed="'+(market===x)+'"')).join('')+'</div></div><div class="quote-row"><div><div class="big">'+money(last.price)+' <span class="meta">USD/bbl</span></div><div class="price-meta">'+esc(label[market])+' spot reference · '+esc(d(last.date))+'</div></div><span class="price-change '+dir(c)+'">'+pct(c)+' <span class="meta">vs previous observation</span></span></div>'+
  '<canvas id="chart" class="chart" role="img" aria-label="Dated '+label[market]+' spot observations in US dollars. Full values in price table."></canvas><div class="market-tabs">'+[[5,'1 week'],[20,'1 month'],[100,'All available']].map(([n,t])=>btn(t,'range','data-range="'+n+'" aria-pressed="'+(windowSize===n)+'"')).join('')+'</div>'+
  '<div class="horizons">'+[1,5,10,30].map(n=>'<div class="horizon"><span>'+n+' obs.</span><b class="'+dir(change(s,n))+'">'+pct(change(s,n))+'</b></div>').join('')+'</div><div class="links">'+link(s.source,'Source: EIA · published '+d(s.release))+'<span>Delayed spot reference, not a trading quote.</span></div>'+
  '<details><summary>Show price data</summary><div class="table-wrap"><table><thead><tr><th>Observation</th><th>USD/bbl</th></tr></thead><tbody>'+s.rows.slice(-windowSize).map(r=>'<tr><td>'+esc(d(r.date))+'</td><td>'+money(r.price)+'</td></tr>').join('')+'</tbody></table></div><p class="subtle">Missing observation days are excluded; no prices are interpolated.</p></details></section>';
}
function today(){
  const due=ledger.trades.filter(t=>!t.exit&&Date.now()>=t.review);
  return header('Today’s market ripples','Recent events, historical context and a paper-research action.')+
  '<section class="inline"><span class="meta" id="feedStatus">'+esc(feedMessage)+'</span>'+btn(fetching?'Checking…':'Check price updates','refresh',fetching?'disabled':'')+'</section>'+
  (due.length?'<section class="mr-panel mr-glass"><div class="headline-row"><h3>'+due.length+' position'+(due.length===1?'':'s')+' ready to review</h3>'+btn('Review positions','portfolio','',true)+'</div></section>':'')+
  card(events[0])+pricePanel()+card(events[1])+
  '<p class="subtle">News is a dated editorial snapshot, not an automated news monitor. Price refresh checks EIA only; missing or blocked updates never become synthetic quotes.</p>';
}
function position(t){
  const due=Date.now()>=t.review;const result=pnl(t);
  return '<article class="position"><div class="headline-row"><h3>'+esc(t.symbol)+' · paper position</h3><span class="rating">'+(t.exit?'Closed':due?'Review due':'Open')+'</span></div>'+
  '<p>'+esc(eventName(t.event))+'</p><p class="meta">Entry '+money(t.entry.price)+' · '+esc(time(t.entry.at))+' · '+link(t.entry.source,'Quote source')+'</p>'+
  '<p>Allocated '+money(t.amount)+(result===null?' · Current value unknown': ' · Gross result <strong class="'+dir(result)+'">'+(result>=0?'+':'')+money(result)+'</strong>')+'</p>'+
  (t.exit?'<p class="meta">Exit '+money(t.exit.price)+' · '+esc(time(t.exit.at))+' · '+link(t.exit.source,'Quote source')+'</p>':
  '<div class="review"><strong>'+(due?'Review exit now':'Next review: '+esc(d(t.review)))+'</strong><br>Compare a fresh quote with the entry. Past oil moves sometimes reversed and sometimes continued. No automatic sell signal.</div>'+btn('Review / close paper trade','close','data-id="'+t.id+'"',true))+'</article>';
}
function watchCard(w){
  return '<article class="position"><div class="headline-row"><h3>'+esc(w.market)+' · '+esc(w.direction==='up'?'rise':'fall')+' hypothesis</h3><span class="rating">'+(w.outcome?'Observed':!w.baseline?'Needs baseline':Date.now()>=w.review?'Review due':'Watching')+'</span></div><p class="meta">'+esc(eventName(w.event))+' · logged '+esc(time(w.created))+'</p>'+
  (!w.baseline?'<p>Record a new observed quote to start the three-day test.</p>'+btn('Record baseline','baseline','data-id="'+w.id+'"',true):'<p>Baseline '+money(w.baseline.price)+' · '+esc(time(w.baseline.at))+' · '+link(w.baseline.source,'Source')+'</p>'+
  (w.outcome?'<p class="'+dir(w.outcome.move)+'">'+pct(w.outcome.move)+' · '+(w.outcome.matched?'Direction matched':'Direction not matched')+' · '+link(w.outcome.source,'Later source')+'</p>':'<p class="meta">Review after '+esc(time(w.review))+'</p>'+btn('Record later quote','outcome','data-id="'+w.id+'" '+(Date.now()>=w.review?'':'disabled'),true)))+'</article>';
}
function portfolio(){const open=ledger.trades.filter(t=>!t.exit);
  return header('My positions','Virtual money only. Track your paper trades and ripple watches.')+
   '<div class="summary-tiles"><div class="mr-tile mr-glass"><span class="meta">Virtual cash</span><b>'+money(cash(ledger))+'</b></div><div class="mr-tile mr-glass"><span class="meta">Open positions</span><b>'+open.length+'</b></div><div class="mr-tile mr-glass"><span class="meta">Ripple watches</span><b>'+ledger.watches.filter(w=>!w.outcome).length+'</b></div></div>'+
   '<section class="mr-panel mr-glass"><h2>Paper positions</h2>'+(open.length?open.map(position).join(''):'<p class="empty">No open positions. Choose a market ripple on Today.</p>'+btn('See today’s ripples','today','',true))+'</section>'+
   '<section class="mr-panel mr-glass"><h2>Ripple watches</h2>'+(ledger.watches.length?ledger.watches.map(watchCard).join(''):'<p class="empty">No watches yet. Track an event from Today to test its ripple.</p>')+'</section>';
}
function results(){const done=ledger.trades.filter(t=>t.exit),observed=ledger.watches.filter(w=>w.outcome),total=done.reduce((a,t)=>a+pnl(t),0);
  return header('Results','Real subsequent observations, not retrospective or fictional trades.')+
  '<div class="summary-tiles"><div class="mr-tile mr-glass"><span class="meta">Closed paper trades</span><b>'+done.length+'</b></div><div class="mr-tile mr-glass"><span class="meta">Gross paper P/L</span><b class="'+dir(total)+'">'+(total>=0?'+':'')+money(total)+'</b></div><div class="mr-tile mr-glass"><span class="meta">Watched directions matched</span><b>'+observed.filter(w=>w.outcome.matched).length+' / '+observed.length+'</b></div></div>'+
  '<section class="mr-panel mr-glass"><h2>Closed trades</h2>'+(done.length?done.map(position).join(''):'<p class="empty">No trade has been closed yet.</p>')+'</section><section class="mr-panel mr-glass"><h2>Completed ripple observations</h2>'+(observed.length?observed.map(watchCard).join(''):'<p class="empty">No completed three-day observations yet.</p>')+'<p class="subtle">User-entered quotes, gross USD results before fees. Local clock and manual evidence cannot independently verify prediction performance; no learning claim.</p></section>'+
  '<section class="mr-panel mr-glass"><h2>Your data</h2><p>Saved on this device only. Export a copy before clearing browser data.</p>'+btn('Export journal','export')+'</section>';
}
function render(){
  $('#main').innerHTML=(corrupt?'<p class="notice">Saved data needs review. Mutations blocked; export the original from Results.</p>':!storage?'<p class="notice">Browser storage unavailable. Export before closing.</p>':'')+({today,portfolio,results}[page]());
  document.querySelectorAll('[data-page]').forEach(x=>{if(x.dataset.page===page)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});
  $('#positionCount').textContent=ledger.trades.filter(t=>!t.exit).length||'';
  draw();
}
function draw(){
  const canvas=$('#chart');if(!canvas)return;
  const rect=canvas.getBoundingClientRect(),ratio=devicePixelRatio||1,w=rect.width,h=rect.height;canvas.width=w*ratio;canvas.height=h*ratio;
  if(w<1||h<1)return;
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);const style=getComputedStyle(document.documentElement);
  const ink=style.getPropertyValue('--mr-ink').trim(),muted=style.getPropertyValue('--mr-muted').trim(),hair=style.getPropertyValue('--mr-hair').trim(),accent=style.getPropertyValue('--mr-accent').trim();
  const rows=series[market].rows.slice(-windowSize),prices=rows.map(r=>r.price);let lo=Math.min(...prices),hi=Math.max(...prices),pad=Math.max((hi-lo)*.12,1);lo-=pad;hi+=pad;
  const l=46,r=w-12,t=8,b=h-31;
  const x=i=>l+(r-l)*i/Math.max(1,rows.length-1),y=v=>b-(v-lo)/(hi-lo)*(b-t);
  ctx.font='12px system-ui';ctx.fillStyle=muted;ctx.textAlign='right';ctx.lineWidth=1;
  for(let k=0;k<=3;k++){const v=lo+(hi-lo)*k/3,py=y(v);ctx.strokeStyle=hair;ctx.beginPath();ctx.moveTo(l,py);ctx.lineTo(r,py);ctx.stroke();ctx.fillText('$'+v.toFixed(0),l-4,py+4);}
  ctx.beginPath();ctx.strokeStyle=ink;ctx.lineWidth=2.5;prices.forEach((v,i)=>i?ctx.lineTo(x(i),y(v)):ctx.moveTo(x(i),y(v)));ctx.stroke();
  ctx.fillStyle=accent;ctx.beginPath();ctx.arc(x(rows.length-1),y(prices.at(-1)),4,0,Math.PI*2);ctx.fill();
  const short=v=>new Date(v+'T12:00:00Z').toLocaleDateString('en-GB',{month:'short',day:'numeric'});
  ctx.fillStyle=muted;ctx.textAlign='left';ctx.fillText(short(rows[0].date),l,b+22);ctx.textAlign='right';ctx.fillText(short(rows.at(-1).date),r,b+22);
}
function navigate(p){page=p;render();window.scrollTo({top:0,behavior:'instant'});}
function localDateTime(){const now=new Date();return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,19);}
function quoteFields(){return '<div class="form-two"><label>Observed price (USD)<input name="price" type="number" min="0.000001" step="any" required inputmode="decimal"></label><label>Quote time (your local time)<input name="at" type="datetime-local" step="1" value="'+localDateTime()+'" required></label></div><label>Quote source URL<input name="source" type="url" placeholder="https://…" required></label>';}
function formDialog(type,e){
  const dialog=$('#dialog');let title,fields;
  if(type==='trade'){title='Open paper position';fields='<p>Choose the exact USD-denominated instrument you see in your market app and enter its actual observed price. EIA spot prices are not tradeable instruments.</p><label>Exact instrument ticker<input name="symbol" placeholder="e.g. DAL" maxlength="20" required></label><label>Virtual allocation (USD)<input type="number" min="1" max="10" step="1" name="amount" value="5" required></label>'+quoteFields();}
  else if(type==='watch'){title='Track a ripple';fields='<p>Record a prospective hypothesis first, then enter a new price observation. Review after three calendar days.</p><label>Market / instrument (exact USD symbol)<select name="market"><option value="BRENT">Brent reference</option><option value="WTI">WTI reference</option><option value="DAL" selected>Delta Air Lines (DAL)</option><option value="UAL">United Airlines (UAL)</option><option value="AAL">American Airlines (AAL)</option></select></label><label>Test direction<select name="direction"><option value="up">Price rises</option><option value="down" selected>Price falls</option></select></label>';}
  else {title=type==='close'?'Review and close paper position':type==='baseline'?'Record baseline quote':'Record later quote';fields='<p>'+esc(type==='close'?'Use a new quote for '+e.symbol+' from after your entry. No previous or simulated price is reused.':'Use a new observation of '+e.market+' from the same type of reference or instrument.')+'</p>'+quoteFields();}
  if(type==='trade'||type==='close')fields+='<label class="check"><input type="checkbox" name="consent" required> I confirm this is a manual paper exercise, not a real order.</label>';
  dialog.innerHTML='<h2 id="dialogTitle">'+title+'</h2><form class="forms">'+fields+'<p class="dialog-error" role="alert"></p><div class="actions"><button type="button" class="mr-btn" data-act="cancel">Cancel</button><button class="mr-btn mr-btn-primary" type="submit">'+(type==='close'?'Confirm close':type==='trade'?'Confirm paper entry':'Save observation')+'</button></div></form>';
  dialog.querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();try{
      const f=new FormData(event.currentTarget),q={price:Number(f.get('price')),at:new Date(f.get('at')).getTime(),source:f.get('source')};
      let next;
      if(type==='watch')next=watch(ledger,e.id,f.get('market'),Date.now(),f.get('direction'));
      if(type==='trade')next=enter(ledger,{event:e.id,symbol:String(f.get('symbol')).trim().toUpperCase(),amount:Number(f.get('amount')),q,consent:f.has('consent')});
      if(type==='close')next=close(ledger,e.id,q,f.has('consent'));
      if(type==='baseline')next=bindWatch(ledger,e.id,q);
      if(type==='outcome')next=finishWatch(ledger,e.id,q);
      save(next);dialog.close();navigate(type==='outcome'||type==='close'?'results':'portfolio');announce(type==='watch'?'Ripple saved. Record a baseline from My positions.':'Saved to your paper journal.');
    }catch(err){dialog.querySelector('.dialog-error').textContent=err.message;}
  });
  dialog.showModal();
}
async function refresh(){
  if(fetching)return;fetching=true;feedMessage='Checking official EIA price pages…';render();
  const result=await Promise.allSettled(['BRENT','WTI'].map(m=>refreshMarket(m,series[m])));
  let count=0;result.forEach((r,i)=>{if(r.status==='fulfilled'){series[['BRENT','WTI'][i]]=r.value;count++;}});
  fetching=false;feedMessage=count===2?'EIA pages checked · '+time(Date.now()):count===1?'One EIA source updated; other unavailable. Check price dates.':'Update unavailable · retaining the dated EIA snapshot';
  render();announce(feedMessage);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.page){navigate(b.dataset.page);return;}
  const a=b.dataset.act;
  if(a==='market'){market=b.dataset.market;render();}
  if(a==='range'){windowSize=Number(b.dataset.range);render();}
  if(a==='refresh')refresh();
  if(a==='portfolio'||a==='today')navigate(a);
  if(a==='watch'||a==='trade')formDialog(a,events.find(x=>x.id===b.dataset.event));
  if(a==='close')formDialog(a,ledger.trades.find(x=>x.id===b.dataset.id));
  if(a==='baseline'||a==='outcome')formDialog(a,ledger.watches.find(x=>x.id===b.dataset.id));
  if(a==='cancel')$('#dialog').close();
  if(a==='export'){
    const blob=new Blob([corrupt?raw:JSON.stringify(ledger,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='market-ripple-alpha2-journal.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
  }
});
$('#theme').addEventListener('click',()=>{const dark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=dark?'light':'dark';draw();});
window.addEventListener('resize',draw);
render();
// Check due price publication on opening only; never claim background monitoring.
if(Date.now()>=Date.parse(seed.BRENT.nextRelease+'T00:00:00Z'))refresh();

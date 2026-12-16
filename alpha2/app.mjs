import {seed,events,sources,checked as seedChecked} from './data.mjs';
import {assessment,blank,cash,change,close,DAY,enter,finishWatch,bindWatch,latest,pnl,validState,watch,reviewDays} from './model.mjs';
import {refreshMarket} from './feed.mjs';
import {movementIdeas,describeMovement,historical,evidenceTier,historicalSupport,rankPossible} from './moves.mjs';
import {pendingReviews,calendarReminder} from './reminders.mjs';
const $=s=>document.querySelector(s);
const key='market-ripple-alpha2-v1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>(v<0?'-':'')+'$'+Math.abs(v).toFixed(2);
const pct=v=>v===null?'—':(v>0?'+':'')+v.toFixed(2)+'%';
const dir=v=>v>0?'direction-up':v<0?'direction-down':'';
const d=v=>new Date(typeof v==='string'&&v.length===10?v+'T12:00:00Z':v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const time=v=>new Date(v).toLocaleString('en-GB');
const label={BRENT:'Brent',WTI:'WTI'};
const eventName=id=>{const x=describeMovement(id);return events.find(e=>e.id===id)?.title||(x?label[x.market]+' · '+x.lookback+' observation '+(x.side==='up'?'rise':'fall')+' · '+d(x.date):id);};
let ledger=blank(),storage=true,corrupt=false,raw=null;
try {raw=localStorage.getItem(key);if(raw){ledger=JSON.parse(raw);if(!validState(ledger))throw Error('Invalid saved ledger');}}
catch(e){if(raw){corrupt=true;ledger=blank();}else storage=false;}
let page='today',market='BRENT',windowSize=20,series=structuredClone(seed),fetching=false,feedMessage='Manually sourced snapshot · checked '+d(seedChecked);
function announce(s){$('#notice').textContent=s;$('#notice').hidden=false;}
function save(next){if(corrupt)throw Error('Saved ledger is invalid. Export original before clearing browser data.');ledger=next;try{localStorage.setItem(key,JSON.stringify(ledger));}catch{storage=false;}render();}
function link(href,name){return '<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>';}
function btn(name,act,extra='',primary=false){return '<button class="mr-btn '+(primary?'mr-btn-primary':'')+'" data-act="'+act+'" '+extra+'>'+esc(name)+'</button>';}
function header(title,subtitle){return '<section class="intro"><h1>'+esc(title)+'</h1><p>'+esc(subtitle)+'</p></section>';}
function ratingBadge(rating){
  return '<span class="rating '+(rating==='Possible'?'possible':'')+'">'+esc(rating)+'</span>';
}
function eventAssessment(e){
  return e.market?(latest(series[e.market]).date===e.date?assessment(series[e.market]):{rating:'No action',reason:'The latest price observation is no longer aligned with this event. Recheck news.'}):{rating:'No action',reason:'No matched current prices or historical market evidence.'};
}
function card(e){
  const result=eventAssessment(e);
  const active=e.market&&result.rating!=='No action';
  const action=active?'Watch airline shares for weakness':'No paper entry suggested';
  return '<article class="opportunity mr-panel mr-glass"><div class="headline-row"><span class="meta">'+esc(d(e.date))+' · News · not ranked</span>'+ratingBadge(result.rating)+'</div><h2>'+esc(e.title)+'</h2>'+
    '<p class="move-summary">'+esc(e.market?'Brent rose 6.48%; EIA reported supply disruptions.':'US rates rose by 0.25 percentage points.')+'</p>'+
    '<div class="suggested"><span class="action-label">Suggested paper action</span><strong>'+esc(action)+'</strong></div>'+
    '<p class="ripple-hint"><strong>Ripple:</strong> '+esc(e.market?'Oil → fuel costs → airlines':'Rates → dollar, gold, growth shares')+'</p>'+
    '<div class="opportunity-controls">'+(active?btn('Track ripple','watch','data-event="'+e.id+'"',true):'')+
    '<details class="evidence" data-detail="event-'+e.id+'"><summary>Evidence'+(e.history.length?' ('+e.history.length+' events)':'')+'</summary><div class="evidence-body"><h3>What happened</h3><p>'+esc(e.what)+'</p><h3>Potential ripple</h3><p>'+esc(e.outlook)+'</p><h3>Suggested action</h3><p>'+esc(active?e.action:result.reason)+'</p>'+
    '<div class="ripple-map" aria-label="Potential ripple chain">'+e.links.map((x,i)=>(i?'<span class="connector" aria-hidden="true">→</span>':'')+'<span class="node">'+esc(x)+'</span>').join('')+'</div><p class="meta">'+link(e.source,e.publisher)+'</p>'+
    (e.history.length?'<ul class="history-list">'+e.history.map((h,j)=>'<li><details data-detail="event-'+e.id+'-history-'+j+'"><summary><span>'+esc(h.title)+'</span><span class="meta">'+esc(d(h.date))+'</span></summary><p><strong>'+esc(h.summary)+'</strong></p><p>'+esc(h.detail)+'</p><div class="table-wrap"><table><thead><tr><th>Observed date</th><th>Brent USD/bbl</th></tr></thead><tbody>'+h.prices.map(r=>'<tr><td>'+esc(d(r[0]))+'</td><td>'+money(r[1])+'</td></tr>').join('')+'</tbody></table></div><div class="links">'+link(sources.BRENT,'EIA spot prices')+link(h.source,'Event context')+(h.extra?link(h.extra,'Airline market report'):'')+'</div></details></li>').join('')+'</ul><p class="subtle">Selected examples, not a validated forecast or a complete historical sample.</p>':'<p>No measured historical comparison available yet.</p>')+
    (active?'<div class="actions">'+btn('Paper trade','trade','data-event="'+e.id+'"')+btn('Price chart','show-chart','data-market="'+e.market+'"')+'</div>':'')+
    '</div></details></div></article>';
}
function statsLine(s,h){
  return s?.n?'<strong>'+(s.median<0?s.down:s.up)+' of '+s.n+'</strong> later '+(s.median<0?'fell':'rose')+' · median '+pct(s.median)+' over '+h+' observations':'Not enough historical comparisons';
}
function movementAction(i){
  if(i.stale)return 'Refresh prices before testing';
  if(!i.bias)return 'Watch for a clearer direction';
  if(i.bias==='down')return 'Review paper positions for weakness';
  return i.side==='down'?'Test a possible rebound':'Test a possible further rise';
}
function elapsedPeriod(i){
  const days=Math.round((Date.parse(i.date)-Date.parse(i.start))/DAY);
  return days>0&&days%7===0?days/7+' week'+(days===7?'':'s'):days+' day'+(days===1?'':'s');
}
function movementRow(i,rank=0){
  const target=i.bias==='up'?'Track rise':i.bias==='down'?'Track fall':'Track movement';
  const stats=i.stats,tendency=stats?.n?stats.up+' up / '+stats.down+' down / '+(stats.n-stats.up-stats.down)+' flat':'No matched data';
  const support=rank?historicalSupport(i):null;
  const rip=i.cross?evidenceTier(i.cross.stats):null;
  const ripple=rip?(rip.bias?'possible '+(rip.bias==='up'?'rise':'fall'):'direction mixed'):null;
  return '<article class="opportunity movement-row mr-panel mr-glass"'+(rank?' data-rank="'+rank+'"':'')+'><div class="headline-row"><span class="meta">'+(rank?'#'+rank+' · ':'')+esc(d(i.date))+' · Price movement</span>'+ratingBadge(i.stale?'Dated only':i.rating)+'</div>'+
    '<div class="headline-row move-title"><h2>'+esc(label[i.market])+'</h2><div class="observed-move"><span class="meta">Recorded change</span><strong class="movement-change '+dir(i.move)+'">'+pct(i.move)+'</strong></div></div>'+
    '<p class="move-summary">'+(i.side==='up'?'Rose':'Fell')+' over '+elapsedPeriod(i)+'</p>'+
    '<div class="suggested"><span class="action-label">Suggested paper action</span><strong>'+esc(movementAction(i))+'</strong></div>'+
    (support?'<p class="past-hit">Past matches: <strong>'+support.hits+' / '+support.n+'</strong> '+(i.bias==='up'?'rose':'fell')+' over '+support.hurdle+'%</p>':'')+
    (rip?'<p class="ripple-hint"><strong>Ripple:</strong> '+label[i.cross.market]+' · '+ripple+'</p>':'')+
    '<div class="opportunity-controls">'+(!i.stale?(i.bias==='up'?btn('Paper entry','movement-trade','data-movement="'+i.id+'"',true):i.bias==='down'?btn('Review positions','portfolio','',true):btn(target,'movement-watch','data-movement="'+i.id+'"',true)):btn('Recheck prices','refresh'))+
    '<details class="evidence movement-details" data-detail="'+esc(i.id)+'"><summary>Evidence</summary><div class="evidence-body"><p class="movement-result">'+statsLine(stats,i.horizon)+'</p><p class="meta">'+esc(d(i.start))+' – '+esc(d(i.date))+' · '+i.lookback+' observation intervals · threshold '+i.threshold+'%</p><p>'+tendency+'; '+(stats?stats.upBeyond+' rose and '+stats.downBeyond+' fell by more than 0.5%':'size unavailable')+'. The 0.5% hurdle is illustrative, not a broker quote.</p>'+
    (support?'<p class="meta">Ranking uses the historical share exceeding the 0.5% hurdle in the suggested direction, conservatively adjusted for sample size (Wilson score). Different horizons and overlapping rules are not directly comparable; this is not a forecast probability.</p>':'')+
    (stats?'<div class="table-wrap"><table><thead><tr><th>Period</th><th>Cases</th><th>Median move</th></tr></thead><tbody>'+stats.periods.map(p=>'<tr><td>'+esc(p.period)+'</td><td>'+p.n+'</td><td>'+pct(p.median)+'</td></tr>').join('')+'</tbody></table></div><p class="meta">One observation delayed; same-observation sensitivity: '+pct(stats.noLag.median)+'. These are non-overlapping historical cases, not a validated forecast or trade returns.</p>'+
    '<h3>Recent historical matches</h3><ul class="history-list">'+stats.examples.map((r,j)=>'<li><details data-detail="'+esc(i.id)+'-example-'+j+'"><summary><span>'+esc(d(r.signal))+'</span><span class="'+dir(r.after)+'">'+pct(r.after)+'</span></summary><p>Previous move: '+pct(r.before)+' · '+esc(d(r.start))+' – '+esc(d(r.signal))+'</p><p>Later move: '+pct(r.after)+' · '+esc(d(r.entry))+' – '+esc(d(r.end))+'</p><p>Reference prices: '+money(r.entryPrice)+' to '+money(r.endPrice)+'</p></details></li>').join('')+'</ul><p class="meta">Latest three historical matches, including losses.</p>':'')+
    (i.cross?'<h3>Ripple to '+esc(label[i.cross.market])+'</h3><p>'+statsLine(i.cross.stats,i.horizon)+'. Matched common dates; these benchmarks share oil-market exposure, not proof of causation.</p>':'')+
    '<p class="meta">EIA spot history, 2006–'+historical.through.slice(0,4)+' · '+link(sources[i.market],'Source')+(i.cross?' · '+link(sources[i.cross.market],'Related benchmark'):'')+'</p><div class="actions">'+btn('Price chart','show-chart','data-market="'+i.market+'"')+(!i.stale&&i.bias?btn(target,'movement-watch','data-movement="'+i.id+'"'):'')+'</div></div></details></div></article>';
}
function movementPanel(){
  const ideas=movementIdeas(series),possible=rankPossible(ideas),other=ideas.filter(i=>!possible.includes(i));
  const eventPossible=events.filter(e=>eventAssessment(e).rating==='Possible'),eventOther=events.filter(e=>eventAssessment(e).rating!=='Possible');
  const count=possible.length+eventPossible.length;
  return '<section class="opportunities"><div class="headline-row section-heading"><h2>Top opportunities</h2><span class="meta">'+possible.length+' ranked · '+eventPossible.length+' event watch</span></div>'+
    (count?'<p class="meta ranking-note">Best historical support first · not forecast odds.</p><div class="opportunity-grid">'+possible.map((i,j)=>movementRow(i,j+1)).join('')+eventPossible.map(card).join('')+'</div>':'<p class="empty mr-panel mr-glass">No current directional paper ideas. Check the watch list or refresh prices.</p>')+
    '<details class="mr-panel mr-glass watch-list" data-detail="watch-list"><summary>Other signals ('+(other.length+eventOther.length)+')</summary><div class="opportunity-grid">'+other.map(i=>movementRow(i)).join('')+eventOther.map(card).join('')+'</div></details></section>';
}

function pricePanel(){
  const s=series[market],last=latest(s),c=change(s,1);
  return '<details class="mr-panel mr-glass mr-chart-card data-panel" id="price-disclosure" data-detail="price-chart"><summary>Price timeline</summary><div class="headline-row"><h2>'+label[market]+'</h2><div class="market-tabs">'+['BRENT','WTI'].map(x=>btn(label[x],'market','data-market="'+x+'" aria-pressed="'+(market===x)+'"')).join('')+'</div></div><div class="quote-row"><div><div class="big">'+money(last.price)+' <span class="meta">USD/bbl</span></div><div class="price-meta">'+esc(label[market])+' spot reference · '+esc(d(last.date))+'</div></div><span class="price-change '+dir(c)+'">'+pct(c)+' <span class="meta">vs previous observation</span></span></div>'+
  '<canvas id="chart" class="chart" role="img" aria-label="Dated '+label[market]+' spot observations in US dollars. Full values in price table."></canvas><div class="market-tabs">'+[[5,'5 intervals'],[20,'20 intervals'],[100,'All available']].map(([n,t])=>btn(t,'range','data-range="'+n+'" aria-pressed="'+(windowSize===n)+'"')).join('')+'</div>'+
  '<div class="horizons">'+[1,5,10,30].map(n=>'<div class="horizon"><span>'+n+' obs.</span><b class="'+dir(change(s,n))+'">'+pct(change(s,n))+'</b></div>').join('')+'</div><div class="links">'+link(s.source,'Source: EIA · published '+d(s.release))+'<span>Delayed spot reference, not a trading quote.</span></div>'+
  '<details data-detail="price-table"><summary>Show price data</summary><div class="table-wrap"><table><thead><tr><th>Observation</th><th>USD/bbl</th></tr></thead><tbody>'+s.rows.slice(-(windowSize+1)).map(r=>'<tr><td>'+esc(d(r.date))+'</td><td>'+money(r.price)+'</td></tr>').join('')+'</tbody></table></div><p class="subtle">Missing observation days are excluded; no prices are interpolated.</p></details></details>';
}
function reminderBtn(id){return btn('Calendar reminder','reminder','data-id="'+esc(id)+'"');}
function reviewSummary(){
  const reviews=pendingReviews(ledger),now=Date.now(),due=reviews.filter(r=>r.review<=now),next=reviews.find(r=>r.review>now);
  const extra=due.filter(r=>r.kind==='watch').length;
  return (extra?'<section class="mr-panel mr-glass review-strip"><strong>'+extra+' ripple '+(extra===1?'watch':'watches')+' ready to review</strong>'+btn('Review watches','portfolio','',true)+'</section>':'')+
    (next?'<section class="mr-panel mr-glass review-strip"><div><span class="meta">Next review</span><strong>'+esc(next.title)+' · '+esc(time(next.review))+'</strong></div>'+reminderBtn(next.id)+'</section>':'');
}
function today(){
  const open=ledger.trades.filter(t=>!t.exit);
  const due=ledger.trades.filter(t=>!t.exit&&(Date.now()>=t.review||positionMovementRisk(t)));
  return header('Today’s market ripples','Paper research · What happened and what to test next.')+
  '<button class="holdings-shortcut mr-panel mr-glass" data-act="portfolio" aria-label="View holdings"><span><strong>Holdings</strong><span class="meta"> '+open.length+' open · '+money(cash(ledger))+' paper cash</span></span><span class="holdings-view">View holdings</span></button>'+
  '<section class="inline"><span class="meta" id="feedStatus" role="status">'+esc(feedMessage)+'</span>'+btn(fetching?'Checking…':'Check price updates','refresh',fetching?'disabled':'')+'</section>'+
  (due.length?'<section class="mr-panel mr-glass"><div class="headline-row"><h3>'+due.length+' position'+(due.length===1?'':'s')+' ready to review</h3>'+btn('Review positions','portfolio','',true)+'</div></section>':'')+
  reviewSummary()+movementPanel()+pricePanel()+
  '<details class="source-note" data-detail="data-note"><summary>About the data</summary><p class="subtle">Prices are delayed spot references, not executable quotes. News is a dated editorial snapshot, not an automated news monitor. Price refresh checks EIA only; missing or blocked updates never become synthetic quotes. Fresh instrument quotes are required for paper entries.</p></details>';
}
function positionMovementRisk(t){
  const linked=describeMovement(t.event);
  return linked&&movementIdeas(series).find(i=>i.market===linked.market&&!i.stale&&Date.parse(i.date+'T00:00:00Z')>t.entry.at&&i.side==='down'&&i.lookback<=5);
}
function position(t){
  const downside=positionMovementRisk(t);
  const due=Date.now()>=t.review;const result=pnl(t);
  return '<article class="position"><div class="headline-row"><h3>'+esc(t.symbol)+' · paper position</h3><span class="rating">'+(t.exit?'Closed':due?'Review due':'Open')+'</span></div>'+
  '<p>'+esc(eventName(t.event))+'</p><p class="meta">Entry '+money(t.entry.price)+' · '+esc(time(t.entry.at))+' · '+link(t.entry.source,'Quote source')+'</p>'+
  '<p>Allocated '+money(t.amount)+(result===null?' · Current value unknown': ' · Gross result <strong class="'+dir(result)+'">'+(result>=0?'+':'')+money(result)+'</strong>')+'</p>'+
  (t.exit?'<p class="meta">Exit '+money(t.exit.price)+' · '+esc(time(t.exit.at))+' · '+link(t.exit.source,'Quote source')+'</p>':
  '<div class="review"><strong>'+(downside?'Review possible downside':due?'Review exit now':'Next review: '+esc(d(t.review)))+'</strong><br>'+(downside?'Linked '+label[downside.market]+' reference fell '+Math.abs(downside.move).toFixed(2)+'% over '+downside.lookback+' intervals. Check your instrument and fresh quote.':'Compare a fresh quote with the entry. History includes reversals and continuations.')+' No automatic sell signal.</div>'+btn('Review / close paper trade','close','data-id="'+t.id+'"',true)+(t.review>Date.now()?reminderBtn(t.id):''))+'</article>';
}
function watchCard(w){
  return '<article class="position"><div class="headline-row"><h3>'+esc(w.market)+' · '+esc(w.direction==='up'?'rise':'fall')+' hypothesis</h3><span class="rating">'+(w.outcome?'Observed':!w.baseline?'Needs baseline':Date.now()>=w.review?'Review due':'Watching')+'</span></div><p class="meta">'+esc(eventName(w.event))+' · logged '+esc(time(w.created))+'</p>'+
  (!w.baseline?'<p>Record a new observed quote to start the '+reviewDays(w)+'-day test.</p>'+btn('Record baseline','baseline','data-id="'+w.id+'"',true):'<p>Baseline '+money(w.baseline.price)+' · '+esc(time(w.baseline.at))+' · '+link(w.baseline.source,'Source')+'</p>'+
  (w.outcome?'<p class="'+dir(w.outcome.move)+'">'+pct(w.outcome.move)+' · '+(w.outcome.matched?'Direction matched':'Direction not matched')+' · '+link(w.outcome.source,'Later source')+'</p>':'<p class="meta">Review after '+esc(time(w.review))+'</p>'+btn('Record later quote','outcome','data-id="'+w.id+'" '+(Date.now()>=w.review?'':'disabled'),true)+(w.review>Date.now()?reminderBtn(w.id):'')))+'</article>';
}
function portfolio(){const open=ledger.trades.filter(t=>!t.exit);
  return header('Holdings','Your paper positions and ripple watches.')+
   '<div class="summary-tiles"><div class="mr-tile mr-glass"><span class="meta">Virtual cash</span><b>'+money(cash(ledger))+'</b></div><div class="mr-tile mr-glass"><span class="meta">Open positions</span><b>'+open.length+'</b></div><div class="mr-tile mr-glass"><span class="meta">Ripple watches</span><b>'+ledger.watches.filter(w=>!w.outcome).length+'</b></div></div>'+
   '<section class="mr-panel mr-glass"><h2>Paper positions</h2>'+(open.length?open.map(position).join(''):'<p class="empty">No open positions. Choose a market ripple on Home.</p>'+btn('See opportunities','today','',true))+'</section>'+
   '<section class="mr-panel mr-glass"><h2>Ripple watches</h2>'+(ledger.watches.length?ledger.watches.map(watchCard).join(''):'<p class="empty">No watches yet. Choose a movement or event from Home.</p>')+'</section>';
}
function results(){const done=ledger.trades.filter(t=>t.exit),observed=ledger.watches.filter(w=>w.outcome),total=done.reduce((a,t)=>a+pnl(t),0);
  return header('Results','Real subsequent observations, not retrospective or fictional trades.')+
  '<div class="summary-tiles"><div class="mr-tile mr-glass"><span class="meta">Closed paper trades</span><b>'+done.length+'</b></div><div class="mr-tile mr-glass"><span class="meta">Gross paper P/L</span><b class="'+dir(total)+'">'+(total>=0?'+':'')+money(total)+'</b></div><div class="mr-tile mr-glass"><span class="meta">Watched directions matched</span><b>'+observed.filter(w=>w.outcome.matched).length+' / '+observed.length+'</b></div></div>'+
  '<section class="mr-panel mr-glass"><h2>Closed trades</h2>'+(done.length?done.map(position).join(''):'<p class="empty">No trade has been closed yet.</p>')+'</section><section class="mr-panel mr-glass"><h2>Completed movement observations</h2>'+(observed.length?observed.map(watchCard).join(''):'<p class="empty">No completed movement observations yet.</p>')+'<p class="subtle">User-entered quotes, gross USD results before fees. Local clock and manual evidence cannot independently verify prediction performance; no learning claim.</p></section>'+
  '<section class="mr-panel mr-glass"><h2>Your data</h2><p>Saved on this device only. Export a copy before clearing browser data.</p>'+btn('Export journal','export')+'</section>';
}
function render(){
  const expanded=new Set([...document.querySelectorAll('#main details[open][data-detail]')].map(x=>x.dataset.detail));
  $('#main').innerHTML=(corrupt?'<p class="notice">Saved data needs review. Mutations blocked; export the original from Results.</p>':!storage?'<p class="notice">Browser storage unavailable. Export before closing.</p>':'')+({today,portfolio,results}[page]());
  document.querySelectorAll('[data-page]').forEach(x=>{if(x.dataset.page===page)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});
  $('#positionCount').textContent=ledger.trades.filter(t=>!t.exit).length||'';
  document.querySelectorAll('#main details[data-detail]').forEach(x=>{if(expanded.has(x.dataset.detail))x.open=true;});
  draw();
}
function draw(){
  const canvas=$('#chart');if(!canvas||!$('#price-disclosure')?.open)return;
  const rect=canvas.getBoundingClientRect(),ratio=devicePixelRatio||1,w=rect.width,h=rect.height;canvas.width=w*ratio;canvas.height=h*ratio;
  if(w<1||h<1)return;
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);const style=getComputedStyle(document.documentElement);
  const ink=style.getPropertyValue('--mr-ink').trim(),muted=style.getPropertyValue('--mr-muted').trim(),hair=style.getPropertyValue('--mr-hair').trim(),accent=style.getPropertyValue('--mr-accent').trim();
  const rows=series[market].rows.slice(-(windowSize+1)),prices=rows.map(r=>r.price);let lo=Math.min(...prices),hi=Math.max(...prices),pad=Math.max((hi-lo)*.12,1);lo-=pad;hi+=pad;
  const l=46,r=w-12,t=8,b=h-31;
  const x=i=>l+(r-l)*i/Math.max(1,rows.length-1),y=v=>b-(v-lo)/(hi-lo)*(b-t);
  ctx.font='12px system-ui';ctx.fillStyle=muted;ctx.textAlign='right';ctx.lineWidth=1;
  for(let k=0;k<=3;k++){const v=lo+(hi-lo)*k/3,py=y(v);ctx.strokeStyle=hair;ctx.beginPath();ctx.moveTo(l,py);ctx.lineTo(r,py);ctx.stroke();ctx.fillText('$'+v.toFixed(0),l-4,py+4);}
  ctx.beginPath();ctx.strokeStyle=ink;ctx.lineWidth=2.5;prices.forEach((v,i)=>i?ctx.lineTo(x(i),y(v)):ctx.moveTo(x(i),y(v)));ctx.stroke();
  ctx.fillStyle=accent;ctx.beginPath();ctx.arc(x(rows.length-1),y(prices.at(-1)),4,0,Math.PI*2);ctx.fill();
  const short=v=>new Date(v+'T12:00:00Z').toLocaleDateString('en-GB',{month:'short',day:'numeric'});
  ctx.fillStyle=muted;ctx.textAlign='left';ctx.fillText(short(rows[0].date),l,b+22);ctx.textAlign='right';ctx.fillText(short(rows.at(-1).date),r,b+22);
}
function navigate(p,{reset=false}={}){page=p;if(reset)document.querySelectorAll('#main details[open]').forEach(x=>x.open=false);$('#notice').hidden=true;render();window.scrollTo({top:0,behavior:'instant'});}
function localDateTime(){const now=new Date();return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,19);}
function quoteFields(){return '<div class="form-two"><label>Observed price (USD)<input name="price" type="number" min="0.000001" step="any" required inputmode="decimal"></label><label>Quote time (your local time)<input name="at" type="datetime-local" step="1" value="'+localDateTime()+'" required></label></div><label>Quote source URL<input name="source" type="url" placeholder="https://…" required></label>';}
function formDialog(type,e){
  const dialog=$('#dialog');let title,fields;
  const isMove=Boolean(e?.lookback);
  const days=isMove?e.horizon:3;
  const daySelect='<label>Review in (calendar days)<select name="days">'+[3,5,10,20].map(n=>'<option value="'+n+'" '+(n===days?'selected':'')+'>'+n+' days</option>').join('')+'</select></label>';
  if(type==='trade'){title='Open paper position';fields='<p>Choose the exact USD-denominated instrument you see in your market app and enter its actual observed price. EIA spot prices are not tradeable instruments.</p><label>Exact instrument ticker<input name="symbol" placeholder="Exact ticker, not spot reference" maxlength="20" required></label><label>Virtual allocation (USD)<input type="number" min="1" max="10" step="1" name="amount" value="5" required></label>'+daySelect+quoteFields();}
  else if(type==='watch'){title=isMove?'Track a market movement':'Track a ripple';const preset=isMove?e.market:'DAL';const bias=isMove?e.bias:'down';
    const options=[['BRENT','Brent reference'],['WTI','WTI reference'],['DAL','Delta Air Lines (DAL)'],['UAL','United Airlines (UAL)'],['AAL','American Airlines (AAL)']];
    fields='<p>Record a hypothesis, then a new price observation. Calendar-day reminders are not the historical observation horizon.</p><label>Market / instrument<select name="market">'+options.map(([v,t])=>'<option value="'+v+'" '+(v===preset?'selected':'')+'>'+t+'</option>').join('')+'</select></label><label>Test direction<select name="direction" required>'+(!bias?'<option value="" selected disabled>Choose direction</option>':'')+'<option value="up" '+(bias==='up'?'selected':'')+'>Price rises</option><option value="down" '+(bias==='down'?'selected':'')+'>Price falls</option></select></label>'+daySelect;}
  else {title=type==='close'?'Review and close paper position':type==='baseline'?'Record baseline quote':'Record later quote';fields='<p>'+esc(type==='close'?'Use a new quote for '+e.symbol+' from after your entry. No previous or simulated price is reused.':'Use a new observation of '+e.market+' from the same type of reference or instrument.')+'</p>'+quoteFields();}
  if(type==='trade'||type==='close')fields+='<label class="check"><input type="checkbox" name="consent" required> I confirm this is a manual paper exercise, not a real order.</label>';
  dialog.innerHTML='<h2 id="dialogTitle">'+title+'</h2><form class="forms">'+fields+'<p class="dialog-error" role="alert"></p><div class="actions"><button type="button" class="mr-btn" data-act="cancel">Cancel</button><button class="mr-btn mr-btn-primary" type="submit">'+(type==='close'?'Confirm close':type==='trade'?'Confirm paper entry':'Save observation')+'</button></div></form>';
  dialog.querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();try{
      const f=new FormData(event.currentTarget),q={price:Number(f.get('price')),at:new Date(f.get('at')).getTime(),source:f.get('source')};
      let next;
      if(type==='watch')next=watch(ledger,e.id,f.get('market'),Date.now(),f.get('direction'),Number(f.get('days')));
      if(type==='trade')next=enter(ledger,{event:e.id,symbol:String(f.get('symbol')).trim().toUpperCase(),amount:Number(f.get('amount')),q,consent:f.has('consent'),days:Number(f.get('days'))});
      if(type==='close')next=close(ledger,e.id,q,f.has('consent'));
      if(type==='baseline')next=bindWatch(ledger,e.id,q);
      if(type==='outcome')next=finishWatch(ledger,e.id,q);
      save(next);dialog.close();
      const transaction=type==='trade'||type==='close';
      navigate(transaction?'today':type==='outcome'?'results':'portfolio',{reset:transaction});
      announce(type==='trade'?'Paper entry confirmed. View your holdings.':type==='close'?'Paper exit confirmed. View Results.':type==='watch'?'Ripple saved. Record a baseline from Holdings.':'Saved to your paper journal.');
    }catch(err){dialog.querySelector('.dialog-error').textContent=err.message;}
  });
  dialog.showModal();
}
async function refresh(){
  if(fetching)return;fetching=true;feedMessage='Checking official EIA price pages…';render();
  const result=await Promise.allSettled(['BRENT','WTI'].map(m=>refreshMarket(m,series[m])));
  let count=0;result.forEach((r,i)=>{if(r.status==='fulfilled'){series[['BRENT','WTI'][i]]=r.value;count++;}});
  fetching=false;feedMessage=count===2?'EIA pages checked · '+time(Date.now()):count===1?'One EIA source updated; other unavailable. Check price dates.':'Update unavailable · retaining the dated EIA snapshot';
  render();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.page){navigate(b.dataset.page);return;}
  const a=b.dataset.act;
  if(a==='market'){market=b.dataset.market;render();}
  if(a==='show-chart'){market=b.dataset.market;render();const p=$('#price-disclosure');p.open=true;draw();p.scrollIntoView({block:'start'});p.querySelector('summary').focus({preventScroll:true});}
  if(a==='range'){windowSize=Number(b.dataset.range);render();}
  if(a==='refresh')refresh();
  if(a==='portfolio'||a==='today')navigate(a);
  if(a==='watch'||a==='trade')formDialog(a,events.find(x=>x.id===b.dataset.event));
  if(a==='movement-watch'||a==='movement-trade'){const i=movementIdeas(series).find(x=>x.id===b.dataset.movement&&!x.stale);if(i)formDialog(a==='movement-watch'?'watch':'trade',i);}
  if(a==='close')formDialog(a,ledger.trades.find(x=>x.id===b.dataset.id));
  if(a==='baseline'||a==='outcome')formDialog(a,ledger.watches.find(x=>x.id===b.dataset.id));
  if(a==='cancel')$('#dialog').close();
  if(a==='reminder'){
    try{
      const item=pendingReviews(ledger).find(x=>x.id===b.dataset.id);
      const ics=calendarReminder(item,Date.now(),location.protocol==='https:'?location.origin+'/':'');
      const url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');
      a.href=url;a.download='market-ripple-review.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
      announce('Calendar file ready. Open it in your calendar and save the reminder.');
      window.scrollTo({top:0,behavior:'instant'});
    }catch(err){announce(err.message);}
  }
  if(a==='export'){
    const blob=new Blob([corrupt?raw:JSON.stringify(ledger,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='market-ripple-alpha2-journal.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
  }
});
$('#theme').addEventListener('click',()=>{const dark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=dark?'light':'dark';draw();});
document.addEventListener('toggle',e=>{if(e.target.id==='price-disclosure'&&e.target.open)draw();},true);
window.addEventListener('resize',draw);
render();
// Check due price publication on opening only; never claim background monitoring.
if(Date.now()>=Date.parse(seed.BRENT.nextRelease+'T00:00:00Z'))refresh();

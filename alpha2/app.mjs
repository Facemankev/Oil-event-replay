import {seed,events,sources,checked as seedChecked} from './data.mjs';
import {assessment,blank,cash,change,close,DAY,enter,finishWatch,bindWatch,latest,pnl,validState,watch,reviewDays} from './model.mjs';
import {refreshMarket} from './feed.mjs';
import {movementIdeas,describeMovement,historical} from './moves.mjs';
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
function movementTitle(i){
  if(!i.bias)return i.lookback<=5?'Short-term direction mixed':'Longer trend mixed';
  return i.bias===i.side?(i.bias==='up'?'Continuation test':'Further weakness test'):(i.bias==='up'?'Rebound test':'Reversal lower test');
}
function statsLine(s,h){
  return s?.n?'<strong>'+(s.median<0?s.down:s.up)+' of '+s.n+'</strong> later '+(s.median<0?'fell':'rose')+' · median '+pct(s.median)+' over '+h+' observations':'Not enough historical comparisons';
}
function movementRow(i){
  const target=i.bias==='up'?'Track rise':i.bias==='down'?'Track fall':'Track movement';
  const action=i.stale?'Recheck published prices':i.bias==='up'?'Paper entry hypothesis':i.bias==='down'?'Review long paper exposure':'Choose a direction to test';
  const stats=i.stats;
  const tendency=stats?.n?stats.up+' up / '+stats.down+' down / '+(stats.n-stats.up-stats.down)+' flat':'No matched data';
  return '<article class="movement-row"><div class="headline-row"><div><span class="meta">'+i.lookback+' interval'+(i.lookback===1?'':'s')+' back</span><h3>'+esc(movementTitle(i))+'</h3></div><div class="movement-change"><span class="'+dir(i.move)+'">'+pct(i.move)+'</span><span class="rating '+(i.rating==='Possible'?'possible':'')+'">'+(i.stale?'Dated only':i.rating)+'</span></div></div>'+
    '<p class="movement-result">'+statsLine(stats,i.horizon)+'</p><p class="meta">'+esc(d(i.start))+' – '+esc(d(i.date))+' · '+esc(action)+'</p>'+
    (i.cross?'<p class="meta ripple-hint">Ripple to '+label[i.cross.market]+': '+statsLine(i.cross.stats,i.horizon)+'</p>':'')+'<div class="actions">'+(!i.stale?btn(target,'movement-watch','data-movement="'+i.id+'"',true)+(i.bias==='up'?btn('Paper entry','movement-trade','data-movement="'+i.id+'"'):i.bias==='down'?btn('Review positions','portfolio'):''):btn('Recheck prices','refresh'))+'</div>'+
    '<details class="movement-details"><summary>Historical movements</summary><p>'+tendency+'; '+(stats?stats.upBeyond+' rose and '+stats.downBeyond+' fell by more than 0.5%':'size unavailable')+'. The 0.5% hurdle is illustrative, not a broker quote.</p>'+
    (stats?'<div class="table-wrap"><table><thead><tr><th>Period</th><th>Cases</th><th>Median move</th></tr></thead><tbody>'+stats.periods.map(p=>'<tr><td>'+esc(p.period)+'</td><td>'+p.n+'</td><td>'+pct(p.median)+'</td></tr>').join('')+'</tbody></table></div><p class="meta">One observation delayed; same-observation sensitivity: '+pct(stats.noLag.median)+'. These are non-overlapping historical cases, not a validated forecast or trade returns.</p>'+
    '<div class="table-wrap"><table><thead><tr><th>Recent match</th><th>Prior move</th><th>Later move</th></tr></thead><tbody>'+stats.examples.map(r=>'<tr><td>'+esc(d(r.signal))+'</td><td>'+pct(r.before)+'</td><td>'+pct(r.after)+'</td></tr>').join('')+'</tbody></table></div><p class="meta">Latest three historical matches, including losses.</p>':'')+
    (i.cross?'<h4>Ripple to '+esc(label[i.cross.market])+'</h4><p>'+statsLine(i.cross.stats,i.horizon)+'. Matched common dates; these benchmarks share oil-market exposure, not proof of causation.</p>':'')+
    '<p class="meta">'+link(sources[i.market],'EIA historical spot data')+(i.cross?' · '+link(sources[i.cross.market],'Related benchmark'):'')+'</p></details></article>';
}
function movementPanel(){
  const ideas=movementIdeas(series);
  return '<section class="mr-panel mr-glass movement-panel"><div class="headline-row"><h2>Market movement ideas</h2><span class="meta">Paper research</span></div><p class="subtle">Smaller moves count too. Compare historical continuation and rebound before choosing a fresh quote.</p>'+
   '<div class="movement-grid">'+['BRENT','WTI'].map(m=>{
     const list=ideas.filter(i=>i.market===m),s=series[m],recent=latest(s),top=list.slice(0,2),rest=list.slice(2);
     return '<section class="movement-market"><div class="headline-row"><h3>'+label[m]+'</h3><span class="meta">'+esc(d(recent.date))+' spot</span></div>'+
       '<div class="quick-moves">'+[1,5,20,30].map(n=>'<div><span class="meta">'+n+' obs.</span><b class="'+dir(change(s,n))+'">'+pct(change(s,n))+'</b></div>').join('')+'</div>'+
       (top.length?top.map(movementRow).join(''):'<p class="empty">No registered price pattern crossed its threshold.</p>')+
       (rest.length?'<details class="other-movements"><summary>Other movements ('+rest.length+')</summary>'+rest.map(movementRow).join('')+'</details>':'')+
       '<p class="meta">'+link(s.source,'Source: EIA · '+esc(d(s.release)))+' · delayed, not executable</p></section>';
   }).join('')+'</div><p class="meta">Historical sample: 2006–'+historical.through.slice(0,4)+'. “Possible” is descriptive evidence across two periods, not a probability. Fresh instrument quotes required for paper entries.</p></section>';
}

function pricePanel(){
  const s=series[market],last=latest(s),c=change(s,1);
  return '<section class="mr-panel mr-glass mr-chart-card data-panel"><div class="headline-row"><h2>Price timeline</h2><div class="market-tabs">'+['BRENT','WTI'].map(x=>btn(label[x],'market','data-market="'+x+'" aria-pressed="'+(market===x)+'"')).join('')+'</div></div><div class="quote-row"><div><div class="big">'+money(last.price)+' <span class="meta">USD/bbl</span></div><div class="price-meta">'+esc(label[market])+' spot reference · '+esc(d(last.date))+'</div></div><span class="price-change '+dir(c)+'">'+pct(c)+' <span class="meta">vs previous observation</span></span></div>'+
  '<canvas id="chart" class="chart" role="img" aria-label="Dated '+label[market]+' spot observations in US dollars. Full values in price table."></canvas><div class="market-tabs">'+[[5,'5 intervals'],[20,'20 intervals'],[100,'All available']].map(([n,t])=>btn(t,'range','data-range="'+n+'" aria-pressed="'+(windowSize===n)+'"')).join('')+'</div>'+
  '<div class="horizons">'+[1,5,10,30].map(n=>'<div class="horizon"><span>'+n+' obs.</span><b class="'+dir(change(s,n))+'">'+pct(change(s,n))+'</b></div>').join('')+'</div><div class="links">'+link(s.source,'Source: EIA · published '+d(s.release))+'<span>Delayed spot reference, not a trading quote.</span></div>'+
  '<details><summary>Show price data</summary><div class="table-wrap"><table><thead><tr><th>Observation</th><th>USD/bbl</th></tr></thead><tbody>'+s.rows.slice(-(windowSize+1)).map(r=>'<tr><td>'+esc(d(r.date))+'</td><td>'+money(r.price)+'</td></tr>').join('')+'</tbody></table></div><p class="subtle">Missing observation days are excluded; no prices are interpolated.</p></details></section>';
}
function today(){
  const due=ledger.trades.filter(t=>!t.exit&&(Date.now()>=t.review||positionMovementRisk(t)));
  return header('Today’s market ripples','Recent events, historical context and a paper-research action.')+
  '<section class="inline"><span class="meta" id="feedStatus">'+esc(feedMessage)+'</span>'+btn(fetching?'Checking…':'Check price updates','refresh',fetching?'disabled':'')+'</section>'+
  (due.length?'<section class="mr-panel mr-glass"><div class="headline-row"><h3>'+due.length+' position'+(due.length===1?'':'s')+' ready to review</h3>'+btn('Review positions','portfolio','',true)+'</div></section>':'')+
  movementPanel()+card(events[0])+pricePanel()+card(events[1])+
  '<p class="subtle">News is a dated editorial snapshot, not an automated news monitor. Price refresh checks EIA only; missing or blocked updates never become synthetic quotes.</p>';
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
  '<div class="review"><strong>'+(downside?'Review possible downside':due?'Review exit now':'Next review: '+esc(d(t.review)))+'</strong><br>'+(downside?'Linked '+label[downside.market]+' reference fell '+Math.abs(downside.move).toFixed(2)+'% over '+downside.lookback+' intervals. Check your instrument and fresh quote.':'Compare a fresh quote with the entry. History includes reversals and continuations.')+' No automatic sell signal.</div>'+btn('Review / close paper trade','close','data-id="'+t.id+'"',true))+'</article>';
}
function watchCard(w){
  return '<article class="position"><div class="headline-row"><h3>'+esc(w.market)+' · '+esc(w.direction==='up'?'rise':'fall')+' hypothesis</h3><span class="rating">'+(w.outcome?'Observed':!w.baseline?'Needs baseline':Date.now()>=w.review?'Review due':'Watching')+'</span></div><p class="meta">'+esc(eventName(w.event))+' · logged '+esc(time(w.created))+'</p>'+
  (!w.baseline?'<p>Record a new observed quote to start the '+reviewDays(w)+'-day test.</p>'+btn('Record baseline','baseline','data-id="'+w.id+'"',true):'<p>Baseline '+money(w.baseline.price)+' · '+esc(time(w.baseline.at))+' · '+link(w.baseline.source,'Source')+'</p>'+
  (w.outcome?'<p class="'+dir(w.outcome.move)+'">'+pct(w.outcome.move)+' · '+(w.outcome.matched?'Direction matched':'Direction not matched')+' · '+link(w.outcome.source,'Later source')+'</p>':'<p class="meta">Review after '+esc(time(w.review))+'</p>'+btn('Record later quote','outcome','data-id="'+w.id+'" '+(Date.now()>=w.review?'':'disabled'),true)))+'</article>';
}
function portfolio(){const open=ledger.trades.filter(t=>!t.exit);
  return header('My positions','Virtual money only. Track your paper trades and ripple watches.')+
   '<div class="summary-tiles"><div class="mr-tile mr-glass"><span class="meta">Virtual cash</span><b>'+money(cash(ledger))+'</b></div><div class="mr-tile mr-glass"><span class="meta">Open positions</span><b>'+open.length+'</b></div><div class="mr-tile mr-glass"><span class="meta">Ripple watches</span><b>'+ledger.watches.filter(w=>!w.outcome).length+'</b></div></div>'+
   '<section class="mr-panel mr-glass"><h2>Paper positions</h2>'+(open.length?open.map(position).join(''):'<p class="empty">No open positions. Choose a market ripple on Today.</p>'+btn('See today’s ripples','today','',true))+'</section>'+
   '<section class="mr-panel mr-glass"><h2>Ripple watches</h2>'+(ledger.watches.length?ledger.watches.map(watchCard).join(''):'<p class="empty">No watches yet. Choose a movement or event from Today.</p>')+'</section>';
}
function results(){const done=ledger.trades.filter(t=>t.exit),observed=ledger.watches.filter(w=>w.outcome),total=done.reduce((a,t)=>a+pnl(t),0);
  return header('Results','Real subsequent observations, not retrospective or fictional trades.')+
  '<div class="summary-tiles"><div class="mr-tile mr-glass"><span class="meta">Closed paper trades</span><b>'+done.length+'</b></div><div class="mr-tile mr-glass"><span class="meta">Gross paper P/L</span><b class="'+dir(total)+'">'+(total>=0?'+':'')+money(total)+'</b></div><div class="mr-tile mr-glass"><span class="meta">Watched directions matched</span><b>'+observed.filter(w=>w.outcome.matched).length+' / '+observed.length+'</b></div></div>'+
  '<section class="mr-panel mr-glass"><h2>Closed trades</h2>'+(done.length?done.map(position).join(''):'<p class="empty">No trade has been closed yet.</p>')+'</section><section class="mr-panel mr-glass"><h2>Completed movement observations</h2>'+(observed.length?observed.map(watchCard).join(''):'<p class="empty">No completed movement observations yet.</p>')+'<p class="subtle">User-entered quotes, gross USD results before fees. Local clock and manual evidence cannot independently verify prediction performance; no learning claim.</p></section>'+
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
function navigate(p){page=p;render();window.scrollTo({top:0,behavior:'instant'});}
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
  if(a==='movement-watch'||a==='movement-trade'){const i=movementIdeas(series).find(x=>x.id===b.dataset.movement&&!x.stale);if(i)formDialog(a==='movement-watch'?'watch':'trade',i);}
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

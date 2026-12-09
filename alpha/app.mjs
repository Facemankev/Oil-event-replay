import {SCENARIOS,DATES,demoQuote,DEMO_NOTE} from './demo.mjs';
import {startPractice,practiceOperation,practiceValue,restorePractice} from './practice.mjs';
import {emptyJournal,validateJournal,recordObservation,recordComparison,observationSummary,publicURL} from './journal.mjs';
import {storage} from '../trading/storage.mjs';
import {rankMatches} from '../matching/engine.mjs';
import {validateReport,rankedCards,safeRating} from '../signals/contract.mjs';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const text=(s,value)=>{$(s).textContent=String(value)};
const node=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=String(value);if(cls)e.className=cls;return e};
const money=n=>n===null?'Unavailable':new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n);
const number=(v,unit='')=>v===null||v===undefined?'Unavailable':Number(v).toFixed(2)+unit;
const pct=v=>v===null||v===undefined?'Unavailable':(Number(v)>0?'+':'')+number(v,'%');
const titleRating=r=>({'NO ACTION':'No Action',POSSIBLE:'Possible',LIKELY:'Likely'}[r]||'No Action');
function link(label,url){try{const a=node('a',label);a.href=publicURL(url);a.target='_blank';a.rel='noopener noreferrer';return a}catch{return node('span',label+' (link unavailable)')}}
function paragraph(parent,value,cls){const p=node('p',value,cls);parent.append(p);return p}
function disclosure(parent,label){const d=node('details');d.append(node('summary',label));parent.append(d);return d}
function list(parent,items){const ul=node('ul');for(const item of items)ul.append(node('li',item));parent.append(ul)}
function say(message){text('#status',message)}
const store=storage(()=>window.localStorage,()=>{$('#storage-warning').hidden=false});
const PAPER='market-ripple-alpha1-paper-v1',JOURNAL='market-ripple-alpha1-observations-v1';
let practice=null,journal=null,rawPaper=null,rawJournal=null,history=[],policy=null,report=null,demoReport=null,privateReport=false,journalBusy=false;
let scenario=SCENARIOS[0];
function route(){
 const name=location.hash.slice(1);const current=['home','discovery','portfolio','results'].includes(name)?name:'home';
 for(const screen of $$('[data-screen]'))screen.hidden=screen.dataset.screen!==current;
 for(const a of $$('[data-route]')){if(a.dataset.route===current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 if(name!==current)historyReplace('#'+current);
}
const historyReplace=hash=>window.history.replaceState(null,'',hash);
addEventListener('hashchange',()=>{route();$('#content').focus({preventScroll:true})});
for(const button of $$('[data-theme]'))button.addEventListener('click',()=>{
 document.documentElement.dataset.theme=button.dataset.theme;
 for(const b of $$('[data-theme]'))b.setAttribute('aria-pressed',String(b===button));
});
function loadPractice(){
 rawPaper=store.getItem(PAPER);
 try{practice=rawPaper?restorePractice(JSON.parse(rawPaper)):startPractice()}catch(e){practice=null;$('#practice-blocked').hidden=false;text('#practice-blocked',e.message+' Saved text is preserved; export it before a deliberate reset.')}
}
async function loadJournal(){
 rawJournal=store.getItem(JOURNAL);
 try{journal=rawJournal?await validateJournal(JSON.parse(rawJournal)):emptyJournal()}catch(e){journal=null;$('#journal-blocked').hidden=false;text('#journal-blocked',e.message+' The original saved text is preserved; export it for review. No journal entries will be overwritten.')}
}
function confirmation(message,action){
 const dialog=$('#confirm-dialog');text('#confirm-copy',message);dialog.returnValue='cancel';
 dialog.addEventListener('close',()=>{if(dialog.returnValue==='confirm'){try{action()}catch(e){say(e.message)}}},{once:true});dialog.showModal();
}
function exportJSON(value,name){
 const url=URL.createObjectURL(new Blob([typeof value==='string'?value:JSON.stringify(value,null,2)],{type:'application/json'}));
 const a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function renderPractice(){
 $('#balances').replaceChildren();$('#paper-ledger').replaceChildren();$('#chart').replaceChildren();$('#price-table').replaceChildren();
 for(const id of ['practice-buy','practice-close','practice-next'])$('#'+id).disabled=true;
 text('#demo-note',DEMO_NOTE);
 if(!practice){text('#home-balance','Practice backup needs review.');text('#paper-results','Unavailable until the saved practice is reviewed.');text('#practice-day','Practice unavailable.');text('#position-summary','Saved practice could not be verified.');text('#practice-action','No Action. Export the preserved backup before resetting.');return}
 const a=practice.account,v=practiceValue(practice),open=a.positions[0];
 for(const [label,value] of [['Virtual cash',v.cash],['Account value',v.equity],['In practice',v.invested],['Realised result',v.realised]]){
  const t=node('div',undefined,'mr-tile mr-glass');t.append(node('span',label,'mr-label'),node('strong',money(value),'mr-figure'));$('#balances').append(t);
 }
 text('#home-balance',money(v.cash)+' virtual cash; '+a.positions.length+' open synthetic position.');
 text('#practice-day',a.cursor+' · '+(v.quote?'Synthetic reference: '+number(v.quote.price)+' units':'Quote missing. No previous price is substituted.'));
 text('#position-summary',open?money(open.cost)+' allocated; '+open.units.toFixed(6)+' fractional reference units.':'No position is open. Your virtual cash is available.');
 text('#practice-action',!v.quote?'No Action. Price unavailable; buying, selling and valuation are blocked.':open?'Hold or review a virtual sale yourself. This is an exercise, not a recommendation.':'Optional manual practice only. No rating authorises a buy.');
 $('#practice-buy').disabled=!!open||!v.quote||!$('#manual-consent').checked;
 $('#practice-close').disabled=!open||!v.quote;
 $('#practice-next').disabled=a.cursor===DATES.at(-1);
 text('#paper-results',money(a.realised)+' realised synthetic result. '+a.journal.filter(j=>j.action==='close').length+' closed exercises. '+(open?'One exercise remains open.':'No open exercise.'));
 for(const j of a.journal){const li=node('li');paragraph(li,j.replayDate+' · '+(j.action==='buy'?'Manual practice buy':'Virtual sale')+' · '+money(j.amountGBP));if(j.action==='close')paragraph(li,'Realised synthetic result: '+money(j.amountGBP-j.costGBP),'small');$('#paper-ledger').append(li)}
 if(!a.journal.length)$('#paper-ledger').append(node('li','No practice trades yet.'));
 renderChart(a.cursor);
}
function renderChart(cursor){
 const rows=DATES.slice(0,DATES.indexOf(cursor)+1).map(day=>({day,price:demoQuote(day)?.price??null}));
 const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 640 240');svg.setAttribute('role','img');svg.setAttribute('aria-label','Synthetic reference path through '+cursor+'. Missing quotes are gaps. No future prices shown.');
 const add=(tag,attrs,value)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(value)e.textContent=value;svg.append(e);return e};
 const prices=rows.map(r=>r.price).filter(p=>p!==null),lo=Math.min(...prices)-2,hi=Math.max(...prices)+2;
 const x=i=>60+i*550/Math.max(rows.length-1,1),y=p=>185-(p-lo)/(hi-lo)*150;
 for(const p of [lo,(lo+hi)/2,hi]){add('line',{x1:60,y1:y(p),x2:610,y2:y(p),class:'grid'});add('text',{x:48,y:y(p)+4,'text-anchor':'end'},number(p))}
 let d='',gap=true;rows.forEach((r,i)=>{if(r.price===null){gap=true;return}d+=(gap?'M':'L')+x(i)+','+y(r.price)+' ';gap=false;add('circle',{cx:x(i),cy:y(r.price),r:2,fill:'var(--mr-ink)'}).append(document.createElementNS(ns,'title'));svg.lastChild.firstChild.textContent=r.day+': '+r.price+' synthetic units'});
 add('path',{d,class:'line'});add('text',{x:60,y:220},rows[0].day);if(rows.length>1)add('text',{x:610,y:220,'text-anchor':'end'},cursor);$('#chart').append(svg);
 const table=node('table'),thead=node('thead'),tr=node('tr');tr.append(node('th','Fictional date'),node('th','Synthetic units'));thead.append(tr);table.append(thead);const body=node('tbody');
 for(const r of rows){const tr=node('tr');tr.append(node('td',r.day),node('td',r.price===null?'Missing':number(r.price)));body.append(tr)}table.append(body);$('#price-table').append(table);
}
function operate(operation){
 try{practice=practiceOperation(practice,operation);rawPaper=JSON.stringify(practice);store.setItem(PAPER,rawPaper);$('#manual-consent').checked=false;renderPractice();say('Synthetic practice updated. Your observation journal is unchanged.')}catch(e){say(e.message)}
}
$('#manual-consent').addEventListener('change',renderPractice);
$('#allocation').addEventListener('input',()=>text('#practice-buy','Practise a '+money(Number($('#allocation').value))+' buy'));
$('#practice-buy').addEventListener('click',()=>{const amount=Number($('#allocation').value),manual=$('#manual-consent').checked;confirmation('Allocate '+money(amount)+' of virtual cash to this synthetic exercise? Zero teaching costs apply. This is your manual choice, not a signal-driven entry.',()=>operate({kind:'buy',amount,manual,confirmed:true}))});
$('#practice-close').addEventListener('click',()=>confirmation('Close this synthetic position at the displayed fictional quote? This records a virtual result only.',()=>operate({kind:'close',confirmed:true})));
$('#practice-next').addEventListener('click',()=>operate({kind:'advance'}));
$('#reset-practice').addEventListener('click',()=>confirmation('Reset only this ALPHA synthetic practice to £50? Its practice ledger will be removed. Export first if needed. Your observation journal and existing accounts will not change.',()=>{practice=startPractice();rawPaper=JSON.stringify(practice);store.setItem(PAPER,rawPaper);$('#practice-blocked').hidden=true;$('#manual-consent').checked=false;renderPractice();say('This synthetic practice was reset to £50. Observation journal preserved.')}));
$('#export-practice').addEventListener('click',()=>exportJSON(rawPaper||practice,'alpha-synthetic-practice.json'));
$('#practice-file').addEventListener('change',async e=>{
 try{const file=e.target.files[0];if(!file)return;if(file.size>2000000)throw Error('Backup is too large.');const imported=restorePractice(JSON.parse(await file.text()));confirmation('Replace only this ALPHA practice with the verified synthetic backup? Export your current practice first if needed.',()=>{practice=imported;rawPaper=JSON.stringify(practice);store.setItem(PAPER,rawPaper);$('#practice-blocked').hidden=true;renderPractice();say('Synthetic backup restored; balances recalculated from its ledger.')})}catch(err){say('Backup not restored: '+err.message)}finally{e.target.value=''}
});
function renderMatches(){
 $('#matches').replaceChildren();text('#home-what',scenario.description);
 text('#match-scope','Comparing '+scenario.title.toLowerCase()+' with earlier Brent-related events, as a hypothetical exercise on 2024-01-02. Similarity uses event details, not returns.');
 const matches=rankMatches({...scenario,market:'brent',occurred:'2024-01-02',publicDate:'2024-01-02'},history);
 $('#match-empty').hidden=!!matches.length;
 for(const match of matches){const e=match.event,li=node('li'),d=disclosure(li,e.title+' · '+match.similarity+' resemblance');paragraph(d,e.description);paragraph(d,'Occurred: '+e.occurred.date+' ('+e.occurred.precision+'). First located public information: '+(e.first_public.at||e.first_public.date)+'; '+e.first_public.status+'.','small');paragraph(d,e.geography+' · Evidence strength: limited. Historical reactions are unavailable in this public bundle.','small');list(d,match.reasons);list(d,match.gaps);for(const source of e.evidence)d.append(link(source.publisher+' · '+source.locator,source.url));$('#matches').append(li)}
}
function renderPatterns(){
 $('#patterns').replaceChildren();const scope=privateReport?'PRIVATE local historical report; memory only, source/rights/adjustments not independently authenticated.':'SYNTHETIC rating demonstration. These sample statistics are invented teaching controls, not actual market evidence.';
 text('#report-scope',report?scope:'Historical ratings unavailable. No report or registered policy could be loaded. No signal is invented.');
 if(!report||!policy){$('#pattern-empty').hidden=false;return}
 const cost=$('#cost').value,cards=rankedCards(report,{market:$('#market').value,horizon:$('#horizon').value,cost,policy});$('#pattern-empty').hidden=!!cards.length;
 for(const c of cards){const r=safeRating(c,cost,policy),s=c.costs[cost],li=node('li');const h=node('h3',c.instrument+' · '+titleRating(r.rating));li.append(h);
 paragraph(li,r.direction?(r.direction==='UP'?'↑ Up':'↓ Down')+' · '+r.horizon+' trading sessions · exploratory historical pattern':'Direction uncertain · No qualified action');
 const answers=node('dl',undefined,'answers');for(const [question,answer] of [['What happened?',c.title],['Likely outcome?','Unknown. These are examined historical observations, not a current forecast.'],['Suggested action?',r.rating==='POSSIBLE'?(c.direction==='DOWN'?'Watch downside risk; no short trade.':'Explore the evidence; do not enter on this rating.'):'No Action. Evidence checks are not satisfied.']]){const div=node('div');div.append(node('dt',question),node('dd',answer));answers.append(div)}li.append(answers);
 const d=disclosure(li,'Evidence, costs and both outcomes');paragraph(d,s.complete+' complete / '+s.attempts+' attempts; '+s.missing+' missing. '+s.distinct_years+' years; '+s.control_pairs+' matched controls. All history previously examined.','small');
 const stats=node('dl',undefined,'stats');for(const [label,value] of [['Historical successful / unsuccessful',s.successful+' / '+s.unsuccessful],['Historical success / failure share',number(s.attempts?s.successful/Math.max(s.complete,1)*100:0,'%')+' / '+number(s.attempts?s.unsuccessful/Math.max(s.complete,1)*100:0,'%')],['Average / median price return',pct(s.mean_return_percent)+' / '+pct(s.median_return_percent)],['Price return range',pct(s.minimum_return_percent)+' to '+pct(s.maximum_return_percent)],['Median SPY-relative return',number(s.median_SPY_excess_pp,' percentage points')],['Average / median net long result',number(s.mean_net_gbp,' GBP')+' / '+number(s.median_net_gbp,' GBP')],['Average estimated friction',number(s.mean_estimated_friction_gbp,' GBP')]]){const pair=node('div');pair.append(node('dt',label),node('dd',value));stats.append(pair)}d.append(stats);
 paragraph(d,'Observed direction success is not a forecast probability or net profit. DOWN is a risk watch, not short-sale profit. SPY is an ETF benchmark; GLD is a gold ETF proxy. Returns use next-session close then the stated horizon.','small');
 paragraph(d,'Cost scenario: '+cost+'. Assumptions: '+JSON.stringify(s.cost_assumptions||{})+'. Allocation: '+number(s.allocation_gbp,' GBP')+'. No execution permission.','small');list(d,r.reasons);paragraph(d,'Additional confirmation needed:');list(d,r.confirmation);
 const examples=node('ul');for(const id of c.example_ids){const e=report.examples[id],item=node('li');paragraph(item,e.date+' → '+e.maturity_day+' · '+pct(e.change_percent)+' · SPY-relative '+number(e.SPY_excess_pp,' pp')+' · '+(Number(e.change_percent)*(c.direction==='UP'?1:-1)>0?'Successful direction':'Unsuccessful or unchanged direction'));paragraph(item,'Net long result: '+number(e.costs?.[cost]?.net_pnl_gbp,' GBP')+'. '+(e.catalyst?.explanation||'Catalyst unavailable'),'small');paragraph(item,e.catalyst?.weakness||'No reliable catalyst established.','small');for(const sourceid of e.catalyst?.sources||[]){const source=report.sources[sourceid];if(source)item.append(link(source.title,source.url))}examples.append(item)}d.append(examples);paragraph(d,'Retrospectively researched catalysts are descriptive; they were not used as earlier decision inputs. Shared events and horizons are not independent samples.','small');list(d,report.limitations);$('#patterns').append(li);
 }
}
for(const id of ['market','horizon','cost'])$('#'+id).addEventListener('change',renderPatterns);
$('#scenario').addEventListener('change',e=>{scenario=SCENARIOS.find(s=>s.id===e.target.value);renderMatches()});
for(const mode of ['training','watch'])$('#'+mode+'-mode').addEventListener('click',()=>{$('#training').hidden=mode!=='training';$('#watches').hidden=mode!=='watch';$('#training-mode').setAttribute('aria-pressed',String(mode==='training'));$('#watch-mode').setAttribute('aria-pressed',String(mode==='watch'))});
$('#private-file').addEventListener('change',async e=>{
 try{const file=e.target.files[0];if(!file)return;if(file.size>12000000)throw Error('Choose the compact SIGNAL-1 screen projection (at most 12 MB).');report=validateReport(JSON.parse(await file.text()));privateReport=true;say('Private report opened in tab memory only. No upload, storage, account authority or independent validation.')}catch(err){report=null;privateReport=false;say('Private evidence not loaded: '+err.message)}finally{e.target.value='';renderPatterns()}
});
$('#clear-report').addEventListener('click',()=>{report=demoReport;privateReport=false;renderPatterns();say('Private report cleared from this view. The synthetic teaching demonstration is restored.')});
function renderJournal(){
 $('#observations').replaceChildren();$('#capture-select').replaceChildren();
 for(const b of $$('#capture-form button,#compare-form button'))b.disabled=!journal||journalBusy;
 $('#journal-empty').hidden=!!journal?.entries.length;
 if(!journal)return;
 for(const row of observationSummary(journal)){const c=row.capture,p=c.payload,li=node('li'),d=disclosure(li,p.market+' · '+p.title+' · Unsettled');
  paragraph(d,'Recorded '+c.recorded_at+'. Frozen '+p.direction.toLowerCase()+' watch; requested '+p.horizon+' trading sessions. No Action; not an independently validated prediction.');
  paragraph(d,'Reference: '+(p.reference===null?'Missing':number(p.reference)+' '+p.currency)+'; SPY baseline: '+(p.spy_reference===null?'Missing':number(p.spy_reference)+' USD')+'. Source publication: '+(p.published_at||'Unknown')+'.','small');d.append(link('Original public source (not independently checked)',p.source_url));
  if(!row.comparisons.length)paragraph(d,'No later reference yet. Outcome remains unsettled.','small');
  for(const later of row.comparisons){const q=later.payload;paragraph(d,'Later reference '+q.observed_at+' (appended '+later.recorded_at+'): observed change '+pct(q.change_percent)+'; SPY '+pct(q.spy_change_percent)+'; difference '+number(q.excess_pp,' percentage points')+'.');paragraph(d,q.explanation,'small');d.append(link('Later source (not independently checked)',q.source_url))}
  $('#observations').append(li);const option=node('option',p.market+' · '+p.title);option.value=c.id;$('#capture-select').append(option);
 }
 $('#compare-form button').disabled=!journal.entries.some(e=>e.type==='capture')||journalBusy;
}
function formInput(form){const values=Object.fromEntries(new FormData(form));for(const key of ['reference','spy_reference'])values[key]=values[key]===''?null:Number(values[key]);if(values.horizon)values.horizon=Number(values.horizon);for(const key of ['published_at','observed_at'])if(values[key])values[key]=new Date(values[key]+'Z').toISOString();return values}
async function journalOperation(form,kind){
 if(journalBusy||!journal)return;let input;
 try{input=formInput(form)}catch(e){say(e.message);return}
 journalBusy=true;renderJournal();
 try{const next=kind==='capture'?await recordObservation(journal,input):await recordComparison(journal,input.capture_id,input);journal=next;rawJournal=JSON.stringify(journal);store.setItem(JOURNAL,rawJournal);form.reset();say(kind==='capture'?'Observation frozen at browser recording time. Missing information is preserved.':'Later comparison appended. Original observation unchanged; horizon remains unverified and unsettled.')}catch(e){say(e.message)}finally{journalBusy=false;renderJournal()}
}
$('#capture-form').addEventListener('submit',e=>{e.preventDefault();journalOperation(e.target,'capture')});
$('#compare-form').addEventListener('submit',e=>{e.preventDefault();journalOperation(e.target,'comparison')});
$('#export-journal').addEventListener('click',()=>exportJSON(rawJournal||journal,'private-alpha-observation-journal.json'));
async function resource(url){const response=await fetch(url,{credentials:'omit',cache:'no-store'});if(!response.ok)throw Error('Unavailable: '+url);return response.json()}
async function start(){
 route();loadPractice();await loadJournal();renderPractice();renderJournal();
 const results=await Promise.allSettled([resource('history.json'),resource('signals-demo.json'),resource('../signal_ratings/policy.json')]);
 if(results[0].status==='fulfilled'&&results[0].value.kind==='project_authored_event_facts_only'&&Array.isArray(results[0].value.events))history=results[0].value.events;
 if(results[2].status==='fulfilled')policy=results[2].value;
 try{if(results[1].status==='fulfilled'&&results[1].value.synthetic===true)demoReport=validateReport(results[1].value);report=demoReport}catch{report=null}
 renderMatches();renderPatterns();say(results.some(r=>r.status==='rejected')?'Some evidence is unavailable. Missing data is labelled; practice and the local journal remain separate.':'Ready. Public examples are synthetic. Private imports stay in this tab; no live feed or orders.');
}
start().catch(()=>say('This view could not initialise safely. Reload or review the saved backup. No order was placed.'));

/** Local append-only observation chain, not a trusted server or validated forecast. */
const check=(ok,message)=>{if(!ok)throw Error(message)};
const iso=value=>{check(typeof value==='string'&&Number.isFinite(Date.parse(value)),'Invalid observation clock.');return new Date(value).toISOString()};
const positive=value=>typeof value==='number'&&Number.isFinite(value)&&value>0;
const clean=(value,max=240)=>{check(typeof value==='string'&&value.trim().length>0&&value.length<=max,'Enter a short description.');return value.trim()};
export function publicURL(value){
 let u;try{u=new URL(value)}catch{throw Error('Use a public HTTPS article URL without credentials.')}
 check(u.protocol==='https:'&&!u.username&&!u.password,'Use a public HTTPS URL without credentials.');
 check(![...u.searchParams.keys()].some(k=>/api.?key|token|secret|password|signature/i.test(k)),'Do not enter credentials or signed URLs.');
 return u.href;
}
function canonical(value){
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
}
async function hash(value){
 const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(value)));
 return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export const emptyJournal=()=>({version:1,kind:'ALPHA1_BROWSER_OBSERVATIONS',entries:[]});
export async function validateJournal(raw){
 check(raw?.version===1&&raw.kind==='ALPHA1_BROWSER_OBSERVATIONS'&&Array.isArray(raw.entries)&&raw.entries.length<=1000,'Unsupported local observation journal; preserve the backup.');
 let previous=null,clock=null;const captures=new Map();
 for(let i=0;i<raw.entries.length;i++){
  const e=raw.entries[i],{hash:stored,...body}=e;
  check(e.sequence===i+1&&e.previous_hash===previous&&stored===await hash(body),'Observation chain changed; preserve/export it rather than overwrite.');
  const at=iso(e.recorded_at);check(!clock||at>=clock,'Observation clock moved backwards.');
  if(e.type==='capture'){check(e.payload.recorded_at===at,'Capture clock mismatch.');captures.set(e.id,e)}
  else if(e.type==='comparison'){
   const c=captures.get(e.capture_id);check(c&&at>c.recorded_at,'Comparison must be recorded after its frozen capture.');
   check(e.payload.observed_at>c.recorded_at&&e.payload.observed_at<=at,'A later observation cannot predate capture or come from the future.');
  }else throw Error('Unknown observation record.');
  previous=stored;clock=at;
 }
 return raw;
}
async function append(previous,type,payload,at,capture_id=null){
 await validateJournal(previous);check(previous.entries.length<1000,'Export this journal; its local record limit is reached.');
 at=iso(at);const last=previous.entries.at(-1);check(!last||at>=last.recorded_at,'Browser clock moved backwards; journal unchanged.');
 const body={id:crypto.randomUUID(),sequence:previous.entries.length+1,previous_hash:last?.hash||null,type,recorded_at:at,capture_id,payload};
 return {...previous,entries:[...previous.entries,{...body,hash:await hash(body)}]};
}
export async function recordObservation(journal,input,at=new Date().toISOString()){
 at=iso(at);const publication=input.published_at?iso(input.published_at):null;
 check(!publication||publication<=at,'A source publication cannot be in the future.');
 check(['NVDA','AMD','MRNA','BMY','SPY','GLD','BRENT','WTI'].includes(input.market),'Choose a supported reference market.');
 check(['UP','DOWN','UNCERTAIN'].includes(input.direction)&&[1,5,20].includes(input.horizon),'Choose a direction and review horizon.');
 check(['USD','GBP'].includes(input.currency),'Choose the observation currency.');
 for(const value of [input.reference,input.spy_reference])check(value===null||positive(value),'A reference must be positive or unavailable.');
 const payload={title:clean(input.title),market:input.market,direction:input.direction,horizon:input.horizon,currency:input.currency,
  source_url:publicURL(input.source_url),published_at:publication,recorded_at:at,reference:input.reference,spy_reference:input.spy_reference,
  reference_source_verified:false,actual_clock_scope:'Browser recording time; local clock is not independently authenticated.',
  rating:'NO ACTION',execution_action:'No Action',scope:'User-entered prospective observation, not an automatic signal or independently validated prediction.'};
 return append(journal,'capture',payload,at);
}
export async function recordComparison(journal,id,input,at=new Date().toISOString()){
 await validateJournal(journal);at=iso(at);const c=journal.entries.find(e=>e.id===id&&e.type==='capture');
 check(c,'Choose an existing frozen observation.');const observed_at=iso(input.observed_at);
 check(observed_at>c.recorded_at&&observed_at<=at&&at>c.recorded_at,'Use a genuinely later reference, not a past or future observation.');
 for(const value of [input.reference,input.spy_reference])check(value===null||positive(value),'A reference must be positive or unavailable.');
 const change=c.payload.reference!==null&&input.reference!==null?(input.reference/c.payload.reference-1)*100:null;
 const spy=c.payload.spy_reference!==null&&input.spy_reference!==null?(input.spy_reference/c.payload.spy_reference-1)*100:null;
 const payload={observed_at,source_url:publicURL(input.source_url),reference:input.reference,spy_reference:input.spy_reference,
  change_percent:change,spy_change_percent:spy,excess_pp:change!==null&&spy!==null?change-spy:null,
  status:change===null?'unsettled_missing_reference':'later_comparison_horizon_unverified',
  horizon_settled:false,independently_validated:false,
  explanation:'Manually supplied later reference. Exchange-session window, original availability, adjustment basis and costs remain unverified; no forecast score or trade P&L is assigned.'};
 return append(journal,'comparison',payload,at,id);
}
export function observationSummary(journal){
 return journal.entries.filter(e=>e.type==='capture').map(c=>({capture:c,comparisons:journal.entries.filter(e=>e.type==='comparison'&&e.capture_id===c.id),horizon_settled:false}));
}

import {sources} from './data.mjs';
import {validSeries,dateISO} from './model.mjs';
// No proxy or key; the legitimate first-party HTML may not permit browser CORS.
// In that case the last sourced snapshot remains visible, explicitly dated.
const months={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};
function usaDate(s) {
  const m=s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m?dateISO(Date.UTC(+m[3],+m[1]-1,+m[2])):null;
}
export function parseEia(html,market,now=Date.now(),Parser=globalThis.DOMParser){
  const doc=new Parser().parseFromString(html,'text/html');
  const title=market==='BRENT'?'Europe Brent Spot Price FOB':'Cushing, OK WTI Spot Price FOB';
  if(!doc.body.textContent.includes(title)) throw Error('Unexpected EIA series');
  const rows=[];
  for(const tr of doc.querySelectorAll('tr')){
    const cells=[...tr.querySelectorAll('td')].map(c=>c.textContent.trim());
    const m=cells[0]?.match(/^(\d{4})\s+([A-Z][a-z]{2})-\s*(\d{1,2})\s+to\s+[A-Z][a-z]{2}-\s*\d{1,2}$/);
    if(!m||cells.length!==6||!(m[2] in months)) continue;
    for(let i=1;i<=5;i++) if(/^\d+(\.\d+)?$/.test(cells[i])){
      rows.push({date:dateISO(Date.UTC(+m[1],months[m[2]],+m[3]+i-1)),price:Number(cells[i])});
    }
  }
  const body=doc.body.textContent;
  const release=usaDate(body.match(/Release Date:\s*\d{1,2}\/\d{1,2}\/\d{4}/)?.[0]||'');
  const nextRelease=usaDate(body.match(/Next Release Date:\s*\d{1,2}\/\d{1,2}\/\d{4}/)?.[0]||'');
  const result={rows:rows.sort((a,b)=>a.date.localeCompare(b.date)).slice(-100),release,nextRelease,checked:dateISO(now),source:sources[market]};
  if(!validSeries(result,now)) throw Error('EIA response did not contain a valid dated series');
  return result;
}
export async function refreshMarket(market,previous,fetcher=fetch,now=Date.now()){
  const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),10000);
  try {
    const res=await fetcher(sources[market],{signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
    if(!res.ok)throw Error('Source unavailable');
    const next=parseEia(await res.text(),market,now);
    if(next.release<previous.release||next.rows.at(-1).date<previous.rows.at(-1).date)throw Error('Source returned an older series');
    return next;
  } finally {clearTimeout(timeout);}
}

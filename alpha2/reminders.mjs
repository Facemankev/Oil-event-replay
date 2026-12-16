// Local calendar export only. No notification permission, server, or claim of delivery.
const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
const clean=s=>String(s).replace(/[\r\n]+/g,' ').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,');
export function pendingReviews(ledger,now=Date.now()){
  const items=[
    ...ledger.trades.filter(t=>!t.exit).map(t=>({id:t.id,title:t.symbol,review:t.review,kind:'holding'})),
    ...ledger.watches.filter(w=>w.baseline&&!w.outcome).map(w=>({id:w.id,title:w.market,review:w.review,kind:'watch'}))
  ].filter(x=>Number.isFinite(x.review));
  return items.sort((a,b)=>a.review-b.review||a.id.localeCompare(b.id));
}
export function calendarReminder(item,now=Date.now(),url=''){
  if(!item||!Number.isFinite(item.review)||item.review<=now||!item.id)throw Error('This review is already due or unavailable.');
  const title='Market Ripple: review '+clean(item.title);
  const safeId=String(item.id).replace(/[^A-Za-z0-9-]/g,'');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Market Ripple//Paper Review//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:'+safeId+'@market-ripple','DTSTAMP:'+stamp(now),'DTSTART:'+stamp(item.review),'DTEND:'+stamp(item.review+600000),
    'SUMMARY:'+title,'DESCRIPTION:Review your paper research with a fresh market quote.'];
  if(/^https:\/\/[^\s]+$/.test(url))lines.push('URL:'+url);
  lines.push('BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:Review Market Ripple paper research','END:VALARM','END:VEVENT','END:VCALENDAR','');
  return lines.join('\r\n');
}

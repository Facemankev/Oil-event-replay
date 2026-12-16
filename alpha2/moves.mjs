import {movementEvidence as historical} from './movement-evidence.mjs';
import {change,validSeries,latest,DAY} from './model.mjs';

export {historical};
const symbols=['BRENT','WTI'];
const opposite=m=>m==='BRENT'?'WTI':'BRENT';
const direction=v=>v>0?'up':v<0?'down':null;

// A descriptive evidence tier, never an estimate of forecast probability.
export function evidenceTier(stats,cost=historical.cost){
  if(!stats||stats.n<20||!Number.isFinite(stats.median))return {rating:'Watch',bias:null};
  const bias=direction(stats.median);
  const agrees=(s)=>s.n>=8&&direction(s.median)===bias&&s[bias]>s.n/2;
  if(bias&&Math.abs(stats.median)>=cost&&agrees(stats)&&stats.periods.every(agrees)&&direction(stats.noLag.median)===bias){
    return {rating:'Possible',bias};
  }
  return {rating:'Watch',bias:null};
}
export function pair(a,b){
  const other=new Set(b.rows.map(r=>r.date));
  return {...a,rows:a.rows.filter(r=>other.has(r.date))};
}
export function movementIdeas(series,now=Date.now()){
  const result=[];
  for(const market of symbols){
    const s=series[market]; if(!validSeries(s,now))continue;
    const date=latest(s).date,stale=now-Date.parse(s.release+'T00:00:00Z')>8*DAY;
    for(const rule of historical.rules){
      const move=change(s,rule.lookback),side=direction(move);
      if(move===null||!side||Math.abs(move)<rule.threshold)continue;
      const stats=historical.evidence[[market,market,rule.lookback,side].join(':')];
      const tier=evidenceTier(stats);
      const other=opposite(market),otherSeries=series[other];
      let cross=null;
      if(validSeries(otherSeries,now)){
        const joint=pair(s,otherSeries),pairedMove=change(joint,rule.lookback);
        if(joint.rows.at(-1)?.date===date&&pairedMove!==null&&direction(pairedMove)===side&&Math.abs(pairedMove)>=rule.threshold){
          cross={market:other,move:pairedMove,stats:historical.evidence[[market,other,rule.lookback,side].join(':')]};
        }
      }
      result.push({...rule,market,date,release:s.release,source:s.source,start:s.rows.at(-1-rule.lookback).date,move,side,stats,cross,stale,...tier,
        id:['movement',market,rule.lookback,side,date].join(':')});
    }
  }
  return result.sort((a,b)=>(a.rating==='Possible'?0:1)-(b.rating==='Possible'?0:1)||a.lookback-b.lookback||a.market.localeCompare(b.market));
}
export function describeMovement(id){
  const m=String(id).match(/^movement:(BRENT|WTI):(1|5|20|30):(up|down):(\d{4}-\d{2}-\d{2})$/);
  if(!m)return null;
  return {market:m[1],lookback:Number(m[2]),side:m[3],date:m[4]};
}

// Descriptive ordering only: use the realised hurdle hit count and sample size,
// with a conservative Wilson lower score. This is NOT a forecast confidence interval.
export function historicalSupport(i){
  const stats=i?.stats;
  if(!i?.bias||!stats||!Number.isInteger(stats.n)||stats.n<=0)return null;
  const hits=i.bias==='up'?stats.upBeyond:stats.downBeyond;
  if(!Number.isInteger(hits)||hits<0||hits>stats.n)return null;
  const n=stats.n,p=hits/n,z=1.96,z2=z*z;
  const score=(p+z2/(2*n)-z*Math.sqrt(p*(1-p)/n+z2/(4*n*n)))/(1+z2/n);
  return {hits,n,score,hurdle:historical.cost};
}
export function rankPossible(ideas){
  return ideas.filter(i=>i.rating==='Possible'&&!i.stale&&historicalSupport(i)).slice().sort((a,b)=>
    historicalSupport(b).score-historicalSupport(a).score||
    Math.abs(b.stats.median)-Math.abs(a.stats.median)||
    b.stats.n-a.stats.n||a.id.localeCompare(b.id));
}

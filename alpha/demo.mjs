/** Project-authored, deliberately synthetic teaching data. Not market prices. */
export const DEMO_ID = 'ALPHA-1-SYNTHETIC-1';
export const DATES = Object.freeze(['2024-01-02','2024-01-03','2024-01-04','2024-01-05','2024-01-08','2024-01-09','2024-01-10','2024-01-11','2024-01-12','2024-01-15','2024-01-16','2024-01-17','2024-01-18','2024-01-19','2024-01-22','2024-01-23','2024-01-24','2024-01-25','2024-01-26','2024-01-29','2024-01-30','2024-01-31']);
const PRICES = Object.freeze([100,101,98,102,null,99,96,97,103,101,99,102,105,103,101,100,98,99,104,102,101,103]);
export const SCENARIOS = Object.freeze([
 {id:'storm',title:'Training: a fictional Gulf storm',description:'A hypothetical storm could affect production and refineries in opposing ways. This is not current news.',category:'weather',mechanism:'landfall',location:'US Louisiana Gulf of Mexico',impact:'mixed'},
 {id:'cut',title:'Training: a hypothetical output cut',description:'A hypothetical producer decision could constrain supply; demand and prior expectations still matter.',category:'production_policy',mechanism:'output_cut',location:'Participating producers',impact:'supply_constraint'}
]);
export function demoQuote(day) {
 const index=DATES.indexOf(day),price=PRICES[index];
 if(index<0||price===null)return null;
 const timestamp=day+'T23:59:59.000Z';
 return {asset:'BRENT',mode:'historical',date:day,price,currency:'USD',timestamp,
  source:'SYNTHETIC ALPHA-1 teaching fixture; not Brent market data',evidence:DEMO_ID,
  gbpPerUnit:1,fx:{base:'USD',quote:'GBP',rate:1,date:day,timestamp,source:'SYNTHETIC unit conversion; not an exchange rate',evidence:DEMO_ID},
  delaySeconds:0,marketStatus:'Synthetic priced step, not an exchange session',corporateActions:'Synthetic reference; no actual security',availability:'Synthetic replay only; not historical or prospective market evidence.'};
}
export const DEMO_NOTE='Synthetic teaching numbers only. The internal BRENT accounting key identifies a reference exercise, not real Brent prices. Zero fees, spread and slippage; fictional 1:1 conversion.';

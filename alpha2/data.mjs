// Public, dated records checked against publisher pages on 2026-12-15.
// EIA spot prices are published reference observations, not tradable quotes.
export const checked = '2026-12-15';
export const release = '2026-12-09';
export const nextRelease = '2026-12-16';
export const sources = {
  BRENT: 'https://www.eia.gov/dnav/pet/hist/RBRTED.htm',
  WTI: 'https://www.eia.gov/dnav/pet/hist/RWTCD.htm'
};
const weeks = [
  ['2026-10-19',[118.82,115.22,117.37,125.39,128.30],[110.01,107.89,103.95,104.27,109.72]],
  ['2026-10-26',[128.12,123.10,119.20,115.28,120.15],[105.25,103.37,106.25,105.51,107.56]],
  ['2026-11-02',[107.39,107.03,91.84,97.96,97.83],[100.06,99.64,91.73,94.05,94.37]],
  ['2026-11-09',[91.03,90.16,92.14,95.42,95.17],[90.40,89.62,89.62,92.30,91.96]],
  ['2026-11-16',[92.90,92.94,92.88,95.17,92.76],[89.24,89.53,86.81,86.78,87.59]],
  ['2026-11-23',[91.20,91.80,96.11,98.14,99.91],[81.42,82.24,84.02,null,83.44]],
  ['2026-11-30',[99.13,98.28,101.81,99.52,96.89],[82.77,86.72,87.39,84.71,85.15]],
  ['2026-12-07',[95.19,101.36],[83.58,84.21]]
];
export function rowsFromWeeks(weeks, idx) {
  return weeks.flatMap(w => w[idx].flatMap((v,i) => {
    if (v === null) return [];
    const d = new Date(w[0]+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+i);
    return [{date:d.toISOString().slice(0,10), price:v}];
  }));
}
export const seed = {
  BRENT:{rows:rowsFromWeeks(weeks,1),release,nextRelease,checked,source:sources.BRENT},
  WTI:{rows:rowsFromWeeks(weeks,2),release,nextRelease,checked,source:sources.WTI}
};
export const events = [
  {
    id:'oil-2026-12-08',date:'2026-12-08',market:'BRENT',title:'Oil supply remains disrupted',
    what:'EIA reported supply disruptions and rising oil inventories. Brent gained 6.48% on 8 December.',
    outlook:'Oil may remain volatile. Higher fuel costs could pressure airlines, as in September 2019.',
    action:'Track airline weakness; review in three days. Paper trade only with a fresh instrument quote.',
    source:'https://www.eia.gov/outlooks/steo/marketreview/crude.php',publisher:'EIA · 8 Dec 2026',
    links:['Oil supply','Oil prices','Fuel costs','Airlines'],
    history:[
      {title:'Saudi oil supply disruption',date:'2019-09-16',summary:'Brent jumped, then fell back within weeks. US airlines weakened that day.',
       prices:[['2019-09-13',61.25],['2019-09-16',68.42],['2019-09-17',65.59],['2019-09-18',64.29],['2019-09-19',64.25],['2019-09-20',65.23],['2019-09-30',60.99]],
       detail:'From $68.42 on 16 September, Brent was $60.99 on 30 September. AP reported American Airlines down 7.3%, United down 2.8% and Delta down 1.6% on 16 September. These are descriptive contemporaneous moves, not a controlled study.',
       source:'https://www.eia.gov/todayinenergy/detail.php?id=42415',extra:'https://www.latimes.com/business/story/2019-09-16/stocks-falter-crude-oil-price-surge-rattles-the-market'},
      {title:'Russia’s invasion of Ukraine',date:'2022-02-24',summary:'Oil continued climbing after the initial event, rather than immediately reversing.',
       prices:[['2022-02-23',99.29],['2022-02-24',101.29],['2022-02-25',98.56],['2022-02-28',103.08],['2022-03-01',110.93],['2022-03-02',118.94],['2022-03-04',123.86],['2022-03-08',133.18]],
       detail:'Brent rose from $101.29 on 24 February to $123.86 on 4 March. This is a counterexample to a fixed three-day reversal. Airline returns are not available for this example.',
       source:'https://www.eia.gov/todayinenergy/detail.php?id=51498'}
    ]
  },
  {
    id:'fed-2026-12-09',date:'2026-12-09',market:null,title:'US interest rates increased',
    what:'The Federal Reserve raised its target rate by 0.25 percentage points to 4–4.25%.',
    outlook:'Higher rates may affect the dollar, gold and growth shares. The market reaction depends on expectations.',
    action:'No action — matching price and validated historical evidence are not available.',
    source:'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm?v=2',publisher:'Federal Reserve · 9 Dec 2026',
    links:['Rates','US dollar','Gold / growth shares'],history:[]
  }
];

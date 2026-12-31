const assert=require('node:assert/strict');
require('../assets/meta.js');require('../assets/funds-1.js');require('../assets/funds-2.js');require('../assets/funds-3.js');require('../assets/stocks.js');
const E=require('../assets/engine.js'),expect=require('./expected.json');
const near=(a,b,name)=>assert.ok(Math.abs(a-b)<1e-5*Math.max(1,Math.abs(b)),name+': '+a+' vs '+b);
for(let i=0;i<11;i++){
 const e=expect[i],r=E.compute(E.model(i)),p=v=>v/r.total*100;
 near(r.total,e.capital_usd,'capital');for(const [g,v] of Object.entries(e.allocated_usd))near(r.allocation[g],v,g);
 near(r.namedTotal,e.named_equity_usd,'named');assert.equal(r.ranked.length,e.enumerated_equity_identifiers);
 near(p(r.top10),e.top10_equity_pct_capital,'top10');near(p(r.sector.technology||0),e.technology_pct_capital,'technology');near(p(r.country.US||0),e.us_equity_pct_capital,'US');
 near(E.sum(r.country),e.equity_country_attributed_usd,'country');near(E.sum(r.sector),e.equity_sector_classified_usd,'sector');
 for(const [k,v] of Object.entries(e.bond_reported_types_usd))near(r.bonds[k],v,k);
 for(const [k,v] of Object.entries(e.bond_reported_issuer_country_usd))near(r.bondCountry[k],v,k);
 if(e.bond_duration_subset_years!==null)near(r.duration,e.bond_duration_subset_years,'duration');
 if(e.risk_subset){near(r.risk.capital,e.risk_subset.covered_capital_usd,'risk coverage');near(r.risk.vol,e.risk_subset.subset_annualized_vol_pct,'risk');}
 for(const d of e.derivative_provider_reported){const x=r.derivatives.find(x=>x.ticker===d.ticker);near(p(x.long),d.model_scaled_long_pct_capital,'long');near(p(x.short),d.model_scaled_short_pct_capital,'short');}
}
const a=E.compute(E.model(6)),b=E.compute(E.model(6,200000));near(b.namedTotal,a.namedTotal*2,'scale');near(b.gto.scaledNotional,a.gto.scaledNotional*2,'NPORT scale');
const edited=E.compute({...E.model(6),GTO:0});assert.equal(edited.gto,null);assert.ok(edited.total<a.total);
assert.equal(E.compute({CASH:100}).namedTotal,0);assert.equal(E.compute({CASH:100}).risk,null);
assert.throws(()=>E.compute({ABC:10}));assert.throws(()=>E.compute({CASH:0}));assert.throws(()=>E.compute({CASH:-1}));assert.throws(()=>E.compute({CASH:1.123}));assert.throws(()=>E.compute({CASH:Infinity}));
const single=E.compute({GTO:10000});near(single.gto.scaledNotional,10000*globalThis.BTT_META.sec.gto.gross_disclosed_usd_futures_pct_nav/100,'notional scaled');
console.log('PASS: All 11 Invesco model baselines match the archived Python benchmark; scaling, editing, SEC notional, cash-only and validation checks passed.');
const mixed=E.compute({SPYM:5000,AAPL:5000,"ASML.NL":1000});
near(mixed.total,11000,'custom total');near(mixed.ranked.find(x=>x[0]==='AAPL')[1],5000+E.compute({SPYM:5000}).appleExposure,'direct and indirect AAPL');
near(mixed.country.NL,(E.compute({SPYM:5000}).country.NL||0)+1000,'direct country');
assert.equal(mixed.coverage.filter(x=>x.category==='direct_stock').length,2);
assert.equal(E.compute({AAPL:100}).risk,null);
assert.equal(E.compute({AAPL:100}).namedTotal,100);
assert.equal(E.compute({AAPL:100}).sector.technology,undefined);
console.log('PASS: direct stock + ETF aggregation, direct country attribution, missing sector and risk handled explicitly.');

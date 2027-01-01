const assert=require('node:assert/strict');
require('../assets/meta.js');require('../assets/funds-1.js');require('../assets/funds-2.js');require('../assets/funds-3.js');require('../assets/stocks.js');require('../assets/catalog.js');require('../assets/expanded-funds.js');for(let i=1;i<=6;i++)require('../assets/expanded-stocks-'+i+'.js');require('../assets/sec-catalog.js');for(const f of BTT_SEC_CATALOG.fundShards.concat(BTT_SEC_CATALOG.labelShards))require('../assets/'+f);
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
assert.equal(Object.keys(E.funds).length,200);
assert.equal(Object.keys(E.stocks).length,1500);
assert.equal(E.tickers.length,1701);
for(const t of E.tickers){
 const r=E.compute({[t]:100});
 assert.equal(r.total,100);near(E.sum(r.allocation),100,'allocation');
 assert.ok(Number.isFinite(r.namedTotal));assert.ok(r.namedTotal>=0);
 if(E.stocks[t]?.identityStatus){assert.equal(E.classes[t],'Unclassified Equity');assert.equal(E.sum(r.country),0);assert.equal(E.sum(r.sector),0);assert.equal(r.namedTotal,100);assert.ok(r.dates.length);}
}
const ex=E.compute({VOO:10000,VTI:10000,AAPL:1000});
assert.equal(ex.risk.snapshot,'Expanded archived covariance');
near(ex.risk.capital,20000,'expanded covariance coverage');
near(E.sum(ex.contributions.AAPL),ex.appleExposure,'issuer trace');
assert.equal(ex.contributions.AAPL.Direct,1000);
assert.equal(ex.overlap[0].method,'Returned-row lower bound');
const w=t=>E.compute({[t]:100}).ranked;
const vti=Object.fromEntries(w('VTI'));
near(ex.overlap[0].by_weight,w('VOO').reduce((s,[t,x])=>s+Math.min(x,vti[t]||0),0),'overlap min weights');
const rsst=E.compute({RSST:10000});
near(rsst.namedTotal,E.compute({SPYM:7593}).namedTotal,'nested look-through');
assert.equal(rsst.nestedUsed[0].child,'SPYM');assert.equal(rsst.unmeasuredOverlays[0],'RSST');
const rssb=E.compute({RSSB:10000});assert.equal(rssb.nestedUsed.length,2);near(E.sum(rssb.country),E.sum(E.compute({SPTM:5414}).country)+E.sum(E.compute({VXUS:3562}).country),'nested country');
assert.ok(E.sum(E.compute({VXUS:10000}).country)>9500);
const parsed=E.parseCSV('ticker,amount\r\nVOO,5000.25\r\nAAPL,4999.75\r\n');
near(E.validate(parsed),10000,'csv total');assert.equal(parsed.VOO,5000.25);
for(const bad of ['ticker,amount\nVOO,10\nVOO,20','ticker,amount\nNO_SUCH,1','ticker,amount\nAAPL,-1','x,y\nAAPL,2','ticker,amount\nAAPL,1.123','ticker,amount\nCASH,0'])assert.throws(()=>E.parseCSV(bad));
console.log('PASS: expanded universe, 1,701 single-asset computations, explicit unknown stock geography/sector, expanded covariance, issuer attribution, overlap, nested ETF data, CSV validation.');
const secManifest=require('../assets/sec-manifest.json');
assert.equal(secManifest.manifest.length,158);
assert.equal(E.catalog.version,'0.28');
const groups={};
for(const m of secManifest.manifest){
 const d=E.funds[m.ticker],r=E.compute({[m.ticker]:100});
 assert.ok(d);assert.equal(d.seriesId,m.series_id);assert.equal(d.classId,m.class_id);assert.equal(d.accession,m.accession);
 assert.equal(d.date,m.date);assert.equal(d.sourceType,'SEC Form N-PORT (bulk as filed)');
 assert.equal(m.weight_crosscheck_mismatch_rows,0);
 assert.equal(r.coverage[0].filingDate,m.filed);
 assert.equal(r.risk,null); // no new covariance invented
 assert.equal(E.sum(r.sector),0);
 assert.equal(d.duration,null);
 assert.ok(m.date>='2026-05-31'&&m.date<='2026-07-31');
 groups[m.group]=(groups[m.group]||0)+1;
 if(d.category==='equity'){
  near(r.namedTotal,m.identified_equity_pct_nav,'retained SEC equity');
  near(E.sum(r.country),m.issuer_country_attributed_pct_nav,'SEC issuer country');
  assert.ok(r.namedTotal>0&&d.stocks.length<=500);
  assert.ok(d.stocks.every(([t,w])=>typeof t==='string'&&w>0));
  near(E.sum(r.contributions[r.ranked[0][0]]),r.ranked[0][1],'issuer reconciliation');
 }else{
  near(E.sum(r.bonds),m.direct_debt_pct_nav,'SEC debt');
  near(E.sum(r.bondCountry),m.issuer_country_attributed_pct_nav,'SEC bond issuer country');
  assert.equal(r.namedTotal,0);assert.ok(E.sum(r.bonds)>=75);
 }
}
assert.deepEqual(groups,{'Global Equity':12,'International Equity':30,'US Equity':82,'Fixed Income':34});
let example=E.compute({IVV:10000,AAPL:2000,VOO:5000,IEF:5000});
assert.ok(example.contributions.AAPL.IVV>0);near(example.contributions.AAPL.Direct,2000,'direct');
assert.ok(example.overlap.some(x=>x.pair.includes('IVV')&&x.pair.includes('VOO')));
assert.ok(E.secLabels.AAPL);assert.ok(E.sum(example.bonds)>0);
console.log('PASS: 158 actual SEC ETF snapshots (82 US/30 international/12 global/34 fixed income), holdings, NAV reconciliation, identifiers, country, unsupported sector/duration/covariance and mixed-source overlap.');

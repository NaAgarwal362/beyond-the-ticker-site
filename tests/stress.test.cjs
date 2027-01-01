/* Deterministic full-universe, arithmetic, input-validation and performance stress test. */
const assert=require('node:assert/strict'), fs=require('node:fs'),{performance}=require('node:perf_hooks');
require('../assets/meta');require('../assets/funds-1');require('../assets/funds-2');require('../assets/funds-3');require('../assets/stocks');require('../assets/catalog');require('../assets/expanded-funds');for(let i=1;i<=6;i++)require('../assets/expanded-stocks-'+i);require('../assets/sec-catalog');for(const f of BTT_SEC_CATALOG.fundShards.concat(BTT_SEC_CATALOG.labelShards))require('../assets/'+f);
const E=require('../assets/engine'),near=(a,b,label)=>assert.ok(Math.abs(a-b)<=Math.max(1e-7,Math.abs(b)*1e-10),label+': '+a+' != '+b);
const timed=(f)=>{const t=performance.now(),value=f();return {ms:performance.now()-t,value}};
const full=Object.fromEntries(E.tickers.map((t,i)=>[t,(10000+(i*17)%8123)/100]));
const maximum=Object.fromEntries(E.tickers.map((t,i)=>[t,(Math.floor(1e11/E.tickers.length)+(i<1e11%E.tickers.length?1:0))/100]));
const check=(amounts,r)=>{
 const ids=Object.keys(amounts).filter(t=>amounts[t]>0);assert.equal(r.active.length,ids.length);
 near(r.total,E.validate(amounts),'capital');near(E.sum(r.allocation),r.total,'allocation conservation');
 near(r.namedTotal,r.ranked.reduce((a,[,v])=>a+v,0),'ranked sum');
 near(r.top10,r.ranked.slice(0,10).reduce((a,[,v])=>a+v,0),'top 10');
 for(const [t,v] of r.ranked){assert.ok(Number.isFinite(v)&&v>=0,t);near(E.sum(r.contributions[t]),v,'issuer trace '+t)}
 for(const [k,v] of Object.entries(r.allocation))assert.ok(Number.isFinite(v)&&v>=0,k);
 for(const p of r.overlap)assert.ok(Number.isFinite(p.by_weight)&&p.by_weight>=0);
 if(r.risk){assert.ok(r.risk.capital<=r.total+1e-7);assert.ok(Number.isFinite(r.risk.vol));}
 assert.ok(r.durationCapital<=r.total+1e-7);
};
const csv='ticker,amount\n'+Object.entries(full).map(([t,v])=>t+','+v.toFixed(2)).join('\n');
const parsed=E.parseCSV(csv);assert.deepEqual({...parsed},full);
assert.equal(E.validate(E.resize(full,.01)),.01);assert.equal(E.validate(E.resize(full,1e9)),1e9);
const first=timed(()=>E.compute(parsed));check(parsed,first.value);
const second=timed(()=>E.compute(maximum));check(maximum,second.value);assert.equal(second.value.total,1e9);
const again=timed(()=>E.compute(parsed));assert.deepEqual(again.value.overlap,first.value.overlap);
const worst=first.value.overlap.filter(x=>x.method==='Returned-row lower bound').sort((a,b)=>b.by_weight-a.by_weight);
assert.equal(first.value.overlap.length,11175);assert.equal(first.value.active.length,1701);
for(const pair of worst.filter((_,i)=>i%121===0)){
 const [a,b]=pair.pair,wa=Object.create(null),wb=Object.create(null);
 for(const [t,v] of E.funds[a].stocks)wa[E.canon(t)]=(wa[E.canon(t)]||0)+v;
 for(const [t,v] of E.funds[b].stocks)wb[E.canon(t)]=(wb[E.canon(t)]||0)+v;
 near(pair.by_weight,Object.entries(wa).reduce((s,[t,v])=>s+Math.min(v,wb[t]||0),0),'independent pair '+a+'/'+b);
}
let state=20261231;const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/2**32;
for(let j=0;j<220;j++){
 const count=1+Math.floor(rand()*120),a={};while(Object.keys(a).length<count){let t=E.tickers[Math.floor(rand()*E.tickers.length)];a[t]=(1+Math.floor(rand()*1e6))/100;}
 const r=E.compute(a);check(a,r);
 const cap=j%3===0?.01:j%3===1?1e9:(1+Math.floor(rand()*1e11))/100;
 const resized=E.resize(a,cap);assert.equal(E.validate(resized),cap);assert.ok(Object.keys(resized).every(t=>Object.hasOwn(a,t)));
 for(const [t,v] of Object.entries(resized)){const ideal=BigInt(Math.round(a[t]*100))*BigInt(Math.round(cap*100)),origin=BigInt(Math.round(r.total*100)),actual=BigInt(Math.round(v*100));assert.ok(actual===ideal/origin||actual===ideal/origin+1n);}
 
 if(j%20===0){const b=Object.fromEntries(Object.entries(a).map(([t,v])=>[t,Math.round(v*300)/100]));const scaled=E.compute(b);near(scaled.namedTotal,r.namedTotal*3,'scaled equity');near(scaled.bonds['US Treasury notes and bonds']||0,(r.bonds['US Treasury notes and bonds']||0)*3,'scaled treasury');}
}
for(let i=0;i<11;i++)for(const cap of [.01,.02,.03,.1,.99,1.01,100.01,1e9]){const m=E.model(i,cap);assert.equal(E.validate(m),cap);check(m,E.compute(m));}
for(const v of [NaN,Infinity,-.01,0,.001,1e9+.01,'100',null])assert.throws(()=>E.validate({CASH:v}));
for(const a of [null,[],new Date(),{},JSON.parse('{"__proto__":1}'),{CASH:1e9,AAPL:.01}])assert.throws(()=>E.compute(a));
assert.throws(()=>E.validate({CASH:1,AAPL:.0000001}));assert.throws(()=>E.validate({CASH:1,AAPL:1.0000001}));
const inherited=Object.assign(Object.create({AAPL:5000,IVV:10000}),{CASH:5});const safe=E.compute(inherited);assert.equal(safe.total,5);assert.equal(safe.namedTotal,0);assert.deepEqual(safe.active,['CASH']);
for(const bad of ['ticker,amount\n"AAPL,50','ticker,amount\nAAPL,50"','ticker,amount\n"AAPL","50','ticker,amount\nAAPL,1\nAAPL,2','ticker,amount\nAAPL,1.001','ticker,amount\nAAPL,-1','ticker,amount\nAAPL,1e3','ticker,amount\n=1+1,10','ticker,amount\n__proto__,1','ticker,amount\nCASH,1000000000.01','ticker,amount\nCASH,0','ticker,amount\nAAPL,1,2','ticker,amount\nAAPL,1\n'+ ' '.repeat(250001)])assert.throws(()=>E.parseCSV(bad),undefined,bad.slice(0,60));
assert.throws(()=>E.parseCSV('ticker,amount\n\nBAD,3'),/line 3/);
assert.deepEqual({...E.parseCSV('\uFEFF"ticker","amount_usd"\r\n"aapl","0.01"\r\nCASH,1.00')},{AAPL:.01,CASH:1});
assert.deepEqual({...E.parseCSV('ticker,amount\rAAPL,100\rCASH,1')},{AAPL:100,CASH:1});
console.log(JSON.stringify({status:'PASS',fullUniverse:1701,ETF:200,randomPortfolios:220,boundaryModels:88,pairChecks:Math.ceil(worst.length/121),fullPairCount:first.value.overlap.length,fullIssuerCount:first.value.ranked.length,coldFullMs:Math.round(first.ms),warmFullMs:Math.round(again.ms),billionDollarPortfolioMs:Math.round(second.ms),csvBytes:Buffer.byteLength(csv)},null,2));
if(process.env.STRESS_OUTPUT)fs.writeFileSync(process.env.STRESS_OUTPUT,JSON.stringify({fullUniverse:1701,randomPortfolios:220,boundaryModels:88,fullPairCount:first.value.overlap.length,fullIssuerCount:first.value.ranked.length,coldFullMs:Math.round(first.ms),warmFullMs:Math.round(again.ms),billionDollarPortfolioMs:Math.round(second.ms)},null,2));

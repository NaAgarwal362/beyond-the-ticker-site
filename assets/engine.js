/* Deterministic, offline port of the archived Invesco benchmark. */
(function (root) {
  'use strict';
  const meta = root.BTT_META, funds = Object.assign({}, root.BTT_FUNDS_1, root.BTT_FUNDS_2, root.BTT_FUNDS_3, root.BTT_EXPANDED_FUNDS);
  const secCatalog=root.BTT_SEC_CATALOG||{},catalog={...(root.BTT_CATALOG||{}),...secCatalog},secLabels={};
  for(let i=1;i<=(secCatalog.fundShardCount||0);i++)Object.assign(funds,root['BTT_SEC_FUNDS_'+i]||{});
  for(let i=1;i<=(secCatalog.labelShardCount||0);i++)Object.assign(secLabels,root['BTT_SEC_LABELS_'+i]||{});
  if(secCatalog.fundCount&&Object.keys(funds).length!==secCatalog.fundCount)throw Error('Incomplete frozen ETF catalog');
  const archive=Object.fromEntries((catalog.manifest||[]).map(d=>[d.ticker,d]));
  const classes = Object.fromEntries(meta.matrix.rows.map(r => [r[0], r[1]]));
  const stocks = {...(root.BTT_STOCKS||{})};
  for(let i=1;i<=6;i++)for(const [t,source,observedIn] of root['BTT_EXPANDED_STOCKS_'+i]||[]){
    const d=archive[source];stocks[t]={name:t,country:null,region:'Issuer country unverified',date:d.date,source:source+' archived equity constituent',sourceUrl:d.provider,originalSource:d.source,observedIn,identityStatus:'Archived equity identifier; name, issuer country, sector and listing status unverified'};
  }
  for(const [t,d] of Object.entries(funds))if(!Object.hasOwn(classes,t))classes[t]=d.group;
  for(const [t,d] of Object.entries(stocks))classes[t]=d.country==='US'?'US Equity':d.country?'International Equity':'Unclassified Equity';
  const tickers = Object.keys(classes);
  const groups = ['US Equity','International Equity','Global Equity','Unclassified Equity','Fixed Income','Alternative','Cash'];
  const tickerSet=new Set(tickers);
  const hasTicker=t=>tickerSet.has(t);
  const releaseVersion='0.29';
  const aliases=Object.assign(Object.create(null),{GOOG:'GOOGL','BRK-B':'BRK.B','BRK/B':'BRK.B','BRK.A':'BRK.B'});
  const canon = t => aliases[t]||t;
  const add=(o,k,v)=>{o[k]=(o[k]||0)+v;};
  const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
  const sorted=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:a[0]>b[0]?1:0));
  const pct=(target, values, a)=>{for(const [k,v] of Object.entries(values||{}))if(v!==null&&Number.isFinite(v))add(target,k,a*v/100);};
  function model(index, capital=100000){
    if(!Number.isInteger(index)||index<0||index>=meta.matrix.models.length)throw Error('Invalid model');
    if(!Number.isFinite(capital)||capital<.01||capital>1e9)throw Error('Capital must be $0.01–$1 billion.');
    const cents=Math.round(capital*100);
    const raw=meta.matrix.rows.map(r=>[r[0],r[2][index]*cents/100]);
    const amounts=Object.fromEntries(raw.map(([t,v])=>[t,Math.floor(v)]));
    let remainder=cents-sum(amounts);
    for(const [t] of raw.slice().sort((a,b)=>(b[1]%1)-(a[1]%1)))if(remainder>0){amounts[t]++;remainder--;}
    if(remainder!==0)throw Error('Model weights do not sum to 100%.');
    return Object.fromEntries(Object.entries(amounts).map(([t,v])=>[t,v/100]));
  }
  function validate(amounts){
    if(!amounts||typeof amounts!=='object'||Object.prototype.toString.call(amounts)!=='[object Object]')throw Error('Enter a valid allocation.');
    for(const [t,v] of Object.entries(amounts)){
      if(!tickerSet.has(t))throw Error('Unsupported holding: '+t);
      if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1e9||v!==Math.round(v*100)/100)throw Error(t+': enter a nonnegative dollar amount with at most two decimals.');
    }
    const total=Object.values(amounts).reduce((c,v)=>c+Math.round(v*100),0)/100;
    if(total<.01||total>1e9)throw Error('Portfolio total must be $0.01–$1 billion.');
    return total;
  }
  function resize(amounts,capital){
    const total=validate(amounts);
    if(typeof capital!=='number'||!Number.isFinite(capital)||capital<.01||capital>1e9||capital!==Math.round(capital*100)/100)throw Error('Capital must be $0.01–$1 billion, up to two decimals.');
    const sourceCents=BigInt(Math.round(total*100)),targetCents=BigInt(Math.round(capital*100));
    const positions=tickers.filter(t=>Object.hasOwn(amounts,t)&&amounts[t]>0).map(t=>{
      const product=BigInt(Math.round(amounts[t]*100))*targetCents;
      return {ticker:t,cents:product/sourceCents,remainder:product%sourceCents};
    });
    let left=targetCents-positions.reduce((s,p)=>s+p.cents,0n);
    for(const p of positions.slice().sort((a,b)=>a.remainder>b.remainder?-1:a.remainder<b.remainder?1:0)){
      if(left===0n)break;p.cents++;left--;
    }
    if(left!==0n)throw Error('Could not round allocation.');
    return Object.fromEntries(positions.map(p=>[p.ticker,Number(p.cents)/100]));
  }
  // Frozen holdings never change during a session. Cache canonical weight vectors and
  // pair sums, not user allocations. Preserve the archived pair order and arithmetic.
  const overlapWeights=new Map(),overlapCache=new Map();
  function weightVector(t){
    if(!overlapWeights.has(t)){
      const weights=Object.create(null);
      for(const [k,v] of funds[t].stocks)if(v>0)add(weights,canon(k),v);
      overlapWeights.set(t,{weights,entries:Object.entries(weights)});
    }
    return overlapWeights.get(t);
  }
  function overlapWeight(a,b){
    const key=a+'|'+b;
    if(!overlapCache.has(key)){
      const x=weightVector(a),y=weightVector(b);let value=0;
      for(const [k,w] of x.entries)value+=Math.min(w,y.weights[k]||0);
      overlapCache.set(key,value);
    }
    return overlapCache.get(key);
  }
  function compute(amounts){
    const total=validate(amounts);
    // Only validated own enumerable properties may contribute, never inherited amounts.
    amounts=Object.assign(Object.create(null),amounts);
    const active=tickers.filter(t=>(amounts[t]||0)>0);
    const allocation=Object.fromEntries(groups.map(g=>[g,0]));
    const named=Object.create(null),sector={},country={},bonds={},bondCountry={},coverage=[],dates=[],nested=[],gross=[],derivatives=[],contributions=Object.create(null),nestedUsed=[],unmeasuredOverlays=[];
    let durationCapital=0,durationValue=0;
    function addIdentity(ticker,value,via){
      const id=canon(ticker);add(named,id,value);
      if(!contributions[id])contributions[id]=Object.create(null);
      add(contributions[id],via,value);
    }
    function equityFund(t,a,via,cv,seen=[]){
      const d=funds[t];if(!d||d.nested||seen.includes(t)||d.category!=='equity'){nested.push(via);return;}
      for(const [ticker,w] of d.stocks){const v=a*w/100;addIdentity(ticker,v,via);cv.named+=v;}
      pct(sector,d.sectors,a);pct(country,d.countries,a);
      for(const [child,w] of d.children||[]){
        if(funds[child]?.date)dates.push(funds[child].date);
        nestedUsed.push({parent:t,child,parentDate:d.date,childDate:funds[child]?.date||null,allocation:a*w/100});
        equityFund(child,a*w/100,via,cv,[...seen,t]);
      }
    }
    for(const t of active){
      const a=amounts[t];add(allocation,classes[t],a);
      if(t==='CASH')continue;
      if(stocks[t]){const d=stocks[t];addIdentity(t,a,'Direct');if(d.country)add(country,d.country,a);if(d.date)dates.push(d.date);coverage.push({ticker:t,date:d.date,rows:1,reported:1,source:d.originalSource||d.sourceUrl,providerSource:d.sourceUrl,sourceType:d.source,category:'direct_stock',identityStatus:d.identityStatus||'Archived named identity; sector not assigned',allocation:a,named:a});continue;}
      const d=funds[t];if(!d)throw Error('No archived snapshot for '+t);
      if(d.date)dates.push(d.date);
      const cv={ticker:t,...d,allocation:a,named:0};
      if(d.nested||d.nestedUnresolved)nested.push(t);
      if(d.strategy?.includes('overlay not measured'))unmeasuredOverlays.push(t);
      if(d.category==='equity'&&!d.nested){
        equityFund(t,a,t,cv);
      }else if(d.category==='bond'){
        pct(bonds,d.bondTypes,a);pct(bondCountry,d.bondCountries,a);
        if(sum(d.bondTypes)>100||sum(d.bondCountries)>100)gross.push(t);
        if(Number.isFinite(d.duration)){durationCapital+=a;durationValue+=a*d.duration;}
      }else if(d.category==='derivative_based'){
        const l=d.derivatives?.swaps_futures_long_pct,s=d.derivatives?.swaps_futures_short_pct;
        derivatives.push({ticker:t,long:Number.isFinite(l)?a*l/100:null,short:Number.isFinite(s)?a*s/100:null});
      }
      coverage.push(cv);
    }
    const equity=allocation['US Equity']+allocation['International Equity']+allocation['Global Equity']+allocation['Unclassified Equity'], ranked=sorted(named);
    const measured=r=>r?.computed?(r.covariance_annualised_pct2?.labels||[]).reduce((s,t)=>s+(amounts[t]||0),0):0;
    // Never stitch disjoint covariance matrices. Choose the complete snapshot covering the most capital.
    const enhanced=catalog.risk, riskSource=measured(enhanced)>measured(meta.risk)?enhanced:meta.risk;
    const cov=riskSource.covariance_annualised_pct2,labels=cov?.labels||[],covered=measured(riskSource);
    let risk=null;
    if(riskSource.computed&&covered>0){
      const w=labels.map(t=>(amounts[t]||0)/covered);let v=0;
      for(let i=0;i<w.length;i++)for(let j=0;j<w.length;j++)if(w[i]&&w[j])v+=w[i]*w[j]*cov.rows[i][j];
      risk={capital:covered,vol:Math.sqrt(Math.max(0,v)),weeks:riskSource.weeks_used,asOf:riskSource.prices_as_of||null,snapshot:riskSource===meta.risk?'Original Invesco covariance':'Expanded archived covariance',excluded:active.filter(t=>!labels.includes(t))};
    }
    const overlap=meta.overlap.pairs.filter(p=>p.pair.every(t=>active.includes(t))).map(p=>({...p,method:'Archived benchmark'}));
    const pairSet=new Set(overlap.map(p=>p.pair.slice().sort().join('|')));
    const eq=active.filter(t=>funds[t]?.category==='equity'&&!funds[t].nested&&!funds[t].children?.length);
    for(let i=0;i<eq.length;i++)for(let j=i+1;j<eq.length;j++){
      const a=eq[i],b=eq[j];if(pairSet.has([a,b].sort().join('|')))continue;
      const by_weight=overlapWeight(a,b);
      overlap.push({pair:[a,b],by_weight,method:'Returned-row lower bound',dates:[funds[a].date,funds[b].date]});
    }
    overlap.sort((a,b)=>b.by_weight-a.by_weight);
    const g=meta.sec.gto, gtoAmount=amounts.GTO||0, gto=gtoAmount>0?{...g,allocation:gtoAmount,scaledNotional:gtoAmount*g.gross_disclosed_usd_futures_notional/g.net_assets_usd}:null;
    return {total,active,allocation,equity,ranked,contributions,nestedUsed,unmeasuredOverlays,namedTotal:sum(named),top10:ranked.slice(0,10).reduce((s,x)=>s+x[1],0),sector,country,bonds,bondCountry,coverage,dates:dates.sort(),nested,gross,derivatives,risk,overlap,duration:durationCapital?durationValue/durationCapital:null,durationCapital,gto,appleExposure:named.AAPL||0};
  }
  function parseCSV(text){
    if(typeof text!=='string'||text.length>250000)throw Error('CSV must be under 250 KB.');
    const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/).map((x,i)=>({line:x.trim(),n:i+1})).filter(x=>x.line);
    // Strict two-field CSV subset: accept properly quoted or plain cells, not half-quotes.
    const fields=(line)=>line.match(/^\s*(?:"([^"]*)"|([^",]*))\s*,\s*(?:"([^"]*)"|([^",]*))\s*$/);
    const values=m=>m?[String(m[1]??m[2]).trim(),String(m[3]??m[4]).trim()]:null;
    const header=lines.length?values(fields(lines.shift().line)):null;
    if(!header||header[0].toLowerCase()!=='ticker'||!/^amount(?:_usd)?$/i.test(header[1]))throw Error('CSV header must be ticker,amount');
    const out=Object.create(null);
    for(const {line,n} of lines){
      const cells=values(fields(line));
      if(!cells||! /^[A-Za-z0-9.\-&*]+$/.test(cells[0])||! /^\d+(?:\.\d{1,2})?$/.test(cells[1]))throw Error('CSV line '+n+': enter ticker and nonnegative USD amount, up to two decimals.');
      const raw=cells[0].toUpperCase(),t=tickerSet.has(raw)?raw:canon(raw);
      if(!tickerSet.has(t))throw Error('CSV line '+n+': unsupported holding '+raw);
      if(Object.hasOwn(out,t))throw Error('CSV line '+n+': duplicate holding '+t);
      out[t]=Number(cells[1]);
    }
    validate(out);return out;
  }
  root.BTT={releaseVersion,hasTicker,meta,catalog,secLabels,funds,stocks,classes,tickers,groups,model,resize,compute,sorted,validate,sum,canon,parseCSV};
  if(typeof module!=='undefined')module.exports=root.BTT;
})(globalThis);

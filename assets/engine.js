/* Deterministic, offline port of the archived Invesco benchmark. */
(function (root) {
  'use strict';
  const meta = root.BTT_META, funds = Object.assign({}, root.BTT_FUNDS_1, root.BTT_FUNDS_2, root.BTT_FUNDS_3);
  const classes = Object.fromEntries(meta.matrix.rows.map(r => [r[0], r[1]]));
  const stocks = root.BTT_STOCKS || {};
  for(const [t,d] of Object.entries(stocks))classes[t]=d.country==='US'?'US Equity':'International Equity';
  const tickers = Object.keys(classes);
  const groups = ['US Equity','International Equity','Fixed Income','Alternative','Cash'];
  const canon = t => ({GOOG:'GOOGL','BRK-B':'BRK.B','BRK/B':'BRK.B','BRK.A':'BRK.B'}[t] || t);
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
    if(!amounts||typeof amounts!=='object'||Array.isArray(amounts))throw Error('Enter a valid allocation.');
    for(const [t,v] of Object.entries(amounts)){
      if(!tickers.includes(t))throw Error('Unsupported fund: '+t);
      if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1e9||Math.abs(v*100-Math.round(v*100))>1e-4)throw Error(t+': enter a nonnegative dollar amount with at most two decimals.');
    }
    const total=Math.round(sum(amounts)*100)/100;
    if(total<.01||total>1e9)throw Error('Portfolio total must be $0.01–$1 billion.');
    return total;
  }
  function compute(amounts){
    const total=validate(amounts),active=tickers.filter(t=>(amounts[t]||0)>0);
    const allocation=Object.fromEntries(groups.map(g=>[g,0]));
    const named={},sector={},country={},bonds={},bondCountry={},coverage=[],dates=[],nested=[],gross=[],derivatives=[];
    let durationCapital=0,durationValue=0;
    for(const t of active){
      const a=amounts[t];add(allocation,classes[t],a);
      if(t==='CASH')continue;
      if(stocks[t]){const d=stocks[t];add(named,canon(t),a);add(country,d.country,a);coverage.push({ticker:t,date:d.date,rows:1,reported:1,source:d.sourceUrl,sourceType:d.source,category:'direct_stock',allocation:a,named:a});continue;}
      const d=funds[t];if(!d)throw Error('No archived snapshot for '+t);
      if(d.date)dates.push(d.date);
      const cv={ticker:t,...d,allocation:a,named:0};
      if(d.nested)nested.push(t);
      if(d.category==='equity'&&!d.nested){
        for(const [ticker,w] of d.stocks){add(named,canon(ticker),a*w/100);cv.named+=a*w/100;}
        pct(sector,d.sectors,a);pct(country,d.countries,a);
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
    const equity=allocation['US Equity']+allocation['International Equity'], ranked=sorted(named);
    const cov=meta.risk.covariance_annualised_pct2,labels=cov?.labels||[],covered=labels.reduce((s,t)=>s+(amounts[t]||0),0);
    let risk=null;
    if(meta.risk.computed&&covered>0){
      const w=labels.map(t=>(amounts[t]||0)/covered);let v=0;
      for(let i=0;i<w.length;i++)for(let j=0;j<w.length;j++)if(w[i]&&w[j])v+=w[i]*w[j]*cov.rows[i][j];
      risk={capital:covered,vol:Math.sqrt(Math.max(0,v)),weeks:meta.risk.weeks_used,excluded:active.filter(t=>!labels.includes(t))};
    }
    const overlap=meta.overlap.pairs.filter(p=>p.pair.every(t=>active.includes(t))).sort((a,b)=>b.by_weight-a.by_weight);
    const g=meta.sec.gto, gtoAmount=amounts.GTO||0, gto=gtoAmount>0?{...g,allocation:gtoAmount,scaledNotional:gtoAmount*g.gross_disclosed_usd_futures_notional/g.net_assets_usd}:null;
    return {total,active,allocation,equity,ranked,namedTotal:sum(named),top10:ranked.slice(0,10).reduce((s,x)=>s+x[1],0),sector,country,bonds,bondCountry,coverage,dates:dates.sort(),nested,gross,derivatives,risk,overlap,duration:durationCapital?durationValue/durationCapital:null,durationCapital,gto,appleExposure:named.AAPL||0};
  }
  root.BTT={meta,funds,stocks,classes,tickers,groups,model,compute,sorted,validate,sum};
  if(typeof module!=='undefined')module.exports=root.BTT;
})(globalThis);

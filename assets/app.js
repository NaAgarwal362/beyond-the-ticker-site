(function(){
  'use strict';
  const E=globalThis.BTT, $=id=>document.getElementById(id);
  const groupClass={'US Equity':'usa','International Equity':'intl','Global Equity':'global','Unclassified Equity':'unclassified','Fixed Income':'fixed','Alternative':'alt','Cash':'cash'};
  const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  const usd2=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2});
  const dollars=v=>v===null||!Number.isFinite(v)?'Not available':v!==0&&Math.abs(v)<.01?(v<0?'−':'')+'<$0.01':v!==0&&Math.abs(v)<1?usd2.format(v):usd.format(v);
  const capitalDollars=v=>Number.isFinite(v)?(Math.round(v*100)%100===0?usd.format(v):usd2.format(v)):'Not available';
  const pct=v=>v===null||!Number.isFinite(v)?'—':v.toFixed(2)+'%';
  const fnum=v=>v===null||!Number.isFinite(v)?'—':v.toLocaleString('en-US');
  const billions=v=>v===null||!Number.isFinite(v)?'Not available':'$'+(v/1e9).toFixed(2)+'B';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const nice=s=>String(s).replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
  const countryName=s=>{try{return new Intl.DisplayNames(['en'],{type:'region'}).of(s)||s}catch{return s}};
  const sourceLabel=(_url,text)=>esc(text);
  const empty=s=>'<div class="empty">'+esc(s)+'</div>';
  const bar=(v,max=100)=>'<div class="bar-rail"><span class="bar-fill" style="width:'+Math.min(100,Math.max(0,v/max*100)).toFixed(4)+'%"></span></div>';
  const stack=(alloc,total,cls)=>'<div class="'+cls+'" aria-hidden="true">'+E.groups.filter(g=>alloc[g]>0).map(g=>'<span class="'+groupClass[g]+'" style="width:'+(alloc[g]/total*100).toFixed(5)+'%"></span>').join('')+'</div>';
  const metric=(label,value,note)=>'<div class="metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></div>';
  const secMetric=(label,value,note='')=>'<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong>'+ (note?'<small>'+esc(note)+'</small>':'')+'</div>';
  let selected=6, applied=E.model(selected), result=E.compute(applied), dirty=false;
  const baseline=E.meta.matrix.models.map((_,i)=>E.compute(E.model(i)));
  const customSeed=()=>({CASH:100000});
  let customSaved=customSeed(),reference=null,storageWarning='';
  try{const raw=localStorage.getItem('btt-custom-v1');if(raw!==null){try{const v=JSON.parse(raw);E.validate(v);customSaved=v;}catch{storageWarning='Saved portfolio could not be read. Started with cash; import a backup CSV if available.';}}}catch{storageWarning='Browser storage is unavailable. Custom edits will last only in this tab; export before leaving.';}
  function showStorageWarning(){const el=$('storage-warning');el.textContent=selected===-1?storageWarning:'';el.hidden=!el.textContent;}
  function persistCustom(values){try{localStorage.setItem('btt-custom-v1',JSON.stringify(values));storageWarning='';}catch{storageWarning='Could not save locally. This portfolio is kept in this tab only; export before leaving.';}showStorageWarning();}
  function buildModels(){
    $('model-options').innerHTML=baseline.map((r,i)=>'<button type="button" class="model-button" data-model="'+i+'" aria-pressed="'+(i===selected)+'" aria-label="Invesco '+E.meta.matrix.models[i]+' model, '+pct(r.equity/r.total*100)+' actual equities"><b>'+E.meta.matrix.models[i]+'</b><small>'+(r.equity/r.total*100).toFixed(1)+'% equity'+'</small>'+stack(r.allocation,r.total,'mini-stack')+'</button>').join('');
    $('model-options').addEventListener('click',e=>{const button=e.target.closest('button[data-model]');if(!button)return;if(dirty&&!window.confirm('Discard unapplied allocation edits?'))return;select(Number(button.dataset.model));});
  }
  function setError(text){$('form-error').textContent=text;$('form-error').hidden=!text;}
  function assetLabel(t){return E.stocks[t]?.identityStatus?'Archived stock identifier':E.stocks[t]?.name||E.funds[t]?.name||'Cash';}
  function rowHTML(t,v){return '<div class="editor-row'+(v===0?' inactive':'')+'"><label for="amount-'+esc(t)+'" title="'+esc(assetLabel(t))+'">'+esc(t)+'<small>'+esc(E.stocks[t]?'Stock · '+E.stocks[t].region:E.classes[t])+'</small></label><input type="number" inputmode="decimal" id="amount-'+esc(t)+'" data-ticker="'+esc(t)+'" min="0" max="1000000000" step="0.01" value="'+v.toFixed(2)+'" aria-label="'+esc(t)+' amount in dollars"></div>'; }
  function refreshAdd(){
    const present=new Set([...$('editor-rows').querySelectorAll('input')].map(x=>x.dataset.ticker));
    const query=($('asset-search').value||'').trim().toLowerCase(),type=$('asset-type').value||'',region=$('asset-region').value||'';
    const prior=$('new-asset').value;
    const available=E.tickers.filter(t=>!present.has(t)&&(!region||region===E.classes[t])&&(!type||type===(E.funds[t]?'etf':E.stocks[t]?'stock':'cash'))&&(!query||t.toLowerCase().includes(query)||assetLabel(t).toLowerCase().includes(query)||E.funds[t]?.strategy?.toLowerCase().includes(query)))
       .sort((a,b)=>Number(b.toLowerCase()===query)-Number(a.toLowerCase()===query)||Number(b.toLowerCase().startsWith(query))-Number(a.toLowerCase().startsWith(query))||a.localeCompare(b));
    // Keep ETF choices visible initially, bound the rendered list, and rank exact ticker matches first.
    const exact=available.filter(t=>t.toLowerCase()===query),remaining=available.filter(t=>!exact.includes(t));
    const shown=query||type||region?available.slice(0,80):[...remaining.filter(t=>E.funds[t]).slice(0,48),...remaining.filter(t=>!E.funds[t]).slice(0,32)].slice(0,80);
    const option=(label,arr)=>arr.length?'<optgroup label="'+label+'">'+arr.map(t=>'<option value="'+esc(t)+'">'+esc(t+' · '+assetLabel(t))+'</option>').join('')+'</optgroup>':'';
    $('new-asset').innerHTML='<option value="">Select a holding…</option>'+option('ETFs',shown.filter(t=>E.funds[t]))+option('Direct stocks',shown.filter(t=>E.stocks[t]))+option('Cash',shown.filter(t=>t==='CASH'));
    if(shown.includes(prior))$('new-asset').value=prior;
    else if(exact.length===1)$('new-asset').value=exact[0];
    $('asset-matches').textContent=available.length.toLocaleString()+' matching · '+shown.length+' shown'+(shown.length<available.length?' · refine search':'');
    $('add-asset').disabled=!$('new-asset').value||!shown.includes($('new-asset').value);
  }
  function filterPositions(){
    const inputs=[...$('editor-rows').querySelectorAll('input')],q=($('edit-filter').value||'').trim().toLowerCase();
    let shown=0;
    $('edit-filter-wrap').hidden=inputs.length<20&&!q;
    for(const input of inputs){
      const t=input.dataset.ticker,matched=!q||t.toLowerCase().includes(q)||assetLabel(t).toLowerCase().includes(q);
      input.closest('.editor-row').hidden=!matched;if(matched)shown++;
    }
    $('edit-matches').textContent=shown.toLocaleString()+' of '+inputs.length.toLocaleString()+' positions';
  }
  function buildEditor(values){
    $('editor-rows').innerHTML=E.tickers.filter(t=>(values[t]||0)>0).map(t=>rowHTML(t,values[t])).join('');filterPositions();refreshAdd();
    $('capital').value=result.total.toFixed(2);
    $('editor-total').textContent=capitalDollars(result.total);$('mobile-total').textContent='Current total: '+capitalDollars(result.total);showStorageWarning();$('pending').hidden=true;setError('');dirty=false;
  }
  function readEditor(){
    const values={};
    $('editor-rows').querySelectorAll('input').forEach(input=>{
      if(input.value.trim()===''||input.validity.badInput||!/^\d+(\.\d{1,2})?$/.test(input.value))throw Error(input.dataset.ticker+': enter a nonnegative dollar amount with at most two decimals.');
      values[input.dataset.ticker]=Number(input.value);
    });
    E.validate(values);return values;
  }
  function syncSelection(){
    const i=selected;
    $('custom').setAttribute('aria-pressed',String(i===-1));$('reset').textContent=i===-1?'Start over':'Reset';
    $('model-options').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  }
  function select(i){
    const values=i===-1?{...customSaved}:E.model(i),next=E.compute(values);
    selected=i;applied=values;result=next;$('edit-filter').value='';syncSelection();buildEditor(applied);render();
  }
  function isCustom(){if(selected===-1)return true;const model=E.model(selected,result.total);return E.tickers.some(t=>Math.round((model[t]||0)*100)!==Math.round((applied[t]||0)*100));}
  function bars(obj,total,display,limit=8){
    const rows=E.sorted(obj).filter(([,v])=>v>0).slice(0,limit);
    if(!rows.length)return empty('No attributed exposure for this allocation.');
    const max=Math.max(...rows.map(x=>x[1]/total*100),1);
    return rows.map(([key,val])=>'<div class="bar-row"><span class="bar-label">'+esc(display(key))+'</span>'+bar(val/total*100,max)+'<span class="bar-value">'+pct(val/total*100)+'</span></div>').join('');
  }
  function render(){
    const r=result,p=v=>100*v/r.total,modified=isCustom();
    $('model-label').textContent=selected===-1?'YOUR PORTFOLIO':modified?'CUSTOMIZED ILLUSTRATION':'PUBLISHED MODEL';
    $('result-title').textContent=selected===-1?'Custom portfolio':'Invesco '+E.meta.matrix.models[selected]+(modified?' · edited':'');
    $('result-sub').textContent=r.active.filter(t=>E.funds[t]).length+' ETFs · '+r.active.filter(t=>E.stocks[t]).length+' stocks · Holdings '+(r.dates.length?r.dates[0]+' to '+r.dates.at(-1):'not applicable')+' · USD';
    $('metrics').innerHTML=metric('Total capital',capitalDollars(r.total),'Hypothetical allocation')+metric('Identified equity',pct(p(r.namedTotal)),r.ranked.length.toLocaleString()+' returned identifiers')+metric('Top 10 identified equities',pct(p(r.top10)),'Share of total capital');
    $('allocation').innerHTML=stack(r.allocation,r.total,'stackbar')+'<div class="allocation-grid">'+E.groups.filter(g=>r.allocation[g]!==0||!['Global Equity','Unclassified Equity'].includes(g)).map(g=>'<div class="allocation-item"><span><i class="swatch '+groupClass[g]+'"></i>'+esc(g)+'</span><strong>'+pct(p(r.allocation[g]))+'</strong></div>').join('')+'</div>';
    const b=baseline[selected],delta=(a,z)=>{const d=a-z;return (d>0?'+':'')+d.toFixed(2)+' pp'};
    $('comparison').hidden=!modified||selected===-1;
    $('comparison').innerHTML=selected===-1?'':'<strong>Change from published mix</strong><span>Equity '+delta(p(r.equity),b.equity/b.total*100)+'</span><span>Top 10 '+delta(p(r.top10),b.top10/b.total*100)+'</span><span>Classified technology '+delta(p(r.sector.technology||0),(b.sector.technology||0)/b.total*100)+'</span><span>Sector coverage '+delta(p(E.sum(r.sector)),E.sum(b.sector)/b.total*100)+'</span><small>Technology changes reflect observed classifications, not total sector exposure.</small>';
    renderReference();
    const rows=r.ranked.slice(0,10);const max=rows.length?p(rows[0][1]):1;
    $('companies').innerHTML=rows.length?'<table class="company-table"><thead><tr><th>Identifier</th><th>Relative exposure</th><th>Exposure</th><th>% capital</th></tr></thead><tbody>'+rows.map(([t,v])=>'<tr><td>'+esc(t)+(E.secLabels[t]?'<small class="issuer-name">'+esc(E.secLabels[t])+'</small>':'')+'</td><td>'+bar(p(v),max)+'</td><td>'+dollars(v)+'</td><td>'+pct(p(v))+'</td></tr>').join('')+'</tbody></table><p class="chart-note">Identified equity '+dollars(r.namedTotal)+' versus '+dollars(r.equity)+' capital allocated to equity strategies. '+(r.namedTotal>r.equity?'Reported positive long equity exposure exceeds that capital; no normalization or offset is inferred.':'The unaccounted difference '+dollars(r.equity-r.namedTotal)+' includes non-stock, incomplete and unreturned holdings.')+' Identifiers are not a verified count of businesses. Displayed SEC issuer names are as filed.</p>':empty('No identified equity holdings in this portfolio.');
    renderIssuer();
    $('sectors').innerHTML=bars(r.sector,r.total,nice,8)+(Object.keys(r.sector).length?'<p class="chart-note">Classified '+pct(p(E.sum(r.sector)))+' of total capital. Direct stock sectors and SEC-added ETF sectors are not inferred.</p>':'<p class="chart-note">Sector classification is not supplied for SEC-added ETFs or direct stock identifiers.</p>');
    $('countries').innerHTML=bars(r.country,r.total,countryName,8)+(Object.keys(r.country).length?'<p class="chart-note">Attributed '+pct(p(E.sum(r.country)))+' of total capital. Issuer organization country, not revenue geography. SEC positive long common equity; other source rules may differ. New direct stock identifiers remain unclassified until verified.</p>':'');
    $('bonds').innerHTML=bars(r.bonds,r.total,nice,6)+(Object.keys(r.bonds).length?'<p class="chart-note">Reported gross values can exceed allocated bond capital; no normalization.'+(r.duration!==null?' Weighted reported duration: '+r.duration.toFixed(2)+' years on '+dollars(r.durationCapital)+' of allocated funds.':'')+'</p><details class="sub-details"><summary>Bond issuer countries</summary>'+bars(r.bondCountry,r.total,countryName,6)+'</details>':'');
    if(r.risk){const c=p(r.risk.capital);$('risk').innerHTML='<div class="risk-number">'+pct(r.risk.vol)+'</div><p class="risk-caption">Annualized historical volatility, measured subset</p><div class="risk-cover"><span>Capital covered</span><strong>'+pct(c)+'</strong></div>'+bar(c)+'<p class="chart-note">'+r.risk.weeks+' weekly observations · '+esc(r.risk.snapshot)+(r.risk.asOf?' · through '+esc(r.risk.asOf):'')+'. Covariance-weighted within the measured subset only. Excluded: '+esc(r.risk.excluded.slice(0,24).join(', ')||'none')+(r.risk.excluded.length>24?' and '+(r.risk.excluded.length-24).toLocaleString()+' others (full list in export)':'')+'. Not full-portfolio risk or a forecast.</p>';}
    else $('risk').innerHTML=empty('No supported historical covariance subset for this mix.');
    const overlaps=r.overlap.slice(0,5);
    $('overlap').innerHTML=overlaps.length?overlaps.map(x=>'<div class="bar-row"><span class="bar-label">'+esc(x.pair.join(' / '))+'<small class="overlap-method">'+esc(x.method)+'</small></span>'+bar(x.by_weight)+'<span class="bar-value">'+pct(x.by_weight)+'</span></div>').join('')+'<p class="chart-note">Original benchmark overlap is retained; other pairs use the sum of shared minimum returned weights, a lower bound on reported long-equity overlap. Mixed dates, unaligned ticker/ISIN/CUSIP identifiers and missing holdings limit comparisons. Pairwise overlap is not additive.</p>':empty('No supported pairwise equity overlap for the selected funds.');
    renderSec(r);
    $('coverage').innerHTML='<div class="table-scroll"><table class="coverage-table"><thead><tr><th>Holding</th><th>As of</th><th>Rows / reported</th><th>Named % allocation</th><th>Source</th><th>Note</th></tr></thead><tbody>'+r.coverage.map(d=>'<tr><td>'+esc(d.ticker)+'</td><td>'+esc(d.date||'Unknown')+'</td><td>'+fnum(d.rows)+' / '+fnum(d.reported)+'</td><td>'+(d.category==='equity'||d.category==='direct_stock'?pct(100*d.named/d.allocation):'—')+'</td><td>'+sourceLabel(d.source,d.sourceType||'Source filing')+'</td><td>'+esc(d.nested?'Nested holdings not expanded':d.category==='direct_stock'?d.identityStatus:d.seriesId?('Filed '+d.filingDate+' · '+d.seriesId+'; '+(d.category==='equity'?'SEC long equity; sector unavailable':'SEC long debt; duration unavailable')+(d.derivativeRows?'; '+d.derivativeRows+' derivative rows not measured':'')+(d.shortRows?'; '+d.shortRows+' short rows not measured':'')+(d.nestedUnresolved?'; '+d.nestedUnresolved+' fund equity rows not expanded':'')):d.children?.length?'Known ETF holdings traced using archived child data':d.category==='equity'?'Returned rows only'+(d.strategy?.includes('overlay not measured')?'; overlay not measured':''):d.category==='bond'?'Gross bond breakdown':'Separate derivative view')+'</td></tr>').join('')+'</tbody></table></div><p class="chart-note">Holdings and identity snapshots may differ from model date. Source URLs are preserved in the exported JSON. No live connection.</p>'+
      (r.nestedUsed.length?'<p class="chart-note">Nested ETF snapshots: '+r.nestedUsed.map(d=>esc(d.parent+' ('+d.parentDate+') → '+d.child+' ('+d.childDate+')')).join('; ')+'. No normalization or inferred missing holdings.</p>':'')+
      (r.unmeasuredOverlays.length?'<p class="chart-note">Derivative or short exposure not measured for '+esc(r.unmeasuredOverlays.join(', '))+'. Capital classification reflects the primary reported physical asset sleeve; not a complete economic or notional exposure breakdown.</p>':'');

  }
  function renderReference(){
    $('clear-reference').hidden=!reference;$('custom-comparison').hidden=!reference;
    if(!reference){$('custom-comparison').innerHTML='';return;}
    const r=result,b=reference,delta=(x,y)=>{const d=x/r.total*100-y/b.total*100;return (d>0?'+':'')+d.toFixed(2)+' pp';};
    $('custom-comparison').innerHTML='<strong>Compared with saved reference</strong><span>Equity '+delta(r.equity,b.equity)+'</span><span>Top 10 '+delta(r.top10,b.top10)+'</span><span>Classified technology '+delta(r.sector.technology||0,b.sector.technology||0)+'</span><span>Sector coverage '+delta(E.sum(r.sector),E.sum(b.sector))+'</span><span>Identified equity '+delta(r.namedTotal,b.namedTotal)+'</span><small>Technology changes reflect observed classifications, not total sector exposure.</small>';
  }
  function renderIssuer(){
    const raw=($('issuer-search').value||'').trim().toUpperCase();if(!raw){$('issuer-breakdown').innerHTML='';return;}
    const t=E.canon(raw),pieces=result.contributions[t];
    if(!pieces){$('issuer-breakdown').innerHTML=empty('No identified exposure to '+raw+' in this snapshot. This does not prove zero exposure.');return;}
    const vals=E.sorted(pieces),total=E.sum(pieces),max=vals[0][1];
    $('issuer-breakdown').innerHTML='<strong>'+esc(t)+(E.secLabels[t]?' · '+esc(E.secLabels[t]):'')+' · '+dollars(total)+' · '+pct(total/result.total*100)+' of capital</strong>'+vals.map(([via,v])=>'<div class="bar-row"><span class="bar-label">'+esc(via)+'</span>'+bar(v,max)+'<span class="bar-value">'+dollars(v)+'</span></div>').join('')+'<p class="chart-note">Identified direct and ETF contributions; missing or unresolved holdings are excluded. Nested child exposure is attributed to the parent ETF.</p>';
  }
  function renderSec(r){
    const a=E.meta.sec.apple;let s='';
    if(r.gto){
      const g=r.gto;
      s+='<article class="sec-box"><h4>GTO · Invesco Total Return Bond ETF</h4><div class="sec-meta">N-PORT filing '+esc(g.report_date)+' · Verified by custom SEC MCP · '+esc(g.accession)+'</div><div class="sec-metrics">'+secMetric('Fund NAV',billions(g.net_assets_usd))+secMetric('Reported positions',fnum(g.positions),g.derivative_positions+' derivatives')+secMetric('Your gross USD futures notional',dollars(g.scaledNotional),pct(g.scaledNotional/r.total*100)+' of capital')+'</div><p class="chart-note">Scaled from the disclosed gross USD futures notional / NAV ratio ('+pct(g.gross_disclosed_usd_futures_pct_nav)+') using the current GTO allocation of '+dollars(g.allocation)+'. Notional is separate from owned assets; other derivatives and non-USD notionals are not aggregated.</p><div class="sec-source">'+sourceLabel(g.source_url,'SEC Form N-PORT · accession '+g.accession)+'</div></article>';
    }
    if(r.appleExposure>0){
      s+='<article class="sec-box"><h4>Apple Inc. · Business behind an identified stock</h4><div class="sec-meta">FY ended '+esc(a.period_end)+' · Archived SEC MCP result · Identified portfolio exposure '+dollars(r.appleExposure)+' ('+pct(r.appleExposure/r.total*100)+')</div><div class="sec-metrics">'+secMetric('Company revenue',billions(a.metrics.revenue))+secMetric('Company net income',billions(a.metrics.net_income))+secMetric('Company free cash flow',billions(a.metrics.free_cash_flow),'Cash flow − capex')+'</div><p class="chart-note">These are full-company historical financials, not earnings attributable to this portfolio. This is a selected company example, not complete portfolio fundamentals analysis.</p><div class="sec-source">'+sourceLabel(a.filing_url,'Source: SEC Form 10-K and archived company facts')+'</div></article>';
    }
    $('sec-evidence').innerHTML=s||empty('No allocation to the archived SEC examples (GTO or identified Apple holdings). No SEC data has been inferred for the current mix.');
    $('derivatives').innerHTML=r.derivatives.length?'<div class="derivative-box"><h4>Other derivative reporting</h4>'+r.derivatives.map(d=>'<div class="sec-metrics">'+secMetric(d.ticker+' long, swaps/futures',d.long===null?'Not available':dollars(d.long))+secMetric(d.ticker+' short, swaps/futures',d.short===null?'Not available':dollars(d.short))+'</div>').join('')+'<p class="chart-note">TickerInside reported percentages scaled by allocation, not currency-resolved contract notionals. Kept separate from the custom SEC GTO futures measure; no combined total. The QQQM and WTMF direct SEC checks encountered cooldown and were not available.</p></div>':'';
  }
  $('asset-region').innerHTML='<option value="">All classifications</option>'+E.groups.map(g=>'<option value="'+esc(g)+'">'+esc(g)+'</option>').join('');
  $('catalog-count').textContent=E.tickers.length.toLocaleString()+' assets';
  $('catalog-summary').textContent=Object.keys(E.funds).length+' ETFs · '+Object.keys(E.stocks).length.toLocaleString()+' stock identifiers · cash';
  $('asset-search').addEventListener('input',refreshAdd);$('asset-type').addEventListener('change',refreshAdd);$('asset-region').addEventListener('change',refreshAdd);$('edit-filter').addEventListener('input',filterPositions);$('new-asset').addEventListener('change',()=>{$('add-asset').disabled=!$('new-asset').value;});
  $('issuer-find').addEventListener('click',renderIssuer);
  $('issuer-search').addEventListener('input',renderIssuer);
  $('save-reference').addEventListener('click',()=>{if(dirty&&!window.confirm('Save the last applied analysis as reference, without pending edits?'))return;reference=result;renderReference();});
  $('clear-reference').addEventListener('click',()=>{reference=null;renderReference();});
  function download(name,text,type){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([text],{type}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),500);}
  $('csv-template').addEventListener('click',()=>download('btt-portfolio-template.csv','ticker,amount\nVOO,5000\nAAPL,2000\nBND,3000\n','text/csv'));
  let importSequence=0;
  $('csv-file').addEventListener('change',async()=>{
    const file=$('csv-file').files?.[0],sequence=++importSequence;if(!file)return;
    try{
      if(file.size>250000)throw Error('CSV must be under 250 KB.');
      const values=E.parseCSV(await file.text());if(sequence!==importSequence)return;
      if(!window.confirm('Replace your saved custom portfolio with this CSV?'+(dirty?' Unapplied edits to the current portfolio will be discarded.':'')))return;
      apply(values,true);
    }catch(err){if(sequence===importSequence)setError(err.message);}finally{if(sequence===importSequence)$('csv-file').value='';}
  });
  $('editor-toggle').addEventListener('click',()=>{const open=$('editor-toggle').getAttribute('aria-expanded')!=='true';$('editor-toggle').setAttribute('aria-expanded',String(open));$('editor-toggle').textContent=open?'Hide amounts':'Edit amounts';$('editor-content').classList.toggle('mobile-open',open);});
  $('editor-rows').addEventListener('input',e=>{
    if(!e.target.matches('input'))return;dirty=true;$('pending').hidden=false;
    try{const v=readEditor();$('editor-total').textContent=capitalDollars(E.validate(v));e.target.closest('.editor-row').classList.toggle('inactive',Number(e.target.value)===0);setError('');}
    catch(err){$('editor-total').textContent='—';setError(err.message);}
  });
  function apply(values,switchToCustom=false){
    const next=E.compute(values); // Commit only after a successful computation.
    if(switchToCustom){selected=-1;$('edit-filter').value='';syncSelection();}
    applied=Object.fromEntries(Object.entries(values).filter(([,v])=>v>0));result=next;
    if(selected===-1){customSaved={...applied};persistCustom(applied);}
    buildEditor(applied);render();
  }
  $('custom').addEventListener('click',()=>{if(dirty&&!window.confirm('Discard unapplied allocation edits?'))return;select(-1);});
  $('add-asset').addEventListener('click',()=>{const t=$('new-asset').value;if(!E.hasTicker(t)||[...$('editor-rows').querySelectorAll('input')].some(x=>x.dataset.ticker===t))return;$('edit-filter').value='';$('editor-rows').insertAdjacentHTML('beforeend',rowHTML(t,0));filterPositions();refreshAdd();dirty=true;$('pending').hidden=false;$('amount-'+t).focus();$('amount-'+t).select();});
  $('apply').addEventListener('click',()=>{try{apply(readEditor());}catch(err){setError(err.message);}});
  $('reset').addEventListener('click',()=>{if(selected===-1){if(!window.confirm('Reset your custom portfolio to $100,000 cash?'))return;customSaved=customSeed();try{localStorage.removeItem('btt-custom-v1');storageWarning='';}catch{storageWarning='Could not clear browser storage. This reset is kept in this tab only.';}}select(selected);});
  $('capital-form').addEventListener('submit',e=>{
    e.preventDefault();
    try{
      const v=readEditor(),raw=$('capital').value;if(!/^\d+(\.\d{1,2})?$/.test(raw))throw Error('Enter a valid capital amount.');
      apply(E.resize(v,Number(raw)));
    }catch(err){setError(err.message);}
  });
  $('export').addEventListener('click',()=>{
    if(dirty&&!window.confirm('Export the last applied analysis, without pending edits?'))return;
    const {coverage,...r}=result;
    const exportData={model:selected===-1?'Custom portfolio':E.meta.matrix.models[selected],customized:isCustom(),modelDate:selected===-1?null:E.meta.matrix.as_of,catalogVersion:E.catalog.version||'0.26',applicationVersion:E.releaseVersion,allocationUSD:applied,sourceData:'Archived TickerInside snapshots, SEC Form N-PORT Q3 2026 bulk data (May–July holdings), SEC June 2026 series/class reference, Invesco allocation matrix, archived stock identities, selected separate SEC MCP evidence',researchUse:'Hypothetical; mixed dates; coverage limited; no live queries',...r,coverage:coverage.map(({ticker,date,reported,rows,source,providerSource,sourceType,category,allocation,nested,named,identityStatus,seriesId,classId,accession,filingDate,reportedEquityPct,reportedBondPct,nestedUnresolved,derivativeRows,shortRows,wholeEquityIdentityPct,snapshotCoveragePct,countryBasis,sectorBasis})=>({ticker,date,reported,rows,source,providerSource,sourceType,category,allocation,nested,named,identityStatus,seriesId,classId,accession,filingDate,reportedEquityPct,reportedBondPct,nestedUnresolved,derivativeRows,shortRows,wholeEquityIdentityPct,snapshotCoveragePct,countryBasis,sectorBasis}))};
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(exportData,null,2)],{type:'application/json'}));link.download=selected===-1?'btt-custom-portfolio.json':'btt-invesco-'+E.meta.matrix.models[selected].replace('/','-')+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),500);
  });
  buildModels();buildEditor(applied);render();
})();

/* DOM stub for checking event wiring and report rendering when a browser is unavailable. */
const assert=require('node:assert/strict'),fs=require('node:fs');
require('../assets/meta.js');require('../assets/funds-1.js');require('../assets/funds-2.js');require('../assets/funds-3.js');require('../assets/stocks.js');require('../assets/catalog.js');require('../assets/expanded-funds.js');for(let i=1;i<=6;i++)require('../assets/expanded-stocks-'+i+'.js');require('../assets/sec-catalog.js');for(const f of BTT_SEC_CATALOG.fundShards.concat(BTT_SEC_CATALOG.labelShards))require('../assets/'+f);require('../assets/engine.js');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
class Element {
 constructor(id){this.id=id;this.listeners={};this.attrs={};this.hidden=false;this.dataset={};this.classList={toggle(){}};this.validity={};}
 set innerHTML(v){this.html=v;if(this.id==='model-options')this.children=[...v.matchAll(/data-model="(\d+)" aria-pressed="(true|false)"/g)].map(m=>{let b=new Element('btn');b.dataset.model=m[1];b.attrs['aria-pressed']=m[2];return b;});if(this.id==='editor-rows')this.children=[...v.matchAll(/data-ticker="([^"]+)"[^>]*value="([^"]+)"/g)].map(m=>{const x=new Element('input');x.dataset.ticker=m[1].replace(/&amp;/g,'&');x.value=m[2];return x;});}
 get innerHTML(){return this.html||'';}
 set textContent(v){this.text=v;}
 get textContent(){return this.text||'';}
 insertAdjacentHTML(_,v){let m=v.match(/data-ticker="([^"]+)"[^>]*value="([^"]+)"/);const x=new Element('input');x.dataset.ticker=m[1].replace(/&amp;/g,'&');x.value=m[2];this.children.push(x);elements['amount-'+x.dataset.ticker]=x;}
 focus(){}
 select(){}
 querySelectorAll(){return this.children||[];}
 addEventListener(name,fn){this.listeners[name]=fn;}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k];}
 closest(){return this;}
 matches(){return true;}
}
const elements=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element(m[1])]));
global.document={getElementById:id=>{if(!elements[id])throw Error('Missing id '+id);return elements[id]}};
global.window={confirm:()=>true};
const store=new Map();global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
require('../assets/app.js');
const $=id=>elements[id], select=i=>$('model-options').listeners.click({target:$('model-options').children[i]});
assert.equal($('result-title').textContent,'Invesco 60/40');
assert.match($('metrics').innerHTML,/57\.48%/);
assert.match($('sec-evidence').innerHTML,/GTO/);assert.match($('sec-evidence').innerHTML,/Apple Inc/);
assert.equal($('model-options').children.length,11);
select(0);assert.match($('companies').innerHTML,/No identified equity/);
select(10);assert.match($('sec-evidence').innerHTML,/Apple Inc/);assert.doesNotMatch($('sec-evidence').innerHTML,/GTO/);
select(6);
let gto=$('editor-rows').children.find(x=>x.dataset.ticker==='GTO');gto.value='0';$('editor-rows').listeners.input({target:gto});assert.equal($('pending').hidden,false);$('apply').listeners.click();assert.match($('result-title').textContent,/edited/);assert.doesNotMatch($('sec-evidence').innerHTML,/GTO/);assert.equal($('comparison').hidden,false);
$('reset').listeners.click();assert.match($('sec-evidence').innerHTML,/GTO/);
$('capital').value='200000';$('capital-form').listeners.submit({preventDefault(){}});assert.match($('metrics').innerHTML,/\$200,000/);assert.match($('metrics').innerHTML,/57\.48%/);
let cash=$('editor-rows').children.find(x=>x.dataset.ticker==='CASH');cash.value='-1';$('editor-rows').listeners.input({target:cash});assert.equal($('form-error').hidden,false);$('apply').listeners.click();assert.match($('metrics').innerHTML,/\$200,000/);
$('reset').listeners.click();assert.equal($('form-error').hidden,true);
$('editor-toggle').attrs['aria-expanded']='false';$('editor-toggle').listeners.click();assert.equal($('editor-toggle').attrs['aria-expanded'],'true');
console.log('PASS: UI rendering and event wiring (DOM stub): eleven selectable models, zero-equity/equity-only, allocation edits, custom comparison, reset, resize, invalid input, mobile editor toggle.');

$('custom').listeners.click();assert.equal($('result-title').textContent,'Custom portfolio');
const c=$('editor-rows').children.find(x=>x.dataset.ticker==='CASH');c.value='1000';
$('new-asset').value='AAPL';$('add-asset').listeners.click();
$('editor-rows').children.find(x=>x.dataset.ticker==='AAPL').value='4000';
$('new-asset').value='SPYM';$('add-asset').listeners.click();
$('editor-rows').children.find(x=>x.dataset.ticker==='SPYM').value='5000';
$('apply').listeners.click();assert.match($('metrics').innerHTML,/\$10,000/);assert.match($('companies').innerHTML,/AAPL/);assert.equal($('comparison').hidden,true);
select(6);$('custom').listeners.click();assert.match($('metrics').innerHTML,/\$10,000/);
$('reset').listeners.click();assert.match($('metrics').innerHTML,/\$100,000/);
assert.doesNotMatch($('sec-evidence').innerHTML,/href=/);
console.log('PASS: custom portfolio, add ETF and stock, apply, switch and restore custom allocation, reset.');
assert.equal($('catalog-count').textContent,'1,701 assets');
$('asset-search').value='VOO';$('asset-search').listeners.input();assert.match($('new-asset').innerHTML,/value="VOO"/);assert.equal($('new-asset').value,'VOO');
$('add-asset').listeners.click();
$('editor-rows').children.find(x=>x.dataset.ticker==='VOO').value='5000';
$('apply').listeners.click();
$('issuer-search').value='AAPL';$('issuer-search').listeners.input();assert.match($('issuer-breakdown').innerHTML,/VOO/);
$('save-reference').listeners.click();assert.equal($('custom-comparison').hidden,false);
$('editor-rows').children.find(x=>x.dataset.ticker==='VOO').value='10000';$('apply').listeners.click();assert.match($('custom-comparison').innerHTML,/pp/);
$('clear-reference').listeners.click();assert.equal($('custom-comparison').hidden,true);
$('asset-search').value='';$('asset-type').value='stock';$('asset-region').value='Unclassified Equity';$('asset-region').listeners.change();assert.match($('asset-matches').textContent,/1,470 matching/);
(async()=>{
 $('csv-file').files=[{size:38,text:async()=>'ticker,amount\nVTI,5000\nAAPL,5000'}];await $('csv-file').listeners.change();assert.match($('metrics').innerHTML,/\$10,000/);assert.match($('companies').innerHTML,/AAPL/);
 $('csv-file').files=[{size:38,text:async()=>'ticker,amount\nNOTSUPPORTED,400'}];await $('csv-file').listeners.change();assert.equal($('form-error').hidden,false);assert.match($('metrics').innerHTML,/\$10,000/);
 console.log('PASS: search/filter, exact-ticker selection, issuer trace, reference comparison, valid and invalid CSV import.');
 const E=global.BTT, full=Object.fromEntries(E.tickers.map(t=>[t,1]));
 $('csv-file').files=[{size:25000,text:async()=>'ticker,amount\n'+E.tickers.map(t=>t+',1').join('\n')}];await $('csv-file').listeners.change();
 assert.equal($('editor-rows').children.length,1701);assert.match($('metrics').innerHTML,/\$1,701/);
 assert.deepEqual(JSON.parse(store.get('btt-custom-v1')),full);
 $('edit-filter').value='IVV';$('edit-filter').listeners.input();assert.match($('edit-matches').textContent,/1 of 1,701 positions/);
 // Filtering hides rows but cannot change economic allocations.
 let ivv=$('editor-rows').children.find(x=>x.dataset.ticker==='IVV');ivv.value='1.01';$('editor-rows').listeners.input({target:ivv});$('apply').listeners.click();assert.equal($('form-error').textContent,'');
 assert.match($('metrics').innerHTML,/\$1,701\.01/);assert.equal($('editor-rows').children.length,1701);
 $('save-reference').listeners.click();assert.match($('custom-comparison').innerHTML,/Sector coverage/);
 // A declined replacement leaves the current analysis and browser-stored data intact.
 global.window.confirm=()=>false;$('csv-file').files=[{size:38,text:async()=>'ticker,amount\nAAPL,50'}];await $('csv-file').listeners.change();assert.match($('metrics').innerHTML,/\$1,701\.01/);assert.equal(Object.keys(JSON.parse(store.get('btt-custom-v1'))).length,1701);
 global.window.confirm=()=>true;
 $('csv-file').files=[{size:35,text:async()=>'ticker,amount\nAAPL,0.01'}];await $('csv-file').listeners.change();assert.match($('metrics').innerHTML,/\$0\.01/);
 $('capital').value='1000000000';$('capital-form').listeners.submit({preventDefault(){}});assert.match($('metrics').innerHTML,/\$1,000,000,000/);
 global.localStorage.setItem=()=>{throw Error('QuotaExceededError');};$('editor-rows').children[0].value='1.02';$('apply').listeners.click();assert.match($('metrics').innerHTML,/\$1\.02/);assert.match($('storage-warning').textContent,/Could not save locally/);assert.equal($('storage-warning').hidden,false);
 console.log('PASS: full 1,701-position CSV, active-position filter, exact cents, maximum resize, cancelled replacement, and storage-failure warning.');
})().catch(e=>{console.error(e);process.exit(1)});

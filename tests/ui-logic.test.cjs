/* DOM stub for checking event wiring and report rendering when a browser is unavailable. */
const assert=require('node:assert/strict'),fs=require('node:fs');
require('../assets/meta.js');require('../assets/funds-1.js');require('../assets/funds-2.js');require('../assets/funds-3.js');require('../assets/engine.js');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
class Element {
 constructor(id){this.id=id;this.listeners={};this.attrs={};this.hidden=false;this.dataset={};this.classList={toggle(){}};this.validity={};}
 set innerHTML(v){this.html=v;if(this.id==='model-options')this.children=[...v.matchAll(/data-model="(\d+)" aria-pressed="(true|false)"/g)].map(m=>{let b=new Element('btn');b.dataset.model=m[1];b.attrs['aria-pressed']=m[2];return b;});if(this.id==='editor-rows')this.children=[...v.matchAll(/data-ticker="([^"]+)"[^>]*value="([^"]+)"/g)].map(m=>{const x=new Element('input');x.dataset.ticker=m[1];x.value=m[2];return x;});}
 get innerHTML(){return this.html||'';}
 set textContent(v){this.text=v;}
 get textContent(){return this.text||'';}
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

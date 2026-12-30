import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync(process.argv[2]||'index.html','utf8'),start=html.indexOf('/* ================= 本机显示缩放 ================= */'),end=html.indexOf('/* ================= 自定义中心 ================= */',start);
assert.ok(start>=0&&end>start);
const map=new Map(),body={attrs:{},styles:{},setAttribute(k,v){this.attrs[k]=v},style:{setProperty(k,v){body.styles[k]=v}}},window={innerWidth:390};
const ctx=vm.createContext({window,document:{body},localStorage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},toast(){},save(){throw Error('ledger write forbidden')},fetch(){throw Error('network forbidden')}});
vm.runInContext(html.slice(start,end),ctx);const run=s=>vm.runInContext(s,ctx);
assert.equal(run('displayDensity()'),85);run('applyDisplayDensity()');assert.equal(body.attrs['data-display-density'],'85');assert.equal(body.styles['--density-ratio'],'0.85');
const key=run('DISPLAY_DENSITY_KEY');for(const [old,n] of [['compact',90],['standard',100],['comfortable',110]]){map.set(key,old);assert.equal(run('displayDensity()'),n);assert.equal(map.get(key),old)}
for(const n of [70,71,85,99,101,113,120]){assert.equal(run('setDisplayDensity('+n+')'),true);assert.equal(map.get(key),String(n));assert.equal(body.styles['--density-ratio'],String(n/100))}
for(const x of ['69','121','-1','90.5','garbage','true'])assert.equal(run('setDisplayDensity('+JSON.stringify(x)+')'),false);
assert.equal(map.size,1);window.innerWidth=1440;assert.equal(run('displayDensity()'),120);map.clear();assert.equal(run('displayDensity()'),100);
assert.ok(html.includes('type="range" min="70" max="120" step="1"'));assert.ok(html.includes('#beanGrid{grid-template-columns:repeat(auto-fit'));assert.ok(html.includes('body[data-display-density] #mobileCheckoutSubmit'));assert.ok(html.includes('min-height:46px'));
console.log('PASS: continuous 70–120%, 1% steps, legacy three mappings, phone 85%/desktop 100%, device-local storage only, invalid rejected, reflow grid, checkout size safeguarded');

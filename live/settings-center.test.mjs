import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(process.argv[2]||'index.html','utf8');
const start=html.indexOf('/* ================= 自定义中心 ================= */');
const end=html.indexOf('function openNavSettings(){',start);
assert.ok(start>=0&&end>start);
assert.ok(html.includes("if(e.target.closest('[data-nav-settings]')){openSettingsCenter();return;}"));
let events={},calls=[],modal,focused,opened=0;
const closeButton={focus(){focused='close'}};
const sheet={classList:{add(){}},setAttribute(k,v){this[k]=v}};
const rootBtn={focus(){focused='nav'}};
const document={querySelector(){return rootBtn},getElementById(id){if(id==='settingsHubModal')return modal&&!modal.removed?modal:null;assert.match(html,new RegExp('id="'+id+'"'));return {click(){calls.push(id)}}}};
const ctx=vm.createContext({document,openDisplayDensity:()=>calls.push('density'),openNavSettings:()=>calls.push('openNavSettings'),openGuide:()=>calls.push('openGuide'),setView:v=>calls.push(v),overlay(html){
 opened++;modal={html,removed:false,classList:{add(){}},querySelector(s){return s==='.sheet'?sheet:s==='#settingsHubClose'?closeButton:null},addEventListener(k,v){events[k]=v},remove(){this.removed=true}};return modal;
 },localStorage:{setItem(){throw Error('unexpected persistence')}},fetch(){throw Error('unexpected network')}});
vm.runInContext(html.slice(start,end),ctx);
const open=()=>vm.runInContext('openSettingsCenter()',ctx);
const expected={
 'density':['density'],'nav':['openNavSettings'],'dash':['dash'],'gear-view':['goods','gearViewSettings'],'sale-cats':['price','priceCategorySettings'],'price':['price'],'sku':['price','newSku'],'bom':['recipe'],'bean':['bean','beanSettings'],'bean-stock':['bean'],'materials':['parts','partCatSettings'],'lots':['parts'],'new-material':['parts','newPart'],'use':['use'],'goods':['goods'],'guide':['openGuide'],'data':['data']};
open();assert.equal(opened,1);assert.equal(focused,'close');open();assert.equal(opened,1);
assert.equal(sheet.role,'dialog');assert.equal(sheet['aria-modal'],'true');
assert.equal([...modal.html.matchAll(/data-settings-action="/g)].length,Object.keys(expected).length);
closeButton.onclick();assert.equal(modal.removed,true);assert.equal(focused,'nav');
for(const [id,dest] of Object.entries(expected)){open();assert.ok(modal.html.includes('data-settings-action="'+id+'"'));calls=[];events.click({target:{closest:s=>s==='[data-settings-action]'?{getAttribute:()=>id}:null}});assert.equal(modal.removed,true);assert.deepEqual(calls,dest,id)}
open();events.keydown({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(modal.removed,true);assert.equal(focused,'nav');
console.log('PASS: settings center route from existing nav; all 17 grouped actions use original pages/editors; modal close, Escape, duplicate guard and no writes/network.');

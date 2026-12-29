import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('./stage.html',import.meta.url),'utf8');
const begin=html.indexOf('/* ================= 新手指引（仅导航与说明）');
const end=html.indexOf('/* ================= 事件绑定 ================= */',begin);
assert.ok(begin>=0&&end>begin);
assert.match(html, /id="btnGuide"[^>]*>新手指引<\/button>/);
assert.match(html, /\$\('#btnGuide'\)\.onclick=openGuide/);
function makeTest(preview){
 let modal,body,active,actions=[],writes=0,seenViews=[];
 const document={
  get activeElement(){return active;},
  getElementById(id){return id==='guideModal'&&modal&&!modal.removed?modal:id==='btnGuide'?opener:null;},
 };
 const opener={focus(){active=this;}};
 function fakeButton(id,disabled=false){
  return {id,disabled,focus(){active=this},getAttribute(key){return key==='data-guide-step'?String(id):null}};
 }
 const ctx=vm.createContext({document,PREVIEW:preview,setView(v){seenViews.push(v)},localStorage:{setItem(){writes++}},fetch(){throw Error('must not fetch')},overlay(inner){
  actions.push(inner);
  const sheet={classList:{add(){}},setAttribute(){}};
  const fixed=new Map();
  const listeners={};
  let nodes=[],stepNodes=[];
  body={
   set innerHTML(v){
    this.html=v;fixed.clear();nodes=[];
    for(const id of ['guideClose','guideGo','guidePrev','guideNext']){
      const tag=v.match(new RegExp('<button[^>]+id="'+id+'"[^>]*>'))?.[0];
      assert.ok(tag);
      const b=fakeButton(id,tag.includes('disabled'));fixed.set(id,b);
    }
    stepNodes=[...v.matchAll(/data-guide-step="(\d+)"/g)].map(match=>fakeButton(Number(match[1])));
    nodes=[fixed.get('guideClose'),...stepNodes,fixed.get('guideGo'),fixed.get('guidePrev'),fixed.get('guideNext')];
   },
   get innerHTML(){return this.html;},
   querySelector(s){return s.startsWith('#')?fixed.get(s.slice(1)):stepNodes.find(x=>String(x.id)===s.match(/"(\d+)"/)?.[1]);},
   querySelectorAll(s){return s==='[data-guide-step]'?stepNodes:s==='button:not([disabled])'?nodes.filter(n=>!n.disabled):[];}
  };
  modal={removed:false,classList:{add(){}},querySelector(s){return s==='.sheet'?sheet:s==='#guideBody'?body:body.querySelector(s)},addEventListener(k,f){listeners[k]=f},remove(){this.removed=true},listeners};
  return modal;
 }});
 vm.runInContext(html.slice(begin,end),ctx);
 const get=id=>body.querySelector('#'+id),open=()=>vm.runInContext('openGuide()',ctx);
 const initial=()=>assert.match(body.innerHTML,/第 1 \/ 8 步/);
 open();initial();
 assert.match(body.innerHTML,preview?/本机预览 · 不联网、不入库/:/Cloudflare 隔离测试/);
 assert.equal(document.activeElement,get('guideClose'));
 assert.equal(get('guidePrev').disabled,true);
 open();assert.equal(actions.length,1);
 get('guideNext').onclick();assert.match(body.innerHTML,/第 2 \/ 8 步/);
 get('guidePrev').onclick();initial();
 body.querySelectorAll('[data-guide-step]')[4].onclick();assert.match(body.innerHTML,/第 5 \/ 8 步/);assert.match(body.innerHTML,/200mL/);
 get('guideGo').onclick();assert.equal(modal.removed,true);assert.deepEqual(seenViews,['recipe']);assert.equal(document.activeElement,opener);
 open();body.querySelectorAll('[data-guide-step]')[7].onclick();assert.match(body.innerHTML,/完成<\/button>/);get('guideNext').onclick();assert.equal(modal.removed,true);
 open();modal.listeners.keydown({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(modal.removed,true);
 open();get('guideClose').onclick();assert.equal(modal.removed,true);
 assert.equal(writes,0);
}
makeTest(true);makeTest(false);
console.log('PASS: guide entry, all eight labels, preview/test context, keyboard close, duplicate-open guard, next/previous/direct navigation, page action, completion and no persistence or network');

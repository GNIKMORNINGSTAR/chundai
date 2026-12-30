import {localVault} from './offline.mjs';
const $=id=>document.getElementById(id),status=s=>{$('status').textContent=s};
const node=(tag,t,cls)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n};
const btn=(t,f)=>{const n=node('button',t);n.type='button';n.addEventListener('click',f);return n};
let session=null,cart=new Map(),busy=false;
const money=c=>'¥'+(Number(c)/100).toFixed(2);
async function api(path,body){const r=await fetch(path,{method:body===undefined?'GET':'POST',cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(10000),...(body===undefined?{}:{headers:{'content-type':'application/json'},body:JSON.stringify(body)})});let j={};try{j=await r.json()}catch{};if(!r.ok){let e=Error(j.error||'云端未确认');e.status=r.status;throw e}return j}
async function locked(id,fn){if(!navigator.locks)throw Error('当前浏览器不支持安全多标签本机写入，请用新版 Chrome 或 Edge');return navigator.locks.request('chundai-virtual-rbac:'+id,{mode:'exclusive'},fn)}
const key=id=>'chundai.secure.virtual.encrypted.'+id;
async function openState(s){const r=localStorage.getItem(key(s.id));if(!r)throw Error('本机账不存在');return s.vault.open(r)}
async function writeState(s,state){const r=await s.vault.seal(state);localStorage.setItem(key(s.id),r)}
function clear(message){session=null;cart.clear();$('device').value='';$('pass').value='';$('gate').hidden=false;$('panel').hidden=true;for(const id of ['menu','cart','pending'])$(id).replaceChildren();status(message)}
function render(state){if(!session)return;$('gate').hidden=true;$('panel').hidden=false;$('menu').replaceChildren(...state.products.map(p=>{const c=node('div',null,'card');c.append(node('strong',p.name),node('p',money(p.priceCents)+(p.available?'':' · 缺货')));const add=btn('加入订单',()=>{const x=cart.get(p.id)||{productId:p.id,qty:0,expectedPriceCents:p.priceCents,name:p.name};if(x.qty<100)x.qty++;cart.set(p.id,x);paintCart()});add.disabled=!p.available;c.append(add);return c}));$('pending').replaceChildren(...state.queue.map(o=>node('div',o.id+' · '+o.items.map(x=>x.productId+' × '+x.qty).join('，')+' · 等待云端确认','row')));if(!state.queue.length)$('pending').append(node('p','无待传订单'));paintCart()}
function paintCart(){$('cart').replaceChildren(...[...cart.values()].map(x=>{const r=node('div',null,'bar row');r.append(node('span',x.name+' × '+x.qty+' · 预计 '+money(x.qty*x.expectedPriceCents)),btn('−',()=>{if(--x.qty<1)cart.delete(x.productId);paintCart()}));return r}));$('submit').disabled=cart.size===0||busy}
async function run(f){if(busy)return;busy=true;paintCart();try{await f()}catch(e){status(e.message||'操作失败，待传记录保留')}finally{busy=false;paintCart()}}
async function flush(s){
 let confirmed=0;
 await locked(s.id,async()=>{
  let state=await openState(s);
  try{
   const who=await api('/api/me');if(who.role!=='staff'||who.deviceId!==s.id)throw Object.assign(Error('需要用本设备重新登录'),{status:401});
   while(state.queue.length){const first=state.queue[0];const res=await api('/api/order',first);if(!res.confirmed||res.order?.id!==first.id)throw Error('回执不匹配');state.queue.shift();await writeState(s,state);confirmed++}
   const menu=await api('/api/menu');state.products=menu.products;await writeState(s,state);render(state);status('已连接云端 · 本次确认 '+confirmed+' 单 · 待传 0 单');
  }catch(e){render(state);status((e.status===401||e.status===403?'授权已失效或撤销，请重新登录，原待传已加密保留：':'尚未全部确认，原待传已加密保留：')+e.message)}
 });
}
$('login').addEventListener('submit',e=>{e.preventDefault();run(async()=>{
 let id=$('device').value.trim(),pass=$('pass').value;$('pass').value='';if(!/^[a-f0-9-]{36}$/i.test(id))throw Error('设备编号格式错误');
 let online=false;
 try{const who=await api('/api/login',{role:'staff',deviceId:id,password:pass});online=who.role==='staff'&&who.deviceId===id;if(!online)throw Error('设备身份不匹配')}
 catch(e){if(e.status&&e.status!==503)throw e}
 const s=await locked(id,async()=>{
  const existing=localStorage.getItem(key(id));if(!existing&&!online)throw Error('首次启用必须连接云端');
  const salt=existing?JSON.parse(existing).salt:undefined;const vault=await localVault(id,pass,salt);const s={id,vault};
  let state=existing?await vault.open(existing):{deviceId:id,products:[],queue:[]};
  if(online){try{state.products=(await api('/api/menu')).products}catch(e){if(!existing)throw e}}
  await writeState(s,state);session=s;render(state);return s
 });
 if(online)await flush(s);else status('离线解锁成功 · 仅可保存待确认订单');
 })});
$('submit').addEventListener('click',()=>run(async()=>{
 if(!session||!cart.size)return;const s=session;const items=[...cart.values()].map(({productId,qty,expectedPriceCents})=>({productId,qty,expectedPriceCents}));
 await locked(s.id,async()=>{const state=await openState(s);if(state.queue.length>=100)throw Error('待传订单达到上限，请先同步');state.queue.push({id:crypto.randomUUID(),items});await writeState(s,state);cart.clear();render(state);status('已加密保存待确认订单')});await flush(s);
 }));
$('sync').addEventListener('click',()=>run(async()=>{if(session)await flush(session)}));$('lock').addEventListener('click',()=>run(async()=>{try{await api('/api/logout',{});clear('已退出，服务端会话已注销；本机密文待传保留')}catch{clear('本机已锁定，密文待传保留；网络不可用，服务端会话将在有效期内到期')}}));
$('export').addEventListener('click',()=>{if(!session||busy)return;const raw=localStorage.getItem(key(session.id));if(!raw)return;const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=node('a');a.href=url;a.download='春岱-虚拟设备待传-密文.enc.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)});
window.addEventListener('online',()=>run(async()=>{if(session)await flush(session)}));
window.addEventListener('pagehide',()=>clear('已锁定'));
if('serviceWorker' in navigator)navigator.serviceWorker.register('/pos/sw.js',{scope:'/pos/'}).catch(()=>status('离线页面尚未准备，需联网后重开'));

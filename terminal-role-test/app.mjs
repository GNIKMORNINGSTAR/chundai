import {ADMIN,TERMS,newAdminCode,renewAdminCode,decodeCode,encodeCode,openAdmin,openStaff,vault,verifyCached,statusFor} from './core.mjs?v=role-entry3';
const $=id=>document.getElementById(id),ownerSetup=document.body.dataset.ownerSetup==='true',status=s=>{$('status').textContent=s};
const node=(tag,t,c)=>{const n=document.createElement(tag);if(t!=null)n.textContent=String(t);if(c)n.className=c;return n};
const btn=(t,f)=>{const b=node('button',t);b.type='button';b.addEventListener('click',f);return b};
const money=c=>'¥'+(Number(c)/100).toFixed(2);
const sorted=x=>JSON.stringify(x,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
let active=null,busy=false,setupCode='',staffCode='',cart=new Map();
function clear(){active=null;setupCode='';staffCode='';cart.clear();$('code').value='';if(ownerSetup){$('adminPat').value='';$('previousCode').value=''}$('staffPat').value='';$('admin').hidden=true;$('staff').hidden=true;$('gate').hidden=false;if(ownerSetup){$('setupHint').hidden=true;$('copySetup').disabled=true;$('useSetup').disabled=true}$('issued').hidden=true;for(const id of ['metrics','devices','products','orders','sharedOrders','reviews','audit','staffMetrics','menu','cart','staffOrders'])$(id).replaceChildren();$('alerts').textContent='';status('已锁定，终端码未保存在网页')}
async function run(f){if(busy)return;busy=true;try{await f()}catch(e){status(e?.message||'操作未确认，保留原记录重试')}finally{busy=false;paintCart()}}
const copy=async value=>{if(!value)throw Error('尚无终端码');await navigator.clipboard.writeText(value);status('已复制，请仅安全保存或交给对应设备，勿发送到聊天')};
if(ownerSetup){
$('makeCode').onclick=()=>run(async()=>{const pat=$('adminPat').value.trim(),old=$('previousCode').value.trim();if(ownerSetup){$('adminPat').value='';$('previousCode').value=''}setupCode=old?renewAdminCode(old,pat):newAdminCode(pat);$('setupHint').hidden=false;$('copySetup').disabled=false;$('useSetup').disabled=false;status('管理员码已生成，尚未写入仓库；请先复制安全保存')});
$('copySetup').onclick=()=>run(async()=>{await copy(setupCode);const code=decodeCode(setupCode);setupCode='';$('copySetup').disabled=true;$('useSetup').disabled=true;$('setupHint').hidden=true;await enter(code)});$('useSetup').onclick=()=>{$('code').value=setupCode;status('请确认已安全保存管理员码，再点击登录')};

}
$('copyAdmin').onclick=()=>run(async()=>{if(active?.role!=='admin')throw Error('请先登录管理员');await copy(encodeCode(active.code))});
$('copyStaff').onclick=()=>run(()=>copy(staffCode));$('clearStaff').onclick=()=>{staffCode='';$('issued').hidden=true;status('已清除终端码显示')};

const cardMetric=(l,v)=>{const n=node('div',null,'tile metric');n.append(node('span',l),node('strong',v));return n};
async function paintAdmin(){const d=await active.api.view();$('metrics').replaceChildren(cardMetric('中央营业额',money(d.amountCents)),cardMetric('确认订单',d.orders.length),cardMetric('营业设备',d.devices.filter(x=>x.active).length),cardMetric('账务版本',d.rev));
 $('devices').replaceChildren(...d.devices.map(x=>{const n=node('div',null,'card');n.append(node('h3',x.label),node('p','全店共用授权'),node('p',x.active?'允许管理员入账':'已停用入账'));if(x.active)n.append(btn('停用普通码',()=>{if(confirm('停用普通码将影响全店所有普通终端。确定？仍需在 GitHub 撤销 PAT。'))run(async()=>{await active.api.revoke(x.id);await paintAdmin();status('设备已停用，记得在 GitHub 撤销该设备 PAT')})}));return n}));
 $('products').replaceChildren(...d.products.map(p=>{const c=node('div',null,'card');c.append(node('strong',p.name),node('p',money(p.priceCents)+' · 结存 '+p.stock));const name=node('input'),price=node('input'),delta=node('input'),reason=node('input');name.value=p.name;price.type='number';price.step='0.01';price.min='0';price.value=(p.priceCents/100).toFixed(2);delta.type='number';delta.value='0';reason.placeholder='调整原因';for(const [l,input] of [['名称',name],['价格（元）',price],['库存增减',delta],['原因',reason]]){const x=node('label',l);x.append(input);c.append(x)}c.append(btn('保存设置',()=>run(async()=>{await active.api.adjust({id:p.id,name:name.value,priceCents:Math.round(Number(price.value)*100),delta:Number(delta.value),reason:reason.value});await paintAdmin();status('管理员已更新中央账；汇总设备时发布菜单')})));return c}));
 $('orders').replaceChildren(...d.orders.slice().reverse().map(o=>node('div',money(o.amountCents)+' · '+o.items.map(x=>x.name+' × '+x.qty).join('、')+' · '+o.confirmedAt+' · '+o.id,'row')));
 $('reviews').replaceChildren(...d.receipts.filter(x=>x.status==='review').map(r=>node('div',r.id+' · '+r.reason,'row')));
 $('audit').replaceChildren(...d.audit.slice(-50).reverse().map(a=>node('div',a.at+' · '+a.event+' · '+JSON.stringify(a.details),'row')));
 const sv=await active.api.sharedView();$('sharedOrders').replaceChildren(...sv.orders.filter(o=>o.status==='waiting').map(o=>node('div',o.label+' · '+o.items.map(i=>i.productId+' × '+i.qty).join('、')+' · '+o.id,'row')));return d;
}
$('reloadAdmin').onclick=()=>run(async()=>{await paintAdmin();status('中央虚拟账已刷新')});
$('verifyShared').onclick=()=>{if(!staffCode||busy)return;if(!confirm('将用普通码创建两笔虚拟美式订单并验证汇总与库存，不涉及真实账，是否开始？'))return;
 run(async()=>{const [a,b]=await Promise.all([openStaff(staffCode),openStaff(staffCode)]),before=await active.api.view(),initial=await a.read();
 const p=initial.catalog.products.find(x=>x.id==='virtual-americano');if(!p||p.stock<2)throw Error('虚拟库存不足，无法执行双端验收');
 const make=()=>({id:crypto.randomUUID(),createdAt:new Date().toISOString(),items:[{productId:p.id,qty:1,expectedPriceCents:p.priceCents}]});const i=make(),j=make();
 await Promise.all([a.put(i),b.put(j)]);const [av,bv]=await Promise.all([a.read(),b.read()]);
 if(![av,bv].every(v=>v.orders.some(o=>o.id===i.id)&&v.orders.some(o=>o.id===j.id)&&v.catalog.products.find(x=>x.id===p.id)?.stock===p.stock-2))throw Error('共享账或库存未通过验收');
 const pre=await active.api.view();if(pre.orders.length!==before.orders.length)throw Error('未汇总中央账意外变化');
 await active.api.sync();const after=await active.api.view();await active.api.sync();const again=await active.api.view();
 if(after.orders.length!==before.orders.length+2||again.orders.length!==after.orders.length||after.amountCents!==before.amountCents+2*p.priceCents)throw Error('中央入账或幂等性未通过验收');
 await paintAdmin();status('双端虚拟验收通过：两边各录1笔、均看到2笔，共享库存减2，中央汇总+2、重复汇总不增加。');
 })};
$('issue').onsubmit=e=>{e.preventDefault();run(async()=>{const pat=$('staffPat').value.trim();$('staffPat').value='';staffCode=await active.api.issueShop(pat);$('issued').hidden=false;await paintAdmin();status('全店普通码已生成，请复制给所有可信营业设备')})};
$('syncAll').onclick=()=>run(async()=>{const r=await active.api.sync();await paintAdmin();$('alerts').textContent=r.alerts.join('；');status('共享账已核验；确认 '+r.accepted+' 笔、待复核 '+r.rejected+' 笔')});
function download(raw,name){const u=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=node('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
$('backup').onclick=()=>run(async()=>download(await active.api.backup(),'春岱-中央虚拟账-密文.enc.json'));
$('lockA').onclick=()=>{if(!busy)clear()};$('lockS').onclick=()=>{if(!busy)clear()};
const locKey=id=>'chundai.shared.role.virtual.enc.'+id;
const lock=async(id,fn)=>{if(!navigator.locks)throw Error('当前浏览器不支持安全本机多标签写入，建议使用新版 Edge / Chrome');return navigator.locks.request('chundai-shared-terminal-'+id,{mode:'exclusive'},fn)};
async function loadLocal(s){const r=localStorage.getItem(locKey(s.code.deviceId));return r?await s.cache.open(r):null}
async function saveLocal(s,d){localStorage.setItem(locKey(s.code.deviceId),await s.cache.seal(d))}
function mergeView(old,next){if(!old)return next;if(next.catalog.rev<old.catalog.rev)throw Error('设备云端签名版本回退，请管理员核对');const got=new Map(next.orders.map(o=>[o.deviceId+'/'+o.id,o.orderHash]));for(const o of old.orders)if(!got.has(o.deviceId+'/'+o.id)||got.get(o.deviceId+'/'+o.id)!==o.orderHash)throw Error('设备云端原有订单被更改或缺失，本机原账保留');return next}
async function paintStaff(d){const usable=d.view.orders.filter(o=>o.status!=='review');$('staffMetrics').replaceChildren(cardMetric('共享销售流水',d.view.orders.length),cardMetric('共享已上传金额',money(usable.reduce((s,o)=>s+o.items.reduce((a,i)=>a+i.qty*i.expectedPriceCents,0),0))),cardMetric('待中央确认',d.view.orders.filter(o=>o.status==='waiting').length));$('menu').replaceChildren(...d.view.catalog.products.map(p=>{const c=node('div',null,'card');c.append(node('strong',p.name),node('p',money(p.priceCents)+' · 共享可售 '+p.stock+(p.available?'':' · 缺货')));const b=btn('加入购物车',()=>{const x=cart.get(p.id)||{productId:p.id,name:p.name,qty:0,expectedPriceCents:p.priceCents};if(x.qty<100)x.qty++;cart.set(p.id,x);paintCart()});b.disabled=!p.available||!d.view.ack.active;c.append(b);return c}));
 const refs=new Map(d.view.ack.receipts.map(r=>[r.deviceId+'/'+r.id,r]));$('staffOrders').replaceChildren(...d.queue.map(o=>node('div',o.id+' · 本机待上传','row')),...await Promise.all(d.view.orders.slice().reverse().map(async o=>{const r=refs.get(o.deviceId+'/'+o.id),st=await statusFor(o,d.view),summary=o.items.map(x=>(d.view.catalog.products.find(p=>p.id===x.productId)?.name||x.productId)+' × '+x.qty).join('、')+' · '+money(o.items.reduce((a,x)=>a+x.qty*x.expectedPriceCents,0));return node('div',o.label+' · '+summary+' · '+o.id+' · '+(st==='confirmed'?'中央已确认':st==='review'?'待复核：'+r.reason:st==='mismatch'?'订单与中央回执不匹配，请管理员核对':'已在共享营业库，待管理员确认'),'row')})));
 if(!d.queue.length&&!d.view.orders.length)$('staffOrders').append(node('p','暂无本机订单'));paintCart();
}
function paintCart(){if(!active||active.role!=='staff')return;$('cart').replaceChildren(...[...cart.values()].map(x=>{const n=node('div',null,'bar row');n.append(node('span',x.name+' × '+x.qty+' · 预计 '+money(x.qty*x.expectedPriceCents)),btn('−',()=>{if(--x.qty<1)cart.delete(x.productId);paintCart()}));return n}));$('submit').disabled=busy||cart.size===0}
async function flush(s){await lock(s.code.deviceId,async()=>{const d=await loadLocal(s);if(!d)throw Error('本机虚拟账不存在');try{const api=await openStaff(s.code);d.view=mergeView(d.view,api.initial);await saveLocal(s,d);
 while(d.queue.length){const o=d.queue[0],next=await api.put(o);d.view=mergeView(d.view,next);d.queue.shift();await saveLocal(s,d)}
 d.view=mergeView(d.view,await api.read());await saveLocal(s,d);s.api=api;await paintStaff(d);status('所有设备共享数据已刷新，中央确认须由管理员汇总；待上传 '+d.queue.length+' 笔');
 }catch(e){await paintStaff(d);status('未完成上传，原密文待传保留：'+e.message)}
})}
$('syncStaff').onclick=()=>run(()=>flush(active));$('submit').onclick=()=>run(async()=>{const s=active;if(!cart.size)return;await lock(s.code.deviceId,async()=>{const d=await loadLocal(s);if(d.queue.length>=100)throw Error('待传上限，请先同步');if(d.view.ack.active!==true)throw Error('已被停用');const items=[...cart.values()].map(({productId,qty,expectedPriceCents})=>({productId,qty,expectedPriceCents}));d.queue.push({id:crypto.randomUUID(),createdAt:new Date().toISOString(),items});await saveLocal(s,d);cart.clear();await paintStaff(d);status('已加密保存本机待上传订单')});await flush(s)});
$('exportLocal').onclick=()=>run(async()=>{const r=localStorage.getItem(locKey(active.code.deviceId));if(r)download(r,'春岱-本机虚拟待传-密文.enc.json')});
async function enter(code){
 $('code').value='';setupCode='';if(ownerSetup){$('copySetup').disabled=true;$('useSetup').disabled=true;$('setupHint').hidden=true}
 if(code.role==='admin'){const api=await openAdmin(code,{init:ownerSetup});active={role:'admin',api,code};$('gate').hidden=true;$('admin').hidden=false;await paintAdmin();status('管理员身份及中央账密钥已验证');return}
 const s={role:'staff',code,api:null,cache:await vault(code.key,'local:'+code.deviceId)};let online=false;
 await lock(code.deviceId,async()=>{let local=await loadLocal(s);try{const api=await openStaff(code);s.api=api;online=true;local={queue:local?.queue||[],view:mergeView(local?.view,api.initial)}}catch(e){if(!local||!(e instanceof TypeError||e.name==='AbortError'||e.name==='TimeoutError'))throw e;local.view=await verifyCached(code,local.view)}await saveLocal(s,local);active=s;$('gate').hidden=true;$('staff').hidden=false;await paintStaff(local)});
 if(online)await flush(s);else status('离线解锁：可记本机虚拟待传，不代表中央已确认')
}
$('login').onsubmit=e=>{e.preventDefault();run(()=>enter(decodeCode($('code').value.trim())))};
setInterval(()=>{if(active?.role==='staff'&&!busy&&navigator.onLine&&document.visibilityState==='visible')run(()=>flush(active))},15000);
window.addEventListener('online',()=>{if(active?.role==='staff')run(()=>flush(active))});window.addEventListener('pagehide',clear);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>status('离线页面未缓存，需要联网访问'));

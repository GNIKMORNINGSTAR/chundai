// Pure GitHub isolated terminal pilot. Only virtual data. No embedded passwords.
export const OWNER='GNIKMORNINGSTAR',ADMIN=OWNER+'/chundai-admin-pilot',TERMS=[OWNER+'/chundai-term-pilot-a',OWNER+'/chundai-term-pilot-b'];
const SERVER='https://api.github.com',PATH='pilot/virtual-role.enc.json',BRANCH='main';
const E=new TextEncoder(),D=new TextDecoder('utf-8',{fatal:true}),plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
export const rand=()=>crypto.getRandomValues(new Uint8Array(32));
export const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));
const std64=s=>b64(E.encode(s)).replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-b64(E.encode(s)).length%4)%4);
const from64=s=>D.decode(Uint8Array.from(atob(s.replace(/\s/g,'')),x=>x.charCodeAt(0)));
const canonical=v=>JSON.stringify(v,(_k,x)=>plain(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const hash=async x=>b64(new Uint8Array(await crypto.subtle.digest('SHA-256',E.encode(canonical(x)))));
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const tokenOK=s=>typeof s==='string'&&/^github_pat_[A-Za-z0-9_]{40,450}$/.test(s);
const eqRepo=(a,b)=>String(a).toLowerCase()===String(b).toLowerCase();
const validRepo=r=>eqRepo(r,ADMIN)||TERMS.some(x=>eqRepo(x,r));
function codeShape(c){need(plain(c)&&c.v===1&&['admin','staff'].includes(c.role)&&tokenOK(c.token)&&typeof c.key==='string'&&unb64(c.key).length===32,'终端码无效');if(c.role==='admin')need(c.repo===ADMIN,'管理员仓库不匹配');else need(TERMS.includes(c.repo)&&uuid(c.deviceId)&&plain(c.publicKey)&&c.publicKey.kty==='EC'&&c.publicKey.crv==='P-256'&&!c.publicKey.d,'营业设备终端码无效');return c}
export function encodeCode(c){return 'CDT1.'+b64(E.encode(JSON.stringify(codeShape(c))))}
export function decodeCode(s){need(typeof s==='string'&&s.startsWith('CDT1.')&&s.length<5000,'请输入有效终端码');return codeShape(JSON.parse(D.decode(unb64(s.slice(5).trim()))))}
export function newAdminCode(token){return encodeCode({v:1,role:'admin',repo:ADMIN,key:b64(rand()),token:token.trim()})}
export async function vault(key,context){
 const raw=unb64(key);need(raw.length===32,'加密密钥不正确');
 const k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);const aad=E.encode('chundai-terminal-virtual-v1:'+context);
 return {async seal(doc){const data=E.encode(JSON.stringify(doc));need(data.length<=400000,'虚拟账已到容量上限，停止写入');const iv=crypto.getRandomValues(new Uint8Array(12));const c=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},k,data);return JSON.stringify({v:1,alg:'A256GCM',iv:b64(iv),ct:b64(new Uint8Array(c))})},async open(raw){const x=JSON.parse(raw);need(x.v===1&&x.alg==='A256GCM'&&typeof x.ct==='string'&&x.ct.length<600000,'密文格式错误');const iv=unb64(x.iv);need(iv.length===12,'密文格式错误');return JSON.parse(D.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},k,unb64(x.ct))))}};
}
export function api(token,fetcher=fetch){
 need(tokenOK(token),'只接受专用细粒度 GitHub 授权码');
 async function req(repo,suffix='',opt={}){need(validRepo(repo),'拒绝非试用仓库');const res=await fetcher(SERVER+'/repos/'+repo+suffix,{...opt,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,...(opt.body?{'Content-Type':'application/json'}:{})},cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(12000)});let j={};try{j=await res.json()}catch{}return {status:res.status,ok:res.ok,j}}
 async function access(repo){const r=await req(repo);if(!r.ok){let e=Error('仓库访问失败（'+r.status+'）');e.status=r.status;throw e}need(r.j.private===true&&eqRepo(r.j.full_name,repo),'拒绝非指定私有仓库');return true}
 async function denied(repo){const r=await req(repo);return r.status===404||r.status===403&&/resource not accessible by personal access token/i.test(r.j.message||'')}
 async function store(repo,key){await access(repo);const v=await vault(key,repo+'/'+PATH);return {async read(){const r=await req(repo,'/contents/'+PATH+'?ref='+BRANCH);if(r.status===404)return null;need(r.ok&&r.j.encoding==='base64'&&r.j.size<650000&&typeof r.j.sha==='string','读取失败或文件过大');return {sha:r.j.sha,doc:await v.open(from64(r.j.content)),raw:from64(r.j.content)}},async write(doc,sha){const content=std64(await v.seal(doc));const r=await req(repo,'/contents/'+PATH,{method:'PUT',body:JSON.stringify({message:sha?'Sync encrypted virtual terminal operations':'Initialize isolated virtual terminal ledger',content,branch:BRANCH,...(sha?{sha}:{})})});if(r.status===409||(!sha&&r.status===422))return false;need(r.ok,'云端写入未确认；请保留原订单重试');return true}}}
 return {access,denied,store};
}
async function makePair(){const p=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);return {privateKey:await crypto.subtle.exportKey('jwk',p.privateKey),publicKey:await crypto.subtle.exportKey('jwk',p.publicKey)}}
async function signed(value,jwk){const k=await crypto.subtle.importKey('jwk',jwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);return {value,signature:b64(new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k,E.encode(canonical(value))))) }}
async function verify(s,jwk){need(plain(s)&&plain(s.value)&&typeof s.signature==='string','签名格式无效');const k=await crypto.subtle.importKey('jwk',jwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);need(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},k,unb64(s.signature),E.encode(canonical(s.value))),'管理员签名核验失败');return s.value}
const productOK=p=>plain(p)&&typeof p.id==='string'&&typeof p.name==='string'&&p.name.length<=80&&int(p.priceCents,0,1000000)&&int(p.stock,0,100000);
const orderOK=o=>plain(o)&&Object.keys(o).every(x=>['id','createdAt','items'].includes(x))&&uuid(o.id)&&typeof o.createdAt==='string'&&o.createdAt.length<=40&&Array.isArray(o.items)&&o.items.length>0&&o.items.length<=30&&new Set(o.items.map(x=>x.productId)).size===o.items.length&&o.items.every(i=>plain(i)&&Object.keys(i).every(x=>['productId','qty','expectedPriceCents'].includes(x))&&typeof i.productId==='string'&&int(i.qty,1,100)&&int(i.expectedPriceCents,0,1000000));
function central(d){need(d?.schema==='terminal-central-virtual-v1'&&int(d.rev,1,100000000)&&Array.isArray(d.devices)&&Array.isArray(d.receipts)&&Array.isArray(d.orders)&&Array.isArray(d.audit)&&Array.isArray(d.products)&&d.products.every(productOK)&&plain(d.signing?.privateKey)&&plain(d.signing?.publicKey),'中央试用账格式异常');return d}
function terminal(d,id){need(d?.schema==='terminal-device-virtual-v1'&&d.deviceId===id&&Array.isArray(d.orders)&&d.orders.length<=500&&d.orders.every(orderOK)&&new Set(d.orders.map(o=>o.id)).size===d.orders.length&&plain(d.catalog)&&plain(d.ack),'营业设备账格式异常');return d}
async function transact(store,validate,action){for(let i=0;i<7;i++){const x=await store.read();need(x,'虚拟账未初始化');const doc=validate(structuredClone(x.doc)),result=await action(doc);if(result?.noWrite)return result.value;if(await store.write(doc,x.sha))return result?.value}throw Error('云端并发冲突，保留原记录重试')}
const audit=(d,event,details)=>d.audit.push({at:new Date().toISOString(),event,details});
const menu=d=>d.products.map(p=>({id:p.id,name:p.name,priceCents:p.priceCents,available:p.stock>0}));
async function signedViews(d,dev){return {catalog:await signed({deviceId:dev.id,rev:d.rev,products:menu(d)},d.signing.privateKey),ack:await signed({deviceId:dev.id,rev:d.rev,active:dev.active,receipts:d.receipts.filter(x=>x.deviceId===dev.id).map(({id,status,amountCents,reason,orderHash})=>({id,status,amountCents,reason,orderHash}))},d.signing.privateKey)}}
export async function openAdmin(c,{fetcher=fetch,init=false}={}){
 c=typeof c==='string'?decodeCode(c):codeShape(c);need(c.role==='admin','需要管理员终端码');
 const gh=api(c.token,fetcher),s=await gh.store(ADMIN,c.key);let existing=await s.read();
 if(!existing){need(init,'管理员账尚未初始化，请明确初始化虚拟账');const d={schema:'terminal-central-virtual-v1',rev:1,signing:await makePair(),devices:[],orders:[],receipts:[],audit:[],products:[{id:'virtual-americano',name:'虚拟美式',priceCents:1800,stock:20},{id:'virtual-latte',name:'虚拟拿铁',priceCents:2800,stock:20},{id:'virtual-tea',name:'虚拟茶饮',priceCents:1600,stock:15}]};await s.write(d,null);existing=await s.read();need(existing,'初始化未确认')}
 central(existing.doc);
 async function read(){return central((await s.read()).doc)}
 async function safeView(){const d=await read();return {rev:d.rev,products:d.products,devices:d.devices.map(({key,...v})=>v),orders:d.orders,receipts:d.receipts,audit:d.audit,amountCents:d.orders.reduce((a,b)=>a+b.amountCents,0)}}
 async function checkStaff(repo,token){const t=api(token,fetcher);await t.access(repo);need(await t.denied(ADMIN),'营业授权码能够访问管理员仓库，禁止签发！');for(const other of TERMS.filter(x=>x!==repo))need(await t.denied(other),'营业授权码可访问其他设备，禁止签发！');return t}
 async function issue({repo,label,staffToken}){
  need(TERMS.includes(repo)&&typeof label==='string'&&label.trim().length>0&&label.trim().length<=60,'设备信息无效');await checkStaff(repo,staffToken);await gh.access(repo);
  const current=await read();let dev=current.devices.find(x=>x.repo===repo);
  if(!dev){const id=crypto.randomUUID(),key=b64(rand());await transact(s,central,d=>{need(!d.devices.some(x=>x.repo===repo),'设备已并发创建，请重试');d.devices.push({id,repo,label:label.trim(),key,active:true,issuedAt:new Date().toISOString()});d.rev++;audit(d,'issue_device',{id,repo});return {value:id}});dev=(await read()).devices.find(x=>x.repo===repo)}
  need(dev.active,'设备已停用，请先由管理员重新签发流程');
  const latest=await read(),v=await signedViews(latest,dev),t=await gh.store(repo,dev.key);let file=await t.read();
  if(!file){await t.write({schema:'terminal-device-virtual-v1',deviceId:dev.id,orders:[],...v},null);file=await t.read()}
  need(file,'设备账初始化未确认');terminal(file.doc,dev.id);await verify(file.doc.catalog,latest.signing.publicKey);await verify(file.doc.ack,latest.signing.publicKey);
  // No staff token or code is stored in the admin data; the device secret is returned only to the owner.
  return encodeCode({v:1,role:'staff',repo,deviceId:dev.id,key:dev.key,token:staffToken,publicKey:latest.signing.publicKey})
 }
 async function publish(repo){const before=await read(),dev=before.devices.find(x=>x.repo===repo);need(dev,'设备不存在');const t=await gh.store(repo,dev.key);
  await transact(t,d=>terminal(d,dev.id),async d=>{const latest=await read(),updated=latest.devices.find(x=>x.id===dev.id);need(updated,'设备不存在');const v=await signedViews(latest,updated);d.catalog=v.catalog;d.ack=v.ack;return {}});
 }
 async function sync(repo){const before=await read(),dev=before.devices.find(x=>x.repo===repo);need(dev?.active,'设备不存在或已停用');const t=await gh.store(repo,dev.key);const file=await t.read();need(file,'设备账不存在');const source=terminal(file.doc,dev.id);
  const result=await transact(s,central,async d=>{
   const cur=d.devices.find(x=>x.id===dev.id);need(cur?.active,'设备已停用，不接收新增流水');let accepted=0,rejected=0,changed=false;const alerts=[];
   const previous=d.receipts.filter(x=>x.deviceId===dev.id),sourceIds=new Set(source.orders.map(o=>o.id));
   for(const x of previous)if(!sourceIds.has(x.id))alerts.push('设备源记录已移除：'+x.id);
   for(const o of source.orders){const orderHash=await hash(o),prior=d.receipts.find(x=>x.deviceId===dev.id&&x.id===o.id);
    if(prior){if(prior.orderHash!==orderHash)alerts.push('设备源记录被修改：'+o.id);continue}
    const items=[];let reason='';for(const x of o.items){const p=d.products.find(p=>p.id===x.productId);if(!p){reason='商品不存在';break}if(p.priceCents!==x.expectedPriceCents){reason='管理员价格不同';break}if(p.stock<x.qty){reason='中央库存不足';break}items.push({productId:p.id,name:p.name,qty:x.qty,priceCents:p.priceCents})}
    if(reason){d.receipts.push({deviceId:dev.id,id:o.id,orderHash,status:'review',reason,amountCents:null});audit(d,'order_review',{deviceId:dev.id,id:o.id,reason});rejected++;changed=true;continue}
    const amountCents=items.reduce((sum,x)=>sum+x.qty*x.priceCents,0);for(const x of items)d.products.find(p=>p.id===x.productId).stock-=x.qty;
    d.orders.push({deviceId:dev.id,id:o.id,confirmedAt:new Date().toISOString(),items,amountCents,orderHash});d.receipts.push({deviceId:dev.id,id:o.id,orderHash,status:'confirmed',amountCents,reason:null});audit(d,'confirm_sale',{deviceId:dev.id,id:o.id,amountCents});accepted++;changed=true;
   }
   if(!changed)return {noWrite:true,value:{accepted,rejected,alerts}};
   d.rev++;return {value:{accepted,rejected,alerts}}
  });
  // Re-read central ledger before emitting authenticated device receipts. If publishing fails, prior central records persist.
  await publish(repo);return result;
 }
 async function revoke(repo){await transact(s,central,d=>{const dev=d.devices.find(x=>x.repo===repo);need(dev,'设备不存在');if(!dev.active)return {noWrite:true,value:true};dev.active=false;d.rev++;audit(d,'block_device',{id:dev.id,repo});return {value:true}});await publish(repo)}
 async function adjust({id,name,priceCents,delta,reason}){need(typeof name==='string'&&name.trim().length>0&&name.trim().length<=80&&int(priceCents,0,1000000)&&int(delta,-10000,10000)&&typeof reason==='string'&&reason.trim().length>0&&reason.length<=120,'商品设置不正确');return transact(s,central,d=>{const p=d.products.find(x=>x.id===id);need(p&&int(p.stock+delta,0,100000),'库存调整不合法');const from=structuredClone(p);p.name=name.trim();p.priceCents=priceCents;p.stock+=delta;audit(d,'adjust_product',{from,to:structuredClone(p),reason:reason.trim()});d.rev++;return {value:true}})}
 return {view:safeView,issue,sync,publish,revoke,adjust,backup:async()=>{const r=await s.read();central(r.doc);return r.raw}};
}
export async function openStaff(c,{fetcher=fetch}={}){
 c=typeof c==='string'?decodeCode(c):codeShape(c);need(c.role==='staff','需要营业终端码');
 const gh=api(c.token,fetcher);need(await gh.denied(ADMIN),'该营业授权范围过大，拒绝打开');for(const repo of TERMS.filter(x=>x!==c.repo))need(await gh.denied(repo),'该营业授权范围过大，拒绝打开');const s=await gh.store(c.repo,c.key);
 async function check(d){terminal(d,c.deviceId);const catalog=await verify(d.catalog,c.publicKey),ack=await verify(d.ack,c.publicKey);need(catalog.deviceId===c.deviceId&&ack.deviceId===c.deviceId&&catalog.rev===ack.rev&&Array.isArray(catalog.products)&&Array.isArray(ack.receipts),'签名与设备不匹配');return {catalog,ack,orders:d.orders,signedCatalog:d.catalog,signedAck:d.ack}}
 async function read(){const r=await s.read();need(r,'设备未初始化');return check(r.doc)}
 const initial=await read();need(initial.ack.active===true,'设备已被管理员停用');
 async function put(o){need(orderOK(o),'订单格式无效');const orderHash=await hash(o);
  await transact(s,d=>terminal(d,c.deviceId),async d=>{const x=await check(d);need(x.ack.active===true,'设备已被停用');const prior=d.orders.find(x=>x.id===o.id);
   if(prior){need(await hash(prior)===orderHash,'订单编号内容冲突');return {noWrite:true,value:true}}
   for(const x of o.items){const p=d.catalog.value.products.find(p=>p.id===x.productId);need(p&&p.available&&p.priceCents===x.expectedPriceCents,'菜单已改变，请保留待传由管理员核对')}
   d.orders.push(o);return {value:true}
  });
  const after=await read(),prior=after.orders.find(x=>x.id===o.id);need(prior&&await hash(prior)===orderHash,'设备账写入未确认');return after
 }
 async function verifiedStatus(o,view){return statusFor(o,view)}
 return {read,put,initial,verifiedStatus,deviceId:c.deviceId,key:c.key};
}

export async function verifyCached(c,view){c=typeof c==='string'?decodeCode(c):codeShape(c);need(c.role==='staff','需要营业码');const catalog=await verify(view.signedCatalog,c.publicKey),ack=await verify(view.signedAck,c.publicKey);need(catalog.deviceId===c.deviceId&&ack.deviceId===c.deviceId&&catalog.rev===ack.rev&&ack.active===true&&Array.isArray(view.orders)&&view.orders.every(orderOK),'本机缓存不符合该设备授权');return {catalog,ack,orders:view.orders,signedCatalog:view.signedCatalog,signedAck:view.signedAck}}

export async function statusFor(o,view){const rec=view.ack.receipts.find(x=>x.id===o.id);return rec?(rec.orderHash===await hash(o)?rec.status:'mismatch'):'waiting'}

// Pure GitHub isolated terminal pilot. Only virtual data. No embedded passwords.
export const OWNER='GNIKMORNINGSTAR',ADMIN=OWNER+'/chundai-admin-pilot',OPS=OWNER+'/chundai-term-pilot-a',TERMS=[OPS],UNUSED=OWNER+'/chundai-term-pilot-b';
const SERVER='https://api.github.com',PATH='pilot/shared-role.enc.json',BRANCH='main';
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
const validRepo=r=>eqRepo(r,ADMIN)||eqRepo(r,OPS)||eqRepo(r,UNUSED);
function codeShape(c){need(plain(c)&&[1,2].includes(c.v)&&['admin','staff'].includes(c.role)&&tokenOK(c.token)&&typeof c.key==='string'&&unb64(c.key).length===32,'终端码无效');if(c.role==='admin')need(c.repo===ADMIN,'管理员仓库不匹配');else need(c.v===2&&c.repo===OPS&&uuid(c.deviceId)&&plain(c.publicKey)&&c.publicKey.kty==='EC'&&c.publicKey.crv==='P-256'&&!c.publicKey.d&&plain(c.signPrivate)&&typeof c.signPrivate.d==='string','共享营业设备码无效');return c}
export function encodeCode(c){return 'CDS2.'+b64(E.encode(JSON.stringify(codeShape(c))))}
export function decodeCode(s){need(typeof s==='string'&&/^(CDS2|CDT1)\./.test(s)&&s.length<8000,'终端码格式无效');const c=codeShape(JSON.parse(D.decode(unb64(s.slice(5).trim()))));need(s.startsWith('CDS2.')||c.role==='admin','旧版单独营业码不能访问共享账，请管理员重新签发');return c}
export function newAdminCode(token){return encodeCode({v:2,role:'admin',repo:ADMIN,key:b64(rand()),token:token.trim()})}
export function renewAdminCode(existing,token){const c=decodeCode(existing.trim());need(c.role==='admin','需要旧管理员码才能保留加密密钥');return encodeCode({...c,v:2,token:token.trim()})}
export async function vault(key,context){
 const raw=unb64(key);need(raw.length===32,'加密密钥不正确');
 const k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);const aad=E.encode('chundai-shared-terminal-v2:'+context);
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
const draftOK=o=>plain(o)&&Object.keys(o).every(x=>['id','createdAt','items'].includes(x))&&uuid(o.id)&&typeof o.createdAt==='string'&&o.createdAt.length<=40&&Array.isArray(o.items)&&o.items.length>0&&o.items.length<=30&&new Set(o.items.map(x=>x.productId)).size===o.items.length&&o.items.every(i=>plain(i)&&Object.keys(i).every(x=>['productId','qty','expectedPriceCents'].includes(x))&&typeof i.productId==='string'&&int(i.qty,1,100)&&int(i.expectedPriceCents,0,1000000));
const orderOK=o=>plain(o)&&uuid(o.deviceId)&&draftOK(Object.fromEntries(Object.entries(o).filter(([k])=>k!=='deviceId')))&&Object.keys(o).length===4;
const receiptKey=o=>o.deviceId+'/'+o.id;
function central(d){need(d?.schema==='terminal-central-shared-virtual-v2'&&int(d.rev,1,1e8)&&Array.isArray(d.devices)&&Array.isArray(d.receipts)&&Array.isArray(d.orders)&&Array.isArray(d.audit)&&Array.isArray(d.products)&&d.products.every(productOK)&&plain(d.signing?.privateKey)&&plain(d.signing?.publicKey)&&typeof d.opsKey==='string'&&unb64(d.opsKey).length===32,'管理员虚拟总账结构错误');return d}
function ops(d){need(d?.schema==='terminal-ops-shared-virtual-v2'&&Array.isArray(d.orders)&&d.orders.length<=500&&plain(d.snapshot),'共享营业账格式异常');return d}
async function transact(store,validate,action){for(let i=0;i<7;i++){const x=await store.read();need(x,'尚未初始化试用账');const doc=validate(structuredClone(x.doc)),result=await action(doc);if(result?.noWrite)return result.value;if(await store.write(doc,x.sha))return result?.value}throw Error('并发冲突，待传保留，请稍后重试')}
const audit=(d,event,details)=>d.audit.push({at:new Date().toISOString(),event,details});
async function snapshot(d){return signed({rev:d.rev,products:d.products.map(p=>({id:p.id,name:p.name,priceCents:p.priceCents,stock:p.stock})),devices:d.devices.map(x=>({id:x.id,label:x.label,active:x.active,publicKey:x.signing.publicKey})),receipts:d.receipts.map(({id,deviceId,status,amountCents,reason,orderHash})=>({id,deviceId,status,amountCents,reason,orderHash})),confirmed:d.orders.map(({id,deviceId,items,amountCents,confirmedAt})=>({id,deviceId,items,amountCents,confirmedAt}))},d.signing.privateKey)}
async function checkedView(doc,publicKey){
 ops(doc);const snap=await verify(doc.snapshot,publicKey);need(int(snap.rev,1,1e8)&&Array.isArray(snap.products)&&snap.products.every(productOK)&&Array.isArray(snap.devices)&&Array.isArray(snap.receipts)&&Array.isArray(snap.confirmed),'签名营业快照格式异常');
 const orders=[],seen=new Set(),receiptMap=new Map(snap.receipts.map(r=>[receiptKey(r),r]));const remaining=new Map(snap.products.map(p=>[p.id,p.stock]));
 for(const s of doc.orders){const val=s?.value,dev=snap.devices.find(x=>x.id===val?.deviceId);need(dev,'发现未授权设备订单');const o=await verify(s,dev.publicKey);need(orderOK(o)&&!seen.has(receiptKey(o)),'订单格式错误或重复编号');seen.add(receiptKey(o));const h=await hash(o),rec=receiptMap.get(receiptKey(o));need(!rec||rec.orderHash===h,'已汇总订单内容被改动，停止共享写入');orders.push({...o,orderHash:h,label:dev.label,status:rec?.status||'waiting',reason:rec?.reason||null});
 if(!rec&&dev.active){for(const x of o.items){if(remaining.has(x.productId))remaining.set(x.productId,remaining.get(x.productId)-x.qty)}}}
 const missing=snap.receipts.filter(r=>!seen.has(receiptKey(r)));need(!missing.length,'共享仓库缺失已确认订单，停止同步，请核对备份');
 const products=snap.products.map(p=>({...p,stock:Math.max(0,remaining.get(p.id)),available:remaining.get(p.id)>0}));
 return {catalog:{rev:snap.rev,products},ack:{rev:snap.rev,receipts:snap.receipts},orders,snapshot:doc.snapshot,signedOrders:doc.orders,confirmed:snap.confirmed,devices:snap.devices};
}
export async function openAdmin(c,{fetcher=fetch,init=false}={}){
 c=typeof c==='string'?decodeCode(c):codeShape(c);need(c.role==='admin','需要管理员终端码');const gh=api(c.token,fetcher),adminStore=await gh.store(ADMIN,c.key);let file=await adminStore.read();
 if(!file){need(init,'中央虚拟账尚未初始化，请明确勾选首次初始化');await gh.access(OPS);const d={schema:'terminal-central-shared-virtual-v2',rev:1,opsKey:b64(rand()),signing:await makePair(),devices:[],orders:[],receipts:[],audit:[],products:[{id:'virtual-americano',name:'虚拟美式',priceCents:1800,stock:20},{id:'virtual-latte',name:'虚拟拿铁',priceCents:2800,stock:20},{id:'virtual-tea',name:'虚拟茶饮',priceCents:1600,stock:15}]};await adminStore.write(d,null);file=await adminStore.read();need(file,'初始化未确认')}
 const initDoc=central(file.doc),sharedStore=await gh.store(OPS,initDoc.opsKey);let shared=await sharedStore.read();
 if(!shared){need(init,'共享虚拟营业账未初始化；请使用同一管理员码勾选初始化');need(!initDoc.orders.length&&!initDoc.receipts.length,'共享账已缺失，拒绝重新初始化');await sharedStore.write({schema:'terminal-ops-shared-virtual-v2',snapshot:await snapshot(initDoc),orders:[]},null);shared=await sharedStore.read();need(shared,'共享账初始化未确认')}
 await checkedView(shared.doc,initDoc.signing.publicKey);
 async function read(){return central((await adminStore.read()).doc)}
 async function view(){const d=await read();return {rev:d.rev,products:d.products,devices:d.devices.map(({signing,...x})=>x),orders:d.orders,receipts:d.receipts,audit:d.audit,amountCents:d.orders.reduce((a,b)=>a+b.amountCents,0)}}
 async function publish(){return transact(sharedStore,ops,async doc=>{const d=await read();await checkedView(doc,d.signing.publicKey);doc.snapshot=await snapshot(d);await checkedView(doc,d.signing.publicKey);return {value:true}})}
 async function issue({label,staffToken}){
  need(typeof label==='string'&&label.trim().length>0&&label.trim().length<=60,'请输入设备名称');const staff=api(staffToken,fetcher);await staff.access(OPS);need(await staff.denied(ADMIN),'营业授权可以读取管理员总账，拒绝签发');need(await staff.denied(UNUSED),'营业授权范围过大，拒绝签发');
  let current=await read(),dev=current.devices.find(x=>x.active&&x.label===label.trim());
  if(!dev){const signing=await makePair(),id=crypto.randomUUID();await transact(adminStore,central,d=>{need(!d.devices.some(x=>x.active&&x.label===label.trim()),'设备名已存在');d.devices.push({id,label:label.trim(),active:true,issuedAt:new Date().toISOString(),signing});d.rev++;audit(d,'device_issue',{id,label:label.trim()});return {value:true}});current=await read();dev=current.devices.find(x=>x.id===id)}
  need(dev?.active,'已停用的设备不可重签发；请使用新的设备名称');await publish();return encodeCode({v:2,role:'staff',repo:OPS,deviceId:dev.id,key:current.opsKey,token:staffToken,publicKey:current.signing.publicKey,signPrivate:dev.signing.privateKey})
 }
 async function sync(){
  const d0=await read(),x=await sharedStore.read();need(x,'共享营业账丢失');const sharedView=await checkedView(x.doc,d0.signing.publicKey);
  const result=await transact(adminStore,central,async d=>{
   const alerts=[];let accepted=0,rejected=0,changed=false;
   for(const r of d.receipts)if(!sharedView.orders.some(o=>receiptKey(o)===receiptKey(r)))alerts.push('共享记录已缺失：'+r.id);
   for(const s of x.doc.orders){const raw=s.value,dev=d.devices.find(x=>x.id===raw.deviceId);need(dev,'未知设备订单');const o=await verify(s,dev.signing.publicKey);need(orderOK(o),'订单格式异常');const h=await hash(o),prior=d.receipts.find(r=>receiptKey(r)===receiptKey(o));
    if(prior){if(prior.orderHash!==h)alerts.push('历史订单被修改：'+o.id);continue}
    let reason=dev.active?'':'设备已停用，待人工复核',items=[];if(!reason)for(const line of o.items){const p=d.products.find(p=>p.id===line.productId);if(!p||p.priceCents!==line.expectedPriceCents){reason='商品或价格变化';break}if(p.stock<line.qty){reason='中央库存不足';break}items.push({productId:p.id,name:p.name,qty:line.qty,priceCents:p.priceCents})}
    if(reason){d.receipts.push({id:o.id,deviceId:o.deviceId,orderHash:h,status:'review',amountCents:null,reason});audit(d,'review_order',{id:o.id,deviceId:o.deviceId,reason});rejected++;changed=true;continue}
    const amountCents=items.reduce((a,b)=>a+b.qty*b.priceCents,0);for(const i of items)d.products.find(x=>x.id===i.productId).stock-=i.qty;
    d.orders.push({id:o.id,deviceId:o.deviceId,items,amountCents,orderHash:h,confirmedAt:new Date().toISOString()});d.receipts.push({id:o.id,deviceId:o.deviceId,orderHash:h,status:'confirmed',amountCents,reason:null});audit(d,'confirm_order',{id:o.id,deviceId:o.deviceId,amountCents});accepted++;changed=true
   }
   if(alerts.length)throw Error('中央已有的历史记录发生缺失或变更，请先核对；中央账不覆盖');
   if(!changed)return {noWrite:true,value:{accepted,rejected,alerts}};d.rev++;return {value:{accepted,rejected,alerts}}
  });
  await publish();return result
 }
 async function revoke(id){await transact(adminStore,central,d=>{const dev=d.devices.find(x=>x.id===id);need(dev,'设备不存在');if(!dev.active)return {noWrite:true,value:true};dev.active=false;d.rev++;audit(d,'device_block',{id});return {value:true}});await publish()}
 async function adjust({id,name,priceCents,delta,reason}){need(typeof name==='string'&&name.trim().length>0&&name.trim().length<=80&&int(priceCents,0,1000000)&&int(delta,-10000,10000)&&typeof reason==='string'&&reason.trim().length>0&&reason.length<=120,'商品设置不正确');await transact(adminStore,central,d=>{const p=d.products.find(p=>p.id===id);need(p&&int(p.stock+delta,0,100000),'库存调整不合法');const before=structuredClone(p);p.name=name.trim();p.priceCents=priceCents;p.stock+=delta;d.rev++;audit(d,'adjust_product',{before,to:structuredClone(p),reason:reason.trim()});return {value:true}});await publish()}
 return {view,issue,issueShop:staffToken=>issue({label:'全店普通端',staffToken}),sync,publish,revoke,adjust,backup:async()=>{const r=await adminStore.read();central(r.doc);return r.raw},sharedView:async()=>checkedView((await sharedStore.read()).doc,(await read()).signing.publicKey)};
}
export async function verifyCached(c,view){c=typeof c==='string'?decodeCode(c):codeShape(c);need(c.role==='staff','营业码错误');const v=await checkedView({schema:'terminal-ops-shared-virtual-v2',snapshot:view.snapshot,orders:view.signedOrders},c.publicKey);need(v.devices.find(d=>d.id===c.deviceId)?.active,'设备被停用');return {...v,ack:{...v.ack,active:true}}}
export async function statusFor(o,view){return view.orders.find(x=>receiptKey(x)===receiptKey(o)&&x.orderHash===o.orderHash)?.status||'waiting'}
export async function openStaff(c,{fetcher=fetch}={}){
 c=typeof c==='string'?decodeCode(c):codeShape(c);need(c.role==='staff','需要普通营业终端码');const gh=api(c.token,fetcher);need(await gh.denied(ADMIN),'营业码授权范围过大，拒绝访问');need(await gh.denied(UNUSED),'营业码授权范围过大，拒绝访问');const store=await gh.store(OPS,c.key);
 async function checked(doc){const v=await checkedView(doc,c.publicKey),dev=v.devices.find(d=>d.id===c.deviceId);need(dev?.active,'设备被管理员停用');need(dev.publicKey.x===c.signPrivate.x&&dev.publicKey.y===c.signPrivate.y,'签名密钥与设备不符');return {...v,ack:{...v.ack,active:true}}}
 async function read(){const r=await store.read();need(r,'共享营业账未初始化');return checked(r.doc)}
 const initial=await read();
 async function put(draft){need(draftOK(draft),'订单格式异常');const o={...draft,deviceId:c.deviceId},h=await hash(o),sign=await signed(o,c.signPrivate);
  await transact(store,ops,async doc=>{const v=await checked(doc),same=v.orders.find(x=>receiptKey(x)===receiptKey(o));if(same){need(same.orderHash===h,'订单编号内容冲突');return {noWrite:true,value:true}}
   for(const i of o.items){const p=v.catalog.products.find(p=>p.id===i.productId);need(p&&p.stock>=i.qty,'共享库库存不足或商品不存在');need(p.priceCents===i.expectedPriceCents,'管理员已更新菜单价格，请核对待传')}
   doc.orders.push(sign);return {value:true}
  });
  const after=await read();need(after.orders.some(x=>receiptKey(x)===receiptKey(o)&&x.orderHash===h),'共享仓库回执未确认');return after
 }
 return {read,put,initial,deviceId:c.deviceId,key:c.key}
}

import {randomUUID} from 'node:crypto';
import {hash,randomToken,equal,checkVerifier,verifyAdmin,tokenCookie,readCookie} from './auth.mjs';
const fail=(status,message)=>Object.assign(Error(message),{status});
const need=(cond,status,msg)=>{if(!cond)throw fail(status,msg)};
const keys=(x,fields)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>fields.includes(k));
const idRE=/^[a-zA-Z0-9_-]{12,80}$/;
const uuidRE=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const text=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=max;
const safeNum=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const json=(value,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer',...headers}});
export function seed(){return {schema:'chundai-rbac-virtual-v1',rev:1,products:[
 {id:'virtual-americano',name:'虚拟美式',priceCents:1800,stock:20},
 {id:'virtual-latte',name:'虚拟拿铁',priceCents:2800,stock:20},
 {id:'virtual-tea',name:'虚拟茶饮',priceCents:1600,stock:15}
 ],devices:[],sessions:[],orders:[],audit:[]}}
const publicProduct=p=>({id:p.id,name:p.name,priceCents:p.priceCents,available:p.stock>0});
const isActive=(d,at)=>d?.active===true&&Number.isFinite(d.expiresAt)&&d.expiresAt>at;
const safeDevice=(d,at)=>({id:d.id,label:d.label,active:isActive(d,at),issuedAt:d.issuedAt,expiresAt:new Date(d.expiresAt).toISOString(),revokedAt:d.revokedAt||null});
const cleanSessions=(d,now)=>{d.sessions=d.sessions.filter(x=>x.expiresAt>now)};
const audit=(d,event,actor,details,now)=>d.audit.push({id:randomUUID(),at:new Date(now).toISOString(),event,actor,details});
export function createGateway({store,adminHash,origin,secure=true,now=Date.now}){
 checkVerifier(adminHash);
 const expectedOrigin=new URL(origin).origin; if(secure&&!expectedOrigin.startsWith('https://'))throw Error('HTTPS origin required');
 const adminVersion=hash(adminHash);
 const buckets=new Map();
 function rate(ip){
  const t=now(), k=String(ip||'local');const b=buckets.get(k)||{start:t,count:0};if(t-b.start>=60000){b.count=0;b.start=t}b.count++;buckets.set(k,b);
  if(buckets.size>1024){for(const [k,v] of buckets)if(t-v.start>=60000)buckets.delete(k);if(buckets.size>1024)throw fail(429,'请稍后再试')}
  need(b.count<=15,429,'登录请求过多，请稍后再试');
 }
 async function latest(){const r=await store.read();need(r,503,'虚拟账尚未由负责人初始化');return r}
 function auth(doc,token,roles){const at=now();const s=token&&doc.sessions.find(x=>x.hash===hash(token)&&x.expiresAt>at);need(s,401,'登录已失效');if(s.role==='admin')need(s.version===adminVersion,401,'登录已失效');else {const dev=doc.devices.find(x=>x.id===s.deviceId);need(s.role==='staff'&&isActive(dev,at),401,'设备授权已撤销')}need(roles.includes(s.role),403,'无权访问该功能');return s}
 async function mutate(action){
  for(let i=0;i<7;i++){
   const before=await latest();const doc=structuredClone(before.doc);const result=await action(doc);
   if(result.noWrite)return result.value;
   doc.rev++;if(await store.write(doc,before.sha))return result.value;
  }
  throw fail(409,'其他设备正在更新，请使用原请求编号重试');
 }
 async function parse(req){need(req.headers.get('content-type')?.split(';')[0].trim()==='application/json',415,'需要 JSON');const s=await req.text();need(s.length<=65536,413,'请求过大');try{return JSON.parse(s)}catch{throw fail(400,'JSON 格式错误')}}
 return async function handle(req,{ip='local'}={}){
  try{
   const url=new URL(req.url), path=url.pathname,method=req.method,at=now(),token=readCookie(req.headers.get('cookie'),secure);
   if(method==='POST')need(req.headers.get('origin')===expectedOrigin,403,'跨站请求被阻止');
   if(url.search)need(false,400,'不接受 URL 参数');
   if(method==='POST'&&path==='/api/login'){
    rate(ip);const b=await parse(req);
    need(keys(b,['role','deviceId','password'])&&['admin','staff'].includes(b.role)&&typeof b.password==='string'&&b.password.length<=512,400,'登录信息不完整');
    let role=b.role;
    if(role==='admin')need(await verifyAdmin(b.password,adminHash),401,'账号或口令错误');
    const sid=randomToken(),ttl=role==='admin'?1800:28800;const h=hash(sid);
    const res=await mutate(doc=>{
     let deviceId=null;
     if(role==='staff'){const dev=doc.devices.find(x=>x.id===b.deviceId&&isActive(x,at));need(dev&&equal(dev.secretHash,hash(b.password)),401,'账号或口令错误');deviceId=dev.id}
     cleanSessions(doc,at);
     // Each issued device has one active browser session. A fresh login invalidates the previous one.
     doc.sessions=doc.sessions.filter(s=>role==='admin'?s.role!=='admin':s.deviceId!==deviceId);
     doc.sessions.push({hash:h,role,deviceId,version:role==='admin'?adminVersion:null,expiresAt:at+ttl*1000});
     audit(doc,'login',role==='admin'?'admin':deviceId,{},at);
     return {value:{role,deviceId,expiresAt:at+ttl*1000}};
    });
    const confirmed=await latest();auth(confirmed.doc,sid,[role]);
    return json(res,200,{'set-cookie':tokenCookie(sid,ttl,secure)});
   }
   if(method==='POST'&&path==='/api/logout'){
    await parse(req);await mutate(doc=>{const s=auth(doc,token,['admin','staff']);doc.sessions=doc.sessions.filter(x=>x.hash!==s.hash);audit(doc,'logout',s.deviceId||'admin',{},at);return {value:null}});
    return json({ok:true},200,{'set-cookie':tokenCookie('',0,secure)});
   }
   if(method==='GET'&&path==='/api/me'){const {doc}=await latest(),s=auth(doc,token,['admin','staff']);return json({role:s.role,deviceId:s.deviceId,expiresAt:s.expiresAt})}
   if(method==='GET'&&path==='/api/menu'){const {doc}=await latest();auth(doc,token,['staff']);return json({products:doc.products.map(publicProduct),virtual:true})}
   if(method==='POST'&&path==='/api/order'){
    const b=await parse(req);need(keys(b,['id','items'])&&uuidRE.test(b.id||'')&&Array.isArray(b.items)&&b.items.length>=1&&b.items.length<=30,400,'订单格式无效');
    need(b.items.every(x=>keys(x,['productId','qty','expectedPriceCents'])&&typeof x.productId==='string'&&safeNum(x.qty,1,100)&&safeNum(x.expectedPriceCents,0,10000000))&&new Set(b.items.map(x=>x.productId)).size===b.items.length,400,'商品项目无效，仅接受商品、数量和预期单价，金额由服务端计算');
    const requestHash=hash(JSON.stringify([...b.items].sort((a,b)=>a.productId.localeCompare(b.productId)).map(x=>[x.productId,x.qty,x.expectedPriceCents])));
    const receipt=await mutate(doc=>{
     const s=auth(doc,token,['staff']);
     const prior=doc.orders.find(x=>x.id===b.id&&x.deviceId===s.deviceId);
     if(prior){need(prior.requestHash===requestHash,409,'订单编号已被不同内容使用');return {noWrite:true,value:prior}}
     need(!doc.orders.some(x=>x.id===b.id),409,'订单编号冲突');
     const items=b.items.map(x=>{const p=doc.products.find(p=>p.id===x.productId);need(p&&p.stock>=x.qty,409,'商品缺货或已下架');need(p.priceCents===x.expectedPriceCents,409,'云端价格已改变，请由负责人核对');return {productId:p.id,name:p.name,qty:x.qty,priceCents:p.priceCents}});
     const amountCents=items.reduce((n,x)=>n+x.qty*x.priceCents,0);
     for(const x of items)doc.products.find(p=>p.id===x.productId).stock-=x.qty;
     const order={id:b.id,deviceId:s.deviceId,at:new Date(at).toISOString(),items,amountCents,requestHash};
     doc.orders.push(order);audit(doc,'sale',s.deviceId,{orderId:b.id,amountCents},at);return {value:order}
    });
    // Re-read and confirm receipt; lost network response is safe to retry using same order ID.
    const latestDoc=(await latest()).doc;auth(latestDoc,token,['staff']);need(latestDoc.orders.some(x=>x.id===receipt.id&&x.deviceId===receipt.deviceId&&x.requestHash===requestHash),503,'订单未确认，请使用原编号重试');
    const {requestHash:_,deviceId:__,...safe}=receipt;return json({order:safe,confirmed:true},200);
   }
   if(method==='GET'&&path==='/api/admin/status'){
    const {doc}=await latest();auth(doc,token,['admin']);return json({virtual:true,rev:doc.rev,devices:doc.devices.map(d=>safeDevice(d,at)),products:doc.products,orders:doc.orders.map(({requestHash,...x})=>x),audit:doc.audit.slice(-100).reverse(),amountCents:doc.orders.reduce((n,x)=>n+x.amountCents,0)});
   }
   if(method==='GET'&&path==='/api/admin/backup'){
    const {doc,raw}=await latest();auth(doc,token,['admin']);return new Response(raw,{headers:{'content-type':'application/octet-stream','content-disposition':'attachment; filename="chundai-virtual-encrypted.enc.json"','cache-control':'no-store','x-content-type-options':'nosniff'}});
   }
   if(method==='POST'&&path==='/api/admin/devices'){
    const b=await parse(req);need(keys(b,['label','days'])&&text(b.label,60)&&(b.days===undefined||safeNum(b.days,1,365)),400,'设备名称无效');const code=randomToken(),id=randomUUID();
    const d=await mutate(doc=>{auth(doc,token,['admin']);need(doc.devices.length<100,409,'虚拟设备数量达到上限');need(!doc.devices.some(x=>isActive(x,at)&&x.label===b.label.trim()),409,'已有同名有效设备');const d={id,label:b.label.trim(),secretHash:hash(code),active:true,issuedAt:new Date(at).toISOString(),expiresAt:at+(b.days||90)*86400000};doc.devices.push(d);audit(doc,'device_issue','admin',{deviceId:id,label:d.label},at);return {value:safeDevice(d,at)}});
    const readback=await latest();auth(readback.doc,token,['admin']);need(readback.doc.devices.some(x=>x.id===id&&x.active&&x.secretHash===hash(code)),503,'授权创建未确认');return json({device:d,code},201);
   }
   if(method==='POST'&&path==='/api/admin/devices/revoke'){
    const b=await parse(req);need(keys(b,['id'])&&idRE.test(b.id||''),400,'设备 ID 无效');
    const value=await mutate(doc=>{auth(doc,token,['admin']);const d=doc.devices.find(x=>x.id===b.id);need(d,404,'设备不存在');if(!d.active)return {noWrite:true,value:{ok:true}};d.active=false;d.revokedAt=new Date(at).toISOString();doc.sessions=doc.sessions.filter(s=>s.deviceId!==d.id);audit(doc,'device_revoke','admin',{deviceId:d.id},at);return {value:{ok:true}}});
    const r=await latest();auth(r.doc,token,['admin']);need(r.doc.devices.some(x=>x.id===b.id&&!x.active),503,'撤销未确认');return json(value)
   }
   if(method==='POST'&&path==='/api/admin/products'){
    const b=await parse(req);need(keys(b,['id','name','priceCents','stockDelta','reason'])&&typeof b.id==='string'&&text(b.name,60)&&safeNum(b.priceCents,0,10000000)&&safeNum(b.stockDelta,-100000,100000)&&text(b.reason,120),400,'商品设置格式无效');
    return json(await mutate(doc=>{auth(doc,token,['admin']);const p=doc.products.find(x=>x.id===b.id);need(p,404,'虚拟商品不存在');need(p.stock+b.stockDelta>=0,409,'库存不能为负');const previous=structuredClone(p);p.name=b.name.trim();p.priceCents=b.priceCents;p.stock+=b.stockDelta;audit(doc,'product_adjust','admin',{id:p.id,before:previous,after:structuredClone(p),reason:b.reason.trim()},at);return {value:{ok:true,product:p}}}))
   }
   return json({error:'未找到'},404)
  }catch(e){return json({error:e?.status?e.message:'服务暂不可用，未确认操作请使用原编号重试'},e?.status||503)}
 };
}

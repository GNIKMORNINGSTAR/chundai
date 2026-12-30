import assert from 'node:assert/strict';
import {ADMIN,OPS,UNUSED,newAdminCode,decodeCode,encodeCode,openAdmin,openStaff,api,vault,verifyCached} from './core.mjs';
const token=s=>'github_pat_'+s.repeat(70),adminToken=token('A'),tokenA=token('B'),tokenB=token('C'),broad=token('D');
const perms=new Map([[adminToken,[ADMIN,OPS]],[tokenA,[OPS]],[tokenB,[OPS]],[broad,[ADMIN,OPS,UNUSED]]]);
const files=new Map();let seq=0,lost=false,forceConflict=false;
const gh=async(url,opt)=>{
 const u=new URL(url);assert.equal(u.origin,'https://api.github.com');assert.equal(opt.redirect,'error');assert.equal(opt.credentials,'omit');const [, ,owner,name,...path]=u.pathname.split('/'),repo=owner+'/'+name,t=opt.headers.Authorization.slice(7);if(!perms.get(t)?.includes(repo))return Response.json({message:'Not Found'},{status:404});
 if(!path.length)return Response.json({private:true,full_name:repo});assert.equal(path.join('/'),'contents/pilot/shared-role.enc.json');const previous=files.get(repo);
 if(opt.method==='PUT'){const p=JSON.parse(opt.body);if(forceConflict){forceConflict=false;return Response.json({}, {status:409})}if(previous&&p.sha!==previous.sha||!previous&&p.sha)return Response.json({}, {status:409});const raw=Buffer.from(p.content,'base64').toString();assert(!raw.includes('virtual-americano'));assert(!raw.includes('github_pat_'));files.set(repo,{content:p.content,sha:String(++seq),size:Buffer.byteLength(raw),encoding:'base64'});if(lost){lost=false;throw Error('lost response')}return Response.json({}, {status:201})}
 return previous?Response.json(previous):Response.json({}, {status:404})
};
const ac=newAdminCode(adminToken),a=await openAdmin(ac,{fetcher:gh,init:true});assert.equal((await a.view()).products.length,3);assert.equal(files.size,2);await assert.rejects(()=>a.issue({label:'宽权限',staffToken:broad}),/拒绝签发/);
const ca=await a.issue({label:'Windows',staffToken:tokenA}),cb=await a.issue({label:'iPhone',staffToken:tokenB});assert.notEqual(ca,cb);assert.equal((await a.view()).devices.length,2);assert.equal(decodeCode(ca).key,decodeCode(cb).key);assert.notEqual(decodeCode(ca).signPrivate.d,decodeCode(cb).signPrivate.d);
const c=decodeCode(ca);await assert.rejects(()=>openAdmin(encodeCode({v:2,role:'admin',repo:ADMIN,key:c.key,token:c.token}),{fetcher:gh,init:true}),/访问失败/);
const s1=await openStaff(ca,{fetcher:gh}),s2=await openStaff(cb,{fetcher:gh});const o=(q,id=crypto.randomUUID(),price=1800)=>({id,createdAt:new Date().toISOString(),items:[{productId:'virtual-americano',qty:q,expectedPriceCents:price}]});
const x=o(6),y=o(5);forceConflict=true;await Promise.all([s1.put(x),s2.put(y)]);const v1=await s1.read(),v2=await s2.read();assert.equal(v1.orders.length,2);assert.equal(v2.orders.length,2);assert.equal(v1.catalog.products[0].stock,9);assert.equal(v2.catalog.products[0].stock,9);assert.equal((await a.view()).orders.length,0);
const z=o(2);lost=true;await assert.rejects(()=>s2.put(z));await s2.put(z);assert.equal((await s1.read()).orders.length,3);
await assert.rejects(()=>s1.put(o(8)),/库存不足/);
await assert.rejects(()=>s1.put(o(1,crypto.randomUUID(),1)),/价格/);
const sync=await a.sync();assert.equal(sync.accepted,3);assert.equal((await a.view()).amountCents,23400);assert.equal((await a.view()).products[0].stock,7);assert.equal((await s2.read()).orders.filter(x=>x.status==='confirmed').length,3);assert.equal((await a.sync()).accepted,0);
await a.adjust({id:'virtual-americano',name:'新名称',priceCents:1900,delta:3,reason:'虚拟入库'});assert.equal((await s1.read()).catalog.products[0].stock,10);assert.equal((await s2.read()).catalog.products[0].priceCents,1900);
const spoof=structuredClone(await s1.read());spoof.snapshot.value.products[0].priceCents=1;await assert.rejects(()=>verifyCached(c,spoof),/签名核验失败/);
// Shared repo writer can still remove data; already-booked orders cannot be overwritten silently.
const store=await api(tokenA,gh).store(OPS,c.key),original=await store.read();const deleted=structuredClone(original.doc);deleted.orders.pop();await store.write(deleted,original.sha);await assert.rejects(()=>a.sync(),/缺失/);assert.equal((await a.view()).orders.length,3);const undo=await store.read();await store.write(original.doc,undo.sha);
const dev=(await a.view()).devices.find(d=>d.label==='Windows');await a.revoke(dev.id);await assert.rejects(()=>s1.read(),/停用/);assert.equal((await s2.read()).orders.length,3);
perms.delete(tokenA);await assert.rejects(()=>openStaff(ca,{fetcher:gh}));const backup=await a.backup();assert(!backup.includes('virtual-americano'));assert.equal((await vault(decodeCode(ac).key,ADMIN+'/pilot/shared-role.enc.json').then(v=>v.open(backup))).orders.length,3);
console.log('PASS shared terminal: common data and stock, two concurrent devices, CAS conflict and lost response, same-ID retry, admin privilege isolation, signed menu, deletion detection, device block and encrypted backup');
// Simplified user's selected mode: one ordinary code across two physical browser sessions.
const shopCode=await a.issueShop(tokenB),shopCodeAgain=await a.issueShop(tokenB);
assert.equal(decodeCode(shopCode).deviceId,decodeCode(shopCodeAgain).deviceId);
const shopPhone=await openStaff(shopCode,{fetcher:gh}),shopTablet=await openStaff(shopCode,{fetcher:gh});
await Promise.all([shopPhone.put(o(1,crypto.randomUUID(),1900)),shopTablet.put(o(1,crypto.randomUUID(),1900))]);
assert.equal((await shopPhone.read()).orders.length,5);assert.equal((await shopTablet.read()).orders.length,5);
assert.equal((await a.sync()).accepted,2);assert.equal((await a.view()).amountCents,27200);
const {renewAdminCode}=await import('./core.mjs');const renewed=renewAdminCode(ac,adminToken);assert.equal(decodeCode(renewed).key,decodeCode(ac).key);assert.equal((await (await openAdmin(renewed,{fetcher:gh})).view()).orders.length,5);
console.log('PASS two-code mode: same ordinary code, two concurrent sessions, shared order view, admin renewal preserves decryption key');

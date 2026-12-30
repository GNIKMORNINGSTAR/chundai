import assert from 'node:assert/strict';
import {ADMIN,TERMS,newAdminCode,decodeCode,encodeCode,openAdmin,openStaff,api,vault,verifyCached} from './core.mjs';
const fakeToken=s=>'github_pat_'+s.repeat(70);
const at=fakeToken('A'),ta=fakeToken('B'),tb=fakeToken('C'),broad=fakeToken('D');
const perms=new Map([[at,[ADMIN,...TERMS]],[ta,[TERMS[0]]],[tb,[TERMS[1]]],[broad,[ADMIN,...TERMS]]]);
const files=new Map(),calls=[];let seq=0,lost=false,forceConflict=false;
const gh=async(url,opt)=>{
 const parsed=new URL(url);assert.equal(parsed.origin,'https://api.github.com');assert.equal(opt.redirect,'error');assert.equal(opt.credentials,'omit');const [, ,owner,name,...parts]=parsed.pathname.split('/'),repo=owner+'/'+name,token=opt.headers.Authorization.slice(7);calls.push({repo,token,method:opt.method||'GET'});if(!perms.get(token)?.includes(repo))return Response.json({message:'Not Found'},{status:404});
 if(!parts.length)return Response.json({private:true,full_name:repo});assert.equal(parts.join('/'),'contents/pilot/virtual-role.enc.json');
 const existing=files.get(repo);
 if(opt.method==='PUT'){const payload=JSON.parse(opt.body);if(forceConflict){forceConflict=false;return Response.json({}, {status:409})}if(existing&&payload.sha!==existing.sha||!existing&&payload.sha)return Response.json({}, {status:409});const raw=Buffer.from(payload.content,'base64').toString();assert(!raw.includes('virtual-americano'));assert(!raw.includes('github_pat_'));files.set(repo,{content:payload.content,sha:String(++seq),size:Buffer.byteLength(raw),encoding:'base64'});if(lost){lost=false;throw Error('lost response')}return Response.json({}, {status:201})}
 return existing?Response.json(existing):Response.json({}, {status:404})
};
const adminCode=newAdminCode(at),a=await openAdmin(adminCode,{fetcher:gh,init:true});assert.equal((await a.view()).products.length,3);await assert.rejects(()=>a.issue({repo:TERMS[0],label:'宽权限',staffToken:broad}),/禁止签发/);assert.equal((await a.view()).devices.length,0);
const codeA=await a.issue({repo:TERMS[0],label:'Windows',staffToken:ta}),codeB=await a.issue({repo:TERMS[1],label:'iPhone',staffToken:tb});
assert.notEqual(codeA,codeB);assert.equal((await a.view()).devices.length,2);
const c=decodeCode(codeA);
await assert.rejects(()=>openAdmin(encodeCode({v:1,role:'admin',repo:ADMIN,key:c.key,token:c.token}),{fetcher:gh,init:true}),/访问失败/);
await assert.rejects(()=>openStaff(encodeCode({...c,repo:TERMS[1]}),{fetcher:gh}),/访问失败|范围过大/);
const s1=await openStaff(codeA,{fetcher:gh}),s2=await openStaff(codeB,{fetcher:gh});
const o1={id:crypto.randomUUID(),createdAt:new Date().toISOString(),items:[{productId:'virtual-americano',qty:2,expectedPriceCents:1800}]},o2={...o1,id:crypto.randomUUID(),items:[{productId:'virtual-latte',qty:1,expectedPriceCents:2800}]};
forceConflict=true;await s1.put(o1);lost=true;await assert.rejects(()=>s2.put(o2));await s2.put(o2);
assert.equal((await a.view()).orders.length,0);assert.equal(await s1.verifiedStatus(o1,await s1.read()),'waiting');
let r=await a.sync(TERMS[0]);assert.equal(r.accepted,1);r=await a.sync(TERMS[1]);assert.equal(r.accepted,1);
assert.equal((await a.view()).amountCents,6400);assert.equal((await a.view()).products[0].stock,18);assert.equal((await a.sync(TERMS[0])).accepted,0);assert.equal(await s1.verifiedStatus(o1,await s1.read()),'confirmed');
const o3={...o1,id:crypto.randomUUID(),items:[{productId:'virtual-americano',qty:30,expectedPriceCents:1800}]};await s2.put(o3);assert.equal((await a.sync(TERMS[1])).rejected,1);assert.equal((await a.view()).products[0].stock,18);assert.equal(await s2.verifiedStatus(o3,await s2.read()),'review');
// A device can edit its own repo directly, but the admin never uses its asserted price/total or trusts modifications of already confirmed records.
const store=await api(ta,gh).store(TERMS[0],c.key),raw=await store.read();const changed=structuredClone(raw.doc);changed.orders[0].items[0].qty=9;changed.orders.push({...o1,id:crypto.randomUUID(),items:[{productId:'virtual-americano',qty:1,expectedPriceCents:1}]});await store.write(changed,raw.sha);
const result=await a.sync(TERMS[0]);assert.equal(result.rejected,1);assert(result.alerts.some(x=>x.includes('被修改')));assert.equal((await a.view()).amountCents,6400);
const authenticated=await s1.read();assert.equal(await s1.verifiedStatus(authenticated.orders[0],authenticated),'mismatch');const spoof=structuredClone(authenticated);spoof.signedCatalog.value.products[0].priceCents=1;await assert.rejects(()=>verifyCached(c,spoof),/签名核验失败/);
await a.revoke(TERMS[0]);await assert.rejects(()=>s1.put({...o1,id:crypto.randomUUID()}),/停用/);await assert.rejects(()=>a.sync(TERMS[0]),/停用/);assert.equal((await s2.read()).ack.active,true);
perms.delete(ta);await assert.rejects(()=>openStaff(codeA,{fetcher:gh}));const backup=await a.backup();assert(!backup.includes('github_pat_'));assert(!backup.includes('virtual-americano'));assert.equal((await vault(decodeCode(adminCode).key,ADMIN+'/pilot/virtual-role.enc.json').then(v=>v.open(backup))).orders.length,2);
console.log('PASS: scoped private repos; altered role cannot escalate; two devices; CAS retry/response loss; signed receipts and tamper rejection; central amount and stock; admin block; token revoke; encrypted backup');

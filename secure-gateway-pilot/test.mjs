import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {vault} from './vault.mjs';
import {memoryStore,githubStore} from './store.mjs';
import {createGateway,seed} from './gateway.mjs';
import {adminVerifier} from './auth.mjs';
import {createServer} from './server.mjs';
import {localVault} from './web/offline.mjs';
const secret='test-only-administrator-'+randomUUID(),verifier=await adminVerifier(secret),crypt=vault(randomBytes(32));
let now=1_800_000_000_000;const origin='https://virtual.chundai.invalid',store=memoryStore(crypt,seed()),handle=createGateway({store,adminHash:verifier,origin,now:()=>now});
async function call(path,{cookie,body,originHeader=origin,ip='test'}={}){
 const res=await handle(new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{'content-type':'application/json',origin:originHeader})},...(body===undefined?{}:{body:JSON.stringify(body)})}),{ip});
 const headers=res.headers,txt=await res.text();let data;try{data=JSON.parse(txt)}catch{data=txt}
 return {status:res.status,data,cookie:headers.get('set-cookie')?.split(';')[0],header:headers.get('set-cookie')};
}
const assertStatus=(x,n)=>assert.equal(x.status,n,JSON.stringify(x.data));
assertStatus(await call('/api/admin/status'),401);
assertStatus(await call('/api/login',{body:{role:'admin',password:'incorrect password'}}),401);
assertStatus(await call('/api/login',{body:{role:'admin',password:secret},originHeader:'https://evil.invalid'}),403);
const a=await call('/api/login',{body:{role:'admin',password:secret}});assertStatus(a,200);assert.match(a.header,/HttpOnly/);assert.match(a.header,/SameSite=Strict/);assert.match(a.header,/Secure/);assert.match(a.header,/__Host-/);
const admin=a.cookie;
const [d1,d2]=await Promise.all([call('/api/admin/devices',{cookie:admin,body:{label:'Windows virtual'}}),call('/api/admin/devices',{cookie:admin,body:{label:'iPhone virtual'}})]);assertStatus(d1,201);assertStatus(d2,201);assert.notEqual(d1.data.code,d2.data.code);
const issue1=d1.data,issue2=d2.data;const status=await call('/api/admin/status',{cookie:admin});assertStatus(status,200);assert.equal(status.data.devices.length,2);assert(!JSON.stringify(status).includes(issue1.code));assert(!JSON.stringify(status).includes('secretHash'));assert(!JSON.stringify(status).includes('sessions'));
const login=async issue=>await call('/api/login',{body:{role:'staff',deviceId:issue.device.id,password:issue.code}});
const [s1,s2]=await Promise.all([login(issue1),login(issue2)]);assertStatus(s1,200);assertStatus(s2,200);
const c1=s1.cookie,c2=s2.cookie;
assertStatus(await call('/api/admin/status',{cookie:c1}),403);
assertStatus(await call('/api/admin/backup',{cookie:c1}),403);
assertStatus(await call('/api/admin/devices',{cookie:c1,body:{label:'unauthorized'}}),403);
assertStatus(await call('/api/admin/devices/revoke',{cookie:c1,body:{id:issue2.device.id}}),403);
assertStatus(await call('/api/admin/products',{cookie:c1,body:{id:'virtual-americano',name:'x',priceCents:1,stockDelta:1,reason:'x'}}),403);
const menu=await call('/api/menu',{cookie:c1});assertStatus(menu,200);assert(!JSON.stringify(menu.data).includes('"stock"'));assert(!JSON.stringify(menu.data).includes('amountCents'));
const item={productId:'virtual-americano',qty:2,expectedPriceCents:1800},id=randomUUID();
assertStatus(await call('/api/order',{cookie:c1,body:{id,items:[item],role:'admin'}}),400);
assertStatus(await call('/api/order',{cookie:c1,body:{id,items:[{...item,expectedPriceCents:1}]}}),409);
assertStatus(await call('/api/order',{cookie:c1,body:{id,items:[item]},originHeader:'https://evil.invalid'}),403);
const [o1,o2]=await Promise.all([call('/api/order',{cookie:c1,body:{id,items:[item]}}),call('/api/order',{cookie:c2,body:{id:randomUUID(),items:[{...item,qty:3}]}})]);assertStatus(o1,200);assertStatus(o2,200);assert.equal(o1.data.order.amountCents,3600);
const retry=await call('/api/order',{cookie:c1,body:{id,items:[item]}});assertStatus(retry,200);
assertStatus(await call('/api/order',{cookie:c1,body:{id,items:[{...item,qty:4}]}}),409);
assertStatus(await call('/api/order',{cookie:c2,body:{id,items:[item]}}),409);
assertStatus(await call('/api/order',{cookie:c2,body:{id:randomUUID(),items:[{...item,qty:16}]}}),409);
const overview=await call('/api/admin/status',{cookie:admin});assert.equal(overview.data.orders.length,2);assert.equal(overview.data.amountCents,9000);assert.equal(overview.data.products[0].stock,15);
const revoked=await call('/api/admin/devices/revoke',{cookie:admin,body:{id:issue1.device.id}});assertStatus(revoked,200);
assertStatus(await call('/api/menu',{cookie:c1}),401);assertStatus(await login(issue1),401);assertStatus(await call('/api/order',{cookie:c1,body:{id:randomUUID(),items:[item]}}),401);
assertStatus(await call('/api/menu',{cookie:c2}),200);
const edited=await call('/api/admin/products',{cookie:admin,body:{id:'virtual-americano',name:'虚拟新名称',priceCents:1900,stockDelta:2,reason:'测试入库 2'}});assertStatus(edited,200);
assertStatus(await call('/api/order',{cookie:c2,body:{id:randomUUID(),items:[item]}}),409);
const backup=await call('/api/admin/backup',{cookie:admin});assertStatus(backup,200);assert.equal(backup.data.alg,'A256GCM');assert(!('orders'in backup.data));assert.equal(crypt.open(JSON.stringify(backup.data)).orders.length,2);
const bad={...backup.data,tag:'A'.repeat(22)};assert.throws(()=>crypt.open(JSON.stringify(bad)));
assert.throws(()=>vault(randomBytes(32)).open(JSON.stringify(backup.data)));
assertStatus(await call('/api/logout',{cookie:admin,body:{}}),200);assertStatus(await call('/api/admin/status',{cookie:admin}),401);
now+=30000000;assertStatus(await call('/api/menu',{cookie:c2}),401);
const local=await localVault(issue2.device.id,issue2.code);const draft={deviceId:issue2.device.id,products:menu.data.products,queue:[{id:randomUUID(),items:[item]}]};const localCipher=await local.seal(draft);
assert(!localCipher.includes(issue2.code));assert(!localCipher.includes('virtual-americano'));const same=await localVault(issue2.device.id,issue2.code,JSON.parse(localCipher).salt);assert.deepEqual(await same.open(localCipher),draft);const wrong=await localVault(issue2.device.id,'x'.repeat(43),JSON.parse(localCipher).salt);await assert.rejects(()=>wrong.open(localCipher));
let accesses=[];const fakeGH=githubStore('test-only-'+randomUUID(),crypt,async(url,opts)=>{accesses.push([url,opts.method||'GET']);if(url.endsWith('/chundai-secure-data'))return Response.json({private:false,full_name:'GNIKMORNINGSTAR/chundai-secure-data'});throw Error('must stop')});
await assert.rejects(()=>fakeGH.read());assert.equal(accesses.length,1);
// HTTP smoke check: exact paths, CSP, no secrets in public shell, staff role denial through actual HTTP cookies.
const hStore=memoryStore(crypt,seed());const server=createServer({store:hStore,adminHash:verifier,origin:'http://127.0.0.1',secure:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{const base='http://127.0.0.1:'+server.address().port;const h=await fetch(base+'/admin/');assert.equal(h.status,200);assert.match(h.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert(!(await h.text()).includes(secret));assert.equal((await fetch(base+'/api/admin/status')).status,401);assert.equal((await fetch(base+'/pos/sw.js')).status,200);assert.equal((await fetch(base+'/gateway.mjs')).status,404);assert.equal((await fetch(base+'/init.mjs')).status,404)}
finally{await new Promise(resolve=>server.close(resolve))}
console.log('PASS: unauthorized access, role enforcement, CSRF, no credential disclosure, per-device issue/revoke, concurrent CAS, idempotency, price/stock rejection, encryption/tamper, local queue encryption, logout/expiry, HTTP security and repo privacy');

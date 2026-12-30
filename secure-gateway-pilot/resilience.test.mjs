import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {vault} from './vault.mjs';
import {memoryStore,githubStore} from './store.mjs';
import {createGateway,seed} from './gateway.mjs';
import {adminVerifier} from './auth.mjs';
const crypt=vault(randomBytes(32)), base=memoryStore(crypt,seed());let lose=false,hold=false,resume,at=1800000000000;
const store={read:base.read,write:async(doc,sha)=>{if(hold&&doc.orders.length===2){hold=false;await new Promise(r=>resume=r)}const ok=await base.write(doc,sha);if(lose&&ok&&doc.orders.length===1){lose=false;throw Error('lost success response')}return ok}};
const p='fake-only-admin-'+randomUUID(),origin='https://test.invalid',handler=createGateway({store,adminHash:await adminVerifier(p),origin,now:()=>at});
async function request(path,cookie,body){const r=await handler(new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})}));return {status:r.status,cookie:r.headers.get('set-cookie')?.split(';')[0],data:await r.json()}}
const admin=(await request('/api/login',null,{role:'admin',password:p})).cookie;
const a=(await request('/api/admin/devices',admin,{label:'A',days:1})).data,b=(await request('/api/admin/devices',admin,{label:'B',days:1})).data;
const c=(await request('/api/login',null,{role:'staff',deviceId:a.device.id,password:a.code})).cookie;
const cb=(await request('/api/login',null,{role:'staff',deviceId:b.device.id,password:b.code})).cookie;
const order={id:randomUUID(),items:[{productId:'virtual-americano',qty:1,expectedPriceCents:1800}]};
lose=true;assert.equal((await request('/api/order',c,order)).status,503);assert.equal((await request('/api/order',c,order)).status,200);assert.equal((await base.read()).doc.orders.length,1);
hold=true;const pending=request('/api/order',c,{...order,id:randomUUID()});for(let i=0;i<100&&!resume;i++)await new Promise(r=>setTimeout(r,5));assert(resume);assert.equal((await request('/api/admin/devices/revoke',admin,{id:a.device.id})).status,200);resume();assert.equal((await pending).status,401);assert.equal((await base.read()).doc.orders.length,1);
at+=86400001;assert.equal((await request('/api/menu',cb)).status,401);assert.equal((await request('/api/login',null,{role:'staff',deviceId:b.device.id,password:b.code})).status,401);
let remote=null,count=0;const fake=githubStore('virtual-only-placeholder-'+randomUUID(),crypt,async(url,opts)=>{
 assert(url.startsWith('https://api.github.com/repos/GNIKMORNINGSTAR/chundai-secure-data'));assert(!url.includes('chundai-live'));
 if(url.endsWith('/chundai-secure-data'))return Response.json({private:true,full_name:'GNIKMORNINGSTAR/chundai-secure-data'});
 assert(url.includes('/contents/pilot-rbac/virtual-ledger.enc.json'));
 if(opts.method==='PUT'){const d=JSON.parse(opts.body);assert.equal(d.branch,'main');if(remote&&d.sha!==remote.sha)return Response.json({}, {status:409});if(!remote&&d.sha)return Response.json({}, {status:409});const raw=Buffer.from(d.content,'base64').toString();assert(!raw.includes('virtual-americano'));assert.equal(crypt.open(raw).schema,'chundai-rbac-virtual-v1');remote={content:d.content,sha:String(++count),encoding:'base64',size:Buffer.byteLength(raw)};return Response.json({}, {status:201})}
 return remote?Response.json(remote):Response.json({}, {status:404})
});
assert.equal(await fake.read(),null);assert.equal(await fake.write(seed(),null),true);assert.equal(await fake.read().then(r=>r.sha),'1');assert.equal(await fake.write(seed(),'old'),false);assert.equal(await fake.write(seed(),'1'),true);
console.log('PASS: lost success response retry, revocation during concurrent write, device expiration, private GitHub adapter encrypted CAS');

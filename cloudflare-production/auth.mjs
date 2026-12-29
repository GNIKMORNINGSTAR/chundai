const JSON_HEADERS={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...JSON_HEADERS,...extra}});
const utf8=new TextEncoder();
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
async function eq(a,b){const x=new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(a))),y=new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(b)));let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;}
async function mac(exp,password){const key=await crypto.subtle.importKey('raw',utf8.encode('chundai-prod-session:'+password),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',key,utf8.encode(exp)));}
async function authorized(r,env){const c=(r.headers.get('cookie')||'').match(/(?:^|;\s*)chundai_prod_session=(\d+)\.([a-f0-9]{64})(?:;|$)/);return !!(c&&Number(c[1])>Date.now()&&Number(c[1])<Date.now()+13*3600000&&await eq(c[2],await mac(c[1],env.APP_PASSWORD)));}
async function body(r){if(!(r.headers.get('content-type')||'').startsWith('application/json'))throw Error('JSON required');const s=await r.text();if(s.length>3000)throw Error('request too large');return JSON.parse(s);}

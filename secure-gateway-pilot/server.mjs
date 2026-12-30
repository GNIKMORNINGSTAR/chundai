import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {createGateway} from './gateway.mjs';
import {keyFromEnv,vault} from './vault.mjs';
import {githubStore} from './store.mjs';
const assets=new Map([
 ['/', 'index.html'],['/admin/','admin.html'],['/admin/app.mjs','admin.mjs'],['/pos/','pos.html'],['/pos/app.mjs','pos.mjs'],['/pos/offline.mjs','offline.mjs'],['/pos/sw.js','sw.js'],['/style.css','style.css']
]);
const types={html:'text/html; charset=utf-8',mjs:'text/javascript; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8'};
const hardHeaders={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','permissions-policy':'camera=(), microphone=(), geolocation=()','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"};
export function createServer({store,adminHash,origin,secure=true}){
 const expected=new URL(origin).origin;
 const handler=createGateway({store,adminHash,origin:expected,secure});
 return http.createServer(async(req,res)=>{
  try{
   const path=req.url;
   if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//')||path.length>1024){res.writeHead(400,hardHeaders);res.end();return}
   if(path==='/healthz'&&req.method==='GET'){res.writeHead(200,{...hardHeaders,'content-type':'text/plain; charset=utf-8'});res.end('gateway process ready');return}
   if(path.startsWith('/api/')){
    const chunks=[];let length=0;
    if(!['GET','POST'].includes(req.method)){res.writeHead(405,hardHeaders);res.end();return}
    for await(const chunk of req){length+=chunk.length;if(length>65536){res.writeHead(413,hardHeaders);res.end();return}chunks.push(chunk)}
    const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!=null)headers.set(k,Array.isArray(v)?v.join(','):v);
    const body=Buffer.concat(chunks);
    if(req.method==='GET'&&body.length){res.writeHead(400,hardHeaders);res.end();return}
    const response=await handler(new Request(expected+path,{method:req.method,headers,...(req.method==='POST'?{body}: {})}),{ip:req.socket.remoteAddress});
    res.writeHead(response.status,{...hardHeaders,...Object.fromEntries(response.headers),...(secure?{'strict-transport-security':'max-age=31536000'}:{})});res.end(Buffer.from(await response.arrayBuffer()));return;
   }
   if(req.method!=='GET'||!assets.has(path)){res.writeHead(404,hardHeaders);res.end('Not found');return}
   const file=assets.get(path),body=await readFile(new URL('./web/'+file,import.meta.url));
   res.writeHead(200,{...hardHeaders,'content-type':types[file.split('.').at(-1)],...(secure?{'strict-transport-security':'max-age=31536000'}:{})});res.end(body);
  }catch{if(!res.headersSent)res.writeHead(503,hardHeaders);res.end('Unavailable')}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 // Never use a memory or default password fallback in real service.
 const origin=process.env.ORIGIN||process.env.RENDER_EXTERNAL_URL;
 if(!origin||!origin.startsWith('https://'))throw Error('Configure exact HTTPS ORIGIN behind trusted TLS reverse proxy');
 const crypt=vault(keyFromEnv(process.env.DATA_KEY));
 const store=githubStore(process.env.GITHUB_SERVER_TOKEN,crypt);
 const server=createServer({store,adminHash:process.env.ADMIN_PASSWORD_HASH,origin,secure:true});
 const port=Number(process.env.PORT||8787);if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid port');
 const bind=process.env.GATEWAY_BIND||'127.0.0.1';
 if(!['127.0.0.1','0.0.0.0'].includes(bind)||bind==='0.0.0.0'&&process.env.PLATFORM_TLS_TERMINATED!=='yes')throw Error('External binding requires explicit managed TLS termination');
 server.listen(port,bind,()=>console.log('Virtual gateway listening behind HTTPS reverse proxy'));
}

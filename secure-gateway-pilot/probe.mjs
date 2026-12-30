// Public network probe ONLY. No credentials, accounts, database, or accounting records.
import http from 'node:http';
const port=Number(process.env.PORT||10000);
let last=null,pending=null;
const endpoint='https://api.github.com';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"};
async function githubStatus(){
 if(last&&Date.now()-last.time<30000)return last;
 if(pending)return pending;
 pending=(async()=>{const start=Date.now();try{const r=await fetch(endpoint,{headers:{'Accept':'application/vnd.github+json','User-Agent':'chundai-virtual-network-probe'},redirect:'error',signal:AbortSignal.timeout(7000)});await r.body?.cancel();return {ok:r.ok,status:r.status,milliseconds:Date.now()-start,time:Date.now()}}catch{return {ok:false,status:null,milliseconds:Date.now()-start,time:Date.now()}}})();
 try{last=await pending;return last}finally{pending=null}
}
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>春岱 · 免费云网关连通性测试</title><style>body{font:16px/1.6 system-ui,sans-serif;background:#f3f4fa;color:#323487;margin:0;padding:24px}main{max-width:620px;background:white;padding:28px;border-radius:20px;margin:48px auto}strong{font-size:24px}a{color:#323487}</style><main><p>VANDA COFFEE LAB</p><strong>云网关网络测试</strong><p>如果看到这里，当前设备已成功连接云网关。</p><p>这是独立网络探针，不处理任何真账或密码。</p><p><a href="/github-status">检查云网关到 GitHub API 的连通性</a></p><p>建议在电脑和手机关闭代理后分别打开，记录首屏耗时。</p></main></html>`;
const server=http.createServer(async(req,res)=>{
 if(req.method!=='GET'){res.writeHead(405,headers);res.end();return}
 if(req.url==='/healthz'){res.writeHead(200,{...headers,'Content-Type':'text/plain; charset=utf-8'});res.end('virtual network probe ok');return}
 if(req.url==='/github-status'){const result=await githubStatus();res.writeHead(200,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({purpose:'public network probe only',github:result}));return}
 if(req.url==='/'){res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8'});res.end(html);return}
 res.writeHead(404,headers);res.end('Not found');
});
server.listen(port,'0.0.0.0',()=>console.log('Public virtual network probe ready'));

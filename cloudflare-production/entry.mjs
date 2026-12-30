export async function handle(r,env){
 const u=new URL(r.url),method=r.method,ok=!!(env.DB&&typeof env.APP_PASSWORD==='string'&&env.APP_PASSWORD.length>=16),secured={'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
 const page=(s,status=200)=>new Response(s,{status,headers:secured}),redir=path=>new Response(null,{status:303,headers:{location:path,'cache-control':'no-store'}});
 if(u.pathname==='/api/status'&&method==='GET')return json({mode:'offline-pilot-v17',configured:ok,version:17});
 if(u.pathname==='/offline-sw.js'&&method==='GET')return new Response(OFFLINE_SW,{headers:{'content-type':'application/javascript;charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','service-worker-allowed':'/'}});
 if(!ok)return u.pathname.startsWith('/api/')?json({error:'正式环境尚未配置'},503):page('<meta charset=utf-8><h2>春岱正式站准备中</h2><p>数据库和登录密钥尚未完成配置，请继续使用旧站。</p>',503);
 if(method!=='GET'&&r.headers.get('origin')!==u.origin)return json({error:'invalid origin'},403);
 if(u.pathname==='/login'&&method==='GET')return page(LOGIN);
 if(u.pathname==='/api/login'&&method==='POST'){
  let o;try{o=await body(r)}catch{return json({error:'bad request'},400)}
  if(typeof o?.password!=='string'||o.password.length>512||!await eq(o.password,env.APP_PASSWORD))return json({error:'登录失败'},401);
  const exp=String(Date.now()+12*3600000);return json({ok:true},200,{'set-cookie':`chundai_prod_session=${exp}.${await mac(exp,env.APP_PASSWORD)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200`})
 }
 if(u.pathname==='/api/logout'&&method==='POST')return json({ok:true},200,{'set-cookie':'chundai_prod_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'});
 if(!await authorized(r,env))return u.pathname.startsWith('/api/')?json({error:'请登录'},401):redir('/login');
 try{
  if(u.pathname==='/preview'&&method==='GET')return new Response(PREVIEW_SHELL,{headers:{...secured,'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
  if(u.pathname==='/preview-app'&&method==='GET')return new Response(HTML,{headers:{...secured,'content-security-policy':"sandbox allow-scripts allow-downloads; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; img-src data:; font-src data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"}});
  // Empty production databases cannot receive ordinary operations or demo seeds.
  const initial=await readDoc(env.DB);
  if(u.pathname==='/'&&method==='GET')return initial.rev===0?page(SETUP):page(HTML);
  if(u.pathname==='/offline-shell'&&method==='GET')return initial.rev===0?json({error:'正式账尚未初始化'},409):new Response(HTML,{headers:{...secured,'x-chundai-offline-shell':'1'}});
  if(u.pathname==='/api/stage/state'&&method==='GET')return initial.rev>0?json(initial):json({error:'正式账尚未初始化'},409);
  if((u.pathname==='/api/import/check'||u.pathname==='/api/import/confirm')&&method==='POST'){
    if(initial.rev!==0||Object.keys(initial.wire).length)return json({error:'正式账已初始化，禁止覆盖'},409);
    let p,o;
    try{const text=await r.text();if(text.length>650000||!(r.headers.get('content-type')||'').startsWith('application/json'))throw Error('文件格式或大小无效');o=JSON.parse(text);p=await prepareImport(o.raw)}catch(e){return json({error:e.message||'备份校验失败'},400)}
    if(u.pathname.endsWith('/check'))return json({summary:p.summary,digest:p.digest});
    if(o.digest!==p.digest||o.confirm!==true)return json({error:'需先核验同一份备份'},400);
    if(!await initializeProd(env.DB,p))return json({error:'正式账已初始化，未覆盖'},409);
    const actual=await readDoc(env.DB);
    if(actual.rev!==1||canon(actual.wire)!==canon(p.wire))return json({error:'导入后核验异常，停止使用，保留旧账'},503);
    return json({summary:p.summary,digest:p.digest,rev:actual.rev},201)
  }
  if(u.pathname==='/api/stage/batch'&&method==='POST'){
    if(initial.rev===0)return json({error:'正式账尚未初始化，禁止业务写入'},409);
    let o;try{const s=await r.text();if(s.length>600000||!(r.headers.get('content-type')||'').startsWith('application/json'))throw Error();o=JSON.parse(s)}catch{return json({error:'invalid request'},400)}
    if(o?.id==='chundai-stage-seed-v1'||o?.id==='production-import-v1')return json({error:'reserved operation ID'},400);
    const result=await applyBatch(env.DB,o);return json(result,result.status)
  }
  return json({error:'not found'},404)
 }catch{return json({error:'database unavailable; keep local queue and retry'},503)}
}
export default {fetch:handle};

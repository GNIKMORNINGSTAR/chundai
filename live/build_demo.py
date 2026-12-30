from pathlib import Path
import re,json
root=Path('.')
base=root/'../github-offline-test';base=base if base.exists() else root/'../offline-test'
s=(base/'index.html').read_text()
s=s.replace('chundai_github_demo_v1_','chundai_unified_test_v1_').replace('chundai-github-demo-shell-v1','chundai-unified-test-shell-v2')
s=s.replace("connect-src 'none'","connect-src https://api.github.com")
s=s.replace('春岱 · 离线独立试用（虚拟账）','春岱 · 统一营业试用（虚拟账）')
s=s.replace('春岱 · 离线试用</b>','春岱 · 统一营业试用</b>').replace('仅虚拟数据 · 无正式登录或云同步 · 不得录入真实营业资料','仅虚拟数据 · 加密同步至专属私有仓库的测试路径 · 不得录入真实营业资料')
s=s.replace('本机保存状态','立即同步').replace('测试站无真实云端连接','仅同步虚拟账').replace('无云端连接','重新登录')
# add an independent sign-in/unlock panel within the opaque startup lock.
start=s.index('<div id="prodLock"');end=s.index('<div id="stageBanner"',start)
s=s[:start]+'''<div id="prodLock" style="position:fixed;inset:0;z-index:10000;background:#f4f4fa;display:grid;place-items:center;padding:16px;overflow:auto"><section style="width:min(100%,440px);padding:24px;background:white;border-radius:18px;box-shadow:0 8px 32px #23244918"><h2 style="font-size:22px;color:#323487;margin-bottom:9px">春岱 · 门店经营试用</h2><p class="sig">请使用门店同步码登录。仅虚拟账，不能录入正式数据。</p><form id="unifiedLogin" autocomplete="on"><div class="field" style="margin-top:12px"><label for="testCode">门店同步码</label><input id="testCode" name="password" type="password" autocomplete="current-password" placeholder="请输入门店同步码"></div><div style="display:none"><input id="testToken" type="password"><input id="testPass" type="password"><input id="testInit" type="checkbox"><input id="testRemember" type="checkbox" checked></div></form><p id="prodLockText" role="status" style="font-size:13px;color:#99472b;margin-bottom:10px">请输入同步码登录。</p><button class="btn btn-primary btn-wide" id="testUnlock" type="button">登录</button><button class="btn btn-sm" id="prodPendingExport" style="margin-top:10px">导出本机待传（虚拟记录）</button></section></div>'''+s[end:]
s=s.replace('id="stageLogin" style="display:none"','id="stageLogin"').replace('id="prodLogout" style="display:none"','id="prodLogout"')
s=s.replace('<button class="btn btn-sm" id="demoReset">重置虚拟账</button>','<button class="btn btn-sm" id="demoReset" style="display:none">重置虚拟账</button>')
# Embed browser-safe sync module code in a private closure so identifiers don't collide with original UI.
def mod(name):
 code=(root/name).read_text()
 return re.sub(r'^import .*?;\n','',code,flags=re.M).replace('export ','')
bundle='const GithubSync=(()=>{\n'+ '\n'.join(mod(n) for n in ['merge.mjs','validation.mjs','vault.mjs','github-store.mjs'])+'\nreturn {githubAdapter,openRepository,unlockVault,envelopeHeader};})();\n'
# Place after the script opening containing state functions, before handlers.
needle='function stageJSON(k,def)'
s=s.replace(needle,bundle+'\n'+needle,1)
s=s.replace("function loadState(){if(!stageJSON(STAGE.cache,null)){stageCache({rev:1,wire:toWire(stageFresh())})}return stageRebuild();}","function loadState(){return stageRebuild();}")
s=s.replace("function stageCache(doc){const old=stageJSON(STAGE.cache,null);if(!old||doc.rev>=old.rev)localStorage.setItem(STAGE.cache,JSON.stringify(doc))}","function stageCache(doc){const old=stageJSON(STAGE.cache,null);if(old&&(doc.rev<old.rev||doc.rev===old.rev&&!same(doc.wire,old.wire)))throw Error('远端版本回退或被替换，请先核对');localStorage.setItem(STAGE.cache,JSON.stringify(doc))}")
start=s.index('function syncLineHtml(){');end=s.index('/* ===== 每日自动备份',start)
s=s[:start]+'''let syncSession=null,reconnectCredentials=null,exportAuthorized=false;
const DEVICE_KEY='chundai_unified_test_v1_encrypted_device_auth',DEVICE_CONTEXT='chundai-unified-test-device-auth-v1';
function syncLineHtml(){const bytes=new TextEncoder().encode(JSON.stringify(STAGE.last||{})).byteLength;return 'GitHub 私有库 · 仅虚拟测试 · 待传 '+stagePending().length+' 笔。'+(bytes>1200000?'账务已达安全容量预警，请尽早联系维护人员归档。':'')+' <button class="linkbtn" id="stageBackupBtn">导出虚拟试用记录</button>'}
function syncRefreshLine(){const badge=document.getElementById('stageBadge');if(badge){badge.textContent=(STAGE.err|| (STAGE.ready?'私有库已连接':'离线 / 未授权'))+' · 待传 '+stagePending().length;badge.setAttribute('data-health',STAGE.err?'warn':'ok')}const el=document.getElementById('syncLine');if(el){el.innerHTML=syncLineHtml();const btn=document.getElementById('stageBackupBtn');if(btn)btn.onclick=exportPending}}
function exportPending(){if(!STAGE.unlocked&&!exportAuthorized)return toast('请先用本机口令解锁再导出',true);dl('春岱-虚拟待传-'+TODAY+'.json',JSON.stringify({mode:'unified-virtual-test-only',pending:stagePending(),local:state},null,2),false)}
function syncTouch(){clearTimeout(STAGE.tm);STAGE.tm=setTimeout(()=>stageFlush(),900);syncRefreshLine()}
async function stageApi(){throw Error('此试用仅连接指定的 GitHub 私有仓库')}
async function stageLogin(){pilotGate('请使用本设备授权码和测试账务口令重新解锁');syncSession=null;reconnectCredentials=null;STAGE.ready=false;exportAuthorized=false;syncRefreshLine()}
function lock(reason){pilotGate(reason);document.getElementById('prodLockText').textContent=reason;syncRefreshLine()}
function refreshLocal(){state=stageRebuild();renderAll();syncRefreshLine()}
function markChecked(){localStorage.setItem(OFFLINE_TRUST,JSON.stringify({enabled:true,checkedAt:Date.now()}))}
function transient(e){return !navigator.onLine||e?.name==='TypeError'||e?.name==='AbortError'}
function decodeUnifiedCode(s){if(typeof s!=='string'||!/^CDU1\\.[A-Za-z0-9_-]+$/.test(s)||s.length>1200)throw Error('同步码格式错误');let c;try{c=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.slice(5).replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))))}catch{throw Error('同步码格式错误')}if(c.v!==1||typeof c.token!=='string'||c.token.length<20||c.token.length>512||typeof c.password!=='string'||c.password.length<16||c.password.length>512)throw Error('同步码格式错误');return c;}
async function unlockTest(){
 const B=document.getElementById('testUnlock'),P=document.getElementById('testPass'),T=document.getElementById('testToken'),R=document.getElementById('testRemember'),I=document.getElementById('testInit'),M=document.getElementById('prodLockText');
 let password='',token='',priorProof=false,code=document.getElementById('testCode');B.disabled=true;M.textContent='正在连接门店账务…';
 try{
  const v=decodeUnifiedCode(code.value.trim());password=v.password;token=v.token;
  if(password.length<16)throw Error('同步码格式错误');
  const saved=localStorage.getItem(DEVICE_KEY);if(saved){try{const d=await GithubSync.unlockVault(password,DEVICE_CONTEXT,GithubSync.envelopeHeader(saved).salt),auth=await d.open(saved);priorProof=typeof auth.token==='string'&&auth.token.length>=20;if(priorProof)exportAuthorized=true;if(!token)token=auth.token}catch{if(!token)throw Error('本机口令不正确，请重新输入或重新登录')}}
  if(!token)throw Error('本设备尚未配置授权码');
  try{
    syncSession=await GithubSync.openRepository(GithubSync.githubAdapter(token),password,{initialWire:toWire(stageFresh()),allowSyntheticInit:I.checked===true});
    stageCache(syncSession.initial);STAGE.ready=true;exportAuthorized=true;markChecked();STAGE.err='';
    if(R.checked){const d=await GithubSync.unlockVault(password,DEVICE_CONTEXT);localStorage.setItem(DEVICE_KEY,await d.seal({token}))}else localStorage.removeItem(DEVICE_KEY);
    refreshLocal();if(STAGE.conflict||stageJSON(OFFLINE_CONFLICT,false)){lock('待传存在冲突，请联网核对原记录。');await stageFlush(true)}else{pilotUnlock();await stageFlush();if('serviceWorker' in navigator)demoInstall()}
  }catch(e){
    if(priorProof&&pilotTrusted()&&transient(e)){syncSession=null;reconnectCredentials={token,password};STAGE.ready=false;STAGE.err='离线经营';refreshLocal();pilotUnlock();toast('已用本机加密授权离线解锁，联网后自动补传')}
    else throw e
  }
 }catch(e){STAGE.ready=false;syncSession=null;lock(e.message||'解锁失败，请检查授权码和口令')}
 finally{P.value='';T.value='';code.value='';password='';token='';I.checked=false;B.disabled=false}
}
async function stageFlush(manual=false){
 if(STAGE.busy)return;if(!syncSession&&reconnectCredentials&&navigator.onLine){STAGE.busy=true;try{syncSession=await GithubSync.openRepository(GithubSync.githubAdapter(reconnectCredentials.token),reconnectCredentials.password);stageCache(syncSession.initial);reconnectCredentials=null;STAGE.ready=true;markChecked()}catch(e){STAGE.ready=false;syncSession=null;if(!transient(e)){reconnectCredentials=null;localStorage.removeItem(OFFLINE_TRUST);lock(e.message)}else{STAGE.err='离线经营 · 待传保留'}syncRefreshLine();return}finally{STAGE.busy=false}}if(!syncSession){if(manual)toast('请联网重新登录，待传已保留',true);syncRefreshLine();return}
 if(!navigator.onLine){STAGE.ready=false;STAGE.err='离线经营';syncRefreshLine();return}
 STAGE.busy=true;syncRefreshLine();try{
  const out=await syncSession.flush(stagePending());stageCache({rev:out.rev,wire:out.wire});
  for(const id of out.ack)localStorage.removeItem(STAGE.op+id);
  STAGE.rev=out.rev;STAGE.ready=true;markChecked();
  if(out.conflict){STAGE.conflict=true;localStorage.setItem(OFFLINE_CONFLICT,'true');lock('待传冲突：'+out.conflict.error+'；已保留原始记录');return}
  localStorage.removeItem(OFFLINE_CONFLICT);STAGE.conflict=false;STAGE.err='';
  const editing=document.activeElement&&['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName),modal=document.querySelector('.mask.on,dialog[open],.overlay');
  if(!editing&&!modal)refreshLocal();pilotUnlock();if(manual)toast('虚拟账同步成功，云端版本 '+out.rev)
 }catch(e){STAGE.ready=false;if([401,403,404].includes(e.status)||!transient(e)){localStorage.removeItem(OFFLINE_TRUST);syncSession=null;lock(e.message||'同步失败，待传保留')}else if(pilotTrusted()){STAGE.err='网络异常 · 待传保留';pilotUnlock()}else{lock('暂时无法同步，请重新联网授权')}if(manual)toast(STAGE.err,true)}
 finally{STAGE.busy=false;syncRefreshLine()}
}
async function demoInstall(){
 if(!('serviceWorker' in navigator))return toast('浏览器不支持离线页面缓存',true);
 const button=document.getElementById('offlineEnable');button.disabled=true;
 try{const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'});const w=reg.installing||reg.waiting||reg.active;if(!w)throw Error('未安装离线页面');if(w.state!=='activated')await Promise.race([new Promise((resolve,reject)=>{w.addEventListener('statechange',()=>{if(w.state==='activated')resolve();if(w.state==='redundant')reject(Error('安装失败'))});if(w.state==='activated')resolve()}),new Promise((_,reject)=>setTimeout(()=>reject(Error('离线准备超时')),15000))]);const cache=await caches.open('chundai-unified-test-shell-v2');const shell=await cache.match(new URL('./index.html',location.href).href);if(!shell)throw Error('页面未缓存');button.textContent='离线页面已准备';toast('离线页面已准备；断网后用记住本机授权码的口令解锁')}catch{toast('离线页面准备失败，请保持联网',true)}finally{button.disabled=false}
}
function syncBoot(){
 document.getElementById('unifiedLogin').addEventListener('submit',e=>{e.preventDefault();unlockTest()});
 STAGE.ready=false;STAGE.unlocked=false;exportAuthorized=false;
 document.getElementById('testUnlock').onclick=unlockTest;document.getElementById('prodPendingExport').onclick=exportPending;
 document.getElementById('stageSync').onclick=()=>stageFlush(true);document.getElementById('offlineEnable').onclick=demoInstall;document.getElementById('stageLogin').onclick=stageLogin;
 document.getElementById('prodLogout').onclick=()=>{if(stagePending().length)return toast('仍有待传虚拟账，先同步或导出',true);syncSession=null;reconnectCredentials=null;localStorage.removeItem(DEVICE_KEY);localStorage.removeItem(OFFLINE_TRUST);localStorage.removeItem(STAGE.cache);localStorage.removeItem(STAGE.local);location.reload()};
 window.addEventListener('online',()=>stageFlush());window.addEventListener('offline',()=>{STAGE.ready=false;STAGE.err='离线经营';syncRefreshLine()});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&STAGE.unlocked)stageFlush()});
 setInterval(()=>{if(!document.hidden&&STAGE.unlocked)stageFlush()},120000);syncRefreshLine()
}
'''+s[end:]
s=s.replace('STAGE.unlocked=true;STAGE.ready=true;\nbind();','STAGE.unlocked=false;STAGE.ready=false;\nbind();')
s=s.replace("GitHub Pages 离线试用 · 仅虚拟账，不连接正式数据库。","GitHub 私有仓库加密同步 · 只用虚拟账。")
s=s.replace('本机虚拟试用','虚拟同步试用').replace('虚拟账 · 不上传','虚拟账 · 未连接').replace('仅虚拟数据 · 加密同步至专属私有仓库的测试路径 · 不得录入真实营业资料','仅虚拟试用 · 不得录入正式营业资料')

s=s.replace('chundai_unified_test_v1_', 'chundai_unified_live_v1_').replace('chundai-unified-test-shell-v2','chundai-unified-live-shell-v5').replace('chundai-unified-test-device-auth-v1','chundai-unified-live-device-auth-v1')
s=s.replace('CDU1','CDU2')
s=s.replace('春岱 · 统一营业试用（虚拟账）','春岱 · 门店经营').replace('春岱 · 门店经营试用','春岱 · 门店经营').replace('春岱 · 统一营业试用','春岱 · 门店经营').replace('请使用门店同步码登录。仅虚拟账，不能录入正式数据。','请使用门店同步码登录。各设备共用营业账。').replace('虚拟账 · 未连接','账务 · 未连接').replace('仅同步虚拟账','立即同步').replace('仅虚拟试用 · 不得录入正式营业资料','仅供门店可信设备使用').replace('导出本机待传（虚拟记录）','导出本机待传记录').replace('GitHub 私有库 · 仅虚拟测试 · 待传','GitHub 私有库 · 待传').replace('导出虚拟试用记录','导出待传记录').replace('春岱-虚拟待传-','春岱-待传-').replace('unified-virtual-test-only','unified-live-recovery').replace('此试用仅连接指定的 GitHub 私有仓库','此入口仅连接指定的 GitHub 私有仓库').replace('本设备授权码和测试账务口令','门店同步码').replace('虚拟账同步成功','账务同步成功').replace('仍有待传虚拟账','仍有待传账务').replace('GitHub 私有仓库加密同步 · 只用虚拟账。','GitHub 私有仓库加密同步。').replace('当前独立入口下单只记录本机虚拟账务。','正式订单先本机保存，确认云端同步后其他设备可见。')
s=s.replace('试用版不导入真实数据','首次迁移由维护人员核对').replace('虚拟试用禁止导入真实账务','正式账禁止整库覆盖，请联系维护人员核对恢复')
s=s.replace("JSON.stringify({mode:'github-demo-only',local:state},null,1)","JSON.stringify(state,null,1)").replace('春岱-虚拟试用账-','春岱-数据备份-').replace('仅虚拟试用账已下载','完整账务备份已下载')
s=s.replace("const PREVIEW=location.pathname==='/preview-app';","const PREVIEW=false;")
s=re.sub(r"const stageFresh=\(\)=>\{.*?return s\};","const stageFresh=()=>previewEmpty();",s,count=1)
s=s.replace("openRepository(GithubSync.githubAdapter(token),password,{initialWire:toWire(stageFresh()),allowSyntheticInit:I.checked===true})","openRepository(GithubSync.githubAdapter(token),password)")
s=s.replace('id="demoReset" style="display:none">重置虚拟账','id="demoReset" style="display:none">重置（不启用）')
startguide=s.index(" {label:'准备与导入'")
endguide=s.index(" {label:'商品与品类'",startguide)
s=s[:startguide]+''' {label:'登录与备份',title:'所有营业设备共用一份账',intro:'先联网输入门店同步码，核对云端账务后再开始记账。',items:['各端共用门店同步码；仅在有系统密码保护的可信设备上使用，不公开分享。','登录后准备离线页面；网络不稳时先核对本机缓存及待传笔数。恢复网络后自动补传，直到待传为0。','右上角「数据」可导出完整 JSON 备份和 Excel CSV；发生冲突时先导出原始待传，不要清除浏览器数据。'],note:'正式站不允许整库覆盖。首次迁移及恢复由维护人员核对，旧站只能作为历史备份。',view:'data',action:'打开数据面板'},
'''+s[endguide:]
s=s.replace('<button class="btn" id="impJson">首次迁移由维护人员核对</button>','<button class="btn" id="impJson" style="display:none">首次迁移由维护人员核对</button>')
# clean hidden synthetic init field from UI behavior; retained placeholder input for shared handler, never passed to adapter
# user-facing note takes offline security boundary seriously
Path('index.html').write_text(s)

sw=(base/'sw.js').read_text().replace('chundai-github-demo-shell-v1','chundai-unified-test-shell-v2')
sw=sw.replace("return await fetch(r,{signal:ctl.signal})","const res=await fetch(r,{signal:ctl.signal});if(!res.ok)throw Error('shell unavailable');return res")
Path('sw.js').write_text(sw.replace('chundai-unified-test-shell-v2','chundai-unified-live-shell-v5'))

# Reproducible UI-only update transforms. Existing GitHub ledger format and local storage keys remain unchanged.
import subprocess,sys
for transform in ('sync-menu-transform.py','mobile-checkout-transform.py','settings-center-transform.py','display-density-transform.py','extended-density-transform.py','remember-device-transform.py','clean-ui-transform.py','persistent-login-transform.py'):
 subprocess.run([sys.executable,transform,'index.html'],check=True)

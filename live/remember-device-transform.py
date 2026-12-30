from pathlib import Path
import sys,re
p=Path(sys.argv[1]);s=p.read_text()
def one(a,b):
 global s
 if s.count(a)!=1:raise RuntimeError(str(s.count(a))+' '+a[:100])
 s=s.replace(a,b,1)
one('<div style="display:none"><input id="testToken" type="password"><input id="testPass" type="password"><input id="testInit" type="checkbox"><input id="testRemember" type="checkbox" checked></div>','<div style="display:none"><input id="testToken" type="password"><input id="testPass" type="password"><input id="testInit" type="checkbox"></div><label style="display:flex;align-items:center;gap:8px;margin:12px 0;color:var(--ink);font-size:13px"><input type="checkbox" id="testRemember" checked style="width:18px;height:18px">记住此设备（仅可信设备）</label><p style="font-size:11px;color:var(--muted);line-height:1.5">刷新后自动恢复登录。共用或公共电脑请取消勾选。</p>')
module=(Path(__file__).parent/'remember-device.mjs').read_text().replace('export ','')
one("let syncSession=null,reconnectCredentials=null,exportAuthorized=false;",module+"""
const RememberedDevice=createRememberedDeviceStore(createIndexedRememberBackend(typeof indexedDB==='undefined'?null:indexedDB),crypto);
let loginBusy=false;
let syncSession=null,reconnectCredentials=null,exportAuthorized=false;
""")
# Display actual recoverable status on permanent failure.
one("async function stageLogin(){pilotGate('请使用门店同步码重新解锁');syncSession=null;reconnectCredentials=null;STAGE.ready=false;exportAuthorized=false;syncRefreshLine()}","async function stageLogin(){if(STAGE.busy||loginBusy)return toast('同步正在进行，请稍后重试',true);try{await RememberedDevice.clear()}catch{return toast('无法清除本机记忆授权，请稍后重试',true)}pilotGate('请使用门店同步码重新解锁');syncSession=null;reconnectCredentials=null;STAGE.ready=false;exportAuthorized=false;syncRefreshLine()}")
one("async function unlockTest(){","async function unlockTest(remembered=null){\n if(loginBusy||STAGE.unlocked)return;loginBusy=true;")
one("const v=decodeUnifiedCode(code.value.trim());password=v.password;token=v.token;","const v=remembered||decodeUnifiedCode(code.value.trim());if(!rememberedValid(v))throw Error('同步码格式错误');password=v.password;token=v.token;")
one("priorProof=typeof auth.token==='string'&&auth.token.length>=20;if(priorProof)exportAuthorized=true;if(!token)token=auth.token","priorProof=auth.token===token;if(priorProof)exportAuthorized=true")
one("if(R.checked){const d=await GithubSync.unlockVault(password,DEVICE_CONTEXT);localStorage.setItem(DEVICE_KEY,await d.seal({token}))}else localStorage.removeItem(DEVICE_KEY);","if(R.checked||remembered){const d=await GithubSync.unlockVault(password,DEVICE_CONTEXT);localStorage.setItem(DEVICE_KEY,await d.seal({token}));if(!remembered&&RememberedDevice.available){try{await RememberedDevice.remember({token,password})}catch{toast('已登录，但本机记住授权失败，下次需重新输入',true)}}}else{localStorage.removeItem(DEVICE_KEY);try{await RememberedDevice.clear()}catch{toast('旧本机记忆授权未能清除，请退出登录后再试',true)}}")
one("if(priorProof&&pilotTrusted()&&transient(e)){syncSession=null;reconnectCredentials={token,password};STAGE.ready=false;STAGE.err='离线经营';refreshLocal();pilotUnlock();toast('已用本机加密授权离线解锁，联网后自动补传')}","if(priorProof&&pilotTrusted()&&transient(e)){syncSession=null;reconnectCredentials={token,password};STAGE.ready=false;STAGE.err='离线经营';refreshLocal();pilotUnlock();if(!remembered&&R.checked&&RememberedDevice.available){try{await RememberedDevice.remember({token,password})}catch{}}toast('已用本机加密授权离线解锁，联网后自动补传')}")
one("}catch(e){STAGE.ready=false;syncSession=null;lock(e.message||'解锁失败，请检查授权码和口令')}","}catch(e){STAGE.ready=false;syncSession=null;if(remembered&&[401,403,404].includes(e.status)){try{await RememberedDevice.clear()}catch{}localStorage.removeItem(OFFLINE_TRUST)}lock(e.message||'解锁失败，请检查授权码和口令')}")
one("finally{P.value='';T.value='';code.value='';password='';token='';I.checked=false;B.disabled=false}","finally{P.value='';T.value='';code.value='';password='';token='';I.checked=false;B.disabled=false;loginBusy=false}")
one("syncSession=await GithubSync.openRepository(GithubSync.githubAdapter(token),password);","if(!navigator.onLine)throw TypeError('设备当前离线');\n    syncSession=await GithubSync.openRepository(GithubSync.githubAdapter(token),password);")
# Keep login visible on unknown/corrupted browser storage; never use any unverified cache on a first login.
one('function syncBoot(){','''async function restoreRememberedDevice(){
 if(!RememberedDevice.available)return;
 let saved;try{saved=await RememberedDevice.load()}catch{try{await RememberedDevice.clear()}catch{}return}
 const input=document.getElementById('testCode');if(saved&&!loginBusy&&!STAGE.unlocked&&!input.value){document.getElementById('testRemember').checked=true;await unlockTest(saved)}
}
async function forgetOnRevoked(e){if([401,403,404].includes(e?.status)){try{await RememberedDevice.clear()}catch{}localStorage.removeItem(OFFLINE_TRUST)}}
function syncBoot(){''')
one("document.getElementById('testUnlock').onclick=unlockTest;","document.getElementById('testUnlock').onclick=()=>unlockTest();")
one("document.getElementById('prodLogout').onclick=()=>{if(stagePending().length)return toast('仍有待传账务，先同步或导出',true);syncSession=null;reconnectCredentials=null;localStorage.removeItem(DEVICE_KEY);localStorage.removeItem(OFFLINE_TRUST);localStorage.removeItem(STAGE.cache);localStorage.removeItem(STAGE.local);location.reload()};","document.getElementById('prodLogout').onclick=async()=>{if(STAGE.busy||loginBusy||stagePending().length)return toast('同步中或仍有待传账务，先完成同步再退出',true);try{await RememberedDevice.clear()}catch{return toast('无法清除本机记忆授权，请稍后重试',true)}syncSession=null;reconnectCredentials=null;exportAuthorized=false;localStorage.removeItem(DEVICE_KEY);localStorage.removeItem(OFFLINE_TRUST);localStorage.removeItem(STAGE.cache);localStorage.removeItem(STAGE.local);location.reload()};")
one("setInterval(()=>{if(!document.hidden&&STAGE.unlocked)stageFlush()},120000);syncRefreshLine()","setInterval(()=>{if(!document.hidden&&STAGE.unlocked)stageFlush()},120000);syncRefreshLine();restoreRememberedDevice()")
# On an explicit remote authentication failure, disable remembered sign-in. Preserve operations/data.
one("if(!transient(e)){reconnectCredentials=null;localStorage.removeItem(OFFLINE_TRUST);lock(e.message)}","if(!transient(e)){reconnectCredentials=null;localStorage.removeItem(OFFLINE_TRUST);await forgetOnRevoked(e);lock(e.message)}")
one("if([401,403,404].includes(e.status)||!transient(e)){localStorage.removeItem(OFFLINE_TRUST);syncSession=null;lock(e.message||'同步失败，待传保留')}","if([401,403,404].includes(e.status)||!transient(e)){localStorage.removeItem(OFFLINE_TRUST);await forgetOnRevoked(e);syncSession=null;lock(e.message||'同步失败，待传保留')}")
# Prevent stale offline shell after feature update.
s=s.replace('chundai-unified-live-shell-v2','chundai-unified-live-shell-v3')
s=s.replace('离线页面已准备；断网后用记住本机授权码的口令解锁','离线页面已准备；可信设备可自动恢复本机授权')
p.write_text(s)

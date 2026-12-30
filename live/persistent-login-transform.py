from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
def one(a,b):
 global s
 if s.count(a)!=1:raise RuntimeError(str(s.count(a))+' '+a[:100])
 s=s.replace(a,b,1)
one("function transient(e){return !navigator.onLine||e?.name==='TypeError'||e?.name==='AbortError'}","""function transient(e){return !navigator.onLine||e?.name==='TypeError'||e?.name==='AbortError'||e?.retryable===true||e?.status===408||e?.status===429||e?.status>=500}
function authorizationDenied(e){return !transient(e)&&[401,403,404].includes(e?.status)}
function requestDurableStorage(){try{navigator.storage?.persist?.().catch(()=>{})}catch{}}
function loginRestoring(show){const form=document.getElementById('unifiedLogin'),btn=document.getElementById('testUnlock');form.style.display=show?'none':'';btn.style.display=show?'none':'';if(show)document.getElementById('prodLockText').textContent='正在恢复本机登录…'}
""")
one("if(!token)throw Error('本设备尚未配置授权码');\n  try{","""if(!token)throw Error('本设备尚未配置授权码');
  // Previously verified trusted browser: open the local ledger immediately.
  // Network refresh runs independently; confirmed revocation or ledger conflict still locks.
  if(remembered&&priorProof&&pilotTrusted()){
    reconnectCredentials={token,password};STAGE.ready=false;STAGE.err='正在连接云端';refreshLocal();
    if(pilotUnlock()){syncRefreshLine();await stageFlush();if('serviceWorker' in navigator&&STAGE.unlocked)demoInstall(true);return}
    reconnectCredentials=null;
  }
  try{""")
one("try{await RememberedDevice.remember({token,password})}catch{toast('已登录，但本机记住授权失败，下次需重新输入',true)}","try{await RememberedDevice.remember({token,password});requestDurableStorage()}catch{toast('已登录，但浏览器未保存本机授权，请检查存储设置',true)}")
one("if(remembered&&[401,403,404].includes(e.status))","if(remembered&&authorizationDenied(e))")
one("if([401,403,404].includes(e.status)||!transient(e))","if(authorizationDenied(e)||!transient(e))")
one("if([401,403,404].includes(e?.status))","if(authorizationDenied(e))")
one("""async function restoreRememberedDevice(){
 if(!RememberedDevice.available)return;
 let saved;try{saved=await RememberedDevice.load()}catch{try{await RememberedDevice.clear()}catch{}return}
 const input=document.getElementById('testCode');if(saved&&!loginBusy&&!STAGE.unlocked&&!input.value){document.getElementById('testRemember').checked=true;await unlockTest(saved)}
}""","""let restoreBusy=false,restoreRetry=false;
async function restoreRememberedDevice(){
 if(!RememberedDevice.available||restoreBusy||loginBusy||STAGE.unlocked||document.getElementById('testCode').value)return;
 restoreBusy=true;restoreRetry=false;loginRestoring(true);
 let saved=null;
 try{
   try{saved=await RememberedDevice.load()}catch(e){
      if(e.invalidRemembered){try{await RememberedDevice.clear()}catch{}document.getElementById('prodLockText').textContent='本机授权已损坏，请重新登录'}
      else{restoreRetry=true;document.getElementById('prodLockText').textContent='暂时无法读取本机授权，稍后自动重试';}
      return;
   }
   const input=document.getElementById('testCode');
   if(saved&&!loginBusy&&!STAGE.unlocked&&!input.value){
     document.getElementById('testRemember').checked=true;await unlockTest(saved);
   }else if(!saved){document.getElementById('prodLockText').textContent=''}
 }finally{restoreBusy=false;loginRestoring(false)}
}""")
one("}catch(e){STAGE.ready=false;syncSession=null;if(remembered&&authorizationDenied(e))", "}catch(e){STAGE.ready=false;syncSession=null;if(remembered&&transient(e))restoreRetry=true;if(remembered&&authorizationDenied(e))")
one("setInterval(()=>{if(!document.hidden&&STAGE.unlocked)stageFlush()},120000);", "setInterval(()=>{if(!document.hidden){if(STAGE.unlocked)stageFlush();else if(restoreRetry&&navigator.onLine)restoreRememberedDevice()}},120000);")
# Retry connecting when throttled; no input required on network recovery.
one("window.addEventListener('online',()=>stageFlush());","window.addEventListener('online',()=>{if(STAGE.unlocked||reconnectCredentials)stageFlush();else restoreRememberedDevice()});")
p.write_text(s)

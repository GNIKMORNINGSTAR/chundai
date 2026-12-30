from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
def one(a,b):
 global s
 if s.count(a)!=1:raise RuntimeError(str(s.count(a))+' '+a[:100])
 s=s.replace(a,b,1)
one('<p class="sig">请使用门店同步码登录。各设备共用营业账。</p>','')
one('<p style="font-size:11px;color:var(--muted);line-height:1.5">刷新后自动恢复登录。共用或公共电脑请取消勾选。</p>','')
one('role="status" style="font-size:13px;color:#99472b;margin-bottom:10px">请输入同步码登录。</p>','role="status" aria-live="polite" style="font-size:13px;color:#99472b;margin-bottom:10px"></p>')
one('<button class="btn btn-sm" id="prodPendingExport" style="margin-top:10px">导出本机待传记录</button>','<button class="btn btn-sm" id="prodPendingExport" hidden style="margin-top:10px">导出未同步备份</button>')
one('<div class="panel" id="backWarn" style="padding: 11px 13px; border-color: rgba(185, 143, 82, 0.45);">','<div class="panel" id="backWarn" style="display:none;padding: 11px 13px; border-color: rgba(185, 143, 82, 0.45);">')
one('id="backWarnTxt">还没导出过备份。手机浏览器清缓存会把记账一起清掉，先导一份存到微信或网盘。','id="backWarnTxt">当前设备有未同步账务，请勿清除浏览器数据。')
one('data-goto="data" style="flex:none">去备份</button>','data-goto="data" style="flex:none">查看同步</button>')
start=s.index('    <div class="sync-actions">',s.index('<section class="sync-card"'))
end=s.index('\n</div>\n\n',start)
s=s[:start]+'''    <div class="sync-actions">
      <button class="btn btn-primary btn-sm" id="stageSync" title="立即同步">立即同步</button>
    </div>
    <details class="device-more"><summary>设备维护</summary><div class="sync-actions">
      <button class="btn btn-sm" id="offlineEnable">准备离线页面</button>
      <button class="btn btn-sm" id="stageLogin">重新登录</button>
      <button class="btn btn-sm" id="prodLogout">退出登录</button>
      <button class="btn btn-sm" id="demoReset" hidden style="display:none">重置（不启用）</button>
    </div></details>
  </section>
  <button type="button" id="normNames" hidden style="display:none">统一商品名称</button>'''+s[end:]
one('</head>','''<style>
#prodLockText:empty,#syncLine:empty{display:none!important}#prodPendingExport[hidden],#offlineEnable[hidden],#normNames[hidden]{display:none!important}
#prodPendingExport{width:100%;margin-top:12px;background:#fff6e7;color:#8a541b;border-color:#ead3ab}
#prodLock input[type="checkbox"]{accent-color:#323487}
#stageBanner .sync-actions{grid-template-columns:1fr 1fr;margin-top:6px}
#stageBanner>.sync-actions{grid-template-columns:1fr}
.device-more{margin-top:11px;padding-top:8px;border-top:1px solid var(--line);color:var(--muted);font-size:12px}.device-more summary{padding:7px 0;cursor:pointer}
</style></head>''')
start=s.index('function syncLineHtml()')
end=s.index('function exportPending()',start)
s=s[:start]+'''function syncLineHtml(){const bytes=new TextEncoder().encode(JSON.stringify(STAGE.last||{})).byteLength,pending=stagePending().length;let html='';if(bytes>1200000)html+='<div>账务容量接近上限，请联系维护人员归档。</div>';if(pending)html+='<div>有 '+pending+' 笔待同步记录。请勿清除浏览器数据。 <button class="linkbtn" id="stageBackupBtn">导出恢复备份</button></div>';return html;}
function updatePendingWarning(){const el=document.getElementById('backWarn'),text=document.getElementById('backWarnTxt'),n=stagePending().length;if(!el||!text)return;const show=STAGE.unlocked&&n>0&&(!STAGE.ready||!!STAGE.err||STAGE.conflict);el.style.display=show?'':'none';if(show)text.textContent='有 '+n+' 笔账务尚未同步。暂勿清除浏览器数据。'}
function syncRefreshLine(){const pending=stagePending().length,failed=!!STAGE.err&&!STAGE.busy,attention=STAGE.unlocked&&(failed||!STAGE.ready||pending>0);const status=STAGE.err?(STAGE.err+(pending?' · 待同步 '+pending+' 笔':'')):STAGE.busy?'正在同步…':STAGE.ready?(pending?'待同步 '+pending+' 笔':'同步正常'):'未连接';const badge=document.getElementById('stageBadge');if(badge){badge.textContent=status;badge.setAttribute('data-health',attention?'warn':STAGE.unlocked?'ok':'idle')}const dataBtn=document.getElementById('btnData');if(dataBtn){dataBtn.setAttribute('data-sync-alert',attention?'true':'false');dataBtn.setAttribute('title',status)}const el=document.getElementById('syncLine');if(el){el.innerHTML=syncLineHtml();const btn=document.getElementById('stageBackupBtn');if(btn)btn.onclick=exportPending}const rescue=document.getElementById('prodPendingExport');if(rescue)rescue.hidden=pending===0;updatePendingWarning()}
'''+s[end:]
a=s.index('  const backWarnEl=',s.index('function renderDash(){'))
b=s.index('  const pref=TODAY.slice(0,7);',a)
s=s[:a]+'  updatePendingWarning();\n'+s[b:]
a=s.index('  const saved=state.savedAt?',s.index('function renderData(){'))
b=s.index('  syncRefreshLine();',a)
s=s[:a]+'''  const bk=state.settings&&state.settings.lastBackupAt?new Date(state.settings.lastBackupAt):null;
  const bkTxt=bk?('上次导出备份：'+bk.toLocaleDateString('zh-CN')):'尚未导出完整备份';
  $('#storeInfo').innerHTML='<div>'+bkTxt+'</div><div id="syncLine" style="margin-top:5px">'+syncLineHtml()+'</div>';
'''+s[b:]
one("if('serviceWorker' in navigator)demoInstall()","if('serviceWorker' in navigator)demoInstall(true)")
one("async function demoInstall(){","async function demoInstall(silent=false){")
one("if(!('serviceWorker' in navigator))return toast('浏览器不支持离线页面缓存',true);","if(!('serviceWorker' in navigator)){if(!silent)toast('浏览器不支持离线页面缓存',true);return}")
one("button.textContent='离线页面已准备';toast('离线页面已准备；可信设备可自动恢复本机授权')}catch{toast('离线页面准备失败，请保持联网',true)}finally{button.disabled=false}","button.textContent='离线页面已准备';button.hidden=true;if(!silent)toast('离线页面已准备')}catch{button.hidden=false;if(!silent)toast('离线页面准备失败，请保持联网',true)}finally{button.disabled=false}")
one("document.getElementById('offlineEnable').onclick=demoInstall;","document.getElementById('offlineEnable').onclick=()=>demoInstall();")
# Status text only appears when necessary.
one("pilotGate('请使用门店同步码重新解锁');syncSession=null;","pilotGate('');document.getElementById('prodLockText').textContent='';syncSession=null;")
# Keep the delayed backup feature disabled; remove confusing claims about automatic local downloads.
s=s.replace('chundai-unified-live-shell-v3','chundai-unified-live-shell-v5')
p.write_text(s)

from pathlib import Path
import sys,re
p=Path(sys.argv[1]);s=p.read_text()
def one(old,new):
 global s
 if s.count(old)!=1: raise RuntimeError(f"Expected one occurrence, got {s.count(old)}: {old[:100]}")
 s=s.replace(old,new,1)
start=s.index('<div id="stageBanner"')
end=s.index('<div id="previewPanel"',start)
original=s[start:end]
assert 'id="stageSync"' in original
s=s[:start]+s[end:]
menu='''<section class="sync-card" id="stageBanner" aria-label="同步与设备">
    <div class="sync-head"><b id="stageTitle">同步与设备</b><span id="stageBadge" class="sync-pill" role="status">账务 · 未连接</span></div>
    <div class="sync-actions">
      <button class="btn btn-primary btn-sm" id="stageSync" title="立即同步">立即同步</button>
      <button class="btn btn-sm" id="offlineEnable">准备离线页面</button>
      <button class="btn btn-sm" id="stageLogin">重新登录</button>
      <button class="btn btn-sm" id="prodLogout">退出登录</button>
      <button class="btn btn-sm" id="demoReset" style="display:none">重置（不启用）</button>
    </div><div class="mini" style="margin-top:8px;color:var(--muted)">仅在可信设备使用。联网时自动同步，未同步账务保留在本机。</div>
  </section>'''
one('<div class="dp-note" id="storeInfo"></div>','<div class="dp-note" id="storeInfo"></div>\n  '+menu)
one('存这台设备的浏览器里，不上传','本机缓存 · 私有云账仓同步')
# Replace previous strip-specific rules. Keep the button status subtle when all is well.
s=re.sub(r'#stageBanner\{position:relative!important;.*?\}\n#stageBanner b\{.*?\}\s*#stageBadge\{.*?\}\n#stageBanner \.btn\{.*?\}', '''#stageBanner.sync-card{display:block;position:static;margin:12px 0 10px;border:1px solid var(--line);border-radius:12px;background:var(--card);padding:12px;color:var(--ink)}
.sync-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:7px;margin-bottom:10px;font-size:13px}
.sync-pill{max-width:100%;white-space:normal;overflow-wrap:anywhere;font-size:11px;border-radius:10px;padding:4px 7px;color:#285b45;background:#e6f4eb}
.sync-pill[data-health="warn"]{background:#fff1d9;color:#80591d}.sync-pill[data-health="idle"]{background:#eef0f5;color:#51566a}
.sync-actions{display:grid;grid-template-columns:1fr 1fr;gap:7px}.sync-actions .btn{min-height:38px;font-size:12px;white-space:normal;padding:4px 8px}
#btnData[data-sync-alert="true"]::after{content:"";width:7px;height:7px;display:inline-block;margin-left:5px;border-radius:50%;background:#ffcc69;box-shadow:0 0 0 1px #a87025}
''',s,count=1)
s=s.replace('#stageBanner{font-size:11px!important;padding:5px 10px!important}','')
old="""function syncRefreshLine(){const badge=document.getElementById('stageBadge');if(badge){badge.textContent=(STAGE.err|| (STAGE.ready?'私有库已连接':'离线 / 未授权'))+' · 待传 '+stagePending().length;badge.setAttribute('data-health',STAGE.err?'warn':'ok')}const el=document.getElementById('syncLine');if(el){el.innerHTML=syncLineHtml();const btn=document.getElementById('stageBackupBtn');if(btn)btn.onclick=exportPending}}"""
new="""function syncRefreshLine(){const pending=stagePending().length,failed=!!STAGE.err&&!STAGE.busy,attention=STAGE.unlocked&&(failed||!STAGE.ready||pending>0);const status=(STAGE.err|| (STAGE.ready?'私有库已连接':'离线 / 未授权'))+' · 待传 '+pending;const badge=document.getElementById('stageBadge');if(badge){badge.textContent=status;badge.setAttribute('data-health',attention?'warn':STAGE.unlocked?'ok':'idle')}const dataBtn=document.getElementById('btnData');if(dataBtn){dataBtn.setAttribute('data-sync-alert',attention?'true':'false');dataBtn.setAttribute('title',status)}const el=document.getElementById('syncLine');if(el){el.innerHTML=syncLineHtml();const btn=document.getElementById('stageBackupBtn');if(btn)btn.onclick=exportPending}}"""
one(old,new)
# Keep status panel accessible while avoiding one extra overlay during explicit relogin.
one("document.getElementById('stageLogin').onclick=stageLogin;","document.getElementById('stageLogin').onclick=()=>{dpOpen(false);stageLogin()};")
p.write_text(s)

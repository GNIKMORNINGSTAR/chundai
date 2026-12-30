from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
def one(a,b):
 global s
 if s.count(a)!=1:raise RuntimeError(str(s.count(a))+" "+a[:100])
 s=s.replace(a,b,1)
css='''<style>
/* Display preference is device-local; keep interactive targets usable. */
body[data-display-density="compact"] .wrap{padding-inline:12px}
body[data-display-density="compact"] .view-head{margin-bottom:9px;gap:6px}
body[data-display-density="compact"] .view-head h2{font-size:clamp(18px,4.5vw,21px)}
body[data-display-density="compact"] :is(.panel,.receipt){padding:12px;border-radius:12px}
body[data-display-density="compact"] .panel-head h3{font-size:14px}
body[data-display-density="compact"] :is(.dashboard-grid,.sell-grid,.skus,.cart-list){gap:8px}
body[data-display-density="compact"] .sku{min-height:64px;padding:8px}
body[data-display-density="compact"] .sku .n{font-size:13px}
body[data-display-density="compact"] .sku .p{font-size:13px}
body[data-display-density="compact"] .cart-row{padding:8px}
body[data-display-density="compact"] .gear-card{gap:6px;padding:9px 4px}
body[data-display-density="compact"] .tbl th,body[data-display-density="compact"] .tbl td{padding:5px;font-size:12px}
body[data-display-density="compact"] .r-main{font-size:clamp(28px,7vw,35px)}
body[data-display-density="compact"] .r-lines>div{padding:7px}
body[data-display-density="compact"] .r-lines dd{font-size:17px}
body[data-display-density="compact"] .trend svg{height:120px;max-height:120px}
body[data-display-density="compact"] .settings-hub-card{min-height:66px;padding:9px}
body[data-display-density="comfortable"] :is(.panel,.receipt){padding:20px}
body[data-display-density="comfortable"] .view-head h2{font-size:24px}
body[data-display-density="comfortable"] .panel-head h3{font-size:17px}
body[data-display-density="comfortable"] :is(.dashboard-grid,.skus,.cart-list){gap:12px}
body[data-display-density="comfortable"] .sku{min-height:89px;padding:12px;font-size:15px}
body[data-display-density="comfortable"] .tbl td,body[data-display-density="comfortable"] .tbl th{padding:10px 7px;font-size:14px}
body[data-display-density="comfortable"] .cart-row{padding:12px}
body[data-display-density="comfortable"] .r-main{font-size:43px}
body[data-display-density="comfortable"] .r-lines dd{font-size:21px}
@media(max-width:760px){
 body[data-display-density="compact"] #view-sell .sku{min-height:64px}
 body[data-display-density="compact"] .inventory-head{padding:9px}
 body[data-display-density="compact"] #view-dash .dashboard-grid{gap:8px}
 body[data-display-density="comfortable"] :is(.panel,.receipt){padding:16px}
 body[data-display-density="comfortable"] .r-main{font-size:36px}
 body[data-display-density="comfortable"] .r-lines dd{font-size:19px}
 body[data-display-density] #mobileCheckoutSubmit,body[data-display-density] #submitOrder{min-height:46px}
 body[data-display-density] #view-sell .cart-controls button{min-width:38px;min-height:38px}
}
.density-options{display:grid;gap:8px;margin:16px 0}.density-option{display:flex;align-items:center;justify-content:space-between;text-align:left;gap:12px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);padding:12px;min-height:60px;cursor:pointer}.density-option[aria-pressed=true]{background:#ececf8;border-color:#888ac8;color:#323487}.density-option span{min-width:0}.density-option small{display:block;color:var(--muted);margin-top:3px}.density-option b{font-size:14px}.density-preview{color:var(--muted);font-size:12px;line-height:1.6}
</style>'''
one('</head>',css+'</head>')
one("  {id:'nav',title:'导航名称和顺序'","  {id:'density',title:'显示缩放',desc:'紧凑、标准、舒适三档，仅本设备',kind:'设置',run:()=>openDisplayDensity()},\n  {id:'nav',title:'导航名称和顺序'")
js="""/* ================= 本机显示缩放 ================= */
const DISPLAY_DENSITY_KEY='chundai_unified_live_v1_display_density_v1';
const DISPLAY_DENSITY_MODES=['compact','standard','comfortable'];
function displayDensity(){
 let value;try{value=localStorage.getItem(DISPLAY_DENSITY_KEY)}catch{}
 return DISPLAY_DENSITY_MODES.includes(value)?value:(window.innerWidth<=760?'compact':'standard');
}
function applyDisplayDensity(){document.body.setAttribute('data-display-density',displayDensity())}
function setDisplayDensity(value){
 if(!DISPLAY_DENSITY_MODES.includes(value))return false;
 try{localStorage.setItem(DISPLAY_DENSITY_KEY,value)}catch{toast('本机显示设置未能保存',true);return false}
 applyDisplayDensity();return true;
}
function openDisplayDensity(){
 const modal=overlay('<div class="sheet-head"><h3>显示缩放</h3><button type="button" class="linkbtn" id="densityClose">关闭</button></div><p class="density-preview">根据手机或电脑屏幕调整内容密度。确认下单、输入框等关键操作保持易点击；不会修改任何营业账。仅此设备有效。</p><div class="density-options"><button type="button" class="density-option" data-density-choice="compact"><span><b>紧凑 · 约90%</b><small>减少卡片和表格留白，适合手机开单</small></span><strong>›</strong></button><button type="button" class="density-option" data-density-choice="standard"><span><b>标准 · 100%</b><small>保留原来的界面间距</small></span><strong>›</strong></button><button type="button" class="density-option" data-density-choice="comfortable"><span><b>舒适 · 约110%</b><small>适当放大数据与行距，便于阅读</small></span><strong>›</strong></button></div><button type="button" class="btn btn-wide" id="densityReset">恢复设备默认</button>');
 const draw=()=>{const current=displayDensity();modal.querySelectorAll('[data-density-choice]').forEach(el=>{const selected=el.getAttribute('data-density-choice')===current;el.setAttribute('aria-pressed',String(selected));el.querySelector('strong').textContent=selected?'✓':'›'})};
 modal.querySelector('#densityClose').onclick=()=>{modal.remove();openSettingsCenter()};modal.querySelector('#densityReset').onclick=()=>{try{localStorage.removeItem(DISPLAY_DENSITY_KEY);applyDisplayDensity();draw();toast('已恢复设备默认')}catch{toast('未能恢复设置',true)}};
 modal.addEventListener('click',e=>{const choice=e.target.closest('[data-density-choice]');if(choice&&setDisplayDensity(choice.getAttribute('data-density-choice')))draw()});
 draw();
}
"""
one('/* ================= 自定义中心 ================= */',js+'\n/* ================= 自定义中心 ================= */')
one('renderNav();\nrenderAll();\nautoBkInit();','renderNav();\napplyDisplayDensity();\nwindow.addEventListener(\'resize\',applyDisplayDensity);\nrenderAll();\nautoBkInit();')
p.write_text(s)

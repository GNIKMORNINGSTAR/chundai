from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
def one(a,b):
 global s
 if s.count(a)!=1:raise RuntimeError(str(s.count(a))+" "+a[:100])
 s=s.replace(a,b,1)
a=s.index('<style>\n/* Display preference is device-local; keep interactive targets usable. */')
b=s.index('</style>',a)+len('</style>')
css='''<style>
/* Continuous content density; layout reflows rather than visually scaling controls. */
body[data-display-density]{--density-ratio:1;--density-panel:16px;--density-gap:10px;font-size:clamp(13px,calc(15px * var(--density-ratio)),18px)}
body[data-display-density] .wrap{padding-inline:clamp(7px,calc(16px * var(--density-ratio)),22px)}
body[data-display-density] .view-head{margin-bottom:clamp(6px,calc(13px * var(--density-ratio)),16px);gap:clamp(5px,calc(10px * var(--density-ratio)),12px)}
body[data-display-density] .view-head h2{font-size:clamp(17px,calc(22px * var(--density-ratio)),27px)}
body[data-display-density] :is(.panel,.receipt){padding:clamp(8px,calc(16px * var(--density-ratio)),21px)}
body[data-display-density] .panel-head h3{font-size:clamp(13px,calc(16px * var(--density-ratio)),20px)}
body[data-display-density] :is(.dashboard-grid,.sell-grid,.skus,.cart-list){gap:clamp(5px,calc(10px * var(--density-ratio)),13px)}
body[data-display-density] .sku{min-height:clamp(58px,calc(72px * var(--density-ratio)),90px);padding:clamp(6px,calc(10px * var(--density-ratio)),13px)}
body[data-display-density] .sku :is(.n,.p){font-size:clamp(12px,calc(14px * var(--density-ratio)),17px)}
body[data-display-density] .cart-row{padding:clamp(6px,calc(10px * var(--density-ratio)),13px)}
body[data-display-density] .tbl :is(th,td){padding:clamp(4px,calc(7px * var(--density-ratio)),10px);font-size:clamp(12px,calc(13px * var(--density-ratio)),16px)}
body[data-display-density] .r-main{font-size:clamp(26px,calc(37px * var(--density-ratio)),45px)}
body[data-display-density] .r-lines>div{padding:clamp(5px,calc(9px * var(--density-ratio)),12px)}
body[data-display-density] .r-lines dd{font-size:clamp(15px,calc(20px * var(--density-ratio)),24px)}
body[data-display-density] .trend svg{height:clamp(110px,calc(150px * var(--density-ratio)),180px);max-height:180px}
body[data-display-density] .settings-hub-card{min-height:clamp(64px,calc(76px * var(--density-ratio)),94px);padding:clamp(7px,calc(11px * var(--density-ratio)),14px)}
/* Coffee inventory: scale both grid footprint and internal padding; never truncate inventory values. */
body[data-display-density] #beanGrid{grid-template-columns:repeat(auto-fit,minmax(min(100%,calc(166px * var(--density-ratio))),1fr));gap:clamp(5px,calc(8px * var(--density-ratio)),11px);align-items:stretch;margin-top:clamp(5px,calc(10px * var(--density-ratio)),12px)!important}
body[data-display-density] #beanGrid .bean{padding:clamp(5px,calc(9px * var(--density-ratio)),13px);min-width:0;min-height:64px;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;border-radius:clamp(7px,calc(11px * var(--density-ratio)),14px)}
body[data-display-density] #beanGrid .bean .bh{align-items:flex-start;gap:clamp(4px,calc(7px * var(--density-ratio)),9px)}
body[data-display-density] #beanGrid .bean h4{font-size:clamp(12px,calc(14px * var(--density-ratio)),18px);line-height:1.25;overflow-wrap:anywhere;letter-spacing:0}
body[data-display-density] #beanGrid .bean .bno{font-size:clamp(10px,calc(12px * var(--density-ratio)),15px);padding:1px clamp(3px,calc(5px * var(--density-ratio)),7px);line-height:1.4;letter-spacing:0;border-radius:5px}
body[data-display-density] #beanGrid .bean>.mini{font-size:clamp(10px,calc(11px * var(--density-ratio)),13px);line-height:1.25;margin:3px 0!important;overflow-wrap:anywhere}
body[data-display-density] #beanGrid .bean .lv{margin-top:clamp(4px,calc(6px * var(--density-ratio)),8px);padding-top:clamp(4px,calc(6px * var(--density-ratio)),8px);gap:3px;grid-template-columns:repeat(3,minmax(0,1fr))}
body[data-display-density] #beanGrid .bean .lv dt{font-size:clamp(10px,calc(11px * var(--density-ratio)),13px);line-height:1.2}
body[data-display-density] #beanGrid .bean .lv dd{font-size:clamp(12px,calc(15px * var(--density-ratio)),18px);line-height:1.15;margin-top:2px;overflow-wrap:anywhere}
body[data-display-density] #beanGrid .bean .lv dd small{display:inline-block;font-size:clamp(9px,calc(10px * var(--density-ratio)),12px);margin:0 0 0 1px}
body[data-display-density] #beanGrid .empty{grid-column:1/-1}
@media(max-width:760px){
 body[data-display-density] #view-sell .sku{min-height:clamp(58px,calc(72px * var(--density-ratio)),90px)}
 body[data-display-density] .inventory-head{padding:clamp(7px,calc(12px * var(--density-ratio)),15px)}
 body[data-display-density] #mobileCheckoutSubmit,body[data-display-density] #submitOrder{min-height:46px}
 body[data-display-density] #view-sell .cart-controls button{min-width:38px;min-height:38px}
}
.density-preview{color:var(--muted);font-size:13px;line-height:1.6}
.density-slider-row{margin:14px 0 8px;display:flex;justify-content:space-between;align-items:center;gap:8px}
.density-slider-row output{font-size:28px;font-weight:750;color:#324a96;font-variant-numeric:tabular-nums}
#densitySlider{display:block;width:100%;height:44px;accent-color:#334b97;cursor:pointer;touch-action:pan-y}
.density-presets{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:10px 0 18px}
.density-presets button{min-height:44px;padding:6px 3px;font-size:13px}
.density-presets button[aria-pressed="true"]{background:#eaf0ff;border-color:#8297cc;color:#2c4695}
.density-hint{display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin:0 0 8px}
</style>'''
s=s[:a]+css+s[b:]
one("desc:'紧凑、标准、舒适三档，仅本设备'","desc:'70%–120% 连续缩放，仅本设备'")
a=s.index('/* ================= 本机显示缩放 ================= */')
b=s.index('/* ================= 自定义中心 ================= */',a)
js="""/* ================= 本机显示缩放 ================= */
const DISPLAY_DENSITY_KEY='chundai_unified_live_v1_display_density_v1';
const DISPLAY_DENSITY_OLD={compact:90,standard:100,comfortable:110};
function normalizeDisplayDensity(value){
 if(Object.prototype.hasOwnProperty.call(DISPLAY_DENSITY_OLD,value))return DISPLAY_DENSITY_OLD[value];
 if(typeof value!=='number'&&(typeof value!=='string'||!/^\\d{2,3}$/.test(value)))return null;
 const n=Number(value);return Number.isInteger(n)&&n>=70&&n<=120?n:null;
}
function displayDensity(){
 let value;try{value=localStorage.getItem(DISPLAY_DENSITY_KEY)}catch{}
 return normalizeDisplayDensity(value)??(window.innerWidth<=760?85:100);
}
function applyDisplayDensity(value=displayDensity()){
 const n=normalizeDisplayDensity(value)??displayDensity();
 document.body.setAttribute('data-display-density',String(n));
 document.body.style?.setProperty?.('--density-ratio',String(n/100));
}
function setDisplayDensity(value){
 const n=normalizeDisplayDensity(value);if(n===null)return false;
 try{localStorage.setItem(DISPLAY_DENSITY_KEY,String(n))}catch{toast('本机显示设置未能保存',true);return false}
 applyDisplayDensity(n);return true;
}
function openDisplayDensity(){
 const modal=overlay('<div class="sheet-head"><h3>显示缩放</h3><button type="button" class="linkbtn" id="densityClose">关闭</button></div><p class="density-preview">拖动滑块调整内容和卡片密度，范围 70%–120%。咖啡豆库存会随屏幕宽度自动安排更多列。下单与关键操作保持易点击，设置仅保存在当前设备，不改变任何营业账。</p><div class="density-slider-row"><label for="densitySlider">内容缩放</label><output id="densityValue" for="densitySlider">100%</output></div><input id="densitySlider" type="range" min="70" max="120" step="1" value="100" aria-label="内容缩放百分比"><div class="density-hint"><span>70% · 更多内容</span><span>120% · 大字阅读</span></div><div class="density-presets"><button type="button" class="btn" data-density-choice="70">70%</button><button type="button" class="btn" data-density-choice="85">85%</button><button type="button" class="btn" data-density-choice="100">100%</button><button type="button" class="btn" data-density-choice="120">120%</button></div><button type="button" class="btn btn-wide" id="densityReset">恢复设备默认</button>');
 const slider=modal.querySelector('#densitySlider'),output=modal.querySelector('#densityValue');
 const draw=(n=displayDensity())=>{slider.value=String(n);slider.setAttribute('aria-valuetext',n+'%');output.textContent=n+'%';modal.querySelectorAll('[data-density-choice]').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.getAttribute('data-density-choice'))===n)))};
 slider.oninput=()=>{const n=normalizeDisplayDensity(slider.value);if(n!==null){draw(n);applyDisplayDensity(n)}};
 slider.onchange=()=>{if(!setDisplayDensity(slider.value))applyDisplayDensity();draw()};
 modal.querySelector('#densityClose').onclick=()=>{applyDisplayDensity();modal.remove();openSettingsCenter()};
 modal.querySelector('#densityReset').onclick=()=>{try{localStorage.removeItem(DISPLAY_DENSITY_KEY);applyDisplayDensity();draw();toast('已恢复设备默认')}catch{toast('未能恢复设置',true)}};
 modal.addEventListener('click',e=>{if(e.target===modal){applyDisplayDensity();return;}const choice=e.target.closest('[data-density-choice]');if(choice&&setDisplayDensity(choice.getAttribute('data-density-choice')))draw()});
 draw();
}
"""
s=s[:a]+js+'\n'+s[b:]
# Resize handler gets an Event; normalizeDisplayDensity gracefully falls back.
p.write_text(s)

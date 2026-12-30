from pathlib import Path
import sys
if len(sys.argv)!=2: raise SystemExit('usage: settings-center-transform.py path/to/index.html')
p=Path(sys.argv[1]); s=p.read_text()
if 'function openSettingsCenter(){' in s: raise SystemExit('settings center already installed')
def replace(old,new,n=1):
 global s
 if s.count(old)!=n: raise SystemExit(f'Unexpected anchor count: {old!r}: {s.count(old)} (wanted {n})')
 s=s.replace(old,new)
replace('⚙ 自定义</button>', '⚙ 自定义</button>',2)
css='''<style>
/* 集中设置入口：复用原有编辑器，不新增业务数据或复制设置字段。 */
.settings-hub-mask{align-items:center;padding:12px;z-index:88}
.settings-hub-mask .settings-hub-sheet{max-width:760px!important;width:100%;max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);border-radius:16px;padding:0;overflow:auto;box-shadow:0 18px 64px #0c193a3d}
.settings-hub-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:18px 22px 12px;border-bottom:1px solid var(--line)}
.settings-hub-head h3{font-family:inherit;font-size:22px;margin:3px 0 0}
.settings-hub-caption{font-size:12px;line-height:1.55;color:#6c7687;margin-top:5px}
.settings-hub-close{width:42px;height:42px;border:1px solid var(--line);border-radius:10px;color:inherit;background:transparent;font-size:24px;cursor:pointer;flex:none}
.settings-hub-content{padding:6px 22px 22px}
.settings-hub-group{margin-top:18px}
.settings-hub-group h4{font-size:13px;font-weight:750;color:#455b83;letter-spacing:.035em;margin:0 0 8px}
.settings-hub-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.settings-hub-card{height:100%;display:flex;align-items:center;gap:9px;text-align:left;width:100%;min-height:70px;background:var(--card);color:inherit;border:1px solid var(--line);border-radius:11px;padding:11px 12px;cursor:pointer}
.settings-hub-card:hover,.settings-hub-card:focus-visible{border-color:#6f92cf;background:#edf3ff;outline:none}
.settings-hub-text{flex:1;min-width:0}
.settings-hub-text b{display:block;font-size:14px;font-weight:700;line-height:1.45}
.settings-hub-text small{display:block;font-size:11.5px;line-height:1.5;color:#63738c;margin-top:3px}
.settings-hub-arrow{color:#365ca3;font-size:20px}
.settings-hub-tag{font-size:10px;line-height:1.4;color:#365ca3;background:#edf3ff;border-radius:4px;padding:3px 5px;flex:none}
.settings-hub-note{margin:16px 0 0;font-size:12px;line-height:1.6;color:#6a7488}
@media(max-width:600px){.settings-hub-mask{padding:6px;align-items:flex-end}.settings-hub-mask .settings-hub-sheet{max-height:calc(100vh - 12px);max-height:calc(100dvh - 12px);border-radius:14px}.settings-hub-head{padding:14px 14px 10px}.settings-hub-content{padding:3px 14px 16px}.settings-hub-grid{gap:6px}.settings-hub-card{padding:9px;min-height:85px;align-items:flex-start;gap:4px}.settings-hub-text b{font-size:13px}.settings-hub-text small{font-size:11px}.settings-hub-tag{display:none}}
@media(max-width:350px){.settings-hub-grid{grid-template-columns:1fr}.settings-hub-card{min-height:60px;align-items:center}}
</style>
'''
replace('</head>',css+'</head>')
js="""/* ================= 自定义中心 ================= */
const SETTINGS_HUB_GROUPS=[
 {title:'01 · 页面与显示',items:[
  {id:'nav',title:'导航名称和顺序',desc:'模块名称、顺序、常驻显示，仅本设备',kind:'设置',run:()=>openNavSettings()},
  {id:'dash',title:'看板统计口径',desc:'按期间查看营业额，调整图表时间粒度',kind:'页面',run:()=>setView('dash')},
  {id:'gear-view',title:'器具分类显示',desc:'显示名称与排序，不改变核算类别',kind:'设置',run:()=>settingsHubOpen('goods','gearViewSettings')}
 ]},
 {title:'02 · 商品与销售',items:[
  {id:'sale-cats',title:'销售品类',desc:'新增、改名、排序，管理销售分类',kind:'设置',run:()=>settingsHubOpen('price','priceCategorySettings')},
  {id:'price',title:'商品资料与价目',desc:'编辑商品名称、分类及售价；查看关联',kind:'页面',run:()=>setView('price')},
  {id:'sku',title:'新增商品',desc:'建立新的商品与价格规格',kind:'编辑',run:()=>settingsHubOpen('price','newSku')},
  {id:'bom',title:'商品配方 / BOM',desc:'按商品配置确定的用料与单位换算',kind:'页面',run:()=>setView('recipe')}
 ]},
 {title:'03 · 库存与器具',items:[
  {id:'bean',title:'咖啡豆资料',desc:'维护豆种名称等资料，不直接改库存',kind:'设置',run:()=>settingsHubOpen('bean','beanSettings')},
  {id:'bean-stock',title:'咖啡豆库存',desc:'查看入库、拆包与盘点的原始记录',kind:'页面',run:()=>setView('bean')},
  {id:'materials',title:'物料品类',desc:'新增、改名和排序物料分类',kind:'设置',run:()=>settingsHubOpen('parts','partCatSettings')},
  {id:'lots',title:'物料与采购批次',desc:'选择物料查看资料、库存及有效期',kind:'页面',run:()=>setView('parts')},
  {id:'new-material',title:'新增物料',desc:'登记品名、单位与分类',kind:'编辑',run:()=>settingsHubOpen('parts','newPart')},
  {id:'use',title:'耗用明细',desc:'按日期、物料、来源查找并检查记录',kind:'页面',run:()=>setView('use')},
  {id:'goods',title:'器具设备资料',desc:'卡片管理器具、设备与盘点信息',kind:'页面',run:()=>setView('goods')}
 ]},
 {title:'04 · 帮助与数据',items:[
  {id:'guide',title:'新手指引',desc:'从设置商品到日常开单的操作说明',kind:'帮助',run:()=>openGuide()},
  {id:'data',title:'数据与备份',desc:'检查记录统计，找到已有导出与同步入口',kind:'页面',run:()=>setView('data')}
 ]}
];
function settingsHubOpen(view,control){
  setView(view);
  const button=document.getElementById(control);
  if(button&&!button.disabled)button.click();
}
function openSettingsCenter(){
 const existing=document.getElementById('settingsHubModal');if(existing){existing.querySelector('#settingsHubClose')?.focus();return;}
 const html='<div class="settings-hub-head"><div><div class="settings-hub-caption">VANDA LAB · 自定义</div><h3 id="settingsHubTitle">自定义中心</h3><div class="settings-hub-caption">调整显示方式，也可以集中进入商品、库存及配方的资料编辑。</div></div><button type="button" class="settings-hub-close" id="settingsHubClose" aria-label="关闭自定义中心">×</button></div><div class="settings-hub-content">'+SETTINGS_HUB_GROUPS.map(group=>'<section class="settings-hub-group"><h4>'+group.title+'</h4><div class="settings-hub-grid">'+group.items.map(item=>'<button type="button" class="settings-hub-card" data-settings-action="'+item.id+'"><span class="settings-hub-text"><b>'+item.title+'</b><small>'+item.desc+'</small></span><span class="settings-hub-tag">'+item.kind+'</span><span class="settings-hub-arrow" aria-hidden="true">›</span></button>').join('')+'</div></section>').join('')+'<p class="settings-hub-note">这里仅整理入口；打开编辑器不会保存变更。页面显示与经营资料的保存规则仍按原功能执行。</p></div>';
 const modal=overlay(html);modal.id='settingsHubModal';modal.classList.add('settings-hub-mask');
 const sheet=modal.querySelector('.sheet');sheet.classList.add('settings-hub-sheet');
 sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','settingsHubTitle');
 const closeButton=modal.querySelector('#settingsHubClose');
 const returnFocus=()=>document.querySelector('[data-nav-settings]')?.focus();
 const close=()=>{modal.remove();returnFocus();};
 closeButton.onclick=close;
 modal.addEventListener('click',e=>{if(e.target===modal){returnFocus();return;}const button=e.target.closest('[data-settings-action]');if(!button)return;const item=SETTINGS_HUB_GROUPS.flatMap(group=>group.items).find(item=>item.id===button.getAttribute('data-settings-action'));if(item){modal.remove();item.run();}});
 modal.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
  if(e.key==='Tab'){const buttons=[...modal.querySelectorAll('button')],first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
 });
 closeButton.focus();
}
"""
replace('function openNavSettings(){',js+'\nfunction openNavSettings(){')
replace("if(e.target.closest('[data-nav-settings]')){openNavSettings();return;}","if(e.target.closest('[data-nav-settings]')){openSettingsCenter();return;}")
p.write_text(s)

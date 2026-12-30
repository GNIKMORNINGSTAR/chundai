from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
if 'id="mobileCheckout"' in s:
    print('Already patched'); sys.exit(0)
def replace(old,new):
    global s
    if s.count(old)!=1: raise SystemExit('Expected one anchor: '+old[:130])
    s=s.replace(old,new,1)
css='''<style>
/* Mobile checkout mirrors the original order controls (one submission path). */
#mobileCheckout{display:none}
@media(max-width:959px){
  #view-sell.on #mobileCheckout:not([hidden]){position:fixed;display:flex;align-items:center;gap:10px;left:0;right:0;bottom:0;z-index:25;padding:8px max(12px,env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));background:#fff;border-top:1px solid #dce3ef;box-shadow:0 -4px 20px rgba(30,50,91,.12)}
  #view-sell.on:has(#mobileCheckout:not([hidden])){padding-bottom:calc(96px + env(safe-area-inset-bottom))}
  #mobileCheckoutInfo{min-width:0;flex:1;display:flex;flex-direction:column;align-items:flex-start;gap:2px;border:0;background:transparent;color:var(--ink);padding:3px 0;text-align:left;cursor:pointer}
  #mobileCheckoutInfo small{font-size:11px;color:#65748b}
  #mobileCheckoutTotal{color:var(--blue,#323487);font-size:21px;font-weight:700;line-height:1.1;overflow-wrap:anywhere}
  #mobileCheckoutSubmit{flex:0 0 auto;min-height:46px;min-width:112px;margin:0;font-size:14px;white-space:nowrap}
  #mobileCheckoutSubmit:disabled{opacity:.5;cursor:not-allowed}
  body:has(.mask.on,dialog[open],#dpMask.on) #view-sell.on #mobileCheckout,
  body:has(#bkBar[style*="display: flex"]) #view-sell.on #mobileCheckout{visibility:hidden;pointer-events:none}
  #orderPanel{scroll-margin-top:110px;scroll-margin-bottom:95px}
}
</style>'''
replace('</head>',css+'</head>')
replace('''  </div>
</section>

<!-- ===== 视图：配方 ===== -->''','''  </div>
  <div id="mobileCheckout" hidden aria-label="快捷结算">
    <button type="button" id="mobileCheckoutInfo" aria-label="查看本次订单"><small id="mobileCheckoutCount">0 件 · 查看订单 ↑</small><strong id="mobileCheckoutTotal">¥0.00</strong></button>
    <button type="button" class="btn btn-primary" id="mobileCheckoutSubmit" disabled>确认下单</button>
  </div>
</section>

<!-- ===== 视图：配方 ===== -->''')
replace("$('#ordHint').style.color=issue?'#a32f32':'';", """$('#ordHint').style.color=issue?'#a32f32':'';
 const bar=$('#mobileCheckout'),quick=$('#mobileCheckoutSubmit');bar.hidden=!lines.length;$('#mobileCheckoutCount').textContent=lines.reduce((n,x)=>n+x.qty,0)+' 件 · 查看订单 ↑';$('#mobileCheckoutTotal').textContent=$('#ordTotal').textContent;quick.disabled=$('#submitOrder').disabled;quick.textContent=issue?'库存不足 / 待核对':'确认下单';quick.title=issue||'确认下单';""")
replace("$('#submitOrder').onclick=submitOrder;", """$('#submitOrder').onclick=submitOrder;
  $('#mobileCheckoutInfo').onclick=()=>$('#cartJump').click();
  $('#mobileCheckoutSubmit').onclick=()=>{if(view==='sell'&&basket.length&&!$('#submitOrder').disabled)$('#submitOrder').click()};""")
p.write_text(s)
print('Mobile checkout added; original submitOrder untouched.')

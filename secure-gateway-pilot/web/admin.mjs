const $=id=>document.getElementById(id), status=s=>{$('status').textContent=s};
const node=(tag,t,cls)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;return e};
const btn=(label,fn)=>{const b=node('button',label);b.type='button';b.addEventListener('click',fn);return b};
const currency=c=>'¥'+(Number(c)/100).toFixed(2);
let busy=false,active=false,epoch=0;
async function api(path,body){const r=await fetch(path,{method:body===undefined?'GET':'POST',cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(15000),...(body===undefined?{}:{headers:{'content-type':'application/json'},body:JSON.stringify(body)})});if(!r.ok){let j={};try{j=await r.json()}catch{};const e=Error(j.error||'接口不可用');e.status=r.status;throw e}return r.json()}
function hideCode(){$('deviceCode').textContent='';$('deviceId').textContent='';$('codeBox').hidden=true;}
function clear(){epoch++;active=false;hideCode();$('panel').hidden=true;$('login').hidden=false;$('password').value='';for(const x of ['metrics','devices','products','orders','audit'])$(x).replaceChildren()}
function error(e){if(e.status===401||e.status===403)clear();status(e.message||'操作未确认，请刷新核对')}
async function run(f){if(busy)return;busy=true;try{await f()}catch(e){error(e)}finally{busy=false}}
function metric(label,value){const x=node('div',null,'tile metric');x.append(node('span',label),node('strong',value));return x}
async function refresh(){
 const revision=epoch;const d=await api('/api/admin/status');if(revision!==epoch)return;active=true;$('login').hidden=true;$('panel').hidden=false;status('已验证管理员身份 · 云端账务 v'+d.rev);
 $('metrics').replaceChildren(metric('累计虚拟营业额',currency(d.amountCents)),metric('已确认订单',d.orders.length),metric('有效设备',d.devices.filter(x=>x.active).length),metric('账务版本',d.rev));
 $('devices').replaceChildren(...d.devices.map(d=>{const c=node('div',null,'card');c.append(node('strong',d.label),node('p',d.active?'有效':'已撤销'),node('p','编号 '+d.id),node('p','到期 '+d.expiresAt.slice(0,10)));if(d.active)c.append(btn('撤销设备',()=>{if(confirm('撤销 '+d.label+'？未同步订单保留在原设备。'))run(async()=>{await api('/api/admin/devices/revoke',{id:d.id});hideCode();await refresh()})}));return c}));
 $('products').replaceChildren(...d.products.map(p=>{const card=node('div',null,'card');card.append(node('h3',p.name),node('p','当前 '+currency(p.priceCents)+' · 结存 '+p.stock));const name=node('input'),price=node('input'),delta=node('input'),reason=node('input');name.value=p.name;name.maxLength=60;price.type='number';price.min='0';price.step='0.01';price.value=(p.priceCents/100).toFixed(2);delta.type='number';delta.value='0';reason.placeholder='调整原因（必填）';reason.maxLength=120;for(const [label,input] of [['商品名',name],['售价（元）',price],['库存调整数量',delta],['原因',reason]]){const x=node('label',label);x.append(input);card.append(x)}card.append(btn('保存设置',()=>run(async()=>{await api('/api/admin/products',{id:p.id,name:name.value,priceCents:Math.round(Number(price.value)*100),stockDelta:Number(delta.value),reason:reason.value});await refresh()})));return card}));
 $('orders').replaceChildren(...d.orders.slice().reverse().map(o=>{const x=node('div',null,'row');x.append(node('strong',currency(o.amountCents)+' · '+o.items.map(i=>i.name+' × '+i.qty).join('、')),node('p',o.at+' · 设备 '+o.deviceId+' · '+o.id));return x}));if(!d.orders.length)$('orders').append(node('p','暂无虚拟订单'));
 $('audit').replaceChildren(...d.audit.map(a=>node('div',a.at+' · '+a.event+' · '+a.actor+' · '+JSON.stringify(a.details),'row')));
}
$('loginForm').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const password=$('password').value;$('password').value='';await api('/api/login',{role:'admin',password});await refresh()})});
$('refresh').addEventListener('click',()=>run(refresh));$('issue').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const r=await api('/api/admin/devices',{label:$('label').value,days:Number($('days').value)});$('deviceId').textContent=r.device.id;$('deviceCode').textContent=r.code;$('codeBox').hidden=false;$('label').value='';await refresh()})});
$('hideCode').addEventListener('click',hideCode);
$('logout').addEventListener('click',()=>run(async()=>{try{await api('/api/logout',{});clear();status('已退出，服务端会话已注销')}catch{clear();status('已清除本机显示；网络不可用，服务端会话将在30分钟内到期')}}));
$('backup').addEventListener('click',()=>run(async()=>{const r=await fetch('/api/admin/backup',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(15000)});if(!r.ok){let e=Error('下载未授权或失败');e.status=r.status;throw e}const url=URL.createObjectURL(await r.blob());const a=node('a');a.href=url;a.download='春岱-虚拟账-密文.enc.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)}));
window.addEventListener('pagehide',clear);run(async()=>{try{const m=await api('/api/me');if(m.role==='admin')await refresh();else{clear();status('当前为店员身份，后台数据未返回')}}catch{status('请先登录管理员账号')}});

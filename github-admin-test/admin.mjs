import {githubAdapter,openRepository} from '../github-sync-test/github-store.mjs';
import {summarize,readOnlyFetch} from './model.mjs';
const $=id=>document.getElementById(id);
let session=null,model=null,raw=null,page=0,epoch=0,idle=null,busy=false;
const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
const money=n=>'¥'+Number(n||0).toFixed(2);
const status=s=>{$('status').textContent=s};
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;return e};
const replace=(id,children)=>$(id).replaceChildren(...children);
function row(values){const r=make('tr');for(const v of values)r.append(make('td',v));return r}
function activate(){clearTimeout(idle);if(session)idle=setTimeout(()=>lock('已自动锁定，请重新连接'),600000)}
document.addEventListener('pointerdown',activate);document.addEventListener('keydown',activate);
function lock(message='工作台已锁定，已清除当前会话') {epoch++;session=null;model=null;raw=null;busy=false;clearTimeout(idle);$('token').value='';$('pass').value='';$('query').value='';$('dashboard').hidden=true;$('controls').hidden=true;$('gate').hidden=false;$('connect').disabled=false;for(const id of ['metrics','sales','stock','receipts'])replace(id,[]);status(message)}
function paint(){
 const metrics=[['累计营业额',money(model.amount)],['订单数',fmt.format(model.orders)],['商品销售数量',fmt.format(model.quantity)],['商品种类',fmt.format(model.products)],['物料种类',fmt.format(model.parts)],['账务版本',String(model.rev)],['已确认操作',fmt.format(model.receipts.length)]];
 replace('metrics',metrics.map(([label,value])=>{const e=make('div',null,'metric');e.append(make('span',label),make('strong',value));return e}));
 replace('stock',model.stock.length?model.stock.map(r=>row([r.bean,({bulk:'散装（g）','100':'100g 整袋（袋）','500':'500g 整袋（袋）'})[r.tier]||r.tier,fmt.format(r.qty)])):[row(['暂无库存流水','—','—'])]);
 replace('receipts',model.receipts.length?model.receipts.slice(0,30).map(r=>make('div','v'+r.rev+' · '+r.id,'receipt')):[make('p','暂无已确认同步操作','hint')]);
 page=0;paintSales();
}
function paintSales(){if(!model)return;const q=$('query').value.trim().toLowerCase();const filtered=model.revenue.filter(r=>(r.date+' '+r.name).toLowerCase().includes(q));const pages=Math.max(1,Math.ceil(filtered.length/50));page=Math.max(0,Math.min(page,pages-1));replace('sales',filtered.length?filtered.slice(page*50,page*50+50).map(r=>row([r.date,r.name,fmt.format(r.qty),money(r.amount)])):[row(['暂无记录','—','—','—'])]);$('page').textContent=(page+1)+' / '+pages+' · '+filtered.length+' 条';$('prev').disabled=page===0;$('next').disabled=page>=pages-1}
async function pull(myEpoch){
 if(!session||busy)return;
 busy=true;$('refresh').disabled=true;$('backup').disabled=true;status('正在读取云端密文…');
 try {const result=await session.repository.pull();if(myEpoch!==epoch)return;
  const copy=session.last();if(!copy||copy.sha!==result.sha)throw Error('未能确认当前文件版本');
  raw=copy.raw;model=summarize(result.doc);paint();$('dashboard').hidden=false;$('gate').hidden=true;$('controls').hidden=false;$('backup').disabled=false;status('已核验私有仓库 · v'+model.rev+' · 文件 '+result.sha.slice(0,10)+' · '+new Date().toLocaleString('zh-CN'));activate();
 }catch(e){if(myEpoch===epoch)lock('读取失败，已锁定：'+(e?.status?('GitHub '+e.status):'网络、版本或解密校验未通过'))}
 finally{if(myEpoch===epoch){busy=false;$('refresh').disabled=false}}
}
$('login').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;const myEpoch=++epoch;busy=true;$('connect').disabled=true;status('正在验证仓库身份及账务口令…');
 const token=$('token').value.trim(),pass=$('pass').value;$('token').value='';$('pass').value='';
 try{
  const base=githubAdapter(token,readOnlyFetch);let last=null;
  // Explicitly discard write capability even if a user supplied a read/write token.
  const readonly={check:base.check,read:async()=>{last=await base.read();return last},write:()=>{throw Error('管理员试用台禁止写入')}};
  const repo=await openRepository(readonly,pass,{allowSyntheticInit:false});
  if(myEpoch!==epoch)return;
  session={repository:repo,last:()=>last};busy=false;await pull(myEpoch)
 }catch(e){if(myEpoch===epoch)lock('连接失败：'+(e?.status?('GitHub '+e.status+'，请检查此设备授权'):e?.message==='虚拟测试账未初始化，请由负责人显式初始化'?'虚拟账尚未初始化，请先进入试用营业台':'请检查网络、授权码和测试账务口令'))}
});
$('refresh').addEventListener('click',()=>pull(epoch));$('lock').addEventListener('click',()=>lock());
$('query').addEventListener('input',()=>{page=0;paintSales()});$('prev').addEventListener('click',()=>{page--;paintSales()});$('next').addEventListener('click',()=>{page++;paintSales()});
$('backup').addEventListener('click',()=>{if(!raw||!session||busy)return;const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=make('a');a.href=url;a.download='春岱-虚拟账-加密备份-v'+model.rev+'.enc.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)});
window.addEventListener('pagehide',()=>lock());

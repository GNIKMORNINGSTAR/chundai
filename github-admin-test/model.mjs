// Read-only reporting for virtual-pilot-v1. No state mutation.
export function summarize(doc) {
 const vals=prefix=>Object.entries(doc.wire).filter(([k])=>k.startsWith(prefix+'/')).map(([,v])=>v);
 const revenue=vals('revenue').map(r=>({date:String(r.date||''),name:String(r.product||'未命名'),qty:Number(r.qty)||0,amount:r.manual||r.amount==null?Number(r.amount||0):Math.round(Number(r.price||0)*Number(r.qty||0)*Number(r.discount||0)*100)/100,id:String(r.id||''),orderId:String(r.orderId||r.id||'')})).sort((a,b)=>b.date.localeCompare(a.date));
 const balances=new Map();
 for(const m of vals('ledger')) {
  const key=JSON.stringify([m.bean,m.tier]);const row=balances.get(key)||{bean:String(m.bean??''),tier:String(m.tier??''),qty:0};
  row.qty+=m.dir==='in'?Number(m.qty)||0:-(Number(m.qty)||0);balances.set(key,row);
 }
 return {rev:doc.rev, revenue,amount:revenue.reduce((a,b)=>a+Math.round(b.amount*100),0)/100,quantity:revenue.reduce((a,b)=>a+b.qty,0),orders:new Set(revenue.map(r=>r.orderId)).size,products:vals('products').length,stock:[...balances.values()].map(r=>({...r,qty:Math.round(r.qty*100)/100})),parts:vals('parts').length,receipts:Object.entries(doc.receipts).map(([id,r])=>({id,rev:r.rev})).sort((a,b)=>b.rev-a.rev)};
}
export function readOnlyFetch(url, options={}) { if(options.method && options.method.toUpperCase()!=='GET') throw Error('管理员试用台禁止写入');return fetch(url,options); }

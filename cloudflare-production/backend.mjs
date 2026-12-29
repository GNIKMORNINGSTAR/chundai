import {applyChanges,canon,validBatch} from './merge.mjs';
const schema1=`CREATE TABLE IF NOT EXISTS stage_state(id INTEGER PRIMARY KEY CHECK(id=1), rev INTEGER NOT NULL, doc TEXT NOT NULL)`;
const schema2=`CREATE TABLE IF NOT EXISTS stage_batches(id TEXT PRIMARY KEY, payload TEXT NOT NULL, result_rev INTEGER NOT NULL, at TEXT DEFAULT CURRENT_TIMESTAMP)`;
async function init(db){await db.batch([db.prepare(schema1),db.prepare(schema2),db.prepare("INSERT OR IGNORE INTO stage_state(id,rev,doc) VALUES(1,0,'{}')")])}
const getRow=db=>db.prepare('SELECT rev,doc FROM stage_state WHERE id=1').first();
export async function readDoc(db){await init(db);const row=await getRow(db);return {rev:row.rev,wire:JSON.parse(row.doc)}}
function stockTotals(w){const totals=new Map();for(const [k,m] of Object.entries(w)){if(!k.startsWith('ledger/')||!m||m.bean==null||!['100','500','bulk'].includes(String(m.tier))||!['in','out'].includes(m.dir))continue;const key=String(m.bean)+'|'+String(m.tier),q=Number(m.qty);if(!Number.isFinite(q)||q<0)continue;totals.set(key,(totals.get(key)||0)+(m.dir==='in'?q:-q))}return totals}
function stockViolation(before,after){const old=stockTotals(before),next=stockTotals(after);return [...new Set([...old.keys(),...next.keys()])].filter(k=>Math.round((next.get(k)||0)*100)<Math.min(0,Math.round((old.get(k)||0)*100)))}
// Store-use pack conversion rows are immutable linked pairs. A correction uses an explicit stocktake.
function transferViolation(before,after){
 const groups=new Map(),bad=new Set();
 for(const [k,m] of Object.entries(before)){if(k.startsWith('ledger/')&&m?.transferId&&(!after[k]||canon(m)!==canon(after[k])))bad.add(String(m.transferId))}
 for(const [k,m] of Object.entries(after)){if(!k.startsWith('ledger/')||!m?.transferId)continue;const id=String(m.transferId);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(m)}
 for(const [id,rows] of groups){const p=rows.find(x=>x.transferRole==='pack-out'),g=rows.find(x=>x.transferRole==='bulk-in');
   if(rows.length!==2||!p||!g||p.id===g.id||p.transferPeerId!==g.id||g.transferPeerId!==p.id||p.bean!==g.bean||p.date!==g.date||p.dir!=='out'||g.dir!=='in'||!['100','500'].includes(String(p.tier))||g.tier!=='bulk'||!Number.isSafeInteger(p.qty)||p.qty<=0||!Number.isSafeInteger(g.qty)||g.qty!==Number(p.tier)*p.qty||p.revId||g.revId)bad.add(id);
 }
 return [...bad]
}
// Deletion is checked against current remote history as well as local UI state.
function productDeleteViolation(before,after){
 const used=Object.entries(after).filter(([k])=>k.startsWith('revenue/')||k.startsWith('recipes/')).map(([k,v])=>({k,v}));
 return Object.entries(before).filter(([k,p])=>k.startsWith('products/')&&!after[k]&&(Object.hasOwn(after['settings/bomByProduct']||{},p.id)||used.some(({k:ref,v})=>ref.startsWith('revenue/')?(v.pid===p.id||v.bom?.pid===p.id||(!v.pid&&(v.product===p.name||(p.previousNames||[]).includes(v.product)))):(v.productId===p.id||v.pid===p.id||v.skuId===p.id)))).map(([k])=>k)
}
// Validate material lot allocations against the same receipt-day FIFO rule as the UI.
function materialBatchStates(w){const by=new Map();for(const [k,l] of Object.entries(w)){if(!k.startsWith('partsLogs/')||!l||!['in','out'].includes(l.dir))continue;const id=k.split('/')[1];if(!by.has(id))by.set(id,[]);by.get(id).push(l)}const result=new Map();const day=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(Date.parse(v+'T00:00:00Z')).toISOString().slice(0,10)===v?String(v):'0000-00-00';const n=v=>Math.round((Number(v)||0)*1000000)/1000000;
 for(const [id,logs] of by){const lots=[],missing=Object.create(null),sorted=logs.map((l,i)=>({l,i})).sort((a,b)=>day(a.l.date).localeCompare(day(b.l.date))||(a.l.dir==='in'?0:1)-(b.l.dir==='in'?0:1)||a.i-b.i);let total=0,explicit=false;for(const {l} of sorted){const q=n(l.qty);if(q<=0)continue;total=n(total+(l.dir==='in'?q:-q));if(l.dir==='in'){lots.push({id:String(l.id),q});continue}if(l.batchId)explicit=true;let left=q;for(const lot of (l.batchId?lots.filter(x=>x.id===String(l.batchId)):lots)){const use=n(Math.min(left,lot.q));if(use<=0)continue;lot.q=n(lot.q-use);left=n(left-use);if(left<=0)break}if(left>0)missing[String(l.id)]=left;}result.set(id,{total,explicit,missing});}return result;}
function materialViolation(before,after){const a=materialBatchStates(before),b=materialBatchStates(after),empty={total:0,explicit:false,missing:{}};return [...new Set([...a.keys(),...b.keys()])].filter(id=>{const x=a.get(id)||empty,y=b.get(id)||empty;return (x.explicit||y.explicit)&&(y.total<Math.min(0,x.total)||Object.keys(y.missing).some(k=>y.missing[k]>(x.missing[k]||0)))})}
// Keep recorded BOM quantities and batch links immutable; reversal must accompany deletion of the sale.
function bomViolation(before,after){
 const invalid=[],config=after['settings/bomByProduct']||{},n=x=>Math.round(Number(x)*1000000)/1000000;
 const path=v=>encodeURIComponent(String(v)),ref=(f)=>f.kind==='bean'?'ledger/'+path(f.mid):'partsLogs/'+path(f.id)+'/'+path(f.mid);
 const changed=(a,b)=>canon(a)!==canon(b);
 for(const [key,r] of Object.entries(after)){
  if(!key.startsWith('revenue/')||!r)continue;
  const old=before[key],b=r.bom;
  if(!b){if(old?.bom||!old&&r.orderId&&r.pid&&config[r.pid]?.enabled)invalid.push(key);continue;}
  if(old?.bom&&(changed(old.bom,b)||old.qty!==r.qty||old.date!==r.date||old.product!==r.product||old.orderId!==r.orderId||old.pid!==r.pid)){invalid.push(key);continue;}
  if(old&&!old.bom){invalid.push(key);continue;}
  if(!r.orderId||!Number.isInteger(r.qty)||r.qty<1||!Array.isArray(b.ingredients)||!b.ingredients.length||!Array.isArray(b.flows)||!b.flows.length){invalid.push(key);continue;}
  if(!old&&(!config[b.pid]?.enabled||b.version!==config[b.pid].at||changed(b.ingredients,config[b.pid].rows)||r.pid!==b.pid)){invalid.push(key);continue;}
  const expect=new Map(),actual=new Map();let ok=true;
  for(const i of b.ingredients){const q=n(i.qty*i.factor*r.qty);if(!i.source||!Number.isFinite(q)||q<=0||i.qty<=0||i.factor<=0){ok=false;break}expect.set(i.source,n((expect.get(i.source)||0)+q))}
  const ids=new Set();
  for(const f of b.flows){const k=(f.kind==='bean'?'bean:':'part:')+f.id,flowKey=ref(f),l=after[flowKey];
   if(!['bean','part'].includes(f.kind)||!f.mid||ids.has(flowKey)||!l||l.id!==f.mid||l.bom!==true||l.revId!==r.id||l.orderId!==r.orderId||l.dir!=='out'||l.date!==r.date||l.qty!==f.qty||!Number.isFinite(f.qty)||f.qty<=0){ok=false;break}
   ids.add(flowKey);if(old&&changed(before[flowKey],l)){ok=false;break}
   if(f.kind==='bean'&&(String(l.bean)!==String(f.id)||l.tier!=='bulk'||f.unit!=='g'||!(r.auto||[]).includes(f.mid))){ok=false;break}
   if(f.kind==='part'){const part=after['parts/'+path(f.id)],lot=after['partsLogs/'+path(f.id)+'/'+path(f.batchId)];if(!part||!lot||lot.dir!=='in'||l.batchId!==f.batchId||(!old&&((part.unit||'件')!==f.unit||lot.date>r.date||lot.exp&&lot.exp<r.date))){ok=false;break}}
   actual.set(k,n((actual.get(k)||0)+f.qty));
  }
  if(!ok||actual.size!==expect.size||[...expect].some(([k,q])=>actual.get(k)!==q))invalid.push(key);
 }
 for(const [key,l] of Object.entries(after)){if(!(key.startsWith('ledger/')||key.startsWith('partsLogs/'))||!l?.bom)continue;const r=after['revenue/'+path(l.revId)];if(!r?.bom?.flows?.some(f=>ref(f)===key))invalid.push(key)}
 return [...new Set(invalid)];
}

export async function applyBatch(db,b){if(!validBatch(b))return {status:400,error:'invalid batch'};const payload=canon(b);if(payload.length>600000)return {status:413,error:'batch too large'};await init(db);for(let i=0;i<10;i++){
 const prior=await db.prepare('SELECT payload,result_rev FROM stage_batches WHERE id=?').bind(b.id).first();if(prior){if(prior.payload!==payload)return {status:409,error:'operation id conflict'};return {status:200,duplicate:true,rev:prior.result_rev}}
 const row=await getRow(db),w=JSON.parse(row.doc);const result=applyChanges(w,b.changes);if(!result.ok)return {status:409,error:'record conflict',keys:result.conflicts,rev:row.rev};const neg=stockViolation(w,result.wire);if(neg.length)return {status:409,error:'stock insufficient',keys:neg,rev:row.rev};const invalidTransfers=transferViolation(w,result.wire);if(invalidTransfers.length)return {status:409,error:'pack transfer invalid or immutable',keys:invalidTransfers,rev:row.rev};const removedReferenced=productDeleteViolation(w,result.wire);if(removedReferenced.length)return {status:409,error:'referenced product cannot be deleted',keys:removedReferenced,rev:row.rev};const lotNeg=materialViolation(w,result.wire);if(lotNeg.length)return {status:409,error:'material batch insufficient',keys:lotNeg,rev:row.rev};const linkedBom=bomViolation(w,result.wire);if(linkedBom.length)return {status:409,error:'BOM linkage conflict',keys:linkedBom,rev:row.rev};const blob=JSON.stringify(result.wire);if(blob.length>900000)return {status:413,error:'document too large'};
 // D1 batch executes atomically. Insert receipt and update snapshot only under same expected revision.
 const res=await db.batch([db.prepare('INSERT INTO stage_batches(id,payload,result_rev) SELECT ?,?,rev+1 FROM stage_state WHERE id=1 AND rev=? AND NOT EXISTS(SELECT 1 FROM stage_batches WHERE id=?)').bind(b.id,payload,row.rev,b.id),db.prepare('UPDATE stage_state SET rev=rev+1,doc=? WHERE id=1 AND rev=? AND EXISTS(SELECT 1 FROM stage_batches WHERE id=? AND result_rev=stage_state.rev+1)').bind(blob,row.rev,b.id)]);
 if(Number(res[0].meta.changes)===1&&Number(res[1].meta.changes)===1)return {status:201,duplicate:false,rev:row.rev+1};
 }return {status:503,error:'busy, retry safely'};}

import {toWire,fromWire,validKey,validBatch,canon} from './merge.mjs';
const keys=new Set(['v','savedAt','settings','beanNames','products','matrix','revenue','ledger','consumables','gear','equip','meta','parts','nameHistory','recipes','rev']);
function safe(x,depth=0){if(depth>16)throw Error('备份结构过深');if(Array.isArray(x)){if(x.length>10000)throw Error('记录过多');for(const v of x)safe(v,depth+1)}else if(x&&typeof x==='object'){for(const [k,v] of Object.entries(x)){if(/^(?:__proto__|constructor|prototype)$/i.test(k)||/password|secret|token|apikey|sync.?code|credential/i.test(k))throw Error('备份包含不允许的字段：请先清理旧同步凭据');safe(v,depth+1)}}else if(typeof x==='number'&&!Number.isFinite(x))throw Error('无效数值')}
const arr=['products','revenue','ledger','consumables','parts','recipes','matrix'];
const maps=['settings','beanNames','gear','equip','meta','nameHistory'];
function isObj(x){return x&&typeof x==='object'&&!Array.isArray(x)}
function isoDay(x){return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x}
function counts(s){const amount=r=>r.manual||r.amount==null?Number(r.amount||0):Math.round(Number(r.price||0)*Number(r.qty||0)*Number(r.discount||0)*100)/100;const month=Object.create(null);for(const r of s.revenue){month[r.date.slice(0,7)]=(month[r.date.slice(0,7)]||0)+Math.round(amount(r)*100)}const balances=Object.create(null);for(const r of s.ledger){const k=String(r.bean)+'|'+r.tier;balances[k]=(balances[k]||0)+Number(r.qty)*(r.dir==='in'?1:-1)}return {sales:s.revenue.length,orders:new Set(s.revenue.map(r=>r.orderId||r.id)).size,ledger:s.ledger.length,products:s.products.length,parts:s.parts.length,partsLogs:s.parts.reduce((n,x)=>n+x.logs.length,0),equipment:s.consumables.length,gearLogs:Object.values(s.gear).reduce((n,x)=>n+(x.logs||[]).length,0),recipes:s.recipes.length,revenueFen:Object.values(month).reduce((a,b)=>a+b,0),monthsFen:month,negativeBeanBalances:Object.values(balances).filter(x=>x<0).length}}
export async function prepareImport(raw){
 if(typeof raw!=='string'||raw.length>600000)throw Error('文件超过首次迁移大小限制');
 let s;try{s=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw Error('无效 JSON')}
 if(!isObj(s)||Object.keys(s).some(k=>!keys.has(k)))throw Error('必须是旧站完整备份，不得包含未知顶层字段');
 safe(s);
 for(const k of arr)if(!Array.isArray(s[k]))throw Error('缺少或无效：'+k);
 for(const k of maps)if(!isObj(s[k]))throw Error('缺少或无效：'+k);
 if(!s.products.length||(!s.revenue.length&&!s.ledger.length))throw Error('拒绝空白或非正式账备份');
 for(const k of arr.filter(x=>x!=='matrix'))for(const r of s[k])if(!isObj(r)||!r.id||!['string','number'].includes(typeof r.id)||/^demo[-_]/i.test(String(r.id)))throw Error('缺失记录ID或包含演示商品');
 for(const r of s.revenue){if(!isoDay(r.date)||!Number.isFinite(Number(r.qty))||!Number.isFinite(Number(r.amount))||r.bom)throw Error('营收记录不符合旧站迁移格式；已启用BOM的历史数据需要另行恢复流程')}
 for(const r of s.ledger){if(!isoDay(r.date)||!Number.isFinite(Number(r.bean))||!['100','500','bulk'].includes(String(r.tier))||!['in','out'].includes(r.dir)||!Number.isFinite(Number(r.qty))||Number(r.qty)<0||r.bom||r.transferId)throw Error('豆库记录不符合旧站迁移格式')}
 for(const r of s.parts){if(!Array.isArray(r.logs)||r.logs.some(x=>x.bom))throw Error('物料批次需要另行核对')}
 for(const r of Object.values(s.gear)){if(!isObj(r)||!Array.isArray(r.logs))throw Error('器具流水缺失')}
 if(s.settings.bomByProduct&&Object.values(s.settings.bomByProduct).some(x=>x?.enabled))throw Error('旧账不得自动启用BOM');
 s.settings.cupG??=0;delete s.settings.autoSync;delete s.settings.lastBackupAt;delete s.settings.autoBkAt;delete s.settings.autoBkSkip;delete s.settings.introDone;
 const before=counts(s);
 if(!s.parts.some(x=>x.name==='桶装水')){if(s.parts.some(x=>x.id==='pt-bucket-water'))throw Error('桶装水ID冲突');s.parts.push({id:'pt-bucket-water',name:'桶装水',unit:'桶',cat:'饮用水',note:'尚未记录采购或库存',logs:[]})}
 const wire=toWire(s);const es=Object.entries(wire);if(es.length>10000||JSON.stringify(wire).length>800000)throw Error('备份超生产安全容量');
 for(const [k,v] of es)if(!validKey(k)||!validBatch({id:'migration-check-v1',changes:[{key:k,before:null,after:v}]}))throw Error('备份含不兼容字段或记录');
 const after=fromWire(wire);if(canon(toWire(after))!==canon(wire))throw Error('迁移回读核验失败');
 const summary=counts(after);for(const k of Object.keys(before))if(k!=='parts'&&canon(before[k])!==canon(summary[k]))throw Error('迁移前后不一致：'+k);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),x=>x.toString(16).padStart(2,'0')).join('');
 return {wire,summary,digest}
}
export async function initializeProd(db,p){const payload=JSON.stringify({digest:p.digest,summary:p.summary});const result=await db.batch([db.prepare("INSERT INTO stage_batches(id,payload,result_rev) SELECT 'production-import-v1',?,1 FROM stage_state WHERE id=1 AND rev=0 AND doc='{}' AND NOT EXISTS(SELECT 1 FROM stage_batches)").bind(payload),db.prepare("UPDATE stage_state SET rev=1,doc=? WHERE id=1 AND rev=0 AND doc='{}' AND EXISTS(SELECT 1 FROM stage_batches WHERE id='production-import-v1' AND payload=?)").bind(JSON.stringify(p.wire),payload)]);return Number(result[0].meta.changes)===1&&Number(result[1].meta.changes)===1}

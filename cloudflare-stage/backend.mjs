import {applyChanges,canon,validBatch} from './merge.mjs';
const schema1=`CREATE TABLE IF NOT EXISTS stage_state(id INTEGER PRIMARY KEY CHECK(id=1), rev INTEGER NOT NULL, doc TEXT NOT NULL)`;
const schema2=`CREATE TABLE IF NOT EXISTS stage_batches(id TEXT PRIMARY KEY, payload TEXT NOT NULL, result_rev INTEGER NOT NULL, at TEXT DEFAULT CURRENT_TIMESTAMP)`;
async function init(db){await db.batch([db.prepare(schema1),db.prepare(schema2),db.prepare("INSERT OR IGNORE INTO stage_state(id,rev,doc) VALUES(1,0,'{}')")])}
const getRow=db=>db.prepare('SELECT rev,doc FROM stage_state WHERE id=1').first();
export async function readDoc(db){await init(db);const row=await getRow(db);return {rev:row.rev,wire:JSON.parse(row.doc)}}
function stockTotals(w){const totals=new Map();for(const [k,m] of Object.entries(w)){if(!k.startsWith('ledger/')||!m||m.bean==null||!['100','500','bulk'].includes(String(m.tier))||!['in','out'].includes(m.dir))continue;const key=String(m.bean)+'|'+String(m.tier),q=Number(m.qty);if(!Number.isFinite(q)||q<0)continue;totals.set(key,(totals.get(key)||0)+(m.dir==='in'?q:-q))}return totals}
function stockViolation(before,after){const old=stockTotals(before),next=stockTotals(after);return [...new Set([...old.keys(),...next.keys()])].filter(k=>Math.round((next.get(k)||0)*100)<Math.min(0,Math.round((old.get(k)||0)*100)))}
export async function applyBatch(db,b){if(!validBatch(b))return {status:400,error:'invalid batch'};const payload=canon(b);if(payload.length>600000)return {status:413,error:'batch too large'};await init(db);for(let i=0;i<10;i++){
 const prior=await db.prepare('SELECT payload,result_rev FROM stage_batches WHERE id=?').bind(b.id).first();if(prior){if(prior.payload!==payload)return {status:409,error:'operation id conflict'};return {status:200,duplicate:true,rev:prior.result_rev}}
 const row=await getRow(db),w=JSON.parse(row.doc);const result=applyChanges(w,b.changes);if(!result.ok)return {status:409,error:'record conflict',keys:result.conflicts,rev:row.rev};const neg=stockViolation(w,result.wire);if(neg.length)return {status:409,error:'stock insufficient',keys:neg,rev:row.rev};const blob=JSON.stringify(result.wire);if(blob.length>900000)return {status:413,error:'document too large'};
 // D1 batch executes atomically. Insert receipt and update snapshot only under same expected revision.
 const res=await db.batch([db.prepare('INSERT INTO stage_batches(id,payload,result_rev) SELECT ?,?,rev+1 FROM stage_state WHERE id=1 AND rev=? AND NOT EXISTS(SELECT 1 FROM stage_batches WHERE id=?)').bind(b.id,payload,row.rev,b.id),db.prepare('UPDATE stage_state SET rev=rev+1,doc=? WHERE id=1 AND rev=? AND EXISTS(SELECT 1 FROM stage_batches WHERE id=? AND result_rev=stage_state.rev+1)').bind(blob,row.rev,b.id)]);
 if(Number(res[0].meta.changes)===1&&Number(res[1].meta.changes)===1)return {status:201,duplicate:false,rev:row.rev+1};
 }return {status:503,error:'busy, retry safely'};}

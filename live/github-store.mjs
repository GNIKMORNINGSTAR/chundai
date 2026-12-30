// A private, encrypted snapshot with compare-and-swap and immutable operation receipts.
// Browser-side validation is not a server permission boundary; only trusted devices may write.
import {canon,validBatch,validKey} from './merge.mjs';
import {validateApply} from './validation.mjs';
import {envelopeHeader,unlockVault,sha256hex,textToBase64,base64ToText} from './vault.mjs';
const REPO='GNIKMORNINGSTAR/chundai-live-data',PATH='ledger.enc.json',BRANCH='main',MODE='unified-live-v1';
const asObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const keyRE=/^[A-Za-z0-9_-]{12,90}$/;
function verifyDoc(doc){if(!asObj(doc)||doc.schema!==MODE||!Number.isSafeInteger(doc.rev)||doc.rev<1||!asObj(doc.wire)||!asObj(doc.receipts)||Object.keys(doc.wire).some(k=>!validKey(k))||Object.entries(doc.receipts).some(([k,v])=>!keyRE.test(k)||!asObj(v)||!/^[a-f0-9]{64}$/.test(v.hash)||!Number.isSafeInteger(v.rev)||v.rev<2||v.rev>doc.rev))throw Error('账务结构不符合试验版本，停止同步');return doc}
const error=(status,msg,detail='')=>Object.assign(Error(msg),{status,retryable:status===408||status===425||status===429||status>=500||status===403&&/rate.limit|secondary.rate|abuse.detection|try again later/i.test(detail)});
export function githubAdapter(token,fetcher=fetch){
 if(typeof token!=='string'||token.length<20||token.length>512)throw Error('请通过安全输入框提供此私有仓库的授权码');
 const url='https://api.github.com/repos/'+REPO;let checked=false;
 async function req(path,opt={}){
   const c=new AbortController(),tm=setTimeout(()=>c.abort(),10000);
   try{const res=await fetcher(url+path,{...opt,signal:c.signal,cache:'no-store',redirect:'error',credentials:'omit',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,...(opt.body?{'Content-Type':'application/json'}:{})}});let j;try{j=await res.json()}catch{j={}}return {status:res.status,ok:res.ok,j}}finally{clearTimeout(tm)}
 }
 async function check(){const r=await req('');if(!r.ok)throw error(r.status,'无法访问专属私有数据仓库',r.j?.message);if(r.j.private!==true||String(r.j.full_name||'').toLowerCase()!==REPO.toLowerCase())throw Error('数据仓库不是指定私有仓库，已阻止');checked=true;return true}
 async function read(){if(!checked)await check();const r=await req('/contents/'+PATH+'?ref='+BRANCH);if(r.status===404)return null;if(!r.ok)throw error(r.status,'读取账务文件失败（'+r.status+'）',r.j?.message);if(!r.j.content||r.j.encoding!=='base64'||typeof r.j.sha!=='string'||r.j.size>800000)throw Error('账务文件异常或超出读取容量');return {sha:r.j.sha,raw:base64ToText(r.j.content)}}
 async function write(raw,sha){if(!checked)await check();const data={message:sha?'Sync encrypted shop ledger operations':'Initialize encrypted shop ledger',content:textToBase64(raw),branch:BRANCH,...(sha?{sha}:{})};const r=await req('/contents/'+PATH,{method:'PUT',body:JSON.stringify(data)});if(r.status===409||(!sha&&r.status===422))return {conflict:true};if(!r.ok)throw error(r.status,'同步写入未确认（'+r.status+'），保留待传',r.j?.message);return {conflict:false,sha:r.j.content?.sha}}
 return {check,read,write}
}
export async function openRepository(adapter,password,{initialWire=null,allowSyntheticInit=false}={}){
 const context=REPO+'/'+BRANCH+'/'+PATH;await adapter.check();let remote=await adapter.read();
 if(!remote){
  if(!allowSyntheticInit||!initialWire)throw Error('正式账尚未初始化，请勿开单');
  const vault=await unlockVault(password,context);
  const raw=await vault.seal(verifyDoc({schema:MODE,rev:1,wire:initialWire,receipts:{}}));
  await adapter.write(raw,null);
  remote=await adapter.read();if(!remote)throw Error('初始化结果无法确认，勿重复初始化');
 }
 const vault=await unlockVault(password,context,envelopeHeader(remote.raw).salt);
 const state=verifyDoc(await vault.open(remote.raw));let highest=state.rev,lastSha=remote.sha;
 async function pull(){
   const x=await adapter.read();if(!x)throw Error('云端账务文件缺失，停止同步，不重新初始化');
   const doc=verifyDoc(await vault.open(x.raw));
   if(doc.rev<highest||doc.rev===highest&&x.sha!==lastSha)throw Error('云端版本回退或被替换，已停止同步');
   highest=doc.rev;lastSha=x.sha;return {doc,sha:x.sha}
 }
 async function flush(ops){
  if(!Array.isArray(ops)||ops.length>1000)throw Error('待传队列超过安全上限');
  for(let attempt=0;attempt<5;attempt++){
   const remote=await pull();const doc=structuredClone(remote.doc);let accepted=[],conflict=null,changed=false;
   for(const op of ops){
     const b={id:op.id,changes:op.changes};
     if(!validBatch(b)){conflict={id:b.id,error:'invalid batch'};break}
     const hash=await sha256hex(canon(b));const prior=doc.receipts[b.id];
     if(prior){if(prior.hash!==hash){conflict={id:b.id,error:'operation ID conflict'};break}accepted.push({id:b.id,hash});continue}
     const v=validateApply(doc.wire,b);if(!v.ok){conflict={id:b.id,error:v.error,keys:v.keys||[]};break}
     doc.wire=v.wire;doc.rev+=1;doc.receipts[b.id]={hash,rev:doc.rev};accepted.push({id:b.id,hash});changed=true;
   }
   if(changed){const update=await adapter.write(await vault.seal(doc),remote.sha);if(update.conflict)continue;}
   // Never clear a local pending operation until the encrypted remote receipt is re-read and matched.
   // A concurrent fast-forward is fine if it includes the exact receipt.
   const after=await pull();if(accepted.some(x=>after.doc.receipts[x.id]?.hash!==x.hash))throw Error('远端回读未确认，待传保留');
   return {rev:after.doc.rev,wire:after.doc.wire,ack:accepted.map(x=>x.id),conflict}
  }
  throw Object.assign(Error('其他设备正在写入，请稍后自动重试；待传保留'),{retryable:true})
 }
 return {pull,flush,initial:{rev:state.rev,wire:state.wire},vault}
}

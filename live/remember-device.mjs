// Non-extractable browser-origin AES-GCM key in IndexedDB, with ciphertext next to it.
// This is a trusted-device convenience boundary, not protection from code running on that origin.
const REMEMBER_DB='chundai_unified_live_v1_device_v1',REMEMBER_STORE='remembered',REMEMBER_ID='credentials';
const rememberText=new TextEncoder(),rememberDecoder=new TextDecoder('utf-8',{fatal:true});
const rememberedValid=v=>v&&typeof v.token==='string'&&v.token.length>=20&&v.token.length<=512&&typeof v.password==='string'&&v.password.length>=16&&v.password.length<=512;
export function createIndexedRememberBackend(idb){
 if(!idb)return null;
 async function transact(mode,action){
  const db=await new Promise((resolve,reject)=>{let request;try{request=idb.open(REMEMBER_DB,1)}catch(e){reject(e);return}
   request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(REMEMBER_STORE))request.result.createObjectStore(REMEMBER_STORE)};
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||Error('本机授权存储不可用'));request.onblocked=()=>reject(Error('本机授权存储被其他窗口占用'))});
  try{return await new Promise((resolve,reject)=>{let tx,req,result;try{tx=db.transaction(REMEMBER_STORE,mode);req=action(tx.objectStore(REMEMBER_STORE))}catch(e){reject(e);return}
    req.onsuccess=()=>{result=req.result};req.onerror=()=>reject(req.error||Error('本机授权读写失败'));tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error||Error('本机授权事务失败'));tx.onabort=()=>reject(tx.error||Error('本机授权事务已撤销'))})}
  finally{db.close()}
 }
 return {get:()=>transact('readonly',s=>s.get(REMEMBER_ID)),put:r=>transact('readwrite',s=>s.put(r,REMEMBER_ID)),clear:()=>transact('readwrite',s=>s.delete(REMEMBER_ID))};
}
export function createRememberedDeviceStore(backend,webcrypto){
 const aad=rememberText.encode('chundai-live-remember-device-v1');
 return {
  available:!!backend&&!!webcrypto?.subtle,
  async remember(value){
   if(!backend||!webcrypto?.subtle)throw Error('当前浏览器不支持记住此设备');
   if(!rememberedValid(value))throw Error('同步码格式错误');
   const key=await webcrypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']),iv=webcrypto.getRandomValues(new Uint8Array(12));
   const data=await webcrypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},key,rememberText.encode(JSON.stringify({token:value.token,password:value.password})));
   await backend.put({v:1,key,iv,ciphertext:data});
  },
  async load(){
   if(!backend||!webcrypto?.subtle)return null;
   const r=await backend.get();if(!r)return null;try{if(r.v!==1||!r.key||r.key.extractable!==false||r.key.algorithm?.name!=='AES-GCM'||Object.prototype.toString.call(r.iv)!=='[object Uint8Array]'||r.iv.length!==12||!r.ciphertext)throw Error('设备授权资料无效');
   const bytes=await webcrypto.subtle.decrypt({name:'AES-GCM',iv:r.iv,additionalData:aad,tagLength:128},r.key,r.ciphertext);
   const data=JSON.parse(rememberDecoder.decode(bytes));if(!rememberedValid(data))throw Error('设备授权资料无效');return data;}catch(e){throw Object.assign(Error('设备授权资料无效'),{invalidRemembered:true,cause:e})}
  },
  async clear(){if(backend)await backend.clear()}
 };
}

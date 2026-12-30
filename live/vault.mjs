// Browser-native WebCrypto. Never store the passphrase, token or derived key in Git.
const utf8=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const ITERATIONS=600000;
// Limit the expanded ledger to leave headroom in browser storage. Compression
// is authenticated and bounded, and legacy v1 envelopes remain readable.
const MAX_CLEAR=2000000, MAX_STORED=500000, COMPRESS_AT=300000;
async function collectBounded(stream,max){
 const reader=stream.getReader(), chunks=[];let length=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();throw Error('账务文件接近安全容量，请先归档，待传仍保留')}chunks.push(value)}}finally{reader.releaseLock()}
 const result=new Uint8Array(length);let off=0;for(const chunk of chunks){result.set(chunk,off);off+=chunk.byteLength}return result;
}
async function zipBytes(clear){return collectBounded(new Blob([clear]).stream().pipeThrough(new CompressionStream('gzip')),MAX_STORED)}
async function unzipBytes(clear){return collectBounded(new Blob([clear]).stream().pipeThrough(new DecompressionStream('gzip')),MAX_CLEAR)}

const rand=n=>crypto.getRandomValues(new Uint8Array(n));
export const bytesToBase64=bytes=>{let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(out)};
export const base64ToBytes=s=>Uint8Array.from(atob(String(s).replace(/\s/g,'')),c=>c.charCodeAt(0));
export const textToBase64=s=>bytesToBase64(utf8.encode(s));
export const base64ToText=s=>decoder.decode(base64ToBytes(s));
export const sha256hex=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
export function envelopeHeader(raw){const o=JSON.parse(raw);if(![1,2].includes(o.v)||(o.v===2&&o.codec!=='gzip')||(o.v===1&&o.codec!==undefined)||o.alg!=='A256GCM'||o.kdf!=='PBKDF2-SHA256'||o.iterations!==ITERATIONS||base64ToBytes(o.salt).length!==16||base64ToBytes(o.iv).length!==12||typeof o.ciphertext!=='string'||o.ciphertext.length>850000)throw Error('Invalid encrypted ledger envelope');return o}
export async function unlockVault(password,context,salt64){
 if(typeof password!=='string'||password.length<16||password.length>512)throw Error('账务口令需至少16位');
 const salt=salt64?base64ToBytes(salt64):rand(16);if(salt.length!==16)throw Error('Invalid vault salt');const saltText=bytesToBase64(salt);
 const material=await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const aad=utf8.encode('chundai-private-ledger:v1:'+context+':'+saltText);
 return {
  salt:saltText,
  async seal(value){
   const clear=utf8.encode(JSON.stringify(value));if(clear.byteLength>MAX_CLEAR)throw Error('账务文件接近安全容量，请先归档，待传仍保留');
   let payload=clear,v=1;if(clear.byteLength>=COMPRESS_AT&&typeof CompressionStream==='function'){const packed=await zipBytes(clear);if(packed.byteLength<clear.byteLength){payload=packed;v=2}}
   if(payload.byteLength>MAX_STORED)throw Error('账务文件接近安全容量，请先归档，待传仍保留');
   const iv=rand(12),ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:v===2?utf8.encode('chundai-private-ledger:v2:gzip:'+context+':'+saltText):aad,tagLength:128},key,payload);
   return JSON.stringify({v,alg:'A256GCM',kdf:'PBKDF2-SHA256',iterations:ITERATIONS,salt:saltText,iv:bytesToBase64(iv),...(v===2?{codec:'gzip'}:{}),ciphertext:bytesToBase64(new Uint8Array(ciphertext))})
  },
  async open(raw){
   const o=envelopeHeader(raw);if(o.salt!==saltText)throw Error('账务密钥版本不一致，请停止同步');let clear;
   try{clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:base64ToBytes(o.iv),additionalData:o.v===2?utf8.encode('chundai-private-ledger:v2:gzip:'+context+':'+saltText):aad,tagLength:128},key,base64ToBytes(o.ciphertext))}catch{throw Error('无法解密账务：口令错误或文件已改变')}
   if(o.v===2){if(typeof DecompressionStream!=='function')throw Error('此浏览器不支持账务解压，请更新浏览器');clear=await unzipBytes(clear)}
   return JSON.parse(decoder.decode(clear))
  }
 }
}

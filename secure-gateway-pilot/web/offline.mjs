const enc=new TextEncoder(),dec=new TextDecoder();
const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function localVault(deviceId,pass,existingSalt){
 if(!/^[a-f0-9-]{36}$/i.test(deviceId)||typeof pass!=='string'||pass.length<30||pass.length>100)throw Error('设备口令无效');
 const salt=existingSalt?unb64(existingSalt):crypto.getRandomValues(new Uint8Array(16));
 if(salt.length!==16)throw Error('本机加密参数异常');
 const saltText=b64(salt),material=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const aad=enc.encode('chundai:secure-virtual-device:v1:'+deviceId+':'+saltText);
 return {
 salt:saltText,async seal(doc){const iv=crypto.getRandomValues(new Uint8Array(12)),raw=enc.encode(JSON.stringify(doc));if(raw.length>350000)throw Error('本机待同步容量已满');const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,raw);return JSON.stringify({v:1,salt:saltText,iv:b64(iv),ct:b64(new Uint8Array(data))})},
 async open(raw){const r=JSON.parse(raw);if(r.v!==1||r.salt!==saltText||typeof r.ct!=='string'||r.ct.length>500000)throw Error('本机加密账异常');const iv=unb64(r.iv);if(iv.length!==12)throw Error('本机加密账异常');const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},key,unb64(r.ct));const d=JSON.parse(dec.decode(clear));if(d.deviceId!==deviceId||!Array.isArray(d.queue)||!Array.isArray(d.products))throw Error('本机设备账不匹配');return d}
 }
}

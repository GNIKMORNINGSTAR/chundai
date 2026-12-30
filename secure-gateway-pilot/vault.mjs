import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
const context=Buffer.from('chundai:rbac:virtual-only:v1:GNIKMORNINGSTAR/chundai-secure-data/pilot-rbac/virtual-ledger.enc.json');
export function keyFromEnv(value){
 if(typeof value!=='string'||! /^[0-9a-f]{64}$/i.test(value))throw Error('DATA_KEY must be a 32-byte hex secret');
 return Buffer.from(value,'hex');
}
export function vault(key){
 if(!Buffer.isBuffer(key)||key.length!==32)throw Error('Invalid vault key');
 return {
 seal(doc){const clear=Buffer.from(JSON.stringify(doc));if(clear.length>450000)throw Error('VIRTUAL_LEDGER_CAPACITY');const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(context);const data=Buffer.concat([cipher.update(clear),cipher.final()]);return JSON.stringify({v:1,alg:'A256GCM',iv:iv.toString('base64url'),ct:data.toString('base64url'),tag:cipher.getAuthTag().toString('base64url')})},
 open(raw){if(typeof raw!=='string'||raw.length>650000)throw Error('Invalid ciphertext');const p=JSON.parse(raw);if(p.v!==1||p.alg!=='A256GCM'||typeof p.iv!=='string'||typeof p.tag!=='string'||typeof p.ct!=='string')throw Error('Invalid envelope');const iv=Buffer.from(p.iv,'base64url'),tag=Buffer.from(p.tag,'base64url');if(iv.length!==12||tag.length!==16)throw Error('Invalid envelope');const cipher=createDecipheriv('aes-256-gcm',key,iv);cipher.setAAD(context);cipher.setAuthTag(tag);const d=JSON.parse(Buffer.concat([cipher.update(Buffer.from(p.ct,'base64url')),cipher.final()]).toString('utf8'));if(d.schema!=='chundai-rbac-virtual-v1'||!Number.isSafeInteger(d.rev)||d.rev<1||!Array.isArray(d.products)||!Array.isArray(d.devices)||!Array.isArray(d.sessions)||!Array.isArray(d.orders)||!Array.isArray(d.audit))throw Error('Wrong virtual schema');return d}
 };
}

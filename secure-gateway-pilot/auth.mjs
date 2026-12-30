import {randomBytes,createHash,scrypt as scryptCb,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(scryptCb);
const spec={N:32768,r:8,p:1,maxmem:64*1024*1024};
export const randomToken=()=>randomBytes(32).toString('base64url');
export const hash=s=>createHash('sha256').update(s).digest('hex');
export const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export async function adminVerifier(pass){if(typeof pass!=='string'||pass.length<16||pass.length>512)throw Error('Use a unique strong administrator passphrase, 16 characters minimum');const salt=randomBytes(16);const derived=await scrypt(pass,salt,32,spec);return 'scrypt-v1:'+salt.toString('hex')+':'+derived.toString('hex')}
export function checkVerifier(v){if(typeof v!=='string'||!/^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{64}$/.test(v))throw Error('Missing administrator verifier; no default administrator password');return v}
export async function verifyAdmin(pass,v){if(typeof pass!=='string'||pass.length<16||pass.length>512)return false;const [,salt,h]=checkVerifier(v).split(':');const x=await scrypt(pass,Buffer.from(salt,'hex'),32,spec);return timingSafeEqual(x,Buffer.from(h,'hex'))}
export function tokenCookie(token,ttl,secure=true){return (secure?'__Host-chundai_session':'chundai_LOCAL_TEST')+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+ttl+(secure?'; Secure':'')}
export function readCookie(header,secure=true){let name=secure?'__Host-chundai_session':'chundai_LOCAL_TEST';let matches=(header||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'='));if(matches.length!==1)return '';let t=matches[0].slice(name.length+1);return /^[A-Za-z0-9_-]{43}$/.test(t)?t:''}

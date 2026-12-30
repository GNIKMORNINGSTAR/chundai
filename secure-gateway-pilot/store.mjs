const REPO='GNIKMORNINGSTAR/chundai-secure-data',PATH='pilot-rbac/virtual-ledger.enc.json',BRANCH='main';
export function githubStore(token,crypt,fetcher=fetch){
 if(typeof token!=='string'||token.length<30||token.length>512)throw Error('Missing server-only GitHub credential');
 const root='https://api.github.com/repos/'+REPO;
 async function req(path,options={}){const res=await fetcher(root+path,{...options,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28',...(options.body?{'Content-Type':'application/json'}:{})}});let j={};try{j=await res.json()}catch{}return [res,j]}
 async function check(){const [res,j]=await req('');if(!res.ok||j.private!==true||j.full_name?.toLowerCase()!==REPO.toLowerCase())throw Error('Private storage unavailable')}
 async function raw(){await check();const [res,j]=await req('/contents/'+PATH+'?ref='+BRANCH);if(res.status===404)return null;if(!res.ok||j.encoding!=='base64'||typeof j.sha!=='string'||typeof j.content!=='string'||j.size>650000)throw Error('Storage read failed');const r=Buffer.from(j.content,'base64').toString('utf8');return {sha:j.sha,raw:r,doc:crypt.open(r)}}
 async function put(doc,sha){await check();const body=JSON.stringify({message:sha?'Commit encrypted virtual gateway operation':'Initialize isolated virtual gateway ledger',content:Buffer.from(crypt.seal(doc)).toString('base64'),branch:BRANCH,...(sha?{sha}:{})});const [res]=await req('/contents/'+PATH,{method:'PUT',body});if(res.status===409||(!sha&&res.status===422))return false;if(!res.ok)throw Error('Storage update unconfirmed');return true}
 return {read:raw,write:put};
}
export function memoryStore(crypt,initial){
 let raw=crypt.seal(initial),seq=1;
 return {async read(){return {doc:crypt.open(raw),raw,sha:String(seq)}},async write(doc,sha){if(String(seq)!==sha)return false;raw=crypt.seal(doc);seq++;return true}};
}

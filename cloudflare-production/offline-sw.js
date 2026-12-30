// Offline pilot: cache only the app's code, never credentials, API responses or setup pages.
const CACHE='chundai-offline-shell-v1', SHELL='/offline-shell';
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const r=await fetch(SHELL,{credentials:'same-origin',cache:'no-store',redirect:'error'});
  if(!r.ok||r.redirected||r.headers.get('x-chundai-offline-shell')!=='1')throw Error('Authenticated offline shell missing');
  const cache=await caches.open(CACHE);await cache.put(SHELL,r);await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url);
  if(r.method!=='GET'||r.mode!=='navigate'||u.origin!==self.location.origin||u.pathname!=='/')return;
  event.respondWith((async()=>{
    const c=new AbortController(),timer=setTimeout(()=>c.abort(),6000);
    try{return await fetch(r,{signal:c.signal})}catch{
      const cache=await caches.open(CACHE),shell=await cache.match(SHELL);
      return shell||new Response('离线工作台尚未在此设备准备。请联网登录并启用本机离线。',{status:503,headers:{'content-type':'text/plain;charset=utf-8','cache-control':'no-store'}});
    }finally{clearTimeout(timer)}
  })());
});

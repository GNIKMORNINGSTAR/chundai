const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const {createServer}=await import('./server.mjs'),{adminVerifier}=await import('./auth.mjs'),{vault}=await import('./vault.mjs'),{memoryStore}=await import('./store.mjs'),{seed}=await import('./gateway.mjs');
 const {randomBytes,randomUUID}=require('node:crypto');const adminPass='virtual-only-admin-'+randomUUID();
 const origin='http://127.0.0.1:18391',server=createServer({store:memoryStore(vault(randomBytes(32)),seed()),adminHash:await adminVerifier(adminPass),origin,secure:false});
 await new Promise((r,j)=>{server.once('error',j);server.listen(18391,'127.0.0.1',r)});
 let browser;
 try{
  browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const adminContext=await browser.newContext(),staffContext=await browser.newContext(),secondContext=await browser.newContext();
  const admin=await adminContext.newPage();await admin.goto(origin+'/admin/');await admin.locator('#password').fill(adminPass);await admin.locator('#loginForm button').click();await admin.locator('#panel').waitFor({state:'visible'});
  async function issue(label){await admin.locator('#label').fill(label);await admin.locator('#issue button').click();await admin.locator('#codeBox').waitFor({state:'visible'});const d={id:await admin.locator('#deviceId').textContent(),code:await admin.locator('#deviceCode').textContent()};await admin.locator('#hideCode').click();return d}
  const d1=await issue('虚拟电脑'),d2=await issue('虚拟手机');assert.notEqual(d1.id,d2.id);
  async function staffLogin(p,d){await p.goto(origin+'/pos/');await p.locator('#device').fill(d.id);await p.locator('#pass').fill(d.code);await p.locator('#login button').click();await p.locator('#panel').waitFor({state:'visible'});await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('待传 0 单'))}
  const p=await staffContext.newPage(),p2=await secondContext.newPage();await staffLogin(p,d1);await staffLogin(p2,d2);
  await p.locator('#menu .card').first().locator('button').click();await p.locator('#submit').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('本次确认 1 单'));
  await p2.locator('#menu .card').nth(1).locator('button').click();await p2.locator('#submit').click();await p2.waitForFunction(()=>document.querySelector('#status').textContent.includes('本次确认 1 单'));
  assert.equal(await p2.evaluate(async()=> (await fetch('/api/admin/status')).status),403);
  await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await staffContext.setOffline(true);await p.reload({waitUntil:'domcontentloaded'});await p.locator('#device').fill(d1.id);await p.locator('#pass').fill(d1.code);await p.locator('#login button').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('离线解锁成功'));
  await p.locator('#menu .card').first().locator('button').click();await p.locator('#submit').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('待传已加密保留'));assert((await p.locator('#pending').textContent()).includes('等待云端确认'));
  const serialized=await p.evaluate(()=>Object.values(localStorage).join(''));assert(!serialized.includes(d1.code));assert(!serialized.includes('virtual-americano'));
  await staffContext.setOffline(false);await p.locator('#sync').click();await p.waitForFunction(()=>document.querySelector('#pending').textContent.includes('无待传订单'));
  await admin.locator('#refresh').click();await admin.waitForFunction(()=>document.querySelector('#orders').children.length===3);assert((await admin.locator('#metrics').textContent()).includes('¥64.00'));
  admin.once('dialog',d=>d.accept());await admin.locator('#devices .card').filter({hasText:'虚拟电脑'}).getByRole('button',{name:'撤销设备'}).click();await admin.waitForFunction(()=>Array.from(document.querySelectorAll('#devices .card')).some(e=>e.textContent.includes('虚拟电脑')&&e.textContent.includes('已撤销')));
  assert.equal(await p.evaluate(async()=> (await fetch('/api/menu')).status),401);assert.equal(await p2.evaluate(async()=> (await fetch('/api/menu')).status),200);
  await admin.locator('#logout').click();await admin.locator('#login').waitFor({state:'visible'});assert.equal(await admin.evaluate(async()=> (await fetch('/api/admin/status')).status),401);
  console.log('PASS Chromium: admin login, two independent staff browsers, 403 direct admin access, offline reload and encrypted queue, reconnect and exactly-once, ¥64 total, revoke only one device, logout.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e.message);process.exitCode=1});

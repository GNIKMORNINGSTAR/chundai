import {createRequire} from 'node:module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
import http from 'node:http';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {applyBatch,readDoc} from './backend.mjs';import {toWire} from './merge.mjs';import {handle} from './worker.mjs';
const sql=new DatabaseSync(':memory:');class S{constructor(q,p=[]){this.q=q;this.p=p}bind(...p){return new S(this.q,p)}runSync(){return{meta:{changes:Number(sql.prepare(this.q).run(...this.p).changes)}}}async first(){return sql.prepare(this.q).get(...this.p)||null}}const db={prepare:q=>new S(q),async batch(stmts){sql.exec('BEGIN');try{const r=stmts.map(s=>s.runSync());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const w=toWire({v:1,settings:{cupG:0,introDone:true,nameV3:true},beanNames:{1:'虚拟豆'},products:[{id:'p1',name:'虚拟豆100g',bean:1,prefix:'虚拟豆',form:'小包100g',saleCat:'pack',price:45}],matrix:[],revenue:[],ledger:[{id:'init-1',date:'2026-12-29',bean:1,tier:'100',dir:'in',qty:6,event:'测试入库'}],consumables:[],gear:{},equip:{},meta:{},parts:[],nameHistory:{},recipes:[]});
assert.equal((await applyBatch(db,{id:'synthetic-pilot-browser-seed',changes:Object.entries(w).map(([key,after])=>({key,before:null,after}))})).status,201);
const env={DB:db,APP_PASSWORD:'test-local-browser-only-123456'};let addr;
const server=http.createServer(async(req,res)=>{const chunks=[];try{for await(const c of req)chunks.push(c);let body=Buffer.concat(chunks);const r=await handle(new Request(addr+req.url,{method:req.method,headers:req.headers,...(req.method==='GET'||req.method==='HEAD'?{}:{body})}),env);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch(e){res.writeHead(500);res.end(String(e))}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));addr='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
 const ctx=await browser.newContext();const page=await ctx.newPage();page.on('pageerror',e=>console.log('page error',e.message));
 await page.goto(addr);await page.locator('#password').fill(env.APP_PASSWORD);await page.locator('#go').click();await page.waitForURL(addr+'/');await page.locator('#prodLock').waitFor({state:'hidden'});
 await page.locator('#offlineEnable').click();await page.getByRole('button',{name:'启用',exact:true}).click();await page.waitForFunction(()=>document.getElementById('offlineEnable').textContent==='本机离线已启用');
 assert.equal(await page.evaluate(()=>!!navigator.serviceWorker.controller),true);
 await ctx.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});await page.locator('#prodLock').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'开单',exact:true}).first().click();await page.locator('[data-sku="p1"]').click();await page.locator('#submitOrder').click();
 await page.waitForFunction(()=>document.getElementById('stageBadge').textContent.includes('待传 1'));
 assert.equal(Object.keys((await readDoc(db)).wire).filter(k=>k.startsWith('revenue/')).length,0);
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('#prodLock').waitFor({state:'hidden'});await page.waitForFunction(()=>document.getElementById('stageBadge').textContent.includes('待传 1'));
 await ctx.setOffline(false);await page.locator('#stageSync').click();await page.waitForFunction(()=>document.getElementById('stageBadge').textContent.includes('待传 0'));
 const out=await readDoc(db);assert.equal(Object.keys(out.wire).filter(k=>k.startsWith('revenue/')).length,1);assert.equal(Object.entries(out.wire).filter(([k,v])=>k.startsWith('ledger/')&&v.revId).length,1);
 console.log('PASS Chromium actual login, enable offline, service worker offline reload, actual open-order UI, offline reload persisted, reconnect and cloud receipt exactly once');
 await browser.close();browser=null;
}finally{if(browser)await browser.close();server.close()}

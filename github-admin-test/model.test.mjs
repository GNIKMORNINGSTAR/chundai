import assert from 'node:assert/strict';
import {summarize,readOnlyFetch} from './model.mjs';
const doc={rev:3,wire:{"revenue/1":{id:"1",date:"2026-12-30",product:"A",qty:2,price:20,discount:0.8,amount:99,orderId:"o"},"revenue/2":{id:"2",date:"2026-12-30",manual:true,amount:9,qty:1,orderId:"o"},"ledger/1":{bean:1,tier:"bulk",dir:"in",qty:100},"ledger/2":{bean:1,tier:"bulk",dir:"out",qty:36},"ledger/3":{bean:1,tier:"100",dir:"in",qty:2},"products/1":{},"parts/1":{}},receipts:{x:{rev:3},y:{rev:2}}};
const m=summarize(doc);
assert.equal(m.amount,41);assert.equal(m.orders,1);assert.equal(m.quantity,3);assert.equal(m.stock[0].qty,64);assert.equal(m.stock[1].qty,2);assert.equal(m.receipts[0].rev,3);
assert.throws(()=>readOnlyFetch("https://api.github.com",{method:"PUT"}),/禁止写入/);
console.log('model and write guard passed');

import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const get=path=>worker.fetch(new Request('http://localhost'+path));
assert.equal((await get('/')).status,200);
assert.equal((await get('/styles.css')).status,200);
const response=await worker.fetch(new Request('http://localhost/api/compare',{method:'POST',body:JSON.stringify({positions:[0,2,5,9,14,20],k:3})}));
const data=await response.json();assert.equal(data.binary.answer,9);assert.equal(data.agreement,true);
assert.equal((await (await get('/api/benchmarks')).json()).rows.length,12);
console.log('Worker build validated: UI assets, live API, recorded benchmark endpoint.');

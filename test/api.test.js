import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeServer} from '../src/server.js';
test('HTTP API integration: health, compare, optimize, feasibility, invalid input, cap',async(t)=>{
 const server=makeServer(); await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(()=>{server.closeAllConnections();server.close();});
 const base='http://127.0.0.1:'+server.address().port;
 const post=async(path,body)=>{const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
 assert.equal((await (await fetch(base+'/api/health')).json()).ok,true);
 const d={positions:[0,2,5,9,14,20],k:3};
 let r=await post('/api/compare',d);assert.equal(r.status,200);assert.equal(r.data.binary.answer,9);assert.equal(r.data.linear.answer,9);assert.equal(r.data.agreement,true);
 r=await post('/api/optimize',d);assert.equal(r.data.binary.answer,9);
 r=await post('/api/feasible',{...d,distance:10});assert.equal(r.data.feasible,false);
 r=await post('/api/compare',{positions:[0,10000,20000],k:3});assert.equal(r.data.linear.status,'CAPPED');assert.equal(r.data.agreement,null);
 r=await post('/api/optimize',{positions:[0,0],k:2});assert.equal(r.status,400);
 r=await post('/api/optimize',{...d,lo:10});assert.equal(r.data.binary.status,'INFEASIBLE');
});

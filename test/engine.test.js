import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepare, feasible, solve, InputError} from '../src/engine.js';

test('assigned exercise: exact optimal placement and impossible next spacing',()=>{
 const d=prepare({positions:[0,2,5,9,14,20],k:3});
 for(const method of ['linear','binary']){
  const s=solve(d,method); assert.equal(s.answer,9); assert.deepEqual(s.selected,[0,9,20]);
  assert.equal(Math.min(...s.gaps),9);
 }
 assert.equal(feasible(d.positions,3,10),false);
});
test('unsorted input, all sites, endpoints, and restricted infeasible range',()=>{
 const p=[20,0,2,9,5,14];
 assert.equal(solve(prepare({positions:p,k:2})).answer,20);
 assert.equal(solve(prepare({positions:p,k:6})).answer,2);
 assert.equal(solve(prepare({positions:p,k:3,lo:10,hi:20})).status,'INFEASIBLE');
 assert.equal(solve(prepare({positions:p,k:3,lo:9,hi:9})).answer,9);
 assert.equal(solve(prepare({positions:p,k:3,lo:0,hi:0})).answer,0);
 assert.equal(solve(prepare({positions:p,k:3}), 'linear',{maxCalls:2}).status,'CAPPED');
 assert.deepEqual(p,[20,0,2,9,5,14]);
});
test('reject invalid data',()=>{
 for(const d of [
  {}, {positions:[0],k:2},{positions:[0,0],k:2},{positions:[0,1.5],k:2},
  {positions:[0,-1],k:2},{positions:[0,1],k:3},{positions:[0,1],k:1},
  {positions:[0,1],k:2,lo:4,hi:2},{positions:[0,1],k:2,hi:1e10}
 ]) assert.throws(()=>prepare(d),InputError);
});
function brute(p,k){
 let best=-1;
 function visit(start,arr){
  if(arr.length===k){best=Math.max(best,Math.min(...arr.slice(1).map((x,i)=>x-arr[i])));return;}
  for(let i=start;i<=p.length-(k-arr.length);i++)visit(i+1,[...arr,p[i]]);
 }
 visit(0,[]);return best;
}
test('300 deterministic random cases: brute-force oracle, monotonicity, algorithms agree',()=>{
 let seed=42; const rand=(n)=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
 for(let i=0;i<300;i++){
  const n=2+rand(7), sites=new Set();
  while(sites.size<n)sites.add(rand(31));
  const p=[...sites].sort((a,b)=>a-b), k=2+rand(n-1), d=prepare({positions:p,k});
  const expected=brute(p,k);
  let seenFalse=false;
  for(let dist=0;dist<=d.span+1;dist++){
   const ok=feasible(p,k,dist);
   assert.ok(!(ok&&seenFalse)); if(!ok)seenFalse=true;
  }
  assert.equal(solve(d,'binary').answer,expected);
  assert.equal(solve(d,'linear').answer,expected);
 }
});
test('million-value range has at most 20 binary feasibility calls',()=>{
 const d=prepare({positions:[0,990000,1980000], k:3,lo:1,hi:1000000});
 const s=solve(d); assert.equal(s.answer,990000); assert.ok(s.calls<=20);
});

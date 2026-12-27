import {writeFile,mkdir} from 'node:fs/promises';
import {cpus,platform,arch,totalmem} from 'node:os';
import assert from 'node:assert/strict';
import {prepare,solve,feasible} from '../src/engine.js';

const repeats=5, fullRange=1_000_000, fullCap=12_000;
const cases=[
 {label:'1%', fraction:.01,target:10_000,k:6,positions:[...Array.from({length:49_999},(_,i)=>i),50_000]},
 {label:'50%',fraction:.5,target:500_000,k:3,positions:[...Array.from({length:49_998},(_,i)=>i),500_000,1_000_000]},
 {label:'99%',fraction:.99,target:990_000,k:3,positions:[...Array.from({length:49_998},(_,i)=>i),990_000,1_980_000]}
];
const sizes=[100,500,2000,fullRange];
const mean=(values)=>values.reduce((a,b)=>a+b,0)/values.length;
function summary(runs) {
 const completed=runs.every(r=>r.status==='OPTIMAL');
 return {status:completed?'OPTIMAL':'CAPPED',completedRuns:runs.filter(r=>r.status==='OPTIMAL').length,
  answer:completed?runs[0].answer:null, partialLowerBound:completed?null:runs[0].partialLowerBound,
  calls:mean(runs.map(r=>r.calls)),elapsedMs:mean(runs.map(r=>r.elapsedMs)),
  p95CheckMs:mean(runs.map(r=>r.p95CheckMs)),
  solvesPerSecond:completed?1000/mean(runs.map(r=>r.elapsedMs)):null,
  runs:runs.map(({status,answer,partialLowerBound,calls,elapsedMs,p95CheckMs,solvesPerSecond})=>({status,answer,partialLowerBound,calls,elapsedMs,p95CheckMs,solvesPerSecond}))};
}
const rows=[];
for(const c of cases){
 assert.equal(c.positions.length,50_000);
 assert.equal(feasible(c.positions,c.k,c.target),true);
 assert.equal(feasible(c.positions,c.k,c.target+1),false);
 // Deterministic warm-up of the same engine; excluded from measurement.
 const warm=prepare({positions:c.positions,k:c.k,lo:c.target-20,hi:c.target+20});
 for(let i=0;i<8;i++){solve(warm,'linear');solve(warm,'binary');}
 for(const size of sizes){
  // Keep the same dataset, narrow the search interval around the known threshold.
  const lo=size===fullRange?1:c.target-Math.max(1,Math.floor(size*c.fraction))+1;
  const hi=lo+size-1;
  const d=prepare({positions:c.positions,k:c.k,lo,hi});
  const maxCalls=size===fullRange?fullCap:Infinity;
  const runs={binary:[],linear:[]};
  for(let i=0;i<repeats;i++){
   // Alternate ordering to reduce systematic warm-cache advantage.
   for(const method of (i%2===0?['linear','binary']:['binary','linear'])){
    const s=solve(d,method,{maxCalls:method==='linear'?maxCalls:Infinity});
    if(s.status==='OPTIMAL') assert.equal(s.answer,c.target);
    if(method==='binary') assert.equal(s.status,'OPTIMAL');
    runs[method].push(s);
   }
  }
  const linear=summary(runs.linear),binary=summary(runs.binary);
  rows.push({case:c.label,target:c.target,k:c.k,n:c.positions.length,lo,hi,rangeSize:size,linear,binary,
   theoreticalLinearCalls:Math.min(c.target-lo+2,size),
   callReduction:linear.status==='OPTIMAL'?linear.calls/binary.calls:null,
   speedup:linear.status==='OPTIMAL'?linear.elapsedMs/binary.elapsedMs:null});
  console.log(c.label,'range',size,'linear',linear.status,linear.calls,linear.elapsedMs.toFixed(3)+'ms','binary',binary.calls,binary.elapsedMs.toFixed(3)+'ms');
 }
}
const data={generatedAt:new Date().toISOString(),environment:{node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,memoryBytes:totalmem()},
  methodology:{repeats,fullRange,linearCap:fullCap,positions:50_000,rangeSizes:sizes,
  notes:'Same sorted positions and predicate for both methods; 8 warm-up runs per case; 5 measured solves, alternating method order; elapsed includes search and per-call timing, excludes sorting, reconstruction, and p95 calculation. p95 is the mean of each run’s nearest-rank p95. Throughput is 1000/mean solve ms for completed runs only. Full-range naive attempts cap at 12,000 feasibility calls. Smaller windows contain the known exact boundary and finish without a cap.'},rows};
await mkdir('benchmarks',{recursive:true});
await writeFile('benchmarks/results.json',JSON.stringify(data,null,2)+'\n');
const head='case,range_size,lo,hi,target,method,status,completed_runs,mean_calls,mean_solve_ms,mean_p95_check_ms,solves_per_second,theoretical_linear_calls\n';
await writeFile('benchmarks/results.csv',head+rows.flatMap(r=>['linear','binary'].map(m=>[r.case,r.rangeSize,r.lo,r.hi,r.target,m,r[m].status,r[m].completedRuns,r[m].calls,r[m].elapsedMs,r[m].p95CheckMs,r[m].solvesPerSecond??'',r.theoreticalLinearCalls].join(','))).join('\n')+'\n');

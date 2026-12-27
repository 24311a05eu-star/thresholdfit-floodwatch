// Additional experiment matching the supplied Step 4 workload exactly.
// Rounded offsets may repeat by design. Positive spacing means equal offsets
// cannot both be picked, and K=2 makes the endpoint distance the exact optimum.
// This independent benchmark feeds sorted nondecreasing observations directly
// to the same search engine; the live application still rejects duplicate sites.
import {writeFile,mkdir} from 'node:fs/promises';
import {cpus,platform,arch,totalmem} from 'node:os';
import assert from 'node:assert/strict';
import {feasible,solve} from '../src/engine.js';

const M=50_000,K=2,repeats=5;
const ranges=[1_000,10_000,100_000,1_000_000];
const fractions=[0.01,0.5,0.99];
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
function summarize(runs) {
 const meanMs=mean(runs.map(s=>s.elapsedMs));
 return {
  status:'OPTIMAL', completedRuns:runs.length, answer:runs[0].answer,
  calls:mean(runs.map(s=>s.calls)),elapsedMs:meanMs,
  p95CheckMs:mean(runs.map(s=>s.p95CheckMs)),
  solvesPerSecond:1000/meanMs,
  runs:runs.map(({answer,calls,elapsedMs,p95CheckMs})=>({answer,calls,elapsedMs,p95CheckMs}))
 };
}
const rows=[];
for(const hi of ranges) for(const f of fractions) {
 const end=Math.round(hi*f);
 const positions=Array.from({length:M},(_,i)=>Math.round(i*end/(M-1)));
 const data={positions,k:K,lo:1,hi,span:end};
 assert.equal(positions.length,M);
 assert.equal(positions[0],0);
 assert.equal(positions.at(-1),end);
 assert.equal(feasible(positions,K,end),true);
 assert.equal(feasible(positions,K,end+1),false);
 // Warm up briefly on the same data, but exclude these calls from results.
 const warm={...data,lo:Math.max(1,end-8),hi:Math.min(hi,end+8)};
 for(let j=0;j<3;j++){solve(warm,'binary');solve(warm,'linear');}
 const runs={linear:[],binary:[]};
 for(let j=0;j<repeats;j++){
  for(const method of (j%2===0?['binary','linear']:['linear','binary'])){
   if(method==='linear'&&hi>100_000)continue;
   const s=solve(data,method);
   assert.equal(s.status,'OPTIMAL');
   assert.equal(s.answer,end);
   runs[method].push(s);
  }
 }
 const binary=summarize(runs.binary);
 const linear=runs.linear.length?summarize(runs.linear):{
  status:'SKIPPED',reason:'As specified, linear search is omitted for hi > 100,000.',
  completedRuns:0,answer:null,calls:null,elapsedMs:null,p95CheckMs:null,solvesPerSecond:null,runs:[]
 };
 rows.push({rangeSize:hi,fraction:f,boundary:`${Math.round(100*f)}%`,k:K,n:M,distinctOffsets:new Set(positions).size,target:end,
  linear,binary,theoreticalLinearCalls:Math.min(hi,end+1),
  speedup:linear.status==='OPTIMAL'?linear.elapsedMs/binary.elapsedMs:null});
 console.log(`Range ${hi}, ${f*100}%: answer ${end}; binary ${binary.calls} checks, ${binary.elapsedMs.toFixed(3)} ms; linear ${linear.status==='OPTIMAL'?`${linear.calls} checks, ${linear.elapsedMs.toFixed(3)} ms`:'SKIPPED'}`);
}
const notes='Exact prescribed coordinates round(i*end/(M-1)); M=50,000 entries, K=2, LO=1, HI=1,000/10,000/100,000/1,000,000, end=round(HI*f) for f=1%,50%,99%. Rounded duplicates are retained to match the supplied workload and cannot both be chosen at positive spacing. The live API still rejects duplicate sites. Five measured repetitions per eligible method; three warm-up pairs excluded, alternating order, same sorted data and greedy check. p95 is mean of per-run nearest-rank p95. Search timing excludes construction, sorting, placement reconstruction and p95 postprocessing. Linear is skipped at HI=1,000,000 per original rule, not a measured speedup.';
const data={generatedAt:new Date().toISOString(),environment:{node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,memoryBytes:totalmem()},
 methodology:{positions:M,k:K,repeats,ranges,fractions,notes},rows};
await mkdir('benchmarks',{recursive:true});
await writeFile('benchmarks/prescribed-results.json',JSON.stringify(data,null,2)+'\n');
const columns='range,boundary,positions,distinct_offsets,k,target,method,status,completed_runs,mean_calls,mean_solve_ms,mean_p95_check_ms,solves_per_second,theoretical_linear_calls';
const csv=rows.flatMap(r=>['linear','binary'].map(m=>[r.rangeSize,r.boundary,r.n,r.distinctOffsets,r.k,r.target,m,r[m].status,r[m].completedRuns,r[m].calls,r[m].elapsedMs,r[m].p95CheckMs,r[m].solvesPerSecond,r.theoreticalLinearCalls].map(v=>v??'').join(',')));
await writeFile('benchmarks/prescribed-results.csv',[columns,...csv].join('\n')+'\n');

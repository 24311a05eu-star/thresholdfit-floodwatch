import {prepare, feasible, placement, solve, InputError} from './engine.js';
export const MAX_BODY = 2_000_000;
const LINEAR_CAP = 2500;

export function handleApi(method, path, body, benchmarkData=null) {
  try {
    if (method==='GET' && path==='/api/health') return {status:200,body:{ok:true}};
    if (method==='GET' && path==='/api/benchmarks') return benchmarkData
      ? {status:200,body:benchmarkData} : {status:503,body:{error:'Benchmark data not generated.'}};
    if (method!=='POST') return {status:404,body:{error:'Endpoint not found.'}};
    if (!['/api/optimize','/api/compare','/api/feasible'].includes(path))
      return {status:404,body:{error:'Endpoint not found.'}};
    const data=prepare(body);
    const context={candidateCount:data.positions.length, k:data.k, lo:data.lo, hi:data.hi, span:data.span};
    if (path==='/api/feasible') {
      const d=body.distance;
      if (!Number.isSafeInteger(d)||d<0||d>1_000_000_000) throw new InputError('Distance must be a non-negative integer.');
      const ok=feasible(data.positions,data.k,d);
      return {status:200,body:{...context,distance:d,feasible:ok,selected:ok?placement(data.positions,data.k,d):[]}};
    }
    const binary=solve(data,'binary',{trace:true});
    if(path==='/api/optimize') return {status:200,body:{...context,binary}};
    const linear=solve(data,'linear',{maxCalls:LINEAR_CAP,trace:true});
    return {status:200,body:{...context,binary,linear,linearCap:LINEAR_CAP,
      agreement:linear.status==='CAPPED'?null:linear.answer===binary.answer}};
  } catch(error) {
    if(error instanceof InputError) return {status:400,body:{error:error.message}};
    throw error;
  }
}

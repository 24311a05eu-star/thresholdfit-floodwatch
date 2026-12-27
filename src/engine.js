// Distances are exact, non-negative integer offsets in a consistent user-selected unit.
export const MAX_POSITIONS = 50_000;
export const MAX_COORD = 1_000_000_000;
export class InputError extends Error {}

export function prepare(input) {
  if (!input || typeof input !== 'object') throw new InputError('Provide a JSON object.');
  const {positions, k, lo = 0, hi} = input;
  if (!Array.isArray(positions) || positions.length < 2 || positions.length > MAX_POSITIONS)
    throw new InputError('Provide 2–50,000 candidate positions.');
  if (positions.some(p => !Number.isSafeInteger(p) || p < 0 || p > MAX_COORD))
    throw new InputError('Positions must be integer offsets from 0 to 1,000,000,000.');
  const sorted = [...positions].sort((a,b) => a-b);
  if (sorted.some((p,i) => i > 0 && p === sorted[i-1]))
    throw new InputError('Candidate positions must be distinct.');
  if (!Number.isSafeInteger(k) || k < 2 || k > sorted.length)
    throw new InputError('Sensor count must be an integer between 2 and the number of candidates.');
  const span = sorted.at(-1) - sorted[0];
  const upper = hi ?? span;
  if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(upper) || lo < 0 || upper < lo || upper > MAX_COORD)
    throw new InputError('Search bounds must satisfy 0 ≤ LO ≤ HI ≤ 1,000,000,000.');
  return { positions: sorted, k, lo, hi: upper, span };
}

// Greedily select the earliest possible site. If any placement works for d,
// the greedy placement works too: each greedy site is no later than its counterpart.
export function feasible(positions, k, d) {
  let last = positions[0], count = 1;
  for (let i=1; i<positions.length; i++) {
    if (positions[i]-last >= d) {
      last = positions[i];
      if (++count >= k) return true;
    }
  }
  return false;
}

export function placement(positions, k, d) {
  const selected = [positions[0]];
  for (let i=1; i<positions.length && selected.length<k; i++) {
    if (positions[i]-selected.at(-1) >= d) selected.push(positions[i]);
  }
  return selected;
}

function p95(samples) {
  if (!samples.length) return null;
  const sorted = [...samples].sort((a,b)=>a-b);
  return sorted[Math.ceil(sorted.length * .95)-1];
}

// The instrumentation and predicate are identical for both search methods.
export function solve(data, method='binary', {maxCalls=Infinity, trace=false}={}) {
  if (!['binary','linear'].includes(method)) throw new InputError('Choose binary or linear.');
  if (!(maxCalls > 0)) throw new InputError('maxCalls must be positive.');
  const started = performance.now();
  const samples = [], steps = [];
  let answer = null, completed = true;
  const test = (d,l,h) => {
    const t = performance.now();
    const ok = feasible(data.positions,data.k,d);
    samples.push(performance.now()-t);
    if (trace && steps.length < 100) steps.push({lo:l,hi:h,mid:d,feasible:ok});
    return ok;
  };
  let lo = data.lo, hi = data.hi;
  if (method === 'linear') {
    // For maximum-feasible searches, scan upwards; stop at the first false.
    for (let d=lo; d<=hi; d++) {
      if (samples.length >= maxCalls) { completed=false; break; }
      if (!test(d,d,hi)) break;
      answer = d;
    }
  } else {
    while (lo <= hi) {
      if (samples.length >= maxCalls) { completed=false; break; }
      const mid = lo + Math.floor((hi-lo)/2);
      if (test(mid,lo,hi)) { answer = mid; lo = mid+1; }
      else hi = mid-1;
    }
  }
  const elapsedMs = performance.now()-started;
  const selected = completed && answer !== null ? placement(data.positions,data.k,answer) : [];
  return {method, status:!completed?'CAPPED':answer===null?'INFEASIBLE':'OPTIMAL',
    answer:completed?answer:null, partialLowerBound:completed?null:answer, selected,
    gaps:selected.slice(1).map((p,i)=>p-selected[i]), calls:samples.length, elapsedMs,
    p95CheckMs:p95(samples), solvesPerSecond:completed&&elapsedMs>0?1000/elapsedMs:null,
    trace:steps, traceTruncated:trace&&samples.length>steps.length};
}

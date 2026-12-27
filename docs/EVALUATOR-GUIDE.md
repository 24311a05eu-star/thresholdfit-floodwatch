# ThresholdFit — evaluator and viva guide

**Live site:** https://thresholdfit-floodwatch.vercel.app/
**GitHub:** https://github.com/24311a05eu-star/thresholdfit-floodwatch

## 1. Thirty-second introduction
ThresholdFit is a flood-sensor placement planning tool. Given a set of approved integer offsets along a river corridor and K sensors, it chooses K distinct sites to maximise the smallest gap between adjacent sensors. It uses binary search on answer with a greedy monotonic feasibility check. We compare it against linear probing using identical sorted inputs and the same check, capture actual measurements, expose a REST API, and visualise selected positions and performance.

Scope: synthetic candidate offsets, not surveyed Musi River data. This is an exact spacing model, not a prediction model or a guarantee of flood detection or real-world coverage.

## 2. Understand the algorithm by hand
Example positions sorted: 0, 2, 5, 9, 14, 20; K=3. We ask whether a proposed minimum gap d is possible. Begin at 0, always take the next earliest site that is at least d away, then repeat until three sensors are placed.

- d=10: start at 0, next site 14, no site ≥24. Only two fit; false.
- d=9: start at 0, next site 9, next site 20. Three fit; true.
- Therefore the best minimum gap is 9 because 9 works and 10 does not. The selected sites have gaps 9 and 11.

Why greedy? Selecting the earliest feasible site always leaves at least as much room for later sensors as selecting a later one. Inductively greedy's i-th site is no later than the i-th site of any feasible placement. So if any arrangement fits K sites, greedy fits them too.

Why binary search? Feasibility is monotonic. If d works, every smaller nonnegative d works. If d fails, every larger d fails. This creates a true-then-false boundary. Binary search finds the largest true value.

Live trace using bounds [0,20]:

| Low | Mid | High | Feasible? | Action |
|---:|---:|---:|:---|:---|
| 0 | 10 | 20 | No | High becomes 9 |
| 0 | 4 | 9 | Yes | Save 4; low becomes 5 |
| 5 | 7 | 9 | Yes | Save 7; low becomes 8 |
| 8 | 8 | 9 | Yes | Save 8; low becomes 9 |
| 9 | 9 | 9 | Yes | Save 9; low becomes 10, stop |

## 3. Know the project files
- src/engine.js: validate/sort input (prepare), greedy check (feasible), reconstruct chosen sites (placement), binary and linear searches (solve).
- src/api.js: input validation and REST route handling. /api/compare runs both methods; /api/optimize runs binary; /api/feasible checks one distance; /api/benchmarks serves measured data.
- src/server.js: a native Node.js HTTP server for local development.
- src/vercel-handler.js and api/: Vercel serverless adapters for exactly the same algorithm.
- public/index.html, public/app.js, public/styles.css: interactive inputs, POST requests, results, charts, validation and CSV download.
- scripts/benchmark.js: original benchmark, 50,000 distinct positions; scripts/benchmark-prescribed.js: additional exact prescribed workload, 50,000 generated entries, K=2, 1K/10K/100K/1M intervals.
- test/: correctness tests, 300 deterministic brute-force oracle cases, monotonicity, API and Vercel tests.

## 4. Explain complexity
Let M be candidate count and R be the number of integer values in the answer range.
- Sort once: O(M log M).
- Greedy check: O(M) worst case, O(1) extra space.
- Optimised search: O(M log R) after sorting.
- Naive linear probing: O(MR) worst case; if the true boundary is reached early, fewer checks.
- Reconstruct K sites: O(M) time and O(K) output. Instrumentation stores per-check timings to calculate p95, so that measured implementation uses additional memory proportional to the check count.

## 5. Understand both benchmark sets
Original dashboard: five repeats over 50,000 **distinct** candidate sites, full million-value interval, three target boundaries. At 1% the original run recorded 10,001 linear checks and 20 binary checks, 641.50 ms and 3.99 ms. At 50% and 99% the full linear scans stop at 12,000 checks, so do not claim completed speedups for them.

Additional prescribed experiment: 50,000 generated offsets, K=2, ranges 1,000, 10,000, 100,000 and 1,000,000; 1%, 50%, 99% boundaries. The endpoint distance is the exact answer for K=2. Rounding introduces duplicate offsets in smaller ranges, deliberately kept to match the assignment workload; positive spacing cannot select duplicate offsets. The interactive API separately rejects duplicate candidate sites. Linear is skipped at 1,000,000 as explicitly prescribed. See README and benchmarks/prescribed-results.csv for the actual figures, raw samples and chart. Do not confuse the two experiments or compare their absolute timings as if the setup were identical.

Time varies by hardware, JIT warm-up, timer overhead and input. Binary search is not necessarily faster when the optimum is near the lower bound. The number of feasibility calls is a deterministic and more portable measure. Throughput and p95 measure different quantities: completed solves per second and per-check tail latency respectively.

## 6. Two-minute presentation script
- 0:00–0:18: Introduce the application and synthetic sample problem.
- 0:18–0:30: Enter the six sites, K=3, and explain output 9 and selected sites.
- 0:30–0:48: Show the binary search trace and compare calls. Explain why d=10 fails.
- 0:48–1:00: Change K to 5; result 4. This shows the output is dynamic.
- 1:00–1:08: Enter K=7; reject the invalid request. Reset.
- 1:08–1:42: Show Benchmarks and explain calls, measured runtimes, caps, additional prescribed ranges and K=2.
- 1:42–2:00: Show benchmark CSV export and conclude with Vercel link, GitHub and the project's scope.

## 7. Viva questions — try answering before reading
**Q:** Why not just place sensors equally spaced?  
**A:** The available sites are discrete; ideal evenly spaced points might not exist. We choose from approved sites.

**Q:** How can the earliest greedy site be guaranteed safe?  
**A:** It leaves at least as much remaining room as any later feasible choice, so it cannot reduce the number of later placements.

**Q:** What happens when K > M or K < 2?  
**A:** The live API rejects invalid input with HTTP 400. At least two sensors are necessary to define a minimum neighbouring gap.

**Q:** What is monotonicity here?  
**A:** A feasible gap means every smaller gap is also feasible; an infeasible gap means larger ones are infeasible.

**Q:** Why do you set high to max(position)-min(position)?  
**A:** No adjacent gap can exceed the full corridor span. The upper bound is safe (a tighter bound floor(span/(K−1)) is possible).

**Q:** Why does binary search not always take exactly 20 checks?  
**A:** It halves a changing interval, so actual calls may be fewer depending on the boundary. A million-value interval requires at most 20.

**Q:** Is the application a flood forecasting model?  
**A:** No. It is a placement spacing optimiser over synthetic or user-supplied approved offsets.

**Q:** How did you verify correctness?  
**A:** The assigned sample, invalid and restricted ranges, 300 brute-force oracle comparisons, monotonicity verification, feasibility API tests and actual live Vercel checks.

**Q:** How are frontend and backend connected?  
**A:** Browser sends JSON via POST to /api/compare; backend validates, sorts, runs both searches, reconstructs positions and returns JSON. Benchmarks endpoint serves measured artefacts.

**Q:** Did you use React, Express or Render?  
**A:** No. The working implementation uses native Node.js and browser JavaScript, with Vercel serverless functions for deployment. The functional requirements are preserved; no packages are needed. If a faculty rubric explicitly mandates those technologies, state the deviation.

**Q:** Why is your original benchmark different from the assigned K=2 experiment?  
**A:** The original distinct-candidate workloads test meaningful K>2 cases. The additional prescribed benchmark follows the exact K=2 formula and ranges, preserving duplicate offsets produced by rounding and skipping linear at the million-value range. Both are reported separately.

**Q:** Where exactly can I see your source and demo?  
**A:** The live link and the source repository are at the top of this guide. README links the two measured datasets, charts and screenshots, and the two-minute walkthrough is in docs/live-demo.mp4.

## Self-check before submission
Without looking, explain why 9 is feasible but 10 is not, what monotonicity implies, why binary search is O(M log R), what the 500x call reduction means, and why skipped runs do not count as observed results. Each team member should demonstrate the app once and answer these aloud. This guide prepares you; actual understanding must be verified by your own practice.

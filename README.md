# ThresholdFit — FloodWatch

**Live deployment (Vercel Hobby): [thresholdfit-floodwatch.vercel.app](https://thresholdfit-floodwatch.vercel.app/)**

Exact corridor infrastructure spacing for river monitoring sensors. A planning team supplies the approved locations (integer distance along a corridor) and a fixed sensor budget K. The tool chooses K locations that maximise the minimum distance between adjacent selected sensors.

![Placement planner running with the assigned sample](docs/planner.jpg)

**Scope:** spacing optimisation only. The locations are assumed to be pre-approved. The application does not predict floods, determine optimal hazard coverage, ingest sensor telemetry, or claim a real geographic map.

## Quick start for beginners

Open [the beginner guide](BEGINNER-GUIDE.md). On Windows, double-click `START-WINDOWS.cmd` after installing Node.js, or open `START-HERE.html` directly in a browser for the fully local offline demo (no installation; no HTTP backend). The GitHub-hosted source and the offline demo use the same algorithm.

## Run locally

Requirements: Node.js 20 or later, Git. No database, API keys, authentication, or npm dependencies are required.

```bash
npm test
npm start
```

Open http://localhost:3000. The initial example is already loaded. Try changing the sensor count, importing a single-column CSV (optional `position` header), or exporting selected sites. Choose km or m as the input's label; the application does not convert distances or mix units.

## Algorithm

For a sorted list of distinct positions P and integer distance d, the monotonic predicate `feasible(d)` starts at the earliest site and repeatedly selects the earliest site at least d away from the last selected site. It returns true as soon as K sites fit. If d is feasible, any smaller non-negative spacing is feasible too; if d is infeasible, every larger spacing is infeasible.

Greedy correctness: in any feasible ordered placement q1,...,qK, the first greedy site is no later than q1. Inductively, the next earliest greedy site is no later than the corresponding q because that q remains a valid option. Thus if some arrangement can fit K sites, the greedy check will fit K.

Two searches use the identical predicate:

- **Naive:** scan from LO to HI until the first false; return the previous feasible distance, or INFEASIBLE. This is linear probing for a maximum (not a minimum). On a capped run return CAPPED, not a claimed optimum.
- **Optimised:** inclusive binary search using a safe midpoint. If feasible, record mid and move LO = mid + 1; otherwise HI = mid − 1. The recorded last true value is the exact optimum. If no feasible value exists, return INFEASIBLE.
- Reconstruction: re-run greedy placement at the final spacing.

Default bounds: LO = 0, HI = last − first. Bounds can be explicitly supplied via the API. A bounded API result is optimal **within the submitted search interval**, not necessarily globally optimal. A tighter upper bound floor(span/(K−1)) is possible; we use the full span by default and the assigned [1,1,000,000] interval for benchmarks.

### Assigned sample

P = [0, 2, 5, 9, 14, 20], K = 3, bounds [0, 20].

| LO | MID | HI | Feasible? |
|---:|---:|---:|:---|
| 0 | 10 | 20 | No |
| 0 | 4 | 9 | Yes |
| 5 | 7 | 9 | Yes |
| 8 | 8 | 9 | Yes |
| 9 | 9 | 9 | Yes |

Result: **9**, selected **[0, 9, 20]**, gaps 9 and 11. Binary: 5 checks. Linear: 11 checks (0 through 10).

### Complexity

M = number of candidate positions; R = HI − LO + 1; K = selected sensor count.

| Step | Time | Auxiliary space |
|---|---|---|
| Validate and sort | O(M log M) | O(M) sorted copy; sorting implementation dependent |
| Greedy feasibility | O(M) worst case | O(1) |
| Linear search | O(RM) worst case | O(1) bare search |
| Binary search | O(M log(R+1)) | O(1) bare search |
| Placement reconstruction | O(M) | O(K) output |

With a partially feasible range, linear performs min(R, x* − LO + 2) calls (one extra for the first false unless the maximum is HI). Binary performs at most floor(log2 R)+1 predicate calls for a nonempty range, i.e. at most 20 for R=1,000,000. The measured implementation stores individual timings and sorts them for p95: O(C) extra memory and O(C log C) postprocessing for C calls; trace storage is capped at 100 records. Benchmark search times exclude this postprocessing, sorting and reconstruction, and include timer overhead.

Edge cases: invalid or duplicate sites, negative/fractional positions, fewer than two sensors, K>N, unsorted data, one-value intervals, and a restricted interval containing no feasible spacing. For valid default bounds, placing K≤M distinct sites is always feasible at d=0.

## REST API

All JSON endpoints are implemented in `src/api.js`, with the Node HTTP adapter in `src/server.js` a generated Worker adapter, and Vercel serverless functions in `api/` for independent hosting.

| Method / route | Description |
|---|---|
| GET /api/health | API health |
| POST /api/optimize | Exact binary search result, placements and trace |
| POST /api/compare | Same binary and linear predicate, live cap 2,500 calls |
| POST /api/feasible | Check a specified distance |
| GET /api/benchmarks | Saved measured results including raw runs |

```bash
curl -X POST http://localhost:3000/api/compare \
  -H 'Content-Type: application/json' \
  -d '{"positions":[0,2,5,9,14,20],"k":3}'
```

Response has `binary.answer=9`, `binary.selected=[0,9,20]`, `binary.calls=5`, `linear.calls=11`, `agreement=true`. Invalid requests return HTTP 400 with error text. A correctly formed infeasible request returns status INFEASIBLE in the result; a capped attempt returns CAPPED, no final answer, and a partial lower bound. The live API validates 2–50,000 distinct sites within [0,1e9] and limits JSON body to 2 MB. For large ranges use /api/optimize if a runtime-limited host cannot run the capped comparison.

## Benchmark results (actual)

Run `npm run benchmark` from the repository root. It constructs three deterministic 50,000-site sets with exact boundaries of 10,000, 500,000 and 990,000. Their optima are asserted by checking feasibility at x* and infeasibility at x*+1.

- 1%: 0…49,998 plus 50,000; K=6. Span bound proves x*≤10,000, and 0, 10,000, 20,000, 30,000, 40,000, 50,000 fit.
- 50%: 0…49,997 plus 500,000 and 1,000,000; K=3. Span bound and the three evenly spaced points prove the optimum.
- 99%: 0…49,997 plus 990,000 and 1,980,000; K=3. Same proof.

Search [1,1,000,000] plus smaller windows of size 100, 500 and 2,000 containing the known boundary at approximately the requested percentile. Five measured runs per method / case / interval (120 attempts total), eight warmups per case, alternating method order, and identical sorted datasets. The full-range linear scan has a deterministic cap of 12,000 calls. Timings use performance.now(); mean per-run nearest-rank p95 and throughput (1000 / mean completed solve ms) are recorded. Capped attempts have no completed solves/sec or speedup. Small cases can be faster linearly when the boundary is very near LO.

| Boundary | Linear calls | Linear mean ms | Binary calls | Binary mean ms |
|---|---:|---:|---:|---:|
| 10,000 (1%) | 10,001 | 641.50 | 20 | 3.99 |
| 500,000 (50%) | 12,000 capped | 343.08 partial | 19 | 2.84 |
| 990,000 (99%) | 12,000 capped | 321.22 partial | 20 | 2.75 |

The completed 1% case achieves about **500× fewer predicate evaluations** and **161× measured search speedup**. For the capped cases, full linear call counts would be 500,001 and 990,001 by analysis; they are not measured complete runs. The completed 2,000-value windows provide honest head-to-head comparisons for those cases. Timings will vary across machines and hosted timers.

![Measured chart, 50,000 candidates and five-run averages](benchmarks/comparison.png)

All records (including p95, solves/sec, environment, raw five-run samples) are in [results.json](benchmarks/results.json) and [results.csv](benchmarks/results.csv). Optional graph regeneration: `python scripts/plot-benchmarks.py` with matplotlib installed. The Benchmarks UI reads the saved artifact through the API, not simulated numbers.

![Benchmark dashboard running](docs/benchmarks.jpg)

## Additional prescribed benchmark (K = 2)

To match the original Step 4 exactly, this independent experiment uses 50,000 generated entries, K=2, ranges of 1,000 / 10,000 / 100,000 / 1,000,000, and 1%, 50%, 99% optimum boundaries. It uses the same greedy feasibility and binary/linear search engine as the original comparison. Five measured repetitions per applicable method; three warm-up pairs excluded.

The supplied rounded coordinate formula intentionally creates duplicates when the interval is short. These are **50,000 generated entries**, not necessarily 50,000 distinct candidate sites (the raw data gives distinct counts). The live API still requires distinct sites. For K=2 and positive integer spacing, the endpoint distance is the exact answer, and repeated offsets cannot change it. This is synthetic test data, not surveyed river measurements.

| Range | Boundary | Optimal gap | Linear checks | Binary checks | Linear mean ms | Binary mean ms |
|---:|---:|---:|---:|---:|---:|---:|
| 1,000 | 1% | 10 | 11 | 10 | 0.607 | 0.798 |
| 1,000 | 50% | 500 | 501 | 9 | 30.681 | 1.059 |
| 1,000 | 99% | 990 | 991 | 10 | 56.456 | 1.194 |
| 10,000 | 1% | 100 | 101 | 14 | 5.114 | 1.441 |
| 10,000 | 50% | 5,000 | 5,001 | 13 | 172.740 | 0.714 |
| 10,000 | 99% | 9,900 | 9,901 | 14 | 372.460 | 0.918 |
| 100,000 | 1% | 1,000 | 1,001 | 16 | 24.442 | 0.754 |
| 100,000 | 50% | 50,000 | 50,001 | 16 | 1728.028 | 1.011 |
| 100,000 | 99% | 99,000 | 99,001 | 17 | 3325.974 | 0.961 |
| 1,000,000 | 1% | 10,000 | Skipped | 20 | — | 2.272 |
| 1,000,000 | 50% | 500,000 | Skipped | 19 | — | 1.261 |
| 1,000,000 | 99% | 990,000 | Skipped | 20 | — | 2.222 |

Linear search is skipped for 1,000,000 exactly as prescribed; no complete linear runtime or speedup is claimed for those rows. In the small 1% case linear may be slightly faster despite more calls. Timings depend on machine and instrumentation.

![Additional exact prescribed workload: feasibility calls and elapsed time against range size](benchmarks/prescribed-comparison.png)

Raw measured five-run samples and metadata: [prescribed-results.json](benchmarks/prescribed-results.json) and [prescribed-results.csv](benchmarks/prescribed-results.csv). Reproduce with `node scripts/benchmark-prescribed.js` and regenerate the chart with `python scripts/plot-prescribed.py`. The original website dashboard retains the separate 50,000-distinct-candidate benchmark.

## Repository map

- `src/engine.js` – pure algorithm, shared predicate and timing instrumentation
- `test/engine.test.js` – independent combination-enumeration oracle + 300 randomised cases; monotonicity and edge case tests
- `src/api.js`, `src/server.js`, `test/api.test.js` – API and actual HTTP integration tests
- `scripts/benchmark.js`, `benchmarks/` – original deterministic benchmark, data and graphs
- `scripts/benchmark-prescribed.js` – the additional exact prescribed K=2 benchmark
- `scripts/plot-prescribed.py` – chart generation for the additional experiment
- `api/`, `src/vercel-handler.js`, `vercel.json` – deployment adapters and settings
- `public/` – responsive vanilla JS interface and CSV support
- `scripts/build-worker.js` – same-engine Worker bundle, not a rewritten algorithm
- `docs/interview.md` and `docs/EVALUATOR-GUIDE.md` – algorithm defence and interview preparation
- [`docs/live-demo.mp4`](docs/live-demo.mp4) – two-minute continuous, captioned live-browser demonstration using the identical local Node backend; the Vercel production site was verified separately
- `docs/demo-walkthrough.mp4` – backup video assembled from actual browser screenshots showing both views. This is a screenshot-based walkthrough, not continuous screen recording. An optional `scripts/demo.py` can produce a continuous test recording with Python Playwright and Chromium available.
- `.github/workflows/ci.yml` – automated Node tests and Worker validation on push

## Deployment

**Production:** [ThresholdFit — FloodWatch](https://thresholdfit-floodwatch.vercel.app/). Vercel Hobby uses Node functions under `api/` with the same algorithm and API handler. `vercel.json` runs `node --test` and serves the `public/` directory. All eight automated test groups passed on Vercel. The homepage, health, compare and benchmark endpoints were also verified without authentication on 27 December 2026.

The Node server is directly deployable to a Node-compatible free-tier host, subject to account/plan availability. It listens on the provider-supplied PORT. The Dockerfile also supports container hosting. See [submission and GitHub steps](docs/SUBMISSION.md). The optional Site adapter builds with `npm run build` and is locally validated using `npm run validate:worker`; the Site hosting manifest belongs to the associated private hosted project.

## Resume bullet

Built ThresholdFit — FloodWatch, a corridor infrastructure spacing planner using binary search on answer and a greedy monotonic feasibility simulator, reducing measured feasibility evaluations from 10,001 to 20 and average search time from 641.50 ms to 3.99 ms on a 50,000-candidate, million-value workload (five-run average; environment-dependent).

## Trade-offs and limitations

This is an exact integer-distance max-min spacing model, not a general facility-location, uniform coverage, flood warning or hydrology model. Different sensor installation costs, mandatory sites, multiple river branches, coverage radii and changing water conditions are not part of the assigned predicate. Adding those constraints requires re-proving monotonicity and the greedy check. The UI uses a schematic corridor, not GIS data. No permanent data storage or user accounts are used. Very dense layouts show representative pixels at a fixed viewport; the export contains every selected site. Use the measured local runs instead of interpreting zero-resolution hosted timers as performance evidence.



## Interactive expo tools

- **How the algorithm works:** Replay the actual backend binary-search trace by stepping or playing it. The greedy scan highlights why each candidate is accepted or skipped; the displayed optimum and next infeasible distance establish the boundary. For large datasets, only the first 18 examined sites are shown per step.
- **Map planner:** Click approximate candidate coordinates in the intended corridor order, or enter latitude/longitude manually. The interactive OpenStreetMap base layer requires internet access; if tiles fail, the coordinate grid and algorithm still work. The input to the unchanged core is the cumulative great-circle distance between successive points, rounded to whole metres. This is an approximation, not surveyed river distance or verified deployment sites. The sample corridor is illustrative. Select a sensor count, optimize, then transfer the offsets into the regular planner to replay and compare the searches.
- **Custom benchmark:** Generate evenly spaced integer sites and run five live comparisons on the existing `/api/compare` endpoint. The table reports mean calls, solve time, p95 check time and completed solves/sec. Linear probing is capped at 2,500 calls per request; capped times are not completed solves or speedups. Historical assignment benchmark files and their recorded results remain unchanged.

Run `npm test` for the original algorithm/API tests plus a lightweight DOM-controller regression harness using a real local HTTP API. The browser tile service and visual layout are external to this test.

# Verification — 27 December 2026

A fresh verification run of the GitHub project. All 6 Node test groups passed (including 300 deterministic brute-force cases and HTTP API tests); the Worker build and adapter validation passed. The offline browser demo passed a DOM-based interaction test including the default answer, five sensors, input errors and the benchmark view. Canvas rendering and Windows launcher execution were not tested on an actual Windows machine.

The following fresh numbers use the same five-run, 50,000-site benchmark and one-million-value search interval. The original measured benchmark set remains the canonical dataset used in the README, graph and UI. Timing varies from machine to machine.

| Boundary | Linear checks | Linear mean ms | Binary checks | Binary mean ms |
|---|---:|---:|---:|---:|
| 1% | 10,001 | 362.429 | 20 | 3.281 |
| 50% | 12,000 (capped) | 197.622 (partial) | 19 | 1.233 |
| 99% | 12,000 (capped) | 198.789 (partial) | 20 | 1.615 |

The 1% case completed both searches; the other two linear attempts were capped at 12,000 checks. No complete linear speedup is claimed for the capped cases.

Environment: Node v24.24.0, linux x64, INTEL(R) XEON(R) PLATINUM 8573C.

Raw five-run samples: [JSON](../benchmarks/recheck-2026-12-27.json) and [CSV](../benchmarks/recheck-2026-12-27.csv).

## Submission completion audit

The Vercel production deployment reported Ready and all eight test groups passed. On 27 December 2026, a fresh unauthenticated HTTP session returned the public homepage, GET /api/health, POST /api/compare (exact answer 9, sites 0,9,20) and GET /api/benchmarks (12 original rows). In the browser, the sample and five-sensor case both returned the expected results and the benchmark table rendered. The additional exact prescribed benchmark was run separately; see the new raw files and chart linked in README.

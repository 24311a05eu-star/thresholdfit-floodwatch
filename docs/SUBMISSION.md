# Submission / publish checklist

**Deployed website:** https://thresholdfit-floodwatch.vercel.app/  
**Public GitHub repository:** https://github.com/24311a05eu-star/thresholdfit-floodwatch

Use these exact links in the submission form. The production site is deployed on Vercel Hobby, not ChatGPT Sites or Render. The GitHub main branch contains the Vercel serverless adapters. All eight tests passed in the Vercel production build; on 27 December 2026 the homepage, /api/health, /api/compare and /api/benchmarks were additionally checked in an unauthenticated HTTP session, including the sample optimal answer 9 and selected sites 0, 9, 20.

## Benchmark evidence

- Original measurement: [JSON](../benchmarks/results.json), [CSV](../benchmarks/results.csv), [graph](../benchmarks/comparison.png). Uses 50,000 distinct sites; full-range linear is capped when necessary.
- Prescribed additional measurement: [JSON](../benchmarks/prescribed-results.json), [CSV](../benchmarks/prescribed-results.csv), [graph](../benchmarks/prescribed-comparison.png). Exact M=50,000, K=2, ranges 1K/10K/100K/1M, 1%/50%/99% boundaries, five measured runs per eligible method. Rounded duplicate entries are retained as prescribed; linear is skipped at 1M. Both experiments are synthetic, not real river data.

## Final evaluation

- [x] Exact core algorithm and naive baseline using a shared predicate
- [x] Independent unit, differential, monotonicity and API tests (8 groups, 300 brute-force cases)
- [x] Working REST API and responsive UI with input validation, sensor layout, trace and charts
- [x] Original benchmark with cap disclosure
- [x] Additional exact prescribed benchmark, raw data, CSV and graph
- [x] README with setup, complexity proof, measured results, screenshots and limitations
- [x] Public GitHub repository, incremental commits and source
- [x] Independent Vercel deployment and unauthenticated HTTP verification
- [x] README production link
- [x] Two-minute captioned continuous browser walkthrough: [live-demo.mp4](live-demo.mp4) recorded using the identical local Node backend; production tested separately
- [x] Evaluator guide and practice questions: [EVALUATOR-GUIDE.md](EVALUATOR-GUIDE.md)
- [ ] Team members personally rehearse demo and understand the algorithm; cannot be verified by automation
- [ ] Submit required form by the evaluator's deadline

Note: the project uses vanilla JavaScript and native Node.js/Vercel Functions, not the illustrative React/Express/Render stack. If the instructor requires those exact technologies rather than equivalent functionality, confirm the substitution is permitted.

The earlier short screenshot-based backup remains available at [demo-walkthrough.mp4](demo-walkthrough.mp4); use the longer continuous recording for submission.

# ThresholdFit interview guide

## Explain the project in 30 seconds
We take an ordered river corridor with N approved locations and K sensors. We maximise the smallest adjacent separation. For a proposed spacing d, a greedy scan selects the earliest possible next site. Feasibility is monotonic, so we binary-search the last true distance. We compare against ascending linear probing using the same check, and record actual five-run benchmark metrics on 50,000 sites.

## Required questions
1. **How do you establish monotonicity?** Any arrangement satisfying spacing d automatically satisfies every smaller spacing. Greedy feasibility is correct by an exchange/induction argument: the greedy site's coordinate is no later than the corresponding site in any feasible arrangement. In tests we evaluate every integer distance for 300 small random datasets and assert true never follows false; compare both solvers with a separate exhaustive combination oracle.
2. **Why do binary search updates differ?** For the maximum feasible distance, true lets us search larger values (lo=mid+1), false forces smaller (hi=mid−1). We record the last true. For the minimum feasible capacity, true lets us search smaller values (hi=mid−1), false forces larger (lo=mid+1). Boundary-preserving variants use hi=mid or lo=mid with a correspondingly chosen midpoint; never mix invariants and risk an infinite loop.
3. **Which edge case produces INFEASIBLE?** With valid K≤N and LO=0, some placement always exists. With a restricted lower bound above the optimum there is no true in the range; return INFEASIBLE, not the upper or lower bound. Invalid K>N is rejected as input error. Duplicates are rejected because locations represent distinct approved positions. K=1 is rejected because min pairwise gap is undefined.

## Follow-ups
- **Why sort?** Earliest available site can be selected with one ascending scan. Sort once, never inside feasibility checks.
- **Why are adjacent distances enough?** For ordered positions, any non-adjacent gap is a sum of nonnegative adjacent gaps and cannot be smaller than their minimum.
- **Does greedy maximise spacing directly?** No. Greedy only answers a fixed feasibility question; binary search finds the optimum distance.
- **Alternative tighter HI?** floor((max−min)/(K−1)), since K−1 gaps must fit within span. We use the assigned full range for benchmarks and full span in the normal API.
- **Why not binary-search positions?** Candidate positions are not the answer domain; the optimum distance can be a difference between positions.
- **What is the complexity?** Sort O(M log M). Feasibility O(M) worst-case time, O(1) auxiliary. Search O(RM) linear or O(M log(R+1)) binary. Instrumentation adds O(C) timings and percentile postprocessing. Reconstruction O(M) with O(K) output.
- **Why can linear win on tiny ranges?** If the boundary is immediately after LO, linear can stop before binary has narrowed the entire interval; check cost also depends on d because of early termination.
- **How do you verify the optimum?** Confirm feasible(x*) and !feasible(x*+1) unless x* equals HI; test exact reconstruction and compare to exhaustive search.
- **Why cap linear?** Millions of checks × a large scan can be impractical. A capped attempt has no completed answer or throughput. We show actual completed smaller-window comparisons as permitted by the brief; never claim a speedup from a partial attempt.
- **What is p95?** The nearest-rank 95th percentile of per-predicate latency in a run, averaged across five runs. It measures variation by distance and system scheduling, not the 95th percentile of overall solve latency.
- **What changes if sites have costs or required placements?** The existing greedy proof may fail; derive and test a new feasibility check before assuming binary search still works.
- **How is this related to actual flood monitoring?** It helps spread approved sensors apart under a fixed number available. Actual coverage needs hydrological modeling and site constraints beyond this project.

## Practice before submission
1. Reimplement feasible and binary search without looking.
2. Trace [0,2,5,9,14,20], K=3 by hand.
3. Add a test for a restricted infeasible search range.
4. Rerun benchmarks and explain the raw data.
5. Review the repository's real incremental commits; explain which features were added in each and acknowledge AI assistance rather than claiming manual authorship.

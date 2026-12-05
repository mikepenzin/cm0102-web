# CM0102-Web — Second-pass review

Repository: [mikepenzin/cm0102-web](https://github.com/mikepenzin/cm0102-web). Latest observed commit: [be88bf4](https://github.com/mikepenzin/cm0102-web/commit/be88bf4a3df766f167f641e96ab83ef2a7a898dd). Two additional commits since the previous 64-commit inventory. This is a delta review, not a fresh exhaustive audit. No tests executed, deployment topology checked, or repository changes made.

## Disposition of previous new findings

| ID | Status | Evidence and residual verification |
|---|---|---|
| N1 | Accepted design risk | Cache refusal fallback enables startup on Chromebook. No arbitrary ceiling recommended without evidence. Real iPhone memory testing remains useful. |
| N2 | Fixed in code | `loader.js`: storage promise resolves to null or an error value rather than rejecting while reader runs. Add explicit immediate rejection and simultaneous reader failure tests; not independently executed. |
| N3 | Fixed in code | `backgrounds.js`: onApplied invoked synchronously after starting draw, removing the stale asynchronous restart prompt. |
| N4 | Fixed in code | Generation counter and post-await choice read; delayed IndexedDB regression test added. Account-switch isolation still separate (R7). |
| N5 | Fixed in code | `touch.js`: disables transition before homeBox read; rapid consecutive pinch regression added. Real device verification remains useful. |
| N6 | Closed as defect | No concrete defect established. Developer reports same-save and on/off checks passed; not independently verified. |

## Additional commits

- [be88bf4](https://github.com/mikepenzin/cm0102-web/commit/be88bf4): fixes N2–N5. No new high-confidence defect established in the inspected changes.
- [40d9b77](https://github.com/mikepenzin/cm0102-web/commit/40d9b77a7d9006ce3528684f5efc91d8ef623d6c): options screen column weights changed from 38/17/17/48 to 48/15/15/42, path row to 48/15/21/36. Total remains 120. Verify longest note and path button labels at classic resolution; no concrete defect identified.

## Remaining findings — not fixed by latest changes

| ID | Priority | Disposition |
|---|---|---|
| R1 | P1 candidate | [73c8a6a7](https://github.com/mikepenzin/cm0102-web/commit/73c8a6a7): account deletion interleaving with share creation can leave orphan public content. Can occur on one instance if requests overlap. Reproduce before fixing; durable deletion marker or coordinated writes. |
| R2 | P2 | Same commit: snapshot-based quota check can race even on one Node instance across awaits. Concurrent requests test; atomic reservation if reproduced. |
| R3 | P2 | Same commit: clipboard promise may publish stale season after switching. Check generation within payload promise; delayed share response test. |
| R4 | P1 conditional | [a722c223](https://github.com/mikepenzin/cm0102-web/commit/a722c223): process-local queue cannot serialize whole-object state writes across machines. Verify topology, rolling deployment overlap and storage conditional writes. |
| R5 | P2 conditional | [bf15b364](https://github.com/mikepenzin/cm0102-web/commit/bf15b364): missing version header accepted. Do not blindly reject until server and proxy contract checked. Prefer content hash or mandatory version for versioned responses once verified. |
| R6 | Accepted privacy trade-off pending product decision | [cdb49f30](https://github.com/mikepenzin/cm0102-web/commit/cdb49f30): ownerless legacy pictures excluded intentionally. Do not auto-assign to current account. Consider explicit recovery if affected users exist. |
| R7 | P1 candidate | Same commit: cross-tab account changes may misattribute image uploads if cookies and client identity diverge. Test with two accounts; server should reject mismatched expected identity if reproduced. |
| R8 | Design limitation | [9c71a9f7](https://github.com/mikepenzin/cm0102-web/commit/9c71a9f7): local WASM feature gate is not a security boundary. Accept for local-only features; enforce server-side entitlements for protected resources. |

## Recommended next work

1. Reproduce R1 and R7 first (privacy and account isolation), including single-process interleavings.
2. Test R2 and R3 with controlled delayed promises.
3. Verify Fly machine count and deployment overlap before prioritizing R4/R5. Single configured machine does not by itself establish deployment overlap behavior. For R5 test matching, mismatching, and missing header with equal-size content; inspect initial download too.
4. Keep N1/N6 closed as defects. Do not undo intentional behavior.
5. Run the new regression tests and real iOS smoke tests. Record results rather than claiming success from test source alone.

## Review limitations

The two new commit diffs were inspected. Earlier R-series findings are carried forward from the prior static review, not independently revalidated against the full current source. Their reproduction and severity remain provisional. Developer explanations and reported test results are not independent runtime evidence. No new confirmed defect was found in the inspected delta.
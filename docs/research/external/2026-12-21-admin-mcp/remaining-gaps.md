# CM01/02 Web Admin MCP — remaining fixes and release checks

Checked 21 December 2026 against [mikepenzin/cm0102-web](https://github.com/mikepenzin/cm0102-web/tree/claude/cm0102-admin-mcp) on `claude/cm0102-admin-mcp`, commit [b77e163](https://github.com/mikepenzin/cm0102-web/commit/b77e1638742fd303c19018988257f4c68f5c9cd1).

**Keep the endpoint disabled pending review.** The audit found no unmapped admin tab. All 131 behavior rows reference tools, but several share tests. The previous run exercised 25 tools, including 14 visible with read-only access. Independent end-to-end verification of every row is still open.

| Recorded result at this commit | Remaining work |
|---|---|
| 21/21 focused MCP tests and the MCP browser check passed | Extend tests for the edge cases below |
| Node 22.24.0 ran 934 tests across 97 local test files. 927 passed, 7 skipped, 0 failed | Confirm the complete repository inventory and obtain authorized fixtures |
| 14/16 existing browser suites passed during development | Resolve or isolate the two failures and rerun on the final commit |
| Four staged MCP modules imported successfully | Verify client interoperability and deployment settings in an isolated environment |

## Instructions for the fixing agent

Stay on the named branch. Read `CLAUDE.md`, `GLOSSARY.md`, `web/README.md`, `.claude/skills/web-checks/SKILL.md` and the three admin MCP documents before changing code. Check whether the branch has advanced. Keep unrelated changes intact. Work through the phases in order, add failing regression tests before fixes, reuse existing services, and commit each verified phase separately. Record commands, results, commit IDs and blockers in `docs/admin-mcp-progress.md`. Leave unverified items open. Continue independent work if a fixture or external check is blocked. Do not merge, deploy, send real notifications, use customer data or change the engine or save format.

## Phase 1 — Reproduce the two browser failures

- [ ] **G01 | Game page renderer crash.** Run `web/test/page-check.cjs` alone using the repository's supported Playwright browser. The first failure was around line 1433 in the simulated Mac interaction. A retry reached `fullScreenOn` around lines 1514 and 1532 before Chromium crashed. Capture browser version, renderer exit reason, memory, open contexts and the last successful assertion. Compare the branch and base `a9449b2346fa1fff8cdd369734a55e82037b9520` under identical conditions. The previous workspace used a substitute Chromium package after the official download returned HTTP 403.
  - **Pass when** the entire suite finishes with exit code 0 and no failed checks. If both revisions fail, attach both traces and keep the environment issue open.
- [ ] **G02 | Christmas card rendering.** Run `web/test/christmas-check.mjs` with a screenshot directory. Near line 473 the server and browser PNG comparison measured 17.81 against a required value below 14. The alternate font run timed out at the date-switch reload near line 155. Compare input figures, actual fonts, canvas version, viewport and both PNGs. Reproduce against the same base. Do not relax the threshold or bypass the reload assertion.
  - **Pass when** the complete suite exits successfully, the original image threshold passes and the date switch reloads. Keep unrelated rendering changes outside this branch.

## Phase 2 — Close the test inventory gap

- [ ] **G03 | Full checkout.** The previous workspace was reconstructed through GitHub file reads. Start from a complete checkout. Compare tracked tests with the previous 97-file count and record the actual list. Run the commands below on Node 22, then all browser checks in `web-checks`. Repeat on the final code commit. Record the earlier Node 24 cache timing failure at `web/test/retry.test.js:60` separately if it reproduces. It passed on Node 22.
- [ ] **G04 | Seven skipped tests.** Read the skip conditions in the tracked tests. Supply authorized, disposable fixtures using `CM_GAME_DIR`, `CM_UT_DIR`, `CM_SAVE_MERGED` and `CM_SAVE_KEEP`. The skipped cases covered two club-generation checks, one alternate-data check, three real-game club checks and one paired-save comparison. Never commit fixture data.
  - **Pass when** all tracked suites are accounted for and each of the seven cases has a recorded passing result. If fixtures are unavailable, list the exact test names and missing variables.

Run from the repository root with the repository's normal Playwright prerequisites installed.

```bash
git status --short --branch
git rev-parse HEAD
git ls-files 'web/test/*.test.js' | sort
node --version
(cd web && npm ci && npm test)
node --test web/test/admin-mcp.test.js
export NODE_PATH="$(npm root -g)"
node web/test/admin-mcp-check.mjs
node web/test/page-check.cjs
node web/test/christmas-check.mjs "$(mktemp -d)"
```

## Phase 3 — Fix identified behavior gaps

These are source-review findings. Reproduce each with fixtures before changing behavior.

- [ ] **G05 | Search results and incident counts.** In `web/admin-tools.mjs`, `investigate` paginates before searching text and logs. A first page can appear empty even if a later report matches. Groups use page matches while totals and channel counts use the broader set. Search the bounded retained index with controlled concurrency, then paginate matches. Return separate candidate, matched, unavailable and truncated counts. Preserve UTC half-open intervals and identify the scope of crash aggregates.
  - **Pass when** a log-only match beyond page one, a repeated message spanning pages, a missing report file and mixed live/preview records produce consistent counts, groups and pagination. Keep unknown versions unknown.
- [ ] **G06 | Outcome retrieval after approval expires.** In `web/admin-mcp.mjs`, `operation` reads the expiring preview before it reads the stored result. An operation approved just before expiry may finish after the result becomes inaccessible. Store a separately expiring receipt bound to the original admin and grant family. Keep approval expiry and one-use claims unchanged.
  - **Pass when** an approved slow job remains queryable during the documented receipt lifetime, including after token refresh. An expired preview cannot execute. Another account, another grant and revoked access cannot read the receipt.
- [ ] **G07 | Partial uploads and interrupted batches.** In `web/admin-content.mjs`, a picture can be stored before its thumbnail fails. The generic failure record in `web/admin-mcp.mjs` can replace prior progress. Preserve per-item IDs, completed stages and failure reasons. Define cleanup or safe reconciliation for incomplete items. Do not blindly retry published changes.
  - **Pass when** injected failures after the picture PUT, during thumbnail creation, midway through a batch and after ZIP staging leave an accurate receipt. A recovery attempt must not duplicate pictures, database entries or external effects.

## Phase 4 — Verify production boundaries without deploying

- [ ] **G08 | OAuth interoperability.** Test a real supported MCP client with a dedicated test identity and pre-registered callback against an isolated server. Verify metadata discovery, Google return, consent rejection and acceptance, S256, refresh rotation, revocation, role removal, account deletion and preview/live isolation. The implementation requires a pre-registered public client and resource indicators. Document tested clients and limitations, including clients that require dynamic registration or cross-origin browser access.
- [ ] **G09 | Independent instances.** Run two separate server processes against the same test store. Race one confirmation, two independently issued previews for the same target, simultaneous backup restore and file creation, and a scheduled draw against a manual draw. Simulate interruption after claiming and after applying a change. Use a fake mail sink and relay.
  - **Pass when** one approval executes at most once, current files survive, stale changes are rejected, a draw creates one winner record and at most one award and notification, and interrupted operations can be reconciled without replay.
- [ ] **G10 | Operations and security review.** Verify conditional writes, storage expiry, cleanup of temporary uploads, ingress limits across instances, audit redaction and rollback in the isolated setup. Local process throttling alone does not demonstrate fleet-wide enforcement. Confirm mail behavior in a sandbox. Obtain the repository's required higher-risk review for identity, entitlement and deletion changes.
  - **Pass when** the reviewer can inspect redacted evidence, the endpoint can be disabled without changing REST or support-token behavior, and no outstanding high-risk finding remains. External environment checks that need authorization stay open.

## Phase 5 — Prove parity and report the result

- [ ] **G11 | Behavioral coverage.** Reinspect all nine tabs in `web/admin.html` against `docs/admin-mcp-coverage.md`. For every row record a concrete assertion or fixture comparison, including derived charts, linked identities, report exports, permissions, file transfers and denied mutations. A shared test is sufficient only if it asserts the row's result. Add missing assertions. Maintain separate counts for mapped, verified, partial, missing and blocked behaviors.
- [ ] **G12 | Handoff.** Update the operator guide and affected skills. Record final SHA, commands, suite counts, known failures, skipped tests, review status and rollback evidence. Report whether the endpoint remains disabled. Stop before merge or deployment.

Do not infer historical facts the service never recorded. Retention can prevent a full 90-day comparison. Older reports can lack build information. Time and browser correlations cannot establish identity or a successful join. Preserve these limitations in tool results and operator guidance.

## Branch references

- [Progress and test evidence](https://github.com/mikepenzin/cm0102-web/blob/b77e1638742fd303c19018988257f4c68f5c9cd1/docs/admin-mcp-progress.md)
- [Coverage matrix](https://github.com/mikepenzin/cm0102-web/blob/b77e1638742fd303c19018988257f4c68f5c9cd1/docs/admin-mcp-coverage.md)
- [Connection, security and rollback guide](https://github.com/mikepenzin/cm0102-web/blob/b77e1638742fd303c19018988257f4c68f5c9cd1/docs/admin-mcp.md)

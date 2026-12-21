# Admin MCP progress

The 131 task rows in [coverage](admin-mcp-coverage.md) inherit their phase status unless individually overridden. Verified means passing evidence, pending includes untested work.

1. Verified inventory baseline. Inspected CLAUDE, glossary, web README, web-checks, admin.html and server, authentication, storage and domain modules at a9449b2346fa1fff8cdd369734a55e82037b9520. Checked 117 mapped behaviors across nine tabs and resolved each UI symbol against source. See phase 12 for the final audit.
2. Implemented. 2 SDK and OAuth tests passed. See phases 10a and 12 for staging and boundary tests | OAuth discovery, Google session consent, PKCE, rotation, revoke, issuer isolation, scope and account checks, SDK HTTP transport, rate limiting, audit, redaction and staging. Run local adversarial tests and SDK calls.
3. Implemented. 3 SDK tests passing. UTC periods, distribution, funnel and weighted retention checked | Overview and Insights rows. Compare charts and funnel arithmetic on seeded fixtures.
4. Implemented. 4 SDK tests passing. Tested filters, linked browser, pagination, membership join and backup selection | People, backups and Members reads. Verify sorting, links and paging.
5. Implemented. 5 SDK tests passing. Verified log match, redaction and attachment replay. Log matching is page scoped | Errors reads and exports, correlation, online counts and restricted transfers. Verify sanitization and evidence limits.
6. Implemented. 6 SDK tests passing. Verified metadata, permanent flags and admin exclusion | Library, Backgrounds, Early and Draw reads. Verify projections.
7. Implemented. 7 SDK tests passing. Gift pilot exercised concurrent POSTs, expiry, cancellation, stale state and role removal | Human approval, stale state, cancellation, expiration, concurrency, replay and audit. Test shared storage across instances.
8. Implemented. 9 SDK tests passing. Conditional storage conflict, six states, links and answers tested | People, backups, Members and Errors writes. Verify entitlement preservation, conditional restore, batch and answer outcomes.
9. Implemented. 10 SDK tests passing. Valid and invalid ZIP and image bytes, thumbnail calls, metadata actions and restricted dates tested | Library, Backgrounds and Early writes. Test uploads, limits, cards, thumbnails and dates.
10. Implemented. 11 SDK tests passing. Verified all actions and duplicate rejection. All 29 draw regression tests passed | Draw writes. Test eligibility, concurrency and duplicate prevention.
10a. Verified staging fix. The no-dependencies fixture failed with static imports. Lazy loading passed all 12 stage tests. stageDeps installed 99 packages in a clean directory and both admin entry modules imported from the staged file lists.
11. Implemented. 12 SDK tests passing. Compared six skill documents and operator guide with live registry | Six portable skills, connection, operations, security and rollback documentation. Verify names against registry.
12a. Verified audit corrections. Added WebP, panel images, attachment facts, draw rules, UTC default, upload processing stages, and rejected extra action fields. Fixed Chromium form Origin rejection using strict-origin. 16 MCP tests passed, including issuer isolation, production createApp, unauthorized credentials and one-use transfers. Browser check with fake Google and S3 confirmed player denial, consent deny and allow, cancellation, confirmation and REST-visible effect.
12b. Verified 131 mappings, 25 distinct tools, 14 exposed to read-only grants. Added fresh report reads for MCP approval, callback validation, mismatched scope rejection and tests for alternate approvers. All 20 focused tests passed. See the matrix for the 14 additional behaviors.
12. Audit performed. Verification remains partial. See the results below.

## Phase 12 evidence

- Verified registry coverage for 9 tabs, 131 behavior mappings, 25 distinct tools and 14 tools with admin:read only. The SDK tests exercise every tool. A separate browser test uses local fake Google and S3, denies an ordinary player, denies and allows consent, cancels and approves a membership gift and checks the result through the REST panel.
- Verified a second service integration through createApp with fake S3 and the real report, library, background, early and draw handlers. Confirmed state and answer readback, ZIP and image upload, opening date and pause.
- Verified production packaging with stageDeps and a clean dependency directory. npm installed 99 packages and the four admin modules imported from staged files. The dependency-free fixture also passed.
- Existing browser suites passed for vault, early, review, userfiles, tour, whatsnew, settings, cloud, backgrounds, draw, editor, ownclub, scout and i18n. These were incremental runs during development.
- Unresolved browser checks, 2 of 16. page-check.cjs lost the Chromium renderer during its simulated Mac interaction and on retry during phone fullscreen. christmas-check.mjs measured a card image difference of 17.81 against a threshold below 14. Alternate font settings timed out during the date-switch check. Neither failure has been attributed to a specific change. The Playwright browser download returned 403, so these checks used a local Chromium package.
- The workspace was reconstructed using GitHub file reads at the pinned base after direct Git access failed. The full upstream test-file inventory could not be enumerated. The local suite contains 97 test files. All changed files were compared against the branch. Local checks cannot certify a real OAuth client registration, storage lifecycle, multi-machine deployment or mail delivery.
- Deployment remains disabled by default. Before release, rerun the unresolved checks in the repository browser environment and obtain the required higher-risk sign-in and entitlement review. No merge or deployment.
- Final Node 22.24.0 run in web/ with npm ci and npm test, 934 tests, 927 passed, 0 failed, 7 skipped for unavailable real game, alternate data and save fixtures. The focused suite passed 21 of 21 and admin-mcp-check.mjs passed. The earlier Node 24 run also exposed a timing failure in retry.test.js that passed on Node 22.

## Remaining gaps G01–G12 (21 December 2026)

Task list: `docs/research/external/2026-12-21-admin-mcp/remaining-gaps.md` on `claude/pc-join-external-review` (9feda6bcc). Started from b77e1638 on a full git checkout, Node 22.23.5, the container's Playwright Chromium (`/opt/pw-browsers`, no substitute package). The endpoint stays disabled (no `CM_ADMIN_MCP_CLIENTS`).

- G05 Verified. Test `G05 investigate: …` failed first on the old code (first page empty: items.length 0, expected 1, the match was the second index entry and only in its log). `investigate` now reads every candidate report (at most 1000 newest, 8 at a time), then pages the matches. `counts` = candidates, matched, unavailable, truncated; totals, groups, states, sent and channels count the matched set; `crashScope: 'site-wide'`; unknown versions stay `unknown`; [from,to) half-open, from = to refused. `node --test web/test/admin-mcp.test.js`: 22/22.

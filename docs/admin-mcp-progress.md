# Admin MCP progress

The 117 task rows in [coverage](admin-mcp-coverage.md) inherit their phase status unless individually overridden. Verified means passing evidence, pending includes untested work.

1. Verified inventory baseline. Inspected CLAUDE, glossary, web README, web-checks, admin.html and server, authentication, storage and domain modules at a9449b2346fa1fff8cdd369734a55e82037b9520. Checked 117 mapped behaviors across nine tabs and resolved each UI symbol against source. Final completeness audit pending.
2. Implemented. 2 SDK and OAuth tests passed. Production staging and full boundary matrix pending | OAuth discovery, Google session consent, PKCE, rotation, revoke, issuer isolation, scope and account checks, SDK HTTP transport, rate limiting, audit, redaction and staging. Run local adversarial tests and SDK calls.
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
12. Pending | Reinspect all controls, compare tools and tests, run web-checks, regressions and production staging. Report coverage, missing capabilities, head and review handoff.

# Review: claude/ci-parallel @ d9204ed3 (CI in parallel jobs)

Reviewed: 2026-12-11 23:07 UTC.
- Branched from main 798fcb50.
- CI only: .github/workflows/web.yml, plus one sentence each in web/README.md and .claude/skills/web-checks/SKILL.md.
- A light pass, as asked. I did no browser run, since the author's run 48892680150 on this head is green.

## The four points

**1. Every check still runs, with the same command and environment.**
- Main's single job ran `npm test` and 18 browser checks: vault, page, editor, ownclub, scout, early, review, end, lowmemory, draw, move, cloud, tour, whatsnew, settings, backgrounds, christmas and i18n.
- The `unit` job runs `npm test` in web/ after `npm ci --no-audit --no-fund`.
- The matrix's five groups list 1 + 1 + 2 + 5 + 9 = 18 checks, the same 18.
- Each runs as before: `NODE_PATH="$(npm root -g)" node web/test/<check>` from the repo root, after the same `npm ci`, on ubuntu-latest with Node 22.
- **The CI logs confirm it.** In run 48892680150 every group's log has an `ok <check> in N s` line, 18 lines in all. The page check took 863 s and christmas 376 s.
- Within a group the checks still run one after another, so they can't clash over a port.

**2. Triggers, path filters, concurrency and permissions are unchanged.**
- Lines 1–21 of the old and new file differ only in the header comment.
- `on:` is unchanged: push to main, pull_request, and workflow_dispatch, with the same three path filters.
- `permissions: contents: read` and `concurrency` (`web-${{ github.ref }}`, cancel-in-progress) are unchanged.

**3. A failure can't turn green.**
- Each check runs as `if NODE_PATH=... node "web/test/$c"; then ...; else result=FAILED; failed="$failed $c"; fi`. An `if` condition is exempt from the step shell's `-e` (GitHub runs `bash -e {0}`), so the loop goes on to the next check.
- At the end, `[ -n "$failed" ]` gives `::error::` and `exit 1`.
- `fail-fast: false` lets the other groups finish. Each group's result counts toward the run's conclusion.
- A check that hangs hits its group's `timeout-minutes` (30 for page, 20 for the rest), and the run fails. The longest group took about 15 min.
- The check names have no spaces, so the unquoted `${{ matrix.checks }}` splits them correctly.

**4. The Playwright cache and install match the old job.**
- The cache path is `~/.cache/ms-playwright` with the key `playwright-1.63.0-chromium-${{ runner.os }}`, as before.
- The install step is byte-for-byte the old one: `npm install -g playwright@1.63.0`, then `install-deps` on a cache hit, else `install --with-deps chromium`.
- All five groups share the one key. Parallel jobs restore it read-only and only one of them saves it on a miss, so they can't conflict.

**The docs.** The README and skill sentences say the checks run in parallel groups and that a new check goes into a group in the matrix. That is accurate.

**What can a player no longer see or do?** Nothing. This is CI only.

No findings.

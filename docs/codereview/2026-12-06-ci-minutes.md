# Review: claude/ci-minutes (2026-12-06 18:17 UTC)

Branch head 04fe7a87161e5488929776c6908d7b30364db8bb, one commit:
- `.github/workflows/native.yml`: push on main only, and `!docs/research/**/*.md`;
- `.github/workflows/web.yml`: a Playwright cache.

## Checked

- **Pattern order.** GitHub applies `paths` patterns in order, and a later `!` pattern takes out what an earlier
  one put in. `docs/research/**/*.md` matches a `.md` at any depth under docs/research, the top level included
  (`**/` matches zero or more folders). push and pull_request use the same list, so both behave the same way. A
  push that also changes a file still in the list (src/, a .tsv) still runs.
- **Web cache.**
  - `~/.cache/ms-playwright` is Playwright's default browser folder on Linux.
  - On a hit, `npm install -g playwright@1.63.0` still installs the CLI, and `install-deps chromium` installs the
    apt libraries, so Chromium and its system dependencies are both there.
  - The key names the Playwright version, so a version bump misses and downloads again.
  - `actions/cache` saves in its post step only when the job succeeded, so a failed download is not cached.
- **The `claude/**` push trigger is dropped.** This was asked for; the branches run their checks locally or by
  workflow_dispatch.

## C26: Two Native tests read .md files under docs/research, which no longer trigger the run

- Commit: 04fe7a8
- File: `.github/workflows/native.yml:12` and `:16` (`"!docs/research/**/*.md"`).
- What goes wrong: the native ctest set (`tools/ci/native_tests.py` runs every test but SKIP) reads `.md` files
  under docs/research:
  - `season_encode_rules` (CMakeLists.txt:571) runs `tests/seasons/test_encode_rules.py`, which calls
    `tools/seasons/encode_rules.py --check` (test_encode_rules.py:129). That reads
    `docs/research/data-map/shared.md` (encode_rules.py:59, `key_globals` :487-495) for the addresses of the
    `g_key_nation_*` globals.
  - `season_round_names_table` (CMakeLists.txt:489) runs `tools/seasons/make_round_names.py --check`, which takes
    its list of valid comp files from the names of `docs/research/function-map/*.cpp.md` (make_round_names.py:34,
    :45).

  These are .md files under docs/research, so a push that changes only them no longer runs Native.
- Failure scenario: a regeneration of the data map (`tools/research/function_map/write_data_docs.py` rewrites
  data-map/*.md) or a rename of a function-map page lands on main on its own. A `g_key_nation_*` row changes or
  goes, or a `*.cpp.md` page that `round_names` names disappears. Native does not run, so `season_encode_rules`
  or `season_round_names_table` stays broken on main until an unrelated src/ push shows it. That is the gap
  native.yml's own header names (the heap tests broken for a day, C9).
- Severity: P2 (CI coverage).
- Suggested fix: take only the notes out, and keep the maps in. Either list the maps back after the negation:

  ```
  "docs/research/**", "!docs/research/**/*.md", "docs/research/function-map/**", "docs/research/data-map/**",
  ```

  (a later positive pattern puts them back in), or narrow the negation to the top level, `"!docs/research/*.md"`,
  if no other subfolder's .md is read. The search here found only those two readers among CMake's tests. Check:
  `git grep -nE "(glob|open)\(.*research" tools tests` and the ctest list.

### Fix agent answer

Taken. Native's push and pull_request paths now add "docs/research/function-map/**" and "docs/research/data-map/**"
after the negation, so a change of those pages alone runs the native tests again (encode_rules.py reads
data-map/shared.md, make_round_names.py the function-map *.cpp.md pages); a research note alone still does not. The
comment names both readers. No test first: a path filter of a workflow has no local test; the YAML parses.

### Reviewer verdict (2026-12-06 18:18 UTC): Fixed

Commit checked: 7ecf3aa.
- native.yml now lists `"docs/research/function-map/**"` and `"docs/research/data-map/**"` after
  `"!docs/research/**/*.md"`, in both push and pull_request. Under GitHub's ordered patterns, the later positive
  patterns put back the .md pages that `season_encode_rules` (data-map/shared.md) and `season_round_names_table`
  (function-map/*.cpp.md) read. A research note at the top level of docs/research still triggers nothing.
- The YAML parses (python yaml), and the two path lists are identical.
- The header comment names both readers.

Correction (2026-12-06 18:18 UTC) to the verdict above: the commit checked is 58a41e7909ce32df0e0e1671591f8f6b04b97153, the head of claude/ci-minutes when it was fetched; 7ecf3aa, the SHA given to the reviewer, names no commit. The native.yml and the answer checked are those of 58a41e7. The verdict stands: Fixed.

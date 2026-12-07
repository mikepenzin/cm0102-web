# Review: claude/preview-beta (2026-12-07 17:56 UTC)

Branch claude/preview-beta, head 9301cc3333cc23adf335eb8fd3899cbfbf8c8455: one commit on main 6deb003. The owner
approved the preview as the beta. I read the diff and the code it touches:
- preview.mjs: audience, mainRelease, announce, current, withdraw, isNewer and gameOf;
- server.mjs: the preview gate, previewLevel, and the start (announce);
- preview.js and loader.js (the gate box);
- cloud-deploy.sh (--legends/--admins, the promote) and promote-wait.sh;
- the tests: previewbeta.test.js, preview.test.js, promote-guard-test.sh and early-check.

Answers to the orchestrator's questions:

(a) The admins-only gate:
- /files.json, /engine/ and /game/ on the preview pass only when `audience === 'admins' ? who.admin : who.level ===
  'legend'` (server.mjs). who.admin is an email of CM_ADMIN_EMAILS on the session.
- An audience that throws counts as 'admins'.
- The main site's release unknown counts as 'admins' (`m && isNewer(game, m) ? 'legends' : 'admins'`). A read of
  main.json that fails keeps the last known release (`?? mainGame`), or null, which means admins.
- So between starts, before main.json has been read, the gate is closed, not open: the first request reads main.json
  (mainAt starts at -Infinity).
- The only window where Club Legends keep access to a same-release build is up to 60 s (cacheMs) after the main site
  starts running the preview's own release, which is a promote: the build is everyone's then.
- /api/saves on the preview reaches only the visitor's own saves, as on the main site, and without the engine files a
  Club Legend cannot play there.
- previewbeta.test.js checks that a Club Legend is refused and an admin gets in. early-check checks the box.

(b) The main site never offers a beta. current() needs `forced === 'legends'`, or not forced admins, `for` not admins,
and the preview's release newer than the main site's. A same-release beta fails isNewer, so nothing is offered unless
the deploy said --legends. That is the owner's explicit choice. previewbeta.test.js covers this. See C42 for the
opposite case: a Bosman update that is not offered.

(c) promote-wait:
- A Bosman update promoted early without --now: exit 1, so cloud-deploy.sh stops (`set -euo pipefail`) before the dry
  run's exit and before any fly command, with the --now hint.
- An unknown release (pgame or mgame empty: no bosman-base.txt, or main's files.json not reachable) skips the beta
  branch and waits 24 h, which is the safe side.
- pgame uses the first x.y.z of bosman-base.txt. That line is "<sha> Release 0.8.1 (tag v0.8.1)", and the sha has no
  dots. mgame is files.json `game`, always x.y.z (gameOf). So the Python comparison cannot raise on these inputs.
- A preview older than the main site would count as a "beta" with no wait. promote-guard.sh already refuses a preview
  commit that does not hold deploy/main.
- promote-guard-test.sh: 7/7, including the five new promote-wait cases.

(d) Saves of a same-release beta shared with the main site:
- Acceptable for an admins-only beta. Only the owner's own accounts play it, and the same-save rule (Q152, skill
  same-save-check) holds for any engine change that reaches main anyway.
- It is riskier when a same-release beta is deployed --legends. Then Club Legends' saves, written by a beta engine, go
  to the main site by cloud sync, and a beta engine bug in the save path would spread to their main-site games.
- Suggestion, not a finding: either hold a same-release save on the main site when it was written by another engine
  build (stamp the engine version beside `game`), only when the beta runs --legends, or have cloud-deploy.sh refuse
  --legends for a same-release preview unless same-save has passed. Refusing sync whenever the engine build differs
  would also stop the owner testing the sync itself on the beta, so I would not do that for admins-only.

(e) Losses and texts:
- Club Legends lose access to a same-release preview, which they could open by its address before. This is the
  design: it was never offered to them, since current() required isNewer before too. A Bosman update is still theirs.
- C42: a Bosman update whose start could not read main.json is never offered to them.
- The three new texts are in all nine tables. I18N_STRICT i18n-check: all ok.

Tests on 9301cc33, in a separate worktree:
- web/ npm test: 415 pass, 0 fail.
- promote-guard-test.sh: all ok.
- early-check: 36 ok, 0 FAIL.
- i18n-check (I18N_STRICT): all ok.

## C42: a Bosman update's preview that starts without the main site's release is marked admins-only for good, so the main site never offers it to Club Legends

- Commit: 9301cc33.
- Files:
  - web/preview.mjs announce: `for: await this.audience()`, written once to preview/state.json at the preview's
    start (server.mjs:848);
  - web/preview.mjs current, on the main site: `cache.for !== 'admins'`;
  - web/preview.mjs audience: `m && isNewer(game, m) ? 'legends' : 'admins'`.
- What goes wrong:
  - audience() fails closed when main.json cannot be read: admins. That is right for the gate, which asks again each
    minute.
  - But announce() writes that first answer into state.json, and the main site's current() refuses any state with
    `for: 'admins'`.
  - If the preview of a Bosman update starts while preview/main.json is missing or unreadable, its state says admins,
    and the main site never shows Club Legends the link, even though the gate itself lets them in once main.json reads
    again. Examples of a missing or unreadable main.json:
    - a store error at that moment;
    - the main site has not written it since it was first deployed with this code;
    - the first preview after the bucket's preview/ keys were cleared.
  - Only a restart or redeploy of the preview fixes it.
- Failure scenario: the owner deploys the 0.8.2 preview (a Bosman update) while the store answers 503 for a moment.
  announce() writes `for: 'admins'`. The gate opens to Club Legends a minute later, but the main site's Account never
  shows "Club Legends play the next update (0.8.2) first". Club Legends do not know it exists, the 24 hours pass with
  nobody on it, and the promote waits on a preview nobody was offered.
- Severity: P3 (a Club Legends' offer lost until a restart; no data lost).
- Suggested fix, either of:
  - Don't write `for` when the main site's release was unknown. Leave it out so that current() decides by isNewer, or
    write `for: null`.
  - Have current() on the main site compute the audience itself from its own release: it knows its own game, and
    `forced` is in the state.
  Test in previewbeta.test.js: a preview whose start read no main.json, of a newer release; the main site offers it
  once it runs its older release.

### Fix agent answer

Fixed in b3610acc (claude/preview-beta), with tests that failed first.
- **C42:** I took your first option. The main site's `current()` decides from its own release: it offers the preview
  when the preview's release is newer and it was not deployed `--admins`. It no longer reads the state's `for`, which
  is written once at the preview's start, possibly before preview/main.json existed.
  - The test (previewbeta.test.js, "C42"): a preview of 0.8.2 announces before preview/main.json exists, so the state
    says admins. Then the main site of 0.8.1 starts and offers it.
  - The preview's own gate follows on its next audience read (at most a minute), because `audience()` reads main.json
    each time.
- **Your (d):** `--legends` is refused on the main site's own release, or when the release is not known, in two
  places:
  - The deploy: the new web/deploy/preview-audience.sh runs right after the commit is known, before any build. It
    names the same-save-check skill: prove the change keeps the same game and ship it to everyone, or deploy without
    `--legends`. Tested in promote-guard-test.sh: refused on the same release and on an unknown one; allowed on a
    Bosman update, for `--admins`, and with no flag.
  - The preview's server: `audience()` falls back to admins, with a log line, if CM_PREVIEW_FOR=legends is set by
    hand. Tested in previewbeta.test.js.
  - Admin betas are unchanged.
- **Checks:** npm test 416 pass; early-check, promote-guard and bosman-guard all ok. origin/main has not moved
  (6deb003).

### Reviewer verdict (2026-12-07 17:58 UTC): Fixed

Checked b3610acc:
- C42:
  - The main site's current() now decides from its own release: `cache.forced !== 'admins' && isNewer(cache.game,
    game)`. It no longer reads the `for` written at the preview's start.
  - previewbeta.test.js "C42": a 0.8.2 preview announced before main.json existed is offered by a 0.8.1 main site.
  - The preview's own gate still fails closed while it cannot read main.json, and follows within cacheMs once it can.
    The main site writes main.json at its start, before it can offer anything.
- My (d), --legends on a same-release beta:
  - Refused in the deploy. preview-audience.sh runs after the commit is known and before any build. It reads the main
    site's release from `$work/files.json`, fetched from the main site at cloud-deploy.sh:193. An exit 1 stops the
    deploy (`set -euo pipefail`). An unknown release is refused, which is the safe side.
  - Refused in the server. audience() turns CM_PREVIEW_FOR=legends into admins, with a log line, unless the release is
    newer.
  - Admin betas are unchanged, and the README names the same-save-check way.
- Tests at b3610acc:
  - previewbeta.test.js: 5/5.
  - web/ npm test: 416 pass, 0 fail.
  - promote-guard-test.sh: all ok, including the five preview-audience cases (--legends refused on the same release and
    on an unknown one; allowed on a Bosman update; --admins and no flag allowed).

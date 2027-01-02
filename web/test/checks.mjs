// The one list of this project's checks, read by run-all.mjs (web/README.md, "Tests"; skill web-checks). A new check file
// (web/test/*-check.mjs or .cjs) gets its line here, or checks.test.js fails.
//
//   time     seconds it took beside three others on 4 cores and 15 GB (31 December 2026); its limit is three times that
//   touches  for `run-all.mjs --touched`: what the check is for. Only what belongs to few checks is named. A changed file of
//            the page that no line names (loader.js, index.html, server.mjs, ui.js, features.js, …) runs every check
//   weight   2 for a check that itself opens many pages at once: it takes the room of two
//   browsers this check in other browsers too (run-all.mjs installs them at the first need)
//   old      it wants Chrome 109 and Firefox 115 (oldbrowsers-check.mjs --install)
//   why      it is not in the full run, and why: run it by hand
export const CHECKS = [
  { file: 'addleagues-check.mjs', time: 160, touches: ['web/addleagues.js', 'web/addleaguesmonths.js', 'web/leagues*.js', 'web/app/src/leagues/'] },
  { file: 'adminearly-check.mjs', time: 15, touches: ['web/admin-early.js', 'web/admin.html'] },
  { file: 'app-check.mjs', time: 111, weight: 2, touches: ['web/app/', 'web/appfiles.mjs', 'web/build-app.mjs'] },
  { file: 'backgrounds-check.mjs', time: 37, touches: ['web/backgrounds.js', 'web/backgrounds.mjs', 'web/bgpics.js', 'web/rgn.mjs'] },
  { file: 'careers-account-check.mjs', time: 33, touches: ['web/careers.mjs', 'web/diary*.js'] },
  { file: 'careers-check.mjs', time: 83, touches: ['web/diary*.js', 'web/app/src/careers/'] },
  { file: 'christmas-check.mjs', time: 508, touches: ['web/christmas.js', 'web/christmas.mjs', 'web/snow.js', 'web/year*.js', 'web/yearlink.mjs'] },
  { file: 'cloud-check.mjs', time: 406, touches: ['web/billing.mjs', 'web/s3.mjs', 'web/tacticsync.js', 'web/answers.js', 'web/upload.js', 'web/library.mjs', 'web/cloudend.mjs', 'web/careerfiles.mjs'] },
  { file: 'draw-check.mjs', time: 203, touches: ['web/draw.mjs', 'web/drawui.js', 'web/drawmail.js', 'web/draw-rules.html', 'web/admin.html'] },
  { file: 'early-check.mjs', time: 63, touches: ['web/admin.html', 'web/library.mjs', 'web/answermail.mjs', 'web/stopgroups.mjs'] },
  { file: 'editor-check.mjs', time: 104, touches: ['web/savedit.js', 'web/dataset.js', 'web/bigset.js', 'web/app/src/hub/'] },
  { file: 'end-check.mjs', time: 32, touches: ['web/endtext.js'], browsers: ['firefox', 'webkit'] },
  { file: 'focus-check.mjs', time: 31, touches: ['web/app/'] },
  { file: 'gonesaves-check.mjs', time: 54, touches: ['web/gonesaves.js', 'web/notkept.js'] },
  { file: 'hub-look-check.mjs', time: 190, touches: ['web/app/src/hub/', 'web/i18n-*.js'] },
  { file: 'i18n-check.mjs', time: 62, touches: ['web/i18n-*.js', 'web/app/'] },
  { file: 'info-check.mjs', time: 48, touches: ['web/info.js'] },
  { file: 'install-check.mjs', time: 47, touches: ['web/install.js', 'web/app/src/install/', 'web/manifest.webmanifest'] },
  { file: 'invitecard-check.mjs', time: 45, touches: ['web/online*.js', 'web/online*.mjs', 'web/invitenote.js'] },
  { file: 'keptread-check.mjs', time: 167, touches: ['web/vault.js', 'web/partsfile.js', 'web/disk.js'] },
  { file: 'lastclose-check.mjs', time: 119, touches: ['web/lastvisit.js', 'web/visitend.js'] },
  { file: 'loading-check.mjs', time: 310, touches: ['web/trophyart.js', 'web/app/'] },
  { file: 'lowmemory-check.mjs', time: 6, touches: ['web/memcheck.js'] },
  { file: 'mainsite-check.mjs', time: 437, touches: ['web/whatsnew.js', 'web/news.js', 'web/app/', 'web/i18n-*.js'] },
  { file: 'move-check.mjs', time: 17, touches: ['web/move.js'] },
  { file: 'myreports-check.mjs', time: 16, touches: ['web/myreports.js', 'web/report.js'] },
  { file: 'noroom-check.mjs', time: 190, touches: ['web/vault.js', 'web/room.js'] },
  { file: 'notkept-check.mjs', time: 177, touches: ['web/notkept.js', 'web/midsave.js', 'web/vault.js'] },
  { file: 'oldbrowsers-check.mjs', time: 150, touches: ['web/app/'], old: true },
  { file: 'onecopy-check.cjs', time: 70, touches: ['web/onecopy.js', 'web/disk.js'], browsers: ['firefox', 'webkit'] },
  { file: 'online-check.mjs', time: 280, touches: ['web/online*.js', 'web/online*.mjs', 'web/managerstatus.js', 'web/reloadpause.js', 'web/invitenote.js'] },
  { file: 'ownclub-check.mjs', time: 32, touches: ['web/ownclub.js', 'web/clubgen.js', 'web/dataset.js', 'web/app/src/hub/'] },
  { file: 'packed-check.mjs', time: 10, touches: ['web/deploy/packs.mjs'], old: true, browsers: ['firefox', 'webkit'] },
  { file: 'page-check.cjs', time: 1166, touches: ['web/vault.js', 'web/stats.js', 'web/report.js', 'web/release.js', 'web/memcheck.js', 'web/memreload.js', 'web/onecopy.js', 'web/lastvisit.js', 'web/breadcrumb.js', 'web/progress.js', 'web/tactics.js', 'web/play.js'] },
  { file: 'phonehost-check.mjs', time: 78, touches: ['web/phonehost.js', 'web/online*.js', 'web/online*.mjs'] },
  { file: 'planner-check.mjs', time: 29, touches: ['web/planner.js', 'web/app/src/hub/'] },
  { file: 'poll-check.mjs', time: 55, touches: ['web/poll.js', 'web/polls.js', 'web/polls.mjs', 'web/admin-polls.js', 'web/app/src/poll/'] },
  { file: 'previewplayers-check.mjs', time: 17, touches: ['web/preview.js', 'web/preview.mjs', 'docs/web-port/bosman-base.txt'] },
  { file: 'progress-check.mjs', time: 66, touches: ['web/squad*.js', 'web/app/src/hub/'] },
  { file: 'publicfiles-check.mjs', time: 45, touches: ['web/publicfiles.js', 'web/onecopy.js'], browsers: ['firefox', 'webkit'] },
  { file: 'release-check.mjs', time: 58, touches: ['web/app/', 'web/online*.js'] },
  { file: 'reportlimit-check.mjs', time: 5, touches: ['web/report.js'] },
  { file: 'review-check.mjs', time: 386, touches: ['web/review.js', 'web/career.js', 'web/setspanel.js', 'web/pcsave.js', 'web/trophyart.js', 'web/app/src/review/', 'web/shares.mjs'] },
  { file: 'savesroom-check.mjs', time: 111, touches: ['web/i18n-*.js', 'web/notkept.js', 'web/gonesaves.js'] },
  { file: 'scout-check.mjs', time: 183, touches: ['web/scout.js', 'web/shortlist.js', 'web/gamecolours.js', 'web/savedit.js', 'web/app/src/hub/'] },
  { file: 'seo-check.mjs', time: 5, touches: ['web/robots.txt', 'web/sitemap.xml', 'web/llms.txt', 'web/pricing.html'] },
  { file: 'setsync-check.cjs', time: 14, touches: ['web/datasets.js', 'web/vault.js', 'web/disk.js'], browsers: ['firefox', 'webkit'] },
  { file: 'settings-check.mjs', time: 92, touches: ['web/gameoptions.js', 'web/firstsize.js', 'web/matchview.js', 'web/seasonrules.js', 'web/i18n-*.js'] },
  { file: 'stopsave-check.mjs', time: 81, touches: ['web/stopsave.js', 'web/endtext.js', 'web/i18n-*.js'] },
  { file: 'tabs-check.mjs', time: 70, touches: ['web/i18n-*.js', 'web/app/'] },
  { file: 'tester-check.mjs', time: 15, touches: ['web/admin.html'] },
  { file: 'timeline-check.mjs', time: 48, touches: ['web/story*.js', 'web/app/src/timeline/'] },
  { file: 'tour-check.mjs', time: 30, touches: ['web/tour.js'] },
  { file: 'typed-check.mjs', time: 804, touches: ['web/savedit.js', 'web/dataset.js', 'web/app/src/hub/'] },
  { file: 'unavailable-check.mjs', time: 24, touches: ['web/unavailable.js', 'web/app/src/hub/'] },
  { file: 'userfiles-check.mjs', time: 13, touches: ['web/userfiles.js'] },
  { file: 'vault-check.cjs', time: 6, touches: ['web/vault.js', 'web/disk.js', 'web/partsfile.js'] },
  { file: 'vault-keep-check.cjs', time: 12, touches: ['web/vault.js', 'web/disk.js'], browsers: ['firefox', 'webkit'] },
  { file: 'whatsnew-check.mjs', time: 78, touches: ['web/whatsnew.js', 'web/news.js', 'web/cards.js', 'web/tour.js'] },

  // By hand.
  { file: 'admin-mcp-check.mjs', why: 'in a browser the sign-in of an outside tool to the admin tools; never part of GitHub\'s run' },
  { file: 'before-081-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'breadcrumb-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'colours-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'crashreport-check.mjs', why: 'needs the whole Chromium and a certificate of its own; never part of GitHub\'s run' },
  { file: 'donor-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'i18n-table-check.mjs', why: 'a tool for one language table; npm test reads all nine' },
  { file: 'locks-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'lowdisk-check.cjs', why: 'seven minutes, root, a disk of its own, and the whole Chromium' },
  { file: 'matchcup-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'matchview-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'memory-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'reload-memory-check.mjs', why: 'needs the real engine, the game files and WebKit' },
  { file: 'screen-options-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'sdl-check.mjs', why: 'needs the SDL probe (build-probe.sh, Emscripten)' },
  { file: 'smalldisk-check.cjs', why: 'root, and it mounts a disk of its own; never part of GitHub\'s run' },
  { file: 'squad-facilities-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'squadpresets-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'submenu-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'upload-memory-check.mjs', why: 'needs WebKit' },
  { file: 'visitend-real-check.mjs', why: 'needs the real engine and the game files' },
  { file: 'webkit-collect-check.mjs', why: 'needs WebKit' },
  { file: 'webkit-process-check.mjs', why: 'needs WebKit' },
];

// The parts of the full run, each with the files whose change calls for it (what GitHub's workflows had as `paths`).
// `not` takes files out again: the research notes, but for the two folders whose pages the native tests read.
// `unit` alone is for files outside web/ that its unit tests read or run: checks.test.js fails for one that a test names and this
// leaves out (review C705).
export const PARTS = {
  web: { paths: ['web/', 'tools/clean_files/manifest.tsv', 'tests/online/pc_e2e.mjs', 'tests/online/fake_game.mjs', 'tests/online/vectors/', 'docs/web-port/bosman-base.txt', '.github/workflows/'] },
  unit: { paths: ['src/', 'tools/', 'tests/', 'server/', 'skills/', 'docs/admin-mcp.md', 'docs/admin-mcp-coverage.md', 'docs/research/rules-0.6.0/', 'docs/web-port/bosman-base.txt', 'LICENSE', '.gitignore', 'CMakeLists.txt'] },
  native: { paths: ['src/', 'include/', 'tests/', 'tools/', 'docs/research/', 'site/', 'CMakeLists.txt', '*.cmake', 'web/web.cmake'], not: /^docs\/research\/(?!function-map\/|data-map\/).*\.md$/ },
  link: { paths: ['desktop/', 'web/online.mjs', 'web/onlinepass.mjs', 'tests/online/link_*.mjs', 'tests/online/fake_game.mjs', 'tests/online/vectors/'] },
};

// Files of web/ that are in no page: the unit tests are enough, where no line above names them.
export const UNIT_ONLY = ['web/deploy/', 'web/README.md', 'web/codemap.mjs', 'web/scrub-reports.mjs'];

// 'dir/' is all below it; '*' stands for any part of a name ('*.cmake' in any folder).
export const matches = (file, pattern) => (pattern.endsWith('/') ? file.startsWith(pattern)
  : pattern.startsWith('*') ? file.endsWith(pattern.slice(1))
    : new RegExp(`^${pattern.split('*').map((s) => s.replace(/[.+?^$()[\]{}|\\]/g, '\\$&')).join('[^/]*')}$`).test(file));

export const RUN = CHECKS.filter((c) => !c.why);

export const partsOf = (changed) => Object.entries(PARTS)
  .filter(([, { paths, not }]) => changed.some((f) => paths.some((p) => matches(f, p)) && !not?.test(f))).map(([name]) => name)
  .filter((name, i, all) => name !== 'unit' || !all.includes('web'));     // web has them

// The browser checks for these changed files: every one, when a file of the page is named by no line. `helpers(file)` gives
// the files of web/test that a check loads, so a changed helper runs the checks that use it.
export function touchedBy(changed, helpers) {
  const hit = new Set();
  for (const f of changed.filter((x) => partsOf([x]).includes('web'))) {
    const inTest = f.startsWith('web/test/');
    const found = RUN.filter((c) => (inTest ? f === `web/test/${c.file}` || helpers(c.file).has(f.slice(9)) : c.touches.some((p) => matches(f, p))));
    // A file of web/test that no check loads (a check run by hand, a picture tool) needs none; a file of the page needs them all.
    if (!found.length && f.startsWith('web/') && !inTest && !UNIT_ONLY.some((p) => matches(f, p))) return { checks: RUN, because: f };
    for (const c of found) hit.add(c);
  }
  return { checks: RUN.filter((c) => hit.has(c)) };
}

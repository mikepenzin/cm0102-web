// Tests of the built Angular screens (web/README.md, "Angular screens"): they read web/app/dist and web/app/dist-check, so
// both builds come first: node web/build-app.mjs && node web/build-app.mjs --check && node web/test/app-build.mjs
// --again builds the site's screens a second time from nothing and compares every byte.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp, buildId } from '../build-app.mjs';
import { APP_LICENCES, appIn } from '../server.mjs';

const APP = join(dirname(fileURLToPath(import.meta.url)), '../app');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

for (const [name, args] of [['dist', ''], ['dist-check', ' --check']]) {
  const dir = join(APP, name), { main, files } = appIn(dir);
  if (!main) { console.error(`FAIL ${name} is not built: build it: node web/build-app.mjs${args}`); process.exit(1); }
  const text = Object.fromEntries(files.map((f) => [f, readFileSync(join(dir, f), 'utf8')]));
  const all = Object.values(text).join('\n');
  check(`${name}: every name holds a hash of its contents`, files.every((f) => /-[\w-]{8}\.js$/.test(f)), files.join(' '));
  check(`${name}: one entry, and it exports openScreen`, files.filter((f) => f.startsWith('main-')).length === 1 && /export\s*\{[^}]*\bopenScreen\b/.test(text[main]), main);
  check(`${name}: the entry holds the build it comes from, so its name goes with it`, text[main].includes(buildId(APP)), buildId(APP));
  // One copy of the page's modules: the build must leave '/i18n.js' an import, and hold no part of web/*.js.
  const inputs = Object.keys(JSON.parse(readFileSync(join(dir, 'browser-stats.json'), 'utf8')).inputs);
  check(`${name}: no module of the page is in the build`, inputs.length > 5 && !inputs.some((i) => /^(\.\.\/)+[^/]+\.js$|^\/|(^|\/)web\/[^/]+\.js$/.test(i)), inputs.filter((i) => i.startsWith('..')).join(' '));
  // The addresses a file imports: another file of the build, or a module of the page by its address.
  const named = Object.entries(text).flatMap(([f, code]) => [...code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'`]([\w@./-]+)["'`]/g)].map((m) => [f, m[1]]));
  const external = new Set(JSON.parse(readFileSync(join(APP, 'angular.json'), 'utf8')).projects.app.architect.build.options.externalDependencies);
  const lost = named.filter(([, to]) => !(to.startsWith('./') ? files.includes(to.slice(2)) : external.has(to)));
  check(`${name}: every import leads to a file of the build or a named module of the page`, lost.length === 0, lost.join(' '));
  check(`${name}: no request to Google (fonts, icons)`, !/fonts\.g|Material Icons|Material Symbols/.test(all));
  check(`${name}: no zone.js`, !/__zone_symbol__|Zone\.__load_patch/.test(all));
  check(`${name}: the licences are beside it`, existsSync(join(dir, APP_LICENCES)) && /@angular\/core/.test(readFileSync(join(dir, APP_LICENCES), 'utf8')));
  const sample = files.some((f) => f.startsWith('sample-')) || /cm-sample|sample-/.test(all);
  check(name === 'dist' ? 'dist: no sample screen in the build of the site' : 'dist-check: the sample screen is there', sample === (name !== 'dist'));
}

if (process.argv.includes('--again')) {
  const dir = join(APP, 'dist');
  const sums = (d) => JSON.stringify(appIn(d).files.map((f) => [f, createHash('sha256').update(readFileSync(join(d, f))).digest('hex')]));
  rmSync(join(APP, '.angular'), { recursive: true, force: true });
  const first = sums(dir);
  rmSync(dir, { recursive: true });
  buildApp({ log: () => {} });
  check('the same source gives the same names and bytes', sums(dir) === first, `${first} then ${sums(dir)}`);
}
console.log(ok ? 'app-build check: all ok' : 'app-build check: FAILED');
process.exit(ok ? 0 : 1);

// Builds the page's Angular screens (web/app, web/README.md "Angular screens") into web/app/dist, which the server
// serves at /app/ and web/deploy/stage.mjs stages. Nothing else needs it: without a build the server runs and `npm test`
// passes; opening an Angular screen then says that it did not load.
//
//   node web/build-app.mjs            the screens of the site, into web/app/dist
//   node web/build-app.mjs --check    with the sample screen of the browser checks, into web/app/dist-check
//
// It installs web/app's packages when its package-lock.json changed since the last time (npm ci: every package against
// the lock's hashes; no package's own scripts run).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appIn } from './server.mjs';

const APP = join(dirname(fileURLToPath(import.meta.url)), 'app');

// The Node.js that Angular 22 takes (web/app/package.json, engines): 22 from 22.22.3, 24 from 24.15.0, 26 and later.
export function nodeFits(version) {
  const [major, minor, patch] = version.split('.').map(Number);
  if (major === 22) return minor > 22 || (minor === 22 && patch >= 3);
  if (major === 24) return minor >= 15;
  return major >= 26;
}

export function buildApp({ dir = APP, check = false, node = process.versions.node, log = console.log,
  run = (cmd, args) => execFileSync(cmd, args, { cwd: dir, stdio: 'inherit', env: { ...process.env, NG_CLI_ANALYTICS: 'false' } }) } = {}) {
  if (!nodeFits(node)) throw new Error(`this is Node.js ${node}: the Angular screens need 22.22.3 or later in 22, 24.15 or later in 24, or 26 and later`);
  const lock = createHash('sha256').update(readFileSync(join(dir, 'package-lock.json'))).digest('hex');
  const stamp = join(dir, 'node_modules/.lock-sha256');           // written last: an install that broke off has none
  if (!existsSync(stamp) || readFileSync(stamp, 'utf8') !== lock) {
    log('web/app: installing its packages (npm ci)');
    run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund']);
    writeFileSync(stamp, lock);
  }
  run(process.execPath, [join(dir, 'node_modules/@angular/cli/bin/ng.js'), 'build', ...(check ? ['--configuration', 'check'] : [])]);
  const out = join(dir, check ? 'dist-check' : 'dist'), built = appIn(out);
  if (!built.main) throw new Error(`the build left no main-*.js in ${out}`);
  return { out, ...built };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  try {
    const unknown = args.find((a) => a !== '--check');
    if (unknown) throw new Error(`unknown argument ${unknown}`);
    const r = buildApp({ check: args.includes('--check') });
    console.log(`${r.files.length} files in ${r.out}, entry ${r.main}`);
  } catch (err) {
    console.error(`build-app: ${err.message}`);
    process.exit(1);
  }
}

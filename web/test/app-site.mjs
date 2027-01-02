// The stand-in site (demo-site.mjs) with the two sample Angular screens in the page, for app-check.mjs and app-measure.mjs. The
// checks' build comes first: node web/build-app.mjs --check
import { createServer, request } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDemoSite } from './demo-site.mjs';
import { appIn } from '../server.mjs';

export const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }

// The page with two dialogs for the sample, put into index.html on its way to the browser, before loader.js runs: they
// are wired like real ones, and the page needs nothing for the checks.
const dialog = (id) => `
  <dialog id="${id}" aria-labelledby="${id}-title">
    <h2 id="${id}-title">Sample ${id}</h2>
    <div class="dlg-body" id="${id}-body" data-app></div>
    <div class="row dlg-foot"><span class="spacer"></span><button id="${id}-close" onclick="this.closest('dialog').close()">Close</button></div>
  </dialog>`;
const withDialogs = (html) => html
  .replace('<button type="button" role="tab" id="editor-tab-ownclub"', '<button type="button" role="tab" id="editor-tab-sample" data-pane="sample" data-screen="hub-sample" aria-selected="false" aria-controls="editor-sample" tabindex="-1">Sample</button>$&')
  .replace('<div id="editor-ownclub"', '<div id="editor-sample" role="tabpanel" aria-labelledby="editor-tab-sample" data-app hidden></div>$&')
  .replace('<dialog id="help"', `${dialog('sample')}${dialog('sample2')}\n  <dialog id="help"`)
  .replace('<button id="help-open"', '<button id="sample-open" data-app-open="sample">Sample</button><button id="sample2-open" data-app-open="sample2">Second</button><button id="help-open"');

const fronts = [];
const site = await startDemoSite({ appDir, movedScreens: ['sample'], features: [{ key: 'own-club', name: 'Create your own club', title: 'Create your own club', where: 'squad-hub', line: 'x' }] });
// An address of the site for one part of the check, with what goes wrong there: gone (addresses that give 404, as a file
// of the release before after a deploy), release (the server has gone to that one), changed (with other screens: the same
// ones under other names), gameFile (one game file has another version there), down (no connection),
// held (a promise: the screens' files wait for it; not by Playwright's route, which turns the browser's cache off),
// unused (names of gamefiles.js: a release that still listed and sent them, each of 3,000 bytes), games (the game files asked for),
// packed (a Map: the address of a script -> its bytes in brotli, which the site has from web/deploy/stage.mjs).
const hashes = new RegExp(appIn(appDir).files.map((f) => /-([\w-]{8})\.js$/.exec(f)[1]).join('|'), 'g');
const otherNames = (text) => text.replace(hashes, (h) => [...h].reverse().join(''));     // and back again
const mirrored = new RegExp(appIn(appDir).files.map((f) => otherNames(f)).join('|').replaceAll('.', '\\.'));
export async function front() {
  const at = { held: null, gone: null, release: null, changed: false, gameFile: false, down: false, packed: null, unused: null, asked: [], games: [] };
  const server = createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    if (at.down) { res.destroy(); return; }
    if (path.startsWith('/app/')) { at.asked.push([path, Date.now()]); await at.held; }
    if (path.startsWith('/game/')) {
      at.games.push(decodeURIComponent(path.slice(6)));
      if (at.unused?.includes(at.games.at(-1))) { res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-cache' }); res.end(Buffer.alloc(3000, 'x')); return; }
    }
    if (at.gone?.test(path)) { res.writeHead(404, { 'cache-control': 'no-cache' }); res.end('not found'); return; }
    if (at.packed?.has(path)) {
      res.writeHead(200, { 'content-type': 'text/javascript', 'content-encoding': 'br', 'cache-control': 'public, max-age=31536000, immutable' });
      res.end(at.packed.get(path));
      return;
    }
    if (at.release && path === '/version.json') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ release: at.release })); return; }
    if (at.release && path === '/files.json' || at.changed && path.startsWith('/app/')) {
      const name = path.startsWith('/app/') ? path.replace(mirrored, (n) => n.replace(/[\w-]{8}(?=\.js$)/, (h) => [...h].reverse().join(''))) : path;
      if (name === path && path !== '/files.json') { res.writeHead(404, { 'cache-control': 'no-cache' }); res.end('not found'); return; }
      fetch(site.BASE + name, { headers: { ...(req.headers.cookie ? { cookie: req.headers.cookie } : {}) } }).then(async (r) => {
        let body = await r.text();
        if (at.changed) body = otherNames(body);
        if (path === '/files.json') {
          const list = JSON.parse(body);
          if (at.gameFile) list.files.find((f) => f.path === 'cm0102.exe').v += 'x';
          for (const f of at.unused ?? []) { list.files.push({ path: f, size: 3000, v: 'unused' }); list.totalBytes += 3000; }
          body = JSON.stringify({ ...list, release: at.release });
        }
        res.writeHead(r.status, { 'content-type': r.headers.get('content-type'), 'cache-control': r.headers.get('cache-control') ?? 'no-cache' });
        res.end(body);
      }, () => res.destroy());
      return;
    }
    // A connection of its own: one kept from before may be closed by the site just now, and the browser would ask a second time.
    const up = request(site.BASE + req.url, { agent: false, method: req.method, headers: { ...req.headers, ...(path === '/' ? { 'accept-encoding': 'identity' } : {}) } }, (r) => {
      if (path !== '/') { res.writeHead(r.statusCode, r.headers); r.pipe(res); return; }
      const parts = [];
      r.on('data', (d) => parts.push(d)).on('end', () => {
        const headers = { ...r.headers };
        delete headers['content-length'];
        delete headers.etag;
        res.writeHead(r.statusCode, headers);
        res.end(withDialogs(Buffer.concat(parts).toString()));
      });
    });
    up.on('error', () => res.destroy());
    req.pipe(up);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  fronts.push(server);
  return Object.assign(at, { BASE: `http://127.0.0.1:${server.address().port}` });
}
export async function closeSite() {
  for (const f of fronts) f.close();
  await site.close();
}

// In the browser: a visitor who has seen the tour, the news and the draw; and from the start box into the game.
export const seen = () => { try { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999'], ['cm0102-draw-seen', '1']]) localStorage.setItem(k, v); } catch { /* none */ } };
export const toGame = async (p) => {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake && !document.querySelector('.box')?.offsetParent, null, { timeout: 30000 });
};

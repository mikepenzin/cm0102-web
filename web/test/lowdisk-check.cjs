// What Chromium does by itself to a site's storage on a disk that runs low, and what the page then says (gonesaves.js,
// notkept.js keepAsk; web/README.md, "Saves the browser deleted"). In the whole Chromium, its profile on a small disk of its
// own, nearly full: five minutes after its start it deletes the storage of a site that it promised nothing, with the page open
// and nothing written. The next visit names the saves that are gone. A site with a bookmark got the promise, and keeps all.
// Not in CI: about 7 minutes, and it mounts a disk. Linux, as root or with sudo:
//   NODE_PATH=$(npm root -g) node web/test/lowdisk-check.cjs
// The headless shell will not do: it ignores the promise for a site's usual storage (measured, 24 December 2026).
const { execFileSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, rmSync, statfsSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { chromium } = require('playwright');

const MB = 1 << 20, WAIT = 330, LIST = 'cm0102-saves-here';
const root = (cmd, ...args) => (process.getuid() === 0 ? execFileSync(cmd, args, { stdio: 'pipe' }) : execFileSync('sudo', [cmd, ...args], { stdio: 'pipe' }));
let ok = true;
const check = (what, cond, detail) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}: ${detail}`); ok &&= Boolean(cond); };

(async () => {
  const { startDemoSite } = await import('./demo-site.mjs');
  const site = await startDemoSite({}), { BASE } = site;
  const one = async (marked) => {
    const what = marked ? 'bookmarked' : 'no bookmark', at = mkdtempSync(join(tmpdir(), 'cm-low-')), disk = join(at, 'disk'), image = join(at, 'image');
    let ctx = null, mounted = false;
    const left = () => { const s = statfsSync(disk); return s.bavail * s.bsize; };
    const open = async () => {
      ctx = await chromium.launchPersistentContext(join(disk, 'p'), { channel: 'chromium', args: ['--disk-cache-size=1', '--disable-gpu-shader-disk-cache'] });
      const p = await ctx.newPage();
      await p.goto(BASE);
      await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 60000 });
      return p;
    };
    try {
      mkdirSync(disk);
      execFileSync('truncate', ['-s', '1000M', image]);
      execFileSync('mkfs.ext4', ['-q', '-m', '0', image]);
      root('mount', '-o', 'loop', image, disk);
      mounted = true;
      if (process.getuid() !== 0) root('chown', String(process.getuid()), disk);
      let p = await open();
      // A save of 80 MB as the vault keeps one, and the page's list of what is here.
      await p.evaluate(async ([k, size]) => {
        const d = await new Promise((y, n) => { const r = indexedDB.open('cm0102-vault', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
        await new Promise((y, n) => { const x = d.transaction('files', 'readwrite'); x.objectStore('files').put({ size, mtime: 1, blob: new Blob([new Uint8Array(size).fill(7)]) }, '/user/Career.sav'); x.oncomplete = y; x.onabort = () => n(x.error); });
        d.close();
        localStorage.setItem(k, JSON.stringify({ saves: [{ name: 'Career.sav', size, mtime: 1, cloud: false }] }));
      }, [LIST, 80 * MB]);
      await ctx.close();
      if (marked) writeFileSync(join(disk, 'p', 'Default', 'Bookmarks'), JSON.stringify({ checksum: '', version: 1, roots: {
        bookmark_bar: { id: '1', name: 'b', type: 'folder', children: [{ id: '9', name: 'the game', type: 'url', url: `${BASE}/`, date_added: '13370000000000000' }] },
        other: { id: '2', name: 'o', type: 'folder', children: [] }, synced: { id: '3', name: 's', type: 'folder', children: [] } } }));
      p = await open();
      // The box of the start waits, so the page writes nothing: the disk is filled, 40 MB left (Chromium wants 100 of 1000 free).
      execFileSync('fallocate', ['-l', String(Math.floor((left() - 40 * MB) / 4096) * 4096), join(disk, 'fill')]);
      const free = Math.round(left() / MB), promised = await p.evaluate(() => navigator.storage.persisted());
      const there = () => p.evaluate(async () => (await indexedDB.databases()).some((d) => d.name === 'cm0102-vault'));
      let gone = null;
      for (const from = Date.now(); gone === null && Date.now() - from < WAIT * 1000;) { await new Promise((r) => setTimeout(r, 5000)); if (!await there()) gone = Math.round((Date.now() - from) / 1000); }
      await ctx.close();
      rmSync(join(disk, 'fill'));
      p = await open();
      const card = await p.waitForSelector('#notkept-card:not([hidden])', { timeout: 8000 }).then(() => p.innerText('#notkept-card'), () => null);
      const told = (card ?? 'no card').replace(/\s+/g, ' '), how = `${free} MB free, promise ${promised}, the storage ${gone === null ? `there after ${WAIT} s` : `gone after ${gone} s`}; next visit: ${told}`;
      if (marked) check(`${what}: the browser keeps the storage, and the page says nothing`, promised && gone === null && card === null, how);
      else check(`${what}: the browser deletes the storage, and the next visit names the save`, !promised && gone !== null && /Your browser deleted this site's saves/.test(told) && /Gone from this browser: Career\.sav/.test(told), how);
    } catch (e) { check(`${what}: ran to its end`, false, e.message.split('\n')[0]); } finally {
      await ctx?.close().catch(() => {});
      if (mounted) root('umount', '-l', disk);
      rmSync(at, { recursive: true, force: true });
    }
  };
  await Promise.all([one(false), one(true)]);
  await site.close?.();
  console.log(ok ? 'low disk check: all ok' : 'low disk check: FAILED');
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

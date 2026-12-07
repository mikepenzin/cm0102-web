// The Club Legends preview of a Bosman Edition update (web/deploy/README.md, "Preview";
// docs/web-port/2026-12-07-club-legends-preview.md). A second Fly app (preview.cm0102.app) runs the next release for
// Club Legends and admins, with CM_CHANNEL=preview, and shares the bucket with the main site.
//
// - The release of a server's engine (gameIn): build-web/game.txt, which the stage writes from
//   docs/web-port/bosman-base.txt; else that file itself (a server run from the repository). "0.8.1", or null.
// - Each cloud save keeps the release that made it (metadata game, cloud.mjs). A site never sends over, nor brings into
//   its user folder, a save of a newer release than its own: the old engine would read it wrong or not at all.
// - The preview says it runs in the bucket, preview/state.json { url, game, since }, at each start. The main site reads
//   it (current) and offers the preview while that release is newer than its own; after the promote both run the same
//   release and the offer goes by itself.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const STATE_KEY = 'preview/state.json';

// The release named in a text: bosman-base.txt ("... Release 0.8.1 (tag v0.8.1)") or game.txt ("0.8.1").
export function gameOf(text) {
  const m = /(?:^|\s|Release\s+v?)(\d+\.\d+\.\d+)\b/.exec(String(text ?? '').split('\n').filter((l) => !l.startsWith('#')).join('\n'));
  return m ? m[1] : null;
}

// Whether release a is newer than release b ("0.8.10" after "0.8.9"). A save of no release (sent before the stamp)
// counts as the oldest, and a site of no release takes every save as before.
export function isNewer(a, b) {
  if (!a || !b) return false;
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
}

export function gameIn(buildDir, root) {
  for (const [file, parse] of [[join(buildDir ?? '', 'game.txt'), gameOf], [join(root, 'docs/web-port/bosman-base.txt'), gameOf]]) {
    try { if (existsSync(file)) { const g = parse(readFileSync(file, 'utf8')); if (g) return g; } } catch { /* the next */ }
  }
  return null;
}

// channel: 'preview' on the preview's app, else null. s3: the bucket (or null). url: this site's public address.
export function createPreview({ s3 = null, channel = null, url = null, game = null, now = () => Date.now(), log = () => {} }) {
  let cache = null, cachedAt = -Infinity;
  const read = async () => {
    const buf = await s3.getBuffer(STATE_KEY);
    return buf ? JSON.parse(buf.toString()) : null;
  };
  return {
    channel,
    game,
    // The preview, at its start: it runs this release since now (or since the time it began running it).
    async announce() {
      if (channel !== 'preview' || !s3 || !url || !game) return null;
      const before = await read().catch(() => null);
      const state = { url: url.replace(/\/+$/, ''), game, since: before?.game === game && before?.since ? before.since : new Date(now()).toISOString() };
      await s3.put(STATE_KEY, Buffer.from(JSON.stringify(state)), { type: 'application/json' });
      log(`preview: ${state.url} runs ${game} for Club Legends since ${state.since}`);
      return state;
    },
    // The main site: the preview that runs now, when its release is newer than this site's; else null. Read at most
    // once a minute.
    async current() {
      if (channel === 'preview' || !s3) return null;
      if (now() - cachedAt >= 60000) {
        cache = await read().catch(() => null);
        cachedAt = now();
      }
      return cache && isNewer(cache.game, game) && /^https:\/\//.test(cache.url ?? '') ? { url: cache.url, game: cache.game, since: cache.since ?? null } : null;
    },
  };
}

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
// - A preview withdrawn without a promote (cloud-deploy.sh --stop-preview: CM_PREVIEW_STOPPED on its app, review C29):
//   at its start it marks the state withdrawn and adds its release to preview/withdrawn.json. The main site then offers
//   nothing, and the saves of a withdrawn release stay held (held): the player downloads them from Saved games. A
//   withdrawn release's number is not used again (the next build takes a new one): a site of that very number takes
//   its saves as its own, so it is never locked out of the saves it makes itself; its start says so in the log.
// - Who a preview is for (audience): a Bosman update (a release newer than the main site's) is for Club Legends and
//   admins; a preview of the main site's own release is the owner's beta, for admins only. CM_PREVIEW_FOR (legends,
//   admins or players, cloud-deploy.sh --preview --legends / --admins / --players) says otherwise. Not knowing the main
//   site's release, admins only. The main site offers the preview (current) only when it is for Club Legends.
// - players: every signed-in player, with the main site's levels and limits. Only by the deploy's flag, and only on the
//   main site's own release (a Bosman update goes to Club Legends first). Review d keeps --legends off that release, as
//   its players share cloud saves between two builds of one release under the same stamp; players do
//   too: the owner, told that the two sites share cloud saves, wanted it open to all signed in (23 December 2026:
//   "Same restrictions as in main site, just not admin only"). The page tells each of them before the first game
//   (preview.js).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const STATE_KEY = 'preview/state.json';
export const WITHDRAWN_KEY = 'preview/withdrawn.json';
export const MAIN_KEY = 'preview/main.json';           // the release the main site runs, written at its start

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

// The address in a link that a player shares (shares.mjs, yearlink.mjs): this site's, or '' (the request's). On the
// preview the main site's: it reads the same store, lets everyone play, and stays when the preview goes (review C328).
export const shareSite = (channel, env) => String(channel === 'preview' ? env.CM_MAIN_URL ?? 'https://cm0102.app' : env.CM_PUBLIC_URL ?? '').replace(/\/+$/, '');

// Whether the Christmas week's level is given on this server (cloud.mjs christmasLive): not on a preview with
// CM_CHRISTMAS_PREVIEW=off, so it stays for whom it is for; one for every signed-in player has the main site's levels.
export const weekLive = (channel, env) => !(channel === 'preview' && env.CM_CHRISTMAS_PREVIEW === 'off' && env.CM_PREVIEW_FOR !== 'players');

// channel: 'preview' on the preview's app, else null. s3: the bucket (or null). url: this site's public address.
export function createPreview({ s3 = null, channel = null, url = null, game = null, now = () => Date.now(), log = () => {}, cacheMs = 60000, audienceFor = null }) {
  let cache = null, cachedAt = -Infinity, gone = [], goneAt = -Infinity, mainAt = -Infinity, mainGame = null;
  const forced = ['legends', 'admins', 'players'].includes(audienceFor) ? audienceFor : null;
  const readKey = async (key) => {
    const buf = await s3.getBuffer(key);
    return buf ? JSON.parse(buf.toString()) : null;
  };
  const read = () => readKey(STATE_KEY);
  // The releases of withdrawn previews (preview/withdrawn.json), read at most once a cacheMs.
  const withdrawn = async () => {
    if (!s3) return [];
    if (now() - goneAt >= cacheMs) {
      const list = await readKey(WITHDRAWN_KEY).catch(() => null);
      gone = Array.isArray(list) ? list.filter((g) => typeof g === 'string') : gone;
      goneAt = now();
    }
    return gone;
  };
  // The release the main site runs (preview/main.json, mainRuns), read at most once a cacheMs.
  const mainRelease = async () => {
    if (!s3) return null;
    if (now() - mainAt >= cacheMs) {
      mainGame = (await readKey(MAIN_KEY).catch(() => null))?.game ?? mainGame;
      mainAt = now();
    }
    return mainGame;
  };
  return {
    channel,
    game,
    s3,
    // The preview: 'legends' (Club Legends and admins), 'admins' (admins only) or 'players' (everyone signed in). See the top.
    async audience() {
      const m = await mainRelease();
      const newer = Boolean(m) && isNewer(game, m);
      // --legends only for a newer release (review d): a Club Legend never shares saves with another build of the main
      // site's own release; the deploy refuses it too (preview-audience.sh).
      if (forced === 'legends' && !newer) {
        log(`preview: CM_PREVIEW_FOR=legends refused: ${game} is ${m ? 'the main site\'s release' : 'not known to be newer than the main site\'s'}; admins only`);
        return 'admins';
      }
      // --players only on the main site's own release: a Bosman update goes to Club Legends first.
      if (forced === 'players' && (!m || newer)) {
        log(`preview: CM_PREVIEW_FOR=players refused: ${game} is ${m ? 'newer than the main site\'s release' : 'not known to be the main site\'s'}; admins only`);
        return 'admins';
      }
      if (forced) return forced;
      return newer ? 'legends' : 'admins';
    },
    // Whether a save of this release is held on this site: newer than its own, or of a withdrawn preview.
    async held(of) {
      if (!of) return false;
      return isNewer(of, game) || (channel !== 'preview' && of !== game && (await withdrawn()).includes(of));
    },
    async withdrawn() { return withdrawn(); },
    // The main site, at its start: the release it runs (preview/main.json), so a promoted release is never withdrawn.
    async mainRuns() {
      if (channel === 'preview' || !s3 || !game) return null;
      await s3.put(MAIN_KEY, Buffer.from(JSON.stringify({ game, at: new Date(now()).toISOString() })), { type: 'application/json' });
      return game;
    },
    // The preview, stopped without a promote (CM_PREVIEW_STOPPED): no longer offered, its release held for good. Refused
    // when the main site runs that release (or a later one) already: it was promoted, and its saves are everyone's
    // (review C29: withdrawing it would hold the main site's own saves once the main site moves on).
    async withdraw() {
      if (channel !== 'preview' || !s3 || !game) return null;
      const mainGame = (await readKey(MAIN_KEY).catch(() => null))?.game ?? null;
      if (mainGame && !isNewer(game, mainGame)) {
        log(`preview: ${game} is not withdrawn: the main site runs ${mainGame} already (it was promoted)`);
        return null;
      }
      const list = await readKey(WITHDRAWN_KEY).catch(() => null);
      const games = [...new Set([...(Array.isArray(list) ? list : []), game])];
      await s3.put(WITHDRAWN_KEY, Buffer.from(JSON.stringify(games)), { type: 'application/json' });
      const before = await read().catch(() => null);
      const state = { ...(before ?? {}), url: (url ?? before?.url ?? '').replace(/\/+$/, ''), game, withdrawn: new Date(now()).toISOString() };
      await s3.put(STATE_KEY, Buffer.from(JSON.stringify(state)), { type: 'application/json' });
      log(`preview: ${game} withdrawn; its saves stay held on the main site, to download`);
      return state;
    },
    // The preview, at its start: it runs this release since now (or since the time it began running it).
    async announce() {
      if (channel !== 'preview' || !s3 || !url || !game) return null;
      if ((await withdrawn()).includes(game)) {
        log(`preview: ${game} was withdrawn before, so the main site does not offer it: give the update a new number`);
        return null;
      }
      const before = await read().catch(() => null);
      const state = { url: url.replace(/\/+$/, ''), game, since: before?.game === game && before?.since ? before.since : new Date(now()).toISOString(),
        for: await this.audience(), ...(forced ? { forced } : {}) };
      await s3.put(STATE_KEY, Buffer.from(JSON.stringify(state)), { type: 'application/json' });
      log(`preview: ${state.url} runs ${game} for ${{ admins: 'admins only', players: 'every signed-in player' }[state.for] ?? 'Club Legends and admins'}${forced ? ` (CM_PREVIEW_FOR=${forced})` : ''} since ${state.since}`);
      return state;
    },
    // The main site: the preview that runs now, when its release is newer than this site's; else null. Read at most
    // once a minute.
    async current() {
      if (channel === 'preview' || !s3) return null;
      if (now() - cachedAt >= cacheMs) {
        cache = await read().catch(() => null);
        cachedAt = now();
      }
      if (!cache || cache.withdrawn || (await withdrawn()).includes(cache.game)) return null;
      // For Club Legends: a newer release than this site's, not deployed --admins or --players. Decided here from this site's own
      // release, not from the state's `for` (written once, at the preview's start, maybe before preview/main.json was
      // there: review C42). A promoted preview (the same release as this site's now) is offered no more.
      const forLegends = !['admins', 'players'].includes(cache.forced) && isNewer(cache.game, game);
      return forLegends && /^https:\/\//.test(cache.url ?? '') ? { url: cache.url, game: cache.game, since: cache.since ?? null } : null;
    },
  };
}

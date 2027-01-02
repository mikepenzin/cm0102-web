// The emails nobody would send again (web/README.md, "How many emails a day"): a winner's, the thank-you to a member, the welcome, the news
// of a draw. Each waits in the store until Resend took it, so a full day, a stop or a deploy loses none:
//   mail/queue/<id>/<kind>.<ref>.json   { at, lang?, level?, member?, claim?, tried?, next? }
//     id: the account's, or m-<the key of its membership's record> for a member with no account. Never an address or a name.
//     ref: the month of the draw, the level, or 'first'.
// The email is made when it goes, from what the store says then (kind's make): a stop, a leave or a deletion meanwhile drops it.
// Once each: a machine claims an entry (If-Match) for 10 minutes; its Idempotency-Key at Resend covers one that was taken just before
// a stop, for 24 hours; one that may have gone that long ago is dropped, never sent again on a guess.
// The emails with a day (christmas.mjs, cloudend.mjs, a prize's end in draw.mjs) have their own state and are not here.
const QUEUE = 'mail/queue/';
const MIN = 60000, DAY = 86400000;
const CLAIM_MS = 10 * MIN, MAYBE_MS = 10 * MIN, REFUSED_MS = 60 * MIN, KEY_MS = 23 * 60 * MIN;
const PATH = /^mail\/queue\/([\w-]+)\/([a-z]+)\.([\w-]+)\.json$/;
const json = (v) => Buffer.from(JSON.stringify(v));

// An account deleted: what waits for it goes (server.mjs deletionSteps, on the preview too).
export async function forgetMails(s3, sub) {
  for (const { key } of await s3.list(`${QUEUE}${sub}/`)) await s3.delete(key);
}

// mail: mail.mjs (on, send, room?). pace: ms between two emails (Resend takes 10 a second).
export function createMailQueue({ s3, mail = null, log = () => {}, now = () => Date.now(), pace = 250 }) {
  const kinds = {};
  const on = Boolean(mail?.on);
  // tier: mailbudget.mjs. days: too old after that. what: its name in the log. make(entry): the email ({ to, subject, … }), null when
  // it is not to be sent any more; throws when that cannot be told now (tried again).
  const kind = (name, def) => { kinds[name] = def; };
  // One more email to send. extra: { lang, level, member }, nothing else. at: what it tells of happened then. True when it was added.
  async function add(name, id, ref, { at = now(), lang, level, member } = {}) {
    if (!on) { log(`mail: ${kinds[name].what} for ${id} not sent (no RESEND_API_KEY)`); return false; }
    return Boolean(await s3.put(`${QUEUE}${id}/${name}.${ref}.json`, json({ at: new Date(at).toISOString(), lang, level, member }), { type: 'application/json', ifAbsent: true }));
  }
  const entries = async () => (await s3.list(QUEUE)).map((o) => ({ key: o.key, modified: o.modified ?? '', m: PATH.exec(o.key) }))
    .filter((o) => o.m && kinds[o.m[2]]).map(({ key, modified, m }) => ({ key, modified, id: m[1], kind: m[2], ref: m[3], tier: kinds[m[2]].tier }));

  // Those that Resend gave no answer to (or a 5xx). Two in a row with none sent between them: it fails now, and the round ends, so
  // that an outage leaves two emails in doubt and not a day of them (review C399); one that always fails holds nobody. They go first
  // in their tier, well before the day on which an email still in doubt is dropped.
  const doubt = new Set();
  // One entry: 'full' when there is no room for its tier now, 'sent', 'maybe' (no answer, or too early to ask it again), or null.
  async function one({ key, id, kind: name, ref }) {
    const k = kinds[name], got = await s3.getWithEtag(key);
    if (!got) return null;
    const rec = JSON.parse(got.body.toString()), t = now(), what = `${k.what} (${ref}) for ${id}`;
    if (rec.claim && t - Date.parse(rec.claim) < CLAIM_MS) return null;
    if (t - Date.parse(rec.at) > k.days * DAY || (rec.tried && t - Date.parse(rec.tried) > KEY_MS)) {
      log(`mail: ${what} dropped: ${rec.tried && t - Date.parse(rec.at) <= k.days * DAY ? 'it may have gone a day ago' : `older than ${k.days} days`}`);
      await s3.delete(key);
      return null;
    }
    if (rec.next && t < Date.parse(rec.next)) return doubt.has(key) ? 'maybe' : null;
    const stamp = new Date(t).toISOString();
    const etag = await s3.put(key, json({ ...rec, claim: stamp, tried: rec.tried ?? stamp }), { type: 'application/json', ifMatch: got.etag });
    if (!etag) return null;                                // the other machine has it, or the account was deleted
    // Back in the queue. tried stays only when an email may have gone.
    const back = (after, maybe = Boolean(rec.tried)) => s3.put(key, json({ ...rec, claim: undefined, tried: maybe ? rec.tried ?? stamp : undefined, next: after ? new Date(now() + after).toISOString() : undefined }),
      { type: 'application/json', ifMatch: etag.etag ?? etag });
    let message;
    try { message = await k.make({ ...rec, id, ref }); } catch (err) {
      log(`mail: ${what} waits: ${err.message}`);
      await back(MAYBE_MS);
      return null;
    }
    if (!message) { log(`mail: ${what} dropped: not to be sent any more`); await s3.delete(key); return null; }
    let why = {};
    const sent = await mail.send({ ...message, as: id, tier: k.tier, key: `${name}.${ref}/${id}`, onFail: (w, x) => { why = x ?? {}; } });
    if (sent) { await s3.delete(key); return 'sent'; }
    await back(why.room ? 0 : why.maybe ? MAYBE_MS : REFUSED_MS, Boolean(why.maybe || rec.tried));
    return why.room ? 'full' : why.maybe ? 'maybe' : null;
  }
  // Everything that can go now: what somebody waits for first, then the oldest.
  async function drain() {
    const full = new Set(), seen = new Set();
    let sent = 0, unsure = 0;
    while (unsure < 2) {
      // Listed again after each email: one that came meanwhile and that somebody waits for goes before the news.
      const e = (await entries()).filter((x) => !seen.has(x.key) && !full.has(x.tier))
        .sort((a, b) => a.tier - b.tier || doubt.has(b.key) - doubt.has(a.key) || (a.modified < b.modified ? -1 : a.modified > b.modified ? 1 : a.key < b.key ? -1 : 1))[0];
      if (!e) break;
      if (mail.room && !await mail.room(e.tier)) { full.add(e.tier); continue; }
      seen.add(e.key);
      const r = await one(e).catch((err) => { log(`mail: an email for ${e.id} not looked at: ${err.message}`); return null; });
      if (r === 'maybe') { doubt.add(e.key); unsure++; } else doubt.delete(e.key);
      if (r === 'full') full.add(e.tier);
      if (r === 'sent') { sent++; unsure = 0; if (pace) await new Promise((ok) => setTimeout(ok, pace)); }
    }
    return sent;
  }
  // One at a time on this machine; asked while it runs, it looks once more after.
  let running = null, again = false;
  function run() {
    if (!on) return Promise.resolve(0);
    if (running) { again = true; return running; }
    running = (async () => {
      let sent = 0;
      do { again = false; sent += await drain(); } while (again);
      return sent;
    })().finally(() => { running = null; });
    return running;
  }
  const kick = () => { run().catch((err) => log(`mail: the queue stopped: ${err.message}`)); };
  // For the admin page: how many wait, by kind, and by who goes first.
  async function view() {
    const list = on ? await entries() : [], waiting = {};
    for (const e of list) waiting[e.kind] = (waiting[e.kind] ?? 0) + 1;
    return { waiting, first: list.filter((e) => e.tier === 1).length, news: list.filter((e) => e.tier > 1).length };
  }
  let timer = null;
  return { on, kind, add, run, kick, view, kinds,
    start() { setTimeout(kick, 20000).unref?.(); timer = setInterval(kick, 5 * MIN); timer.unref?.(); },
    stop() { clearInterval(timer); } };
}

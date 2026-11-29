// When Cloud Saves end (the terms, from CM_CLOUD_GRACE_FROM, 29 December 2026): an account's cloud saves are kept two
// weeks after its Cloud Saves end (a membership that ends, a gift taken back), then deleted, unless it has Cloud Saves
// again by then. Each hour:
// - before the day, once: the notice of the rule to every account with cloud saves (cloudend/notice.json);
// - from the day: an account with cloud files and no Cloud Saves gets cloudend/<id>.json { seen, deleteAfter } and an
//   email with the day; one with Cloud Saves again loses its record (kept); at deleteAfter, still without Cloud Saves,
//   its cloud files go (cloud.mjs dropCloudFiles). Players who stopped paying before the day get their two weeks from it.
// A draw winner's prize keeps its own two weeks (draw.mjs, prizes/<id>.json deleteAfter).
import { cloudNoticeMail, cloudEndMail } from './drawmail.js';

const GRACE_DAYS = 14, DAY = 86400000;
const CODES = ['es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv'];
const tables = { en: {} };
const loaded = Promise.all(CODES.map(async (c) => { tables[c] = (await import(`./i18n-${c}.js`)).default ?? {}; }));
const fill = (text, vars) => (vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text);
const tOf = (lang) => (en, vars) => { const s = (tables[lang] ?? {})[en]; return fill(typeof s === 'string' && s ? s : en, vars); };
const tnOf = (lang) => (n, forms, vars = {}) => {
  const e = (tables[lang] ?? {})[forms.one];
  let cat = 'other';
  try { cat = new Intl.PluralRules(lang).select(n); } catch { /* other */ }
  const s = e && typeof e === 'object' ? (e[cat] ?? e.other) : (n === 1 ? forms.one : forms.other);
  return fill(s, { ...vars, n });
};
const locale = (lang) => (lang === 'en' || !tables[lang] ? 'en-GB' : lang);
const dayText = (t, lang) => new Date(t).toLocaleDateString(locale(lang), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// cloud: { planOfSub, accounts, dropCloudFiles }; from: 'YYYY-MM-DD' the rule starts; joinUrl: where to join again.
export function createCloudEnd({ s3, cloud, mail = null, log = () => {}, now = () => Date.now(), from = '2026-12-29', site = '', joinUrl = '' }) {
  const getJson = async (key) => { const b = await s3.getBuffer(key).catch(() => null); return b ? JSON.parse(b.toString()) : null; };
  const putJson = (key, v) => s3.put(key, Buffer.from(JSON.stringify(v)), { type: 'application/json' });
  const start = Date.parse(`${from}T00:00:00Z`);
  const langOf = async (sub) => { const e = await getJson(`draw/entries/${sub}.json`); return tables[e?.lang] ? e.lang : 'en'; };
  const filesOf = async (sub) => {
    const saves = (await s3.list(`saves/${sub}/`)).length, sets = (await s3.list(`sets/${sub}/`)).length;
    const tactics = (await s3.head(`tactics/${sub}.json`).catch(() => null)) ? 1 : 0;
    return { saves, any: saves + sets + tactics > 0 };
  };

  async function tick() {
    await loaded;
    const done = [];
    const accounts = await cloud.accounts();
    // Before the day, once: the notice of the rule.
    if (!(await getJson('cloudend/notice.json'))) {
      let sent = 0;
      for (const a of accounts) {
        if (!a.email || !(await filesOf(a.sub)).any) continue;
        const lang = await langOf(a.sub);
        await mail?.send({ to: a.email, ...cloudNoticeMail(tOf(lang), { from: dayText(start, lang), site }) });
        sent++;
      }
      await putJson('cloudend/notice.json', { at: new Date(now()).toISOString(), sent });
      log(`cloudend: the notice of the two weeks sent to ${sent} accounts with cloud saves`);
      done.push({ notice: sent });
    }
    if (now() < start) return done;
    for (const a of accounts) {
      const key = `cloudend/${a.sub}.json`;
      const rec = await getJson(key);
      const plan = await cloud.planOfSub(a.sub).catch(() => null);
      if (!plan) continue;
      if (plan.cloud) {                                   // Cloud Saves on (again): nothing to delete
        if (rec && !rec.deleted) { await s3.delete(key); log(`cloudend: ${a.sub} has Cloud Saves again: its cloud saves stay`); }
        continue;
      }
      if (rec?.deleted) continue;
      const prize = await getJson(`prizes/${a.sub}.json`);
      if (prize?.deleteAfter && !prize.kept) continue;    // the prize's own two weeks (draw.mjs)
      if (!rec) {
        // Seen once without Cloud Saves: noted, told only if still so an hour later (a failed read of a membership
        // must not tell a paying member their saves go).
        if ((await filesOf(a.sub)).any) await putJson(key, { seen: new Date(now()).toISOString() });
        continue;
      }
      if (!rec.deleteAfter) {
        if (now() - Date.parse(rec.seen) < 50 * 60000) continue;
        const f = await filesOf(a.sub);
        if (!f.any) { await s3.delete(key); continue; }
        const deleteAfter = new Date(now() + GRACE_DAYS * DAY).toISOString();
        await putJson(key, { ...rec, told: new Date(now()).toISOString(), deleteAfter });
        const lang = await langOf(a.sub);
        if (a.email) await mail?.send({ to: a.email, ...cloudEndMail(tOf(lang), tnOf(lang), { email: a.email, saves: f.saves, on: dayText(deleteAfter, lang), site, joinUrl: joinUrl || site }) });
        log(`cloudend: ${a.sub} has cloud saves and no Cloud Saves: they go on ${deleteAfter}`);
        done.push({ told: a.sub });
        continue;
      }
      if (now() >= Date.parse(rec.deleteAfter)) {
        const fresh = await cloud.planOfSub(a.sub).catch(() => null);      // once more, just before
        if (!fresh || fresh.cloud) continue;
        await cloud.dropCloudFiles(a.sub);
        await putJson(key, { ...rec, deleted: new Date(now()).toISOString() });
        log(`cloudend: ${a.sub}: two weeks without Cloud Saves: its cloud saves deleted`);
        done.push({ deleted: a.sub });
      }
    }
    return done;
  }

  let timer = null;
  return {
    tick,
    start() {
      const run = () => tick().catch((e) => log(`cloudend: the hourly check failed: ${e.message}`));
      setTimeout(run, 60000);
      timer = setInterval(run, 3600000);
    },
    stop() { clearInterval(timer); },
  };
}

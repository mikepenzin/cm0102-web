// Runs for C593 and the cases beside it. Copy into web/test of the branch (after node build-app.mjs --check), then: NODE_PATH=$(npm root -g) node test/<this file>
import { createRequire } from 'node:module';
import { startDemoSite } from './demo-site.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const site = await startDemoSite({ statsMode: 'optin', withLibrary: false });
const browser = await chromium.launch();
let turn = Promise.resolve(); const signIn = (sub) => (turn = turn.then(() => signIn1(sub)));
const signIn1 = async (sub) => { site.google.user = { sub, email: `p${sub}@example.com`, email_verified: true, name: 'P' };
  const s = await fetch(`${site.BASE}/auth/google/start`, { redirect: 'manual' }), at = await fetch(s.headers.get('location'), { redirect: 'manual' });
  const b = await fetch(at.headers.get('location'), { redirect: 'manual', headers: { cookie: s.headers.getSetCookie()[0].split(';')[0] } });
  return b.headers.getSetCookie().find((c) => c.startsWith('cm_session=')).split(';')[0].slice(11); };
let n = 500;
const srv = async (cookie, on) => { const h = { 'content-type': 'application/json', 'x-cm': '1', cookie: `cm_session=${cookie}` };
  if (on !== undefined) await fetch(`${site.BASE}/api/account/stats`, { method: 'POST', headers: h, body: JSON.stringify({ on }) });
  return (await (await fetch(`${site.BASE}/api/me`, { headers: h })).json()).user?.stats; };
async function player(local = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), cookie = await signIn(String(++n)), counted = [];
  await ctx.addCookies([{ name: 'cm_session', value: cookie, url: site.BASE }]);
  await ctx.addInitScript((kv) => { for (const [k, v] of Object.entries(kv)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, { 'cm0102-draw-seen': '1', 'cm0102-tour-seen': '1', 'cm0102-news-seen': '9999-12-31', ...local });
  ctx.on('request', (r) => { if (/\/api\/(stats\/(beat|end)|report)$/.test(new URL(r.url()).pathname)) counted.push(r.url().split('/').pop()); });
  const open = async (wait = 5000) => { const p = await ctx.newPage(); p.on('dialog', (d) => d.accept().catch(() => {})); await p.goto(site.BASE); await p.waitForFunction(() => document.getElementById('help-stats') && !document.getElementById('help-stats').hidden, null, { timeout: 30000 }); await p.waitForTimeout(wait); return p; };
  return { ctx, cookie, open, counted };
}
const st = (p) => p.evaluate(() => ({ no: localStorage.getItem('cm0102-stats-no'), choice: localStorage.getItem('cm0102-stats'), box: document.getElementById('help-stats-on').checked, card: !document.getElementById('consent')?.hidden }));
const toggle = (p, on) => p.evaluate((v) => { const i = document.getElementById('help-stats-on'); i.checked = v; i.onchange(); }, on);
const run = async (name, f) => { try { await f((...a) => console.log(name, ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)))); } catch (e) { console.log(name, 'ERROR', e.message.split('\n')[0]); } };
const ME = '**/api/me', ST = '**/api/account/stats';
await Promise.all([
  run('A1 no /api/me the whole visit, No thanks on the question:', async (say) => { const a = await player(); await srv(a.cookie, true); await a.ctx.route(ME, (r) => r.abort()); const p = await a.open(2000); say(await st(p)); await p.evaluate(() => document.getElementById('consent-no').click()); await p.waitForTimeout(500); say('after No', await st(p)); await p.close(); await a.ctx.unroute(ME); a.counted.length = 0; const q = await a.open(); say('next visit', await st(q), 'server', await srv(a.cookie), 'sent', a.counted); await a.ctx.close(); }),
  run('A2 closed before /api/me answers, box unticked:', async (say) => { const a = await player({ 'cm0102-stats': 'on' }); await srv(a.cookie, true); await a.ctx.route(ME, async (r) => { await new Promise((x) => setTimeout(x, 7000)); await r.continue().catch(() => {}); }); const p = await a.open(500); say(await st(p)); await toggle(p, false); await p.waitForTimeout(300); say('after No', await st(p)); await p.close(); await a.ctx.unroute(ME); a.counted.length = 0; const q = await a.open(); say('next visit', await st(q), 'server', await srv(a.cookie), 'sent', a.counted); await a.ctx.close(); }),
  run('C two accounts:', async (say) => { const a = await player(); await srv(a.cookie, true); const p = await a.open(2000); await a.ctx.route(ST, (r) => r.abort()); await toggle(p, false); await p.waitForTimeout(800); say('A after No', await st(p), 'server', await srv(a.cookie)); await p.close();
    const b = await signIn(String(++n)); await srv(b, true); await a.ctx.unroute(ST); await a.ctx.addCookies([{ name: 'cm_session', value: b, url: site.BASE }]); a.counted.length = 0; const q = await a.open(); say('B', await st(q), 'server B', await srv(b), 'server A', await srv(a.cookie), a.counted); await q.close();
    await a.ctx.addCookies([{ name: 'cm_session', value: a.cookie, url: site.BASE }]); a.counted.length = 0; const r = await a.open(); say('A again', await st(r), 'server A', await srv(a.cookie), a.counted); await a.ctx.close(); }),
  run('D No, Yes, No; then Yes, No, Yes; 1.5 s a request:', async (say) => { const a = await player(); await srv(a.cookie, true); const p = await a.open(2000); const asked = []; await a.ctx.route(ST, async (r) => { asked.push(r.request().postData()); await new Promise((x) => setTimeout(x, 1500)); await r.continue().catch(() => {}); });
    for (const v of [false, true, false]) { await toggle(p, v); await p.waitForTimeout(200); } await p.waitForTimeout(6000); say(await st(p), 'server', await srv(a.cookie), asked); asked.length = 0;
    for (const v of [true, false, true]) { await toggle(p, v); await p.waitForTimeout(200); } await p.waitForTimeout(6000); say(await st(p), 'server', await srv(a.cookie), asked); await a.ctx.close(); }),
  run('E two tabs, No unsent in one, Yes in the other:', async (say) => { const a = await player(); await srv(a.cookie, true); const p = await a.open(1500), q = await a.open(1500); await a.ctx.route(ST, (r) => r.abort()); await toggle(p, false); await p.waitForTimeout(800); say('second tab', await st(q)); await a.ctx.unroute(ST); await toggle(q, true); await q.waitForTimeout(1500); say('after the Yes: second', await st(q), 'first', await st(p), 'server', await srv(a.cookie)); await p.reload(); await p.waitForTimeout(4000); say('first, loaded again', await st(p), 'server', await srv(a.cookie)); await a.ctx.close(); }),
  run('F Sign out, the server hangs for the answer:', async (say) => { const a = await player(); await srv(a.cookie, true); const p = await a.open(2000); await a.ctx.route(ST, async (r) => { await new Promise((x) => setTimeout(x, 60000)); await r.abort().catch(() => {}); }); await toggle(p, false); await p.waitForTimeout(16000); say('No, 16 s later', await st(p)); await p.evaluate(() => document.getElementById('account-open').click()); await p.waitForTimeout(500); const t0 = Date.now(); await p.evaluate(() => document.getElementById('account-signout').click()); await p.waitForFunction(() => document.querySelector('#account-open span')?.textContent === 'Sign in', null, { timeout: 30000 }); say('signed out after', String(Date.now() - t0), 'ms', await st(p), 'server', await srv(a.cookie) ?? 'none'); await a.ctx.close(); }),
]);
await browser.close(); await site.close(); process.exit(0);

// G09: two independent server processes share one store (a fake S3 with conditional writes) behind one origin. Races
// on approvals, previews of the same target, backup restore against new files, the scheduled draw against a manual
// draw, and machines lost after claiming or after applying. No real mail: a sink in the store counts the messages.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { fakeS3 } from './fakes.mjs';
import { createS3 } from '../s3.mjs';
import { createDraw, drawMonthOf } from '../draw.mjs';
import { createStats, statsStore } from '../stats.mjs';
import { memberKey } from '../billing.mjs';
// Where the page after Allow or Deny goes on to: a page of ours, no redirect (admin-mcp.mjs goOn).
const onward = async (res) => {
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('location'), null);
  const html = (await res.text()).replace(/&#(\d+);/g, (x, n) => String.fromCharCode(n));
  const [, link] = /<a href="([^"]+)">Continue to Claude<\/a>/.exec(html);
  assert.ok(html.includes('<meta http-equiv="refresh" content="0;url=' + link + '">'));
  return link;
};

const write = 'admin:read admin:write';
async function cluster(t) {
  const bucket = await fakeS3();
  t.after(() => bucket.close());
  const s3 = createS3({ endpoint: bucket.endpoint, bucket: bucket.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const instances = new Map();
  let turn = 0;
  // One origin for all instances: the proxy sends each request to the instance named in x-to, else in turn.
  const proxy = http.createServer((req, res) => {
    const names = [...instances.keys()].filter((n) => instances.get(n).alive);
    const to = instances.get(req.headers['x-to'] ?? names[turn++ % names.length]);
    const out = http.request({ host: '127.0.0.1', port: to.port, path: req.url, method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    out.on('error', () => res.destroy());
    req.pipe(out);
  });
  await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
  t.after(() => proxy.close());
  const origin = 'http://127.0.0.1:' + proxy.address().port,
    resource = origin + '/mcp/admin';
  async function start(name, env = {}, endpoint = bucket.endpoint) {
    const proc = spawn(process.execPath, [new URL('./admin-mcp-instance.mjs', import.meta.url).pathname, endpoint, bucket.bucket, origin, name], {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const port = await new Promise((ok, no) => {
      proc.stdout.on('data', (d) => /PORT (\d+)/.test(d) && ok(Number(/PORT (\d+)/.exec(d)[1])));
      proc.on('exit', (c) => no(Error('instance ' + name + ' exited ' + c)));
    });
    const inst = { proc, port, alive: true };
    proc.on('exit', () => (inst.alive = false));
    instances.set(name, inst);
    t.after(() => proc.kill());
    return inst;
  }
  const post = (path, data, to, cookie = 'admin=1') =>
    fetch(origin + path, { method: 'POST', headers: { cookie, origin, 'x-to': to }, body: new URLSearchParams(data), redirect: 'manual' });
  async function login(scope = write) {
    const code_verifier = randomBytes(32).toString('base64url');
    const fields = { client_id: 'local', redirect_uri: 'http://localhost/cb', resource };
    const query = new URLSearchParams({
      ...fields, scope, response_type: 'code', state: 's', code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(code_verifier).digest('base64url'),
    });
    const html = await (await fetch(origin + '/oauth/authorize?' + query, { headers: { cookie: 'admin=1', 'x-to': 'a' } })).text();
    const ticket = html.match(/name="ticket" value="([^"]+)"/)?.[1];
    assert.ok(ticket, html);
    const code = new URL(await onward(await post('/oauth/authorize', { ticket, decision: 'allow' }, 'b'))).searchParams.get('code');
    return (await post('/oauth/token', { ...fields, code_verifier, code, grant_type: 'authorization_code' }, 'a', '')).json();
  }
  async function connect(token, to) {
    const c = new Client({ name: 'test', version: '1' });
    await c.connect(new StreamableHTTPClientTransport(new URL(resource), { requestInit: { headers: { authorization: 'Bearer ' + token, ...(to ? { 'x-to': to } : {}) } } }));
    t.after(() => c.close());
    const call = async (name, args = {}) => {
      const r = await c.callTool({ name, arguments: args });
      return r.isError ? { error: JSON.parse(r.content.at(-1).text).status } : JSON.parse(r.content.at(-1).text);
    };
    return { c, call };
  }
  // The approval page's ticket from one instance, its POST to another.
  async function ticket(p, to) {
    const html = await (await fetch(p.approval, { headers: { cookie: 'admin=1', 'x-to': to } })).text();
    return html.match(/name="ticket" value="([^"]+)"/)?.[1] ?? assert.fail(html);
  }
  const approve = (tk, to) => post('/mcp/admin/approve', { ticket: tk, decision: 'approve', confirm: 'CONFIRM' }, to).then((r) => r.status, () => 'lost');
  const json = async (k) => JSON.parse((await s3.getBuffer(k))?.toString() ?? 'null');
  const count = async (prefix) => (await s3.list(prefix)).length;
  return { s3, start, login, connect, ticket, approve, json, count, origin, endpoint: bucket.endpoint };
}

test('G09 two instances: one approval executes once, concurrent previews of one target, restore, draw, interruptions', async (t) => {
  const k = await cluster(t);
  await k.start('a');
  await k.start('b');
  const tok = await login(k);
  const { call } = await k.connect(tok.access_token);

  // 1. One preview, its approval raced on both instances: one 200, one 409, one write.
  const p1 = await call('gift', { id: 'g:21', level: 'legend' });
  assert.ok(p1.id, JSON.stringify(p1));
  const [ta, tb] = [await k.ticket(p1, 'a'), await k.ticket(p1, 'b')];
  assert.deepEqual((await Promise.all([k.approve(ta, 'a'), k.approve(tb, 'b')])).sort(), [200, 409]);
  assert.equal(await k.count('test/gives/'), 1);
  assert.equal((await call('operation', { id: p1.id })).status, 'completed');

  // 2. Two previews issued independently for the same target, approved at once on different instances: the second is
  // stale whichever wins, so exactly one change is made.
  const [q1, q2] = [await call('gift', { id: 'g:21', level: 'squad' }), await call('gift', { id: 'g:21', level: null })];
  const [u1, u2] = [await k.ticket(q1, 'a'), await k.ticket(q2, 'b')];
  assert.deepEqual((await Promise.all([k.approve(u1, 'a'), k.approve(u2, 'b')])).sort(), [200, 409]);
  assert.equal(await k.count('test/gives/'), 2);

  // 3. A backup restore never overwrites a file created after the preview, and two restores of it apply once.
  const at = '2026-12-01T00-00-00-000Z';
  await k.s3.put('accounts/21.json', Buffer.from('{}'));
  await k.s3.put(`backup/21/${at}/saves/21/a.sav`, Buffer.from('old a'));
  await k.s3.put(`backup/21/${at}/saves/21/b.sav`, Buffer.from('old b'));
  const r1 = await call('restore', { sub: '21', at }),
    r2 = await call('restore', { sub: '21', at });
  await k.s3.put('saves/21/a.sav', Buffer.from('new a'));
  const [v1, v2] = [await k.ticket(r1, 'a'), await k.ticket(r2, 'b')];
  assert.deepEqual((await Promise.all([k.approve(v1, 'a'), k.approve(v2, 'b')])).sort(), [200, 409]);
  assert.equal(String(await k.s3.getBuffer('saves/21/a.sav')), 'new a');
  assert.equal(String(await k.s3.getBuffer('saves/21/b.sav')), 'old b');
  const restored = [await call('operation', { id: r1.id }), await call('operation', { id: r2.id })].find((o) => o.status === 'completed');
  assert.deepEqual(restored.result, { restored: 1, skipped: 1 });
  assert.equal(await k.count(`backup/21/${at}/`), 1);

  // 4. The scheduled draw on one instance against an approved manual draw on the other: one record, one award, one email.
  const month = new Date(Date.parse(drawMonthOf(Date.now()) + '-01T00:00:00Z') - 86400000).toISOString().slice(0, 7);
  const seeder = createDraw({ s3: k.s3, cloud: { planOfSub: async () => ({ level: 'free' }) }, first: '2026-01' });
  await seeder.join({ sub: '21', email: 'p@example.org', name: 'Pat Player' }, { notItaly: true, adult: true, showName: true });
  const d = await call('draw_action', { action: 'draw', month });
  assert.ok(d.id, JSON.stringify(d));
  const w = await k.ticket(d, 'b');
  const [manual] = await Promise.all([k.approve(w, 'b'), fetch(k.origin + '/__test/tick', { headers: { 'x-to': 'a' } })]);
  assert.ok([200, 409, 500].includes(manual), String(manual));
  assert.equal(await k.count('draws/'), 1);
  assert.equal((await k.json(`draws/${month}.json`)).winner.sub, '21');
  assert.equal(await k.count('prizes/'), 1);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(await k.count('test/mail/'), 1);

  // 5. A machine lost after claiming, before the write: the receipt says executing, nothing was written, no replay.
  await k.start('c', { INJECT: 'crash-in-apply' });
  const before = await k.count('test/gives/');
  const lost = await call('gift', { id: 'g:21', level: 'legend' });
  const lt = await k.ticket(lost, 'a');
  assert.equal(await k.approve(lt, 'c'), 'lost');
  assert.equal((await call('operation', { id: lost.id })).status, 'executing');
  assert.equal(await k.approve(await k.ticket(lost, 'a').catch(() => lt), 'a'), 409);
  assert.equal(await k.count('test/gives/'), before);
  // The lost operation still holds its target for the preview lifetime: a new change of it waits, read first.
  const next = await call('gift', { id: 'g:21', level: 'squad' });
  assert.equal(await k.approve(await k.ticket(next, 'a'), 'b'), 409);

  // 6. A machine lost after the write, before the result: the receipt says executing; the record shows the change, and
  // the same approval cannot run again. Reconcile by reading the target.
  await k.start('d', { INJECT: 'crash-after-apply' });
  const after = await call('gift', { id: 'g:22', level: 'legend' });
  const at2 = await k.ticket(after, 'a');
  assert.ok([200, 'lost'].includes(await k.approve(at2, 'd')));
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(['executing', 'completed'].includes((await call('operation', { id: after.id })).status));
  assert.equal((await k.json('test/gift.json'))['22'], 'legend');
  assert.equal(await k.count('test/gives/'), before + 1);
  assert.equal(await k.approve(at2, 'a'), 409);
});
async function login(k) {
  return k.login(write);
}

// A gate between one instance and the store. hold(match) stops the next request that matches, before the store sees it
// (or, with after, once the store has answered but before the instance hears): hit resolves then, go() lets it pass.
async function storeGate(t, endpoint) {
  const to = new URL(endpoint),
    rules = [];
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const i = rules.findIndex((r) => r.match(req)),
      rule = i < 0 ? null : rules.splice(i, 1)[0];
    const wait = async () => {
      rule.arrived();
      await rule.gone;
    };
    if (rule && !rule.after) await wait();
    const out = http.request({ host: to.hostname, port: to.port, path: req.url, method: req.method, headers: req.headers }, async (r) => {
      const body = [];
      for await (const c of r) body.push(c);
      if (rule?.after) await wait();
      res.writeHead(r.statusCode, r.headers);
      res.end(Buffer.concat(body));
    });
    out.on('error', () => res.destroy());
    out.end(Buffer.concat(chunks));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const holds = [];
  t.after(() => {
    for (const h of holds) h.go();
    server.closeAllConnections();
    server.close();
  });
  function hold(match, { after = false } = {}) {
    const rule = { match, after };
    const hit = new Promise((r) => (rule.arrived = r));
    rule.gone = new Promise((r) => (rule.go = r));
    rules.push(rule);
    const h = {
      hit,
      go() {
        if (rules.includes(rule)) rules.splice(rules.indexOf(rule), 1);
        rule.go();
      },
    };
    holds.push(h);
    return h;
  }
  return { endpoint: 'http://127.0.0.1:' + server.address().port, hold };
}

// Two previews of one state. b's approval is stopped at its nth request to the store, a's runs to its end, b goes on;
// then n + 1, until b's approval ends before the stop. Wherever b stood, exactly one of the two may be made.
async function everyOrder(t, { seed, reset, first, second, check }) {
  const k = await cluster(t),
    gate = await storeGate(t, k.endpoint);
  await seed?.(k);
  await k.start('a', { REAL_CLOUD: '1' });
  await k.start('b', { REAL_CLOUD: '1' }, gate.endpoint);
  const { call } = (k.admin = await k.connect((await k.login()).access_token));
  const wrong = [];
  let n = 1;
  for (let held = true; held; n++) {
    assert.ok(n < 100, 'the approval ends');
    await reset(k);
    const [p1, p2] = [await call(...first), await call(...second)];
    assert.ok(p1.id && p2.id, JSON.stringify([p1, p2]));
    const [t1, t2] = [await k.ticket(p1, 'a'), await k.ticket(p2, 'b')];
    let seen = 0,
      at = '';
    const stop = gate.hold((req) => ++seen === n && ((at = req.method + ' ' + decodeURIComponent(req.url).slice(0, 90)), true));
    const b = k.approve(t2, 'b');
    held = await Promise.race([stop.hit.then(() => true), b.then(() => false)]);
    const a = await k.approve(t1, 'a');
    stop.go();
    const statuses = [a, await b];
    const bad = statuses.filter((s) => s === 200).length !== 1 ? 'both or neither' : await check(k, statuses[0] === 200 ? 'first' : 'second');
    if (bad) wrong.push(`${n} (${at}): ${statuses} ${bad}`);
  }
  assert.ok(n > 8, 'the approval was stopped at its requests: ' + n);
  assert.deepEqual(wrong, []);
}
const at = '2026-12-01T00-00-00-000Z';
test('two restores of one backup, the second stopped at each of its store requests while the first runs: one is made', (t) =>
  everyOrder(t, {
    async reset({ s3 }) {
      await s3.put('accounts/21.json', Buffer.from('{"sub":"21","email":"p@example.org"}'));
      await s3.put('saves/21/a.sav', Buffer.from('new a'));
      await s3.delete('saves/21/b.sav');
      for (const f of ['a', 'b']) await s3.put(`backup/21/${at}/saves/21/${f}.sav`, Buffer.from('old ' + f));
    },
    first: ['restore', { sub: '21', at }],
    second: ['restore', { sub: '21', at }],
    check: async ({ s3 }) =>
      String(await s3.getBuffer('saves/21/a.sav')) === 'new a' && String(await s3.getBuffer('saves/21/b.sav')) === 'old b' ? '' : 'files',
  }));
test('two gifts to one account, the second stopped at each of its store requests while the first runs: one is made', (t) =>
  everyOrder(t, {
    async reset({ s3 }) {
      await s3.put('accounts/21.json', Buffer.from('{"sub":"21","email":"p@example.org"}'));
      await s3.delete('grants/21.json');
    },
    first: ['gift', { id: 'g:21', level: 'legend' }],
    second: ['gift', { id: 'g:21', level: 'squad' }],
    check: async (k, won) => ((await k.json('grants/21.json'))?.level === (won === 'first' ? 'legend' : 'squad') ? '' : 'level'),
  }));
// Requests that differ for one target (review C417): the hold is the target's, not that of what is asked.
const hashes = ['one', 'two'].map((n) => memberKey(n + '@example.org').slice('members/'.length, -'.json'.length));
async function memberships({ s3 }) {
  await s3.put('accounts/21.json', Buffer.from('{"sub":"21","email":"p@example.org"}'));
  await s3.delete('grants/21.json');
  await s3.delete('links/21.json');
  for (const [i, n] of ['one', 'two'].entries())
    await s3.put(`members/${hashes[i]}.json`, Buffer.from(JSON.stringify({ email: n + '@example.org', on: true, level: 'Club Legend', until: '2099-01-01T00:00:00Z' })));
}
test('two memberships linked to one account, the second stopped at each of its store requests while the first runs: one is made', (t) =>
  everyOrder(t, {
    reset: memberships,
    first: ['link_member', { id: 'g:21', member: hashes[0] }],
    second: ['link_member', { id: 'g:21', member: hashes[1] }],
    check: async (k, won) => ((await k.json('links/21.json'))?.member === hashes[won === 'first' ? 0 : 1] ? '' : 'link'),
  }));
test('a gift and a link for one account, the second stopped at each of its store requests while the first runs: one is made', (t) =>
  everyOrder(t, {
    reset: memberships,
    first: ['gift', { id: 'g:21', level: 'squad' }],
    second: ['link_member', { id: 'g:21', member: hashes[1] }],
    check: async (k, won) =>
      Boolean(await k.json('grants/21.json')) === (won === 'first') && Boolean(await k.json('links/21.json')) === (won === 'second') ? '' : 'gift and link',
  }));
test('two lists of reports that share one, the second stopped at each of its store requests while the first runs: one is made', async (t) => {
  const first = ['set_states', { state: 'fixed' }],
    second = ['set_states', { state: 'nofix' }];
  let keys;
  await everyOrder(t, {
    async seed({ s3 }) {
      const stats = createStats({ store: statsStore(s3), log: () => {} });
      await stats.ready;
      keys = [];
      for (const n of [1, 2, 3]) keys.push((await stats.send({ message: 'm' + n }, { sub: '21' })).key);
      await stats.flush();
      await stats.stop();
      first[1].keys = keys.slice(0, 2);
      second[1].keys = keys.slice(1);
    },
    async reset({ s3 }) {
      for (const o of await s3.list('reports/')) if (!keys.includes(o.key)) await s3.delete(o.key);
    },
    first,
    second,
    check: async (k, won) => {
      const { call } = k.admin;
      const { items } = await call('investigate', {});
      const states = keys.map((key) => items.find((r) => r.key === key)?.state ?? 'open');
      return states.join() === (won === 'first' ? 'fixed,fixed,open' : 'open,nofix,nofix') ? '' : states.join();
    },
  });
});
test('two changes of the draw, the second stopped at each of its store requests while the first runs: one is made', (t) => {
  const month = drawMonthOf(Date.now());
  return everyOrder(t, {
    reset: ({ s3 }) => s3.put('draw/state.json', Buffer.from('{"paused":false,"skip":[]}')),
    first: ['draw_action', { action: 'pause' }],
    second: ['draw_action', { action: 'skip', month }],
    check: async (k, won) => {
      const st = await k.json('draw/state.json');
      return st.paused === (won === 'first') && st.skip.includes(month) === (won === 'second') ? '' : JSON.stringify(st);
    },
  });
});
test('an approval checks again with lists asked after its hold, not with an admin page read already on its way', async (t) => {
  const k = await cluster(t),
    gate = await storeGate(t, k.endpoint);
  await k.start('a', { REAL_CLOUD: '1' });
  await k.start('b', { REAL_CLOUD: '1' }, gate.endpoint);
  await k.s3.put('accounts/21.json', Buffer.from('{"sub":"21","email":"p@example.org"}'));
  const { call } = await k.connect((await k.login()).access_token);
  const [p1, p2] = [await call('gift', { id: 'g:21', level: 'legend' }), await call('gift', { id: 'g:21', level: 'squad' })];
  const [t1, t2] = [await k.ticket(p1, 'a'), await k.ticket(p2, 'b')];
  // b has compared the state and stands before its hold; then its admin page asks for the gifts, and the answer (none)
  // is slow to arrive; a gives; b goes on while that old answer is still on its way.
  const before = gate.hold((req) => req.url.includes('/target/'));
  const b = k.approve(t2, 'b');
  await before.hit;
  const old = gate.hold((req) => /prefix=grants/.test(req.url), { after: true });
  const page = fetch(k.origin + '/api/admin/stats', { headers: { cookie: 'admin=1', 'x-to': 'b' } }).then((r) => r.status, () => 'lost');
  await old.hit;
  assert.equal(await k.approve(t1, 'a'), 200);
  before.go();
  await new Promise((r) => setTimeout(r, 300));
  old.go();
  assert.equal(await b, 409);
  assert.equal(await page, 200);
  assert.equal((await k.json('grants/21.json')).level, 'legend');
});

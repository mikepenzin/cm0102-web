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
  async function start(name, env = {}) {
    const proc = spawn(process.execPath, [new URL('./admin-mcp-instance.mjs', import.meta.url).pathname, bucket.endpoint, bucket.bucket, origin, name], {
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
    const code = new URL((await post('/oauth/authorize', { ticket, decision: 'allow' }, 'b')).headers.get('location')).searchParams.get('code');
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
  return { s3, start, login, connect, ticket, approve, json, count, origin };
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

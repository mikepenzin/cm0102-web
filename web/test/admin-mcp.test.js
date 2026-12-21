import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomBytes, createHash } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createAdminMcp } from '../admin-mcp.mjs';

export async function fixture(t, extra = {}) {
  const db = new Map(),
    store = {
      getBuffer: async (k) => db.get(k),
      put: async (k, b, o) => {
        if (o?.ifAbsent && db.has(k)) return null;
        db.set(k, b);
        return 'ok';
      },
    };
  const user = { sub: '11', email: 'admin@example.org' },
    admins = new Set([user.email]);
  let time = Date.now(),
    account = user,
    handler;
  const server = http.createServer((req, res) => handler(req, res, new URL(req.url, origin)));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port,
    resource = origin + '/mcp/admin';
  const opts = {
    origin,
    store,
    admins,
    cloud: { userOf: (r) => (r.headers.cookie === 'admin' ? user : null), adminIdentity: async () => account },
    now: () => time,
    clients: { local: ['http://localhost/cb'] },
    log: () => {},
    ...extra,
  };
  handler = extra.build ? await extra.build(opts) : createAdminMcp(opts);
  const post = (path, data, cookie = '') =>
    fetch(origin + path, {
      method: 'POST',
      headers: { cookie, origin },
      body: new URLSearchParams(data),
      redirect: 'manual',
    });
  async function authorize(scope = 'admin:read') {
    const code_verifier = randomBytes(32).toString('base64url');
    const fields = { client_id: 'local', redirect_uri: 'http://localhost/cb', resource };
    const query = new URLSearchParams({
      ...fields,
      scope,
      response_type: 'code',
      state: 'abc',
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(code_verifier).digest('base64url'),
    });
    const html = await (await fetch(origin + '/oauth/authorize?' + query, { headers: { cookie: 'admin' } })).text();
    const ticket = html.match(/name="ticket" value="([^"]+)"/)?.[1];
    assert.ok(ticket, html);
    const consent = await post('/oauth/authorize', { ticket, decision: 'allow' }, 'admin');
    const code = new URL(consent.headers.get('location')).searchParams.get('code');
    return { ...fields, code_verifier, code, grant_type: 'authorization_code' };
  }
  const exchange = (data) => post('/oauth/token', data);
  const login = async (scope) => (await exchange(await authorize(scope))).json();
  async function connect(token) {
    const c = new Client({ name: 'test', version: '1' });
    await c.connect(
      new StreamableHTTPClientTransport(new URL(resource), {
        requestInit: { headers: { authorization: 'Bearer ' + token } },
      }),
    );
    t.after(() => c.close());
    return c;
  }
  return {
    resource,
    post,
    authorize,
    login,
    exchange,
    connect,
    admins,
    user,
    opts,
    advance: (n) => (time += n),
    remove: () => (account = null),
    restart: () => (handler = createAdminMcp(opts)),
  };
}

test('OAuth PKCE, credential isolation, role and account removal, refresh rotation and revoke', async (t) => {
  const f = await fixture(t);
  const a = await f.authorize();
  for (const change of [
    { code_verifier: 'x'.repeat(43) },
    { resource: 'https://other/mcp/admin' },
    { client_id: 'bad' },
  ])
    assert.equal((await f.exchange({ ...a, ...change })).status, 400);
  const tok = await (await f.exchange(a)).json();
  assert.equal((await f.exchange(a)).status, 400);
  const check = async (token) =>
    (await fetch(f.resource, { headers: { authorization: 'Bearer ' + token, cookie: 'admin' } })).status;
  for (const token of ['', 'legacy', 'support', tok.refresh_token]) assert.equal(await check(token), 401);
  const client = await f.connect(tok.access_token);
  assert.deepEqual((await client.listTools()).tools.map((x) => x.name).includes('online'), true);
  f.admins.clear();
  assert.equal(await check(tok.access_token), 401);
  f.admins.add(f.user.email);
  f.advance(601000);
  assert.equal(await check(tok.access_token), 401);
  const refresh = {
    grant_type: 'refresh_token',
    client_id: 'local',
    resource: f.resource,
    refresh_token: tok.refresh_token,
  };
  const next = await (await f.exchange(refresh)).json();
  assert.equal((await f.exchange(refresh)).status, 400);
  assert.equal(await check(next.access_token), 405);
  await f.post('/oauth/revoke', { client_id: 'local', token: next.refresh_token });
  assert.equal(await check(next.access_token), 401);
  const more = await f.login();
  f.remove();
  assert.equal(await check(more.access_token), 401);
});
test('SDK call and staging, cookie alone, ordinary player and wrong Origin', async (t) => {
  const f = await fixture(t, { onlineRunning: async () => ({ status: 200, body: { running: 4 } }) });
  const { SERVER_FILES, PAGE_FILES } = await import('../server.mjs');
  assert.ok(SERVER_FILES.includes('admin-mcp.mjs') && !PAGE_FILES.includes('admin-mcp.mjs'));
  const tok = await f.login();
  const client = await f.connect(tok.access_token);
  assert.equal(JSON.parse((await client.callTool({ name: 'online', arguments: {} })).content[0].text).running, 4);
  assert.equal((await fetch(f.resource, { headers: { cookie: 'admin' } })).status, 401);
  assert.equal((await fetch(f.resource, { headers: { origin: 'https://bad' } })).status, 403);
  f.admins.clear();
  assert.equal((await f.post('/oauth/authorize', {}, 'admin')).status, 403);
});
async function tools(t, api, scope, opts = {}) {
  const f = await fixture(t, { api: () => api, ...opts }),
    tok = await f.login(scope),
    client = await f.connect(tok.access_token);
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    assert.ok(!r.isError, r.content[0].text);
    return JSON.parse(r.content[0].text);
  };
  return { ...f, call, client, tok };
}
const seed = {
  at: '2026-01-15T00:00:00Z',
  accountsOn: true,
  totals: { people: 2, hours: 4, allowed30: 3, declined30: 1 },
  people: [
    { id: 'g:11', kind: 'account', plan: { level: 'legend' }, email: 'alice@example.org' },
    { id: 'a:1', account: 'g:11' },
  ],
  days: [{ day: '2026-01-15', active: 7, seconds: 3600, new: 1, reports: 2 }],
  reports: [{ id: 'g:11', at: '2026-01-15T00:00:00Z', key: 'k', message: 'oops', sent: true }],
  insights: {
    periods: {
      7: { features: [], funnel: [{ people: 4 }, { people: 1 }], devices: { cls: [{ name: 'Phone', people: 2 }] } },
    },
    cohorts: [{ w1: 0.5, w1n: 4 }, { w1: null }],
  },
};
test('overview and insights: UTC zero fill, levels, attention, comparison, funnel, devices and cohorts', async (t) => {
  const { call } = await tools(t, async (path) => (path === 'library' ? { entries: [{}] } : seed));
  for (const days of [7, 30, 90]) {
    const d = await call('overview', { days });
    assert.equal(d.daily.length, days);
    assert.equal(d.current.hours, 1);
    assert.equal(d.previous, null);
    assert.equal(d.members, 1);
    assert.equal(d.consent, 0.75);
    assert.equal(d.attention.missingCards, 1);
  }
  const i = await call('insights', { days: 7 });
  assert.equal(i.biggestDrop.share, 0.75);
  assert.equal(i.mobileShare, 1);
  assert.equal(i.firstWeek, 0.5);
});
test('people, members, backups: filters, linked identities, paging and entitlement', async (t) => {
  const { call } = await tools(t, async (p) =>
    p === 'stats' ? seed : p === 'members' ? { members: [{ email: 'alice@example.org' }] } : { backups: [p] },
  );
  const r = await call('people', { kind: 'legend', search: 'alice', sort: 'plan' });
  assert.equal(r.items[0].linked[0].id, 'a:1');
  assert.equal(r.total, 1);
  assert.equal((await call('people', { showLinked: true, offset: 1 })).items.length, 1);
  assert.equal((await call('members')).items[0].signedIn.id, 'g:11');
  assert.deepEqual((await call('backups', { sub: '11' })).backups, ['backups?sub=11']);
});
const reportKey = 'reports/2026-01-15/123-a.json';
const full = {
  ...seed.reports[0],
  key: reportKey,
  log: ['join failed', 'Authorization: Bearer private'],
  save: { done: true, key: 'private' },
  game: '1',
};
test('investigate, report, attachment: evidence, redaction and one-time transfer', async (t) => {
  const f = await tools(t, async (p) => (p === 'stats' ? seed : p === 'errors' ? { reports: [full] } : full));
  const r = await f.call('investigate', { person: 'a:1', search: 'join', from: '2026-01-14T00:00:00Z' });
  assert.equal(r.items[0].key, reportKey);
  assert.equal(r.groups[0].count, 1);
  const d = await f.call('report', { key: reportKey });
  assert.ok(!JSON.stringify(d).includes('private'));
  assert.equal(d.log[0], 'join failed');
  const a = await f.call('attachment', { key: reportKey, kind: 'submitted' });
  const url = new URL(a.url),
    headers = { authorization: 'Bearer ' + f.tok.access_token };
  f.opts.store.get = async () => (await import('node:stream')).Readable.from([Buffer.from('save')]);
  assert.equal((await fetch(url)).status, 401);
  assert.equal(await (await fetch(url, { headers })).text(), 'save');
  assert.equal((await fetch(url, { headers })).status, 409);
});
test('databases, backgrounds, early and draw: preserve metadata and restrictions', async (t) => {
  const { call } = await tools(
    t,
    async (p) =>
      ({
        library: { entries: [{ early: '2027-01-01' }] },
        backgrounds: { sets: [{ pictures: [1] }] },
        early: { features: [{ legends: true }], today: '2026-12-01' },
        draw: { entries: [{ sub: '11' }], draws: [], newAccounts: { dec: 2 } },
      })[p],
    undefined,
    {
      cloud: {
        userOf: () => ({ sub: '11', email: 'admin@example.org' }),
        adminIdentity: async () => ({ email: 'admin@example.org' }),
        planOfSub: async () => ({ admin: true }),
      },
    },
  );
  assert.equal((await call('databases')).entries.length, 1);
  assert.equal((await call('backgrounds')).sets[0].pictures[0], 1);
  const early = await call('early');
  assert.ok(early.features[0].legends);
  assert.equal(early.databases.length, 1);
  const d = await call('draw');
  assert.equal(d.entries[0].eligible, false);
  assert.equal(d.newAccounts.dec, 2);
});
const write = 'admin:read admin:write';
async function confirm(f, p, decision = 'approve') {
  const url = new URL(p.approval);
  const html = await (await fetch(url, { headers: { cookie: 'admin' } })).text();
  const ticket = html.match(/name="ticket" value="([^"]+)"/)?.[1];
  if (!ticket) throw Error(html);
  return () => f.post('/mcp/admin/approve', { ticket, decision, confirm: 'CONFIRM' }, 'admin');
}
test('gift: write scope, browser approval, cancellation, stale preview, expiry, concurrent claims and removal', async (t) => {
  let writes = 0,
    level = 'free';
  const api = async (path, m) => (m === 'POST' ? { n: ++writes } : { people: [{ id: 'g:11', plan: { level } }] });
  const read = await tools(t, api);
  assert.ok(!(await read.client.listTools()).tools.some((t) => t.name === 'gift'));
  assert.ok((await read.client.callTool({ name: 'gift', arguments: { id: 'g:11', level: 'legend' } })).isError);
  const f = await tools(t, api, write);
  const preview = () => f.call('gift', { id: 'g:11', level: 'legend' });
  const p = await preview();
  assert.equal(writes, 0);
  const go = await confirm(f, p),
    again = await confirm(f, p);
  f.restart();
  const replies = await Promise.all([go(), again()]);
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 409]);
  assert.equal(writes, 1);
  assert.equal((await f.call('operation', { id: p.id })).status, 'completed');
  const cancel = await confirm(f, await preview(), 'cancel');
  await cancel();
  const stale = await confirm(f, await preview());
  level = 'squad';
  assert.equal((await stale()).status, 409);
  const expired = await confirm(f, await preview());
  f.advance(301000);
  assert.equal((await expired()).status, 400);
  const revoked = await confirm(f, await preview());
  f.admins.clear();
  assert.equal((await revoked()).status, 403);
  assert.equal(writes, 1);
});
async function apply(f, name, args) {
  const p = await f.call(name, args),
    go = await confirm(f, p);
  assert.equal((await go()).status, 200);
  return (await f.call('operation', { id: p.id })).result;
}
test('link_member, restore, set_states and answer freeze the chosen targets', async (t) => {
  const member = 'f'.repeat(64),
    at = '2026-01-10T00-00-00-000Z';
  const f = await tools(
    t,
    async (p, m, a) =>
      m
        ? { p, a }
        : p === 'members'
          ? { members: [{ key: member }] }
          : p === 'errors'
            ? { reports: [full] }
            : p === 'stats'
              ? seed
              : { backups: [{ at }] },
    write,
  );
  assert.equal((await apply(f, 'restore', { sub: '11', at })).p, 'backups');
  for (const v of [member, null]) assert.equal((await apply(f, 'link_member', { id: 'g:11', member: v })).a.member, v);
  for (const state of ['open', 'fixed', 'nofix', 'notneeded', 'feature', 'claude'])
    assert.deepEqual((await apply(f, 'set_states', { keys: [reportKey, reportKey], state })).a.keys, [reportKey]);
  for (const text of ['first', 'edit', ''])
    assert.equal((await apply(f, 'answer', { key: reportKey, text })).a.text, text);
});
test('a concurrent cloud file is never overwritten or removed from backup', async () => {
  const { createCloud } = await import('../cloud.mjs');
  let attempted = false;
  const cloud = createCloud({
    clientId: 'x',
    clientSecret: 'x',
    sessionSecret: 's'.repeat(40),
    log: () => {},
    s3: {
      head: async () => ({ metadata: {} }),
      list: async (p) => [{ key: p + 'saves/11/a' }],
      getBuffer: async () => Buffer.from('old'),
      put: async (k, b, o) => {
        attempted = true;
        assert.ok(o.ifAbsent);
        return null;
      },
      delete: () => assert.fail(),
    },
  });
  const r = await cloud.restoreBackup('11', '2026-01-10T00-00-00-000Z');
  assert.equal(r.skipped, 1);
  assert.ok(attempted);
});
test('upload, database, background, opening: validate bytes, thumbnails and permanent features', async (t) => {
  const id = 'a'.repeat(16),
    calls = [];
  const f = await tools(
    t,
    async (p, m, b) => {
      if (m) {
        calls.push([p, m]);
        return { id, ok: true };
      }
      return p === 'early'
        ? { features: [{ key: 'preview', legends: true }, { key: 'x' }] }
        : p === 'library'
          ? { entries: [{ id, season: 2001, name: 'Test' }] }
          : { sets: [{ id, pictures: [{ id }] }] };
    },
    write,
  );
  const upload = async (kind, bytes, want = 201) => {
    const slot = await f.call('upload', { kind, size: bytes.length });
    const r = await fetch(slot.url, {
      method: 'PUT',
      body: bytes,
      headers: { authorization: 'Bearer ' + f.tok.access_token },
    });
    assert.equal(r.status, want);
    return slot.id;
  };
  await upload('zip', Buffer.from('bad'), 422);
  await upload('picture', Buffer.from('bad'), 422);
  const { writeZip } = await import('../zip.js'),
    { fakeDataSet } = await import('./fakes.mjs');
  const zip = await writeZip(Object.entries(fakeDataSet()).map(([name, data]) => ({ name: 'Test/' + name, data })));
  await apply(f, 'database', {
    action: 'add',
    name: 'Demo',
    season: 2001,
    upload: await upload('zip', zip),
    early: null,
  });
  assert.ok(calls.some(([p]) => p.endsWith('/done')));
  const img = (await import('@napi-rs/canvas')).createCanvas(40, 30).toBuffer('image/jpeg');
  await apply(f, 'background', {
    action: 'upload',
    id,
    uploads: [await upload('picture', img), await upload('picture', img)],
  });
  assert.equal(calls.filter(([p]) => p.endsWith('/thumb')).length, 2);
  for (const a of [
    { action: 'create', name: 'Test' },
    { action: 'rename', id, name: 'Test' },
    { action: 'publish', id },
    { action: 'unpublish', id },
    { action: 'remove_picture', id, picture: id },
    { action: 'delete', id },
  ])
    await apply(f, 'background', a);
  for (const a of [{ action: 'edit', id, note: 'note' }, { action: 'cards' }, { action: 'remove', id }])
    await apply(f, 'database', a);
  await apply(f, 'opening', { kind: 'feature', key: 'x', day: null });
  await apply(f, 'opening', { kind: 'database', key: id, day: '2027-01-01' });
  assert.ok(
    (await f.client.callTool({ name: 'opening', arguments: { kind: 'feature', key: 'preview', day: null } })).isError,
  );
});
test('draw_action: pause, resume, skip, unskip, pending last month and no duplicate award', async (t) => {
  let awards = 0;
  const d = { month: '2026-12', first: '2026-01', entries: [], skip: [], draws: [], paused: false };
  const f = await tools(
    t,
    async (p, m, a) => {
      if (!m) return d;
      if (a.action === 'skip') d.skip = [a.month];
      if (a.action === 'unskip') d.skip = [];
      if (a.action === 'draw') {
        awards++;
        d.draws.push({ month: a.month });
      }
      return { action: a.action };
    },
    write,
  );
  for (const action of ['pause', 'resume', 'skip', 'unskip'])
    assert.equal(
      (await apply(f, 'draw_action', { action, ...(action.includes('skip') ? { month: d.month } : {}) })).action,
      action,
    );
  const args = { action: 'draw', month: '2026-11' };
  await apply(f, 'draw_action', args);
  for (const month of ['2026-11', '2026-12', '2026-10'])
    assert.ok((await f.client.callTool({ name: 'draw_action', arguments: { ...args, month } })).isError);
  assert.equal(awards, 1);
});
test('six operator skills describe registered tools and approval boundaries', async (t) => {
  const { readFileSync } = await import('node:fs');
  const f = await tools(t, async () => ({}), write);
  const names = new Set((await f.client.listTools()).tools.map((t) => t.name));
  for (const area of ['stats', 'investigate', 'reports', 'accounts', 'content', 'draw']) {
    const md = readFileSync(new URL('../../skills/cm0102-admin-' + area + '/SKILL.md', import.meta.url), 'utf8');
    for (const k of ['description:', 'Example', 'Evidence', 'Confirmation', 'Output']) assert.ok(md.includes(k));
    for (const tool of md.matchAll(/\x60([a-z_]+)\x60/g)) {
      assert.ok(names.has(tool[1]), tool[1]);
    }
  }
  const guide = readFileSync(new URL('../../docs/admin-mcp.md', import.meta.url), 'utf8');
  for (const name of names) assert.ok(guide.includes('`' + name + '`'), name);
});
test('production createApp with panel handlers, membership, real statistics and shared-store issuer isolation', async (t) => {
  const { createApp } = await import('../server.mjs'),
    { createStats } = await import('../stats.mjs');
  const stats = createStats(),
    user = { sub: '11', email: 'admin@example.org' };
  let gift = null;
  const f = await fixture(t, {
    build: async (opts) => {
      Object.assign(opts.cloud, {
        accounts: async () => [user],
        planOfSub: async () => ({ level: gift ?? 'free' }),
        give: async (sub, level) => {
          assert.equal(sub, '11');
          gift = level;
          return { level };
        },
      });
      const server = createApp({
        adminMcp: { clients: opts.clients, store: opts.store },
        admins: [user.email],
        cloud: opts.cloud,
        gameDir: '/tmp',
        buildDir: '/tmp',
        publicUrl: opts.origin,
        stats,
        log: () => {},
      });
      return (req, res) => server.emit('request', req, res);
    },
  });
  const tok = await f.login(write),
    c = await f.connect(tok.access_token);
  const other = await fixture(t, { store: f.opts.store });
  assert.equal((await fetch(other.resource, { headers: { authorization: 'Bearer ' + tok.access_token } })).status, 401);
  for (const name of ['people', 'overview', 'insights', 'investigate', 'members']) {
    const r = await c.callTool({ name, arguments: {} });
    assert.ok(!r.isError, name + ': ' + r.content[0].text);
  }
  const p = JSON.parse((await c.callTool({ name: 'gift', arguments: { id: 'g:11', level: 'squad' } })).content[0].text);
  const go = await confirm(f, p);
  assert.equal((await go()).status, 200);
  assert.equal(gift, 'squad');
});
test('panel thumbnails, WebP and default early date', async (t) => {
  const id = 'b'.repeat(16);
  const f = await tools(
    t,
    async (p) => (p === 'library' ? { entries: [{ id, card: true }] } : { sets: [{ id, pictures: [{ id }] }] }),
    write,
  );
  const d = await f.call('databases');
  assert.match(d.defaultEarly, /^20/);
  f.opts.store.getBuffer = async function (original, k) {
    return k.startsWith('backgrounds/') || k.startsWith('library/') ? Buffer.from('image') : original(k);
  }.bind(null, f.opts.store.getBuffer);
  for (const args of [{ id }, { id, picture: id }]) {
    const r = await f.client.callTool({ name: 'panel_image', arguments: args });
    assert.equal(r.content[0].type, 'image');
  }
  const { inspect } = await import('../admin-content.mjs');
  const c = (await import('@napi-rs/canvas')).createCanvas(16, 10);
  assert.equal((await inspect('picture', await c.encode('webp', 80))).w, 16);
});
test('opening and bulk safety, draw rules, transfer ownership and automatic saves', async (t) => {
  const f = await tools(
    t,
    async (p) =>
      p === 'draw'
        ? { entries: [], draws: [], newAccounts: {}, month: '2026-12' }
        : p === 'library'
          ? { entries: [] }
          : p === 'errors'
            ? { reports: [full] }
            : { ...full, sent: false },
    write,
  );
  assert.equal((await f.call('draw')).rules, '/draw-rules');
  const a = await f.call('attachment', { key: reportKey, kind: 'automatic' });
  const wrong = await f.login();
  assert.equal((await fetch(a.url, { headers: { authorization: 'Bearer ' + wrong.access_token } })).status, 403);
  f.opts.cloud.reportSave = async (sub) => {
    assert.equal(sub, '11');
    return { r: (await import('node:stream')).Readable.from([Buffer.from('cloud')]) };
  };
  assert.equal(
    await (await fetch(a.url, { headers: { authorization: 'Bearer ' + f.tok.access_token } })).text(),
    'cloud',
  );
  for (const [name, args] of [
    ['database', { action: 'cards', name: 'misleading' }],
    ['background', { action: 'create', name: 'Demo', picture: 'a'.repeat(16) }],
    ['set_states', { state: 'closed', keys: [reportKey] }],
    ['set_states', { state: 'fixed', keys: Array(101).fill(reportKey) }],
    ['attachment', { key: reportKey, kind: 'submitted' }],
    ['answer', { key: '../private', text: 'x' }],
  ]) {
    assert.ok((await f.client.callTool({ name, arguments: args })).isError, name);
  }
});
test('OAuth discovery and rate bounds, invalid redirects, consent denial and resource mismatch', async (t) => {
  const f = await fixture(t);
  const res = await fetch(f.resource),
    origin = new URL(f.resource).origin;
  assert.equal(res.status, 401);
  const metadata = await (await fetch(res.headers.get('www-authenticate').split('"')[1])).json();
  assert.equal(metadata.resource, f.resource);
  const discovery = await (await fetch(origin + '/.well-known/oauth-authorization-server')).json();
  assert.deepEqual(discovery.code_challenge_methods_supported, ['S256']);
  const p = new URLSearchParams({
    client_id: 'local',
    redirect_uri: 'https://invalid.invalid/',
    resource: f.resource,
    response_type: 'code',
    code_challenge_method: 'S256',
    code_challenge: 'z'.repeat(43),
  });
  for (const change of [
    {},
    { redirect_uri: 'http://localhost/cb', scope: 'admin' },
    { resource: 'https://elsewhere', redirect_uri: 'http://localhost/cb' },
  ]) {
    const r = await fetch(origin + '/oauth/authorize?' + new URLSearchParams({ ...Object.fromEntries(p), ...change }), {
      headers: { cookie: 'admin' },
    });
    assert.equal(r.status, 400);
  }
  for (let i = 0; i < 301; i++) await fetch(f.resource);
  assert.equal((await fetch(f.resource)).status, 429);
});
test('fresh report approvals bypass ten-second list caches and fail closed on storage errors', async () => {
  const { createStats } = await import('../stats.mjs');
  const rows = new Map();
  let down = false;
  const stats = createStats({
    store: {
      get: async (k) => {
        if (down) throw Error('offline');
        return rows.get(k) ?? null;
      },
      put: async (k, b) => rows.set(k, b),
    },
  });
  await stats.ready;
  stats.data.reports = [{ key: reportKey, id: 'g:11' }];
  await stats.errorsList();
  rows.set('reports/states.json', Buffer.from(JSON.stringify({ [reportKey]: { state: 'fixed' } })));
  rows.set('reports/answers.json', Buffer.from(JSON.stringify({ 'g:11': [{ key: reportKey, text: 'changed' }] })));
  const [fresh] = await stats.errorsList({ fresh: true });
  assert.equal(fresh.state, 'fixed');
  assert.equal(fresh.answer.text, 'changed');
  down = true;
  await assert.rejects(stats.errorsList({ fresh: true }));
});
test('credentials cannot be redeemed with extra scope, removed registration or a different approver', async (t) => {
  const f = await fixture(t, { api: () => async () => seed });
  const a = await f.authorize();
  assert.equal((await f.exchange({ ...a, scope: write })).status, 400);
  const tok = await f.login(write),
    client = await f.connect(tok.access_token);
  const p = JSON.parse(
    (await client.callTool({ name: 'gift', arguments: { id: 'g:11', level: 'legend' } })).content[0].text,
  );
  const go = await confirm(f, p);
  const original = f.opts.cloud.userOf;
  f.opts.cloud.userOf = () => ({ ...f.user, sub: '77' });
  assert.equal((await go()).status, 403);
  f.opts.cloud.userOf = original;
  delete f.opts.clients.local;
  assert.equal((await fetch(f.resource, { headers: { authorization: 'Bearer ' + tok.access_token } })).status, 401);
});
test('panel parity: registry and coverage rows agree with admin tabs, handlers and scopes', async (t) => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../admin.html', import.meta.url), 'utf8');
  const md = readFileSync(new URL('../../docs/admin-mcp-coverage.md', import.meta.url), 'utf8');
  const tests = readFileSync(new URL(import.meta.url), 'utf8');
  const f = await tools(t, async () => seed, write),
    ro = await tools(t, async () => seed);
  const names = async (x) => new Set((await x.client.listTools()).tools.map((t) => t.name));
  const all = await names(f),
    read = await names(ro);
  const rows = md
    .split('\n')
    .filter((s) => s.startsWith('|C') && /^\|C\d+\|/.test(s))
    .map((s) => s.split('|').slice(1, -1));
  const tabs = src
    .match(/const TABS = \[([^\]]+)\]/)[1]
    .replaceAll("'", '')
    .split(', ');
  assert.deepEqual(new Set(rows.map((r) => r[1].toLowerCase())), new Set(tabs));
  assert.equal(rows.length, new Set(rows.map((r) => r[0])).size);
  for (const [id, tab, symbol, behavior, path, name, scope, check] of rows) {
    assert.ok(src.includes(symbol), id + ' ' + symbol);
    assert.ok(all.has(name), name);
    assert.equal(read.has(name), scope === 'admin:read', name);
    assert.ok(tests.includes("test('" + check), check);
  }
  assert.deepEqual(new Set(rows.map((r) => r[5])), all);
  assert.equal(all.size, 25);
  assert.equal(read.size, 14);
});
test('panel calculations: counters, daily changes, paging, grouping, channel filters and exports', async (t) => {
  const totals = {
    ...seed.totals,
    accounts: 1,
    anonymous: 1,
    activeToday: 2,
    active7: 2,
    active30: 2,
    saves: 2,
    savesBytes: 500,
    sets: 1,
    setsBytes: 50,
    older: 1,
    olderBytes: 10,
    moved: 1,
    movedSaves: 1,
  };
  const item = {
    ...full,
    state: 'open',
    browser: 'Chrome',
    engine: 'jspi',
    channel: 'preview',
    answer: { seen: true, text: 'ok' },
  };
  const data = {
    ...seed,
    totals,
    crashes: { count: 4 },
    languages: [{ lang: 'en', people: 2 }],
    days: [{ ...seed.days[0], day: '2026-01-02', active: 1 }, ...seed.days],
  };
  const f = await tools(t, async (p) =>
    p === 'errors'
      ? { reports: [item, { ...item, id: 'a:1', channel: 'live' }] }
      : p.startsWith('report?')
        ? item
        : p === 'library'
          ? { entries: [] }
          : data,
  );
  const v = await f.call('overview', { days: 7 });
  assert.deepEqual(v.totals, totals);
  assert.equal(v.hoursPerPerson, 2);
  assert.equal(v.languages[0].people, 2);
  assert.equal(v.changes.active, 6);
  assert.equal(v.current.new, 1);
  assert.equal(v.current.reports, 2);
  const r = await f.call('investigate', {
    browser: 'chrome',
    engine: 'jspi',
    game: '1',
    sent: true,
    state: 'open',
    person: 'g:11',
    from: item.at,
    to: '2026-01-16T00:00:00Z',
  });
  assert.equal(r.crashes.count, 4);
  assert.equal(r.groups[0].count, 2);
  assert.equal(r.groups[0].affected.length, 1);
  assert.deepEqual(r.channels, { preview: 1, live: 1 });
  assert.equal((await f.call('investigate', { channel: 'preview' })).total, 1);
  assert.equal((await f.call('investigate', { to: item.at })).total, 0);
  const rep = await f.call('report', { key: reportKey });
  assert.equal(rep.delivery, 'seen');
  assert.ok(rep.export.includes('join failed'));
});
test('SDK integration through real panel services and fake S3: content, reports, early access, draw', async (t) => {
  const { fakeS3, fakeDataSet } = await import('./fakes.mjs');
  const { createS3 } = await import('../s3.mjs');
  const { createApp } = await import('../server.mjs');
  const { createStats, statsStore } = await import('../stats.mjs');
  const { createLibrary } = await import('../library.mjs');
  const { createBackgrounds } = await import('../backgrounds.mjs');
  const { createEarly } = await import('../early.mjs');
  const { createDraw } = await import('../draw.mjs');
  const bucket = await fakeS3();
  t.after(() => bucket.close());
  const s3 = createS3({
    endpoint: bucket.endpoint,
    bucket: bucket.bucket,
    accessKeyId: 'tid_test',
    secretAccessKey: 'tsec_test',
    pathStyle: true,
  });
  const stats = createStats({ store: statsStore(s3) });
  const { key } = await stats.send({ message: 'join', log: ['join failed'] }, { sub: '11' });
  const f = await tools(t, null, write, {
    build: async (opts) => {
      const cloud = { ...opts.cloud, accounts: async () => [], planOfSub: async () => null };
      const app = createApp({
        adminMcp: { clients: opts.clients, store: s3 },
        admins: ['admin@example.org'],
        cloud,
        stats,
        library: createLibrary({ s3 }),
        backgrounds: createBackgrounds({ s3 }),
        early: createEarly({ s3, features: [{ key: 'demo', name: 'Demo' }] }),
        draw: createDraw({ s3, cloud }),
        gameDir: '/tmp',
        buildDir: '/tmp',
        publicUrl: opts.origin,
        log: () => {},
      });
      return (req, res) => app.emit('request', req, res);
    },
  });
  await apply(f, 'set_states', { keys: [key], state: 'fixed' });
  await apply(f, 'answer', { key, text: 'Repaired' });
  const r = await f.call('report', { key });
  assert.equal(r.answer.text, 'Repaired');
  assert.equal(r.state, 'fixed');
  const put = async (kind, bytes) => {
    const slot = await f.call('upload', { kind, size: bytes.length });
    const res = await fetch(slot.url, {
      method: 'PUT',
      body: bytes,
      headers: { authorization: 'Bearer ' + f.tok.access_token },
    });
    assert.equal(res.status, 201);
    return slot.id;
  };
  const { writeZip } = await import('../zip.js');
  const zip = await writeZip(Object.entries(fakeDataSet()).map(([name, data]) => ({ name: 'Test/' + name, data })));
  const entry = await apply(f, 'database', {
    action: 'add',
    name: 'Test',
    season: 2001,
    upload: await put('zip', zip),
    early: null,
  });
  assert.equal((await f.call('databases')).entries[0].id, entry.id);
  const set = await apply(f, 'background', { action: 'create', name: 'Stadium' });
  const img = (await import('@napi-rs/canvas')).createCanvas(64, 40).toBuffer('image/jpeg');
  await apply(f, 'background', { action: 'upload', id: set.id, uploads: [await put('picture', img)] });
  assert.equal((await f.call('backgrounds')).sets[0].pictures.length, 1);
  await apply(f, 'opening', { kind: 'feature', key: 'demo', day: '2027-01-01' });
  assert.equal((await f.call('early')).features[0].day, '2027-01-01');
  await apply(f, 'draw_action', { action: 'pause' });
  assert.ok((await f.call('draw')).paused);
});
test('G05 investigate: search every retained candidate, then page; counts and groups share one scope', async (t) => {
  const at = (h) => `2026-01-15T${String(h).padStart(2, '0')}:00:00.000Z`;
  const row = (n, extra = {}) => ({
    id: 'g:11',
    key: `reports/2026-01-15/${n}-a.json`,
    at: at(20 - n),
    message: 'boom',
    state: 'open',
    ...extra,
  });
  const index = [
    row(1, { channel: 'live' }),
    row(2, { channel: 'preview' }),
    row(3, { channel: 'live', game: '0.8.1' }),
    row(4, { message: 'needle in message', channel: 'preview', sent: true }),
    row(5, { message: 'gone' }),
  ];
  const logs = { 1: ['nothing'], 2: ['needle at 2'], 3: ['needle at 3'], 4: [] };
  const f = await tools(t, async (p) => {
    if (p === 'stats') return { ...seed, crashes: { count: 9 } };
    if (p === 'errors') return { reports: index };
    const n = Number(decodeURIComponent(p).match(/\/(\d+)-a\.json/)[1]);
    if (n === 5) throw Object.assign(Error('missing'), { status: 404 });
    return { ...index[n - 1], log: logs[n] };
  });
  // A log-only match beyond the first index entry is on the first result page.
  const first = await f.call('investigate', { search: 'needle', limit: 1 });
  assert.equal(first.items.length, 1);
  assert.equal(first.items[0].key, index[1].key);
  assert.equal(first.items[0].lines[0], 'needle at 2');
  assert.equal(first.total, 3);
  assert.equal(first.next, 1);
  // Totals, groups and channels count the matched set, not the page or the unsearched candidates.
  assert.deepEqual(first.counts, { candidates: 5, matched: 3, unavailable: 1, truncated: 0 });
  assert.deepEqual(first.unavailable, [index[4].key]);
  assert.deepEqual(first.channels, { preview: 2, live: 1 });
  assert.equal(first.sentCount, 1);
  assert.deepEqual(first.stateCounts, { open: 3 });
  const boom = first.groups.find((g) => g.message === 'boom');
  assert.equal(boom.count, 2);
  assert.deepEqual(boom.versions, { '0.8.1': 1, unknown: 1 });
  assert.equal(first.crashScope, 'site-wide');
  const second = await f.call('investigate', { search: 'needle', limit: 1, offset: 1 });
  assert.equal(second.items[0].key, index[2].key);
  assert.deepEqual(second.groups, first.groups);
  const third = await f.call('investigate', { search: 'needle', limit: 1, offset: 2 });
  assert.equal(third.items[0].key, index[3].key);
  assert.equal(third.next, null);
  // Without text, candidates are the matches and no report file is read.
  const plain = await f.call('investigate', { limit: 2 });
  assert.deepEqual(plain.counts, { candidates: 5, matched: 5, unavailable: 0, truncated: 0 });
  assert.equal(plain.groups.find((g) => g.message === 'boom').count, 3);
  // UTC half-open interval.
  const empty = await f.client.callTool({ name: 'investigate', arguments: { from: at(19), to: at(19) } });
  assert.ok(empty.isError);
  assert.equal((await f.call('investigate', { from: at(18), to: at(19) })).total, 1);
});
test('G06 operation: a receipt outlives the preview for its own admin and grant family only', async (t) => {
  let release, writes = 0;
  const gate = new Promise((r) => (release = r));
  const api = async (path, m) => {
    if (m !== 'POST') return { people: [{ id: 'g:11', plan: { level: 'free' } }] };
    await gate;
    return { n: ++writes };
  };
  const f = await tools(t, api, write);
  t.after(() => release());
  const outcome = async (client, id) => {
    const r = await client.callTool({ name: 'operation', arguments: { id } });
    return r.isError ? { error: JSON.parse(r.content[0].text).status } : JSON.parse(r.content[0].text);
  };
  const p = await f.call('gift', { id: 'g:11', level: 'legend' });
  // A pending preview is readable as pending before approval.
  assert.equal((await outcome(f.client, p.id)).status, 'pending');
  const go = await confirm(f, p);
  f.advance(290000);
  const done = go();
  // The approved job is slow; the preview expires while it runs.
  await new Promise((r) => setTimeout(r, 50));
  f.advance(20000);
  assert.equal((await outcome(f.client, p.id)).status, 'executing');
  release();
  assert.equal((await done).status, 200);
  assert.equal(writes, 1);
  // After the access token expires, a refreshed token of the same family still reads the receipt.
  f.advance(600000);
  const refreshed = await (
    await f.exchange({ grant_type: 'refresh_token', client_id: 'local', resource: f.resource, refresh_token: f.tok.refresh_token })
  ).json();
  const again = await f.connect(refreshed.access_token);
  assert.equal((await outcome(again, p.id)).status, 'completed');
  // Another grant of the same admin and another admin account cannot read it.
  const other = await f.connect((await f.login(write)).access_token);
  assert.equal((await outcome(other, p.id)).error, 403);
  const own = f.opts.cloud.userOf;
  f.opts.cloud.userOf = (r) => own(r) && { ...f.user, sub: '12' };
  const stranger = await f.connect((await f.login(write)).access_token);
  assert.equal((await outcome(stranger, p.id)).error, 403);
  f.opts.cloud.userOf = own;
  // An expired preview never executes.
  const late = JSON.parse(
    (await again.callTool({ name: 'gift', arguments: { id: 'g:11', level: 'squad' } })).content[0].text,
  );
  const lateGo = await confirm(f, late);
  f.advance(301000);
  release();
  assert.equal((await lateGo()).status, 400);
  assert.equal(writes, 1);
  // The receipt ends after its documented lifetime; revocation ends it at once.
  const fresh = await (
    await f.exchange({ grant_type: 'refresh_token', client_id: 'local', resource: f.resource, refresh_token: refreshed.refresh_token })
  ).json();
  const third = await f.connect(fresh.access_token);
  assert.equal((await outcome(third, p.id)).status, 'completed');
  await f.post('/oauth/revoke', { client_id: 'local', token: fresh.refresh_token });
  await assert.rejects(third.callTool({ name: 'operation', arguments: { id: p.id } }), /invalid_token/);
});
test('G06 operation: the receipt expires after its lifetime', async (t) => {
  const api = async (path, m) => (m === 'POST' ? { n: 1 } : { people: [{ id: 'g:11', plan: { level: 'free' } }] });
  const f = await tools(t, api, write);
  const p = await f.call('gift', { id: 'g:11', level: 'legend' });
  assert.equal((await (await confirm(f, p))()).status, 200);
  let tok = f.tok;
  for (let left = 86400000 + 1000; left > 0; left -= 590000) {
    f.advance(Math.min(590000, left));
    tok = await (
      await f.exchange({ grant_type: 'refresh_token', client_id: 'local', resource: f.resource, refresh_token: tok.refresh_token })
    ).json();
  }
  const c = await f.connect(tok.access_token);
  assert.equal((await c.callTool({ name: 'operation', arguments: { id: p.id } })).isError, true);
});
test('G07 interrupted picture batches and ZIP staging leave an accurate receipt and never duplicate', async (t) => {
  const set = 'b'.repeat(16),
    stored = new Map(),
    entries = [],
    calls = [];
  let fail = () => false;
  const f = await tools(
    t,
    async (p, m) => {
      if (m) {
        calls.push([p, m]);
        if (fail(p, m)) throw Object.assign(Error('injected'), { status: 502 });
        const pic = /pictures\/([a-f0-9]{16})/.exec(p)?.[1];
        if (pic && m === 'PUT' && !p.includes('/thumb')) stored.set(pic, { thumb: false });
        if (pic && m === 'PUT' && p.includes('/thumb')) stored.get(pic).thumb = true;
        if (pic && m === 'DELETE') stored.delete(pic);
        if (p === 'library' && m === 'POST') return { id: 'c'.repeat(16) };
        if (p.endsWith('/done')) entries.push(p);
        return { ok: true };
      }
      return p === 'library'
        ? { entries: [] }
        : { sets: [{ id: set, pictures: [...stored.keys()].map((id) => ({ id })) }] };
    },
    write,
  );
  const send = async (kind, bytes) => {
    const slot = await f.call('upload', { kind, size: bytes.length });
    const r = await fetch(slot.url, { method: 'PUT', body: bytes, headers: { authorization: 'Bearer ' + f.tok.access_token } });
    assert.equal(r.status, 201);
    return slot.id;
  };
  const run = async (name, args) => {
    const p = await f.call(name, args);
    const status = (await (await confirm(f, p))()).status;
    return { status, op: await f.call('operation', { id: p.id }) };
  };
  const img = (await import('@napi-rs/canvas')).createCanvas(40, 30).toBuffer('image/jpeg');
  const s = [await send('picture', img), await send('picture', img), await send('picture', img)];
  // The second thumbnail fails after its picture PUT: the first is complete, the second is removed, the third untouched.
  fail = (p) => p.endsWith('/thumb') && calls.filter(([x]) => x.endsWith('/thumb')).length === 2;
  const a = await run('background', { action: 'upload', id: set, uploads: s });
  assert.equal(a.status, 502);
  assert.equal(a.op.status, 'verify_before_retry');
  const items = a.op.result.items;
  assert.deepEqual(
    items.map((i) => [i.upload, i.stages, i.done ?? false, i.failed ?? null, i.cleanup ?? null]),
    [
      [s[0], ['read', 'converted', 'picture', 'thumbnail'], true, null, null],
      [s[1], ['read', 'converted', 'picture'], false, 'thumbnail', 'removed'],
      [s[2], [], false, null, null],
    ],
  );
  assert.equal(items[1].reason, 502);
  assert.deepEqual([...stored.keys()], [items[0].picture]);
  assert.equal(stored.get(items[0].picture).thumb, true);
  // A used upload cannot be previewed again; the untouched one completes the batch without duplicates.
  fail = () => false;
  for (const used of [s[0], s[1]])
    assert.ok((await f.client.callTool({ name: 'background', arguments: { action: 'upload', id: set, uploads: [used] } })).isError);
  const b = await run('background', { action: 'upload', id: set, uploads: [s[2]] });
  assert.equal(b.status, 200);
  assert.equal(stored.size, 2);
  assert.ok([...stored.values()].every((v) => v.thumb));
  // The picture PUT itself fails: the possibly stored picture is removed, the item says where it stopped.
  const s4 = await send('picture', img);
  fail = (p, m) => m === 'PUT' && /pictures\/[a-f0-9]{16}\?/.test(p);
  const c = await run('background', { action: 'upload', id: set, uploads: [s4] });
  assert.equal(c.op.result.items[0].failed, 'picture');
  assert.equal(c.op.result.items[0].cleanup, 'removed');
  assert.equal(stored.size, 2);
  // Cleanup that fails is reported as needing reconciliation, not hidden.
  const s5 = await send('picture', img);
  fail = (p, m) => (m === 'PUT' && p.endsWith('/thumb')) || m === 'DELETE';
  const d = await run('background', { action: 'upload', id: set, uploads: [s5] });
  assert.equal(d.op.result.items[0].cleanup, 'failed');
  assert.equal(d.op.result.items[0].stages.at(-1), 'picture');
  // ZIP: the body is staged, then listing fails; the receipt keeps the library id and stage, and no retry lists it twice.
  fail = (p) => p.endsWith('/done');
  const { writeZip } = await import('../zip.js'),
    { fakeDataSet } = await import('./fakes.mjs');
  const zip = await writeZip(Object.entries(fakeDataSet()).map(([name, data]) => ({ name: 'Test/' + name, data })));
  const z1 = await send('zip', zip);
  const e = await run('database', { action: 'add', name: 'Demo', season: 2001, upload: z1, early: null });
  assert.equal(e.op.status, 'verify_before_retry');
  assert.deepEqual(e.op.result, {
    status: 502,
    stage: 'staged',
    bytes: zip.length,
    library: 'c'.repeat(16),
    failed: 'listing',
    reason: 502,
  });
  fail = () => false;
  assert.ok(
    (await f.client.callTool({ name: 'database', arguments: { action: 'add', name: 'Demo', season: 2001, upload: z1, early: null } }))
      .isError,
  );
  assert.equal(entries.length, 0);
});
test('G10 disabling the endpoint leaves REST and support-token answers unchanged; audit lines are redacted', async (t) => {
  const { createApp } = await import('../server.mjs'),
    { createStats } = await import('../stats.mjs');
  const support = 's'.repeat(24),
    user = { sub: '11', email: 'admin@example.org' };
  const cloud = {
    userOf: (r) => (r.headers.cookie === 'admin' ? user : null),
    liveUserOf: async (r) => cloud.userOf(r),
    adminIdentity: async () => user,
    accounts: async () => [user],
    planOfSub: async () => ({ level: 'free' }),
  };
  const lines = [];
  const serve = async (on) => {
    const stats = createStats();
    await stats.send({ message: 'boom', log: ['x'] }, { sub: '11' });
    const app = createApp({
      adminMcp: on ? { clients: { local: ['http://localhost/cb'] }, store: { getBuffer: async () => null, put: async () => 'ok' } } : null,
      admins: [user.email],
      cloud,
      stats,
      supportToken: support,
      gameDir: '/tmp',
      buildDir: '/tmp',
      publicUrl: 'http://127.0.0.1:1',
      log: (l) => lines.push(l),
    });
    await new Promise((r) => app.listen(0, '127.0.0.1', r));
    t.after(() => app.close());
    const base = 'http://127.0.0.1:' + app.address().port;
    // The canonical host, as the proxy sends it (fetch cannot set Host).
    const get = (path, headers = {}) =>
      new Promise((ok, no) =>
        http
          .get(base + path, { headers: { host: '127.0.0.1:1', ...headers } }, (r) => {
            let body = '';
            r.on('data', (c) => (body += c)).on('end', () =>
              ok({ status: r.statusCode, body: path.includes('errors') ? JSON.parse(body).reports?.map((x) => x.message) ?? null : null }),
            );
          })
          .on('error', no),
      );
    return {
      errors: await get('/api/admin/errors', { authorization: 'Bearer ' + support }),
      errorsNoToken: await get('/api/admin/errors'),
      mcp: (await get('/mcp/admin')).status,
      meta: (await get('/.well-known/oauth-authorization-server')).status,
    };
  };
  const off = await serve(false),
    on = await serve(true);
  assert.deepEqual(off.errors, on.errors);
  assert.equal(off.errors.status, 200);
  assert.deepEqual(off.errors.body, ['boom']);
  assert.deepEqual(off.errorsNoToken, on.errorsNoToken);
  assert.equal(off.mcp, 404);
  assert.equal(off.meta, 404);
  assert.equal(on.mcp, 401);
  assert.equal(on.meta, 200);
  // Audit lines of tool calls and approvals: hashed actor and target, no email, sub, token or argument text.
  const audit = [];
  const f = await tools(t, async (p, m) => (m ? { ok: 1 } : { people: [{ id: 'g:11', plan: { level: 'free' } }] }), write, {
    log: (l) => audit.push(l),
  });
  const p = await f.call('gift', { id: 'g:11', level: 'legend' });
  assert.equal((await (await confirm(f, p))()).status, 200);
  assert.ok(audit.length >= 2);
  for (const l of audit) {
    for (const secret of ['admin@example.org', '"11"', 'g:11', 'legend', f.tok.access_token, f.tok.refresh_token, p.id])
      assert.ok(!l.includes(secret), l);
    assert.ok(/"actor":"[\w-]{43}"/.test(l), l);
  }
});
test('G08 local interop: the MCP SDK OAuth client discovers, authorizes with S256 and resource, refreshes and rotates', async (t) => {
  const f = await fixture(t, { api: () => async () => ({}) });
  let saved, verifier, authUrl;
  const provider = {
    redirectUrl: 'http://localhost/cb',
    clientMetadata: { redirect_uris: ['http://localhost/cb'], client_name: 'sdk', scope: 'admin:read' },
    clientInformation: () => ({ client_id: 'local' }),
    tokens: () => saved,
    saveTokens: (x) => (saved = x),
    redirectToAuthorization: (u) => (authUrl = u),
    saveCodeVerifier: (v) => (verifier = v),
    codeVerifier: () => verifier,
    state: () => 'st',
  };
  const transport = new StreamableHTTPClientTransport(new URL(f.resource), { authProvider: provider });
  const client = new Client({ name: 'sdk', version: '1' });
  await assert.rejects(client.connect(transport), /Unauthorized/);
  // The SDK found the issuer from the 401's resource metadata and asked with S256, the resource and the state.
  assert.equal(authUrl.origin + authUrl.pathname, new URL(f.resource).origin + '/oauth/authorize');
  assert.equal(authUrl.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(authUrl.searchParams.get('resource'), f.resource);
  assert.equal(authUrl.searchParams.get('client_id'), 'local');
  // The person's browser: signed in, consents.
  const html = await (await fetch(authUrl, { headers: { cookie: 'admin' } })).text();
  const ticket = html.match(/name="ticket" value="([^"]+)"/)[1];
  const back = new URL((await f.post('/oauth/authorize', { ticket, decision: 'allow' }, 'admin')).headers.get('location'));
  assert.equal(back.searchParams.get('state'), 'st');
  await transport.finishAuth(back.searchParams.get('code'));
  const first = saved;
  const c2 = new Client({ name: 'sdk', version: '1' });
  await c2.connect(new StreamableHTTPClientTransport(new URL(f.resource), { authProvider: provider }));
  t.after(() => c2.close());
  assert.ok((await c2.listTools()).tools.some((x) => x.name === 'online'));
  // Past the access token's ten minutes the SDK refreshes by itself; the refresh token rotates and the old one is spent.
  f.advance(601000);
  assert.ok((await c2.listTools()).tools.length);
  assert.notEqual(saved.refresh_token, first.refresh_token);
  const reuse = await f.exchange({ grant_type: 'refresh_token', client_id: 'local', resource: f.resource, refresh_token: first.refresh_token });
  assert.equal(reuse.status, 400);
  // Consent rejection reaches the client as access_denied with the state.
  const html2 = await (await fetch(authUrl, { headers: { cookie: 'admin' } })).text();
  const t2 = html2.match(/name="ticket" value="([^"]+)"/)[1];
  const denied = new URL((await f.post('/oauth/authorize', { ticket: t2, decision: 'deny' }, 'admin')).headers.get('location'));
  assert.equal(denied.searchParams.get('error'), 'access_denied');
  assert.equal(denied.searchParams.get('state'), 'st');
});

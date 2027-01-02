// One server instance for the two-instance admin MCP test (admin-mcp-instances.test.js). Test only: never deployed.
// argv: S3 endpoint, bucket, canonical origin, instance name. Prints its port. Shared state lives in the fake S3 only:
// grants, previews, claims, receipts (admin-mcp.mjs), gifts (test/gift.json), draws and prizes (draw.mjs), cloud files
// and backups (cloud.mjs), and the fake mail sink (test/mail/*). INJECT=crash-in-apply ends the process inside the first
// gift write, after the approval claimed it (a machine lost mid-operation); INJECT=crash-after-apply ends it after the
// write, before the result is recorded. REAL_CLOUD=1: accounts, levels and gifts are cloud.mjs's own
// (accounts/, grants/), and memberships run (members/, links/), not the stand-ins below.
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createStats, statsStore } from '../stats.mjs';
import { createDraw } from '../draw.mjs';
import { createCloud } from '../cloud.mjs';
import { levelsFromEnv } from '../levels.mjs';
import { randomBytes } from 'node:crypto';
import http from 'node:http';

const [endpoint, bucket, origin, name] = process.argv.slice(2);
const s3 = createS3({ endpoint, bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
const admin = { sub: '11', email: 'admin@example.org', name: 'Admin' };
const real = createCloud({ clientId: 'x', clientSecret: 'x', sessionSecret: 's'.repeat(40), s3, log: () => {},
  coffee: process.env.REAL_CLOUD ? { secret: 'x', url: 'https://buymeacoffee.com/x/membership', levels: levelsFromEnv({}) } : null });
const gift = async () => JSON.parse((await s3.getBuffer('test/gift.json'))?.toString() ?? '{}');
const cloud = {
  ...real,
  userOf: (req) => (/(^|; )admin=1/.test(req.headers.cookie ?? '') ? admin : null),
  liveUserOf: async (req) => cloud.userOf(req),
  adminIdentity: async (sub) => (sub === admin.sub ? admin : null),
  accounts: async () => [admin, { sub: '21', email: 'p@example.org' }, { sub: '22', email: 'q@example.org' }],
  planOfSub: async (sub) => {
    if (sub === admin.sub) return { level: 'legend', admin: true };
    return { level: (await gift())[sub] ?? 'free' };
  },
  plansOf: async (subs) => new Map(await Promise.all(subs.map(async (s) => [s, await cloud.planOfSub(s)]))),
  give: async (sub, level) => {
    if (process.env.INJECT === 'crash-in-apply') process.exit(70);
    const g = await gift();
    g[sub] = level;
    await s3.put('test/gift.json', Buffer.from(JSON.stringify(g)));
    await s3.put('test/gives/' + randomBytes(6).toString('hex'), Buffer.from(JSON.stringify({ sub, level, by: name })));
    if (process.env.INJECT === 'crash-after-apply') setImmediate(() => process.exit(71));
    return { level };
  },
};
if (process.env.REAL_CLOUD) for (const k of ['accounts', 'planOfSub', 'plansOf', 'give']) cloud[k] = real[k];
const mail = {
  on: true,
  send: async (m) => !!(await s3.put('test/mail/' + randomBytes(6).toString('hex'), Buffer.from(JSON.stringify({ to: m.to, by: name })))),
};
const draw = createDraw({ s3, cloud, mail, first: '2026-01', site: origin, log: () => {} });
const server = createApp({
  adminMcp: { clients: { local: { redirects: ['http://localhost/cb'], scopes: ['admin:read', 'admin:write'] } }, store: s3 },
  admins: [admin.email],
  cloud,
  stats: createStats({ store: statsStore(s3) }),
  draw,
  gameDir: '/tmp',
  buildDir: '/tmp',
  publicUrl: origin,
  log: () => {},
});
// The scheduled draw, run on demand by the test (draw.mjs runs tick() each hour); everything else goes to the app.
const front = http.createServer((req, res) => {
  if (req.url !== '/__test/tick') return server.emit('request', req, res);
  draw.tick().then((r) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(r ?? null));
  });
});
front.listen(0, '127.0.0.1', () => console.log('PORT ' + front.address().port));

// Local Google and S3. No external redirect, account or client required.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { randomBytes, createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { fakeGoogle, fakeS3 } from './fakes.mjs';
import { createApp } from '../server.mjs';
import { createCloud } from '../cloud.mjs';
import { createStats } from '../stats.mjs';
import { createS3 } from '../s3.mjs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(),
  google = await fakeGoogle(),
  bucket = await fakeS3();
const s3 = createS3({
  endpoint: bucket.endpoint,
  bucket: bucket.bucket,
  accessKeyId: 'tid_test',
  secretAccessKey: 'tsec_test',
  pathStyle: true,
});
let app;
const server = createServer((req, res) => {
  if (req.url.startsWith('/callback')) return res.end('Returned');
  return app.emit('request', req, res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + server.address().port,
  resource = origin + '/mcp/admin';
const client = new Client({ name: 'local', version: '1' });
try {
  const cloud = createCloud({
    s3,
    clientId: google.clientId,
    clientSecret: google.clientSecret,
    google: google.google,
    sessionSecret: randomBytes(32).toString('hex'),
  });
  const redirect_uri = origin + '/callback',
    client_id = 'local';
  app = createApp({
    gameDir: '/tmp',
    buildDir: '/tmp',
    publicUrl: origin,
    admins: ['admin@example.org'],
    cloud,
    stats: createStats(),
    adminMcp: { store: s3, clients: { local: { redirects: [redirect_uri], scopes: ['admin:read', 'admin:write'] } } },
  });
  const code_verifier = randomBytes(32).toString('base64url');
  const query = new URLSearchParams({
    client_id,
    redirect_uri,
    resource,
    scope: 'admin:read admin:write',
    state: 'local-test',
    response_type: 'code',
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(code_verifier).digest('base64url'),
  });
  const url = origin + '/oauth/authorize?' + query;
  for (const admin of [false, true]) {
    const ctx = await browser.newContext();
    await ctx.route('**/*', (r) => (new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort()));
    const p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    if (admin) Object.assign(google.user, { sub: '2000002', email: 'admin@example.org' });
    await p.goto(origin + '/auth/google/start?mode=popup');
    const response = await p.goto(url);
    if (!admin) {
      assert.equal(response.status(), 403);
      await ctx.close();
      continue;
    }
    assert.equal(response.status(), 200);
    await p.getByText('Deny', { exact: true }).click();
    await p.waitForURL('**/callback?*');
    assert.equal(new URL(p.url()).searchParams.get('error'), 'access_denied');
    await p.goto(url);
    await p.getByText('Allow', { exact: true }).click();
    await p.waitForURL('**/callback?*');
    const result = new URL(p.url()).searchParams;
    assert.equal(result.get('state'), 'local-test');
    const r = await fetch(origin + '/oauth/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id,
        resource,
        redirect_uri,
        code_verifier,
        code: result.get('code'),
        grant_type: 'authorization_code',
      }),
    });
    assert.equal(r.status, 200);
    const { access_token } = await r.json();
    await client.connect(
      new StreamableHTTPClientTransport(new URL(resource), {
        requestInit: { headers: { authorization: 'Bearer ' + access_token } },
      }),
    );
    const call = async (name, args = {}) => {
      const reply = await client.callTool({ name, arguments: args });
      assert.ok(!reply.isError, reply.content[0].text);
      return JSON.parse(reply.content.at(-1).text);
    };
    const args = { id: 'g:1000001', level: 'squad' };
    for (const approve of [false, true]) {
      const preview = await call('gift', args);
      await p.goto(preview.approval);
      if (approve) await p.locator('[name=confirm]').fill('CONFIRM');
      await p.getByText(approve ? 'Approve' : 'Cancel', { exact: true }).click();
      await p.getByText(approve ? 'Completed' : 'Cancelled.', { exact: true }).waitFor();
      assert.equal((await call('operation', { id: preview.id })).status, approve ? 'completed' : 'cancelled');
      const panel = await (await ctx.request.get(origin + '/api/admin/stats')).json();
      assert.equal(panel.people.find((x) => x.id === args.id).plan.level, approve ? 'squad' : 'free');
    }
    await ctx.close();
  }
  console.log('admin MCP browser check: all ok');
} finally {
  await client.close();
  await browser.close();
  server.close();
  google.close();
  bucket.close();
}

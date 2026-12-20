import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomBytes, createHash } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createAdminMcp } from '../admin-mcp.mjs';

export async function fixture(t, extra={}) {
  const db=new Map(), store={
    getBuffer:async k=>db.get(k),
    put:async(k,b,o)=>{if(o?.ifAbsent && db.has(k))return null; db.set(k,b);return 'ok'}
  };
  const user={sub:'11',email:'admin@example.org'}, admins=new Set([user.email]);
  let time=Date.now(), account=user, handler;
  const server=http.createServer((req,res)=>handler(req,res,new URL(req.url,origin)));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.address().port,resource=origin+'/mcp/admin';
  const opts={origin,store,admins,cloud:{userOf:r=>r.headers.cookie==='admin'?user:null,adminIdentity:async()=>account},
    now:()=>time,clients:{local:['http://localhost/cb']},log:()=>{},...extra};
  handler=createAdminMcp(opts);
  const post=(path,data,cookie='')=>fetch(origin+path,{method:'POST',headers:{cookie,origin},body:new URLSearchParams(data),redirect:'manual'});
  async function authorize(scope='admin:read'){
    const code_verifier=randomBytes(32).toString('base64url');
    const fields={client_id:'local',redirect_uri:'http://localhost/cb',resource};
    const query=new URLSearchParams({...fields,scope,response_type:'code',state:'abc',code_challenge_method:'S256',code_challenge:createHash('sha256').update(code_verifier).digest('base64url')});
    const html=await (await fetch(origin+'/oauth/authorize?'+query,{headers:{cookie:'admin'}})).text();
    const ticket=html.match(/name="ticket" value="([^"]+)"/)?.[1];
    assert.ok(ticket,html);
    const consent=await post('/oauth/authorize',{ticket,decision:'allow'},'admin');
    const code=new URL(consent.headers.get('location')).searchParams.get('code');
    return {...fields,code_verifier,code,grant_type:'authorization_code'};
  }
  const exchange=data=>post('/oauth/token',data);
  const login=async scope=>(await exchange(await authorize(scope))).json();
  async function connect(token){
    const c=new Client({name:'test',version:'1'});
    await c.connect(new StreamableHTTPClientTransport(new URL(resource),{requestInit:{headers:{authorization:'Bearer '+token}}}));
    t.after(()=>c.close());return c;
  }
  return {resource,post,authorize,login,exchange,connect,admins,user,opts,advance:n=>time+=n,remove:()=>account=null,restart:()=>handler=createAdminMcp(opts)};
}

test('OAuth PKCE, credential isolation, role and account removal, refresh rotation and revoke',async t=>{
  const f=await fixture(t);
  const a=await f.authorize();
  for(const change of [{code_verifier:'x'.repeat(43)},{resource:'https://other/mcp/admin'},{client_id:'bad'}])
    assert.equal((await f.exchange({...a,...change})).status,400);
  const tok=await (await f.exchange(a)).json();
  assert.equal((await f.exchange(a)).status,400);
  const check=async token=>(await fetch(f.resource,{headers:{authorization:'Bearer '+token,cookie:'admin'}})).status;
  for(const token of ['', 'legacy', 'support', tok.refresh_token])assert.equal(await check(token),401);
  const client=await f.connect(tok.access_token);
  assert.deepEqual((await client.listTools()).tools.map(x=>x.name).includes('online'),true);
  f.admins.clear();assert.equal(await check(tok.access_token),401);f.admins.add(f.user.email);
  f.advance(601000);assert.equal(await check(tok.access_token),401);
  const refresh={grant_type:'refresh_token',client_id:'local',resource:f.resource,refresh_token:tok.refresh_token};
  const next=await (await f.exchange(refresh)).json();
  assert.equal((await f.exchange(refresh)).status,400);
  assert.equal(await check(next.access_token),405);
  await f.post('/oauth/revoke',{client_id:'local',token:next.refresh_token});
  assert.equal(await check(next.access_token),401);
  const more=await f.login();f.remove();assert.equal(await check(more.access_token),401);
});
test('SDK call and staging, cookie alone, ordinary player and wrong Origin',async t=>{
  const f=await fixture(t,{onlineRunning:async()=>({status:200,body:{running:4}})});
  const {SERVER_FILES,PAGE_FILES}=await import('../server.mjs');
  assert.ok(SERVER_FILES.includes('admin-mcp.mjs')&&!PAGE_FILES.includes('admin-mcp.mjs'));
  const tok=await f.login();
  const client=await f.connect(tok.access_token);
  assert.equal(JSON.parse((await client.callTool({name:'online',arguments:{}})).content[0].text).running,4);
  assert.equal((await fetch(f.resource,{headers:{cookie:'admin'}})).status,401);
  assert.equal((await fetch(f.resource,{headers:{origin:'https://bad'}})).status,403);
  f.admins.clear();
  assert.equal((await f.post('/oauth/authorize',{},'admin')).status,403);
});

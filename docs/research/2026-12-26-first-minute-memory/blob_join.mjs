// Chromium ends a tab that joins stored Blobs (docs/research/2026-12-26-first-minute-memory.md, section 1). Nothing of the game.
//   NODE_PATH=$(npm root -g) SZ=4000 T=45000 node blob_join.mjs <mode> <parts> <rounds>
// Modes used in the document: usnf (joined), usnfhold (joined, handles kept), usnfalone (read one by one), usnfslice (one part cut).
// Letters: n the collection 0.3 to 1.8 ms after the read, f a worker that sends many small Blobs, w writes beside, noJ no older joined Blob kept.
import { join } from 'node:path'; import { tmpdir } from 'node:os';
import http from 'node:http'; import {spawn} from 'node:child_process'; import {rmSync,openSync,readFileSync} from 'node:fs'; import {createRequire} from 'node:module';
const {chromium}=createRequire(process.env.NODE_PATH+'/')('playwright'); const [mode,parts,rounds]=[process.argv[2],+process.argv[3],+process.argv[4]];
let n=0,end; const done=new Promise(r=>end=r);
const page=`<script type=module>const [mode,parts,rounds]=${JSON.stringify([mode,parts,rounds])};const SZ=${+(process.env.SZ??4194304)};const db=await new Promise(r=>{const o=indexedDB.open('v');o.onupgradeneeded=()=>o.result.createObjectStore('s');o.onsuccess=()=>r(o.result);});
const q=f=>new Promise((ok,no)=>{const r=f(db.transaction('s','readwrite').objectStore('s'));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const txn=(d,f)=>new Promise((ok,no)=>{const t=d.transaction('s','readwrite');f(t.objectStore('s'));t.oncomplete=ok;t.onabort=()=>no(t.error)});
const db2=await new Promise(r=>{const o=indexedDB.open('w');o.onupgradeneeded=()=>o.result.createObjectStore('s');o.onsuccess=()=>r(o.result);});
if(!(await q(s=>s.get('main')))){for(let i=0;i<parts;i++)await txn(db,s=>s.put({part:true,blob:new Blob([new Uint8Array(SZ).fill(i)])},'p:'+String(i).padStart(6,'0')));await txn(db,s=>s.put({parts},'main'));location.reload();await new Promise(()=>{});}
const all=()=>new Promise((ok,no)=>{const r=db.transaction(['s'],'readonly').objectStore('s').getAll(IDBKeyRange.bound('p:','p:z'));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const joined=async()=>{const p=await all();return new Blob(p.map(x=>x.blob));};
let junk=[];const lng=Array.from({length:11},()=>new Uint8Array(1900000).fill(7));
if(mode.startsWith('game'))for(let k=0;k<rounds;k++){
 if(mode.includes('w')){const t=db2.transaction('s','readwrite');lng.forEach((x,i)=>t.objectStore('s').put({timestamp:new Date(),contents:x},'l'+i));}
 if(mode.includes('g')){junk=[];for(let i=0;i<40;i++)junk.push(new Uint8Array(4<<20));}
 await q(s=>s.get('main'));let b;
 if(mode.includes('s')){const p=await all();const c=p.map(x=>x.blob);b={size:c.reduce((n,x)=>n+x.size,0),slice:()=>c[0].slice(0,4096),last:()=>c.at(-1).slice(-4096)};}
 else b=await joined();
 const rs=[b.slice(0,65536).arrayBuffer()]; if(mode.includes('p'))for(let i=0;i<5;i++)rs.push(b.slice(i*4194304,(i+1)*4194304).arrayBuffer()); await Promise.all(rs);
 b=null;fetch('/r?'+k);await new Promise(r=>setTimeout(r,10));}
else if(mode.startsWith('us')){let J=await joined();await J.slice(0,10).arrayBuffer();window.keep=mode.includes('hold')?await all():null;const hk=window.keep;if(hk)setInterval(()=>{for(const x of window.keep)if(!x.blob.size)console.log('gone');},1000);let freed=0;const fr=new FinalizationRegistry(()=>freed++);const use=async(r)=>{const p=await r;for(const x of p)fr.register(x.blob,1); if(mode.includes('alone')){for(const x of p)await new Response(x.blob).arrayBuffer();J=null;}else if(mode.includes('slice')){J=p[0].blob.slice(0,4096);await J.arrayBuffer();} else{const b=new Blob(p.map(x=>x.blob));await b.slice(0,4096).arrayBuffer();J=mode.includes('noJ')?null:b;}};const spin=u=>{const e=performance.now()+u/1000;while(performance.now()<e);};
if(mode.includes('f'))for(let i=0;i<2;i++)new Worker(URL.createObjectURL(new Blob(["setInterval(()=>{for(let i=0;i<"+(mode.includes('F')?40:8)+";i++)new Blob(['x'])},4)"])));
for(let k=0;k<rounds;k++){ const u=mode.includes('n')?300+(k*37)%1500:(k*37)%1500;
 if(mode.includes('w')){const t=db2.transaction('s','readwrite');lng.forEach((x,i)=>t.objectStore('s').put({timestamp:new Date(),contents:x},'l'+i));}
 if(mode.includes('b'))for(let i=0;i<150;i++)new Blob([new Uint8Array(2000)]);
 let r=null; if(k%2&&!mode.includes('n')){gc();spin(u);r=all();}else{r=all();spin(u);gc();}
 await use(r);r=null;
 if(k%10===9)fetch('/r?'+k);if(k%200===499)console.log('freed '+freed+' of '+(k+1)*parts);}}
else if(mode.startsWith('gc')){let J=await joined();await J.slice(0,10).arrayBuffer();let hold=null;if(mode==='gchold')hold=await all();
for(let k=0;k<rounds;k++){ gc(); const d=k%12; if(d)await new Promise(r=>setTimeout(r,d-1));
 const p=await all(); if(mode==='gceach'){for(const x of p)await new Response(x.blob).arrayBuffer();} else if(mode==='gcslice'){await p[0].blob.slice(0,4096).arrayBuffer();} else {const b=new Blob(p.map(x=>x.blob));await b.slice(0,4096).arrayBuffer();if(mode!=='gcnokeep')J=b;}
 fetch('/r?'+k);await new Promise(r=>setTimeout(r,5));}}
else for(let k=0;k<rounds;k++){const t=db.transaction('s','readonly').objectStore('s');const got=(await all()).map(x=>x.blob);
 if(mode==='join'){const b=new Blob(got);await b.slice(0,4096).arrayBuffer();if(k%2)await b.slice(b.size-4096).arrayBuffer();}
 if(mode==='each'){await got[0].slice(0,4096).arrayBuffer();await got[parts-1].slice(0,4096).arrayBuffer();}
 if(mode==='joinafter'){for(const g of got)await g.slice(0,1).arrayBuffer();const b=new Blob(got);await b.slice(0,4096).arrayBuffer();}
 fetch('/r?'+k);await new Promise(r=>setTimeout(r,20));}
await fetch('/done');</script>`;
const s=http.createServer((r,a)=>{if(r.url==='/done'){a.end();end('done');return;} if(r.url.startsWith('/r')){n=+r.url.slice(3)+1;a.end();return;} a.setHeader('content-type','text/html');a.end(page);}); await new Promise(r=>s.listen(0,'127.0.0.1',r));
const P=join(tmpdir(),'blob_join_'+process.pid),E=P+'.err'; const c=spawn(chromium.executablePath(),['--headless=new','--no-sandbox','--enable-logging=stderr','--js-flags=--expose-gc','--user-data-dir='+P,`http://127.0.0.1:${s.address().port}/`],{stdio:['ignore','ignore',openSync(E,'w')]});
const iv=setInterval(()=>{if(/Terminating render/.test(readFileSync(E,'utf8')))end('KILLED: '+/Received bad user message: .*/.exec(readFileSync(E,'utf8'))?.[0]);},300); const why=await Promise.race([done,new Promise(r=>setTimeout(()=>r('timeout'),+(process.env.T??90000)))]);
console.log((readFileSync(E,'utf8').match(/freed \d+ of \d+/g)??[]).at(-1),mode,'parts',parts,'rounds done',n,why); clearInterval(iv);c.kill();await new Promise(r=>setTimeout(r,500));s.close();s.closeAllConnections();rmSync(P,{recursive:true,force:true});if(n===0)console.log(readFileSync(E,'utf8').split('\n').filter(l=>!/dbus|soda/.test(l)).slice(0,8).join('\n'));rmSync(E,{force:true});process.exit(0);

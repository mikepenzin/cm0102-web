// The small page of blob_join.mjs, second form: who reads, who holds. NODE_PATH=$(npm root -g) node blob_join2.mjs <how> <hold> <parts> [tabs]
// how: join | one (a join of parts read, parts=1) | slice (a part cut, not joined) | worker (the read and join in a worker)
// hold: none | list (the last read's handles in a list) | port (in the queue of a message port that nobody reads) | other (only the first tab holds)
import http from 'node:http'; import {spawn} from 'node:child_process'; import {rmSync,openSync,readFileSync} from 'node:fs'; import {createRequire} from 'node:module'; import {tmpdir} from 'node:os';
const {chromium}=createRequire(process.env.NODE_PATH+'/')('playwright'); const [how,hold,parts,tabs=1]=[process.argv[2],process.argv[3],+process.argv[4],+(process.argv[5]??1)];
const n={},code=`
const cfg=${JSON.stringify({how,hold,parts,SZ:+(process.env.SZ??4000)})};
const open=()=>new Promise(r=>{const o=indexedDB.open('v');o.onupgradeneeded=()=>o.result.createObjectStore('s');o.onsuccess=()=>r(o.result);});
const run=async(tab)=>{const db=await open();const put=(v,k)=>new Promise((ok,no)=>{const t=db.transaction('s','readwrite');t.objectStore('s').put(v,k);t.oncomplete=ok;t.onabort=()=>no(t.error)});
const all=()=>new Promise((ok,no)=>{const r=db.transaction('s','readonly').objectStore('s').getAll(IDBKeyRange.bound('p:','p:z'));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const spin=u=>{const e=performance.now()+u/1000;while(performance.now()<e);};let J=null,list=null,port=null;const holds=cfg.hold!=='none'&&(cfg.hold!=='other'||tab==='0');
const keep=(p)=>{const b=p.map(x=>x.blob);if(cfg.hold==='port'){const c=new MessageChannel();c.port1.postMessage(b);const old=port;port=c;if(old){old.port1.close();old.port2.close();}}else list=b;};
const use=async(r)=>{const p=await r;if(holds)keep(p);if(cfg.how==='slice'){J=p.map(x=>x.blob.slice(0,64));await J[0].arrayBuffer();}else{const b=new Blob(p.map(x=>x.blob));await b.slice(0,64).arrayBuffer();J=b;}};
for(let i=0;i<8;i++)self.setInterval?.(()=>new Blob(['x']),4);
for(let k=0;;k++){let r=all();spin(300+(k*37)%1500);gc();await use(r);r=null;if(k%10===9)fetch('/r?'+tab+'&'+k);if(holds&&list&&!list.length)console.log(1);}};
`;
const page=`<script type=module>${code}
if(location.search==='?seed'){const db=await open();for(let i=0;i<cfg.parts;i++)await new Promise((ok,no)=>{const t=db.transaction('s','readwrite');t.objectStore('s').put({part:true,blob:new Blob([new Uint8Array(cfg.SZ).fill(i)])},'p:'+String(i).padStart(6,'0'));t.oncomplete=ok;t.onabort=()=>no(t.error)});db.close();
 for(let i=1;i<${tabs};i++)window.open('/?'+i);location.href='/?0';}
else if(cfg.how==='worker')new Worker('/w.js?'+location.search.slice(1)); else run(location.search.slice(1));</script>`;
const s=http.createServer((r,a)=>{if(r.url.startsWith('/r?')){const [t,k]=r.url.slice(3).split('&');n[t]=+k+1;a.end();return;} a.setHeader('content-type',r.url.startsWith('/w.js')?'text/javascript':'text/html');a.end(r.url.startsWith('/w.js')?code+'run(location.search.slice(1));':page);}); await new Promise(r=>s.listen(0,'127.0.0.1',r));
const P=tmpdir()+'/br2_'+process.pid,E=P+'.err'; const c=spawn(process.env.CHROME??chromium.executablePath(),['--headless=new','--no-sandbox',...(process.env.LDB?['--disable-field-trial-config','--disable-features=IdbSqliteOnDiskRollout,IdbSqliteBackingStore']:[]),'--disable-popup-blocking','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--enable-logging=stderr','--js-flags=--expose-gc','--user-data-dir='+P,`http://127.0.0.1:${s.address().port}/?seed`],{stdio:['ignore','ignore',openSync(E,'w')]});
const t0=Date.now();let why='lives';while(Date.now()-t0<+(process.env.T??45000)){await new Promise(r=>setTimeout(r,300));const e=/Received bad user message: .*/.exec(readFileSync(E,'utf8'));if(e){why='ENDED after '+Math.round((Date.now()-t0)/1000)+' s: '+e[0].slice(27);break;}}
console.log(how,'hold',hold,'parts',parts,'tabs',tabs,'| reads',Object.values(n).join('+')||0,'|',why);c.kill('SIGKILL');await new Promise(r=>setTimeout(r,300));rmSync(P,{recursive:true,force:true,maxRetries:5});rmSync(E,{force:true});process.exit(0);

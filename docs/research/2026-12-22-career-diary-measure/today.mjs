import { openAsBlob } from 'node:fs';
const [,,mode,f]=process.argv;const blob=await openAsBlob(f);const C=await import('../../../web/career.js');const {SaveFile,SaveGame}=await import('../../../web/savedit.js');const G=await import('./pieces.mjs');
global.gc();const base=process.memoryUsage(),b0=base.arrayBuffers+base.heapUsed;let peak=0;const see=()=>{const m=process.memoryUsage();peak=Math.max(peak,m.arrayBuffers+m.heapUsed-b0);};
// sampled at every allocation of a big typed array, garbage collected first, so the peak is of live bytes
const U=globalThis.Uint8Array;let last=0;const live=()=>{const t=Date.now();if(t-last<150)return;last=t;global.gc();see();};
const orig=Blob.prototype.arrayBuffer;Blob.prototype.arrayBuffer=async function(){const r=await orig.call(this);live();return r;};
const {performance}=await import('node:perf_hooks');let t=performance.now();let out;
const mb=(n)=>Math.round(n/2**20);
if(mode==='light'){out=await C.openSeasons(blob);const m=out.managers().at(-1);out.s=out.seasons(m.id).length;}
if(mode==='open'){out=await C.openCareer(blob);}
if(mode==='review'||mode==='all'){out=await C.openCareer(blob);const m=out.managers().at(-1),ss=out.seasons(m.id).filter(x=>!x.running);t=performance.now();for(const s of mode==='all'?ss:ss.slice(0,1))out.review(m.id,s.year);}
if(mode==='flight'){const file=await SaveFile.open(blob);await file.load(['index.dat','staff.dat']);out=await G.finishes(file,file.member('staff.dat').size/110-1);}
if(mode==='fall'){const file=await SaveFile.open(blob);const row=file.member('staff.dat').size/110-1;const s=(await G.finishes(file,row)).out;const map=new Map(s.map(x=>[x.year-1,x.club]));const p=await G.people(file,map);see();const fx=await G.fixtures(file,new Set(map.values()));out={p,fx};
 if(process.env.CMP){const c=await C.openCareer(blob),m=c.managers().at(-1);let ok=1;for(const x of c.seasons(m.id).filter(x=>!x.running)){const a=c.people(x.club,x.year),b=p.get(x.year);const key=(v)=>v.map(q=>q.slice?q[1]+'/'+q[2]+'/'+q[4]:`${q.apps}/${q.goals}/${q.mom}`).sort().join();if(a.players.length!==b.players.length||key(a.players)!==key(b.players)){ok=0;console.log('diff',x.year,a.players.length,b.players.length);}}console.log('same players',ok,'fixtures',c.fixtures().filter(q=>q.home===42||q.away===42).length,fx.out.length);}}
const ms=performance.now()-t;global.gc();see();console.log(f,mode,'ms',Math.round(ms),'peak MB',mb(peak));if(out)global.keep=out;

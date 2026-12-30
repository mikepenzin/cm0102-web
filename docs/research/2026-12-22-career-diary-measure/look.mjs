import { openAsBlob } from 'node:fs';import { createHash } from 'node:crypto';
const [,,f]=process.argv;const blob=await openAsBlob(f);const {SaveFile}=await import('../../../web/savedit.js');const G=await import('./pieces.mjs');
global.gc();const b=process.memoryUsage(),b0=b.arrayBuffers+b.heapUsed;let peak=0,last=0;const see=()=>{global.gc();const m=process.memoryUsage();peak=Math.max(peak,m.arrayBuffers+m.heapUsed-b0);};
const orig=Blob.prototype.arrayBuffer;let bytes=0;Blob.prototype.arrayBuffer=async function(){const r=await orig.call(this);bytes+=r.byteLength;const t=Date.now();if(t-last>150){last=t;see();}return r;};
const t0=performance.now();const file=await SaveFile.open(blob);const row=file.member('staff.dat').size/110-1;
const s=(await G.finishes(file,row)).out;const t1=performance.now();
const map=new Map(s.map(x=>[x.year-1,x.club]));
const li=await G.whole(file,'club history.dat'),lh=await G.whole(file,'club league history.tmp'),ch=await G.whole(file,'club_comp_history.dat');see();
const h=createHash('sha256');let rows=0;const dv=new DataView(lh.buffer);for(let o=0;o+25<=lh.length;o+=25)if(dv.getInt32(o,true)===s[0].comp&&dv.getInt16(o+4,true)===s[0].year-1){h.update(lh.subarray(o,o+21));rows++;}
const fx=await G.fixtures(file,new Set(map.values()));see();const t2=performance.now();
console.log(f,'finishes',Math.round(t1-t0),'ms; with results',Math.round(t2-t0),'ms; peak',Math.round(peak/2**20),'MB; read from the file',Math.round(bytes/2**20),'MB; table rows in the mark',rows,h.digest('hex').slice(0,8));

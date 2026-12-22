// throwaway: the career's facts read in pieces (1 MB of raw at a time), never a member whole
import { SaveFile } from '../../../web/savedit.js';
const RAW=1<<20, OUT=1<<20;
export class Stream{ // decoded bytes of a member, in pieces
  constructor(file,name){const m=file.member(name);this.blob=m.raw;this.size=m.size;this.rle=file.compressed;this.at=0;this.raw=null;this.i=0;this.run=0;this.v=0;this.done=0;this.out=new Uint8Array(OUT);}
  async next(){ if(this.done>=this.size)return null; const out=this.out;let o=0;const max=Math.min(OUT,this.size-this.done);
    while(o<max){ if(this.run){const n=Math.min(this.run,max-o);out.fill(this.v,o,o+n);o+=n;this.run-=n;continue;}
      if(!this.raw||this.i>=this.raw.length){ if(this.at>=this.blob.size)throw new Error('short');const half=this.half;this.raw=new Uint8Array(await this.blob.slice(this.at,this.at+RAW).arrayBuffer());this.at+=this.raw.length;this.i=0; if(half){this.run=half;this.v=this.raw[this.i++];this.half=0;continue;}}
      if(!this.rle){const n=Math.min(max-o,this.raw.length-this.i);out.set(this.raw.subarray(this.i,this.i+n),o);o+=n;this.i+=n;continue;}
      const raw=this.raw,L=raw.length;let i=this.i;
      while(o<max&&i<L){const b=raw[i++];if(b<0x81)out[o++]=b;else{if(i>=L){this.half=b-0x80;break;}this.v=raw[i++];this.run=b-0x80;break;}}
      this.i=i;}
    this.done+=o;return out.subarray(0,o);}
}
// fixed records of n bytes: fn(dv, bytes, offset in piece, index)
export async function records(st,n,fn,skip=0){let carry=new Uint8Array(0),k=0,p;
  while((p=await st.next())){let b=p;if(carry.length){b=new Uint8Array(carry.length+p.length);b.set(carry);b.set(p,carry.length);}
    const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);let o=skip;skip=0;for(;o+n<=b.length;o+=n)fn(dv,b,o,k++);carry=b.slice(o);}}
export async function whole(file,name){const s=new Stream(file,name),out=new Uint8Array(s.size);let o=0,p;while((p=await s.next())){out.set(p,o);o+=p.length;}return out;}
const dvo=(b)=>new DataView(b.buffer,b.byteOffset,b.byteLength);
export async function finishes(file,staffRow){ // light: the manager's kind-10 entries, one pass by his list
  const np=file.member('nonplayer.dat').size/0x44, at=(np+16)*0xd2+staffRow*8, idx=await whole(file,'staff records.dat'), iv=dvo(idx);
  let want=iv.getInt32(at,true);const last=iv.getInt32(at+4,true),out=[];let passes=0;
  while(want>=0&&passes<20){passes++;const from=want;let base=0;
    await records(new Stream(file,'staff history.tmp'),0x39,(dv,b,o,k)=>{ if(k*0x39!==want)return; if(b[o+12]===10)out.push({day:dv.getInt16(o,true),year:dv.getInt16(o+2,true),club:dv.getInt32(o+8,true),comp:dv.getInt32(o+13,true),pos:dv.getInt32(o+0x15,true)}); want=want===last?-1:dv.getInt32(o+0x35,true);});
    if(want===from)break;}
  return {out,passes};}
export async function people(file,seasons){ // seasons: Map year -> club
  const ps=await whole(file,'player stats.dat'),pv=dvo(ps),N=file.member('player stats history.tmp').size/0x2f|0;
  const next=new Int32Array(N),clubs=new Int32Array(N),lg=new Map(),fee=new Map();
  await records(new Stream(file,'player stats history.tmp'),0x2f,(dv,b,o,k)=>{const y=dv.getInt16(o,true),c=dv.getInt32(o+2,true);next[k]=dv.getInt32(o+0x2b,true)/0x2f;clubs[k]=c;const mine=seasons.get(y);if(mine===undefined)return;
    if(c===mine&&b[o+0x2a]>>3===2)lg.set(k,[y,b[o+6],b[o+8],dv.getInt16(o+20,true),b[o+19]]);const f=dv.getInt32(o+0x26,true);if(f>=0&&!(b[o+0x2a]&7))fee.set(k,[y,f]);});
  const e0=8+pv.getInt32(4,true)*32,M=pv.getInt32(e0,true),out=new Map([...seasons.keys()].map(y=>[y,{players:[],signings:[],sales:[]}]));
  for(let d=0;d<M;d++){const e=e0+4+d*0x27;let o=pv.getInt32(e+0x18,true),g=0;const last=pv.getInt32(e+0x1c,true)/0x2f;if(o<0)continue;const L=[];for(o/=0x2f;o>=0&&o<N&&g++<4000;o=next[o]){L.push(o);if(o===last)break;}
    const per=new Map();L.forEach((k,i)=>{const l=lg.get(k);if(l){per.set(l[0],l);}const f=fee.get(k);if(f){const S=out.get(f[0]),me=seasons.get(f[0]);let j=i+1;while(j<L.length&&clubs[L[j]]===clubs[k])j++;const nx=j<L.length?clubs[L[j]]:undefined;if(nx===me&&clubs[k]!==me)S.signings.push([d,f[1]]);if(clubs[k]===me&&nx!==undefined)S.sales.push([d,f[1]]);}});
    for(const [y,l] of per)if(l[1])out.get(y).players.push([d,...l.slice(1)]);}
  return out;}
export async function fixtures(file,clubs){const st=new Stream(file,'fixtures_#.tmp.parts');let buf=new Uint8Array(0),out=[],n=0,left=0;
  const get=async(k)=>{while(buf.length<k){const p=await st.next();if(!p)return null;const b=new Uint8Array(buf.length+p.length);b.set(buf);b.set(p,buf.length);buf=b;}const r=buf.subarray(0,k);buf=buf.subarray(k);return r;};
  await get(12);for(;;){const h=await get(4);if(!h)break;const nm=dvo(h).getUint32(0,true);await get(nm+4);const c=dvo(await get(4)).getInt32(0,true);for(let i=0;i<c;){if(buf.length<0x4f)buf=buf.slice();const r=await get(Math.min((c-i)*0x4f,Math.max(1,Math.floor(buf.length/0x4f))*0x4f));const dv=dvo(r);for(let o=0;o<r.length;o+=0x4f,i++){n++;const H=dv.getInt32(o+12,true),A=dv.getInt32(o+16,true);if((clubs.has(H)||clubs.has(A))&&dv.getInt8(o+0x43)>=0)out.push(r.slice(o,o+0x4f));}}}
  return {n,out};}

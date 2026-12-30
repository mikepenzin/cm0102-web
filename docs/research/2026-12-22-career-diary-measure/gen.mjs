// a stand-in save of a full-world career: node gen.mjs seasons out
import { encodeRuns } from '../../../web/savedit.js';
import { openSync, writeSync, closeSync } from 'node:fs';
const S=+process.argv[2], out=process.argv[3];
let seed=7; const R=(n)=>{seed=(Math.imul(seed,1103515245)+12345)>>>0; return ((seed>>>8)%n);};
const P=60000, NPL=30000, STAFF=P+NPL+16, CL=13000, MEM=[];
const add=(n,b)=>{const u=new Uint8Array(b.buffer,b.byteOffset,b.byteLength); MEM.push([n,u.length,encodeRuns(u)]);};
const names=(n,p)=>{const b=Buffer.alloc(n*60); for(let i=0;i<n;i++){b.write(p+i,i*60,'latin1');b.writeInt32LE(i,i*60+0x33);} return b;};
const F=20000,SN=70000,CN=3000;
const staff=Buffer.alloc(STAFF*110);
for(let i=0;i<STAFF;i++){const o=i*110;staff.writeInt32LE(i,o);staff.writeInt32LE(R(F),o+4);staff.writeInt32LE(R(SN),o+8);staff.writeInt32LE(0,o+12);staff.writeInt32LE(i<P?R(3000):-1,o+0x39);staff.writeInt32LE(i<P?i:-1,o+0x61);for(let k=0x52;k<0x60;k++)staff[o+k]=R(20);if(i>=STAFF-16){staff.writeInt32LE(F,o+4);staff.writeInt32LE(SN,o+8);}}
const MAN=STAFF-1; staff.writeInt32LE(1,MAN*110+4);staff.writeInt32LE(1,MAN*110+8);staff.writeInt32LE(42,MAN*110+0x39);
const player=Buffer.alloc(P*70);for(let i=0;i<player.length;i++)player[i]=R(30);
const clubs=Buffer.alloc(CL*581);for(let i=0;i<CL;i++){clubs.writeInt32LE(i,i*581);clubs.write('Club '+i,i*581+4,'latin1');for(let k=100;k<400;k++)clubs[i*581+k]=R(256);}
const nat=Buffer.alloc(290);
const idx=Buffer.alloc(8+22*0x43);let k=0;
const T=(id,f,c,b)=>{const o=8+k++*0x43;idx.write(f,o,'latin1');idx.writeInt32LE(id,o+0x33);idx.writeInt32LE(c,o+0x37);if(b)add(f,b);};
T(6,'staff.dat',STAFF,staff);T(10,'player.dat',P,player);
const fn=names(F+1,'Fa'),sn=names(SN+1,'Sb');fn.fill(0,F*60);sn.fill(0,SN*60);const cn=names(CN,'Cc');cn.fill(0,0,60);
T(13,'first_names.dat',F+1,fn);T(14,'second_names.dat',SN+1,sn);T(15,'common_names.dat',CN,cn);
T(0,'club.dat',CL,clubs);T(1,'nat_club.dat',0,Buffer.alloc(0));T(4,'nation.dat',1,nat);
const comp=Buffer.alloc(300*107);for(let i=0;i<300;i++){comp.writeInt32LE(i,i*107);comp.write('Comp '+i,i*107+4,'latin1');}
T(9,'club_comp.dat',300,comp);for(let i=0;i<21;i++){if(k<22)T(100+i,'x'+i,0,null);}
add('index.dat',idx);
const g=Buffer.alloc(8000);g.writeInt16LE(190,0xf85);g.writeInt16LE(2001+S,0xf87);add('general.dat',g);
add('nonplayer.dat',Buffer.alloc(NPL*68,3));
// staff history: 2 entries a player + 40k others a season; manager's kind 10 each season
const perS=80000, SH=Buffer.alloc((5000+perS*S+S*60)*0x39);let n=0;const mlist=[];
const node=()=>{const o=n++*0x39;SH.writeInt16LE(R(365),o);SH.writeInt32LE(R(3000),o+8);SH[o+12]=20+R(60);for(let q=13;q<37;q+=4)SH.writeInt32LE(R(2)?R(100000):-1,o+q);SH.writeInt32LE(Math.min(n*0x39+0x39*R(5000),2e9),o+0x35);return o;};
for(let i=0;i<5000;i++)SH.writeInt16LE(1995,node()+2);
for(let s=0;s<S;s++){for(let i=0;i<perS;i++)SH.writeInt16LE(2002+s,node()+2);for(let q=0;q<60;q++){const o=node();SH.writeInt16LE(2002+s,o+2);SH.writeInt16LE(140,o);if(q===59){SH[o+12]=10;SH.writeInt32LE(42,o+8);SH.writeInt32LE(7,o+13);SH.writeInt32LE(1+R(5),o+0x15);}mlist.push(o);}}
for(let i=0;i<mlist.length;i++)SH.writeInt32LE(i+1<mlist.length?mlist[i+1]:-1,mlist[i]+0x35);
add('staff history.tmp',SH);
const rec=Buffer.alloc((NPL+16)*0xd2+STAFF*8+CL*8,0xff);rec.writeInt32LE(mlist[0],(NPL+16)*0xd2+MAN*8);rec.writeInt32LE(mlist.at(-1),(NPL+16)*0xd2+MAN*8+4);add('staff records.dat',rec);
// league rows: 3000 clubs
const LH=Buffer.alloc(3000*S*0x19),CI=Buffer.alloc(4+CL*16,0xff);CI.writeInt32LE(CL,0);
for(let s=0;s<S;s++)for(let c=0;c<3000;c++){const i=s*3000+c,o=i*0x19;LH.writeInt32LE(c===42?7:(c<60&&c>41)?7:10+(c%200),o);LH.writeInt16LE(2001+s,o+4);LH[o+6]=c===42?SH.readInt32LE(mlist[s*60+59]+0x15)-1:c%20;for(let q=7;q<21;q++)LH[o+q]=R(60);LH.writeInt32LE(s+1<S?(i+3000)*0x19:-1,o+0x15);if(s===0)CI.writeInt32LE(o,4+c*16);if(s===S-1)CI.writeInt32LE(o,8+c*16);}
add('club league history.tmp',LH);add('club history.dat',CI);
const CH=Buffer.alloc((8000+S*400)*26);for(let i=0;i<CH.length/26;i++){const o=i*26;CH.writeInt32LE(i,o);CH.writeInt32LE(i<8000?R(300):(i-8000)%400%300,o+4);CH.writeUInt16LE(i<8000?1950+R(51):2002+((i-8000)/400|0),o+8);CH.writeInt32LE(R(12)?R(3000):42,o+10);CH.writeInt32LE(R(3000),o+14);}add('club_comp_history.dat',CH);
// player stats history
const per=350000,N0=50000,N=N0+per*S,PH=Buffer.alloc(N*0x2f),head=new Int32Array(P).fill(-1),tail=new Int32Array(P).fill(-1);
for(let i=0;i<N;i++){const o=i*0x2f,s=i<N0?-1:((i-N0)/per|0),p=R(P),cat=i<N0?2:[2,2,3,2,4,1][R(6)];PH.writeInt16LE(s<0?1995+R(6):2001+s,o);PH.writeInt32LE(p<30?42:(p%3000),o+2);PH[o+6]=R(38)+1;PH[o+7]=R(5);PH[o+8]=R(12);PH[o+12]=R(8);PH[o+15]=R(12);PH[o+16]=R(12);PH[o+19]=R(6);PH.writeInt16LE(PH[o+6]*7,o+20);for(let q=22;q<34;q+=2)PH.writeInt16LE(R(900),o+q);PH.writeInt32LE(R(15)?-1:R(9e6),o+0x26);if(R(5)<3)PH.fill(0,o+8,o+0x26);PH[o+0x2a]=cat*8;PH.writeInt32LE(-1,o+0x2b);if(tail[p]>=0)PH.writeInt32LE(o,tail[p]+0x2b);else head[p]=o;tail[p]=o;}
add('player stats history.tmp',PH);
const NR=100000,PS=Buffer.alloc(12+NR*32+P*0x27,0xff);PS.writeInt32LE(NR,4);for(let i=8;i<8+NR*32;i++)PS[i]=R(3)?0:R(200);PS.writeInt32LE(P,8+NR*32);for(let p=0;p<P;p++){const e=12+NR*32+p*0x27;PS.writeInt32LE(head[p],e+0x18);PS.writeInt32LE(tail[p],e+0x1c);}add('player stats.dat',PS);
// fixtures: 65,000 a calendar year
const files=[];for(let s=0;s<=S;s++){const c=65000,b=Buffer.alloc(4+c*0x4f);b.writeInt32LE(c,0);for(let i=0;i<c;i++){const o=4+i*0x4f;b.writeInt32LE(R(300),o);b.writeInt32LE(i%1200===0?42:R(3000),o+0xc);b.writeInt32LE(R(3000),o+0x10);for(let q=0x14;q<0x28;q+=4)b.writeInt32LE(R(3)?-1:R(99999),o+q);b.writeInt16LE(2001+s,o+0x28);b.writeInt16LE(R(365),o+0x2a);for(let q=0x2c;q<0x43;q++)b[o+q]=R(3)?0:R(99);b[o+0x43]=R(5);b[o+0x44]=R(4);}files.push([`fixtures_${2001+s}.tmp`,b]);}
const hd=Buffer.alloc(12);hd.write('BEPARTS1');hd.writeUInt32LE(files.length,8);
add('fixtures_#.tmp.parts',Buffer.concat([hd,...files.flatMap(([nm,b])=>{const h=Buffer.alloc(8+nm.length);h.writeUInt32LE(nm.length);h.write(nm,4);h.writeUInt32LE(b.length,4+nm.length);return[h,b];})]));
const target=+(process.argv[4]||0)*2**20;const used=0x416ec+MEM.reduce((a,m)=>a+m[2].length,0);
if(target>used)MEM.push(['match_stats_matches.tmp',target-used,new Uint8Array(target-used)]);
const H=Buffer.alloc(0x416ec);H.writeInt32LE(2,0);H.writeInt32LE(MEM.length,8);let at=H.length;const fd=openSync(out,'w');
MEM.forEach((m,i)=>{const o=12+i*0x10c;H.writeUInt32LE(at,o);H.writeUInt32LE(m[1],o+4);H.write(m[0],o+8,'latin1');at+=m[2].length;});
writeSync(fd,H);for(const m of MEM){let q=0;while(q<m[2].length)q+=writeSync(fd,m[2],q,Math.min(2**28,m[2].length-q));}closeSync(fd);
for(const m of MEM)if(m[1]>1e6)console.log(m[0],(m[2].length/2**20).toFixed(1),'MB raw',(m[1]/2**20).toFixed(1),'MB unpacked');console.log('file',(at/2**20).toFixed(0));

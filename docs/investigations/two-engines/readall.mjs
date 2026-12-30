import fs from 'fs';
const W = new URL("../../../web/", import.meta.url).href;
const {SquadReader}=await import(W+'squadread.js'); const {SaveGame,SaveFile,humanManagers}=await import(W+'savedit.js');
for (const f of process.argv.slice(2)) { try {
  const blob=await fs.openAsBlob(f);
  const r=await SquadReader.open(blob); const p=await r.peek(); const x=await r.facts();
  const g=new SaveGame(new Uint8Array(await blob.arrayBuffer())); const pl=g.players();
  // European state +0x6d by club, and squads
  const s=g.staff, eu=new Map(), sq=new Map(); let odd=0;
  for (const q of pl) { sq.set(q.clubId,(sq.get(q.clubId)||0)+1); const e=s.b[q.row*110+0x6d]; if (e===2) eu.set(q.clubId,(eu.get(q.clubId)||0)+1); if (![0,1,2,4,8,16].includes(e)) odd++; }
  sq.delete(-1); const m=[...eu.values()]; const h={}; for (const n of m) if (n>=20) h[n]=(h[n]||0)+1;
  console.log(f, JSON.stringify(p.date), p.managers.map(z=>z.name+'/'+z.clubName).join(), 'people',p.people,'players',pl.length,'largest squad',Math.max(...sq.values()),'registered',JSON.stringify(h),'odd states',odd);
 } catch(e) { console.log(f,'ERROR',e.message); } }

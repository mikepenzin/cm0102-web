// node arming.mjs ROOT stale|live|repeat|expired|toggle|race
// Local host, real relay, real page module. Only the logical clock and heartbeat scheduling are controlled.
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {resolve,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [root='.',mode='stale']=process.argv.slice(2);
const pkg=name=>import(pathToFileURL(resolve(root,'web',name)));
const {createOnline:createRelay}=await pkg('online.mjs');
const {createOnline}=await pkg('online.js');
const {signPass,signPcPass}=await pkg('onlinepass.mjs');
const secret=randomBytes(32).toString('hex'),subject=randomBytes(16).toString('hex');
let clock=Date.now();
const now=()=>clock,loop='127.0.0.1';
const relay=createRelay({secret,trustProxy:false,log:()=>{},now,
  pc:{address:loop,arm:'https://pc.localhost',proxyProto:true}});
relay.server.listen(0,loop);await once(relay.server,'listening');
const base='http://'+loop+':'+relay.server.address().port;
const hosts=[];
const report={root:basename(root),mode};
const until=async f=>{for(let i=0;i<600;i++){if(f())return;await sleep(5);}throw Error('timeout');};
async function start(id,enabled=true,changeDuringPost=false){
  let beat,flipped=false,count=0;
  const page=createOnline({base,now,storage:null,hostPass:async()=>{
    count++;
    return {pass:signPass(secret,subject,now()),pcPass:signPcPass?.(secret,subject,now())};
  },setTimeout:(f,delay)=>{if(delay===30000 && f.name==='beat'){beat=f;return;}return setTimeout(f,delay);},
  fetch:async(url,opts)=>{
    const response=await fetch(url,opts);
    if(changeDuringPost&&!flipped&&url===base+'/v1/games'&&opts.method==='POST'){
      flipped=true; page.configure({plainPc:true,pcAddress:true});
    }
    return response;
  }});
  hosts.push(page);
  page.configure({enabled:true,plainPc:enabled||changeDuringPost,pcAddress:enabled});
  page.lobbyHost(JSON.stringify({gameId:'probe-game-'+id,name:'Test League',hostName:'Host',version:'r100',
    database:'Original',season:2001,day:'2001-07-14',humanClubs:['Leeds'],freeSeats:3,managersOnline:1}));
  await until(()=>page.lobbyState().state===2);
  const {code,token}=page.lobbyState();
  page.relayHost(code,token);
  await until(()=>{const g=JSON.parse(relay.dump()).find(x=>x.code===code);return g?.host&&!g.awayUntil;});
  const url=base+'/v1/games/'+code;
  return {page,code,beat:async()=>{assert.equal(typeof beat,'function');await beat();},
    passes:()=>count,offered:async()=>Boolean((await page.pcGame(code))?.pcAddress),
    arm:async()=>{const res=await fetch(url+'/pc',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      const j=await res.json();return j.error||res.status;},
    close:async()=>{const res=await fetch(url,{method:'DELETE',headers:{Authorization:'Bearer '+token}});assert.equal(res.status,200);page.stop();}};
}
try{
  if(mode==='toggle'||mode==='race'){
    const a=await start(1,false,mode==='race');
    if(mode==='toggle'){
      // Six hours of uninterrupted hosting. Each beat keeps the game registered.
      for(let n=0;n<720;n++){clock+=30000;await a.beat();}
      a.page.configure({plainPc:true,pcAddress:true});
    }
    clock+=30000;await a.beat();
    report.first=await a.offered();
    clock+=30000;await a.beat();
    report.second=await a.offered();report.passRequests=a.passes();report.arm=await a.arm();
    await checkPlainRoute(a);assert.equal(report.arm,200,'newly enabled game should accept a PC invitation');
  }else{
    const a=await start(1);
    assert.equal(await a.arm(),200);
    if(mode==='stale'||mode==='expired')await a.close();
    report.remainingAfterAction=relay.pc.counts().arms;
    if(mode==='live'||mode==='repeat'){
      clock+=30000;await a.beat();
    }else clock+=mode==='expired'?600000:180000;
    const b=mode==='repeat'?a:await start(2);
    if(mode!=='repeat')assert.notEqual(a.code,b.code);
    report.arm=await b.arm();
    assert.equal(report.arm,mode==='live'?'pc_busy':200,'a live other game alone should hold the address');
  }
  report.result='pass';
}catch(e){report.result='fail';report.reason=e.message.split('\n')[0].slice(0,100);process.exitCode=1;}
finally{console.log(JSON.stringify(report));for(const h of hosts)h.stop();await sleep(20);relay.close();}

// Emulate only the Link companion's relay protocol. Same game, same host, same permission.
async function checkPlainRoute(a){
  const path=base+'/v1/games/'+a.code;
  const res=await fetch(path+'/join',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({client:'plain',name:'Test guest'})});
  report.plainTicket=res.status;
  assert.equal(res.status,200);
  const {ticket}=await res.json();
  const ws=new WebSocket(path.replace('http:','ws:')+'/relay?role=manager&ticket='+encodeURIComponent(ticket));
  ws.binaryType='arraybuffer';
  let first,link;
  ws.onmessage=e=>{if(typeof e.data!=='string')first=Buffer.from(e.data);};
  ws.onerror=()=>{};
  try {
    await until(()=>{link=a.page.relayTake()?.link;return link;});
    assert.equal(a.page.linkPlain(link),1);
    const buf=Buffer.of(1,0,0,0,3);
    assert.equal(a.page.linkSend(link,buf),buf.length);
    await until(()=>first!==undefined);
    assert.deepEqual(first,buf);
    report.plainFrame=true;
  }finally{ws.close();}
}

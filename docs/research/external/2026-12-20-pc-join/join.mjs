// node join.mjs RELAY_ROOT [HOST_ROOT] [MODE] [OPTIONAL_COMPILED_HOST] [OPTIONAL_COMPILED_PC]
// Test the actual page networking code under Node. All sockets stay on loopback.
import assert from 'node:assert/strict';
import net from 'node:net';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {basename,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
const [r='.',h=r,mode='standard',exe,pcExe]=process.argv.slice(2);
const mod=(root,name)=>import(pathToFileURL(resolve(root,'web',name)));
const {createOnline:createRelay}=await mod(r,'online.mjs');
const {createOnline,fetchHostPass}=await mod(h,'online.js');
const {createOnlinePass}=await mod(h,'onlinepass.mjs');
const loop='127.0.0.1';
const listen=async s=>{s.listen(0,loop);await once(s,'listening');return s.address().port;};
const secret=randomBytes(32).toString('hex'),user={sub:randomBytes(12).toString('hex')};
const passes=createOnlinePass({secret,userOf:()=>user,levelOf:()=> 'legend'});
const site=http.createServer(async(req,res)=>{if(!await passes.handle(req,res,new URL(req.url,'http://localhost')))res.writeHead(404).end();});
const origin='http://'+loop+':'+await listen(site);
const relay=createRelay({secret,trustProxy:true,origins:[origin],log:()=>{},
  pc:{address:loop,arm:'https://pc.localhost',proxyProto:true,armSeconds:process.env.CM_ONLINE_PC_ARM_SECONDS}});
const base='http://'+loop+':'+await listen(relay.server),port=await listen(relay.pc.server);
const localFetch=(url,opts={})=>fetch(new URL(String(url).replace('https://pc.localhost',base),origin),
  {...opts,headers:{...opts.headers,Origin:origin}});
const host=createOnline({base,site:origin,hostPass:()=>fetchHostPass(localFetch),fetch:localFetch});
const guest=createOnline({base,site:origin,fetch:localFetch});
const version='0.8.1+90bbb4e4df';
const frame=body=>{const n=Buffer.alloc(4);n.writeUInt32LE(body.length);return Buffer.concat([n,Buffer.from(body)]);};
const screen=Buffer.concat([frame([0,11,12]),frame([2,13]),frame([1,14]),frame([3])]);
const click=frame([6,19,21,23]);
const answer=Buffer.from('BOSMAN OK\n');
const report={relay:basename(r),host:basename(h),client:mode,native:!!exe};
let sock,child,nativePc;
const until=async(fn,label,ms=4000)=>{
  for(const end=performance.now()+ms;performance.now()<end;await sleep(2))if(fn())return;
  throw Error('timeout at '+label);
};
try {
  host.configure({enabled:true,plainPc:true,pcAddress:true});guest.configure({enabled:true});
  host.lobbyHost(JSON.stringify({gameId:'pc-check-0001',name:'Sunday League',hostName:'Host',version,
    database:'Original',season:2001,day:'2001-07-14',humanClubs:['Leeds'],freeSeats:3,managersOnline:1}));
  await until(()=>host.lobbyState().state===2,'register');
  const {code,token}=host.lobbyState();
  host.relayHost(code,token);
  const info=await guest.pcInfo();
  assert.ok(info && (await guest.pcGame(code))?.pcAddress,'no PC offer');
  await sleep(70);
  const a=await guest.armPc(info,code,'');
  assert.ok(a.ok,'arming failed '+(a.error||''));
  assert.equal(relay.pc.counts().arms,1);
  report.armSeconds=a.armSeconds;
  const t=performance.now();
  const hostLive=()=>{const g=JSON.parse(relay.dump())[0];return Boolean(g?.host && !g.awayUntil);};
  relay.server.prependListener('upgrade',(req,socket)=>{
    if(!req.url.includes('role=manager'))return;
    report.upgradeMs=Math.round(performance.now()-t);
    report.liveAtUpgrade=hostLive();
    const end=socket.end;
    socket.end=function(data,...rest){
      if(typeof data==='string'&&data.includes('host_not_connected'))report.refusal='host_not_connected';
      return end.call(this,data,...rest);
    };
  });
  const bosman=['legacy','classic','wide','split','late','pipeline'].includes(mode);
  let pcExit=null;
  let rx=Buffer.alloc(0),closed=false,link=0,fromC=Buffer.alloc(0),exited=null;
  if(pcExe){
    assert.ok(mode==='native'||mode==='native-late');
    report.nativePc=true;
    nativePc=spawn(resolve(pcExe),[String(port),mode==='native-late'?'700':'0'],{stdio:'ignore'});
    nativePc.on('exit',(status,signal)=>{pcExit=status??signal;report.pcExit=pcExit;closed=true;});
  }else{
    sock=net.connect(port,loop);sock.setNoDelay(true);
    sock.on('error',()=>{});sock.on('close',()=>{closed=true;if(mode==='away'&&!report.result)report.endedMs=Math.round(performance.now()-t);});
    sock.on('data',d=>{rx=Buffer.concat([rx,d]);});
    await once(sock,'connect');
    const line=Buffer.from('PROXY TCP4 '+loop+' '+loop+' 4444 6667\r\n');
    const hello=Buffer.from('BOSMAN HELLO 1\nversion=0.8.1\npassword=\n'+(mode==='legacy'?'':'display='+(mode==='wide'?'wide':'classic')+'\n')+'\n');
    if(mode==='early')sock.write(Buffer.concat([line,click]));
    else if(mode==='pipeline')sock.write(Buffer.concat([line,hello,click]));
    else if(mode==='split'){sock.write(Buffer.concat([line,hello.subarray(0,1)]));await sleep(700);sock.write(hello.subarray(1));}
    else if(mode==='late'){sock.write(line);}
    else if(bosman)sock.write(Buffer.concat([line,hello]));
    else if(mode==='fragment'){sock.write(line.subarray(0,7));await sleep(8);sock.write(line.subarray(7));}
    else sock.write(line);
    if(mode==='away'){
      await until(()=>relay.pc.counts().arms===0,'takeArm');
      await sleep(150);
      report.hostDropMs=Math.round(performance.now()-t);
      host._breakHost(false,4100);
      await until(()=>!hostLive(),'host lost');
      await until(()=>hostLive(),'host resumed');
      report.hostBackMs=Math.round(performance.now()-t);
    }
    if(mode==='late')setTimeout(()=>sock.write(hello),700);
  }
  await until(()=>{const a=host.relayTake();link=a?.link||0;return link||closed;},'relayTake');
  report.openMs=link?Math.round(performance.now()-t):null;
  report.consumed=relay.pc.counts().arms===0;
  if(!link)throw Error('closed before host acceptance');
  report.plain=host.linkPlain(link);
  assert.equal(report.plain,1);
  if(exe){
    child=spawn(resolve(exe),[''+report.plain],{stdio:['pipe','pipe','inherit']});
    child.stdout.on('data',d=>fromC=Buffer.concat([fromC,d]));
    child.on('exit',c=>exited=c);
  }
  async function sendScreen(){
    let out=screen;
    if(exe){
      await until(()=>fromC.length>=screen.length,'native wire bytes');
      out=fromC.subarray(0,screen.length);assert.ok(out.equals(screen));fromC=fromC.subarray(screen.length);
    }
    for(const b of out)assert.equal(host.linkSend(link,Uint8Array.of(b)),1);
  }
  if(mode==='idle')await sleep(5500);
  await sendScreen();
  if(!pcExe){
    await until(()=>rx.length>=screen.length+(bosman && mode!=='late'?answer.length:0)||closed,'first screen');
    report.firstMs=Math.round(performance.now()-t);
    if(bosman){
      report.helloOK=rx.subarray(0,answer.length).equals(answer);
      if(!report.helloOK){
        report.screenFirst=rx.subarray(0,screen.length).equals(screen);
        await until(()=>closed,'late close',2000);
        report.closedMs=Math.round(performance.now()-t);
        throw Error('no BOSMAN OK');
      }
      rx=rx.subarray(answer.length);
    }
    assert.ok(rx.equals(screen),'screen frame group mismatch');
    if(!['early','pipeline'].includes(mode)) for(const b of click){sock.write(Buffer.of(b));await sleep(1);}
  }else{
    await until(()=>host.linkAvail(link)>=click.length || pcExit!==null,'native PC response');
    if(pcExit!==null)throw Error('native nc_connect rejected or PC ended early');
  }
  await until(()=>host.linkAvail(link)>=click.length,'first click');
  const received=Buffer.from(host.linkRecv(link,4096,false));
  assert.ok(received.equals(click),'first click differs');
  if(exe)child.stdin.end(received);
  await sendScreen();
  if(pcExe){
    await until(()=>pcExit!==null,'native PC exit');
    assert.equal(pcExit,0);
  }else{
    await until(()=>rx.length>=2*screen.length,'response to click');
    assert.ok(rx.equals(Buffer.concat([screen,screen])),'next frame group differs');
    assert.equal(host.linkAvail(link),0);
  }
  assert.equal(host.relayTake(),null);
  assert.ok(report.consumed);
  if(exe){await until(()=>exited!==null,'native exit');assert.equal(exited,0);}
  report.result='pass';
} catch(e){
  report.result='fail';report.reason=e.message.split('\n')[0].slice(0,90);process.exitCode=1;
} finally {
  console.log(JSON.stringify(report));
  sock?.destroy();child?.kill();nativePc?.kill();host.stop();guest.stop();await sleep(15);relay.close();site.close();site.closeAllConnections();
}

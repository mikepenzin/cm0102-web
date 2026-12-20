import { z } from 'zod';
import { Readable } from 'node:stream';

// Adapter for the existing panel handlers. Only server-defined tools choose routes.
// The user has already passed OAuth validation. Never forward client headers.
export function panelApi(route,services){
  return user=>async(path,method='GET',data,type='application/json')=>{
    const url=new URL('/api/admin/'+path,'https://internal');
    if(!url.pathname.startsWith('/api/admin/'))throw Error('invalid path');
    const bytes=Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data??{}));
    const req=Object.assign(Readable.from([bytes]),{method,url:url.pathname+url.search,
      headers:{'x-cm':'1','content-length':String(bytes.length),'content-type':type,host:'internal'}});
    let status,result;
    const res={writeHead(n){status=n;},end(b){result=b?JSON.parse(String(b)):{};}};
    await route(req,res,url,{...services,cloud:{...services.cloud,liveUserOf:async()=>user}});
    if(!(status>=200&&status<300))throw Object.assign(Error('panel request failed'),{status});
    return result;
  };
}
const day=86400000, range={days:z.union([z.literal(7),z.literal(30),z.literal(90)]).default(30)};
const levels=['free','supporter','squad','legend'];
const level=p=>p.kind==='account'?p.plan?.level??(p.cloud?'squad':'free'):null;
const counts=arr=>Object.fromEntries([...Map.groupBy(arr,x=>x)].map(([k,v])=>[k,v.length]));
function overview(data,entries,days){
  const {totals:t,people,reports,languages,at}=data;
  const end=Date.parse(data.days.at(-1)?.day??at.slice(0,10));
  const byDay=new Map(data.days.map(d=>[d.day,d]));
  const all=Array.from({length:days*2},(_,i)=>{
    const key=new Date(end-(2*days-i-1)*day).toISOString().slice(0,10);
    return byDay.get(key)??{day:key,active:0,new:0,reports:0,seconds:0,none:true};
  });
  const summary=rows=>rows.reduce((a,d)=>({active:a.active+d.active/days,hours:a.hours+d.seconds/3600,new:a.new+d.new,reports:a.reports+d.reports}),{active:0,hours:0,new:0,reports:0});
  const daily=all.slice(days),current=summary(daily),previous=data.days[0]?.day<=all[0].day?summary(all.slice(0,days)):null;
  const changes=previous&&Object.fromEntries(Object.keys(current).map(k=>[k,previous[k]?current[k]/previous[k]-1:current[k]?1:0]));
  const open=reports.filter(r=>(r.state??'open')==='open');
  const recent=n=>open.filter(r=>Date.parse(r.at)>=Date.parse(at)-n*day);
  const distribution=counts(people.map(level).filter(Boolean));
  return {at,totals:t,languages,distribution,members:data.accountsOn?(distribution.squad??0)+(distribution.legend??0):t.cloud,
    hoursPerPerson:t.people?t.hours/t.people:null,consent:t.allowed30+t.declined30?t.allowed30/(t.allowed30+t.declined30):null,
    states:counts(reports.map(r=>r.state??'open')),daily,current,previous,changes,
    attention:{last24h:recent(1),sent7:recent(7).filter(r=>r.sent),repeated:Object.entries(counts(recent(7).map(r=>r.message))).filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]),
      missingCards:entries?.filter(e=>e.card===undefined).length??null}};
}
function analytics({periods,cohorts,windows},days){
  const p=periods[days],first=p.funnel[0]?.people;
  const funnel=p.funnel.map((s,i)=>{
    const before=p.funnel[i-1],lost=i?before.people-s.people:null;
    return {...s,from:before?.name,fraction:first?s.people/first:null,lost,share:before?.people?lost/before.people:null};
  });
  const due=cohorts.filter(c=>c.w1!==null),n=due.reduce((a,c)=>a+c.w1n,0);
  const devices=p.devices.cls,total=devices.reduce((a,d)=>a+d.people,0);
  return {...p,days,windows,cohorts,funnel,biggestDrop:funnel.filter(s=>s.share!==null).sort((a,b)=>b.share-a.share)[0]??null,
    firstWeek:n?due.reduce((a,c)=>a+c.w1*c.w1n,0)/n:null,
    mobileShare:total?devices.reduce((a,d)=>a+(['Phone','Tablet'].includes(d.name)?d.people:0),0)/total:null};
}
export function reads(register,api){
  register('overview','Dashboard, attention and UTC comparisons. Null previous means incomplete history.',range,
    async({days})=>overview(await api('stats'),(await api('library').catch(()=>null))?.entries,days));
  register('insights','Funnel, engagement, features, retention, devices and acquisition.',range,
    async({days})=>analytics((await api('stats')).insights,days));
}

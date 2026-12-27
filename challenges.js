(()=>{
const el=id=>document.getElementById('challenges-'+id);
let page=null,serial=0,clocks=[],baseline=0;
function add(parent,tag,text,cls){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  node.textContent=text;
  parent.append(node);
  return node;
}
const score=n=>BigInt(n).toLocaleString();
function tick(){
  const now=baseline+performance.now();
  for(const {node,start,end,winners} of clocks){
    const opening=now<start;
    const left=Math.max(0,Math.ceil(((opening?start:end)-now)/1000));
    const hhmmss=[Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60]
      .map(x=>String(x).padStart(2,'0')).join(':');
    node.textContent=now>=end ? winners :
      (opening?'Opens in ':'Closes in ')+Math.floor(left/86400)+'d '+hhmmss;
  }
}
function draw(data){
  baseline=Date.parse(data.now)-performance.now();
  clocks=[];
  el('rounds').replaceChildren();
  el('back').hidden=!page;
  el('next').hidden=page===null||!data.more;
  el('info').textContent=data.rounds.length?
    (page===null?'Live & upcoming':'Results · Page '+(page+1))+' · Updated '+data.now.slice(11,19)+' UTC':
    (page===null?'No challenges scheduled.':'No completed challenges.');
  for(const r of data.rounds.sort((a,b)=>(Date.parse(a.start)>Date.parse(data.now))-(Date.parse(b.start)>Date.parse(data.now)))){
    const box=add(el('rounds'),'section','');
    add(box,'p',r.period==='week'?'WEEKLY':'MONTHLY','seasonTag');
    add(box,'h2',r.game.title);
    add(box,'p',[r.game.version,r.game.rules,r.start.slice(0,10)+' → '+r.end.slice(0,10)+' UTC'].join(' · '));
    const champions=r.rows.filter(s=>s.rank===1).map(s=>s.player);
    clocks.push({node:add(box,'strong',''),start:Date.parse(r.start),end:Date.parse(r.end),
      winners:champions.length?'Winner'+(champions.length>1?'s':'')+' · '+champions.join(', '):'Closed · No entries'});
    const list=add(box,'div','');
    for(const s of r.rows){
      const line=add(list,'article','');
      add(line,'span','#'+s.rank);
      add(line,'a',s.player).href='#career?player='+encodeURIComponent(s.player);
      add(line,'span',s.change===null?'New':s.change===0?'—':(s.change>0?'▲ ':'▼ ')+Math.abs(s.change));
      add(line,'strong',score(s.score));
      if(s.toPass)add(line,'span',score(s.toPass)+' to pass');
    }
  }
  tick();
}
async function load(){
  const token=++serial;
  try{
    const res=await fetch(api+'/api/v1/challenges'+(page===null?'':'?archive='+page),{signal:AbortSignal.timeout(12000)});
    if(!res.ok)throw Error();
    const data=await res.json();
    if(token===serial)draw(data);
  }catch{
    if(token===serial)el('info').textContent='Could not refresh. Standings may be out of date. Retrying shortly.';
  }
}
el('live').onclick=()=>{page=null;load()};
el('history').onclick=()=>{page=0;load()};
el('next').onclick=()=>{page++;load()};
el('back').onclick=()=>{page=Math.max(0,page-1);load()};
let timer;
function enter(){
  clearInterval(timer);
  if(pageName()!=='challenges')return;
  load();
  let seconds=0;
  timer=setInterval(()=>{
    tick();
    if(++seconds%30===0&&!document.hidden)load();
  },1000);
}
const pageName=()=>location.hash.slice(1).split('?')[0];
addEventListener('hashchange',enter);
addEventListener('DOMContentLoaded',enter);
})();

(()=>{
const el=id=>document.getElementById('challenges-'+id);
let expanded=null,offset=0;
let page=null,serial=0,clocks=[],baseline=0;
function add(parent,tag,text,cls){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  node.textContent=text;
  parent.append(node);
  return node;
}
const score=n=>BigInt(n).toLocaleString();
const local=value=>new Date(value).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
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
  const boards=[];
  baseline=Date.parse(data.now)-performance.now();
  clocks=[];
  el('rounds').replaceChildren();
  el('index').replaceChildren();
  el('live').setAttribute('aria-pressed',String(page===null));
  el('history').setAttribute('aria-pressed',String(page!==null));
  el('back').hidden=!page;
  el('next').hidden=page===null||!data.more;
  el('info').textContent=data.rounds.length?
    (page===null?'Live & upcoming':'Results · Page '+(page+1))+' · Updated '+local(data.now):
    (page===null?'No challenges scheduled.':'No completed challenges.');
  for(const r of data.rounds.sort((a,b)=>(Date.parse(a.start)>Date.parse(data.now))-(Date.parse(b.start)>Date.parse(data.now)))){
    const state=Date.parse(r.end)<=Date.parse(data.now)?'Completed':Date.parse(r.start)>Date.parse(data.now)?'Upcoming':'Live';
    const box=add(el('rounds'),'section','');
    add(box,'p',state+' · '+(r.period==='week'?'WEEKLY':'MONTHLY'),'seasonTag');
    const title=add(box,'h2',r.game.title);
    if(page===null){
      const shortcut=add(el('index'),'button','');
      add(shortcut,'small',state+' · '+(r.period==='week'?'Weekly':'Monthly'));
      add(shortcut,'span',r.game.title);
      shortcut.onclick=()=>{
        title.tabIndex=-1;title.focus({preventScroll:true});
        box.scrollIntoView({block:'start'});
      };
    }
    add(box,'p',[r.game.version,r.game.rules,local(r.start)+' → '+local(r.end)].join(' · '));
    const champions=r.rows.filter(s=>s.rank===1).map(s=>s.player);
    clocks.push({node:add(box,'strong',''),start:Date.parse(r.start),end:Date.parse(r.end),
      winners:champions.length?'Winner'+(champions.length>1?'s':'')+' · '+champions.join(', '):'Closed · No entries'});
    const key=[r.period,r.start,r.game.title].join('/');
    const mine=r.rows.findIndex(s=>s.player===me());
    if(mine<0&&state==='Live'&&r.rows.length)add(box,'p','You have not entered yet. Finish this table as player one with uploads on.');
    const host=add(box,'div','','challengeBoard');
    add(host,'h3','Challenge leaderboard · '+r.rows.length+(r.rows.length===1?' player':' players'));
    if(!r.rows.length){
      add(host,'p',state==='Upcoming'?'Scores count when this challenge opens.':state==='Live'?'No scores yet. Be the first to enter!':'No qualifying scores were recorded.');
      continue;
    }
    const list=add(host,'div','');
    function render(){
      list.replaceChildren();
      const open=expanded===key;
      const pages=Math.ceil(r.rows.length/10);
      if(open)offset=Math.min(offset,pages-1);
      const first=open?offset*10:0, end=first+(open?10:3);
      function entry(s){
        const line=add(list,'div','',s.player===me()?'placing yours':'placing');
        const rank=add(line,'span',s.rank<=3?s.rank:'#'+s.rank,'place place'+s.rank);
        rank.setAttribute('aria-label','Rank '+s.rank);
        add(line,'a',s.player+(s.player===me()?' (you)':'')).href='#career?player='+encodeURIComponent(s.player);
        const change=add(line,'span',s.change===null?'New':s.change===0?'—':(s.change>0?'▲ ':'▼ ')+Math.abs(s.change));
        change.title='Rank movement since the daily reset';
        add(line,'strong',score(s.score));
      }
      r.rows.slice(first,end).forEach(entry);
      if(mine>=0){
        const own=r.rows[mine];
        if(state==='Completed')add(list,'p','Season points earned · '+([0,25,18,15,12,10,8,6,4,2][own.rank]??1));
        if(mine<first||mine>=end){add(list,'small','YOUR POSITION');entry(own)}
        if(own.rank>1&&state==='Live'){
          const gap=BigInt(r.rows[0].score)-BigInt(own.score)+1n;
          add(list,'p',(own.toPass&&BigInt(own.toPass)!==gap?score(own.toPass)+' to pass the next player · ':'')+score(gap)+' to take the lead');
        }
      }
      if(r.rows.length<=3)return;
      const actions=add(list,'div','','boardActions');
      function button(label,to){
        const b=add(actions,'button',label);
        b.type='button';
        b.onclick=()=>{
          expanded=to<0?null:key;offset=Math.max(0,to);
          for(const repaint of boards)repaint();
          host.scrollIntoView({block:'start',behavior:'instant'});
          host.querySelector('button')?.focus({preventScroll:true});
        };
        return b;
      }
      button(open?'Show top three':'View full leaderboard',open?-1:0).setAttribute('aria-expanded',String(open));
      if(open){
        if(offset)button('Previous',offset-1);
        add(actions,'span','Page '+(offset+1)+' of '+pages);
        if(offset+1<pages)button('Next',offset+1);
        if(mine>=0&&Math.floor(mine/10)!==offset)button('Jump to me',Math.floor(mine/10));
      }
    }
    boards.push(render);
    render();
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
el('refresh').onclick=load;
el('live').onclick=()=>{expanded=null;page=null;load()};
el('history').onclick=()=>{expanded=null;page=0;load()};
el('next').onclick=()=>{page++;load()};
el('back').onclick=()=>{expanded=null;page=Math.max(0,page-1);load()};
let timer;
function enter(){
  clearInterval(timer);
  if(pageName()!=='challenges')return;
  load();
  let seconds=0;
  timer=setInterval(()=>{
    tick();
    const interval=Number(document.getElementById('interval').value);
    if(interval&&++seconds>=interval&&!document.hidden){seconds=0;load();}
  },1000);
}
const pageName=()=>location.hash.slice(1).split('?')[0];
addEventListener('hashchange',enter);
addEventListener('DOMContentLoaded',enter);
})();

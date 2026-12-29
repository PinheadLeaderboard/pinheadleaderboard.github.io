(()=>{
const el=id=>document.getElementById('career-'+id);
const number=s=>BigInt(s).toLocaleString();
const day=d=>new Date(d).toLocaleDateString();
const show=(parent,tag,text)=>{
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
};
let data,serial=0;
function standings(){
  const code=el('country').value;
  const places=el('places');
  places.replaceChildren();
  const total=el('total'),player=data.profile?.player;
  total.replaceChildren();
  if(player){
    const result=data.leaders.find(r=>r.player===player);
    const line=show(total,'div','');
    line.className='recordLine';
    show(line,'strong',player+' · Season points');
    show(line,'b',number(result?.points??0)+' pts');
    show(total,'small',result?'Worldwide rank #'+result.global+' · '+result.rounds+' completed challenge'+(result.rounds===1?'':'s'):'Unranked · No completed challenges for this player yet.');
  }
  el('heading').textContent=data.year+' challenge standings · '+(code?regions.of(code):'Worldwide');
  for(const row of data.leaders.filter(x=>!code||x.country===code)){
    const line=show(places,'article','');
    show(line,'span','#'+row.global);
    const link=show(line,'a',row.player);
    link.href='#career?'+new URLSearchParams({player:row.player,year:data.year});
    if(row.national)show(line,'span',row.country+' #'+row.national);
    show(line,'span',row.wins+' wins · '+row.rounds+' rounds');
    show(line,'strong',row.points+' pts');
  }
  if(!places.children.length&&(code||!player))show(places,'p',code?'No ranked players from this country yet.':'No completed challenge results for this season.');
}
function draw(player,rival){
  const profile=el('profile'),history=el('history');
  const shelf=el('trophies'),awards=el('awards');
  for(const node of [shelf,awards,profile,history]){node.replaceChildren();node.hidden=!data.profile}
  history.replaceChildren();
  const country=el('country'), prior=country.value;
  country.replaceChildren(new Option('Global',''));
  for(const c of [...new Set(data.leaders.map(x=>x.country).filter(Boolean))].sort())country.add(new Option(c,c));
  country.value=prior;
  if(country.selectedIndex<0)country.selectedIndex=0;
  standings();
  const p=data.profile;
  el('info').textContent=p?'All years · Lifetime statistics':player?'Player unavailable or private.':'Choose a player to see career results.';
  if(!p)return;
  show(profile,'small','ALL-TIME RECORD');
  show(profile,'h2',p.player);
  function stat(parent,name,value){
    const line=show(parent,'div','');
    line.className='recordLine';
    show(line,'strong',name);show(line,'b',value);
  }
  stat(profile,'Games played',p.games);
  stat(profile,'Tables played',p.tables);
  stat(profile,'Trophies',p.trophies.filter(t=>!t.medal).length);
  if(p.achievements){
    stat(profile,'Achievements earned',p.achievements.filter(a=>a.earned).length+' of '+p.achievements.length);
    achievementPanel(awards,p);
  }
  show(shelf,'h2','Trophy cabinet');
  const cups=show(shelf,'div','');cups.className='cups';
  const ticket=serial;
  get('profile?player='+encodeURIComponent(p.player)).then(details=>{
    if(ticket===serial&&details?.wins)cabinet(cups,details.wins,true);
  }).catch(()=>{});
  for(const t of p.trophies){
    if(!t.medal){stat(cups,t.title,day(t.ends));continue}
    const award=show(shelf,'div','');award.className='award';
    show(award,'span',t.medal).className='place place'+t.medal;
    show(award,'strong',t.title);show(award,'span',day(t.ends));
  }
  const results=show(shelf,'a','Tournament results →');results.href='#competitions?tab=results';
  const counts=[0,0,0];
  show(history,'h2','Personal bests');
  if(!p.records.length)show(history,'p','Your best scores will appear after your first published game.');
  for(const b of p.records){
    const d=show(history,'details','');
    const head=show(d,'summary','');
    const name=show(head,'strong',title(b));
    show(name,'small',b.games+(b.games===1?' game':' games'));
    show(head,'b',number(b.best));
    let label=[b.version,b.rules].join(' · ');
    if(b.other!=null){
      const diff=BigInt(b.best)-BigInt(b.other);
      counts[diff>0n?0:diff===0n?1:2]++;
      label+='  vs  '+number(b.other)+(diff===0n?' · Tied':' · '+number(diff<0n?-diff:diff)+(diff>0n?' ahead':' behind'));
    }
    show(d,'p',label);
    show(d,'p',b.games+' games · Record history');
    for(const mark of b.history)show(d,'p',day(mark.date)+'   ·   '+number(mark.score));
  }
  if(rival)show(profile,'h3','vs '+rival+'   /   '+(counts.some(Boolean)?
    counts[0]+' ahead · '+counts[1]+' tied · '+counts[2]+' behind':'No shared public records'));
}
async function refresh(){
  const id=++serial;
  const player=el('player').value.trim(), rival=el('rival').value.trim();
  const query=new URLSearchParams();
  if(el('year').value)query.set('year',el('year').value);
  if(player)query.set('player',player);
  if(rival)query.set('rival',rival);
  el('info').textContent='Loading…';
  try{
    const response=await fetch(api+'/api/v1/progression?'+query,{signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error();
    const result=await response.json();
    if(id!==serial)return;
    data=result;
    el('year').replaceChildren();
    for(let y=data.current;y>=2026;y--)el('year').add(new Option(y,y,false,y===data.year));
    draw(player,rival);
  }catch{
    if(id===serial)el('info').textContent='Unable to update. Check the service and use distinct player handles.';
  }
}
function enter(){
  if(page()!=='career')return;
  const params=new URLSearchParams(location.hash.split('?')[1]);
  el('player').value=params.get('player')||me()||'';
  el('rival').value='';
  el('year').replaceChildren();
  const year=params.get('year');
  if(/^20\d\d$/.test(year))el('year').add(new Option(year,year));
  refresh();
}
el('filters').onsubmit=e=>{e.preventDefault();refresh()};
el('country').onchange=()=>{if(data)standings()};
el('year').onchange=refresh;
addEventListener('hashchange',enter);
addEventListener('playeravailable',()=>{if(!el('player').value)enter()});
addEventListener('DOMContentLoaded',enter);
})();

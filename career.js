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
  el('heading').textContent=data.year+'  /  '+(code||'Global');
  for(const row of data.leaders.filter(x=>!code||x.country===code)){
    const line=show(places,'article','');
    show(line,'span','#'+row.global);
    const link=show(line,'a',row.player);
    link.href='#career?'+new URLSearchParams({player:row.player,year:data.year});
    if(row.national)show(line,'span',row.country+' #'+row.national);
    show(line,'span',row.wins+' wins · '+row.rounds+' rounds');
    show(line,'strong',row.points+' pts');
  }
  if(!places.children.length)show(places,'p','No completed challenge results for this season.');
}
function draw(player,rival){
  const profile=el('profile'),history=el('history');
  profile.replaceChildren();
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
  show(profile,'h2',p.player+'  /  '+p.games+' games · '+p.tables+' tables');
  const cabinet=show(profile,'details','');
  show(cabinet,'summary','Trophy cabinet · '+p.trophies.length);
  if(!p.trophies.length)show(cabinet,'p','Finish in the top three of a challenge or win a tournament to earn your first award.');
  for(const t of p.trophies){
    const award=show(cabinet,'div','');
    award.className='award';
    const badge=show(award,'span',t.medal||'★');
    badge.className='place place'+(t.medal||1);
    show(award,'strong',(['Champion','Gold','Silver','Bronze'][t.medal||0])+' · '+t.title);
    show(award,'span',day(t.ends));
  }
  if(p.achievements)achievementPanel(profile,p);else show(profile,'p','Achievements · '+(p.badges.join('   /   ')||'None yet'));
  const counts=[0,0,0];
  show(history,'h2','Personal bests');
  for(const b of p.records){
    const d=show(history,'details','');
    let label=[title(b),b.version,b.rules,number(b.best)].join(' · ');
    if(b.other!=null){
      const diff=BigInt(b.best)-BigInt(b.other);
      counts[diff>0n?0:diff===0n?1:2]++;
      label+='  vs  '+number(b.other)+(diff===0n?' · Tied':' · '+number(diff<0n?-diff:diff)+(diff>0n?' ahead':' behind'));
    }
    show(d,'summary',label);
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
addEventListener('DOMContentLoaded',enter);
})();

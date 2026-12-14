const api = 'https://pinhead-leaderboard-api.onrender.com';
const el = id => document.getElementById(id);
const variant = r => [r.table,r.version,r.rules].join(' / ');
const title = r => Object.hasOwn(titles,r.table) ? titles[r.table] : r.table.replaceAll('-',' ');
const rom = r => r.version.startsWith('rom-') ? r.version.slice(4) : 'ROMless';
const label = r => [title(r),r.version,r.rules].join(' / ');
const points = r => BigInt(r.score).toLocaleString();
const link = (name,path) => {
  const a=document.createElement('a');
  a.href='#'+path;
  a.textContent=name;
  return a;
};
const tableLink = r => link(title(r),'scores?board='+encodeURIComponent(variant(r)));
const playerLink = r => link(r.player,'player?player='+encodeURIComponent(r.player));
const columns = {Rank:r=>'#'+r.rank,Player:playerLink,Score:points};
const latest = {Rank:columns.Rank,Table:tableLink,Player:playerLink,ROM:rom,
  Date:r=>new Date(r.received).toLocaleString(),Score:points};
function grid(id,rows,fields,empty='No scores yet.') {
  const host=el(id);
  host.replaceChildren();
  if(!rows.length){host.textContent=empty;return;}
  const panel=document.createElement('div'),table=document.createElement('table');
  panel.className='panel';
  const head=table.createTHead().insertRow();
  for(const name of Object.keys(fields)){
    const th=document.createElement('th');
    th.textContent=name;
    head.append(th);
  }
  const body=table.createTBody();
  for(const row of rows){
    const line=body.insertRow();
    for(const [name,value] of Object.entries(fields)){
      const cell=line.insertCell();
      cell.dataset.label=name;
      cell.append(value(row));
    }
  }
  panel.append(table);
  host.append(panel);
}
function ranked(rows) {
  let rank=0;
  return rows.map((row,i)=>{
    if(!i || row.score!==rows[i-1].score)rank=i+1;
    return {...row,rank};
  });
}
let scores=[],boards=[],selected=[],modes=[],current='',modeRequest=0;
let accountRequest=null,session=0,loading=0,personalRequest=0;
async function get(path){
  const res=await fetch(api+'/api/v1/'+path,{credentials:'omit',cache:'no-store'});
  if(!res.ok)throw Error();
  return res.json();
}
async function showBoard(){
  const request=++modeRequest;
  const choice=el('board').value;
  if(choice)current=choice;
  selected=ranked(scores.filter(r=>variant(r)===choice));
  const row=selected[0];
  el('selection').textContent=el('selected').textContent=row?label(row):'No matching table';
  el('tableCsv').disabled=el('publicCsv').disabled=!row;
  el('modeCsv').disabled=true;
  modes=[];
  grid('standings',selected,columns);
  el('modes').textContent='';
  if(!row || !['scores','export'].includes(page()))return;
  el('modes').textContent='Loading modes…';
  try{
    const {table,version,rules}=row;
    const data=await get('modes?'+new URLSearchParams({table,version,rules}));
    if(request!==modeRequest)return;
    const groups=new Map();
    for(const item of data){
      if(!groups.has(item.mode))groups.set(item.mode,[]);
      groups.get(item.mode).push(item);
    }
    modes=Array.from(groups.values()).flatMap(ranked);
    grid('modes',modes,{Mode:r=>r.mode.replaceAll('-',' '),...columns},'No mode points shared yet. Enable mode sharing in the desktop app on a supported table.');
    el('modeCsv').disabled=!modes.length;
  }catch{if(request===modeRequest)el('modes').textContent='Mode rankings are unavailable. Check the API deployment.';}
}
function filter(){
  const words=el('search').value.toLowerCase().trim().split(/\s+/);
  const matches=boards.filter(r=>words.every(w=>(label(r)+' '+variant(r)+' '+rom(r)).toLowerCase().includes(w)));
  el('board').replaceChildren(...matches.map(r=>new Option(label(r),variant(r),false,variant(r)===current)));
  el('board').hidden=!matches.length;
  showBoard();
}
const page=()=>location.hash.slice(1).split('?')[0]||'home';
function route(navigate=true){
  const params=new URLSearchParams(location.hash.split('?')[1]);
  const pages=['home','scores','account','guide','settings','export','player'];
  const active=pages.includes(page())?page():'home';
  for(const id of pages)el(id).hidden=id!==active;
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+active)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  if(navigate && active==='scores' && params.has('board')){
    current=params.get('board');
    el('search').value='';
  }
  if(active==='player'){
    const name=params.get('player');
    el('profile').textContent=name;
    grid('bests',scores.filter(r=>r.player===name),{Table:r=>link(label(r),tableLink(r).hash.slice(1)),Score:points});
  }
  if(boards.length || scores.length)filter();
}
async function personal(){
  const id=++personalRequest;
  if(!accountRequest)return;
  if(!el('identity').textContent){el('mine').textContent='Pair a cabinet to start sharing scores.';return;}
  try{
    const data=await accountRequest('/recent');
    if(id===personalRequest)grid('mine',data,latest);
  }catch{if(id===personalRequest)el('mine').textContent='Your recent scores are unavailable.';}
}
function signedIn(request,handle){
  session++;
  accountRequest=request;
  el('personal').hidden=!request;
  el('mine').replaceChildren();
  el('identity').textContent=handle||'';
  el('feedback').textContent=el('result').textContent='';
  for(const node of document.querySelectorAll('.guest,.owner'))node.hidden=node.classList.contains('guest')?!!handle:!handle;
  personal();
}
async function load(){
  const id=++loading;
  el('reload').disabled=true;
  personal();
  const [best,recent]=await Promise.allSettled([get('boards'),get('recent')]);
  if(id!==loading)return;
  el('reload').disabled=false;
  if(recent.status==='fulfilled')grid('global',recent.value,latest);
  else el('global').replaceChildren('Recent scores unavailable. ',link('Browse table standings','scores'));
  if(best.status==='rejected'){
    el('status').textContent='Standings unavailable. Previous results may be stale.';
    return;
  }
  scores=best.value;
  boards=Array.from(new Map(scores.map(r=>[variant(r),r])).values()).sort((a,b)=>label(a).localeCompare(label(b)));
  el('status').textContent='Standings updated '+new Date().toLocaleTimeString();
  route(false);
  if(!boards.length)filter();
}
function download(rows,name){
  if(!rows.length){el('feedback').textContent='No scores for this selection.';return;}
  const quote=value=>{
    const s=String(value??'');
    return '"'+(/^[\s=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
  };
  const lines=[['Table','ROM','Version','Rules','Player','Date (UTC)','Rank','Mode','Score'],
    ...rows.map(r=>[title(r),rom(r),r.version,r.rules,r.player,r.received,r.rank,r.mode,r.score])];
  const csv=lines.map(row=>row.map(quote).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  a.download='pinhead-'+name+'.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  el('feedback').textContent=rows.length+' scores exported.';
}
async function mine(filtered){
  const id=session,key=current;
  try{
    const data=await accountRequest('/scores');
    if(id!==session)return;
    download(data.scores.filter(r=>!filtered||variant(r)===key).map(r=>({...r,player:data.player})),'my-games');
  }catch{el('feedback').textContent='Export unavailable. Check your sign-in.';}
}
el('publicCsv').onclick=()=>download(selected,'standings');
el('modeCsv').onclick=()=>download(modes,'modes');
el('tableCsv').onclick=()=>mine(true);
el('allCsv').onclick=()=>mine(false);
el('search').oninput=()=>{
  history.replaceState(null,'','#scores');
  filter();
};
el('board').onchange=()=>{
  history.replaceState(null,'','#scores?board='+encodeURIComponent(el('board').value));
  showBoard();
};
el('reload').onclick=load;
const old=new URLSearchParams(location.search);
if(old.has('player')||old.has('board'))history.replaceState(null,'',location.pathname+'#'+(old.has('player')?'player':'scores')+'?'+old);
window.onhashchange=()=>{route();window.scrollTo(0,0);};
route();
load();
setInterval(()=>{if(!document.hidden&&!el('reload').disabled)load();},30000);

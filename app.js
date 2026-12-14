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
const regions=new Intl.DisplayNames(['en'],{type:'region'});
const codes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ').sort((a,b)=>regions.of(a).localeCompare(regions.of(b)));
for(const [id,blank] of [['country','Private'],['findCountry','All countries'],['competitionCountry','Worldwide']]){
  el(id).replaceChildren(new Option(blank,''),...codes.map(c=>new Option(regions.of(c),c)));
}
const countryName=r=>r.country?regions.of(r.country):'—';
const date=r=>!r.received?'—':new Date(r.received).toLocaleString();
const columns={Rank:r=>'#'+r.rank,Player:playerLink,Country:countryName,Date:date,Score:points};
const latest={Rank:columns.Rank,Table:tableLink,Player:playerLink,ROM:rom,Date:date,Score:points};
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
let scores=[],boards=[],selected=[],current='',modeRequest=0;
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
  selected=scores.filter(r=>variant(r)===choice && matchesPlayer(r));
  const row=selected[0];
  el('selected').textContent=row?label(row):'No matching table';
  grid('standings',selected,columns);
  el('modes').textContent='';
  if(!row || page()!=='scores')return;
  el('modes').textContent='Loading modes…';
  try{
    const data=await modeRows(row);
    if(request!==modeRequest)return;
    grid('modes',data.filter(matchesPlayer),{Mode:r=>r.mode.replaceAll('-',' '),...columns},'No shared mode scores for this selection.');
  }catch{if(request===modeRequest)el('modes').textContent='Mode rankings are unavailable.';}
}
async function modeRows({table,version,rules}){
  const data=await get('modes?'+new URLSearchParams({table,version,rules}));
  const groups=new Map();
  const countries=new Map(scores.map(r=>[r.player,r.country]));
  for(const item of data){
    if(!groups.has(item.mode))groups.set(item.mode,[]);
    groups.get(item.mode).push({...item,country:countries.get(item.player)});
  }
  return Array.from(groups.values()).flatMap(ranked);
}
const query=id=>el(id).value.toLowerCase().trim();
const matchesPlayer=r=>r.player.toLowerCase().includes(query('findPlayer')) &&
  (!el('findCountry').value||r.country===el('findCountry').value);
const matchesTable=(r,id)=>query(id).split(/\s+/).every(w=>
  (label(r)+' '+variant(r)+' '+rom(r)).toLowerCase().includes(w));
function options(id,choices,chosen=el(id).value){
  const node=el(id);
  node.replaceChildren(...choices.map(([name,key])=>new Option(name,key,false,key===chosen)));
  node.disabled=!choices.length;
}
function filter(){
  const hits=scores.filter(r=>matchesTable(r,'search')&&matchesPlayer(r));
  const keys=new Set(hits.map(variant));
  const matches=boards.filter(r=>keys.has(variant(r)));
  el('matches').textContent=matches.length+' table variants · '+hits.length+' player bests';
  const results=el('results');
  results.hidden=!query('findPlayer')&&!el('findCountry').value;
  if(!results.hidden)grid('results',hits,{Table:r=>link(label(r),tableLink(r).hash.slice(1)),...columns},'No matching players.');
  options('board',matches.map(r=>[label(r),variant(r)]),current);
  el('board').hidden=!matches.length;
  showBoard();
}
let contestId=0;
function contestChoices(){
  const choices=boards.filter(r=>matchesTable(r,'competitionSearch'));
  options('competitionTable',choices.map(r=>[label(r),variant(r)]));
  showContest();
}
async function showContest(){
  const id=++contestId;
  const status=el('windowLabel');
  const choice=boards.find(r=>variant(r)===el('competitionTable').value);
  el('contestRows').replaceChildren();
  if(!choice){
    status.textContent=loading && el('reload').disabled?'Loading tables…':'No matching table with submitted scores.';
    return;
  }
  status.textContent='Loading competition…';
  const {table,version,rules}=choice;
  const period=el('period').value,country=el('competitionCountry').value;
  try{
    const data=await get('competitions?'+new URLSearchParams({table,version,rules,period}));
    if(id!==contestId)return;
    const rows=ranked(data.rows.filter(r=>!country||r.country===country));
    const day=iso=>new Date(iso).toLocaleString();
    status.textContent=day(data.start)+' · Closes '+day(data.end);
    grid('contestRows',rows,columns,'No qualifying games yet for this selection.');
  }catch{
    if(id===contestId)status.textContent='Competition standings are unavailable. Check the server update or try again later.';
  }
}
el('competitionSearch').oninput=contestChoices;
for(const id of ['period','competitionCountry','competitionTable'])el(id).onchange=showContest;
function exportChoices(){
  const mine=new Set(scores.filter(r=>r.player===el('identity').textContent).map(variant));
  options('myTable',[['All my tables',''],...boards.filter(r=>mine.has(variant(r))).map(r=>[label(r),variant(r)])]);
}
const page=()=>location.hash.slice(1).split('?')[0]||'home';
function route(navigate=true){
  const params=new URLSearchParams(location.hash.split('?')[1]);
  const pages=['home','downloads','scores','account','guide','settings','export','player','about','competitions','friends'];
  const active=pages.includes(page())?page():'home';
  for(const id of pages)el(id).hidden=id!==active;
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+active || (a.hash==='#account' && ['settings','export'].includes(active)))a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  if(navigate && active==='scores' && params.has('board')){
    current=params.get('board');
    el('search').value=el('findCountry').value=el('findPlayer').value='';
  }
  if(active==='player')showPlayer(params.get('player'));
  if(active==='friends')showFriends();
  if(active==='competitions'||(active==='account'&&me()))loadEvents();
  if(active==='scores')filter();
  if(active==='competitions')contestChoices();
  if(active==='export')exportChoices();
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
  resetCommunity();
  resetProfile();
  el('personal').hidden=!request;
  el('mine').replaceChildren();
  el('identity').textContent=handle||'';
  el('feedback').textContent=el('result').textContent='';
  for(const node of document.querySelectorAll('.guest,.owner'))node.hidden=node.classList.contains('guest')?!!handle:!handle;
  exportChoices();
  personal();
  route(false);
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
  el('apiWarning').hidden=!best.value.some(r=>!r.received);
  const grouped=new Map();
  for(const item of best.value){
    const key=variant(item);
    if(!grouped.has(key))grouped.set(key,[]);
    grouped.get(key).push(item);
  }
  scores=Array.from(grouped.values()).flatMap(ranked);
  boards=Array.from(new Map(scores.map(r=>[variant(r),r])).values()).sort((a,b)=>label(a).localeCompare(label(b)));
  el('status').textContent='Standings updated '+new Date().toLocaleTimeString();
  route(false);
  if(page()==='account'&&me())renderProfile(me(),true);
}
function download(rows,name){
  if(!rows.length){el('feedback').textContent='No scores for this selection.';return;}
  const quote=value=>{
    const s=String(value??'');
    return '"'+(/^[\s=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
  };
  const lines=[['Table','ROM','Rules','Player','Country','Played','Submitted','Score','Global rank','Personal rank','Personal best','Duration (s)','Balls','Extra balls','Tilts','Mode history','Mode','Action','Mode points','Mode seconds'],
    ...rows.map(r=>[title(r),rom(r),r.rules,r.player,r.country?countryName(r):'',
      r.details?.played?new Date(r.details.played).toLocaleString():'',date(r),r.score,r.rank,r.personalRank,r.personalRank===1?'Yes':'No',
      r.details?.duration,r.details?.balls,r.details?.extras,r.details?.tilts,
      r.history.map(m=>[m.name,m.action,m.score==null?'':'('+m.score+')'].filter(Boolean).join(' ')).join(' | '),
      r.event?.name,r.event?.action,r.event?.score,r.event?.duration])];
  const csv=lines.map(row=>row.map(quote).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  a.download=['pinhead',name.replace(/[^a-z0-9_-]/gi,'-'),new Date().toISOString().replace(/[:.]/g,'-'),crypto.randomUUID().slice(0,8)].join('-')+'.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  el('feedback').textContent=rows.length+' scores exported.';
}
for(const [button,kind] of [['allCsv','games'],['bestCsv','bests'],['modeCsv','modes']]){
  el(button).onclick=async()=>{
    const id=session,key=el('myTable').value;
    try{
      const data=await accountRequest('/scores');
      if(id!==session)return;
      const best=new Set();
      let rows=data.scores.filter(r=>!key||variant(r)===key).map(r=>{
        const above=x=>variant(r)===variant(x)&&BigInt(x.score)>BigInt(r.score);
        return {...r,player:data.player,country:scores.find(x=>x.player===data.player)?.country,
          rank:r.rank??1+scores.filter(above).length,personalRank:r.personalRank??1+data.scores.filter(above).length,
          history:r.details?.events?.length?r.details.events:r.modes||[]};
      });
      if(kind==='bests')rows=rows.filter(r=>r.personalRank===1&&!best.has(variant(r))&&best.add(variant(r)));
      if(kind==='modes')rows=rows.flatMap(r=>r.history.map(event=>({...r,event,history:[]})));
      download(rows,[data.player,kind,key||'all'].join('-').slice(0,100));
    }catch{el('feedback').textContent='Export unavailable. Check your sign-in.';}
  };
}
el('saveCountry').onclick=async()=>{
  const id=session;
  try{
    await accountRequest('/country','POST',{code:el('country').value});
    if(id!==session)return;
    el('countryStatus').textContent='Country saved.';
    await load();
  }catch{el('countryStatus').textContent='Could not save country. Check your sign-in and API version.';}
};

for(const id of ['search','findPlayer','findCountry'])el(id).oninput=()=>{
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
let friendships=[],eventsList=[],friendSerial=0,eventSerial=0,scoreSerial=0;
const me=()=>el('identity').textContent;
const profileLink=name=>link(name,'player?player='+encodeURIComponent(name));
function resetCommunity(){
  friendSerial++;
  eventSerial++;
  friendships=[];
  for(const id of ['audit','adminNote','friendList','friendNote','myProfile','friendRanks','inviteNote'])el(id).replaceChildren();
  for(const id of ['moderate','createEvent','addFriend'])el(id).reset();
  el('subject').disabled=false;
  el('manager').hidden=true;
  el('manager').open=false;
}
const badges=[
  ['first','First game','Submit a game online.'],
  ['explorer','Explorer','Submit games on five different tables.'],
  ['leader','Table leader','Reach first place on one table.'],
  ['triple','Triple crown','Lead three table variants at once.'],
  ['million','Million Club','Score at least 1,000,000 in one game.'],
  ['billion','Billions Club','Score at least 1,000,000,000 in one game.'],
  ['trillion','Trillions Club','Score at least 1,000,000,000,000 in one game.'],
  ['god','God Mode','Complete every verified mode, set the highest score in each and top the global table, all in one game.'],
  ['century','Century Club','Play 100 games.','games',100],
  ['addict','Pinball Addict','Play 1,000 games.','games',1000],
  ['tour','World Tour','Play 25 tables.','tables',25],
  ['collector','Collector','Play 50 tables.','tables',50],
  ['completionist','Completionist','Play 100 tables.','tables',100],
  ['hat','Hat Trick','Win three scheduled tournaments.','wins',3],
  ['streak','Unstoppable','Win five consecutive tournaments entered.','streak',5],
  ['madness','Multiball Madness','Start 100 tracked multiballs.','multiballs',100],
  ['comeback','Comeback King','Beat your personal best after ball two at half that best or less in a standard three-ball game.'],
  ['flawless','Flawless','Finish three tracked balls on The Matrix with points and zero observed tilts.'],
  ['record','Record Breaker','Beat another player’s global record.'],
  ['friend','Friendship','Make your first mutual friend.'],
  ['debut','Tournament Debut','Finish a scheduled tournament with a qualifying score.'],
  ['og','OG','Awarded by an administrator to selected early players.']
];
for(const [key,name,description] of badges){
  const li=document.createElement('li');
  li.textContent=name+' — '+description;
  const icon=document.createElement('img');icon.src='art/'+key+'.svg';icon.alt='';li.prepend(icon);
  el('badgeHelp').append(li);
}
el('grant').onsubmit=e=>{
  e.preventDefault();
  manage('/og',{player:el('ogPlayer').value,give:e.submitter.value==='give'});
};
async function showPlayer(name){
  const bests=scores.filter(r=>r.player===name);
  const count=new Set(bests.map(r=>r.table)).size;
  const wins=bests.filter(r=>r.rank===1).length;
  if(el('profile').textContent!==name)el('inviteNote').textContent='';
  el('profile').textContent=name;
  el('playerBio').textContent=[bests[0]?.country?countryName(bests[0]):'',count+' tables',wins+' first places'].filter(Boolean).join(' · ');
  el('invite').hidden=!me()||name===me()||!bests.length;
  el('invite').onclick=()=>changeFriend(name,'request','inviteNote');
  renderProfile(name,false);
  grid('bests',bests,{Table:r=>link(label(r),tableLink(r).hash.slice(1)),Rank:columns.Rank,Date:date,Score:points});
}
function compareFriends(){
  const handles=new Set([me(),...friendships.filter(f=>f.status==='friends').map(f=>f.player)]);
  const rows=scores.filter(r=>variant(r)===el('friendBoard').value&&handles.has(r.player));
  grid('friendRanks',ranked(rows),columns,'No scores in your group for this table.');
}
el('friendBoard').onchange=compareFriends;
async function showFriends(){
  const serial=++friendSerial;
  if(!me())return;
  el('myProfile').replaceChildren('My profile · ',profileLink(me()));
  try{
    const data=await accountRequest('/friends');
    if(serial!==friendSerial)return;
    friendships=data;
    const list=el('friendList');
    list.replaceChildren();
    for(const item of data){
      const row=document.createElement('div');
      row.className='relationship';
      row.append(profileLink(item.player),{friends:'Friends',sent:'Pending',received:'Incoming request'}[item.status]);
      function action(label,kind){
        const button=document.createElement('button');
        button.textContent=label;
        button.onclick=()=>changeFriend(item.player,kind,'friendNote');
        row.append(button);
      }
      if(item.status==='received')action('Accept','accept');
      action({received:'Decline',sent:'Withdraw',friends:'Remove'}[item.status],'remove');
      list.append(row);
    }
    if(!data.length)list.textContent='No requests or friends yet.';
    options('friendBoard',boards.map(r=>[label(r),variant(r)]));
    compareFriends();
  }catch{if(serial===friendSerial)el('friendNote').textContent='Friends unavailable. Check the API update and your account.';}
}
async function changeFriend(player,action,target){
  const id=session;
  try{
    await accountRequest('/friends','POST',{player,action});
    if(id!==session)return;
    el(target).textContent={request:'Request sent.',accept:'Friend added.',remove:'Connection removed.'}[action];
    if(page()==='friends')showFriends();
  }catch{if(id===session)el(target).textContent='Check the public handle and existing requests.';}
}
el('addFriend').onsubmit=e=>{e.preventDefault();changeFriend(el('otherPlayer').value.trim(),'request','friendNote');};
async function showEvent(){
  const serial=++scoreSerial;
  const event=eventsList.find(x=>x.id===el('eventList').value);
  el('eventScores').replaceChildren();
  if(!event){el('eventInfo').textContent='No scheduled tournaments yet.';return;}
  const state=event.cancelled?'Cancelled':Date.now()<Date.parse(event.start)?'Upcoming':Date.now()>=Date.parse(event.end)?'Ended':'Live';
  el('eventInfo').textContent=[state,label(event),new Date(event.start).toLocaleString()+' – '+new Date(event.end).toLocaleString()].join(' · ');
  if(event.cancelled)return;
  try{
    const rows=await get('events/'+event.id);
    if(serial===scoreSerial)grid('eventScores',ranked(rows),columns,'No qualifying scores yet.');
  }catch{if(serial===scoreSerial)el('eventScores').textContent='Could not retrieve results.';}
}
el('eventList').onchange=showEvent;
async function loadEvents(selectName){
  const seq=++eventSerial;
  try{
    const managing=page()==='account'&&!!me();
    let access;
    if(managing){
      access=await accountRequest('/management');
      if(seq!==eventSerial)return;
      el('manager').hidden=!access.admin;
      if(!access.admin||!el('manager').open)return;
      const updated=Object.hasOwn(access,'owner');
    el('editEvent').disabled=!updated;
    el('reviewPanel').hidden=!updated;
    if(!updated)clearEvent();
    ownerAccess=!!access.owner;
      el('adminRole').textContent=(ownerAccess?'Owner':'Administrator')+(updated?' · API connected':' · Additional tools require the 0.8.5 API');
      if(!ownerAccess&&el('action').querySelector('[value="appoint"],[value="demote"]'))el('review').hidden=true;
    }
    const data=await get('events');
    if(seq!==eventSerial)return;
    eventsList=data;
    options('eventList',data.map(e=>[e.name+(e.cancelled?' (cancelled)':''),e.id]),data.find(e=>e.name===selectName)?.id??new URLSearchParams(location.hash.split('?')[1]).get('event')??el('eventList').value);
    showEvent();
    if(!managing)return;
    options('adminEvent',data.map(e=>[e.name,e.id]),el('eventList').value);
    options('eventBoard',boards.map(r=>[label(r),variant(r)]));
    grid('audit',access.audit,{Actor:r=>r.actor,Tournament:r=>data.find(e=>e.id===r.eventId)?.name||'—',Player:r=>r.player||'—',
      Decision:r=>r.action,Reason:r=>r.reason,Date:r=>date({received:r.recorded})},'No decisions yet.');
  }catch{if(seq===eventSerial)el(page()==='account'?'notice':'eventInfo').textContent='Tournament service unavailable.';}
}
async function manage(path,body){
  const id=session;
  try{
    await accountRequest(path,'POST',body);
    if(id!==session)return;
    el('adminNote').textContent='Saved.';
    el('reason').value='';
    if(path==='/events')clearEvent();
    await loadEvents(body.name);
  }catch{if(id===session)el('adminNote').textContent='Could not save. Check permissions, event dates and player eligibility.';}
}
el('createEvent').onsubmit=e=>{
  e.preventDefault();
  const row=boards.find(r=>variant(r)===el('eventBoard').value);
  if(!row)return;
  manage('/events',{id:editingEvent,name:el('eventTitle').value,table:row.table,version:row.version,rules:row.rules,
    start:new Date(el('eventStart').value).toISOString(),end:new Date(el('eventEnd').value).toISOString()});
};
el('decision').onchange=()=>el('subject').disabled=el('decision').value==='cancel';
el('moderate').onsubmit=e=>{
  e.preventDefault();
  const event=eventsList.find(x=>x.id===el('adminEvent').value);
  if(!event||event.cancelled)return;
  const action=el('decision').value,player=action==='cancel'?'':el('subject').value.trim();
  if(confirm(action.toUpperCase()+' '+player+' in '+event.name+'?'))manage('/moderate',{event:event.id,action,player,reason:el('reason').value});
};

let timer;
function schedule(){
  clearInterval(timer);
  const delay=Number(el('interval').value);
  if(delay)timer=setInterval(()=>{if(!document.hidden&&!el('reload').disabled)load();},delay*1000);
}
for(const id of ['interval']){
  try{
    const value=localStorage.getItem('pinhead-'+id);
    if([...el(id).options].some(o=>o.value===value))el(id).value=value;
  }catch{}
  el(id).onchange=()=>{
    try{localStorage.setItem('pinhead-'+id,el(id).value);}catch{}
    schedule();
    load();
  };
}
el('manager').ontoggle=()=>{if(el('manager').open)loadEvents();};
addEventListener('DOMContentLoaded',()=>{schedule();route();load();});

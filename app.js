// Use the browser's regional conventions and local zone for all displayed dates.
const regional=(()=>{
  const locale=new Intl.DateTimeFormat().resolvedOptions().locale;
  const calendar={year:'numeric',month:'2-digit',day:'2-digit'};
  const clock={hour:'numeric',minute:'2-digit'};
  function formatter(options){
    const fmt=new Intl.DateTimeFormat(locale,options);
    return value=>{
      if(value==null||value==='')return '—';
      // Calendar-only values must not move to the previous day west of UTC.
      const d=new Date(/^\d{4}-\d{2}-\d{2}$/.test(value)?value+'T00:00:00':value);
      return Number.isNaN(d.getTime())?'—':fmt.format(d);
    };
  }
  return {locale,zone:new Intl.DateTimeFormat().resolvedOptions().timeZone,
    day:formatter(calendar),schedule:formatter({...calendar,...clock}),
    stamp:formatter({...calendar,...clock,second:'2-digit'}),
    time:formatter({...clock,second:'2-digit'})};
})();
const api = 'https://pinhead-leaderboard-api.onrender.com';
const el = id => document.getElementById(id);
const variant = r => [r.table,r.version,r.rules].join(' / ');
const title = r => Object.hasOwn(titles,r.table) ? titles[r.table] : r.table.replaceAll('-',' ');
const rom = r => r.version.startsWith('rom-') ? r.version.slice(4) : 'ROMless';
const label = r => title(r);
const points = r => BigInt(r.score).toLocaleString();
const link = (name,path) => {
  const a=document.createElement('a');
  a.href='#'+path;
  a.textContent=name;
  return a;
};
const tableLink = r => link(title(r),'scores?board='+encodeURIComponent(variant(r)));
const playerLink = r => {
  const node=profileLink(r.player);
  if(r.table)node.dataset.board=variant(r);
  kingPin(node);
  return node;
};
const regions=new Intl.DisplayNames(['en'],{type:'region'});
const codes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ').sort((a,b)=>regions.of(a).localeCompare(regions.of(b)));
for(const [id,blank] of [['country','Private'],['findCountry','All countries'],['competitionCountry','Worldwide']]){
  el(id).replaceChildren(new Option(blank,''),...codes.map(c=>new Option(regions.of(c),c)));
}
const countryName=r=>r.country?regions.of(r.country):'—';
const date=r=>!r.received?'—':regional.stamp(r.received);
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
    if(row.player&&row.player===el('identity').textContent)line.className='ownScore';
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
  rows=[...rows].sort((a,b)=>Number(BigInt(b.score)-BigInt(a.score)));
  let rank=0;
  return rows.map((row,i)=>{
    if(!i || row.score!==rows[i-1].score)rank=i+1;
    return {...row,rank};
  });
}
let scores=[],boards=[],selected=[],current='',modeRequest=0;
let accountRequest=null,session=0,loading=0,personalRequest=0;
async function get(path){
  const controller=new AbortController();
  const limit=setTimeout(()=>controller.abort(),75000);
  try{
    const res=await fetch(api+'/api/v1/'+path,{credentials:'omit',cache:'no-store',signal:controller.signal});
    if(!res.ok)throw Object.assign(new Error('Score request failed'),{status:res.status});
    const data=await res.json();
    if((path==='boards'||path==='recent')&&!Array.isArray(data))throw new SyntaxError('Invalid score response');
    return data;
  }finally{clearTimeout(limit);}
}
async function showBoard(){
  const request=++modeRequest;
  const own=el('myRank');
  own.hidden=true;
  const choice=el('board').value;
  if(choice)current=choice;
  const combined=choice==='all';
  el('modes').closest('article').hidden=combined;
  el('standings').closest('.pair').classList.toggle('combined',combined);
  selected=scores.filter(r=>variant(r)===choice && matchesPlayer(r));
  const row=selected[0];
  if(standingsUnavailable&&!lastStandings){
    el('matches').textContent='Standings unavailable';
    el('selected').textContent='Waiting for the score service';
    el('standings').replaceChildren('Refresh to try again.');
    el('modes').replaceChildren();
    el('results').hidden=true;
    return;
  }
  if(combined){
    el('selected').textContent='All tables';
    el('modes').replaceChildren();
    const gaps=new Map(),leaders=new Map();
    for(const r of scores.slice().sort((a,b)=>a.rank-b.rank)){
      const key=variant(r),prev=leaders.get(key);
      if(!prev||prev.rank!==r.rank)leaders.set(key,{rank:r.rank,score:r.score,
        gap:prev?(BigInt(prev.score)-BigInt(r.score)+1n).toLocaleString():'—'});
      gaps.set(r,leaders.get(key).gap);
    }
    selected=scores.filter(matchesPlayer);
    grid('standings',selected,{Rank:columns.Rank,Player:playerLink,Score:points,
      Table:r=>tableLink(r),'To pass':r=>gaps.get(r),Country:countryName,Date:date,
      'Version / rules':r=>r.version+' / '+r.rules},'No matching scores.');
    return;
  }
  el('selected').textContent=row?label(row):'No matching table';
  grid('standings',selected,{Rank:columns.Rank,Player:playerLink,Date:r=>regional.day(r.received),Score:points});
  const all=scores.filter(r=>variant(r)===choice);
  const best=all.find(r=>r.player===me());
  if(row&&best){
    const ahead=best&&all.filter(r=>r.rank<best.rank).at(-1);
    own.textContent='Your global position · #'+best.rank+' of '+all.length+' · '+points(best)+
      (ahead?' · '+(BigInt(ahead.score)-BigInt(best.score)+1n).toLocaleString()+' to move up':' · Table leader');
    own.hidden=false;
  }
  el('modes').textContent='';
  if(!row || page()!=='scores')return;
  el('modes').textContent='Loading modes…';
  try{
    const data=await modeRows(row);
    if(request!==modeRequest)return;
    const shared=data.filter(matchesPlayer);
    el('modes').replaceChildren();
    if(shared.length)grid('modes',shared,{Mode:r=>r.mode.replaceAll('-',' '),Player:playerLink,Score:points});
  }catch{if(request===modeRequest)el('modes').textContent='Mode rankings are unavailable.';}
}
async function modeRows({table,version,rules}){
  const data=await get('modes?'+new URLSearchParams({table,version,rules}));
  const groups=new Map();
  const countries=new Map(scores.map(r=>[r.player,r.country]));
  for(const item of data){
    if(!groups.has(item.mode))groups.set(item.mode,[]);
    groups.get(item.mode).push({...item,table,version,rules,country:countries.get(item.player)});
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
  const hits=scores.filter(r=>matchesPlayer(r));
  const keys=new Set(hits.map(variant));
  const matches=boards.filter(r=>keys.has(variant(r)));
  el('matches').textContent=matches.length?matches.length+' tables · '+hits.length+' player bests':'No matches. Try a shorter name or clear the filters.';
  const results=el('results');
  results.hidden=true;
  options('board',[['All tables','all'],...matches.map(r=>[label(r),variant(r)])],current||'all');
  syncTablePicker();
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
    const day=iso=>regional.stamp(iso);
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
  const pages=['home','downloads','scores','account','guide','settings','export','player','about','competitions','friends','challenges','career'];
  const active=pages.includes(page())?page():'home';
  for(const id of pages){
    const section=el(id);
    if(id!==active&&!section.hidden){
      for(const panel of section.querySelectorAll("details[open]"))panel.open=false;
    }
    section.hidden=id!==active;
  }
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+active || (a.hash==='#account' && ['settings','export'].includes(active)))a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  if(navigate && active==='scores' && params.has('board')){
    current=params.get('board');
    el('search').value=el('findCountry').value=el('findPlayer').value='';
  }
  if(active==='player')showPlayer(params.get('player'));
  if(active==='friends'&&navigate)showFriends();
  if((active==='account'&&me()&&(!roleChecked||el('manager').open||!navigate)))loadEvents();
  el('status').parentElement.hidden=['competitions','challenges','career','about','guide','account','settings'].includes(active);
  if(active==='competitions' && navigate){
    if(!el('cupMember').hidden&&centreData&&Date.now()-lastCentre<20000&&me()===centreUser){
      el('cupNotice').textContent='';showCentre(centreData);
    }else loadCups();
  }
  if(active==='scores')filter();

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
  clearPreview();
  el('eventKind').value='';
  accountRequest=request;
  resetCommunity();
  resetProfile();
  el('personal').hidden=!request;
  el('mine').replaceChildren();
  el('identity').textContent=handle||'';
  markPlayer(el('identity'),handle||'');
  resetCups();
  el('feedback').textContent=el('result').textContent='';
  for(const node of document.querySelectorAll('.guest,.owner'))node.hidden=node.classList.contains('guest')?!!handle:!handle;
  exportChoices();
  if(handle){if(page()==='friends')showFriends();else checkInvites();}
  personal();
  route(false);
  if(handle)dispatchEvent(new Event('playeravailable'));
}
let lastStandings='', standingsUnavailable=false;
function failureMessage(error){
  if(!navigator.onLine)return 'Offline. Scores will refresh when you reconnect.';
  if(error.status===429)return 'Too many score requests. Wait a minute before refreshing.';
  if(error.status)return 'Score service unavailable (HTTP '+error.status+').';
  if(error.name==='AbortError')return 'The score service took too long to respond.';
  if(error.name==='SyntaxError')return 'The score service returned an unreadable response.';
  return 'The browser could not reach the score service.';
}
async function load(){
  if(el('reload').disabled)return;
  const id=++loading;
  el('status').textContent='Refreshing scores…';
  const slow=setTimeout(()=>{if(id===loading)el('status').textContent='The score service may be waking up. This can take about a minute.';},5000);
  if(page()==='friends')showFriends();
  else checkInvites();
  refreshOG();
  el('reload').disabled=true;
  personal();
  const paths=['boards','recent'];
  const replies=await Promise.allSettled(paths.map(path=>get(path)));
  clearTimeout(slow);
  const retry=paths.filter((_,i)=>{
    const r=replies[i];
    return r.status==='rejected' && (r.reason instanceof TypeError || [502,503,504].includes(r.reason.status));
  });
  if(retry.length && navigator.onLine && id===loading){
    const error=replies[paths.indexOf(retry[0])].reason;
    el('status').textContent=failureMessage(error)+' Retrying once in 5 seconds…';
    await new Promise(resolve=>setTimeout(resolve,5000));
    el('status').textContent='Reconnecting to the score service…';
    const results=await Promise.allSettled(retry.map(path=>get(path)));
    retry.forEach((path,i)=>{replies[paths.indexOf(path)]=results[i];});
  }
  const [best,recent]=replies;
  if(id!==loading)return;
  el('reload').disabled=false;
  if(recent.status==='fulfilled')grid('global',recent.value,latest);
  else if(!el('global').querySelector('table'))el('global').replaceChildren('Recent scores unavailable. ',link('Browse table standings','scores'));
  if(best.status==='rejected'){
    standingsUnavailable=true;
    el('status').textContent=failureMessage(best.reason)+(lastStandings?' Showing standings from '+lastStandings+'.':'')+
      (navigator.onLine && best.reason.status!==429?' Select Refresh to try again.':'');
    if(page()==='scores')filter();
    return;
  }
  standingsUnavailable=false;
  lastStandings=regional.time(new Date());
  el('apiWarning').hidden=!best.value.some(r=>!r.received);
  const grouped=new Map();
  for(const item of best.value){
    const key=variant(item);
    if(!grouped.has(key))grouped.set(key,[]);
    grouped.get(key).push(item);
  }
  scores=Array.from(grouped.values()).flatMap(ranked);
  indexLeaders();
  paintOG();
  boards=Array.from(new Map(scores.map(r=>[variant(r),r])).values()).sort((a,b)=>label(a).localeCompare(label(b)));
  el('status').textContent=(recent.status==='rejected'?'Recent games unavailable. ':'')+'Standings updated '+lastStandings;
  route(false);
  if(page()==='account'&&me())renderProfile(me(),true);
  if(page()==='friends'&&me())compareFriends();
}
const eventCategory=e=>!e?'':/multi[- ]?ball/i.test(e.name)?'Multiball':e.action?'Mode':'Legacy best';
const gameplayEventLabel=e=>e.name.replaceAll('-',' ');
// Each private score carries one player's ordered events for one game.
function withOutcomes(events){
  const pending=new Map();
  const rows=events.map(event=>({...event,outcome:event.action?'No end recorded':'Legacy best'}));
  for(const row of rows){
    if(!row.action)continue;
    if(row.action==='started'||!pending.has(row.name))pending.set(row.name,[]);
    const attempt=pending.get(row.name);
    attempt.push(row);
    if(row.action==='started')continue;
    const result=row.action==='failed'?'Failed':attempt.some(e=>e.action==='completed')?'Completed':'Ended';
    for(const item of attempt)item.outcome=result;
    // The server may attach the final score to the earlier completion marker.
    if(row.action!=='completed'||row.duration!=null)pending.delete(row.name);
  }
  return rows;
}
let previewRequest=0,previewRows=[],visibleEvents=0;
function clearPreview(){
  previewRequest++;
  el('feedback').textContent='';
  previewRows=[];
  visibleEvents=0;
  el('attemptInfo').textContent='';
  el('moreAttempts').hidden=true;
  el('gameplayPreview').replaceChildren();
}
function showAttempts(){
  visibleEvents=Math.min(previewRows.length,visibleEvents+50);
  el('attemptInfo').textContent='Showing '+visibleEvents+' of '+previewRows.length+' events. An ended mode may have no confirmed result.';
  el('moreAttempts').hidden=visibleEvents>=previewRows.length;
  grid('gameplayPreview',previewRows.slice(0,visibleEvents),{Table:title,Submitted:date,Category:r=>eventCategory(r.event),
    Event:r=>gameplayEventLabel(r.event),Outcome:r=>r.event.outcome,Action:r=>r.event.action==='finished'?'Ended':r.event.action||'Best',
    Points:r=>r.event.score==null?'—':BigInt(r.event.score).toLocaleString(),Seconds:r=>r.event.duration??'—'});
}
el('moreAttempts').onclick=showAttempts;
for(const id of ['myTable','eventKind'])el(id).addEventListener('change',clearPreview);
el('clearStandings').onclick=()=>{
  el('search').value=el('findCountry').value=el('findPlayer').value='';
  current='all';history.replaceState(null,'','#scores');
  filter();
  el('search').focus();
};
function download(rows,name){
  if(!rows.length){el('feedback').textContent='No scores for this selection.';return;}
  const quote=value=>{
    const s=String(value??'');
    return '"'+(/^[\s=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
  };
  const lines=[['Table','ROM','Rules','Player','Country','Played','Submitted','Score','Global rank','Personal rank','Personal best','Duration (s)','Balls','Extra balls','Tilts','Mode history','Mode','Action','Mode points','Mode seconds','Slot','Category','Event order','Attempt outcome'],
    ...rows.map(r=>[title(r),rom(r),r.rules,r.player,r.country?countryName(r):'',
      r.details?.played?regional.stamp(r.details.played):'',date(r),r.score,r.rank,r.personalRank,r.personalRank===1?'Yes':'No',
      r.details?.duration,r.details?.balls,r.details?.extras,r.details?.tilts,
      r.history.map(m=>[m.name,m.action,m.score==null?'':'('+m.score+')'].filter(Boolean).join(' ')).join(' | '),
      r.event?.name,r.event?.action,r.event?.score,r.event?.duration,'P1',eventCategory(r.event),r.order,r.event?.outcome])];
  const csv=lines.map(row=>row.map(quote).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  a.download=['pinhead',name.replace(/[^a-z0-9_-]/gi,'-'),new Date().toISOString().replace(/[:.]/g,'-'),crypto.randomUUID().slice(0,8)].join('-')+'.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  el('feedback').textContent=rows.length+(rows[0].event?' events exported.':' scores exported.');
}
for(const [button,kind] of [['allCsv','games'],['bestCsv','bests'],['modeCsv','modes'],['previewEvents','preview']]){
  el(button).onclick=async()=>{
    const id=session,key=el('myTable').value;
    clearPreview();
    const task=previewRequest,category=el('eventKind').value;
    el('attemptInfo').textContent='Loading your scores…';
    try{
      const data=await accountRequest('/scores');
      if(task!==previewRequest||id!==session)return;
      if(key!==el('myTable').value){clearPreview();return;}
      el('attemptInfo').textContent='';
      const best=new Set();
      let rows=data.scores.filter(r=>!key||variant(r)===key).map(r=>{
        const above=x=>variant(r)===variant(x)&&BigInt(x.score)>BigInt(r.score);
        return {...r,player:data.player,country:scores.find(x=>x.player===data.player)?.country,
          rank:r.rank??1+scores.filter(above).length,personalRank:r.personalRank??1+data.scores.filter(above).length,
          history:r.details?.events?.length?r.details.events:r.modes||[]};
      });
      if(kind==='bests')rows=rows.filter(r=>r.personalRank===1&&!best.has(variant(r))&&best.add(variant(r)));
      if(kind==='modes'||kind==='preview')rows=rows.flatMap(r=>withOutcomes(r.history).map((event,i)=>({...r,event,order:i+1,history:[]})));
      if((kind==='modes'||kind==='preview')&&!rows.length){
        el('feedback').textContent='No shared attempts for this selection. Enable uploads and gameplay sharing in Settings → Players before your next P1 game. For earlier attempts use Gameplay → Export in the desktop app.';
        return;
      }
      if(category && (kind==='preview'||kind==='modes')){
        rows=rows.filter(r=>eventCategory(r.event)===category);
        if(!rows.length){el('attemptInfo').textContent='No events in this category. Choose All attempts to see the other records.';return;}
      }
      el('feedback').textContent='';
      if(kind==='preview'){
        previewRows=rows;
        showAttempts();
        return;
      }
      download(rows,[data.player,kind,key||'all'].join('-').slice(0,100));
    }catch{if(task===previewRequest && id===session)el('attemptInfo').textContent='Could not load your scores. Check your connection and sign-in, then try again.';}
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

for(const id of ['findPlayer','findCountry'])el(id).oninput=()=>{
  current='all';history.replaceState(null,'','#scores');
  filter();
};
el('board').onchange=()=>{
  history.replaceState(null,'','#scores?board='+encodeURIComponent(el('board').value));
  showBoard();
};
el('reload').onclick=load;
addEventListener('online',()=>load());
addEventListener('offline',()=>el('status').textContent='Offline. Scores will refresh when you reconnect.');
const old=new URLSearchParams(location.search);
if(old.has('player')||old.has('board'))history.replaceState(null,'',location.pathname+'#'+(old.has('player')?'player':'scores')+'?'+old);
window.onhashchange=()=>{route();window.scrollTo(0,0);};
let friendships=[],eventsList=[],friendSerial=0,eventSerial=0,scoreSerial=0;
const me=()=>el('identity').textContent;
const profileLink=name=>markPlayer(link(name,'player?player='+encodeURIComponent(name)),name);
function resetCommunity(){
  friendSerial++;
  eventSerial++;
  friendships=[];
  el('friendAlert').hidden=true;
  el('friendMessage').textContent='';
  inviteState=null;
  for(const id of ['audit','adminNote','friendList','friendNote','myProfile','friendRanks','inviteNote'])el(id).replaceChildren();
  for(const id of ['moderate','createEvent','addFriend'])el(id).reset();
  resetTournament();
  el('adminToggle').hidden=true;
  el('manager').hidden=true;
  el('manager').open=false;
}
const badges=[
  ['first','First game','Submit a game online.'],
  ['explorer','Explorer','Submit games on five different tables.'],
  ['leader','Table leader','Reach first place on one table.'],
  ['triple','Triple crown','Lead three table variants at once.'],
  ['million','Million Club','Score at least 1,000,000 in one game.'],
  ['billion','The Billionaire’s Club','Score at least 1,000,000,000 in one game.'],
  ['trillion','Trillions Club','Score at least 1,000,000,000,000 in one game.'],
  ['god','God Mode','Complete every verified mode, set the highest score in each and top the global table, all in one game.'],
  ['century','Century Club','Play 100 games.','games',100],
  ['addict','Pinball Addict','Play 1,000 games.','games',1000],
  ['tour','World Tour','Play 25 tables.','tables',25],
  ['collector','Collector','Play 50 tables.','tables',50],
  ['completionist','Pinball Wizard','Play 100 tables.','tables',100],
  ['hat','Career Hat Trick','Win three scheduled tournaments.','wins',3],
  ['streak','Unstoppable','Win five consecutive tournaments entered.','streak',5],
  ['comeback','Comeback King','Beat your personal best after ball two at half that best or less in a standard three-ball game.'],
  ['flawless','Flawless','Finish three tracked balls on The Matrix with points and zero observed tilts.'],
  ['record','Dethroned','Beat another player’s global record.'],
  ['friend','Friendship','Make your first mutual friend.'],
  ['debut','Tournament Debut','Finish a scheduled tournament with a qualifying score.'],
  ['og','OG','Awarded by an administrator to selected early players.']
];
for(const [key,name,description] of badges){
  if(key==='og')continue;
  const li=document.createElement('li');
  li.textContent=name+' — '+description;
  const icon=document.createElement('img');icon.src='art/'+key+'.svg';icon.alt='';li.prepend(icon);
  el('badgeHelp').append(li);
}
el('grant').onsubmit=e=>{
  e.preventDefault();
  return awardOG(el('ogPlayer').value.toUpperCase(),e.submitter.value==='give');
};
async function showPlayer(name){
  const bests=scores.filter(r=>r.player===name);
  const count=new Set(bests.map(r=>r.table)).size;
  const wins=bests.filter(r=>r.rank===1).length;
  if(el('profile').textContent!==name)el('inviteNote').textContent='';
  el('profile').textContent=name;
  markPlayer(el('profile'),name);
  el('playerBio').textContent=[bests[0]?.country?countryName(bests[0]):'',count+' tables',wins+' first places'].filter(Boolean).join(' · ');
  el('invite').hidden=!me()||name===me()||!bests.length;
  el('invite').onclick=withFeedback(()=>changeFriend(name,'request','inviteNote'));
  el('trophyPanel').hidden=el('publicCard').dataset.player!==name||!el('publicCups').childNodes.length;
  renderProfile(name,false);
  grid('bests',bests,{Table:r=>link(label(r),tableLink(r).hash.slice(1)),Rank:columns.Rank,Date:date,Score:points});
}
function compareFriends(){
  const handles=new Set([me(),...friendships.filter(f=>f.status==='friends').map(f=>f.player)]);
  const rows=scores.filter(r=>variant(r)===el('friendBoard').value&&handles.has(r.player));
  const group=ranked(rows);
  grid('friendRanks',group,columns,'No scores in your group for this table.');
  const own=group.find(s=>s.player===me());
  if(own)el('friendRanks').prepend(textNode('p',label(own)+' · '+(own.rank===1?'You lead this group':(BigInt(group[0].score)-BigInt(own.score)+1n).toLocaleString()+' to take the lead')));
}
el('friendBoard').onchange=compareFriends;
// Only remember outbound requests and unread acceptances for this browser and handle.
let inviteState=null;
const inviteKey=()=> 'pinhead-invites-'+me();
function inviteData(){
  if(!inviteState){
    try{inviteState=JSON.parse(localStorage.getItem(inviteKey()));}catch{}
    if(!['sent','unread'].every(k=>Array.isArray(inviteState?.[k])))inviteState={sent:[],unread:[]};
  }
  return inviteState;
}
function saveInvites(){
  try{localStorage.setItem(inviteKey(),JSON.stringify(inviteState));}catch{}
}
function observeFriends(data){
  const state=inviteData();
  const mutual=new Set(data.filter(r=>r.status==='friends').map(r=>r.player));
  state.unread=[...new Set([...state.unread,...state.sent])].filter(name=>mutual.has(name));
  state.sent=data.filter(r=>r.status==='sent').map(r=>r.player);
  saveInvites();
  updateFriends(data);
  el('friendMessage').textContent=state.unread.length?state.unread.join(', ')+' accepted your friend request.':'';
}
el('dismissFriend').onclick=()=>{
  inviteData().unread=[];
  saveInvites();
  el('friendAlert').hidden=true;
};
async function checkInvites(){
  if(!me()||!accountRequest)return;
  const serial=++friendSerial;
  try{
    const data=await accountRequest('/friends');
    if(serial===friendSerial)observeFriends(data);
  }catch{/* Retry on the next refresh. */}
}
async function showFriends(){
  const serial=++friendSerial;
  if(!me())return;
  el('myProfile').replaceChildren('My profile · ',profileLink(me()));
  try{
    const data=await accountRequest('/friends');
    if(serial!==friendSerial)return;
    friendships=data;
    observeFriends(data);
    const list=el('friendList');
    list.replaceChildren();
    for(const status of ['received','sent','friends']){
      const items=data.filter(f=>f.status===status);
      if(!items.length)continue;
      list.append(textNode('h3',({received:'Incoming requests',sent:'Waiting for a reply',friends:'Friends'})[status]+' · '+items.length));
      for(const item of items){
      const row=document.createElement('div');
      row.className='relationship';
      row.append(profileLink(item.player),{friends:'Friends',sent:'Pending',received:'Incoming request'}[item.status]);
      function action(label,kind){
        const button=document.createElement('button');
        button.textContent=label;
        button.onclick=withFeedback(()=>changeFriend(item.player,kind,'friendNote'));
        row.append(button);
      }
      if(item.status==='received')action('Accept','accept');
      action({received:'Decline',sent:'Withdraw',friends:'Remove'}[item.status],'remove');
      list.append(row);
      }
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
    if(action==='request'){
      friendSerial++;
      const state=inviteData();
      state.sent=[...new Set([...state.sent,player.trim().toUpperCase()])];
      saveInvites();
    }
    el(target).textContent={request:'Request sent.',accept:'Friend added.',remove:'Connection removed.'}[action];
    if(page()==='friends')showFriends();
  }catch{if(id===session)el(target).textContent='Check the public handle and existing requests.';}
}
el('addFriend').onsubmit=e=>{e.preventDefault();return changeFriend(el('otherPlayer').value.trim(),'request','friendNote');};
async function showEvent(){
  const serial=++scoreSerial;
  const event=eventsList.find(x=>x.id===el('eventList').value);
  el('eventScores').replaceChildren();
  if(!event){el('eventInfo').textContent='No tournaments in this view.';return;}
  const state=event.cancelled?'Cancelled':Date.now()<Date.parse(event.start)?'Upcoming':Date.now()>=Date.parse(event.end)?'Ended':'Live';
  el('eventInfo').textContent=[state,label(event),regional.stamp(event.start)+' – '+regional.stamp(event.end)].join(' · ');
  if(event.cancelled)return;
  try{
    const rows=await get('events/'+event.id);
    if(serial===scoreSerial)grid('eventScores',ranked(rows),columns,'No qualifying scores yet.');
  }catch{if(serial===scoreSerial)el('eventScores').textContent='Could not retrieve results.';}
}
async function loadEvents(selectName){
  const seq=++eventSerial;
  try{
    const managing=page()==='account'&&!!me();
    let access;
    if(managing){
      access=await accountRequest('/management');
      if(seq!==eventSerial)return;
      roleChecked=true;
      el('adminToggle').hidden=!access.admin;
      el('manager').hidden=!access.admin;
      if(!access.admin)el('manager').open=false;
      if(!access.admin||!el('manager').open)return;
      const updated=Object.hasOwn(access,'owner');
      el('editEvent').disabled=true;
      el('reviewPanel').hidden=!updated;
      if(!updated)clearEvent();
      ownerAccess=!!access.owner;
      el('adminRole').textContent=(ownerAccess?'Owner':'Administrator')+(updated?' · API connected':' · Additional tools require the 0.8.5 API');
      if(!ownerAccess&&el('action').querySelector('[value="appoint"],[value="demote"]'))el('review').hidden=true;
    }
    if(el('competitionTools').hidden){
      if(managing)showAudit(access.audit,[]);
      return;
    }
    const data=await get('events');
    if(seq!==eventSerial)return;
    eventsList=data;
    if(!managing){
      const requested=new URLSearchParams(location.hash.split('?')[1]).get('event');
      const match=data.find(e=>e.id===requested);
      if(match)el('eventFilter').value=periodOf(match);
      filterEvents(requested||el('eventList').value);
      return;
    }
    const chosen=data.find(e=>e.id===selectName)?.id||data.find(e=>e.name===selectName)?.id||el('adminEvent').value;
    options('adminEvent',data.map(e=>[eventLabel(e),e.id]),chosen);
    adminFeatures=access;
    await selectTournament();
    if(seq!==eventSerial)return;
    options('eventBoard',boards.map(r=>[label(r),variant(r)]));
    showAudit(access.audit,data);
  }catch{if(seq===eventSerial)el(page()==='account'?'notice':'eventInfo').textContent='Tournament service unavailable.';}
}
function showAudit(audit,data){
    grid('audit',audit,{Actor:r=>r.actor?profileLink(r.actor):'—',Tournament:r=>data.find(e=>e.id===r.eventId)?.name||'—',Player:r=>r.player?profileLink(r.player):'—',
      Decision:r=>r.action,Reason:r=>r.reason,Date:r=>date({received:r.recorded})},'No decisions yet.');
}
let timer;
function schedule(){
  clearInterval(timer);
  const delay=Number(el('interval').value);
  if(delay)timer=setInterval(()=>{if(!document.hidden&&!el('reload').disabled&&!['account','player','career','challenges','guide','about','competitions'].includes(page())&&document.activeElement!==el('search'))load();},delay*1000);
}
const rateSelect=el('interval'),quickSelect=el('quickRate'),rateEditor=el('rateEditor');
const rateLimit=3,rateKey='pinhead-custom-minutes';
const presetRates=new Set([...quickSelect.options].map(option=>option.value));
const savedRates=new Set();
function isCustom(minutes){
  return Number.isInteger(minutes)&&minutes>=1&&minutes<=1440&&!presetRates.has(String(minutes*60));
}
function renderRates(){
  const active=quickSelect.value;
  const list=el('savedRates');
  list.replaceChildren();
  el('rateCount').textContent='Custom times · '+savedRates.size+'/'+rateLimit;
  rateSelect.querySelector('[value="custom"]').disabled=savedRates.size>=rateLimit;
  for(const select of [rateSelect,quickSelect]){
    select.querySelectorAll('[data-custom]').forEach(option=>option.remove());
    for(const minutes of savedRates){
      const option=new Option('Every '+minutes+' minutes',String(minutes*60));
      option.dataset.custom='';
      select.add(option,select.querySelector('[value="0"]'));
    }
    select.value=active;
  }
  for(const minutes of savedRates){
    const button=document.createElement('button');
    button.type='button';
    const chip=document.createElement('span');
    chip.dataset.seconds=String(minutes*60);
    chip.textContent=minutes+' min';
    button.textContent='×';
    button.title='Remove '+minutes+' minutes';
    button.setAttribute('aria-label',button.title);
    button.onclick=()=>{
      const current=quickSelect.value;
      savedRates.delete(minutes);
      renderRates();
      rateEditor.hidden=true;
      el('rateStatus').textContent='';
      if(current===String(minutes*60)){
        applyRate('0');
        if(!el('rateStatus').textContent)el('rateStatus').textContent='Automatic refresh is now set to Manual only.';
      }
      storeRates();
      rateSelect.focus();
    };
    chip.append(button);
    list.append(chip);
  }
  highlightRate();
}
function highlightRate(){
  for(const chip of el('savedRates').children)
    chip.classList.toggle('active',chip.dataset.seconds===quickSelect.value);
}
function storeRates(){
  try{localStorage.setItem(rateKey,JSON.stringify([...savedRates]));}
  catch{el('rateStatus').textContent='This browser could not save your custom times.';}
}
try{
  // Earlier builds stored one number.
  const stored=JSON.parse(localStorage.getItem(rateKey));
  for(const minutes of Array.isArray(stored)?stored:[stored]){
    if(isCustom(minutes))savedRates.add(minutes);
    if(savedRates.size===rateLimit)break;
  }
}catch{}
renderRates();
try{
  const saved=localStorage.getItem('pinhead-interval');
  if([...quickSelect.options].some(option=>option.value===saved))quickSelect.value=rateSelect.value=saved;
}catch{}
highlightRate();
function applyRate(value){
  rateEditor.hidden=true;
  quickSelect.value=rateSelect.value=value;
  highlightRate();
  el('rateStatus').textContent='';
  try{localStorage.setItem('pinhead-interval',value);}
  catch{el('rateStatus').textContent='This browser could not save your preference.';}
  schedule();
  load();
}
quickSelect.onchange=()=>applyRate(quickSelect.value);
rateSelect.onchange=()=>{
  if(rateSelect.value!=='custom')return applyRate(rateSelect.value);
  rateSelect.value=quickSelect.value;
  rateEditor.hidden=false;
  el('rateMinutes').focus();
};
el('rateCancel').onclick=()=>{rateEditor.hidden=true;rateSelect.focus();};
rateEditor.onsubmit=event=>{
  event.preventDefault();
  const minutes=el('rateMinutes').valueAsNumber;
  const value=String(minutes*60);
  if(!presetRates.has(value)&&!savedRates.has(minutes)){
    if(!isCustom(minutes)||savedRates.size>=rateLimit)return;
    savedRates.add(minutes);
    renderRates();
  }
  applyRate(value);
  storeRates();
  rateEditor.reset();
  rateSelect.focus();
};
el('adminToggle').onclick=()=>{
  const manager=el('manager');
  if(manager.hidden)return;
  manager.open=!manager.open;
  if(manager.open)manager.querySelector('summary').focus();
};
el('manager').ontoggle=()=>{
  el('adminToggle').setAttribute('aria-expanded',String(el('manager').open));
  if(el('manager').open)loadEvents();
};
addEventListener('DOMContentLoaded',()=>{schedule();route();load();});

async function checkSeasonFeatures(){
  try{
    const response=await fetch(api+'/api/v1/version',{cache:'no-store'});
    if(!response.ok)return;
    const features=await response.json();
    el('careerLink').hidden=!features.progression;
  }catch{/* The other navigation links work independently of the service. */}
}
addEventListener('DOMContentLoaded',checkSeasonFeatures);
addEventListener('online',checkSeasonFeatures);

for(const entry of ['King Pin — Win a tournament.', 'Back for More — Win two tournaments entered in a row.', 'Hat Trick — Win three tournaments entered in a row.', 'Trophy Hunter — Win tournaments on five different tables.', 'Always the Bridesmaid — Finish second in five tournaments.', 'The One — Win a tournament on The Matrix.', 'My Precious — Win a tournament on The Lord of the Rings.', 'Crown Collector — Hold crowns on five different tables at once.', 'By a Whisker — Beat another player’s record by less than 0.1%.', 'Weekend Warrior — Win a weekly challenge.', 'Employee of the Month — Win a monthly challenge.', 'Double Trouble — Win weekly and monthly challenges on the same table.', 'Podium Regular — Earn ten challenge medals.', 'Going for Gold — Earn five challenge gold medals.', 'Full House — Earn gold, silver and bronze in challenges.', 'Practice Makes Perfect — Improve your personal best ten times on one table and ruleset.'])el('badgeHelp').append(Object.assign(document.createElement('li'),{textContent:entry}));

// Only the title is shown and searched. The selected value keeps its ruleset.
function syncTablePicker(){
  const input=el('search'),select=el('board');
  if(document.activeElement!==input||el('tableOptions').hidden)
    input.value=select.selectedOptions[0]?.text||'';
  else input.dispatchEvent(new Event('input'));
}
(()=>{
  const input=el('search'),list=el('tableOptions'),select=el('board');
  let cursor=-1;
  function close(){
    list.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    input.value=select.selectedOptions[0]?.text||'';
  }
  function choose(item){
    if(!item?.dataset.value)return;
    select.value=item.dataset.value;
    close();
    select.dispatchEvent(new Event('change'));
    input.blur();
  }
  function open(term=''){
    list.replaceChildren();cursor=-1;
    input.setAttribute('aria-expanded','true');
    input.removeAttribute('aria-activedescendant');
    list.hidden=false;
    const words=term.trim().toLowerCase().split(/\s+/);
    const sorted=Array.from(select.options).sort((a,b)=>a.text.localeCompare(b.text,undefined,{numeric:true}));
    for(const opt of sorted){
      if(!words.every(w=>opt.text.toLowerCase().includes(w)))continue;
      const item=document.createElement('div');
      item.textContent=opt.text;item.dataset.value=opt.value;
      item.role='option';item.id='tableOption'+opt.index;
      item.setAttribute('aria-selected',opt.selected);
      item.onclick=()=>choose(item);
      list.append(item);
    }
    if(!list.children.length)list.textContent='No matching table names';
  }
  input.onfocus=()=>{open();input.select()};
  input.onclick=()=>{if(list.hidden)open()};
  input.oninput=()=>open(input.value);
  input.onblur=close;
  list.onmousedown=e=>e.preventDefault();
  input.onkeydown=e=>{
    if(e.key==='Escape'){close();input.select();return}
    if(e.key==='Enter'&&!list.hidden){e.preventDefault();choose(list.children[Math.max(0,cursor)]);return}
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();if(list.hidden)open();
    if(!list.children.length)return;
    cursor=Math.min(list.children.length-1,Math.max(0,cursor+(e.key==='ArrowDown'?1:-1)));
    [...list.children].forEach((item,i)=>item.classList.toggle('focused',i===cursor));
    input.setAttribute('aria-activedescendant',list.children[cursor].id);
    list.children[cursor].scrollIntoView({block:'nearest'});
  };
})();

// Count visible browser sessions and paired cabinets once per player.
(()=>{
  const label=el('activity');
  let sequence=0;
  async function update(){
    if(document.hidden)return;
    const ticket=++sequence;
    try{
      const counts=await (me()&&accountRequest?accountRequest('/activity'):get('account/activity'));
      if(ticket!==sequence)return;
      label.textContent=counts.online+' online now · '+counts.recent+' scored in the last 30 min';
    }catch{if(ticket===sequence)label.textContent='';}
  }
  addEventListener('playeravailable',update);
  document.addEventListener('visibilitychange',update);
  setInterval(update,60000);
  update();
})();

// Tournament views use URL fragments so browser Back and shared links still work.
let centreData=null,centreUser='',centreBusy=false,lastCentre=0;
const cupParams=()=>new URLSearchParams(location.hash.split('?')[1]);
const adminView=()=>cupParams().get('manage')||'events';
const centreViews={overview:'Overview',browse:'Browse',mine:'My tournaments',results:'Results',rank:'Rankings',hall:'Hall of Fame'};
const manageViews={events:'Manage events',players:'Players',draws:'Draws',matches:'Matches',reviews:'Results review'};
const cupPath=(tab='overview',e=null)=>'competitions?tab='+tab+(e?'&event='+encodeURIComponent(e.id):'');
const champ=e=>e.bracket?.current.champion;
const phaseOf=e=>e.cancelled?'cancelled':e.finished||champ(e)?'finished':Date.parse(e.starts)>Date.now()?'upcoming':'live';
const cupSeats=e=>e.bracket?[...e.bracket.history,e.bracket.current].flatMap(r=>r.heats):[];
const cupBtn=(label,fn)=>Object.assign(textNode('button',label),{type:'button',onclick:fn});
function panel(host,heading){
  const box=document.createElement('article');box.className='task';
  if(heading)box.append(textNode('h3',heading));
  host.append(box);return box;
}
function tabs(id,choices,selected,path){
  const host=el(id);host.replaceChildren();
  for(const [key,label] of Object.entries(choices)){
    const a=link(label,path(key));
    if(selected===key)a.setAttribute('aria-current','page');
    host.append(a);
  }
}
function calendarLink(box,e){
  const stamp=date=>new Date(date).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  const escape=s=>s.replace(/\\/g,'\\\\').replace(/[;,]/g,'\\$&').replace(/[\r\n]+/g,'\\n');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Pinhead//Tournaments//EN','BEGIN:VEVENT',
    'UID:'+e.id+'@pinheadleaderboard.github.io','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(e.starts)];
  if(e.ends)lines.push('DTEND:'+stamp(e.ends));
  lines.push('SUMMARY:'+escape(e.title),'DESCRIPTION:'+escape(e.table+' · Three balls. Open Tournaments on your paired cabinet.'),
    'URL:'+location.origin+location.pathname+'#'+cupPath('browse',e),'END:VEVENT','END:VCALENDAR','');
  // Fold long lines at UTF-8 boundaries for calendar clients.
  const fold=line=>{
    let bytes=0,out='';
    for(const ch of line){
      const len=new TextEncoder().encode(ch).length;
      if(bytes+len>75){out+='\r\n ';bytes=1;}
      out+=ch;bytes+=len;
    }
    return out;
  };
  const a=textNode('a','Add to calendar (.ics)');
  a.className='calendar';a.download='Pinhead-'+e.id+'.ics';
  a.href='data:text/calendar;charset=utf-8,'+encodeURIComponent(lines.map(fold).join('\r\n'));box.append(a);
}
function rosterView(box,e){
  if(!e.players?.length||(!e.drawn&&!e.manage))return;
  const details=document.createElement('details');
  details.append(textNode('summary','Players visible to you ('+e.players.length+')'));
  for(const p of e.players)details.append(profileLink(p.player),document.createElement('br'));
  box.append(details);
}
function finishers(e){
  const heat=e.bracket.current.heats[0],match=centreData.matches?.[heat.assignment];
  return heat.players.map((player,i)=>({player,score:match?.scores[i],dnf:match?.dnf[i],winner:champ(e)===player}))
    .sort((a,b)=>Number(b.winner)-Number(a.winner)||Number(a.dnf)-Number(b.dnf)||b.score-a.score);
}
function podium(box,e){
  const row=document.createElement('div');row.className='podium';
  const people=finishers(e);
  if(!people.some(p=>p.winner)){box.append(textNode('h3','Champion · '+champ(e)));return;}
  people.forEach((p,i)=>{
    if(i && (p.score==null||p.dnf))return;
    const place=people.findIndex(x=>x.score===p.score&&x.winner===p.winner)+1;
    const tile=document.createElement('div'),avatar=e.players?.find(r=>r.player===p.player)?.avatar;
    tile.append(art(icons.includes(avatar)?avatar:'first'),textNode('b',['Champion','2nd place','3rd place','4th place'][place-1]),profileLink(p.player));
    if(p.score!=null)tile.append(textNode('strong',points(p)));
    row.append(tile);
  });
  const heats=cupSeats(e),games=heats.map(h=>centreData.matches?.[h.assignment]).filter(Boolean);
  const best=games.flatMap(g=>g.scores).reduce((x,y)=>Math.max(x,y),0);
  box.append(row,textNode('p',e.bracket.current.number+' rounds · '+heats.length+' groups'+(games.length?' · Highest recorded score '+best.toLocaleString():'')));
}
const areas={};
const regionGroups={
  'Oceania':'AU NZ PG FJ NC PF WS TO GU VU SB KI TV NR FM PW MH AS CK NU TK WF MP CX CC NF UM',
  'Europe':'AL AD AT BY BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA GI IM AX GG JE FO SJ',
  'North America':'US CA MX GL BM CR CU DO GT HT HN JM NI PA SV TT BS BB BZ DM GD AG KN LC VC PR KY AW CW VG VI TC AI BQ GP MQ MS SX BL MF PM',
  'South America':'AR BO BR CL CO EC GY PY PE SR UY VE GF FK GS',
  'Asia':'AF AM AZ BH BD BT BN KH CN GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE IO',
  'Africa':'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW RE YT EH SH TF'
};
for(const [area,list] of Object.entries(regionGroups))for(const code of list.split(' '))areas[code]=area;
el('cupArea').replaceChildren(new Option('Worldwide',''),...Object.keys(regionGroups).sort().map(k=>new Option(k,k)),...codes.map(k=>new Option(regions.of(k),k)));
function rankings(host,events,hall){
  const area=el('cupArea').value,people=new Map();
  for(const e of events.filter(champ)){
    const results=finishers(e);
    for(const name of new Set(cupSeats(e).flatMap(h=>h.players))){
      const country=e.players?.find(p=>p.player===name)?.country;
      if(area && area!==country && areas[country]!==area)continue;
      const r=people.get(name)||{player:name,country,played:0,wins:0,finals:0,titles:[]};
      r.played++;
      if(results.some(p=>p.player===name))r.finals++;
      if(champ(e)===name){r.wins++;r.titles.push(e);}
      people.set(name,r);
    }
  }
  const rows=[...people.values()].filter(r=>!hall||r.wins).sort((a,b)=>b.wins-a.wins||b.finals-a.finals||a.player.localeCompare(b.player));
  host.append(textNode('p',hall?'Champions and repeat winners by table.':'Ranked by titles, then final appearances. Equal records share a rank.'),
    textNode('small','Based on completed brackets visible to you. Regional filters use shared profile countries.'));
  const out=document.createElement('div');out.id='cupRanks';host.append(out);
  const titles=r=>{
    const node=document.createElement('div');
    for(const e of r.titles)node.append(link(e.table+' · '+e.title,cupPath('results',e)),document.createElement('br'));
    return node;
  };
  grid(out.id,rows,{Rank:r=>'#'+(1+rows.findIndex(x=>x.wins===r.wins&&x.finals===r.finals)),Player:r=>profileLink(r.player),Country:countryName,Titles:r=>String(r.wins),
    ...(hall?{'Winning events':titles}:{Finals:r=>String(r.finals),Played:r=>String(r.played)})},'No completed results for this selection.');
}
function summaryRow(host,e,tab){
  const row=link('',cupPath(tab,e));row.className='ctRow';
  const phase=phaseOf(e);
  row.append(textNode('strong',e.title),textNode('span',e.table),textNode('small',cupDate(e.starts)),
    textNode('b',phase==='cancelled'?'Cancelled':champ(e)?'★ '+champ(e):phase==='finished'?'Completed':phase==='live'?'In progress':e.mine?'Registered':e.open?'Enter now':'Upcoming'));
  if(host.id==='cupList'){
    const action=textNode('span',phase==='finished'?'View results →':'View tournament →');
    action.className='cupAction';
    row.append(action);
  }
  host.append(row);
}
function showCentre(data){
  if(data!==centreData)lastCentre=Date.now();
  centreData=data;
  const admin=data.staff||data.organiser;
  const views={...centreViews},sub={...manageViews};
  if(admin)views.admin='Administration';
  if(data.owner)sub.roles='Organisers';
  const params=cupParams(),selected=params.get('tab');
  const tab=Object.hasOwn(views,selected)?selected:'overview',managing=tab==='admin';
  tabs('centreTabs',views,tab,key=>cupPath(key));
  tabs('centreSub',managing?sub:{},adminView(),key=>cupPath('admin')+'&manage='+key);
  const detail=params.get('event'),ranking=['rank','hall'].includes(tab);
  const list=el('cupList'),body=el('centreBody');
  list.replaceChildren();body.replaceChildren();
  body.classList.toggle('overviewCards',tab==='overview'&&!detail);
  const roles=managing&&adminView()==='roles'&&data.owner;
  el('cupAdmin').hidden=!managing||adminView()!=='events';
  el('cupShow').hidden=ranking||!!detail||['results','overview'].includes(tab)||roles;
  el('cupFind').hidden=!!detail||tab==='overview'||roles;
  el('cupRegion').hidden=!ranking;
  if(el('centreTabs').dataset.view!==tab+adminView()){
    el('cupFilter').value='all';el('cupQuery').value='';
    el('centreTabs').dataset.view=tab+adminView();
  }
  paintUpdates();
  if(roles){organisers(body);return;}
  if(!managing)el('cupAdmin').open=false;
  const search=el('cupFind').hidden?'':el('cupQuery').value.toLowerCase().trim();
  const filter=el('cupShow').hidden?'all':el('cupFilter').value;
  const events=data.events.filter(e=>{
    const phase=phaseOf(e);
    if(managing&&!(e.manage??data.staff))return false;
    if(tab==='mine'&&!e.mine&&!e.invited)return false;
    if(tab==='results'&&phase!=='finished')return false;
    if(filter!=='all'&&(filter==='mine'?!e.mine:filter!==phase))return false;
    return [e.title,e.table,...cupSeats(e).flatMap(h=>h.players),...(e.players||[]).map(p=>p.player)].some(s=>s.toLowerCase().includes(search));
  }).sort((a,b)=>Date.parse(b.starts)-Date.parse(a.starts));
  if(ranking){
    if(data.matches)rankings(body,events.filter(e=>!e.cancelled),tab==='hall');
    else body.append(textNode('p','Rankings will be available when the tournament service is updated.'));
    return;
  }
  if(detail&&!managing){
    body.append(link('← '+views[tab],cupPath(tab)));
    const e=events.find(e=>e.id===detail);
    if(e)list.append(cupCard(e,false,cupGeneration,data.automaticDraw));
    else body.append(textNode('p','This event is unavailable for this account.'));
    return;
  }
  if(tab==='overview'){
    const active=events.filter(e=>phaseOf(e)==='live');
    const soon=events.filter(e=>phaseOf(e)==='upcoming').reverse();
    const next=[...active,...soon].find(e=>e.mine&&(!e.bracket||e.bracket.current.heats.some(h=>!h.winner&&h.players.includes(me()))));
    if(next){
      const card=panel(body,'Your next match');
      summaryRow(card,next,'mine');
      card.append(textNode('p',matchHint(next)));
    }
    for(const [label,items,target] of [['In progress',active,'browse'],['Coming up',soon,'browse'],['Recent champions',events.filter(e=>champ(e)&&!e.cancelled),'results']]){
      if(!items.length)continue;
      const box=panel(body,label);
      for(const e of items.slice(0,3))summaryRow(box,e,target);
      box.append(link('View all →',cupPath(target)));
    }
    if(!body.children.length)body.append(textNode('p','No active events yet. Check Browse for the full schedule.'));
    return;
  }
  if(managing){
    if(!data.matches)body.append(textNode('p','The previous server is still running. New controls appear after the API upgrade.'));
    for(const e of events){
      if(e.cancelled&&adminView()!=='events')continue;
      if(['matches','reviews'].includes(adminView())&&!e.bracket)continue;
      list.append(cupCard(e,true,cupGeneration,data.automaticDraw));
    }
  }else{
    if(tab!=='results')events.sort((a,b)=>({live:0,upcoming:1,finished:2,cancelled:3}[phaseOf(a)]-({live:0,upcoming:1,finished:2,cancelled:3})[phaseOf(b)])||(phaseOf(a)==='upcoming'?Date.parse(a.starts)-Date.parse(b.starts):0));
    for(const e of events)summaryRow(list,e,tab);
  }
  if(!list.children.length)body.append(textNode('p',tab==='mine'?'No matching registrations or invitations. Browse tournaments to enter.':'No matching events in this view.'));
}
for(const id of ['cupFilter','cupQuery','cupArea'])el(id).oninput=()=>{if(centreData)showCentre(centreData);};

function manageCup(box,e,path,id,status,action){
  const mode=adminView();
  if(mode==='events'){
    action('Duplicate',async()=>{
      const f=cupForm.elements;
      cupForm.reset();el('cupAdmin').open=true;
      f.title.value=(e.title+' copy').slice(0,80);f.table.value=e.game;f.table.onchange();
      f.capacity.value=e.capacity;
      el('cupAccess').value=e.privateEntry?'private':'open';setCupAccess(e.privateEntry);
      f.invited.value=(e.invitations||[]).join(', ');
      el('cupFormNotice').textContent='Choose new dates and review the entry list before creating this event.';
      status.textContent='';f.title.focus();
    });
    return;
  }
  if(!centreData.matches)return;
  const unlocked=!e.drawn&&Date.parse(e.closes)>Date.now();
  const field=(label,max=240)=>{
    const wrap=textNode('label',label),input=document.createElement('input');
    input.maxLength=max;wrap.append(input);box.append(wrap);return input;
  };
  function decision(actions,target,extra){
    const select=document.createElement('select');
    select.setAttribute('aria-label','Action for '+e.title);
    for(const [key,value] of Object.entries(actions))select.add(new Option(value,key));
    box.append(select);
    const reason=field('Reason for the organiser log');
    const note=textNode('p','');note.setAttribute('role','status');
    const button=cupBtn('Apply decision',async()=>{
      const body={action:select.value,reason:reason.value.trim(),...extra()};
      if(!body.reason){note.textContent='Enter a reason first.';reason.focus();return;}
      if(target&&!body.player){note.textContent='Choose a player first.';target.focus();return;}
      const warning=body.action==='replay'?' This resets this group and removes any final trophy until the replay is decided.':'';
      if(!confirm(select.selectedOptions[0].text+' · '+e.title+' '+(body.player||'')+'?'+warning))return;
      note.textContent='Saving…';button.disabled=true;
      try{
        await accountRequest(path+'/decision','POST',body);
        if(id===cupGeneration)await loadCups('Saved · '+e.title+' · '+select.selectedOptions[0].text);
      }catch(err){
        note.textContent=err.status===409?'No change. Check the player, entry deadline and group state. Active matches must finish or be idle for five minutes.':'Could not save. Check permissions and refresh.';
      }finally{button.disabled=false;}
    });
    box.append(button,note);
    return select;
  }
  const audit=()=>{
    const log=document.createElement('div');
    action('Decision history',async()=>{
      const rows=await accountRequest(path+'/audit');
      log.replaceChildren(...rows.map(r=>textNode('p',cupDate(r.at)+' · '+r.actor+' · '+r.action+' · '+r.detail)));
      status.textContent=rows.length?'':'No decisions recorded.';
    });
    box.append(log);
  };
  if(mode==='players'||mode==='draws'){
    box.append(textNode('h4','Registered players'),textNode('p',e.players.map(p=>p.player).join(', ')||'No entries yet.'));
    if(mode==='players'&&e.privateEntry)box.append(textNode('p','Invited · '+e.invitations.join(', ')));
    if(unlocked&&mode==='players'){
      box.append(textNode('p','Withdraw to free a place. Exclude also blocks re-entry. Replacements register themselves.'));
      const p=field('Player handle',16);
      decision({...(e.privateEntry?{invite:'Invite a replacement'}:{}),withdraw:'Withdraw player',exclude:'Exclude player',reinstate:'Allow re-entry'},p,()=>({player:p.value.trim().toUpperCase()}));
    }else if(unlocked){
      box.append(textNode('p','The draw runs when registration closes. Seeds are spread across groups in order. Other players are shuffled.'));
      const seeds=field('Seeded handles in order, separated by commas. Leave blank for a random draw.',2300);
      seeds.value=(e.seeds||[]).join(', ');
      decision({seed:'Save seeding'},null,()=>({seeds:seeds.value.split(',').map(x=>x.trim()).filter(Boolean)}));
    }else box.append(textNode('p','Registration has closed. Entries and seeding are locked.'));
  }else if(e.bracket){
    box.append(textNode('p',mode==='matches'?'Restart a stalled group after five idle minutes. With three or more players you can forfeit a seat. In a two-player match, use the cabinet withdrawal controls.':'Approval and disputes are recorded in the decision history. Only a replay changes the bracket. Earlier rounds are locked once the next round starts.'));
    for(const [i,h] of e.bracket.current.heats.entries()){
      if(mode==='matches'&&h.winner)continue;
      if(mode==='reviews'&&!h.winner)continue;
      box.append(textNode('h4','Group '+(i+1)+' · '+h.players.join(' / ')));
      const opts=mode==='reviews'?{approve:'Approve result',dispute:'Log dispute',replay:'Require replay'}:{replay:'Restart stalled group'};
      const seat=document.createElement('select');seat.hidden=true;seat.setAttribute('aria-label','Player forfeiting');
      if(!h.winner&&h.players.length>2){
        opts.forfeit='Forfeit a seat and restart group';
        for(const name of h.players)seat.add(new Option(name,name));
      }
      const select=decision(opts,null,()=>({assignment:h.assignment,player:seat.hidden?null:seat.value}));
      select.after(seat);select.onchange=()=>seat.hidden=select.value!=='forfeit';
    }
  }
  audit();
}
async function organisers(host){
  const box=panel(host,'Tournament organisers');
  box.append(textNode('p','Only the owner can appoint organisers. They can create and manage their own tournaments. Site administrator permissions stay separate.'));
  const current=textNode('p','Loading…'),label=textNode('label','Player handle'),input=document.createElement('input');
  input.maxLength=16;label.append(input);box.append(current,label);
  async function read(){
    try{current.textContent=(await accountRequest('/tournaments/organisers')).join(', ')||'No additional organisers.';}
    catch{current.textContent='Could not load organisers.';}
  }
  for(const [action,name] of [['appoint','Appoint organiser'],['revoke','Remove organiser']]){
    const button=cupBtn(name,async()=>{
      const player=input.value.trim();
      if(!player){input.focus();return;}
      if(!confirm(name+' · '+player+'?'))return;
      button.disabled=true;current.textContent='Saving…';
      try{await accountRequest('/tournaments/organisers','POST',{player,action});input.value='';await read();}
      catch{current.textContent='No change. Check the handle and current permissions.';}
      finally{button.disabled=false;}
    });
    box.append(button);
  }
  await read();
}

// Keep notification preferences and dismissals local to this player and browser.
let prefs={},friendUpdates=[];
const alertKeys=['All','Friends','Entry','Play','Result'];
function persistPrefs(){
  try{localStorage.setItem('ph-alerts-'+centreUser,JSON.stringify(prefs));return true;}catch{return false;}
}
function resetCentre(){
  centreData=null;lastCentre=0;centreUser=me();friendUpdates=[];prefs={};
  for(const id of ['alertList','centreBody','centreTabs','centreSub','recentCups','alertSaved','alertLink'])el(id).replaceChildren();
  el('alertLink').removeAttribute('href');
  el('updates').hidden=el('recentCups').hidden=el('alertList').hidden=true;
  el('cupReload').hidden=!centreUser;el('alertPrefs').hidden=!centreUser;el('cupQuery').value=el('cupArea').value='';
  try{prefs=JSON.parse(localStorage.getItem('ph-alerts-'+centreUser))||{};}catch{}
  if(!Array.isArray(prefs.dismissed))prefs.dismissed=[];
  for(const key of alertKeys)el('notify'+key).checked=prefs[key]!==false;
  el('alertTypes').hidden=prefs.All===false;
}
for(const key of alertKeys)el('notify'+key).onchange=()=>{
  prefs[key]=el('notify'+key).checked;
  el('alertTypes').hidden=prefs.All===false;
  el('alertSaved').textContent=persistPrefs()?'Preferences saved on this device.':'Saved for this session only.';
  paintUpdates();if(prefs.All!==false)syncCentre();
};
function updateFriends(rows){
  friendUpdates=rows.filter(r=>r.status==='received').map(r=>[r.player+' sent a friend request','friends','request-'+r.player]);
  for(const name of inviteData().unread)friendUpdates.push([name+' accepted your friend request','friends','accepted-'+name]);
  paintUpdates();
}
function matchHint(e){
  const heat=e.bracket?.current.heats.find(h=>h.players.includes(me()));
  if(!heat)return Date.parse(e.starts)>Date.now()?'Play begins '+cupDate(e.starts):e.bracket?'Your run has ended · view the bracket':'Waiting for the draw';
  const match=centreData.matches?.[heat.assignment];
  if(heat.winner)return heat.winner===me()?'Group won · waiting for the next draw':'Group won by '+heat.winner;
  if(Date.parse(e.starts)>Date.now())return 'Play begins '+cupDate(e.starts);
  if(!match)return 'Open Tournaments on your cabinet and start the match.';
  if(match.phase==='invited')return 'Room open · join from Tournaments on your cabinet.';
  if(match.started||!['lobby','invited'].includes(match.phase))return 'Playing · Ball '+match.ball;
  return match.ready.some((v,i)=>v&&heat.players[i]!==me())?'Opponent ready · open Tournaments on your cabinet.':'Match lobby open';
}
function paintUpdates(){
  if(!me()||me()!==centreUser)return;
  const events=centreData?.events||[],items=[];
  const recent=el('recentCups');recent.replaceChildren();
  const finalTime=e=>Date.parse(centreData.matches?.[e.bracket?.current?.heats?.[0]?.assignment]?.updated||e.starts);
  const wins=events.filter(e=>champ(e)&&!e.cancelled).sort((a,b)=>finalTime(b)-finalTime(a)).slice(0,3);
  recent.hidden=!wins.length;
  if(wins.length){
    recent.append(textNode('h3','Latest tournament champions'));
    for(const e of wins)summaryRow(recent,e,'results');
  }
  if(prefs.All===false){el('updates').hidden=true;return;}
  for(const e of events){
    const phase=phaseOf(e);
    let type,label;
    if(e.mine&&['finished','cancelled'].includes(phase)){
      if(Date.now()-(e.cancelled?Date.parse(e.starts):champ(e)?finalTime(e):0)>7*86400000)continue;
      type='Result';label=e.cancelled?'Event cancelled':'Champion · '+champ(e);
    }else if(e.mine&&Date.parse(e.starts)-Date.now()<=30*60000){
      if(e.bracket&&!e.bracket.current.heats.some(h=>h.players.includes(me())))continue;
      type='Play';label=matchHint(e);
    }else if(e.mine||e.invited&&e.open){
      type='Entry';label=e.mine?'Registered · '+cupDate(e.starts):'You’re invited · register by '+cupDate(e.closes);
    }
    if(label&&prefs[type]!==false)items.push([e.title+' · '+label,cupPath('mine',e),e.id+label,type]);
  }
  if(prefs.Friends!==false)items.push(...friendUpdates);
  const fresh=items.filter(i=>!prefs.dismissed.includes(i[2])).sort((a,b)=>Number(b[3]==='Play')-Number(a[3]==='Play'));
  el('updates').hidden=!fresh.length;
  const list=el('alertList');list.replaceChildren();
  if(!fresh.length){list.hidden=true;return;}
  const dismiss=item=>{
    if(item[2].startsWith('accepted-')){
      inviteData().unread=inviteData().unread.filter(n=>'accepted-'+n!==item[2]);
      saveInvites();
    }
    prefs.dismissed=[...prefs.dismissed,item[2]].slice(-150);
    persistPrefs();paintUpdates();
  };
  const first=fresh[0];
  el('alertLink').href='#'+first[1];el('alertLink').textContent=first[0];
  el('alertDismiss').onclick=()=>dismiss(first);
  for(const item of fresh.slice(1)){
    const line=document.createElement('div');
    line.append(link(item[0],item[1]),cupBtn('Dismiss',()=>dismiss(item)));list.append(line);
  }
  const more=el('alertMore');more.hidden=fresh.length<2;
  const toggle=()=>{more.textContent=list.hidden?'View all ('+fresh.length+')':'Close';more.setAttribute('aria-expanded',String(!list.hidden));};
  more.onclick=()=>{list.hidden=!list.hidden;toggle();};toggle();
}
async function syncCentre(){
  if(!me()||!accountRequest||document.hidden||centreBusy||Date.now()-lastCentre<20000)return;
  if(page()==='competitions'&&(cupParams().get('tab')==='admin'||el('cupMember').hidden))return;
  if(page()!=='competitions'&&prefs.All===false&&(page()!=='home'||centreData))return;
  const id=cupGeneration,who=me();centreBusy=true;
  try{
    const data=await accountRequest('/tournaments');
    if(id!==cupGeneration||who!==me())return;
    lastCentre=Date.now();
    if(page()==='competitions'&&!el('cupMember').contains(document.activeElement)&&!el('cupList').querySelector('form,details[open]'))showCentre(data);
    else{centreData=data;paintUpdates();}
  }catch{/* Explicit refresh reports errors without disrupting other pages. */}
  finally{centreBusy=false;}
}
setInterval(()=>{if(centreData?.events.some(e=>e.mine&&phaseOf(e)==='live')||Date.now()-lastCentre>=120000)syncCentre();},30000);
document.addEventListener('visibilitychange',syncCentre);
window.addEventListener('hashchange',()=>{if(page()!=='competitions')syncCentre();});

let ownerAccess=false,editingEvent=null,reviewed=null,publicSerial=0,ownSerial=0;
function resetProfile(){
  ownerAccess=false;
  avatarChoices(false);
  el('reviewPanel').hidden=true;
  el('editEvent').disabled=true;
  reviewed=null;
  ownSerial++;
  el('review').hidden=true;
  for(const id of ['ownCard','myCups','myBadges','reviewTitle','reviewGames','reviewNote','gameId','profileNote','action','adminEvent'])el(id).replaceChildren();
  for(const id of ['lookup','grant','editProfile','passwordChange','control'])el(id).reset();
  clearEvent();
  el('publicLink').removeAttribute('href');
  el('iconPreview').removeAttribute('src');
  delete el('myCups').dataset.snapshot;
  el('security').open=false;
}
const art=(key,alt='')=>Object.assign(document.createElement('img'),{src:'art/'+key+'.svg',alt});
const textNode=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const icons=['first','explorer','million','leader','triple','god','tour','record'];
function avatarChoices(og){
  const keys=og?[...icons,'og']:icons;
  options('avatar',keys.map(key=>[badges.find(b=>b[0]===key)[1],key]));
}
avatarChoices(false);
el('avatar').onchange=()=>el('iconPreview').src='art/'+el('avatar').value+'.svg';
function flag(code){
  return code?String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0)))+' '+regions.of(code):'';
}
function cabinet(target,wins,inline=false){
  target.replaceChildren();
  const groups=new Map();
  for(const win of wins){
    if(!groups.has(win.table))groups.set(win.table,[]);
    groups.get(win.table).push(win);
  }
  if(!wins.length)target.append(textNode('p','Win a scheduled tournament to collect your first table trophy.'));
  for(const group of groups.values()){
    const n=group.length;
    const tier=n>=50?'Legendary':n>=25?'Diamond':n>=10?'Platinum':n>=5?'Gold':n>=3?'Silver':'Bronze';
    const item=document.createElement(inline?'div':'details'),summary=document.createElement(inline?'div':'summary');
    if(inline)summary.className='trophyTitle';
    summary.append(art(tier.toLowerCase(),tier+' trophy'),textNode('strong',title(group[0])),textNode('small',tier));
    if(n>1)summary.append(textNode(inline?'span':'b','×'+n));
    item.append(summary);
    for(const win of group){
      const entry=textNode('strong',win.name);
      const result=points(win)+' · '+regional.day(win.end);
      if(inline){
        const line=document.createElement('div');
        line.className='trophyResult';
        line.append(entry,textNode('span',result));
        item.append(line);
      }else item.append(entry,textNode('p',result));
    }
    target.append(item);
  }
}
async function renderProfile(name,self,fill=false){
  const serial=self?++ownSerial:++publicSerial;
  const card=el(self?'ownCard':'publicCard'),cups=el(self?'myCups':'publicCups'),list=el(self?'myBadges':'awards');
  if(!self && card.dataset.player!==name){
    for(const node of [card,cups,list,el('bests')])node.replaceChildren();
    card.dataset.player=name;
  }
  const [info,earned,career]=await Promise.allSettled([
    self?accountRequest('/profile'):get('profile?player='+encodeURIComponent(name)),
    get('awards?player='+encodeURIComponent(name)),get('progression?player='+encodeURIComponent(name))]);
  if(serial!==(self?ownSerial:publicSerial))return;
  const data=info.value;
  card.replaceChildren();
  if(data){
    const panel=document.createElement('article');
    panel.className='playerCard';
    const copy=document.createElement('div');
    copy.append(markPlayer(textNode('b',name),name),markPlayer(textNode('h3',data.name||name),name,false),
      textNode('small',[flag(data.country),'Member since '+regional.day(data.joined)].filter(Boolean).join(' · ')));
    const stats=document.createElement('div');
    stats.className='stats';
    const metrics=[[data.games,'Games'],[data.tables,'Tables'],[scores.filter(r=>r.player===name&&r.rank===1).length,'First places'],[data.wins.length,self?'Trophies':'Tournaments won'],[career.value?.profile?.achievements?.filter(a=>a.earned).length??earned.value?.length??'—','Badges']];
    if(!self)metrics.push([new Set(data.wins.map(win=>win.table)).size,'Tables won on'],
      [data.streak??0,'Best win streak'],[data.multiballs??'—','Multiballs']);
    for(const [value,label] of metrics){
      const stat=document.createElement('div');
      stat.append(textNode('strong',value.toLocaleString()),textNode('small',label));
      stats.append(stat);
    }
    panel.append(art(data.avatar),copy,stats);
    card.append(panel);
    if(!self){el('playerBio').textContent='';el('trophyPanel').hidden=false;}
    if(!self&&(cups.dataset.snapshot!==JSON.stringify(data.wins)||!cups.childNodes.length)){
      cabinet(cups,data.wins);
      cups.dataset.snapshot=JSON.stringify(data.wins);
    }
    if(self){
      const og=data.og===true;
      if(og!==!!el('avatar').querySelector('[value="og"]')){
        avatarChoices(og);
        el('avatar').onchange();
      }
    }
    if(self&&(fill||el('editProfile').hidden||!el('publicLink').hasAttribute('href'))){
      el('editProfile').hidden=false;
      el('displayName').value=data.name;
      el('avatar').value=data.avatar;
      el('avatar').onchange();
      el('hiddenCard').checked=data.private;
      el('acceptRequests').checked=data.requests;
      el('publicLink').href=profileLink(name).href;
    }
    if(!self&&!data.requests)el('invite').hidden=true;
  }else{
    if(!self)el('trophyPanel').hidden=true;
    cups.replaceChildren();
    if(self){
      el('editProfile').hidden=true;
      el('myCups').parentElement.hidden=true;
      el('publicLink').href=profileLink(name).href;
    }
    card.textContent=self?'Profile unavailable. Check your connection and API version.':'Player card private or unavailable.';
  }
  list.replaceChildren();
  if(self)return;
  if(career.value?.profile?.achievements){achievementPanel(list,career.value.profile);return;}
  if(!earned.value){list.textContent='Achievements unavailable.';return;}
  for(const [key,label,description,metric,goal] of badges){
    const won=earned.value.includes(key);
    if(key==='og'&&!won)continue;
    const badge=document.createElement('article');
    if(key==='og'&&!self){badge.dataset.og='';badge.hidden=!ogNames.has(me());}
    badge.classList.toggle('earned',won);
    badge.append(art(key),textNode('h3',label),textNode('small',description));
    if(!won&&metric&&data){
      const amount=metric==='wins'?data.wins.length:data[metric]||0;
      badge.append(Object.assign(document.createElement('progress'),{max:goal,value:amount}),textNode('small',amount+' / '+goal));
    }else badge.append(textNode('b',won?'EARNED':'LOCKED'));
    list.append(badge);
  }
}
el('editProfile').onsubmit=async e=>{
  e.preventDefault();
  try{
    await accountRequest('/profile','POST',{name:el('displayName').value,avatar:el('avatar').value,private:el('hiddenCard').checked,requests:el('acceptRequests').checked});
    await renderProfile(me(),true,true);
    el('profileNote').textContent='Profile saved.';
  }catch{el('profileNote').textContent='Could not save. Check your connection.';}
};
function clearEvent(){
  editingEvent=null;
  el('createEvent').reset();
  el('submitEvent').textContent='Create tournament';
  el('editorHeading').textContent='New tournament';
}
el('newEvent').onclick=()=>{clearEvent();el('scheduleNote').textContent='Enter a name and local start and end times.';el('eventTitle').focus();};
el('adminEvent').onchange=()=>{clearEvent();el('selectionNote').textContent=el('adminNote').textContent=el('scheduleNote').textContent='';return selectTournament();};
el('editEvent').onclick=()=>{
  const event=eventsList.find(e=>e.id===el('adminEvent').value);
  if(!event||event.cancelled||Date.parse(event.start)<=Date.now()){
    el('adminNote').textContent='Only upcoming tournaments can be edited.';return;
  }
  const local=value=>{
    const d=new Date(value);
    return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  };
  editingEvent=event.id;
  el('eventTitle').value=event.name;
  el('eventBoard').value=variant(event);
  el('eventStart').value=local(event.start);
  el('eventEnd').value=local(event.end);
  el('submitEvent').textContent='Save tournament';
  el('editorHeading').textContent='Editing '+event.name;
  el('scheduleNote').textContent='Save to update this tournament.';
  el('eventTitle').focus();
};
el('lookup').onsubmit=async e=>{
  e.preventDefault();
  const id=session;
  el('review').hidden=true;
  try{
    const r=await accountRequest('/review?player='+encodeURIComponent(el('targetPlayer').value.trim()));
    if(id!==session)return;
    reviewed=r.player;
    el('reviewTitle').textContent=r.player+' · '+(r.staff?'Render administrator':r.delegated?'Administrator':r.suspended?'Uploads suspended':'Player');
    markPlayer(el('reviewTitle'),r.player);
    grid('reviewGames',r.games,{
      Table:g=>title({table:g.board}),Version:g=>g.version,Rules:g=>g.rules,
      Score:points,Submitted:date
    },'No online submissions for this player.');
    const choices=[];
    if(!r.staff&&r.player!==me()){
      if(ownerAccess&&!r.suspended)choices.push(r.delegated?['Remove administrator','demote']:['Appoint administrator','appoint']);
      if(!r.delegated){
        choices.push(r.suspended?['Restore uploads','restore']:['Suspend uploads','suspend']);
        if(r.games.length)choices.push(['Invalidate score permanently','invalidate']);
      }
    }
    options('action',choices);
    options('gameId',r.games.map(g=>[[title({table:g.board}),g.version,g.rules,points(g),date(g)].join(' · '),g.id]));
    el('control').hidden=!choices.length;
    el('action').onchange();
    el('review').hidden=false;
    el('reviewNote').textContent=r.games.length?
      'Showing '+r.games.length+' recent submission'+(r.games.length===1?'':'s')+' (maximum 100).':'';
  }catch{el('reviewNote').textContent='Could not find that player or access was denied.';}
};
el('action').onchange=()=>el('gameLabel').hidden=el('action').value!=='invalidate';
el('control').onsubmit=async e=>{
  e.preventDefault();
  const action=el('action').value;
  if(!reviewed||!confirm(el('action').selectedOptions[0].text+' · '+reviewed+'?'))return;
  try{
    await accountRequest('/control','POST',{action,player:reviewed,reason:el('why').value,score:action==='invalidate'?el('gameId').value:null});
    el('review').hidden=true;
    el('why').value='';
    el('reviewNote').textContent='Change recorded.';
    await load();
  }catch{el('reviewNote').textContent='Change refused. Check the player and permissions.';}
};

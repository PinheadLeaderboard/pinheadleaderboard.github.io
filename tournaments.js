let roleChecked=false,adminFeatures={},eligible=[],participantSerial=0;
function resetTournament(){
  participantSerial++;
  roleChecked=false;
  adminFeatures={};
  eligible=[];
  for(const id of ['adminNote','scheduleNote','selectionNote','ogStatus','eventContext','moderating','subject','adminRole'])el(id).replaceChildren();
  el('deleteEvent').hidden=true;
  el('moderate').hidden=true;
}
const periodOf=e=>e.cancelled?'cancelled':Date.parse(e.end)<=Date.now()?'history':'active';
const eventLabel=e=>e.name+' · '+(e.cancelled?'Cancelled':periodOf(e)==='history'?'Ended':Date.parse(e.start)>Date.now()?'Upcoming':'Live')+' · '+new Date(e.start).toLocaleString()+' – '+new Date(e.end).toLocaleString();
function filterEvents(chosen){
  const list=eventsList.filter(e=>periodOf(e)===el('eventFilter').value);
  options('eventList',list.map(e=>[eventLabel(e),e.id]),chosen);
  return showEvent();
}
el('eventFilter').onchange=()=>{
  history.replaceState(null,'','#competitions');
  return filterEvents('');
};
el('eventList').onchange=()=>{
  history.replaceState(null,'','#competitions?event='+el('eventList').value);
  return showEvent();
};
const selectedEvent=()=>eventsList.find(e=>e.id===el('adminEvent').value);
function playerChoices(){
  const action=el('decision').value,cancel=action==='cancel';
  const players=eligible.filter(r=>r.excluded===(action==='reinstate'));
  options('subject',players.map(r=>[(ogNames.has(r.player)?'★ OG · ':'')+r.player,r.player]));
  el('eligibleLabel').hidden=cancel;
  el('subject').disabled=cancel||!players.length;
  el('moderate').querySelector('button').disabled=!cancel&&!players.length;
  el('eligibility').textContent=cancel?'Cancelling closes the tournament and removes its trophies.':players.length?
    'Choose a player, then enter your private reason.':action==='reinstate'?'No excluded players to reinstate.':
    'No eligible scores. Check the table version, rules and submission window. Excluded players appear under Reinstate.';
}
el('decision').onchange=playerChoices;
async function selectTournament(){
  const event=selectedEvent(),request=++participantSerial;
  if(editingEvent&&editingEvent!==event?.id)clearEvent();
  eligible=[];
  el('moderate').hidden=true;
  el('eligibility').textContent='';
  el('deleteEvent').hidden=!event||!adminFeatures.participantReview;
  el('editEvent').disabled=true;
  el('standingsLink').hidden=!event;
  if(!event){
    el('eventContext').textContent='No tournaments yet. Create one below.';
    el('moderating').textContent='Select a tournament first.';
    return;
  }
  el('standingsLink').href='#competitions?event='+event.id;
  const editable=Object.hasOwn(adminFeatures,'owner')&&!event.cancelled&&Date.parse(event.start)>Date.now();
  el('editEvent').disabled=!editable;
  const explanation=!Object.hasOwn(adminFeatures,'owner')?'Editing requires the updated Render API.':
    editable?'You can edit this tournament until it starts.':'Only upcoming tournaments can be edited.';
  el('eventContext').textContent=[label(event),new Date(event.start).toLocaleString()+' – '+new Date(event.end).toLocaleString(),explanation].join('\n');
  el('moderating').textContent=event.name;
  if(event.cancelled){el('eligibility').textContent='This tournament was cancelled.';return;}
  if(!adminFeatures.participantReview){
    el('eligibility').textContent='Player lists and deletion require the 0.8.6 API on Render.';
    return;
  }
  el('eligibility').textContent='Checking qualifying scores…';
  try{
    const data=await accountRequest('/events/'+event.id+'/players');
    if(request!==participantSerial)return;
    eligible=data;
    playerChoices();
    el('moderate').hidden=false;
  }catch{if(request===participantSerial)el('eligibility').textContent='Unable to load participants. Refresh to try again.';}
}
async function saveAdmin(id,path,body,success,failure,method='POST'){
  const generation=session;
  const status=el(id);
  status.textContent='Saving…';
  try{
    await accountRequest(path,method,body);
    if(generation!==session)return false;
    status.textContent=success;
    return true;
  }catch(error){
    if(generation!==session)return false;
    status.textContent=error.status===403?'Administrator access required.':error.status===429?'Too many requests. Please wait a minute.':
      !error.status||error.status>=500?'Service unavailable. Refresh to check whether the change was saved.':failure;
    return false;
  }
}
async function awardOG(player,give){
  const ok=await saveAdmin('ogStatus','/og',{player,give},give?'OG awarded to '+player+'.':'OG removed from '+player+'.',
    give?'Check the handle. This player may already have OG.':'Check the handle. This player may not have OG.');
  if(ok){
    ogRequest++;
    if(give)ogNames.add(player);else ogNames.delete(player);
    paintOG();
    if(player===me())renderProfile(player,true);
    const current=session;
    try{
      const access=await accountRequest('/management');
      if(current===session&&access.admin)showAudit(access.audit,eventsList);
    }catch{/* The award was already saved. */}
  }else{
    const current=session;
    try{
      const badges=await get('awards?player='+encodeURIComponent(player));
      if(current===session)el('ogStatus').textContent=badges.includes('og')?player+' currently has OG.':player+' has no OG award. Check that the handle is correct.';
    }catch{}
  }
}
el('createEvent').onsubmit=async e=>{
  e.preventDefault();
  const row=boards.find(r=>variant(r)===el('eventBoard').value);
  const start=new Date(el('eventStart').value),end=new Date(el('eventEnd').value);
  if(!row||end<=start||end<=Date.now()||end-start>366*86400000||(editingEvent&&start<=Date.now())){
    el('scheduleNote').textContent='Choose a table and an end after the start, in the future, within 366 days. Edited events must start in the future.';return;
  }
  const name=el('eventTitle').value.trim();
  const ok=await saveAdmin('scheduleNote','/events',{id:editingEvent,name,table:row.table,version:row.version,rules:row.rules,
    start:start.toISOString(),end:end.toISOString()},name+(editingEvent?' updated.':' created.'),'Check the table and dates. Only upcoming events can be edited.');
  if(ok){const chosen=editingEvent||name;clearEvent();el('selectionNote').textContent=el('adminNote').textContent='';await loadEvents(chosen);}
};
el('moderate').onsubmit=async e=>{
  e.preventDefault();
  const event=selectedEvent(),action=el('decision').value,player=action==='cancel'?'':el('subject').value;
  if(!event||event.cancelled||(!player&&action!=='cancel'))return;
  const description={cancel:'Cancel',exclude:'Exclude '+player+' from',reinstate:'Reinstate '+player+' in'}[action]+' '+event.name;
  if(!confirm(description+'?'))return;
  const ok=await saveAdmin('adminNote','/moderate',{event:event.id,action,player,reason:el('reason').value.trim()},
    action==='cancel'?event.name+' cancelled.':player+(action==='exclude'?' excluded from ':' reinstated in ')+event.name+'.',
    'The decision was refused. Check the player’s current eligibility and enter at least three characters for the reason.');
  if(ok){el('reason').value='';await loadEvents();}
};
el('deleteEvent').onclick=async()=>{
  const event=selectedEvent();
  if(!event||!confirm('Delete '+eventLabel(event)+'? Its standings and trophies will disappear. Original scores and the audit entry will remain.'))return;
  if(await saveAdmin('selectionNote','/events/'+event.id,undefined,event.name+' deleted.','Tournament no longer available. Refresh to check.','DELETE')){
    clearEvent();
    el('adminNote').textContent=el('scheduleNote').textContent='';
    await loadEvents();
    renderProfile(me(),true);
  }
};

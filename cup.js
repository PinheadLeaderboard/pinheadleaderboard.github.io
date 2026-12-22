// Mounted only on the private development site. Use the existing session and API.
let cupGeneration=0;
const cupDate=value=>new Date(value).toLocaleString();
function resetCups(){
  cupGeneration++;
  el('cupList').replaceChildren();
  el('cupAdmin').hidden=el('cupMember').hidden=true;
  el('cupSetup').reset();
  el('cupFormNotice').textContent=el('cupNotice').textContent='';
  if(page()==='competitions')loadCups();
}
async function loadCups(message=''){
  const id=++cupGeneration, signed=!!accountRequest&&!!el('identity').textContent;
  el('cupLogin').hidden=signed;
  el('cupMember').hidden=!signed;
  if(!signed)return;
  el('cupNotice').textContent='Checking entries…';
  try{
    const data=await accountRequest('/tournaments');
    if(id!==cupGeneration)return;
    el('cupAdmin').hidden=!data.staff;
    el('cupList').replaceChildren(...data.events.map(e=>cupCard(e,data.staff,id)));
    el('cupNotice').textContent=message||(data.events.length?'':'No events available yet.');
  }catch{
    if(id!==cupGeneration)return;
    el('cupAdmin').hidden=true;
    el('cupList').replaceChildren();
    el('cupNotice').textContent='Tournament service unavailable or updating. Select Refresh entries to retry.';
  }
}
function cupCard(event,staff,id){
  const box=document.createElement('article');
  box.className='task';
  function add(tag,text){
    const node=document.createElement(tag);
    node.textContent=text;box.append(node);return node;
  }
  const path='/tournaments/'+event.id;
  add('b',(event.format==='regional'?'REGIONAL QUALIFIER':'KNOCKOUT')+(event.privateEntry?' · INVITATIONAL':''));
  add('h3',event.title);
  add('p',event.table+' · Three balls · Starts '+cupDate(event.starts));
  if(event.cancelled){add('p','Cancelled');return box;}
  add('p','Entry window · '+cupDate(event.opens)+' – '+cupDate(event.closes));
  add('p',event.divisions.map(d=>d+' '+(Object.hasOwn(event.counts,d)?event.counts[d]:0)+'/'+event.capacity).join('  •  '));
  const status=add('p','');status.setAttribute('role','status');
  function action(label,work){
    const button=add('button',label);
    button.onclick=async()=>{
      button.disabled=true;status.textContent='Working…';
      try{await work();}
      catch(e){
        if(id===cupGeneration)status.textContent=e.status===409?'Check dates, eligibility, places and entrant count. Refresh to see your current entry.':'Request failed. Check your connection or permissions.';
      }finally{button.disabled=false;}
    };
    return button;
  }
  if(event.bracket){
    const current=event.bracket.current;
    if(current.champion)add('h3','🏆 Champion · '+current.champion);
    else add('p','The first player listed opens each room. Other players accept in Multiplayer. Refresh here after each round.');
    for(const round of [...event.bracket.history,current]){
      add('h4',round.heats.length===1?'Final':'Round '+round.number);
      round.heats.forEach((h,i)=>{
        add('p','Group '+(i+1)+' · '+h.players.join(' / ')+(h.winner?' · Winner '+h.winner:h.attempt>1?' · Replay '+h.attempt:' · Awaiting result'));
      });
    }
  }
  if(event.mine){
    add('strong','Registered · '+event.mine+' ');
    if(event.open)action('Withdraw',async()=>{
      if(!confirm('Withdraw from '+event.title+'?')){status.textContent='Entry retained.';return;}
      await accountRequest(path+'/entry','DELETE');
      await loadCups('Withdrawn from '+event.title+'.');
    });
  }else if(event.open){
    const select=add('select','');
    select.setAttribute('aria-label','Division for '+event.title);
    select.add(new Option('Choose a division',''));
    for(const d of event.divisions){
      const o=new Option(d,d);o.disabled=event.counts[d]>=event.capacity;select.add(o);
    }
    const join=action('Register',async()=>{
      await accountRequest(path+'/entry','POST',{division:select.value});
      await loadCups('Registered for '+event.title+'.');
    });
    join.disabled=true;select.onchange=()=>join.disabled=!select.value;
  }else add('p',new Date(event.opens)>new Date()?'Opens soon':'Registration closed');
  if(staff){
    add('h4','Organiser controls');
    action('View roster',async()=>{
      const rows=await accountRequest(path+'/roster');
      status.textContent=rows.map(r=>r.player+' ('+r.division+(r.suspended?', suspended':'')+')').join(' • ')||'No entries yet.';
    });
    if(event.format==='knockout'&&new Date(event.closes)<=new Date()){
      action(event.drawn?'View draw':'Freeze draw',async()=>{
        if(!event.drawn&&!confirm('Make a permanent random draw from the eligible roster?')){status.textContent='No change.';return;}
        const groups=await accountRequest(path+'/draw','POST');
        if(!event.drawn){await loadCups('Draw confirmed.');return;}
        status.textContent=groups.map((g,i)=>'Group '+(i+1)+' · '+g.join(', ')).join(' / ');
      });
    }
    if(!event.bracket?.current.champion)action('Cancel event',async()=>{
      if(!confirm('Permanently cancel '+event.title+'?')){status.textContent='No change.';return;}
      await accountRequest(path+'/cancel','POST');await loadCups('Event cancelled.');
    });
  }
  return box;
}
el('cupReload').onclick=()=>loadCups();
const cupForm=el('cupSetup');
const regionalList=cupForm.elements.divisions.defaultValue;
cupForm.elements.format.onchange=()=>{
  cupForm.elements.divisions.value=cupForm.elements.format.value==='regional'?regionalList:'Open';
};
cupForm.onsubmit=async e=>{
  e.preventDefault();
  const values=Object.fromEntries(new FormData(cupForm)),notice=el('cupFormNotice');
  for(const field of ['opens','closes','starts'])values[field]=new Date(values[field]).toISOString();
  if(values.opens>=values.closes||values.closes>values.starts||Date.parse(values.closes)<=Date.now()){
    notice.textContent='Close registration after opening and no later than the start of play.';return;
  }
  values.capacity=Number(values.capacity);
  for(const field of ['divisions','invited'])values[field]=values[field].split(',').map(s=>s.trim()).filter(Boolean);
  const button=cupForm.querySelector('button');button.disabled=true;notice.textContent='Creating…';
  try{
    await accountRequest('/tournaments','POST',values);cupForm.reset();
    notice.textContent='Event created.';await loadCups('Event created.');
  }catch{notice.textContent='Could not create the event. Check divisions, invitations, dates and permissions.';}
  finally{button.disabled=false;}
};

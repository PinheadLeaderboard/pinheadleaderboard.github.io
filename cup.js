// Mounted only on the private development site. Use the existing session and API.
let cupGeneration=0;
const cupClock=new Intl.DateTimeFormat(undefined,{dateStyle:'short',timeStyle:'short'});
const cupDate=value=>cupClock.format(new Date(value));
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
    el('cupEndWarning').hidden=!!data.estimatedEndSupported;
    if(data.staff){
      const picker=cupForm.elements.table, selected=picker.value;
      const games=data.tables;
      if(!Array.isArray(games)||!games.length)throw Error('Tournament catalogue unavailable');
      picker.replaceChildren(new Option('Select a table',''),...games.map(g=>new Option(g.title+(g.experimental?' · Experimental':''),g.id)));
      picker.value=games.some(g=>g.id===selected)?selected:'';
      picker.onchange=()=>{
        const game=games.find(g=>g.id===picker.value);
        el('cupGameNote').textContent=game?.experimental?'Cabinet test · '+game.version+' · Use the same edition on every cabinet. Test with invited players first.':'';
      };
      picker.onchange();
    }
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
  add('p',event.table+' · Three balls');
  add('p','Starts · '+cupDate(event.starts));
  if(event.ends)add('p','Estimated end · '+cupDate(event.ends));
  else if(!event.cancelled)add('p',event.bracket?.current?.champion?'Finished · Final played':'Ends after the final · No fixed end time');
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
  if(event.cancelled){
    add('strong','Cancelled ');
    if(staff)action('Delete permanently',async()=>{
      if(!confirm('Permanently delete “'+event.title+'” ('+event.table+', '+cupDate(event.starts)+')?\n\nThis removes the tournament, registrations and draw for everyone. It cannot be undone. Separate game scores and match history are kept.')){
        status.textContent='Tournament retained.';
        return;
      }
      try{
        await accountRequest(path,'DELETE');
      }catch(error){
        if(error.status!==404){
          status.textContent=error.status===409?'Only cancelled tournaments without final results can be deleted.':'Deletion could not be confirmed. Refresh entries and check your permissions.';
          return;
        }
      }
      if(id===cupGeneration)await loadCups('Tournament removed · '+event.title);
    });
    return box;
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
el('cupZone').textContent='Local time · '+cupClock.resolvedOptions().timeZone;
for(const field of ['opens','closes','starts','ends']){
  const input=cupForm.elements[field], preview=document.createElement('small');
  input.lang=navigator.language;
  input.after(preview);
  input.oninput=()=>{
    const d=new Date(input.value);
    const valid=!input.value||(!isNaN(d)&&d.getHours()===Number(input.value.slice(11,13))&&d.getMinutes()===Number(input.value.slice(14,16)));
    input.setCustomValidity(valid?'':'This local time does not exist. Choose another time.');
    preview.textContent=input.value&&valid?cupDate(d):'';
  };
}
function setCupAccess(inviteOnly){
  el('cupInvites').hidden=!inviteOnly;
  cupForm.elements.invited.disabled=!inviteOnly;
  cupForm.elements.invited.required=inviteOnly;
}
el('cupAccess').onchange=()=>setCupAccess(el('cupAccess').value==='private');
cupForm.onreset=()=>{
  setCupAccess(false);
  el('cupGameNote').textContent='';
  for(const input of cupForm.querySelectorAll('input[type=datetime-local]')){
    input.setCustomValidity('');input.nextElementSibling.textContent='';
  }
};
cupForm.onsubmit=async e=>{
  e.preventDefault();
  const values=Object.fromEntries(new FormData(cupForm)),notice=el('cupFormNotice');
  for(const field of ['opens','closes','starts'])values[field]=new Date(values[field]).toISOString();
  if(values.ends){
    values.ends=new Date(values.ends).toISOString();
    if(values.ends<=values.starts){
      notice.textContent='Choose an estimated end after play begins.';return;
    }
  }else delete values.ends;
  if(values.opens>=values.closes||values.closes>values.starts||Date.parse(values.closes)<=Date.now()){
    notice.textContent='Close registration after opening and no later than the start of play.';return;
  }
  values.capacity=Number(values.capacity);
  values.invited=values.invited||'';
  for(const field of ['divisions','invited'])values[field]=values[field].split(',').map(s=>s.trim()).filter(Boolean);
  if(el('cupAccess').value==='private'&&!values.invited.length){
    notice.textContent='Enter at least one player handle.';cupForm.elements.invited.focus();return;
  }
  const button=cupForm.querySelector('button');button.disabled=true;notice.textContent='Creating…';
  try{
    if(values.ends){
      const current=await accountRequest('/tournaments');
      el('cupEndWarning').hidden=!!current.estimatedEndSupported;
      if(!current.estimatedEndSupported){
        notice.textContent='Clear the end date to create this tournament, or try again later.';
        return;
      }
    }
    await accountRequest('/tournaments','POST',values);cupForm.reset();
    notice.textContent='Event created.';await loadCups('Event created.');
  }catch{notice.textContent='Could not create the event. Check divisions, invitations, dates and permissions.';}
  finally{button.disabled=false;}
};

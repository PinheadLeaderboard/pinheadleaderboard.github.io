let drawTimer;
function localInput(iso){
  const d=new Date(iso);
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function scheduleEditor(event,path,id){
  const form=document.createElement('form');
  form.className='cupEditor';
  for(const [name,title] of Object.entries({title:'Event name',opens:'Registration opens',closes:'Registration closes',starts:'Play begins',ends:'Estimated end (optional)'})){
    const label=document.createElement('label'),input=document.createElement('input');
    label.textContent=title;input.name=name;input.required=name!=='ends';
    if(name==='title'){input.maxLength=80;input.value=event.title;}
    else{
      input.type='datetime-local';input.lang=regional.locale;
      if(event[name])input.value=localInput(event[name]);
      if(name==='opens' && Date.parse(event.opens)<=Date.now())input.readOnly=true;
    }
    label.append(input);form.append(label);
  }
  const save=document.createElement('button'),cancel=document.createElement('button'),note=document.createElement('p');
  save.textContent='Save schedule';save.className='go';cancel.type='button';cancel.textContent='Discard changes';
  cancel.onclick=()=>form.remove();note.setAttribute('role','status');form.append(save,cancel,note);
  form.onsubmit=async e=>{
    e.preventDefault();
    const fields=new FormData(form),body={title:fields.get('title').trim()};
    for(const key of ['opens','closes','starts','ends']){
      const value=fields.get(key);
      if(!value){body[key]=null;continue;}
      if(event[key] && localInput(event[key])===value){body[key]=event[key];continue;}
      const d=new Date(value);
      if(localInput(d)!==value){note.textContent='Choose a valid local time.';return;}
      body[key]=d.toISOString();
    }
    if(!body.title || Date.parse(body.opens)>=Date.parse(body.closes)||Date.parse(body.closes)<=Date.now()||Date.parse(body.closes)>Date.parse(body.starts)||Date.parse(body.ends)<=Date.parse(body.starts)){
      note.textContent='Check the name and date order. Registration must close before or at the start.';return;
    }
    save.disabled=cancel.disabled=true;note.textContent='Saving…';
    try{await accountRequest(path+'/schedule','POST',body);if(id===cupGeneration)await loadCups('Schedule updated.');}
    catch{note.textContent='Could not save. Check that registration has not closed.';}
    finally{save.disabled=cancel.disabled=false;}
  };
  return form;
}
let cupGeneration=0;
const cupDate=regional.schedule;
function resetCups(){
  clearTimeout(drawTimer);el('cupFilter').value='all';
  cupGeneration++;
  el('cupList').replaceChildren();
  el('cupAdmin').hidden=el('cupMember').hidden=true;
  el('cupSetup').reset();
  el('cupFormNotice').textContent=el('cupNotice').textContent='';
  resetCentre();
  if(page()==='competitions')loadCups();else syncCentre();
}
async function loadCups(message=''){
  clearTimeout(drawTimer);
  const id=++cupGeneration, signed=!!accountRequest&&!!el('identity').textContent;
  el('cupLogin').hidden=signed;
  el('cupMember').hidden=!signed;el('cupReload').hidden=!signed;
  if(!signed)return;
  el('cupNotice').textContent='Checking entries…';
  try{
    const data=await accountRequest('/tournaments');
    if(id!==cupGeneration)return;
    el('cupNotice').textContent='';
    el('cupEndWarning').hidden=!!data.estimatedEndSupported;
    if(data.staff||data.organiser){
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
    showCentre(data);
    if(message)el('cupNotice').textContent=message;
    const edge=Math.min(...data.events.filter(e=>!e.cancelled&&!e.finished).flatMap(e=>[e.opens,e.closes,e.starts]).map(Date.parse).filter(t=>t>Date.now()));
    if(Number.isFinite(edge) && edge-Date.now()<2147480000){
      drawTimer=setTimeout(()=>{
        if(id!==cupGeneration || page()!=='competitions')return;
        if(el('cupList').querySelector('form,:focus-within')||(!el('cupAdmin').hidden&&el('cupAdmin').open)||adminView()!=='events')
          el('cupNotice').textContent='Tournament times have changed. Refresh entries when ready.';
        else loadCups();
      },edge-Date.now()+1000);
    }
  }catch{
    if(id!==cupGeneration)return;
    centreData=null;el('cupAdmin').hidden=true;
    el('cupList').replaceChildren();el('centreBody').replaceChildren();
    el('cupNotice').textContent='Tournament service unavailable or updating. Select Refresh entries to retry.';
  }
}
function cupCard(event,staff,id,automatic=false){
  const box=document.createElement('article');
  box.className='task';
  const phase=event.cancelled?'cancelled':event.finished||event.bracket?.current?.champion?'finished':Date.parse(event.starts)>Date.now()?'upcoming':'live';
  box.dataset.phase=phase;box.dataset.start=Date.parse(event.starts);
  if(event.mine)box.dataset.mine='yes';
  function add(tag,text){
    const node=document.createElement(tag);
    node.textContent=text;box.append(node);return node;
  }
  const path='/tournaments/'+event.id;
  add('b',(event.format==='regional'?'REGIONAL QUALIFIER':'KNOCKOUT')+(event.privateEntry?' · INVITATIONAL':''));
  add('h3',event.title);
  if(!staff&&phase==='upcoming')calendarLink(box,event);
  if(!staff&&event.open&&!event.mine)add('p',event.privateEntry?'Draws and match scores are shared with entrants and organisers.':'Your handle and match scores will be visible to signed-in players after the draw.');
  add('span',({cancelled:'Cancelled',finished:'Completed',live:'In progress',upcoming:event.open?'Registration open':'Upcoming'})[phase]).className='cupPhase';
  const meta=add('dl','');meta.className='cupMetaGrid';
  function fact(label,value){
    const pair=document.createElement('div'),term=document.createElement('dt'),description=document.createElement('dd');
    term.textContent=label;description.textContent=value;pair.append(term,description);meta.append(pair);
  }
  fact('Table',event.table+' · Three balls');
  fact('Players',event.divisions.map(d=>(event.divisions.length>1?d+' · ':'')+(Object.hasOwn(event.counts,d)?event.counts[d]:0)+' of '+event.capacity).join('  •  '));
  fact('Registration opens',cupDate(event.opens));
  fact('Registration closes',cupDate(event.closes));
  fact('Play begins',cupDate(event.starts));
  if(event.ends)fact('Estimated end',cupDate(event.ends));
  else if(!event.cancelled)fact('Finish',phase==='finished'?'Final played':'After the final');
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
  if(!staff||adminView()==='draws'||adminView()==='matches'||adminView()==='reviews'){
  if(event.bracket){
    const current=event.bracket.current;
    if(current.champion)podium(box,event);
    else if(event.mine)add('p',matchHint(event));
    const tree=add('div','');tree.className='cupTree';
    for(const round of [...event.bracket.history,current]){
      const col=document.createElement('div');tree.append(col);
      const heading=document.createElement('h4');heading.textContent=round.heats.length===1?'Final':'Round '+round.number;col.append(heading);
      round.heats.forEach((h,i)=>{
        const group=document.createElement('div');group.className='cupHeat';col.append(group);
        const label=document.createElement('small');label.textContent='Group '+(i+1)+(h.attempt>1?' · Replay '+h.attempt:'');group.append(label);
        const match=centreData.matches?.[h.assignment];
        if(match)group.append(textNode('small',match.phase+(h.winner?'':' · Ball '+match.ball)));
        for(const [seat,player] of h.players.entries()){
          const line=document.createElement(player===h.winner?'strong':'div');
          line.append(profileLink(player),match?' · '+points({score:match.scores[seat]})+(match.dnf[seat]?' (DNF)':''):'',player===h.winner?' · Winner':'');
          group.append(line);
        }
      });
    }
  }else if(automatic && !event.drawn && event.format==='knockout'){
    add('p',Date.parse(event.closes)>Date.now()?'Groups are drawn automatically when entries close.':'No draw yet. At least two eligible players are required.');
  }
  }
  if(!staff){
  if(event.excluded)add('p','You are excluded from this tournament.');
  else if(event.mine){
    add('strong',phase==='finished'?'Entered · '+event.mine+' ':'Registered · '+event.mine+' ');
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
    if(event.divisions.length===1 && !select.options[1].disabled){select.selectedIndex=1;select.hidden=true;join.disabled=false;}
  }else add('p',new Date(event.opens)>new Date()?'Opens soon':'Registration closed');
  }
  if(staff){
    manageCup(box,event,path,id,status,action);
    if(adminView()!=='events')return box;
    if(automatic && !event.drawn && Date.parse(event.closes)>Date.now()){
      action('Edit schedule',async()=>{
        let form=box.querySelector('form');
        if(!form){form=scheduleEditor(event,path,id);box.append(form);}
        form.elements.title.focus();
      });
    }
    if(!event.players)action('View roster',async()=>{
      const rows=await accountRequest(path+'/roster');
      status.textContent=rows.map(r=>r.player+' ('+r.division+(r.suspended?', suspended':'')+')').join(' • ')||'No entries yet.';
    });
    if(event.format==='knockout'&&!automatic&&new Date(event.closes)<=new Date()){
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
  if(!staff)rosterView(box,event);
  return box;
}
el('cupReload').onclick=()=>loadCups();
const cupForm=el('cupSetup');
el('cupZone').textContent='Local time · '+regional.zone;
for(const field of ['opens','closes','starts','ends']){
  const input=cupForm.elements[field], preview=document.createElement('small');
  input.lang=regional.locale;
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
  if(el('cupAccess').value==='private'&&new Set(values.invited.map(name=>name.toUpperCase())).size<2){
    notice.textContent='Enter at least two different handles.';cupForm.elements.invited.focus();return;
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
    await accountRequest('/tournaments','POST',values);cupForm.reset();el('cupFilter').value='all';
    notice.textContent='Event created.';el('cupAdmin').open=false;await loadCups('Event created. Register separately if you plan to play.');
  }catch{notice.textContent='Could not create the event. Check divisions, invitations, dates and permissions.';}
  finally{button.disabled=false;}
};

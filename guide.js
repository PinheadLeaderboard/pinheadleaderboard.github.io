(()=>{
  const input=document.getElementById('guideSearch');
  const topics=[...document.querySelectorAll('#guide details')];
  input.oninput=()=>{
    const q=input.value.trim().toLowerCase();
    let count=0;
    for(const section of topics){
      section.hidden=!section.textContent.toLowerCase().includes(q);
      if(!section.hidden)count++;
      section.open=!!q&&!section.hidden;
    }
    for(const g of document.querySelectorAll('.topicGroup'))g.hidden=!g.querySelector('details:not([hidden])');
    document.getElementById('guideCount').textContent=!q?'':count?count+' matching topics':'No topics found. Try a shorter search.';
  };
})();
(()=>{
  const shortcuts=['Install the local leaderboard','Check a missing score','My tournament group','Play The Matrix with friends'];
  document.querySelectorAll('#guideShortcuts button').forEach((button,i)=>{
    button.onclick=()=>{
      const search=document.getElementById('guideSearch');
      search.value='';search.dispatchEvent(new Event('input'));
      const section=[...document.querySelectorAll('#guide details')].find(s=>s.querySelector('summary').textContent.includes(shortcuts[i]));
      section.open=true;section.scrollIntoView({block:'start'});
    };
  });
  let version=0;
  async function scope(){
    const ticket=++version;
    if(!['export','settings'].includes(page())||!me()||!accountRequest)return;
    const host=el(page()==='export'?'exportScope':'deleteCount');
    host.textContent='Counting games…';
    try{
      const data=await accountRequest('/scores');
      if(ticket!==version||me()!==data.player)return;
      const key=page()==='export'?el('myTable').value:'';
      const rows=data.scores.filter(r=>!key||variant(r)===key);
      const dates=rows.map(r=>r.received).filter(Boolean).sort();
      host.textContent=rows.length+' online games'+(dates.length?' · '+new Date(dates[0]).toLocaleDateString()+' – '+new Date(dates.at(-1)).toLocaleDateString():'');
    }catch{if(ticket===version)host.textContent='Game count unavailable. Refresh to try again.'}
  }
  el('myTable').addEventListener('change',scope);
  addEventListener('hashchange',scope);
  addEventListener('load',scope);
})();

(()=>{

  const games=Object.entries(supportedTables).sort((a,b)=>a[1].localeCompare(b[1],'en',{numeric:true}));
  for(const [id,name] of games){

    el('supportedList').append(textNode('li',name));
  }
  el('supportedCount').textContent=games.length;
  el('supportSearch').oninput=e=>{
    const needle=e.target.value.trim().toLowerCase();
    let matches=0;
    for(const item of el('supportedList').children){
      item.hidden=!item.textContent.toLowerCase().includes(needle);
      if(!item.hidden)matches++;
    }
    el('supportEmpty').hidden=matches>0;
  };
})();

(()=>{
  const search=el('versionSearch'), status=el('versionStatus'), type=el('versionType');
  function displayVersions(){
    const needle=search.value.trim().toLowerCase();
    const rows=cabinetTests.filter(([name,result,,vpmu])=>
      name.toLowerCase().includes(needle) && (!status.value || result===status.value) &&
      (!type.value || vpmu===(type.value==='VPMU')));
    el('versionCount').textContent=rows.length ? rows.length+' of '+cabinetTests.length+' versions' : 'No matches. Try a shorter title or clear the filters.';
    const list=el('versionList');
    list.replaceChildren(...rows.map(([name,result,note,vpmu])=>{
      const li=document.createElement('li');
      const label=document.createElement('strong');
      label.textContent=result;
      li.style.marginBottom='0.7rem';
      li.append(label,' — '+name+(vpmu && !/vpmu/i.test(name)?' (VPMU)':'')+(note?' · '+note:''));
      return li;
    }));
    list.scrollTop=0;
  }
  search.oninput=status.onchange=type.onchange=displayVersions;
  displayVersions();
})();

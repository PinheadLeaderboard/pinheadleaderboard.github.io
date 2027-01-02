(()=>{
  const input=document.getElementById('guideSearch');
  const topics=[...document.querySelectorAll('#guide details')];
  input.oninput=()=>{
    const q=input.value.trim().toLowerCase();
    let count=0;
    for(const section of topics){
      section.hidden=!section.textContent.toLowerCase().includes(q);
      if(!section.hidden)count++;
      if(section.hidden)section.open=false;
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
      host.textContent=rows.length+(rows.length===1?' online game':' online games')+(dates.length?' · '+new Date(dates[0]).toLocaleDateString()+' – '+new Date(dates.at(-1)).toLocaleDateString():'');
    }catch{if(ticket===version)host.textContent='Game count unavailable. Refresh to try again.'}
  }
  el('myTable').addEventListener('change',scope);
  addEventListener('hashchange',scope);
  addEventListener('load',scope);
})();

(()=>{

  // Retain the complete release description for search, including ROM IDs.
  function compactRelease(details){
    const label=details.split(' · ')[0].replace(/\bVPMU\b/i,'').trim();
    if(label==='Marty02 VR')return label;
    if(label==='version unspecified')return '';
    if(label==='Marty02 v3.2 DT-FS-VR-MR Ext2k Conversion')return 'Marty02 v3.2 · Ext2k Conversion';
    if(label==='Beachboys VR'||label==='VR Room')return 'VR';
    if(label==='BreakingBad v2')return 'v2';
    if(label==='Pincredibles v0.99.0 BGFX v2')return 'Pincredibles v0.99.0';
    if(label==='LW nFozzy DaRdog MegaVR')return 'LW · DaRdog';
    if(label==='Baba Yaga VR Room Minimal Sphere')return 'Baba Yaga · Sphere';
    if(label==='2021 FullDMD PuP BGFX')return '2021 FullDMD';
    if(label==='PuP v1.0.1 PS')return 'v1.0.1 PS';
    if(label==='VR Room v1.1')return 'v1.1';
    if(label==='JP v4 Ext2k VR Room Music Mod')return 'JP v4 Ext2k Music Mod';
    if(label==='DarthVito VR Room V1')return 'DarthVito v1';
    if(label==='VP_Cooks PuPevents v1.0.14')return 'VP_Cooks v1.0.14';
    return label.replace(/ (?:Minimal VR Room|VR Room PuP|VR Room|VR Edition|VR PuP|PuP BGFX|BGFX|PuP|VR|DT-FS-VR-MR)$/,'');
  }
  const searchKey=value=>value.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');
  const entries=supportedCatalogue.slice().sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(name=>{
    const [game,details='']=name.split(' — ');
    const [,title,manufacturer,year]=game.match(/^(.+) \((.+?)(?: (\d{4}))?\)$/) || [null,game,''];
    const item=document.createElement('li');
    const heading=textNode('strong',title);
    if(/\bVPMU\b/i.test(details)){
      const badge=textNode('b','VPMU');
      badge.className='vpmuBadge';
      heading.prepend(badge,' ');
    }
    item.append(heading,textNode('span',year?manufacturer+' · '+year:manufacturer));
    const release=compactRelease(details);
    if(release)item.append(textNode('small',release));
    el('supportedList').append(item);
    return {item,key:searchKey(name)};
  });
  el('supportedCount').textContent=entries.length;
  el('supportSearch').oninput=e=>{
    const terms=e.target.value.trim().split(/\s+/).map(searchKey).filter(Boolean);
    let matches=0;
    for(const {item,key} of entries){
      item.hidden=!terms.every(term=>key.includes(term));
      if(!item.hidden)matches++;
    }
    el('supportEmpty').hidden=matches>0;
  };
})();

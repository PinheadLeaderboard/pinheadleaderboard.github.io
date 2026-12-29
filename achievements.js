function achievementPanel(host,p){
  const all=p.achievements,won=all.filter(a=>a.earned);
  const panel=document.createElement('div');
  panel.className='achievementPanel';
  panel.append(textNode('h3','Achievements · '+won.length+' of '+all.length+' earned'));
  const grid=document.createElement('div');
  grid.className='awardGrid';
  for(const a of all){
    const tile=document.createElement('article');
    tile.className=a.earned?'earned':'locked';
    const token=badges.some(b=>b[0]===a.id)?art(a.id):textNode('span',a.icon);
    token.className=token.tagName==='IMG'?'badgeArt':'token';
    token.setAttribute('aria-hidden','true');
    tile.append(token,textNode('h3',a.title),textNode('p',a.description));
    const bar=document.createElement('progress');
    bar.max=a.goal;bar.value=a.progress;bar.setAttribute('aria-label',a.title);
    const state=textNode('strong',a.earned?'✓ Earned':a.goal>1?a.progress+' / '+a.goal:'Locked');
    state.className='badgeState';
    tile.append(state);
    if(!a.earned&&a.goal>1)tile.append(bar);
    tile.append(textNode('small','Earned by '+a.rarity+'% of players'));
    grid.append(tile);
  }
  panel.append(grid);
  if(me()===p.player)try{
    const key='achievements:'+p.player,seen=JSON.parse(localStorage.getItem(key));
    const fresh=seen&&won.filter(a=>!seen.includes(a.id));
    if(fresh?.length){
      const notice=textNode('p','Unlocked · '+fresh.map(a=>a.title).join(' · '));
      notice.setAttribute('role','status');host.append(notice);
    }
    localStorage.setItem(key,JSON.stringify(won.map(a=>a.id)));
  }catch{}
  host.append(panel);
}

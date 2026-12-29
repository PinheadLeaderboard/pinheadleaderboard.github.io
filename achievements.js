function achievementPanel(host,p){
  const all=p.achievements,won=all.filter(a=>a.earned);
  const panel=document.createElement('details');
  panel.className='achievementPanel';
  panel.append(textNode('summary','Achievements · '+won.length+' of '+all.length));
  const grid=document.createElement('div');
  grid.className='awardGrid';
  for(const a of all){
    const tile=document.createElement('article');
    tile.className=a.earned?'earned':'locked';
    const token=textNode('span',a.icon);
    token.className='token';
    token.setAttribute('aria-hidden','true');
    tile.append(token,textNode('h3',a.title),textNode('p',a.description));
    const bar=document.createElement('progress');
    bar.max=a.goal;bar.value=a.progress;bar.setAttribute('aria-label',a.title);
    tile.append(bar,textNode('small',(a.earned?'Earned':a.progress+' / '+a.goal)+' · '+a.rarity+'% of players'));
    grid.append(tile);
  }
  panel.append(textNode('p','Percentages count visible players with a score or tournament result.'),grid);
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

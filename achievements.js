const achievementObservers=new WeakMap();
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
  if(host.id==='career-awards'||host.id==='awards'){
    const controls=document.createElement('div'),more=textNode('button','');
    controls.className='awardFilters';more.className='awardMore';
    grid.id=host.id+'-cards';more.setAttribute('aria-controls',grid.id);
    let mode=0,expanded=false;
    function render(){
      const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      let count=0;
      [...grid.children].forEach((item,i)=>{
        const match=!mode||(mode===1)===all[i].earned;
        item.hidden=!match||(++count>cols&&!expanded);
      });
      more.hidden=count<=cols;
      more.textContent=expanded?'⌃ Show one row':'⌄ Show all '+count+' achievements';
      more.setAttribute('aria-expanded',expanded);
      [...controls.children].forEach((btn,i)=>btn.setAttribute('aria-pressed',i===mode));
    }
    ['All '+all.length,'Earned '+won.length,'Locked '+(all.length-won.length)].forEach((label,i)=>{
      const btn=textNode('button',label);
      btn.onclick=()=>{mode=i;render()};controls.append(btn);
    });
    more.onclick=()=>{expanded=!expanded;render();if(!expanded)panel.scrollIntoView({block:'start'})};
    panel.insertBefore(controls,grid);panel.append(more);
    achievementObservers.get(host)?.disconnect();
    const observer=new ResizeObserver(render);
    achievementObservers.set(host,observer);
    observer.observe(grid);
    requestAnimationFrame(render);
  }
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

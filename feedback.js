let ogNames=new Set(),ogRequest=0;
const leadersByHandle=new Map();
function indexLeaders(){
  leadersByHandle.clear();
  for(const row of scores){
    if(row.rank!==1)continue;
    if(!leadersByHandle.has(row.player))leadersByHandle.set(row.player,[]);
    leadersByHandle.get(row.player).push(row);
  }
}
function kingPin(node){
  const winners=(leadersByHandle.get(node.dataset.handle)||[]).filter(row=>
    !node.dataset.board||node.dataset.board===variant(row));
  node.classList.toggle('kp',winners.length>0);
  if(winners.length)node.title='King Pin · '+winners.map(title).join(', ');
  else node.removeAttribute('title');
}
function markPlayer(node,name,badge=true){
  node.dataset.handle=name;
  node.classList.toggle('og',ogNames.has(name));
  node.classList.toggle('withBadge',badge);
  kingPin(node);
  return node;
}
function paintOG(){
  for(const node of document.querySelectorAll('[data-handle]')){
    node.classList.toggle('og',ogNames.has(node.dataset.handle));
    kingPin(node);
  }
  const badge=el('awards').querySelector('[data-og]');
  if(badge)badge.hidden=!ogNames.has(me());
}
async function refreshOG(){
  const request=++ogRequest;
  try{
    const data=await get('og');
    if(request!==ogRequest)return;
    ogNames=new Set(data);
    paintOG();
  }catch{/* Keep previously confirmed awards during a transient outage. */}
}

// Attach busy feedback to the actual promise, including dynamically created buttons.
function withFeedback(action){
  return async function(event){
    const button=event.submitter||this;
    if(this.hasAttribute('aria-busy')){event.preventDefault();return;}
    const pending=action.call(this,event);
    if(!pending?.then)return;
    this.setAttribute('aria-busy','true');
    button.classList.add('busy');
    try{await pending;}
    finally{
      this.removeAttribute('aria-busy');
      button.classList.remove('busy');
    }
  };
}
for(const form of document.forms)if(form.onsubmit)form.onsubmit=withFeedback(form.onsubmit);
for(const button of document.querySelectorAll('button'))if(button.onclick)button.onclick=withFeedback(button.onclick);

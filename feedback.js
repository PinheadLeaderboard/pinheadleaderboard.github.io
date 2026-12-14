let ogNames=new Set(),ogRequest=0;
function markPlayer(node,name,badge=true){
  node.dataset.handle=name;
  node.classList.toggle('og',ogNames.has(name));
  node.classList.toggle('withBadge',badge);
  return node;
}
function paintOG(){
  for(const node of document.querySelectorAll('[data-handle]'))node.classList.toggle('og',ogNames.has(node.dataset.handle));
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

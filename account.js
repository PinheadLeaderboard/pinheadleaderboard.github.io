// Configure only the public URL and publishable key. No server secrets.
const authOrigin = 'https://faqgwzeflcxhiforkela.supabase.co';
const publicKey = 'sb_publishable_hMZuaDY4q0wQ5Pp5efkaSw__e3bCUAx';
if (api && authOrigin && publicKey.startsWith('sb_publishable_')) {

  let connecting=location.hash==='#account?connect=1';
  el('connectIntro').hidden=!connecting;
  let token,renewal,timer,persist=false,generation=0;
  const key='pinhead-refresh';
  function remember(result){
    token=result.access_token;
    renewal=result.refresh_token;
    try{
      if(persist&&renewal)localStorage.setItem(key,renewal);
      else localStorage.removeItem(key);
    }catch{persist=false;}
    clearTimeout(timer);
    if(renewal)timer=setTimeout(renew,Math.max(10,(result.expires_in||3600)-90)*1000);
  }
  async function renew(){
    const id=generation,restore=!token;
    try{
      const response=await fetch(authOrigin+'/auth/v1/token?grant_type=refresh_token',{
        method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},
        body:JSON.stringify({refresh_token:renewal}),redirect:'error'});
      const data=await response.json();
      if(id!==generation)return;
      if(!response.ok||!data.access_token){signOut();notice('Please sign in again.');return;}
      remember(data);
      if(restore)await refresh();
    }catch{if(id===generation){notice('Could not renew session. Check your connection.');timer=setTimeout(renew,30000);}}
  }
  const notice = text => {
    const target=el('notice');
    const section=document.activeElement?.closest('#security,#cabinets');
    if(section&&section.open&&!el('member').hidden)section.append(target);
    else el('account').append(target);
    target.textContent=text;
  };
  // Remove credentials from the address bar before any further navigation.
  const callback = new URLSearchParams(location.hash.slice(1));
  if (callback.has('access_token') || callback.has('error')) {
    history.replaceState(null,'',location.pathname+'#account');
    notice(callback.has('error') ? 'Confirmation link invalid or expired.' : 'Email confirmed. Sign in to continue.');
    route();
  }
  const signOut = () => {
    generation++;
    closeErase();
    clearTimeout(timer);
    token=renewal=null;
    persist=false;
    try{localStorage.removeItem(key);}catch{}
    signedIn(null);
    el('member').hidden = true;
    el('login').hidden = false;
    el('devices').replaceChildren();
    el('claim').reset();
    el('handle').readOnly=false;
    el('country').value='';
    notice('Signed out on this page.');
  };
  async function account(path='',method='GET',body) {
    const original=token;
    const headers={Authorization:'Bearer '+token};
    if(body) headers['Content-Type']='application/json';
    const res=await fetch(api+'/api/v1/account'+path,{method,headers,body:JSON.stringify(body),redirect:'error'});
    if(token!==original)throw Error('Session changed.');
    if (res.status===401) signOut();
    if(!res.ok)throw Object.assign(Error(res.status===409?'Check the code and choose an available handle.':'Check your sign-in and connection.'),{status:res.status});
    if (method==='GET'||path.endsWith('/draw')) return res.json();
  }
  async function refresh() {
    const data=await account();
    if (!token) return;
    el('login').hidden=true;
    el('member').hidden=false;
    signedIn(account,data.handle);
    if(data.handle)renderProfile(data.handle,true,true);
    el('country').value=data.country||'';
    el('saveCountry').disabled=!Object.hasOwn(data,'country');
    el('countryStatus').textContent=el('saveCountry').disabled?'Country settings require the updated API.':'';
    el('handle').value=data.handle||'';
    el('handle').readOnly=!!data.handle;
    const select=el('reconnect');
    select.replaceChildren(new Option('Add a new cabinet',''));
    el('deviceChoice').hidden=!data.reconnect || !data.devices.length;
    if(data.reconnect)for(const device of data.devices){
      const option=new Option('Reconnect '+(device.name||'Cabinet')+' · '+device.id.slice(0,8),device.id);
      option.dataset.name=device.name||'Cabinet '+device.id.slice(0,8);
      select.add(option);
    }
    select.onchange=()=>{el('claim').querySelector('button').textContent=select.value?'Reconnect cabinet':'Pair cabinet';};
    select.onchange();
    if(connecting){
      el('cabinets').open=true;
      el('cabinets').scrollIntoView();
      (data.handle?el('code'):el('handle')).focus();
    }
    el('devices').replaceChildren();
    for(const device of data.devices) {
      const line=document.createElement('p');
      line.textContent=(device.name||'Cabinet '+device.id.slice(0,8))+' · paired '+regional.stamp(device.paired);
      const revoke=document.createElement('button');
      revoke.textContent='Revoke';
      revoke.onclick=async()=>{
        if(!confirm('Stop this cabinet submitting scores?')) return;
        try { await account('/'+device.id,'DELETE'); await refresh(); notice('Cabinet revoked.'); }
        catch(e){notice(e.message);}
      };
      const rename=textNode('button','Rename');
      rename.onclick=async()=>{
        const name=prompt('Cabinet name (up to 40 characters)',device.name||'');
        if(!name?.trim())return;
        try{await account('/rename','POST',{device:device.id,name});await refresh();notice('Cabinet renamed.');}
        catch{notice('Unable to rename cabinet. Check the name and connection.');}
      };
      revoke.onclick=withFeedback(revoke.onclick);
      rename.onclick=withFeedback(rename.onclick);
      line.append(revoke);
      if(Object.hasOwn(device,'name'))line.append(rename);
      el('devices').append(line);
    }
  }
  el('resetPassword').onclick=async()=>{
    if(!el('email').reportValidity())return;
    try{
      const response=await fetch(authOrigin+'/auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+location.pathname),{
        method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},redirect:'error',
        body:JSON.stringify({email:el('email').value.trim()})});
      notice(response.ok?'Check your email for a password reset link.':'Unable to send a reset link. Try again later.');
    }catch{notice('Account service unavailable.');}
  };
  el('passwordChange').onsubmit=async e=>{
    e.preventDefault();
    const password=el('newPassword').value;
    el('newPassword').value='';
    try{
      const response=await fetch(authOrigin+'/auth/v1/user',{method:'PUT',headers:{apikey:publicKey,
        Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({password}),redirect:'error'});
      notice(response.ok?'Password updated.':'Sign in again or request a new reset link.');
    }catch{notice('Password change failed.');}
  };
  el('closeAccount').onclick=async()=>{
    if(prompt('Permanently erase your account and online data? Type DELETE to continue.')!=='DELETE')return;
    try{await account('/profile','DELETE');signOut();notice('Account deleted.');await load();}
    catch{notice('Deletion failed. Check admin status and database permissions before retrying.');}
  };
  let pendingErase=null;
  function closeErase(){
    pendingErase=null;
    el('eraseOptions').hidden=el('eraseReview').hidden=el('eraseConfirm').hidden=true;
    el('erase').setAttribute('aria-expanded','false');
    el('eraseWarning').textContent='';
  }
  addEventListener('hashchange',closeErase);
  el('erase').onclick=()=>{
    if(!el('eraseOptions').hidden)return closeErase();
    if(!me() || !token)return;
    el('result').textContent='';
    el('eraseOptions').hidden=false;
    el('erase').setAttribute('aria-expanded','true');
    el('scoresOnly').focus();
  };
  function reviewErase(reset){
    const handle=me();
    if(!handle || !token)return closeErase();
    pendingErase={handle,reset,generation};
    const scope=reset?'delete all online scores and reset gameplay achievements':'delete all online scores and keep gameplay achievements';
    el('eraseWarning').textContent='For '+handle+', this will '+scope+'. This cannot be undone.';
    el('eraseConfirm').textContent=reset?'Delete scores and reset achievements':'Delete scores only';
    el('eraseReview').hidden=el('eraseConfirm').hidden=false;
    el('eraseCancel').focus();
  }
  el('scoresOnly').onclick=()=>reviewErase(false);
  el('scoresAndBadges').onclick=()=>reviewErase(true);
  el('eraseCancel').onclick=()=>{closeErase();el('erase').focus();};
  el('eraseConfirm').onclick=async()=>{
    if(!pendingErase || pendingErase.handle!==me() || pendingErase.generation!==generation || !token || page()!=='settings')return closeErase();
    const {handle,reset}=pendingErase;
    closeErase();
    el('erase').disabled=true;
    try {
      await account(reset?'/scores-and-achievements':'/scores','DELETE');
      el('result').textContent=reset?'Online scores and gameplay achievements reset.':'Online scores deleted.';
      el('mine').replaceChildren();
      el('deleteCount').textContent='0 online games';
      clearPreview();
      renderProfile(handle,true,false);
      await load();
    }catch(e){el('result').textContent=e.message;}
    finally{el('erase').disabled=false;}
  };
  el('logout').onclick=el('everywhere').onclick=async e=>{
    const scope=e.currentTarget.id==='logout'?'local':'global';
    const current=token;
    signOut();
    try {
      const res=await fetch(authOrigin+'/auth/v1/logout?scope='+scope,{method:'POST',redirect:'error',
        headers:{apikey:publicKey,Authorization:'Bearer '+current}});
      if(!res.ok) throw Error();
    } catch { notice('Signed out locally. Could not confirm server sign-out.'); }
  };
  el('login').onsubmit=async event=>{
    event.preventDefault();
    const signup=event.submitter?.value==='signup';
    const body=JSON.stringify({email:el('email').value.trim(),password:el('password').value});
    el('password').value='';
    notice('Contacting account service…');
    try {
      const response=await fetch(authOrigin+'/auth/v1/'+(signup?'signup':'token?grant_type=password'),{
        method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},body,redirect:'error'});
      if(!response.ok) throw Error('Check your email, password and confirmation status.');
      const result=await response.json();
      if(signup && !result.access_token) return notice('Check your email to confirm registration, then sign in.');
      if(!result.access_token) throw Error('Sign-in failed.');
      generation++;
    closeErase();
      persist=el('stay').checked;
      remember(result);
      await refresh();
      notice(persist?'Signed in on this device.':'Signed in for this page session.');
    } catch(e){notice(e.message);}
  };
  el('claim').onsubmit=async event=>{
    event.preventDefault();
    try {
      const name=el('legacyName').value.trim();
      if(!el('legacyCabinet').hidden&&!name)return notice('Enter a name for this cabinet.');
      const select=el('reconnect'),device=select.value;
      const handle=el('handle').value,code=el('code').value;
      if(device){
        const label=select.selectedOptions[0].dataset.name;
        if(!confirm('Reconnect '+label+' as '+handle+'? This replaces the previous connection. Unsent scores under the old key cannot upload.'))return;
        await account('/reconnect','POST',{handle,code,device,name:label});
      }else await account('/claim','POST',{handle,code,name:name||undefined});
      connecting=false;
      el('connectIntro').hidden=true;
      if(location.hash==='#account?connect=1')history.replaceState(null,'','#account');
      el('legacyName').value='';
      el('legacyCabinet').hidden=true;
      el('code').value='';
      await refresh();
      notice('Paired. The desktop app will select this handle automatically. Verify the handle before enabling P1 uploads.');
    } catch(e){
      if(e.status===422){
        el('legacyCabinet').hidden=false;
        el('legacyName').focus();
        notice('Your app did not supply a cabinet name. Enter one and pair again with this code.');
      }else notice(e.message);
    }
  };
  if(callback.get('type')==='recovery' && callback.has('access_token')){
    remember({access_token:callback.get('access_token'),refresh_token:callback.get('refresh_token')});
    refresh().then(()=>{
      el('security').open=true;
      el('newPassword').focus();
      notice('Check the signed-in account before changing the password.');
    }).catch(()=>notice('Reset link invalid or expired.'));
  }else try{
    renewal=localStorage.getItem(key);
    if(renewal){persist=true;renew();}
  }catch{}
  addEventListener('storage',e=>{
    if(e.key!==key||!persist)return;
    if(!e.newValue)signOut();
    else renewal=e.newValue;
  });
}

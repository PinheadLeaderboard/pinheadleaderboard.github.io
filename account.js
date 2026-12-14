// Configure only the public URL and publishable key. No server secrets.
const authOrigin = 'https://faqgwzeflcxhiforkela.supabase.co';
const publicKey = 'sb_publishable_hMZuaDY4q0wQ5Pp5efkaSw__e3bCUAx';
if (api && authOrigin && publicKey.startsWith('sb_publishable_')) {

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
  const notice = text => el('notice').textContent = text;
  // Discard confirmation tokens immediately. This pilot requires a fresh sign-in.
  const callback = new URLSearchParams(location.hash.slice(1));
  if (callback.has('access_token') || callback.has('error')) {
    history.replaceState(null,'',location.pathname+'#account');
    notice(callback.has('error') ? 'Confirmation link invalid or expired.' : 'Email confirmed. Sign in to continue.');
    route();
  }
  const signOut = () => {
    generation++;
    clearTimeout(timer);
    token=renewal=null;
    persist=false;
    try{localStorage.removeItem(key);}catch{}
    signedIn(null);
    el('member').hidden = true;
    el('login').hidden = false;
    el('devices').replaceChildren();
    el('claim').reset();
    notice('Signed out on this page.');
  };
  async function account(path='',method='GET',body) {
    const original=token;
    const headers={Authorization:'Bearer '+token};
    if(body) headers['Content-Type']='application/json';
    const res=await fetch(api+'/api/v1/account'+path,{method,headers,body:JSON.stringify(body),redirect:'error'});
    if(token!==original)throw Error('Session changed.');
    if (res.status===401) signOut();
    if (!res.ok) throw Error(res.status===409?'Check the code and choose an available handle.':'Check your sign-in and connection.');
    if (method==='GET') return res.json();
  }
  async function refresh() {
    const data=await account();
    if (!token) return;
    el('login').hidden=true;
    el('member').hidden=false;
    signedIn(account,data.handle);
    el('country').value=data.country||'';
    el('saveCountry').disabled=!Object.hasOwn(data,'country');
    el('countryStatus').textContent=el('saveCountry').disabled?'Country settings require the updated API.':'';
    el('handle').value=data.handle||'';
    el('handle').readOnly=!!data.handle;
    el('devices').replaceChildren();
    for(const device of data.devices) {
      const line=document.createElement('p');
      line.textContent='Cabinet '+device.id.slice(0,8)+' · paired '+new Date(device.paired).toLocaleString();
      const revoke=document.createElement('button');
      revoke.textContent='Revoke';
      revoke.onclick=async()=>{
        if(!confirm('Stop this cabinet submitting scores?')) return;
        try { await account('/'+device.id,'DELETE'); await refresh(); notice('Cabinet revoked.'); }
        catch(e){notice(e.message);}
      };
      line.append(revoke);
      el('devices').append(line);
    }
  }
  el('erase').onclick=async()=>{
    if(!confirm('Permanently delete all your online scores? Local history stays intact. Disconnect cabinets first to prevent more uploads.')) return;
    try { await account('/scores','DELETE'); el('result').textContent='Online scores deleted.'; el('mine').replaceChildren(); await load(); }
    catch(e){el('result').textContent=e.message;}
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
      persist=el('stay').checked;
      remember(result);
      await refresh();
      notice(persist?'Signed in on this device.':'Signed in for this page session.');
    } catch(e){notice(e.message);}
  };
  el('claim').onsubmit=async event=>{
    event.preventDefault();
    try {
      await account('/claim','POST',{handle:el('handle').value,code:el('code').value});
      el('code').value='';
      await refresh();
      notice('Paired. Confirm the handle and enable automatic P1 uploads in the desktop app.');
    } catch(e){notice(e.message);}
  };
  try{
    renewal=localStorage.getItem(key);
    if(renewal){persist=true;renew();}
  }catch{}
  addEventListener('storage',e=>{
    if(e.key!==key||!persist)return;
    if(!e.newValue)signOut();
    else renewal=e.newValue;
  });
}

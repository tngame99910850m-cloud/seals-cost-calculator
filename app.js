/* JR,S Cost — boot */
/* ============================================================
   Boot
   ============================================================ */
applyTheme(localStorage.getItem(THEME_KEY) || (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
refreshChrome();
setView('dashboard');

async function cloudBoot(){
  if(!cloudOn()){ setCloudStatus('local'); return; }
  if(cloud.cfg.requireLogin){
    setCloudStatus('sync');
    const ok=await ensureSession();
    if(ok){ reflectUser(); await syncRoles(); await cloudSyncInitial(); }
    else { setCloudStatus('on'); showLogin(); }
  } else {
    await cloudSyncInitial();
  }
}
// If we arrived from a password-reset email, let the user set a new password first.
(function(){
  const ah=parseAuthHash();
  if(ah && ah.type==='recovery' && ah.access_token){
    try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}
    if(cloudOn()){ setCloudStatus('on'); showSetPassword(ah.access_token, ah.refresh_token); return; }
    toast('Open this reset link on the device where you use the app',true);
  }
  cloudBoot();
})();

// service worker (offline) — optional, ignore failures.
// Auto-reload once when a new version takes control so deploys show right away.
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js').catch(()=>{});
  let swReloaded=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{ if(swReloaded) return; swReloaded=true; location.reload(); });
}

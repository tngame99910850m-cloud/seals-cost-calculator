/* JR,S Cost — Supabase cloud sync, auth, RBAC */
/* ============================================================
   Cloud sync + auth (Supabase REST) — optional, configured in-app
   Mirrors the JR,S Inventory app: paste Project URL + anon key once,
   sign in with email/password, and the whole state syncs to one table.
   ============================================================ */
const CFG_KEY='fc_cloud_cfg', SESSION_KEY='fc_session', DOC_ID='main';
const LOCKDOWN=true;   // invite-only: no self sign-up, admin-only settings
let cloud={ cfg:null, status:'local', ok:false, rolesOk:true };
let session=null;
let myRole=null, rolesList=[];
try{ cloud.cfg=JSON.parse(localStorage.getItem(CFG_KEY)||'null'); }catch(e){}
try{ session=JSON.parse(localStorage.getItem(SESSION_KEY)||'null'); }catch(e){}

function b64urlEncode(s){ return btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
function b64urlDecode(s){ s=s.replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s+='='; return decodeURIComponent(escape(atob(s))); }
// A connection link ( …#cfg=<code> ) carries the DB connection to a new device.
(function adoptFromLink(){
  try{ const m=(location.hash||'').match(/[#&]cfg=([^&]+)/); if(!m) return;
    const dec=JSON.parse(b64urlDecode(decodeURIComponent(m[1])));
    if(dec&&dec.url&&dec.key){ cloud.cfg={url:dec.url,key:dec.key,requireLogin:dec.requireLogin!==false}; localStorage.setItem(CFG_KEY,JSON.stringify(cloud.cfg)); }
    history.replaceState(null,'',location.pathname+location.search);
  }catch(e){}
})();

const cloudOn=()=>!!(cloud.cfg&&cloud.cfg.url&&cloud.cfg.key);
const signedIn=()=>!!(session&&session.access_token);
function apiBase(){ return cloud.cfg.url.replace(/\/+$/,'').replace(/\/(rest|auth)\/v1.*$/,''); }
function restUrl(tbl){ return apiBase()+'/rest/v1/'+tbl; }
function authUrl(p){ return apiBase()+'/auth/v1/'+p; }
function cloudHeaders(extra){ const h={ apikey:cloud.cfg.key, 'Content-Type':'application/json' };
  if(signedIn()) h.Authorization='Bearer '+session.access_token; return Object.assign(h,extra||{}); }
function chk(r){ if(!r.ok) return r.text().then(t=>{ throw new Error('HTTP '+r.status+(t?' — '+t.slice(0,140):'')); }); return r; }

/* ---- Auth ---- */
function authResp(r){ return r.text().then(t=>{ let j; try{ j=JSON.parse(t); }catch(e){
    throw new Error('The sign-in server didn\'t respond correctly (HTTP '+r.status+'). Check your Supabase Project URL (https://xxxx.supabase.co) and that the project isn\'t paused.'); }
  if(!r.ok) throw new Error(j.error_description||j.msg||j.error||j.error_code||('HTTP '+r.status)); return j; }); }
function apiSignIn(email,pass){ return fetch(authUrl('token?grant_type=password'),{method:'POST',headers:{apikey:cloud.cfg.key,'Content-Type':'application/json'},body:JSON.stringify({email,password:pass})}).then(authResp); }
function apiSignUp(email,pass){ return fetch(authUrl('signup'),{method:'POST',headers:{apikey:cloud.cfg.key,'Content-Type':'application/json'},body:JSON.stringify({email,password:pass})}).then(authResp); }
function apiRefresh(rt){ return fetch(authUrl('token?grant_type=refresh_token'),{method:'POST',headers:{apikey:cloud.cfg.key,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:rt})}).then(authResp); }
function apiGetUser(token){ return fetch(authUrl('user'),{headers:{apikey:cloud.cfg.key,Authorization:'Bearer '+token}}).then(authResp); }
function apiRecover(email){ return fetch(authUrl('recover'),{method:'POST',headers:{apikey:cloud.cfg.key,'Content-Type':'application/json'},body:JSON.stringify({email})}).then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return true; }); }
function apiResend(email){ return fetch(authUrl('resend'),{method:'POST',headers:{apikey:cloud.cfg.key,'Content-Type':'application/json'},body:JSON.stringify({type:'signup',email})}).then(authResp); }
function apiUpdatePassword(token,pass){ return fetch(authUrl('user'),{method:'PUT',headers:{apikey:cloud.cfg.key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({password:pass})}).then(authResp); }
function setSession(j){
  session=Object.assign(session||{},{ access_token:j.access_token,
    refresh_token:j.refresh_token||(session&&session.refresh_token),
    expires_at:Date.now()+((j.expires_in||3600)*1000) });
  if(j.user) session.user=j.user;
  localStorage.setItem(SESSION_KEY,JSON.stringify(session));
}
function clearSession(){ session=null; localStorage.removeItem(SESSION_KEY); }
/* ---- Password recovery (from the emailed reset link) ---- */
function parseAuthHash(){ const h=location.hash||''; if(!/access_token=|type=recovery/.test(h)) return null;
  const params={}; h.replace(/^#/,'').split('&').forEach(kv=>{ const i=kv.indexOf('='); if(i>0) params[decodeURIComponent(kv.slice(0,i))]=decodeURIComponent(kv.slice(i+1)); });
  return params; }
let pwToken=null, pwRefresh='';
function showSetPassword(token, refresh){ pwToken=token; pwRefresh=refresh||''; document.body.classList.add('locked-out');
  $('#pwOverlay').classList.add('open'); setTimeout(()=>$('#pwNew').focus(),50); }
async function savePassword(){ const pass=$('#pwNew').value, err=$('#pwErr');
  if((pass||'').length<6){ err.textContent='Password must be at least 6 characters'; err.classList.add('show'); return; }
  try{ await apiUpdatePassword(pwToken, pass);
    setSession({access_token:pwToken, refresh_token:pwRefresh, expires_in:3600});
    try{ const u=await apiGetUser(pwToken); session.user=u; localStorage.setItem(SESSION_KEY,JSON.stringify(session)); }catch(e){}
    $('#pwOverlay').classList.remove('open'); document.body.classList.remove('locked-out');
    reflectUser(); await syncRoles(); await cloudSyncInitial(); toast('Password updated — you are signed in');
  }catch(e){ err.textContent=friendly(e.message); err.classList.add('show'); } }
$('#pwSave').addEventListener('click',savePassword);
$('#pwNew').addEventListener('keydown',e=>{ if(e.key==='Enter') savePassword(); });
async function ensureSession(){
  if(!signedIn()) return false;
  try{
    if(session.expires_at && session.expires_at < Date.now()+60000 && session.refresh_token){
      setSession(await apiRefresh(session.refresh_token));
    }
    const u=await apiGetUser(session.access_token); session.user=u; localStorage.setItem(SESSION_KEY,JSON.stringify(session)); return true;
  }catch(e){
    try{ if(session&&session.refresh_token){ setSession(await apiRefresh(session.refresh_token)); return true; } }catch(e2){}
    clearSession(); return false;
  }
}
function friendly(m){ m=m||'Something went wrong.';
  if(/invalid login credentials/i.test(m)) return 'Wrong email or password.';
  if(/email not confirmed/i.test(m)) return 'Please confirm your email first (check your inbox), or turn off email confirmations in Supabase.';
  if(/signups? not allowed|signup is disabled|email signups? are disabled/i.test(m)) return 'New sign-ups are turned off. Enable them in Supabase → Authentication → Providers → Email → “Allow new users to sign up”.';
  if(/user already registered/i.test(m)) return 'That email already has an account — try signing in instead.';
  if(/password should be at least/i.test(m)) return 'Password is too short (min 6 characters).';
  return m;
}

/* ---- Document sync (single shared row) ---- */
function docPull(){ return fetch(restUrl('foodcost')+'?id=eq.'+DOC_ID+'&select=data,ts',{headers:cloudHeaders()}).then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }); }
function docPush(){ const body={ id:DOC_ID, data:state, ts:new Date().toISOString() };
  return fetch(restUrl('foodcost'),{method:'POST',headers:cloudHeaders({Prefer:'resolution=merge-duplicates,return=minimal'}),body:JSON.stringify(body)}).then(chk); }
let pushTimer=null;
function scheduleCloudPush(){ if(!cloudOn()) return; if(cloud.cfg.requireLogin&&!signedIn()) return;
  if(rolesActive()&&!canEdit()) return;     // view-only users never write
  setCloudStatus('sync'); clearTimeout(pushTimer); pushTimer=setTimeout(()=>{ docPush().then(()=>{ cloud.ok=true; setCloudStatus('on'); }).catch(()=>setCloudStatus('err')); }, 700); }
async function cloudSyncInitial(){
  setCloudStatus('sync');
  try{
    const rows=await docPull();
    if(rows&&rows.length&&rows[0].data){ state=migrate(rows[0].data); localStorage.setItem(DATA_KEY,JSON.stringify(state)); }
    else if(canEdit()){ await docPush(); }   // first run on this DB: seed it with local data (editors only)
    cloud.ok=true; setCloudStatus('on'); rerender(); setView(currentView);
  }catch(e){ cloud.ok=false; setCloudStatus('err'); toast('Cloud sync failed — working locally. '+(e.message||''),true); }
}

/* ---- Roles & permissions (RBAC), stored in foodcost_roles ---- */
const rolesActive=()=>cloudOn()&&!!cloud.cfg.requireLogin&&signedIn()&&cloud.rolesOk!==false;
const isAdmin=()=>rolesActive()&&myRole==='admin';
/* Sections that carry per-role view/edit permission (admin-only views excluded) */
const SECTIONS=[
  {key:'dashboard',label:'Dashboard'},{key:'menu',label:'Menu Items'},{key:'recipes',label:'Recipes'},
  {key:'ingredients',label:'Ingredients'},{key:'categories',label:'Categories'},
  {key:'reports',label:'Reports'},{key:'alerts',label:'Alerts'},{key:'suppliers',label:'Suppliers'},{key:'variance',label:'Stock & Variance'},
  {key:'history',label:'History'},{key:'inventory',label:'Inventory Requests'}
];
const VIEW_SECTION={ dashboard:'dashboard', menu:'menu', recipes:'recipes', ingredients:'ingredients',
  categories:'categories', reports:'reports', alerts:'alerts', suppliers:'suppliers', variance:'variance', history:'history', inventory:'inventory' };
const ADMIN_VIEWS=['team','roles','audit'];
const isBuiltinRole=r=>['admin','editor','viewer'].includes(String(r||'').toLowerCase());
function roleDef(name){ return (state.roleDefs||[]).find(r=>(r.name||'').toLowerCase()===String(name||'').toLowerCase()); }
function allRoleNames(){ return ['admin','editor','viewer'].concat((state.roleDefs||[]).map(r=>r.name)); }
function permLevel(section){
  if(!rolesActive()) return 'edit';
  if(myRole==='admin'||myRole==='editor') return 'edit';
  if(myRole==='viewer') return 'view';
  const d=roleDef(myRole);
  return (d&&d.perms&&d.perms[section]) || 'none';
}
const canViewSection=s=>permLevel(s)!=='none';
const canEditSection=s=>permLevel(s)==='edit';
function canEdit(){
  const sec=VIEW_SECTION[currentView];
  if(sec) return canEditSection(sec);
  if(!rolesActive()||myRole==='admin'||myRole==='editor') return true;
  const d=roleDef(myRole); return !!(d&&d.perms&&Object.values(d.perms).includes('edit'));
}
function requireEdit(){ if(canEdit()) return true; toast('You have view-only access',true); return false; }
function myEmail(){ return (session&&session.user&&session.user.email||'').toLowerCase(); }
function rList(){ return fetch(restUrl('foodcost_roles')+'?select=email,role,updated&order=email.asc',{headers:cloudHeaders()}).then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }); }
function rUpsert(email,role){ return fetch(restUrl('foodcost_roles'),{method:'POST',headers:cloudHeaders({Prefer:'resolution=merge-duplicates,return=minimal'}),body:JSON.stringify({email:String(email).toLowerCase(),role,updated:new Date().toISOString()})}).then(chk); }
function rDelete(email){ return fetch(restUrl('foodcost_roles')+'?email=eq.'+encodeURIComponent(String(email).toLowerCase()),{method:'DELETE',headers:cloudHeaders({Prefer:'return=minimal'})}).then(chk); }
async function syncRoles(){
  if(!(cloudOn()&&cloud.cfg.requireLogin&&signedIn())){ myRole=null; cloud.rolesOk=true; applyRole(); return; }
  try{
    const rows=await rList(); cloud.rolesOk=true; rolesList=rows||[];
    const email=myEmail();
    const mine=rolesList.find(r=>(r.email||'').toLowerCase()===email);
    if(mine){ myRole=mine.role||'viewer'; }
    else if(rolesList.length===0){ myRole='admin'; try{ await rUpsert(email,'admin'); rolesList.push({email,role:'admin'}); }catch(e){} }  // first user bootstraps as admin
    else { myRole='none'; }   // unknown teammate: no access until an admin gives them a role
  }catch(e){ cloud.rolesOk=false; myRole='viewer'; }
  applyRole();
}
function applyRole(){
  document.body.classList.toggle('role-viewer', rolesActive()&&!canEdit());
  applyNavVisibility();
  updateCloudBtnVis(); reflectUser();
  // signed in but no role/section access → show the "no access" screen
  const noAccess = rolesActive() && !isAdmin() && !SECTIONS.some(s=>canViewSection(s.key));
  const na=$('#noAccessOverlay'); if(na) na.classList.toggle('open', noAccess);
  document.body.classList.toggle('locked-out', noAccess);
  if(noAccess) return;
  const sec=VIEW_SECTION[currentView];
  if(ADMIN_VIEWS.includes(currentView)&&!isAdmin()) setView('dashboard');
  else if(sec&&rolesActive()&&!canViewSection(sec)) setView('dashboard');
}
function applyNavVisibility(){
  $$('.nav-item[data-view]').forEach(b=>{
    const v=b.dataset.view, sec=VIEW_SECTION[v]; let show=true;
    if(ADMIN_VIEWS.includes(v)) show=isAdmin();
    else if(sec&&rolesActive()) show=canViewSection(sec);
    b.style.display = show?'flex':'none';
  });
}
function updateCloudBtnVis(){ const cb=$('#cloudBtn'); if(!cb) return;
  // Lockdown: once connected, cloud/DB settings are admin-only
  cb.style.display = (LOCKDOWN && cloudOn() && rolesActive() && !isAdmin()) ? 'none' : ''; }

/* ---- UI: status, user, login overlay ---- */
function setCloudStatus(s){ cloud.status=s; const b=$('#cloudBtn'),l=$('#cloudLabel'); if(!b) return;
  b.className='btn '+(s==='on'?'on':s==='err'?'err':s==='sync'?'sync':'');
  l.textContent = s==='on'?'Synced' : s==='sync'?'Syncing…' : s==='err'?'Sync error' : cloudOn()?'Connecting…':'Local only'; }
function reflectUser(){
  const fu=$('#footUser');
  if(signedIn()&&session.user){ const em=session.user.email||'Signed in';
    fu.style.display=''; $('#footAv').textContent=(em[0]||'?').toUpperCase();
    const badge = (rolesActive()&&myRole) ? ` <span class="role-badge ${myRole}">${esc(myRole)}</span>` : '';
    $('#footEmail').innerHTML=esc(em)+badge; }
  else fu.style.display='none';
}
// Invite-only: sign-in only, no self sign-up.
function showLogin(){ document.body.classList.add('locked-out'); $('#loginOverlay').classList.add('open');
  loginErr(''); setTimeout(()=>$('#lgEmail').focus(),50); }
function hideLogin(){ document.body.classList.remove('locked-out'); $('#loginOverlay').classList.remove('open'); }
function loginErr(m){ const e=$('#lgErr'); e.textContent=m||''; e.classList.toggle('show',!!m); }
function loginBusy(b){ $('#lgSubmit').disabled=b; $('#lgSubmit').style.opacity=b?.6:1; }
async function submitLogin(){
  const email=$('#lgEmail').value.trim(), pass=$('#lgPass').value;
  if(!email||!pass){ loginErr('Enter your email and password.'); return; }
  loginBusy(true); loginErr('');
  try{
    const j=await apiSignIn(email,pass);
    setSession(j); if(j.user) { session.user=j.user; localStorage.setItem(SESSION_KEY,JSON.stringify(session)); }
    hideLogin(); reflectUser(); toast('Signed in');
    await syncRoles();
    await cloudSyncInitial();
    logEvent('security','Signed in', myEmail()); if(canEdit()) save();
  }catch(e){ loginErr(friendly(e.message)); }
  finally{ loginBusy(false); }
}
$('#lgSubmit').addEventListener('click',submitLogin);
$('#lgPass').addEventListener('keydown',e=>{ if(e.key==='Enter') submitLogin(); });
$('#lgEmail').addEventListener('keydown',e=>{ if(e.key==='Enter') $('#lgPass').focus(); });
$('#lgForgot').addEventListener('click',async()=>{ const email=$('#lgEmail').value.trim();
  if(!email){ loginErr('Type your email above first, then tap Forgot password.'); return; }
  try{ await apiRecover(email); toast('Password reset email sent to '+email); }catch(e){ loginErr(friendly(e.message)); } });
function signOut(){ clearSession(); myRole=null; rolesList=[]; document.body.classList.remove('role-viewer');
  $('#noAccessOverlay').classList.remove('open'); reflectUser();
  if(cloudOn()&&cloud.cfg.requireLogin){ setCloudStatus('on'); showLogin(); }
  else setCloudStatus(cloudOn()?'on':'local'); toast('Signed out'); }
$('#footSignout').addEventListener('click',signOut);
$('#naSignout').addEventListener('click',signOut);

/* ---- Cloud config modal ---- */
const SETUP_SQL =
`-- JR,S Cost — secure schema (roles enforced by the database)

-- who can do what: admin / editor / viewer
create table if not exists foodcost_roles (
  email   text primary key,
  role    text not null default 'viewer',
  updated timestamptz default now()
);
alter table foodcost_roles enable row level security;

-- the app data (one shared document)
create table if not exists foodcost (
  id   text primary key,
  data jsonb,
  ts   timestamptz default now()
);
alter table foodcost enable row level security;

-- helpers (run as owner so they can read roles safely)
create or replace function fc_role() returns text
  language sql stable security definer set search_path = public as $$
  select coalesce((select role from foodcost_roles
                   where lower(email) = lower(auth.jwt() ->> 'email')), 'none') $$;
create or replace function fc_role_count() returns int
  language sql stable security definer set search_path = public as $$
  select count(*)::int from foodcost_roles $$;

-- roles: everyone signed in can read; only an admin can change them
-- (bootstrap: while the table is empty the first user may add themselves)
drop policy if exists fcr_read  on foodcost_roles;
drop policy if exists fcr_write on foodcost_roles;
create policy fcr_read  on foodcost_roles for select to authenticated using (true);
create policy fcr_write on foodcost_roles for all to authenticated
  using ( fc_role() = 'admin' or fc_role_count() = 0 )
  with check ( fc_role() = 'admin' or fc_role_count() = 0 );

-- data: only users who have a role can read; anyone except 'viewer' can write
drop policy if exists fc_read  on foodcost;
drop policy if exists fc_write on foodcost;
create policy fc_read  on foodcost for select to authenticated using ( fc_role() <> 'none' );
create policy fc_write on foodcost for all to authenticated
  using ( fc_role() not in ('viewer','none') )
  with check ( fc_role() not in ('viewer','none') );`;
function openCloud(){
  if(LOCKDOWN && cloudOn() && rolesActive() && !isAdmin()){ toast('Only an admin can change database settings',true); return; }
  const on=cloudOn();
  const link = on ? connectionLink() : '';
  openModal(`
    <div class="modal-head"><h3>Cloud database</h3><button class="mini-btn" onclick="closeModal()">✕</button></div>
    <div class="modal-body">
      ${on?`<div class="value-preview" style="margin-bottom:16px">Connected to <b>${esc(cloud.cfg.url)}</b>${signedIn()&&session.user?` · signed in as <b>${esc(session.user.email||'')}</b>`:''} · Status: <b>${cloud.status==='on'?'Synced':cloud.status==='err'?'Error':cloud.status}</b></div>`:''}
      <div class="form-grid">
        <div class="field full"><label>Supabase Project URL</label><input id="cbUrl" placeholder="https://xxxx.supabase.co" value="${on?esc(cloud.cfg.url):''}"></div>
        <div class="field full"><label>anon public API key</label><input id="cbKey" placeholder="eyJhbGci…" value="${on?esc(cloud.cfg.key):''}"></div>
        <label class="field full" style="flex-direction:row;align-items:center;gap:9px"><input type="checkbox" id="cbReq" ${(!on||cloud.cfg.requireLogin)?'checked':''} style="width:auto"> <span>Require login (email &amp; password)</span></label>
      </div>
      <div style="display:flex;gap:10px;margin-top:8px;flex-wrap:wrap">
        <button class="btn primary" onclick="connectCloud()">${IC.check} ${on?'Update connection':'Connect'}</button>
        ${on?`<button class="btn" onclick="copyLink()">Copy connection link</button>`:''}
        ${on?`<button class="btn del" onclick="disconnectCloud()">Disconnect</button>`:''}
      </div>
      <div class="form-sec" style="cursor:pointer" onclick="document.getElementById('setupHelp').style.display = document.getElementById('setupHelp').style.display==='none'?'block':'none'"><span>First-time setup (one time)</span><span style="color:var(--accent)">show / hide</span></div>
      <div id="setupHelp" style="display:${on?'none':'block'}">
        <ol class="setup-steps">
          <li>Use <b>any</b> Supabase project — a new free one, <b>or reuse your inventory project</b>. The SQL below only <b>adds</b> its own tables (<code>foodcost</code>, <code>foodcost_roles</code>); it never touches your inventory data.</li>
          <li>Turn on <b>Email</b> login: <b>Authentication → Providers → Email</b>. To use the in-app <b>Add user</b> button, turn <b>ON</b> “Allow new users to sign up” and turn <b>OFF</b> “Confirm email”. (It stays private — people see nothing until you give them a role.)</li>
          <li>Open the <b>SQL Editor</b>, paste the code below and press <b>Run</b> — this makes the tables and the security rules (admin / editor / viewer).</li>
          <li>Open <b>Project Settings → API</b>, copy the <b>Project URL</b> and the <b>anon public</b> key into the boxes above, then press Connect. (Reusing inventory? Use the <b>same</b> URL + key.)</li>
          <li>Add your own login in <b>Authentication → Users → Add user</b> (or your inventory login works). The <b>first person to sign in here becomes the food-cost admin</b>.</li>
          <li>As admin, open <b>Team → Add user</b> to create logins for your staff and set each one to admin, editor or viewer.</li>
        </ol>
        <div class="code-block" id="sqlBox">${esc(SETUP_SQL)}</div>
        <div style="margin-top:8px"><button class="btn" onclick="copySQL()">Copy SQL</button></div>
      </div>
    </div>`);
}
window.connectCloud=()=>{
  const url=$('#cbUrl').value.trim().replace(/\/+$/,''), key=$('#cbKey').value.trim(), req=$('#cbReq').checked;
  if(!/^https?:\/\/.+/i.test(url)){ toast('Enter your Supabase Project URL (https://xxxx.supabase.co)',true); return; }
  if(!key){ toast('Paste your anon public API key',true); return; }
  cloud.cfg={ url, key, requireLogin:req }; localStorage.setItem(CFG_KEY,JSON.stringify(cloud.cfg));
  closeModal();
  if(req&&!signedIn()){ setCloudStatus('on'); showLogin('signin'); }
  else cloudSyncInitial();
  toast('Cloud connected');
};
window.disconnectCloud=()=>{ if(!confirm('Disconnect from the cloud database? Your data stays saved in this browser.')) return;
  localStorage.removeItem(CFG_KEY); cloud.cfg=null; clearSession(); reflectUser(); hideLogin(); setCloudStatus('local'); closeModal(); toast('Disconnected'); };
function connectionLink(){ if(!cloudOn()) return '';
  const p={url:cloud.cfg.url,key:cloud.cfg.key,requireLogin:!!cloud.cfg.requireLogin};
  return location.origin+location.pathname+'#cfg='+b64urlEncode(JSON.stringify(p)); }
window.copyLink=()=>{ const l=connectionLink(); navigator.clipboard.writeText(l).then(()=>toast('Connection link copied'),()=>toast(l)); };
window.copySQL=()=>{ navigator.clipboard.writeText(SETUP_SQL).then(()=>toast('SQL copied'),()=>toast('Select and copy the SQL')); };
$('#cloudBtn').addEventListener('click',openCloud);

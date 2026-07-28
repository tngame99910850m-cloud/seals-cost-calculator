/* ---------- Team (admin only) ---------- */
function renderTeam(){
  const el=$('#view-team');
  if(!isAdmin()){ el.innerHTML=`<div class="table-card"><div class="empty"><h3>Admins only</h3><p>Only an admin can manage the team.</p></div></div>`; return; }
  const ROLE_HELP={ admin:'Full access + manage team & database', editor:'Can view and edit everything', viewer:'Can view only — no changes' };
  const roleOpt=sel=>allRoleNames().map(rn=>`<option value="${esc(rn)}" ${String(sel).toLowerCase()===rn.toLowerCase()?'selected':''}>${esc(rn.charAt(0).toUpperCase()+rn.slice(1))}</option>`).join('');
  const rows=[...rolesList].sort((a,b)=>(a.email||'').localeCompare(b.email||''));
  el.innerHTML=`
    <div class="toolbar"><div class="grow"></div>
      <button class="btn primary" onclick="openAddUser()">${IC.plus} Add user</button>
      ${rows.length?`<button class="btn" onclick="exportTeam()">${IC_DL} Export CSV</button>`:''}</div>
    <div class="banner info">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
      <div><b>Add user</b> creates a login and gives them a role in one step. Or use the form below to set a role for someone who already has a login. People can't see anything until you give them a role.</div>
    </div>
    <div class="card" style="margin-bottom:18px">
      <div class="card-title" style="margin-bottom:12px">Set a role (existing login)</div>
      <div class="toolbar" style="margin-bottom:0">
        <input id="tmEmail" placeholder="teammate@email.com" style="flex:1;min-width:180px;padding:9px 11px;border-radius:9px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text-1)">
        <select id="tmRole" class="team-role-select">${roleOpt('viewer')}</select>
        <button class="btn primary" onclick="teamAdd()">${IC.check} Save member</button>
      </div>
    </div>
    <div class="table-card">
      <div class="section-head" style="margin:14px 16px 4px"><h2>Members</h2><span class="count">${rows.length}</span></div>
      ${rows.map(r=>{
        const me=(r.email||'').toLowerCase()===myEmail();
        return `<div class="team-row">
          <span class="av">${esc((r.email||'?')[0].toUpperCase())}</span>
          <div class="who"><div class="em">${esc(r.email)}${me?' <span class="cell-sub">(you)</span>':''}</div>
            <div class="me">${esc(ROLE_HELP[r.role]||'Custom role')}</div></div>
          <select class="team-role-select" ${me?'disabled':''} onchange="teamSetRole('${esc(r.email)}',this.value)">${roleOpt(r.role)}</select>
          <button class="mini-btn" title="Send password reset email" onclick="teamReset('${esc(r.email)}')">${IC_KEY}</button>
          <button class="mini-btn" title="Resend invite email" onclick="teamResend('${esc(r.email)}')">${IC_MAIL}</button>
          ${me?'':`<button class="mini-btn del" title="Remove" onclick="teamRemove('${esc(r.email)}')">${IC.del}</button>`}
        </div>`;
      }).join('')||'<div class="empty" style="padding:30px"><p>No members yet.</p></div>'}
    </div>`;
}
window.exportTeam=()=>exportCSV('food-cost-team.csv',['Email','Role'],[...rolesList].sort((a,b)=>(a.email||'').localeCompare(b.email||'')).map(r=>[r.email,r.role]));
function genPass(){ const c='abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s=''; for(let i=0;i<10;i++) s+=c[Math.floor(Math.random()*c.length)]; return s; }
window.openAddUser=()=>{
  if(!isAdmin()){ toast('Admins only',true); return; }
  const roleOpt=allRoleNames().map(rn=>`<option value="${esc(rn)}" ${rn==='viewer'?'selected':''}>${esc(rn.charAt(0).toUpperCase()+rn.slice(1))}</option>`).join('');
  openModal(`
    <div class="modal-head"><h3>Add user</h3><button class="mini-btn" onclick="closeModal()">✕</button></div>
    <div class="modal-body"><div class="form-grid">
      <div class="field full"><label>Email <span class="req">*</span></label><input id="auEmail" type="email" placeholder="name@email.com" autocomplete="off"></div>
      <div class="field"><label>Temporary password <span class="req">*</span></label><input id="auPass" value="${genPass()}"></div>
      <div class="field"><label>Role</label><select id="auRole">${roleOpt}</select></div>
      <div class="value-preview">If this email is <b>new</b>, it creates the login (share the email + password). If it <b>already has a login</b> (e.g. from your inventory app), it just gives them the role — the password box is ignored. Access stays private: people see nothing until they have a role.</div>
    </div></div>
    <div class="modal-foot"><div class="spacer"></div>
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn primary" id="auBtn" onclick="createUser()">${IC.check} Create user</button></div>`);
  setTimeout(()=>$('#auEmail').focus(),50);
};
window.createUser=async()=>{
  const email=$('#auEmail').value.trim().toLowerCase(), pass=$('#auPass').value, role=$('#auRole').value;
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ toast('Enter a valid email',true); return; }
  if((pass||'').length<6){ toast('Password must be at least 6 characters',true); return; }
  const btn=$('#auBtn'); if(btn){ btn.disabled=true; btn.style.opacity=.6; }
  try{
    let existed=false;
    try{ await apiSignUp(email,pass); }         // try to create the Supabase login
    catch(e){ if(/already registered|already exists|user_repeated/i.test(e.message||'')) existed=true; else throw e; }
    await rUpsert(email, role);                  // assign the food-cost role either way
    const ex=rolesList.find(r=>(r.email||'').toLowerCase()===email); if(ex) ex.role=role; else rolesList.push({email,role});
    logEvent('security', existed?'Assigned role (existing login)':'Added user', email+' ('+role+')'); save();
    closeModal(); renderTeam();
    toast(existed ? email+' already had a login — role set to '+role
                  : 'User created — share the login with '+email);
  }catch(e){ toast(friendly(e.message),true); if(btn){ btn.disabled=false; btn.style.opacity=1; } }
};
window.teamAdd=async()=>{
  const email=$('#tmEmail').value.trim().toLowerCase(), role=$('#tmRole').value;
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ toast('Enter a valid email',true); return; }
  try{ await rUpsert(email,role); const ex=rolesList.find(r=>(r.email||'').toLowerCase()===email); if(ex) ex.role=role; else rolesList.push({email,role}); logEvent('security','Set member role',email+' → '+role); save(); toast('Saved '+email); renderTeam(); }
  catch(e){ toast('Could not save — '+(e.message||''),true); }
};
window.teamSetRole=async(email,role)=>{
  try{ await rUpsert(email,role); const ex=rolesList.find(r=>(r.email||'').toLowerCase()===String(email).toLowerCase()); if(ex) ex.role=role; logEvent('security','Changed member role',email+' → '+role); save(); toast('Updated '+email); }
  catch(e){ toast('Could not update — '+(e.message||''),true); renderTeam(); }
};
window.teamRemove=async(email)=>{
  if(!confirm('Remove '+email+"? They'll lose access on next sign-in.")) return;
  try{ await rDelete(email); rolesList=rolesList.filter(r=>(r.email||'').toLowerCase()!==String(email).toLowerCase()); logEvent('security','Removed member',email); save(); toast('Removed '+email); renderTeam(); }
  catch(e){ toast('Could not remove — '+(e.message||''),true); }
};
window.teamReset=async(email)=>{
  if(!confirm('Send a password-reset email to '+email+'?\n\nThey get a link to set a new password.')) return;
  try{ await apiRecover(email); logEvent('security','Sent password reset',email); save(); toast('Password-reset email sent to '+email); }
  catch(e){ toast('Could not send — '+friendly(e.message),true); }
};
window.teamResend=async(email)=>{
  if(!confirm('Resend the invite / confirmation email to '+email+'?')) return;
  try{ await apiResend(email); logEvent('security','Resent invite',email); save(); toast('Invite email resent to '+email); }
  catch(e){ toast('Could not resend — '+friendly(e.message),true); }
};

renderers.team = renderTeam;

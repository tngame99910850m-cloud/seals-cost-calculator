/* ---------- Roles & Permissions (admin) ---------- */
function renderRoles(){
  const el=$('#view-roles');
  if(!isAdmin()){ el.innerHTML=`<div class="table-card"><div class="empty"><h3>Admins only</h3><p>Only an admin can manage roles.</p></div></div>`; return; }
  const custom=state.roleDefs||[];
  const fixed=[
    {name:'admin',note:'Full access + manage team, roles and database'},
    {name:'editor',note:'View and edit everything'},
    {name:'viewer',note:'View everything, change nothing'}
  ];
  const permCard=(def)=>{
    const rows=SECTIONS.map(s=>{
      const lvl=(def.perms&&def.perms[s.key])||'none';
      return `<div class="perm-row"><span class="perm-label">${esc(s.label)}</span>
        <select class="team-role-select" onchange="setRolePerm('${esc(def.name)}','${s.key}',this.value)">
          <option value="none" ${lvl==='none'?'selected':''}>No access</option>
          <option value="view" ${lvl==='view'?'selected':''}>View</option>
          <option value="edit" ${lvl==='edit'?'selected':''}>View &amp; edit</option>
        </select></div>`;
    }).join('');
    return `<div class="card" style="margin-bottom:16px"><div class="card-head">
      <div><div class="card-title">${esc(def.name)} <span class="role-badge ${isBuiltinRole(def.name)?def.name:'editor'}">custom</span></div>
      <div class="card-sub">Applies to anyone assigned this role in Team</div></div>
      <button class="mini-btn del" title="Delete role" onclick="delRole('${esc(def.name)}')">${IC.del}</button></div>${rows}</div>`;
  };
  el.innerHTML=`
    <div class="banner info"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
      <div>Built-in roles can't be changed. Create a <b>custom role</b> to give someone access to only certain sections, then assign it on the <b>Team</b> page.</div></div>
    <div class="card" style="margin-bottom:18px"><div class="card-title" style="margin-bottom:6px">Built-in roles</div>
      ${fixed.map(f=>`<div class="perm-row"><span><span class="role-badge ${f.name}">${f.name}</span></span><span class="perm-label" style="text-align:right;color:var(--muted)">${f.note}</span></div>`).join('')}</div>
    <div class="card" style="margin-bottom:18px"><div class="card-title" style="margin-bottom:12px">Create a custom role</div>
      <div class="toolbar" style="margin-bottom:0">
        <input id="roleName" placeholder="e.g. Chef, Manager" style="flex:1;min-width:160px;padding:9px 11px;border-radius:9px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text-1)">
        <button class="btn primary" onclick="addRole()">${IC.plus} Create role</button></div></div>
    ${custom.length?`<div class="section-head"><h2>Custom roles</h2><span class="count">${custom.length}</span></div>${custom.map(permCard).join('')}`:''}`;
}
window.addRole=()=>{ if(!requireEdit()) return; const name=safeRoleName($('#roleName').value);
  if(!name){ toast('Enter a role name (letters, numbers, spaces)',true); return; }
  if(!state.roleDefs) state.roleDefs=[];
  if(allRoleNames().some(r=>r.toLowerCase()===name.toLowerCase())){ toast('That role already exists',true); return; }
  const perms={}; SECTIONS.forEach(s=>perms[s.key]='view');
  state.roleDefs.push({name,perms}); logEvent('security','Created role',name); save(); renderRoles(); toast('Role “'+name+'” created');
};
window.setRolePerm=(name,section,level)=>{ if(!requireEdit()) return; const d=roleDef(name); if(!d) return;
  d.perms=d.perms||{}; d.perms[section]=level; logEvent('security','Changed role permission',name+': '+section+' → '+level); save(); };
window.delRole=(name)=>{ if(!requireEdit()) return; if(!confirm('Delete the “'+name+'” role?')) return;
  state.roleDefs=state.roleDefs.filter(r=>r.name!==name); logEvent('security','Deleted role',name); save(); renderRoles(); toast('Role deleted'); };

renderers.roles = renderRoles;

/* ---------- History & Audit (from the activity log) ---------- */
function logTable(list, empty){
  if(!list.length) return `<div class="table-card"><div class="empty"><h3>Nothing yet</h3><p>${esc(empty)}</p></div></div>`;
  return `<div class="table-card"><div class="table-scroll"><table>
    <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead>
    <tbody>${list.map(e=>`<tr><td class="cell-sub">${esc(fmtTime(e.ts))}</td><td>${esc(e.user)}</td><td class="cell-name">${esc(e.action)}</td><td class="cell-sub">${esc(e.detail)}</td></tr>`).join('')}</tbody>
  </table></div><div class="table-foot"><span>${list.length} entr${list.length===1?'y':'ies'}</span></div></div>`;
}
function renderHistory(){
  const el=$('#view-history'); const list=(state.log||[]).filter(e=>e.cat==='data');
  el.innerHTML=`<div class="toolbar"><div class="grow"></div>${list.length?`<button class="btn primary" onclick="exportLog('data')">${IC_DL} Export CSV</button>`:''}</div>`+logTable(list,'Changes to menu items, recipes, ingredients and settings will appear here.');
}
function renderAudit(){
  const el=$('#view-audit');
  if(!isAdmin()){ el.innerHTML=`<div class="table-card"><div class="empty"><h3>Admins only</h3><p>Only an admin can view the audit trail.</p></div></div>`; return; }
  const list=state.log||[];
  el.innerHTML=`<div class="toolbar"><div class="section-head" style="margin:0"><h2>Activity</h2><span class="count">${list.length}</span></div><div class="grow"></div>${list.length?`<button class="btn primary" onclick="exportLog('all')">${IC_DL} Export CSV</button>`:''}</div>`+logTable(list,'Sign-ins, role changes and edits will appear here.');
}
window.exportLog=(which)=>{ const list=(state.log||[]).filter(e=>which==='all'||e.cat===which);
  exportCSV('food-cost-'+(which==='all'?'audit':'history')+'.csv',['When','Who','Category','Action','Detail'],list.map(e=>[fmtTime(e.ts),e.user,e.cat,e.action,e.detail])); };

renderers.history = renderHistory;
renderers.audit = renderAudit;

/* ---------- Inventory Requests (Stock In / Request Out, dual approval) ---------- */
let invFilter = { status:'all', type:'all' };
let invLines = [];

const INV_TYPE_META   = { in:{ label:'Stock In' },  out:{ label:'Request Out' } };
const INV_STATUS_META = {
  pending:   { label:'Pending',    pill:'st-watch' },
  review:    { label:'In Review',  pill:'st-info' },
  completed: { label:'Completed',  pill:'st-good' },
  rejected:  { label:'Rejected',   pill:'st-high' }
};
const IC_CLOCK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
const IC_XCIRC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="14.5" y1="9.5" x2="9.5" y2="14.5"/><line x1="9.5" y1="9.5" x2="14.5" y2="14.5"/></svg>';
const IC_CLIP='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2h6a1 1 0 0 1 1 1v2H8V3a1 1 0 0 1 1-1z"/><rect x="5" y="4" width="14" height="18" rx="2"/><line x1="9" y1="11" x2="15" y2="11"/><line x1="9" y1="15" x2="15" y2="15"/></svg>';
const IC_UP='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>';
const IC_DOWN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>';

const APPROVALS_NEEDED = 2; // stage 1 = warehouse (any editor), stage 2 = admin

function invSummary(req){ return INV_TYPE_META[req.type].label + ' · ' + (req.items||[]).length + ' item(s)'; }

function renderInventory(){
  const el=$('#view-inventory');
  const all = state.invRequests||[];
  const ed = canEdit();
  const counts = {
    total: all.length,
    in: all.filter(r=>r.type==='in').length,
    out: all.filter(r=>r.type==='out').length,
    pending: all.filter(r=>r.status==='pending').length,
    review: all.filter(r=>r.status==='review').length,
    completed: all.filter(r=>r.status==='completed').length,
    rejected: all.filter(r=>r.status==='rejected').length
  };
  const tiles = [
    { lbl:'Total Requests', val:counts.total, ic:'ic-amber', icon:IC_CLIP, foot:`${counts.in} in · ${counts.out} out` },
    { lbl:'Pending Approval', val:counts.pending+counts.review, ic:'ic-amber', icon:IC_CLOCK, foot:`${counts.pending} new · ${counts.review} in review` },
    { lbl:'Completed', val:counts.completed, ic:'ic-green', icon:IC.check, foot:'Fully approved' },
    { lbl:'Rejected', val:counts.rejected, ic:'ic-red', icon:IC_XCIRC, foot:'Declined requests' }
  ];
  const tilesHtml = tiles.map(k=>`<div class="kpi"><div class="k-top"><span class="k-label">${k.lbl}</span>
    <span class="k-icon ${k.ic}">${k.icon}</span></div>
    <div class="k-value">${k.val}</div>
    <div class="k-foot">${k.foot}</div></div>`).join('');

  const statusTabs = [['all','All'],['pending','Pending'],['review','In Review'],['completed','Completed'],['rejected','Rejected']];
  const tabsHtml = statusTabs.map(([k,label])=>
    `<button class="seg-btn ${invFilter.status===k?'active':''}" onclick="invSetFilter('status','${k}')">${label}</button>`).join('');
  const typeOpts = [['all','All Types'],['in','Stock In'],['out','Request Out']];
  const typeSelect = `<select onchange="invSetFilter('type',this.value)">
    ${typeOpts.map(([k,label])=>`<option value="${k}" ${invFilter.type===k?'selected':''}>${label}</option>`).join('')}
  </select>`;

  let rows = all.filter(r => (invFilter.status==='all'||r.status===invFilter.status) && (invFilter.type==='all'||r.type===invFilter.type));
  rows = rows.slice().sort((a,b)=>b.createdAt-a.createdAt);

  const newBtns = `<button class="btn" onclick="openInvRequest('in')">${IC_UP} New Stock In</button>
    <button class="btn primary" onclick="openInvRequest('out')">${IC_DOWN} New Request Out</button>`;

  const listHtml = rows.length ? `<div class="table-card">${rows.map(r=>invRowHtml(r,ed)).join('')}</div>`
    : `<div class="table-card"><div class="empty">${IC_CLIP.replace('1.6','1.4')}
        <h3>No requests yet</h3>
        <p>Create a <b>Stock In</b> receipt for goods received, or a <b>Request Out</b> for inventory you need from the store. Every request requires two approvals before it is processed.</p>
        <div>${ed?newBtns:''}</div>
      </div></div>`;

  el.innerHTML = `
    <div class="kpi-grid" style="grid-template-columns:repeat(4,1fr)">${tilesHtml}</div>
    <div class="toolbar">
      <div class="seg">${tabsHtml}</div>
      <div class="grow"></div>
      ${typeSelect}
      ${ed?newBtns:''}
    </div>
    ${listHtml}`;
}

function invRowHtml(r, ed){
  const sm = INV_STATUS_META[r.status];
  const tm = INV_TYPE_META[r.type];
  const itemsSummary = (r.items||[]).map(x=>`${x.qty}${x.unit?' '+x.unit:''} ${x.ingredient}`).join(', ') || '—';
  const totalCost = (r.items||[]).reduce((a,x)=>a+(x.cost||0)*(x.qty||0),0);
  const totalPrice = (r.items||[]).reduce((a,x)=>a+(x.price||0)*(x.qty||0),0);
  const who = [r.requestorName, r.requestorTitle].filter(Boolean).join(' — ');
  const whereAt = [r.department, r.location].filter(Boolean).join(' · ');
  const canAct = ed && (r.status==='pending'||r.status==='review');
  const secondStageLocked = r.status==='review' && rolesActive() && !isAdmin();
  return `<div class="inv-row">
    <div class="inv-row-top">
      <span class="pill ${r.type==='in'?'st-good':'st-watch'}"><span class="dot"></span>${tm.label}</span>
      <span class="pill ${sm.pill}"><span class="dot"></span>${sm.label}</span>
      <span class="inv-id">#${r.id.slice(-5).toUpperCase()}</span>
      <div class="grow"></div>
      <span class="cell-sub">${new Date(r.createdAt).toLocaleDateString()} · ${esc(r.createdBy||'local')}</span>
    </div>
    <div class="inv-row-body">
      ${who?`<div class="inv-items">${esc(who)}</div>`:''}
      ${whereAt?`<div class="cell-sub" style="margin-top:2px">${esc(whereAt)}</div>`:''}
      <div class="inv-items" style="margin-top:6px" title="${esc(itemsSummary)}">${esc(itemsSummary)}</div>
      ${r.note?`<div class="cell-sub" style="margin-top:3px">${esc(r.note)}</div>`:''}
      <div class="cell-sub" style="margin-top:6px">Cost <b style="color:var(--text-1)">${money(totalCost)}</b> · Price <b style="color:var(--text-1)">${money(totalPrice)}</b> · Approvals ${r.approvals.length}/${APPROVALS_NEEDED}${r.status==='rejected'&&r.rejectedBy?` · Rejected by ${esc(r.rejectedBy)}`:''}</div>
    </div>
    ${canAct?`<div class="inv-row-actions">
      <button class="btn" onclick="invReject('${r.id}')">${IC_XCIRC} Reject</button>
      <button class="btn primary" onclick="invApprove('${r.id}')" ${secondStageLocked?'disabled title="The final approval needs an admin"':''}>${IC.check} Approve</button>
    </div>`:''}
  </div>`;
}

window.invSetFilter = (k,v) => { invFilter[k]=v; renderInventory(); };

window.invApprove = (id) => {
  if(!requireEdit()) return;
  const req=(state.invRequests||[]).find(r=>r.id===id); if(!req) return;
  if(req.status==='review' && rolesActive() && !isAdmin()){ toast('The final approval needs an admin', true); return; }
  const email = myEmail() || 'local';
  if(req.approvals.some(a=>a.by===email)){ toast('You already approved this request', true); return; }
  req.approvals.push({ by:email, at:Date.now() });
  if(req.approvals.length>=APPROVALS_NEEDED){ req.status='completed'; logEvent('data','Completed inventory request', invSummary(req)); }
  else { req.status='review'; logEvent('data','Approved inventory request (1/'+APPROVALS_NEEDED+')', invSummary(req)); }
  save(); renderInventory();
  toast(req.status==='completed' ? 'Request fully approved' : 'Approved — needs one more approval');
};
window.invReject = (id) => {
  if(!requireEdit()) return;
  const req=(state.invRequests||[]).find(r=>r.id===id); if(!req) return;
  req.status='rejected'; req.rejectedBy=myEmail()||'local'; req.rejectedAt=Date.now();
  logEvent('data','Rejected inventory request', invSummary(req));
  save(); renderInventory(); toast('Request rejected');
};

/* ---------- New request modal ---------- */
function openInvRequest(type){
  if(!requireEdit()) return;
  invLines = [{ingredient:'',qty:1,unit:'',price:0}];
  openModal(`
    <div class="modal-head"><h3>New ${INV_TYPE_META[type].label}</h3><button class="mini-btn" onclick="closeModal()">✕</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="field"><label>Requestor name</label><input id="invName" placeholder="e.g. Sara Ahmed"></div>
        <div class="field"><label>Title</label><input id="invTitle" placeholder="e.g. Shift Supervisor"></div>
        <div class="field"><label>Department</label><input id="invDept" placeholder="e.g. Kitchen"></div>
        <div class="field"><label>Location <span style="color:var(--muted);font-weight:400">(going to)</span></label><input id="invLoc" placeholder="e.g. Branch 2 — Al Sadd"></div>
        <div class="field full"><label>Note <span style="color:var(--muted);font-weight:400">(optional)</span></label><input id="invNote" placeholder="e.g. Weekly delivery from Metro Foods"></div>
      </div>
      <div class="form-sec"><span>Items</span><button class="btn" style="padding:6px 11px" onclick="invAddLine()">${IC.plus} Add ingredient</button></div>
      <div class="inv-line-head"><span>Ingredient</span><span>Qty</span><span>Unit</span><span style="text-align:right">Price</span><span style="text-align:right">Cost</span><span style="text-align:right">Total</span><span></span></div>
      <div id="invLineWrap"></div>
      <div class="inv-totals" id="invPreview"></div>
    </div>
    <div class="modal-foot">
      <div class="spacer"></div>
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn primary" onclick="saveInvRequest('${type}')">${IC.check} Submit request</button>
    </div>`);
  renderInvLines();
}
function renderInvLines(){
  const wrap=$('#invLineWrap');
  wrap.innerHTML = invLines.map((l,idx)=>{
    const ing=ingByName(l.ingredient);
    const cost=(ing?unitCost(ing):0)*(+l.qty||0);
    const priceTotal=(+l.price||0)*(+l.qty||0);
    return `<div class="inv-line">
      <select onchange="invSetLine(${idx},'ingredient',this.value)">${ingOptions(l.ingredient)}</select>
      <input type="number" step="0.1" min="0" value="${l.qty}" onchange="invSetLine(${idx},'qty',this.value)" oninput="invSetLine(${idx},'qty',this.value,true)">
      <input value="${esc(l.unit||(ing?ing.unit:''))}" onchange="invSetLine(${idx},'unit',this.value)" placeholder="unit">
      <input class="lp-in" type="number" step="0.01" min="0" value="${l.price||0}" onchange="invSetLine(${idx},'price',this.value)" oninput="invSetLine(${idx},'price',this.value,true)">
      <span class="lc">${cost.toFixed(2)}</span>
      <span class="lp">${priceTotal.toFixed(2)}</span>
      <button class="mini-btn del" onclick="invRmLine(${idx})">${IC.del}</button>
    </div>`;
  }).join('') || '<div class="cell-sub" style="padding:6px 2px">No items yet — add one above.</div>';
  invRecalcModal();
}
window.invAddLine = () => { invLines.push({ingredient:'',qty:1,unit:'',price:0}); renderInvLines(); };
window.invRmLine  = i  => { invLines.splice(i,1); renderInvLines(); };
window.invSetLine = (i,k,v,quiet) => {
  invLines[i][k] = (k==='qty'||k==='price') ? (+v||0) : v;
  if(k==='ingredient'){ const ing=ingByName(v); if(ing && !invLines[i].unit) invLines[i].unit=ing.unit; }
  if(quiet) invRecalcModal(); else renderInvLines();
};
function invRecalcModal(){
  let totalCost=0, totalPrice=0, n=0;
  invLines.forEach(l=>{ if(!l.ingredient) return; n++;
    const ing=ingByName(l.ingredient);
    totalCost += (ing?unitCost(ing):0)*(+l.qty||0);
    totalPrice += (+l.price||0)*(+l.qty||0);
  });
  const p=$('#invPreview'); if(!p) return;
  p.innerHTML = `<span>Total cost <b>${money(totalCost)}</b></span><span>Total price <b>${money(totalPrice)}</b></span><span><b>${n}</b> item(s)</span>`;
  $$('#invLineWrap .inv-line').forEach((row,idx)=>{
    const l=invLines[idx]; if(!l) return;
    const ing=ingByName(l.ingredient);
    row.querySelector('.lc').textContent = ((ing?unitCost(ing):0)*(+l.qty||0)).toFixed(2);
    row.querySelector('.lp').textContent = ((+l.price||0)*(+l.qty||0)).toFixed(2);
  });
}
window.saveInvRequest = (type) => {
  if(!requireEdit()) return;
  const items = invLines.filter(l=>l.ingredient).map(l=>{
    const ing=ingByName(l.ingredient);
    return { ingredient:l.ingredient, qty:+l.qty||0, unit:l.unit||'', price:+l.price||0, cost:ing?unitCost(ing):0 };
  });
  if(!items.length){ toast('Add at least one ingredient',true); return; }
  const req = {
    id:uid(), type, status:'pending', items,
    requestorName:($('#invName').value||'').trim().slice(0,80),
    requestorTitle:($('#invTitle').value||'').trim().slice(0,80),
    department:($('#invDept').value||'').trim().slice(0,80),
    location:($('#invLoc').value||'').trim().slice(0,120),
    note:($('#invNote').value||'').trim().slice(0,300),
    createdBy:myEmail()||'local', createdAt:Date.now(),
    approvals:[], rejectedBy:null, rejectedAt:null
  };
  if(!state.invRequests) state.invRequests=[];
  state.invRequests.unshift(req);
  logEvent('data','Created '+INV_TYPE_META[type].label+' request', invSummary(req));
  save(); closeModal(); rerender(); toast(INV_TYPE_META[type].label+' request submitted');
};
window.openInvRequest = openInvRequest;

renderers.inventory = renderInventory;

/* ---------- Alerts ---------- */
function computeAlerts(){
  const a=[]; const t=state.settings.target;
  state.items.forEach(it=>{ const m=itemMetrics(it);
    if(m.price<=0) a.push({sev:'warn',title:it.name+' has no selling price',desc:'Set a price to track food cost %'});
    else if(m.status==='high') a.push({sev:'crit',title:it.name+' food cost is too high',desc:pct(m.fc)+' — above the '+pct(t)+' target'});
    else if(m.status==='watch') a.push({sev:'warn',title:it.name+' is near the limit',desc:pct(m.fc)+' food cost'});
    (it.lines||[]).forEach(l=>{ if(l.ingredient&&!ingByName(l.ingredient)) a.push({sev:'warn',title:it.name+': unknown ingredient',desc:'“'+l.ingredient+'” is not in Ingredients — counted as 0'}); });
  });
  state.ingredients.forEach(i=>{ if(!(unitCost(i)>0)) a.push({sev:'warn',title:i.name+' has no unit cost',desc:'Set pack quantity and price'}); });
  // Phase 5: supplier price increase ≥ 5% vs the previous pack price
  state.ingredients.forEach(i=>{ const prev=+i.prevPackPrice, now=+i.packPrice;
    if(prev>0 && now>0 && now>=prev*1.05){ const pc=((now-prev)/prev*100);
      a.push({sev: pc>=15?'crit':'warn', title:i.name+' price up '+pc.toFixed(0)+'%', desc:'Pack price '+money(prev)+' → '+money(now)+' — review supplier / recipe cost'}); } });
  return a.sort((x,y)=>(x.sev==='crit'?0:1)-(y.sev==='crit'?0:1));
}
function alertCount(){ return computeAlerts().length; }
function renderAlerts(){
  const el=$('#view-alerts'); const list=computeAlerts();
  const ICW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
  el.innerHTML=`
    <div class="toolbar"><div class="section-head" style="margin:0"><h2>Alerts</h2><span class="count">${list.length}</span></div>
      <div class="grow"></div>${list.length?`<button class="btn primary" onclick="exportAlerts()">${IC_DL} Export CSV</button>`:''}</div>
    ${list.length? `<div class="alert-list">${list.map(a=>`
      <div class="alert ${a.sev==='crit'?'crit':'warn'}">
        <div class="a-ic">${ICW}</div>
        <div class="a-body"><div class="a-title">${esc(a.title)}</div><div class="a-desc">${esc(a.desc)}</div></div>
      </div>`).join('')}</div>`
    : `<div class="table-card"><div class="empty">${IC.check.replace('2.4','2')}<h3>All clear</h3><p>No items are over target and every ingredient has a cost.</p></div></div>`}`;
}
window.exportAlerts=()=>exportCSV('food-cost-alerts.csv',['Severity','Alert','Detail'],computeAlerts().map(a=>[a.sev==='crit'?'Critical':'Warning',a.title,a.desc]));

renderers.alerts = renderAlerts;

/* ---------- Recipes (inline edit + what-if sandbox) ---------- */
function renderRecipes(){
  const el=$('#view-recipes');
  if(!state.items.length){ el.innerHTML=emptyState('Recipes define what goes into each menu item. Import your workbook or add one.'); return; }
  const q=searchQ;
  const items=state.items.filter(it=>!q||it.name.toLowerCase().includes(q)||(it.lines||[]).some(l=>l.ingredient.toLowerCase().includes(q)));
  const editable = !!sandbox || canEdit();
  const t=state.settings.target, w=state.settings.watch;
  let bar='';
  if(sandbox){
    const priced=state.items.filter(it=>+it.sellingPrice>0);
    const baseSum=priced.reduce((a,it)=>a+(it.sellingPrice-itemCost(it)),0);
    const simSum =priced.reduce((a,it)=>a+(it.sellingPrice-sbItemCost(it)),0);
    const anyU=state.items.some(it=>+it.unitsSold>0);
    const baseW=priced.reduce((a,it)=>a+(it.sellingPrice-itemCost(it))*(+it.unitsSold||0),0);
    const simW =priced.reduce((a,it)=>a+(it.sellingPrice-sbItemCost(it))*(+it.unitsSold||0),0);
    const dc=v=>v>0.005?'delta-pos':v<-0.005?'delta-neg':'';
    const d=simSum-baseSum, dw=simW-baseW;
    bar=`<div class="sandbox-bar">
      <span style="font-weight:700">🧪 What-if sandbox</span>
      <span class="sb-metric">Menu margin: <b>${money(baseSum)}</b> → <b>${money(simSum)}</b> <span class="${dc(d)}">(${d>=0?'+':''}${money(d)})</span></span>
      ${anyU?`<span class="sb-metric">Weighted by sales: <b>${money(baseW)}</b> → <b>${money(simW)}</b> <span class="${dc(dw)}">(${dw>=0?'+':''}${money(dw)})</span></span>`:''}
      <div class="grow"></div>
      <button class="btn" onclick="resetSandbox()">Reset</button>
      <button class="btn primary" onclick="toggleSandbox()">Exit sandbox</button>
    </div>
    <div class="card-sub" style="margin:-6px 0 14px">Change any <b>quantity</b> or <b>unit cost</b> below to test a scenario — nothing is saved.</div>`;
  }
  const toolbar=`<div class="toolbar"><div class="grow"></div>
    ${sandbox?'':`<button class="btn" onclick="toggleSandbox()">🧪 What-if sandbox</button>`}
    <button class="btn" onclick="exportRecipes()">${IC_DL} Export CSV</button></div>`;
  const cards=items.map(it=>{
    const price=+it.sellingPrice||0, baseCost=itemCost(it), simCost=sbItemCost(it);
    const simFc=price>0?simCost/price:0, simMargin=price-simCost, baseMargin=price-baseCost;
    const lines=(it.lines||[]).map((l,idx)=>{
      const ing=ingByName(l.ingredient); const qv=sbQty(it.id,idx,l), rawc=sbRawCost(ing), lc=sbLineCost(it.id,idx,l);
      const qtyCell = editable ? `<input class="qtyin" type="number" step="0.1" min="0" value="${qv}" onchange="recQty('${it.id}',${idx},this.value)">` : `${(+qv).toLocaleString()}`;
      const costCell = (editable&&ing) ? `<input class="costin" type="number" step="0.001" min="0" value="${rawc.toFixed(4)}" onchange="recCost('${it.id}',${idx},this.value)">` : `${rawc.toFixed(4)}`;
      return `<tr><td class="cell-name">${esc(l.ingredient)}${ing?'':' <span class="cell-sub">(not in ingredients)</span>'}</td>
        <td><span class="cattag"><span class="cdot" style="background:${ing?catColor(ing.category):'var(--muted)'}"></span>${ing?esc(ing.category):'—'}</span></td>
        <td class="num">${qtyCell}</td><td>${esc(l.unit)}</td>
        <td class="num">${costCell}</td><td class="num">${lc.toFixed(3)}</td></tr>`;
    }).join('');
    const sc = simFc>(t+w)?'var(--critical)':simFc>t?'#a06f08':'var(--good-text)';
    const sub = sandbox
      ? `Sim food cost <b>${money(simCost)}</b> (${pct(simFc)}) · margin <b>${money(simMargin)}</b> <span class="${simMargin>=baseMargin?'delta-pos':'delta-neg'}">(base ${money(baseMargin)})</span>`
      : `Food cost ${money(baseCost)} · ${pct(price>0?baseCost/price:0)} of ${money(price)} · <span style="color:${sc};font-weight:700">${STATUS_LABEL[itemMetrics(it).status]}</span>`;
    return `<div class="card" style="margin-bottom:16px">
      <div class="card-head"><div><div class="card-title">${esc(it.name)}</div>
        <div class="card-sub">${sub}</div></div>
        ${sandbox?'':`<button class="btn needs-edit" onclick="editItem('${it.id}')">${IC.edit} Edit</button>`}</div>
      <div class="table-scroll"><table>
        <thead><tr><th>Ingredient</th><th>Category</th><th class="n">Qty</th><th>Unit</th><th class="n">Unit Cost</th><th class="n">Line Cost</th></tr></thead>
        <tbody>${lines||'<tr><td colspan="6" class="cell-sub" style="padding:16px">No ingredients yet — click Edit to build this recipe.</td></tr>'}</tbody>
      </table></div></div>`;
  }).join('') || `<div class="table-card"><div class="empty"><h3>No matches</h3><p>Nothing matches “${esc(q)}”.</p></div></div>`;
  el.innerHTML = toolbar + bar + cards;
}
window.toggleSandbox=()=>{ sandbox = sandbox ? null : {costs:{},qtys:{}}; renderRecipes(); };
window.resetSandbox=()=>{ if(sandbox){ sandbox={costs:{},qtys:{}}; renderRecipes(); toast('Sandbox reset'); } };
window.recQty=(itemId,idx,v)=>{ v=+v||0; const it=state.items.find(x=>x.id===itemId); if(!it||!it.lines[idx]) return;
  if(sandbox){ sandbox.qtys[itemId+'|'+idx]=v; renderRecipes(); return; }
  if(!requireEdit()){ renderRecipes(); return; }
  it.lines[idx].qty=v; logEvent('data','Edited recipe qty', it.name+' · '+it.lines[idx].ingredient); save(); renderRecipes(); };
window.recCost=(itemId,idx,v)=>{ v=+v||0; const it=state.items.find(x=>x.id===itemId); if(!it||!it.lines[idx]) return;
  const name=it.lines[idx].ingredient;
  if(sandbox){ sandbox.costs[name]=v; renderRecipes(); return; }
  if(!requireEdit()){ renderRecipes(); return; }
  const ing=ingByName(name); if(ing){ ing.unitCost=v; logEvent('data','Edited unit cost', name); save(); rerender(); } };

renderers.recipes = renderRecipes;

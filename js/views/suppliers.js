/* ---------- Suppliers (vendors) ---------- */
function supplierGroups(){
  const g={};
  state.ingredients.forEach(i=>{ const s=(i.supplier||'').trim()||'— Unassigned —';
    (g[s]=g[s]||[]).push(i); });
  return Object.entries(g).map(([name,ings])=>{
    const packValue=ings.reduce((a,i)=>a+(+i.packPrice||0),0);
    const rises=ings.filter(i=>+i.prevPackPrice>0 && +i.packPrice>=+i.prevPackPrice*1.05).length;
    return { name, ings, packValue, rises };
  }).sort((a,b)=>b.packValue-a.packValue);
}
function renderSuppliers(){
  const el=$('#view-suppliers');
  if(!state.ingredients.length){ el.innerHTML=emptyState('Suppliers group your ingredients. Add ingredients (with a supplier) or import your workbook.'); return; }
  const groups=supplierGroups();
  const assigned=state.ingredients.filter(i=>(i.supplier||'').trim()).length;
  el.innerHTML=`
    <div class="toolbar"><div class="grow"></div>
      <button class="btn needs-edit" onclick="$('#ingFileInput').click()">${IC.box} Import prices</button>
      <button class="btn" onclick="exportSuppliers()">${IC_DL} Export CSV</button></div>
    ${assigned<state.ingredients.length?`<div class="banner info"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg><div>${state.ingredients.length-assigned} ingredient(s) have no supplier yet — add one in Ingredients → edit.</div></div>`:''}
    ${groups.map(g=>`<div class="card" style="margin-bottom:16px">
      <div class="card-head"><div><div class="card-title">${esc(g.name)}</div>
        <div class="card-sub">${g.ings.length} ingredient${g.ings.length>1?'s':''} · pack value ${money(g.packValue)}${g.rises?` · <span class="delta-neg">${g.rises} price rise${g.rises>1?'s':''}</span>`:''}</div></div></div>
      <div class="table-scroll"><table>
        <thead><tr><th>Ingredient</th><th>Category</th><th class="n">Pack Price</th><th class="n">Unit Cost</th><th class="n">Change</th></tr></thead>
        <tbody>${g.ings.map(i=>{ const up=+i.prevPackPrice>0 && +i.packPrice>+i.prevPackPrice;
          const pctc=+i.prevPackPrice>0? ((+i.packPrice-+i.prevPackPrice)/+i.prevPackPrice*100):0;
          return `<tr><td class="cell-name">${esc(i.name)}</td>
            <td><span class="cattag"><span class="cdot" style="background:${catColor(i.category)}"></span>${esc(i.category||'—')}</span></td>
            <td class="num">${money(+i.packPrice||0)}</td><td class="num">${unitCost(i).toFixed(4)}</td>
            <td class="num ${up?'delta-neg':pctc<0?'delta-pos':''}">${i.prevPackPrice? (pctc>0?'+':'')+pctc.toFixed(0)+'%':'—'}</td></tr>`; }).join('')}</tbody>
      </table></div></div>`).join('')}`;
}
window.exportSuppliers=()=>{ const rows=[];
  supplierGroups().forEach(g=>g.ings.forEach(i=>rows.push([g.name,i.name,i.category||'',(+i.packPrice||0).toFixed(2),unitCost(i).toFixed(4),i.prevPackPrice||''])));
  exportCSV('suppliers.csv',['Supplier','Ingredient','Category','Pack Price','Unit Cost','Previous Price'],rows); };

renderers.suppliers = renderSuppliers;

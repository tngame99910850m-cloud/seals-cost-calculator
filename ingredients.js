/* ---------- Ingredients ---------- */
let ingSort={k:'name',dir:1};
function renderIngredients(){
  const el=$('#view-ingredients');
  if(!state.ingredients.length){ el.innerHTML=emptyState('Ingredients hold pack sizes and prices. Import your workbook or add one.'); return; }
  const q=searchQ;
  let rows=state.ingredients.filter(i=>!q||i.name.toLowerCase().includes(q)||(i.category||'').toLowerCase().includes(q));
  const k=ingSort.k,dir=ingSort.dir;
  rows.sort((a,b)=>{ let x=k==='unitCost'?unitCost(a):a[k], y=k==='unitCost'?unitCost(b):b[k];
    return typeof x==='string'?dir*x.localeCompare(y):dir*((x||0)-(y||0)); });
  const arr=k2=>ingSort.k===k2?`<span class="arr">${ingSort.dir<0?'▼':'▲'}</span>`:'<span class="arr">↕</span>';
  const th=(lbl,k2,cls='')=>`<th class="${cls} ${ingSort.k===k2?'sorted':''}" onclick="sortIng('${k2}')">${lbl} ${arr(k2)}</th>`;
  el.innerHTML=`<div class="toolbar"><div class="grow"></div>
      <button class="btn needs-edit" onclick="$('#ingFileInput').click()">${IC.box} Import prices</button>
      <button class="btn" onclick="exportIngredients()">${IC_DL} Export CSV</button></div>
    <div class="table-card"><div class="table-scroll"><table>
    <thead><tr>${th('Ingredient','name')}${th('Category','category')}${th('Pack Qty','packQty','n')}<th>Unit</th>${th('Pack Price','packPrice','n')}${th('Unit Cost','unitCost','n')}${th('Yield','yieldPct','n')}<th style="text-align:right">Edit</th></tr></thead>
    <tbody>${rows.map(i=>`<tr>
      <td class="cell-name">${esc(i.name)}</td>
      <td><span class="cattag"><span class="cdot" style="background:${catColor(i.category)}"></span>${esc(i.category||'—')}</span></td>
      <td class="num">${(+i.packQty||0).toLocaleString()}</td>
      <td>${esc(i.unit||'')}</td>
      <td class="num">${money(+i.packPrice||0)}${(+i.prevPackPrice>0&&+i.packPrice>+i.prevPackPrice)?` <span class="delta-neg" title="was ${money(+i.prevPackPrice)}">▲</span>`:''}</td>
      <td class="num">${unitCost(i).toFixed(4)}</td>
      <td class="num">${(i.yieldPct||100)}%</td>
      <td><div class="row-actions">
        <button class="mini-btn" onclick="editIng('${i.id}')">${IC.edit}</button>
        <button class="mini-btn del" onclick="delIng('${i.id}')">${IC.del}</button>
      </div></td></tr>`).join('')}</tbody></table></div>
    <div class="table-foot"><span>${rows.length} ingredient${rows.length===1?'':'s'}</span>
      <span>Pack value on hand <b>${money(rows.reduce((a,i)=>a+(+i.packPrice||0),0))}</b></span></div></div>`;
}
window.sortIng=k=>{ if(ingSort.k===k) ingSort.dir*=-1; else {ingSort.k=k; ingSort.dir=(k==='name'||k==='category')?1:-1;} renderIngredients(); };

renderers.ingredients = renderIngredients;

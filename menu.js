/* ---------- Menu Items ---------- */
let menuSort={k:'fc',dir:-1};
function renderMenu(){
  const el=$('#view-menu');
  if(!state.items.length){ el.innerHTML=emptyState('Add menu items or import your workbook to see food cost, margin and status.'); return; }
  const q=searchQ;
  let rows=state.items.map(it=>({it,...itemMetrics(it)}))
    .filter(x=>!q || x.it.name.toLowerCase().includes(q));
  const k=menuSort.k, dir=menuSort.dir;
  rows.sort((a,b)=>{ let x=k==='name'?a.it.name:a[k], y=k==='name'?b.it.name:b[k];
    return typeof x==='string'? dir*x.localeCompare(y) : dir*(x-y); });
  const arr=k2=>menuSort.k===k2?`<span class="arr">${menuSort.dir<0?'▼':'▲'}</span>`:'<span class="arr">↕</span>';
  const th=(lbl,k2,cls='')=>`<th class="${cls} ${menuSort.k===k2?'sorted':''}" onclick="sortMenu('${k2}')">${lbl} ${arr(k2)}</th>`;
  const totalCost=rows.reduce((a,x)=>a+x.cost,0), totalRev=rows.reduce((a,x)=>a+x.price,0);
  el.innerHTML=`<div class="toolbar"><div class="grow"></div>
      <button class="btn needs-edit" onclick="$('#menuFileInput').click()">${IC.box} Import</button>
      <button class="btn" onclick="exportMenu()">${IC_DL} Export CSV</button></div>
    <div class="table-card"><div class="table-scroll"><table>
    <thead><tr>
      ${th('Menu Item','name')}${th('Recipe','lines')}${th('Food Cost','cost','n')}${th('Price','price','n')}
      ${th('Food Cost %','fc','n')}${th('Margin','margin','n')}${th('Markup','markup','n')}
      <th>Status</th><th style="text-align:right">Edit</th>
    </tr></thead><tbody>
    ${rows.map(x=>`<tr>
      <td class="cell-name">${esc(x.it.name)}</td>
      <td class="cell-sub">${(x.it.lines||[]).length} ingredient${(x.it.lines||[]).length===1?'':'s'}</td>
      <td class="num">${x.cost.toFixed(2)}</td>
      <td class="num">${x.price.toFixed(2)}</td>
      <td class="num">${pct(x.fc)}</td>
      <td class="num">${x.margin.toFixed(2)}</td>
      <td class="num">${x.markup?x.markup.toFixed(1)+'×':'—'}</td>
      <td><span class="pill ${STATUS_PILL[x.status]}"><span class="dot"></span>${STATUS_LABEL[x.status]}</span></td>
      <td><div class="row-actions">
        <button class="mini-btn" title="Edit recipe" onclick="editItem('${x.it.id}')">${IC.edit}</button>
        <button class="mini-btn del" title="Delete" onclick="delItem('${x.it.id}')">${IC.del}</button>
      </div></td>
    </tr>`).join('')}
    </tbody></table></div>
    <div class="table-foot"><span>${rows.length} item${rows.length===1?'':'s'}</span>
      <span>Total food cost <b>${money(totalCost)}</b> · Total revenue <b>${money(totalRev)}</b></span></div>
  </div>`;
}
window.sortMenu=k=>{ if(menuSort.k===k) menuSort.dir*=-1; else {menuSort.k=k; menuSort.dir=(k==='name')?1:-1;} renderMenu(); };

renderers.menu = renderMenu;

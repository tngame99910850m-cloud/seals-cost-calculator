/* ---------- Stock & Variance (Theoretical vs Actual) ---------- */
function theoreticalUse(ing){ let t=0; state.items.forEach(it=>{ const u=+it.unitsSold||0; if(!u) return;
  (it.lines||[]).forEach(l=>{ if(ingByName(l.ingredient)===ing) t+=(+l.qty||0)*u; }); }); return t; }
function varianceRows(){
  return state.ingredients.map(i=>{ const st=i.stock||{begin:0,purchases:0,end:0};
    const theo=theoreticalUse(i); const actual=(+st.begin||0)+(+st.purchases||0)-(+st.end||0);
    const varc=actual-theo; return { i, theo, actual, varc, cost:varc*unitCost(i), begin:+st.begin||0, purchases:+st.purchases||0, end:+st.end||0 }; });
}
function renderVariance(){
  const el=$('#view-variance');
  if(!state.ingredients.length){ el.innerHTML=emptyState('Stock variance needs ingredients and recipes. Import your workbook or load the sample.'); return; }
  const rows=varianceRows();
  const anyUnits=state.items.some(it=>+it.unitsSold>0);
  const lossVal=rows.filter(r=>r.cost>0).reduce((a,r)=>a+r.cost,0);
  const theoVal=rows.reduce((a,r)=>a+r.theo*unitCost(r.i),0);
  const ed=canEdit();
  const cell=(id,f,v)=> ed ? `<input class="qtyin" type="number" step="1" value="${v}" onchange="setStock('${id}','${f}',this.value)">` : `<span class="num">${v}</span>`;
  el.innerHTML=`
    <div class="toolbar"><div class="grow"></div><button class="btn" onclick="exportVariance()">${IC_DL} Export CSV</button></div>
    ${anyUnits?'':`<div class="banner info"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg><div>Enter <b>units sold</b> on your menu items (Menu Items → edit) so theoretical usage can be calculated.</div></div>`}
    <div class="kpi-grid" style="grid-template-columns:repeat(3,1fr)">
      <div class="kpi"><div class="k-label">Theoretical usage value</div><div class="k-value">${money(theoVal)}</div><div class="k-foot">what recipes × sales should cost</div></div>
      <div class="kpi"><div class="k-label">Loss / waste value</div><div class="k-value" style="color:${lossVal>0?'var(--critical)':'var(--good-text)'}">${money(lossVal)}</div><div class="k-foot">actual used above theoretical</div></div>
      <div class="kpi"><div class="k-label">Ingredients over-consuming</div><div class="k-value">${rows.filter(r=>r.varc>0.0001).length}</div><div class="k-foot">actual &gt; theoretical</div></div>
    </div>
    <div class="banner info" style="border-left-color:var(--muted)"><div style="font-size:12.5px;color:var(--text-2)">Theoretical = recipe qty × units sold · Actual = beginning + purchases − ending · <b>Variance = actual − theoretical</b> (positive = loss/waste). Enter counts in each ingredient's unit.</div></div>
    <div class="table-card"><div class="table-scroll"><table>
      <thead><tr><th>Ingredient</th><th>Unit</th><th class="n">Theoretical</th><th class="n">Begin</th><th class="n">Purchases</th><th class="n">Ending</th><th class="n">Actual</th><th class="n">Variance</th><th class="n">Loss (${cur()})</th></tr></thead>
      <tbody>${rows.map(r=>`<tr>
        <td class="cell-name">${esc(r.i.name)}</td>
        <td class="cell-sub">${esc(r.i.unit||'')}</td>
        <td class="num">${r.theo.toLocaleString(undefined,{maximumFractionDigits:1})}</td>
        <td class="num">${cell(r.i.id,'begin',r.begin)}</td>
        <td class="num">${cell(r.i.id,'purchases',r.purchases)}</td>
        <td class="num">${cell(r.i.id,'end',r.end)}</td>
        <td class="num">${r.actual.toLocaleString(undefined,{maximumFractionDigits:1})}</td>
        <td class="num ${r.varc>0.0001?'delta-neg':r.varc<-0.0001?'delta-pos':''}">${r.varc>0?'+':''}${r.varc.toLocaleString(undefined,{maximumFractionDigits:1})}</td>
        <td class="num ${r.cost>0.005?'delta-neg':r.cost<-0.005?'delta-pos':''}">${r.cost>0?'+':''}${r.cost.toFixed(2)}</td>
      </tr>`).join('')}</tbody></table></div>
      <div class="table-foot"><span>${rows.length} ingredients</span><span>Net variance value <b class="${lossVal>0?'delta-neg':''}">${money(rows.reduce((a,r)=>a+r.cost,0))}</b></span></div>
    </div>`;
}
window.setStock=(id,f,v)=>{ if(!requireEdit()) return; const ing=state.ingredients.find(x=>x.id===id); if(!ing) return;
  ing.stock=Object.assign({begin:0,purchases:0,end:0}, ing.stock||{}); ing.stock[f]=+v||0; save(); renderVariance(); };
window.exportVariance=()=>exportCSV('stock-variance.csv',
  ['Ingredient','Unit','Theoretical','Begin','Purchases','Ending','Actual','Variance','Loss Value'],
  varianceRows().map(r=>[r.i.name,r.i.unit||'',r.theo.toFixed(2),r.begin,r.purchases,r.end,r.actual.toFixed(2),r.varc.toFixed(2),r.cost.toFixed(2)]));

renderers.variance = renderVariance;

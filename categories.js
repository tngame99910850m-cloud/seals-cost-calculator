/* ---------- Categories ---------- */
function renderCategories(){
  const el=$('#view-categories');
  const cats=categoryTotals();
  if(!cats.length){ el.innerHTML=emptyState('Category totals come from your recipes. Import your workbook or load the sample.'); return; }
  const total=cats.reduce((a,c)=>a+c.v,0)||1;
  const counts={}; state.ingredients.forEach(i=>counts[i.category]=(counts[i.category]||0)+1);
  el.innerHTML=`<div class="section-head"><h2>Cost by Category</h2><span class="count">${cats.length}</span></div>
    <div class="cat-grid">${cats.map(c=>`<div class="cat-card">
      <div class="c-ic" style="background:color-mix(in srgb, ${catColor(c.c)} 16%, transparent)">${catEmoji(c.c)}</div>
      <div><div class="c-name">${esc(c.c)}</div><div class="c-meta">${counts[c.c]||0} ingredient${(counts[c.c]||0)===1?'':'s'} · ${(c.v/total*100).toFixed(1)}% of cost</div></div>
      <div class="c-val"><b>${c.v.toFixed(2)}</b><span>${cur()}</span></div>
    </div>`).join('')}</div>
    <div class="card" style="margin-top:20px">
      <div class="card-head"><div><div class="card-title">Category Share</div><div class="card-sub">Total recipe cost across all menu items</div></div></div>
      ${hbars(cats.map(c=>({label:c.c,value:c.v,display:(c.v/total*100).toFixed(0)+'%',cls:'f-seq',
        tip:`<b>${esc(c.c)}</b><div class="r"><span>Cost</span><span>${money(c.v)}</span></div><div class="r"><span>Share</span><span>${(c.v/total*100).toFixed(1)}%</span></div>`})))}
    </div>`;
  wireBars(el);
}

renderers.categories = renderCategories;

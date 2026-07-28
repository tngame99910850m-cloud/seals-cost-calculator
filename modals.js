/* JR,S Cost — menu item & ingredient editors */
/* ============================================================
   Modals — item (recipe) editor & ingredient editor
   ============================================================ */
const overlay=$('#overlay'), modal=$('#modal');
function openModal(html){ modal.innerHTML=html; overlay.classList.add('open'); }
function closeModal(){ overlay.classList.remove('open'); }
overlay.addEventListener('click',e=>{ if(e.target===overlay) closeModal(); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeModal(); });

/* Item editor */
let editLines=[];
function editItem(id){
  if(!requireEdit()) return;
  const it=id?state.items.find(x=>x.id===id):null;
  editLines = it ? (it.lines||[]).map(l=>({...l})) : [];
  openModal(`
    <div class="modal-head"><h3>${it?'Edit':'New'} Menu Item</h3>
      <button class="mini-btn" onclick="closeModal()">✕</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="field"><label>Name <span class="req">*</span></label><input id="miName" value="${esc(it?it.name:'')}" placeholder="e.g. Classic Cheeseburger"></div>
        <div class="field"><label>Selling Price (${cur()})</label><input id="miPrice" type="number" step="0.5" min="0" value="${it?it.sellingPrice:''}" oninput="recalcModal()"></div>
        <div class="field full"><label>Units sold <span style="color:var(--muted);font-weight:400">(per period — used for the Menu Matrix)</span></label><input id="miUnits" type="number" step="1" min="0" value="${it?(it.unitsSold||0):0}"></div>
      </div>
      <div class="form-sec"><span>Recipe</span><button class="btn" style="padding:6px 11px" onclick="addLine()">${IC.plus} Add ingredient</button></div>
      <div class="rline-head"><span>Ingredient</span><span>Qty</span><span>Unit</span><span style="text-align:right">Line cost</span><span></span></div>
      <div id="lineWrap"></div>
      <div class="value-preview" id="miPreview"></div>
    </div>
    <div class="modal-foot">
      ${it?`<button class="btn del" onclick="delItem('${it.id}',true)">${IC.del} Delete</button>`:''}
      <div class="spacer"></div>
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn primary" onclick="saveItem('${it?it.id:''}')">${IC.check} Save</button>
    </div>`);
  renderLines();
}
function ingOptions(sel){
  return '<option value="">— ingredient —</option>'+state.ingredients.slice()
    .sort((a,b)=>a.name.localeCompare(b.name))
    .map(i=>`<option value="${esc(i.name)}" ${i.name===sel?'selected':''}>${esc(i.name)}</option>`).join('');
}
function renderLines(){
  const wrap=$('#lineWrap');
  wrap.innerHTML=editLines.map((l,idx)=>{
    const ing=ingByName(l.ingredient);
    return `<div class="rline">
      <select onchange="setLine(${idx},'ingredient',this.value)">${ingOptions(l.ingredient)}</select>
      <input type="number" step="0.1" min="0" value="${l.qty}" onchange="setLine(${idx},'qty',this.value)" oninput="setLine(${idx},'qty',this.value,true)">
      <input value="${esc(l.unit||(ing?ing.unit:''))}" onchange="setLine(${idx},'unit',this.value)" placeholder="unit">
      <span class="lc">${lineCost(l).toFixed(3)}</span>
      <button class="mini-btn del" onclick="rmLine(${idx})">${IC.del}</button>
    </div>`;
  }).join('') || '<div class="cell-sub" style="padding:6px 2px">No ingredients yet — add one above.</div>';
  recalcModal();
}
window.addLine=()=>{ editLines.push({ingredient:'',qty:1,unit:''}); renderLines(); };
window.rmLine=i=>{ editLines.splice(i,1); renderLines(); };
window.setLine=(i,k,v,quiet)=>{ editLines[i][k]= (k==='qty'?(+v||0):v);
  if(k==='ingredient'){ const ing=ingByName(v); if(ing&&!editLines[i].unit) editLines[i].unit=ing.unit; }
  if(quiet) recalcModal(); else renderLines(); };
function recalcModal(){
  const cost=editLines.reduce((a,l)=>a+lineCost(l),0);
  const price=+($('#miPrice')?.value)||0;
  const fc=price>0?cost/price:0, margin=price-cost;
  const t=state.settings.target, w=state.settings.watch;
  const st=price<=0?'none':fc>t+w?'high':fc>t?'watch':'good';
  const p=$('#miPreview'); if(!p) return;
  p.innerHTML=`Food cost <b>${money(cost)}</b> · Food cost % <b style="color:${st==='high'?'var(--critical)':st==='watch'?'#a06f08':'var(--good-text)'}">${price>0?pct(fc):'—'}</b> · Margin <b>${money(margin)}</b> · <b>${STATUS_LABEL[st]}</b>`;
  $$('#lineWrap .lc').forEach((el,idx)=>{ if(editLines[idx]) el.textContent=lineCost(editLines[idx]).toFixed(3); });
}
window.saveItem=(id)=>{
  if(!requireEdit()) return;
  const name=$('#miName').value.trim();
  if(!name){ toast('Name is required',true); return; }
  const price=+$('#miPrice').value||0, units=+$('#miUnits').value||0;
  const lines=editLines.filter(l=>l.ingredient).map(l=>({ingredient:l.ingredient,qty:+l.qty||0,unit:l.unit||''}));
  if(id){ const it=state.items.find(x=>x.id===id); it.name=name; it.sellingPrice=price; it.unitsSold=units; it.lines=lines; delete it.importedCost; }
  else state.items.push({id:uid(),name,sellingPrice:price,unitsSold:units,lines});
  logEvent('data', id?'Edited menu item':'Added menu item', name);
  save(); closeModal(); rerender(); toast('Saved “'+name+'”');
};
window.delItem=(id,fromModal)=>{
  if(!requireEdit()) return;
  const it=state.items.find(x=>x.id===id); if(!it) return;
  if(!confirm('Delete “'+it.name+'”?')) return;
  state.items=state.items.filter(x=>x.id!==id);
  logEvent('data','Deleted menu item',it.name);
  save(); if(fromModal) closeModal(); rerender(); toast('Deleted');
};
window.editItem=editItem;

/* Ingredient editor */
function editIng(id){
  if(!requireEdit()) return;
  const ing=id?state.ingredients.find(x=>x.id===id):null;
  const cats=allCategories();
  const units=['pc','g','ml','kg','l'];
  openModal(`
    <div class="modal-head"><h3>${ing?'Edit':'New'} Ingredient</h3><button class="mini-btn" onclick="closeModal()">✕</button></div>
    <div class="modal-body"><div class="form-grid">
      <div class="field full"><label>Name <span class="req">*</span></label><input id="igName" value="${esc(ing?ing.name:'')}" placeholder="e.g. Beef Patty 150g"></div>
      <div class="field"><label>Category</label><select id="igCat" onchange="igCatChange(this)">${cats.map(c=>`<option ${ing&&ing.category===c?'selected':''}>${esc(c)}</option>`).join('')}<option value="__add__">+ Add new category…</option></select></div>
      <div class="field"><label>Unit</label><input id="igUnit" list="unitList" value="${esc(ing?ing.unit:'pc')}"><datalist id="unitList">${units.map(u=>`<option>${u}</option>`).join('')}</datalist></div>
      <div class="field"><label>Pack Quantity</label><input id="igPQty" type="number" step="1" min="0" value="${ing?ing.packQty:''}" oninput="igPrev()"></div>
      <div class="field"><label>Pack Price (${cur()})</label><input id="igPPrice" type="number" step="0.5" min="0" value="${ing?ing.packPrice:''}" oninput="igPrev()"></div>
      <div class="field"><label>Yield % <span style="color:var(--muted);font-weight:400">(usable after prep)</span></label><input id="igYield" type="number" step="1" min="1" max="100" value="${ing?(ing.yieldPct||100):100}" oninput="igPrev()"></div>
      <div class="field full"><label>Supplier <span style="color:var(--muted);font-weight:400">(optional)</span></label><input id="igSupplier" list="supList" value="${esc(ing?(ing.supplier||''):'')}" placeholder="e.g. Metro Foods"><datalist id="supList">${[...new Set(state.ingredients.map(i=>i.supplier).filter(Boolean))].map(s=>`<option>${esc(s)}</option>`).join('')}</datalist></div>
      <div class="value-preview" id="igPreview"></div>
    </div></div>
    <div class="modal-foot">
      ${ing?`<button class="btn del" onclick="delIng('${ing.id}',true)">${IC.del} Delete</button>`:''}
      <div class="spacer"></div>
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn primary" onclick="saveIng('${ing?ing.id:''}')">${IC.check} Save</button>
    </div>`);
  igPrev();
}
window.igCatChange=(sel)=>{
  if(sel.value!=='__add__') return;
  const name=prompt('New category name:');
  const cats=allCategories();
  const added=name&&name.trim()?addCategory(name):null;
  const list=allCategories();
  sel.innerHTML=list.map(c=>`<option ${c===added?'selected':''}>${esc(c)}</option>`).join('')+`<option value="__add__">+ Add new category…</option>`;
  if(!added) sel.value=cats[0];
};
window.igPrev=()=>{ const q=+$('#igPQty').value||0,p=+$('#igPPrice').value||0,y=+$('#igYield').value||100; const uc=q>0?p/q:0; const yf=(y>0&&y<=100)?y/100:1;
  $('#igPreview').innerHTML=`Unit cost <b>${cur()} ${uc.toFixed(4)}</b> per ${esc($('#igUnit').value||'unit')}${y<100?` · usable cost <b>${cur()} ${(uc/yf).toFixed(4)}</b> at ${y}% yield`:''} <span style="color:var(--muted)">(recipes use the usable cost)</span>`; };
window.saveIng=(id)=>{
  if(!requireEdit()) return;
  const name=$('#igName').value.trim(); if(!name){ toast('Name is required',true); return; }
  const newPrice=+$('#igPPrice').value||0;
  const o={ name, category:$('#igCat').value, unit:$('#igUnit').value.trim(),
    packQty:+$('#igPQty').value||0, packPrice:newPrice, yieldPct:Math.max(1,Math.min(100,+$('#igYield').value||100)),
    supplier:$('#igSupplier').value.trim() };
  if(id){ const ex=state.ingredients.find(x=>x.id===id);
    if((+ex.packPrice||0)!==newPrice) o.prevPackPrice=+ex.packPrice||0;   // remember last price for variance alerts
    Object.assign(ex, o); }
  else state.ingredients.push({id:uid(),...o});
  logEvent('data', id?'Edited ingredient':'Added ingredient', name);
  save(); closeModal(); rerender(); toast('Saved “'+name+'”');
};
window.delIng=(id,fromModal)=>{
  if(!requireEdit()) return;
  const ing=state.ingredients.find(x=>x.id===id); if(!ing) return;
  const used=state.items.filter(it=>(it.lines||[]).some(l=>ingByName(l.ingredient)===ing));
  if(!confirm('Delete “'+ing.name+'”?'+(used.length?'\n\nUsed in '+used.length+' recipe(s) — their cost will drop.':''))) return;
  state.ingredients=state.ingredients.filter(x=>x.id!==id);
  logEvent('data','Deleted ingredient',ing.name);
  save(); if(fromModal) closeModal(); rerender(); toast('Deleted');
};
window.editIng=editIng;

/* Add button dispatch */
$('#addBtn').addEventListener('click',()=>{
  if(currentView==='ingredients' || currentView==='categories') editIng();
  else editItem();
});

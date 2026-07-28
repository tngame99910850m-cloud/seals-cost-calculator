/* JR,S Cost — food-cost math, sandbox overrides, category totals */
/* ---------- Derived / math ---------- */
function unitCost(ing){   // raw purchase cost per unit
  if(!ing) return 0;
  if(ing.unitCost != null && !isNaN(ing.unitCost)) return +ing.unitCost;
  const q = +ing.packQty, p = +ing.packPrice;
  return (q>0 && !isNaN(p)) ? p/q : 0;
}
function yieldF(ing){ const y=+((ing&&ing.yieldPct)); return (y>0 && y<=100) ? y/100 : 1; }
function usableCost(ing){ return unitCost(ing) / yieldF(ing); }   // cost per usable unit after prep waste
function ingByName(name){
  const k = String(name||'').trim().toLowerCase();
  return state.ingredients.find(i => i.name.trim().toLowerCase() === k);
}
function lineCost(l){ return (+l.qty||0) * usableCost(ingByName(l.ingredient)); }
function itemCost(it){
  if(it.lines && it.lines.length) return it.lines.reduce((a,l)=>a+lineCost(l),0);
  return +it.importedCost || 0;
}
/* Sandbox (Phase 4): non-destructive "what-if" overrides. When sandbox is null
   these all fall through to the real values, so views can render with sb* always. */
let sandbox=null;   // { costs:{ingName:rawUnitCost}, qtys:{ "itemId|idx":qty } }
function sbRawCost(ing){ if(sandbox && ing && sandbox.costs[ing.name]!=null) return +sandbox.costs[ing.name]; return unitCost(ing); }
function sbUsable(ing){ return sbRawCost(ing)/yieldF(ing); }
function sbQty(itemId, idx, l){ if(sandbox){ const k=itemId+'|'+idx; if(sandbox.qtys[k]!=null) return +sandbox.qtys[k]; } return +l.qty||0; }
function sbLineCost(itemId, idx, l){ return sbQty(itemId,idx,l) * sbUsable(ingByName(l.ingredient)); }
function sbItemCost(it){ if(!(it.lines&&it.lines.length)) return +it.importedCost||0; return it.lines.reduce((a,l,idx)=>a+sbLineCost(it.id,idx,l),0); }
function itemMetrics(it){
  const cost = itemCost(it), price = +it.sellingPrice||0;
  const fc = price>0 ? cost/price : 0;
  const margin = price - cost;
  const markup = cost>0 ? price/cost : 0;
  const t = state.settings.target, w = state.settings.watch;
  let status = 'good';
  if(price<=0) status = 'none';
  else if(fc > t + w) status = 'high';
  else if(fc > t) status = 'watch';
  return { cost, price, fc, margin, markup, status };
}
const STATUS_LABEL = { good:'On target', watch:'Watch', high:'Too high', none:'No price' };
const STATUS_PILL  = { good:'st-good', watch:'st-watch', high:'st-high', none:'st-watch' };
function categoryTotals(){
  const t = {};
  state.items.forEach(it => (it.lines||[]).forEach(l => {
    const ing = ingByName(l.ingredient);
    const cat = ing ? ing.category : 'Other';
    t[cat] = (t[cat]||0) + lineCost(l);
  }));
  return Object.entries(t).map(([c,v])=>({ c, v })).sort((a,b)=>b.v-a.v);
}

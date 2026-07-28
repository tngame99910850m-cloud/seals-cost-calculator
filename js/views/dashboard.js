/* ---------- Dashboard ---------- */
function renderDashboard(){
  const el=$('#view-dashboard');
  if(!state.items.length){ el.innerHTML = emptyState('Upload the JR,S Cost Excel file, or load the sample menu to explore the dashboard.'); return; }
  const m = state.items.map(it => ({ it, ...itemMetrics(it) })).filter(x=>x.price>0);
  const n = m.length;
  const avgFc = n? m.reduce((a,x)=>a+x.fc,0)/n : 0;
  const avgMargin = n? m.reduce((a,x)=>a+x.margin,0)/n : 0;
  const onTarget = m.filter(x=>x.status==='good').length;
  const attn = m.filter(x=>x.status!=='good').length;
  const t = state.settings.target;
  const diff = t-avgFc;

  const kpis = [
    { lbl:'Menu Avg Food Cost', val:pct(avgFc), unit:'', ic:'ic-green', icon:IC.box,
      foot:(diff>=0?'▼ '+(diff*100).toFixed(1)+' pts under':'▲ '+(Math.abs(diff)*100).toFixed(1)+' pts over')+' '+pct(t)+' target',
      footcls:diff>=0?'good':'warn' },
    { lbl:'Avg Margin / Item', val:money(avgMargin), unit:'', ic:'ic-blue', icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
      foot:n+' priced items', footcls:'' },
    { lbl:'Items On Target', val:onTarget+'', unit:'/ '+n, ic:'ic-green', icon:IC.check,
      foot:'Healthy food-cost ratio', footcls:'good' },
    { lbl:'Need Attention', val:attn+'', unit:attn===1?'item':'items', ic:attn?'ic-red':'ic-green', icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
      foot:attn?'Above the '+pct(t)+' target':'Everything on target', footcls:attn?'warn':'good' }
  ];
  const kpiHtml = kpis.map(k=>`<div class="kpi"><div class="k-top"><span class="k-label">${k.lbl}</span>
    <span class="k-icon ${k.ic}">${k.icon}</span></div>
    <div class="k-value">${k.val}${k.unit?`<span class="unit">${k.unit}</span>`:''}</div>
    <div class="k-foot ${k.footcls}">${k.foot}</div></div>`).join('');

  // Food cost % chart (sorted desc)
  const FC_MAX = 0.50;
  const fcRows = [...m].sort((a,b)=>b.fc-a.fc).map(x=>({
    label:x.it.name, value:Math.min(x.fc,FC_MAX), display:pct(x.fc),
    cls:'f-'+(x.status==='high'?'crit':x.status==='watch'?'warn':'good'),
    tip:`<b>${esc(x.it.name)}</b><div class="r"><span>Food cost</span><span>${money(x.cost)}</span></div><div class="r"><span>Price</span><span>${money(x.price)}</span></div><div class="r"><span>Food cost %</span><span>${pct(x.fc)}</span></div><div class="r"><span>vs target</span><span>${(x.fc>t?'+':'')+((x.fc-t)*100).toFixed(1)} pts</span></div>`
  }));

  // Margin chart
  const marRows = [...m].sort((a,b)=>b.margin-a.margin).map(x=>({
    label:x.it.name, value:x.margin, display:x.margin.toFixed(2), cls:'f-seq',
    tip:`<b>${esc(x.it.name)}</b><div class="r"><span>Margin</span><span>${money(x.margin)}</span></div><div class="r"><span>Markup</span><span>${x.markup.toFixed(1)}×</span></div><div class="r"><span>Price</span><span>${money(x.price)}</span></div>`
  }));

  // Category chart
  const cats = categoryTotals(); const catTotal = cats.reduce((a,c)=>a+c.v,0)||1;
  const catRows = cats.map(c=>({
    label:c.c, value:c.v, display:c.v.toFixed(1), cls:'f-seq',
    tip:`<b>${esc(c.c)}</b><div class="r"><span>Total cost</span><span>${money(c.v)}</span></div><div class="r"><span>Share</span><span>${(c.v/catTotal*100).toFixed(1)}%</span></div>`
  }));

  const today = new Date().toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric', year:'numeric'});
  el.innerHTML = `
    <div class="dashboard-hero">
      <div>
        <div class="eyebrow">${esc(today)}</div>
        <h2>Cost overview</h2>
        <p>A clear read on what's profitable, what needs attention, and where your food cost is moving next.</p>
      </div>
      <div class="hero-actions">
        <button class="btn" onclick="rerender()">Refresh</button>
        <button class="btn primary" onclick="setView('menu'); setTimeout(()=>editItem(),0)">${IC.plus} Add item</button>
      </div>
    </div>
    ${insightsHTML()}
    <div class="kpi-grid">${kpiHtml}</div>
    <div class="row two">
      <div class="card">
        <div class="card-head"><div><div class="card-title">Food Cost % by Menu Item</div>
          <div class="card-sub">Each item vs the ${pct(t)} target · lower is healthier</div></div></div>
        <div class="legend">
          <span class="li"><span class="sw" style="background:var(--good)"></span>On target</span>
          <span class="li"><span class="sw" style="background:var(--warning)"></span>Watch</span>
          <span class="li"><span class="sw" style="background:var(--critical)"></span>Too high</span>
        </div>
        <div style="padding-top:6px">${hbars(fcRows, { max:FC_MAX, targetFrac:t/FC_MAX, targetLabel:pct(t)+' target' })}</div>
      </div>
      <div class="card">
        <div class="card-head"><div><div class="card-title">Where the Cost Goes</div>
          <div class="card-sub">Total recipe cost by category (${cur()})</div></div></div>
        ${hbars(catRows)}
      </div>
    </div>
    <div class="card">
      <div class="card-head"><div><div class="card-title">Profit Margin per Item</div>
        <div class="card-sub">Selling price minus food cost (${cur()})</div></div>
        <button class="btn" onclick="setView('menu')">View menu table</button></div>
      ${hbars(marRows)}
    </div>`;
  wireBars(el);
  $$('.insight[data-view]',el).forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
}

/* ---------- Smart Insights (plain-language, from live data) ---------- */
function smartInsights(){
  const out=[]; const t=state.settings.target, w=state.settings.watch;
  const m=state.items.map(it=>({it,...itemMetrics(it)}));
  const priced=m.filter(x=>x.price>0);
  const high=priced.filter(x=>x.status==='high').sort((a,b)=>b.fc-a.fc);
  const watch=priced.filter(x=>x.status==='watch');
  const noPrice=state.items.filter(it=>!(+it.sellingPrice>0));
  const noCost=state.ingredients.filter(i=>!(unitCost(i)>0));
  const priceUps=state.ingredients.filter(i=>+i.prevPackPrice>0 && +i.packPrice>=(+i.prevPackPrice)*1.05);
  const loss=varianceRows().filter(r=>r.cost>0.005);
  const lossVal=loss.reduce((a,r)=>a+r.cost,0);
  if(high.length) out.push({sev:'crit',icon:'🔴',view:'menu',title:`${high.length} item${high.length>1?'s':''} over your ${pct(t)} target`,
    desc:high.slice(0,3).map(x=>x.it.name+' '+pct(x.fc)).join(' · ')+(high.length>3?' …':'')});
  if(noPrice.length) out.push({sev:'crit',icon:'🏷️',view:'menu',title:`${noPrice.length} menu item${noPrice.length>1?'s have':' has'} no selling price`,desc:noPrice.slice(0,3).map(i=>i.name).join(' · ')});
  if(priceUps.length) out.push({sev:'warn',icon:'📈',view:'alerts',title:`${priceUps.length} ingredient price${priceUps.length>1?'s':''} rose ≥5%`,
    desc:priceUps.slice(0,3).map(i=>{const p=((+i.packPrice-+i.prevPackPrice)/+i.prevPackPrice*100);return i.name+' +'+p.toFixed(0)+'%';}).join(' · ')});
  if(watch.length) out.push({sev:'warn',icon:'🟠',view:'menu',title:`${watch.length} item${watch.length>1?'s':''} near the limit`,desc:watch.slice(0,3).map(x=>x.it.name+' '+pct(x.fc)).join(' · ')});
  if(loss.length) out.push({sev:'warn',icon:'🗑️',view:'variance',title:`Est. loss / waste ${money(lossVal)}`,desc:`${loss.length} ingredient${loss.length>1?'s are':' is'} over-consuming vs recipes`});
  if(noCost.length) out.push({sev:'warn',icon:'❓',view:'ingredients',title:`${noCost.length} ingredient${noCost.length>1?'s have':' has'} no cost`,desc:noCost.slice(0,3).map(i=>i.name).join(' · ')});
  // menu matrix insights
  if(priced.some(x=>+x.it.unitsSold>0)){
    const mx=menuMatrix(); const dogs=mx.items.filter(x=>x.quad==='dog'), plow=mx.items.filter(x=>x.quad==='plowhorse');
    if(dogs.length) out.push({sev:'info',icon:'🐶',view:'reports',title:`${dogs.length} “Dog” item${dogs.length>1?'s':''} — low volume & low margin`,desc:'Consider re-engineering or removing: '+dogs.slice(0,3).map(x=>x.it.name).join(' · ')});
    if(plow.length) out.push({sev:'info',icon:'🐴',view:'reports',title:`${plow.length} “Plowhorse${plow.length>1?'s':''}” — popular but low margin`,desc:'Tweak price/portion: '+plow.slice(0,3).map(x=>x.it.name).join(' · ')});
    const star=[...mx.items].filter(x=>x.quad==='star').sort((a,b)=>b.margin*b.units-a.margin*a.units)[0];
    if(star) out.push({sev:'good',icon:'⭐',view:'reports',title:`Top performer: ${star.it.name}`,desc:`${star.units} sold · ${money(star.margin)} margin each`});
  }
  // menu average vs target
  if(priced.length){ const avgFc=priced.reduce((a,x)=>a+x.fc,0)/priced.length;
    out.push({sev: avgFc<=t?'good':'warn', icon: avgFc<=t?'✅':'⚠️', view:'reports',
      title:`Menu average food cost ${pct(avgFc)}`, desc: avgFc<=t?`Under your ${pct(t)} target`:`Above your ${pct(t)} target`}); }
  const rank={crit:0,warn:1,info:2,good:3};
  return out.sort((a,b)=>rank[a.sev]-rank[b.sev]);
}
function insightsHTML(){
  const list=smartInsights();
  const actionable=list.filter(i=>i.sev==='crit'||i.sev==='warn');
  const show=(actionable.length?actionable:list).slice(0,7);
  const head=`<div class="card-head"><div><div class="card-title">✨ Smart Insights</div>
    <div class="card-sub">What needs attention, most urgent first</div></div></div>`;
  if(!actionable.length){
    return `<div class="card" style="margin-bottom:20px">${head}
      <div class="insight good"><div class="i-ic">✅</div><div class="i-body"><div class="i-title">All clear</div><div class="i-desc">No items over target, prices set, nothing flagged.</div></div></div>
      ${list.filter(i=>i.sev==='good'||i.sev==='info').slice(0,3).map(insightRow).join('')}</div>`;
  }
  return `<div class="card" style="margin-bottom:20px">${head}<div class="insights">${show.map(insightRow).join('')}</div></div>`;
}
function insightRow(i){
  return `<div class="insight ${i.sev}" data-view="${i.view}">
    <div class="i-ic">${i.icon}</div>
    <div class="i-body"><div class="i-title">${esc(i.title)}</div><div class="i-desc">${esc(i.desc)}</div></div>
    <svg class="i-arrow" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
  </div>`;
}

renderers.dashboard = renderDashboard;

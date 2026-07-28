/* ---------- Reports ---------- */
function reportRows(){ return state.items.map(it=>({it,...itemMetrics(it)})); }
/* Phase 2 — Menu Engineering Matrix */
const QUAD={
  star:{label:'Stars',emoji:'⭐',color:'var(--good)',rec:'Your winners — keep them prominent and protect quality.'},
  plowhorse:{label:'Plowhorses',emoji:'🐴',color:'var(--warning)',rec:'Popular but low margin — nudge price, re-portion, or re-negotiate cost.'},
  puzzle:{label:'Puzzles',emoji:'🧩',color:'var(--accent)',rec:'Profitable but slow — promote, reposition, or feature them.'},
  dog:{label:'Dogs',emoji:'🐶',color:'var(--critical)',rec:'Low volume & low margin — re-engineer the recipe or remove.'}
};
function menuMatrix(){
  const m=reportRows().filter(x=>x.price>0);
  const n=m.length||1;
  const totalUnits=m.reduce((a,x)=>a+(+x.it.unitsSold||0),0);
  const avgUnits=totalUnits/n, popThresh=avgUnits*0.7, avgMargin=m.reduce((a,x)=>a+x.margin,0)/n;
  m.forEach(x=>{ const pop=+x.it.unitsSold||0; const hiPop=pop>=popThresh, hiMargin=x.margin>=avgMargin;
    x.units=pop; x.quad = hiPop&&hiMargin?'star' : hiPop&&!hiMargin?'plowhorse' : !hiPop&&hiMargin?'puzzle' : 'dog'; });
  return { items:m, avgUnits, popThresh, avgMargin, totalUnits };
}
function matrixHTML(){
  const mx=menuMatrix();
  if(mx.totalUnits<=0){
    return `<div class="card"><div class="card-head"><div><div class="card-title">Menu Engineering Matrix</div>
      <div class="card-sub">Popularity vs profitability</div></div></div>
      <div class="empty" style="padding:30px"><h3>Add “units sold” first</h3><p>Enter how many of each item you sell (Menu Items → edit → Units sold) to plot the 2×2 matrix.</p>
      <button class="btn primary" onclick="setView('menu')">Go to Menu Items</button></div></div>`;
  }
  // scatter
  const W=680,H=380,padL=54,padR=18,padT=18,padB=42;
  const maxU=Math.max(...mx.items.map(x=>x.units),1)*1.12, maxM=Math.max(...mx.items.map(x=>x.margin),1)*1.12;
  const xOf=u=>padL+(u/maxU)*(W-padL-padR), yOf=mg=>H-padB-(mg/maxM)*(H-padT-padB);
  const vx=xOf(mx.popThresh), hy=yOf(mx.avgMargin);
  const tint=c=>`color-mix(in srgb, ${c} 9%, transparent)`;
  const dots=mx.items.map(x=>{ const cx=xOf(x.units), cy=yOf(x.margin), q=QUAD[x.quad];
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="${q.color}" stroke="var(--surface-1)" stroke-width="2"
      data-tip="<b>${esc(x.it.name)}</b><div class='r'><span>${q.emoji} ${q.label}</span><span></span></div><div class='r'><span>Units sold</span><span>${x.units}</span></div><div class='r'><span>Margin</span><span>${money(x.margin)}</span></div>"></circle>`;
  }).join('');
  const svg=`<svg class="scatter chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Menu matrix scatter">
    <rect x="${padL}" y="${padT}" width="${vx-padL}" height="${hy-padT}" fill="${tint(QUAD.puzzle.color)}"/>
    <rect x="${vx}" y="${padT}" width="${W-padR-vx}" height="${hy-padT}" fill="${tint(QUAD.star.color)}"/>
    <rect x="${padL}" y="${hy}" width="${vx-padL}" height="${H-padB-hy}" fill="${tint(QUAD.dog.color)}"/>
    <rect x="${vx}" y="${hy}" width="${W-padR-vx}" height="${H-padB-hy}" fill="${tint(QUAD.plowhorse.color)}"/>
    <line x1="${vx}" y1="${padT}" x2="${vx}" y2="${H-padB}" class="grid-line" stroke-dasharray="4 4"/>
    <line x1="${padL}" y1="${hy}" x2="${W-padR}" y2="${hy}" class="grid-line" stroke-dasharray="4 4"/>
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H-padB}" class="baseline"/>
    <line x1="${padL}" y1="${H-padB}" x2="${W-padR}" y2="${H-padB}" class="baseline"/>
    <text x="${padL-8}" y="${padT+4}" text-anchor="end" class="axis-label">${money0(maxM)}</text>
    <text x="${(padL+W-padR)/2}" y="${H-8}" text-anchor="middle" class="axis-label">Popularity — units sold →</text>
    <text x="14" y="${(padT+H-padB)/2}" text-anchor="middle" class="axis-label" transform="rotate(-90 14 ${(padT+H-padB)/2})">Profit margin (${cur()}) →</text>
    <text x="${vx+6}" y="${padT+12}" class="axis-label" style="fill:var(--good)">⭐ Stars</text>
    <text x="${padL+6}" y="${padT+12}" class="axis-label" style="fill:var(--accent)">🧩 Puzzles</text>
    <text x="${vx+6}" y="${H-padB-6}" class="axis-label" style="fill:#a06f08">🐴 Plowhorses</text>
    <text x="${padL+6}" y="${H-padB-6}" class="axis-label" style="fill:var(--critical)">🐶 Dogs</text>
    ${dots}
  </svg>`;
  const cards=['star','plowhorse','puzzle','dog'].map(k=>{ const q=QUAD[k]; const list=mx.items.filter(x=>x.quad===k).sort((a,b)=>b.units-a.units);
    return `<div class="quad-card" style="border-top-color:${q.color}">
      <h4>${q.emoji} ${q.label} <span class="count" style="margin-left:auto">${list.length}</span></h4>
      <div class="qrec">${q.rec}</div>
      ${list.map(x=>`<div class="qitem"><span class="qn">${esc(x.it.name)}</span><span class="qv">${x.units} sold · ${money(x.margin)}</span></div>`).join('')||'<div class="quad-empty">None</div>'}
    </div>`;
  }).join('');
  return `<div class="card"><div class="card-head"><div><div class="card-title">Menu Engineering Matrix</div>
      <div class="card-sub">Popularity (units sold) vs profit margin · thresholds: ${mx.popThresh.toFixed(0)} units, ${money(mx.avgMargin)} margin</div></div>
      <button class="btn" onclick="exportMatrix()">${IC_DL} Export CSV</button></div>
    <div class="chart-wrap">${svg}</div>
    <div class="matrix-grid">${cards}</div></div>`;
}
window.exportMatrix=()=>{ const mx=menuMatrix();
  exportCSV('menu-matrix.csv',['Menu Item','Quadrant','Units Sold','Margin','Food Cost %'],
    mx.items.map(x=>[x.it.name,QUAD[x.quad].label,x.units,x.margin.toFixed(2),(x.fc*100).toFixed(1)+'%'])); };
function renderReports(){
  const el=$('#view-reports');
  if(!state.items.length){ el.innerHTML=emptyState('Reports summarise your menu. Import your workbook or load the sample.'); return; }
  const m=reportRows().filter(x=>x.price>0);
  const n=m.length;
  const avgFc=n?m.reduce((a,x)=>a+x.fc,0)/n:0, avgMargin=n?m.reduce((a,x)=>a+x.margin,0)/n:0;
  const totCost=m.reduce((a,x)=>a+x.cost,0), totRev=m.reduce((a,x)=>a+x.price,0), totMargin=totRev-totCost;
  const over=m.filter(x=>x.status!=='good');
  const best=[...m].sort((a,b)=>b.margin-a.margin).slice(0,5);
  const worst=[...m].sort((a,b)=>b.fc-a.fc).slice(0,5);
  const cats=categoryTotals(), catTotal=cats.reduce((a,c)=>a+c.v,0)||1;
  const tile=(l,v,s)=>`<div class="kpi"><div class="k-top"><span class="k-label">${l}</span></div><div class="k-value">${v}</div><div class="k-foot">${s||''}</div></div>`;
  const tbl=(title,rows)=>`<div class="card"><div class="card-head"><div class="card-title">${title}</div></div>
    <div class="table-scroll"><table><thead><tr><th>Item</th><th class="n">Food Cost</th><th class="n">Price</th><th class="n">FC %</th><th class="n">Margin</th></tr></thead>
    <tbody>${rows.map(x=>`<tr><td class="cell-name">${esc(x.it.name)}</td><td class="num">${x.cost.toFixed(2)}</td><td class="num">${x.price.toFixed(2)}</td><td class="num">${pct(x.fc)}</td><td class="num">${x.margin.toFixed(2)}</td></tr>`).join('')}</tbody></table></div></div>`;
  el.innerHTML=`
    <div class="toolbar"><div class="grow"></div>
      <button class="btn" onclick="window.print()">Print / Save PDF</button>
      <button class="btn primary" onclick="exportReport()">${IC_DL} Export CSV</button></div>
    <div class="kpi-grid">
      ${tile('Menu Avg Food Cost',pct(avgFc),(avgFc<=state.settings.target?'On target · ':'Above ')+pct(state.settings.target)+' target')}
      ${tile('Avg Margin / Item',money(avgMargin),n+' priced items')}
      ${tile('Total Potential Profit',money(totMargin),'from '+money(totRev)+' revenue')}
      ${tile('Items Over Target',over.length+'',over.length?'Need a price or recipe review':'All good')}
    </div>
    ${matrixHTML()}
    <div class="row two" style="margin-top:16px">${tbl('Most profitable (top 5)',best)}${tbl('Highest food cost (top 5)',worst)}</div>
    <div class="card" style="margin-top:16px"><div class="card-head"><div class="card-title">Category spend</div></div>
      <div class="table-scroll"><table><thead><tr><th>Category</th><th class="n">Cost</th><th class="n">Share</th></tr></thead>
      <tbody>${cats.map(c=>`<tr><td><span class="cattag"><span class="cdot" style="background:${catColor(c.c)}"></span>${esc(c.c)}</span></td><td class="num">${money(c.v)}</td><td class="num">${(c.v/catTotal*100).toFixed(1)}%</td></tr>`).join('')}</tbody></table></div></div>`;
  $$('.scatter circle[data-tip]',el).forEach(c=>bindTip(c, c.getAttribute('data-tip')));
}
window.exportReport=()=>{
  const rows=reportRows().map(x=>[x.it.name,x.cost.toFixed(3),x.price.toFixed(2),(x.fc*100).toFixed(2)+'%',x.margin.toFixed(3),(x.markup||0).toFixed(2),STATUS_LABEL[x.status]]);
  exportCSV('food-cost-report.csv',['Menu Item','Food Cost','Selling Price','Food Cost %','Margin','Markup','Status'],rows);
};

renderers.reports = renderReports;

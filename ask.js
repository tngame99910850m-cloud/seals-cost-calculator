/* JR,S Cost — Ask JR,S assistant (client-side) */
/* ============================================================
   Ask JR,S — client-side assistant (no API key, answers from live data)
   ============================================================ */
const ASK_CHIPS=["What's over target?","Most profitable?","Best sellers?","Where does my money go?","Any price rises?","Waste?"];
function askGreet(){ return `Hi! I answer from your live menu data. Try a chip below, or ask things like <b>“what's too expensive?”</b>, <b>“best sellers?”</b>, <b>“any price rises?”</b>, or <b>“find milkshake”</b>.`; }
function askList(arr,fmt){ return '<ul>'+arr.map(fmt).join('')+'</ul>'; }
function askQuad(k){ if(!state.items.some(i=>+i.unitsSold>0)) return 'Add “units sold” to your menu items and I can build the matrix.';
  const mx=menuMatrix(), q=QUAD[k], li=mx.items.filter(x=>x.quad===k);
  return `${q.emoji} <b>${q.label}</b> — ${esc(q.rec)}`+(li.length?askList(li,x=>`<li>${esc(x.it.name)} — ${x.units} sold, ${money(x.margin)}</li>`):' None right now.'); }
function askFind(q){
  const term=q.replace(/^(find|show|look up|search|about|tell me about)\s+/,'').replace(/[?.!]/g,'').trim();
  if(term.length<2) return null;
  const it=state.items.find(i=>i.name.toLowerCase().includes(term));
  if(it){ const mx=itemMetrics(it); return `<b>${esc(it.name)}</b> — food cost ${money(mx.cost)} (${pct(mx.fc)}), price ${money(mx.price)}, margin ${money(mx.margin)}, ${STATUS_LABEL[mx.status]}.${+it.unitsSold?` ${it.unitsSold} sold.`:''}`; }
  const ing=state.ingredients.find(i=>i.name.toLowerCase().includes(term));
  if(ing){ return `<b>${esc(ing.name)}</b> — ${esc(ing.category||'')}, ${money(+ing.packPrice||0)} / pack of ${(+ing.packQty||0).toLocaleString()} ${esc(ing.unit||'')}, unit cost ${money(unitCost(ing))}${(ing.yieldPct&&ing.yieldPct<100)?` (usable ${money(usableCost(ing))} at ${ing.yieldPct}% yield)`:''}.`; }
  return null;
}
function askAnswer(raw){
  const q=String(raw||'').toLowerCase().trim();
  const has=(...ks)=>ks.some(k=>q.includes(k));
  const m=state.items.map(it=>({it,...itemMetrics(it)})), priced=m.filter(x=>x.price>0);
  const t=state.settings.target;
  if(!q) return askGreet();
  if(/^(hi|hello|hey|salam|help|what can|who are)/.test(q)) return askGreet();
  if(has('over target','too high','expensive','high food cost','over budget','costly','too much')){
    const hi=priced.filter(x=>x.status==='high').sort((a,b)=>b.fc-a.fc);
    return hi.length? `${hi.length} item${hi.length>1?'s':''} over your ${pct(t)} target:`+askList(hi,x=>`<li><b>${esc(x.it.name)}</b> — ${pct(x.fc)} (margin ${money(x.margin)})</li>`)
      : `Good news — nothing is over your ${pct(t)} target.`;
  }
  if(has('watch','near target','borderline','close to')){
    const wt=priced.filter(x=>x.status==='watch'); return wt.length? `Near the limit:`+askList(wt,x=>`<li><b>${esc(x.it.name)}</b> ${pct(x.fc)}</li>`):'Nothing on the watch list.';
  }
  if(has('most profitable','best margin','highest margin','biggest margin','make the most','profit')){
    const top=[...priced].sort((a,b)=>b.margin-a.margin).slice(0,5);
    return `Top margin items:`+askList(top,x=>`<li><b>${esc(x.it.name)}</b> — ${money(x.margin)} margin (${pct(x.fc)})</li>`);
  }
  if(has('best seller','best-seller','popular','most sold','top seller','sell most','sells most')){
    const top=[...state.items].filter(i=>+i.unitsSold>0).sort((a,b)=>b.unitsSold-a.unitsSold).slice(0,5);
    return top.length? `Best sellers by units sold:`+askList(top,i=>`<li><b>${esc(i.name)}</b> — ${i.unitsSold} sold</li>`):'No units-sold data yet — add it on each menu item.';
  }
  if(has('star')) return askQuad('star');
  if(has('plowhorse','plow horse','plough')) return askQuad('plowhorse');
  if(has('puzzle')) return askQuad('puzzle');
  if(has(' dog','dogs')) return askQuad('dog');
  if(has('cheapest','lowest food cost','best food cost','healthiest','lowest fc')){
    const lo=[...priced].sort((a,b)=>a.fc-b.fc).slice(0,5); return `Healthiest food-cost items:`+askList(lo,x=>`<li><b>${esc(x.it.name)}</b> ${pct(x.fc)}</li>`);
  }
  if(has('average','avg','overall food cost','menu food cost')){
    if(!priced.length) return 'No priced items yet.';
    const avgFc=priced.reduce((a,x)=>a+x.fc,0)/priced.length, avgMg=priced.reduce((a,x)=>a+x.margin,0)/priced.length;
    return `Menu average food cost is <b>${pct(avgFc)}</b> (target ${pct(t)}), average margin <b>${money(avgMg)}</b> across ${priced.length} items.`;
  }
  if(has('category','categories','where','spend','money go','breakdown')){
    const cats=categoryTotals(), tot=cats.reduce((a,c)=>a+c.v,0)||1;
    return `Where your food cost goes:`+askList(cats.slice(0,6),c=>`<li><b>${esc(c.c)}</b> — ${money(c.v)} (${(c.v/tot*100).toFixed(0)}%)</li>`);
  }
  if(has('price rise','price increase','went up','more expensive','supplier','price up','gone up')){
    const ups=state.ingredients.filter(i=>+i.prevPackPrice>0 && +i.packPrice>=+i.prevPackPrice*1.05);
    return ups.length? `Recent price rises:`+askList(ups,i=>{const p=((+i.packPrice-+i.prevPackPrice)/+i.prevPackPrice*100);return `<li><b>${esc(i.name)}</b> +${p.toFixed(0)}% (${money(+i.prevPackPrice)} → ${money(+i.packPrice)})</li>`;}):'No ingredient price rises flagged.';
  }
  if(has('waste','variance','loss','shrink','missing stock')){
    const loss=varianceRows().filter(r=>r.cost>0.005), v=loss.reduce((a,r)=>a+r.cost,0);
    return loss.length? `Estimated loss / waste is <b>${money(v)}</b>. Biggest:`+askList([...loss].sort((a,b)=>b.cost-a.cost).slice(0,5),r=>`<li><b>${esc(r.i.name)}</b> — ${money(r.cost)}</li>`):'No loss detected. Enter stock counts in Stock & Variance to check.';
  }
  if(has('how many','number of','total items','count')) return `You have <b>${state.items.length}</b> menu items and <b>${state.ingredients.length}</b> ingredients.`;
  if(has('fix','improve','attention','problem','wrong')){
    const ins=smartInsights().filter(i=>i.sev==='crit'||i.sev==='warn').slice(0,5);
    return ins.length? `Here's what to look at:`+askList(ins,i=>`<li>${i.icon} <b>${esc(i.title)}</b></li>`):'Everything looks healthy right now. ✅';
  }
  const f=askFind(q); if(f) return f;
  return `I'm not sure about that one yet. I can answer things like <b>over target</b>, <b>most profitable</b>, <b>best sellers</b>, <b>where the money goes</b>, <b>price rises</b>, <b>waste</b>, or <b>find &lt;item&gt;</b>.`;
}
function askAdd(html, who){ const box=$('#askMsgs'); const d=document.createElement('div'); d.className='ask-msg '+(who||'bot');
  d.innerHTML = who==='me' ? esc(html) : html; box.appendChild(d); box.scrollTop=box.scrollHeight; }
function askSend(text){ const q=(text!=null?text:$('#askInput').value).trim(); if(!q) return;
  askAdd(q,'me'); $('#askInput').value=''; setTimeout(()=>askAdd(askAnswer(q),'bot'),120); }
function askOpen(){ const p=$('#askPanel'); p.classList.add('open');
  if(!$('#askMsgs').children.length){ askAdd(askGreet(),'bot'); $('#askChips').innerHTML=ASK_CHIPS.map(c=>`<button class="ask-chip">${esc(c)}</button>`).join('');
    $$('#askChips .ask-chip').forEach(b=>b.addEventListener('click',()=>askSend(b.textContent))); }
  setTimeout(()=>$('#askInput').focus(),60); }
function askClose(){ $('#askPanel').classList.remove('open'); }
$('#askFab').addEventListener('click',()=>{ const p=$('#askPanel'); p.classList.contains('open')?askClose():askOpen(); });
$('#askClose').addEventListener('click',askClose);
$('#askSend').addEventListener('click',()=>askSend());
$('#askInput').addEventListener('keydown',e=>{ if(e.key==='Enter') askSend(); });

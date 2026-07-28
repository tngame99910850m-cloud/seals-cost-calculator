/* JR,S Cost — DOM helpers, category colours, formatting, icons, toast, tooltips, charts */
const $  = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));

/* ---------- Category colours (categorical palette) ---------- */
const CAT_COLORS = {
  Meat:'var(--s8)', Dairy:'var(--s1)', Bakery:'var(--s4)', Produce:'var(--s5)',
  Frozen:'var(--s7)', Sauces:'var(--s6)', Beverage:'var(--s3)', Packaging:'var(--s2)'
};
const CAT_EMOJI = { Meat:'🥩', Dairy:'🧀', Bakery:'🍞', Produce:'🥬', Frozen:'🧊', Sauces:'🧴', Beverage:'🥤', Packaging:'📦' };
const catColor = c => CAT_COLORS[c] || 'var(--muted)';
const catEmoji = c => CAT_EMOJI[c] || '🍽️';

/* ---------- Categories (fixed + user-added custom ones) ---------- */
const FIXED_CATEGORIES = Object.keys(CAT_COLORS);
function allCategories(){
  const custom = (state.customCategories||[]);
  return [...FIXED_CATEGORIES, ...custom.filter(c=>!FIXED_CATEGORIES.some(f=>f.toLowerCase()===c.toLowerCase()))];
}
function addCategory(name){
  name = String(name||'').trim().slice(0,40);
  if(!name) return null;
  const existing = allCategories().find(c=>c.toLowerCase()===name.toLowerCase());
  if(existing) return existing;
  if(!state.customCategories) state.customCategories=[];
  state.customCategories.push(name);
  logEvent('data','Added category',name);
  save();
  return name;
}

/* ---------- Formatting ---------- */
const cur = () => state.settings.currency || 'QR';
const money = v => cur() + ' ' + (isFinite(v)?v:0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
const money0 = v => cur() + ' ' + Math.round(v||0).toLocaleString();
const pct = v => (v*100).toFixed(1) + '%';
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- Icons ---------- */
const IC = {
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>',
  del:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  box:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
};

/* ============================================================
   Tooltip
   ============================================================ */
const tt = $('#tt');
function bindTip(el, html){
  el.addEventListener('mouseenter', e=>{ tt.innerHTML=html; tt.style.opacity=1; posTip(e); });
  el.addEventListener('mousemove', posTip);
  el.addEventListener('mouseleave', ()=> tt.style.opacity=0 );
}
function posTip(e){
  const pad=12; let x=e.clientX+14, y=e.clientY-10;
  tt.style.left='0'; tt.style.top='0';
  const r=tt.getBoundingClientRect();
  if(x+r.width+pad>innerWidth) x=e.clientX-r.width-14;
  if(y+r.height+pad>innerHeight) y=innerHeight-r.height-pad;
  if(y<pad) y=pad;
  tt.style.left=x+'px'; tt.style.top=y+'px';
}

/* ============================================================
   Toast
   ============================================================ */
let toastT;
function toast(msg, isErr){
  const t=$('#toast');
  t.className='toast'+(isErr?' err':'');
  t.innerHTML=(isErr?'':IC.check)+'<span>'+esc(msg)+'</span>';
  requestAnimationFrame(()=>t.classList.add('show'));
  clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'), 2600);
}

/* ============================================================
   Chart helper — horizontal bars
   ============================================================ */
function hbars(rows, opts={}){
  // rows: [{label, value, display, cls, tip}]
  const max = opts.max || Math.max(1, ...rows.map(r=>r.value));
  let html = '<div class="hbars">';
  rows.forEach(r=>{
    const w = Math.max(1.5, Math.min(100, r.value/max*100));
    const disp = r.display!=null ? String(r.display) : '';
    const inside = w >= 22;   // narrow bars get their label placed just outside
    html += `<div class="hbar-row"><div class="hname" title="${esc(r.label)}">${esc(r.label)}</div>`
      + `<div class="hbar-track"><div class="hbar-fill ${r.cls||'f-seq'}" style="width:${w}%" data-tip="${esc(r.tip||'')}">${inside?disp:''}</div>`
      + `${(!inside && disp)?`<span class="hbar-out" style="left:calc(${w}% + 7px)">${disp}</span>`:''}</div></div>`;
  });
  if(opts.targetFrac!=null){
    const f = Math.max(0, Math.min(1, opts.targetFrac));
    html += `<div class="hbar-target" style="left: calc((var(--lblw) + 12px) + (100% - var(--lblw) - 12px) * ${f});"><span class="cap">${esc(opts.targetLabel||'target')}</span></div>`;
  }
  html += '</div>';
  return html;
}
function wireBars(root){
  $$('.hbar-fill[data-tip]', root).forEach(el=>{ const t=el.getAttribute('data-tip'); if(t) bindTip(el, t); });
}

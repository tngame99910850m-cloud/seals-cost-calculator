/* JR,S Cost — theme, search, sidebar, chrome badges */
/* ============================================================
   Chrome: theme, search, sidebar, footer
   ============================================================ */
let searchQ='';
$('#globalSearch').addEventListener('input',e=>{ searchQ=e.target.value.trim().toLowerCase();
  if(['menu','ingredients','recipes'].includes(currentView)) renderers[currentView](); });

function applyTheme(t){ document.documentElement.setAttribute('data-theme',t);
  $('#themeIcon').innerHTML = t==='dark'
    ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.2" y1="4.2" x2="5.6" y2="5.6"/><line x1="18.4" y1="18.4" x2="19.8" y2="19.8"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.2" y1="19.8" x2="5.6" y2="18.4"/><line x1="18.4" y1="5.6" x2="19.8" y2="4.2"/>'
    : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
  localStorage.setItem(THEME_KEY,t);
}
$('#themeBtn').addEventListener('click',()=>applyTheme(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark'));

function openSidebar(){ $('#sidebar').classList.add('open'); $('#sidebarBackdrop').classList.add('show'); }
function closeSidebar(){ $('#sidebar').classList.remove('open'); $('#sidebarBackdrop').classList.remove('show'); }
$('#menuBtn').addEventListener('click',openSidebar);
$('#sidebarBackdrop').addEventListener('click',closeSidebar);

function refreshChrome(){
  $('#footStats').textContent = `${state.items.length} items · ${state.ingredients.length} ingredients`;
  const attn=state.items.map(itemMetrics).filter(m=>m.status==='high'||m.status==='watch').length;
  const b=$('#attnBadge'); if(b){ if(attn){ b.style.display=''; b.textContent=attn; } else b.style.display='none'; }
  const al=alertCount(); const ab=$('#alertBadge'); if(ab){ if(al){ ab.style.display=''; ab.textContent=al; } else ab.style.display='none'; }
  const fab=$('#askFab'); if(fab){ fab.style.display = hasData()?'grid':'none'; if(!hasData()) askClose(); }
  renderNotifBadge();
}

$$('.nav-item[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));

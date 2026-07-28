/* JR,S Cost — notification bell + PWA install */
/* ============================================================
   Notifications bell (from alerts) + PWA install
   ============================================================ */
const NOTIF_KEY='fc_notif_seen';
let notifSeen=[]; try{ notifSeen=JSON.parse(localStorage.getItem(NOTIF_KEY)||'[]'); }catch(e){}
function notifItems(){ return computeAlerts().map(a=>({ key:a.title, sev:a.sev, title:a.title, desc:a.desc, icon:a.sev==='crit'?'🔴':'🟠', view:'alerts' })); }
function unreadCount(){ const items=notifItems(); return items.filter(n=>!notifSeen.includes(n.key)).length; }
function renderNotifBadge(){ const d=$('#notifDot'); if(!d) return; const n=unreadCount(); if(n){ d.style.display=''; d.textContent=n>9?'9+':n; } else d.style.display='none'; }
function renderNotifPanel(){ const items=notifItems(), list=$('#notifList');
  list.innerHTML = items.length ? items.map(n=>{ const unread=!notifSeen.includes(n.key);
    return `<div class="notif-item ${unread?'unread':''}" data-view="${n.view}"><div class="notif-ic" style="background:${n.sev==='crit'?'rgba(208,59,59,.13)':'rgba(250,178,25,.16)'}">${n.icon}</div><div><div class="notif-tt">${esc(n.title)}</div><div class="notif-ds">${esc(n.desc)}</div></div></div>`; }).join('')
    : '<div class="notif-empty">✅ All clear — nothing needs attention.</div>';
  $$('#notifList .notif-item[data-view]').forEach(b=>b.addEventListener('click',()=>{ closeNotif(); setView(b.dataset.view); })); }
function openNotif(){ renderNotifPanel(); $('#notifPanel').classList.add('open'); }
function closeNotif(){ $('#notifPanel').classList.remove('open'); }
$('#notifBtn').addEventListener('click',e=>{ e.stopPropagation(); $('#notifPanel').classList.contains('open')?closeNotif():openNotif(); });
$('#notifClear').addEventListener('click',()=>{ notifSeen=notifItems().map(n=>n.key); localStorage.setItem(NOTIF_KEY,JSON.stringify(notifSeen.slice(-300))); renderNotifBadge(); renderNotifPanel(); });
document.addEventListener('click',e=>{ if(!e.target.closest('.notif-wrap')) closeNotif(); });

let deferredPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferredPrompt=e; const b=$('#installBtn'); if(b) b.style.display='grid'; });
$('#installBtn').addEventListener('click',async()=>{ if(!deferredPrompt) return; deferredPrompt.prompt(); try{ await deferredPrompt.userChoice; }catch(e){} deferredPrompt=null; $('#installBtn').style.display='none'; });
window.addEventListener('appinstalled',()=>{ const b=$('#installBtn'); if(b) b.style.display='none'; toast('App installed'); });

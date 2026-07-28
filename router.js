/* JR,S Cost — view titles, navigation, empty state */
const TITLES = {
  dashboard:['Dashboard','Food cost, margins and menu performance'],
  menu:['Menu Items','Food cost, price, margin and status per item'],
  recipes:['Recipes','What goes into each menu item'],
  ingredients:['Ingredients','Pack sizes and unit costs'],
  categories:['Categories','Where your food cost is spent'],
  reports:['Reports','Menu performance summaries you can export'],
  alerts:['Alerts','Items and ingredients that need attention'],
  suppliers:['Suppliers','Spend and price changes by supplier'],
  variance:['Stock & Variance','Theoretical vs actual usage — find loss & waste'],
  history:['History','A log of every change to your data'],
  inventory:['Inventory Requests','Stock in/out requests with dual warehouse & admin approval'],
  team:['Team','Who can sign in, and what they can do'],
  roles:['Roles & Permissions','What each role can see and edit'],
  audit:['Audit','Security and admin activity'],
  import:['Import Excel','Upload your Food Cost workbook'],
  settings:['Settings','Targets, currency and data']
};
let currentView='dashboard';
const renderers = {};  // filled by each views/*.js file
function setView(v){
  if(ADMIN_VIEWS.includes(v) && !isAdmin()) v='dashboard';        // admin-only
  const sec0=VIEW_SECTION[v];
  if(sec0 && rolesActive() && !canViewSection(sec0)) v='dashboard'; // hidden section
  if(v!=='recipes') sandbox=null;                                  // sandbox is per-visit
  currentView=v;
  $$('.nav-item[data-view]').forEach(b=>b.classList.toggle('active', b.dataset.view===v));
  $$('.view').forEach(s=>s.classList.remove('active'));
  $('#view-'+v).classList.add('active');
  $('#pageTitle').textContent = TITLES[v][0];
  $('#pageSub').textContent = TITLES[v][1];
  const add=$('#addBtn');
  const addable = {menu:'Add Item', ingredients:'Add Ingredient', recipes:'Add Recipe', categories:'Add Ingredient'};
  if(addable[v] && canEdit()){ add.style.display=''; $('.btn-label',add).textContent=addable[v]; }
  else add.style.display='none';
  renderers[v]();
  closeSidebar();
  window.scrollTo(0,0);
}
function rerender(){ renderers[currentView](); refreshChrome(); }

/* ---------- Empty state ---------- */
function emptyState(msg){
  return `<div class="table-card"><div class="empty">
    ${IC.box.replace('stroke-width="1.7"','stroke-width="1.5"')}
    <h3>No data yet</h3>
    <p>${esc(msg)}</p>
    <div>
      <button class="btn primary" onclick="setView('import')">${IC.plus} Import Excel</button>
      <button class="btn" onclick="loadSample()">Load sample menu</button>
    </div>
  </div></div>`;
}

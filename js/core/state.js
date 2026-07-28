/* JR,S Cost — persistence, sample data, activity log */
const DATA_KEY = 'fc_data_v1';
const THEME_KEY = 'fc_theme';

/* ---------- Sample data (mirrors JR,S_Cost.xlsx) ---------- */
// [name, category, packQty, unit, packPrice, yield%]
const SAMPLE_INGREDIENTS = [
  ['Beef Patty 150g','Meat',40,'pc',220,100],['Beef Bacon','Meat',1000,'g',55,100],
  ['Chicken Breast Fillet','Meat',5000,'g',140,95],['Chicken Nuggets','Frozen',1000,'g',30,100],
  ['Sesame Burger Bun','Bakery',48,'pc',48,100],['Brioche Bun','Bakery',36,'pc',54,100],
  ['Cheddar Slice','Dairy',84,'pc',42,100],['Cheese Sauce','Dairy',1000,'g',22,100],
  ['Milk','Dairy',1000,'ml',5,100],['Vanilla Ice-Cream Mix','Dairy',4000,'ml',48,100],
  ['Iceberg Lettuce','Produce',1000,'g',8,85],['Tomato','Produce',1000,'g',6,90],
  ['Onion','Produce',1000,'g',4,88],['Pickles','Produce',2000,'g',24,100],
  ['Potato Fries','Frozen',2500,'g',22,100],['Signature Burger Sauce','Sauces',1000,'ml',18,100],
  ['Ketchup','Sauces',5000,'ml',40,100],['Mayonnaise','Sauces',5000,'ml',45,100],
  ['BBQ Sauce','Sauces',1000,'ml',16,100],['Chocolate Syrup','Sauces',2000,'ml',30,100],
  ['Cooking Oil','Sauces',10000,'ml',90,100],['Cola Syrup (BIB)','Beverage',20000,'ml',160,100],
  ['Coffee Beans','Beverage',1000,'g',70,100],['Burger Box','Packaging',500,'pc',75,100],
  ['Fries Cup','Packaging',1000,'pc',60,100],['Drink Cup + Lid','Packaging',1000,'pc',80,100],
  ['Napkin','Packaging',5000,'pc',25,100]
];
// [name, price, lines, unitsSold]
const SAMPLE_ITEMS = [
  ['Classic Cheeseburger',22,[['Sesame Burger Bun',1,'pc'],['Beef Patty 150g',1,'pc'],['Cheddar Slice',1,'pc'],['Iceberg Lettuce',15,'g'],['Tomato',20,'g'],['Onion',10,'g'],['Pickles',10,'g'],['Signature Burger Sauce',15,'ml'],['Ketchup',10,'ml'],['Burger Box',1,'pc'],['Napkin',2,'pc']],320],
  ['Double Beef Burger',32,[['Brioche Bun',1,'pc'],['Beef Patty 150g',2,'pc'],['Cheddar Slice',2,'pc'],['Iceberg Lettuce',15,'g'],['Tomato',20,'g'],['Onion',10,'g'],['Signature Burger Sauce',20,'ml'],['Burger Box',1,'pc'],['Napkin',2,'pc']],210],
  ['Crispy Chicken Burger',26,[['Brioche Bun',1,'pc'],['Chicken Breast Fillet',140,'g'],['Cheddar Slice',1,'pc'],['Iceberg Lettuce',20,'g'],['Mayonnaise',15,'ml'],['Pickles',10,'g'],['Cooking Oil',20,'ml'],['Burger Box',1,'pc'],['Napkin',2,'pc']],180],
  ['Grilled Chicken Burger',25,[['Sesame Burger Bun',1,'pc'],['Chicken Breast Fillet',140,'g'],['Iceberg Lettuce',20,'g'],['Tomato',20,'g'],['Mayonnaise',15,'ml'],['BBQ Sauce',10,'ml'],['Burger Box',1,'pc'],['Napkin',2,'pc']],90],
  ['Bacon Cheeseburger',30,[['Brioche Bun',1,'pc'],['Beef Patty 150g',1,'pc'],['Beef Bacon',30,'g'],['Cheddar Slice',1,'pc'],['Iceberg Lettuce',15,'g'],['Tomato',15,'g'],['Signature Burger Sauce',15,'ml'],['Burger Box',1,'pc'],['Napkin',2,'pc']],150],
  ['Regular Fries',10,[['Potato Fries',130,'g'],['Cooking Oil',15,'ml'],['Fries Cup',1,'pc'],['Ketchup',15,'ml']],400],
  ['Loaded Cheese Fries',18,[['Potato Fries',150,'g'],['Cheese Sauce',40,'g'],['Beef Bacon',20,'g'],['Cooking Oil',15,'ml'],['Fries Cup',1,'pc']],120],
  ['Chicken Nuggets (6pc)',16,[['Chicken Nuggets',120,'g'],['Cooking Oil',20,'ml'],['Fries Cup',1,'pc'],['BBQ Sauce',20,'ml']],160],
  ['Vanilla Milkshake',15,[['Vanilla Ice-Cream Mix',200,'ml'],['Milk',100,'ml'],['Drink Cup + Lid',1,'pc']],140],
  ['Chocolate Milkshake',16,[['Vanilla Ice-Cream Mix',200,'ml'],['Milk',100,'ml'],['Chocolate Syrup',30,'ml'],['Drink Cup + Lid',1,'pc']],130],
  ['Soft Drink (Cola)',7,[['Cola Syrup (BIB)',40,'ml'],['Drink Cup + Lid',1,'pc']],500],
  ['Hot Coffee',12,[['Coffee Beans',12,'g'],['Milk',50,'ml'],['Drink Cup + Lid',1,'pc']],110]
];
function buildSample(){
  const ingredients = SAMPLE_INGREDIENTS.map(r => ({
    id: uid(), name:r[0], category:r[1], packQty:r[2], unit:r[3], packPrice:r[4], yieldPct:r[5]||100
  }));
  const items = SAMPLE_ITEMS.map(r => ({
    id: uid(), name:r[0], sellingPrice:r[1], unitsSold:r[3]||0,
    lines: r[2].map(l => ({ ingredient:l[0], qty:l[1], unit:l[2] }))
  }));
  return { ingredients, items, settings:{ target:0.30, watch:0.03, currency:'QR' }, roleDefs:[], log:[] };
}

/* ---------- State ---------- */
let state = load();
function load(){
  try { const raw = localStorage.getItem(DATA_KEY); if(raw) return migrate(JSON.parse(raw)); } catch(e){}
  return migrate({ ingredients:[], items:[], settings:{ target:0.30, watch:0.03, currency:'QR' } });
}
function safeCur(v){ return (String(v==null?'':v).replace(/[^\w$€£¥₹.\- ]/g,'').trim().slice(0,6) || 'QR'); }
function safeRoleName(v){ return String(v==null?'':v).replace(/[^\w \-]/g,'').trim().slice(0,24); }
function migrate(s){
  s.settings = Object.assign({ target:0.30, watch:0.03, currency:'QR' }, s.settings||{});
  s.settings.currency = safeCur(s.settings.currency);          // never trust stored/synced text in HTML
  s.ingredients = (s.ingredients||[]).map(i=>({ yieldPct:100, stock:{begin:0,purchases:0,end:0}, ...i,
    stock: Object.assign({begin:0,purchases:0,end:0}, i.stock||{}) }));
  s.items = (s.items||[]).map(it=>({ unitsSold:0, ...it }));
  s.roleDefs = (Array.isArray(s.roleDefs) ? s.roleDefs : []).filter(r=>r&&r.name)
    .map(r=>({ name:safeRoleName(r.name), perms:r.perms||{} }));
  s.customCategories = (Array.isArray(s.customCategories) ? s.customCategories : [])
    .filter(c=>typeof c==='string' && c.trim()).map(c=>c.trim().slice(0,40)).slice(0,50);
  s.invRequests = (Array.isArray(s.invRequests) ? s.invRequests : []).filter(r=>r&&r.id).map(r=>({
    id:r.id, type: r.type==='out'?'out':'in',
    status:['pending','review','completed','rejected'].includes(r.status)?r.status:'pending',
    requestorName:String(r.requestorName||'').slice(0,80), requestorTitle:String(r.requestorTitle||'').slice(0,80),
    department:String(r.department||'').slice(0,80), location:String(r.location||'').slice(0,120),
    items:(Array.isArray(r.items)?r.items:[]).filter(x=>x&&x.ingredient)
      .map(x=>({ingredient:String(x.ingredient).slice(0,80),qty:+x.qty||0,unit:String(x.unit||'').slice(0,12),
        price:+x.price||0, cost:+x.cost||0})),
    note:String(r.note||'').slice(0,300),
    createdBy:String(r.createdBy||'local').slice(0,120), createdAt:+r.createdAt||Date.now(),
    approvals:(Array.isArray(r.approvals)?r.approvals:[]).slice(0,2)
      .map(a=>({by:String((a&&a.by)||'').slice(0,120), at:+(a&&a.at)||Date.now()})),
    rejectedBy: r.rejectedBy?String(r.rejectedBy).slice(0,120):null, rejectedAt:+r.rejectedAt||null
  }));
  s.log = Array.isArray(s.log) ? s.log.slice(0,400) : [];
  return s;
}
/* ---- Activity log (History = data changes · Audit = admin/security) ---- */
function logEvent(cat, action, detail){
  if(!state.log) state.log=[];
  state.log.unshift({ id:uid(), ts:Date.now(),
    user:(signedIn()&&session.user&&session.user.email)||'local', cat, action, detail:detail||'' });
  state.log = state.log.slice(0,400);
  if(['history','audit'].includes(currentView)) renderers[currentView]();
}
function save(){ localStorage.setItem(DATA_KEY, JSON.stringify(state)); refreshChrome(); scheduleCloudPush(); }
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
const hasData = () => state.items.length || state.ingredients.length;

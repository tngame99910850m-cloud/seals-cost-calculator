/* JR,S Cost — Excel/CSV import, JSON backup, CSV export */
/* ============================================================
   Import / Export
   ============================================================ */
window.loadSample=()=>{
  if(!requireEdit()) return;
  if(hasData() && !confirm('Replace current data with the sample menu?')) return;
  state=buildSample(); logEvent('data','Loaded sample menu',''); save(); rerender(); setView('dashboard'); toast('Sample menu loaded');
};
window.clearAll=()=>{ if(!requireEdit()) return; if(!confirm('Delete ALL data? This cannot be undone.')) return;
  logEvent('data','Cleared all data','');
  state={ingredients:[],items:[],settings:state.settings,roleDefs:state.roleDefs||[],log:state.log||[]}; save(); rerender(); toast('All data cleared'); };
window.exportJSON=()=>{
  const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
  downloadBlob(blob,'jrs-cost-backup.json'); toast('Backup exported');
};
window.exportMenu=()=>exportCSV('menu-items.csv',
  ['Menu Item','Ingredients','Units Sold','Food Cost','Selling Price','Food Cost %','Margin','Markup','Status'],
  state.items.map(it=>{ const m=itemMetrics(it); return [it.name,(it.lines||[]).length,it.unitsSold||0,m.cost.toFixed(3),m.price.toFixed(2),(m.fc*100).toFixed(2)+'%',m.margin.toFixed(3),(m.markup||0).toFixed(2),STATUS_LABEL[m.status]]; }));
window.exportIngredients=()=>exportCSV('ingredients.csv',
  ['Ingredient','Category','Supplier','Pack Qty','Unit','Pack Price','Unit Cost','Yield %'],
  state.ingredients.map(i=>[i.name,i.category||'',i.supplier||'',i.packQty||0,i.unit||'',(+i.packPrice||0).toFixed(2),unitCost(i).toFixed(4),i.yieldPct||100]));
window.exportRecipes=()=>{ const rows=[]; state.items.forEach(it=>(it.lines||[]).forEach(l=>{ const ing=ingByName(l.ingredient);
  rows.push([it.name,l.ingredient,ing?ing.category:'',l.qty,l.unit||'',unitCost(ing).toFixed(4),lineCost(l).toFixed(3)]); }));
  exportCSV('recipes.csv',['Menu Item','Ingredient','Category','Qty','Unit','Unit Cost','Line Cost'],rows); };
function restoreJSON(file){
  if(!requireEdit()) return;
  const r=new FileReader();
  r.onload=()=>{ try{ const d=JSON.parse(r.result); if(!d.items&&!d.ingredients) throw 0;
    state=migrate(d); save(); rerender(); setView('dashboard'); toast('Backup restored'); }
    catch(e){ toast('Not a valid backup file',true); } };
  r.readAsText(file);
}
const csvCell=v=>{ v=String(v==null?'':v); return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; };
function exportCSV(name, headers, rows){
  const lines=[headers.map(csvCell).join(',')].concat(rows.map(r=>r.map(csvCell).join(',')));
  downloadBlob(new Blob(['﻿'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}), name); toast('Exported '+name);
}
const fmtTime=ts=>{ const d=new Date(ts); return d.toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}); };
const IC_DL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:15px;height:15px"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
const IC_KEY='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3 20 3l1.5 1.5-2 2 2 2-3 3-2-2-2 2"/></svg>';
const IC_MAIL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/></svg>';
function downloadBlob(blob,name){
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('#fileInput').addEventListener('change',e=>{ const f=e.target.files[0]; if(f) importFile(f); e.target.value=''; });

async function importFile(file){
  if(!requireEdit()) return;
  const name=(file.name||'').toLowerCase();
  try{
    let sheets;
    if(name.endsWith('.csv')) sheets={ 'CSV':parseCSV(await file.text()) };
    else sheets=await parseXLSX(await file.arrayBuffer());
    const res=applyImport(sheets);
    logEvent('data','Imported Excel',`${res.items} items · ${res.ings} ingredients`);
    save(); rerender(); setView('dashboard');
    toast(`Imported ${res.items} items · ${res.ings} ingredients`);
  }catch(err){ console.error(err); toast('Could not read that file — '+(err.message||'unknown error'),true); }
}

/* ---- Menu-only import (merge: add/update items, keep ingredients) ---- */
$('#menuFileInput').addEventListener('change',e=>{ const f=e.target.files[0]; if(f) importMenuFile(f); e.target.value=''; });
function menuHeaderRow(sheet){
  for(let i=0;i<Math.min(sheet.length,14);i++){
    const low=sheet[i].map(c=>String(c||'').toLowerCase());
    const hasName=low.some(c=>c.includes('menu item')||c==='item'||c.includes('item name')||c.includes('menu'));
    if(hasName && low.some(c=>c)) return i;
  }
  return -1;
}
function extractMenu(sheets){
  const itemIndex={}, items=[], priceByName={};
  // prices/names from any sheet that has a menu-item column
  Object.values(sheets).forEach(sheet=>{
    if(!sheet||!sheet.length) return;
    const h=menuHeaderRow(sheet); if(h<0) return;
    const col=colMap(sheet[h]);
    const cN=col('menu item','item name','item'), cP=col('selling price','sell price','price');
    if(cN<0) return;
    for(let r=h+1;r<sheet.length;r++){ const nm=String(sheet[r][cN]||'').trim();
      if(!nm||/^menu average|^blank|^key|^ingredient/i.test(nm)) continue;
      if(cP>=0 && sheet[r][cP]!=='' && sheet[r][cP]!=null) priceByName[nm]=numOf(sheet[r][cP]);
      else if(!(nm in priceByName)) priceByName[nm]=0;
    }
  });
  // recipe lines, if a Recipes sheet is present
  const rs=findSheet(sheets,'recipe');
  if(rs){ const h=headerRow(rs,['menu item','ingredient']);
    if(h>=0){ const col=colMap(rs[h]);
      const cItem=col('menu item','item'), cIng=col('ingredient'), cQty=col('qty','quantity'), cUnit=col('unit');
      for(let r=h+1;r<rs.length;r++){ const row=rs[r];
        const item=String(row[cItem]||'').trim(), ing=String(row[cIng]||'').trim();
        if(!item||/^blank/i.test(item)||!ing) continue;
        if(!itemIndex[item]){ itemIndex[item]={name:item,sellingPrice:priceByName[item]||0,lines:[]}; items.push(itemIndex[item]); }
        itemIndex[item].lines.push({ingredient:ing,qty:numOf(row[cQty]),unit:String(row[cUnit]||'').trim()});
      }
    }
  }
  // add any priced items that had no recipe lines
  Object.keys(priceByName).forEach(nm=>{ if(!itemIndex[nm]){ const it={name:nm,sellingPrice:priceByName[nm]||0,lines:[]}; itemIndex[nm]=it; items.push(it); } });
  return items;
}
async function importMenuFile(file){
  if(!requireEdit()) return;
  const name=(file.name||'').toLowerCase();
  try{
    let sheets;
    if(name.endsWith('.csv')) sheets={ 'CSV':parseCSV(await file.text()) };
    else sheets=await parseXLSX(await file.arrayBuffer());
    const incoming=extractMenu(sheets);
    if(!incoming.length) throw new Error('no menu items found — need a “Menu Item” column (and a price)');
    let added=0, updated=0;
    incoming.forEach(ni=>{
      const ex=state.items.find(i=>i.name.trim().toLowerCase()===ni.name.trim().toLowerCase());
      if(ex){ if(ni.sellingPrice) ex.sellingPrice=ni.sellingPrice; if(ni.lines&&ni.lines.length){ ex.lines=ni.lines; delete ex.importedCost; } updated++; }
      else { state.items.push({id:uid(),name:ni.name,sellingPrice:ni.sellingPrice||0,lines:ni.lines||[]}); added++; }
    });
    logEvent('data','Imported menu items', added+' added · '+updated+' updated');
    save(); rerender(); setView('menu');
    toast(`Menu import: ${added} added · ${updated} updated`);
  }catch(err){ console.error(err); toast('Could not import — '+(err.message||'unknown error'),true); }
}

/* ---- Ingredient / supplier-price bulk import (merge: add/update, keep recipes) ---- */
$('#ingFileInput').addEventListener('change',e=>{ const f=e.target.files[0]; if(f) importIngredientsFile(f); e.target.value=''; });
function extractIngredients(sheets){
  const out=[];
  Object.values(sheets).forEach(sheet=>{ if(!sheet||!sheet.length) return;
    let h=-1; for(let i=0;i<Math.min(sheet.length,14);i++){ const low=sheet[i].map(c=>String(c||'').toLowerCase());
      if(low.some(c=>c.includes('ingredient')||c==='name'||c.includes('item name'))){ h=i; break; } }
    if(h<0) return;
    const col=colMap(sheet[h]);
    const cN=col('ingredient','item name','name'), cCat=col('category'), cQ=col('pack qty','pack quantity','pack q'),
      cU=col('unit'), cP=col('pack price','price'), cUC=col('unit cost'), cY=col('yield'), cSup=col('supplier','vendor');
    if(cN<0) return;
    for(let r=h+1;r<sheet.length;r++){ const nm=String(sheet[r][cN]||'').trim();
      if(!nm||/^blank|^ingredient$/i.test(nm)) continue;
      const rec={name:nm};
      const put=(c,k,txt)=>{ if(c>=0 && sheet[r][c]!=='' && sheet[r][c]!=null) rec[k]= txt? String(sheet[r][c]).trim() : numOf(sheet[r][c]); };
      put(cCat,'category',true); put(cU,'unit',true); put(cQ,'packQty'); put(cP,'packPrice'); put(cUC,'unitCost'); put(cY,'yieldPct'); put(cSup,'supplier',true);
      out.push(rec);
    }
  });
  return out;
}
async function importIngredientsFile(file){
  if(!requireEdit()) return;
  const name=(file.name||'').toLowerCase();
  try{
    let sheets; if(name.endsWith('.csv')) sheets={CSV:parseCSV(await file.text())}; else sheets=await parseXLSX(await file.arrayBuffer());
    const inc=extractIngredients(sheets);
    if(!inc.length) throw new Error('no ingredient rows found — need an “Ingredient” column (and a price)');
    let added=0, updated=0, priceUp=0;
    inc.forEach(ni=>{ const ex=state.ingredients.find(i=>i.name.trim().toLowerCase()===ni.name.trim().toLowerCase());
      if(ex){ if(ni.packPrice!=null && (+ex.packPrice||0)!==ni.packPrice){ ex.prevPackPrice=+ex.packPrice||0; if(ni.packPrice>ex.prevPackPrice) priceUp++; }
        ['category','packQty','unit','packPrice','unitCost','yieldPct','supplier'].forEach(k=>{ if(ni[k]!=null) ex[k]=ni[k]; }); updated++; }
      else { state.ingredients.push({ id:uid(), yieldPct:100, category:'Other', unit:'', packQty:0, packPrice:0, ...ni }); added++; }
    });
    logEvent('data','Imported ingredient prices', added+' added · '+updated+' updated · '+priceUp+' increase(s)');
    save(); rerender(); setView('ingredients');
    toast(`Ingredients: ${added} added · ${updated} updated`+(priceUp?` · ${priceUp} price rise(s) → see Alerts`:''));
  }catch(err){ console.error(err); toast('Could not import — '+(err.message||'unknown error'),true); }
}

/* ---- CSV ---- */
function parseCSV(text){
  const rows=[]; let row=[],cell='',q=false;
  for(let i=0;i<text.length;i++){ const c=text[i];
    if(q){ if(c==='"'){ if(text[i+1]==='"'){cell+='"';i++;} else q=false; } else cell+=c; }
    else { if(c==='"') q=true; else if(c===','){ row.push(cell); cell=''; }
      else if(c==='\n'){ row.push(cell); rows.push(row); row=[]; cell=''; }
      else if(c==='\r'){} else cell+=c; } }
  if(cell.length||row.length){ row.push(cell); rows.push(row); }
  return rows;
}

/* ---- XLSX (native, no libraries) ---- */
async function inflateRaw(bytes){
  if(!bytes.length) return new Uint8Array(0);
  if(typeof DecompressionStream==='undefined') throw new Error('this browser cannot unzip .xlsx — try Chrome/Edge or export the sheet as CSV');
  const ds=new DecompressionStream('deflate-raw');
  const ab=await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(ab);
}
async function parseXLSX(buf){
  const dv=new DataView(buf), u8=new Uint8Array(buf), dec=new TextDecoder();
  // locate End Of Central Directory
  let eocd=-1;
  for(let i=u8.length-22;i>=0 && i>=u8.length-22-65536;i--){ if(dv.getUint32(i,true)===0x06054b50){ eocd=i; break; } }
  if(eocd<0) throw new Error('not a valid .xlsx (zip) file');
  const count=dv.getUint16(eocd+10,true), cdOff=dv.getUint32(eocd+16,true);
  const files={}; let p=cdOff;
  for(let n=0;n<count;n++){
    if(dv.getUint32(p,true)!==0x02014b50) break;
    const method=dv.getUint16(p+10,true), compSize=dv.getUint32(p+20,true);
    const nameLen=dv.getUint16(p+28,true), extraLen=dv.getUint16(p+30,true), commLen=dv.getUint16(p+32,true);
    const lho=dv.getUint32(p+42,true);
    const nm=dec.decode(u8.subarray(p+46,p+46+nameLen));
    files[nm]={method,compSize,lho};
    p+=46+nameLen+extraLen+commLen;
  }
  async function read(nm){
    const f=files[nm]; if(!f) return null;
    const nameLen=dv.getUint16(f.lho+26,true), extraLen=dv.getUint16(f.lho+28,true);
    const start=f.lho+30+nameLen+extraLen;
    const comp=u8.subarray(start,start+f.compSize);
    const raw=f.method===0?comp:await inflateRaw(comp);
    return dec.decode(raw);
  }
  const XP=s=>new DOMParser().parseFromString(s,'application/xml');
  // shared strings
  let shared=[];
  const ssXml=await read('xl/sharedStrings.xml');
  if(ssXml){ const doc=XP(ssXml);
    shared=Array.from(doc.getElementsByTagName('si')).map(si=>
      Array.from(si.getElementsByTagName('t')).map(t=>t.textContent).join('')); }
  // workbook: sheet name -> rId ; rels: rId -> target
  const wbXml=await read('xl/workbook.xml'); const relXml=await read('xl/_rels/workbook.xml.rels');
  const rel={}; if(relXml){ Array.from(XP(relXml).getElementsByTagName('Relationship')).forEach(r=>{ rel[r.getAttribute('Id')]=r.getAttribute('Target'); }); }
  const sheets={};
  if(wbXml){
    const sels=Array.from(XP(wbXml).getElementsByTagName('sheet'));
    for(const s of sels){
      const nm=s.getAttribute('name');
      const rid=s.getAttribute('r:id')||s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
      let tgt=rel[rid]||('worksheets/sheet'+(sels.indexOf(s)+1)+'.xml');
      if(tgt && !tgt.startsWith('xl/')) tgt='xl/'+tgt.replace(/^\/?/,'');
      const xml=await read(tgt); if(xml) sheets[nm]=parseSheet(XP(xml),shared);
    }
  }
  return sheets;
}
function colToIdx(ref){ let s=ref.replace(/[0-9]/g,''),n=0; for(let i=0;i<s.length;i++) n=n*26+(s.charCodeAt(i)-64); return n-1; }
function parseSheet(doc,shared){
  const rows=[];
  Array.from(doc.getElementsByTagName('row')).forEach(r=>{
    const arr=[];
    Array.from(r.getElementsByTagName('c')).forEach(c=>{
      const ref=c.getAttribute('r')||''; const ci=ref?colToIdx(ref):arr.length;
      const t=c.getAttribute('t'); let v='';
      if(t==='s'){ const vEl=c.getElementsByTagName('v')[0]; if(vEl) v=shared[+vEl.textContent]||''; }
      else if(t==='inlineStr'){ const is=c.getElementsByTagName('t')[0]; v=is?is.textContent:''; }
      else { const vEl=c.getElementsByTagName('v')[0]; v=vEl?vEl.textContent:''; }
      arr[ci]=v;
    });
    rows.push(arr);
  });
  return rows;
}

/* ---- Map parsed sheets into the data model ---- */
function findSheet(sheets,kw){
  const keys=Object.keys(sheets);
  const hit=keys.find(k=>k.toLowerCase().includes(kw));
  return hit?sheets[hit]:null;
}
function headerRow(rows,needles){
  for(let i=0;i<Math.min(rows.length,12);i++){
    const low=rows[i].map(c=>String(c||'').toLowerCase());
    if(needles.every(n=>low.some(c=>c.includes(n)))) return i;
  }
  return -1;
}
function colMap(headerCells){
  // keep the FIRST occurrence of each header (sheets can repeat a header, e.g. a
  // helper "Category" summary column to the right of the real data column)
  const m={}; headerCells.forEach((c,i)=>{ const k=String(c||'').toLowerCase().trim(); if(k && !(k in m)) m[k]=i; });
  return (...names)=>{
    for(const n of names){ if(n in m) return m[n]; }                              // exact header wins
    for(const n of names){ for(const key in m){ if(key.includes(n)) return m[key]; } } // then substring
    return -1;
  };
}
const numOf=v=>{ const n=parseFloat(String(v==null?'':v).replace(/[^0-9.\-]/g,'')); return isNaN(n)?0:n; };

function applyImport(sheets){
  const ingredients=[], items=[]; const itemIndex={};
  let target=state.settings.target;

  // --- Ingredients ---
  const is=findSheet(sheets,'ingredient');
  if(is){
    const h=headerRow(is,['ingredient','pack']);
    if(h>=0){ const col=colMap(is[h]);
      const cName=col('ingredient'), cCat=col('category'), cQty=col('pack qty','pack quantity','pack q'),
        cUnit=col('unit'), cPrice=col('pack price','pack pr'), cUC=col('unit cost'), cY=col('yield'), cSup=col('supplier','vendor');
      for(let r=h+1;r<is.length;r++){ const row=is[r]; const name=String(row[cName]||'').trim();
        if(!name || /^blank/i.test(name)) continue;
        ingredients.push({ id:uid(), name, category:String(row[cCat]||'').trim()||'Other',
          packQty:numOf(row[cQty]), unit:String(row[cUnit]||'').trim(),
          packPrice:numOf(row[cPrice]), unitCost: cUC>=0 && row[cUC]!=='' ? numOf(row[cUC]) : undefined,
          yieldPct: cY>=0 && row[cY]!=='' ? Math.max(1,Math.min(100,numOf(row[cY]))) : 100,
          supplier: cSup>=0 ? String(row[cSup]||'').trim() : '' }); }
    }
  }

  // --- Food Cost sheet: prices + target ---
  const fs=findSheet(sheets,'food cost') || findSheet(sheets,'cost');
  const priceByName={}, costByName={}, unitsByName={};
  if(fs){
    // target: find a cell containing 'target' then nearest numeric on the row
    for(let i=0;i<Math.min(fs.length,10);i++){ const row=fs[i];
      const idx=row.findIndex(c=>/target food cost/i.test(String(c||'')));
      if(idx>=0){ for(let j=idx+1;j<row.length;j++){ const n=numOf(row[j]); if(row[j]!=='' && n>0){ target=n>1?n/100:n; break; } } }
    }
    const h=headerRow(fs,['menu item','selling']);
    if(h>=0){ const col=colMap(fs[h]);
      const cName=col('menu item','item'), cPrice=col('selling price','selling'), cCost=col('food cost (','food cost'),
        cUnits=col('units sold','qty sold','units','sold');
      for(let r=h+1;r<fs.length;r++){ const row=fs[r]; const name=String(row[cName]||'').trim();
        if(!name || /^menu average|^blank|^key/i.test(name)) continue;
        priceByName[name]=numOf(row[cPrice]);
        if(cCost>=0) costByName[name]=numOf(row[cCost]);
        if(cUnits>=0 && row[cUnits]!=='') unitsByName[name]=numOf(row[cUnits]);
      }
    }
  }

  // --- Recipes: lines grouped by menu item ---
  const rs=findSheet(sheets,'recipe');
  if(rs){
    const h=headerRow(rs,['menu item','ingredient']);
    if(h>=0){ const col=colMap(rs[h]);
      const cItem=col('menu item','item'), cIng=col('ingredient'), cQty=col('qty','quantity'), cUnit=col('unit');
      for(let r=h+1;r<rs.length;r++){ const row=rs[r];
        const item=String(row[cItem]||'').trim(), ing=String(row[cIng]||'').trim();
        if(!item || /^blank/i.test(item) || !ing) continue;
        if(!itemIndex[item]){ itemIndex[item]={ id:uid(), name:item, sellingPrice:priceByName[item]||0, lines:[] }; items.push(itemIndex[item]); if(costByName[item]) itemIndex[item].importedCost=costByName[item]; }
        itemIndex[item].lines.push({ ingredient:ing, qty:numOf(row[cQty]), unit:String(row[cUnit]||'').trim() });
      }
    }
  }
  // items present only in Food Cost sheet (no recipe lines)
  Object.keys(priceByName).forEach(name=>{ if(!itemIndex[name]){ const it={id:uid(),name,sellingPrice:priceByName[name]||0,lines:[]}; if(costByName[name]) it.importedCost=costByName[name]; items.push(it); itemIndex[name]=it; } });
  // attach units sold where the sheet provided it
  Object.keys(unitsByName).forEach(name=>{ if(itemIndex[name]) itemIndex[name].unitsSold=unitsByName[name]; });

  if(!ingredients.length && !items.length) throw new Error('no Ingredients / Recipes / Food Cost sheets found');
  state.ingredients = ingredients.length?ingredients:state.ingredients;
  state.items = items.length?items:state.items;
  state.settings.target = target;
  return { items:items.length, ings:ingredients.length };
}

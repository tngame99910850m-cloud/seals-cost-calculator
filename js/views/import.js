/* ---------- Import ---------- */
function renderImport(){
  const el=$('#view-import');
  el.innerHTML=`
    <div class="row" style="grid-template-columns:1.2fr 1fr;align-items:start">
      <div>
        <div class="drop needs-edit" id="drop">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          <h3>Drop your Excel file here</h3>
          <p>or click to browse — <b>.xlsx</b> or <b>.csv</b></p>
        </div>
        <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
          <button class="btn primary needs-edit" onclick="$('#fileInput').click()">${IC.box} Choose file</button>
          <button class="btn needs-edit" onclick="loadSample()">Load sample menu</button>
          <button class="btn" onclick="exportJSON()">Export backup (JSON)</button>
        </div>
      </div>
      <div class="card">
        <div class="card-title" style="margin-bottom:10px">How it works</div>
        <div class="steps">
          <div class="step"><span class="sn">1</span><div>Open the <b>JR,S Cost</b> Excel workbook — the one with <b>Ingredients</b>, <b>Recipes</b> and <b>Food Cost</b> sheets.</div></div>
          <div class="step"><span class="sn">2</span><div>Drop it above. Everything is read <b>in your browser</b> — nothing is uploaded anywhere.</div></div>
          <div class="step"><span class="sn">3</span><div>Ingredients, recipes, prices and your target % load automatically and the whole app updates.</div></div>
        </div>
        <div class="card-sub" style="margin-top:14px">Current data: <b>${state.items.length}</b> menu items · <b>${state.ingredients.length}</b> ingredients.</div>
      </div>
    </div>`;
  const drop=$('#drop');
  drop.addEventListener('click',()=>$('#fileInput').click());
  ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('hover');}));
  ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('hover');}));
  drop.addEventListener('drop',e=>{ const f=e.dataTransfer.files[0]; if(f) importFile(f); });
}

renderers.import = renderImport;

/* ---------- Settings ---------- */
function renderSettings(){
  const el=$('#view-settings'); const s=state.settings;
  el.innerHTML=`
    <div class="row" style="grid-template-columns:1fr 1fr;align-items:start">
      <div class="card">
        <div class="card-title" style="margin-bottom:14px">Targets & Currency</div>
        <div class="form-grid">
          <div class="field"><label>Target Food Cost %</label>
            <input type="number" id="setTarget" value="${(s.target*100).toFixed(1)}" step="0.5" min="0" max="100"></div>
          <div class="field"><label>Watch band (± points)</label>
            <input type="number" id="setWatch" value="${(s.watch*100).toFixed(1)}" step="0.5" min="0" max="50"></div>
          <div class="field"><label>Currency</label>
            <input type="text" id="setCur" value="${esc(s.currency)}" maxlength="6"></div>
          <div class="value-preview">Items at or below <b>${pct(s.target)}</b> are <b>on target</b>;
            up to <b>${pct(s.target+s.watch)}</b> are <b>watch</b>; above is <b>too high</b>.</div>
        </div>
        <div style="margin-top:16px"><button class="btn primary needs-edit" onclick="saveSettings()">${IC.check} Save settings</button></div>
      </div>
      <div class="card">
        <div class="card-title" style="margin-bottom:14px">Data</div>
        <p class="card-sub" style="margin-bottom:14px">Your data lives in this browser only (localStorage). Export a backup or start fresh.</p>
        <div style="display:flex;flex-direction:column;gap:10px;align-items:flex-start">
          <button class="btn needs-edit" onclick="setView('import')">${IC.box} Import Excel</button>
          <button class="btn" onclick="exportJSON()">Export backup (JSON)</button>
          <button class="btn needs-edit" onclick="$('#jsonInput').click()">Restore backup (JSON)</button>
          <button class="btn needs-edit" onclick="loadSample()">Load sample menu</button>
          <button class="btn del needs-edit" onclick="clearAll()">${IC.del} Clear all data</button>
        </div>
        <input type="file" id="jsonInput" accept=".json" style="display:none">
      </div>
    </div>`;
  $('#jsonInput').addEventListener('change',e=>{ const f=e.target.files[0]; if(f) restoreJSON(f); });
}
window.saveSettings=()=>{
  if(!requireEdit()) return;
  const t=parseFloat($('#setTarget').value)/100, w=parseFloat($('#setWatch').value)/100, c=safeCur($('#setCur').value);
  if(isNaN(t)||t<0){ toast('Enter a valid target %',true); return; }
  state.settings.target=t; state.settings.watch=isNaN(w)?0:w; state.settings.currency=c;
  logEvent('data','Updated settings','Target '+pct(t)+' · '+c);
  save(); toast('Settings saved'); renderSettings();
};

renderers.settings = renderSettings;

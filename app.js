/* Checklist PWA - vanilla JS, offline-friendly */
const STORAGE_DATA = 'checklistData_v1';
const STORAGE_STATE = 'checklistState_v1';

let data = null;
let state = null;
let currentSectionIndex = 0;
let deferredInstallPrompt = null;

const el = (id) => document.getElementById(id);

function safeId(s){
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
}

function defaultData(){
  return {
    appTitle: 'Checklist',
    sections: [
      {
        id: 'section_1',
        title: 'Section 1 (exemple)',
        description: 'Importez votre JSON pour remplacer cet exemple.',
        items: ['Item exemple 1', 'Item exemple 2']
      }
    ]
  };
}

function normalizeData(raw){
  if(!raw || typeof raw !== 'object') throw new Error('JSON invalide');
  const appTitle = (raw.appTitle ?? 'Checklist') + '';
  if(!Array.isArray(raw.sections) || raw.sections.length === 0) throw new Error('sections manquantes');
  const sections = raw.sections.map((s, idx) => {
    if(!s) throw new Error('section vide');
    const title = (s.title ?? `Section ${idx+1}`) + '';
    const id = (s.id ? String(s.id) : safeId(title) || `section_${idx+1}`);
    const description = (s.description ?? '') + '';
    const items = Array.isArray(s.items) ? s.items.map(x => String(x)) : [];
    if(items.length === 0) throw new Error(`Section "${title}" sans items`);
    return { id, title, description, items };
  });
  return { appTitle, sections };
}

function loadSaved(){
  const savedData = localStorage.getItem(STORAGE_DATA);
  const savedState = localStorage.getItem(STORAGE_STATE);

  data = savedData ? normalizeData(JSON.parse(savedData)) : null;
  state = savedState ? JSON.parse(savedState) : null;
}

async function loadInitial(){
  loadSaved();

  if(!data){
    // fallback: fetch sample JSON
    try{
      const r = await fetch('data.sample.json', { cache: 'no-store' });
      const j = await r.json();
      data = normalizeData(j);
    }catch(e){
      data = defaultData();
    }
    localStorage.setItem(STORAGE_DATA, JSON.stringify(data));
  }

  if(!state){
    state = { checked: {}, currentSectionId: data.sections[0].id };
  }

  // reconcile currentSectionIndex from state
  const idx = data.sections.findIndex(s => s.id === state.currentSectionId);
  currentSectionIndex = idx >= 0 ? idx : 0;
  state.currentSectionId = data.sections[currentSectionIndex].id;

  persistState();
}

function persistState(){
  localStorage.setItem(STORAGE_STATE, JSON.stringify(state));
}

function setTitle(){
  document.title = data.appTitle;
  el('subtitle').textContent = 'Mode hors ligne • Sauvegarde locale';
}

function totalCounts(){
  let total = 0;
  let done = 0;
  for(const s of data.sections){
    total += s.items.length;
    for(let i=0;i<s.items.length;i++){
      const key = `${s.id}::${i}`;
      if(state.checked[key]) done++;
    }
  }
  return { total, done };
}

function sectionCounts(section){
  const total = section.items.length;
  let done = 0;
  for(let i=0;i<section.items.length;i++){
    const key = `${section.id}::${i}`;
    if(state.checked[key]) done++;
  }
  return { total, done };
}

function renderProgress(){
  const { total, done } = totalCounts();
  const pct = total ? Math.round((done/total)*100) : 0;
  el('progressText').textContent = `${pct}% (${done}/${total})`;
  el('progressFill').style.width = `${pct}%`;
}

function renderSidebar(){
  const list = el('sectionList');
  if(!list) return;
  list.innerHTML = '';
  data.sections.forEach((s, idx) => {
    const btn = document.createElement('button');
    btn.className = 'sectionBtn' + (idx === currentSectionIndex ? ' active' : '');

    const left = document.createElement('div');
    left.innerHTML = `<div style="font-weight:650">${escapeHtml(s.title)}</div><div class="meta">${escapeHtml(s.description || '')}</div>`;

    const { total, done } = sectionCounts(s);
    const right = document.createElement('div');
    right.className = 'meta';
    right.textContent = `${done}/${total}`;

    btn.appendChild(left);
    btn.appendChild(right);

    btn.addEventListener('click', () => goToSection(idx));
    list.appendChild(btn);
  });
}

function renderMobilePicker(){
  const sel = el('sectionSelect');
  if(!sel) return;
  sel.innerHTML = '';
  data.sections.forEach((s, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    const { total, done } = sectionCounts(s);
    opt.textContent = `${s.title} (${done}/${total})`;
    sel.appendChild(opt);
  });
  sel.value = String(currentSectionIndex);
  sel.onchange = () => goToSection(parseInt(sel.value, 10));
}

function renderSection(){
  const s = data.sections[currentSectionIndex];
  el('sectionTitle').textContent = s.title;
  el('sectionDesc').textContent = s.description || '';

  const container = el('items');
  container.innerHTML = '';

  s.items.forEach((txt, i) => {
    const key = `${s.id}::${i}`;
    const wrap = document.createElement('div');
    wrap.className = 'item' + (state.checked[key] ? ' checked' : '');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = `cb_${s.id}_${i}`;
    cb.checked = !!state.checked[key];

    const lab = document.createElement('label');
    lab.setAttribute('for', cb.id);
    lab.textContent = txt;

    cb.addEventListener('change', () => {
      state.checked[key] = cb.checked;
      if(!cb.checked) delete state.checked[key];
      wrap.className = 'item' + (cb.checked ? ' checked' : '');
      persistState();
      renderAll();
    });

    wrap.appendChild(cb);
    wrap.appendChild(lab);
    container.appendChild(wrap);
  });

  // nav buttons
  el('btnPrev').disabled = currentSectionIndex === 0;
  el('btnNext').disabled = currentSectionIndex === data.sections.length - 1;
}

function renderAll(){
  setTitle();
  renderProgress();
  renderSidebar();
  renderMobilePicker();
  renderSection();
}

function goToSection(idx){
  if(Number.isNaN(idx) || idx < 0 || idx >= data.sections.length) return;
  currentSectionIndex = idx;
  state.currentSectionId = data.sections[currentSectionIndex].id;
  persistState();
  renderAll();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetAll(){
  if(!confirm('Remettre toute la checklist à zéro ?')) return;
  state = { checked: {}, currentSectionId: data.sections[0].id };
  currentSectionIndex = 0;
  persistState();
  renderAll();
}

function exportJSON(){
  const payload = {
    data,
    state,
    exportedAt: new Date().toISOString()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'checklist-export.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

function openImport(){
  const modal = el('importModal');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  // prefill with current data for convenience
  el('importText').value = JSON.stringify(data, null, 2);
}

function closeImport(){
  const modal = el('importModal');
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

function loadImport(){
  const txt = el('importText').value;
  try{
    const parsed = JSON.parse(txt);
    const normalized = normalizeData(parsed);
    // Reset state when loading new checklist
    data = normalized;
    state = { checked: {}, currentSectionId: data.sections[0].id };
    currentSectionIndex = 0;
    localStorage.setItem(STORAGE_DATA, JSON.stringify(data));
    persistState();
    closeImport();
    renderAll();
    alert('Checklist importée.');
  }catch(e){
    alert('Import impossible : ' + e.message);
  }
}

function escapeHtml(str){
  return String(str)
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#039;');
}

// PWA install prompt
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const b = el('btnInstall');
  if(b){
    b.hidden = false;
    b.onclick = async () => {
      b.hidden = true;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
    };
  }
});

// Service worker
async function registerSW(){
  if('serviceWorker' in navigator){
    try{ await navigator.serviceWorker.register('./service-worker.js'); }
    catch(e){ /* ignore */ }
  }
}

function wireUI(){
  el('btnPrev').addEventListener('click', () => goToSection(currentSectionIndex - 1));
  el('btnNext').addEventListener('click', () => goToSection(currentSectionIndex + 1));
  el('btnReset').addEventListener('click', resetAll);
  el('btnExport').addEventListener('click', exportJSON);
  el('btnImport').addEventListener('click', openImport);
  el('btnCloseImport').addEventListener('click', closeImport);
  el('btnLoadImport').addEventListener('click', loadImport);

  // close modal on backdrop click
  el('importModal').addEventListener('click', (ev) => {
    if(ev.target === el('importModal')) closeImport();
  });
  // escape to close
  window.addEventListener('keydown', (ev) => {
    if(ev.key === 'Escape') closeImport();
  });
}

(async function init(){
  await loadInitial();
  wireUI();
  renderAll();
  registerSW();
})();

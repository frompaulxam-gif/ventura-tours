import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { FRONT_SPEC, VARIANT_GROUPS, ALL_VARIANTS, DEFAULT_VARIANT_ID } from './variants.js';
import { createJacketRig, createContactShadow } from './jacket-model.js';

const STORAGE_KEY = 'va-jk-01-3d-review-notes-v1';
const VARIANT_KEY = 'va-jk-01-3d-review-variant-v1';

const state = {
  variantId: DEFAULT_VARIANT_ID,
  view: 'front',          // 'front' | 'back' | 'side'
  activeTab: 'backs',     // 'backs' | 'notes'
  noteTarget: 'selected', // 'selected' | 'front'
  notes: {},
  webglReady: false,
};

// Elements
const els = {
  stageWrap: document.getElementById('stage-wrap'),
  canvas: document.getElementById('viewer-canvas'),
  fallbackStage: document.getElementById('fallback-stage'),
  fallbackImg: document.getElementById('fallback-img'),
  fallbackNote: document.getElementById('fallback-note'),
  currentLabel: document.getElementById('current-label'),
  dragHint: document.getElementById('drag-hint'),
  viewBtns: Array.from(document.querySelectorAll('.view-btn')),
  tabBtns: Array.from(document.querySelectorAll('.tab-btn')),
  panelBacks: document.getElementById('panel-backs'),
  panelNotes: document.getElementById('panel-notes'),
  groupList: document.getElementById('group-list'),
  notesCountBadge: document.getElementById('notes-count-badge'),
  targetSelectedBtn: document.getElementById('note-target-selected'),
  targetFrontBtn: document.getElementById('note-target-front'),
  noteFieldTitle: document.getElementById('note-field-title'),
  saveStatus: document.getElementById('save-status'),
  noteInput: document.getElementById('note-input'),
  copyNotesBtn: document.getElementById('copy-notes-btn'),
  downloadNotesBtn: document.getElementById('download-notes-btn'),
  copyFeedback: document.getElementById('copy-feedback'),
  manualCopyBox: document.getElementById('manual-copy-box'),
  manualCopyText: document.getElementById('manual-copy-text'),
  savedList: document.getElementById('saved-list'),
  savedEmpty: document.getElementById('saved-empty'),
};

function getVariant(id) {
  return ALL_VARIANTS.find((v) => v.id === id) || ALL_VARIANTS[0];
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') state.notes = parsed;
    }
    const savedVar = window.localStorage.getItem(VARIANT_KEY);
    if (savedVar && ALL_VARIANTS.some((v) => v.id === savedVar)) {
      state.variantId = savedVar;
    }
  } catch {
    // Private browsing or blocked storage — notes still work in memory for the session
  }
}

function saveNotes() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.notes));
    els.saveStatus.textContent = 'Saved in this browser';
  } catch {
    els.saveStatus.textContent = 'Session only';
  }
}

function saveSelectedVariant() {
  try {
    window.localStorage.setItem(VARIANT_KEY, state.variantId);
  } catch {
    // ignore
  }
}

// Camera presets around the jacket (target at origin)
const CAMERA_PRESETS = {
  front: new THREE.Vector3(0, 0.08, 3.65),
  back: new THREE.Vector3(0, 0.08, -3.65),
  side: new THREE.Vector3(3.55, 0.12, 0.65),
};

let renderer = null;
let scene = null;
let camera = null;
let controls = null;
let jacketRig = null;
let texLoader = null;
const textureCache = new Map();
let cameraTween = null;
let frameId = 0;
let frameDirty = false;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function invalidate() {
  frameDirty = true;
  if (!frameId && state.webglReady) frameId = window.requestAnimationFrame(animate);
}

function loadTexture(url) {
  if (textureCache.has(url)) return textureCache.get(url);
  const tex = texLoader.load(url, invalidate);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  textureCache.set(url, tex);
  return tex;
}

function initThree() {
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: els.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    enableFallback('3D view is not available on this device. Showing source front and back proofs.');
    return false;
  }

  const gl = renderer.getContext();
  if (!gl) {
    enableFallback('3D view is not available on this device. Showing source front and back proofs.');
    return false;
  }

  state.webglReady = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0xffffff, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);

  camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
  camera.position.copy(CAMERA_PRESETS.front);

  controls = new OrbitControls(camera, els.canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 2.45;
  controls.maxDistance = 5.4;
  controls.minPolarAngle = Math.PI * 0.22;
  controls.maxPolarAngle = Math.PI * 0.78;
  controls.target.set(0, 0.02, 0);

  let dragStart;
  controls.addEventListener('start', () => {
    cameraTween = null;
    els.dragHint.hidden = true;
    dragStart = camera.position.clone();
  });
  controls.addEventListener('end', () => {
    if (dragStart && camera.position.distanceToSquared(dragStart) > 0.001) {
      state.view = 'orbit';
      updateHeaderAndButtons();
    }
    dragStart = null;
  });
  controls.addEventListener('change', invalidate);

  // Studio lighting designed so black PU leather reads crisply against plain white
  const hemi = new THREE.HemisphereLight(0xffffff, 0xe8eaef, 1.55);
  scene.add(hemi);

  const keyFront = new THREE.DirectionalLight(0xfffcf7, 1.35);
  keyFront.position.set(2.4, 3.2, 4.2);
  scene.add(keyFront);

  const keyBack = new THREE.DirectionalLight(0xfffcf7, 1.35);
  keyBack.position.set(-2.2, 3.0, -4.2);
  scene.add(keyBack);

  const rimLeft = new THREE.DirectionalLight(0xeef2ff, 0.75);
  rimLeft.position.set(-4.0, 1.5, 1.0);
  scene.add(rimLeft);

  const rimRight = new THREE.DirectionalLight(0xeef2ff, 0.75);
  rimRight.position.set(4.0, 1.5, -1.0);
  scene.add(rimRight);

  texLoader = new THREE.TextureLoader();
  const frontTex = loadTexture(FRONT_SPEC.texture);
  const backTex = loadTexture(getVariant(state.variantId).texture);

  jacketRig = createJacketRig(frontTex, backTex);
  scene.add(jacketRig.root);
  scene.add(createContactShadow());

  const resize = () => {
    const w = els.stageWrap.clientWidth || 360;
    const h = els.stageWrap.clientHeight || 420;
    camera.aspect = w / h;
    const verticalFov = THREE.MathUtils.degToRad(37);
    const horizontalFit = Math.tan(verticalFov / 2) * Math.max(1, 1.17 / camera.aspect);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(horizontalFit));
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    invalidate();
  };
  resize();
  window.addEventListener('resize', resize);
  if ('ResizeObserver' in window) {
    new ResizeObserver(resize).observe(els.stageWrap);
  }

  // Handle context loss gracefully
  els.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    enableFallback('3D view paused by browser. Showing source front and back proofs.');
  });

  return true;
}

function animate(now) {
  frameId = 0;
  if (!state.webglReady) return;

  const turning = Boolean(cameraTween);
  if (cameraTween) {
    const t = Math.min(1, (now - cameraTween.startTime) / cameraTween.duration);
    const ease = 1 - Math.pow(1 - t, 3);
    // Keep preset turns at the same distance from the jacket.
    const az = cameraTween.fromAz + cameraTween.deltaAz * ease;
    const pol = cameraTween.fromPol + (cameraTween.toPol - cameraTween.fromPol) * ease;
    const rad = cameraTween.fromRad + (cameraTween.toRad - cameraTween.fromRad) * ease;
    camera.position.setFromSpherical(new THREE.Spherical(rad, pol, az)).add(controls.target);
    camera.lookAt(controls.target);
    if (t >= 1) cameraTween = null;
  }

  const dragged = controls.update();
  if (frameDirty || turning || dragged) renderer.render(scene, camera);
  frameDirty = false;
  if (cameraTween && !frameId) frameId = window.requestAnimationFrame(animate);
}

function enableFallback(message) {
  state.webglReady = false;
  els.canvas.hidden = true;
  els.dragHint.hidden = true;
  els.fallbackStage.hidden = false;
  els.fallbackNote.textContent = message;
  // Side button is only meaningful in 3D; hide it cleanly in 2D proof fallback
  const sideBtn = els.viewBtns.find((b) => b.dataset.view === 'side');
  if (sideBtn) sideBtn.hidden = true;
  if (state.view !== 'front' && state.view !== 'back') state.view = 'front';
  updateFallbackImage();
  updateHeaderAndButtons();
}

function updateFallbackImage() {
  if (state.webglReady) return;
  const v = getVariant(state.variantId);
  if (state.view === 'front') {
    els.fallbackImg.src = FRONT_SPEC.proof;
    els.fallbackImg.alt = 'VA-JK-01 jacket front proof with red Venture chest script';
  } else {
    els.fallbackImg.src = v.proof;
    els.fallbackImg.alt = `VA-JK-01 jacket back proof: ${v.fullName}`;
  }
}

function setCameraView(viewName, animate = true) {
  state.view = viewName;
  updateHeaderAndButtons();

  if (!state.webglReady) {
    updateFallbackImage();
    return;
  }

  const destVec = CAMERA_PRESETS[viewName] || CAMERA_PRESETS.front;
  if (!animate || reducedMotion.matches) {
    cameraTween = null;
    camera.position.copy(destVec);
    camera.lookAt(controls.target);
    controls.update();
    invalidate();
    return;
  }

  const curOffset = camera.position.clone().sub(controls.target);
  const destOffset = destVec.clone().sub(controls.target);
  const curSph = new THREE.Spherical().setFromVector3(curOffset);
  const destSph = new THREE.Spherical().setFromVector3(destOffset);

  // Shortest angular path around Y
  let deltaAz = destSph.theta - curSph.theta;
  while (deltaAz > Math.PI) deltaAz -= Math.PI * 2;
  while (deltaAz < -Math.PI) deltaAz += Math.PI * 2;

  cameraTween = {
    startTime: performance.now(),
    duration: 285,
    fromAz: curSph.theta,
    deltaAz,
    fromPol: curSph.phi,
    toPol: destSph.phi,
    fromRad: curSph.radius,
    toRad: destSph.radius,
  };
  invalidate();
}

function selectVariant(variantId, revealBack = true) {
  state.variantId = variantId;
  saveSelectedVariant();
  const v = getVariant(variantId);

  if (state.webglReady && jacketRig) {
    jacketRig.setBackTexture(loadTexture(v.texture));
    invalidate();
  }
  if (revealBack) {
    setCameraView('back', true);
  } else {
    updateFallbackImage();
    updateHeaderAndButtons();
  }
  updateVariantButtons();
  syncNotesUI();
}

function updateHeaderAndButtons() {
  const v = getVariant(state.variantId);
  if (state.view === 'front') {
    els.currentLabel.textContent = 'Front · Venture script';
  } else if (state.view === 'side') {
    els.currentLabel.textContent = `Side · ${v.fullName}`;
  } else if (state.view === 'orbit') {
    els.currentLabel.textContent = v.fullName;
  } else {
    els.currentLabel.textContent = `Back · ${v.fullName}`;
  }

  for (const btn of els.viewBtns) {
    btn.setAttribute('aria-pressed', btn.dataset.view === state.view ? 'true' : 'false');
  }
}

function renderVariantButtons() {
  els.groupList.innerHTML = '';
  for (const group of VARIANT_GROUPS) {
    const section = document.createElement('section');
    section.className = 'group-block';

    const h = document.createElement('h2');
    h.className = 'group-title';
    h.textContent = group.label;
    section.appendChild(h);

    const grid = document.createElement('div');
    grid.className = 'variant-grid';

    for (const item of group.items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'variant-btn';
      btn.dataset.variantId = item.id;
      btn.setAttribute('aria-label', item.fullName);
      const txt = document.createElement('span');
      txt.textContent = item.label;
      btn.appendChild(txt);

      const dot = document.createElement('span');
      dot.className = 'note-dot';
      dot.setAttribute('aria-hidden', 'true');
      btn.appendChild(dot);

      btn.addEventListener('click', () => {
        selectVariant(item.id, true);
        if (els.stageWrap.getBoundingClientRect().top < -72) {
          els.stageWrap.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
        }
      });
      grid.appendChild(btn);
    }

    section.appendChild(grid);
    els.groupList.appendChild(section);
  }
  updateVariantButtons();
}

function updateVariantButtons() {
  for (const btn of els.groupList.querySelectorAll('.variant-btn')) {
    const id = btn.dataset.variantId;
    btn.classList.toggle('has-note', Boolean((state.notes[id] || '').trim()));
    btn.setAttribute('aria-pressed', id === state.variantId ? 'true' : 'false');
  }
}

function setActiveTab(tab) {
  state.activeTab = tab;
  for (const btn of els.tabBtns) {
    const selected = btn.dataset.tab === tab;
    btn.setAttribute('aria-selected', String(selected));
    btn.tabIndex = selected ? 0 : -1;
  }
  els.panelBacks.hidden = tab !== 'backs';
  els.panelNotes.hidden = tab !== 'notes';
  if (tab === 'notes') syncNotesUI();
}

function currentNoteKey() {
  return state.noteTarget === 'front' ? FRONT_SPEC.id : state.variantId;
}

function getAllSavedEntries() {
  const entries = [];
  const frontText = (state.notes[FRONT_SPEC.id] || '').trim();
  if (frontText) {
    entries.push({ key: FRONT_SPEC.id, title: 'Front (Venture script)', text: frontText });
  }
  for (const v of ALL_VARIANTS) {
    const t = (state.notes[v.id] || '').trim();
    if (t) entries.push({ key: v.id, title: v.fullName, text: t });
  }
  return entries;
}

function formatPlainTextNotes() {
  const entries = getAllSavedEntries();
  const v = getVariant(state.variantId);
  const lines = [
    'VA-JK-01 3D review notes',
    `Selected back: ${v.fullName}`,
    '',
  ];
  if (!entries.length) {
    lines.push('No written notes yet.');
  } else {
    for (const e of entries) {
      lines.push(`${e.title}:`);
      lines.push(e.text);
      lines.push('');
    }
  }
  return lines.join('\n').trim() + '\n';
}

function syncNotesUI() {
  const v = getVariant(state.variantId);
  els.targetSelectedBtn.textContent = v.fullName;
  els.targetSelectedBtn.setAttribute('aria-pressed', state.noteTarget === 'selected' ? 'true' : 'false');
  els.targetFrontBtn.setAttribute('aria-pressed', state.noteTarget === 'front' ? 'true' : 'false');

  const key = currentNoteKey();
  els.noteFieldTitle.textContent = state.noteTarget === 'front'
    ? 'Note for Front (Venture script)'
    : `Note for ${v.fullName}`;
  els.noteInput.value = state.notes[key] || '';

  const entries = getAllSavedEntries();
  if (entries.length > 0) {
    els.notesCountBadge.hidden = false;
    els.notesCountBadge.textContent = String(entries.length);
  } else {
    els.notesCountBadge.hidden = true;
  }

  els.savedList.innerHTML = '';
  if (!entries.length) {
    els.savedEmpty.hidden = false;
  } else {
    els.savedEmpty.hidden = true;
    for (const e of entries) {
      const li = document.createElement('li');
      li.className = 'saved-item';
      const strong = document.createElement('strong');
      strong.textContent = e.title;
      const body = document.createElement('span');
      body.textContent = e.text;
      li.appendChild(strong);
      li.appendChild(body);
      els.savedList.appendChild(li);
    }
  }

  if (!els.manualCopyBox.hidden) {
    els.manualCopyText.value = formatPlainTextNotes();
  }
}

async function copyAllNotes() {
  const text = formatPlainTextNotes();
  els.copyFeedback.textContent = '';

  // 1. Modern Clipboard API
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      els.copyFeedback.textContent = 'Copied to clipboard. Paste directly into Codex chat.';
      els.manualCopyBox.hidden = true;
      return;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  // 2. Classic textarea + execCommand('copy') fallback (iOS Safari / non-secure local preview)
  try {
    const tmp = document.createElement('textarea');
    tmp.value = text;
    tmp.setAttribute('readonly', '');
    tmp.style.position = 'fixed';
    tmp.style.top = '-9999px';
    document.body.appendChild(tmp);
    tmp.focus();
    tmp.select();
    tmp.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(tmp);
    if (ok) {
      els.copyFeedback.textContent = 'Copied to clipboard. Paste directly into Codex chat.';
      els.manualCopyBox.hidden = true;
      return;
    }
  } catch {
    // Fall through to visible manual copy box
  }

  // 3. Honest visible plain-text fallback so Paul can always select and copy manually
  els.manualCopyBox.hidden = false;
  els.manualCopyText.value = text;
  els.manualCopyText.focus();
  els.manualCopyText.select();
  els.copyFeedback.textContent = 'Clipboard access was blocked by this browser. Select and copy the text below.';
}

function downloadNotesTxt() {
  const text = formatPlainTextNotes();
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'va-jk-01-review-notes.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  els.copyFeedback.textContent = 'Downloaded plain text notes.';
}

// Wire controls
for (const btn of els.viewBtns) {
  btn.addEventListener('click', () => {
    setCameraView(btn.dataset.view, true);
  });
}

for (const btn of els.tabBtns) {
  btn.addEventListener('click', () => {
    setActiveTab(btn.dataset.tab);
  });
  btn.addEventListener('keydown', (event) => {
    const otherTab = els.tabBtns.find((tab) => tab !== btn);
    const target = {
      ArrowLeft: otherTab,
      ArrowRight: otherTab,
      Home: els.tabBtns[0],
      End: els.tabBtns.at(-1),
    }[event.key];
    if (!target) return;
    event.preventDefault();
    setActiveTab(target.dataset.tab);
    target.focus();
  });
}

els.targetSelectedBtn.addEventListener('click', () => {
  state.noteTarget = 'selected';
  syncNotesUI();
});

els.targetFrontBtn.addEventListener('click', () => {
  state.noteTarget = 'front';
  syncNotesUI();
});

els.noteInput.addEventListener('input', () => {
  const key = currentNoteKey();
  const val = els.noteInput.value;
  if (val.trim()) {
    state.notes[key] = val;
  } else {
    delete state.notes[key];
  }
  saveNotes();
  updateVariantButtons();
  syncNotesUI();
});

els.copyNotesBtn.addEventListener('click', copyAllNotes);
els.downloadNotesBtn.addEventListener('click', downloadNotesTxt);

// Boot — opens on Front with default back loaded and ready under Back
loadState();
renderVariantButtons();
syncNotesUI();
initThree();
setCameraView('front', false);

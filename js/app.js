import { PIGMENTS } from './pigment-data.js';
import { mixPigments, checkCompatibility, hexToRgb } from './chemistry.js';
import { renderAtlasMap } from './map.js';

const state = {
  lang: 'en', // 'en' | 'zh'
  theme: 'vellum', // 'vellum' | 'candle'
  selectedId: 'ultramarine',
  familyFilter: 'All',
  categoryFilter: 'All',
  searchQuery: '',
  mixSlots: [
    { id: 'prussian-blue', weight: 50 },
    { id: 'indian-yellow', weight: 50 },
    { id: '', weight: 0 },
  ],
};

const byId = new Map(PIGMENTS.map((p) => [p.id, p]));

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function filteredPigments() {
  const q = state.searchQuery.trim().toLowerCase();
  return PIGMENTS.filter((p) => {
    if (state.familyFilter !== 'All' && p.family !== state.familyFilter) return false;
    if (state.categoryFilter !== 'All' && p.category !== state.categoryFilter) return false;
    if (!q) return true;
    return [p.name, p.zhName, p.origin.place, p.chemicalFormula, p.masterwork, p.eraLabel]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}

function drawMineralBrushstroke(canvas, primaryHex, secondaryHex) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);

  const c1 = hexToRgb(primaryHex);
  const c2 = hexToRgb(secondaryHex || primaryHex);

  // Tapered organic watercolor/tempera brushstroke
  for (let i = 0; i < 6; i++) {
    const grad = ctx.createLinearGradient(12, 0, w - 12, 0);
    grad.addColorStop(0, `rgba(${c1.r},${c1.g},${c1.b},0.85)`);
    grad.addColorStop(0.55, `rgba(${c2.r},${c2.g},${c2.b},0.92)`);
    grad.addColorStop(1, `rgba(${c1.r},${c1.g},${c1.b},0.35)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    const yMid = h / 2 + (i - 2.5) * 3;
    const amp = 14 + (i % 3) * 4;
    ctx.moveTo(14, yMid - amp * 0.6);
    ctx.bezierCurveTo(w * 0.3, yMid - amp, w * 0.7, yMid - amp * 0.9, w - 18, yMid - 4);
    ctx.bezierCurveTo(w - 6, yMid, w - 14, yMid + amp * 0.5, w - 24, yMid + amp * 0.6);
    ctx.bezierCurveTo(w * 0.65, yMid + amp, w * 0.25, yMid + amp * 0.8, 14, yMid + amp * 0.4);
    ctx.closePath();
    ctx.fill();
  }

  // Deterministic mineral granulation speckles
  let seed = (c1.r * 73856093) ^ (c1.g * 19349663) ^ (c1.b * 83492791);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let k = 0; k < 220; k++) {
    const x = 18 + rand() * (w - 40);
    const y = 10 + rand() * (h - 20);
    const radius = 0.6 + rand() * 1.4;
    ctx.fillStyle = rand() > 0.5
      ? `rgba(${Math.max(0, c2.r - 25)},${Math.max(0, c2.g - 25)},${Math.max(0, c2.b - 25)},0.35)`
      : 'rgba(255,250,240,0.22)';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderDossier(pigment) {
  if (!pigment) return;
  $('#dossier-title').textContent = `${pigment.name} · ${pigment.zhName}`;
  $('#dossier-era').textContent = `${pigment.eraLabel} · ${pigment.category} · ${pigment.family}`;
  $('#dossier-formula').textContent = pigment.chemicalFormula;
  $('#dossier-origin').textContent = `${pigment.origin.place} (${pigment.origin.region})`;
  $('#dossier-source').textContent = pigment.mineralSource;
  $('#dossier-rarity').textContent = `${'★'.repeat(pigment.rarity)}${'☆'.repeat(5 - pigment.rarity)} (${pigment.rarity}/5)`;
  $('#dossier-toxicity').textContent = `${pigment.toxicity} — ${pigment.toxicityNote}`;
  $('#dossier-toxicity').dataset.tier = pigment.toxicity.toLowerCase();
  $('#dossier-masterwork').textContent = pigment.masterwork;
  $('#dossier-hex').textContent = pigment.hex;
  $('#dossier-story').textContent = state.lang === 'zh' ? pigment.zhStory : pigment.story;
  $('#dossier-recipe').textContent = pigment.recipeNote;

  const routesList = $('#dossier-routes');
  routesList.innerHTML = pigment.destinations
    .map(
      (d) =>
        `<li><span class="route-badge">${d.routeType}</span> <strong>${d.place}</strong> — ${d.note}</li>`
    )
    .join('');

  drawMineralBrushstroke($('#dossier-canvas'), pigment.hex, pigment.secondaryHex);

  const sendBtn = $('#send-to-slab-btn');
  sendBtn.onclick = () => {
    const emptyIdx = state.mixSlots.findIndex((s) => !s.id);
    const targetIdx = emptyIdx !== -1 ? emptyIdx : 0;
    state.mixSlots[targetIdx] = { id: pigment.id, weight: 40 };
    renderMullingSlab();
    $('#mulling-slab').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
}

function renderTimeline() {
  const ribbon = $('#timeline-ribbon');
  ribbon.innerHTML = PIGMENTS.map(
    (p) => `
      <button
        type="button"
        class="timeline-node ${p.id === state.selectedId ? 'is-active' : ''}"
        data-id="${p.id}"
        title="${p.name} (${p.eraLabel})"
      >
        <span class="timeline-swatch" style="background:${p.hex}"></span>
        <span class="timeline-era">${p.eraLabel}</span>
        <span class="timeline-name">${state.lang === 'zh' ? p.zhName : p.name}</span>
      </button>
    `
  ).join('');

  ribbon.querySelectorAll('.timeline-node').forEach((btn) => {
    btn.addEventListener('click', () => selectPigment(btn.dataset.id));
  });
}

function renderCabinet() {
  const grid = $('#specimen-grid');
  const items = filteredPigments();
  $('#cabinet-count').textContent = `${items.length} / ${PIGMENTS.length} specimens`;

  if (items.length === 0) {
    grid.innerHTML = '<p class="empty-note">No matching archival specimens found.</p>';
    return;
  }

  grid.innerHTML = items
    .map(
      (p) => `
      <article class="specimen-card ${p.id === state.selectedId ? 'is-active' : ''}" data-id="${p.id}">
        <div class="specimen-swatch" style="background: linear-gradient(135deg, ${p.hex}, ${p.secondaryHex})">
          <span class="specimen-hex">${p.hex}</span>
        </div>
        <div class="specimen-body">
          <div class="specimen-meta">${p.eraLabel} · ${p.category}</div>
          <h3>${p.name} <span class="zh-sub">${p.zhName}</span></h3>
          <p class="specimen-origin">${p.origin.place}</p>
          <p class="specimen-formula">${p.chemicalFormula}</p>
          <div class="specimen-footer">
            <span class="tox-pill tox-${p.toxicity.toLowerCase()}">${p.toxicity}</span>
            <button type="button" class="inspect-btn" data-id="${p.id}">Inspect Dossier →</button>
          </div>
        </div>
      </article>
    `
    )
    .join('');

  grid.querySelectorAll('.inspect-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectPigment(btn.dataset.id);
      $('#atlas-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function renderMullingSlab() {
  const slotsContainer = $('#slab-slots');
  const optionsHtml = ['<option value="">— None —</option>']
    .concat(PIGMENTS.map((p) => `<option value="${p.id}">${p.name} (${p.zhName})</option>`))
    .join('');

  slotsContainer.innerHTML = state.mixSlots
    .map(
      (slot, idx) => `
      <div class="slab-slot">
        <label for="slot-select-${idx}">Pigment ${idx + 1}</label>
        <div class="slab-row">
          <select id="slot-select-${idx}" data-slot="${idx}">
            ${optionsHtml}
          </select>
          <input id="slot-range-${idx}" type="range" min="0" max="100" value="${slot.weight}" data-slot="${idx}" />
          <span class="slot-pct">${slot.weight} pts</span>
        </div>
      </div>
    `
    )
    .join('');

  state.mixSlots.forEach((slot, idx) => {
    const sel = $(`#slot-select-${idx}`);
    const range = $(`#slot-range-${idx}`);
    sel.value = slot.id;
    sel.addEventListener('change', (e) => {
      state.mixSlots[idx].id = e.target.value;
      if (e.target.value && state.mixSlots[idx].weight === 0) {
        state.mixSlots[idx].weight = 40;
      }
      renderMullingSlab();
    });
    range.addEventListener('input', (e) => {
      state.mixSlots[idx].weight = Number(e.target.value);
      updateMixPreview();
      e.target.nextElementSibling.textContent = `${e.target.value} pts`;
    });
  });

  updateMixPreview();
}

function updateMixPreview() {
  const entries = state.mixSlots
    .filter((s) => s.id && s.weight > 0)
    .map((s) => ({ pigment: byId.get(s.id), weight: s.weight }));

  const result = mixPigments(entries);
  drawMineralBrushstroke($('#mix-canvas'), result.hex, result.hex);
  $('#mix-hex').textContent = result.hex;
  $('#mix-rgb').textContent = `RGB(${result.rgb.r}, ${result.rgb.g}, ${result.rgb.b})`;
  $('#mix-glaze-name').textContent = state.lang === 'zh' ? result.glazeZhName : result.glazeName;

  const warnings = checkCompatibility(entries.map((e) => e.pigment));
  $('#compatibility-list').innerHTML = warnings
    .map(
      (w) => `
      <div class="compat-item compat-${w.level}">
        <strong>${state.lang === 'zh' ? w.zhTitle : w.title}</strong>
        <p>${state.lang === 'zh' ? w.zhDetail : w.detail}</p>
      </div>
    `
    )
    .join('');
}

function selectPigment(id) {
  if (!byId.has(id)) return;
  state.selectedId = id;
  renderMapAndSelection();
  renderTimeline();
  renderCabinet();
}

function renderMapAndSelection() {
  const visible = filteredPigments();
  if (visible.length > 0 && !visible.some((p) => p.id === state.selectedId)) {
    state.selectedId = visible[0].id;
  }
  renderAtlasMap(
    $('#world-map'),
    visible.length > 0 ? visible : PIGMENTS,
    state.selectedId,
    selectPigment,
    $('#map-tooltip')
  );
  renderDossier(byId.get(state.selectedId));
}

function bindControls() {
  // Family chips
  $$('#family-filters .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('#family-filters .chip').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.familyFilter = btn.dataset.family;
      renderMapAndSelection();
      renderCabinet();
    });
  });

  // Category select & search
  $('#category-filter').addEventListener('change', (e) => {
    state.categoryFilter = e.target.value;
    renderMapAndSelection();
    renderCabinet();
  });
  $('#cabinet-search').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderMapAndSelection();
    renderCabinet();
  });

  // Language toggle
  $('#lang-toggle').addEventListener('click', () => {
    state.lang = state.lang === 'en' ? 'zh' : 'en';
    $('#lang-toggle').textContent = state.lang === 'en' ? '中文故事' : 'English';
    renderDossier(byId.get(state.selectedId));
    renderTimeline();
    updateMixPreview();
  });

  // Theme toggle
  $('#theme-toggle').addEventListener('click', () => {
    state.theme = state.theme === 'vellum' ? 'candle' : 'vellum';
    document.documentElement.dataset.theme = state.theme;
    $('#theme-toggle').textContent =
      state.theme === 'vellum' ? 'Candlelight Mode' : 'Vellum Daylight';
  });

  // Preset historical pairings on Mulling Slab
  $$('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ids = btn.dataset.pair.split(',');
      state.mixSlots = [
        { id: ids[0] || '', weight: 50 },
        { id: ids[1] || '', weight: 50 },
        { id: ids[2] || '', weight: ids[2] ? 30 : 0 },
      ];
      renderMullingSlab();
    });
  });
}

function init() {
  document.documentElement.dataset.theme = state.theme;
  bindControls();
  renderMapAndSelection();
  renderTimeline();
  renderMullingSlab();
  renderCabinet();
}

init();

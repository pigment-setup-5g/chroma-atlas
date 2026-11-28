/**
 * Engraved Equirectangular World Map & Historical Trade-Route Renderer.
 * Coordinate system: viewBox 0 0 1000 500
 * Projection: lon in [-180, 180] -> x in [0, 1000], lat in [82, -62] -> y in [0, 500]
 */

export function projectCoord(lat, lon) {
  const x = ((lon + 180) / 360) * 1000;
  const y = ((82 - lat) / 144) * 500;
  return { x, y };
}

// Simplified, recognizable continental silhouettes in [lon, lat] pairs
const LANDMASSES = [
  // North & Central America
  [
    [-168, 65], [-162, 70], [-135, 70], [-115, 74], [-82, 73], [-64, 62],
    [-55, 52], [-66, 44], [-75, 36], [-81, 25], [-83, 30], [-90, 29],
    [-97, 26], [-96, 19], [-88, 21], [-83, 14], [-78, 8], [-84, 9],
    [-94, 15], [-105, 20], [-110, 24], [-117, 32], [-124, 41], [-125, 49],
    [-136, 58], [-152, 60], [-165, 59]
  ],
  // Greenland
  [
    [-54, 60], [-42, 60], [-22, 70], [-18, 81], [-45, 83], [-68, 76], [-56, 68]
  ],
  // South America
  [
    [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14],
    [-40, -22], [-49, -28], [-54, -34], [-64, -41], [-67, -54], [-73, -53],
    [-75, -43], [-71, -30], [-70, -18], [-77, -12], [-81, -5], [-79, 2]
  ],
  // Eurasia (Continuous landmass from Iberia to Kamchatka & Malay Peninsula)
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [10, 58],
    [5, 61], [15, 68], [28, 71], [42, 67], [60, 70], [72, 73], [104, 77],
    [135, 72], [168, 67], [176, 65], [162, 56], [156, 51], [142, 54],
    [135, 44], [129, 40], [128, 35], [125, 38], [121, 39], [118, 38],
    [122, 31], [120, 24], [113, 22], [108, 20], [109, 12], [104, 10],
    [103, 2], [100, 6], [98, 15], [91, 22], [85, 19], [79, 9], [77, 8],
    [72, 20], [67, 25], [60, 25], [56, 26], [51, 25], [56, 22], [53, 16],
    [44, 13], [39, 21], [34, 28], [32, 31], [35, 34], [29, 36], [26, 40],
    [23, 38], [20, 39], [18, 41], [14, 45], [12, 44], [15, 38], [10, 44],
    [4, 43], [0, 39], [-5, 36]
  ],
  // Great Britain & Ireland
  [[-6, 50], [1, 51], [-2, 58], [-6, 57], [-6, 53]],
  // Japan Archipelago
  [[130, 32], [135, 34], [140, 36], [142, 41], [145, 44], [140, 44], [137, 37], [131, 34]],
  // Africa
  [
    [-6, 36], [10, 37], [12, 33], [24, 32], [32, 31], [37, 22], [43, 12],
    [51, 11], [46, 2], [40, -5], [40, -15], [35, -24], [28, -33], [18, -35],
    [14, -22], [12, -12], [9, 3], [2, 6], [-8, 5], [-16, 12], [-17, 15],
    [-16, 23], [-10, 30]
  ],
  // Madagascar
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -18]],
  // Sumatra / Java / Borneo simplified islands
  [[95, 5], [105, -6], [114, -8], [106, -3], [98, 2]],
  [[109, 1], [117, 5], [118, -2], [112, -3]],
  // Australia
  [
    [114, -22], [122, -17], [130, -12], [137, -12], [142, -11], [146, -18],
    [153, -27], [150, -37], [141, -38], [135, -34], [128, -32], [115, -34], [113, -26]
  ]
];

function ringToPath(ring) {
  return ring
    .map(([lon, lat], idx) => {
      const { x, y } = projectCoord(lat, lon);
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ') + ' Z';
}

function buildArcPath(fromPt, toPt) {
  const dx = toPt.x - fromPt.x;
  const dy = toPt.y - fromPt.y;
  const dist = Math.hypot(dx, dy);
  const mx = (fromPt.x + toPt.x) / 2;
  const my = (fromPt.y + toPt.y) / 2 - Math.min(85, dist * 0.24);
  return `M${fromPt.x.toFixed(1)},${fromPt.y.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${toPt.x.toFixed(1)},${toPt.y.toFixed(1)}`;
}

const ROUTE_COLORS = {
  'Silk Road': '#B55D35',
  'Maritime Monsoon': '#1F5CA9',
  'Transatlantic Galleon': '#B81D4E',
  'Mediterranean Trade': '#6D2E6B',
  'Regional': '#2A7B52',
  'Prehistoric Parallel': '#7A6855',
};

export function renderAtlasMap(svg, pigments, selectedId, onSelectPigment, tooltipEl) {
  const ns = 'http://www.w3.org/2000/svg';
  svg.innerHTML = '';

  const el = (tag, attrs = {}, parent = svg) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    parent.appendChild(node);
    return node;
  };

  // Defs for sea tint & glow
  const defs = el('defs');
  const grad = el('radialGradient', { id: 'seaWash', cx: '50%', cy: '45%', r: '65%' }, defs);
  el('stop', { offset: '0%', 'stop-color': 'var(--map-sea-inner)' }, grad);
  el('stop', { offset: '100%', 'stop-color': 'var(--map-sea-outer)' }, grad);

  // Ocean backdrop
  el('rect', { x: 0, y: 0, width: 1000, height: 500, fill: 'url(#seaWash)' });

  // Graticule (every 30 deg lon, 20 deg lat)
  const gratGroup = el('g', { stroke: 'var(--map-grid)', 'stroke-width': 0.6, opacity: 0.55 });
  for (let lon = -150; lon <= 150; lon += 30) {
    const { x } = projectCoord(0, lon);
    el('line', { x1: x, y1: 0, x2: x, y2: 500 }, gratGroup);
  }
  for (let lat = -40; lat <= 60; lat += 20) {
    const { y } = projectCoord(lat, 0);
    el('line', {
      x1: 0,
      y1: y,
      x2: 1000,
      y2: y,
      'stroke-dasharray': lat === 0 ? 'none' : '3 4',
      'stroke-width': lat === 0 ? 0.9 : 0.6,
    }, gratGroup);
  }

  // Landmasses
  const landGroup = el('g', {
    fill: 'var(--map-land)',
    stroke: 'var(--map-coast)',
    'stroke-width': 1.1,
    'stroke-linejoin': 'round',
  });
  for (const ring of LANDMASSES) {
    el('path', { d: ringToPath(ring) }, landGroup);
  }

  // Subtle Engraved Compass Rose (lower-left Pacific)
  const rose = el('g', { transform: 'translate(92, 405)', opacity: 0.55 });
  el('circle', { r: 28, fill: 'none', stroke: 'var(--map-coast)', 'stroke-width': 0.8 }, rose);
  el('circle', { r: 22, fill: 'none', stroke: 'var(--map-coast)', 'stroke-width': 0.5, 'stroke-dasharray': '2 2' }, rose);
  el('path', { d: 'M0,-26 L4,-5 L26,0 L4,5 L0,26 L-4,5 L-26,0 L-4,-5 Z', fill: 'var(--map-coast)', opacity: 0.55 }, rose);
  const nLabel = el('text', { x: 0, y: -31, 'text-anchor': 'middle', 'font-size': 9, fill: 'var(--map-coast)', 'font-family': 'serif' }, rose);
  nLabel.textContent = 'N';

  // Route Arcs for the selected pigment (plus faint global hints)
  const routeGroup = el('g', { fill: 'none' });
  const selected = pigments.find((p) => p.id === selectedId) || pigments[0];

  if (selected) {
    const fromPt = projectCoord(selected.origin.lat, selected.origin.lon);
    for (const dest of selected.destinations) {
      const toPt = projectCoord(dest.lat, dest.lon);
      const color = ROUTE_COLORS[dest.routeType] || selected.hex;
      const d = buildArcPath(fromPt, toPt);

      el('path', {
        d,
        stroke: color,
        'stroke-width': 2.3,
        'stroke-dasharray': '6 5',
        class: 'route-arc-animated',
      }, routeGroup);

      // Destination marker
      const destNode = el('g', {
        transform: `translate(${toPt.x.toFixed(1)}, ${toPt.y.toFixed(1)})`,
        class: 'dest-marker',
        tabindex: 0,
      }, routeGroup);
      el('circle', { r: 5.5, fill: 'var(--paper)', stroke: color, 'stroke-width': 2 }, destNode);
      el('circle', { r: 2.2, fill: color }, destNode);

      const lbl = el('text', {
        x: 9,
        y: 3.5,
        class: 'map-dest-label',
      }, destNode);
      lbl.textContent = dest.place.split(',')[0];

      const showDestTip = (evt) => {
        if (!tooltipEl) return;
        tooltipEl.hidden = false;
        tooltipEl.innerHTML = `<strong>${dest.place}</strong><span class="tip-route">${dest.routeType}</span><p>${dest.note}</p>`;
        const rect = svg.getBoundingClientRect();
        tooltipEl.style.left = `${Math.min(rect.width - 230, Math.max(12, evt.clientX - rect.left + 12))}px`;
        tooltipEl.style.top = `${Math.max(12, evt.clientY - rect.top - 14)}px`;
      };
      destNode.addEventListener('mouseenter', showDestTip);
      destNode.addEventListener('mouseleave', () => {
        if (tooltipEl) tooltipEl.hidden = true;
      });
    }
  }

  // Origin Markers for all visible pigments
  const markerGroup = el('g');
  for (const p of pigments) {
    const pt = projectCoord(p.origin.lat, p.origin.lon);
    const isActive = selected && p.id === selected.id;
    const g = el('g', {
      transform: `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`,
      class: `pigment-marker ${isActive ? 'is-active' : ''}`,
      role: 'button',
      tabindex: 0,
      'aria-label': `${p.name} (${p.origin.place})`,
    }, markerGroup);

    if (isActive) {
      el('circle', { r: 14, fill: p.hex, opacity: 0.2, class: 'pulse-ring' }, g);
    }
    el('circle', {
      r: isActive ? 7.5 : 5.5,
      fill: p.hex,
      stroke: 'var(--paper)',
      'stroke-width': isActive ? 2.4 : 1.6,
    }, g);

    const activate = () => onSelectPigment(p.id);
    g.addEventListener('click', activate);
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });
    g.addEventListener('mouseenter', (evt) => {
      if (!tooltipEl) return;
      tooltipEl.hidden = false;
      tooltipEl.innerHTML = `<strong>${p.name} · ${p.zhName}</strong><span class="tip-route">${p.eraLabel} · ${p.origin.place}</span>`;
      const rect = svg.getBoundingClientRect();
      tooltipEl.style.left = `${Math.min(rect.width - 230, Math.max(12, evt.clientX - rect.left + 12))}px`;
      tooltipEl.style.top = `${Math.max(12, evt.clientY - rect.top - 14)}px`;
    });
    g.addEventListener('mouseleave', () => {
      if (tooltipEl) tooltipEl.hidden = true;
    });
  }
}

// Operation Cold War — World Layer (PixiJS 8)
// Visual world map only: terrain, provinces, sea zones, cities, country labels.
import { Application, Container, Graphics, Text, TextStyle } from './vendor/pixi.min.mjs';

const POLITICAL_PALETTE = ['#4f6d8c', '#7a5f86', '#5f8577', '#8a6a55', '#6d7a4f', '#856070', '#4f7f8c', '#7d7450'];

const state = {
  layers: { terrain: true, provinces: true, cities: true, labels: true },
  selected: null,
};

async function main() {
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: '#07131f',
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });
  document.getElementById('map').appendChild(app.canvas);

  const [provData, countryData, cityData, oceanData] = await Promise.all(
    ['./data/provinces.json', './data/countries.json', './data/cities.json', './data/ocean.json']
      .map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error('Failed to load ' + u); return r.json(); }))
  );

  const meta = provData.meta;
  const TERRAINS = meta.terrains;
  const MAP_W = meta.width, MAP_H = meta.height;
  const provinces = provData.provinces;
  const countries = countryData.countries;
  const cities = cityData.cities;
  const zones = oceanData.zones;
  const lakes = oceanData.lakes || [];

  const world = new Container();
  app.stage.addChild(world);

  const gOceanBase = new Graphics();
  const gZones = new Graphics();
  const gLand = new Graphics();
  const gProvBorders = new Graphics();
  const gCountryBorders = new Graphics();
  const gLakes = new Graphics();
  const gCoast = new Graphics();
  const gHighlight = new Graphics();
  const cityLayer = new Container();
  const labelLayer = new Container();
  const cityLabelLayer = new Container();
  world.addChild(gOceanBase, gZones, gLand, gLakes, gProvBorders, gCountryBorders, gCoast, gHighlight,
    cityLayer, labelLayer, cityLabelLayer);

  const hex = (c) => parseInt(c.replace('#', ''), 16);

  function tracePolys(g, polys) {
    for (const poly of polys) {
      for (const ring of poly) {
        if (ring.length < 3) continue;
        const flat = [];
        for (const [x, y] of ring) flat.push(x, y);
        g.poly(flat, true);
      }
    }
  }

  gOceanBase.rect(-MAP_W, -MAP_H, MAP_W * 3, MAP_H * 3).fill({ color: hex(TERRAINS.deep_ocean.color) });
  for (let lon = -180; lon <= 180; lon += 15) {
    const x = (lon + 180) * meta.scale;
    gOceanBase.moveTo(x, 0).lineTo(x, MAP_H);
  }
  for (let lat = meta.latBottom; lat <= meta.latTop; lat += 15) {
    const y = (meta.latTop - lat) * meta.scale;
    gOceanBase.moveTo(0, y).lineTo(MAP_W, y);
  }
  gOceanBase.stroke({ color: 0x3d7fa8, width: 1, alpha: 0.10, pixelLine: true });

  function drawZones() {
    gZones.clear();
    for (const z of zones) {
      tracePolys(gZones, z.p);
      gZones.fill({ color: hex(TERRAINS[z.t].color) });
    }
    for (const z of zones) {
      tracePolys(gZones, z.p);
      gZones.stroke({ color: 0x6fb3d9, width: 1, alpha: 0.16, pixelLine: true });
    }
  }

  const politicalColor = {};
  countries.forEach((c) => {
    politicalColor[c.c] = POLITICAL_PALETTE[(c.c.charCodeAt(0) * 7 + c.c.charCodeAt(1) * 3 + c.c.charCodeAt(2)) % POLITICAL_PALETTE.length];
  });

  function drawLand() {
    gLand.clear();
    for (const p of provinces) {
      tracePolys(gLand, p.p);
      const col = state.layers.terrain ? TERRAINS[p.t].color : politicalColor[p.c];
      gLand.fill({ color: hex(col) });
    }
  }

  function drawProvBorders() {
    gProvBorders.clear();
    if (!state.layers.provinces) return;
    for (const p of provinces) tracePolys(gProvBorders, p.p);
    gProvBorders.stroke({ color: 0x0a1420, width: 1, alpha: 0.55, pixelLine: true });
  }

  function drawCountryBorders() {
    gCountryBorders.clear();
    for (const c of countries) if (c.p) tracePolys(gCountryBorders, c.p);
    gCountryBorders.stroke({ color: 0xf1e3b8, width: 1.4, alpha: 0.85, pixelLine: true });
  }

  function drawLakes() {
    gLakes.clear();
    for (const rings of lakes) {
      const flat = [];
      for (const [x, y] of rings[0]) flat.push(x, y);
      if (flat.length >= 6) gLakes.poly(flat, true);
    }
    gLakes.fill({ color: 0x174a6e });
    gLakes.stroke({ color: 0x9fc7de, width: 1, alpha: 0.25, pixelLine: true });
  }

  function drawCoast() {
    gCoast.clear();
    for (const c of countries) if (c.p) tracePolys(gCoast, c.p);
    gCoast.stroke({ color: 0x8fd0f0, width: 2.6, alpha: 0.18, pixelLine: true });
  }

  drawZones();
  drawLand();
  drawLakes();
  drawProvBorders();
  drawCountryBorders();
  drawCoast();

  // ---------- cities ----------
  const cityMarkers = [];
  for (const c of cities) {
    const g = new Graphics();
    if (c.cap) {
      g.star(0, 0, 5, 5.2, 2.4).fill({ color: 0xffd45a }).stroke({ color: 0x1a1206, width: 1, pixelLine: true });
    } else {
      g.circle(0, 0, 2.8).fill({ color: 0xf4f7fa }).stroke({ color: 0x0b1420, width: 1, pixelLine: true });
    }
    g.position.set(c.x, c.y);
    cityLayer.addChild(g);
    cityMarkers.push({ g, c });
  }

  // ---------- labels ----------
  const labelStyle = new TextStyle({
    fontFamily: 'Georgia, "Times New Roman", serif',
    fontSize: 28,
    fontWeight: '600',
    fill: '#f3ead0',
    letterSpacing: 2,
    stroke: { color: '#050b12', width: 5, join: 'round' },
    dropShadow: { color: '#000000', alpha: 0.5, blur: 2, distance: 1 },
  });
  const countryLabels = [];
  const byImportance = [...countries].sort((a, b) => (a.lr - b.lr) || (b.a - a.a));
  for (const c of byImportance) {
    const t = new Text({ text: c.n.toUpperCase(), style: labelStyle });
    t.anchor.set(0.5);
    t.position.set(c.x, c.y);
    t.alpha = 0.9;
    labelLayer.addChild(t);
    countryLabels.push({ t, c });
  }

  const cityLabelStyle = new TextStyle({
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: 22,
    fontWeight: '600',
    fill: '#ffffff',
    stroke: { color: '#050b12', width: 4, join: 'round' },
  });
  const cityLabels = [];
  for (const c of cities) {
    const t = new Text({ text: c.n, style: cityLabelStyle });
    t.anchor.set(0, 0.5);
    t.position.set(c.x, c.y);
    cityLabelLayer.addChild(t);
    cityLabels.push({ t, c });
  }

  // ---------- camera ----------
  const cam = { x: 0, y: 0, scale: 1 };
  let minScale = 0.1;
  const maxScale = 14;

  function fitScale() {
    const w = app.screen.width, h = app.screen.height;
    return Math.min(w / MAP_W, h / MAP_H) * 0.98;
  }

  function clampCam() {
    const w = app.screen.width, h = app.screen.height;
    const vw = w / cam.scale, vh = h / cam.scale;
    const marginX = Math.min(vw * 0.4, 400), marginY = Math.min(vh * 0.4, 300);
    if (MAP_W <= vw) cam.x = MAP_W / 2 - vw / 2;
    else cam.x = Math.max(-marginX, Math.min(MAP_W - vw + marginX, cam.x));
    if (MAP_H <= vh) cam.y = MAP_H / 2 - vh / 2;
    else cam.y = Math.max(-marginY, Math.min(MAP_H - vh + marginY, cam.y));
  }

  function applyCam() {
    clampCam();
    world.scale.set(cam.scale);
    world.position.set(-cam.x * cam.scale, -cam.y * cam.scale);
    updateScaledElements();
  }

  function updateScaledElements() {
    const s = cam.scale;
    const fit = fitScale();
    const z = s / fit;
    for (const m of cityMarkers) m.g.scale.set((1 / s) * Math.min(1.7, 0.85 + z * 0.12));
    cityLayer.visible = state.layers.cities;

    labelLayer.visible = state.layers.labels;
    if (state.layers.labels) {
      const placed = [];
      for (const L of countryLabels) {
        const c = L.c;
        const targetPx = Math.max(9, Math.min(17, 8 + Math.sqrt(c.a) / 28));
        L.t.scale.set(targetPx / (28 * s));
        const pxW = L.t.width * s;
        const fits = pxW < c.w * s * 1.15 || z > 2.2;
        const rankOk = z >= 1.0 ? (c.lr <= 2 + z * 2.2) : c.lr <= 2;
        const bigEnough = c.a * s * s > 900 || z > 3;
        let vis = fits && rankOk && bigEnough;
        if (vis) {
          const sx = (c.x - cam.x) * s, sy = (c.y - cam.y) * s;
          const hw = pxW / 2 + 4, hh = targetPx / 2 + 3;
          if (sx < -hw || sx > app.screen.width + hw || sy < -hh || sy > app.screen.height + hh) vis = false;
          else {
            for (const r of placed) {
              if (Math.abs(sx - r.x) < hw + r.hw && Math.abs(sy - r.y) < hh + r.hh) { vis = false; break; }
            }
            if (vis) placed.push({ x: sx, y: sy, hw, hh });
          }
        }
        L.t.visible = vis;
      }
    }

    cityLabelLayer.visible = state.layers.cities && z > 2.0;
    if (cityLabelLayer.visible) {
      const placed = [];
      const list = [...cityLabels].sort((a, b) => (b.c.cap - a.c.cap) || (b.c.pop - a.c.pop));
      for (const L of list) {
        const c = L.c;
        L.t.scale.set(11 / (22 * s));
        let vis = z > 4.5 || c.cap || c.pop > 5000000 || (z > 3 && c.pop > 1500000);
        const sx = (c.x - cam.x) * s, sy = (c.y - cam.y) * s;
        if (sx < -20 || sx > app.screen.width + 20 || sy < -20 || sy > app.screen.height + 20) vis = false;
        if (vis) {
          L.t.position.set(c.x + 6 / s, c.y);
          const wpx = L.t.width * s, hpx = 12;
          for (const r of placed) {
            if (sx < r.x + r.w && sx + wpx > r.x && Math.abs(sy - r.y) < hpx) { vis = false; break; }
          }
          if (vis) placed.push({ x: sx, y: sy, w: wpx });
        }
        L.t.visible = vis;
      }
    }
  }

  function resetView() {
    cam.scale = fitScale();
    minScale = cam.scale * 0.9;
    const w = app.screen.width, h = app.screen.height;
    cam.x = MAP_W / 2 - w / cam.scale / 2;
    cam.y = MAP_H / 2 - h / cam.scale / 2;
    if (h > w * 1.2) {
      // portrait phones: zoom in a bit so the world isn't a thin strip, centered on Europe/Africa/Middle East
      cam.scale = fitScale() * 1.9;
      cam.x = 2100 - w / cam.scale / 2;
      cam.y = 600 - h / cam.scale / 2;
    }
    applyCam();
  }

  function zoomAt(sx, sy, factor) {
    const ns = Math.max(minScale, Math.min(maxScale, cam.scale * factor));
    const wx = cam.x + sx / cam.scale, wy = cam.y + sy / cam.scale;
    cam.scale = ns;
    cam.x = wx - sx / ns;
    cam.y = wy - sy / ns;
    applyCam();
  }

  // ---------- selection / hit testing ----------
  function pointInRing(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function pointInPolys(x, y, polys) {
    for (const poly of polys) {
      if (pointInRing(x, y, poly[0])) {
        let inHole = false;
        for (let h = 1; h < poly.length; h++) if (pointInRing(x, y, poly[h])) { inHole = true; break; }
        if (!inHole) return true;
      }
    }
    return false;
  }
  function bboxOf(polys) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const poly of polys) for (const [x, y] of poly[0]) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
    return [a, b, c, d];
  }
  for (const p of provinces) p._bb = bboxOf(p.p);
  for (const z of zones) z._bb = bboxOf(z.p);
  const inBB = (x, y, bb) => x >= bb[0] && x <= bb[2] && y >= bb[1] && y <= bb[3];

  function pick(wx, wy) {
    for (const p of provinces) if (inBB(wx, wy, p._bb) && pointInPolys(wx, wy, p.p)) return { kind: 'province', obj: p };
    for (const z of zones) if (inBB(wx, wy, z._bb) && pointInPolys(wx, wy, z.p)) return { kind: 'sea', obj: z };
    return null;
  }

  const inspector = document.getElementById('inspector');
  function showInspector(hit) {
    state.selected = hit;
    gHighlight.clear();
    if (!hit) { inspector.classList.add('hidden'); return; }
    const o = hit.obj;
    const terr = TERRAINS[o.t];
    tracePolys(gHighlight, o.p);
    gHighlight.fill({ color: 0xffffff, alpha: 0.18 });
    tracePolys(gHighlight, o.p);
    gHighlight.stroke({ color: 0xffe08a, width: 2.2, alpha: 0.95, pixelLine: true });
    document.getElementById('inspKind').textContent = hit.kind === 'sea' ? 'Sea Zone' : 'Province';
    document.getElementById('inspName').textContent = o.n;
    document.getElementById('inspCountry').textContent = hit.kind === 'sea' ? 'International waters' : o.cn;
    document.getElementById('inspSwatch').style.background = terr.color;
    document.getElementById('inspTerrain').textContent = terr.label;
    document.getElementById('inspMove').textContent = terr.move.toFixed(2) + '×';
    document.getElementById('inspDef').textContent = terr.defense.toFixed(2) + '×';
    document.getElementById('inspNear').textContent = (o.nc && o.nc.length) ? o.nc.join(', ') : '—';
    inspector.classList.remove('hidden');
  }

  // ---------- input: mouse + touch ----------
  const canvas = app.canvas;
  const pointers = new Map();
  let dragStart = null, moved = false, pinchDist = 0, pinchMid = null;

  canvas.addEventListener('pointerdown', (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY };
      moved = false;
      canvas.classList.add('dragging');
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      pinchMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      moved = true;
    }
    hideHint();
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (e.pointerType === 'mouse') updateCoords(e.clientX - rect.left, e.clientY - rect.top);
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const cur = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, cur);
    if (pointers.size === 1) {
      const dx = cur.x - prev.x, dy = cur.y - prev.y;
      if (dragStart && Math.hypot(cur.x - dragStart.x, cur.y - dragStart.y) > 6) moved = true;
      if (moved) {
        cam.x -= dx / cam.scale;
        cam.y -= dy / cam.scale;
        applyCam();
      }
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (pinchMid) {
        cam.x -= (mid.x - pinchMid.x) / cam.scale;
        cam.y -= (mid.y - pinchMid.y) / cam.scale;
      }
      if (pinchDist > 0 && d > 0) zoomAt(mid.x - rect.left, mid.y - rect.top, d / pinchDist);
      else applyCam();
      pinchDist = d;
      pinchMid = mid;
      moved = true;
    }
  });

  function endPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) { pinchDist = 0; pinchMid = null; }
    canvas.classList.remove('dragging');
    if (pointers.size === 0 && dragStart && !moved && e.type !== 'pointercancel') {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
      const wx = cam.x + sx / cam.scale, wy = cam.y + sy / cam.scale;
      showInspector(pick(wx, wy));
    }
    if (pointers.size === 1) {
      const [p] = [...pointers.values()];
      dragStart = { x: p.x, y: p.y };
    }
    if (pointers.size === 0) dragStart = null;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const factor = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015));
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, factor);
    hideHint();
  }, { passive: false });

  canvas.addEventListener('dblclick', (e) => {
    const rect = canvas.getBoundingClientRect();
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, 1.8);
  });

  document.addEventListener('gesturestart', (e) => e.preventDefault());

  const coordsEl = document.getElementById('coords');
  function updateCoords(sx, sy) {
    const wx = cam.x + sx / cam.scale, wy = cam.y + sy / cam.scale;
    const lon = wx / meta.scale - 180, lat = meta.latTop - wy / meta.scale;
    if (lon < -180 || lon > 180 || lat < meta.latBottom || lat > meta.latTop) { coordsEl.textContent = ''; return; }
    coordsEl.textContent = Math.abs(lat).toFixed(1) + '°' + (lat >= 0 ? 'N' : 'S') + '  ' + Math.abs(lon).toFixed(1) + '°' + (lon >= 0 ? 'E' : 'W');
  }

  let hintHidden = false;
  function hideHint() {
    if (hintHidden) return;
    hintHidden = true;
    setTimeout(() => document.getElementById('hint').classList.add('fade'), 4000);
  }
  setTimeout(() => document.getElementById('hint').classList.add('fade'), 9000);

  // ---------- HUD ----------
  document.getElementById('zoomIn').onclick = () => zoomAt(app.screen.width / 2, app.screen.height / 2, 1.5);
  document.getElementById('zoomOut').onclick = () => zoomAt(app.screen.width / 2, app.screen.height / 2, 1 / 1.5);
  document.getElementById('zoomReset').onclick = resetView;

  const legend = document.getElementById('legend');
  if (window.innerWidth <= 720) legend.classList.add('collapsed');
  document.getElementById('legendBtn').onclick = () => legend.classList.toggle('collapsed');

  const legendList = document.getElementById('legendList');
  for (const key of ['plains', 'mountains', 'forests', 'deserts', 'urban', 'shallow_ocean', 'deep_ocean']) {
    const t = TERRAINS[key];
    const li = document.createElement('li');
    li.innerHTML = '<span class="legend-name"><span class="swatch" style="background:' + t.color + '"></span>' + t.label + '</span>' +
      '<span class="num">' + t.move.toFixed(2) + '×</span><span class="num">' + t.defense.toFixed(2) + '×</span>';
    legendList.appendChild(li);
  }

  document.querySelectorAll('.tog').forEach((btn) => {
    btn.addEventListener('click', () => {
      const layer = btn.dataset.layer;
      state.layers[layer] = !state.layers[layer];
      btn.classList.toggle('on', state.layers[layer]);
      if (layer === 'terrain') drawLand();
      if (layer === 'provinces') drawProvBorders();
      applyCam();
    });
  });

  document.querySelectorAll('.close').forEach((b) => {
    b.addEventListener('click', () => {
      if (b.dataset.close === 'legend') legend.classList.add('collapsed');
      else showInspector(null);
    });
  });

  let lastW = window.innerWidth, lastH = window.innerHeight;
  window.addEventListener('resize', () => {
    setTimeout(() => {
      const cx = cam.x + lastW / cam.scale / 2, cy = cam.y + lastH / cam.scale / 2;
      lastW = app.screen.width; lastH = app.screen.height;
      minScale = fitScale() * 0.9;
      cam.x = cx - app.screen.width / cam.scale / 2;
      cam.y = cy - app.screen.height / cam.scale / 2;
      applyCam();
    }, 50);
  });

  resetView();

  const loading = document.getElementById('loading');
  loading.classList.add('done');
  setTimeout(() => loading.remove(), 500);

  window.OCW = { app, cam, provinces, zones, cities, countries, pick, showInspector, state, resetView };
}

main().catch((err) => {
  console.error(err);
  const l = document.getElementById('loading');
  if (l) l.innerHTML = '<div>Could not load the world map.</div><div style="font-size:11px">' + (err && err.message ? err.message : err) + '</div>';
});

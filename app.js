// Operation Cold War — World Layer (PixiJS 8)
// Satellite + bathymetry base, translucent political / tactical shading, textured sea zones,
// localized urban districts, cities, ocean/sea labels, two-step country -> province/city selection.
import { Application, Container, Graphics, Text, TextStyle, Sprite, Texture, Assets, TilingSprite, Matrix }
  from './vendor/pixi.min.mjs';

const state = {
  view: 'political', // 'political' | 'tactical'
  layers: { satellite: true, provinces: true, cities: true, labels: true, routes: true },
  highways: new Set(), // province ids with a built Military Highway
  selected: null, // { level: 'country'|'province'|'city'|'sea', ... }
};

// ---------------- procedural tileable textures ----------------
function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  return c;
}
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
// draw a shape at (x,y) and at wrapped offsets so the tile is seamless
function wrapped(size, x, y, fn) {
  for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
    const px = x + dx, py = y + dy;
    if (px > -40 && px < size + 40 && py > -40 && py < size + 40) fn(px, py);
  }
}

function texMountains() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d');
  const r = rng(11);
  for (let i = 0; i < 26; i++) {
    const x = r() * S, y = r() * S, w = 9 + r() * 12, h = 7 + r() * 9;
    wrapped(S, x, y, (px, py) => {
      // shadowed right face
      g.fillStyle = 'rgba(20,14,8,0.30)';
      g.beginPath(); g.moveTo(px, py - h); g.lineTo(px + w * 0.55, py + h * 0.5); g.lineTo(px, py + h * 0.5); g.closePath(); g.fill();
      // lit left face
      g.fillStyle = 'rgba(255,248,230,0.22)';
      g.beginPath(); g.moveTo(px, py - h); g.lineTo(px - w * 0.55, py + h * 0.5); g.lineTo(px, py + h * 0.5); g.closePath(); g.fill();
      // ridge outline
      g.strokeStyle = 'rgba(30,22,14,0.55)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(px - w * 0.55, py + h * 0.5); g.lineTo(px, py - h); g.lineTo(px + w * 0.55, py + h * 0.5); g.stroke();
      // snow cap hint
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(px - w * 0.12, py - h * 0.62); g.lineTo(px, py - h); g.lineTo(px + w * 0.12, py - h * 0.62); g.stroke();
    });
  }
  return c;
}
function texForests() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d');
  const r = rng(23);
  for (let i = 0; i < 150; i++) {
    const x = r() * S, y = r() * S, rad = 2.2 + r() * 2.6;
    wrapped(S, x, y, (px, py) => {
      g.fillStyle = 'rgba(4,22,8,0.38)';
      g.beginPath(); g.arc(px + 0.8, py + 0.9, rad, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(120,190,90,0.30)';
      g.beginPath(); g.arc(px, py, rad * 0.85, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(190,230,150,0.22)';
      g.beginPath(); g.arc(px - rad * 0.3, py - rad * 0.3, rad * 0.35, 0, Math.PI * 2); g.fill();
    });
  }
  return c;
}
function texDeserts() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d');
  const r = rng(37);
  for (let k = -2; k < 8; k++) {
    const y0 = k * 20;
    for (const [off, style, lw] of [[0, 'rgba(90,60,20,0.30)', 1.3], [-3, 'rgba(255,245,210,0.28)', 1.0]]) {
      g.strokeStyle = style; g.lineWidth = lw;
      g.beginPath();
      for (let x = -4; x <= S + 4; x += 4) {
        const y = y0 + off + Math.sin((x / S) * Math.PI * 4 + k) * 5 + Math.sin((x / S) * Math.PI * 2) * 2;
        if (x === -4) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  for (let i = 0; i < 420; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(80,55,20,0.22)' : 'rgba(255,250,225,0.22)';
    g.fillRect(r() * S, r() * S, 1, 1);
  }
  return c;
}
function texPlains() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d');
  const r = rng(53);
  // subtle contour lines
  for (let k = 0; k < 4; k++) {
    g.strokeStyle = 'rgba(20,40,10,0.16)'; g.lineWidth = 1;
    g.beginPath();
    const cx = r() * S, cy = r() * S;
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.2) {
      const rad = 14 + k * 7 + Math.sin(a * 3 + k) * 3;
      const x = cx + Math.cos(a) * rad * 1.4, y = cy + Math.sin(a) * rad;
      if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    for (const dx of [-S, 0, S]) { g.save(); g.translate(dx, 0); g.stroke(); g.restore(); }
  }
  for (let i = 0; i < 260; i++) {
    const x = r() * S, y = r() * S;
    g.strokeStyle = r() > 0.5 ? 'rgba(230,255,190,0.20)' : 'rgba(15,35,8,0.20)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1.5, y - 3); g.stroke();
  }
  return c;
}
function texShallow() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d');
  g.strokeStyle = 'rgba(210,245,255,0.30)'; g.lineWidth = 1.1;
  for (let k = -1; k < 9; k++) {
    const y0 = k * 16;
    g.beginPath();
    for (let x = -8; x <= S + 8; x += 2) {
      const y = y0 + Math.sin((x / S) * Math.PI * 4) * 3;
      if (x === -8) g.moveTo(x, y); else {
        // small wave crests
        g.quadraticCurveTo(x - 1, y - 2.2, x, y);
      }
    }
    g.stroke();
  }
  return c;
}
function texDeep() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d');
  g.strokeStyle = 'rgba(120,180,220,0.16)'; g.lineWidth = 1;
  for (let k = 0; k <= S; k += 32) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.stroke();
    g.beginPath(); g.moveTo(0, k); g.lineTo(S, k); g.stroke();
  }
  // bathymetric contour arcs
  g.strokeStyle = 'rgba(90,150,200,0.14)';
  for (let k = 0; k < 3; k++) {
    g.beginPath(); g.arc(64, 64, 18 + k * 14, 0.3, 2.6); g.stroke();
  }
  return c;
}
function texUrban() {
  const S = 64, c = makeCanvas(S), g = c.getContext('2d');
  const r = rng(71);
  // city blocks
  for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) {
    const v = r();
    g.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.20)';
    g.fillRect(x + 1.5, y + 1.5, 5, 5);
  }
  // streets
  g.strokeStyle = 'rgba(255,255,255,0.34)'; g.lineWidth = 1;
  for (let k = 0; k <= S; k += 8) {
    g.beginPath(); g.moveTo(k + 0.5, 0); g.lineTo(k + 0.5, S); g.stroke();
    g.beginPath(); g.moveTo(0, k + 0.5); g.lineTo(S, k + 0.5); g.stroke();
  }
  // diagonal avenue
  g.strokeStyle = 'rgba(255,240,200,0.30)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(0, S); g.lineTo(S, 0); g.stroke();
  return c;
}

function tileTexture(canvas) {
  const t = Texture.from(canvas);
  t.source.addressMode = 'repeat';
  return t;
}

// ---------------- colour helpers ----------------
const hex = (c) => parseInt(c.replace('#', ''), 16);
function shade(h, f) { // f<1 darken, f>1 lighten toward white
  const n = hex(h);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f <= 1) { r *= f; g *= f; b *= f; } else { const k = f - 1; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

const TACTICAL = {
  you:   { fill: '#1f8fff', city: '#073a80', label: 'Yours' },
  ally:  { fill: '#2f7fe0', city: '#0f3566', label: 'Ally' },
  enemy: { fill: '#e0342f', city: '#6e100e', label: 'Enemy' },
};
const NATO = ['CAN','GBR','FRA','DEU','ITA','ESP','PRT','NLD','BEL','LUX','DNK','NOR','ISL','POL','CZE','SVK','HUN',
  'ROU','BGR','GRC','TUR','HRV','SVN','ALB','MNE','MKD','EST','LVA','LTU','FIN','SWE'];
const KEY_ALLIES = ['JPN','KOR','AUS','NZL','PHL','ISR'];
const ADVERSARIES = ['RUS','BLR','PRK','IRN','SYR'];

async function main() {
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: '#04101c',
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });
  document.getElementById('map').appendChild(app.canvas);

  const [provData, countryData, cityData, oceanData, urbanData, satTex, ...extraData] = await Promise.all([
    ...['./data/provinces.json', './data/countries.json', './data/cities.json', './data/ocean.json', './data/urban.json']
      .map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error('Failed to load ' + u); return r.json(); })),
    Assets.load('./data/world_satellite.webp'),
    fetch('./data/sea_labels.json').then((r) => { if (!r.ok) throw new Error('Failed to load sea labels'); return r.json(); }),
    fetch('./data/routes.json').then((r) => { if (!r.ok) throw new Error('Failed to load routes'); return r.json(); }),
  ]);
  const [seaData, routeData] = extraData;

  const meta = provData.meta;
  const TERRAINS = meta.terrains;
  const MAP_W = meta.width, MAP_H = meta.height;
  const provinces = provData.provinces;
  const countries = countryData.countries;
  const cities = cityData.cities;
  const zones = oceanData.zones;
  const lakes = oceanData.lakes || [];
  const districts = urbanData.districts;

  const countryById = {};
  for (const c of countries) countryById[c.c] = c;
  const provById = {};
  for (const p of provinces) provById[p.id] = p;

  // tactical demo status
  const tactical = {};
  for (const c of countries) tactical[c.c] = 'neutral';
  tactical.USA = 'you';
  for (const a of [...NATO, ...KEY_ALLIES]) if (a in tactical) tactical[a] = 'ally';
  for (const a of ADVERSARIES) if (a in tactical) tactical[a] = 'enemy';
  // US territories follow the USA
  for (const t of ['PRI', 'GUM', 'VIR', 'ASM', 'MNP']) if (t in tactical) tactical[t] = 'you';

  // textures
  const TX = {
    mountains: tileTexture(texMountains()),
    forests: tileTexture(texForests()),
    deserts: tileTexture(texDeserts()),
    plains: tileTexture(texPlains()),
    shallow_ocean: tileTexture(texShallow()),
    deep_ocean: tileTexture(texDeep()),
    urban: tileTexture(texUrban()),
  };

  // ---------- scene graph ----------
  const world = new Container();
  app.stage.addChild(world);

  const gBackdrop = new Graphics();
  const satSprite = new Sprite(satTex);
  satSprite.width = MAP_W; satSprite.height = MAP_H;
  const gFallbackLand = new Graphics(); // flat terrain colours if satellite is toggled off
  const shallowMask = new Graphics();
  const deepMask = new Graphics();
  const shallowTex = new TilingSprite({ texture: TX.shallow_ocean, width: MAP_W, height: MAP_H });
  const deepTex = new TilingSprite({ texture: TX.deep_ocean, width: MAP_W, height: MAP_H });
  const gShallowTint = new Graphics();
  const gZoneLines = new Graphics();
  const landPatternLayer = new Container();
  const gPolitical = new Graphics();
  const gLakes = new Graphics();
  const gProvBorders = new Graphics();
  const gCountryBorders = new Graphics();
  const gCoast = new Graphics();
  const urbanLayer = new Container();
  const gHighlight = new Graphics();
  const laneLayer = new Container();
  const gLanes = new Graphics();
  const gLanePorts = new Graphics();
  laneLayer.addChild(gLanes, gLanePorts);
  const roadLayer = new Container();
  const gRoadCasing = new Graphics();
  const gRoadSecondary = new Graphics();
  const gRoadPrimary = new Graphics();
  roadLayer.addChild(gRoadCasing, gRoadSecondary, gRoadPrimary);
  const highwayLayer = new Container();
  const gHwyCasing = new Graphics();
  const gHwyCore = new Graphics();
  const gHwyCenter = new Graphics();
  highwayLayer.addChild(gHwyCasing, gHwyCore, gHwyCenter);
  const cityLayer = new Container();
  const seaLabelLayer = new Container();
  const gSelCountry = new Graphics();
  const selLabelLayer = new Container();

  world.addChild(gBackdrop, satSprite, gFallbackLand, deepTex, shallowTex, gShallowTint, gZoneLines,
    landPatternLayer, gPolitical, gLakes, gProvBorders, gCountryBorders, gCoast, laneLayer, urbanLayer,
    roadLayer, highwayLayer, gHighlight,
    cityLayer, gSelCountry, seaLabelLayer, selLabelLayer);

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
  function traceOuter(g, polys) {
    for (const poly of polys) {
      const ring = poly[0];
      if (ring.length < 3) continue;
      const flat = [];
      for (const [x, y] of ring) flat.push(x, y);
      g.poly(flat, true);
    }
  }

  gBackdrop.rect(-MAP_W, -MAP_H, MAP_W * 3, MAP_H * 3).fill({ color: 0x06203a });

  // sea zone masks + translucent styling
  for (const z of zones) tracePolys(shallowMask, z.t === 'shallow_ocean' ? z.p : []);
  shallowMask.fill({ color: 0xffffff });
  for (const z of zones) tracePolys(deepMask, z.t === 'deep_ocean' ? z.p : []);
  deepMask.fill({ color: 0xffffff });
  shallowTex.mask = shallowMask;
  deepTex.mask = deepMask;
  shallowTex.alpha = 0.55;
  deepTex.alpha = 0.45;
  world.addChild(shallowMask, deepMask);
  shallowMask.renderable = true; deepMask.renderable = true;
  shallowMask.alpha = 0.001; deepMask.alpha = 0.001;

  for (const z of zones) {
    if (z.t === 'shallow_ocean') { tracePolys(gShallowTint, z.p); }
  }
  gShallowTint.fill({ color: 0x7fe3ff, alpha: 0.07 });
  for (const z of zones) traceOuter(gZoneLines, z.p);
  gZoneLines.stroke({ color: 0x9fdcff, width: 1, alpha: 0.13, pixelLine: true });

  // land terrain pattern overlays (subtle, so the satellite imagery stays readable)
  const PATTERN_ALPHA = { mountains: 0.55, forests: 0.5, deserts: 0.45, plains: 0.35 };
  const patternSprites = [];
  for (const t of ['plains', 'forests', 'deserts', 'mountains']) {
    const mask = new Graphics();
    for (const p of provinces) if (p.t === t) tracePolys(mask, p.p);
    mask.fill({ color: 0xffffff });
    mask.alpha = 0.001;
    const ts = new TilingSprite({ texture: TX[t], width: MAP_W, height: MAP_H });
    ts.mask = mask;
    ts.alpha = PATTERN_ALPHA[t];
    landPatternLayer.addChild(ts, mask);
    patternSprites.push(ts);
  }

  function drawFallbackLand() {
    gFallbackLand.clear();
    if (state.layers.satellite) return;
    for (const z of zones) { tracePolys(gFallbackLand, z.p); gFallbackLand.fill({ color: hex(TERRAINS[z.t].color) }); }
    for (const p of provinces) { tracePolys(gFallbackLand, p.p); gFallbackLand.fill({ color: hex(TERRAINS[p.t].color) }); }
  }

  // political / tactical shading per country
  function countryShade(c) {
    if (state.view === 'political') return { fill: hex(c.col), alpha: 0.62, city: hex(c.dark) };
    const st = tactical[c.c] || 'neutral';
    if (st === 'neutral') return null;
    const t = TACTICAL[st];
    return { fill: hex(t.fill), alpha: st === 'you' ? 0.50 : 0.46, city: hex(t.city) };
  }

  function drawPolitical() {
    gPolitical.clear();
    gPolitical.blendMode = state.view === 'political' ? 'color' : 'normal';
    for (const c of countries) {
      if (!c.p) continue;
      const s = countryShade(c);
      if (!s) continue;
      tracePolys(gPolitical, c.p);
      gPolitical.fill({ color: s.fill, alpha: s.alpha });
    }
  }

  function drawProvBorders() {
    gProvBorders.clear();
    if (!state.layers.provinces) return;
    for (const p of provinces) tracePolys(gProvBorders, p.p);
    gProvBorders.stroke({ color: 0x05090f, width: 1.3, alpha: 0.62, pixelLine: true });
    for (const p of provinces) tracePolys(gProvBorders, p.p);
    gProvBorders.stroke({ color: 0xffffff, width: 1, alpha: 0.16, pixelLine: true });
  }

  function drawCountryBorders() {
    gCountryBorders.clear();
    for (const c of countries) if (c.p) tracePolys(gCountryBorders, c.p);
    gCountryBorders.stroke({ color: 0x03060a, width: 3.6, alpha: 0.75, pixelLine: true });
    for (const c of countries) if (c.p) tracePolys(gCountryBorders, c.p);
    gCountryBorders.stroke({ color: 0xfff4d2, width: 1.5, alpha: 1, pixelLine: true });
  }

  function drawLakes() {
    gLakes.clear();
    for (const rings of lakes) {
      const flat = [];
      for (const [x, y] of rings[0]) flat.push(x, y);
      if (flat.length >= 6) gLakes.poly(flat, true);
    }
    gLakes.fill({ color: 0x1d5f8a, alpha: 0.35 });
  }

  function drawCoast() {
    gCoast.clear();
    for (const c of countries) if (c.p) tracePolys(gCoast, c.p);
    gCoast.stroke({ color: 0x02101c, width: 4.2, alpha: 0.6, pixelLine: true });
    for (const c of countries) if (c.p) tracePolys(gCoast, c.p);
    gCoast.stroke({ color: 0xd6f4ff, width: 1.4, alpha: 0.8, pixelLine: true });
  }

  // ---------- urban districts ----------
  const urbanTexMatrix = new Matrix();
  function drawUrban() {
    urbanLayer.removeChildren().forEach((ch) => ch.destroy());
    for (const d of districts) {
      const c = countryById[d.c];
      if (!c) continue;
      const s = countryShade(c);
      const gFill = new Graphics();
      tracePolys(gFill, d.g);
      if (s) gFill.fill({ color: s.city, alpha: 0.86 });
      else gFill.fill({ color: 0x2a2f38, alpha: 0.62 });
      const gTex = new Graphics();
      tracePolys(gTex, d.g);
      gTex.fill({ texture: TX.urban, matrix: urbanTexMatrix, alpha: 0.75 });
      const gEdge = new Graphics();
      tracePolys(gEdge, d.g);
      gEdge.stroke({ color: s ? shade(c.col, 1.55) : 0xe8e8e8, width: 1.2, alpha: 0.9, pixelLine: true });
      urbanLayer.addChild(gFill, gTex, gEdge);
    }
  }

  drawFallbackLand();
  drawLakes();
  drawProvBorders();
  drawCountryBorders();
  drawCoast();
  drawPolitical();
  drawUrban();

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

  // ---------- ocean / sea labels (the only always-on map text) ----------
  const seaStyles = [0, 1, 2, 3].map((tier) => new TextStyle({
    fontFamily: 'Georgia, "Times New Roman", serif',
    fontStyle: 'italic',
    fontSize: 30,
    fontWeight: tier === 0 ? '600' : '400',
    fill: tier === 0 ? '#d4ecff' : '#c2e2f6',
    letterSpacing: tier === 0 ? 7 : tier === 1 ? 3 : 1.5,
    stroke: { color: '#031a30', width: 4, join: 'round', alpha: 0.75 },
  }));
  const SEA_PX = [19, 14, 12.5, 11]; // on-screen font size per tier
  const seaLabels = [];
  for (const L of seaData.labels) {
    const t = new Text({ text: L.t === 0 ? L.n.toUpperCase() : L.n, style: seaStyles[L.t] });
    t.anchor.set(0.5);
    t.position.set(L.x, L.y);
    t.alpha = L.t === 0 ? 0.9 : 0.82;
    seaLabelLayer.addChild(t);
    seaLabels.push({ t, L });
  }

  // ---------- temporary selection labels (country / province / city / sea) ----------
  const selCountryStyle = new TextStyle({
    fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 32, fontWeight: '700',
    fill: '#fff6dc', letterSpacing: 2.5,
    stroke: { color: '#050b12', width: 6, join: 'round' },
    dropShadow: { color: '#000000', alpha: 0.7, blur: 3, distance: 1 },
  });
  const selDetailStyle = new TextStyle({
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', fontSize: 26, fontWeight: '700',
    fill: '#ffffff', stroke: { color: '#050b12', width: 5, join: 'round' },
    dropShadow: { color: '#000000', alpha: 0.6, blur: 2, distance: 1 },
  });
  const selSeaStyle = new TextStyle({
    fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: 'italic', fontSize: 28, fontWeight: '600',
    fill: '#e6f6ff', letterSpacing: 2, stroke: { color: '#031a30', width: 5, join: 'round' },
  });
  const selCountryLabel = new Text({ text: '', style: selCountryStyle });
  const selDetailLabel = new Text({ text: '', style: selDetailStyle });
  selCountryLabel.anchor.set(0.5);
  selDetailLabel.anchor.set(0.5);
  selCountryLabel.visible = false;
  selDetailLabel.visible = false;
  selLabelLayer.addChild(selCountryLabel, selDetailLabel);

  // ---------- roads, military highways, maritime lanes & ports ----------
  const HW_KEY = 'ocw.militaryHighways.v1';
  const HIGHWAY_BONUS = (routeData.meta && routeData.meta.highwayBonus) || 1.5;
  try {
    const saved = JSON.parse(localStorage.getItem(HW_KEY) || '[]');
    if (Array.isArray(saved)) for (const id of saved) if (provById[id]) state.highways.add(id);
  } catch (_) {}
  function saveHighways() {
    try { localStorage.setItem(HW_KEY, JSON.stringify([...state.highways])); } catch (_) {}
  }

  const roads = routeData.roads || [];
  const lanes = routeData.lanes || [];
  const ports = routeData.ports || [];
  const roadsByProv = {};
  roads.forEach((r, i) => {
    (roadsByProv[r.a] ||= []).push(i);
    if (r.b !== r.a) (roadsByProv[r.b] ||= []).push(i);
  });
  const portsByProv = {};
  for (const p of ports) (portsByProv[p.p] ||= []).push(p);

  function tracePts(g, pts) {
    if (!pts || pts.length < 2) return;
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  }
  // split a polyline into dash segments of length `dash` separated by `gap` (world units)
  function dashPts(pts, dash, gap) {
    const out = [];
    let on = true, remain = dash, cur = null;
    for (let i = 0; i < pts.length - 1; i++) {
      let [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      let segLen = Math.hypot(x1 - x0, y1 - y0);
      if (segLen < 1e-6) continue;
      const ux = (x1 - x0) / segLen, uy = (y1 - y0) / segLen;
      while (segLen > 1e-6) {
        const step = Math.min(remain, segLen);
        const nx = x0 + ux * step, ny = y0 + uy * step;
        if (on) {
          if (!cur) cur = [[x0, y0]];
          cur.push([nx, ny]);
        }
        x0 = nx; y0 = ny;
        segLen -= step;
        remain -= step;
        if (remain <= 1e-6) {
          if (on && cur) { out.push(cur); cur = null; }
          on = !on;
          remain = on ? dash : gap;
        }
      }
    }
    if (on && cur) out.push(cur);
    return out;
  }

  const roadScreenWidth = (z, kind) => {
    const t = Math.max(0, Math.min(1, (Math.log(Math.max(z, 0.5)) / Math.log(2)) / 3));
    if (kind === 'secondary') return 0.55 + 0.85 * t;
    if (kind === 'primary') return 1.05 + 1.35 * t;
    if (kind === 'casing') return 1.0 + 1.2 * t;
    if (kind === 'hwy') return 2.6 + 2.6 * t;
    return 1;
  };

  let lastRouteKey = '';
  function drawRoutes(force) {
    const s = cam.scale;
    const z = s / fitScale();
    const key = s.toFixed(4) + '|' + state.layers.routes + '|' + state.highways.size + '|' + [...state.highways].join(',');
    if (!force && key === lastRouteKey) return;
    lastRouteKey = key;
    const vis = state.layers.routes;
    laneLayer.visible = vis;
    roadLayer.visible = vis;
    highwayLayer.visible = vis;
    gLanes.clear(); gLanePorts.clear();
    gRoadCasing.clear(); gRoadSecondary.clear(); gRoadPrimary.clear();
    gHwyCasing.clear(); gHwyCore.clear(); gHwyCenter.clear();
    if (!vis) return;
    const px = (w) => w / s; // screen px -> world units

    // maritime lanes (dashed)
    const dashScale = Math.max(0.8, Math.min(1.4, Math.sqrt(z)));
    for (const L of lanes) {
      const trunk = L.k === 'trunk' || L.k === 'canal';
      const fade = trunk ? 1 : Math.max(0, Math.min(1, (z - 0.9) / 0.9));
      if (fade <= 0.02) continue;
      const dash = px((trunk ? 9 : 5.5) * dashScale), gap = px((trunk ? 6 : 4.5) * dashScale);
      const segs = dashPts(L.pts, dash, gap);
      for (const seg of segs) tracePts(gLanes, seg);
      gLanes.stroke({
        color: L.k === 'canal' ? 0xb8f3ff : trunk ? 0x9fe6ff : 0xbfeeff,
        width: px(trunk ? 1.5 : 1.0),
        alpha: (trunk ? 0.78 : 0.55) * fade,
        cap: 'round',
      });
    }
    // port anchors + approach spurs
    const portFade = Math.max(0, Math.min(1, (z - 0.8) / 0.8));
    for (const p of ports) {
      if (!p.hub && z < 1.8) continue;
      const a = (p.hub ? 0.9 : 0.7) * (p.hub ? Math.max(portFade, 0.35) : Math.max(0, Math.min(1, (z - 1.8) / 1.0)));
      if (a <= 0.02) continue;
      gLanePorts.moveTo(p.x, p.y).lineTo(p.ax, p.ay);
      gLanePorts.stroke({ color: 0xd8f6ff, width: px(0.9), alpha: a * 0.7 });
      const r = px(p.hub ? 3.1 : 2.3);
      // anchor glyph: ring + shank + flukes
      gLanePorts.circle(p.ax, p.ay - r * 0.95, r * 0.32).stroke({ color: 0xe8fbff, width: px(0.9), alpha: a });
      gLanePorts.moveTo(p.ax, p.ay - r * 0.62).lineTo(p.ax, p.ay + r * 0.95);
      gLanePorts.moveTo(p.ax - r * 0.62, p.ay - r * 0.25).lineTo(p.ax + r * 0.62, p.ay - r * 0.25);
      gLanePorts.moveTo(p.ax - r * 0.85, p.ay + r * 0.35).quadraticCurveTo(p.ax - r * 0.6, p.ay + r * 1.05, p.ax, p.ay + r * 0.95);
      gLanePorts.moveTo(p.ax + r * 0.85, p.ay + r * 0.35).quadraticCurveTo(p.ax + r * 0.6, p.ay + r * 1.05, p.ax, p.ay + r * 0.95);
      gLanePorts.stroke({ color: 0xe8fbff, width: px(1.0), alpha: a, cap: 'round' });
    }

    // standard roads
    const secFade = Math.max(0, Math.min(1, (z - 1.15) / 1.1));
    const priFade = 0.45 + 0.55 * Math.max(0, Math.min(1, (z - 0.7) / 0.8));
    const isHwy = (r) => state.highways.has(r.a) || state.highways.has(r.b);
    const casingW = roadScreenWidth(z, 'casing');
    for (const r of roads) {
      if (isHwy(r)) continue;
      if (r.k === 'secondary' && secFade <= 0.02) continue;
      tracePts(gRoadCasing, r.pts);
    }
    gRoadCasing.stroke({ color: 0x1a120a, width: px(roadScreenWidth(z, 'primary') + casingW), alpha: 0.42 * priFade, cap: 'round', join: 'round' });
    for (const r of roads) {
      if (isHwy(r) || r.k !== 'secondary' || secFade <= 0.02) continue;
      tracePts(gRoadSecondary, r.pts);
    }
    gRoadSecondary.stroke({ color: 0xf3e6c8, width: px(roadScreenWidth(z, 'secondary')), alpha: 0.7 * secFade, cap: 'round', join: 'round' });
    for (const r of roads) {
      if (isHwy(r) || r.k !== 'primary') continue;
      tracePts(gRoadPrimary, r.pts);
    }
    gRoadPrimary.stroke({ color: 0xfff1cf, width: px(roadScreenWidth(z, 'primary')), alpha: 0.88 * priFade, cap: 'round', join: 'round' });

    // military highways: bold dual-stroke amber/gold
    const hw = roadScreenWidth(z, 'hwy');
    for (const r of roads) if (isHwy(r)) tracePts(gHwyCasing, r.pts);
    gHwyCasing.stroke({ color: 0x2a1a02, width: px(hw + 2.2), alpha: 0.85, cap: 'round', join: 'round' });
    for (const r of roads) if (isHwy(r)) tracePts(gHwyCore, r.pts);
    gHwyCore.stroke({ color: 0xffb627, width: px(hw), alpha: 1, cap: 'round', join: 'round' });
    for (const r of roads) if (isHwy(r)) tracePts(gHwyCenter, r.pts);
    gHwyCenter.stroke({ color: 0xfff0b0, width: px(Math.max(0.8, hw * 0.32)), alpha: 0.95, cap: 'round', join: 'round' });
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

  // keep pattern tiles a readable on-screen size at every zoom level
  function updateTextureScales() {
    const s = cam.scale;
    const px = Math.max(0.35, Math.min(3.0, 0.9 / Math.sqrt(Math.max(s, 0.05)) * 0.75 + s * 0.55));
    for (const ts of patternSprites) ts.tileScale.set(px);
    shallowTex.tileScale.set(px);
    deepTex.tileScale.set(px * 1.3);
    const up = Math.max(0.25, Math.min(1.2, s * 0.9));
    urbanTexMatrix.identity().scale(up, up);
  }

  function applyCam() {
    clampCam();
    world.scale.set(cam.scale);
    world.position.set(-cam.x * cam.scale, -cam.y * cam.scale);
    updateTextureScales();
    drawUrban();
    updateScaledElements();
  }

  function updateScaledElements() {
    const s = cam.scale;
    const fit = fitScale();
    const z = s / fit;
    for (const m of cityMarkers) m.g.scale.set((1 / s) * Math.min(1.7, 0.85 + z * 0.12));
    cityLayer.visible = state.layers.cities;
    urbanLayer.visible = state.layers.cities;

    drawRoutes();
    drawSelection();
    updateSelectionLabels();
    updateSeaLabels(z);
  }

  function updateSeaLabels(z) {
    seaLabelLayer.visible = state.layers.labels;
    if (!state.layers.labels) return;
    const s = cam.scale;
    const placed = [];
    // temporary selection labels occupy space too, so sea names never collide with them
    for (const t of [selCountryLabel, selDetailLabel]) {
      if (!t.visible) continue;
      const sx = (t.x - cam.x) * s, sy = (t.y - cam.y) * s;
      placed.push({ x: sx, y: sy, hw: t.width * s / 2 + 4, hh: t.height * s / 2 + 3 });
    }
    for (const S of seaLabels) {
      const tier = S.L.t;
      const minZ = [0, 1.1, 1.9, 3.2][tier];
      let vis = z >= minZ;
      const narrow = app.screen.width < 720 ? (tier === 0 ? 0.55 : 0.8) : 1;
      const px = SEA_PX[tier] * narrow * Math.min(1.25, Math.max(1, 1 + (z - 1) * 0.04));
      S.t.scale.set(px / (30 * s));
      if (vis) {
        const sx = (S.L.x - cam.x) * s, sy = (S.L.y - cam.y) * s;
        const hw = S.t.width * s / 2 + 6, hh = px / 2 + 4;
        // hide labels that would be cut off by the screen edge or sit under the top bar
        if (sx - hw < 2 || sx + hw > app.screen.width - 2 || sy - hh < 92 || sy + hh > app.screen.height - 2) vis = false;
        else {
          for (const r of placed) {
            if (Math.abs(sx - r.x) < hw + r.hw && Math.abs(sy - r.y) < hh + r.hh) { vis = false; break; }
          }
          if (vis) placed.push({ x: sx, y: sy, hw, hh });
        }
      }
      S.t.visible = vis;
    }
  }

  function updateSelectionLabels() {
    const s = cam.scale;
    const sel = state.selected;
    selCountryLabel.visible = false;
    selDetailLabel.visible = false;
    if (!sel) return;
    if (sel.level === 'sea') {
      selDetailLabel.style = selSeaStyle;
      selDetailLabel.text = sel.name;
      selDetailLabel.scale.set(15 / (28 * s));
      selDetailLabel.position.set(sel.obj.x, sel.obj.y);
      selDetailLabel.visible = true;
      return;
    }
    const c = sel.country;
    const anchor = countryAnchor(c);
    selCountryLabel.text = c.n.toUpperCase();
    let cpx = Math.max(15, Math.min(22, 13 + Math.sqrt(c.a) / 24));
    selCountryLabel.scale.set(cpx / (32 * s));
    // shrink long names so they stay inside the screen (and mostly inside the country)
    const maxW = app.screen.width * 0.86;
    if (selCountryLabel.width * s > maxW) {
      cpx *= maxW / (selCountryLabel.width * s);
      selCountryLabel.scale.set(cpx / (32 * s));
    }
    selCountryLabel.position.set(anchor.x, anchor.y);
    selCountryLabel.visible = true;
    if (sel.level === 'province' || sel.level === 'city') {
      selDetailLabel.style = selDetailStyle;
      const name = sel.level === 'city' ? sel.urban.n : sel.obj.n;
      selDetailLabel.text = sel.level === 'city' ? '◆ ' + name : name;
      selDetailLabel.scale.set(14 / (26 * s));
      const lx = sel.level === 'city' ? sel.urban.x : sel.obj.x;
      const ly = sel.level === 'city' ? sel.urban.y : sel.obj.y;
      selDetailLabel.position.set(lx, ly + 14 / s);
      // keep the detail label from covering the country name
      const dx = Math.abs(lx - anchor.x) * s, dy = Math.abs((ly + 14 / s) - anchor.y) * s;
      const hw = (selDetailLabel.width + selCountryLabel.width) * s / 2;
      const hh = (14 + cpx) / 2 + 2;
      if (dx < hw && dy < hh) selDetailLabel.position.set(lx, anchor.y + (hh + 4) / s);
      selDetailLabel.visible = true;
    }
  }

  function resetView() {
    cam.scale = fitScale();
    minScale = cam.scale * 0.9;
    const w = app.screen.width, h = app.screen.height;
    cam.x = MAP_W / 2 - w / cam.scale / 2;
    cam.y = MAP_H / 2 - h / cam.scale / 2;
    if (h > w * 1.2) {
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

  // focus on a lon/lat box (used for verification screenshots)
  function focusBox(lon0, lat0, lon1, lat1) {
    const x0 = (lon0 + 180) * meta.scale, x1 = (lon1 + 180) * meta.scale;
    const y0 = (meta.latTop - lat0) * meta.scale, y1 = (meta.latTop - lat1) * meta.scale;
    const w = app.screen.width, h = app.screen.height;
    cam.scale = Math.min(w / Math.abs(x1 - x0), h / Math.abs(y1 - y0));
    cam.x = (x0 + x1) / 2 - w / cam.scale / 2;
    cam.y = (y0 + y1) / 2 - h / cam.scale / 2;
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
  for (const d of districts) d._bb = bboxOf(d.g);
  const inBB = (x, y, bb) => x >= bb[0] && x <= bb[2] && y >= bb[1] && y <= bb[3];

  function pick(wx, wy) {
    let urban = null;
    if (state.layers.cities) {
      for (const d of districts) if (inBB(wx, wy, d._bb) && pointInPolys(wx, wy, d.g)) { urban = d; break; }
    }
    for (const p of provinces) if (inBB(wx, wy, p._bb) && pointInPolys(wx, wy, p.p)) return { kind: 'province', obj: p, urban };
    for (const z of zones) if (inBB(wx, wy, z._bb) && pointInPolys(wx, wy, z.p)) return { kind: 'sea', obj: z };
    return null;
  }

  const inspector = document.getElementById('inspector');
  const tacBtn = document.getElementById('tacStatus');
  const urbanNote = document.getElementById('inspUrban');
  const backBtn = document.getElementById('inspBack');
  const promptEl = document.getElementById('inspPrompt');
  const terrainRow = document.querySelector('#inspector .terrain-row');
  const statsEl = document.querySelector('#inspector .stats');
  const nearEl = document.querySelector('#inspector .near');
  const nearLabel = nearEl.querySelector('.stat-label');
  const $ = (id) => document.getElementById(id);

  // ---------- country geometry helpers ----------
  const provsByCountry = {};
  for (const p of provinces) (provsByCountry[p.c] ||= []).push(p);
  const citiesByCountry = {};
  for (const c of cities) {
    const p = provById[c.p];
    if (p) (citiesByCountry[p.c] ||= []).push(c);
  }
  function ringArea(ring) {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    return Math.abs(a / 2);
  }
  // pole of inaccessibility (grid search) of a polygon: a good "visual centre" on the main landmass
  function poleOf(poly) {
    const ring = poly[0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const inside = (x, y) => {
      if (!pointInRing(x, y, ring)) return false;
      for (let h = 1; h < poly.length; h++) if (pointInRing(x, y, poly[h])) return false;
      return true;
    };
    const distEdge = (x, y) => {
      let best = Infinity;
      for (const r of poly) {
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
          const ax = r[j][0], ay = r[j][1], bx = r[i][0], by = r[i][1];
          const dx = bx - ax, dy = by - ay;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          best = Math.min(best, Math.hypot(x - (ax + t * dx), y - (ay + t * dy)));
        }
      }
      return best;
    };
    let best = null;
    const search = (ax0, ay0, ax1, ay1, n) => {
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
        const x = ax0 + (ax1 - ax0) * i / n, y = ay0 + (ay1 - ay0) * j / n;
        if (!inside(x, y)) continue;
        const d = distEdge(x, y);
        if (!best || d > best.d) best = { x, y, d };
      }
    };
    search(x0, y0, x1, y1, 28);
    if (best) {
      const sx = (x1 - x0) / 28, sy = (y1 - y0) / 28;
      search(best.x - sx, best.y - sy, best.x + sx, best.y + sy, 8);
    } else {
      best = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, d: 0 };
    }
    return best;
  }
  const anchorCache = {};
  function countryAnchor(c) {
    if (anchorCache[c.c]) return anchorCache[c.c];
    let main = null, bestA = -1;
    for (const poly of c.p || []) { const a = ringArea(poly[0]); if (a > bestA) { bestA = a; main = poly; } }
    const a = main ? poleOf(main) : { x: c.x, y: c.y };
    anchorCache[c.c] = a;
    return a;
  }

  // ---------- sea zone naming ----------
  function llOf(x, y) { return [x / meta.scale - 180, meta.latTop - y / meta.scale]; }
  function ringContainsLL(lon, lat, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function seaNameForZone(z) {
    const [lon, lat] = llOf(z.x, z.y);
    let found = null, foundArea = Infinity;
    for (const a of seaData.areas) {
      for (const ring of a.r) {
        if (!ringContainsLL(lon, lat, ring)) continue;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        const area = (x1 - x0) * (y1 - y0);
        if (area < foundArea) { foundArea = area; found = a.n; }
      }
    }
    if (found) return found;
    let n = z.n.replace(/ \((Open|Coastal)\)$/, '');
    if (/^(North|South) (Atlantic|Pacific)$/.test(n)) n = n.split(' ')[1] + ' Ocean';
    if (n === 'Yellow & East China Sea') n = 'Yellow & East China Seas';
    if (n === 'Bering Sea & Gulf of Alaska') n = 'Bering Sea & Gulf of Alaska';
    return n;
  }

  // ---------- tactical status button ----------
  function refreshTacBtn() {
    const sel = state.selected;
    if (!sel || sel.level === 'sea' || state.view !== 'tactical') { tacBtn.classList.add('hidden'); return; }
    const c = sel.country;
    const st = tactical[c.c] || 'neutral';
    const label = st === 'neutral' ? 'Neutral' : TACTICAL[st].label;
    tacBtn.textContent = c.n + ' status: ' + label + '  (tap to change)';
    tacBtn.dataset.status = st;
    tacBtn.classList.remove('hidden');
  }

  // ---------- selection rendering ----------
  function drawSelection() {
    const sel = state.selected;
    gHighlight.clear();
    gSelCountry.clear();
    if (!sel) return;
    if (sel.level === 'sea') {
      tracePolys(gHighlight, sel.obj.p);
      gHighlight.fill({ color: 0xffffff, alpha: 0.12 });
      tracePolys(gHighlight, sel.obj.p);
      gHighlight.stroke({ color: 0xffe08a, width: 2.2, alpha: 0.95, pixelLine: true });
      return;
    }
    const c = sel.country;
    if (c.p) {
      tracePolys(gSelCountry, c.p);
      gSelCountry.fill({ color: 0xffffff, alpha: sel.level === 'country' ? 0.12 : 0.05 });
      traceOuter(gSelCountry, c.p);
      gSelCountry.stroke({ color: 0x1a1206, width: 6 / cam.scale, alpha: 0.6 });
      traceOuter(gSelCountry, c.p);
      gSelCountry.stroke({ color: 0xffd45a, width: 2.8 / cam.scale, alpha: 1 });
    }
    if (sel.level === 'province' || sel.level === 'city') {
      tracePolys(gHighlight, sel.obj.p);
      gHighlight.fill({ color: 0xffffff, alpha: 0.2 });
      tracePolys(gHighlight, sel.obj.p);
      gHighlight.stroke({ color: 0xffffff, width: 2.2, alpha: 0.95, pixelLine: true });
      if (sel.level === 'city' && sel.urban) {
        tracePolys(gHighlight, sel.urban.g);
        gHighlight.fill({ color: 0xffffff, alpha: 0.18 });
        tracePolys(gHighlight, sel.urban.g);
        gHighlight.stroke({ color: 0xffffff, width: 2.4, alpha: 1, pixelLine: true });
      }
    }
  }

  function terrainSummary(code) {
    const list = provsByCountry[code] || [];
    const tot = list.reduce((a, p) => a + (p.a || 1), 0) || 1;
    const by = {};
    for (const p of list) by[p.t] = (by[p.t] || 0) + (p.a || 1);
    return Object.entries(by).sort((a, b) => b[1] - a[1])
      .map(([t, a]) => TERRAINS[t].label + ' ' + Math.round(a / tot * 100) + '%').join(' · ');
  }

  function showSelection(sel) {
    state.selected = sel;
    drawSelection();
    if (!sel) {
      inspector.classList.add('hidden');
      tacBtn.classList.add('hidden');
      hwyBox.classList.add('hidden');
      updateScaledElements();
      return;
    }
    urbanNote.classList.add('hidden');
    promptEl.classList.add('hidden');
    backBtn.classList.add('hidden');
    terrainRow.classList.remove('hidden');
    statsEl.classList.remove('hidden');
    nearEl.classList.remove('hidden');

    if (sel.level === 'country') {
      const c = sel.country;
      const np = (provsByCountry[c.c] || []).length;
      const nc = (citiesByCountry[c.c] || []).length;
      $('inspKind').textContent = 'Country';
      $('inspName').textContent = c.n;
      $('inspCountry').textContent = np + (np === 1 ? ' province' : ' provinces') + ' · ' + nc + (nc === 1 ? ' major city' : ' major cities');
      terrainRow.classList.add('hidden');
      statsEl.classList.add('hidden');
      nearLabel.textContent = 'Terrain';
      $('inspNear').textContent = terrainSummary(c.c) || '—';
      promptEl.textContent = 'Tap a province or city inside ' + c.n + ' to inspect it.';
      promptEl.classList.remove('hidden');
    } else if (sel.level === 'sea') {
      const o = sel.obj;
      const terr = TERRAINS[o.t];
      $('inspKind').textContent = 'Sea Zone';
      $('inspName').textContent = sel.name;
      $('inspCountry').textContent = terr.label + ' · international waters';
      $('inspSwatch').style.background = terr.color;
      $('inspTerrain').textContent = terr.label;
      $('inspMove').textContent = terr.move.toFixed(2) + '×';
      $('inspDef').textContent = terr.defense.toFixed(2) + '×';
      nearLabel.textContent = 'Nearby major cities';
      $('inspNear').textContent = (o.nc && o.nc.length) ? o.nc.join(', ') : '—';
    } else {
      const o = sel.obj;
      const c = sel.country;
      const isCity = sel.level === 'city';
      const terr = isCity ? TERRAINS.urban : TERRAINS[o.t];
      $('inspKind').textContent = isCity ? 'City' : 'Province';
      $('inspName').textContent = isCity ? sel.urban.n : o.n;
      $('inspCountry').textContent = isCity ? o.n + ' · ' + c.n : c.n;
      $('inspSwatch').style.background = terr.color;
      $('inspTerrain').textContent = isCity ? 'Urban district' : terr.label;
      $('inspMove').textContent = terr.move.toFixed(2) + '×';
      $('inspDef').textContent = terr.defense.toFixed(2) + '×';
      nearLabel.textContent = 'Nearby major cities';
      $('inspNear').textContent = (o.nc && o.nc.length) ? o.nc.join(', ') : '—';
      if (isCity) {
        const pt = TERRAINS[o.t];
        urbanNote.textContent = 'Surrounding province: ' + pt.label + ' · move ' + pt.move.toFixed(2) + '× · defense ' + pt.defense.toFixed(2) + '×' +
          (sel.urban.pop ? ' · population ' + (sel.urban.pop / 1e6).toFixed(1) + 'M' : '');
        urbanNote.classList.remove('hidden');
      }
      backBtn.textContent = '← Back to ' + c.n;
      backBtn.classList.remove('hidden');
    }
    refreshHwyBox();
    inspector.classList.remove('hidden');
    refreshTacBtn();
    updateScaledElements();
  }

  // two-step drill-down: first tap selects the country, second tap inside it selects the province / city
  function handleTap(wx, wy) {
    const hit = pick(wx, wy);
    const sel = state.selected;
    if (!hit) { showSelection(null); return; }
    if (hit.kind === 'sea') { showSelection({ level: 'sea', obj: hit.obj, name: seaNameForZone(hit.obj) }); return; }
    const code = hit.obj.c;
    const country = countryById[code];
    const selCountry = sel && sel.level !== 'sea' ? sel.country.c : null;
    if (selCountry !== code) { showSelection({ level: 'country', country }); return; }
    if (hit.urban) showSelection({ level: 'city', country, obj: hit.obj, urban: hit.urban });
    else showSelection({ level: 'province', country, obj: hit.obj });
  }
  // compatibility helper used by earlier verification scripts
  function showInspector(hit) {
    if (!hit) { showSelection(null); return; }
    if (hit.kind === 'sea') { showSelection({ level: 'sea', obj: hit.obj, name: seaNameForZone(hit.obj) }); return; }
    const country = countryById[hit.obj.c];
    if (hit.urban) showSelection({ level: 'city', country, obj: hit.obj, urban: hit.urban });
    else showSelection({ level: 'province', country, obj: hit.obj });
  }

  backBtn.addEventListener('click', () => {
    const sel = state.selected;
    if (sel && sel.country) showSelection({ level: 'country', country: sel.country });
  });

  const STATUS_CYCLE = ['neutral', 'you', 'ally', 'enemy'];
  tacBtn.addEventListener('click', () => {
    const sel = state.selected;
    if (!sel || sel.level === 'sea') return;
    const code = sel.country.c;
    const cur = tactical[code] || 'neutral';
    tactical[code] = STATUS_CYCLE[(STATUS_CYCLE.indexOf(cur) + 1) % STATUS_CYCLE.length];
    drawPolitical();
    drawUrban();
    refreshTacBtn();
  });


  // ---------- military highways (buildable upgrade, persisted in localStorage) ----------
  const hwyBox = document.getElementById('hwyBox');
  const hwyBtn = document.getElementById('hwyBtn');
  function fmt(x) { return x.toFixed(2) + '×'; }
  function refreshHwyBox() {
    const sel = state.selected;
    if (!sel || (sel.level !== 'province' && sel.level !== 'city')) { hwyBox.classList.add('hidden'); return; }
    const prov = sel.obj;
    const links = roadsByProv[prov.id] || [];
    const built = state.highways.has(prov.id);
    const terr = sel.level === 'city' ? TERRAINS.urban : TERRAINS[prov.t];
    const base = terr.move;
    const eff = built ? base * HIGHWAY_BONUS : base;
    const upgraded = links.filter((i) => state.highways.has(roads[i].a) || state.highways.has(roads[i].b)).length;
    const isPort = !!portsByProv[prov.id];
    $('hwyLinks').textContent = links.length
      ? links.length + (links.length === 1 ? ' road link' : ' road links') + (upgraded ? ' · ' + upgraded + ' highway' : '')
      : (isPort ? 'No road links · port' : 'No road links');
    const sp = $('hwySpeed');
    sp.textContent = built ? fmt(base) + ' → ' + fmt(eff) + ' (+50%)' : fmt(base);
    sp.classList.toggle('built', built);
    $('hwyNote').textContent = built
      ? 'Military Highway built: connected road links upgraded, travel time cut by ' + Math.round((1 - 1 / HIGHWAY_BONUS) * 100) + '%.'
      : (links.length ? 'Standard roads: baseline terrain speed. Build a Military Highway for a ' + HIGHWAY_BONUS.toFixed(1) + '× travel speed bonus.'
        : 'No connecting roads in this province.');
    hwyBtn.textContent = built ? 'Demolish Military Highway' : 'Build Military Highway';
    hwyBtn.classList.toggle('built', built);
    hwyBtn.disabled = !built && links.length === 0;
    hwyBtn.style.opacity = hwyBtn.disabled ? '0.45' : '1';
    hwyBox.classList.remove('hidden');
  }
  hwyBtn.addEventListener('click', () => {
    const sel = state.selected;
    if (!sel || (sel.level !== 'province' && sel.level !== 'city')) return;
    const id = sel.obj.id;
    if (state.highways.has(id)) state.highways.delete(id);
    else state.highways.add(id);
    saveHighways();
    drawRoutes(true);
    refreshHwyBox();
  });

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
      handleTap(wx, wy);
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

  function setView(v) {
    state.view = v;
    document.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
    document.getElementById('tacLegend').classList.toggle('hidden', v !== 'tactical');
    drawPolitical();
    drawUrban();
    refreshTacBtn();
  }
  document.querySelectorAll('.seg-btn').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

  function applyLayerVisibility() {
    satSprite.visible = state.layers.satellite;
    landPatternLayer.visible = true;
    drawFallbackLand();
  }

  document.querySelectorAll('.tog').forEach((btn) => {
    btn.addEventListener('click', () => {
      const layer = btn.dataset.layer;
      state.layers[layer] = !state.layers[layer];
      btn.classList.toggle('on', state.layers[layer]);
      if (layer === 'satellite') applyLayerVisibility();
      if (layer === 'provinces') drawProvBorders();
      applyCam();
    });
  });

  document.querySelectorAll('.close').forEach((b) => {
    b.addEventListener('click', () => {
      if (b.dataset.close === 'legend') legend.classList.add('collapsed');
      else showSelection(null);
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

  setView('political');
  resetView();

  const loading = document.getElementById('loading');
  loading.classList.add('done');
  setTimeout(() => loading.remove(), 500);

  window.OCW = { roads, lanes, ports, roadsByProv, drawRoutes, app, cam, provinces, zones, cities, countries, districts, pick, showInspector, showSelection, handleTap, state, resetView, focusBox, setView, tactical, countryAnchor, seaNameForZone };
}

main().catch((err) => {
  console.error(err);
  const l = document.getElementById('loading');
  if (l) l.innerHTML = '<div>Could not load the world map.</div><div style="font-size:11px">' + (err && err.message ? err.message : err) + '</div>';
});

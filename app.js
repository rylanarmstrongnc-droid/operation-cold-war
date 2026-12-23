// Operation Cold War — Integrated PixiJS 8 Strategy Game (iPhone-First)
import { Application, Container, Graphics, Text, TextStyle, Sprite, Texture, Assets, TilingSprite, Matrix }
  from './vendor/pixi.min.mjs';
import {
  createEngine,
  RESEARCH_TREE,
  UNIT_CATALOG,
  BUILDING_SPECS,
  RESOURCE_TYPES,
  MILITARY_HIGHWAY_SPEED_MULTIPLIER,
  CITY_ANNEXATION_HOURS,
  areAtWar,
  areAllies,
} from './engine/index.js';

const SAVE_KEY = 'ocw.save.v1';

const LEADER_ROSTER = {
  USA: { commander: 'Rylan', role: 'Human Commander', badge: 'YOU' },
  RUS: { commander: 'Grok Bot', role: 'AI Great Power', badge: 'BOT' },
  CHN: { commander: 'Cold War Engine', role: 'AI Great Power', badge: 'ENG' },
  IND: { commander: 'Cold War QA', role: 'AI Great Power', badge: 'QA' },
};

const RES_META = [
  { key: 'money', ico: '💰', abbr: '$' },
  { key: 'manpower', ico: '👥', abbr: 'MP' },
  { key: 'supplies', ico: '📦', abbr: 'SUP' },
  { key: 'components', ico: '⚙', abbr: 'CMP' },
  { key: 'fuel', ico: '⛽', abbr: 'FUL' },
  { key: 'electronics', ico: '⚡', abbr: 'ELC' },
  { key: 'rareMaterials', ico: '💎', abbr: 'RAR' },
];

const DOMAIN_ICO = { land: '🪖', air: '✈', naval: '⚓', missile: '🚀' };
const CAT_LABELS = { infantry: 'Infantry', armor: 'Armor', support: 'Support', air: 'Air', naval: 'Naval', missiles: 'Missiles' };

const TACTICAL = {
  you:   { fill: '#1f8fff', city: '#073a80', label: 'Yours' },
  ally:  { fill: '#2f7fe0', city: '#0f3566', label: 'Ally' },
  enemy: { fill: '#e0342f', city: '#6e100e', label: 'Enemy' },
};

const state = {
  view: 'political',
  layers: { satellite: true, provinces: true, cities: true, labels: true, routes: true },
  highways: new Set(),
  selected: null,
  activeTab: null,
  researchCat: 'infantry',
  unSubTab: 'news',
  playerNationId: 'USA',
  orderMode: null,
  unreadNews: 0,
};

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  return c;
}
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function wrapped(size, x, y, fn) {
  for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
    const px = x + dx, py = y + dy;
    if (px > -40 && px < size + 40 && py > -40 && py < size + 40) fn(px, py);
  }
}
function texMountains() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d'), r = rng(11);
  for (let i = 0; i < 26; i++) {
    const x = r() * S, y = r() * S, w = 9 + r() * 12, h = 7 + r() * 9;
    wrapped(S, x, y, (px, py) => {
      g.fillStyle = 'rgba(20,14,8,0.30)';
      g.beginPath(); g.moveTo(px, py - h); g.lineTo(px + w * 0.55, py + h * 0.5); g.lineTo(px, py + h * 0.5); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,248,230,0.22)';
      g.beginPath(); g.moveTo(px, py - h); g.lineTo(px - w * 0.55, py + h * 0.5); g.lineTo(px, py + h * 0.5); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(30,22,14,0.55)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(px - w * 0.55, py + h * 0.5); g.lineTo(px, py - h); g.lineTo(px + w * 0.55, py + h * 0.5); g.stroke();
    });
  }
  return c;
}
function texForests() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d'), r = rng(23);
  for (let i = 0; i < 150; i++) {
    const x = r() * S, y = r() * S, rad = 2.2 + r() * 2.6;
    wrapped(S, x, y, (px, py) => {
      g.fillStyle = 'rgba(4,22,8,0.38)'; g.beginPath(); g.arc(px + 0.8, py + 0.9, rad, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(120,190,90,0.30)'; g.beginPath(); g.arc(px, py, rad * 0.85, 0, Math.PI * 2); g.fill();
    });
  }
  return c;
}
function texDeserts() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d'), r = rng(37);
  for (let k = -2; k < 8; k++) {
    const y0 = k * 20;
    for (const [off, style, lw] of [[0, 'rgba(90,60,20,0.30)', 1.3], [-3, 'rgba(255,245,210,0.28)', 1.0]]) {
      g.strokeStyle = style; g.lineWidth = lw; g.beginPath();
      for (let x = -4; x <= S + 4; x += 4) {
        const y = y0 + off + Math.sin((x / S) * Math.PI * 4 + k) * 5;
        if (x === -4) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  for (let i = 0; i < 360; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(80,55,20,0.22)' : 'rgba(255,250,225,0.22)';
    g.fillRect(r() * S, r() * S, 1, 1);
  }
  return c;
}
function texPlains() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d'), r = rng(53);
  for (let i = 0; i < 240; i++) {
    const x = r() * S, y = r() * S;
    g.strokeStyle = r() > 0.5 ? 'rgba(230,255,190,0.20)' : 'rgba(15,35,8,0.20)';
    g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1.5, y - 3); g.stroke();
  }
  return c;
}
function texShallow() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d');
  g.strokeStyle = 'rgba(210,245,255,0.30)'; g.lineWidth = 1.1;
  for (let k = -1; k < 9; k++) {
    const y0 = k * 16; g.beginPath();
    for (let x = -8; x <= S + 8; x += 2) {
      const y = y0 + Math.sin((x / S) * Math.PI * 4) * 3;
      if (x === -8) g.moveTo(x, y); else g.quadraticCurveTo(x - 1, y - 2.2, x, y);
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
  return c;
}
function texUrban() {
  const S = 64, c = makeCanvas(S), g = c.getContext('2d'), r = rng(71);
  for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.20)';
    g.fillRect(x + 1.5, y + 1.5, 5, 5);
  }
  g.strokeStyle = 'rgba(255,255,255,0.34)'; g.lineWidth = 1;
  for (let k = 0; k <= S; k += 8) {
    g.beginPath(); g.moveTo(k + 0.5, 0); g.lineTo(k + 0.5, S); g.stroke();
    g.beginPath(); g.moveTo(0, k + 0.5); g.lineTo(S, k + 0.5); g.stroke();
  }
  return c;
}
function tileTexture(canvas) {
  const t = Texture.from(canvas);
  t.source.addressMode = 'repeat';
  return t;
}

const hex = (c) => parseInt((c || '#556677').replace('#', ''), 16);
function shade(h, f) {
  const n = hex(h);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f <= 1) { r *= f; g *= f; b *= f; } else { const k = f - 1; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
function fmtNum(v) {
  if (v === undefined || v === null || Number.isNaN(v)) return '0';
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (a >= 1e3) return (v / 1e3).toFixed(1) + 'k';
  return Math.round(v).toLocaleString();
}
function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
function fmtCost(cost) {
  if (!cost) return 'Free';
  return Object.entries(cost).map(([k, v]) => {
    const m = RES_META.find((r) => r.key === k);
    return (m ? m.ico : '') + fmtNum(v);
  }).join(' ');
}

// ---------------- 4-Leader WW3 Launch Council Day-1 Startup ----------------
function applyLaunchCouncilStartup(engine) {
  try { engine.triggerEscalation('israel_me'); } catch (_) {}

  const statements = [
    {
      senderId: 'RUS',
      headline: 'Moscow Condemns Persian Gulf Escalation, Warns NATO on Eastern Europe Red Lines',
      subject: 'Official Statement — Kremlin (Grok Bot)',
      body: "Moscow condemns Washington's widening military campaign in the Persian Gulf and warns that NATO's continued involvement in Eastern Europe crosses red lines that will not go unanswered. Russia is reinforcing its western strategic defenses, deepening energy and security coordination with Eurasian partners, and will protect its sovereign borders and allies without hesitation.",
      nationsInvolved: ['RUS', 'USA', 'UKR', 'IRN'],
    },
    {
      senderId: 'CHN',
      headline: 'Beijing Warns Against Reckless Escalations, Signals PLA Readiness in Taiwan Strait',
      subject: 'Official Statement — Beijing (Cold War Engine)',
      body: "Beijing urges all parties in the Persian Gulf and Eastern Europe to halt reckless escalations that threaten global energy corridors and economic stability. At the same time, China will not tolerate external interference in its core sovereign interests or provocative naval deployments near the Taiwan Strait and South China Sea. The People's Liberation Army stands ready to safeguard our territorial integrity and maritime lifelines by any necessary means.",
      nationsInvolved: ['CHN', 'USA', 'TWN', 'IRN'],
    },
    {
      senderId: 'IND',
      headline: 'New Delhi Calls for De-Escalation and Open Hormuz Shipping Lanes Under Strategic Autonomy',
      subject: 'Official Statement — New Delhi (Cold War QA)',
      body: "India urges immediate de-escalation in Eastern Europe and the Persian Gulf and calls on all powers to keep vital Indian Ocean and Strait of Hormuz shipping lanes open. Guided by strategic autonomy, New Delhi will not be drawn into bloc rivalries, yet our armed forces stand fully ready to safeguard India's borders, citizens, and energy lifelines.",
      nationsInvolved: ['IND', 'IRN', 'RUS', 'USA'],
    },
  ];
  for (const st of statements) {
    engine.publishArticle({
      category: 'diplomacy',
      headline: st.headline,
      body: st.body,
      nationsInvolved: st.nationsInvolved,
      severity: 'high',
    });
    engine.postUNMessage({
      senderId: st.senderId,
      scope: 'public',
      subject: st.subject,
      body: st.body,
    });
  }

  const landAdj = engine.graph?.landAdj || {};
  const provs = engine.state.provinces;
  const cities = Object.values(engine.state.cities);
  const units = Object.values(engine.state.units);

  // RUS: press Ukraine front + western Military Highway + airbase prep + research
  const ukrProvs = Object.values(provs).filter((p) => p.ownerId === 'UKR');
  const rusProvsNearUkr = Object.values(provs).filter((p) => p.ownerId === 'RUS' && (landAdj[p.id] || []).some((n) => provs[n]?.ownerId === 'UKR'));
  if (rusProvsNearUkr.length) engine.buildMilitaryHighway('RUS', rusProvsNearUkr[0].id);
  const rusLandUnits = units.filter((u) => u.ownerId === 'RUS' && u.domain === 'land');
  if (rusLandUnits.length && ukrProvs.length) {
    const targetUkr = ukrProvs[0].id;
    for (const u of rusLandUnits.slice(0, 2)) engine.moveUnit(u.id, targetUkr);
  }
  const rusCities = cities.filter((c) => c.nationId === 'RUS');
  if (rusCities.length) engine.upgradeBuilding('RUS', rusCities[0].id, 'airbase');
  engine.startResearch('RUS', 'arm_recon');

  // CHN: coastal Fujian/Guangdong mobilization + L2 airbase upgrade + naval/air research
  const chnCities = cities.filter((c) => c.nationId === 'CHN');
  const chnCoastal = chnCities.find((c) => /guangzhou|shenzhen|fuzhou|xiamen|shanghai|hong kong/i.test(c.name)) || chnCities[0];
  if (chnCoastal) {
    if (!chnCoastal.mobilized) engine.mobilizeCity('CHN', chnCoastal.id);
    engine.upgradeBuilding('CHN', chnCoastal.id, 'airbase');
    engine.queueUnit('CHN', chnCoastal.id, 'motorized_infantry');
  }
  engine.startResearch('CHN', 'nav_corvette');
  engine.startResearch('CHN', 'air_fighter_gen4');

  // IND: border fortification + domestic research/industrial posture
  const indCities = cities.filter((c) => c.nationId === 'IND');
  if (indCities.length) {
    engine.upgradeBuilding('IND', indCities[0].id, 'bunkers');
    if (indCities[1]) engine.upgradeBuilding('IND', indCities[1].id, 'armsIndustry');
  }
  const indProvs = Object.values(provs).filter((p) => p.ownerId === 'IND');
  if (indProvs.length) engine.buildMilitaryHighway('IND', indProvs[0].id);
  engine.startResearch('IND', 'sup_artillery');

  // Tick 4 in-game hours (1 real hour at 4x) so match is underway on Day 1
  engine.stepGameHours(4);
}

// ---------------- main ----------------
async function main() {
  const loadingSub = document.getElementById('loadingSub');
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: '#04101c',
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });
  document.getElementById('map').appendChild(app.canvas);

  if (loadingSub) loadingSub.textContent = 'Loading world map & routes…';
  const [provData, countryData, cityData, oceanData, urbanData, satTex, seaData, routeData] = await Promise.all([
    ...['./data/provinces.json', './data/countries.json', './data/cities.json', './data/ocean.json', './data/urban.json']
      .map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error('Failed to load ' + u); return r.json(); })),
    Assets.load('./data/world_satellite.webp'),
    fetch('./data/sea_labels.json').then((r) => { if (!r.ok) throw new Error('Failed to load sea labels'); return r.json(); }),
    fetch('./data/routes.json').then((r) => { if (!r.ok) throw new Error('Failed to load routes'); return r.json(); }),
  ]);

  if (loadingSub) loadingSub.textContent = 'Booting 2026 Cold War simulation…';
  const mapBundle = { countries: countryData, provinces: provData, cities: cityData, ocean: oceanData, routes: routeData };

  let engine = createEngine(mapBundle, { playerNationId: 'USA', seed: 2026 });
  let loadedFromSave = false;
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    if (saved) {
      engine.deserialize(saved);
      if (engine.playerNationId) state.playerNationId = engine.playerNationId;
      loadedFromSave = true;
    }
  } catch (e) {
    console.warn('Could not restore saved match, starting fresh:', e);
  }
  if (!loadedFromSave) {
    applyLaunchCouncilStartup(engine);
    try { localStorage.setItem(SAVE_KEY, engine.serialize()); } catch (_) {}
  }

  function saveGame() {
    try {
      engine.playerNationId = state.playerNationId;
      localStorage.setItem(SAVE_KEY, engine.serialize());
    } catch (_) {}
  }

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
  const zoneById = {};
  for (const z of zones) zoneById[z.id] = z;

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
  const gFallbackLand = new Graphics();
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
  const gHighlight = new Graphics();
  const cityLayer = new Container();
  const gSelCountry = new Graphics();
  const warPulseLayer = new Container();
  const unitLayer = new Container();
  const seaLabelLayer = new Container();
  const selLabelLayer = new Container();

  world.addChild(
    gBackdrop, satSprite, gFallbackLand, deepTex, shallowTex, gShallowTint, gZoneLines,
    landPatternLayer, gPolitical, gLakes, gProvBorders, gCountryBorders, gCoast, laneLayer,
    urbanLayer, roadLayer, highwayLayer, gHighlight, cityLayer, gSelCountry,
    warPulseLayer, unitLayer, seaLabelLayer, selLabelLayer
  );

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

  for (const z of zones) tracePolys(shallowMask, z.t === 'shallow_ocean' ? z.p : []);
  shallowMask.fill({ color: 0xffffff });
  for (const z of zones) tracePolys(deepMask, z.t === 'deep_ocean' ? z.p : []);
  deepMask.fill({ color: 0xffffff });
  shallowTex.mask = shallowMask;
  deepTex.mask = deepMask;
  shallowTex.alpha = 0.55;
  deepTex.alpha = 0.45;
  world.addChild(shallowMask, deepMask);
  shallowMask.alpha = 0.001; deepMask.alpha = 0.001;

  for (const z of zones) if (z.t === 'shallow_ocean') tracePolys(gShallowTint, z.p);
  gShallowTint.fill({ color: 0x7fe3ff, alpha: 0.07 });
  for (const z of zones) traceOuter(gZoneLines, z.p);
  gZoneLines.stroke({ color: 0x9fdcff, width: 1, alpha: 0.13, pixelLine: true });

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

  let overlay = engine.getMapOverlayState();

  function stanceOf(nationId) {
    if (!nationId) return 'neutral';
    if (nationId === state.playerNationId) return 'you';
    if (areAtWar(engine.state, state.playerNationId, nationId)) return 'enemy';
    if (areAllies(engine.state, state.playerNationId, nationId)) return 'ally';
    return 'neutral';
  }

  function ownerShade(ownerId) {
    const c = countryById[ownerId];
    if (state.view === 'political') {
      return { fill: hex(c ? c.col : '#556677'), alpha: 0.62, city: hex(c ? c.dark : '#2a2f38') };
    }
    const st = stanceOf(ownerId);
    if (st === 'neutral') return null;
    const t = TACTICAL[st];
    return { fill: hex(t.fill), alpha: st === 'you' ? 0.52 : 0.46, city: hex(t.city) };
  }

  function drawPolitical() {
    gPolitical.clear();
    gPolitical.blendMode = state.view === 'political' ? 'color' : 'normal';
    const owners = overlay.provinceOwners || {};
    const byOwner = {};
    for (const p of provinces) {
      const own = owners[p.id] || p.c;
      (byOwner[own] ||= []).push(p);
    }
    for (const [own, list] of Object.entries(byOwner)) {
      const s = ownerShade(own);
      if (!s) continue;
      for (const p of list) tracePolys(gPolitical, p.p);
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

  // QA perf fix: urban districts built ONCE (never rebuilt per pan/zoom frame)
  const urbanTexMatrix = new Matrix();
  function buildUrbanOnce() {
    urbanLayer.removeChildren().forEach((ch) => ch.destroy());
    for (const d of districts) {
      const c = countryById[d.c];
      if (!c) continue;
      const s = ownerShade(d.c);
      const gFill = new Graphics();
      tracePolys(gFill, d.g);
      gFill.fill({ color: s ? s.city : 0x2a2f38, alpha: s ? 0.84 : 0.62 });
      const gTex = new Graphics();
      tracePolys(gTex, d.g);
      gTex.fill({ texture: TX.urban, matrix: urbanTexMatrix, alpha: 0.65 });
      const gEdge = new Graphics();
      tracePolys(gEdge, d.g);
      gEdge.stroke({ color: s ? shade(c.col, 1.55) : 0xe8e8e8, width: 1.2, alpha: 0.85, pixelLine: true });
      urbanLayer.addChild(gFill, gTex, gEdge);
    }
  }

  drawFallbackLand();
  drawLakes();
  drawProvBorders();
  drawCountryBorders();
  drawCoast();
  drawPolitical();
  buildUrbanOnce();

  const cityMarkers = [];
  for (const c of cities) {
    const g = new Graphics();
    if (c.cap) {
      g.star(0, 0, 5, 5.0, 2.3).fill({ color: 0xffd45a }).stroke({ color: 0x1a1206, width: 1, pixelLine: true });
    } else {
      g.circle(0, 0, 2.5).fill({ color: 0xf4f7fa }).stroke({ color: 0x0b1420, width: 1, pixelLine: true });
    }
    g.position.set(c.x, c.y);
    cityLayer.addChild(g);
    cityMarkers.push({ g, c });
  }

  const unitBadges = [];
  const warPulses = [];
  const unitTextStyle = new TextStyle({
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: 18, fontWeight: '800', fill: '#ffffff',
  });

  function rebuildUnitAndWarLayers() {
    unitLayer.removeChildren().forEach((ch) => ch.destroy({ children: true }));
    unitBadges.length = 0;
    warPulseLayer.removeChildren().forEach((ch) => ch.destroy());
    warPulses.length = 0;

    const groups = new Map();
    for (const u of overlay.units || []) {
      if (u.hp <= 0) continue;
      const key = u.locationId + '|' + u.ownerId;
      let grp = groups.get(key);
      if (!grp) {
        const prov = provById[u.locationId];
        const sz = zoneById[u.locationId];
        const x = prov ? prov.x : (sz ? sz.x : u.x);
        const y = prov ? prov.y : (sz ? sz.y : u.y);
        if (x === undefined || y === undefined) continue;
        grp = { locationId: u.locationId, ownerId: u.ownerId, x, y, units: [] };
        groups.set(key, grp);
      }
      grp.units.push(u);
    }

    const stacksByLoc = new Map();
    for (const grp of groups.values()) {
      const list = stacksByLoc.get(grp.locationId) || [];
      list.push(grp);
      stacksByLoc.set(grp.locationId, list);
    }

    for (const [locId, list] of stacksByLoc.entries()) {
      list.forEach((grp, idx) => {
        const st = stanceOf(grp.ownerId);
        const bgCol = st === 'you' ? 0x1a75e8 : st === 'ally' ? 0x189e77 : st === 'enemy' ? 0xd9303e : 0x3b4a5e;
        const borderCol = st === 'you' ? 0x9cd3ff : st === 'ally' ? 0x8ef5d4 : st === 'enemy' ? 0xffa6ae : 0xc0cfe0;
        const dom = grp.units[0]?.domain || 'land';
        const ico = DOMAIN_ICO[dom] || '🪖';

        const c = new Container();
        const ox = list.length > 1 ? (idx === 0 ? -9 : 9) : 0;
        const oy = -8;
        c.position.set(grp.x + ox, grp.y + oy);

        const bg = new Graphics();
        bg.roundRect(-15, -9, 30, 18, 6).fill({ color: bgCol, alpha: 0.92 }).stroke({ color: borderCol, width: 1.5 });
        const lbl = new Text({ text: ico + String(grp.units.length), style: unitTextStyle });
        lbl.anchor.set(0.5);
        lbl.scale.set(0.50);
        c.addChild(bg, lbl);
        unitLayer.addChild(c);
        unitBadges.push({ c, grp, st });
      });

      if (list.length > 1) {
        const g = new Graphics();
        g.position.set(list[0].x, list[0].y);
        warPulseLayer.addChild(g);
        warPulses.push({ g, x: list[0].x, y: list[0].y, phase: Math.random() * Math.PI * 2 });
      }
    }

    const activeWarNations = new Set();
    for (const w of overlay.activeWars || []) {
      activeWarNations.add(w.aggressorId);
      activeWarNations.add(w.defenderId);
    }
    for (const city of overlay.cities || []) {
      if (city.isCapital && activeWarNations.has(city.nationId) && ['UKR', 'IRN', 'ISR', 'LBN', 'SYR'].includes(city.nationId)) {
        const g = new Graphics();
        g.position.set(city.x, city.y);
        warPulseLayer.addChild(g);
        warPulses.push({ g, x: city.x, y: city.y, phase: Math.random() * Math.PI * 2 });
      }
    }
  }

  const seaStyles = [0, 1, 2, 3].map((tier) => new TextStyle({
    fontFamily: 'Georgia, "Times New Roman", serif',
    fontStyle: 'italic', fontSize: 30, fontWeight: tier === 0 ? '600' : '400',
    fill: tier === 0 ? '#d4ecff' : '#c2e2f6',
    letterSpacing: tier === 0 ? 7 : tier === 1 ? 3 : 1.5,
    stroke: { color: '#031a30', width: 4, join: 'round', alpha: 0.75 },
  }));
  const SEA_PX = [19, 14, 12.5, 11];
  const seaLabels = [];
  for (const L of seaData.labels) {
    const t = new Text({ text: L.t === 0 ? L.n.toUpperCase() : L.n, style: seaStyles[L.t] });
    t.anchor.set(0.5);
    t.position.set(L.x, L.y);
    t.alpha = L.t === 0 ? 0.9 : 0.82;
    seaLabelLayer.addChild(t);
    seaLabels.push({ t, L });
  }

  const selCountryStyle = new TextStyle({
    fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 32, fontWeight: '700',
    fill: '#fff6dc', letterSpacing: 2.5,
    stroke: { color: '#050b12', width: 6, join: 'round' },
  });
  const selDetailStyle = new TextStyle({
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', fontSize: 26, fontWeight: '700',
    fill: '#ffffff', stroke: { color: '#050b12', width: 5, join: 'round' },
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

  function cleanPts(pts) {
    if (!pts || pts.length < 2) return pts || [];
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const prev = out[out.length - 1];
      const cur = pts[i];
      if (Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) < 0.35) continue;
      if (out.length >= 2) {
        const pp = out[out.length - 2];
        const v1x = prev[0] - pp[0], v1y = prev[1] - pp[1];
        const v2x = cur[0] - prev[0], v2y = cur[1] - prev[1];
        const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
        if (l1 > 1e-4 && l2 > 1e-4) {
          const cos = (v1x * v2x + v1y * v2y) / (l1 * l2);
          if (cos < -0.92) { out[out.length - 1] = cur; continue; }
        }
      }
      out.push(cur);
    }
    return out.length >= 2 ? out : pts;
  }

  const roads = (routeData.roads || []).map((r) => ({ ...r, pts: cleanPts(r.pts) }));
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
        if (on) { if (!cur) cur = [[x0, y0]]; cur.push([nx, ny]); }
        x0 = nx; y0 = ny; segLen -= step; remain -= step;
        if (remain <= 1e-6) {
          if (on && cur) { out.push(cur); cur = null; }
          on = !on; remain = on ? dash : gap;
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
    if (kind === 'hwy') return 2.6 + 2.4 * t;
    return 1;
  };

  let lastRouteKey = '';
  function drawRoutes(force) {
    state.highways = new Set(overlay.highways || []);
    const s = cam.scale;
    const z = s / fitScale();
    const key = s.toFixed(3) + '|' + state.layers.routes + '|' + state.highways.size + '|' + [...state.highways].join(',');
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
    const px = (w) => w / s;

    const dashScale = Math.max(0.8, Math.min(1.4, Math.sqrt(z)));
    for (const L of lanes) {
      const trunk = L.k === 'trunk' || L.k === 'canal';
      const fade = trunk ? 1 : Math.max(0, Math.min(1, (z - 0.9) / 0.9));
      if (fade <= 0.02) continue;
      const dash = px((trunk ? 9 : 5.5) * dashScale), gap = px((trunk ? 6 : 4.5) * dashScale);
      for (const seg of dashPts(L.pts, dash, gap)) tracePts(gLanes, seg);
      gLanes.stroke({
        color: L.k === 'canal' ? 0xb8f3ff : trunk ? 0x9fe6ff : 0xbfeeff,
        width: px(trunk ? 1.5 : 1.0), alpha: (trunk ? 0.78 : 0.55) * fade, cap: 'round', join: 'round', miterLimit: 2,
      });
    }

    const portFade = Math.max(0, Math.min(1, (z - 0.8) / 0.8));
    for (const p of ports) {
      if (!p.hub && z < 1.8) continue;
      const a = (p.hub ? 0.9 : 0.7) * (p.hub ? Math.max(portFade, 0.35) : Math.max(0, Math.min(1, (z - 1.8) / 1.0)));
      if (a <= 0.02) continue;
      gLanePorts.moveTo(p.x, p.y).lineTo(p.ax, p.ay);
      gLanePorts.stroke({ color: 0xd8f6ff, width: px(0.9), alpha: a * 0.7 });
      const r = px(p.hub ? 3.0 : 2.2);
      gLanePorts.circle(p.ax, p.ay - r * 0.9, r * 0.32).stroke({ color: 0xe8fbff, width: px(0.9), alpha: a });
      gLanePorts.moveTo(p.ax, p.ay - r * 0.58).lineTo(p.ax, p.ay + r * 0.9);
      gLanePorts.moveTo(p.ax - r * 0.6, p.ay - r * 0.22).lineTo(p.ax + r * 0.6, p.ay - r * 0.22);
      gLanePorts.stroke({ color: 0xe8fbff, width: px(1.0), alpha: a, cap: 'round' });
    }

    const secFade = Math.max(0, Math.min(1, (z - 1.15) / 1.1));
    const priFade = 0.45 + 0.55 * Math.max(0, Math.min(1, (z - 0.7) / 0.8));
    const isHwy = (r) => state.highways.has(r.a) || state.highways.has(r.b);
    const casingW = roadScreenWidth(z, 'casing');

    for (const r of roads) {
      if (isHwy(r)) continue;
      if (r.k === 'secondary' && secFade <= 0.02) continue;
      tracePts(gRoadCasing, r.pts);
    }
    gRoadCasing.stroke({ color: 0x1a120a, width: px(roadScreenWidth(z, 'primary') + casingW), alpha: 0.42 * priFade, cap: 'round', join: 'round', miterLimit: 2 });

    for (const r of roads) {
      if (isHwy(r) || r.k !== 'secondary' || secFade <= 0.02) continue;
      tracePts(gRoadSecondary, r.pts);
    }
    gRoadSecondary.stroke({ color: 0xf3e6c8, width: px(roadScreenWidth(z, 'secondary')), alpha: 0.7 * secFade, cap: 'round', join: 'round', miterLimit: 2 });

    for (const r of roads) {
      if (isHwy(r) || r.k !== 'primary') continue;
      tracePts(gRoadPrimary, r.pts);
    }
    gRoadPrimary.stroke({ color: 0xfff1cf, width: px(roadScreenWidth(z, 'primary')), alpha: 0.88 * priFade, cap: 'round', join: 'round', miterLimit: 2 });

    const hw = roadScreenWidth(z, 'hwy');
    for (const r of roads) if (isHwy(r)) tracePts(gHwyCasing, r.pts);
    gHwyCasing.stroke({ color: 0x2a1a02, width: px(hw + 2.2), alpha: 0.85, cap: 'round', join: 'round', miterLimit: 2 });
    for (const r of roads) if (isHwy(r)) tracePts(gHwyCore, r.pts);
    gHwyCore.stroke({ color: 0xffb627, width: px(hw), alpha: 1, cap: 'round', join: 'round', miterLimit: 2 });
    for (const r of roads) if (isHwy(r)) tracePts(gHwyCenter, r.pts);
    gHwyCenter.stroke({ color: 0xfff0b0, width: px(Math.max(0.8, hw * 0.32)), alpha: 0.95, cap: 'round', join: 'round', miterLimit: 2 });
  }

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
    const marginX = Math.min(vw * 0.4, 400), marginY = Math.min(vh * 0.35, 240);
    if (MAP_W <= vw) cam.x = MAP_W / 2 - vw / 2;
    else cam.x = Math.max(-marginX, Math.min(MAP_W - vw + marginX, cam.x));
    if (MAP_H <= vh) cam.y = MAP_H / 2 - vh / 2;
    else cam.y = Math.max(-marginY, Math.min(MAP_H - vh + marginY, cam.y));
  }

  function updateTextureScales() {
    const s = cam.scale;
    const px = Math.max(0.35, Math.min(3.0, 0.9 / Math.sqrt(Math.max(s, 0.05)) * 0.75 + s * 0.55));
    for (const ts of patternSprites) ts.tileScale.set(px);
    shallowTex.tileScale.set(px);
    deepTex.tileScale.set(px * 1.3);
  }

  function applyCam() {
    clampCam();
    world.scale.set(cam.scale);
    world.position.set(-cam.x * cam.scale, -cam.y * cam.scale);
    updateTextureScales();
    updateScaledElements();
  }

  function updateScaledElements() {
    const s = cam.scale;
    const fit = fitScale();
    const z = s / fit;
    const isMobile = app.screen.width < 720;

    const cityScale = (1 / s) * Math.max(0.5, Math.min(1.55, (isMobile ? 0.55 : 0.72) + z * 0.14));
    for (const m of cityMarkers) {
      m.g.scale.set(cityScale);
      m.g.visible = m.c.cap || z >= (isMobile ? 1.15 : 0.85);
    }
    cityLayer.visible = state.layers.cities;
    urbanLayer.visible = state.layers.cities && z >= 0.85;
    urbanLayer.alpha = Math.min(1, Math.max(0.25, (z - 0.7) * 0.8));

    const unitScale = (1 / s) * Math.max(0.65, Math.min(1.1, 0.62 + z * 0.08));
    const neutralMinZ = isMobile ? 3.2 : 2.2;
    for (const b of unitBadges) {
      b.c.scale.set(unitScale);
      b.c.visible = b.st !== 'neutral' || z >= neutralMinZ;
    }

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
        if (sx < -hw || sx > app.screen.width + hw || sy < 95 || sy > app.screen.height - 65) vis = false;
        else for (const p of placed) if (Math.abs(sx - p.x) < hw + p.hw && Math.abs(sy - p.y) < hh + p.hh) { vis = false; break; }
        if (vis) placed.push({ x: sx, y: sy, hw, hh });
      }
      S.t.visible = vis;
    }
  }

  function drawSelection() {
    gHighlight.clear();
    gSelCountry.clear();
    const sel = state.selected;
    if (!sel) return;
    const s = cam.scale;
    if (sel.level === 'sea') {
      tracePolys(gHighlight, sel.obj.p);
      gHighlight.fill({ color: 0x7fe3ff, alpha: 0.16 }).stroke({ color: 0xb8f0ff, width: 2 / s, alpha: 0.9 });
      return;
    }
    if (sel.country && sel.country.p) {
      tracePolys(gSelCountry, sel.country.p);
      gSelCountry.stroke({ color: 0xfff0b8, width: 2.5 / s, alpha: 0.92 });
    }
    if (sel.level === 'province' || sel.level === 'city') {
      tracePolys(gHighlight, sel.obj.p);
      gHighlight.fill({ color: 0xffffff, alpha: 0.14 }).stroke({ color: 0xffffff, width: 2.2 / s, alpha: 0.95 });
    }
    if (sel.level === 'city' && sel.urban) {
      tracePolys(gHighlight, sel.urban.g);
      gHighlight.fill({ color: 0xffd45a, alpha: 0.25 }).stroke({ color: 0xffd45a, width: 2.5 / s, alpha: 1 });
    }
  }

  function clampLabelToScreen(label) {
    const s = cam.scale;
    const w = app.screen.width, h = app.screen.height;
    const hw = Math.min(w * 0.44, (label.width * s) / 2 + 10);
    const hh = (label.height * s) / 2 + 6;
    const minSx = hw + 6, maxSx = Math.max(minSx, w - hw - 6);
    const minSy = 108 + hh, maxSy = Math.max(minSy, h - 80 - hh);
    const sx = (label.x - cam.x) * s;
    const sy = (label.y - cam.y) * s;
    const csx = Math.max(minSx, Math.min(maxSx, sx));
    const csy = Math.max(minSy, Math.min(maxSy, sy));
    label.position.set(cam.x + csx / s, cam.y + csy / s);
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
      clampLabelToScreen(selDetailLabel);
      selDetailLabel.visible = true;
      return;
    }
    const c = sel.country;
    if (!c) return;
    const anchor = countryAnchor(c);
    selCountryLabel.text = c.n.toUpperCase();
    let cpx = Math.max(14, Math.min(21, 13 + Math.sqrt(c.a || 100) / 24));
    selCountryLabel.scale.set(cpx / (32 * s));
    const maxW = app.screen.width * 0.82;
    if (selCountryLabel.width * s > maxW) {
      cpx *= maxW / (selCountryLabel.width * s);
      selCountryLabel.scale.set(cpx / (32 * s));
    }
    selCountryLabel.position.set(anchor.x, anchor.y);
    clampLabelToScreen(selCountryLabel);
    selCountryLabel.visible = true;

    if (sel.level === 'province' || sel.level === 'city') {
      selDetailLabel.style = selDetailStyle;
      const name = sel.level === 'city' ? sel.urban.n : sel.obj.n;
      selDetailLabel.text = sel.level === 'city' ? '◆ ' + name : name;
      let dpx = 14;
      selDetailLabel.scale.set(dpx / (26 * s));
      if (selDetailLabel.width * s > maxW) {
        dpx *= maxW / (selDetailLabel.width * s);
        selDetailLabel.scale.set(dpx / (26 * s));
      }
      const lx = sel.level === 'city' ? sel.urban.x : sel.obj.x;
      const ly = sel.level === 'city' ? sel.urban.y : sel.obj.y;
      selDetailLabel.position.set(lx, ly + 14 / s);
      clampLabelToScreen(selDetailLabel);
      selDetailLabel.visible = true;
    }
  }

  function resetView() {
    const w = app.screen.width, h = app.screen.height;
    const fit = fitScale();
    if (h > w * 1.15) {
      const fillH = (h / MAP_H) * 0.96;
      cam.scale = Math.max(fit * 1.9, fillH);
      minScale = fit * 0.95;
      const focusX = (180 - 95) * meta.scale;
      const focusY = (meta.latTop - 38) * meta.scale;
      cam.x = focusX - w / cam.scale / 2;
      cam.y = focusY - h / cam.scale / 2;
    } else {
      cam.scale = fit * 1.04;
      minScale = fit * 0.9;
      cam.x = MAP_W / 2 - w / cam.scale / 2;
      cam.y = MAP_H / 2 - h / cam.scale / 2;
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

  function focusWorld(wx, wy, minZ = 2.0) {
    const w = app.screen.width, h = app.screen.height;
    const targetScale = Math.max(cam.scale, fitScale() * minZ);
    cam.scale = Math.min(maxScale, targetScale);
    cam.x = wx - w / cam.scale / 2;
    cam.y = wy - h / cam.scale / 2;
    applyCam();
  }

  function focusBox(lon0, lat0, lon1, lat1) {
    const x0 = (lon0 + 180) * meta.scale, x1 = (lon1 + 180) * meta.scale;
    const y0 = (meta.latTop - lat0) * meta.scale, y1 = (meta.latTop - lat1) * meta.scale;
    const w = app.screen.width, h = app.screen.height;
    cam.scale = Math.min(w / Math.abs(x1 - x0), h / Math.abs(y1 - y0));
    cam.x = (x0 + x1) / 2 - w / cam.scale / 2;
    cam.y = (y0 + y1) / 2 - h / cam.scale / 2;
    applyCam();
  }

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

  function ringArea(ring) {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    return Math.abs(a / 2);
  }
  const anchorCache = {};
  function countryAnchor(c) {
    if (anchorCache[c.c]) return anchorCache[c.c];
    let main = null, bestA = -1;
    for (const poly of c.p || []) { const a = ringArea(poly[0]); if (a > bestA) { bestA = a; main = poly; } }
    if (!main) return (anchorCache[c.c] = { x: c.x || MAP_W / 2, y: c.y || MAP_H / 2 });
    const ring = main[0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    let best = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, d: -1 };
    for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) {
      const x = x0 + (x1 - x0) * i / 14, y = y0 + (y1 - y0) * j / 14;
      if (!pointInRing(x, y, ring)) continue;
      let d = Infinity;
      for (let k = 0; k < ring.length; k += 2) d = Math.min(d, Math.hypot(x - ring[k][0], y - ring[k][1]));
      if (d > best.d) best = { x, y, d };
    }
    anchorCache[c.c] = best;
    return best;
  }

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
    return found || z.n.replace(/ \((Open|Coastal)\)$/, '');
  }

  const $ = (id) => document.getElementById(id);
  const sheetEl = $('sheet');
  const sheetTitle = $('sheetTitle');
  const sheetSub = $('sheetSub');
  const sheetBody = $('sheetBody');
  const sheetBackBtn = $('sheetBackBtn');
  const toastEl = $('toast');
  const orderBanner = $('orderBanner');
  const orderBannerText = $('orderBannerText');

  let toastTimer = null;
  function showToast(msg, isErr = false) {
    toastEl.textContent = msg;
    toastEl.classList.toggle('err', isErr);
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 3200);
  }

  function setOrderMode(order) {
    state.orderMode = order;
    if (!order) {
      orderBanner.classList.add('hidden');
    } else {
      orderBannerText.textContent = order.kind === 'airlift'
        ? 'Tap owned/allied city with L2 Airbase for ' + order.unitName
        : 'Tap destination province/sea for ' + order.unitName;
      orderBanner.classList.remove('hidden');
      closeSheet();
    }
  }
  $('orderCancelBtn').addEventListener('click', () => setOrderMode(null));

  function renderHUD() {
    const snap = engine.getStateSnapshot();
    const nv = engine.getNationView(state.playerNationId);
    const roster = LEADER_ROSTER[state.playerNationId];

    $('hudNationCode').textContent = state.playerNationId;
    $('hudNationSub').textContent = roster ? roster.commander : (nv?.nation?.name || 'AI');

    const hh = String(snap.clock.hour).padStart(2, '0');
    $('clockDisplay').textContent = 'Day ' + snap.clock.day + ' · ' + hh + ':00 · 4x';
    $('playPauseBtn').textContent = snap.clock.paused ? '▶' : '⏸';
    $('hudWarCount').textContent = '⚔ ' + snap.activeWars.length;

    if (nv && nv.economy) {
      const res = nv.economy.resources || {};
      const inc = nv.economy.hourlyIncome || {};
      const upk = nv.economy.hourlyUpkeep || {};
      $('resStrip').innerHTML = RES_META.map((m) => {
        const val = res[m.key] ?? 0;
        const dr = ((inc[m.key] || 0) - (upk[m.key] || 0)) * 24;
        const cls = dr < 0 ? 'res-rate neg' : 'res-rate';
        const sign = dr >= 0 ? '+' : '';
        return '<div class="res-pill" title="' + m.key + '"><span class="res-ico">' + m.ico + '</span><span class="res-val">' + fmtNum(val) + '</span><span class="' + cls + '">' + sign + fmtNum(dr) + '/d</span></div>';
      }).join('');
    }

    const unBadge = $('unBadge');
    const peaceCount = engine.getPeaceOffers(state.playerNationId).filter((o) => o.toId === state.playerNationId).length;
    const totalBadge = state.unreadNews + peaceCount;
    unBadge.textContent = totalBadge > 99 ? '99+' : String(totalBadge);
    unBadge.classList.toggle('hidden', totalBadge === 0);
  }

  function openSheet(tab) {
    state.activeTab = tab;
    sheetEl.classList.remove('collapsed');
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'un') { state.unreadNews = 0; renderHUD(); }
    renderActiveSheet();
  }

  function closeSheet() {
    state.activeTab = null;
    sheetEl.classList.add('collapsed');
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
  }

  $('sheetCloseBtn').addEventListener('click', closeSheet);
  $('sheetHandle').addEventListener('click', closeSheet);
  sheetBackBtn.addEventListener('click', () => {
    if (state.selected && (state.selected.level === 'province' || state.selected.level === 'city')) {
      showSelection({ level: 'country', country: state.selected.country });
    }
  });

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.tab;
      if (state.activeTab === t && !sheetEl.classList.contains('collapsed')) closeSheet();
      else openSheet(t);
    });
  });
  $('nationBtn').addEventListener('click', () => openSheet('map'));
  $('warAlertBtn').addEventListener('click', () => { state.unSubTab = 'news'; openSheet('un'); });

  $('playPauseBtn').addEventListener('click', () => {
    if (engine.clock.paused) engine.resume(); else engine.pause();
    renderHUD();
  });
  $('stepBtn').addEventListener('click', () => {
    engine.stepGameHours(6);
    refreshAll();
    saveGame();
    showToast('Advanced +6 in-game hours');
  });

  function renderActiveSheet() {
    if (!state.activeTab) return;
    sheetBackBtn.classList.add('hidden');
    if (state.activeTab === 'inspector') renderInspectorSheet();
    else if (state.activeTab === 'map') renderMapSheet();
    else if (state.activeTab === 'forces') renderForcesSheet();
    else if (state.activeTab === 'research') renderResearchSheet();
    else if (state.activeTab === 'coalition') renderCoalitionSheet();
    else if (state.activeTab === 'un') renderUNSheet();
  }

  function renderUnitRow(u) {
    const spec = UNIT_CATALOG[u.type] || { name: u.type };
    const isMine = u.ownerId === state.playerNationId;
    const st = stanceOf(u.ownerId);
    const locName = provById[u.locationId]?.n || zoneById[u.locationId]?.n || u.locationId;
    return [
      '<div class="list-item">',
      '<div class="list-main">',
      '<div class="list-title">' + (DOMAIN_ICO[u.domain] || '🪖') + ' ' + escHtml(spec.name) + ' <span class="badge ' + st + '">' + escHtml(u.ownerId) + '</span></div>',
      '<div class="list-meta">HP ' + Math.round(u.hp) + '/' + Math.round(u.maxHp) + ' · ' + escHtml(locName) + ' · ' + escHtml(u.status || 'idle') + '</div>',
      '</div><div class="list-actions">',
      '<button class="btn-ghost" data-focus-loc="' + escHtml(u.locationId) + '" title="Center on map">🎯</button>',
      isMine ? '<button class="btn-primary" data-move-unit="' + escHtml(u.id) + '">Move</button>' : '',
      (isMine && spec.canAirTransport) ? '<button class="btn-gold" data-air-unit="' + escHtml(u.id) + '">✈</button>' : '',
      '</div></div>',
    ].join('');
  }

  function bindUnitRowActions() {
    sheetBody.querySelectorAll('[data-focus-loc]').forEach((b) => {
      b.addEventListener('click', () => {
        const loc = provById[b.dataset.focusLoc] || zoneById[b.dataset.focusLoc];
        if (loc) focusWorld(loc.x, loc.y, 2.4);
      });
    });
    sheetBody.querySelectorAll('[data-move-unit]').forEach((b) => {
      b.addEventListener('click', () => {
        const u = engine.state.units[b.dataset.moveUnit];
        if (!u) return;
        setOrderMode({ kind: 'move', unitId: u.id, unitName: UNIT_CATALOG[u.type]?.name || u.type, fromId: u.locationId });
      });
    });
    sheetBody.querySelectorAll('[data-air-unit]').forEach((b) => {
      b.addEventListener('click', () => {
        const u = engine.state.units[b.dataset.airUnit];
        if (!u) return;
        setOrderMode({ kind: 'airlift', unitId: u.id, unitName: UNIT_CATALOG[u.type]?.name || u.type, fromId: u.locationId });
      });
    });
  }

  function renderInspectorSheet() {
    const sel = state.selected;
    if (!sel) {
      sheetTitle.textContent = 'World Inspector';
      sheetSub.textContent = 'Tap any country, province, city, or sea zone';
      sheetBody.innerHTML = '<div class="card">Tap a country on the map to inspect its 2026 military, economy, and diplomacy. Tap again inside the country to drill down to a province or city.</div>';
      return;
    }

    if (sel.level === 'sea') {
      const z = sel.obj;
      const unitsHere = (overlay.units || []).filter((u) => u.locationId === z.id && u.hp > 0);
      sheetTitle.textContent = sel.name;
      sheetSub.textContent = z.t === 'shallow_ocean' ? 'Coastal Sea Zone' : 'Deep Ocean Zone';
      sheetBody.innerHTML =
        '<div class="kv-grid">' +
        '<div class="kv"><div class="kv-k">Zone ID</div><div class="kv-v">' + escHtml(z.id) + '</div></div>' +
        '<div class="kv"><div class="kv-k">Naval Forces</div><div class="kv-v">' + unitsHere.length + ' unit(s)</div></div>' +
        '</div>' +
        (unitsHere.length ? '<div class="sec-title">Units in Zone</div>' + unitsHere.map((u) => renderUnitRow(u)).join('') : '');
      bindUnitRowActions();
      return;
    }

    const ownerId = sel.level === 'country' ? sel.country.c : (overlay.provinceOwners[sel.obj.id] || sel.obj.c);
    const nv = engine.getNationView(ownerId);
    const st = stanceOf(ownerId);
    const roster = LEADER_ROSTER[ownerId];

    if (sel.level === 'country') {
      const n = nv?.nation;
      const isMe = ownerId === state.playerNationId;
      const atWar = !isMe && areAtWar(engine.state, state.playerNationId, ownerId);
      sheetTitle.textContent = sel.country.n;
      sheetSub.textContent = ownerId + (roster ? ' · ' + roster.commander + ' (' + roster.badge + ')' : '') + ' · ' + (nv?.coalition ? nv.coalition.name : 'Independent');

      sheetBody.innerHTML = [
        '<div style="display:flex;align-items:center;gap:6px;margin-bottom:8px;flex-wrap:wrap">',
        '<span class="badge ' + st + '">' + st.toUpperCase() + '</span>',
        n?.tier ? '<span class="badge gold">' + escHtml(n.tier).toUpperCase() + '</span>' : '',
        n?.chokepoint ? '<span class="badge neutral">⚓ ' + escHtml(n.chokepoint) + '</span>' : '',
        '</div>',
        '<div class="kv-grid">',
        '<div class="kv"><div class="kv-k">2026 Power Index</div><div class="kv-v">' + fmtNum(n?.militaryPower || n?.powerIndex || 0) + '</div></div>',
        '<div class="kv"><div class="kv-k">GDP ($B)</div><div class="kv-v">$' + fmtNum(n?.gdpBillions || n?.gdp || 0) + 'B</div></div>',
        '<div class="kv"><div class="kv-k">Cities / Provs</div><div class="kv-v">' + (nv?.cities?.length || 0) + ' / ' + (nv?.provinces?.length || 0) + '</div></div>',
        '<div class="kv"><div class="kv-k">Active Units</div><div class="kv-v">' + (nv?.units?.length || 0) + '</div></div>',
        '</div>',
        '<div class="card" style="margin-top:8px;font-size:12px;color:var(--muted)">Tap again inside <strong>' + escHtml(sel.country.n) + '</strong> on the map to inspect a province, build highways, mobilize units, or upgrade airbases.</div>',
        '<div class="btn-row">',
        (!isMe && !atWar) ? '<button class="btn-danger" id="btnDecWar">⚔ Declare War</button>' : '',
        (!isMe && atWar) ? '<button class="btn-ally" id="btnPropPeace">🕊 Propose Peace</button>' : '',
        !isMe ? '<button class="btn-primary" id="btnMsgNation">✉ UN Message</button>' : '',
        !isMe ? '<button class="btn-ghost" id="btnSwitchTo">👁 Control ' + escHtml(ownerId) + '</button>' : '',
        '</div>',
      ].join('');

      $('btnDecWar')?.addEventListener('click', () => {
        const res = engine.declareWar(state.playerNationId, ownerId);
        showToast(res.ok ? 'War declared on ' + sel.country.n + '!' : (res.error || 'Failed'), !res.ok);
        refreshAll(); saveGame();
      });
      $('btnPropPeace')?.addEventListener('click', () => {
        const res = engine.proposePeace(state.playerNationId, ownerId);
        showToast(res.ok ? 'Peace proposed to ' + sel.country.n : (res.error || 'Failed'), !res.ok);
        refreshAll(); saveGame();
      });
      $('btnMsgNation')?.addEventListener('click', () => {
        state.unSubTab = 'diplomacy';
        openSheet('un');
        setTimeout(() => {
          const sc = $('unScope'); const rec = $('unRecipient');
          if (sc) sc.value = 'bilateral';
          if (rec) { rec.value = ownerId; rec.classList.remove('hidden'); }
        }, 20);
      });
      $('btnSwitchTo')?.addEventListener('click', () => {
        state.playerNationId = ownerId;
        engine.playerNationId = ownerId;
        showToast('Now commanding ' + sel.country.n + ' (' + ownerId + ')');
        refreshAll(); saveGame();
      });
      return;
    }

    const prov = sel.obj;
    const eProv = engine.state.provinces[prov.id];
    const isMine = ownerId === state.playerNationId;
    const provCities = Object.values(engine.state.cities).filter((c) => c.provinceId === prov.id);
    const city = provCities[0] || null;
    const unitsHere = (overlay.units || []).filter((u) => u.locationId === prov.id && u.hp > 0);
    const hasHwy = Boolean(eProv?.hasHighway);
    const provRoads = (roadsByProv[prov.id] || []).length;
    const provPorts = (portsByProv[prov.id] || []).length;

    sheetBackBtn.classList.remove('hidden');
    sheetBackBtn.textContent = '← ' + (countryById[ownerId]?.n || ownerId);
    sheetTitle.textContent = city ? city.name : prov.n;
    sheetSub.textContent = prov.n + ' · ' + (countryById[ownerId]?.n || ownerId) + ' · ' + (TERRAINS[prov.t]?.label || prov.t);

    let html =
      '<div class="kv-grid">' +
      '<div class="kv"><div class="kv-k">Owner</div><div class="kv-v">' + escHtml(ownerId) + ' <span class="badge ' + st + '">' + st.toUpperCase() + '</span></div></div>' +
      '<div class="kv"><div class="kv-k">Morale</div><div class="kv-v">' + Math.round(eProv?.morale ?? 75) + '%</div></div>' +
      '<div class="kv"><div class="kv-k">Terrain</div><div class="kv-v">' + escHtml(TERRAINS[prov.t]?.label || prov.t) + '</div></div>' +
      '<div class="kv"><div class="kv-k">Routes / Ports</div><div class="kv-v">' + provRoads + ' roads · ' + provPorts + ' ports</div></div>' +
      '</div>';

    if (isMine) {
      html +=
        '<div class="card" style="margin-top:8px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center"><strong>🛣 Military Highway</strong>' +
        '<span class="badge ' + (hasHwy ? 'gold' : 'neutral') + '">' + (hasHwy ? '+' + Math.round((MILITARY_HIGHWAY_SPEED_MULTIPLIER - 1) * 100) + '% Speed Active' : 'Not Built') + '</span></div>' +
        '<div class="list-meta">Boosts all friendly ground movement through this province by +50%.</div>' +
        '<button class="' + (hasHwy ? 'btn-ghost' : 'btn-gold') + ' btn-full" id="btnHighway">' +
        (hasHwy ? 'Demolish Military Highway' : 'Build Military Highway (+50% Speed)') + '</button></div>';
    }

    if (city) {
      const airLv = city.buildings?.airbase || 0;
      const armyLv = city.buildings?.armyBase || 0;
      const navLv = city.buildings?.navalBase || 0;
      const indLv = city.buildings?.armsIndustry || 0;
      const bnkLv = city.buildings?.bunkers || 0;
      const queue = engine.state.productionQueues?.[city.id] || [];
      const unlocked = new Set(engine.state.research?.[state.playerNationId]?.unlocked || []);

      html +=
        '<div class="sec-title">City Command — ' + escHtml(city.name) + (city.isCapital ? ' ★ Capital' : '') + '</div>' +
        '<div class="card">' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">' +
        '<span class="badge ' + (city.mobilized ? 'ally' : 'gold') + '">' + (city.mobilized ? 'Mobilized' : 'Unmobilized') + '</span>' +
        (city.isOccupied && !city.isAnnexed ? '<span class="badge enemy">Occupied (35% output)</span>' : '') +
        (city.annexationProgress ? '<span class="badge gold">Annexing (' + Math.round(city.annexationProgress.hoursRemaining || 0) + 'h left)</span>' : '') +
        '</div><div class="kv-grid">' +
        '<div class="kv"><div class="kv-k">Airbase</div><div class="kv-v">L' + airLv + '/2 ' + (airLv >= 2 ? '(Airlift)' : airLv === 1 ? '(Fly-out)' : '') + '</div></div>' +
        '<div class="kv"><div class="kv-k">Army / Naval</div><div class="kv-v">L' + armyLv + ' / L' + navLv + '</div></div>' +
        '<div class="kv"><div class="kv-k">Arms Ind.</div><div class="kv-v">L' + indLv + ' / 5</div></div>' +
        '<div class="kv"><div class="kv-k">Bunkers</div><div class="kv-v">L' + bnkLv + ' / 5</div></div>' +
        '</div>';

      if (isMine) {
        html += '<div class="btn-row">';
        if (!city.mobilized && (!city.isOccupied || city.isAnnexed)) html += '<button class="btn-primary" id="btnMobCity">⚙ Mobilize City (24h)</button>';
        if (city.isOccupied && !city.isAnnexed && !city.annexationProgress) html += '<button class="btn-gold" id="btnAnnexCity">🏴 Annex City (' + Math.round(CITY_ANNEXATION_HOURS / 24) + 'd)</button>';
        if (airLv < 2) html += '<button class="btn-primary" data-upg="airbase">✈ Upgrade Airbase (L' + (airLv + 1) + ')</button>';
        if (armyLv < 3) html += '<button class="btn-ghost" data-upg="armyBase">🪖 Army Base L' + (armyLv + 1) + '</button>';
        if (indLv < 5) html += '<button class="btn-ghost" data-upg="armsIndustry">🏭 Arms Ind. L' + (indLv + 1) + '</button>';
        if (bnkLv < 5) html += '<button class="btn-ghost" data-upg="bunkers">🛡 Bunkers L' + (bnkLv + 1) + '</button>';
        html += '</div>';

        if (city.mobilized && (!city.isOccupied || city.isAnnexed)) {
          const buildable = Object.values(UNIT_CATALOG).filter((u) => u.id !== 'insurgent_militia' && (!u.requiresResearch || unlocked.has(u.requiresResearch)));
          html +=
            '<div class="sec-title">Mobilize Unit</div>' +
            '<div style="display:flex;gap:6px;align-items:center">' +
            '<select id="selUnitType" class="form-field" style="margin:0;flex:1">' +
            buildable.map((u) => '<option value="' + escHtml(u.id) + '">' + escHtml(u.name) + ' (' + fmtCost(u.cost) + ')</option>').join('') +
            '</select><button class="btn-primary" id="btnQueueUnit" style="min-height:44px;padding:0 14px;flex-shrink:0">Build</button></div>';
        }
        if (queue.length) {
          html += '<div class="sec-title">Production Queue (' + queue.length + ')</div>' + queue.map((q) =>
            '<div class="list-item"><div class="list-main"><div class="list-title">' + escHtml(UNIT_CATALOG[q.unitType]?.name || q.unitType) + '</div><div class="list-meta">' + Math.ceil(q.hoursRemaining) + 'h remaining</div></div></div>'
          ).join('');
        }
      }
      html += '</div>';
    }

    html += '<div class="sec-title">Stationed Units (' + unitsHere.length + ')</div>';
    html += unitsHere.length ? unitsHere.map((u) => renderUnitRow(u)).join('') : '<div class="card" style="color:var(--muted);font-size:12px">No units stationed in this province.</div>';
    sheetBody.innerHTML = html;

    $('btnHighway')?.addEventListener('click', () => {
      const res = hasHwy
        ? engine.demolishMilitaryHighway(state.playerNationId, prov.id)
        : engine.buildMilitaryHighway(state.playerNationId, prov.id);
      showToast(res.ok ? (hasHwy ? 'Military Highway demolished' : 'Military Highway built (+50% speed)!') : (res.error || 'Failed'), !res.ok);
      refreshAll(); saveGame();
    });
    $('btnMobCity')?.addEventListener('click', () => {
      const res = engine.mobilizeCity(state.playerNationId, city.id);
      showToast(res.ok ? 'Mobilization started in ' + city.name + ' (24h)' : (res.error || 'Failed'), !res.ok);
      refreshAll(); saveGame();
    });
    $('btnAnnexCity')?.addEventListener('click', () => {
      const res = engine.startCityAnnexation(state.playerNationId, city.id);
      showToast(res.ok ? '10-day annexation started in ' + city.name : (res.error || 'Failed'), !res.ok);
      refreshAll(); saveGame();
    });
    sheetBody.querySelectorAll('[data-upg]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.upgradeBuilding(state.playerNationId, city.id, b.dataset.upg);
        showToast(res.ok ? 'Upgraded ' + b.dataset.upg + ' in ' + city.name : (res.error || 'Failed'), !res.ok);
        refreshAll(); saveGame();
      });
    });
    $('btnQueueUnit')?.addEventListener('click', () => {
      const ut = $('selUnitType')?.value;
      if (!ut) return;
      const res = engine.queueUnit(state.playerNationId, city.id, ut);
      showToast(res.ok ? 'Queued ' + (UNIT_CATALOG[ut]?.name || ut) : (res.error || 'Cannot build unit'), !res.ok);
      refreshAll(); saveGame();
    });
    bindUnitRowActions();
  }

  function renderMapSheet() {
    sheetTitle.textContent = 'Map & Command';
    sheetSub.textContent = 'View mode, layers, 4-leader roster & match controls';
    const allNations = Object.values(engine.state.nations).sort((a, b) => (b.militaryPower || 0) - (a.militaryPower || 0));

    sheetBody.innerHTML = [
      '<div class="sec-title">Map View</div>',
      '<div class="seg-bar">',
      '<button class="' + (state.view === 'political' ? 'active' : '') + '" data-set-view="political">Political</button>',
      '<button class="' + (state.view === 'tactical' ? 'active' : '') + '" data-set-view="tactical">Tactical (Allies/Enemies)</button>',
      '</div>',
      '<div class="sec-title">Layers</div><div class="btn-row">',
      ['satellite', 'provinces', 'cities', 'labels', 'routes'].map((l) =>
        '<button class="' + (state.layers[l] ? 'btn-primary' : 'btn-ghost') + '" data-toggle-layer="' + l + '">' + (state.layers[l] ? '✓ ' : '') + l[0].toUpperCase() + l.slice(1) + '</button>'
      ).join(''),
      '</div>',
      '<div class="sec-title">4-Leader Match Roster</div>',
      Object.entries(LEADER_ROSTER).map(([code, info]) =>
        '<div class="list-item"><div class="list-main">' +
        '<div class="list-title">' + escHtml(countryById[code]?.n || code) + ' (' + code + ') <span class="badge ' + (code === state.playerNationId ? 'you' : 'gold') + '">' + info.badge + '</span></div>' +
        '<div class="list-meta">' + escHtml(info.commander) + ' · ' + escHtml(info.role) + '</div></div>' +
        '<div class="list-actions"><button class="' + (code === state.playerNationId ? 'btn-ally' : 'btn-ghost') + '" data-pick-nation="' + code + '">' + (code === state.playerNationId ? 'Active' : 'Control') + '</button></div></div>'
      ).join(''),
      '<div class="sec-title">Switch / Spectate Any Nation</div>',
      '<div style="display:flex;gap:6px"><select id="selAnyNation" class="form-field" style="margin:0;flex:1">',
      allNations.map((n) => '<option value="' + escHtml(n.id) + '"' + (n.id === state.playerNationId ? ' selected' : '') + '>' + escHtml(n.name) + ' (' + escHtml(n.id) + ')</option>').join(''),
      '</select><button class="btn-primary" id="btnSwitchAny" style="min-height:44px;padding:0 14px">Go</button></div>',
      '<div class="sec-title">Match Clock &amp; Controls</div>',
      '<div class="btn-row"><button class="btn-primary" id="btnStepDay">⏩ Advance +1 Day</button><button class="btn-ghost" id="btnResetCam">🌍 Reset Camera</button></div>',
      '<div class="btn-row"><button class="btn-ally" id="btnSaveNow">💾 Save Match</button><button class="btn-danger" id="btnNewMatch">🔄 New Match</button></div>',
      '<div class="sec-title">Legend</div>',
      '<div class="card swatches">',
      '<div class="sw"><i style="background:#1f8fff"></i>Your Territory</div>',
      '<div class="sw"><i style="background:#2f7fe0"></i>Coalition / Ally</div>',
      '<div class="sw"><i style="background:#e0342f"></i>At-War Enemy</div>',
      '<div class="sw"><i style="background:#ffb627"></i>Military Highway (+50%)</div>',
      '<div class="sw"><i style="background:#ffd45a"></i>Capital City</div>',
      '<div class="sw"><i style="background:#9fe6ff"></i>Maritime Lane / Port</div>',
      '</div>',
    ].join('');

    sheetBody.querySelectorAll('[data-set-view]').forEach((b) => {
      b.addEventListener('click', () => { setView(b.dataset.setView); renderMapSheet(); });
    });
    sheetBody.querySelectorAll('[data-toggle-layer]').forEach((b) => {
      b.addEventListener('click', () => {
        const l = b.dataset.toggleLayer;
        state.layers[l] = !state.layers[l];
        if (l === 'satellite') { satSprite.visible = state.layers.satellite; drawFallbackLand(); }
        if (l === 'provinces') drawProvBorders();
        applyCam();
        renderMapSheet();
      });
    });
    sheetBody.querySelectorAll('[data-pick-nation]').forEach((b) => {
      b.addEventListener('click', () => {
        state.playerNationId = b.dataset.pickNation;
        engine.playerNationId = state.playerNationId;
        showToast('Switched command to ' + state.playerNationId);
        refreshAll(); saveGame();
      });
    });
    $('btnSwitchAny')?.addEventListener('click', () => {
      const code = $('selAnyNation')?.value;
      if (!code) return;
      state.playerNationId = code;
      engine.playerNationId = code;
      showToast('Switched command to ' + code);
      refreshAll(); saveGame();
    });
    $('btnStepDay')?.addEventListener('click', () => {
      engine.fastForwardDays(1);
      refreshAll(); saveGame();
      showToast('Advanced +1 in-game day');
    });
    $('btnResetCam')?.addEventListener('click', () => { resetView(); closeSheet(); });
    $('btnSaveNow')?.addEventListener('click', () => { saveGame(); showToast('Match saved to device'); });
    $('btnNewMatch')?.addEventListener('click', () => {
      localStorage.removeItem(SAVE_KEY);
      engine = createEngine(mapBundle, { playerNationId: 'USA', seed: 2026 });
      state.playerNationId = 'USA';
      applyLaunchCouncilStartup(engine);
      bindEngineEvents();
      saveGame();
      refreshAll();
      showToast('Fresh WW3 Launch Council match started!');
    });
  }

  function renderForcesSheet() {
    const nv = engine.getNationView(state.playerNationId);
    const units = nv?.units || [];
    const citiesList = nv?.cities || [];
    sheetTitle.textContent = 'Forces — ' + state.playerNationId;
    sheetSub.textContent = units.length + ' active unit(s) · ' + citiesList.length + ' cities';

    let html = '<div class="sec-title">Active Units (' + units.length + ')</div>';
    html += units.length ? units.slice(0, 60).map((u) => renderUnitRow(u)).join('') : '<div class="card" style="color:var(--muted)">No active units. Mobilize units from your cities below.</div>';
    html += '<div class="sec-title">Your Cities (' + citiesList.length + ')</div>';
    html += citiesList.map((c) =>
      '<div class="list-item"><div class="list-main">' +
      '<div class="list-title">' + (c.isCapital ? '★ ' : '') + escHtml(c.name) + '</div>' +
      '<div class="list-meta">' + (c.mobilized ? 'Mobilized' : 'Unmobilized') + ' · Airbase L' + (c.buildings?.airbase || 0) + ' · Queue: ' + (c.productionQueue || []).length + '</div></div>' +
      '<div class="list-actions"><button class="btn-primary" data-inspect-prov="' + escHtml(c.provinceId) + '">Manage</button></div></div>'
    ).join('');

    sheetBody.innerHTML = html;
    bindUnitRowActions();
    sheetBody.querySelectorAll('[data-inspect-prov]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = provById[b.dataset.inspectProv];
        if (!p) return;
        focusWorld(p.x, p.y, 2.5);
        showSelection({ level: 'province', country: countryById[overlay.provinceOwners[p.id] || p.c], obj: p });
      });
    });
  }

  function renderResearchSheet() {
    const rt = engine.getResearchTree(state.playerNationId);
    const snap = engine.getStateSnapshot();
    const unlocked = new Set(rt.unlocked || []);
    const activeList = rt.active || [];
    const activeIds = new Set(activeList.map((a) => a.techId));

    sheetTitle.textContent = 'Research & Doctrine';
    sheetSub.textContent = 'Day ' + snap.clock.day + ' · ' + unlocked.size + ' unlocked · ' + activeList.length + ' in progress';

    let html = '<div class="chip-bar">' +
      Object.entries(CAT_LABELS).map(([k, lbl]) =>
        '<button class="' + (state.researchCat === k ? 'active' : '') + '" data-rcat="' + k + '">' + lbl + '</button>'
      ).join('') + '</div>';

    if (activeList.length) {
      html += '<div class="sec-title">In Progress</div>' + activeList.map((a) => {
        const tech = rt.tree[a.techId];
        const total = tech?.hours || 12;
        const pct = Math.min(100, Math.max(5, Math.round(((total - a.hoursRemaining) / total) * 100)));
        return '<div class="card"><div style="display:flex;justify-content:space-between"><strong>' + escHtml(tech?.name || a.techId) + '</strong><span>' + Math.ceil(a.hoursRemaining) + 'h left</span></div><div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div></div>';
      }).join('');
    }

    const techs = Object.values(rt.tree).filter((t) => t.category === state.researchCat);
    html += '<div class="sec-title">' + CAT_LABELS[state.researchCat] + ' Branch</div>';
    html += techs.map((t) => {
      const isDone = unlocked.has(t.id);
      const isAct = activeIds.has(t.id);
      const prereqsOk = (t.prereqs || []).every((p) => unlocked.has(p));
      const dayOk = snap.clock.day >= (t.minDay || 1);
      const canStart = !isDone && !isAct && prereqsOk && dayOk;
      return '<div class="list-item"><div class="list-main">' +
        '<div class="list-title">' + escHtml(t.name) + ' <span class="badge ' + (isDone ? 'ally' : isAct ? 'gold' : 'neutral') + '">T' + t.tier + '</span></div>' +
        '<div class="list-meta">Min Day ' + t.minDay + ' · ' + t.hours + 'h · ' + fmtCost(t.cost) + (t.prereqs?.length ? ' · Req: ' + t.prereqs.map((p) => rt.tree[p]?.name || p).join(', ') : '') + '</div></div>' +
        '<div class="list-actions">' +
        (isDone ? '<span class="badge ally">Done</span>' : isAct ? '<span class="badge gold">Active</span>' : '<button class="btn-primary" data-start-tech="' + escHtml(t.id) + '"' + (canStart ? '' : ' disabled') + '>Research</button>') +
        '</div></div>';
    }).join('');

    sheetBody.innerHTML = html;
    sheetBody.querySelectorAll('[data-rcat]').forEach((b) => {
      b.addEventListener('click', () => { state.researchCat = b.dataset.rcat; renderResearchSheet(); });
    });
    sheetBody.querySelectorAll('[data-start-tech]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.startResearch(state.playerNationId, b.dataset.startTech);
        showToast(res.ok ? 'Research started: ' + (RESEARCH_TREE[b.dataset.startTech]?.name || b.dataset.startTech) : (res.error || 'Cannot start research'), !res.ok);
        refreshAll(); saveGame();
      });
    });
  }

  function renderCoalitionSheet() {
    const coals = engine.getCoalitions();
    const myNation = engine.state.nations[state.playerNationId];
    const myCoalId = myNation?.coalitionId || null;

    sheetTitle.textContent = 'Global Coalitions';
    sheetSub.textContent = myCoalId ? 'Member of ' + (engine.state.coalitions[myCoalId]?.name || myCoalId) : 'Non-Aligned / Independent';

    let html = '';
    for (const col of coals) {
      const isMember = col.members.includes(state.playerNationId);
      const isLeader = col.leaderId === state.playerNationId;
      const reserveMoney = col.reserve?.money ?? 0;
      const pending = col.pendingApplications || [];

      html +=
        '<div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px"><div>' +
        '<div class="list-title">' + escHtml(col.name) + '</div>' +
        '<div class="list-meta">Leader: <strong>' + escHtml(col.leaderId) + '</strong> · ' + col.members.length + ' members · 10% Reserve: 💰' + fmtNum(reserveMoney) + '</div>' +
        '</div>' + (isMember ? '<span class="badge you">MEMBER</span>' : '') + '</div>' +
        '<div class="list-meta" style="margin-top:6px">' + col.members.slice(0, 14).join(', ') + (col.members.length > 14 ? ' +' + (col.members.length - 14) + ' more' : '') + '</div>';

      if (pending.length && isMember) {
        html += '<div class="sec-title">Pending Applications (' + pending.length + ')</div>';
        for (const appReq of pending) {
          const appId = appReq.nationId || appReq;
          html +=
            '<div class="list-item"><div class="list-main">' +
            '<div class="list-title">' + escHtml(countryById[appId]?.n || appId) + ' (' + escHtml(appId) + ')</div>' +
            '<div class="list-meta">Leader approved: ' + (appReq.leaderApproved ? 'Yes' : 'Pending') + ' · Majority poll</div></div><div class="list-actions">' +
            (isLeader && !appReq.leaderApproved ? '<button class="btn-ally" data-approve-app="' + escHtml(col.id) + '|' + escHtml(appId) + '">Approve</button>' : '') +
            (appReq.leaderApproved ? '<button class="btn-primary" data-vote-app="' + escHtml(col.id) + '|' + escHtml(appId) + '|1">Vote Yes</button>' : '') +
            '</div></div>';
        }
      }

      html += '<div class="btn-row">';
      if (isMember) html += '<button class="btn-danger" data-leave-coal="1">Leave Coalition (50% Refund)</button>';
      else if (!myCoalId) html += '<button class="btn-primary" data-join-coal="' + escHtml(col.id) + '">Request Admission</button>';
      html += '</div></div>';
    }

    sheetBody.innerHTML = html;
    sheetBody.querySelectorAll('[data-join-coal]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.applyToCoalition(state.playerNationId, b.dataset.joinCoal);
        showToast(res.ok ? 'Coalition admission requested' : (res.error || 'Request failed'), !res.ok);
        refreshAll(); saveGame();
      });
    });
    sheetBody.querySelectorAll('[data-leave-coal]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.leaveCoalition(state.playerNationId);
        showToast(res.ok ? 'Left coalition (50% reserve refunded)' : (res.error || 'Failed'), !res.ok);
        refreshAll(); saveGame();
      });
    });
    sheetBody.querySelectorAll('[data-approve-app]').forEach((b) => {
      b.addEventListener('click', () => {
        const [cid, aid] = b.dataset.approveApp.split('|');
        const res = engine.approveCoalitionApplication(cid, aid, state.playerNationId);
        showToast(res.ok ? 'Approved ' + aid + ' for majority poll' : (res.error || 'Failed'), !res.ok);
        refreshAll(); saveGame();
      });
    });
    sheetBody.querySelectorAll('[data-vote-app]').forEach((b) => {
      b.addEventListener('click', () => {
        const [cid, aid, v] = b.dataset.voteApp.split('|');
        const res = engine.castCoalitionVote(cid, aid, state.playerNationId, v === '1');
        showToast(res.ok ? 'Vote cast for ' + aid : (res.error || 'Failed'), !res.ok);
        refreshAll(); saveGame();
      });
    });
  }

  function renderUNSheet() {
    sheetTitle.textContent = 'UN & World News';
    sheetSub.textContent = 'Live intelligence feed & diplomatic channels';

    const news = engine.getNewspaper().slice().reverse();
    const msgs = engine.getUNMessages({ viewerNationId: state.playerNationId }).slice().reverse();
    const peaceOffers = engine.getPeaceOffers(state.playerNationId);
    const nationsList = Object.values(engine.state.nations).sort((a, b) => a.name.localeCompare(b.name));

    let html =
      '<div class="seg-bar">' +
      '<button class="' + (state.unSubTab === 'news' ? 'active' : '') + '" data-un-sub="news">📰 Newspaper (' + news.length + ')</button>' +
      '<button class="' + (state.unSubTab === 'diplomacy' ? 'active' : '') + '" data-un-sub="diplomacy">🇺🇳 UN Diplomacy (' + msgs.length + ')</button>' +
      '</div>';

    if (state.unSubTab === 'news') {
      html += news.slice(0, 40).map((a) =>
        '<div class="news-card ' + escHtml(a.severity || '') + ' ' + escHtml(a.category || '') + '">' +
        '<div class="news-head">' + escHtml(a.headline) + '</div>' +
        '<div class="news-meta">Day ' + a.day + ' · ' + String(a.hour || 0).padStart(2, '0') + ':00 · ' + escHtml((a.category || 'global').toUpperCase()) + (a.nationsInvolved?.length ? ' · ' + a.nationsInvolved.join(', ') : '') + '</div>' +
        '<div class="news-body">' + escHtml(a.body) + '</div></div>'
      ).join('') || '<div class="card">No news bulletins yet.</div>';
    } else {
      if (peaceOffers.length) {
        html += '<div class="sec-title">Pending Peace Offers</div>' + peaceOffers.map((o) =>
          '<div class="list-item"><div class="list-main"><div class="list-title">' + escHtml(o.fromId) + ' ⇄ ' + escHtml(o.toId) + '</div><div class="list-meta">Proposed Day ' + (o.day || 1) + '</div></div>' +
          (o.toId === state.playerNationId
            ? '<div class="list-actions"><button class="btn-ally" data-acc-peace="' + escHtml(o.fromId) + '">Accept</button><button class="btn-danger" data-rej-peace="' + escHtml(o.fromId) + '">Reject</button></div>'
            : '<span class="badge neutral">Sent</span>') + '</div>'
        ).join('');
      }

      html +=
        '<div class="sec-title">Send UN Communiqué</div>' +
        '<div class="card">' +
        '<select id="unScope" class="form-field">' +
        '<option value="public">Public UN Statement (All Nations)</option>' +
        '<option value="coalition">Coalition Channel (Allies Only)</option>' +
        '<option value="bilateral">Private Bilateral Message</option>' +
        '</select>' +
        '<select id="unRecipient" class="form-field hidden">' +
        nationsList.map((n) => '<option value="' + escHtml(n.id) + '">' + escHtml(n.name) + ' (' + escHtml(n.id) + ')</option>').join('') +
        '</select>' +
        '<input id="unSubject" class="form-field" placeholder="Headline / Subject" />' +
        '<textarea id="unBody" class="form-field" placeholder="Write diplomatic statement or private message…"></textarea>' +
        '<button id="btnSendUN" class="btn-primary btn-full">Send Communiqué</button></div>' +
        '<div class="sec-title">Diplomatic Feed</div>' +
        (msgs.slice(0, 35).map((m) =>
          '<div class="news-card diplomacy"><div class="news-head">' + escHtml(m.subject) + '</div>' +
          '<div class="news-meta">' + escHtml(m.senderId) + ' · ' + escHtml(m.scope.toUpperCase()) + (m.recipientId ? ' → ' + escHtml(m.recipientId) : '') + ' · Day ' + m.day + ' ' + String(m.hour || 0).padStart(2, '0') + ':00</div>' +
          '<div class="news-body">' + escHtml(m.body) + '</div></div>'
        ).join('') || '<div class="card">No UN messages yet.</div>');
    }

    sheetBody.innerHTML = html;
    sheetBody.querySelectorAll('[data-un-sub]').forEach((b) => {
      b.addEventListener('click', () => { state.unSubTab = b.dataset.unSub; renderUNSheet(); });
    });
    const sc = $('unScope');
    if (sc) sc.addEventListener('change', () => $('unRecipient')?.classList.toggle('hidden', sc.value !== 'bilateral'));
    $('btnSendUN')?.addEventListener('click', () => {
      const scope = $('unScope')?.value || 'public';
      const recipientId = scope === 'bilateral' ? $('unRecipient')?.value : null;
      const subject = ($('unSubject')?.value || '').trim() || 'Diplomatic Statement';
      const body = ($('unBody')?.value || '').trim();
      if (!body) { showToast('Enter a message body first', true); return; }
      const res = engine.postUNMessage({ senderId: state.playerNationId, scope, recipientId, subject, body });
      if (res.ok && scope === 'public') {
        engine.publishArticle({ category: 'diplomacy', headline: state.playerNationId + ': ' + subject, body, nationsInvolved: [state.playerNationId] });
      }
      showToast(res.ok ? 'Communiqué transmitted' : (res.error || 'Failed'), !res.ok);
      refreshAll(); saveGame();
    });
    sheetBody.querySelectorAll('[data-acc-peace]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.acceptPeace(state.playerNationId, b.dataset.accPeace);
        showToast(res.ok ? 'Peace signed with ' + b.dataset.accPeace : (res.error || 'Failed'), !res.ok);
        refreshAll(); saveGame();
      });
    });
    sheetBody.querySelectorAll('[data-rej-peace]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.rejectPeace(state.playerNationId, b.dataset.rejPeace);
        showToast(res.ok ? 'Peace offer rejected' : (res.error || 'Failed'), !res.ok);
        refreshAll(); saveGame();
      });
    });
  }

  function showSelection(sel) {
    state.selected = sel;
    drawSelection();
    updateSelectionLabels();
    updateSeaLabels(cam.scale / fitScale());
    if (sel) openSheet('inspector');
    else if (state.activeTab === 'inspector') closeSheet();
  }

  function handleTap(sx, sy) {
    const wx = cam.x + sx / cam.scale;
    const wy = cam.y + sy / cam.scale;
    const hit = pick(wx, wy);

    if (state.orderMode) {
      const ord = state.orderMode;
      if (!hit) { setOrderMode(null); return; }
      if (ord.kind === 'move') {
        const targetId = hit.obj.id;
        const res = engine.moveUnit(ord.unitId, targetId);
        showToast(res.ok ? ord.unitName + ' ordered to ' + (hit.obj.n || targetId) : (res.error || 'Cannot move there'), !res.ok);
      } else if (ord.kind === 'airlift') {
        const destCity = Object.values(engine.state.cities).find((c) => c.provinceId === hit.obj.id);
        if (!destCity) {
          showToast('Tap a province containing an owned/allied Level-2 Airbase city', true);
          return;
        }
        const res = engine.airTransportUnit(ord.unitId, destCity.id);
        showToast(res.ok ? 'Airlifting ' + ord.unitName + ' to ' + destCity.name : (res.error || 'Airlift failed'), !res.ok);
      }
      setOrderMode(null);
      refreshAll(); saveGame();
      return;
    }

    if (!hit) { showSelection(null); return; }
    if (hit.kind === 'sea') {
      showSelection({ level: 'sea', obj: hit.obj, name: seaNameForZone(hit.obj) });
      return;
    }
    const ownerId = overlay.provinceOwners[hit.obj.id] || hit.obj.c;
    const c = countryById[ownerId] || countryById[hit.obj.c];
    const cur = state.selected;
    const sameCountry = cur && cur.country && cur.country.c === c.c;
    if (!sameCountry) {
      showSelection({ level: 'country', country: c });
    } else if (hit.urban) {
      showSelection({ level: 'city', country: c, obj: hit.obj, urban: hit.urban });
    } else {
      showSelection({ level: 'province', country: c, obj: hit.obj });
    }
  }

  function setView(v) {
    state.view = v;
    drawPolitical();
    buildUrbanOnce();
  }

  function refreshAll() {
    overlay = engine.getMapOverlayState();
    drawPolitical();
    rebuildUnitAndWarLayers();
    drawRoutes(true);
    updateScaledElements();
    renderHUD();
    renderActiveSheet();
  }

  const pointers = new Map();
  let dragStart = null, moved = false, pinchPrev = null;
  const canvas = app.canvas;

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y };
      moved = false;
      pinchPrev = null;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchPrev = { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      moved = true;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1 && dragStart) {
      const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
      if (Math.hypot(dx, dy) > 6) moved = true;
      cam.x = dragStart.cx - dx / cam.scale;
      cam.y = dragStart.cy - dy / cam.scale;
      applyCam();
    } else if (pointers.size === 2 && pinchPrev) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (pinchPrev.dist > 1) zoomAt(mx, my, dist / pinchPrev.dist);
      cam.x -= (mx - pinchPrev.mx) / cam.scale;
      cam.y -= (my - pinchPrev.my) / cam.scale;
      applyCam();
      pinchPrev = { dist, mx, my };
    }
  });

  function endPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    const wasSingleTap = pointers.size === 1 && !moved;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchPrev = null;
    if (pointers.size === 1) {
      const [p] = [...pointers.values()];
      dragStart = { x: p.x, y: p.y, cx: cam.x, cy: cam.y };
    } else {
      dragStart = null;
    }
    if (wasSingleTap) handleTap(e.clientX, e.clientY);
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = Math.pow(1.0016, -e.deltaY);
    zoomAt(e.clientX, e.clientY, factor);
  }, { passive: false });

  function bindEngineEvents() {
    engine.on('tick', () => refreshAll());
    engine.on('day_changed', () => { saveGame(); refreshAll(); });
    engine.on('newspaper_published', () => {
      if (state.activeTab !== 'un') { state.unreadNews++; renderHUD(); }
    });
  }
  bindEngineEvents();

  let lastRealTs = performance.now();
  setInterval(() => {
    const now = performance.now();
    const dt = now - lastRealTs;
    lastRealTs = now;
    if (!engine.clock.paused) engine.step(dt);
  }, 1000);

  let pulseT = 0;
  app.ticker.add((ticker) => {
    if (!warPulses.length) return;
    pulseT += ticker.deltaMS * 0.004;
    const s = cam.scale;
    for (const wp of warPulses) {
      const k = (Math.sin(pulseT + wp.phase) + 1) * 0.5;
      const r = (5 + k * 9) / s;
      wp.g.clear();
      wp.g.circle(0, 0, r).stroke({ color: 0xff3b4a, width: 2.2 / s, alpha: 0.9 - k * 0.65 });
      wp.g.circle(0, 0, 3.2 / s).fill({ color: 0xff6b4a, alpha: 0.85 });
    }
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

  window.addEventListener('beforeunload', saveGame);

  rebuildUnitAndWarLayers();
  resetView();
  renderHUD();

  const loading = $('loading');
  if (loading) {
    loading.classList.add('done');
    setTimeout(() => loading.remove(), 400);
  }

  window.OCW = {
    engine, app, cam, state, provinces, zones, cities, countries, districts, roads, lanes, ports,
    pick, showSelection, handleTap, resetView, focusBox, focusWorld, setView, openSheet, closeSheet, refreshAll, saveGame,
  };
}

main().catch((err) => {
  console.error(err);
  const l = document.getElementById('loading');
  if (l) l.innerHTML = '<div>Could not load Operation Cold War.</div><div style="font-size:11px;margin-top:6px">' + (err && err.message ? err.message : err) + '</div>';
});

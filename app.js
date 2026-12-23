// Operation Cold War — Sleek iPhone-First PixiJS 8 Grand-Strategy Game
import { Application, Container, Graphics, Text, TextStyle, Sprite, Texture, Assets, TilingSprite, Matrix }
  from './vendor/pixi.min.mjs';
import {
  createEngine,
  areAtWar,
  areAllies,
} from './engine/index.js';
import { SVG, unitIconKey, createMapIconTextures } from './ui_icons.js';
import {
  RES_META,
  fmtNum,
  renderResourceDropdown,
  renderInspectorSheet,
  renderCitiesSheet,
  renderForcesSheet,
  renderResearchSheet,
  renderDiploSheet,
  renderMarketSheet,
  renderCommsSheet,
  renderWarRoomSheet,
  renderMapSettingsSheet,
} from './ui_sheets.js';

const SAVE_KEY = 'ocw.save.v4';

const LEADER_ROSTER = {
  USA: { leader: 'Rylan', role: 'Human Commander', badge: 'YOU' },
  RUS: { leader: 'Grok Bot', role: 'AI Great Power', badge: 'BOT' },
  CHN: { leader: 'Cold War Engine', role: 'AI Great Power', badge: 'ENG' },
  IND: { leader: 'Cold War QA', role: 'AI Great Power', badge: 'QA' },
};

const TACTICAL = {
  you:   { fill: '#2b7fff', city: '#123e7a', label: 'Yours' },
  ally:  { fill: '#1fa8b8', city: '#104e59', label: 'Ally' },
  enemy: { fill: '#d93838', city: '#691519', label: 'Enemy' },
};

const TERRAIN_OVERLAY = {
  plains: 0x769463,
  forests: 0x3b6e49,
  mountains: 0x8f7358,
  deserts: 0xc2a46c,
  urban: 0x6b7c93,
  tundra: 0x99aeb8,
  jungle: 0x2c6b4f,
  marsh: 0x52796f,
};

// Harmonized muted military-atlas political palette (desaturated so satellite terrain relief shines through)
const ATLAS_OVERRIDES = {
  USA: 0x355f8a, RUS: 0x785358, CHN: 0x8c6d4d, CAN: 0x6a7d73, MEX: 0x7b8864,
  BRA: 0x5d7a60, GRL: 0x798996, IND: 0x8d7658, GBR: 0x5a6e84, FRA: 0x4d6b85,
  DEU: 0x6b736d, IRN: 0x825856, UKR: 0x6c8260, AUS: 0x8a7a61, JPN: 0x7c6570,
  KOR: 0x58768c, PRK: 0x7a5552, TUR: 0x856a5d, SAU: 0x8a7e5c, EGY: 0x88795b,
  POL: 0x647885, ITA: 0x647d6c, ESP: 0x877459, ISR: 0x4e718c, PAK: 0x617a67,
  IDN: 0x7d6c58, ARG: 0x667b87, ZAF: 0x6f7c61, NGA: 0x5d7964, KAZ: 0x7b7862,
};
const ATLAS_SWATCHES = [
  0x5e7485, 0x6b7d68, 0x85755c, 0x7a6368, 0x667a7d,
  0x7e7663, 0x6b6f82, 0x7c6b5c, 0x5f7970, 0x826a63,
  0x6d7962, 0x737082,
];
function atlasColorOf(iso) {
  if (ATLAS_OVERRIDES[iso]) return ATLAS_OVERRIDES[iso];
  let h = 2166136261;
  const s = String(iso || 'XXX');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ATLAS_SWATCHES[(h >>> 0) % ATLAS_SWATCHES.length];
}

const MAJOR_VISIBLE_CAPITALS = new Set([
  'USA', 'RUS', 'CHN', 'IND', 'GBR', 'FRA', 'DEU', 'JPN', 'KOR', 'PRK',
  'UKR', 'IRN', 'ISR', 'TUR', 'SAU', 'EGY', 'BRA', 'CAN', 'MEX', 'AUS',
  'POL', 'ITA', 'ESP', 'PAK', 'IDN', 'ARG', 'ZAF', 'NGA', 'KAZ', 'TWN',
]);

const state = {
  view: 'political',
  layers: { satellite: true, provinces: true, cities: true, labels: true, routes: true },
  highways: new Set(),
  selected: null,
  selectedUnitId: null,
  combatPreview: null,
  activeTab: null,
  citySubTab: 'infra',
  forcesFilter: 'all',
  researchCat: 'infantry',
  diploSubTab: 'nations',
  marketSubTab: 'market',
  newsFilter: 'all',
  newsComposerOpen: false,
  coalComposerOpen: false,
  tradeComposerOpen: false,
  confirmResetOpen: false,
  nationsSearch: '',
  commsSubTab: 'news',
  commsRecipient: null,
  playerNationId: 'USA',
  orderMode: null,
  unreadNews: 3,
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

const hex = (c) => typeof c === 'number' ? c : parseInt(String(c || '#556677').replace('#', ''), 16);
function shade(h, f) {
  const n = hex(h);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f <= 1) { r *= f; g *= f; b *= f; } else { const k = f - 1; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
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

  // Allied NATO patrol movement so Shared Allied Vision & live allied movement lines are immediately visible
  const natoAllies = ['GBR', 'FRA', 'POL', 'DEU'];
  for (const allyId of natoAllies) {
    const allyUnits = units.filter((u) => u.ownerId === allyId && u.domain === 'land');
    const allyProvs = Object.values(provs).filter((p) => p.ownerId === allyId);
    if (allyUnits.length && allyProvs.length >= 2) {
      const targetP = allyProvs.find((p) => p.id !== allyUnits[0].locationId);
      if (targetP) engine.moveUnit(allyUnits[0].id, targetP.id);
    }
  }
  // Start paused at Day 1 · 00:00 so the commander can inspect & issue opening orders first
  engine.clock.pause();
}

// ---------------- main ----------------
async function main() {
  const loadingSub = document.getElementById('loadingSub');
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: '#091828',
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

  let engine = createEngine(mapBundle, { playerNationId: 'USA', seed: 2026, clock: { paused: true } });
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
  const gOceanGrade = new Graphics();
  const gShallowTint = new Graphics();
  const gGraticule = new Graphics();
  const gZoneLines = new Graphics();
  const landPatternLayer = new Container();
  const gPolitical = new Graphics();
  const gLakes = new Graphics();
  const gProvBorders = new Graphics();
  const gCountryBorders = new Graphics();
  const gWarFronts = new Graphics();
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
  const movePathLayer = new Container();
  const gMovePaths = new Graphics();
  movePathLayer.addChild(gMovePaths);
  const unitLayer = new Container();
  const gMissiles = new Graphics();
  const seaLabelLayer = new Container();
  const selLabelLayer = new Container();

  world.addChild(
    gBackdrop, satSprite, gFallbackLand, gOceanGrade, deepTex, shallowTex, gShallowTint, gGraticule, gZoneLines,
    landPatternLayer, gPolitical, gLakes, gProvBorders, gCountryBorders, gCoast, gWarFronts, laneLayer,
    urbanLayer, roadLayer, highwayLayer, gHighlight, cityLayer, gSelCountry,
    warPulseLayer, movePathLayer, gMissiles, unitLayer, seaLabelLayer, selLabelLayer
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

  gBackdrop.rect(-MAP_W, -MAP_H, MAP_W * 3, MAP_H * 3).fill({ color: 0x091828 });

  // Deep naval slate-blue ocean grading (rich military-atlas tone)
  for (const z of zones) if (z.t === 'deep_ocean') tracePolys(gOceanGrade, z.p);
  gOceanGrade.fill({ color: 0x0b2238, alpha: 0.48 });
  for (const z of zones) if (z.t === 'shallow_ocean') tracePolys(gOceanGrade, z.p);
  gOceanGrade.fill({ color: 0x1b4766, alpha: 0.28 });

  for (const z of zones) tracePolys(shallowMask, z.t === 'shallow_ocean' ? z.p : []);
  shallowMask.fill({ color: 0xffffff });
  for (const z of zones) tracePolys(deepMask, z.t === 'deep_ocean' ? z.p : []);
  deepMask.fill({ color: 0xffffff });
  shallowTex.mask = shallowMask;
  deepTex.mask = deepMask;
  shallowTex.alpha = 0.42;
  deepTex.alpha = 0.36;
  world.addChild(shallowMask, deepMask);
  shallowMask.alpha = 0.001; deepMask.alpha = 0.001;

  for (const z of zones) if (z.t === 'shallow_ocean') tracePolys(gShallowTint, z.p);
  gShallowTint.fill({ color: 0x5ab8d8, alpha: 0.09 });

  // Ultra-faint tactical lat/lon graticule grid (every 15 deg)
  for (let lon = -165; lon <= 165; lon += 15) {
    const gx = (lon + 180) * meta.scale;
    gGraticule.moveTo(gx, 0).lineTo(gx, MAP_H);
  }
  for (let lat = -60; lat <= 75; lat += 15) {
    const gy = (meta.latTop - lat) * meta.scale;
    if (gy >= 0 && gy <= MAP_H) gGraticule.moveTo(0, gy).lineTo(MAP_W, gy);
  }
  gGraticule.stroke({ color: 0x7fb8dc, width: 1, alpha: 0.055, pixelLine: true });

  for (const z of zones) traceOuter(gZoneLines, z.p);
  gZoneLines.stroke({ color: 0x8cc8e8, width: 1, alpha: 0.08, pixelLine: true });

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
    if (areAtWar(engine.state.relations, state.playerNationId, nationId)) return 'enemy';
    if (areAllies(engine.state.relations, state.playerNationId, nationId)) return 'ally';
    return 'neutral';
  }

  function ownerShade(ownerId) {
    if (state.view === 'political') {
      const fill = atlasColorOf(ownerId);
      const isPlayer = ownerId === state.playerNationId;
      return { fill, alpha: isPlayer ? 0.56 : 0.46, city: shade(fill, 0.55) };
    }
    if (state.view === 'terrain') {
      return { fill: 0x3b4c5e, alpha: 0.35, city: 0x263442 };
    }
    const st = stanceOf(ownerId);
    if (st === 'neutral') return null;
    const t = TACTICAL[st];
    return { fill: hex(t.fill), alpha: st === 'you' ? 0.48 : 0.42, city: hex(t.city) };
  }

  function drawPolitical() {
    gPolitical.clear();
    if (state.view === 'terrain') {
      gPolitical.blendMode = 'normal';
      const byT = {};
      for (const p of provinces) {
        const ep = engine.state.provinces[p.id];
        const t = ep?.terrain || p.t || 'plains';
        (byT[t] ||= []).push(p);
      }
      for (const [t, list] of Object.entries(byT)) {
        const col = TERRAIN_OVERLAY[t] || TERRAIN_OVERLAY.plains;
        for (const p of list) tracePolys(gPolitical, p.p);
        gPolitical.fill({ color: col, alpha: 0.44 });
      }
      return;
    }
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
    gProvBorders.stroke({ color: 0x0d1924, width: 1, alpha: 0.85, pixelLine: true });
  }

  function drawCountryBorders() {
    gCountryBorders.clear();
    // Multi-pass war-table international frontier: soft charcoal outer bevel + crisp dark edge + subtle highlight
    for (const c of countries) if (c.p) tracePolys(gCountryBorders, c.p);
    gCountryBorders.stroke({ color: 0x050b12, width: 3.4, alpha: 0.72, pixelLine: true });
    for (const c of countries) if (c.p) tracePolys(gCountryBorders, c.p);
    gCountryBorders.stroke({ color: 0x0b1622, width: 1.6, alpha: 0.94, pixelLine: true });
    for (const c of countries) if (c.p) tracePolys(gCountryBorders, c.p);
    gCountryBorders.stroke({ color: 0xd8e4f0, width: 0.85, alpha: 0.28, pixelLine: true });
  }

  function drawWarFronts() {
    gWarFronts.clear();
    const owners = overlay.provinceOwners || {};
    const adj = engine.graph?.landAdj || {};
    const seen = new Set();
    const frontProvs = new Set();
    for (const p of provinces) {
      const oA = owners[p.id] || p.c;
      const nbrs = adj[p.id];
      if (!nbrs) continue;
      for (const nid of nbrs) {
        const key = p.id < nid ? p.id + '|' + nid : nid + '|' + p.id;
        if (seen.has(key)) continue;
        seen.add(key);
        const np = provById[nid];
        if (!np) continue;
        const oB = owners[nid] || np.c;
        if (oA !== oB && areAtWar(engine.state.relations, oA, oB)) {
          frontProvs.add(p.id);
          frontProvs.add(nid);
        }
      }
    }
    if (!frontProvs.size) return;
    for (const pid of frontProvs) {
      const p = provById[pid];
      if (p) tracePolys(gWarFronts, p.p);
    }
    gWarFronts.stroke({ color: 0xe63946, width: 2.2, alpha: 0.55, pixelLine: true });
  }

  function drawLakes() {
    gLakes.clear();
    for (const rings of lakes) {
      const flat = [];
      for (const [x, y] of rings[0]) flat.push(x, y);
      if (flat.length >= 6) gLakes.poly(flat, true);
    }
    gLakes.fill({ color: 0x163d5c, alpha: 0.48 });
  }

  function drawCoast() {
    gCoast.clear();
    // Soft coastal shelf halo + recessed dark coastline bevel + subtle inner shore highlight
    for (const c of countries) if (c.p) tracePolys(gCoast, c.p);
    gCoast.stroke({ color: 0x76c7e6, width: 4.8, alpha: 0.22, pixelLine: true });
    for (const c of countries) if (c.p) tracePolys(gCoast, c.p);
    gCoast.stroke({ color: 0x040e18, width: 2.4, alpha: 0.78, pixelLine: true });
    for (const c of countries) if (c.p) tracePolys(gCoast, c.p);
    gCoast.stroke({ color: 0x9ad4eb, width: 0.9, alpha: 0.42, pixelLine: true });
  }

  // Blended dark-slate urban micro-grid districts (built once)
  const urbanTexMatrix = new Matrix();
  function buildUrbanOnce() {
    urbanLayer.removeChildren().forEach((ch) => ch.destroy());
    for (const d of districts) {
      const c = countryById[d.c];
      if (!c) continue;
      const gFill = new Graphics();
      tracePolys(gFill, d.g);
      gFill.fill({ color: 0x1a2634, alpha: 0.34 });
      const gTex = new Graphics();
      tracePolys(gTex, d.g);
      gTex.fill({ texture: TX.urban, matrix: urbanTexMatrix, alpha: 0.42 });
      const gEdge = new Graphics();
      tracePolys(gEdge, d.g);
      gEdge.stroke({ color: 0x8fa8c2, width: 0.9, alpha: 0.26, pixelLine: true });
      urbanLayer.addChild(gFill, gTex, gEdge);
    }
  }

  drawFallbackLand();
  drawLakes();
  drawProvBorders();
  drawCountryBorders();
  drawCoast();
  drawPolitical();
  drawWarFronts();
  buildUrbanOnce();

    // Crisp vector icon texture cache (rendered once at 2x for 60fps mobile zoom)
  const ICONS = createMapIconTextures(Texture);

  // ---------- City Markers with Zoom-Tiered Infrastructure Icons ----------
  const cityMarkers = [];
  function rebuildCityMarkers() {
    cityLayer.removeChildren().forEach((ch) => ch.destroy({ children: true }));
    cityMarkers.length = 0;

    const engCitiesByProv = new Map();
    for (const ec of overlay.cities || []) {
      engCitiesByProv.set(ec.provinceId, ec);
    }

    for (const ec of overlay.cities || []) {
      const ctn = new Container();
      ctn.position.set(ec.x, ec.y);

      const dot = new Graphics();
      const isOccupied = Boolean(ec.isOccupied && !ec.isAnnexed);
      const st = stanceOf(ec.nationId);
      const dotCol = st === 'you' ? 0x5cc0ff : st === 'ally' ? 0x45d3c6 : st === 'enemy' ? 0xf0565e : 0xdce6f2;
      if (ec.isCapital) {
        // Crisp gold-trimmed dark military emblem pin (subtle shadow + dark diamond + gold rim + inner pip)
        dot.poly([0, -6.2, 6.2, 0, 0, 6.2, -6.2, 0], true).fill({ color: 0x050a12, alpha: 0.65 });
        dot.poly([0, -5.0, 5.0, 0, 0, 5.0, -5.0, 0], true)
          .fill({ color: 0x111c2b })
          .stroke({ color: 0xe3a83b, width: 1.35, pixelLine: true });
        dot.star(0, 0, 5, 2.5, 1.15).fill({ color: 0xffe08a });
      } else if (isOccupied) {
        dot.poly([0, -3.6, 3.6, 0, 0, 3.6, -3.6, 0], true)
          .fill({ color: 0x2b1d0b })
          .stroke({ color: 0xf59e0b, width: 1.2, pixelLine: true });
      } else {
        dot.circle(0, 0, 3.3).fill({ color: 0x09131f, alpha: 0.85 });
        dot.circle(0, 0, 2.2).fill({ color: dotCol }).stroke({ color: 0x0b1524, width: 0.8, pixelLine: true });
      }
      ctn.addChild(dot);

      // Mid-zoom mini airbase / port badge
      const midBadge = new Container();
      const abLvl = ec.buildings?.airbase || ec.airbaseLevel || 0;
      if (abLvl >= 1) {
        const abSp = new Sprite(ICONS.airbase);
        abSp.anchor.set(0.5);
        abSp.scale.set(0.32);
        abSp.tint = abLvl >= 2 ? 0xffd45a : 0xa5d8ff;
        abSp.position.set(8, -6);
        midBadge.addChild(abSp);
      }
      midBadge.visible = false;
      ctn.addChild(midBadge);

      // Close-zoom infrastructure icon row directly under city dot (no overlapping text)
      const infraRow = new Container();
      const infraIcons = [];
      if (abLvl >= 1) infraIcons.push({ tex: ICONS.airbase, tint: abLvl >= 2 ? 0xffd45a : 0x9cd3ff });
      if ((ec.buildings?.navalBase || 0) >= 1) infraIcons.push({ tex: ICONS.port, tint: 0x7cd8ff });
      if ((ec.buildings?.armsIndustry || 0) >= 1) infraIcons.push({ tex: ICONS.industry, tint: 0xd0e2f5 });
      if ((ec.buildings?.bunkers || 0) >= 1) infraIcons.push({ tex: ICONS.bunker, tint: 0xf5b971 });

      if (infraIcons.length) {
        const rowBg = new Graphics();
        const rw = infraIcons.length * 10 + 4;
        rowBg.roundRect(-rw / 2, 5, rw, 10, 4).fill({ color: 0x0a1422, alpha: 0.85 }).stroke({ color: 0x6ea6dc, width: 0.7, alpha: 0.5 });
        infraRow.addChild(rowBg);
        infraIcons.forEach((item, i) => {
          const sp = new Sprite(item.tex);
          sp.anchor.set(0.5);
          sp.scale.set(0.28);
          sp.tint = item.tint;
          sp.position.set(-rw / 2 + 7 + i * 10, 10);
          infraRow.addChild(sp);
        });
      }
      infraRow.visible = false;
      ctn.addChild(infraRow);

      cityLayer.addChild(ctn);
      cityMarkers.push({ g: ctn, c: ec, midBadge, infraRow });
    }
  }

  // ---------- Shared Allied Vision & 3-Tier Zoom-LOD Unit Stack System ----------
  const unitBadges = [];
  const warPulses = [];
  const stackCountStyle = new TextStyle({
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: 20, fontWeight: '800', fill: '#ffffff',
  });

  function isFriendlyOrAlly(nationId) {
    if (nationId === state.playerNationId) return true;
    const rel = engine.getRelation(state.playerNationId, nationId);
    return rel === 'coalition' || rel === 'right_of_way';
  }

  function buildVisionSources() {
    const pts = [];
    for (const u of overlay.units || []) {
      if (u.hp > 0 && isFriendlyOrAlly(u.ownerId)) {
        const p = provById[u.locationId] || zoneById[u.locationId];
        pts.push({ x: p ? p.x : u.x, y: p ? p.y : u.y });
      }
    }
    for (const c of overlay.cities || []) {
      if (isFriendlyOrAlly(c.nationId)) pts.push({ x: c.x, y: c.y });
    }
    return pts;
  }

  function rebuildUnitAndWarLayers() {
    unitLayer.removeChildren().forEach((ch) => ch.destroy({ children: true }));
    unitBadges.length = 0;
    warPulseLayer.removeChildren().forEach((ch) => ch.destroy());
    warPulses.length = 0;

    const visionPts = buildVisionSources();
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
        const friendly = isFriendlyOrAlly(grp.ownerId);
        const inCombat = list.length > 1 || grp.units.some((u) => u.status === 'combat');
        let inVision = friendly || inCombat || Boolean(grp.units.some((u) => u.reconRevealed));
        if (!inVision) {
          for (const vp of visionPts) {
            if (Math.hypot(vp.x - grp.x, vp.y - grp.y) <= 105) { inVision = true; break; }
          }
        }

        const accentCol = st === 'you' ? 0xffd76a : st === 'ally' ? 0x67e8f9 : st === 'enemy' ? 0xf04856 : 0x5c728a;
        const fillCol = st === 'you' ? 0x2563eb : st === 'ally' ? 0x0891b2 : st === 'enemy' ? 0x45121a : 0x182332;
        const rimOuter = st === 'you' ? 0xffffff : st === 'ally' ? 0x22d3ee : accentCol;
        const totalUnits = grp.units.reduce((s, u) => s + (u.stackSize || 1), 0);
        const totalHp = grp.units.reduce((s, u) => s + u.hp, 0);
        const totalMaxHp = grp.units.reduce((s, u) => s + (u.maxHp || 100), 0);
        const hpRatio = Math.max(0.08, Math.min(1, totalHp / Math.max(1, totalMaxHp)));
        const hpCol = hpRatio > 0.6 ? 0x38d39f : hpRatio > 0.3 ? 0xe8b84b : 0xf0525e;

        const primaryKey = unitIconKey(grp.units[0]);
        const uniqueKeys = [...new Set(grp.units.map(unitIconKey))];
        const isMoving = grp.units.some((u) => u.status === 'moving' || u.status === 'airlift' || (u.path && u.path.length > 0));

        const c = new Container();
        const ox = list.length > 1 ? (idx === 0 ? -10 : 10) : 0;
        const oy = -7;
        c.position.set(grp.x + ox, grp.y + oy);

        // Tier 1 (Far/Strategic): crisp diamond/shield pip with count (only yours/allies/at-war enemies; neutral 1-unit hidden!)
        const tierFar = new Container();
        const gFar = new Graphics();
        if (st === 'you' || st === 'ally') gFar.roundRect(-12, -10, 24, 20, 6.5).stroke({ color: rimOuter, width: 1.4, alpha: 0.9 });
        gFar.roundRect(-10, -8, 20, 16, 5).fill({ color: fillCol, alpha: 0.96 }).stroke({ color: accentCol, width: 2 });
        const tFar = new Text({ text: String(totalUnits), style: stackCountStyle });
        tFar.anchor.set(0.5);
        tFar.scale.set(0.46);
        tierFar.addChild(gFar, tFar);

        // Tier 2 (Mid/Regional): CoN-style Unit Stack Shield (vector silhouette + count + micro HP bar)
        const tierMid = new Container();
        const gMid = new Graphics();
        if (st === 'you' || st === 'ally') gMid.roundRect(-20, -13, 40, 26, 7.5).stroke({ color: rimOuter, width: 1.4, alpha: 0.9 });
        gMid.roundRect(-18, -11, 36, 22, 6).fill({ color: fillCol, alpha: 0.96 }).stroke({ color: accentCol, width: 2 });
        gMid.roundRect(-16, -11, 32, 3, 2).fill({ color: accentCol, alpha: 0.95 });
        // micro HP bar
        gMid.roundRect(-14, 7.5, 28, 2.6, 1.3).fill({ color: 0x060d17, alpha: 0.9 });
        gMid.roundRect(-14, 7.5, 28 * hpRatio, 2.6, 1.3).fill({ color: hpCol });
        const spMid = new Sprite(ICONS[primaryKey] || ICONS.infantry);
        spMid.anchor.set(0.5);
        spMid.scale.set(0.38);
        spMid.position.set(-6.5, -1);
        const tMid = new Text({ text: String(totalUnits), style: stackCountStyle });
        tMid.anchor.set(0.5);
        tMid.scale.set(0.48);
        tMid.position.set(8.5, -1);
        tierMid.addChild(gMid, spMid, tMid);

        // Tier 3 (Close/Tactical): Expanded Stack Card with primary + secondary type icons, HP bar, status pip
        const tierClose = new Container();
        const cardW = uniqueKeys.length > 1 ? 46 : 38;
        const gClose = new Graphics();
        if (st === 'you' || st === 'ally') gClose.roundRect(-cardW / 2 - 2, -15, cardW + 4, 30, 8.5).stroke({ color: rimOuter, width: 1.4, alpha: 0.9 });
        gClose.roundRect(-cardW / 2, -13, cardW, 26, 7).fill({ color: fillCol, alpha: 0.97 }).stroke({ color: accentCol, width: 2 });
        gClose.roundRect(-cardW / 2 + 2, -13, cardW - 4, 3.2, 2).fill({ color: accentCol });
        gClose.roundRect(-cardW / 2 + 4, 8.5, cardW - 8, 3, 1.5).fill({ color: 0x060d17, alpha: 0.9 });
        gClose.roundRect(-cardW / 2 + 4, 8.5, (cardW - 8) * hpRatio, 3, 1.5).fill({ color: hpCol });
        // Status pip (top-right)
        if (inCombat || isMoving) {
          gClose.circle(cardW / 2 - 4, -8, 2.8).fill({ color: inCombat ? 0xff4d5e : 0x38e2c4 });
        }
        const spClose = new Sprite(ICONS[primaryKey] || ICONS.infantry);
        spClose.anchor.set(0.5);
        spClose.scale.set(0.42);
        spClose.position.set(uniqueKeys.length > 1 ? -11 : -7, -1.5);
        tierClose.addChild(gClose, spClose);
        if (uniqueKeys.length > 1) {
          const spSec = new Sprite(ICONS[uniqueKeys[1]] || ICONS.armor);
          spSec.anchor.set(0.5);
          spSec.scale.set(0.28);
          spSec.alpha = 0.85;
          spSec.position.set(2, -1.5);
          tierClose.addChild(spSec);
        }
        const tClose = new Text({ text: String(totalUnits), style: stackCountStyle });
        tClose.anchor.set(0.5);
        tClose.scale.set(0.50);
        tClose.position.set(cardW / 2 - 9, -1.5);
        tierClose.addChild(tClose);

        // Fogged contact pip (for out-of-vision non-allied units at far/mid zoom)
        const tierFog = new Container();
        const gFog = new Graphics();
        gFog.circle(0, 0, 4.2).fill({ color: accentCol, alpha: 0.65 }).stroke({ color: 0x091320, width: 1 });
        tierFog.addChild(gFog);

        c.addChild(tierFar, tierMid, tierClose, tierFog);
        unitLayer.addChild(c);
        unitBadges.push({ c, grp, st, friendly, inVision, totalUnits, tierFar, tierMid, tierClose, tierFog });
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
      activeWarNations.add(w.aggressor || w.aggressorId);
      activeWarNations.add(w.defender || w.defenderId);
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

  // ---------- Animated Live Movement & Attack Paths (Your + Allied Units, NO floating ETA pills!) ----------
  let moveAnimPhase = 0;
  function drawMovePaths() {
    gMovePaths.clear();
    const s = cam.scale;
    const px = (w) => w / s;
    const dashLen = px(8), gapLen = px(5);

    for (const u of overlay.units || []) {
      if (u.hp <= 0) continue;
      if (!isFriendlyOrAlly(u.ownerId)) continue; // Shared Allied Vision: show yours + coalition allies

      const isYou = u.ownerId === state.playerNationId;
      const startNode = provById[u.locationId] || zoneById[u.locationId];
      const sx = startNode ? startNode.x : u.x;
      const sy = startNode ? startNode.y : u.y;
      if (sx === undefined || sy === undefined) continue;

      // Curved cyan arc for Level-2 Airlift
      if (u.status === 'airlift' && u.airlift) {
        const dest = Object.values(engine.state.cities).find((c) => c.id === u.airlift.toCityId) || provById[u.airlift.destinationProvinceId];
        if (!dest) continue;
        const mx = (sx + dest.x) / 2;
        const my = (sy + dest.y) / 2 - Math.min(80, Math.hypot(dest.x - sx, dest.y - sy) * 0.25);
        gMovePaths.moveTo(sx, sy).quadraticCurveTo(mx, my, dest.x, dest.y);
        gMovePaths.stroke({ color: 0x5eeeff, width: px(2.2), alpha: 0.9, cap: 'round' });
        gMovePaths.circle(dest.x, dest.y, px(3.5)).fill({ color: 0x5eeeff, alpha: 0.95 });
        continue;
      }

      if (!u.path || u.path.length === 0) continue;
      const pts = [[sx, sy]];
      let touchesSea = u.domain === 'naval' || u.embarked;
      for (const nid of u.path) {
        const node = provById[nid] || zoneById[nid];
        if (!node) continue;
        if (zoneById[nid]) touchesSea = true;
        pts.push([node.x, node.y]);
      }
      if (pts.length < 2) continue;

      const lastId = u.path[u.path.length - 1];
      const lastProv = engine.state.provinces[lastId];
      const isAttack = Boolean(lastProv && lastProv.ownerId !== u.ownerId && !isFriendlyOrAlly(lastProv.ownerId));

      const lineCol = isAttack ? 0xff4d5e : touchesSea ? 0x7cd8ff : isYou ? 0x2de2c4 : 0x38b6ff;
      if (touchesSea) {
        for (const seg of dashPts(pts, dashLen, gapLen)) tracePts(gMovePaths, seg);
      } else {
        tracePts(gMovePaths, pts);
      }
      gMovePaths.stroke({ color: 0x050e1a, width: px(4.2), alpha: 0.65, cap: 'round', join: 'round' });
      if (touchesSea) {
        for (const seg of dashPts(pts, dashLen, gapLen)) tracePts(gMovePaths, seg);
      } else {
        tracePts(gMovePaths, pts);
      }
      gMovePaths.stroke({ color: lineCol, width: px(2.2), alpha: 0.94, cap: 'round', join: 'round' });

      // Crisp arrowhead at destination
      const [x0, y0] = pts[pts.length - 2];
      const [x1, y1] = pts[pts.length - 1];
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const ah = px(7.5);
      gMovePaths
        .moveTo(x1, y1)
        .lineTo(x1 - Math.cos(ang - 0.5) * ah, y1 - Math.sin(ang - 0.5) * ah)
        .lineTo(x1 - Math.cos(ang + 0.5) * ah, y1 - Math.sin(ang + 0.5) * ah)
        .closePath()
        .fill({ color: lineCol, alpha: 0.98 });

      // Animated marching pulse dot along first segment
      const frac = (moveAnimPhase % 1);
      const pxDot = pts[0][0] + (pts[1][0] - pts[0][0]) * frac;
      const pyDot = pts[0][1] + (pts[1][1] - pts[0][1]) * frac;
      gMovePaths.circle(pxDot, pyDot, px(2.6)).fill({ color: 0xffffff, alpha: 0.95 });
    }
  }
  const seaStyles = [0, 1, 2, 3].map((tier) => new TextStyle({
    fontFamily: 'Georgia, "Times New Roman", serif',
    fontStyle: 'italic', fontSize: 30, fontWeight: tier === 0 ? '600' : '400',
    fill: tier === 0 ? '#a9cfe8' : '#8cb8d6',
    letterSpacing: tier === 0 ? 9 : tier === 1 ? 4.5 : 2.5,
    dropShadow: { color: '#04101c', alpha: 0.72, blur: 3, distance: 1.5, angle: Math.PI / 4 },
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

  function curvePts(pts, seedKey) {
    if (!pts || pts.length < 2) return pts || [];
    let h = 2166136261;
    const sk = String(seedKey || 'r');
    for (let i = 0; i < sk.length; i++) { h ^= sk.charCodeAt(i); h = Math.imul(h, 16777619); }
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      if (len < 6) {
        out.push([x1, y1]);
        continue;
      }
      const sign = (((h >>> (i % 16)) & 1) ? 1 : -1);
      const amp = Math.min(len * 0.14, 14) * (0.55 + (((h >>> ((i * 3) % 20)) & 7) / 14));
      const nx = -dy / len, ny = dx / len;
      const cx = (x0 + x1) * 0.5 + nx * amp * sign;
      const cy = (y0 + y1) * 0.5 + ny * amp * sign;
      const steps = len > 40 ? 6 : 4;
      for (let t = 1; t <= steps; t++) {
        const u = t / steps, inv = 1 - u;
        out.push([
          inv * inv * x0 + 2 * inv * u * cx + u * u * x1,
          inv * inv * y0 + 2 * inv * u * cy + u * u * y1,
        ]);
      }
    }
    return out;
  }

  const roads = (routeData.roads || []).map((r) => ({ ...r, pts: curvePts(cleanPts(r.pts), r.a + '|' + r.b) }));
  const lanes = (routeData.lanes || []).map((l, idx) => ({ ...l, pts: curvePts(cleanPts(l.pts), 'lane_' + idx) }));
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

    // Delicate curved ice-blue sea lanes (subtle at far zoom, crisp at mid/close)
    const dashScale = Math.max(0.85, Math.min(1.4, Math.sqrt(z)));
    const seaBaseAlpha = s < 1.0 ? 0.13 : Math.min(0.28, 0.15 + (s - 1.0) * 0.06);
    for (const L of lanes) {
      const trunk = L.k === 'trunk' || L.k === 'canal';
      const fade = trunk ? 1 : Math.max(0, Math.min(1, (s - 1.15) / 0.85));
      if (fade <= 0.02) continue;
      const dash = px((trunk ? 8 : 5) * dashScale), gap = px((trunk ? 6.5 : 5) * dashScale);
      for (const seg of dashPts(L.pts, dash, gap)) tracePts(gLanes, seg);
      gLanes.stroke({
        color: L.k === 'canal' ? 0xb4e3f8 : 0x9dd4ee,
        width: px(trunk ? 1.1 : 0.8), alpha: (trunk ? seaBaseAlpha : seaBaseAlpha * 0.72) * fade, cap: 'round', join: 'round', miterLimit: 2,
      });
    }

    const portFade = Math.max(0, Math.min(1, (s - 1.1) / 0.9));
    for (const p of ports) {
      if (!p.hub && s < 2.2) continue;
      const a = (p.hub ? 0.55 : 0.42) * portFade;
      if (a <= 0.02) continue;
      gLanePorts.moveTo(p.x, p.y).lineTo(p.ax, p.ay);
      gLanePorts.stroke({ color: 0x9dd4ee, width: px(0.75), alpha: a * 0.65 });
      const r = px(p.hub ? 2.4 : 1.8);
      gLanePorts.circle(p.ax, p.ay, r * 0.55).fill({ color: 0x9dd4ee, alpha: a });
    }

    // Zoom-dependent subtle curved asphalt roads (no harsh bright triangles!)
    const secFade = Math.max(0, Math.min(1, (s - 1.15) / 1.1));
    const priAlpha = s < 1.0 ? 0.11 : Math.min(0.48, 0.18 + (s - 1.0) * 0.16);
    const casingAlpha = s < 1.0 ? 0.08 : Math.min(0.38, 0.16 + (s - 1.0) * 0.12);
    const isHwy = (r) => state.highways.has(r.a) || state.highways.has(r.b);
    const priW = Math.max(0.7, Math.min(1.55, 0.75 + s * 0.22));
    const secW = Math.max(0.55, Math.min(1.1, 0.55 + s * 0.14));

    for (const r of roads) {
      if (isHwy(r)) continue;
      if (r.k === 'secondary' && secFade <= 0.02) continue;
      tracePts(gRoadCasing, r.pts);
    }
    gRoadCasing.stroke({ color: 0x111820, width: px(priW + 1.15), alpha: casingAlpha, cap: 'round', join: 'round', miterLimit: 2 });

    for (const r of roads) {
      if (isHwy(r) || r.k !== 'secondary' || secFade <= 0.02) continue;
      tracePts(gRoadSecondary, r.pts);
    }
    gRoadSecondary.stroke({ color: 0x707d87, width: px(secW), alpha: 0.30 * secFade, cap: 'round', join: 'round', miterLimit: 2 });

    for (const r of roads) {
      if (isHwy(r) || r.k !== 'primary') continue;
      tracePts(gRoadPrimary, r.pts);
    }
    gRoadPrimary.stroke({ color: 0x8f8a7c, width: px(priW), alpha: priAlpha, cap: 'round', join: 'round', miterLimit: 2 });

    // Built Military Highways: crisp silver-amber upgraded tactical highway with dashed centerline
    const hw = Math.max(1.8, Math.min(3.2, 1.7 + s * 0.35));
    for (const r of roads) if (isHwy(r)) tracePts(gHwyCasing, r.pts);
    gHwyCasing.stroke({ color: 0x1a1408, width: px(hw + 1.9), alpha: 0.88, cap: 'round', join: 'round', miterLimit: 2 });
    for (const r of roads) if (isHwy(r)) tracePts(gHwyCore, r.pts);
    gHwyCore.stroke({ color: 0xe3a83b, width: px(hw), alpha: 0.96, cap: 'round', join: 'round', miterLimit: 2 });
    for (const r of roads) {
      if (!isHwy(r)) continue;
      for (const seg of dashPts(r.pts, px(6), px(5))) tracePts(gHwyCenter, seg);
    }
    gHwyCenter.stroke({ color: 0xfff2c6, width: px(Math.max(0.7, hw * 0.28)), alpha: 0.92, cap: 'round', join: 'round', miterLimit: 2 });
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

  // Animated glowing missile arcs (drawn only while strikes are in flight; ~3 in-game hours)
  let missilePhase = 0;
  function drawMissileArcs() {
    const arcs = overlay?.missileArcs || [];
    gMissiles.clear();
    if (!arcs.length) return;
    missilePhase = (missilePhase + 0.012) % 1;
    const s = cam.scale;
    for (const a of arcs) {
      let dx = a.toX - a.fromX;
      if (dx > MAP_W / 2) dx -= MAP_W;
      if (dx < -MAP_W / 2) dx += MAP_W;
      const x0 = a.fromX, y0 = a.fromY, x1 = a.fromX + dx, y1 = a.toY;
      const dist = Math.hypot(dx, y1 - y0);
      const lift = Math.min(260, dist * 0.28);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - lift;
      const pt = (t) => ({ x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, y: (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1 });
      const N = 36;
      const col = a.intercepted ? 0xff9f43 : 0xfff1a8;
      const pxw = (w) => Math.max(w / s, w * 0.55);
      for (const [w, al, c] of [[11, 0.22, 0xff5a1f], [6.5, 0.5, 0xff8a2a], [3, 0.95, a.intercepted ? 0xffb35c : 0xffd25a], [1.4, 1, 0xfffbe6]]) {
        const p0 = pt(0);
        gMissiles.moveTo(p0.x, p0.y);
        for (let i = 1; i <= N; i++) { const p = pt(i / N); gMissiles.lineTo(p.x, p.y); }
        gMissiles.stroke({ color: c, width: pxw(w), alpha: al, cap: 'round', join: 'round' });
      }
      const head = pt(missilePhase);
      gMissiles.circle(head.x, head.y, Math.max(7 / s, 4)).fill({ color: 0xffb347, alpha: 0.35 });
      gMissiles.circle(head.x, head.y, Math.max(3 / s, 1.8)).fill({ color: 0xffffff, alpha: 1 });
      const k = 0.5 + 0.5 * Math.sin(missilePhase * Math.PI * 2);
      gMissiles.circle(x1, y1, (6 + k * 8) / s).stroke({ color: a.intercepted ? 0xffb347 : 0xff4d5e, width: 2 / s, alpha: 0.9 });
    }
  }

  function updateScaledElements() {
    const s = cam.scale;
    const fit = fitScale();
    const z = s / fit;
    const isMobile = app.screen.width < 720;

    // Aspect-ratio-independent world scale tiers (works identically on portrait iPhone & widescreen Desktop!)
    // Tier 1 (Far/Strategic): s < 1.15 | Tier 2 (Mid/Regional): 1.15 <= s < 2.6 | Tier 3 (Close/Tactical): s >= 2.6
    const isFar = s < 1.15;
    const isMid = s >= 1.15 && s < 2.6;
    const isClose = s >= 2.6;

    // Whisper-thin province borders faded near-invisible at world zoom, rising gently on close zoom
    gProvBorders.alpha = s < 1.0 ? 0.06 : Math.min(0.38, 0.08 + (s - 1.0) * 0.14);

    // City markers: ultra-clean far zoom (hide minor cities & tiny island capitals), full detail up close
    const cityScale = (1 / s) * Math.max(0.6, Math.min(1.2, (isMobile ? 0.68 : 0.74) + s * 0.1));
    for (const m of cityMarkers) {
      m.g.scale.set(cityScale);
      const isMajorCap = m.c.isCapital && (MAJOR_VISIBLE_CAPITALS.has(m.c.nationId) || m.c.nationId === state.playerNationId || stanceOf(m.c.nationId) === 'enemy');
      if (s < 0.85) m.g.visible = isMajorCap;
      else if (s < 1.15) m.g.visible = m.c.isCapital || (m.c.nationId === state.playerNationId && s >= 0.95);
      else m.g.visible = true;
      m.midBadge.visible = isMid && (m.c.isCapital || m.c.nationId === state.playerNationId);
      m.infraRow.visible = isClose;
    }
    cityLayer.visible = state.layers.cities;
    urbanLayer.visible = state.layers.cities && s >= 0.9;
    urbanLayer.alpha = Math.min(1, Math.max(0.25, (s - 0.75) * 0.8));

    // 3-Tier Zoom-LOD Unit Stack System
    const unitScale = (1 / s) * Math.max(0.75, Math.min(1.05, (isMobile ? 0.80 : 0.78) + s * 0.04));
    for (const b of unitBadges) {
      b.c.scale.set(unitScale);
      const isNeutralMinor = b.st === 'neutral' && b.totalUnits <= 1;

      if (isFar) {
        // Tier 1: Strategic / Far Zoom — completely uncluttered! Hide neutral minor stacks!
        if (b.st === 'neutral') {
          b.c.visible = false;
        } else if (b.friendly || b.inVision) {
          b.c.visible = true;
          b.tierFar.visible = true;
          b.tierMid.visible = false;
          b.tierClose.visible = false;
          b.tierFog.visible = false;
          b.c.alpha = 1;
        } else {
          b.c.visible = true;
          b.tierFar.visible = false;
          b.tierMid.visible = false;
          b.tierClose.visible = false;
          b.tierFog.visible = true;
          b.c.alpha = 0.82;
        }
      } else if (isMid) {
        // Tier 2: Regional / Mid Zoom — CoN-style Unit Stack Shields
        if (isNeutralMinor && !b.inVision) {
          b.c.visible = false;
        } else if (b.friendly || b.inVision) {
          b.c.visible = true;
          b.tierFar.visible = false;
          b.tierMid.visible = true;
          b.tierClose.visible = false;
          b.tierFog.visible = false;
          b.c.alpha = b.st === 'neutral' ? 0.72 : 1;
        } else {
          b.c.visible = true;
          b.tierFar.visible = false;
          b.tierMid.visible = false;
          b.tierClose.visible = false;
          b.tierFog.visible = true;
          b.c.alpha = 0.78;
        }
      } else {
        // Tier 3: Tactical / Close Zoom — Expanded Stacked Unit Cards
        b.c.visible = true;
        b.tierFar.visible = false;
        b.tierMid.visible = false;
        b.tierClose.visible = b.friendly || b.inVision;
        b.tierFog.visible = !(b.friendly || b.inVision);
        b.c.alpha = b.st === 'neutral' ? 0.82 : 1;
      }
    }

    drawRoutes();
    drawMovePaths();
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
      const uObj = sel.urban || sel.city || sel.obj;
      const name = sel.level === 'city' ? (uObj?.n || uObj?.name || sel.obj?.n || '') : (sel.obj?.n || '');
      selDetailLabel.text = sel.level === 'city' ? '◆ ' + name : name;
      let dpx = 14;
      selDetailLabel.scale.set(dpx / (26 * s));
      if (selDetailLabel.width * s > maxW) {
        dpx *= maxW / (selDetailLabel.width * s);
        selDetailLabel.scale.set(dpx / (26 * s));
      }
      const lx = sel.level === 'city' ? (uObj?.x ?? sel.obj?.x ?? 0) : (sel.obj?.x ?? 0);
      const ly = sel.level === 'city' ? (uObj?.y ?? sel.obj?.y ?? 0) : (sel.obj?.y ?? 0);
      selDetailLabel.position.set(lx, ly + 14 / s);
      clampLabelToScreen(selDetailLabel);
      selDetailLabel.visible = true;
    }
  }

  function resetView() {
    const w = app.screen.width, h = app.screen.height;
    const fit = fitScale();
    if (h > w * 1.15) {
      // Portrait iPhone: fill full screen edge-to-edge on player's homeland theater (zero letterboxing!)
      const fillH = (h / MAP_H) * 1.24;
      cam.scale = Math.max(fit * 2.8, fillH);
      minScale = fit * 0.95;
      const cap = Object.values(engine.state.cities).find((c) => c.nationId === state.playerNationId && c.isCapital);
      const focusX = cap ? cap.x - 36 : (180 - 92) * meta.scale;
      const focusY = cap ? cap.y + 8 : (meta.latTop - 38) * meta.scale;
      cam.x = focusX - w / cam.scale / 2;
      cam.y = focusY - h / cam.scale / 2;
    } else {
      cam.scale = Math.max(fit * 1.08, h / MAP_H);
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

  function focusWorld(wx, wy, targetWorldScale = 1.6, exact = false) {
    const w = app.screen.width, h = app.screen.height;
    const targetScale = exact ? targetWorldScale : Math.max(cam.scale, targetWorldScale);
    cam.scale = Math.max(minScale, Math.min(maxScale, targetScale));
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
  const resDropdown = $('resDropdown');
  const fabStack = $('fabStack');

  let toastTimer = null;
  function showToast(msg, isErr = false) {
    toastEl.textContent = msg;
    toastEl.classList.toggle('err', Boolean(isErr));
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
  }

  function setOrderMode(mode) {
    state.orderMode = mode;
    if (mode) {
      const verb = mode.kind === 'attack' ? 'Tap enemy target for Combat Preview: ' : mode.kind === 'airlift' ? 'Tap owned/allied L2 Airbase city: ' : mode.kind === 'missile' ? 'Tap enemy province to preview strike: ' : 'Tap destination province: ';
      orderBannerText.textContent = verb + mode.unitName;
      orderBanner.classList.remove('hidden');
      closeSheet();
    } else {
      orderBanner.classList.add('hidden');
    }
  }

  $('orderCancelBtn').addEventListener('click', () => setOrderMode(null));

  function syncFabs() {
    $('fabViewBtn').classList.toggle('active', state.view !== 'political');
    const tag = $('fabViewTag');
    if (tag) tag.textContent = state.view === 'tactical' ? 'TAC' : state.view === 'terrain' ? 'TER' : 'POL';
    const leg = $('terrainLegend');
    if (leg) leg.classList.toggle('hidden', state.view !== 'terrain');
    $('fabRoutesBtn').classList.toggle('active', state.layers.routes);
    fabStack.classList.toggle('shifted', !sheetEl.classList.contains('collapsed'));
    const mb = $('menuBtn');
    if (mb) mb.classList.toggle('active', state.activeTab === 'map');
  }

  function openSheet(tab) {
    state.activeTab = tab;
    if (tab === 'un') state.unreadNews = 0;
    resDropdown.classList.add('hidden');
    sheetEl.classList.remove('collapsed');
    document.querySelectorAll('#bottomNav .nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    syncFabs();
    renderActiveSheet();
    renderHUD();
    setTimeout(() => updateSelectionLabels(), 40);
  }

  function closeSheet() {
    state.activeTab = null;
    state.combatPreview = null;
    sheetEl.classList.add('collapsed');
    document.querySelectorAll('#bottomNav .nav-btn').forEach((b) => b.classList.remove('active'));
    syncFabs();
    setTimeout(() => updateSelectionLabels(), 40);
  }

  $('sheetCloseBtn').addEventListener('click', closeSheet);
  $('sheetHandle').addEventListener('click', closeSheet);
  sheetBackBtn.addEventListener('click', () => {
    if (!state.selected) return;
    if (state.selected.level === 'stack') {
      const pObj = provById[state.selected.locationId];
      if (pObj) {
        const ownerId = overlay.provinceOwners[pObj.id] || pObj.c;
        showSelection({ level: 'province', country: countryById[ownerId] || countryById[pObj.c], obj: pObj });
      } else {
        closeSheet();
      }
    } else if (state.selected.level === 'province' || state.selected.level === 'city') {
      showSelection({ level: 'country', country: state.selected.country });
    }
  });

  document.querySelectorAll('#bottomNav .nav-btn').forEach((b) => {
    b.addEventListener('click', () => {
      const t = b.dataset.tab;
      if (state.activeTab === t && !sheetEl.classList.contains('collapsed')) closeSheet();
      else openSheet(t);
    });
  });

  $('nationBtn').addEventListener('click', () => openSheet('map'));
  $('menuBtn')?.addEventListener('click', () => {
    if (state.activeTab === 'map' && !sheetEl.classList.contains('collapsed')) closeSheet();
    else openSheet('map');
  });
  $('warAlertBtn').addEventListener('click', () => {
    state.diploSubTab = 'warroom';
    openSheet('diplo');
  });
  $('playPauseBtn').addEventListener('click', () => {
    engine.clock.paused = !engine.clock.paused;
    renderHUD();
  });
  $('stepBtn').addEventListener('click', () => {
    engine.stepGameHours(6);
    refreshAll(); saveGame();
  });

  $('resStrip').addEventListener('click', () => {
    if (resDropdown.classList.contains('hidden')) {
      renderResourceDropdown({ engine, state, el: resDropdown, openSheet });
      resDropdown.classList.remove('hidden');
    } else {
      resDropdown.classList.add('hidden');
    }
  });

  $('fabViewBtn').addEventListener('click', () => {
    const next = state.view === 'political' ? 'tactical' : state.view === 'tactical' ? 'terrain' : 'political';
    setView(next);
    syncFabs();
    showToast(next === 'tactical' ? 'Tactical stance overlay' : next === 'terrain' ? 'Terrain planning overlay' : 'Political atlas view');
  });
  $('fabRoutesBtn').addEventListener('click', () => {
    state.layers.routes = !state.layers.routes;
    syncFabs();
    drawRoutes(true);
    showToast(state.layers.routes ? 'Roads & sea lanes shown' : 'Routes hidden');
  });
  $('fabCenterBtn').addEventListener('click', () => {
    const cap = Object.values(engine.state.cities).find((c) => c.nationId === state.playerNationId && c.isCapital);
    if (cap) focusWorld(cap.x, cap.y, 3.2);
    else resetView();
  });

  function renderHUD() {
    const view = engine.getNationView(state.playerNationId);
    const econ = view?.economy;
    const clk = engine.clock.getSnapshot();
    const roster = LEADER_ROSTER[state.playerNationId];

    $('hudNationCode').textContent = state.playerNationId;
    $('hudNationSub').textContent = roster ? roster.leader : (view?.nation?.name || state.playerNationId);
    const dot = $('hudNationDot');
    if (dot) dot.style.background = view?.nation?.color || '#3b9eff';

    $('clockDisplay').textContent = 'D' + clk.day + ' · ' + String(clk.hour).padStart(2, '0') + ':00';
    const ppBtn = $('playPauseBtn');
    ppBtn.innerHTML = engine.clock.paused ? SVG.play : SVG.pause;
    ppBtn.classList.toggle('paused', engine.clock.paused);
    const pb = $('pauseBadge');
    if (pb) {
      pb.textContent = engine.clock.paused ? 'PAUSED' : '4X LIVE';
      pb.classList.toggle('live', !engine.clock.paused);
    }

    const warCount = (overlay.activeWars || []).length;
    $('hudWarCount').textContent = String(warCount);
    $('warAlertBtn').classList.toggle('pulsing', warCount > 0);

    const badge = $('unBadge');
    if (badge) {
      badge.textContent = state.unreadNews > 9 ? '9+' : String(state.unreadNews);
      badge.classList.toggle('hidden', state.unreadNews <= 0);
    }

    const resEl = $('resStrip');
    if (econ && resEl) {
      const hourly = econ.lastHourlyNet || {};
      resEl.innerHTML = RES_META.map((r) => {
        const val = econ.resources?.[r.key] || 0;
        const pos = (hourly[r.key] || 0) >= 0;
        return '<div class="res-chip">' + SVG[r.key] + '<span>' + fmtNum(val) + '</span><span class="res-dot ' + (pos ? 'pos' : 'neg') + '"></span></div>';
      }).join('');
    }
  }

  function bindOpenStackClicks() {
    sheetBody.querySelectorAll('[data-open-stack]').forEach((el) => {
      el.addEventListener('click', () => {
        const [locId, ownerId] = el.dataset.openStack.split('|');
        if (el.dataset.unitId) state.selectedUnitId = el.dataset.unitId;
        state.combatPreview = null;
        showSelection({ level: 'stack', locationId: locId, ownerId });
      });
    });
  }

  function resetMatch() {
    localStorage.removeItem(SAVE_KEY);
    engine = createEngine(mapBundle, { playerNationId: 'USA', seed: 2026, clock: { paused: true } });
    applyLaunchCouncilStartup(engine);
    state.playerNationId = 'USA';
    state.selected = null;
    state.combatPreview = null;
    state.confirmResetOpen = false;
    state.unreadNews = 3;
    bindEngineEvents();
    saveGame();
    refreshAll();
    resetView();
    closeSheet();
    showToast('Match restarted — Day 1 · 00:00 (Paused)');
  }

  function makeSheetCtx() {
    return {
      engine, state, overlay, countryById, provById, stanceOf,
      leaderRoster: LEADER_ROSTER,
      sheetTitle, sheetSub, sheetBackBtn, sheetBody,
      showToast, setOrderMode, refreshAll, saveGame, renderActiveSheet,
      openSheet, closeSheet, showSelection, focusWorld, resetView, setView,
      syncFabs, drawRoutes, updateScaledElements, bindOpenStackClicks, resetMatch,
    };
  }

  function renderActiveSheet() {
    if (!state.activeTab) return;
    const ctx = makeSheetCtx();
    if (state.activeTab === 'inspector') renderInspectorSheet(ctx);
    else if (state.activeTab === 'cities') renderCitiesSheet(ctx);
    else if (state.activeTab === 'forces') renderForcesSheet(ctx);
    else if (state.activeTab === 'research') renderResearchSheet(ctx);
    else if (state.activeTab === 'diplo' || state.activeTab === 'coalition') renderDiploSheet(ctx);
    else if (state.activeTab === 'market') renderMarketSheet(ctx);
    else if (state.activeTab === 'un') renderCommsSheet(ctx);
    else if (state.activeTab === 'warroom') renderWarRoomSheet(ctx);
    else if (state.activeTab === 'map') renderMapSettingsSheet(ctx);
  }

  function showSelection(sel) {
    state.selected = sel;
    drawSelection();
    updateSelectionLabels();
    updateSeaLabels(cam.scale / fitScale());
    if (sel) openSheet('inspector');
    else if (state.activeTab === 'inspector') closeSheet();
  }

  // Generous >=44px screen-space hit test for tapping a unit stack directly on the map
  function pickUnitBadge(sx, sy) {
    let best = null, bestD = 26;
    for (const b of unitBadges) {
      if (!b.c.visible) continue;
      const bx = (b.c.position.x - cam.x) * cam.scale;
      const by = (b.c.position.y - cam.y) * cam.scale;
      const d = Math.hypot(bx - sx, by - sy);
      if (d <= bestD) { bestD = d; best = b; }
    }
    return best;
  }

  function handleTap(sx, sy) {
    resDropdown.classList.add('hidden');
    const wx = cam.x + sx / cam.scale;
    const wy = cam.y + sy / cam.scale;
    const hit = pick(wx, wy);

    if (state.orderMode) {
      const ord = state.orderMode;
      if (!hit) { setOrderMode(null); return; }
      if (ord.kind === 'attack') {
        const targetId = hit.obj.id;
        const preview = engine.getCombatPreview(state.playerNationId, [ord.unitId], targetId);
        setOrderMode(null);
        if (!preview.ok) {
          showToast(preview.error || 'Cannot preview attack', true);
          return;
        }
        const u = engine.state.units[ord.unitId];
        state.selectedUnitId = ord.unitId;
        state.combatPreview = preview;
        showSelection({ level: 'stack', locationId: u ? u.locationId : targetId, ownerId: state.playerNationId });
        return;
      }
      if (ord.kind === 'missile') {
        const targetId = hit.obj.id;
        const preview = engine.getMissilePreview(state.playerNationId, ord.unitId, targetId);
        setOrderMode(null);
        if (!preview.ok) { showToast(preview.error || 'Cannot preview strike', true); return; }
        const u = engine.state.units[ord.unitId];
        state.selectedUnitId = ord.unitId;
        state.missilePreview = { ...preview, launcherId: ord.unitId };
        showSelection({ level: 'stack', locationId: u ? u.locationId : targetId, ownerId: state.playerNationId });
        return;
      }
      if (ord.kind === 'move') {
        const targetId = hit.obj.id;
        const res = engine.moveUnit(ord.unitId, targetId);
        showToast(res.ok ? ord.unitName + ' moving to ' + (hit.obj.n || targetId) : (res.error || 'Cannot move there'), !res.ok);
      } else if (ord.kind === 'airlift') {
        const destCity = Object.values(engine.state.cities).find((c) => c.provinceId === hit.obj.id);
        if (!destCity) {
          showToast('Tap a province with an owned/allied Airbase city', true);
          return;
        }
        const res = engine.airTransportUnit(ord.unitId, destCity.id);
        showToast(res.ok ? 'Airlifting ' + ord.unitName + ' to ' + destCity.name : (res.error || 'Airlift failed'), !res.ok);
      }
      setOrderMode(null);
      refreshAll(); saveGame();
      return;
    }

    // Check direct Unit Stack tap first!
    const badgeHit = pickUnitBadge(sx, sy);
    if (badgeHit) {
      state.selectedUnitId = badgeHit.grp.units[0]?.id || null;
      state.combatPreview = null;
      showSelection({ level: 'stack', locationId: badgeHit.grp.locationId, ownerId: badgeHit.grp.ownerId });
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
    syncFabs();
  }

  function refreshAll() {
    overlay = engine.getMapOverlayState();
    state.highways = new Set(overlay.highways || []);
    drawPolitical();
    drawWarFronts();
    rebuildCityMarkers();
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
  let pathTick = 0;
  app.ticker.add((ticker) => {
    pulseT += ticker.deltaMS * 0.004;
    moveAnimPhase += ticker.deltaMS * 0.00045;
    pathTick += ticker.deltaMS;
    if (pathTick >= 60) {
      pathTick = 0;
      drawMovePaths();
    }
    drawMissileArcs();
    gWarFronts.alpha = 0.55 + 0.35 * ((Math.sin(pulseT * 1.1) + 1) * 0.5);
    if (!warPulses.length) return;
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

  state.highways = new Set(overlay.highways || []);
  rebuildCityMarkers();
  rebuildUnitAndWarLayers();
  resetView();
  syncFabs();
  renderHUD();

  const loading = $('loading');
  if (loading) {
    loading.classList.add('done');
    setTimeout(() => loading.remove(), 350);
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

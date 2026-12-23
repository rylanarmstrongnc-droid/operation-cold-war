// Operation Cold War — Clean Game-Like Bottom Sheets, Unit Stack Tray, Combat Preview, War Room & Comms Center

import { SVG, UI_SVG, unitArtHtml, categorySvg } from './ui_icons.js';

export const RES_META = [
  { key: 'money', label: 'Treasury', abbr: 'Cash' },
  { key: 'manpower', label: 'Manpower', abbr: 'MP' },
  { key: 'supplies', label: 'Supplies', abbr: 'Sup' },
  { key: 'components', label: 'Components', abbr: 'Cmp' },
  { key: 'fuel', label: 'Fuel', abbr: 'Fuel' },
  { key: 'electronics', label: 'Electronics', abbr: 'Elec' },
  { key: 'rareMaterials', label: 'Rare Materials', abbr: 'Rare' },
];

export const CAT_LABELS = {
  infantry: 'Infantry',
  armor: 'Armor',
  support: 'Support',
  air: 'Air',
  naval: 'Naval',
  missiles: 'Missiles',
};

export function fmtNum(v) {
  const n = Number(v || 0);
  const abs = Math.abs(n);
  if (abs >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (abs >= 1e4) return (n / 1e3).toFixed(0) + 'k';
  if (abs >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n));
}

export function plural(n, singular, pluralForm) {
  const c = Number(n) || 0;
  return c + ' ' + (Math.abs(c) === 1 ? singular : (pluralForm || singular + 's'));
}

const BUILDING_LABELS = {
  airbase: 'Airbase', armyBase: 'Army Base', navalBase: 'Naval Base', armsIndustry: 'Arms Industry',
  recruitingOffice: 'Recruiting Office', bunkers: 'Bunkers', bunker: 'Bunker', secretWeaponsLab: 'Secret Weapons Lab',
  militaryHighway: 'Military Highway', port: 'Port', radarStation: 'Radar Station',
};
export function formatBuildingName(id) {
  if (id == null || id === '') return 'Building';
  const key = String(id);
  if (BUILDING_LABELS[key]) return BUILDING_LABELS[key];
  const words = key.replace(/[_-]+/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim().split(/\s+/);
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || 'Building';
}

const SHORT_NATIONS = {
  USA: 'USA', GBR: 'UK', RUS: 'Russia', CHN: 'China', KOR: 'South Korea', PRK: 'North Korea', ARE: 'UAE',
  COD: 'DR Congo', CAF: 'CAR', BIH: 'Bosnia',
};
export function shortNation(id, name) {
  if (SHORT_NATIONS[id]) return SHORT_NATIONS[id];
  const n = name || id || '';
  return n.length > 16 ? (id || n) : n;
}

function cardTitleOf(m, fallback) {
  if (m && m.cardTitle) return m.cardTitle;
  return (m && m.displayName) || fallback || '';
}
function terrainLabel(t) {
  const k = t || 'plains';
  return k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, ' ');
}

function hpPill(u) {
  return 'Lv.' + (u.level || 1) + ' · ' + Math.round(u.hp) + ' HP';
}

export function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function fmtEta(gameHours) {
  const h = Math.max(0, Math.ceil(Number(gameHours || 0)));
  const realMin = Math.max(1, Math.round((h / 4) * 60)); // 4x speed: 4 game hrs = 1 real hr
  const gameStr = h >= 24 ? Math.floor(h / 24) + 'd ' + (h % 24) + 'h' : h + 'h';
  const realStr = realMin >= 60 ? (realMin / 60).toFixed(1) + 'h real' : realMin + 'm real';
  return gameStr + ' (' + realStr + ')';
}

export function fmtCost(cost) {
  if (!cost) return '';
  return Object.entries(cost)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => {
      const m = RES_META.find((r) => r.key === k);
      return (m ? m.abbr : k) + ' ' + fmtNum(v);
    })
    .join(' · ');
}

function hpClass(hp, maxHp) {
  const pct = maxHp > 0 ? (hp / maxHp) * 100 : 100;
  return pct > 60 ? '' : pct > 30 ? 'mid' : 'low';
}

function verdictClass(v) {
  if (v === 'Decisive Victory') return 'decisive';
  if (v === 'Favorable') return 'favorable';
  if (v === 'Disadvantaged') return 'disadvantaged';
  return 'risky';
}

export function metaOf(engine, u, iso3) {
  try { return engine.getUnitDisplayMeta(u, iso3 || (u && u.ownerId) || 'USA'); } catch (_) { return null; }
}
export function artFor(engine, u, iso3) {
  const m = metaOf(engine, u, iso3);
  const type = u && typeof u === 'object' ? u.type : u;
  return unitArtHtml(type, m?.displayName || type, (u && u.category) || 'infantry', m?.portrait || null);
}
function doctrinePill(engine, iso3) {
  const d = engine.getDoctrine ? engine.getDoctrine(iso3) : null;
  if (!d) return '';
  return '<div class="doctrine-pill doc-' + d.id + '"><span class="doc-name">' + escHtml(d.name) + '</span><span class="doc-perks">' + escHtml(d.perks) + '</span></div>';
}

function unitEtaHours(engine, unit) {
  if (unit.status === 'airlift' && unit.airlift) return unit.airlift.hoursRemaining || 1;
  if (!unit.path || unit.path.length === 0) return 0;
  const graph = engine.movementGraph;
  if (!graph) return unit.path.length * 2;
  let total = 0;
  let prevId = unit.locationId;
  for (const nextId of unit.path) {
    const a = graph.nodes[prevId];
    const b = graph.nodes[nextId];
    const dist = a && b ? Math.max(15, Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0))) : 25;
    const spd = Math.max(4, unit.speed || 20);
    total += dist / spd;
    prevId = nextId;
  }
  return Math.max(1, Math.ceil(total));
}

// =========================================================================
// MOBILE UI PHASE 1 HELPERS — status, costs, prefs, jump-to-location
// =========================================================================
function unitStatusKey(u) {
  const st = String(u.status || 'idle').toLowerCase();
  if (st === 'combat' || st === 'fighting' || st === 'engaged') return 'combat';
  if (st === 'airlift') return 'airlift';
  if (st === 'moving' || (u.path && u.path.length)) return 'moving';
  return 'idle';
}
function unitStatusLabel(k) {
  return k === 'combat' ? 'Fighting' : k === 'moving' ? 'Moving' : k === 'airlift' ? 'Airlift' : 'Idle';
}
function statusPillHtml(u) {
  const k = unitStatusKey(u);
  return '<span class="status-pill status-' + k + '">' + unitStatusLabel(k) + '</span>';
}
function costPillsHtml(cost, econ) {
  if (!cost) return '';
  return Object.entries(cost).filter(([, v]) => v > 0).map(([k, v]) => {
    const m = RES_META.find((r) => r.key === k);
    const have = econ && econ.resources ? (econ.resources[k] || 0) : Infinity;
    return '<span class="cost-pill' + (have < v ? ' short' : '') + '">' + (SVG[k] || '') + fmtNum(v) + ' ' + (m ? m.abbr : k) + '</span>';
  }).join('');
}
function unitLocXY(engine, provById, u) {
  const p = provById && provById[u.locationId];
  if (p && p.x !== undefined) return { x: p.x, y: p.y };
  const n = engine.movementGraph && engine.movementGraph.nodes ? engine.movementGraph.nodes[u.locationId] : null;
  if (n && n.x !== undefined) return { x: n.x, y: n.y };
  if (u.x !== undefined && u.y !== undefined) return { x: u.x, y: u.y };
  return null;
}
const UI_PREF_KEYS = { audio: 'ocw.ui.audio', anim: 'ocw.ui.anim' };
function readUiPref(kind) {
  try { return localStorage.getItem(UI_PREF_KEYS[kind]) !== 'off'; } catch (_) { return true; }
}
export function applyUiPrefs() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.uiAudio = readUiPref('audio') ? 'on' : 'off';
  root.dataset.uiAnim = readUiPref('anim') ? 'on' : 'off';
}
function setUiPref(kind, on) {
  try { localStorage.setItem(UI_PREF_KEYS[kind], on ? 'on' : 'off'); } catch (_) {}
  applyUiPrefs();
  try {
    document.dispatchEvent(new CustomEvent('ocw:ui-pref', { detail: { kind, enabled: on, audio: readUiPref('audio'), anim: readUiPref('anim') } }));
  } catch (_) {}
}
if (typeof document !== 'undefined') applyUiPrefs();

export function renderResourceDropdown(ctx) {
  const { engine, state, el } = ctx;
  const view = engine.getNationView(state.playerNationId);
  const econ = view?.economy;
  if (!econ) return;
  const dailyNet = econ.lastHourlyNet || {};
  const coal = view.coalition;

  el.innerHTML =
    '<div class="res-drop-head">' +
      '<div class="row-title">' + escHtml(view.nation?.name || state.playerNationId) + ' — Economy</div>' +
      '<button class="sheet-close" id="resDdClose" aria-label="Close breakdown">×</button>' +
    '</div>' +
    '<div class="res-drop-grid">' +
      RES_META.map((r) => {
        const amt = econ.resources?.[r.key] || 0;
        const perDay = (dailyNet[r.key] || 0) * 24;
        const cls = perDay >= 0 ? 'pos-txt' : 'neg-txt';
        return '<div class="res-drop-tile">' +
          '<div class="k">' + SVG[r.key] + '<span>' + r.label + '</span></div>' +
          '<div class="v">' + fmtNum(amt) + '<div class="d ' + cls + '">' + (perDay >= 0 ? '+' : '') + fmtNum(perDay) + '/d</div></div>' +
        '</div>';
      }).join('') +
    '</div>' +
    (coal ? '<div class="row-sub" style="margin-top:8px">Coalition Reserve (' + escHtml(coal.shortName || coal.name) + '): 10% daily contribution active</div>' : '') +
    '<div class="btn-row"><button class="btn gold flex1" id="resDdMarketBtn">Open Global Market</button></div>';

  el.querySelector('#resDdClose')?.addEventListener('click', () => el.classList.add('hidden'));
  el.querySelector('#resDdMarketBtn')?.addEventListener('click', () => {
    el.classList.add('hidden');
    state.marketSubTab = 'market';
    ctx.openSheet('market');
  });
}

export function renderInspectorSheet(ctx) {
  const { engine, state, overlay, countryById, provById, stanceOf, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const sel = state.selected;
  if (!sel) {
    sheetTitle.textContent = 'World Map';
    sheetSub.textContent = 'Tap any nation, city, or unit stack';
    sheetBackBtn.classList.add('hidden');
    sheetBody.innerHTML = '<div class="row-sub">Tap a country to inspect its 2026 forces and diplomacy. Tap again inside to inspect a province, city, or military stack.</div>';
    return;
  }

  // ---- Unit Stack Tray / Per-Unit Detail ----
  if (sel.level === 'stack') {
    const prov = provById[sel.locationId];
    const locName = prov ? prov.n : (sel.locationId || 'Theater');
    const stackUnits = (overlay.units || []).filter((u) => u.locationId === sel.locationId && u.ownerId === sel.ownerId && u.hp > 0);
    const ownerNation = engine.state.nations[sel.ownerId];
    const isYours = sel.ownerId === state.playerNationId;
    const st = stanceOf(sel.ownerId);

    const stackCount = stackUnits.reduce((a, u) => a + (u.stackSize || 1), 0);
    sheetTitle.textContent = sel.ownerId + ' · ' + stackCount + '-Unit Stack';
    const homeCity = Object.values(engine.state.cities).find((c) => c.provinceId === sel.locationId);
    const placeName = homeCity ? homeCity.name : locName;
    const placeTag = homeCity ? (homeCity.nationId === sel.ownerId ? (homeCity.isCapital ? 'Home City' : 'Home Garrison') : 'Foreign City') : 'Field Position';
    sheetSub.textContent = placeName + ' · ' + placeTag + (isYours ? '' : st === 'ally' ? ' · Allied Vision' : st === 'enemy' ? ' · Hostile Contact' : ' · Neutral');
    sheetBackBtn.classList.toggle('hidden', !prov);
    const backLbl = document.getElementById('sheetBackLbl');
    if (backLbl) backLbl.textContent = prov ? 'Province' : 'Back';

    if (stackUnits.length === 0) {
      sheetBody.innerHTML = '<div class="row-sub">This unit stack has moved or been destroyed.</div>';
      return;
    }

    const activeUnit = stackUnits.find((u) => u.id === state.selectedUnitId) || stackUnits[0];
    state.selectedUnitId = activeUnit.id;
    const eta = unitEtaHours(engine, activeUnit);
    const destId = activeUnit.airlift ? activeUnit.airlift.destinationProvinceId : (activeUnit.path?.length ? activeUnit.path[activeUnit.path.length - 1] : null);
    const destName = destId ? (provById[destId]?.n || destId) : null;

    // Missile strike preview
    let missileHtml = '';
    if (state.missilePreview && isYours) {
      const mp = state.missilePreview;
      missileHtml = '<div class="combat-preview missile-preview">' +
        '<div class="msg-head"><div class="row-title">Strike Preview · ' + escHtml(mp.targetName) + '</div>' +
        '<span class="verdict-pill ' + (mp.intercepted === false ? 'favorable' : '') + '">' + (mp.inRange ? 'In Range' : 'Out of Range') + '</span></div>' +
        '<div class="stat-grid" style="margin-top:8px">' +
          '<div class="stat-tile"><div class="stat-k">SAM Interception</div><div class="stat-v">' + mp.interceptionPct + '%</div><div class="stat-sub">' + plural(mp.samCount, 'SAM battery', 'SAM batteries') + ' nearby</div></div>' +
          '<div class="stat-tile"><div class="stat-k">Expected Damage</div><div class="stat-v">' + mp.expectedDamage + '</div><div class="stat-sub">' + plural(mp.unitsAtTarget, 'enemy unit') + ' · ' + escHtml(mp.cityName || 'no city') + '</div></div>' +
        '</div>' +
        '<div class="pill-row"><span class="tag-pill blue">Missile Flight · ' + mp.etaHours + 'h</span><span class="tag-pill">' + fmtCost(mp.cost) + '</span>' +
        (!mp.hostile ? '<span class="tag-pill red">Target is friendly</span>' : '') + '</div>' +
        (mp.resultText ? '<div class="row-sub" style="margin-bottom:6px">' + escHtml(mp.resultText) + '</div>' : '') +
        '<div class="btn-row"><button class="btn danger flex1" id="confirmMissileBtn"' + (!mp.inRange || !mp.hostile ? ' disabled' : '') + '>Launch Strike</button>' +
        '<button class="btn" id="cancelMissileBtn">Close</button></div></div>';
    }

    // Combat preview if active
    let previewHtml = '';
    if (state.combatPreview && isYours) {
      const cp = state.combatPreview;
      previewHtml =
        '<div class="combat-preview">' +
          '<div class="msg-head">' +
            '<div class="row-title">Combat Preview · ' + escHtml(cp.targetName) + '</div>' +
            '<span class="verdict-pill ' + verdictClass(cp.verdict) + '">' + escHtml(cp.verdict) + '</span>' +
          '</div>' +
          '<div class="stat-grid" style="margin-top:8px">' +
            '<div class="stat-tile"><div class="stat-k">Your Attack Power</div><div class="stat-v">' + cp.attackerPower + '</div><div class="stat-sub">Est. loss ~' + cp.estimatedAttackerLossPct + '%</div></div>' +
            '<div class="stat-tile"><div class="stat-k">Defender Power</div><div class="stat-v">' + cp.defenderPower + '</div><div class="stat-sub">' + plural(cp.defenderCount, 'unit') + ' · Def ×' + cp.defenseMultiplier + '</div></div>' +
          '</div>' +
          '<div class="pill-row">' +
            '<span class="tag-pill">Terrain: ' + escHtml(cp.modifiers.terrain) + ' (×' + cp.modifiers.terrainDefense + ')</span>' +
            (cp.modifiers.bunkerLevel > 0 ? '<span class="tag-pill gold">Bunker L' + cp.modifiers.bunkerLevel + '</span>' : '') +
            (cp.modifiers.chokepointBonus > 0 ? '<span class="tag-pill red">Chokepoint +' + Math.round(cp.modifiers.chokepointBonus * 100) + '%</span>' : '') +
            (cp.modifiers.highwaySpeedBonus ? '<span class="tag-pill gold">Highway +50% Spd</span>' : '') +
            (cp.transitLabel ? '<span class="tag-pill ' + (cp.reachable === false && cp.transitMode.indexOf('Out of Range') === 0 ? 'red' : 'blue') + '">' + escHtml(cp.transitLabel) + (cp.etaHours > 0 ? (String(cp.transitLabel).endsWith(' · ' + Math.ceil(cp.etaHours) + 'h') ? ' (' + fmtEta(cp.etaHours).split('(')[1] : ' · ' + fmtEta(cp.etaHours)) : '') + '</span>' : '') +
            (cp.surprise ? '<span class="tag-pill surprise">+' + cp.surprise.pct + '% Surprise Strike' + (cp.surprise.detected ? ' (detected by ' + escHtml(cp.surprise.detectedBy) + ')' : '') + '</span>' : '') +
          '</div>' +
          (cp.transitNote ? '<div class="row-sub" style="margin-bottom:6px' + (cp.reachable === false ? ';color:#ffb3ba' : '') + '">' + escHtml(cp.transitNote) + '</div>' : '') +
          ((cp.attackerPlatforms || []).length ? '<div class="row-sub" style="margin-bottom:6px">Attacking: ' + cp.attackerPlatforms.map((a) => escHtml(a.servicedLabel)).join(' · ') + (cp.defenderPlatforms && cp.defenderPlatforms.length ? '<br>Defending: ' + cp.defenderPlatforms.map((a) => escHtml(a.servicedLabel)).join(' · ') : '') + '</div>' : '') +
          (cp.needsWarDeclaration ? '<div class="row-sub" style="color:#ffb3ba;margin-bottom:6px">Confirming will declare war on ' + escHtml(cp.targetOwnerId) + '.</div>' : '') +
          '<div class="btn-row">' +
            '<button class="btn danger flex1" id="confirmAttackBtn">' + SVG.sword + ' Launch Attack</button>' +
            '<button class="btn" id="cancelPreviewBtn">Cancel</button>' +
          '</div>' +
        '</div>';
    }

    const cardsHtml = stackUnits.map((u) => {
      const pct = Math.max(4, Math.min(100, Math.round((u.hp / (u.maxHp || 100)) * 100)));
      const uEta = unitEtaHours(engine, u);
      const selected = u.id === activeUnit.id ? ' selected' : '';
      return '<div class="unit-card' + selected + '" data-pick-unit="' + escHtml(u.id) + '">' +
        '<div class="unit-art-wrap">' +
          artFor(engine, u) +
          '<span class="unit-card-badge">' + hpPill(u) + '</span>' +
        '</div>' +
        '<div class="unit-card-body">' +
          '<div class="unit-card-name">' + escHtml(cardTitleOf(metaOf(engine, u), u.name)) + '</div>' +
          '<div class="unit-card-meta">' + escHtml((metaOf(engine, u) || {}).servicedLabel || '') + '</div>' +
          '<div class="unit-card-meta">' + (uEta > 0 ? 'Moving · ' + fmtEta(uEta) : escHtml(u.status)) + ((metaOf(engine, u) || {}).stealth ? ' · <span class="stealth-tag">STEALTH</span>' : '') + '</div>' +
          '<div class="hp-bar"><div class="hp-fill ' + hpClass(u.hp, u.maxHp) + '" style="width:' + pct + '%"></div></div>' +
        '</div>' +
      '</div>';
    }).join('');

    const curCity = Object.values(engine.state.cities).find((c) => c.provinceId === sel.locationId && c.nationId === state.playerNationId);
    const canAirlift = isYours && activeUnit.domain === 'land' && curCity && (curCity.buildings?.airbase || 0) >= 2;
    const sameTypeCount = stackUnits.filter((u) => u.type === activeUnit.type).length;

    sheetBody.innerHTML =
      missileHtml +
      previewHtml +
      '<div class="unit-strip">' + cardsHtml + '</div>' +
      '<div class="row-card army-detail">' +
        '<div class="row-thumb">' + artFor(engine, activeUnit) + '</div>' +
        '<div class="row-main">' +
          '<div class="row-title">' + escHtml((metaOf(engine, activeUnit) || {}).displayName || activeUnit.name) + '</div>' +
          '<div class="row-sub">' + escHtml((metaOf(engine, activeUnit) || {}).servicedLabel || '') + ' · ' + escHtml(((metaOf(engine, activeUnit) || {}).upgradeName) || '') + '</div>' +
          '<div class="stat-pills">' + statusPillHtml(activeUnit) +
            '<span class="stat-pill">HP <b>' + Math.round(activeUnit.hp) + '/' + Math.round(activeUnit.maxHp) + '</b></span>' +
            '<span class="stat-pill">Morale <b>' + Math.round(activeUnit.morale) + '%</b></span>' +
            '<span class="stat-pill">Spd <b>' + activeUnit.speed + '</b></span>' +
            '<span class="stat-pill">Atk <b>' + Math.round(activeUnit.attack || 10) + '</b></span>' +
            '<span class="stat-pill">Def <b>' + Math.round(activeUnit.defense || 10) + '</b></span>' +
          '</div>' +
          '<div class="hp-bar detail"><div class="hp-fill ' + hpClass(activeUnit.hp, activeUnit.maxHp) + '" style="width:' + Math.max(4, Math.min(100, Math.round((activeUnit.hp / (activeUnit.maxHp || 100)) * 100))) + '%"></div></div>' +
          (destName ? '<div class="row-sub" style="color:#8fd0ff">Heading to ' + escHtml(destName) + ' · ETA ' + fmtEta(eta) + '</div>' : '') +
        '</div>' +
      '</div>' +
      (isYours
        ? '<div class="army-action-bar">' +
            '<button class="army-tile act-move" data-stack-move="' + escHtml(activeUnit.id) + '">' + SVG.move + '<span>Move</span></button>' +
            '<button class="army-tile act-atk" data-stack-attack="' + escHtml(activeUnit.id) + '">' + SVG.sword + '<span>Attack</span></button>' +
            (canAirlift ? '<button class="army-tile act-move" data-stack-airlift="' + escHtml(activeUnit.id) + '">' + SVG.airbase + '<span>Airlift</span></button>' : '') +
            (activeUnit.type === 'cruise_missile_battery' || activeUnit.type === 'heavy_bomber' ? '<button class="army-tile act-gold" data-stack-missile="' + escHtml(activeUnit.id) + '">' + SVG.sword + '<span>Missile</span></button>' : '') +
            '<button class="army-tile" data-split-unit="' + escHtml(activeUnit.id) + '"' + (activeUnit.hp < 16 ? ' disabled' : '') + '>' + SVG.split + '<span>Split</span></button>' +
            '<button class="army-tile" data-merge-loc="' + escHtml(sel.locationId) + '"' + (sameTypeCount < 2 ? ' disabled' : '') + '>' + SVG.merge + '<span>Merge</span></button>' +
            '<button class="army-tile act-info" data-stack-info="1"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg><span>Info</span></button>' +
          '</div>' +
          (state.unitInfoOpen
            ? '<div class="stat-grid cols3" style="margin-top:6px">' +
                '<div class="stat-tile"><div class="stat-k">Attack</div><div class="stat-v">' + Math.round(activeUnit.attack || 10) + '</div></div>' +
                '<div class="stat-tile"><div class="stat-k">Defense</div><div class="stat-v">' + Math.round(activeUnit.defense || 10) + '</div></div>' +
                '<div class="stat-tile"><div class="stat-k">Range</div><div class="stat-v">' + (activeUnit.range || 'Close') + '</div></div>' +
              '</div>'
            : '')
        : '<div class="row-sub">' + (st === 'ally' ? 'Shared Coalition Vision — live allied telemetry active.' : 'Select one of your stacks to engage or intercept.') + '</div>');

    sheetBody.querySelectorAll('[data-pick-unit]').forEach((el) => {
      el.addEventListener('click', () => {
        state.selectedUnitId = el.dataset.pickUnit;
        state.combatPreview = null;
        ctx.renderActiveSheet();
      });
    });
    sheetBody.querySelector('[data-stack-info]')?.addEventListener('click', () => {
      state.unitInfoOpen = !state.unitInfoOpen;
      ctx.renderActiveSheet();
    });
    sheetBody.querySelector('[data-stack-move]')?.addEventListener('click', () => {
      ctx.setOrderMode({ kind: 'move', unitId: activeUnit.id, unitName: activeUnit.name });
    });
    sheetBody.querySelector('[data-stack-attack]')?.addEventListener('click', () => {
      ctx.setOrderMode({ kind: 'attack', unitId: activeUnit.id, unitName: activeUnit.name });
    });
    sheetBody.querySelector('[data-stack-missile]')?.addEventListener('click', () => {
      ctx.setOrderMode({ kind: 'missile', unitId: activeUnit.id, unitName: (metaOf(engine, activeUnit) || {}).displayName || activeUnit.name });
    });
    sheetBody.querySelector('[data-stack-airlift]')?.addEventListener('click', () => {
      ctx.setOrderMode({ kind: 'airlift', unitId: activeUnit.id, unitName: activeUnit.name });
    });
    sheetBody.querySelector('[data-split-unit]')?.addEventListener('click', () => {
      const res = engine.splitUnitStack(state.playerNationId, activeUnit.id, 0.5);
      ctx.showToast(res.ok ? 'Split ' + activeUnit.name + ' into 2 units' : (res.error || 'Cannot split'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
    sheetBody.querySelector('[data-merge-loc]')?.addEventListener('click', () => {
      const res = engine.mergeProvinceUnits(state.playerNationId, sel.locationId);
      ctx.showToast(res.ok ? 'Merged ' + res.mergedCount + ' unit(s)' : (res.error || 'Cannot merge'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
    sheetBody.querySelector('#confirmAttackBtn')?.addEventListener('click', () => {
      const cp = state.combatPreview;
      if (!cp) return;
      if (cp.needsWarDeclaration && cp.targetOwnerId) {
        engine.declareWar(state.playerNationId, cp.targetOwnerId);
      }
      const res = engine.moveUnit(activeUnit.id, cp.targetProvinceId);
      state.combatPreview = null;
      ctx.showToast(res.ok ? 'Attack order confirmed on ' + cp.targetName : (res.error || 'Attack failed'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
    sheetBody.querySelector('#cancelPreviewBtn')?.addEventListener('click', () => {
      state.combatPreview = null;
      ctx.renderActiveSheet();
    });
    sheetBody.querySelector('#confirmMissileBtn')?.addEventListener('click', () => {
      const mp = state.missilePreview;
      if (!mp) return;
      const res = engine.launchMissileStrike(state.playerNationId, mp.launcherId, mp.targetProvinceId);
      if (res.ok) {
        state.missilePreview = { ...mp, resultText: res.intercepted ? 'Intercepted by enemy air defenses (' + res.interceptionPct + '% chance).' : 'Strike hit: ' + res.damage + ' damage, ' + plural(res.unitsHit.length, 'unit') + ' hit' + (res.buildingDamaged ? ', ' + formatBuildingName(res.buildingDamaged) + ' damaged' : '') + '.' };
        ctx.showToast(res.intercepted ? 'Strike intercepted!' : 'Strike hit ' + mp.targetName);
      } else {
        ctx.showToast(res.error || 'Strike failed', true);
        state.missilePreview = null;
      }
      ctx.refreshAll(); ctx.saveGame();
    });
    sheetBody.querySelector('#cancelMissileBtn')?.addEventListener('click', () => {
      state.missilePreview = null;
      ctx.renderActiveSheet();
    });
    return;
  }

  // ---- Sea Zone ----
  if (sel.level === 'sea') {
    sheetTitle.textContent = sel.name || 'Ocean Theater';
    sheetSub.textContent = 'Maritime Zone · ' + sel.obj.id;
    sheetBackBtn.classList.add('hidden');
    const seaUnits = (overlay.units || []).filter((u) => u.locationId === sel.obj.id && u.hp > 0);
    sheetBody.innerHTML =
      '<div class="pill-row"><span class="tag-pill blue">Naval Corridor</span><span class="tag-pill">' + plural(seaUnits.length, 'fleet unit') + '</span></div>' +
      (seaUnits.length
        ? '<div class="unit-strip">' + seaUnits.map((u) =>
            '<div class="unit-card" data-open-stack="' + escHtml(u.locationId + '|' + u.ownerId) + '">' +
              '<div class="unit-art-wrap">' + artFor(engine, u) + '<span class="unit-card-badge">' + hpPill(u) + '</span></div>' +
              '<div class="unit-card-body"><div class="unit-card-name">' + escHtml(cardTitleOf(metaOf(engine, u), u.name)) + '</div><div class="unit-card-meta">' + escHtml(u.ownerId) + ' · ' + Math.round(u.hp) + ' HP</div></div>' +
            '</div>'
          ).join('') + '</div>'
        : '<div class="row-sub">Open water. Move naval vessels or embarked divisions through this sea zone.</div>');
    ctx.bindOpenStackClicks();
    return;
  }

  // ---- Step 1: Country View ----
  if (sel.level === 'country') {
    const code = sel.country.c;
    const view = engine.getNationView(code);
    const n = view?.nation || engine.state.nations[code];
    const b = n?.baseline2026 || {};
    const powerIdx = n?.powerIndex || Math.round((b.activePersonnel || 0) / 12000 + (b.gdpBillions || 0) * 0.05) || 25;
    const gdpB = n?.gdpBillions || Math.round(b.gdpBillions || 0);
    const isYou = code === state.playerNationId;
    const rel = isYou ? 'you' : engine.getRelation(state.playerNationId, code);
    const coal = view?.coalition;
    const capital = (view?.cities || []).find((c) => c.isCapital) || (view?.cities || [])[0];
    const accent = isYou ? '#3b9eff' : rel === 'coalition' ? '#26c6a8' : rel === 'war' ? '#f0525e' : '#8ea6c2';

    sheetTitle.textContent = n?.name || sel.country.n;
    sheetSub.textContent = code + ' · ' + (isYou ? 'Your Nation' : rel.toUpperCase()) + (coal ? ' · ' + (coal.shortName || coal.name) : '');
    sheetBackBtn.classList.add('hidden');

    sheetBody.innerHTML =
      '<div class="country-banner" style="border-left-color:' + accent + '">' +
        '<div class="country-banner-main">' +
          '<div class="country-banner-name">' + escHtml(n?.name || sel.country.n) + '</div>' +
          '<div class="country-banner-meta">' + (n?.isSuperpower ? 'Global Superpower' : n?.isSupportivePower ? 'Major Regional Power' : 'Sovereign Nation') + ' · Morale ' + Math.round(n?.morale ?? 75) + '%</div>' +
        '</div>' +
        (coal ? '<span class="tag-pill ' + (isYou || rel === 'coalition' ? 'ally' : 'blue') + '">' + escHtml(coal.shortName || coal.name) + '</span>' : '<span class="tag-pill">Non-Aligned</span>') +
      '</div>' +
      doctrinePill(engine, code) +
      '<div class="stat-grid">' +
        '<div class="stat-tile"><div class="stat-k">2026 Power Index</div><div class="stat-v">' + fmtNum(powerIdx) + '</div><div class="stat-sub">Air ' + fmtNum(b.combatAircraft || 0) + ' · Armor ' + fmtNum(b.armorCount || 0) + '</div></div>' +
        '<div class="stat-tile"><div class="stat-k">2026 GDP</div><div class="stat-v">$' + fmtNum(gdpB) + 'B</div><div class="stat-sub">Defense $' + fmtNum(b.defenseBudgetBillions || 0) + 'B</div></div>' +
        '<div class="stat-tile"><div class="stat-k">Active Personnel</div><div class="stat-v">' + fmtNum(b.activePersonnel || 0) + '</div><div class="stat-sub">' + (view?.units?.length || 0) + ' deployed divisions</div></div>' +
        '<div class="stat-tile"><div class="stat-k">Cities &amp; Territory</div><div class="stat-v">' + plural(view?.cities?.length || 0, 'city', 'cities') + '</div><div class="stat-sub">' + plural(view?.provinces?.length || 0, 'province') + '</div></div>' +
      '</div>' +
      '<div class="btn-row">' +
        (capital ? '<button class="btn primary flex1" id="inspectCapBtn">Inspect ' + escHtml(capital.name) + '</button>' : '') +
        (!isYou && rel !== 'war' && rel !== 'coalition' ? '<button class="btn danger" id="declWarBtn">' + SVG.sword + ' War</button>' : '') +
        (!isYou && rel === 'war' ? '<button class="btn ally" id="propPeaceBtn">Propose Peace</button>' : '') +
        (!isYou ? '<button class="btn" id="msgNationBtn">' + SVG.send + ' Message</button>' : '') +
      '</div>' +
      '<div class="row-sub">Tap inside ' + escHtml(n?.name || code) + ' on the map to inspect individual provinces, cities, and military stacks.</div>';

    sheetBody.querySelector('#inspectCapBtn')?.addEventListener('click', () => {
      if (!capital) return;
      const pObj = provById[capital.provinceId];
      ctx.focusWorld(capital.x, capital.y, 4.2);
      if (pObj) ctx.showSelection({ level: 'province', country: sel.country, obj: pObj });
    });
    sheetBody.querySelector('#declWarBtn')?.addEventListener('click', () => {
      const res = engine.declareWar(state.playerNationId, code);
      ctx.showToast(res.ok ? 'War declared on ' + (n?.name || code) : (res.error || 'Failed'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
    sheetBody.querySelector('#propPeaceBtn')?.addEventListener('click', () => {
      const res = engine.proposePeace(state.playerNationId, code);
      ctx.showToast(res.ok ? 'Peace offer sent to ' + (n?.name || code) : (res.error || 'Failed'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
    sheetBody.querySelector('#msgNationBtn')?.addEventListener('click', () => {
      state.commsSubTab = 'inbox';
      state.commsRecipient = code;
      ctx.openSheet('un');
    });
    return;
  }

  // ---- Step 2: Province / City View ----
  const provId = sel.obj.id;
  const prov = engine.state.provinces[provId];
  const ownerId = prov?.ownerId || sel.country.c;
  const isOwner = ownerId === state.playerNationId;
  const city = Object.values(engine.state.cities).find((c) => c.provinceId === provId);
  const econ = engine.state.economies[state.playerNationId];
  const localUnits = (overlay.units || []).filter((u) => u.locationId === provId && u.hp > 0);

  sheetTitle.textContent = city ? city.name : (prov?.name || sel.obj.n);
  sheetSub.textContent = shortNation(ownerId, engine.state.nations[ownerId]?.name) + (city ? '' : ' · ' + terrainLabel(prov?.terrain)) + (city ? (city.isCapital ? ' · Capital' : ' · City') : '') + ' · Morale ' + Math.round(prov?.morale ?? 75) + '%';
  sheetBackBtn.classList.remove('hidden');
  const backLbl = document.getElementById('sheetBackLbl');
  if (backLbl) backLbl.textContent = ownerId;

  // Group units by owner for horizontal stack strip
  const stackCards = localUnits.map((u) => {
    const pct = Math.max(4, Math.min(100, Math.round((u.hp / (u.maxHp || 100)) * 100)));
    return '<div class="unit-card" data-open-stack="' + escHtml(u.locationId + '|' + u.ownerId) + '" data-unit-id="' + escHtml(u.id) + '">' +
      '<div class="unit-art-wrap">' +
        artFor(engine, u) +
        '<span class="unit-card-badge">' + hpPill(u) + '</span>' +
      '</div>' +
      '<div class="unit-card-body">' +
        '<div class="unit-card-name">' + escHtml(cardTitleOf(metaOf(engine, u), u.name)) + '</div>' +
        '<div class="unit-card-meta">' + escHtml(u.ownerId) + ' · ' + escHtml(u.status) + '</div>' +
        '<div class="hp-bar"><div class="hp-fill ' + hpClass(u.hp, u.maxHp) + '" style="width:' + pct + '%"></div></div>' +
      '</div>' +
    '</div>';
  }).join('');

  // Active queues for this city (Building upgrades, Production, Annexation)
  const bQueue = (econ?.buildingQueue || []).filter((j) => city && j.cityId === city.id);
  const pQueue = (city && engine.state.productionQueues?.[city.id]) || [];
  const annexJob = (econ?.cityAnnexations || []).find((a) => city && a.cityId === city.id);

  let queuesHtml = '';
  if (isOwner && (bQueue.length || pQueue.length || annexJob)) {
    queuesHtml = '<div class="sec-title">Active Timers</div>';
    for (const j of bQueue) {
      const pct = Math.min(99, Math.max(5, Math.round(((j.totalHours - j.hoursRemaining) / Math.max(1, j.totalHours)) * 100)));
      queuesHtml +=
        '<div class="msg-card"><div class="prog-meta"><span>Upgrading ' + escHtml(formatBuildingName(j.buildingType)) + ' → L' + j.targetLevel + '</span><span>' + fmtEta(j.hoursRemaining) + '</span></div>' +
        '<div class="prog-track"><div class="prog-fill gold" style="width:' + pct + '%"></div></div></div>';
    }
    for (const j of pQueue) {
      const tpl = engine.getUnitCatalog()[j.unitType];
      const pct = Math.min(99, Math.max(5, Math.round(((j.totalHours - j.hoursRemaining) / Math.max(1, j.totalHours)) * 100)));
      queuesHtml +=
        '<div class="msg-card"><div class="prog-meta"><span>Mobilizing ' + escHtml(tpl?.name || j.unitType) + '</span><span>' + fmtEta(j.hoursRemaining) + '</span></div>' +
        '<div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div></div>';
    }
    if (annexJob) {
      const pct = Math.min(99, Math.max(4, Math.round(((annexJob.totalHours - annexJob.hoursRemaining) / Math.max(1, annexJob.totalHours)) * 100)));
      queuesHtml +=
        '<div class="msg-card"><div class="prog-meta"><span>Annexing ' + escHtml(city.name) + '</span><span>' + fmtEta(annexJob.hoursRemaining) + '</span></div>' +
        '<div class="prog-track"><div class="prog-fill gold" style="width:' + pct + '%"></div></div>' +
        '<div class="btn-row"><button class="btn danger" id="cancelAnnexBtn">Cancel Annexation</button></div></div>';
    }
  }

  let cityHtml = '';
  if (city) {
    const facs = [
      { key: 'airbase', label: 'Airbase', max: 2, ico: SVG.airbase },
      { key: 'armyBase', label: 'Army Base', max: 3, ico: SVG.armyBase },
      { key: 'navalBase', label: 'Naval Base', max: 3, ico: SVG.navalBase },
      { key: 'armsIndustry', label: 'Industry', max: 3, ico: SVG.armsIndustry },
      { key: 'bunkers', label: 'Bunkers', max: 3, ico: SVG.bunkers },
    ];
    const facCards = facs.map((f) => {
      const lvl = city.buildings?.[f.key] || 0;
      const inQ = bQueue.find((j) => j.buildingType === f.key);
      const pips = Array.from({ length: f.max }, (_, i) => '<span class="fac-pip' + (i < lvl ? ' on' : '') + '"></span>').join('');
      let actionHtml = '';
      if (isOwner) {
        if (inQ) {
          const pct = Math.min(99, Math.max(6, Math.round(((inQ.totalHours - inQ.hoursRemaining) / Math.max(1, inQ.totalHours)) * 100)));
          actionHtml = '<div class="prog-wrap"><div class="prog-meta"><span>→ L' + inQ.targetLevel + '</span><span>' + fmtEta(inQ.hoursRemaining) + '</span></div><div class="prog-track"><div class="prog-fill gold" style="width:' + pct + '%"></div></div></div>';
        } else if (lvl < f.max) {
          actionHtml = '<button class="btn" style="width:100%;min-height:44px" data-upg-fac="' + f.key + '">Upgrade L' + (lvl + 1) + '</button>';
        } else {
          actionHtml = '<div class="row-sub">Max Level</div>';
        }
      }
      return '<div class="fac-card"><div class="fac-top"><div class="fac-name">' + f.ico + '<span>' + f.label + '</span></div><span class="fac-lvl-badge' + (lvl >= f.max ? ' max' : '') + '">L' + lvl + '/' + f.max + '</span></div>' +
        '<div class="fac-pips" aria-hidden="true" style="margin-top:-2px">' + pips + '</div>' + actionHtml + '</div>';
    }).join('');

    const annexAction = isOwner && city.isOccupied && !city.isAnnexed && !annexJob
      ? '<div class="btn-row"><button class="btn gold flex1" id="startAnnexBtn">Annex City (10d)</button></div>'
      : '';

    let mobilizeHtml = '';
    if (isOwner && city.mobilized && (!city.isOccupied || city.isAnnexed)) {
      const rTree = engine.getResearchTree(state.playerNationId);
      const catalog = engine.getUnitCatalog();
      const entries = Object.entries(catalog).filter(([type]) => type !== 'insurgent_militia');
      const isUnlocked = (tpl) => !tpl.requiresResearch || rTree.unlocked.includes(tpl.requiresResearch);
      const buildable = entries.filter(([, tpl]) => isUnlocked(tpl));
      const locked = entries.filter(([, tpl]) => !isUnlocked(tpl));
      const mobCard = ([type, tpl]) => {
          const info = engine.getMobilizationInfo(state.playerNationId, type);
          const m = info.meta;
          return '<div class="unit-card" data-mob-unit="' + escHtml(type) + '">' +
            '<div class="unit-art-wrap">' + artFor(engine, type, state.playerNationId) + '<span class="unit-card-badge">' + info.hours + 'h</span></div>' +
            '<div class="unit-card-body"><div class="unit-card-name">' + escHtml(cardTitleOf(m, tpl.name)) + '</div>' +
            '<div class="unit-card-meta">' + m.unitsPerSquadron + ' ' + (tpl.domain === 'air' ? escHtml(m.shortModel) + 's' : 'per unit') + ' · ' + escHtml(m.tierRole) + (m.stealth ? ' · <span class="stealth-tag">STEALTH +' + m.surpriseBonusPct + '%</span>' : '') + '</div>' +
            '<div class="unit-card-meta">' + fmtCost(info.cost) + '</div></div>' +
          '</div>';
      };
      const lockedRows = locked.map(([type, tpl]) => {
        const info = engine.getMobilizationInfo(state.playerNationId, type);
        const m = info.meta;
        const tech = rTree.tree[tpl.requiresResearch];
        const why = tech ? tech.name : 'research';
        const dayLock = tech && (tech.minDay || 1) > engine.clock.getDay() ? ' · from Day ' + tech.minDay : '';
        return '<div class="locked-row">' +
          '<div class="locked-thumb">' + artFor(engine, type, state.playerNationId) + '<span class="lock-ico" aria-hidden="true">🔒</span></div>' +
          '<div class="locked-main"><div class="row-title">' + escHtml(cardTitleOf(m, tpl.name)) + ' <span class="tag-pill ' + (m.stealth ? 'surprise' : '') + '">' + escHtml(m.tierRole) + '</span></div>' +
          '<div class="row-sub">' + m.unitsPerSquadron + (tpl.domain === 'air' ? ' ' + m.shortModel + 's' : ' per unit') + ' · ' + info.hours + 'h · ' + fmtCost(info.cost) + '</div>' +
          '<div class="row-sub">' + (m.stealth ? '<span class="stealth-tag">STEALTH +' + m.surpriseBonusPct + '% Surprise</span> · ' : '') + 'Requires ' + escHtml(why) + dayLock + '</div></div>' +
          '<button class="btn gold locked-btn" data-unlock-tech="' + escHtml(tpl.requiresResearch) + '" data-unlock-cat="' + escHtml(tech?.category || 'air') + '">' + UI_SVG.jump + ' Go to Tech</button>' +
        '</div>';
      }).join('');
      mobilizeHtml =
        '<div class="sec-title">Mobilize Units</div>' +
        doctrinePill(engine, state.playerNationId) +
        '<div class="unit-strip">' +
        buildable.map(mobCard).join('') +
        '</div>' +
        (locked.length
          ? '<details class="locked-units"' + (state.lockedUnitsOpen === false ? '' : ' open') + '><summary>Locked · ' + plural(locked.length, 'high-tier unit') + ' available through Tech</summary>' + lockedRows + '</details>'
          : '');
    }

    const cTab = state.citySubTab || 'infra';
    const cityTabBar =
      '<div class="chip-bar fit-tabs city-cmd-tabs" role="tablist" aria-label="City Command">' +
        '<button class="chip-btn' + (cTab === 'infra' ? ' active' : '') + '" role="tab" aria-selected="' + (cTab === 'infra') + '" data-city-tab="infra">' + UI_SVG.infra + '<span>Infrastructure</span></button>' +
        '<button class="chip-btn' + (cTab === 'mobilize' ? ' active' : '') + '" role="tab" aria-selected="' + (cTab === 'mobilize') + '" data-city-tab="mobilize">' + UI_SVG.mobilize + '<span>Mobilize Units</span></button>' +
        '<button class="chip-btn' + (cTab === 'economy' ? ' active' : '') + '" role="tab" aria-selected="' + (cTab === 'economy') + '" data-city-tab="economy">' + UI_SVG.economy + '<span>Economy</span></button>' +
      '</div>';

    const tabBody =
      cTab === 'infra'
        ? '<div class="sec-title">City Infrastructure</div><div class="fac-grid">' + facCards + '</div>'
        : cTab === 'mobilize'
          ? (mobilizeHtml || '<div class="row-sub">' + (city.isOccupied && !city.isAnnexed ? 'Annex this occupied city first to mobilize units.' : 'No buildable units available.') + '</div>')
          : cityEconomyHtml(engine, city.id);

    cityHtml =
      '<div class="pill-row">' +
        (city.isCapital ? '<span class="tag-pill gold">Capital</span>' : '<span class="tag-pill blue">City</span>') +
        '<span class="tag-pill">Morale ' + Math.round(city.morale || 75) + '%</span>' +
        (city.isOccupied && !city.isAnnexed ? '<span class="tag-pill red">Occupied</span>' : '<span class="tag-pill ally">Mobilized</span>') +
        ((city.buildings?.airbase || 0) >= 2 ? '<span class="tag-pill gold">L2 Airlift</span>' : '') +
      '</div>' +
      annexAction +
      queuesHtml +
      cityTabBar +
      tabBody;
  }

  const hwyBtn = isOwner
    ? '<div class="btn-row">' +
        (prov?.hasHighway
          ? '<button class="btn danger flex1" id="demolishHwyBtn">' + SVG.highway + ' Demolish Highway</button>'
          : '<button class="btn gold flex1" id="buildHwyBtn">' + SVG.highway + ' Build Military Highway (+50% Spd)</button>') +
      '</div>'
    : '';

  sheetBody.innerHTML =
    '<div class="pill-row">' +
      '<span class="tag-pill">Terrain: ' + escHtml(prov?.terrain || 'plains') + '</span>' +
      (prov?.hasHighway ? '<span class="tag-pill gold">Military Highway +50%</span>' : '') +
      '<span class="tag-pill">' + plural(localUnits.length, 'unit') + '</span>' +
    '</div>' +
    (localUnits.length ? '<div class="sec-title">Stationed Forces</div><div class="unit-strip">' + stackCards + '</div>' : '') +
    hwyBtn +
    cityHtml;

  ctx.bindOpenStackClicks();

  sheetBody.querySelector('#buildHwyBtn')?.addEventListener('click', () => {
    const res = engine.buildMilitaryHighway(state.playerNationId, provId);
    ctx.showToast(res.ok ? 'Military Highway built (+50% ground speed)' : (res.error || 'Cannot build highway'), !res.ok);
    ctx.refreshAll(); ctx.saveGame();
  });
  sheetBody.querySelector('#demolishHwyBtn')?.addEventListener('click', () => {
    const res = engine.demolishMilitaryHighway(state.playerNationId, provId);
    ctx.showToast(res.ok ? 'Military Highway demolished' : (res.error || 'Failed'), !res.ok);
    ctx.refreshAll(); ctx.saveGame();
  });
  sheetBody.querySelectorAll('[data-city-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.citySubTab = btn.dataset.cityTab;
      ctx.renderActiveSheet();
    });
  });
  sheetBody.querySelectorAll('[data-upg-fac]').forEach((b) => {
    b.addEventListener('click', () => {
      const res = engine.upgradeBuilding(state.playerNationId, city.id, b.dataset.upgFac);
      ctx.showToast(res.ok ? 'Upgrading ' + formatBuildingName(b.dataset.upgFac) + ' in ' + city.name : (res.error || 'Upgrade failed'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
  });
  sheetBody.querySelectorAll('[data-mob-unit]').forEach((card) => {
    card.addEventListener('click', () => {
      const res = engine.queueUnit(state.playerNationId, city.id, card.dataset.mobUnit);
      const qm = metaOf(engine, card.dataset.mobUnit, state.playerNationId);
      ctx.showToast(res.ok ? 'Queued ' + ((qm && qm.displayName) || card.dataset.mobUnit.replace(/_/g, ' ')) : (res.error || 'Cannot mobilize'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
  });
  sheetBody.querySelectorAll('[data-unlock-tech]').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      state.researchCat = b.dataset.unlockCat || 'air';
      if (ctx.openSheet) ctx.openSheet('research'); else { state.activeTab = 'research'; ctx.renderActiveSheet(); }
      setTimeout(() => {
        const btn = document.querySelector('[data-start-res="' + b.dataset.unlockTech + '"]');
        const row = btn ? btn.closest('.row-card') : document.querySelector('.row-card');
        if (row) { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); row.classList.add('flash-row'); setTimeout(() => row.classList.remove('flash-row'), 2200); }
      }, 80);
    });
  });
  sheetBody.querySelector('.locked-units')?.addEventListener('toggle', (e) => { state.lockedUnitsOpen = e.target.open; });
  sheetBody.querySelector('#startAnnexBtn')?.addEventListener('click', () => {
    const res = engine.startCityAnnexation(state.playerNationId, city.id);
    ctx.showToast(res.ok ? '10-day annexation started for ' + city.name : (res.error || 'Failed'), !res.ok);
    ctx.refreshAll(); ctx.saveGame();
  });
  sheetBody.querySelector('#cancelAnnexBtn')?.addEventListener('click', () => {
    const res = engine.cancelCityAnnexation(state.playerNationId, city.id);
    ctx.showToast(res.ok ? 'Annexation cancelled & refunded' : (res.error || 'Failed'), !res.ok);
    ctx.refreshAll(); ctx.saveGame();
  });
}

const TECH_PLATFORM = {
  air_fighter_gen4: 'air_superiority_fighter', air_strike: 'strike_fighter', air_heavy_bomber: 'heavy_bomber',
  air_stealth_gen5: 'stealth_fighter', arm_mbt: 'main_battle_tank', sup_artillery: 'mobile_artillery',
};
function techPlatform(t) {
  if (t.platformUpgrade) return t.platformUpgrade.unitType;
  return TECH_PLATFORM[t.id] || null;
}
function researchName(engine, t, iso) {
  const cls = techPlatform(t);
  if (!cls) return t.name;
  const m = metaOf(engine, cls, iso);
  if (!m) return t.name;
  if (t.platformUpgrade) return m.displayName + ' → L' + t.platformUpgrade.level;
  return m.displayName + ' Program';
}
function researchArt(engine, t, iso) {
  const cls = techPlatform(t);
  if (cls) return artFor(engine, cls, iso);
  return unitArtHtml(t.id, t.name, t.category);
}

function cityEconomyHtml(engine, cityId) {
  const b = engine.getCityEconomyBreakdown ? engine.getCityEconomyBreakdown(cityId) : null;
  if (!b) return '';
  return '<div class="sec-title">City Economy · Daily Yield</div>' +
    '<div class="econ-grid">' +
      RES_META.map((r) => '<div class="econ-cell">' + SVG[r.key] + '<span class="econ-k">' + r.abbr + '</span><span class="econ-v">+' + fmtNum(b.daily[r.key] || 0) + '</span></div>').join('') +
    '</div>' +
    '<div class="pill-row" style="margin-top:8px">' +
      '<span class="tag-pill">Population ' + fmtNum(b.population) + '</span>' +
      '<span class="tag-pill ' + (b.morale >= 60 ? 'ally' : 'gold') + '">Morale ' + b.morale + '%</span>' +
      '<span class="tag-pill ' + (b.insurgencyRisk >= 35 ? 'red' : '') + '">Insurgency Risk ' + b.insurgencyRisk + '%</span>' +
      b.perks.map((p) => '<span class="tag-pill gold">' + escHtml(p) + '</span>').join('') +
    '</div>';
}

const AIR_LINEUP = ['air_superiority_fighter', 'stealth_fighter', 'strike_fighter', 'heavy_bomber'];
function airLineupHtml(engine, state, myUnits) {
  const me = state.playerNationId;
  const rTree = engine.getResearchTree(me);
  const catalog = engine.getUnitCatalog();
  return '<div class="sec-title">Air Wings · Doctrine Lineup</div><div class="unit-strip air-lineup">' + AIR_LINEUP.map((type) => {
    const tpl = catalog[type] || {};
    const m = metaOf(engine, type, me) || {};
    const owned = myUnits.filter((u) => u.type === type);
    const locked = tpl.requiresResearch && !rTree.unlocked.includes(tpl.requiresResearch);
    const lvl = owned.length ? Math.max(...owned.map((u) => u.level || 1)) : (m.level || 1);
    const badge = owned.length ? 'Lv.' + lvl + ' · ' + Math.round(owned[0].hp) + ' HP' : (locked ? 'Locked' : 'Not fielded');
    return '<div class="unit-card' + (locked && !owned.length ? ' locked' : '') + '"' + (owned.length ? ' data-open-stack="' + escHtml(owned[0].locationId + '|' + me) + '" data-unit-id="' + escHtml(owned[0].id) + '"' : '') + '>' +
      '<div class="unit-art-wrap">' + artFor(engine, type, me) + '<span class="unit-card-badge">' + badge + '</span></div>' +
      '<div class="unit-card-body"><div class="unit-card-name">' + escHtml(cardTitleOf(m, tpl.name)) + '</div>' +
      '<div class="unit-card-meta">' + escHtml(m.tierRole || '') + (m.stealth ? ' · <span class="stealth-tag">STEALTH +' + m.surpriseBonusPct + '%</span>' : '') + '</div>' +
      '<div class="unit-card-meta">' + (owned.length ? plural(owned.length, 'wing') + ' in service' : locked ? 'Unlock in Tech' : 'Buildable now') + '</div></div>' +
    '</div>';
  }).join('') + '</div>';
}

export function renderForcesSheet(ctx) {
  const { engine, state, overlay, provById, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const myUnits = (overlay.units || []).filter((u) => u.ownerId === state.playerNationId && u.hp > 0);
  sheetTitle.textContent = 'Military Forces';
  sheetSub.textContent = plural(myUnits.length, 'active unit') + ' under ' + state.playerNationId + ' command';
  sheetBackBtn.classList.add('hidden');

  const DOMAINS = [['land', 'Land'], ['air', 'Air'], ['naval', 'Naval'], ['missile', 'Missiles']];
  const filter = state.forcesFilter || 'all';
  const countOf = (d) => myUnits.filter((u) => u.domain === d).length;
  const filtered = filter === 'all' ? myUnits : myUnits.filter((u) => u.domain === filter);

  const forceRow = (u) => {
    const loc = provById[u.locationId]?.n || u.locationId;
    const eta = unitEtaHours(engine, u);
    const pct = Math.max(4, Math.min(100, Math.round((u.hp / (u.maxHp || 100)) * 100)));
    const stackKey = escHtml(u.locationId + '|' + u.ownerId);
    return '<div class="row-card force-row">' +
      '<div class="row-thumb" data-open-stack="' + stackKey + '" data-unit-id="' + escHtml(u.id) + '">' + artFor(engine, u) + '</div>' +
      '<div class="row-main" data-open-stack="' + stackKey + '" data-unit-id="' + escHtml(u.id) + '">' +
        '<div class="row-title">' + escHtml((metaOf(engine, u) || {}).displayName || u.name) + ' ' + statusPillHtml(u) + '</div>' +
        '<div class="row-sub">' + escHtml((metaOf(engine, u) || {}).servicedLabel || '') + '</div>' +
        '<div class="row-sub">' + escHtml(loc) + (eta > 0 ? ' · ETA ' + fmtEta(eta) : '') + '</div>' +
        '<div class="mini-hp"><div class="hp-bar"><div class="hp-fill ' + hpClass(u.hp, u.maxHp) + '" style="width:' + pct + '%"></div></div>' +
          '<span class="hp-txt">' + Math.round(u.hp) + '/' + Math.round(u.maxHp || 100) + ' HP</span></div>' +
      '</div>' +
      '<div class="force-actions">' +
        '<button class="btn" data-jump-unit="' + escHtml(u.id) + '" aria-label="Jump to ' + escHtml(u.name) + ' on map">' + UI_SVG.jump + ' Jump</button>' +
        '<button class="btn primary" data-open-stack="' + stackKey + '" data-unit-id="' + escHtml(u.id) + '" aria-label="Select ' + escHtml(u.name) + '">' + UI_SVG.select + ' Select</button>' +
      '</div>' +
    '</div>';
  };

  let listHtml = '';
  if (filtered.length === 0) {
    listHtml = '<div class="row-sub">No units in this branch yet.</div>';
  } else if (filter === 'all') {
    for (const [d, lbl] of DOMAINS) {
      const grp = filtered.filter((u) => u.domain === d);
      if (!grp.length) continue;
      const moving = grp.filter((u) => unitStatusKey(u) !== 'idle').length;
      listHtml += '<div class="domain-head"><span>' + lbl + '</span><span class="cnt">' + plural(grp.length, 'unit') + (moving ? ' · ' + moving + ' active orders' : ' · all idle') + '</span></div>' +
        '<div class="card-list">' + grp.map(forceRow).join('') + '</div>';
    }
    const other = filtered.filter((u) => !DOMAINS.some(([d]) => d === u.domain));
    if (other.length) listHtml += '<div class="domain-head"><span>Other</span><span class="cnt">' + plural(other.length, 'unit') + '</span></div><div class="card-list">' + other.map(forceRow).join('') + '</div>';
  } else {
    listHtml = '<div class="card-list">' + filtered.map(forceRow).join('') + '</div>';
  }

  sheetBody.innerHTML =
    '<div class="chip-bar fit-tabs" role="tablist" aria-label="Force domains">' +
      '<button class="chip-btn' + (filter === 'all' ? ' active' : '') + '" data-ff="all">All ' + myUnits.length + '</button>' +
      DOMAINS.map(([d, lbl]) => '<button class="chip-btn' + (filter === d ? ' active' : '') + '" data-ff="' + d + '">' + lbl + ' ' + countOf(d) + '</button>').join('') +
    '</div>' +
    (filter === 'air' ? airLineupHtml(engine, state, myUnits) : '') +
    listHtml;

  sheetBody.querySelectorAll('[data-ff]').forEach((b) => {
    b.addEventListener('click', () => { state.forcesFilter = b.dataset.ff; ctx.renderActiveSheet(); });
  });
  sheetBody.querySelectorAll('[data-jump-unit]').forEach((b) => {
    b.addEventListener('click', () => {
      const u = myUnits.find((x) => x.id === b.dataset.jumpUnit);
      if (!u) return;
      const xy = unitLocXY(engine, provById, u);
      if (xy) ctx.focusWorld(xy.x, xy.y, 3.2);
      ctx.closeSheet();
    });
  });
  ctx.bindOpenStackClicks();
}

export function renderResearchSheet(ctx) {
  const { engine, state, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const me = state.playerNationId;
  const rTree = engine.getResearchTree(me);
  const curDay = engine.clock.getDay();
  const econ = engine.state.economies[me];
  sheetTitle.textContent = 'Research & Tech';
  sheetSub.textContent = rTree.unlocked.length + ' unlocked · ' + rTree.active.length + ' in progress · Day ' + curDay;
  sheetBackBtn.classList.add('hidden');

  const cats = Object.keys(CAT_LABELS);
  const activeHtml = rTree.active.length
    ? '<div class="sec-title">In Progress</div>' + rTree.active.map((a) => {
        const node = rTree.tree[a.techId];
        const pct = Math.min(99, Math.max(6, Math.round(((a.totalHours - a.hoursRemaining) / Math.max(1, a.totalHours)) * 100)));
        return '<div class="msg-card"><div class="prog-meta"><span>' + escHtml(node?.name || a.techId) + ' · ' + pct + '%</span><span>' + fmtEta(a.hoursRemaining) + '</span></div>' +
          '<div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div></div>';
      }).join('')
    : '';

  const nodes = Object.values(rTree.tree).filter((t) => t.category === state.researchCat)
    .slice().sort((a, b) => (a.tier || 1) - (b.tier || 1));

  const lv = rTree.platformLevels || engine.state.research[me]?.platformLevels || {};
  const levelStrip = '<div class="pill-row">' + ['air_superiority_fighter', 'stealth_fighter', 'strike_fighter', 'heavy_bomber', 'main_battle_tank', 'mobile_artillery'].map((t) => {
    const m = metaOf(engine, t, me);
    return '<span class="tag-pill ' + ((lv[t] || 1) > 1 ? 'gold' : '') + '">' + escHtml(m ? m.shortModel : t) + ' Lv.' + (lv[t] || 1) + '</span>';
  }).join('') + '</div>';

  sheetBody.innerHTML =
    doctrinePill(engine, me) +
    levelStrip +
    activeHtml +
    '<div class="chip-bar fit-tabs" role="tablist" aria-label="Research branches">' +
      cats.map((c) => '<button class="chip-btn' + (state.researchCat === c ? ' active' : '') + '" data-rcat="' + c + '">' + CAT_LABELS[c] + '</button>').join('') +
    '</div>' +
    (nodes.length === 0 ? '<div class="row-sub">No research nodes in this branch.</div>' : '') +
    nodes.map((t) => {
      const unlocked = rTree.unlocked.includes(t.id);
      const prog = rTree.active.find((a) => a.techId === t.id);
      const dayLocked = (t.minDay || 1) > curDay;
      const plat = TECH_PLATFORM[t.id];
      const platLvl = plat ? (lv[plat] || 1) : 0;
      const dotCls = unlocked ? ' done' : prog ? ' active' : '';
      let action;
      if (unlocked) action = '<span class="tag-pill ally">Unlocked</span>';
      else if (prog) {
        const pct = Math.min(99, Math.max(6, Math.round(((prog.totalHours - prog.hoursRemaining) / Math.max(1, prog.totalHours)) * 100)));
        action = '<span class="tag-pill blue">Active ' + pct + '%</span><div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div>';
      } else if (dayLocked) action = '<span class="tag-pill">Day ' + t.minDay + '</span>';
      else action = '<button class="btn primary" data-start-res="' + escHtml(t.id) + '">Research</button>';
      return '<div class="row-card tech-row" data-tech-row="' + escHtml(t.id) + '">' +
        '<div class="tier-rail" aria-hidden="true"><span class="tier-dot' + dotCls + '"></span><span class="tier-line"></span></div>' +
        '<div class="row-thumb">' + researchArt(engine, t, me) + '</div>' +
        '<div class="row-main">' +
          '<div class="row-title">' + escHtml(researchName(engine, t, me)) + (platLvl > 1 ? '<span class="lvl-badge">Lv.' + platLvl + '</span>' : '') + '</div>' +
          '<div class="tech-tier-lbl">Tier ' + (t.tier || 1) + ' · ' + (t.hours || 0) + 'h</div>' +
          '<div class="tech-cost-pills">' + costPillsHtml(t.cost, econ) + '</div>' +
        '</div>' +
        '<div class="tech-side">' + action + '</div>' +
      '</div>';
    }).join('');

  sheetBody.querySelectorAll('[data-rcat]').forEach((b) => {
    b.addEventListener('click', () => { state.researchCat = b.dataset.rcat; ctx.renderActiveSheet(); });
  });
  sheetBody.querySelectorAll('[data-start-res]').forEach((b) => {
    b.addEventListener('click', () => {
      const res = engine.startResearch(me, b.dataset.startRes);
      ctx.showToast(res.ok ? 'Research started' : (res.error || 'Cannot start research'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
  });
}



function sparkline(hist, w = 320, h = 54) {
  const pts = (hist && hist.length ? hist : [1]).slice(-48);
  const mn = Math.min(...pts), mx = Math.max(...pts);
  const span = Math.max(0.0001, mx - mn);
  const coords = pts.map((v, i) => {
    const x = pts.length === 1 ? w : (i / (pts.length - 1)) * w;
    const y = h - 4 - ((v - mn) / span) * (h - 8);
    return x.toFixed(1) + ',' + y.toFixed(1);
  });
  const up = pts[pts.length - 1] >= pts[0];
  return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
    '<polyline points="' + (pts.length === 1 ? '0,' + (h / 2) + ' ' + w + ',' + (h / 2) : coords.join(' ')) + '" fill="none" stroke="' + (up ? '#38d39f' : '#f0525e') + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
}

// =========================================================================
// DEDICATED CITIES TAB — CoN-Style City Management & Production Hub
// =========================================================================
export function renderCitiesSheet(ctx) {
  const { engine, state, provById, countryById, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const me = state.playerNationId;
  const econ = engine.state.economies[me];
  const myCities = Object.values(engine.state.cities)
    .filter((c) => c.nationId === me)
    .sort((a, b) => (b.isCapital ? 1 : 0) - (a.isCapital ? 1 : 0) || (a.isOccupied ? 1 : 0) - (b.isOccupied ? 1 : 0) || a.name.localeCompare(b.name));

  sheetTitle.textContent = 'Cities & Production';
  sheetSub.textContent = plural(myCities.length, 'city', 'cities') + ' · Build infrastructure & mobilize units';
  sheetBackBtn.classList.add('hidden');

  const bQueue = econ?.buildingQueue || [];
  const pQueues = engine.state.productionQueues || {};

  function openCityDirect(cityId, subTab) {
    const city = engine.state.cities[cityId];
    if (!city) return;
    const pObj = provById[city.provinceId];
    const cObj = countryById[me] || countryById[pObj?.c];
    state.citySubTab = subTab;
    ctx.focusWorld(city.x, city.y, 2.8);
    if (pObj) ctx.showSelection({ level: 'city', country: cObj, obj: pObj });
  }

  const CITY_FILTERS = [['all', 'All'], ['homeland', 'Homeland'], ['occupied', 'Occupied'], ['building', 'Building'], ['idle', 'Idle']];
  const cf = state.citiesPanelFilter || 'all';
  const info = myCities.map((c) => {
    const bJobs = bQueue.filter((j) => j.cityId === c.id);
    const pJobs = pQueues[c.id] || [];
    const annexing = c.annexationHoursRemaining > 0;
    const occ = Boolean(c.isOccupied && !c.isAnnexed);
    const busy = bJobs.length > 0 || pJobs.length > 0 || annexing;
    return { c, bJobs, pJobs, annexing, occ, busy };
  });
  const match = (x) => cf === 'all' ? true
    : cf === 'homeland' ? !x.occ
    : cf === 'occupied' ? x.occ
    : cf === 'building' ? x.busy
    : !x.busy && !x.occ;
  const shown = info.filter(match);
  const countFor = (id) => info.filter((x) => { const save = cf; return id === 'all' ? true : id === 'homeland' ? !x.occ : id === 'occupied' ? x.occ : id === 'building' ? x.busy : !x.busy && !x.occ; }).length;

  sheetBody.innerHTML =
    '<div class="chip-bar fit-tabs city-filter-bar" role="tablist" aria-label="City filters">' +
      CITY_FILTERS.map(([id, lbl]) => '<button class="chip-btn' + (cf === id ? ' active' : '') + '" data-city-filter="' + id + '" aria-pressed="' + (cf === id) + '">' + lbl + '</button>').join('') +
    '</div>' +
    (shown.length === 0 ? '<div class="row-sub">No cities match this filter.</div>' : '') +
    '<div class="card-list">' +
    shown.map(({ c, bJobs, pJobs, annexing, occ }) => {
      const prov = engine.state.provinces[c.provinceId];
      const bd = engine.getCityEconomyBreakdown ? engine.getCityEconomyBreakdown(c.id) : null;
      const yields = bd ? RES_META.filter((r) => (bd.daily[r.key] || 0) > 0).slice(0, 4).map((r) =>
        '<span class="yield-chip">' + SVG[r.key] + r.abbr + ' <b>+' + fmtNum(bd.daily[r.key]) + '</b></span>').join('') : '';
      const ab = c.buildings?.airbase || 0;
      const ai = c.buildings?.armsIndustry || 0;
      const nb = c.buildings?.navalBase || 0;
      return '<div class="city-card">' +
        '<div class="city-card-head">' +
          '<div class="city-card-main">' +
            '<div class="row-title">' + escHtml(c.name) +
              (c.isCapital ? '<span class="tag-pill gold">Capital</span>' : '') +
              (occ ? '<span class="tag-pill red">Occupied</span>' : '<span class="tag-pill ally">Homeland</span>') +
            '</div>' +
            '<div class="city-meta-line">' + escHtml(terrainLabel(prov?.terrain)) + ' · Morale ' + Math.round(c.morale || 75) + '%</div>' +
            (yields ? '<div class="city-yields">' + yields + '</div>' : '') +
          '</div>' +
          '<button class="btn sm" data-city-jump="' + escHtml(c.id) + '" aria-label="Jump to ' + escHtml(c.name) + '">' + UI_SVG.jump + '</button>' +
        '</div>' +
        '<div class="city-queues">' +
          '<span class="tag-pill">Airbase L' + ab + '</span>' +
          '<span class="tag-pill">Industry L' + ai + '</span>' +
          (nb > 0 ? '<span class="tag-pill">Naval L' + nb + '</span>' : '') +
          (bJobs.length ? '<span class="q-badge build">Build ×' + bJobs.length + ' · ' + Math.ceil(Math.min(...bJobs.map((j) => j.hoursRemaining))) + 'h</span>' : '') +
          (pJobs.length ? '<span class="q-badge mob">Mobilize ×' + pJobs.length + ' · ' + Math.ceil(pJobs[0].hoursRemaining) + 'h</span>' : '') +
          (annexing ? '<span class="q-badge annex">Annexing · ' + Math.ceil(c.annexationHoursRemaining) + 'h</span>' : '') +
          (!bJobs.length && !pJobs.length && !annexing ? '<span class="tag-pill">Idle</span>' : '') +
        '</div>' +
        '<div class="btn-row">' +
          '<button class="btn gold flex1" data-city-build="' + escHtml(c.id) + '">' + UI_SVG.infra + ' Build</button>' +
          '<button class="btn primary flex1" data-city-mob="' + escHtml(c.id) + '"' + (occ ? ' disabled' : '') + '>' + UI_SVG.mobilize + ' Mobilize</button>' +
          (occ && !annexing ? '<button class="btn danger" data-city-annex="' + escHtml(c.id) + '">Annex</button>' : '') +
        '</div>' +
      '</div>';
    }).join('') +
    '</div>';

  sheetBody.querySelectorAll('[data-city-filter]').forEach((btn) => {
    btn.addEventListener('click', () => { state.citiesPanelFilter = btn.dataset.cityFilter; ctx.renderActiveSheet(); });
  });
  sheetBody.querySelectorAll('[data-city-jump]').forEach((b) => {
    b.addEventListener('click', () => {
      const c = engine.state.cities[b.dataset.cityJump];
      if (c) { ctx.focusWorld(c.x, c.y, 3.0); ctx.closeSheet(); }
    });
  });
  sheetBody.querySelectorAll('[data-city-build]').forEach((b) => {
    b.addEventListener('click', () => openCityDirect(b.dataset.cityBuild, 'infra'));
  });
  sheetBody.querySelectorAll('[data-city-mob]').forEach((b) => {
    b.addEventListener('click', () => openCityDirect(b.dataset.cityMob, 'mobilize'));
  });
  sheetBody.querySelectorAll('[data-city-annex]').forEach((b) => {
    b.addEventListener('click', () => {
      const res = engine.startCityAnnexation(me, b.dataset.cityAnnex);
      ctx.showToast(res.ok ? 'Annexation started' : (res.error || 'Cannot annex'), !res.ok);
      if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
    });
  });
}

// =========================================================================
// DEDICATED MARKET & DIRECT TRADES TAB
// =========================================================================
const RES_LABEL = Object.fromEntries(RES_META.map((r) => [r.key, r.label]));

export function renderMarketSheet(ctx) {
  const { engine, state, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const me = state.playerNationId;
  const mk = engine.getMarket();
  const econ = engine.state.economies[me];
  const sub = state.marketSubTab || 'market';
  const sel = state.marketRes && mk.resources.includes(state.marketRes) ? state.marketRes : 'fuel';
  state.marketRes = sel;
  const amt = state.marketAmt || 500;
  const wp = mk.warPressure;

  sheetTitle.textContent = 'Resource Market & Trades';
  sheetSub.textContent = plural(wp.totalWars, 'active war') + ' · Fee ' + mk.feePct + '% · Treasury $' + fmtNum(econ.resources.money || 0);
  sheetBackBtn.classList.add('hidden');

  const subBar =
    '<div class="chip-bar fit-tabs">' +
      '<button class="chip-btn' + (sub === 'market' ? ' active' : '') + '" data-mk-sub="market">Global Market</button>' +
      '<button class="chip-btn' + (sub === 'trades' ? ' active' : '') + '" data-mk-sub="trades">Direct Trades</button>' +
    '</div>';

  if (sub === 'market') {
    const price = mk.prices[sel];
    const base = mk.basePrices[sel];
    const chg = ((price / base) - 1) * 100;
    const buyCost = Math.ceil(price * amt * (1 + mk.feePct / 100));
    const sellRev = Math.floor(price * amt * (1 - mk.feePct / 100));

    sheetBody.innerHTML =
      subBar +
      '<div class="market-chart-box">' +
        '<div class="msg-head">' +
          '<div class="row-title">' + SVG[sel] + ' ' + escHtml(RES_LABEL[sel]) + ' · $' + price.toFixed(2) + '</div>' +
          '<span class="tag-pill ' + (chg > 5 ? 'red' : 'blue') + '">' + (chg >= 0 ? '+' : '') + chg.toFixed(1) + '% vs base</span>' +
        '</div>' +
        sparkline(mk.history[sel]) +
        '<div class="lot-bar">' +
          '<span class="lot-lbl">Lot</span>' +
          [[100, '100'], [500, '500'], [1000, '1K']].map(([v, lbl]) =>
            '<button class="lot-chip' + (amt === v ? ' active' : '') + '" data-mamt="' + v + '">' + lbl + '</button>'
          ).join('') +
        '</div>' +
        '<div class="btn-row" style="margin-top:0">' +
          '<button class="btn gold flex1" id="mBuyBtn">Buy ' + fmtNum(amt) + ' · $' + fmtNum(buyCost) + '</button>' +
          '<button class="btn primary flex1" id="mSellBtn">Sell ' + fmtNum(amt) + ' · $' + fmtNum(sellRev) + '</button>' +
        '</div>' +
        '<div class="row-sub" style="margin-top:6px">Stock: ' + fmtNum(econ.resources[sel] || 0) + ' · Treasury: $' + fmtNum(econ.resources.money || 0) + '</div>' +
        '<div class="market-driver">' + SVG.sword + '<span>War-pressure driver: <b>' + plural(wp.totalWars, 'active war') + '</b>' +
          (wp.priceModPct !== undefined ? ' · prices ' + (wp.priceModPct >= 0 ? '+' : '') + Number(wp.priceModPct).toFixed(1) + '%' : '') +
          ' · fee ' + mk.feePct + '%</span></div>' +
      '</div>' +
      '<div class="sec-title">Commodity Exchange</div>' +
      '<div class="card-list">' +
      mk.resources.map((r) => {
        const p = mk.prices[r];
        const c = ((p / mk.basePrices[r]) - 1) * 100;
        return '<button class="market-row' + (r === sel ? ' selected' : '') + '" data-mres="' + r + '" style="text-align:left;cursor:pointer">' +
          '<div>' +
            '<div class="row-title">' + SVG[r] + ' ' + escHtml(RES_LABEL[r]) + '</div>' +
            '<div class="row-sub">Owned: ' + fmtNum(econ.resources[r] || 0) + '</div>' +
          '</div>' +
          '<div style="text-align:right">' +
            '<span class="market-price">$' + p.toFixed(2) + '</span>' +
            '<span class="market-mod ' + (c >= 0 ? 'pos-txt' : 'neg-txt') + '">' + (c >= 0 ? '+' : '') + c.toFixed(1) + '%</span>' +
          '</div>' +
        '</button>';
      }).join('') +
      '</div>';

    sheetBody.querySelectorAll('[data-mres]').forEach((b) => {
      b.addEventListener('click', () => { state.marketRes = b.dataset.mres; ctx.renderActiveSheet(); });
    });
    sheetBody.querySelectorAll('[data-mamt]').forEach((b) => {
      b.addEventListener('click', () => { state.marketAmt = Number(b.dataset.mamt); ctx.renderActiveSheet(); });
    });
    sheetBody.querySelector('#mBuyBtn')?.addEventListener('click', () => {
      const res = engine.buyResource(me, sel, amt);
      ctx.showToast(res.ok ? 'Bought ' + fmtNum(amt) + ' ' + RES_LABEL[sel] + ' for $' + fmtNum(res.cost) : (res.error || 'Trade failed'), !res.ok);
      if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
    });
    sheetBody.querySelector('#mSellBtn')?.addEventListener('click', () => {
      const res = engine.sellResource(me, sel, amt);
      ctx.showToast(res.ok ? 'Sold ' + fmtNum(amt) + ' ' + RES_LABEL[sel] + ' for $' + fmtNum(res.revenue) : (res.error || 'Trade failed'), !res.ok);
      if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
    });
  } else {
    const nations = Object.values(engine.state.nations)
      .filter((n) => n.id !== me && engine.getRelation(me, n.id) !== 'war')
      .sort((a, b) => a.name.localeCompare(b.name));
    const partner = state.tradePartner && engine.state.nations[state.tradePartner] ? state.tradePartner : (nations[0]?.id || 'GBR');
    const offers = engine.getTradeOffers(me).slice(-10).reverse();

    sheetBody.innerHTML =
      subBar +
      '<div class="sec-title"><span>Bilateral Trade Offers</span>' +
        '<button class="btn gold sm" id="toggleTradeCompBtn">' + (state.tradeComposerOpen ? 'Close' : '+ New Trade Offer') + '</button>' +
      '</div>' +
      (state.tradeComposerOpen
        ? '<div class="composer-box trade-builder">' +
            '<div class="composer-title">Direct Trade Offer Builder</div>' +
            '<div class="field-stack">' +
              '<select id="tradePartnerSel" class="field-select">' +
                nations.map((n) => '<option value="' + n.id + '"' + (n.id === partner ? ' selected' : '') + '>' + escHtml(n.name) + ' (' + n.id + ') · ' + escHtml(engine.getRelation(me, n.id)) + '</option>').join('') +
              '</select>' +
              '<div class="stat-grid" style="margin-bottom:0">' +
                '<div><div class="stat-k" style="margin-bottom:4px">You Offer</div>' +
                  '<select id="tradeGiveRes" class="field-select" style="margin-bottom:4px">' + RES_META.map((r) => '<option value="' + r.key + '"' + (r.key === 'money' ? ' selected' : '') + '>' + r.label + '</option>').join('') + '</select>' +
                  '<input id="tradeGiveAmt" class="field-input" type="number" min="50" step="50" value="1000">' +
                '</div>' +
                '<div><div class="stat-k" style="margin-bottom:4px">You Request</div>' +
                  '<select id="tradeWantRes" class="field-select" style="margin-bottom:4px">' + RES_META.map((r) => '<option value="' + r.key + '"' + (r.key === 'fuel' ? ' selected' : '') + '>' + r.label + '</option>').join('') + '</select>' +
                  '<input id="tradeWantAmt" class="field-input" type="number" min="50" step="50" value="500">' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<button class="btn gold flex1" id="sendTradeOfferBtn" style="width:100%">Send Trade Offer</button>' +
          '</div>'
        : '') +
      '<div class="card-list">' +
      (offers.length === 0
        ? '<div class="row-sub">No direct trades yet. Tap "+ New Trade Offer" above to propose a bilateral resource swap.</div>'
        : offers.map((o) =>
            '<div class="msg-card">' +
              '<div class="msg-head">' +
                '<span class="msg-from">' + escHtml(o.fromId) + ' ↔ ' + escHtml(o.toId) + '</span>' +
                '<span class="tag-pill ' + (o.status === 'accepted' ? 'ally' : 'red') + '">' + escHtml(o.status) + '</span>' +
              '</div>' +
              '<div class="row-sub">Give: ' + escHtml(fmtCost(o.give)) + ' · Want: ' + escHtml(fmtCost(o.want)) + '</div>' +
            '</div>'
          ).join('')) +
      '</div>';

    sheetBody.querySelector('#toggleTradeCompBtn')?.addEventListener('click', () => {
      state.tradeComposerOpen = !state.tradeComposerOpen;
      ctx.renderActiveSheet();
    });
    sheetBody.querySelector('#tradePartnerSel')?.addEventListener('change', (e) => { state.tradePartner = e.target.value; });
    sheetBody.querySelector('#sendTradeOfferBtn')?.addEventListener('click', () => {
      const to = sheetBody.querySelector('#tradePartnerSel').value;
      const gRes = sheetBody.querySelector('#tradeGiveRes').value;
      const gAmt = Number(sheetBody.querySelector('#tradeGiveAmt').value) || 0;
      const wRes = sheetBody.querySelector('#tradeWantRes').value;
      const wAmt = Number(sheetBody.querySelector('#tradeWantAmt').value) || 0;
      const res = engine.proposeTrade(me, to, { [gRes]: gAmt }, { [wRes]: wAmt });
      ctx.showToast(res.ok ? (res.accepted ? to + ' accepted trade!' : (res.reason || to + ' declined')) : (res.error || 'Trade error'), !res.ok || !res.accepted);
      if (res.ok) { state.tradeComposerOpen = false; ctx.refreshAll(); ctx.saveGame(); }
    });
  }

  sheetBody.querySelectorAll('[data-mk-sub]').forEach((b) => {
    b.addEventListener('click', () => { state.marketSubTab = b.dataset.mkSub; ctx.renderActiveSheet(); });
  });
}

// =========================================================================
// DIPLO HUB — Nations | Coalitions (+ Create) | Inbox | Intel | War Room
// =========================================================================
const DIPLO_TABS = [
  ['nations', 'Nations'],
  ['coalitions', 'Coalitions'],
  ['inbox', 'Inbox'],
  ['intel', 'Intel'],
  ['warroom', 'War Room'],
];

export function renderDiploSheet(ctx) {
  const { engine, state, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const me = state.playerNationId;
  const sub = state.diploSubTab || 'nations';
  sheetBackBtn.classList.add('hidden');

  const tabBar =
    '<div class="chip-bar fit-tabs diplo-tabs" role="tablist" aria-label="Diplomacy sections">' +
    DIPLO_TABS.map(([id, lbl]) =>
      '<button class="chip-btn' + (sub === id ? ' active' : '') + '" data-diplo-tab="' + id + '">' + lbl + '</button>'
    ).join('') +
    '</div>';

  if (sub === 'nations') {
    sheetTitle.textContent = 'Diplomacy · Nations';
    sheetSub.textContent = 'Relations, Right of Way, Trade & War Declarations';
    const q = (state.nationsSearch || '').trim().toLowerCase();
    const priority = ['RUS', 'CHN', 'IND', 'IRN', 'UKR', 'GBR', 'FRA', 'DEU', 'JPN', 'KOR', 'PRK', 'ISR', 'SAU', 'TUR', 'BRA', 'CAN', 'MEX', 'POL', 'TWN', 'CUB'];
    const nf = state.nationsFilter || 'all';
    const isMajor = (n) => Boolean(n.isSuperpower || n.isSupportivePower || priority.includes(n.id));
    const allNations = Object.values(engine.state.nations)
      .filter((n) => n.id !== me && (!q || n.name.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)))
      .filter((n) => nf === 'wars' ? engine.getRelation(me, n.id) === 'war'
        : nf === 'allies' ? engine.getRelation(me, n.id) === 'coalition'
        : nf === 'major' ? isMajor(n) : true)
      .sort((a, b) => {
        const ra = engine.getRelation(me, a.id) === 'war' ? -2 : (priority.includes(a.id) ? -1 : 0);
        const rb = engine.getRelation(me, b.id) === 'war' ? -2 : (priority.includes(b.id) ? -1 : 0);
        if (ra !== rb) return ra - rb;
        return (b.powerIndex || 0) - (a.powerIndex || 0);
      })
      .slice(0, 32);

    const peaceOffers = engine.getPeaceOffers(me).filter((o) => o.toId === me);

    sheetBody.innerHTML =
      tabBar +
      '<div class="field-stack">' +
        '<input id="nationsSearchInp" class="field-input" type="search" placeholder="Search nation by name or code (e.g. Germany, JPN)…" value="' + escHtml(state.nationsSearch || '') + '">' +
      '</div>' +
      '<div class="chip-bar fit-tabs nation-filter-bar" role="tablist" aria-label="Nation filters">' +
        [['all', 'All'], ['wars', 'Wars'], ['allies', 'Allies'], ['major', 'Major']].map(([id, lbl]) =>
          '<button class="chip-btn' + (nf === id ? ' active' : '') + '" data-nation-filter="' + id + '">' + lbl + '</button>').join('') +
      '</div>' +
      (peaceOffers.length
        ? '<div class="sec-title">Incoming Peace Offers</div>' + peaceOffers.map((o) =>
            '<div class="msg-card" style="margin-bottom:6px"><div class="row-title">Peace Proposal from ' + escHtml(o.fromId) + '</div>' +
            '<div class="btn-row"><button class="btn ally sm flex1" data-acc-peace="' + escHtml(o.fromId) + '">Accept Peace</button><button class="btn danger sm flex1" data-rej-peace="' + escHtml(o.fromId) + '">Reject</button></div></div>'
          ).join('')
        : '') +
      (allNations.length === 0 ? '<div class="row-sub">No nations match this search or filter.</div>' : '') +
      '<div class="card-list">' +
      allNations.map((n) => {
        const rel = engine.getRelation(me, n.id);
        const relCls = rel === 'war' ? 'red' : rel === 'coalition' ? 'ally' : rel === 'right_of_way' ? 'blue' : '';
        const relLbl = rel === 'right_of_way' ? 'Right of Way' : rel === 'coalition' ? 'Coalition' : rel === 'war' ? 'At War' : 'Peace';
        return '<div class="city-card">' +
          '<div class="city-card-head">' +
            '<div>' +
              '<div class="row-title">' + escHtml(n.name) + ' <span class="tag-pill">' + n.id + '</span></div>' +
              '<div class="row-sub">Power Index ' + Math.round(n.powerIndex || 50) + (n.coalitionId ? ' · ' + escHtml(engine.state.coalitions[n.coalitionId]?.shortName || n.coalitionId) : '') + '</div>' +
            '</div>' +
            '<span class="tag-pill ' + relCls + '">' + relLbl + '</span>' +
          '</div>' +
          '<div class="dip-tiles">' +
            (rel === 'war'
              ? '<button class="dip-tile t-peace" data-dip-peace="' + n.id + '">' + UI_SVG.peace + '<span>Peace</span></button>'
              : '<button class="dip-tile t-war" data-dip-war="' + n.id + '">' + SVG.sword + '<span>War</span></button>') +
            (rel !== 'war' && rel !== 'coalition'
              ? '<button class="dip-tile t-row' + (rel === 'right_of_way' ? ' on' : '') + '" data-dip-row="' + n.id + '" data-row-on="' + (rel === 'right_of_way' ? '0' : '1') + '">' + UI_SVG.row + '<span>' + (rel === 'right_of_way' ? 'Revoke RoW' : 'Right of Way') + '</span></button>'
              : '') +
            (rel !== 'war' ? '<button class="dip-tile t-trade" data-dip-trade="' + n.id + '">' + UI_SVG.trade + '<span>Trade</span></button>' : '') +
            '<button class="dip-tile" data-dip-msg="' + n.id + '">' + UI_SVG.message + '<span>Message</span></button>' +
          '</div>' +
        '</div>';
      }).join('') +
      '</div>';

    sheetBody.querySelector('#nationsSearchInp')?.addEventListener('input', (e) => {
      state.nationsSearch = e.target.value;
      const pos = e.target.selectionStart;
      ctx.renderActiveSheet();
      const again = sheetBody.querySelector('#nationsSearchInp');
      if (again) { again.focus({ preventScroll: true }); try { again.setSelectionRange(pos, pos); } catch (_) {} }
    });
    sheetBody.querySelectorAll('[data-nation-filter]').forEach((b) => {
      b.addEventListener('click', () => { state.nationsFilter = b.dataset.nationFilter; ctx.renderActiveSheet(); });
    });
    sheetBody.querySelectorAll('[data-dip-msg]').forEach((b) => {
      b.addEventListener('click', () => {
        state.commsRecipient = b.dataset.dipMsg;
        state.diploSubTab = 'inbox';
        ctx.renderActiveSheet();
      });
    });
    sheetBody.querySelectorAll('[data-dip-trade]').forEach((b) => {
      b.addEventListener('click', () => {
        state.tradePartner = b.dataset.dipTrade;
        state.marketSubTab = 'trades';
        state.tradeComposerOpen = true;
        ctx.openSheet('market');
      });
    });
    sheetBody.querySelectorAll('[data-dip-row]').forEach((b) => {
      b.addEventListener('click', () => {
        const on = b.dataset.rowOn === '1';
        const res = engine.setRightOfWay(me, b.dataset.dipRow, on);
        ctx.showToast(res.ok ? (on ? 'Right of Way & Shared Map granted to ' + b.dataset.dipRow : 'Right of Way revoked for ' + b.dataset.dipRow) : (res.error || 'Failed'), !res.ok);
        if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
      });
    });
    sheetBody.querySelectorAll('[data-dip-war]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.declareWar(me, b.dataset.dipWar);
        ctx.showToast(res.ok ? 'War declared on ' + b.dataset.dipWar : (res.error || 'Cannot declare war'), !res.ok);
        if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
      });
    });
    sheetBody.querySelectorAll('[data-dip-peace]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.proposePeace(me, b.dataset.dipPeace);
        ctx.showToast(res.ok ? 'Peace offered to ' + b.dataset.dipPeace : (res.error || 'Failed'), !res.ok);
        if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
      });
    });
    sheetBody.querySelectorAll('[data-acc-peace]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.acceptPeace(me, b.dataset.accPeace);
        ctx.showToast(res.ok ? 'Peace treaty signed with ' + b.dataset.accPeace : (res.error || 'Failed'), !res.ok);
        if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
      });
    });
    sheetBody.querySelectorAll('[data-rej-peace]').forEach((b) => {
      b.addEventListener('click', () => {
        engine.rejectPeace(me, b.dataset.rejPeace);
        ctx.refreshAll(); ctx.saveGame();
      });
    });
  } else if (sub === 'coalitions') {
    const myNation = engine.state.nations[me];
    const myCoal = myNation?.coalitionId ? engine.state.coalitions[myNation.coalitionId] : null;
    sheetTitle.textContent = 'Coalitions';
    sheetSub.textContent = myCoal ? (myCoal.name + ' · Shared Vision & 10% Reserve') : 'Join or create a strategic alliance';

    sheetBody.innerHTML =
      tabBar +
      '<div class="sec-title"><span>Alliance Command</span>' +
        '<button class="btn gold sm" id="toggleCoalCompBtn">' + (state.coalComposerOpen ? 'Close' : '+ Create Coalition') + '</button>' +
      '</div>' +
      (state.coalComposerOpen
        ? '<div class="composer-box">' +
            '<div class="composer-title">Found New Coalition</div>' +
            (myCoal
              ? '<div class="row-sub" style="margin-bottom:8px;color:#ffd47d">You are currently in <b>' + escHtml(myCoal.name) + '</b>. Leave your current coalition first to found a new alliance.</div>' +
                '<button class="btn danger sm" id="leaveBeforeCreateBtn">Leave ' + escHtml(myCoal.shortName || myCoal.name) + ' (50% Refund)</button>'
              : '<div class="field-stack">' +
                  '<input id="coalNameInp" class="field-input" type="text" maxlength="48" placeholder="Coalition Name (e.g. Atlantic Shield Pact)">' +
                  '<input id="coalTagInp" class="field-input" type="text" maxlength="14" placeholder="Short Tag / Code (e.g. ATLS)">' +
                  '<textarea id="coalDescInp" class="field-area" placeholder="Charter & strategic objectives…"></textarea>' +
                '</div>' +
                '<button class="btn gold flex1" id="createCoalSubmitBtn" style="width:100%">Create Coalition as Leader</button>') +
          '</div>'
        : '') +
      (myCoal
        ? '<div class="country-banner" style="border-left-color:var(--green)">' +
            '<div><div class="cb-name">' + escHtml(myCoal.name) + ' (' + escHtml(myCoal.shortName) + ')</div>' +
            '<div class="cb-sub">Leader: ' + escHtml(myCoal.leaderId) + ' · ' + plural(myCoal.members.length, 'member') + ' · Reserve $' + fmtNum(myCoal.reserve?.money || 0) + '</div></div>' +
            '<button class="btn danger sm" id="leaveCoalBtn">Leave</button>' +
          '</div>' +
          (() => {
            const resv = myCoal.reserve?.money || 0;
            const pct = Math.max(3, Math.min(100, Math.round((resv / 50000) * 100)));
            return '<div class="reserve-bar"><div class="prog-meta"><span>Coalition Debt Reserve</span><span>$' + fmtNum(resv) + ' · 10% daily member contribution</span></div>' +
              '<div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div></div>';
          })() +
          (() => {
            const apps = Object.values(myCoal.pendingApplications || {});
            if (!apps.length) return '';
            const isLeader = myCoal.leaderId === me;
            return '<div class="sec-title">Pending Applications (' + apps.length + ')</div><div class="coal-votes">' + apps.map((ap) => {
              const votes = ap.votes || {};
              const yes = Object.values(votes).filter(Boolean).length;
              const voted = votes[me] !== undefined;
              return '<div class="coal-vote-row"><div class="row-main"><div class="row-title">' + escHtml(engine.state.nations[ap.applicantId]?.name || ap.applicantId) + '</div>' +
                '<div class="row-sub">Applied Day ' + (ap.appliedDay || 1) + ' · ' + yes + ' approve · ' + (ap.leaderApproved ? 'Leader approved' : 'Awaiting leader') + (voted ? ' · Your vote: ' + (votes[me] ? 'Approve' : 'Reject') : '') + '</div></div>' +
                '<div class="coal-vote-actions">' +
                  (isLeader && !ap.leaderApproved ? '<button class="btn gold" data-coal-approve="' + escHtml(ap.applicantId) + '">Approve</button>' : '') +
                  (!voted ? '<button class="btn ally" data-coal-vote="' + escHtml(ap.applicantId) + '" data-vote-yes="1">Vote Yes</button><button class="btn danger" data-coal-vote="' + escHtml(ap.applicantId) + '" data-vote-yes="0">Vote No</button>' : '') +
                '</div></div>';
            }).join('') + '</div>';
          })()
        : '') +
      '<div class="sec-title">World Coalitions (' + Object.keys(engine.state.coalitions).length + ')</div>' +
      '<div class="card-list">' +
      Object.values(engine.state.coalitions).map((c) => {
        const isMine = myCoal && myCoal.id === c.id;
        return '<div class="city-card">' +
          '<div class="city-card-head">' +
            '<div>' +
              '<div class="row-title">' + escHtml(c.name) + ' <span class="tag-pill">' + escHtml(c.shortName || c.id) + '</span>' + (isMine ? '<span class="tag-pill ally">Member</span>' : '') + '</div>' +
              '<div class="row-sub">Leader: ' + escHtml(c.leaderId) + ' · Reserve $' + fmtNum(c.reserve?.money || 0) + '</div>' +
              (c.description ? '<div class="row-sub">' + escHtml(c.description) + '</div>' : '') +
            '</div>' +
            (!myCoal ? '<button class="btn primary sm" data-apply-coal="' + escHtml(c.id) + '">Apply</button>' : '') +
          '</div>' +
          '<div class="pill-row" style="margin-bottom:0">' +
            c.members.slice(0, 10).map((m) => '<span class="tag-pill' + (m === c.leaderId ? ' gold' : '') + '">' + m + '</span>').join('') +
            (c.members.length > 10 ? '<span class="tag-pill">+' + (c.members.length - 10) + '</span>' : '') +
          '</div>' +
        '</div>';
      }).join('') +
      '</div>';

    sheetBody.querySelector('#toggleCoalCompBtn')?.addEventListener('click', () => {
      state.coalComposerOpen = !state.coalComposerOpen;
      ctx.renderActiveSheet();
    });
    sheetBody.querySelector('#leaveBeforeCreateBtn')?.addEventListener('click', () => {
      const res = engine.leaveCoalition(me);
      ctx.showToast(res.ok ? 'Left coalition — you can now create a new one' : (res.error || 'Error'), !res.ok);
      if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
    });
    sheetBody.querySelector('#leaveCoalBtn')?.addEventListener('click', () => {
      const res = engine.leaveCoalition(me);
      ctx.showToast(res.ok ? 'Exited coalition (50% reserve refunded)' : (res.error || 'Error'), !res.ok);
      if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
    });
    sheetBody.querySelector('#createCoalSubmitBtn')?.addEventListener('click', () => {
      const name = sheetBody.querySelector('#coalNameInp')?.value || '';
      const shortName = sheetBody.querySelector('#coalTagInp')?.value || '';
      const description = sheetBody.querySelector('#coalDescInp')?.value || '';
      const res = engine.createCoalition(me, { name, shortName, description });
      ctx.showToast(res.ok ? 'Coalition "' + res.coalition.name + '" founded!' : (res.error || 'Could not create coalition'), !res.ok);
      if (res.ok) { state.coalComposerOpen = false; ctx.refreshAll(); ctx.saveGame(); }
    });
    sheetBody.querySelectorAll('[data-coal-vote]').forEach((b) => {
      b.addEventListener('click', () => {
        const coalId = engine.state.nations[me]?.coalitionId;
        const res = engine.castCoalitionVote(coalId, b.dataset.coalVote, me, b.dataset.voteYes === '1');
        ctx.showToast(res && res.ok === false ? (res.error || 'Vote failed') : 'Vote recorded on ' + b.dataset.coalVote, Boolean(res && res.ok === false));
        ctx.refreshAll(); ctx.saveGame();
      });
    });
    sheetBody.querySelectorAll('[data-coal-approve]').forEach((b) => {
      b.addEventListener('click', () => {
        const coalId = engine.state.nations[me]?.coalitionId;
        const res = engine.approveCoalitionApplication(coalId, b.dataset.coalApprove, me);
        ctx.showToast(res && res.ok === false ? (res.error || 'Approval failed') : 'Application approved for ' + b.dataset.coalApprove, Boolean(res && res.ok === false));
        ctx.refreshAll(); ctx.saveGame();
      });
    });
    sheetBody.querySelectorAll('[data-apply-coal]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.applyToCoalition(me, b.dataset.applyCoal);
        ctx.showToast(res.ok ? 'Coalition application submitted' : (res.error || 'Cannot apply'), !res.ok);
        if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
      });
    });
  } else if (sub === 'inbox') {
    sheetTitle.textContent = 'Diplomatic Inbox';
    sheetSub.textContent = 'Private bilateral & coalition encrypted dispatches';
    const myCoalId = engine.state.nations[me]?.coalitionId || null;
    const majorTargets = ['RUS', 'CHN', 'IND', 'IRN', 'GBR', 'FRA', 'DEU', 'UKR', 'JPN', 'ISR', 'SAU', 'BRA'].filter((x) => x !== me);
    const rec = state.commsRecipient || (myCoalId ? 'COALITION' : majorTargets[0]);
    const msgs = (engine.state.unMessages || []).filter((m) =>
      m.scope === 'public' || m.senderId === me || m.recipientId === me || (m.scope === 'coalition' && m.coalitionId === myCoalId)
    ).slice().reverse();

    sheetBody.innerHTML =
      tabBar +
      '<div class="composer-box">' +
        '<div class="composer-title">Send Encrypted Dispatch</div>' +
        '<div class="field-stack">' +
          '<select id="commsTargetSel" class="field-select">' +
            (myCoalId ? '<option value="COALITION"' + (rec === 'COALITION' ? ' selected' : '') + '>Coalition Channel (' + escHtml(engine.state.coalitions[myCoalId]?.shortName || myCoalId) + ')</option>' : '') +
            '<option value="GLOBAL"' + (rec === 'GLOBAL' ? ' selected' : '') + '>UN Security Council Floor</option>' +
            majorTargets.map((iso) => '<option value="' + iso + '"' + (rec === iso ? ' selected' : '') + '>Private: ' + escHtml(engine.state.nations[iso]?.name || iso) + ' (' + iso + ')</option>').join('') +
          '</select>' +
          '<input id="commsInput" class="field-input" type="text" placeholder="Type encrypted diplomatic message…">' +
        '</div>' +
        '<button id="commsSendBtn" class="btn primary flex1" style="width:100%">' + SVG.send + ' Send Dispatch</button>' +
      '</div>' +
      '<div class="card-list">' +
      (msgs.length === 0
        ? '<div class="row-sub">No messages yet.</div>'
        : msgs.slice(0, 25).map((m) =>
            '<div class="msg-card">' +
              '<div class="msg-head"><span class="msg-from">' + escHtml(m.senderId) + ' → ' + escHtml(m.scope === 'coalition' ? 'Coalition' : m.scope === 'bilateral' ? (m.recipientId || 'Direct') : 'UN Floor') + '</span><span class="msg-time">Day ' + (m.day || 1) + '</span></div>' +
              '<div class="msg-body">' + escHtml(m.body || m.text || '') + '</div>' +
            '</div>'
          ).join('')) +
      '</div>';

    sheetBody.querySelector('#commsTargetSel')?.addEventListener('change', (e) => { state.commsRecipient = e.target.value; });
    sheetBody.querySelector('#commsSendBtn')?.addEventListener('click', () => {
      const target = sheetBody.querySelector('#commsTargetSel').value;
      const text = (sheetBody.querySelector('#commsInput').value || '').trim();
      if (!text) return;
      const payload = target === 'COALITION'
        ? { senderId: me, scope: 'coalition', coalitionId: myCoalId, body: text }
        : target === 'GLOBAL'
          ? { senderId: me, scope: 'public', body: text }
          : { senderId: me, scope: 'bilateral', recipientId: target, body: text };
      const res = engine.postUNMessage(payload);
      ctx.showToast(res.ok ? 'Dispatch transmitted' : (res.error || 'Send failed'), !res.ok);
      if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
    });
  } else if (sub === 'intel') {
    const types = engine.getAgentTypes();
    const agents = engine.getAgents(me);
    const targets = Object.values(engine.state.nations).filter((n) => n.id !== me)
      .sort((a, b) => (engine.getRelation(me, a.id) === 'war' ? -1 : 0) - (engine.getRelation(me, b.id) === 'war' ? -1 : 0) || a.name.localeCompare(b.name));
    const selTarget = state.intelTarget && engine.state.nations[state.intelTarget] ? state.intelTarget : (targets[0]?.id || 'IRN');
    sheetTitle.textContent = 'Intelligence & Agents';
    sheetSub.textContent = plural(agents.length, 'active agent') + ' · Recon, Sabotage & Economic Spy';

    sheetBody.innerHTML =
      tabBar +
      '<div class="composer-box">' +
        '<div class="composer-title">Deploy Covert Operative</div>' +
        '<div class="field-stack">' +
          '<select id="intelTargetSel" class="field-select">' +
            targets.slice(0, 60).map((n) => '<option value="' + n.id + '"' + (n.id === selTarget ? ' selected' : '') + '>' + escHtml(n.name) + ' (' + n.id + ') · ' + escHtml(engine.getRelation(me, n.id)) + '</option>').join('') +
          '</select>' +
        '</div>' +
        '<div class="card-list">' +
          Object.entries(types).map(([id, t]) =>
            '<div class="row-card"><div class="row-main"><div class="row-title">' + escHtml(t.name) + '</div>' +
            '<div class="row-sub">$' + fmtNum(t.deployCost) + ' · $' + fmtNum(t.dailyUpkeep) + '/d · ' + escHtml(t.desc) + '</div></div>' +
            '<button class="btn gold sm" data-deploy-agent="' + id + '">Deploy</button></div>'
          ).join('') +
        '</div>' +
      '</div>' +
      '<div class="sec-title">Active Operatives (' + agents.length + ')</div>' +
      '<div class="card-list">' +
      (agents.length === 0
        ? '<div class="row-sub">No agents deployed yet. Recon reveals enemy units through Fog of War.</div>'
        : agents.map((a) =>
            '<div class="row-card"><div class="row-main"><div class="row-title">' + escHtml(types[a.type]?.name || a.type) + ' · ' + escHtml(a.targetId) + '</div>' +
            '<div class="row-sub">' + escHtml(a.lastReport || 'Infiltrating…') + '</div></div>' +
            '<button class="btn danger sm" data-recall-agent="' + escHtml(a.id) + '">Recall</button></div>'
          ).join('')) +
      '</div>';

    sheetBody.querySelector('#intelTargetSel')?.addEventListener('change', (e) => { state.intelTarget = e.target.value; });
    sheetBody.querySelectorAll('[data-deploy-agent]').forEach((b) => {
      b.addEventListener('click', () => {
        const tgt = sheetBody.querySelector('#intelTargetSel').value;
        const res = engine.deployAgent(me, tgt, b.dataset.deployAgent);
        ctx.showToast(res.ok ? 'Agent deployed to ' + tgt : (res.error || 'Deployment failed'), !res.ok);
        if (res.ok) { ctx.refreshAll(); ctx.saveGame(); }
      });
    });
    sheetBody.querySelectorAll('[data-recall-agent]').forEach((b) => {
      b.addEventListener('click', () => {
        engine.recallAgent(me, b.dataset.recallAgent);
        ctx.showToast('Agent recalled');
        ctx.refreshAll(); ctx.saveGame();
      });
    });
  } else {
    const wars = (engine.state.activeWars || []).filter((w) => w.active);
    const escs = Object.values(engine.state.escalations || {});
    sheetTitle.textContent = 'War Room & Flashpoints';
    sheetSub.textContent = plural(wars.length, 'active conflict') + ' · Tension ' + Math.round(engine.state.globalTension || 0) + '/100';

    sheetBody.innerHTML =
      tabBar +
      '<div class="sec-title">Active Wars</div>' +
      '<div class="card-list">' +
      (wars.length === 0
        ? '<div class="row-sub">No active wars.</div>'
        : wars.map((w) =>
            '<div class="row-card"><div class="row-main"><div class="row-title">' + escHtml(w.name || (w.aggressor + ' vs ' + w.defender)) + '</div>' +
            '<div class="row-sub">Day ' + (w.startedDay || 1) + ' · ' + escHtml(w.aggressor) + ' vs ' + escHtml(w.defender) + '</div></div>' +
            '<span class="tag-pill red">Active</span></div>'
          ).join('')) +
      '</div>' +
      '<div class="sec-title">Global Flashpoint Escalations</div>' +
      '<div class="card-list">' +
      escs.map((e) =>
        '<div class="row-card"><div class="row-main"><div class="row-title">' + escHtml(e.name) + '</div>' +
        '<div class="row-sub">' + (e.triggered ? 'Triggered Day ' + e.triggeredDay : 'Min Day ' + e.minDay + ' · Tension ≥ ' + e.tensionThreshold) + '</div></div>' +
        '<span class="tag-pill ' + (e.triggered ? 'red' : 'gold') + '">' + (e.triggered ? 'LIVE' : 'WATCH') + '</span></div>'
      ).join('') +
      '</div>';
  }

  sheetBody.querySelectorAll('[data-diplo-tab]').forEach((b) => {
    b.addEventListener('click', () => { state.diploSubTab = b.dataset.diploTab; ctx.renderActiveSheet(); });
  });
}

export const renderCoalitionSheet = renderDiploSheet;

// =========================================================================
// WORLD NEWSPAPER TAB — Filter + Write Article Composer
// =========================================================================
export function renderCommsSheet(ctx) {
  const { engine, state, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const me = state.playerNationId;
  const filter = state.newsFilter || 'all';
  const allNews = (engine.state.newspaper || []).slice().reverse();
  const dayF = state.newsDayFilter || 'all';
  const days = [...new Set(allNews.map((n) => n.day || 1))].sort((a, b) => b - a).slice(0, 6);
  const filtered = allNews.filter((n) => dayF === 'all' || String(n.day || 1) === String(dayF)).filter((n) => {
    if (filter === 'all') return true;
    if (filter === 'war') return n.category === 'war';
    if (filter === 'economy') return n.category === 'economy';
    return n.category === 'diplomacy' || n.category === 'world' || !['war', 'economy'].includes(n.category);
  });

  sheetTitle.textContent = 'World Newspaper';
  sheetSub.textContent = plural(allNews.length, 'published dispatch', 'published dispatches') + ' · Day ' + engine.clock.getDay();
  sheetBackBtn.classList.add('hidden');

  const clk = engine.clock.getSnapshot ? engine.clock.getSnapshot() : { day: engine.clock.getDay(), hour: 0 };
  sheetBody.innerHTML =
    '<div class="news-masthead">' +
      '<div class="nm-kicker">Operation Cold War · Military Wire</div>' +
      '<div class="nm-title">World Newspaper</div>' +
      '<div class="nm-sub">Day ' + clk.day + ' · ' + String(clk.hour || 0).padStart(2, '0') + ':00 · ' + plural(allNews.length, 'dispatch', 'dispatches') + '</div>' +
    '</div>' +
    '<div class="chip-bar fit-tabs">' +
      [['all', 'All News'], ['world', 'World'], ['economy', 'Economy'], ['war', 'War']].map(([id, lbl]) =>
        '<button class="chip-btn' + (filter === id ? ' active' : '') + '" data-news-f="' + id + '">' + lbl + '</button>'
      ).join('') +
    '</div>' +
    (days.length > 1
      ? '<div class="chip-bar' + (days.length > 4 ? ' scroll-cue' : '') + '" aria-label="Day filter">' +
          '<button class="chip-btn' + (dayF === 'all' ? ' active' : '') + '" data-news-day="all">All Days</button>' +
          days.map((d) => '<button class="chip-btn' + (String(dayF) === String(d) ? ' active' : '') + '" data-news-day="' + d + '">Day ' + d + '</button>').join('') +
        '</div>'
      : '') +
    '<div class="sec-title"><span>Global Press Wire</span>' +
      '<button class="btn gold" id="toggleNewsCompBtn" aria-expanded="' + Boolean(state.newsComposerOpen) + '">' + (state.newsComposerOpen ? 'Close Composer' : '+ Write Article') + '</button>' +
    '</div>' +
    (state.newsComposerOpen
      ? '<div class="composer-box">' +
          '<div class="composer-title">Publish Newspaper Article</div>' +
          '<div class="field-stack">' +
            '<input id="artHeadlineInp" class="field-input" type="text" maxlength="110" placeholder="Article Headline (e.g. Washington Announces Strategic Reserve)…">' +
            '<select id="artTagSel" class="field-select">' +
              '<option value="Official Statement">Official Statement</option>' +
              '<option value="Warning">Warning</option>' +
              '<option value="Sanctions">Sanctions</option>' +
              '<option value="Alliance Call">Alliance Call</option>' +
              '<option value="Propaganda">Propaganda</option>' +
            '</select>' +
            '<textarea id="artBodyInp" class="field-area" placeholder="Write your official press release, warning, or propaganda dispatch…"></textarea>' +
            '<label class="check-row"><input id="artAnonChk" type="checkbox"> Publish Anonymously (hide ' + escHtml(me) + ' state seal)</label>' +
          '</div>' +
          '<button class="btn gold flex1" id="publishArtBtn" style="width:100%">Publish Article</button>' +
        '</div>'
      : '') +
    '<div class="card-list">' +
    (filtered.length === 0
      ? '<div class="row-sub">No articles in this category yet.</div>'
      : filtered.slice(0, 30).map((n) => {
          const breaking = n.severity === 'critical' || n.severity === 'breaking' || (n.category === 'war' && n.severity === 'high' && !n.authorId);
          return '<div class="msg-card' + (breaking ? ' breaking' : '') + '">' +
            '<div class="msg-head">' +
              '<span>' + (breaking ? '<span class="breaking-tag">Breaking</span>' : '') + '<span class="tag-pill ' + (n.category === 'war' ? 'red' : n.category === 'economy' ? 'gold' : 'blue') + '">' + escHtml(n.tag || n.category || 'WORLD') + '</span></span>' +
              '<span class="msg-time">' + (n.anonymous ? 'Anonymous · ' : n.authorId ? escHtml(n.authorId) + ' · ' : '') + 'Day ' + (n.day || 1) + ' · ' + String(n.hour || 0).padStart(2, '0') + ':00</span>' +
            '</div>' +
            '<div class="row-title" style="margin-top:5px">' + escHtml(n.headline) + '</div>' +
            '<div class="msg-body">' + escHtml(n.body) + '</div>' +
          '</div>';
        }).join('')) +
    '</div>';

  sheetBody.querySelectorAll('[data-news-day]').forEach((b) => {
    b.addEventListener('click', () => { state.newsDayFilter = b.dataset.newsDay; ctx.renderActiveSheet(); });
  });
  sheetBody.querySelectorAll('[data-news-f]').forEach((b) => {
    b.addEventListener('click', () => { state.newsFilter = b.dataset.newsF; ctx.renderActiveSheet(); });
  });
  sheetBody.querySelector('#toggleNewsCompBtn')?.addEventListener('click', () => {
    state.newsComposerOpen = !state.newsComposerOpen;
    ctx.renderActiveSheet();
  });
  sheetBody.querySelector('#publishArtBtn')?.addEventListener('click', () => {
    const headline = (sheetBody.querySelector('#artHeadlineInp')?.value || '').trim();
    const body = (sheetBody.querySelector('#artBodyInp')?.value || '').trim();
    const tag = sheetBody.querySelector('#artTagSel')?.value || 'Official Statement';
    const anonymous = Boolean(sheetBody.querySelector('#artAnonChk')?.checked);
    if (headline.length < 3) {
      ctx.showToast('Enter a headline (at least 3 characters)', true);
      return;
    }
    const category = tag === 'Sanctions' ? 'economy' : tag === 'Warning' ? 'war' : 'diplomacy';
    engine.publishArticle({
      category,
      tag,
      authorId: me,
      anonymous,
      severity: 'high',
      headline,
      body: body || headline,
      nationsInvolved: anonymous ? [] : [me],
    });
    state.newsComposerOpen = false;
    state.newsFilter = 'all';
    ctx.showToast('Article published to World Newspaper');
    ctx.refreshAll();
    ctx.saveGame();
  });
}

export function renderWarRoomSheet(ctx) {
  ctx.state.diploSubTab = 'warroom';
  return renderDiploSheet(ctx);
}

// =========================================================================
// MAP LAYERS, NATION SWITCH & RESTART MATCH (INLINE STEEL CONFIRM)
// =========================================================================
export function renderMapSettingsSheet(ctx) {
  const { engine, state, leaderRoster, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  sheetTitle.textContent = 'Command Menu & Map';
  sheetSub.textContent = 'Map Overlays · Active Nation · Match Controls';
  sheetBackBtn.classList.add('hidden');

  sheetBody.innerHTML =
    '<div class="sec-title">Map Overlay Mode</div>' +
    '<div class="seg-switch" role="radiogroup" aria-label="Map overlay">' +
      '<button class="btn flex1' + (state.view === 'political' ? ' gold' : '') + '" id="viewPolBtn">Political</button>' +
      '<button class="btn flex1' + (state.view === 'tactical' ? ' gold' : '') + '" id="viewTacBtn">Tactical</button>' +
      '<button class="btn flex1' + (state.view === 'terrain' ? ' gold' : '') + '" id="viewTerBtn">Terrain</button>' +
    '</div>' +
    '<div class="sec-title">Map Layers</div>' +
    '<div class="btn-row">' +
      '<button class="btn flex1' + (state.layers.routes ? ' primary' : '') + '" id="togRoutesBtn">Roads &amp; Sea Lanes</button>' +
      '<button class="btn flex1' + (state.layers.cities ? ' primary' : '') + '" id="togCitiesBtn">Cities</button>' +
    '</div>' +
    '<div class="sec-title">Switch Active Nation</div>' +
    '<div class="nation-grid">' +
      Object.entries(leaderRoster).map(([iso, info]) =>
        '<button class="btn' + (state.playerNationId === iso ? ' primary' : '') + '" data-sw-nation="' + iso + '" aria-pressed="' + (state.playerNationId === iso) + '">' + UI_SVG.flag + ' ' + iso + ' · ' + escHtml(info.leader) + '</button>'
      ).join('') +
    '</div>' +
    '<div class="sec-title">Audio &amp; Animation</div>' +
    '<button class="toggle-row" id="togAudioBtn" data-ui-toggle="audio" aria-pressed="' + readUiPref('audio') + '">' +
      '<span>' + (readUiPref('audio') ? UI_SVG.audioOn : UI_SVG.audioOff) + ' Audio<span class="tg-sub">Sound effects &amp; alerts</span></span><span class="tg-switch" aria-hidden="true"></span></button>' +
    '<button class="toggle-row" id="togAnimBtn" data-ui-toggle="anim" aria-pressed="' + readUiPref('anim') + '">' +
      '<span>' + UI_SVG.anim + ' Animations<span class="tg-sub">UI transitions &amp; motion effects</span></span><span class="tg-switch" aria-hidden="true"></span></button>' +
    '<div class="sec-title">Match Controls</div>' +
    '<div class="btn-row">' +
      '<button class="btn flex1" id="resetCamBtn">' + UI_SVG.jump + ' Reset World View</button>' +
      '<button class="btn danger flex1" id="newMatchBtn">Restart Match (Day 1)</button>' +
    '</div>' +
    (state.confirmResetOpen
      ? '<div class="confirm-box">' +
          '<div class="row-title" style="color:#ffb3b3">Restart Match from Day 1 · 00:00 (Paused)?</div>' +
          '<div class="row-sub">Clears current save progress and resets all armies, builds, and diplomacy to Day 1 · 00:00.</div>' +
          '<div class="btn-row">' +
            '<button class="btn danger flex1" id="confirmResetYes">Confirm Restart</button>' +
            '<button class="btn flex1" id="confirmResetNo">Cancel</button>' +
          '</div>' +
        '</div>'
      : '');

  sheetBody.querySelector('#viewPolBtn')?.addEventListener('click', () => { ctx.setView('political'); ctx.renderActiveSheet(); });
  sheetBody.querySelector('#viewTacBtn')?.addEventListener('click', () => { ctx.setView('tactical'); ctx.renderActiveSheet(); });
  sheetBody.querySelector('#viewTerBtn')?.addEventListener('click', () => { ctx.setView('terrain'); ctx.renderActiveSheet(); });
  sheetBody.querySelector('#togRoutesBtn')?.addEventListener('click', () => { state.layers.routes = !state.layers.routes; ctx.syncFabs(); ctx.drawRoutes(true); ctx.renderActiveSheet(); });
  sheetBody.querySelector('#togCitiesBtn')?.addEventListener('click', () => { state.layers.cities = !state.layers.cities; ctx.updateScaledElements(); ctx.renderActiveSheet(); });
  sheetBody.querySelectorAll('[data-sw-nation]').forEach((b) => {
    b.addEventListener('click', () => {
      state.playerNationId = b.dataset.swNation;
      engine.playerNationId = state.playerNationId;
      state.selected = null;
      ctx.showToast('Command switched to ' + state.playerNationId);
      ctx.refreshAll(); ctx.saveGame();
    });
  });
  sheetBody.querySelector('#resetCamBtn')?.addEventListener('click', () => { ctx.resetView(); ctx.closeSheet(); });
  sheetBody.querySelectorAll('[data-ui-toggle]').forEach((b) => {
    b.addEventListener('click', () => {
      const kind = b.dataset.uiToggle;
      setUiPref(kind, !readUiPref(kind));
      ctx.renderActiveSheet();
    });
  });
  sheetBody.querySelector('#newMatchBtn')?.addEventListener('click', () => {
    state.confirmResetOpen = !state.confirmResetOpen;
    ctx.renderActiveSheet();
  });
  sheetBody.querySelector('#confirmResetYes')?.addEventListener('click', () => { ctx.resetMatch(); });
  sheetBody.querySelector('#confirmResetNo')?.addEventListener('click', () => {
    state.confirmResetOpen = false;
    ctx.renderActiveSheet();
  });
}

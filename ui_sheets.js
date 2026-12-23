// Operation Cold War — Clean Game-Like Bottom Sheets, Unit Stack Tray, Combat Preview, War Room & Comms Center

import { SVG, unitArtHtml, categorySvg } from './ui_icons.js';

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

export function renderResourceDropdown(ctx) {
  const { engine, state, el } = ctx;
  const view = engine.getNationView(state.playerNationId);
  const econ = view?.economy;
  if (!econ) return;
  const dailyNet = econ.lastHourlyNet || {};
  const coal = view.coalition;

  el.innerHTML =
    '<div class="res-dd-head">' +
      '<div class="res-dd-title">' + escHtml(view.nation?.name || state.playerNationId) + ' — Economy</div>' +
      '<button class="sheet-close" id="resDdClose" aria-label="Close breakdown">×</button>' +
    '</div>' +
    '<div class="res-dd-grid">' +
      RES_META.map((r) => {
        const amt = econ.resources?.[r.key] || 0;
        const perDay = (dailyNet[r.key] || 0) * 24;
        const cls = perDay >= 0 ? 'pos' : 'neg';
        return '<div class="res-dd-item">' +
          '<div class="res-dd-left">' + SVG[r.key] + '<span>' + r.label + '</span></div>' +
          '<div class="res-dd-val">' +
            '<div class="res-dd-amt">' + fmtNum(amt) + '</div>' +
            '<div class="res-dd-rate ' + cls + '">' + (perDay >= 0 ? '+' : '') + fmtNum(perDay) + '/d</div>' +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>' +
    (coal ? '<div class="row-sub" style="margin-top:9px">Coalition Reserve (' + escHtml(coal.shortName || coal.name) + '): 10% daily contribution active</div>' : '') +
    '<div class="btn-row"><button class="btn gold flex1" id="resDdMarketBtn">Open Global Market</button></div>';

  el.querySelector('#resDdClose')?.addEventListener('click', () => el.classList.add('hidden'));
  el.querySelector('#resDdMarketBtn')?.addEventListener('click', () => {
    el.classList.add('hidden');
    state.alliesSubTab = 'market';
    ctx.openSheet('coalition');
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
      '<div class="row-card">' +
        '<div class="row-thumb">' + artFor(engine, activeUnit) + '</div>' +
        '<div class="row-main">' +
          '<div class="row-title">' + escHtml((metaOf(engine, activeUnit) || {}).displayName || activeUnit.name) + '</div>' +
          '<div class="row-sub">' + escHtml((metaOf(engine, activeUnit) || {}).servicedLabel || '') + ' · ' + escHtml(((metaOf(engine, activeUnit) || {}).upgradeName) || '') + '</div>' +
          '<div class="row-sub">HP ' + Math.round(activeUnit.hp) + '/' + Math.round(activeUnit.maxHp) + ' · Morale ' + Math.round(activeUnit.morale) + '% · Spd ' + activeUnit.speed + '</div>' +
          (destName ? '<div class="row-sub" style="color:#8fd0ff">Heading to ' + escHtml(destName) + ' · ETA ' + fmtEta(eta) + '</div>' : '') +
        '</div>' +
      '</div>' +
      (isYours
        ? '<div class="btn-row">' +
            '<button class="btn primary flex1" data-stack-move="' + escHtml(activeUnit.id) + '">' + SVG.move + ' Move</button>' +
            '<button class="btn danger flex1" data-stack-attack="' + escHtml(activeUnit.id) + '">' + SVG.sword + ' Attack</button>' +
            (canAirlift ? '<button class="btn ally" data-stack-airlift="' + escHtml(activeUnit.id) + '">' + SVG.airbase + ' Airlift</button>' : '') +
            (activeUnit.type === 'cruise_missile_battery' || activeUnit.type === 'heavy_bomber' ? '<button class="btn gold" data-stack-missile="' + escHtml(activeUnit.id) + '">Missile Strike</button>' : '') +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn flex1" data-split-unit="' + escHtml(activeUnit.id) + '"' + (activeUnit.hp < 16 ? ' disabled' : '') + '>' + SVG.split + ' Split</button>' +
            '<button class="btn flex1" data-merge-loc="' + escHtml(sel.locationId) + '"' + (sameTypeCount < 2 ? ' disabled' : '') + '>' + SVG.merge + ' Merge (' + sameTypeCount + ')</button>' +
          '</div>'
        : '<div class="row-sub">' + (st === 'ally' ? 'Shared Coalition Vision — live allied telemetry active.' : 'Select one of your stacks to engage or intercept.') + '</div>');

    sheetBody.querySelectorAll('[data-pick-unit]').forEach((el) => {
      el.addEventListener('click', () => {
        state.selectedUnitId = el.dataset.pickUnit;
        state.combatPreview = null;
        ctx.renderActiveSheet();
      });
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
      return '<div class="fac-card"><div class="fac-top"><div class="fac-name">' + f.ico + '<span>' + f.label + '</span></div><div class="fac-pips">' + pips + '</div></div>' + actionHtml + '</div>';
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
          '<button class="btn gold locked-btn" data-unlock-tech="' + escHtml(tpl.requiresResearch) + '" data-unlock-cat="' + escHtml(tech?.category || 'air') + '">Unlock in Tech</button>' +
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

    cityHtml =
      '<div class="pill-row">' +
        (city.isCapital ? '<span class="tag-pill gold">Capital</span>' : '<span class="tag-pill blue">City</span>') +
        (city.isOccupied && !city.isAnnexed ? '<span class="tag-pill red">Occupied</span>' : '<span class="tag-pill ally">Mobilized</span>') +
        ((city.buildings?.airbase || 0) >= 2 ? '<span class="tag-pill gold">L2 Airlift Ready</span>' : '') +
      '</div>' +
      annexAction +
      queuesHtml +
      cityEconomyHtml(engine, city.id) +
      '<div class="sec-title">City Facilities</div>' +
      '<div class="fac-grid">' + facCards + '</div>' +
      mobilizeHtml;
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

  const domains = ['all', 'land', 'air', 'naval', 'missile'];
  const filtered = state.forcesFilter === 'all' ? myUnits : myUnits.filter((u) => u.domain === state.forcesFilter);

  sheetBody.innerHTML =
    '<div class="chip-bar">' +
      domains.map((d) => '<button class="chip-btn' + (state.forcesFilter === d ? ' active' : '') + '" data-ff="' + d + '">' + d.charAt(0).toUpperCase() + d.slice(1) + '</button>').join('') +
    '</div>' +
    (state.forcesFilter === 'air' ? airLineupHtml(engine, state, myUnits) : '') +
    (filtered.length === 0
      ? '<div class="row-sub">No units in this branch yet.</div>'
      : filtered.map((u) => {
          const loc = provById[u.locationId]?.n || u.locationId;
          const eta = unitEtaHours(engine, u);
          return '<div class="row-card">' +
            '<div class="row-thumb" data-open-stack="' + escHtml(u.locationId + '|' + u.ownerId) + '" data-unit-id="' + escHtml(u.id) + '">' + artFor(engine, u) + '</div>' +
            '<div class="row-main" data-open-stack="' + escHtml(u.locationId + '|' + u.ownerId) + '" data-unit-id="' + escHtml(u.id) + '">' +
              '<div class="row-title">' + escHtml((metaOf(engine, u) || {}).displayName || u.name) + '</div>' +
              '<div class="row-sub">' + escHtml((metaOf(engine, u) || {}).servicedLabel || '') + '</div>' +
              '<div class="row-sub">' + escHtml(loc) + ' · ' + Math.round(u.hp) + ' HP' + (eta > 0 ? ' · ETA ' + fmtEta(eta) : '') + '</div>' +
            '</div>' +
            '<div class="row-actions">' +
              '<button class="btn primary" data-fmove="' + escHtml(u.id) + '" data-fname="' + escHtml(u.name) + '">Move</button>' +
            '</div>' +
          '</div>';
        }).join(''));

  sheetBody.querySelectorAll('[data-ff]').forEach((b) => {
    b.addEventListener('click', () => { state.forcesFilter = b.dataset.ff; ctx.renderActiveSheet(); });
  });
  sheetBody.querySelectorAll('[data-fmove]').forEach((b) => {
    b.addEventListener('click', () => {
      ctx.setOrderMode({ kind: 'move', unitId: b.dataset.fmove, unitName: b.dataset.fname });
    });
  });
  ctx.bindOpenStackClicks();
}

export function renderResearchSheet(ctx) {
  const { engine, state, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const rTree = engine.getResearchTree(state.playerNationId);
  const curDay = engine.clock.getDay();
  sheetTitle.textContent = 'Research & Tech';
  sheetSub.textContent = rTree.unlocked.length + ' unlocked · Day ' + curDay;
  sheetBackBtn.classList.add('hidden');

  const cats = Object.keys(CAT_LABELS);
  const activeHtml = rTree.active.length
    ? '<div class="sec-title">In Progress</div>' + rTree.active.map((a) => {
        const node = rTree.tree[a.techId];
        const pct = Math.min(99, Math.max(6, Math.round(((a.totalHours - a.hoursRemaining) / Math.max(1, a.totalHours)) * 100)));
        return '<div class="msg-card"><div class="prog-meta"><span>' + escHtml(node?.name || a.techId) + '</span><span>' + fmtEta(a.hoursRemaining) + '</span></div>' +
          '<div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div></div>';
      }).join('')
    : '';

  const nodes = Object.values(rTree.tree).filter((t) => t.category === state.researchCat);

  const lv = rTree.platformLevels || engine.state.research[state.playerNationId]?.platformLevels || {};
  const levelStrip = '<div class="pill-row">' + ['air_superiority_fighter', 'stealth_fighter', 'strike_fighter', 'heavy_bomber', 'main_battle_tank', 'mobile_artillery'].map((t) => {
    const m = metaOf(engine, t, state.playerNationId);
    return '<span class="tag-pill ' + ((lv[t] || 1) > 1 ? 'gold' : '') + '">' + escHtml(m ? m.shortModel : t) + ' L' + (lv[t] || 1) + '</span>';
  }).join('') + '</div>';

  sheetBody.innerHTML =
    doctrinePill(engine, state.playerNationId) +
    levelStrip +
    activeHtml +
    '<div class="chip-bar">' +
      cats.map((c) => '<button class="chip-btn' + (state.researchCat === c ? ' active' : '') + '" data-rcat="' + c + '">' + CAT_LABELS[c] + '</button>').join('') +
    '</div>' +
    nodes.map((t) => {
      const unlocked = rTree.unlocked.includes(t.id);
      const inProg = rTree.active.some((a) => a.techId === t.id);
      const dayLocked = (t.minDay || 1) > curDay;
      const action = unlocked
        ? '<span class="tag-pill ally">Unlocked</span>'
        : inProg
        ? '<span class="tag-pill blue">Active</span>'
        : dayLocked
        ? '<span class="tag-pill">Day ' + t.minDay + '</span>'
        : '<button class="btn primary" data-start-res="' + escHtml(t.id) + '">Research</button>';
      return '<div class="row-card">' +
        '<div class="row-thumb">' + researchArt(engine, t, state.playerNationId) + '</div>' +
        '<div class="row-main">' +
          '<div class="row-title">' + escHtml(researchName(engine, t, state.playerNationId)) + '</div>' +
          '<div class="row-sub">Tier ' + (t.tier || 1) + ' · ' + (t.hours || 0) + 'h · ' + fmtCost(t.cost) + '</div>' +
        '</div>' +
        '<div class="row-actions">' + action + '</div>' +
      '</div>';
    }).join('');

  sheetBody.querySelectorAll('[data-rcat]').forEach((b) => {
    b.addEventListener('click', () => { state.researchCat = b.dataset.rcat; ctx.renderActiveSheet(); });
  });
  sheetBody.querySelectorAll('[data-start-res]').forEach((b) => {
    b.addEventListener('click', () => {
      const res = engine.startResearch(state.playerNationId, b.dataset.startRes);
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

const ALLIES_TABS = [['allies', 'Allies'], ['market', 'Market'], ['intel', 'Intel']];
function alliesTabBar(state) {
  const cur = state.alliesSubTab || 'allies';
  return '<div class="chip-bar allies-tabs">' + ALLIES_TABS.map(([k, l]) => '<button class="chip-btn' + (cur === k ? ' active' : '') + '" data-atab="' + k + '">' + l + '</button>').join('') + '</div>';
}
function bindAlliesTabs(ctx) {
  ctx.sheetBody.querySelectorAll('[data-atab]').forEach((b) => b.addEventListener('click', () => {
    ctx.state.alliesSubTab = b.dataset.atab;
    ctx.renderActiveSheet();
  }));
}

const RES_LABEL = Object.fromEntries(RES_META.map((r) => [r.key, r.label]));

function renderMarketSubTab(ctx) {
  const { engine, state, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const me = state.playerNationId;
  const mk = engine.getMarket();
  const econ = engine.state.economies[me];
  const sel = state.marketRes && mk.resources.includes(state.marketRes) ? state.marketRes : 'fuel';
  state.marketRes = sel;
  const amt = state.marketAmt || 500;
  sheetTitle.textContent = 'Global Resource Market';
  const wp = mk.warPressure;
  sheetSub.textContent = plural(wp.totalWars, 'active war') + ' · ' + wp.middleEastWars + ' Middle East/Hormuz · Fee ' + mk.feePct + '%';
  sheetBackBtn.classList.add('hidden');
  const price = mk.prices[sel];
  const base = mk.basePrices[sel];
  const chg = ((price / base) - 1) * 100;
  const nations = Object.values(engine.state.nations).filter((n) => n.id !== me && engine.getRelation(me, n.id) !== 'war')
    .sort((a, b) => (a.id === 'RUS' ? -1 : 0) - (b.id === 'RUS' ? -1 : 0) || a.name.localeCompare(b.name));
  const partner = state.tradePartner && engine.state.nations[state.tradePartner] ? state.tradePartner : (nations[0] && nations[0].id);
  const offers = engine.getTradeOffers(me).slice(-4).reverse();

  sheetBody.innerHTML = alliesTabBar(state) +
    '<div class="market-list">' + mk.resources.map((r) => {
      const p = mk.prices[r];
      const c = ((p / mk.basePrices[r]) - 1) * 100;
      return '<button class="market-row' + (r === sel ? ' selected' : '') + '" data-mres="' + r + '">' + SVG[r] +
        '<span class="market-name">' + escHtml(RES_LABEL[r]) + '</span>' +
        '<span class="market-stock">' + fmtNum(econ.resources[r] || 0) + '</span>' +
        '<span class="market-price">$' + p.toFixed(2) + '</span>' +
        '<span class="market-chg ' + (c >= 0 ? 'pos' : 'neg') + '">' + (c >= 0 ? '+' : '') + c.toFixed(1) + '%</span></button>';
    }).join('') + '</div>' +
    '<div class="msg-card" style="margin-top:10px">' +
      '<div class="msg-head"><div class="row-title">' + escHtml(RES_LABEL[sel]) + ' · $' + price.toFixed(2) + '</div>' +
      '<span class="tag-pill ' + (chg > 5 ? 'red' : 'blue') + '">' + (chg >= 0 ? '+' : '') + chg.toFixed(1) + '% vs baseline</span></div>' +
      sparkline(mk.history[sel]) +
      '<div class="row-sub">Price history (last ' + plural(mk.history[sel].length, 'sample') + '). Wars push fuel, electronics & rare materials up.</div>' +
      '<div class="trade-amt-row"><span class="row-sub">Amount</span>' + [100, 500, 1000, 2500].map((a) => '<button class="chip-btn' + (a === amt ? ' active' : '') + '" data-mamt="' + a + '">' + fmtNum(a) + '</button>').join('') + '</div>' +
      '<div class="btn-row">' +
        '<button class="btn primary flex1" id="mBuyBtn">Buy ' + fmtNum(amt) + ' · $' + fmtNum(Math.ceil(price * amt * (1 + mk.feePct / 100))) + '</button>' +
        '<button class="btn flex1" id="mSellBtn">Sell ' + fmtNum(amt) + ' · $' + fmtNum(Math.floor(price * amt * (1 - mk.feePct / 100))) + '</button>' +
      '</div>' +
      '<div class="row-sub">Treasury: $' + fmtNum(econ.resources.money || 0) + ' · Stock: ' + fmtNum(econ.resources[sel] || 0) + '</div>' +
    '</div>' +
    '<div class="sec-title">Direct Trade Offer</div>' +
    '<div class="msg-card">' +
      '<label class="row-sub" for="tradePartnerSel">Partner</label>' +
      '<select id="tradePartnerSel" class="trade-select">' + nations.map((n) => '<option value="' + n.id + '"' + (n.id === partner ? ' selected' : '') + '>' + escHtml(n.name) + ' (' + n.id + ') · ' + escHtml(engine.getRelation(me, n.id)) + '</option>').join('') + '</select>' +
      '<div class="trade-grid">' +
        '<div><div class="row-sub">You give</div><select id="tradeGiveRes" class="trade-select">' + RES_META.map((r) => '<option value="' + r.key + '"' + (r.key === 'money' ? ' selected' : '') + '>' + r.label + '</option>').join('') + '</select>' +
        '<input id="tradeGiveAmt" class="trade-input" type="number" min="1" value="2000" inputmode="numeric"></div>' +
        '<div><div class="row-sub">You receive</div><select id="tradeWantRes" class="trade-select">' + mk.resources.map((r) => '<option value="' + r + '"' + (r === sel ? ' selected' : '') + '>' + escHtml(RES_LABEL[r]) + '</option>').join('') + '</select>' +
        '<input id="tradeWantAmt" class="trade-input" type="number" min="1" value="800" inputmode="numeric"></div>' +
      '</div>' +
      '<div class="btn-row"><button class="btn gold flex1" id="tradeSendBtn">' + SVG.send + ' Propose Trade</button></div>' +
      (offers.length ? '<div class="row-sub" style="margin-top:6px">Recent offers:</div>' + offers.map((o) => '<div class="row-sub">' + escHtml(o.fromId) + ' → ' + escHtml(o.toId) + ': ' + escHtml(fmtCost(o.give)) + ' for ' + escHtml(fmtCost(o.want)) + ' · <b>' + escHtml(o.status) + '</b>' + (o.reason ? ' (' + escHtml(o.reason) + ')' : '') + '</div>').join('') : '') +
    '</div>';

  bindAlliesTabs(ctx);
  sheetBody.querySelectorAll('[data-mres]').forEach((b) => b.addEventListener('click', () => { state.marketRes = b.dataset.mres; ctx.renderActiveSheet(); }));
  sheetBody.querySelectorAll('[data-mamt]').forEach((b) => b.addEventListener('click', () => { state.marketAmt = Number(b.dataset.mamt); ctx.renderActiveSheet(); }));
  sheetBody.querySelector('#mBuyBtn')?.addEventListener('click', () => {
    const res = engine.buyResource(me, sel, amt);
    ctx.showToast(res.ok ? 'Bought ' + fmtNum(res.amount) + ' ' + RES_LABEL[sel] + ' for $' + fmtNum(res.cost) : res.error, !res.ok);
    ctx.refreshAll(); ctx.saveGame();
  });
  sheetBody.querySelector('#mSellBtn')?.addEventListener('click', () => {
    const res = engine.sellResource(me, sel, amt);
    ctx.showToast(res.ok ? 'Sold ' + fmtNum(res.amount) + ' ' + RES_LABEL[sel] + ' for $' + fmtNum(res.revenue) : res.error, !res.ok);
    ctx.refreshAll(); ctx.saveGame();
  });
  sheetBody.querySelector('#tradePartnerSel')?.addEventListener('change', (e) => { state.tradePartner = e.target.value; });
  sheetBody.querySelector('#tradeSendBtn')?.addEventListener('click', () => {
    const to = sheetBody.querySelector('#tradePartnerSel').value;
    const give = { [sheetBody.querySelector('#tradeGiveRes').value]: Number(sheetBody.querySelector('#tradeGiveAmt').value) };
    const want = { [sheetBody.querySelector('#tradeWantRes').value]: Number(sheetBody.querySelector('#tradeWantAmt').value) };
    const res = engine.proposeTrade(me, to, give, want);
    ctx.showToast(res.ok ? (res.offer.status === 'accepted' ? to + ' accepted your trade!' : to + ' rejected: ' + (res.offer.reason || '')) : res.error, !res.ok || res.offer.status !== 'accepted');
    ctx.refreshAll(); ctx.saveGame();
  });
}

function renderIntelSubTab(ctx) {
  const { engine, state, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const me = state.playerNationId;
  const types = engine.getAgentTypes();
  const agents = engine.getAgents(me);
  const active = agents.filter((a) => a.active);
  sheetTitle.textContent = 'Intelligence & Agents';
  sheetSub.textContent = plural(active.length, 'active agent') + ' · daily Money upkeep';
  sheetBackBtn.classList.add('hidden');
  const targets = Object.values(engine.state.nations).filter((n) => n.id !== me)
    .sort((a, b) => { const wa = engine.getRelation(me, a.id) === 'war' ? 0 : 1, wb = engine.getRelation(me, b.id) === 'war' ? 0 : 1; return wa - wb || a.name.localeCompare(b.name); });
  const target = state.intelTarget && engine.state.nations[state.intelTarget] ? state.intelTarget : (targets[0] && targets[0].id);
  const type = state.intelType && types[state.intelType] ? state.intelType : 'recon';
  sheetBody.innerHTML = alliesTabBar(state) +
    '<div class="msg-card">' +
      '<label class="row-sub" for="intelTargetSel">Target country</label>' +
      '<select id="intelTargetSel" class="trade-select">' + targets.map((n) => '<option value="' + n.id + '"' + (n.id === target ? ' selected' : '') + '>' + escHtml(n.name) + ' (' + n.id + ') · ' + escHtml(engine.getRelation(me, n.id)) + '</option>').join('') + '</select>' +
      '<div class="intel-types">' + Object.values(types).map((t) => '<button class="intel-card' + (t.id === type ? ' selected' : '') + '" data-itype="' + t.id + '"><div class="row-title">' + escHtml(t.name) + '</div><div class="row-sub">' + escHtml(t.desc) + '</div><div class="row-sub">$' + t.upkeep + '/day · deploy $' + (t.upkeep * 3) + '</div></button>').join('') + '</div>' +
      '<div class="btn-row"><button class="btn primary flex1" id="deployAgentBtn">Deploy ' + escHtml(types[type].name) + ' to ' + escHtml(target) + '</button></div>' +
    '</div>' +
    '<div class="sec-title sec-split"><span>Active Agents · ' + plural(active.length, 'agent') + '</span><span class="sec-right">Daily upkeep $' + fmtNum(active.reduce((t, a) => t + ((types[a.type] && types[a.type].upkeep) || 0), 0)) + '</span></div>' +
    (agents.length ? agents.slice().reverse().map((a) => '<div class="row-card"><div class="row-main"><div class="row-title">' + escHtml(types[a.type].name) + ' · ' + escHtml(engine.state.nations[a.targetId]?.name || a.targetId) + '</div>' +
      '<div class="row-sub">' + (a.active ? 'Active' : 'Inactive (' + escHtml(a.endedReason || 'recalled') + ')') + ' · since Day ' + a.deployedDay + ' · ' + plural(a.ops, 'op') + ' · ' + plural(a.successes, 'success', 'successes') + '</div></div>' +
      (a.active ? '<div class="row-actions"><button class="btn" data-recall="' + a.id + '">Recall</button></div>' : '') + '</div>').join('') : '<div class="row-sub">No agents deployed. Recon reveals fogged enemy stacks and destinations inside the target country.</div>');
  bindAlliesTabs(ctx);
  sheetBody.querySelector('#intelTargetSel')?.addEventListener('change', (e) => { state.intelTarget = e.target.value; ctx.renderActiveSheet(); });
  sheetBody.querySelectorAll('[data-itype]').forEach((b) => b.addEventListener('click', () => { state.intelType = b.dataset.itype; ctx.renderActiveSheet(); }));
  sheetBody.querySelector('#deployAgentBtn')?.addEventListener('click', () => {
    const res = engine.deployAgent(me, target, type);
    ctx.showToast(res.ok ? types[type].name + ' deployed to ' + target : res.error, !res.ok);
    ctx.refreshAll(); ctx.saveGame();
  });
  sheetBody.querySelectorAll('[data-recall]').forEach((b) => b.addEventListener('click', () => {
    engine.recallAgent(me, b.dataset.recall);
    ctx.refreshAll(); ctx.saveGame();
  }));
}

export function renderCoalitionSheet(ctx) {
  const { engine, state, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const coalitions = engine.getCoalitions();
  const myCoalId = engine.state.nations[state.playerNationId]?.coalitionId;
  sheetTitle.textContent = 'Coalition & Allies';
  sheetSub.textContent = myCoalId ? 'Shared military vision active with allies' : 'Non-Aligned — apply to join a coalition';
  sheetBackBtn.classList.add('hidden');
  if (state.alliesSubTab === 'market') return renderMarketSubTab(ctx);
  if (state.alliesSubTab === 'intel') return renderIntelSubTab(ctx);

  sheetBody.innerHTML = alliesTabBar(state) + coalitions.map((c) => {
    const isMember = c.members.includes(state.playerNationId);
    const resMoney = c.reserve?.money || 0;
    return '<div class="msg-card">' +
      '<div class="msg-head">' +
        '<div class="row-title">' + escHtml(c.shortName || c.name) + '</div>' +
        (isMember ? '<span class="tag-pill ally">Member</span>' : '<span class="tag-pill">' + plural(c.members.length, 'nation') + '</span>') +
      '</div>' +
      '<div class="row-sub">Leader: ' + escHtml(c.leaderId) + ' · Reserve Cash: ' + fmtNum(resMoney) + ' · 10% daily · 50% exit refund</div>' +
      '<div class="pill-row" style="margin-top:7px">' +
        c.members.slice(0, 10).map((m) => '<span class="tag-pill' + (m === state.playerNationId ? ' blue' : '') + '">' + escHtml(m) + '</span>').join('') +
        (c.members.length > 10 ? '<span class="tag-pill">+' + (c.members.length - 10) + '</span>' : '') +
      '</div>' +
      '<div class="btn-row">' +
        (isMember
          ? '<button class="btn danger" data-leave-coal="1">Leave (50% Refund)</button>'
          : !myCoalId
          ? '<button class="btn primary" data-apply-coal="' + escHtml(c.id) + '">Apply to Join</button>'
          : '') +
      '</div>' +
    '</div>';
  }).join('');

  bindAlliesTabs(ctx);
  sheetBody.querySelectorAll('[data-apply-coal]').forEach((b) => {
    b.addEventListener('click', () => {
      const res = engine.applyToCoalition(state.playerNationId, b.dataset.applyCoal);
      ctx.showToast(res.ok ? 'Coalition application submitted' : (res.error || 'Failed'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
  });
  sheetBody.querySelector('[data-leave-coal]')?.addEventListener('click', () => {
    const res = engine.leaveCoalition(state.playerNationId);
    ctx.showToast(res.ok ? 'Left coalition (50% reserve refunded)' : (res.error || 'Failed'), !res.ok);
    ctx.refreshAll(); ctx.saveGame();
  });
}

export function renderCommsSheet(ctx) {
  const { engine, state, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const sub = state.commsSubTab || 'news';
  const news = [...engine.getNewspaper()].reverse();
  const msgs = [...engine.getUNMessages({ viewerNationId: state.playerNationId })].reverse();
  const peaceOffers = engine.getPeaceOffers(state.playerNationId) || [];

  sheetTitle.textContent = 'Comms & World News';
  sheetSub.textContent = plural(news.length, 'bulletin') + ' · ' + plural(msgs.length, 'dispatch', 'dispatches');
  sheetBackBtn.classList.add('hidden');

  const tabsHtml =
    '<div class="chip-bar">' +
      '<button class="chip-btn' + (sub === 'inbox' ? ' active' : '') + '" data-csub="inbox">Inbox (' + msgs.length + ')</button>' +
      '<button class="chip-btn' + (sub === 'diplomacy' ? ' active' : '') + '" data-csub="diplomacy">Diplomacy</button>' +
      '<button class="chip-btn' + (sub === 'news' ? ' active' : '') + '" data-csub="news">World News (' + news.length + ')</button>' +
    '</div>';

  let bodyHtml = '';
  if (sub === 'inbox') {
    const myCoal = engine.state.nations[state.playerNationId]?.coalitionId;
    const majorTargets = ['RUS', 'CHN', 'IND', 'GBR', 'FRA', 'DEU', 'IRN', 'ISR', 'UKR', 'JPN', 'SAU'].filter((x) => x !== state.playerNationId);
    const rec = state.commsRecipient || (myCoal ? 'COALITION' : 'RUS');
    bodyHtml =
      '<div class="msg-card">' +
        '<div class="row-title" style="margin-bottom:6px">Send Diplomatic Dispatch</div>' +
        '<select id="commsTarget" class="select-input" style="width:100%">' +
          (myCoal ? '<option value="COALITION"' + (rec === 'COALITION' ? ' selected' : '') + '>Coalition Channel (Allies)</option>' : '') +
          '<option value="GLOBAL"' + (rec === 'GLOBAL' ? ' selected' : '') + '>UN Global Floor</option>' +
          majorTargets.map((iso) => '<option value="' + iso + '"' + (rec === iso ? ' selected' : '') + '>Private: ' + escHtml(engine.state.nations[iso]?.name || iso) + ' (' + iso + ')</option>').join('') +
        '</select>' +
        '<div class="input-row">' +
          '<input id="commsInput" class="text-input" type="text" placeholder="Type encrypted dispatch…">' +
          '<button id="commsSendBtn" class="btn primary">' + SVG.send + ' Send</button>' +
        '</div>' +
      '</div>' +
      (msgs.length === 0
        ? '<div class="row-sub">No messages yet. Send a private or coalition dispatch above.</div>'
        : msgs.slice(0, 25).map((m) =>
            '<div class="msg-card">' +
              '<div class="msg-head"><span class="msg-sender">' + escHtml(m.senderId) + ' → ' + escHtml(m.scope === 'coalition' ? 'Coalition' : m.scope === 'bilateral' ? (m.recipientId || 'Direct') : 'UN Global') + '</span><span class="msg-time">Day ' + (m.day || 1) + '</span></div>' +
              '<div class="msg-body">' + escHtml(m.body || m.text || '') + '</div>' +
            '</div>'
          ).join(''));
  } else if (sub === 'diplomacy') {
    const keyNations = ['RUS', 'CHN', 'IND', 'IRN', 'ISR', 'UKR', 'GBR', 'FRA', 'DEU', 'JPN', 'PRK', 'SAU', 'CUB', 'TWN'].filter((x) => x !== state.playerNationId);
    const offersHtml = peaceOffers.length
      ? '<div class="sec-title">Incoming Peace Offers</div>' + peaceOffers.map((o) =>
          '<div class="msg-card"><div class="row-title">Peace Proposal from ' + escHtml(o.fromId) + '</div>' +
          '<div class="btn-row"><button class="btn ally flex1" data-acc-peace="' + escHtml(o.fromId) + '">Accept</button><button class="btn danger flex1" data-rej-peace="' + escHtml(o.fromId) + '">Reject</button></div></div>'
        ).join('')
      : '';
    bodyHtml = offersHtml + keyNations.map((iso) => {
      const n = engine.state.nations[iso];
      if (!n) return '';
      const rel = engine.getRelation(state.playerNationId, iso);
      const pillCls = rel === 'war' ? 'red' : rel === 'coalition' ? 'ally' : rel === 'right_of_way' ? 'blue' : '';
      return '<div class="row-card">' +
        '<div class="row-main"><div class="row-title">' + escHtml(n.name) + ' (' + iso + ')</div>' +
        '<div class="row-sub">Power ' + fmtNum(n.powerIndex || 0) + ' · GDP $' + fmtNum(n.gdpBillions || 0) + 'B</div></div>' +
        '<span class="tag-pill ' + pillCls + '">' + escHtml(rel) + '</span>' +
        '<button class="btn" data-quick-msg="' + iso + '" aria-label="Message ' + iso + '">' + SVG.send + '</button>' +
      '</div>';
    }).join('');
  } else {
    bodyHtml = news.slice(0, 30).map((a) =>
      '<div class="msg-card">' +
        '<div class="msg-head"><span class="msg-sender">' + escHtml(a.headline || a.title || 'World Bulletin') + '</span><span class="msg-time">D' + (a.day || 1) + '</span></div>' +
        '<div class="msg-body">' + escHtml(a.body || '') + '</div>' +
      '</div>'
    ).join('');
  }

  sheetBody.innerHTML = tabsHtml + bodyHtml;

  sheetBody.querySelectorAll('[data-csub]').forEach((b) => {
    b.addEventListener('click', () => { state.commsSubTab = b.dataset.csub; ctx.renderActiveSheet(); });
  });
  sheetBody.querySelectorAll('[data-quick-msg]').forEach((b) => {
    b.addEventListener('click', () => {
      state.commsRecipient = b.dataset.quickMsg;
      state.commsSubTab = 'inbox';
      ctx.renderActiveSheet();
    });
  });
  sheetBody.querySelector('#commsSendBtn')?.addEventListener('click', () => {
    const tgt = sheetBody.querySelector('#commsTarget')?.value || 'GLOBAL';
    const inp = sheetBody.querySelector('#commsInput');
    const txt = (inp?.value || '').trim();
    if (!txt) return;
    const myCoal = engine.state.nations[state.playerNationId]?.coalitionId;
    const payload = tgt === 'COALITION'
      ? { senderId: state.playerNationId, scope: 'coalition', coalitionId: myCoal, body: txt }
      : tgt === 'GLOBAL'
      ? { senderId: state.playerNationId, scope: 'global', body: txt }
      : { senderId: state.playerNationId, scope: 'bilateral', recipientId: tgt, body: txt };
    engine.postUNMessage(payload);
    ctx.showToast('Dispatch transmitted');
    ctx.refreshAll(); ctx.saveGame();
  });
  sheetBody.querySelectorAll('[data-acc-peace]').forEach((b) => {
    b.addEventListener('click', () => {
      const res = engine.acceptPeace(state.playerNationId, b.dataset.accPeace);
      ctx.showToast(res.ok ? 'Peace signed with ' + b.dataset.accPeace : (res.error || 'Failed'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
  });
  sheetBody.querySelectorAll('[data-rej-peace]').forEach((b) => {
    b.addEventListener('click', () => {
      const res = engine.rejectPeace(state.playerNationId, b.dataset.rejPeace);
      ctx.showToast(res.ok ? 'Peace rejected' : (res.error || 'Failed'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
  });
}

export function renderWarRoomSheet(ctx) {
  const { engine, state, overlay, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const wars = overlay.activeWars || [];
  const escs = engine.getEscalations() || [];

  sheetTitle.textContent = 'War Room';
  sheetSub.textContent = plural(wars.length, 'Active War') + ' · Global Tension ' + Math.round(engine.state.globalTension || 45) + '%';
  sheetBackBtn.classList.add('hidden');

  const warsHtml = wars.length
    ? wars.map((w) => {
        const aId = w.aggressor || w.aggressorId;
        const dId = w.defender || w.defenderId;
        const aName = engine.state.nations[aId]?.name || aId;
        const dName = engine.state.nations[dId]?.name || dId;
        const involvesYou = aId === state.playerNationId || dId === state.playerNationId;
        const opp = aId === state.playerNationId ? dId : aId;
        return '<div class="msg-card">' +
          '<div class="msg-head"><span class="row-title">' + escHtml(aName) + ' vs ' + escHtml(dName) + '</span><span class="tag-pill red">Active</span></div>' +
          '<div class="row-sub">Started Day ' + (w.startedDay || 1) + '</div>' +
          '<div class="btn-row">' +
            '<button class="btn flex1" data-jump-nation="' + escHtml(dId) + '">Jump to Theater</button>' +
            (involvesYou ? '<button class="btn ally" data-war-peace="' + escHtml(opp) + '">Propose Peace</button>' : '') +
          '</div>' +
        '</div>';
      }).join('')
    : '<div class="row-sub">No active wars right now.</div>';

  const escHtmlList = escs.map((e) => {
    const status = e.triggered ? 'ACTIVE' : (engine.state.globalTension >= (e.tensionThreshold || 60) ? 'HEIGHTENED' : 'DORMANT');
    const cls = status === 'ACTIVE' ? 'red' : status === 'HEIGHTENED' ? 'gold' : '';
    return '<div class="row-card">' +
      '<div class="row-main"><div class="row-title">' + escHtml(e.name || e.id) + '</div>' +
      '<div class="row-sub">' + escHtml(e.description || ('Flashpoint · Day ' + (e.minDay || 1) + '+')) + '</div></div>' +
      '<span class="tag-pill ' + cls + '">' + status + '</span>' +
    '</div>';
  }).join('');

  sheetBody.innerHTML =
    '<div class="sec-title">Active Conflicts</div>' + warsHtml +
    '<div class="sec-title">WW3 Escalation Flashpoints (5)</div>' + escHtmlList;

  sheetBody.querySelectorAll('[data-jump-nation]').forEach((b) => {
    b.addEventListener('click', () => {
      const cap = Object.values(engine.state.cities).find((c) => c.nationId === b.dataset.jumpNation && c.isCapital);
      if (cap) { ctx.focusWorld(cap.x, cap.y, 3.6); ctx.closeSheet(); }
    });
  });
  sheetBody.querySelectorAll('[data-war-peace]').forEach((b) => {
    b.addEventListener('click', () => {
      const res = engine.proposePeace(state.playerNationId, b.dataset.warPeace);
      ctx.showToast(res.ok ? 'Peace offer sent to ' + b.dataset.warPeace : (res.error || 'Failed'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
  });
}

export function renderMapSettingsSheet(ctx) {
  const { engine, state, leaderRoster, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  sheetTitle.textContent = 'Map & Command';
  sheetSub.textContent = '4x Speed · Autosave Active';
  sheetBackBtn.classList.add('hidden');

  sheetBody.innerHTML =
    '<div class="sec-title">Map Display</div>' +
    '<div class="btn-row">' +
      '<button class="btn flex1' + (state.view === 'political' ? ' primary' : '') + '" id="viewPolBtn">Political</button>' +
      '<button class="btn flex1' + (state.view === 'tactical' ? ' primary' : '') + '" id="viewTacBtn">Tactical</button>' +
    '</div>' +
    '<div class="btn-row">' +
      '<button class="btn flex1' + (state.layers.routes ? ' primary' : '') + '" id="togRoutesBtn">Roads &amp; Sea Lanes</button>' +
      '<button class="btn flex1' + (state.layers.cities ? ' primary' : '') + '" id="togCitiesBtn">Cities</button>' +
    '</div>' +
    '<div class="sec-title">Switch Active Nation</div>' +
    '<div class="btn-row">' +
      Object.entries(leaderRoster).map(([iso, info]) =>
        '<button class="btn' + (state.playerNationId === iso ? ' primary' : '') + '" data-sw-nation="' + iso + '">' + iso + ' · ' + escHtml(info.leader) + '</button>'
      ).join('') +
    '</div>' +
    '<div class="sec-title">Match Controls</div>' +
    '<div class="btn-row">' +
      '<button class="btn flex1" id="resetCamBtn">Reset World View</button>' +
      '<button class="btn danger flex1" id="newMatchBtn">New Match</button>' +
    '</div>';

  sheetBody.querySelector('#viewPolBtn')?.addEventListener('click', () => { ctx.setView('political'); ctx.renderActiveSheet(); });
  sheetBody.querySelector('#viewTacBtn')?.addEventListener('click', () => { ctx.setView('tactical'); ctx.renderActiveSheet(); });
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
  sheetBody.querySelector('#newMatchBtn')?.addEventListener('click', () => { ctx.resetMatch(); });
}

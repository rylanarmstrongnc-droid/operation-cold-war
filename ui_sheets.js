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
    (coal ? '<div class="row-sub" style="margin-top:9px">Coalition Reserve (' + escHtml(coal.shortName || coal.name) + '): 10% daily contribution active</div>' : '');

  el.querySelector('#resDdClose')?.addEventListener('click', () => el.classList.add('hidden'));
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

    sheetTitle.textContent = (ownerNation?.name || sel.ownerId) + ' Stack';
    sheetSub.textContent = locName + ' · ' + stackUnits.length + ' unit' + (stackUnits.length === 1 ? '' : 's') + ' · ' + (isYours ? 'Your Forces' : st === 'ally' ? 'Allied Vision' : st === 'enemy' ? 'Hostile Contact' : 'Neutral');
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
            '<div class="stat-tile"><div class="stat-k">Defender Power</div><div class="stat-v">' + cp.defenderPower + '</div><div class="stat-sub">' + cp.defenderCount + ' units · Def ×' + cp.defenseMultiplier + '</div></div>' +
          '</div>' +
          '<div class="pill-row">' +
            '<span class="tag-pill">Terrain: ' + escHtml(cp.modifiers.terrain) + ' (×' + cp.modifiers.terrainDefense + ')</span>' +
            (cp.modifiers.bunkerLevel > 0 ? '<span class="tag-pill gold">Bunker L' + cp.modifiers.bunkerLevel + '</span>' : '') +
            (cp.modifiers.chokepointBonus > 0 ? '<span class="tag-pill red">Chokepoint +' + Math.round(cp.modifiers.chokepointBonus * 100) + '%</span>' : '') +
            (cp.modifiers.highwaySpeedBonus ? '<span class="tag-pill gold">Highway +50% Spd</span>' : '') +
            (cp.etaHours > 0 ? '<span class="tag-pill blue">ETA ' + fmtEta(cp.etaHours) + '</span>' : '') +
          '</div>' +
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
          unitArtHtml(u.type, u.name, u.category) +
          '<span class="unit-card-badge">' + (u.stackSize > 1 ? '×' + u.stackSize + ' ' : '') + Math.round(u.hp) + ' HP</span>' +
        '</div>' +
        '<div class="unit-card-body">' +
          '<div class="unit-card-name">' + escHtml(u.name) + '</div>' +
          '<div class="unit-card-meta">' + (uEta > 0 ? 'Moving · ' + fmtEta(uEta) : escHtml(u.status)) + '</div>' +
          '<div class="hp-bar"><div class="hp-fill ' + hpClass(u.hp, u.maxHp) + '" style="width:' + pct + '%"></div></div>' +
        '</div>' +
      '</div>';
    }).join('');

    const curCity = Object.values(engine.state.cities).find((c) => c.provinceId === sel.locationId && c.nationId === state.playerNationId);
    const canAirlift = isYours && activeUnit.domain === 'land' && curCity && (curCity.buildings?.airbase || 0) >= 2;
    const sameTypeCount = stackUnits.filter((u) => u.type === activeUnit.type).length;

    sheetBody.innerHTML =
      previewHtml +
      '<div class="unit-strip">' + cardsHtml + '</div>' +
      '<div class="row-card">' +
        '<div class="row-thumb">' + unitArtHtml(activeUnit.type, activeUnit.name, activeUnit.category) + '</div>' +
        '<div class="row-main">' +
          '<div class="row-title">' + escHtml(activeUnit.name) + '</div>' +
          '<div class="row-sub">HP ' + Math.round(activeUnit.hp) + '/' + Math.round(activeUnit.maxHp) + ' · Morale ' + Math.round(activeUnit.morale) + '% · Spd ' + activeUnit.speed + '</div>' +
          (destName ? '<div class="row-sub" style="color:#8fd0ff">Heading to ' + escHtml(destName) + ' · ETA ' + fmtEta(eta) + '</div>' : '') +
        '</div>' +
      '</div>' +
      (isYours
        ? '<div class="btn-row">' +
            '<button class="btn primary flex1" data-stack-move="' + escHtml(activeUnit.id) + '">' + SVG.move + ' Move</button>' +
            '<button class="btn danger flex1" data-stack-attack="' + escHtml(activeUnit.id) + '">' + SVG.sword + ' Attack</button>' +
            (canAirlift ? '<button class="btn ally" data-stack-airlift="' + escHtml(activeUnit.id) + '">' + SVG.airbase + ' Airlift</button>' : '') +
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
    return;
  }

  // ---- Sea Zone ----
  if (sel.level === 'sea') {
    sheetTitle.textContent = sel.name || 'Ocean Theater';
    sheetSub.textContent = 'Maritime Zone · ' + sel.obj.id;
    sheetBackBtn.classList.add('hidden');
    const seaUnits = (overlay.units || []).filter((u) => u.locationId === sel.obj.id && u.hp > 0);
    sheetBody.innerHTML =
      '<div class="pill-row"><span class="tag-pill blue">Naval Corridor</span><span class="tag-pill">' + seaUnits.length + ' fleet units</span></div>' +
      (seaUnits.length
        ? '<div class="unit-strip">' + seaUnits.map((u) =>
            '<div class="unit-card" data-open-stack="' + escHtml(u.locationId + '|' + u.ownerId) + '">' +
              '<div class="unit-art-wrap">' + unitArtHtml(u.type, u.name, u.category) + '<span class="unit-card-badge">' + escHtml(u.ownerId) + '</span></div>' +
              '<div class="unit-card-body"><div class="unit-card-name">' + escHtml(u.name) + '</div><div class="unit-card-meta">' + Math.round(u.hp) + ' HP</div></div>' +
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
      '<div class="stat-grid">' +
        '<div class="stat-tile"><div class="stat-k">2026 Power Index</div><div class="stat-v">' + fmtNum(powerIdx) + '</div><div class="stat-sub">Air ' + fmtNum(b.combatAircraft || 0) + ' · Armor ' + fmtNum(b.armorCount || 0) + '</div></div>' +
        '<div class="stat-tile"><div class="stat-k">2026 GDP</div><div class="stat-v">$' + fmtNum(gdpB) + 'B</div><div class="stat-sub">Defense $' + fmtNum(b.defenseBudgetBillions || 0) + 'B</div></div>' +
        '<div class="stat-tile"><div class="stat-k">Active Personnel</div><div class="stat-v">' + fmtNum(b.activePersonnel || 0) + '</div><div class="stat-sub">' + (view?.units?.length || 0) + ' deployed divisions</div></div>' +
        '<div class="stat-tile"><div class="stat-k">Cities &amp; Territory</div><div class="stat-v">' + (view?.cities?.length || 0) + ' cities</div><div class="stat-sub">' + (view?.provinces?.length || 0) + ' provinces</div></div>' +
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
  sheetSub.textContent = (engine.state.nations[ownerId]?.name || ownerId) + ' · ' + (prov?.terrain || 'plains').toUpperCase() + ' · Morale ' + Math.round(prov?.morale ?? 75) + '%';
  sheetBackBtn.classList.remove('hidden');
  const backLbl = document.getElementById('sheetBackLbl');
  if (backLbl) backLbl.textContent = ownerId;

  // Group units by owner for horizontal stack strip
  const stackCards = localUnits.map((u) => {
    const pct = Math.max(4, Math.min(100, Math.round((u.hp / (u.maxHp || 100)) * 100)));
    return '<div class="unit-card" data-open-stack="' + escHtml(u.locationId + '|' + u.ownerId) + '" data-unit-id="' + escHtml(u.id) + '">' +
      '<div class="unit-art-wrap">' +
        unitArtHtml(u.type, u.name, u.category) +
        '<span class="unit-card-badge">' + escHtml(u.ownerId) + ' · ' + Math.round(u.hp) + '</span>' +
      '</div>' +
      '<div class="unit-card-body">' +
        '<div class="unit-card-name">' + escHtml(u.name) + '</div>' +
        '<div class="unit-card-meta">' + escHtml(u.status) + '</div>' +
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
        '<div class="msg-card"><div class="prog-meta"><span>Upgrading ' + escHtml(j.buildingType) + ' → L' + j.targetLevel + '</span><span>' + fmtEta(j.hoursRemaining) + '</span></div>' +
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
      const buildable = Object.entries(catalog)
        .filter(([, tpl]) => !tpl.requiresResearch || rTree.unlocked.includes(tpl.requiresResearch))
        .slice(0, 8);
      mobilizeHtml =
        '<div class="sec-title">Mobilize Unit (24h)</div>' +
        '<div class="unit-strip">' +
        buildable.map(([type, tpl]) =>
          '<div class="unit-card" data-mob-unit="' + escHtml(type) + '">' +
            '<div class="unit-art-wrap">' + unitArtHtml(type, tpl.name, tpl.category) + '<span class="unit-card-badge">' + tpl.productionHours + 'h</span></div>' +
            '<div class="unit-card-body"><div class="unit-card-name">' + escHtml(tpl.name) + '</div><div class="unit-card-meta">' + fmtCost(tpl.cost) + '</div></div>' +
          '</div>'
        ).join('') +
        '</div>';
    }

    cityHtml =
      '<div class="pill-row">' +
        (city.isCapital ? '<span class="tag-pill gold">Capital</span>' : '<span class="tag-pill blue">City</span>') +
        (city.isOccupied && !city.isAnnexed ? '<span class="tag-pill red">Occupied</span>' : '<span class="tag-pill ally">Mobilized</span>') +
        ((city.buildings?.airbase || 0) >= 2 ? '<span class="tag-pill gold">L2 Airlift Ready</span>' : '') +
      '</div>' +
      annexAction +
      queuesHtml +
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
      '<span class="tag-pill">' + localUnits.length + ' unit' + (localUnits.length === 1 ? '' : 's') + '</span>' +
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
      ctx.showToast(res.ok ? 'Upgrading ' + b.dataset.upgFac + ' in ' + city.name : (res.error || 'Upgrade failed'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
  });
  sheetBody.querySelectorAll('[data-mob-unit]').forEach((card) => {
    card.addEventListener('click', () => {
      const res = engine.queueUnit(state.playerNationId, city.id, card.dataset.mobUnit);
      ctx.showToast(res.ok ? 'Queued ' + card.dataset.mobUnit.replace(/_/g, ' ') : (res.error || 'Cannot mobilize'), !res.ok);
      ctx.refreshAll(); ctx.saveGame();
    });
  });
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

export function renderForcesSheet(ctx) {
  const { engine, state, overlay, provById, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const myUnits = (overlay.units || []).filter((u) => u.ownerId === state.playerNationId && u.hp > 0);
  sheetTitle.textContent = 'Military Forces';
  sheetSub.textContent = myUnits.length + ' active units under ' + state.playerNationId + ' command';
  sheetBackBtn.classList.add('hidden');

  const domains = ['all', 'land', 'air', 'naval', 'missile'];
  const filtered = state.forcesFilter === 'all' ? myUnits : myUnits.filter((u) => u.domain === state.forcesFilter);

  sheetBody.innerHTML =
    '<div class="chip-bar">' +
      domains.map((d) => '<button class="chip-btn' + (state.forcesFilter === d ? ' active' : '') + '" data-ff="' + d + '">' + d.charAt(0).toUpperCase() + d.slice(1) + '</button>').join('') +
    '</div>' +
    (filtered.length === 0
      ? '<div class="row-sub">No units in this branch yet.</div>'
      : filtered.map((u) => {
          const loc = provById[u.locationId]?.n || u.locationId;
          const eta = unitEtaHours(engine, u);
          return '<div class="row-card">' +
            '<div class="row-thumb" data-open-stack="' + escHtml(u.locationId + '|' + u.ownerId) + '" data-unit-id="' + escHtml(u.id) + '">' + unitArtHtml(u.type, u.name, u.category) + '</div>' +
            '<div class="row-main" data-open-stack="' + escHtml(u.locationId + '|' + u.ownerId) + '" data-unit-id="' + escHtml(u.id) + '">' +
              '<div class="row-title">' + escHtml(u.name) + '</div>' +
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

  sheetBody.innerHTML =
    activeHtml +
    '<div class="chip-bar">' +
      cats.map((c) => '<button class="chip-btn' + (state.researchCat === c ? ' active' : '') + '" data-rcat="' + c + '">' + CAT_LABELS[c] + '</button>').join('') +
    '</div>' +
    nodes.map((t) => {
      const unlocked = rTree.unlocked.includes(t.id);
      const inProg = rTree.active.some((a) => a.techId === t.id);
      const dayLocked = (t.unlockDay || 1) > curDay;
      const action = unlocked
        ? '<span class="tag-pill ally">Unlocked</span>'
        : inProg
        ? '<span class="tag-pill blue">Active</span>'
        : dayLocked
        ? '<span class="tag-pill">Day ' + t.unlockDay + '</span>'
        : '<button class="btn primary" data-start-res="' + escHtml(t.id) + '">Research</button>';
      return '<div class="row-card">' +
        '<div class="row-thumb">' + unitArtHtml(t.id, t.name, t.category) + '</div>' +
        '<div class="row-main">' +
          '<div class="row-title">' + escHtml(t.name) + '</div>' +
          '<div class="row-sub">Tier ' + (t.tier || 1) + ' · ' + t.researchHours + 'h · ' + fmtCost(t.cost) + '</div>' +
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

export function renderCoalitionSheet(ctx) {
  const { engine, state, sheetTitle, sheetSub, sheetBackBtn, sheetBody } = ctx;
  const coalitions = engine.getCoalitions();
  const myCoalId = engine.state.nations[state.playerNationId]?.coalitionId;
  sheetTitle.textContent = 'Coalition & Allies';
  sheetSub.textContent = myCoalId ? 'Shared military vision active with allies' : 'Non-Aligned — apply to join a coalition';
  sheetBackBtn.classList.add('hidden');

  sheetBody.innerHTML = coalitions.map((c) => {
    const isMember = c.members.includes(state.playerNationId);
    const resMoney = c.reserve?.money || 0;
    return '<div class="msg-card">' +
      '<div class="msg-head">' +
        '<div class="row-title">' + escHtml(c.shortName || c.name) + '</div>' +
        (isMember ? '<span class="tag-pill ally">Member</span>' : '<span class="tag-pill">' + c.members.length + ' nations</span>') +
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
  sheetSub.textContent = news.length + ' bulletins · ' + msgs.length + ' dispatches';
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
  sheetSub.textContent = wars.length + ' Active Wars · Global Tension ' + Math.round(engine.state.globalTension || 45) + '%';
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

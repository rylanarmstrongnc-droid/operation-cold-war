// Operation Cold War — Main Simulation Engine Facade (Browser & Node ES Module)

import { SimulationClock, TIME_SCALE, GAME_HOURS_PER_DAY, REAL_MS_PER_GAME_HOUR } from './clock.js';
import {
  SUPERPOWER_CODES,
  SUPERPOWER_STARTING_CITIES,
  SUPPORTIVE_STARTING_CITIES,
  SUPPORTIVE_POWER_CODES,
  STANDARD_STARTING_CITIES,
  MILITARY_BASELINES_2026,
  CHOKEPOINT_NATIONS,
  PREFORMED_COALITIONS,
  STARTING_ACTIVE_WARS,
  ESCALATION_TRIGGERS,
  createInitialGeopolitics,
  evaluateEscalations,
  getRelation,
  setRelation,
  areAtWar,
  areAllies,
} from './geopolitics.js';
import {
  RESOURCE_TYPES,
  CITY_MOBILIZATION_HOURS,
  CITY_CONSTRUCTION_HOURS,
  CITY_ANNEXATION_HOURS,
  CITY_ANNEXATION_COST,
  OCCUPIED_CITY_OUTPUT_MULTIPLIER,
  MILITARY_HIGHWAY_SPEED_MULTIPLIER,
  COALITION_DAILY_CONTRIBUTION_RATE,
  COALITION_EXIT_REFUND_RATE,
  BUILDING_SPECS,
  initializeNationEconomies,
  getAirbaseCapabilities,
  getCoalitionBorderModifiers,
  tickEconomyHour,
  tickEconomyDay,
  startCityConstruction,
  startCityAnnexation,
  cancelCityAnnexation,
  startCityMobilization,
  buildMilitaryHighway,
  demolishMilitaryHighway,
  upgradeCityBuilding,
  applyToCoalition,
  approveCoalitionApplication,
  castCoalitionVote,
  leaveCoalition,
  createCoalition,
} from './economy.js';
import {
  TERRAIN_MODIFIERS,
  RESEARCH_TREE,
  UNIT_CATALOG,
  initializeResearchState,
  startResearch,
  tickResearchHour,
  seedStartingForces,
  queueUnitProduction,
  tickProductionHour,
  buildMovementGraph,
  findPath,
  getEffectiveUnitSpeed,
  orderUnitMove,
  orderAirTransportUnit,
  getProvinceDefenseMultiplier,
  resolveCombat,
  tickUnitsHour,
  tickInsurgencyDay,
  splitUnitStack,
  mergeProvinceUnits,
  getCombatPreview,
} from './units_research.js';
import {
  initializeAIBrains,
  initializeDiplomacyAndNews,
  publishArticle,
  postUNMessage,
  imposeSanction,
  declareWar,
  proposePeace,
  acceptPeace,
  rejectPeace,
  publishDailyRankings,
  recordEventsToNewspaper,
  tickAIDecisions,
} from './ai_diplomacy.js';
import {
  registerPass2Catalog,
  ensurePass2State,
  diversifyStartingAirForces,
  getDoctrine,
  getDoctrineId,
  getUnitDisplayMeta,
  doctrineCostFor,
  doctrineTimeFor,
  tickMarketHour,
  nudgeMarketOnEscalation,
  getMarket,
  buyResource,
  sellResource,
  proposeTrade,
  AGENT_TYPES,
  deployAgent,
  recallAgent,
  tickAgentsDay,
  reconTargetsFor,
  getMissilePreview,
  launchMissileStrike,
  tickMissileArcs,
  getCityEconomyBreakdown,
  DOCTRINES,
  formatBuildingName,
  pluralize,
  shortNationName,
  cardTitleFor,
} from './platforms.js';
import { createUnitInstance } from './units_research.js';

function createSeededRng(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class OperationColdWarEngine {
  constructor(mapData = {}, options = {}) {
    this.seed = options.seed ?? 2026;
    this._rng = createSeededRng(this.seed);
    this._listeners = new Map();
    this.playerNationId = options.playerNationId || null;

    this.clock = new SimulationClock(options.clock || {});
    this.graph = buildMovementGraph(mapData);
    this.movementGraph = this.graph;
    registerPass2Catalog();

    const geo = createInitialGeopolitics(mapData, { playerNationId: this.playerNationId });
    this.state = {
      ...geo,
      seaZones: this.graph.seaZones,
      economies: {},
      research: {},
      units: {},
      productionQueues: {},
      aiBrains: {},
      newspaper: [],
      unMessages: [],
      _unitSeq: 0,
      _newsSeq: 1,
      _unSeq: 1,
    };

    this.state.economies = initializeNationEconomies(this.state);
    this.state.research = initializeResearchState(this.state);
    this.state.units = seedStartingForces(this.state, this.graph);
    diversifyStartingAirForces(this.state, createUnitInstance);
    ensurePass2State(this.state, this.graph);
    this.state.aiBrains = initializeAIBrains(this.state);

    const dipNews = initializeDiplomacyAndNews(this.state, this.clock);
    this.state.newspaper = dipNews.newspaper;
    this.state.unMessages = dipNews.unMessages;
    this.state._newsSeq = dipNews._newsSeq;
    this.state._unSeq = dipNews._unSeq;

    this._bindClockHooks();
  }

  _bindClockHooks() {
    this.clock.onHour(({ totalHour, day, hour }) => {
      const events = [];
      tickEconomyHour(this.state, this.clock, events);
      tickResearchHour(this.state, this.clock, events);
      tickProductionHour(this.state, this.clock, this.graph, events);
      tickUnitsHour(this.state, this.graph, this.clock, events);
      tickMarketHour(this.state, this.clock);
      tickMissileArcs(this.state, this.clock);
      tickAIDecisions(this.state, this.graph, this.clock, events, totalHour);

      recordEventsToNewspaper(this.state, events, this.clock);
      for (const ev of events) this.emit(ev.type, ev);
      this.emit('tick', { totalHour, day, hour, eventCount: events.length });
    });

    this.clock.onDay(({ day }) => {
      const events = [];
      tickEconomyDay(this.state, this.clock, this.graph.landAdj, events);
      tickInsurgencyDay(this.state, this.graph.landAdj, this.clock, events, this._rng);
      tickAgentsDay(this.state, this.clock, events, this._rng);
      for (const ev of events) {
        if (ev.type === 'agent_caught') {
          const on = this.state.nations[ev.ownerId]?.name || ev.ownerId;
          const tn = this.state.nations[ev.targetId]?.name || ev.targetId;
          const agentLabel = (AGENT_TYPES[ev.agentType]?.name || formatBuildingName(ev.agentType || 'covert')).toLowerCase();
          publishArticle(this.state, { category: 'intelligence', severity: 'high', headline: 'BREAKING: ' + tn + ' counterintelligence exposes ' + (AGENT_TYPES[ev.agentType]?.name || 'agent') + ' linked to ' + on, body: tn + ' security services detained a covert operative conducting ' + agentLabel + ' operations. Diplomatic fallout expected.', nationsInvolved: [ev.ownerId, ev.targetId] }, this.clock);
        }
      }

      const firedEscalations = evaluateEscalations(this.state, this.clock);
      for (const esc of firedEscalations) {
        events.push({ type: 'escalation_triggered', ...esc });
      }

      recordEventsToNewspaper(this.state, events, this.clock);
      const rankingArticle = publishDailyRankings(this.state, this.clock);
      this.emit('newspaper_published', rankingArticle);
      for (const ev of events) this.emit(ev.type, ev);
      this.emit('day_changed', { day, escalationsFired: firedEscalations.length });
    });
  }

  // ---------------- Event Emitter ----------------

  on(eventName, handler) {
    if (!this._listeners.has(eventName)) this._listeners.set(eventName, new Set());
    this._listeners.get(eventName).add(handler);
    return () => this.off(eventName, handler);
  }

  off(eventName, handler) {
    this._listeners.get(eventName)?.delete(handler);
  }

  emit(eventName, payload) {
    const handlers = this._listeners.get(eventName);
    if (!handlers) return;
    for (const fn of handlers) fn(payload);
  }

  // ---------------- Clock Controls ----------------

  step(realDeltaMs) {
    return this.clock.advanceByRealMs(realDeltaMs);
  }

  stepGameHours(hours) {
    return this.clock.advanceByGameHours(hours, { ignorePause: true });
  }

  fastForwardDays(days) {
    return this.clock.fastForwardDays(days, { ignorePause: true });
  }

  pause() {
    return this.clock.pause();
  }

  resume() {
    return this.clock.resume();
  }

  setSpeedMultiplier(mult) {
    return this.clock.setSpeedMultiplier(mult);
  }

  // ---------------- Player & Scenario Actions ----------------

  queueUnit(nationId, cityId, unitType) {
    return queueUnitProduction(this.state, nationId, cityId, unitType);
  }

  startResearch(nationId, techId) {
    return startResearch(this.state, nationId, techId, this.clock);
  }

  /** Disabled: cities cannot be built from scratch; capture and annex instead. */
  startCityConstruction(nationId, provinceId, cityName) {
    return startCityConstruction(nationId, provinceId, cityName);
  }

  startCityAnnexation(nationId, cityId) {
    return startCityAnnexation(this.state, nationId, cityId, this.clock);
  }

  cancelCityAnnexation(nationId, cityId) {
    return cancelCityAnnexation(this.state, nationId, cityId);
  }

  mobilizeCity(nationId, cityId) {
    return startCityMobilization(this.state, nationId, cityId);
  }

  upgradeBuilding(nationId, cityId, buildingType) {
    return upgradeCityBuilding(this.state, nationId, cityId, buildingType, this.graph.landAdj);
  }

  buildMilitaryHighway(nationId, provinceId) {
    return buildMilitaryHighway(this.state, nationId, provinceId);
  }

  demolishMilitaryHighway(nationId, provinceId) {
    return demolishMilitaryHighway(this.state, nationId, provinceId);
  }

  moveUnit(unitId, targetNodeId) {
    return orderUnitMove(this.state, this.graph, unitId, targetNodeId);
  }

  airTransportUnit(unitId, destinationCityId) {
    return orderAirTransportUnit(this.state, unitId, destinationCityId);
  }

  splitUnitStack(nationId, unitId, ratio = 0.5) {
    const res = splitUnitStack(this.state, nationId, unitId, ratio);
    if (res.ok) this.emit('unit_split', { nationId, unitId, newUnitId: res.newUnit.id });
    return res;
  }

  mergeProvinceUnits(nationId, provinceId, unitIds = null) {
    const res = mergeProvinceUnits(this.state, nationId, provinceId, unitIds);
    if (res.ok) this.emit('units_merged', { nationId, provinceId, mergedCount: res.mergedCount });
    return res;
  }

  getCombatPreview(nationId, attackerIds, targetProvinceId) {
    return getCombatPreview(this.state, this.movementGraph, nationId, attackerIds, targetProvinceId);
  }


  // ---------------- Pass 2: doctrines, market, intel, missiles ----------------

  getDoctrine(nationId) {
    return getDoctrine(nationId);
  }

  getUnitDisplayMeta(unitOrTypeId, iso3, level) {
    return getUnitDisplayMeta(unitOrTypeId, iso3, level, this.state);
  }

  getMobilizationInfo(nationId, unitType) {
    const tpl = UNIT_CATALOG[unitType];
    if (!tpl) return null;
    return {
      cost: doctrineCostFor(nationId, unitType, tpl.cost),
      hours: doctrineTimeFor(nationId, unitType, tpl.productionHours),
      meta: getUnitDisplayMeta(unitType, nationId, null, this.state),
    };
  }

  getMarket() { return getMarket(this.state); }
  buyResource(nationId, resource, amount) { return buyResource(this.state, nationId, resource, amount); }
  sellResource(nationId, resource, amount) { return sellResource(this.state, nationId, resource, amount); }
  proposeTrade(fromId, toId, give, want) { return proposeTrade(this.state, fromId, toId, give, want, this.clock); }
  getTradeOffers(nationId) { return (this.state.tradeOffers || []).filter((o) => !nationId || o.fromId === nationId || o.toId === nationId); }

  getAgentTypes() { return AGENT_TYPES; }
  deployAgent(nationId, targetId, type) { return deployAgent(this.state, nationId, targetId, type, this.clock); }
  recallAgent(nationId, agentId) { return recallAgent(this.state, nationId, agentId); }
  getAgents(nationId) { return (this.state.agents || []).filter((a) => !nationId || a.ownerId === nationId); }
  getReconTargets(nationId) { return [...reconTargetsFor(this.state, nationId || this.playerNationId)]; }

  getMissilePreview(nationId, launcherId, targetProvinceId) { return getMissilePreview(this.state, this.graph, nationId, launcherId, targetProvinceId); }
  launchMissileStrike(nationId, launcherId, targetProvinceId) {
    const events = [];
    const res = launchMissileStrike(this.state, this.graph, nationId, launcherId, targetProvinceId, this.clock, events, this._rng);
    for (const ev of events) {
      if (ev.type === 'missile_strike') {
        const an = this.state.nations[ev.nationId]?.name || ev.nationId;
        const tn = this.state.nations[ev.targetOwnerId]?.name || ev.targetOwnerId;
        publishArticle(this.state, {
          category: 'war', severity: 'critical',
          headline: 'BREAKING: ' + an + ' launches ' + (ev.launcherType === 'heavy_bomber' ? 'strategic bomber' : 'cruise missile') + ' strike on ' + ev.targetName + ' (' + tn + ')' + (ev.intercepted ? ' — intercepted by air defenses' : ''),
          body: ev.intercepted
            ? tn + ' air defenses intercepted the incoming strike over ' + ev.targetName + '.'
            : 'Strikes hit ' + ev.targetName + ', damaging defending forces and infrastructure. Regional alert level raised.',
          nationsInvolved: [ev.nationId, ev.targetOwnerId],
        }, this.clock);
      }
      this.emit(ev.type, ev);
    }
    return res;
  }

  getCityEconomyBreakdown(cityId) { return getCityEconomyBreakdown(this.state, cityId, this.graph.landAdj); }

  createCoalition(leaderId, options = {}) {
    const events = [];
    const res = createCoalition(this.state, leaderId, options, this.clock, events);
    if (res.ok) {
      const ln = this.state.nations[leaderId]?.name || leaderId;
      this.publishArticle({
        category: 'diplomacy',
        severity: 'high',
        tag: 'Alliance Call',
        authorId: leaderId,
        headline: `${ln} Founds New Coalition: ${res.coalition.name} (${res.coalition.shortName})`,
        body: res.coalition.description || `${ln} has formally established ${res.coalition.name}, opening membership to aligned powers.`,
        nationsInvolved: [leaderId],
      });
      for (const ev of events) this.emit('coalition_event', ev);
    }
    return res;
  }

  setRightOfWay(nationId, targetId, enabled = true) {
    if (!this.state.nations[nationId] || !this.state.nations[targetId] || nationId === targetId) {
      return { ok: false, error: 'Invalid nations' };
    }
    const rel = getRelation(this.state.relations, nationId, targetId);
    if (rel === 'war') return { ok: false, error: 'Cannot grant Right of Way while at war' };
    if (rel === 'coalition') return { ok: true, status: 'coalition', note: 'Already coalition allies' };
    const next = enabled ? 'right_of_way' : 'peace';
    setRelation(this.state.relations, nationId, targetId, next);
    this.emit('diplomacy_event', { type: 'right_of_way', nationId, targetId, status: next });
    return { ok: true, status: next };
  }

  applyToCoalition(nationId, coalitionId) {
    return applyToCoalition(this.state, nationId, coalitionId, this.clock);
  }

  approveCoalitionApplication(coalitionId, applicantId, leaderId) {
    const events = [];
    const res = approveCoalitionApplication(this.state, coalitionId, applicantId, leaderId, this.clock, events);
    recordEventsToNewspaper(this.state, events, this.clock);
    for (const ev of events) this.emit('coalition_event', ev);
    return res;
  }

  castCoalitionVote(coalitionId, applicantId, voterId, approve) {
    const events = [];
    const res = castCoalitionVote(this.state, coalitionId, applicantId, voterId, approve, this.clock, events);
    recordEventsToNewspaper(this.state, events, this.clock);
    for (const ev of events) this.emit('coalition_event', ev);
    return res;
  }

  leaveCoalition(nationId) {
    const events = [];
    const res = leaveCoalition(this.state, nationId, this.clock, events);
    recordEventsToNewspaper(this.state, events, this.clock);
    for (const ev of events) this.emit('coalition_event', ev);
    return res;
  }

  postUNMessage(payload) {
    return postUNMessage(this.state, payload, this.clock);
  }

  publishArticle(article) {
    const entry = publishArticle(this.state, article, this.clock);
    this.emit('newspaper_published', entry);
    return entry;
  }

  imposeSanction(fromNationId, targetNationId, reason) {
    const res = imposeSanction(this.state, fromNationId, targetNationId, reason, this.clock);
    if (res.ok) this.emit('newspaper_published', res.article);
    return res;
  }

  declareWar(aggressorId, targetId) {
    const res = declareWar(this.state, aggressorId, targetId, this.clock);
    if (res.ok) this.emit('newspaper_published', res.article);
    return res;
  }

  proposePeace(fromId, toId) {
    const res = proposePeace(this.state, fromId, toId, this.clock);
    if (res.ok && res.article) this.emit('newspaper_published', res.article);
    return res;
  }

  acceptPeace(accepterId, fromId) {
    const res = acceptPeace(this.state, accepterId, fromId, this.clock);
    if (res.ok && res.article) this.emit('newspaper_published', res.article);
    return res;
  }

  rejectPeace(rejecterId, fromId) {
    return rejectPeace(this.state, rejecterId, fromId);
  }

  getPeaceOffers(nationId) {
    return Object.values(this.state.peaceOffers || {}).filter((o) => !nationId || o.toId === nationId || o.fromId === nationId);
  }

  triggerEscalation(triggerId) {
    const fired = evaluateEscalations(this.state, this.clock, { forceTriggerId: triggerId });
    if (fired.length > 0) {
      for (const f of fired) nudgeMarketOnEscalation(this.state, f.triggerId || triggerId);
    }
    const events = fired.map((e) => ({ type: 'escalation_triggered', ...e }));
    recordEventsToNewspaper(this.state, events, this.clock);
    for (const ev of events) this.emit('escalation_triggered', ev);
    return fired;
  }

  // ---------------- PixiJS UI Selectors & Read-Only Snapshots ----------------

  getStateSnapshot() {
    return {
      clock: this.clock.getSnapshot(),
      globalTension: this.state.globalTension,
      nationCount: Object.keys(this.state.nations).length,
      provinceCount: Object.keys(this.state.provinces).length,
      cityCount: Object.keys(this.state.cities).length,
      unitCount: Object.keys(this.state.units).length,
      activeWars: this.state.activeWars.filter((w) => w.active),
      coalitionCount: Object.keys(this.state.coalitions).length,
      escalationsTriggered: Object.values(this.state.escalations).filter((e) => e.triggered).map((e) => e.id),
    };
  }

  getNationView(nationId) {
    const nation = this.state.nations[nationId];
    if (!nation) return null;
    const econ = this.state.economies[nationId];
    const cities = Object.values(this.state.cities)
      .filter((c) => c.nationId === nationId)
      .map((c) => ({
        ...c,
        airbaseCapabilities: getAirbaseCapabilities(c),
        borderModifiers: getCoalitionBorderModifiers(this.state, c.provinceId, this.graph.landAdj),
        productionQueue: this.state.productionQueues[c.id] || [],
      }));
    const provinces = Object.values(this.state.provinces).filter((p) => p.ownerId === nationId);
    const units = Object.values(this.state.units).filter((u) => u.ownerId === nationId && u.hp > 0);
    const coalition = nation.coalitionId ? this.state.coalitions[nation.coalitionId] : null;
    return {
      nation,
      economy: econ,
      research: this.state.research[nationId],
      cities,
      provinces,
      units,
      coalition,
    };
  }

  /**
   * Direct overlay selector designed for PixiJS map integration (app.js).
   */
  getMapOverlayState() {
    const provinceOwners = {};
    const highways = [];
    const insurgencyAlerts = [];

    for (const p of Object.values(this.state.provinces)) {
      provinceOwners[p.id] = p.ownerId;
      if (p.hasHighway) highways.push(p.id);
      if (p.insurgencyRisk >= 0.35) {
        insurgencyAlerts.push({ provinceId: p.id, ownerId: p.ownerId, risk: p.insurgencyRisk, morale: p.morale });
      }
    }

    const cities = Object.values(this.state.cities).map((c) => ({
      id: c.id,
      name: c.name,
      nationId: c.nationId,
      provinceId: c.provinceId,
      x: c.x,
      y: c.y,
      isCapital: c.isCapital,
      mobilized: c.mobilized,
      isOccupied: Boolean(c.isOccupied),
      isAnnexed: c.isAnnexed !== false,
      originalOwnerId: c.originalOwnerId || c.originalNationId || c.nationId,
      airbaseLevel: c.buildings?.airbase || 0,
      buildings: { ...(c.buildings || {}) },
      population: c.population || 0,
      mobilizationHoursRemaining: c.mobilizationHoursRemaining || 0,
      morale: c.morale,
    }));

    const recon = reconTargetsFor(this.state, this.playerNationId || 'USA');
    const units = Object.values(this.state.units).map((u) => ({
      id: u.id,
      ownerId: u.ownerId,
      type: u.type,
      domain: u.domain,
      locationId: u.locationId,
      x: u.x,
      y: u.y,
      hp: u.hp,
      maxHp: u.maxHp,
      status: u.status,
      path: u.path || [],
      category: UNIT_CATALOG[u.type]?.category || 'infantry',
      name: UNIT_CATALOG[u.type]?.name || u.type,
      morale: u.morale ?? 80,
      speed: u.speed || 20,
      moveProgress: u.moveProgress || 0,
      airlift: u.airlift ? { ...u.airlift } : null,
      embarked: Boolean(u.embarked),
      canCapture: Boolean(u.canCapture),
      stackSize: u.stackSize || 1,
      level: u.level || 1,
      stealth: Boolean(u.stealth),
      servicedCount: u.servicedCount ?? null,
      platformName: u.platformName || null,
      doctrine: getDoctrineId(u.ownerId),
      reconRevealed: recon.has(u.ownerId),
    }));

    return {
      clock: this.clock.getSnapshot(),
      provinceOwners,
      highways,
      cities,
      units,
      insurgencyAlerts,
      activeWars: this.state.activeWars.filter((w) => w.active),
      missileArcs: (this.state.missileArcs || []).map((a) => ({ ...a })),
      reconTargets: [...recon],
    };
  }

  getNewspaper(filters = {}) {
    return this.state.newspaper.filter((a) => {
      if (filters.day !== undefined && a.day !== filters.day) return false;
      if (filters.category && a.category !== filters.category) return false;
      if (filters.nationId && !a.nationsInvolved.includes(filters.nationId)) return false;
      return true;
    });
  }

  getUNMessages(filters = {}) {
    return this.state.unMessages.filter((m) => {
      if (filters.scope && m.scope !== filters.scope) return false;
      if (filters.viewerNationId) {
        const viewer = filters.viewerNationId;
        if (m.scope === 'bilateral' && m.senderId !== viewer && m.recipientId !== viewer) return false;
        if (m.scope === 'coalition' && this.state.nations[viewer]?.coalitionId !== m.coalitionId) return false;
      }
      return true;
    });
  }

  getCoalitions() {
    return Object.values(this.state.coalitions);
  }

  getEscalations() {
    return Object.values(this.state.escalations);
  }

  getResearchTree(nationId) {
    const rState = nationId ? this.state.research[nationId] : null;
    return {
      tree: RESEARCH_TREE,
      unlocked: rState?.unlocked || [],
      active: rState?.active || [],
    };
  }

  getUnitCatalog() {
    return UNIT_CATALOG;
  }

  getRelation(a, b) {
    return getRelation(this.state.relations, a, b);
  }

  // ---------------- Serialization ----------------

  serialize() {
    return JSON.stringify({
      version: 1,
      seed: this.seed,
      playerNationId: this.playerNationId,
      clock: this.clock.serialize(),
      state: {
        ...this.state,
        seaZones: undefined, // reconstructed from mapData on deserialize
      },
    });
  }

  deserialize(serializedJson) {
    const parsed = typeof serializedJson === 'string' ? JSON.parse(serializedJson) : serializedJson;
    this.seed = parsed.seed ?? this.seed;
    this._rng = createSeededRng(this.seed);
    this.playerNationId = parsed.playerNationId ?? null;
    this.clock = SimulationClock.deserialize(parsed.clock);
    this.state = {
      ...parsed.state,
      seaZones: this.graph.seaZones,
    };
    registerPass2Catalog();
    ensurePass2State(this.state, this.graph);
    this._bindClockHooks();
    return this;
  }

  static fromSerialized(serializedJson, mapData) {
    const engine = new OperationColdWarEngine(mapData);
    return engine.deserialize(serializedJson);
  }
}

export function createEngine(mapData, options = {}) {
  return new OperationColdWarEngine(mapData, options);
}

export {
  SimulationClock,
  TIME_SCALE,
  GAME_HOURS_PER_DAY,
  REAL_MS_PER_GAME_HOUR,
  SUPERPOWER_CODES,
  SUPERPOWER_STARTING_CITIES,
  SUPPORTIVE_STARTING_CITIES,
  SUPPORTIVE_POWER_CODES,
  STANDARD_STARTING_CITIES,
  MILITARY_BASELINES_2026,
  CHOKEPOINT_NATIONS,
  PREFORMED_COALITIONS,
  STARTING_ACTIVE_WARS,
  ESCALATION_TRIGGERS,
  RESOURCE_TYPES,
  CITY_MOBILIZATION_HOURS,
  CITY_CONSTRUCTION_HOURS,
  CITY_ANNEXATION_HOURS,
  CITY_ANNEXATION_COST,
  OCCUPIED_CITY_OUTPUT_MULTIPLIER,
  MILITARY_HIGHWAY_SPEED_MULTIPLIER,
  COALITION_DAILY_CONTRIBUTION_RATE,
  COALITION_EXIT_REFUND_RATE,
  BUILDING_SPECS,
  TERRAIN_MODIFIERS,
  RESEARCH_TREE,
  UNIT_CATALOG,
  getAirbaseCapabilities,
  getCoalitionBorderModifiers,
  getEffectiveUnitSpeed,
  getProvinceDefenseMultiplier,
  formatBuildingName,
  pluralize,
  shortNationName,
  findPath,
  resolveCombat,
  areAtWar,
  areAllies,
};

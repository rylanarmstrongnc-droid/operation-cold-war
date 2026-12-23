// Operation Cold War — Decentralized AI Nation Logic, UN Tab Messaging & Global Newspaper Feed

import { areAtWar, setRelation, getRelation } from './geopolitics.js';
import {
  CITY_ANNEXATION_COST,
  startCityAnnexation,
  MILITARY_HIGHWAY_COST,
  buildMilitaryHighway,
  castCoalitionVote,
  approveCoalitionApplication,
  hasResources,
  upgradeCityBuilding,
} from './economy.js';
import {
  RESEARCH_TREE,
  orderUnitMove,
  queueUnitProduction,
  startResearch,
} from './units_research.js';

const LEADER_PERSONAS = ['realist', 'hawkish', 'pragmatic', 'defensive', 'expansionist'];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Initialize strictly per-nation AI state (no shared hive-mind or global AI memory).
 */
// Baseline rivalries: negative leader attitudes in both directions.
export const BASELINE_RIVALRIES = [
  ['CHN', 'TWN', -80], ['USA', 'CUB', -60], ['USA', 'IRN', -85], ['RUS', 'UKR', -85],
  ['PRK', 'KOR', -80], ['ISR', 'IRN', -85], ['IND', 'PAK', -60], ['RUS', 'USA', -50], ['CHN', 'USA', -40],
];

export function seedRivalAttitudes(aiBrains, state) {
  for (const [a, b, value] of BASELINE_RIVALRIES) {
    if (!state.nations[a] || !state.nations[b]) continue;
    if (aiBrains[a]) aiBrains[a].leaderAttitudes[b] = value;
    if (aiBrains[b]) aiBrains[b].leaderAttitudes[a] = value;
  }
}

export function initializeAIBrains(state) {
  const aiBrains = {};
  for (const nation of Object.values(state.nations)) {
    const h = hashString(nation.id);
    const persona = LEADER_PERSONAS[h % LEADER_PERSONAS.length];
    aiBrains[nation.id] = {
      nationId: nation.id,
      persona,
      aggression: persona === 'hawkish' || persona === 'expansionist' ? 0.72 : (persona === 'defensive' ? 0.30 : 0.50),
      leaderAttitudes: {}, // local per-nation opinion (-100..+100) toward specific nations it interacts with
      perceivedThreats: {}, // local threat assessment per neighbor/enemy
      resourceVulnerabilities: [], // e.g. ['fuel', 'supplies']
      moraleAlert: false,
      lastDecisionHour: -1,
      lastStatementDay: 0,
    };
  }
  seedRivalAttitudes(aiBrains, state);
  return aiBrains;
}

export function initializeDiplomacyAndNews(state, clock) {
  const newspaper = [];
  const unMessages = [];

  // Publish Day 1 baseline headlines for starting active wars
  for (const war of state.activeWars || []) {
    newspaper.push({
      id: `news_init_${war.id}`,
      day: 1,
      hour: 0,
      category: 'war',
      headline: war.headline || `${war.name} Intensifies Across Frontlines`,
      body: `Hostilities between ${state.nations[war.aggressor]?.name || war.aggressor} and ${state.nations[war.defender]?.name || war.defender} remain active as global powers monitor the theater.`,
      nationsInvolved: [war.aggressor, war.defender],
      severity: 'high',
    });
  }

  newspaper.push({
    id: 'news_init_global_order',
    day: 1,
    hour: 0,
    category: 'diplomacy',
    headline: '2026 Strategic Order: Major Coalitions on High Alert as Global Tensions Rise',
    body: 'NATO, the Moscow-Tehran-Pyongyang Axis, the Sino-Pacific Partnership, and Indo-Pacific allies mobilize reserves amid active conflicts in Eastern Europe and the Persian Gulf.',
    nationsInvolved: ['USA', 'RUS', 'CHN', 'UKR', 'IRN'],
    severity: 'medium',
  });

  unMessages.push({
    id: 'un_init_1',
    day: 1,
    hour: 0,
    senderId: 'USA',
    scope: 'public',
    recipientId: null,
    coalitionId: null,
    subject: 'Security Council Briefing on Maritime Chokepoints',
    body: 'The United States urges all UN member states to respect freedom of navigation through the Strait of Hormuz, Suez Canal, and Malacca Strait.',
  });

  return { newspaper, unMessages, _newsSeq: newspaper.length + 1, _unSeq: unMessages.length + 1 };
}

export function publishArticle(state, article, clock) {
  state._newsSeq = (state._newsSeq || 1) + 1;
  const entry = {
    id: `news_${state._newsSeq}`,
    day: clock ? clock.getDay() : (article.day || 1),
    hour: clock ? clock.getHour() : (article.hour || 0),
    category: article.category || 'diplomacy',
    headline: article.headline,
    body: article.body || '',
    nationsInvolved: article.nationsInvolved || [],
    severity: article.severity || 'normal',
    authorId: article.anonymous ? null : (article.authorId || null),
    anonymous: Boolean(article.anonymous),
    tag: article.tag || null,
  };
  state.newspaper.push(entry);
  if (state.newspaper.length > 500) {
    state.newspaper.splice(0, state.newspaper.length - 500);
  }
  return entry;
}

export function postUNMessage(state, payload, clock) {
  const { senderId, scope = 'public', recipientId = null, coalitionId = null, subject = '', body = '' } = payload;
  if (!state.nations[senderId]) return { ok: false, error: 'Invalid sender nation' };
  if (!['public', 'bilateral', 'coalition'].includes(scope)) {
    return { ok: false, error: 'Invalid UN message scope' };
  }
  if (scope === 'bilateral' && (!recipientId || !state.nations[recipientId])) {
    return { ok: false, error: 'Bilateral message requires a valid recipientId' };
  }
  if (scope === 'coalition') {
    const cid = coalitionId || state.nations[senderId].coalitionId;
    if (!cid || !state.coalitions[cid]) return { ok: false, error: 'Sender is not in a valid coalition' };
  }

  state._unSeq = (state._unSeq || 1) + 1;
  const msg = {
    id: `un_${state._unSeq}`,
    day: clock ? clock.getDay() : 1,
    hour: clock ? clock.getHour() : 0,
    senderId,
    scope,
    recipientId: scope === 'bilateral' ? recipientId : null,
    coalitionId: scope === 'coalition' ? (coalitionId || state.nations[senderId].coalitionId) : null,
    subject: subject || 'Diplomatic Communique',
    body,
  };
  state.unMessages.push(msg);
  if (state.unMessages.length > 500) {
    state.unMessages.splice(0, state.unMessages.length - 500);
  }
  return { ok: true, message: msg };
}

export function imposeSanction(state, fromNationId, targetNationId, reason, clock) {
  const from = state.nations[fromNationId];
  const target = state.nations[targetNationId];
  if (!from || !target || fromNationId === targetNationId) {
    return { ok: false, error: 'Invalid sanction nations' };
  }
  if (!from.sanctionsAgainst.includes(targetNationId)) from.sanctionsAgainst.push(targetNationId);
  if (!target.sanctionedBy.includes(fromNationId)) target.sanctionedBy.push(fromNationId);

  const brain = state.aiBrains?.[targetNationId];
  if (brain) {
    brain.leaderAttitudes[fromNationId] = Math.max(-100, (brain.leaderAttitudes[fromNationId] || 0) - 25);
  }

  const article = publishArticle(state, {
    category: 'sanction',
    headline: `${from.name} Imposes Economic Sanctions on ${target.name}`,
    body: reason || `${from.name} announced sweeping trade and financial restrictions targeting ${target.name}, citing regional security concerns.`,
    nationsInvolved: [fromNationId, targetNationId],
    severity: 'medium',
  }, clock);

  postUNMessage(state, {
    senderId: fromNationId,
    scope: 'public',
    subject: `Sanctions Notice: ${target.name}`,
    body: article.body,
  }, clock);

  return { ok: true, article };
}

export function declareWar(state, aggressorId, targetId, clock) {
  const agg = state.nations[aggressorId];
  const tgt = state.nations[targetId];
  if (!agg || !tgt || aggressorId === targetId) return { ok: false, error: 'Invalid nations' };
  if (areAtWar(state.relations, aggressorId, targetId)) return { ok: false, error: 'Already at war' };

  setRelation(state.relations, aggressorId, targetId, 'war');
  agg.tension = Math.min(100, agg.tension + 15);
  tgt.tension = Math.min(100, tgt.tension + 20);
  state.globalTension = Math.min(100, (state.globalTension || 45) + 5);

  const warRecord = {
    id: `war_${aggressorId}_${targetId}_d${clock ? clock.getDay() : 1}`,
    aggressor: aggressorId,
    defender: targetId,
    name: `${agg.name}–${tgt.name} War`,
    startedDay: clock ? clock.getDay() : 1,
    active: true,
  };
  state.activeWars.push(warRecord);

  const article = publishArticle(state, {
    category: 'war',
    headline: `WAR DECLARED: ${agg.name} Opens Hostilities Against ${tgt.name}`,
    body: `Diplomatic channels have collapsed as ${agg.name} formally declares war on ${tgt.name}.`,
    nationsInvolved: [aggressorId, targetId],
    severity: 'high',
  }, clock);

  return { ok: true, war: warRecord, article };
}

function peaceKey(a, b) { return a < b ? `${a}::${b}` : `${b}::${a}`; }

function concludePeace(state, fromId, toId, clock) {
  setRelation(state.relations, fromId, toId, 'peace');
  for (const w of state.activeWars) {
    if (
      w.active &&
      ((w.aggressor === fromId && w.defender === toId) || (w.aggressor === toId && w.defender === fromId))
    ) {
      w.active = false;
      w.endedDay = clock ? clock.getDay() : 1;
    }
  }
  const article = publishArticle(state, {
    category: 'diplomacy',
    headline: `Ceasefire Reached Between ${state.nations[fromId]?.name} and ${state.nations[toId]?.name}`,
    body: `Envoys from ${state.nations[fromId]?.name} and ${state.nations[toId]?.name} have signed an armistice halting active hostilities.`,
    nationsInvolved: [fromId, toId],
    severity: 'medium',
  }, clock);
  if (state.peaceOffers) delete state.peaceOffers[peaceKey(fromId, toId)];
  return { ok: true, accepted: true, article };
}

/**
 * Propose peace. Peace is NOT unilateral: the offer is stored until the other nation accepts it
 * (via acceptPeace, or by proposing peace back). Returns { ok, pending: true } while awaiting acceptance.
 */
export function proposePeace(state, fromId, toId, clock) {
  if (!state.nations[fromId] || !state.nations[toId] || fromId === toId) return { ok: false, error: 'Invalid nations' };
  if (!areAtWar(state.relations, fromId, toId)) return { ok: false, error: 'Nations are not at war' };
  if (!state.peaceOffers) state.peaceOffers = {};
  const key = peaceKey(fromId, toId);
  const existing = state.peaceOffers[key];
  if (existing && existing.fromId === toId && existing.toId === fromId) {
    // Mutual proposal = acceptance
    return concludePeace(state, fromId, toId, clock);
  }
  const offer = { fromId, toId, offeredDay: clock ? clock.getDay() : 1, offeredHour: clock ? clock.getHour() : 0 };
  state.peaceOffers[key] = offer;
  postUNMessage(state, {
    senderId: fromId,
    scope: 'bilateral',
    recipientId: toId,
    subject: 'Peace Proposal',
    body: `${state.nations[fromId].name} proposes a ceasefire to ${state.nations[toId].name}.`,
  }, clock);
  return { ok: true, pending: true, offer };
}

/** The recipient of a pending peace offer accepts it, ending the war. */
export function acceptPeace(state, accepterId, fromId, clock) {
  if (!state.peaceOffers) state.peaceOffers = {};
  const offer = state.peaceOffers[peaceKey(accepterId, fromId)];
  if (!offer || offer.toId !== accepterId || offer.fromId !== fromId) {
    return { ok: false, error: 'No pending peace offer from that nation' };
  }
  if (!areAtWar(state.relations, fromId, accepterId)) {
    delete state.peaceOffers[peaceKey(accepterId, fromId)];
    return { ok: false, error: 'Nations are not at war' };
  }
  return concludePeace(state, accepterId, fromId, clock);
}

/** The recipient rejects a pending peace offer. */
export function rejectPeace(state, rejecterId, fromId) {
  if (!state.peaceOffers) state.peaceOffers = {};
  const key = peaceKey(rejecterId, fromId);
  const offer = state.peaceOffers[key];
  if (!offer || offer.toId !== rejecterId) return { ok: false, error: 'No pending peace offer from that nation' };
  delete state.peaceOffers[key];
  return { ok: true, rejected: true };
}

export function publishDailyRankings(state, clock) {
  const ranked = Object.values(state.nations)
    .map((n) => {
      const unitPower = Object.values(state.units)
        .filter((u) => u.ownerId === n.id && u.hp > 0)
        .reduce((sum, u) => sum + u.hp, 0);
      const cityCount = Object.values(state.cities).filter((c) => c.nationId === n.id).length;
      return {
        id: n.id,
        name: n.name,
        score: Math.round(n.victoryPoints + unitPower * 0.4 + cityCount * 5),
        cityCount,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  const summary = ranked.map((r, i) => `#${i + 1} ${r.name} (${r.score} pts, ${r.cityCount} cities)`).join(' | ');
  return publishArticle(state, {
    category: 'ranking',
    headline: `Day ${clock.getDay()} Global Power Index — ${ranked[0]?.name || 'USA'} Leads Strategic Rankings`,
    body: summary,
    nationsInvolved: ranked.slice(0, 5).map((r) => r.id),
    severity: 'normal',
  }, clock);
}

export function recordEventsToNewspaper(state, events, clock) {
  for (const ev of events) {
    if (ev.type === 'escalation_triggered') {
      publishArticle(state, {
        category: 'escalation',
        headline: ev.headline,
        body: ev.summary,
        nationsInvolved: [ev.aggressor, ...(ev.targets || [])],
        severity: 'critical',
      }, clock);
    } else if (ev.type === 'province_captured') {
      publishArticle(state, {
        category: 'battle',
        headline: `${state.nations[ev.toNation]?.name || ev.toNation} Captures ${ev.provinceName}`,
        body: `Ground forces from ${state.nations[ev.toNation]?.name || ev.toNation} seized ${ev.provinceName} from ${state.nations[ev.fromNation]?.name || ev.fromNation}.`,
        nationsInvolved: [ev.toNation, ev.fromNation],
        severity: 'medium',
      }, clock);
    } else if (ev.type === 'city_annexed') {
      const orig = ev.originalOwnerId && ev.originalOwnerId !== ev.nationId
        ? ` (formerly ${state.nations[ev.originalOwnerId]?.name || ev.originalOwnerId})`
        : '';
      publishArticle(state, {
        category: 'annexation',
        headline: `${state.nations[ev.nationId]?.name || ev.nationId} Formally Annexes ${ev.cityName}${orig}`,
        body: `After a 10-day annexation process, ${ev.cityName} has been fully integrated into ${state.nations[ev.nationId]?.name || ev.nationId}, restoring full economic output and mobilization.`,
        nationsInvolved: [ev.nationId, ...(ev.originalOwnerId && ev.originalOwnerId !== ev.nationId ? [ev.originalOwnerId] : [])],
        severity: 'medium',
      }, clock);
    } else if (ev.type === 'coalition_admitted') {
      const cname = state.coalitions[ev.coalitionId]?.shortName || ev.coalitionId;
      publishArticle(state, {
        category: 'coalition',
        headline: `${state.nations[ev.nationId]?.name} Admitted to ${cname}`,
        body: ev.debtPaidOff > 0
          ? `${state.nations[ev.nationId]?.name} officially joined ${cname} after the coalition reserve cleared $${Math.round(ev.debtPaidOff)} in sovereign debt.`
          : `Following leader approval and a majority member poll, ${state.nations[ev.nationId]?.name} joined ${cname}.`,
        nationsInvolved: [ev.nationId],
        severity: 'medium',
      }, clock);
    } else if (ev.type === 'coalition_exit') {
      const cname = state.coalitions[ev.coalitionId]?.shortName || ev.coalitionId;
      publishArticle(state, {
        category: 'coalition',
        headline: `${state.nations[ev.nationId]?.name} Withdraws From ${cname}`,
        body: `${state.nations[ev.nationId]?.name} exited ${cname} with a 50% reserve refund; neighboring alliance border cities have raised defensive readiness.`,
        nationsInvolved: [ev.nationId],
        severity: 'medium',
      }, clock);
    } else if (ev.type === 'insurgency_spawned') {
      publishArticle(state, {
        category: 'insurgency',
        headline: `Insurgency Erupts in ${ev.provinceName}`,
        body: `Low morale and border instability in ${ev.provinceName} (${state.nations[ev.nationId]?.name}) have sparked rogue militia activity.`,
        nationsInvolved: [ev.nationId],
        severity: 'medium',
      }, clock);
    }
  }
}

// ---------------- Per-Nation AI Decision Loop ----------------

/**
 * Assess a single nation's local morale, threats, and resource vulnerabilities (strictly local view).
 */
function assessNationSituation(state, nationId, graph) {
  const nation = state.nations[nationId];
  const econ = state.economies[nationId];
  const brain = state.aiBrains[nationId];
  if (!nation || !econ || !brain) return null;

  // 1. Resource vulnerabilities
  const vulns = [];
  if ((econ.resources.money || 0) < 2500 || (econ.debt || 0) > 0) vulns.push('money');
  if ((econ.resources.supplies || 0) < 900) vulns.push('supplies');
  if ((econ.resources.fuel || 0) < 700) vulns.push('fuel');
  if ((econ.resources.manpower || 0) < 1000) vulns.push('manpower');
  brain.resourceVulnerabilities = vulns;

  // 2. Local threat scan (active wars + hostile bordering provinces + former coalition neighbor leaving)
  const ownedProvs = Object.values(state.provinces).filter((p) => p.ownerId === nationId);
  const ownedCities = Object.values(state.cities).filter((c) => c.nationId === nationId);
  const activeEnemies = new Set();
  const threatenedProvs = [];

  for (const prov of ownedProvs) {
    const neighbors = graph.landAdj[prov.id] || [];
    for (const nid of neighbors) {
      const nProv = state.provinces[nid];
      if (!nProv || nProv.ownerId === nationId) continue;
      if (areAtWar(state.relations, nationId, nProv.ownerId)) {
        activeEnemies.add(nProv.ownerId);
        threatenedProvs.push({ ownProvId: prov.id, enemyProvId: nid, enemyId: nProv.ownerId });
      }
    }
  }

  // Also include non-bordering active wars (e.g. USA vs IRN)
  for (const w of state.activeWars) {
    if (!w.active) continue;
    if (w.aggressor === nationId) activeEnemies.add(w.defender);
    if (w.defender === nationId) activeEnemies.add(w.aggressor);
  }

  brain.perceivedThreats = {};
  for (const eid of activeEnemies) {
    brain.perceivedThreats[eid] = 85;
    brain.leaderAttitudes[eid] = Math.max(-100, (brain.leaderAttitudes[eid] || -20) - 5);
  }

  // 3. Morale alert
  const lowMoraleProv = ownedProvs.find((p) => p.morale < 55 || p.insurgencyRisk > 0.35);
  brain.moraleAlert = Boolean(lowMoraleProv) || nation.morale < 55;

  return {
    nation,
    econ,
    brain,
    ownedProvs,
    ownedCities,
    activeEnemies: [...activeEnemies],
    threatenedProvs,
    lowMoraleProv,
  };
}

/**
 * Run decentralized AI decisions for AI-controlled nations (batched every 6 in-game hours for clean performance).
 */
export function tickAIDecisions(state, graph, clock, eventsOut = [], hookTotalHour = null) {
  // Use the hour being processed by the clock hook: during a multi-hour bulk step the clock's
  // elapsedGameHours already equals the end of the step, which would break the 6h cadence.
  const totalHour = Number.isFinite(hookTotalHour) ? hookTotalHour : Math.floor(clock.elapsedGameHours);
  if (totalHour === 0 || totalHour % 6 !== 0) return;
  const aiStep = Math.floor(totalHour / 6);

  const day = clock.getDay();

  // Prioritize active-war nations, superpowers, chokepoint nations, and a rotating slice of other nations
  const allIds = Object.keys(state.nations);
  for (let i = 0; i < allIds.length; i++) {
    const nationId = allIds[i];
    const nation = state.nations[nationId];
    if (!nation || nation.isPlayer) continue;

    const inWar = state.activeWars.some((w) => w.active && (w.aggressor === nationId || w.defender === nationId));
    const isPriority = inWar || nation.isSuperpower || Boolean(nation.chokepoint);
    // Non-priority minor nations run on a staggered 24h cadence to keep 222-nation simulation ultra-fast
    if (!isPriority && (i + aiStep) % 4 !== 0) continue;

    const sit = assessNationSituation(state, nationId, graph);
    if (!sit || sit.ownedCities.length === 0) continue;

    const { econ, brain, ownedCities, ownedProvs, activeEnemies, threatenedProvs, lowMoraleProv } = sit;
    brain.lastDecisionHour = totalHour;
    const capital = ownedCities.find((c) => c.isCapital) || ownedCities[0];

    // 1. Vote on any pending coalition applications using this nation's own leader attitude
    if (nation.coalitionId) {
      const coal = state.coalitions[nation.coalitionId];
      if (coal) {
        for (const app of Object.values(coal.pendingApplications || {})) {
          if (app.votes[nationId] !== undefined) continue;
          const attitude = brain.leaderAttitudes[app.applicantId] ?? 15;
          const approve = attitude >= 0 && !areAtWar(state.relations, nationId, app.applicantId);
          castCoalitionVote(state, coal.id, app.applicantId, nationId, approve, clock, eventsOut);
        }
      }
    }

    // 1b. Coalition leader (AI) approves or rejects pending applications
    if (nation.coalitionId) {
      const coal = state.coalitions[nation.coalitionId];
      if (coal && coal.leaderId === nationId) {
        for (const app of Object.values(coal.pendingApplications || {})) {
          if (app.leaderApproved || app.status === 'awaiting_debt_payoff') continue;
          const applicantId = app.applicantId;
          const attitude = brain.leaderAttitudes[applicantId] ?? 15;
          const warWithMember = coal.members.some((m) => areAtWar(state.relations, m, applicantId));
          const hostile = attitude < 0 || warWithMember;
          if (hostile) {
            app.status = 'rejected';
            app.rejectedBy = nationId;
            delete coal.pendingApplications[applicantId];
            eventsOut.push({ type: 'coalition_application_rejected', coalitionId: coal.id, nationId: applicantId, day });
          } else {
            approveCoalitionApplication(state, coal.id, applicantId, nationId, clock, eventsOut);
            // Ask AI members to cast outstanding poll votes now so admission is not stalled
            for (const m of coal.members) {
              const live = coal.pendingApplications[applicantId];
              if (!live) break;
              if (live.votes[m] !== undefined || state.nations[m]?.isPlayer) continue;
              const mBrain = state.aiBrains[m];
              const mAtt = mBrain?.leaderAttitudes?.[applicantId] ?? 15;
              castCoalitionVote(state, coal.id, applicantId, m, mAtt >= 0 && !areAtWar(state.relations, m, applicantId), clock, eventsOut);
            }
          }
        }
      }
    }

    // 1c. Respond to pending peace offers addressed to this AI nation & expire stale offers
    for (const [offerKey, offer] of Object.entries(state.peaceOffers || {})) {
      if (!areAtWar(state.relations, offer.fromId, offer.toId) || day - (offer.day || 1) > 7) {
        delete state.peaceOffers[offerKey];
        continue;
      }
      if (offer.toId !== nationId) continue;
      const myPower = Object.values(state.units).filter((u) => u.ownerId === nationId && u.hp > 0).reduce((t, u) => t + u.hp, 0);
      const theirPower = Object.values(state.units).filter((u) => u.ownerId === offer.fromId && u.hp > 0).reduce((t, u) => t + u.hp, 0);
      const econExhausted = ((econ.debt || 0) > 0 || (econ.resources?.money || 0) < 500) && myPower < theirPower * 0.85;
      const warFatigue = nation.morale < 50 || myPower < theirPower * 0.6 || econExhausted;
      if (warFatigue) acceptPeace(state, nationId, offer.fromId, clock);
    }

    // 2. Research progression if a slot is free and no severe money vulnerability
    const rState = state.research[nationId];
    if (rState && rState.active.length < 1 && !brain.resourceVulnerabilities.includes('money')) {
      const candidateTech = Object.values(RESEARCH_TREE).find(
        (t) =>
          !rState.unlocked.includes(t.id) &&
          !rState.active.some((a) => a.techId === t.id) &&
          day >= t.minDay &&
          (t.prereqs || []).every((p) => rState.unlocked.includes(p)) &&
          hasResources(econ.resources, t.cost)
      );
      if (candidateTech) {
        startResearch(state, nationId, candidateTech.id, clock);
      }
    }

    // 3. Infrastructure & Defense decisions based on resource vulnerabilities & threat
    if (brain.resourceVulnerabilities.includes('supplies') || brain.resourceVulnerabilities.includes('money')) {
      upgradeCityBuilding(state, nationId, capital.id, 'armsIndustry', graph.landAdj);
    } else if (threatenedProvs.length > 0 || nation.chokepoint) {
      // Fortify threatened border or chokepoint city
      upgradeCityBuilding(state, nationId, capital.id, 'bunkers', graph.landAdj);
      // Build Military Highway on a frontline province if affordable
      const targetHwyProv = threatenedProvs[0]?.ownProvId || capital.provinceId;
      if (targetHwyProv && !state.provinces[targetHwyProv]?.hasHighway && hasResources(econ.resources, MILITARY_HIGHWAY_COST)) {
        buildMilitaryHighway(state, nationId, targetHwyProv);
      }
    } else if ((capital.buildings?.airbase || 0) < 2 && nation.isSuperpower && econ.resources.money > 10000) {
      upgradeCityBuilding(state, nationId, capital.id, 'airbase', graph.landAdj);
    }

    // 4. Annex captured occupied cities (the only way to gain more cities) when resources allow
    const annexations = econ.cityAnnexations || [];
    if (
      annexations.length === 0 &&
      econ.resources.money > CITY_ANNEXATION_COST.money * 2.2 &&
      econ.resources.manpower > CITY_ANNEXATION_COST.manpower * 1.8
    ) {
      const occupied = ownedCities.find((c) => c.isOccupied && !c.isAnnexed);
      if (occupied) {
        startCityAnnexation(state, nationId, occupied.id, clock);
      }
    }

    // 5. Unit production when under threat or below baseline force size
    const ownUnits = Object.values(state.units).filter((u) => u.ownerId === nationId && u.hp > 0);
    const desiredUnits = nation.isSuperpower ? 14 : (inWar ? 8 : 4);
    const prodQueue = state.productionQueues[capital.id] || [];
    if (ownUnits.length < desiredUnits && prodQueue.length === 0 && capital.mobilized) {
      const desiredType = (rState?.unlocked.includes('arm_mbt') && (capital.buildings?.armyBase || 0) >= 2)
        ? 'main_battle_tank'
        : 'motorized_infantry';
      queueUnitProduction(state, nationId, capital.id, desiredType);
    }

    // 6. Tactical movement: stabilize insurgency/low-morale provinces or push active war fronts
    const idleLandUnits = ownUnits.filter((u) => u.domain === 'land' && u.status === 'idle');
    if (idleLandUnits.length > 0) {
      if (lowMoraleProv) {
        orderUnitMove(state, graph, idleLandUnits[0].id, lowMoraleProv.id);
      } else if (threatenedProvs.length > 0 && idleLandUnits.length >= 2) {
        const front = threatenedProvs[0];
        orderUnitMove(state, graph, idleLandUnits[0].id, front.enemyProvId);
      }
    }

    // 7. Occasional AI UN diplomatic statement or roleplay sanction against active enemies
    if (activeEnemies.length > 0 && day > brain.lastStatementDay && (day % 2 === 0) && nation.isSuperpower) {
      brain.lastStatementDay = day;
      const enemyId = activeEnemies[0];
      const enemyName = state.nations[enemyId]?.name || enemyId;
      if (!nation.sanctionsAgainst.includes(enemyId)) {
        imposeSanction(
          state,
          nationId,
          enemyId,
          `${nation.name} enacted wartime sanctions against ${enemyName} in response to ongoing military hostilities.`,
          clock
        );
      } else {
        postUNMessage(state, {
          senderId: nationId,
          scope: 'public',
          subject: `UN Statement on ${enemyName} Hostilities`,
          body: `${nation.name} condemns ${enemyName}'s military posture and affirms full readiness to defend sovereign borders.`,
        }, clock);
      }
    }
  }
}

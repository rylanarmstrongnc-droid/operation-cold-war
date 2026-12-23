// Operation Cold War — Economy, Cities, Airbases, Military Highways & Coalition Reserve

import { setRelation } from './geopolitics.js';

export const RESOURCE_TYPES = [
  'money',
  'manpower',
  'supplies',
  'components',
  'fuel',
  'electronics',
  'rareMaterials',
];

export const CITY_MOBILIZATION_HOURS = 24; // ~24 in-game hours to mobilize a city
export const CITY_ANNEXATION_HOURS = 240; // 10 in-game days to annex an occupied city
export const CITY_CONSTRUCTION_HOURS = CITY_ANNEXATION_HOURS; // legacy alias (city construction is disabled)
export const OCCUPIED_CITY_OUTPUT_MULTIPLIER = 0.35; // occupied, unannexed cities produce 35%
export const MILITARY_HIGHWAY_SPEED_MULTIPLIER = 1.5; // +50% movement speed
export const COALITION_DAILY_CONTRIBUTION_RATE = 0.10; // 10% daily economic contribution
export const COALITION_EXIT_REFUND_RATE = 0.50; // 50% refund on exit

// Economy balance: income is scaled down so treasuries grow at a realistic pace.
export const STARTING_RESOURCE_SCALE = 0.5;
export const INCOME_SCALE = 0.15;
// Money-equivalent value of one unit of each resource, used to convert shortfalls into debt.
export const RESOURCE_DEBT_VALUE = {
  money: 1, manpower: 1, supplies: 1.5, components: 2, fuel: 1.5, electronics: 3, rareMaterials: 4,
};

// Cost to annex an occupied city (formerly the 10-day new-city cost). New cities cannot be built from scratch.
export const CITY_ANNEXATION_COST = {
  money: 6000,
  manpower: 2500,
  supplies: 1500,
  components: 600,
};
export const NEW_CITY_COST = CITY_ANNEXATION_COST; // legacy alias

export const MILITARY_HIGHWAY_COST = {
  money: 1800,
  supplies: 700,
  components: 450,
  fuel: 250,
};

export const BUILDING_SPECS = {
  airbase: {
    maxLevel: 2,
    buildHours: [12, 24],
    costs: [
      { money: 1500, supplies: 600, components: 500, fuel: 300 }, // Level 1: fly mobilized aircraft out only
      { money: 3200, supplies: 1100, components: 1000, electronics: 400, fuel: 500 }, // Level 2: unlocks unit air transport
    ],
  },
  armyBase: {
    maxLevel: 3,
    buildHours: [8, 16, 24],
    costs: [
      { money: 800, supplies: 400, components: 250 },
      { money: 1600, supplies: 800, components: 550 },
      { money: 2800, supplies: 1400, components: 950, electronics: 200 },
    ],
  },
  navalBase: {
    maxLevel: 3,
    buildHours: [12, 20, 30],
    costs: [
      { money: 1200, supplies: 500, components: 500 },
      { money: 2400, supplies: 900, components: 950, electronics: 250 },
      { money: 4000, supplies: 1500, components: 1600, electronics: 500 },
    ],
  },
  armsIndustry: {
    maxLevel: 5,
    buildHours: [10, 14, 18, 24, 30],
    costs: [
      { money: 1000, supplies: 400, components: 300 },
      { money: 1800, supplies: 700, components: 550, electronics: 150 },
      { money: 2800, supplies: 1100, components: 850, electronics: 300 },
      { money: 4000, supplies: 1600, components: 1200, electronics: 500, rareMaterials: 200 },
      { money: 5500, supplies: 2200, components: 1600, electronics: 750, rareMaterials: 400 },
    ],
  },
  recruitingOffice: {
    maxLevel: 3,
    buildHours: [6, 12, 18],
    costs: [
      { money: 600, supplies: 300 },
      { money: 1200, supplies: 600, components: 200 },
      { money: 2200, supplies: 1000, components: 400 },
    ],
  },
  bunkers: {
    maxLevel: 5,
    isDefense: true,
    buildHours: [8, 12, 16, 20, 24],
    costs: [
      { money: 700, supplies: 450, components: 250 },
      { money: 1300, supplies: 800, components: 500 },
      { money: 2100, supplies: 1200, components: 800 },
      { money: 3200, supplies: 1700, components: 1100, rareMaterials: 100 },
      { money: 4500, supplies: 2300, components: 1500, rareMaterials: 250 },
    ],
  },
};

/** True when a city is held by occupation and has not yet been annexed. */
export function isCityOccupiedUnannexed(city) {
  return Boolean(city && city.isOccupied && !city.isAnnexed);
}

export function createZeroResources() {
  return {
    money: 0,
    manpower: 0,
    supplies: 0,
    components: 0,
    fuel: 0,
    electronics: 0,
    rareMaterials: 0,
  };
}

export function hasResources(pool, cost) {
  for (const [k, v] of Object.entries(cost || {})) {
    if ((pool[k] || 0) < v) return false;
  }
  return true;
}

export function spendResources(pool, cost) {
  if (!hasResources(pool, cost)) return false;
  for (const [k, v] of Object.entries(cost || {})) {
    pool[k] = Number(((pool[k] || 0) - v).toFixed(2));
  }
  return true;
}

export function addResources(pool, delta) {
  for (const [k, v] of Object.entries(delta || {})) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    pool[k] = Number(((pool[k] || 0) + v).toFixed(2));
  }
}

export function initializeNationEconomies(state) {
  const economies = {};
  for (const nation of Object.values(state.nations)) {
    const gdpScale = Math.max(0.4, Math.min(8, Math.pow((nation.baseline2026?.gdpBillions || 50) / 150, 0.45)));
    const spBoost = nation.isSuperpower ? 1.5 : 1.0;
    const scale = gdpScale * spBoost;

    economies[nation.id] = {
      nationId: nation.id,
      resources: {
        money: Math.round(14000 * scale * STARTING_RESOURCE_SCALE),
        manpower: Math.round(6500 * scale * STARTING_RESOURCE_SCALE),
        supplies: Math.round(4500 * scale * STARTING_RESOURCE_SCALE),
        components: Math.round(3000 * scale * STARTING_RESOURCE_SCALE),
        fuel: Math.round(3500 * scale * STARTING_RESOURCE_SCALE),
        electronics: Math.round(1800 * scale * STARTING_RESOURCE_SCALE),
        rareMaterials: Math.round(1200 * scale * STARTING_RESOURCE_SCALE),
      },
      debt: 0,
      resourceDebt: createZeroResources(), // per-resource shortfalls (units)
      hourlyIncome: createZeroResources(),
      hourlyUpkeep: createZeroResources(),
      dailyIncomeAccumulator: createZeroResources(),
      cityAnnexations: [], // { id, cityId, nationId, hoursRemaining, totalHours, startedDay, cost }
      // Legacy saves may still contain cityConstructions; they are discarded (city building is disabled).
      buildingQueue: [], // { id, cityId, buildingType, targetLevel, hoursRemaining, totalHours }
    };
  }
  return economies;
}

/**
 * Airbase capability helper:
 * Level 0: no air ops
 * Level 1: fly mobilized aircraft out only (no ground unit air transport)
 * Level 2: unlocks unit air transport
 */
export function getAirbaseCapabilities(city) {
  const level = city?.buildings?.airbase || 0;
  return {
    level,
    canLaunchAircraft: level >= 1 && Boolean(city?.mobilized),
    canAirTransportUnits: level >= 2 && Boolean(city?.mobilized),
  };
}

/**
 * Coalition border-city rules:
 * - Cheaper/faster defenses (30% cheaper, 25% faster)
 * - Extra defense bonus (+30%) if the bordering coalition neighbor leaves
 * - Balanced by lower base morale (-8) and higher insurgency risk (+0.12)
 */
export function getCoalitionBorderModifiers(state, provinceId, adjacency = {}) {
  const prov = state.provinces[provinceId];
  if (!prov) {
    return {
      isCoalitionBorder: false,
      formerAllyLeft: false,
      defenseCostMultiplier: 1,
      defenseBuildTimeMultiplier: 1,
      defenseBonus: 0,
      moralePenalty: 0,
      insurgencyRiskBonus: 0,
      borderingAllies: [],
      borderingFormerAllies: [],
    };
  }

  const owner = state.nations[prov.ownerId];
  const neighbors = adjacency[provinceId] || [];
  const borderingAllies = new Set();
  const borderingFormerAllies = new Set();

  for (const nProvId of neighbors) {
    const nProv = state.provinces[nProvId];
    if (!nProv || nProv.ownerId === prov.ownerId) continue;
    const neighborNation = state.nations[nProv.ownerId];
    if (!neighborNation) continue;

    if (owner?.coalitionId && neighborNation.coalitionId === owner.coalitionId) {
      borderingAllies.add(neighborNation.id);
    }
    if (owner?.formerCoalitionNeighbors?.includes(neighborNation.id)) {
      borderingFormerAllies.add(neighborNation.id);
    }
  }

  const isCoalitionBorder = borderingAllies.size > 0;
  const formerAllyLeft = borderingFormerAllies.size > 0;

  return {
    isCoalitionBorder,
    formerAllyLeft,
    defenseCostMultiplier: isCoalitionBorder || formerAllyLeft ? 0.70 : 1.0,
    defenseBuildTimeMultiplier: isCoalitionBorder || formerAllyLeft ? 0.75 : 1.0,
    defenseBonus: (isCoalitionBorder ? 0.15 : 0) + (formerAllyLeft ? 0.30 : 0),
    moralePenalty: isCoalitionBorder ? -8 : 0,
    insurgencyRiskBonus: isCoalitionBorder ? 0.12 : (formerAllyLeft ? 0.08 : 0),
    borderingAllies: [...borderingAllies],
    borderingFormerAllies: [...borderingFormerAllies],
  };
}

/**
 * Compute hourly resource production for a nation across all owned cities and provinces.
 */
export function computeNationHourlyEconomy(state, nationId) {
  const nation = state.nations[nationId];
  const econ = state.economies[nationId];
  if (!nation || !econ) return createZeroResources();

  const income = createZeroResources();
  const gdpFactor = Math.max(0.5, Math.min(4.0, Math.pow((nation.baseline2026?.gdpBillions || 60) / 250, 0.32)));

  for (const city of Object.values(state.cities)) {
    if (city.nationId !== nationId) continue;
    const moraleMult = Math.max(0.25, Math.min(1.25, (city.morale || 50) / 75));
    const mobMult = city.mobilized ? 1.0 : 0.35;
    const occMult = isCityOccupiedUnannexed(city) ? OCCUPIED_CITY_OUTPUT_MULTIPLIER : 1.0;
    const armsBonus = 1 + (city.buildings?.armsIndustry || 0) * 0.18;
    const recruitBonus = 1 + (city.buildings?.recruitingOffice || 0) * 0.20;
    const capBonus = city.isCapital ? 1.35 : 1.0;
    const base = moraleMult * mobMult * occMult * capBonus * gdpFactor;

    income.money += 180 * base;
    income.manpower += 55 * base * recruitBonus;
    income.supplies += 48 * base * armsBonus;
    income.components += 32 * base * armsBonus;
    income.fuel += 36 * base * armsBonus;
    income.electronics += 20 * base * armsBonus;
    income.rareMaterials += 14 * base * armsBonus;
  }

  for (const prov of Object.values(state.provinces)) {
    if (prov.ownerId !== nationId) continue;
    const pMult = Math.max(0.3, (prov.morale || 60) / 80);
    income.money += 14 * pMult;
    income.manpower += 5 * pMult;
    income.supplies += 4 * pMult;
    if (prov.terrain === 'deserts') income.fuel += 6 * pMult;
    if (prov.terrain === 'mountains') income.rareMaterials += 4 * pMult;
    if (prov.terrain === 'forests') income.supplies += 4 * pMult;
  }

  // Sanction drag if sanctioned by other powers
  const sanctionPenalty = Math.max(0.6, 1 - (nation.sanctionedBy?.length || 0) * 0.05);
  for (const k of RESOURCE_TYPES) {
    income[k] = Number((income[k] * sanctionPenalty * INCOME_SCALE).toFixed(2));
  }

  // Upkeep from active units
  const upkeep = createZeroResources();
  for (const unit of Object.values(state.units || {})) {
    if (unit.ownerId !== nationId || unit.hp <= 0) continue;
    for (const [rk, rv] of Object.entries(unit.upkeep || {})) {
      upkeep[rk] = Number(((upkeep[rk] || 0) + rv).toFixed(2));
    }
  }

  econ.hourlyIncome = income;
  econ.hourlyUpkeep = upkeep;
  return { income, upkeep };
}

/**
 * Hourly economy & construction tick across all nations.
 */
export function computeAllNationsHourlyEconomy(state) {
  const incomes = {};
  const upkeeps = {};
  const gdpFactors = {};

  for (const nation of Object.values(state.nations)) {
    incomes[nation.id] = createZeroResources();
    upkeeps[nation.id] = createZeroResources();
    gdpFactors[nation.id] = Math.max(0.5, Math.min(4.0, Math.pow((nation.baseline2026?.gdpBillions || 60) / 250, 0.32)));
  }

  for (const city of Object.values(state.cities)) {
    const inc = incomes[city.nationId];
    if (!inc) continue;
    const moraleMult = Math.max(0.25, Math.min(1.25, (city.morale || 50) / 75));
    const mobMult = city.mobilized ? 1.0 : 0.35;
    const occMult = isCityOccupiedUnannexed(city) ? OCCUPIED_CITY_OUTPUT_MULTIPLIER : 1.0;
    const armsBonus = 1 + (city.buildings?.armsIndustry || 0) * 0.18;
    const recruitBonus = 1 + (city.buildings?.recruitingOffice || 0) * 0.20;
    const capBonus = city.isCapital ? 1.35 : 1.0;
    const base = moraleMult * mobMult * occMult * capBonus * gdpFactors[city.nationId];

    inc.money += 180 * base;
    inc.manpower += 55 * base * recruitBonus;
    inc.supplies += 48 * base * armsBonus;
    inc.components += 32 * base * armsBonus;
    inc.fuel += 36 * base * armsBonus;
    inc.electronics += 20 * base * armsBonus;
    inc.rareMaterials += 14 * base * armsBonus;
  }

  for (const prov of Object.values(state.provinces)) {
    const inc = incomes[prov.ownerId];
    if (!inc) continue;
    const pMult = Math.max(0.3, (prov.morale || 60) / 80);
    inc.money += 14 * pMult;
    inc.manpower += 5 * pMult;
    inc.supplies += 4 * pMult;
    if (prov.terrain === 'deserts') inc.fuel += 6 * pMult;
    if (prov.terrain === 'mountains') inc.rareMaterials += 4 * pMult;
    if (prov.terrain === 'forests') inc.supplies += 4 * pMult;
  }

  for (const unit of Object.values(state.units || {})) {
    if (unit.hp <= 0) continue;
    const up = upkeeps[unit.ownerId];
    if (!up) continue;
    for (const [rk, rv] of Object.entries(unit.upkeep || {})) {
      up[rk] = (up[rk] || 0) + rv;
    }
  }

  for (const nation of Object.values(state.nations)) {
    const inc = incomes[nation.id];
    const up = upkeeps[nation.id];
    const sanctionPenalty = Math.max(0.6, 1 - (nation.sanctionedBy?.length || 0) * 0.05);
    for (const k of RESOURCE_TYPES) {
      inc[k] = Number((inc[k] * sanctionPenalty * INCOME_SCALE).toFixed(2));
      up[k] = Number((up[k] || 0).toFixed(2));
    }
    const econ = state.economies[nation.id];
    if (econ) {
      econ.hourlyIncome = inc;
      econ.hourlyUpkeep = up;
    }
  }
  return { incomes, upkeeps };
}

export function tickEconomyHour(state, clock, eventsOut = []) {
  const { incomes, upkeeps } = computeAllNationsHourlyEconomy(state);
  for (const nation of Object.values(state.nations)) {
    const econ = state.economies[nation.id];
    if (!econ) continue;

    const income = incomes[nation.id];
    const upkeep = upkeeps[nation.id];
    if (!econ.resourceDebt) econ.resourceDebt = createZeroResources();
    for (const k of RESOURCE_TYPES) {
      const net = (income[k] || 0) - (upkeep[k] || 0);
      econ.resources[k] = Number(((econ.resources[k] || 0) + net).toFixed(2));
      // Any shortfall (all 7 resources) is booked as debt in money-equivalent terms
      if (econ.resources[k] < 0) {
        const shortfall = Math.abs(econ.resources[k]);
        econ.resourceDebt[k] = Number(((econ.resourceDebt[k] || 0) + shortfall).toFixed(2));
        econ.debt = Number(((econ.debt || 0) + shortfall * (RESOURCE_DEBT_VALUE[k] || 1)).toFixed(2));
        econ.resources[k] = 0;
      } else if (k !== 'money' && (econ.resourceDebt[k] || 0) > 0) {
        // Surplus gradually repays that resource's shortfall debt
        const repay = Math.min(econ.resourceDebt[k], econ.resources[k] * 0.25);
        if (repay > 0) {
          econ.resourceDebt[k] = Number((econ.resourceDebt[k] - repay).toFixed(2));
          econ.resources[k] = Number((econ.resources[k] - repay).toFixed(2));
          econ.debt = Number(Math.max(0, (econ.debt || 0) - repay * (RESOURCE_DEBT_VALUE[k] || 1)).toFixed(2));
        }
      }
      econ.dailyIncomeAccumulator[k] = Number(((econ.dailyIncomeAccumulator[k] || 0) + Math.max(0, income[k] || 0)).toFixed(2));
    }

    // Tick 10-day (240h) city annexations
    if (!Array.isArray(econ.cityAnnexations)) econ.cityAnnexations = [];
    for (let i = econ.cityAnnexations.length - 1; i >= 0; i--) {
      const proj = econ.cityAnnexations[i];
      const city = state.cities[proj.cityId];
      if (!city || city.nationId !== nation.id || !isCityOccupiedUnannexed(city)) {
        // Annexation interrupted (city lost or liberated): refund the cost
        if (proj.cost) addResources(econ.resources, proj.cost);
        econ.cityAnnexations.splice(i, 1);
        continue;
      }
      proj.hoursRemaining -= 1;
      if (proj.hoursRemaining <= 0) {
        city.isOccupied = false;
        city.isAnnexed = true;
        city.annexedDay = clock.getDay();
        city.morale = Math.min(100, (city.morale || 60) + 12);
        const prov = state.provinces[city.provinceId];
        if (prov) prov.morale = Math.min(100, (prov.morale || 60) + 8);
        nation.morale = Math.min(100, (nation.morale || 70) + 3);
        nation.victoryPoints = (nation.victoryPoints || 0) + 5;
        if (!city.mobilized && !(city.mobilizationHoursRemaining > 0)) {
          city.mobilizationHoursRemaining = CITY_MOBILIZATION_HOURS;
        }
        econ.cityAnnexations.splice(i, 1);
        eventsOut.push({
          type: 'city_annexed',
          nationId: nation.id,
          cityId: city.id,
          cityName: city.name,
          originalOwnerId: city.originalOwnerId || city.originalNationId || null,
          day: clock.getDay(),
        });
      }
    }

    // Tick building upgrades
    for (let i = econ.buildingQueue.length - 1; i >= 0; i--) {
      const job = econ.buildingQueue[i];
      const city = state.cities[job.cityId];
      if (!city || city.nationId !== nation.id) {
        econ.buildingQueue.splice(i, 1);
        continue;
      }
      job.hoursRemaining -= 1;
      if (job.hoursRemaining <= 0) {
        city.buildings[job.buildingType] = job.targetLevel;
        if (job.buildingType === 'bunkers' && state.provinces[city.provinceId]) {
          state.provinces[city.provinceId].bunkerLevel = Math.max(
            state.provinces[city.provinceId].bunkerLevel || 0,
            job.targetLevel
          );
        }
        econ.buildingQueue.splice(i, 1);
        eventsOut.push({
          type: 'building_completed',
          nationId: nation.id,
          cityId: city.id,
          buildingType: job.buildingType,
          level: job.targetLevel,
          day: clock.getDay(),
        });
      }
    }
  }

  // Tick city mobilizations (~24 in-game hours)
  for (const city of Object.values(state.cities)) {
    if (isCityOccupiedUnannexed(city)) {
      city.mobilized = false;
      city.mobilizationHoursRemaining = 0;
      continue;
    }
    if (!city.mobilized && city.mobilizationHoursRemaining > 0) {
      city.mobilizationHoursRemaining -= 1;
      if (city.mobilizationHoursRemaining <= 0) {
        city.mobilizationHoursRemaining = 0;
        city.mobilized = true;
        eventsOut.push({ type: 'city_mobilized', nationId: city.nationId, cityId: city.id, day: clock.getDay() });
      }
    }
  }
}

/**
 * Daily coalition 10% reserve contribution tick + morale drift (including coalition border & chokepoint penalties).
 */
export function tickEconomyDay(state, clock, adjacency = {}, eventsOut = []) {
  // 1. 10% daily economic contribution to coalition reserve
  for (const coalition of Object.values(state.coalitions)) {
    const dailyTotal = createZeroResources();
    for (const memberId of coalition.members) {
      const econ = state.economies[memberId];
      if (!econ) continue;
      if (!coalition.memberContributions[memberId]) {
        coalition.memberContributions[memberId] = createZeroResources();
      }
      for (const k of RESOURCE_TYPES) {
        const dailyIncome = econ.dailyIncomeAccumulator[k] || 0;
        const desired = Number((dailyIncome * COALITION_DAILY_CONTRIBUTION_RATE).toFixed(2));
        const actual = Math.min(econ.resources[k] || 0, desired);
        if (actual > 0) {
          econ.resources[k] = Number((econ.resources[k] - actual).toFixed(2));
          coalition.reserve[k] = Number(((coalition.reserve[k] || 0) + actual).toFixed(2));
          coalition.memberContributions[memberId][k] = Number(
            ((coalition.memberContributions[memberId][k] || 0) + actual).toFixed(2)
          );
          dailyTotal[k] = Number((dailyTotal[k] + actual).toFixed(2));
        }
      }
    }
    eventsOut.push({
      type: 'coalition_contribution',
      coalitionId: coalition.id,
      day: clock.getDay(),
      contributed: dailyTotal,
    });

    // Re-check any applications halted awaiting debt payoff
    for (const app of Object.values(coalition.pendingApplications || {})) {
      if (app.status === 'awaiting_debt_payoff') {
        tryFinalizeCoalitionAdmission(state, coalition.id, app.applicantId, clock, eventsOut);
      }
    }
  }

  // Reset daily accumulators
  for (const econ of Object.values(state.economies)) {
    econ.dailyIncomeAccumulator = createZeroResources();
  }

  // 2. Daily city morale equilibrium (accounting for coalition border morale penalty & chokepoint morale management)
  for (const city of Object.values(state.cities)) {
    const nation = state.nations[city.nationId];
    if (!nation) continue;
    const borderMods = getCoalitionBorderModifiers(state, city.provinceId, adjacency);
    const choke = nation.chokepoint;
    const targetMorale = Math.max(
      35,
      Math.min(
        95,
        78 + (borderMods.moralePenalty || 0) + (choke ? choke.moraleManagementPenalty : 0) + (isCityOccupiedUnannexed(city) ? -10 : 0)
      )
    );
    const recoveryMult = choke ? choke.moraleRecoveryMultiplier : 1.0;
    const diff = targetMorale - city.morale;
    city.morale = Number(Math.max(10, Math.min(100, city.morale + diff * 0.15 * recoveryMult)).toFixed(2));
  }
}

// ---------------- Player & AI Economy Actions ----------------

/**
 * Cities can NEVER be built from scratch. The only way to gain more cities is to capture
 * and annex them. Kept as a guard so legacy callers get a clear rejection.
 */
export function startCityConstruction() {
  return {
    ok: false,
    error: 'Cities cannot be built from scratch; capture and annex an occupied city instead.',
  };
}

/**
 * Begin the 10 in-game day (240h) annexation of an occupied, unannexed city.
 */
export function startCityAnnexation(state, nationId, cityId, clock) {
  const nation = state.nations[nationId];
  const econ = state.economies[nationId];
  const city = state.cities[cityId];
  if (!nation || !econ || !city) return { ok: false, error: 'Invalid nation or city' };
  if (city.nationId !== nationId) return { ok: false, error: 'City is not controlled by nation' };
  if (!isCityOccupiedUnannexed(city)) {
    return { ok: false, error: 'Only occupied, unannexed cities can be annexed' };
  }
  if (!Array.isArray(econ.cityAnnexations)) econ.cityAnnexations = [];
  if (econ.cityAnnexations.some((p) => p.cityId === cityId)) {
    return { ok: false, error: 'Annexation already in progress for this city' };
  }
  if (!hasResources(econ.resources, CITY_ANNEXATION_COST)) {
    return { ok: false, error: 'Insufficient resources for 10-day city annexation', cost: CITY_ANNEXATION_COST };
  }
  spendResources(econ.resources, CITY_ANNEXATION_COST);
  state._annexSeq = (state._annexSeq || 0) + 1;
  const project = {
    id: 'annex_' + nationId + '_' + cityId + '_' + state._annexSeq,
    nationId,
    cityId,
    hoursRemaining: CITY_ANNEXATION_HOURS,
    totalHours: CITY_ANNEXATION_HOURS,
    startedDay: clock ? clock.getDay() : 1,
    cost: { ...CITY_ANNEXATION_COST },
  };
  econ.cityAnnexations.push(project);
  return { ok: true, project };
}

/** Cancel an in-progress annexation (refunds its cost). */
export function cancelCityAnnexation(state, nationId, cityId) {
  const econ = state.economies[nationId];
  if (!econ || !Array.isArray(econ.cityAnnexations)) return { ok: false, error: 'No annexation in progress' };
  const idx = econ.cityAnnexations.findIndex((p) => p.cityId === cityId);
  if (idx < 0) return { ok: false, error: 'No annexation in progress' };
  const [proj] = econ.cityAnnexations.splice(idx, 1);
  if (proj.cost) addResources(econ.resources, proj.cost);
  return { ok: true, project: proj };
}

export function startCityMobilization(state, nationId, cityId) {
  const city = state.cities[cityId];
  if (!city || city.nationId !== nationId) return { ok: false, error: 'City not owned by nation' };
  if (city.mobilized) return { ok: true, alreadyMobilized: true, city };
  if (isCityOccupiedUnannexed(city)) return { ok: false, error: 'Occupied city must be annexed before it can be mobilized' };
  if (city.mobilizationHoursRemaining > 0) return { ok: true, inProgress: true, city };
  city.mobilizationHoursRemaining = CITY_MOBILIZATION_HOURS;
  return { ok: true, city };
}

export function buildMilitaryHighway(state, nationId, provinceId) {
  const econ = state.economies[nationId];
  const prov = state.provinces[provinceId];
  if (!econ || !prov) return { ok: false, error: 'Invalid nation or province' };
  if (prov.ownerId !== nationId) return { ok: false, error: 'Province not owned by nation' };
  if (prov.hasHighway) return { ok: false, error: 'Military Highway already built here' };
  if (!hasResources(econ.resources, MILITARY_HIGHWAY_COST)) {
    return { ok: false, error: 'Insufficient resources for Military Highway' };
  }
  spendResources(econ.resources, MILITARY_HIGHWAY_COST);
  prov.hasHighway = true;
  return { ok: true, provinceId, speedMultiplier: MILITARY_HIGHWAY_SPEED_MULTIPLIER };
}

export function demolishMilitaryHighway(state, nationId, provinceId) {
  const prov = state.provinces[provinceId];
  if (!prov) return { ok: false, error: 'Invalid province' };
  if (prov.ownerId !== nationId) return { ok: false, error: 'Province not owned by nation' };
  if (!prov.hasHighway) return { ok: false, error: 'No Military Highway built here' };
  prov.hasHighway = false;
  return { ok: true, provinceId };
}

export function upgradeCityBuilding(state, nationId, cityId, buildingType, adjacency = {}) {
  const econ = state.economies[nationId];
  const city = state.cities[cityId];
  const spec = BUILDING_SPECS[buildingType];
  if (!econ || !city || !spec) return { ok: false, error: 'Invalid city or building type' };
  if (city.nationId !== nationId) return { ok: false, error: 'City not owned by nation' };

  const currentLevel = city.buildings?.[buildingType] || 0;
  if (currentLevel >= spec.maxLevel) return { ok: false, error: 'Building already at max level' };
  if (econ.buildingQueue.some((j) => j.cityId === cityId && j.buildingType === buildingType)) {
    return { ok: false, error: 'Upgrade already in progress' };
  }

  const baseCost = spec.costs[currentLevel];
  const baseHours = spec.buildHours[currentLevel];
  const borderMods = getCoalitionBorderModifiers(state, city.provinceId, adjacency);

  // Coalition border cities get cheaper & faster defenses
  const costMult = spec.isDefense ? borderMods.defenseCostMultiplier : 1.0;
  const timeMult = spec.isDefense ? borderMods.defenseBuildTimeMultiplier : 1.0;

  const finalCost = {};
  for (const [k, v] of Object.entries(baseCost)) {
    finalCost[k] = Math.round(v * costMult);
  }
  const finalHours = Math.max(1, Math.round(baseHours * timeMult));

  if (!hasResources(econ.resources, finalCost)) {
    return { ok: false, error: 'Insufficient resources for building upgrade', cost: finalCost };
  }

  spendResources(econ.resources, finalCost);
  const job = {
    id: `bldg_${cityId}_${buildingType}_${currentLevel + 1}`,
    cityId,
    buildingType,
    targetLevel: currentLevel + 1,
    hoursRemaining: finalHours,
    totalHours: finalHours,
    cost: finalCost,
  };
  econ.buildingQueue.push(job);
  return { ok: true, job };
}

// ---------------- Coalition Admission, Debt Payoff & 50% Exit Refund ----------------

export function applyToCoalition(state, applicantId, coalitionId, clock) {
  const nation = state.nations[applicantId];
  const coalition = state.coalitions[coalitionId];
  if (!nation || !coalition) return { ok: false, error: 'Invalid nation or coalition' };
  if (nation.coalitionId) return { ok: false, error: 'Nation is already in a coalition' };
  if (coalition.pendingApplications[applicantId]) {
    return { ok: false, error: 'Application already pending' };
  }

  const app = {
    applicantId,
    coalitionId,
    appliedDay: clock ? clock.getDay() : 1,
    leaderApproved: false,
    votes: {},
    status: 'pending', // 'pending' | 'awaiting_debt_payoff' | 'admitted' | 'rejected'
  };
  coalition.pendingApplications[applicantId] = app;
  return { ok: true, application: app };
}

export function approveCoalitionApplication(state, coalitionId, applicantId, leaderId, clock, eventsOut = []) {
  const coalition = state.coalitions[coalitionId];
  if (!coalition) return { ok: false, error: 'Coalition not found' };
  if (coalition.leaderId !== leaderId) return { ok: false, error: 'Only the coalition leader can approve' };
  const app = coalition.pendingApplications[applicantId];
  if (!app) return { ok: false, error: 'Application not found' };

  app.leaderApproved = true;
  app.votes[leaderId] = true; // Leader approval also counts as a yes vote
  return tryFinalizeCoalitionAdmission(state, coalitionId, applicantId, clock, eventsOut);
}

export function castCoalitionVote(state, coalitionId, applicantId, voterId, approve, clock, eventsOut = []) {
  const coalition = state.coalitions[coalitionId];
  if (!coalition) return { ok: false, error: 'Coalition not found' };
  if (!coalition.members.includes(voterId)) return { ok: false, error: 'Voter is not a coalition member' };
  const app = coalition.pendingApplications[applicantId];
  if (!app) return { ok: false, error: 'Application not found' };

  app.votes[voterId] = Boolean(approve);
  return tryFinalizeCoalitionAdmission(state, coalitionId, applicantId, clock, eventsOut);
}

export function tryFinalizeCoalitionAdmission(state, coalitionId, applicantId, clock, eventsOut = []) {
  const coalition = state.coalitions[coalitionId];
  const applicant = state.nations[applicantId];
  const econ = state.economies[applicantId];
  const app = coalition?.pendingApplications?.[applicantId];
  if (!coalition || !applicant || !econ || !app) {
    return { ok: false, error: 'Application context missing' };
  }

  const totalMembers = coalition.members.length;
  const yesVotes = Object.values(app.votes).filter(Boolean).length;
  const noVotes = Object.values(app.votes).filter((v) => !v).length;
  const hasMajority = yesVotes > totalMembers / 2;

  if (noVotes >= totalMembers / 2) {
    app.status = 'rejected';
    delete coalition.pendingApplications[applicantId];
    return { ok: true, admitted: false, status: 'rejected', yesVotes, totalMembers };
  }

  if (!app.leaderApproved || !hasMajority) {
    return {
      ok: true,
      admitted: false,
      status: 'pending',
      leaderApproved: app.leaderApproved,
      yesVotes,
      totalMembers,
    };
  }

  // Immediate debt payoff check on entry
  const debtOwed = Math.max(0, econ.debt || 0);
  if (debtOwed > 0) {
    if ((coalition.reserve.money || 0) < debtOwed) {
      app.status = 'awaiting_debt_payoff';
      return {
        ok: true,
        admitted: false,
        status: 'awaiting_debt_payoff',
        debtOwed,
        reserveMoney: coalition.reserve.money || 0,
      };
    }
    // Coalition reserve immediately pays off applicant debt
    coalition.reserve.money = Number((coalition.reserve.money - debtOwed).toFixed(2));
    econ.debt = 0;
  }
  if (econ.resourceDebt) {
    for (const k of Object.keys(econ.resourceDebt)) {
      const rDebt = Math.max(0, econ.resourceDebt[k] || 0);
      if (rDebt > 0 && coalition.reserve && (coalition.reserve[k] || 0) > 0) {
        const paid = Math.min(coalition.reserve[k], rDebt);
        coalition.reserve[k] = Number((coalition.reserve[k] - paid).toFixed(2));
      }
      econ.resourceDebt[k] = 0;
    }
  }

  // Admit nation
  coalition.members.push(applicantId);
  coalition.memberContributions[applicantId] = createZeroResources();
  applicant.coalitionId = coalitionId;
  for (const m of coalition.members) {
    if (m !== applicantId) setRelation(state.relations, applicantId, m, 'coalition');
  }
  app.status = 'admitted';
  delete coalition.pendingApplications[applicantId];

  const ev = {
    type: 'coalition_admitted',
    coalitionId,
    nationId: applicantId,
    debtPaidOff: debtOwed,
    day: clock ? clock.getDay() : 1,
  };
  eventsOut.push(ev);

  return { ok: true, admitted: true, status: 'admitted', debtPaidOff: debtOwed, event: ev };
}

/**
 * Member leaves coalition -> receives 50% refund of their contributed reserves.
 * Remaining members record the departing nation in formerCoalitionNeighbors so bordering cities gain the extra defense bonus.
 */
export function leaveCoalition(state, nationId, clock, eventsOut = []) {
  const nation = state.nations[nationId];
  const econ = state.economies[nationId];
  if (!nation || !econ || !nation.coalitionId) {
    return { ok: false, error: 'Nation is not in a coalition' };
  }
  const coalition = state.coalitions[nation.coalitionId];
  if (!coalition) return { ok: false, error: 'Coalition not found' };

  const contrib = coalition.memberContributions[nationId] || createZeroResources();
  const refund = createZeroResources();
  for (const k of RESOURCE_TYPES) {
    const targetRefund = Number(((contrib[k] || 0) * COALITION_EXIT_REFUND_RATE).toFixed(2));
    const actualRefund = Math.min(coalition.reserve[k] || 0, targetRefund);
    if (actualRefund > 0) {
      coalition.reserve[k] = Number((coalition.reserve[k] - actualRefund).toFixed(2));
      econ.resources[k] = Number(((econ.resources[k] || 0) + actualRefund).toFixed(2));
      refund[k] = actualRefund;
    }
  }

  coalition.members = coalition.members.filter((m) => m !== nationId);
  coalition.formerMembers.push({ nationId, leftDay: clock ? clock.getDay() : 1 });
  nation.coalitionId = null;

  // Update relations & flag former coalition neighbor defense bonus for remaining members
  for (const remId of coalition.members) {
    setRelation(state.relations, nationId, remId, 'peace');
    const remNation = state.nations[remId];
    if (remNation && !remNation.formerCoalitionNeighbors.includes(nationId)) {
      remNation.formerCoalitionNeighbors.push(nationId);
    }
  }

  // Reassign leader if needed
  if (coalition.leaderId === nationId && coalition.members.length > 0) {
    coalition.leaderId = coalition.members[0];
  }

  const ev = {
    type: 'coalition_exit',
    coalitionId: coalition.id,
    nationId,
    refund,
    day: clock ? clock.getDay() : 1,
  };
  eventsOut.push(ev);

  return { ok: true, coalitionId: coalition.id, refund, event: ev };
}

/**
 * Create a new player- or AI-led coalition.
 * Nation must not currently belong to another coalition.
 */
export function createCoalition(state, leaderId, options = {}, clock = null, eventsOut = []) {
  const nation = state.nations[leaderId];
  if (!nation) return { ok: false, error: 'Invalid leader nation' };
  if (nation.coalitionId) return { ok: false, error: 'Leave your current coalition before creating a new one' };

  const rawName = String(options.name || '').trim();
  if (rawName.length < 2 || rawName.length > 48) {
    return { ok: false, error: 'Coalition name must be between 2 and 48 characters' };
  }
  const rawShort = String(options.shortName || options.tag || '').trim().slice(0, 14) || rawName.slice(0, 12);
  const description = String(options.description || options.charter || '').trim().slice(0, 220);

  const slug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 20) || 'alliance';
  let seq = 1;
  let id = `coal_${slug}`;
  while (state.coalitions[id]) {
    seq += 1;
    id = `coal_${slug}_${seq}`;
  }

  const coalition = {
    id,
    name: rawName,
    shortName: rawShort,
    leaderId,
    ideology: options.ideology || 'custom_alliance',
    description,
    createdDay: clock ? clock.getDay() : 1,
    members: [leaderId],
    reserve: createZeroResources(),
    memberContributions: { [leaderId]: createZeroResources() },
    formerMembers: [],
    pendingApplications: {},
  };

  state.coalitions[id] = coalition;
  nation.coalitionId = id;

  const ev = {
    type: 'coalition_created',
    coalitionId: id,
    coalitionName: rawName,
    leaderId,
    day: clock ? clock.getDay() : 1,
  };
  eventsOut.push(ev);
  return { ok: true, coalition, event: ev };
}

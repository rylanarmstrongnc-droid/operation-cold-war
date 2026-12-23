// Operation Cold War — Research Tree, Unit Production, Movement, Combat & Insurgency

import { areAtWar,
  areAllies, getRelation } from './geopolitics.js';
import {
  MILITARY_HIGHWAY_SPEED_MULTIPLIER,
  CITY_MOBILIZATION_HOURS,
  getAirbaseCapabilities,
  getCoalitionBorderModifiers,
  hasResources,
  spendResources,
} from './economy.js';
import {
  doctrineCostFor,
  doctrineTimeFor,
  doctrineResearchTimeFor,
  decorateUnit,
  applySurpriseStrike,
  doctrineCombatAdjust,
  applyPlatformUpgrade,
  surpriseBonusFor,
  getUnitDisplayMeta,
} from './platforms.js';

export const TERRAIN_MODIFIERS = {
  plains: { move: 1.0, defense: 1.0 },
  mountains: { move: 0.5, defense: 1.5 },
  forests: { move: 0.75, defense: 1.25 },
  deserts: { move: 0.7, defense: 0.9 },
  urban: { move: 0.85, defense: 1.4 },
  shallow_ocean: { move: 1.0, defense: 1.1 },
  deep_ocean: { move: 1.2, defense: 1.0 },
};

export const MAX_ACTIVE_RESEARCH = 2;

// 100% Original Cold War / Modern Research Tree across 6 categories
export const RESEARCH_TREE = {
  // INFANTRY
  inf_motorized: {
    id: 'inf_motorized',
    name: 'Motorized Rifle Doctrine',
    category: 'infantry',
    tier: 1,
    minDay: 1,
    prereqs: [],
    hours: 8,
    cost: { money: 600, supplies: 300 },
    startingUnlocked: true,
  },
  inf_mechanized: {
    id: 'inf_mechanized',
    name: 'Mechanized IFV Formations',
    category: 'infantry',
    tier: 2,
    minDay: 2,
    prereqs: ['inf_motorized'],
    hours: 16,
    cost: { money: 1400, supplies: 600, components: 400 },
  },
  inf_airborne: {
    id: 'inf_airborne',
    name: 'Rapid Airborne Assault',
    category: 'infantry',
    tier: 2,
    minDay: 3,
    prereqs: ['inf_motorized'],
    hours: 18,
    cost: { money: 1600, supplies: 700, electronics: 250 },
  },
  inf_special_forces: {
    id: 'inf_special_forces',
    name: 'Clandestine Special Operations',
    category: 'infantry',
    tier: 3,
    minDay: 5,
    prereqs: ['inf_airborne'],
    hours: 24,
    cost: { money: 2400, supplies: 900, electronics: 500, rareMaterials: 200 },
  },

  // ARMOR
  arm_recon: {
    id: 'arm_recon',
    name: 'Armored Cavalry Recon',
    category: 'armor',
    tier: 1,
    minDay: 1,
    prereqs: [],
    hours: 8,
    cost: { money: 700, components: 350 },
    startingUnlocked: true,
  },
  arm_mbt: {
    id: 'arm_mbt',
    name: 'Main Battle Tank Brigades',
    category: 'armor',
    tier: 2,
    minDay: 2,
    prereqs: ['arm_recon'],
    hours: 20,
    cost: { money: 1900, components: 800, fuel: 400 },
  },
  arm_tank_destroyer: {
    id: 'arm_tank_destroyer',
    name: 'Anti-Armor Tank Destroyers',
    category: 'armor',
    tier: 3,
    minDay: 4,
    prereqs: ['arm_mbt'],
    hours: 22,
    cost: { money: 2200, components: 950, electronics: 350 },
  },

  // SUPPORT
  sup_artillery: {
    id: 'sup_artillery',
    name: 'Self-Propelled Artillery',
    category: 'support',
    tier: 1,
    minDay: 1,
    prereqs: [],
    hours: 10,
    cost: { money: 800, supplies: 400, components: 300 },
    startingUnlocked: true,
  },
  sup_sam: {
    id: 'sup_sam',
    name: 'Integrated SAM Air Defense',
    category: 'support',
    tier: 2,
    minDay: 2,
    prereqs: ['sup_artillery'],
    hours: 18,
    cost: { money: 1700, components: 600, electronics: 500 },
  },
  sup_mlrs: {
    id: 'sup_mlrs',
    name: 'Long-Range Rocket Artillery (MLRS)',
    category: 'support',
    tier: 3,
    minDay: 5,
    prereqs: ['sup_artillery'],
    hours: 24,
    cost: { money: 2600, supplies: 900, components: 800, rareMaterials: 300 },
  },

  // AIR
  air_fighter_gen4: {
    id: 'air_fighter_gen4',
    name: 'Air Superiority Wing',
    category: 'air',
    tier: 1,
    minDay: 1,
    prereqs: [],
    hours: 12,
    cost: { money: 1100, components: 500, electronics: 300 },
    startingUnlocked: true,
  },
  air_strike: {
    id: 'air_strike',
    name: 'Multi-Role Strike Aviation',
    category: 'air',
    tier: 2,
    minDay: 2,
    prereqs: ['air_fighter_gen4'],
    hours: 20,
    cost: { money: 2100, components: 850, electronics: 550, fuel: 400 },
  },
  air_heavy_bomber: {
    id: 'air_heavy_bomber',
    name: 'Strategic Heavy Bombers',
    category: 'air',
    tier: 3,
    minDay: 6,
    prereqs: ['air_strike'],
    hours: 30,
    cost: { money: 3400, components: 1200, electronics: 800, rareMaterials: 450 },
  },

  // NAVAL
  nav_corvette: {
    id: 'nav_corvette',
    name: 'Littoral Patrol Corvettes',
    category: 'naval',
    tier: 1,
    minDay: 1,
    prereqs: [],
    hours: 10,
    cost: { money: 900, components: 450 },
    startingUnlocked: true,
  },
  nav_destroyer: {
    id: 'nav_destroyer',
    name: 'Guided-Missile Destroyers',
    category: 'naval',
    tier: 2,
    minDay: 3,
    prereqs: ['nav_corvette'],
    hours: 22,
    cost: { money: 2300, components: 1000, electronics: 550 },
  },
  nav_submarine: {
    id: 'nav_submarine',
    name: 'Hunter-Killer Submarines',
    category: 'naval',
    tier: 2,
    minDay: 4,
    prereqs: ['nav_corvette'],
    hours: 24,
    cost: { money: 2500, components: 1100, electronics: 600, rareMaterials: 350 },
  },
  nav_carrier: {
    id: 'nav_carrier',
    name: 'Fleet Aircraft Carriers',
    category: 'naval',
    tier: 3,
    minDay: 8,
    prereqs: ['nav_destroyer', 'air_strike'],
    hours: 36,
    cost: { money: 5000, components: 2200, electronics: 1200, rareMaterials: 700 },
  },

  // MISSILES
  msl_cruise: {
    id: 'msl_cruise',
    name: 'Precision Cruise Missiles',
    category: 'missiles',
    tier: 2,
    minDay: 4,
    prereqs: ['sup_artillery'],
    hours: 24,
    cost: { money: 2800, components: 900, electronics: 900, rareMaterials: 450 },
  },
  msl_ballistic: {
    id: 'msl_ballistic',
    name: 'Theater Ballistic Missiles',
    category: 'missiles',
    tier: 3,
    minDay: 8,
    prereqs: ['msl_cruise'],
    hours: 36,
    cost: { money: 4800, components: 1500, electronics: 1400, rareMaterials: 900 },
  },
};

// 100% Original Unit Catalog
export const UNIT_CATALOG = {
  motorized_infantry: {
    id: 'motorized_infantry',
    name: 'Motorized Infantry Battalion',
    category: 'infantry',
    domain: 'land',
    armorClass: 'soft',
    hp: 25,
    attack: { soft: 6.5, hard: 3.0, air: 1.5, naval: 1.0 },
    defense: { soft: 7.5, hard: 3.5, air: 2.0, naval: 1.0 },
    speed: 18,
    range: 1,
    requiresResearch: 'inf_motorized',
    requiredBuilding: { type: 'armyBase', level: 1 },
    productionHours: 10,
    cost: { money: 900, manpower: 400, supplies: 450, fuel: 100 },
    upkeep: { money: 10, supplies: 3, fuel: 1 },
    canCapture: true,
    canAirTransport: true,
  },
  mechanized_infantry: {
    id: 'mechanized_infantry',
    name: 'Mechanized Infantry Brigade',
    category: 'infantry',
    domain: 'land',
    armorClass: 'hard',
    hp: 34,
    attack: { soft: 8.5, hard: 6.0, air: 2.0, naval: 1.0 },
    defense: { soft: 9.0, hard: 6.5, air: 2.5, naval: 1.0 },
    speed: 20,
    range: 1,
    requiresResearch: 'inf_mechanized',
    requiredBuilding: { type: 'armyBase', level: 2 },
    productionHours: 16,
    cost: { money: 1500, manpower: 450, supplies: 600, components: 400, fuel: 200 },
    upkeep: { money: 16, supplies: 4, fuel: 3 },
    canCapture: true,
    canAirTransport: true,
  },
  airborne_infantry: {
    id: 'airborne_infantry',
    name: 'Airborne Assault Battalion',
    category: 'infantry',
    domain: 'land',
    armorClass: 'soft',
    hp: 22,
    attack: { soft: 7.5, hard: 3.5, air: 1.5, naval: 1.0 },
    defense: { soft: 7.0, hard: 3.0, air: 1.5, naval: 1.0 },
    speed: 16,
    range: 1,
    requiresResearch: 'inf_airborne',
    requiredBuilding: { type: 'airbase', level: 1 },
    productionHours: 14,
    cost: { money: 1400, manpower: 350, supplies: 550, electronics: 150 },
    upkeep: { money: 14, supplies: 3, fuel: 2 },
    canCapture: true,
    canAirTransport: true,
  },
  recon_vehicle: {
    id: 'recon_vehicle',
    name: 'Armored Recon Squadron',
    category: 'armor',
    domain: 'land',
    armorClass: 'hard',
    hp: 22,
    attack: { soft: 5.5, hard: 4.5, air: 1.5, naval: 1.0 },
    defense: { soft: 5.0, hard: 4.0, air: 1.5, naval: 1.0 },
    speed: 26,
    range: 1,
    requiresResearch: 'arm_recon',
    requiredBuilding: { type: 'armyBase', level: 1 },
    productionHours: 10,
    cost: { money: 1000, manpower: 200, components: 350, fuel: 150 },
    upkeep: { money: 12, fuel: 2 },
    canCapture: false,
    canAirTransport: true,
  },
  main_battle_tank: {
    id: 'main_battle_tank',
    name: 'Main Battle Tank Regiment',
    category: 'armor',
    domain: 'land',
    armorClass: 'hard',
    hp: 48,
    attack: { soft: 10.5, hard: 12.0, air: 1.0, naval: 1.5 },
    defense: { soft: 9.5, hard: 11.5, air: 1.5, naval: 1.5 },
    speed: 17,
    range: 1,
    requiresResearch: 'arm_mbt',
    requiredBuilding: { type: 'armyBase', level: 2 },
    productionHours: 20,
    cost: { money: 2200, manpower: 300, components: 850, supplies: 400, fuel: 350 },
    upkeep: { money: 24, components: 3, fuel: 5 },
    canCapture: false,
    canAirTransport: true,
  },
  mobile_artillery: {
    id: 'mobile_artillery',
    name: 'Self-Propelled Artillery Battery',
    category: 'support',
    domain: 'land',
    armorClass: 'soft',
    hp: 20,
    attack: { soft: 9.0, hard: 7.0, air: 0.5, naval: 3.0 },
    defense: { soft: 3.5, hard: 3.0, air: 0.5, naval: 1.0 },
    speed: 14,
    range: 2,
    requiresResearch: 'sup_artillery',
    requiredBuilding: { type: 'armyBase', level: 1 },
    productionHours: 14,
    cost: { money: 1400, manpower: 220, supplies: 500, components: 400, fuel: 180 },
    upkeep: { money: 15, supplies: 4, fuel: 2 },
    canCapture: false,
    canAirTransport: true,
  },
  sam_battery: {
    id: 'sam_battery',
    name: 'Mobile SAM Battery',
    category: 'support',
    domain: 'land',
    armorClass: 'soft',
    hp: 20,
    attack: { soft: 1.0, hard: 1.0, air: 13.0, naval: 0.5 },
    defense: { soft: 2.5, hard: 2.0, air: 14.0, naval: 0.5 },
    speed: 15,
    range: 2,
    requiresResearch: 'sup_sam',
    requiredBuilding: { type: 'armyBase', level: 2 },
    productionHours: 16,
    cost: { money: 1800, manpower: 200, components: 500, electronics: 500 },
    upkeep: { money: 18, electronics: 2, fuel: 2 },
    canCapture: false,
    canAirTransport: true,
  },
  air_superiority_fighter: {
    id: 'air_superiority_fighter',
    name: 'Air Superiority Fighter Wing',
    category: 'air',
    domain: 'air',
    armorClass: 'air',
    hp: 26,
    attack: { soft: 3.5, hard: 2.5, air: 14.0, naval: 2.5 },
    defense: { soft: 3.0, hard: 2.0, air: 13.5, naval: 2.0 },
    speed: 90,
    range: 6,
    requiresResearch: 'air_fighter_gen4',
    requiredBuilding: { type: 'airbase', level: 1 },
    productionHours: 18,
    cost: { money: 2200, manpower: 150, components: 750, electronics: 550, fuel: 450 },
    upkeep: { money: 22, electronics: 3, fuel: 6 },
    canCapture: false,
    canAirTransport: false,
  },
  strike_fighter: {
    id: 'strike_fighter',
    name: 'Multi-Role Strike Wing',
    category: 'air',
    domain: 'air',
    armorClass: 'air',
    hp: 28,
    attack: { soft: 10.5, hard: 11.0, air: 8.0, naval: 8.0 },
    defense: { soft: 4.0, hard: 4.0, air: 8.5, naval: 4.0 },
    speed: 82,
    range: 6,
    requiresResearch: 'air_strike',
    requiredBuilding: { type: 'airbase', level: 1 },
    productionHours: 22,
    cost: { money: 2800, manpower: 180, components: 950, electronics: 700, fuel: 500 },
    upkeep: { money: 28, electronics: 4, fuel: 7 },
    canCapture: false,
    canAirTransport: false,
  },
  heavy_bomber: {
    id: 'heavy_bomber',
    name: 'Strategic Heavy Bomber Wing',
    category: 'air',
    domain: 'air',
    armorClass: 'air',
    hp: 36,
    attack: { soft: 16.0, hard: 10.0, air: 2.0, naval: 6.0 },
    defense: { soft: 3.0, hard: 2.0, air: 4.0, naval: 2.0 },
    speed: 70,
    range: 10,
    requiresResearch: 'air_heavy_bomber',
    requiredBuilding: { type: 'airbase', level: 2 },
    productionHours: 28,
    cost: { money: 3800, manpower: 220, components: 1300, electronics: 900, fuel: 800, rareMaterials: 300 },
    upkeep: { money: 36, fuel: 10, electronics: 4 },
    canCapture: false,
    canAirTransport: false,
  },
  corvette: {
    id: 'corvette',
    name: 'Guided-Missile Corvette',
    category: 'naval',
    domain: 'naval',
    armorClass: 'naval',
    hp: 32,
    attack: { soft: 4.0, hard: 4.0, air: 4.0, naval: 8.5 },
    defense: { soft: 4.0, hard: 4.0, air: 4.5, naval: 8.5 },
    speed: 32,
    range: 2,
    requiresResearch: 'nav_corvette',
    requiredBuilding: { type: 'navalBase', level: 1 },
    productionHours: 16,
    cost: { money: 1800, manpower: 250, components: 750, electronics: 350, fuel: 300 },
    upkeep: { money: 18, fuel: 4 },
    canCapture: false,
    canAirTransport: false,
  },
  destroyer: {
    id: 'destroyer',
    name: 'Aegis Guided-Missile Destroyer',
    category: 'naval',
    domain: 'naval',
    armorClass: 'naval',
    hp: 55,
    attack: { soft: 7.0, hard: 7.0, air: 10.0, naval: 14.0 },
    defense: { soft: 6.0, hard: 6.0, air: 10.5, naval: 14.0 },
    speed: 30,
    range: 3,
    requiresResearch: 'nav_destroyer',
    requiredBuilding: { type: 'navalBase', level: 2 },
    productionHours: 26,
    cost: { money: 3200, manpower: 400, components: 1400, electronics: 750, fuel: 550 },
    upkeep: { money: 32, fuel: 7, electronics: 3 },
    canCapture: false,
    canAirTransport: false,
  },
  attack_submarine: {
    id: 'attack_submarine',
    name: 'Attack Submarine',
    category: 'naval',
    domain: 'naval',
    armorClass: 'naval',
    hp: 40,
    attack: { soft: 2.0, hard: 2.0, air: 0.5, naval: 16.5 },
    defense: { soft: 1.0, hard: 1.0, air: 0.5, naval: 12.0 },
    speed: 26,
    range: 2,
    requiresResearch: 'nav_submarine',
    requiredBuilding: { type: 'navalBase', level: 2 },
    productionHours: 24,
    cost: { money: 3000, manpower: 200, components: 1200, electronics: 750, rareMaterials: 300 },
    upkeep: { money: 28, fuel: 5, electronics: 3 },
    canCapture: false,
    canAirTransport: false,
  },
  aircraft_carrier: {
    id: 'aircraft_carrier',
    name: 'Fleet Aircraft Carrier',
    category: 'naval',
    domain: 'naval',
    armorClass: 'naval',
    hp: 95,
    attack: { soft: 6.0, hard: 5.0, air: 12.0, naval: 10.0 },
    defense: { soft: 5.0, hard: 5.0, air: 13.0, naval: 12.0 },
    speed: 28,
    range: 3,
    requiresResearch: 'nav_carrier',
    requiredBuilding: { type: 'navalBase', level: 3 },
    productionHours: 40,
    cost: { money: 6500, manpower: 1200, components: 2800, electronics: 1600, fuel: 1200, rareMaterials: 700 },
    upkeep: { money: 60, fuel: 14, electronics: 6 },
    canCapture: false,
    canAirTransport: false,
  },
  cruise_missile_battery: {
    id: 'cruise_missile_battery',
    name: 'Cruise Missile Launcher',
    category: 'missiles',
    domain: 'missile',
    armorClass: 'soft',
    hp: 16,
    attack: { soft: 15.0, hard: 15.0, air: 0.5, naval: 14.0 },
    defense: { soft: 2.0, hard: 2.0, air: 1.0, naval: 1.0 },
    speed: 14,
    range: 8,
    requiresResearch: 'msl_cruise',
    requiredBuilding: { type: 'armyBase', level: 2 },
    productionHours: 20,
    cost: { money: 2600, manpower: 120, components: 800, electronics: 850, rareMaterials: 350 },
    upkeep: { money: 20, electronics: 3 },
    canCapture: false,
    canAirTransport: true,
  },
  insurgent_militia: {
    id: 'insurgent_militia',
    name: 'Rogue Insurgent Cell',
    category: 'infantry',
    domain: 'land',
    armorClass: 'soft',
    hp: 16,
    attack: { soft: 4.5, hard: 2.0, air: 0.5, naval: 0.5 },
    defense: { soft: 5.5, hard: 2.5, air: 1.0, naval: 0.5 },
    speed: 12,
    range: 1,
    requiresResearch: null,
    requiredBuilding: null,
    productionHours: 0,
    cost: {},
    upkeep: {},
    canCapture: true,
    canAirTransport: false,
  },
};

export function initializeResearchState(state) {
  const research = {};
  const startingUnlocked = Object.values(RESEARCH_TREE)
    .filter((r) => r.startingUnlocked)
    .map((r) => r.id);

  for (const nationId of Object.keys(state.nations)) {
    research[nationId] = {
      unlocked: [...startingUnlocked],
      active: [], // { techId, hoursRemaining, totalHours }
    };
  }
  return research;
}

export function startResearch(state, nationId, techId, clock) {
  const tech = RESEARCH_TREE[techId];
  const rState = state.research[nationId];
  const econ = state.economies[nationId];
  if (!tech || !rState || !econ) return { ok: false, error: 'Invalid nation or research ID' };
  if (rState.unlocked.includes(techId)) return { ok: false, error: 'Technology already unlocked' };
  if (rState.active.some((a) => a.techId === techId)) return { ok: false, error: 'Research already in progress' };
  if (rState.active.length >= MAX_ACTIVE_RESEARCH) {
    return { ok: false, error: `Maximum ${MAX_ACTIVE_RESEARCH} concurrent research slots in use` };
  }
  const day = clock ? clock.getDay() : 1;
  if (day < tech.minDay) {
    return { ok: false, error: `Research ${tech.name} unlocks on Day ${tech.minDay}` };
  }
  for (const prereq of tech.prereqs || []) {
    if (!rState.unlocked.includes(prereq)) {
      return { ok: false, error: `Missing prerequisite research: ${prereq}` };
    }
  }
  if (!hasResources(econ.resources, tech.cost)) {
    return { ok: false, error: 'Insufficient resources for research' };
  }

  spendResources(econ.resources, tech.cost);
  const rHours = doctrineResearchTimeFor(nationId, tech, tech.hours);
  const slot = { techId, hoursRemaining: rHours, totalHours: rHours };
  rState.active.push(slot);
  return { ok: true, slot };
}

export function tickResearchHour(state, clock, eventsOut = []) {
  for (const [nationId, rState] of Object.entries(state.research)) {
    for (let i = rState.active.length - 1; i >= 0; i--) {
      const slot = rState.active[i];
      slot.hoursRemaining -= 1;
      if (slot.hoursRemaining <= 0) {
        rState.unlocked.push(slot.techId);
        rState.active.splice(i, 1);
        const doneTech = RESEARCH_TREE[slot.techId];
        if (doneTech?.platformUpgrade) {
          applyPlatformUpgrade(state, nationId, doneTech.platformUpgrade.unitType, doneTech.platformUpgrade.level);
        }
        eventsOut.push({
          type: 'research_completed',
          nationId,
          techId: slot.techId,
          day: clock.getDay(),
        });
      }
    }
  }
}

// ---------------- Unit Production & Starting Forces ----------------

export function createUnitInstance(state, ownerId, unitType, locationId) {
  const tpl = UNIT_CATALOG[unitType];
  if (!tpl) throw new Error(`Unknown unit type: ${unitType}`);
  state._unitSeq = (state._unitSeq || 0) + 1;
  const id = `u_${ownerId}_${state._unitSeq}`;
  const loc = state.provinces[locationId] || state.seaZones?.[locationId];
  const created = {
    id,
    ownerId,
    type: unitType,
    name: tpl.name,
    category: tpl.category,
    domain: tpl.domain,
    armorClass: tpl.armorClass,
    hp: tpl.hp,
    maxHp: tpl.hp,
    attack: { ...tpl.attack },
    defense: { ...tpl.defense },
    speed: tpl.speed,
    range: tpl.range,
    upkeep: { ...tpl.upkeep },
    canCapture: tpl.canCapture,
    canAirTransport: tpl.canAirTransport,
    locationId,
    x: loc?.x ?? 0,
    y: loc?.y ?? 0,
    path: [], // array of remaining nodeIds
    moveProgress: 0, // 0..1 progress to next waypoint
    embarked: false,
    status: 'idle', // 'idle' | 'moving' | 'combat'
    level: 1,
    stackSize: 1,
  };
  return decorateUnit(state, created);
}

/**
 * Seed realistic 2026 proportional Day-1 forces across nations.
 */
export function seedStartingForces(state, movementGraph) {
  const units = {};
  state._unitSeq = 0;

  for (const nation of Object.values(state.nations)) {
    const ownedCities = Object.values(state.cities).filter((c) => c.nationId === nation.id);
    if (ownedCities.length === 0) continue;
    const capital = ownedCities.find((c) => c.isCapital) || ownedCities[0];
    const b = nation.baseline2026;

    // Scale active brigades proportionally to 2026 order of battle
    const infCount = Math.max(1, Math.min(8, Math.round(b.activePersonnel / 180000) + (nation.isSuperpower ? 2 : 1)));
    const armorCount = Math.max(0, Math.min(5, Math.round(b.armorCount / 1100)));
    const artCount = Math.max(0, Math.min(4, Math.round(b.artilleryCount / 1600)));
    const airCount = Math.max(0, Math.min(4, Math.round(b.combatAircraft / 400)));
    const navalCount = Math.max(0, Math.min(4, Math.round(b.navalVessels / 90)));

    for (let i = 0; i < infCount; i++) {
      const city = ownedCities[i % ownedCities.length];
      const u = createUnitInstance(state, nation.id, 'motorized_infantry', city.provinceId);
      units[u.id] = u;
    }
    for (let i = 0; i < armorCount; i++) {
      const city = ownedCities[i % ownedCities.length];
      const type = b.armorCount >= 900 ? 'main_battle_tank' : 'recon_vehicle';
      const u = createUnitInstance(state, nation.id, type, city.provinceId);
      units[u.id] = u;
    }
    for (let i = 0; i < artCount; i++) {
      const city = ownedCities[i % ownedCities.length];
      const u = createUnitInstance(state, nation.id, 'mobile_artillery', city.provinceId);
      units[u.id] = u;
    }
    for (let i = 0; i < airCount; i++) {
      const u = createUnitInstance(state, nation.id, 'air_superiority_fighter', capital.provinceId);
      units[u.id] = u;
    }

    // Place naval units in an adjacent sea zone if the nation has coastal access
    if (navalCount > 0 && movementGraph?.coastalSeaByProvince) {
      let seaZoneId = null;
      for (const c of ownedCities) {
        const seas = movementGraph.coastalSeaByProvince[c.provinceId];
        if (seas && seas.length > 0) {
          seaZoneId = seas[0];
          break;
        }
      }
      if (seaZoneId) {
        for (let i = 0; i < navalCount; i++) {
          const type = (i === 0 && (b.carriers || 0) >= 1) ? 'aircraft_carrier'
            : (b.navalVessels >= 140 ? 'destroyer' : 'corvette');
          const u = createUnitInstance(state, nation.id, type, seaZoneId);
          units[u.id] = u;
        }
      }
    }
  }

  return units;
}

export function queueUnitProduction(state, nationId, cityId, unitType) {
  const tpl = UNIT_CATALOG[unitType];
  const city = state.cities[cityId];
  const econ = state.economies[nationId];
  const rState = state.research[nationId];
  if (!tpl || !city || !econ || !rState) return { ok: false, error: 'Invalid unit, city, or nation' };
  if (city.nationId !== nationId) return { ok: false, error: 'City not owned by nation' };
  if (!city.mobilized) return { ok: false, error: 'City must be mobilized before producing units' };
  if (city.isOccupied && !city.isAnnexed) {
    return { ok: false, error: 'Occupied city must be annexed before producing units' };
  }
  if (tpl.requiresResearch && !rState.unlocked.includes(tpl.requiresResearch)) {
    return { ok: false, error: `Requires research: ${tpl.requiresResearch}` };
  }
  if (tpl.requiredBuilding) {
    const curLvl = city.buildings?.[tpl.requiredBuilding.type] || 0;
    if (curLvl < tpl.requiredBuilding.level) {
      return {
        ok: false,
        error: `Requires ${tpl.requiredBuilding.type} Level ${tpl.requiredBuilding.level} (current: ${curLvl})`,
      };
    }
  }
  const effCost = doctrineCostFor(nationId, unitType, tpl.cost);
  if (!hasResources(econ.resources, effCost)) {
    return { ok: false, error: 'Insufficient resources for unit production' };
  }

  spendResources(econ.resources, effCost);
  if (!state.productionQueues[cityId]) state.productionQueues[cityId] = [];
  const job = {
    id: `prod_${cityId}_${Date.now()}_${state.productionQueues[cityId].length + 1}`,
    nationId,
    cityId,
    unitType,
    hoursRemaining: doctrineTimeFor(nationId, unitType, tpl.productionHours),
    totalHours: doctrineTimeFor(nationId, unitType, tpl.productionHours),
  };
  state.productionQueues[cityId].push(job);
  return { ok: true, job };
}

export function tickProductionHour(state, clock, movementGraph, eventsOut = []) {
  for (const [cityId, queue] of Object.entries(state.productionQueues)) {
    if (!queue || queue.length === 0) continue;
    const city = state.cities[cityId];
    if (!city || city.nationId !== queue[0].nationId) {
      state.productionQueues[cityId] = [];
      continue;
    }

    const activeJob = queue[0];
    activeJob.hoursRemaining -= 1;
    if (activeJob.hoursRemaining <= 0) {
      queue.shift();
      const tpl = UNIT_CATALOG[activeJob.unitType];
      let spawnLoc = city.provinceId;
      if (tpl.domain === 'naval' && movementGraph?.coastalSeaByProvince?.[city.provinceId]?.length) {
        spawnLoc = movementGraph.coastalSeaByProvince[city.provinceId][0];
      }
      const unit = createUnitInstance(state, activeJob.nationId, activeJob.unitType, spawnLoc);
      state.units[unit.id] = unit;
      eventsOut.push({
        type: 'unit_produced',
        nationId: activeJob.nationId,
        cityId,
        unit,
        day: clock.getDay(),
      });
    }
  }
}

// ---------------- Adjacency Graph & Movement ----------------

function dist2D(a, b) {
  const dx = (a.x || 0) - (b.x || 0);
  const dy = (a.y || 0) - (b.y || 0);
  return Math.hypot(dx, dy);
}

export const BORDER_TOLERANCE = 0.5; // legacy single-tier tolerance
export const SAME_COUNTRY_BORDER_TOLERANCE = 2.5; // same-country provinces: polygon simplification gaps up to ~2.35px
export const CROSS_COUNTRY_BORDER_TOLERANCE = 1.1; // cross-country land borders with small gaps
export const MAP_WIDTH_PX = 3600; // world wraps across the antimeridian

// Country pairs separated by sea/strait: never land-adjacent (armies must use sea transport).
export const MARITIME_STRAIT_BLOCKLIST = new Set([
  'RUS-USA', 'GBR-FRA', 'USA-CUB', 'TWN-CHN', 'JPN-KOR', 'ESP-MAR', 'ITA-TUN', 'ITA-GRC', 'ITA-ALB',
  'ITA-HRV', 'ITA-MLT', 'DNK-SWE', 'DNK-NOR', 'FIN-EST', 'GBR-NLD', 'GBR-BEL', 'GBR-NOR', 'GBR-DNK',
  'IRN-ARE', 'IRN-OMN', 'IRN-QAT', 'IRN-BHR', 'IRN-SAU', 'YEM-DJI', 'YEM-ERI', 'YEM-SOM', 'IDN-SGP',
  'IDN-AUS', 'PNG-AUS', 'IND-LKA', 'KOR-CHN', 'PHL-TWN', 'PHL-MYS', 'PHL-IDN', 'CUB-MEX', 'CUB-HTI',
  'CUB-JAM', 'CUB-BHS', 'USA-BHS', 'GBR-ESP', 'TUR-CYP', 'GRC-CYP', 'TUR-EGY', 'NZL-AUS', 'MDG-MOZ',
  'COM-MOZ', 'JPN-RUS', 'JPN-CHN', 'JPN-TWN', 'GBR-ISL', 'NOR-ISL', 'CAN-GRL', 'USA-RUS',
]);
// Pairs that share land only on part of their frontier (Borneo): allowed only when polygons truly touch.
export const PARTIAL_LAND_BORDER_PAIRS = new Set(['IDN-MYS', 'MYS-IDN']);
export const PARTIAL_LAND_BORDER_TOLERANCE = 0.55;

export function isMaritimeStraitPair(a, b) {
  return MARITIME_STRAIT_BLOCKLIST.has(`${a}-${b}`) || MARITIME_STRAIT_BLOCKLIST.has(`${b}-${a}`);
}

function segSegDist(ax, ay, bx, by, cx, cy, dx, dy) {
  // quick bbox reject
  const ptSeg = (px, py, x1, y1, x2, y2) => {
    const vx = x2 - x1, vy = y2 - y1;
    const l2 = vx * vx + vy * vy;
    let t = l2 ? ((px - x1) * vx + (py - y1) * vy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
  };
  return Math.min(
    ptSeg(ax, ay, cx, cy, dx, dy), ptSeg(bx, by, cx, cy, dx, dy),
    ptSeg(cx, cy, ax, ay, bx, by), ptSeg(dx, dy, ax, ay, bx, by)
  );
}

/**
 * Returns [provinceIdA, provinceIdB, distance] for province pairs whose polygon boundaries
 * lie within maxTolerance, accounting for antimeridian wrap.
 */
export function computeSharedBorderPairs(rawProvinces, maxTolerance = SAME_COUNTRY_BORDER_TOLERANCE) {
  const cell = 12;
  const grid = new Map();
  const segs = [];
  const addSeg = (ax, ay, bx, by, pi) => {
    const si = segs.length;
    segs.push([ax, ay, bx, by, pi]);
    const x0 = Math.floor((Math.min(ax, bx) - maxTolerance) / cell);
    const x1 = Math.floor((Math.max(ax, bx) + maxTolerance) / cell);
    const y0 = Math.floor((Math.min(ay, by) - maxTolerance) / cell);
    const y1 = Math.floor((Math.max(ay, by) + maxTolerance) / cell);
    for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) {
      const key = gx * 100000 + gy;
      let bucket = grid.get(key);
      if (!bucket) { bucket = []; grid.set(key, bucket); }
      bucket.push(si);
    }
  };
  rawProvinces.forEach((p, pi) => {
    for (const poly of p.p || []) {
      for (const ring of poly) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], b = ring[(i + 1) % ring.length];
          addSeg(a[0], a[1], b[0], b[1], pi);
          // Antimeridian wrap: mirror segments near either edge across the map width
          const minx = Math.min(a[0], b[0]), maxx = Math.max(a[0], b[0]);
          if (minx <= maxTolerance + 1) addSeg(a[0] + MAP_WIDTH_PX, a[1], b[0] + MAP_WIDTH_PX, b[1], pi);
          if (maxx >= MAP_WIDTH_PX - maxTolerance - 1) addSeg(a[0] - MAP_WIDTH_PX, a[1], b[0] - MAP_WIDTH_PX, b[1], pi);
        }
      }
    }
  });
  const best = new Map();
  const n = rawProvinces.length;
  for (const bucket of grid.values()) {
    for (let i = 0; i < bucket.length; i++) {
      const s1 = segs[bucket[i]];
      for (let j = i + 1; j < bucket.length; j++) {
        const s2 = segs[bucket[j]];
        if (s1[4] === s2[4]) continue;
        const pk = s1[4] < s2[4] ? s1[4] * n + s2[4] : s2[4] * n + s1[4];
        if (best.get(pk) === 0) continue;
        if (Math.min(s1[0], s1[2]) - maxTolerance > Math.max(s2[0], s2[2])) continue;
        if (Math.max(s1[0], s1[2]) + maxTolerance < Math.min(s2[0], s2[2])) continue;
        if (Math.min(s1[1], s1[3]) - maxTolerance > Math.max(s2[1], s2[3])) continue;
        if (Math.max(s1[1], s1[3]) + maxTolerance < Math.min(s2[1], s2[3])) continue;
        const d = segSegDist(s1[0], s1[1], s1[2], s1[3], s2[0], s2[1], s2[2], s2[3]);
        if (d <= maxTolerance && d < (best.get(pk) ?? Infinity)) best.set(pk, d);
      }
    }
  }
  return [...best].map(([pk, d]) => [rawProvinces[Math.floor(pk / n)].id, rawProvinces[pk % n].id, d]);
}

/** Two-tier land adjacency decision for a candidate pair. */
export function isLandAdjacentPair(countryA, countryB, distance) {
  if (countryA === countryB) return distance <= SAME_COUNTRY_BORDER_TOLERANCE;
  if (isMaritimeStraitPair(countryA, countryB)) return false;
  if (PARTIAL_LAND_BORDER_PAIRS.has(`${countryA}-${countryB}`)) return distance <= PARTIAL_LAND_BORDER_TOLERANCE;
  return distance <= CROSS_COUNTRY_BORDER_TOLERANCE;
}

/**
 * Build deterministic land & sea adjacency graph
 */
export function buildMovementGraph(mapData) {
  const rawProvinces = mapData.provinces?.provinces || mapData.provinces || [];
  const rawSeaZones = mapData.ocean?.zones || [];
  const routes = mapData.routes || null;

  const nodes = {};
  const landAdj = {};
  const seaAdj = {};
  const coastalSeaByProvince = {};
  const seaZones = {};

  for (const p of rawProvinces) {
    nodes[p.id] = { id: p.id, kind: 'land', x: p.x, y: p.y, terrain: p.t || 'plains' };
    landAdj[p.id] = new Set();
    coastalSeaByProvince[p.id] = [];
  }

  for (const s of rawSeaZones) {
    const seaObj = { id: s.id, name: s.n, terrain: s.t || 'deep_ocean', x: s.x, y: s.y };
    seaZones[s.id] = seaObj;
    nodes[s.id] = { id: s.id, kind: 'sea', x: s.x, y: s.y, terrain: seaObj.terrain };
    seaAdj[s.id] = new Set();
  }

  // If explicit routes.json roads/lanes are provided, incorporate them directly
  if (routes?.roads) {
    for (const r of routes.roads) {
      const a = r.from || r.a;
      const b = r.to || r.b;
      // Roads never create land links across water; shared-border adjacency below is authoritative.
      void a; void b;
    }
  }

  // Land adjacency from shared polygon borders (spatial-hash on boundary segments).
  // Two provinces are land-adjacent only if their boundaries touch within BORDER_TOLERANCE map px.
  const countryOfProvince = Object.fromEntries(rawProvinces.map((p) => [p.id, p.c]));
  for (const [pa, pb, dist] of computeSharedBorderPairs(rawProvinces, SAME_COUNTRY_BORDER_TOLERANCE)) {
    if (!isLandAdjacentPair(countryOfProvince[pa], countryOfProvince[pb], dist)) continue;
    if (landAdj[pa] && landAdj[pb]) {
      landAdj[pa].add(pb);
      landAdj[pb].add(pa);
    }
  }

  // Geometric sea adjacency & coastal province links
  for (let i = 0; i < rawSeaZones.length; i++) {
    const a = rawSeaZones[i];
    const candidates = [];
    for (let j = 0; j < rawSeaZones.length; j++) {
      if (i === j) continue;
      const b = rawSeaZones[j];
      const d = dist2D(a, b);
      if (d <= 165) candidates.push({ id: b.id, d });
    }
    candidates.sort((u, v) => u.d - v.d);
    for (const cand of candidates.slice(0, 6)) {
      seaAdj[a.id].add(cand.id);
      seaAdj[cand.id].add(a.id);
    }
  }

  // Link coastal provinces to nearby shallow/deep ocean zones
  for (const p of rawProvinces) {
    let best = [];
    for (const s of rawSeaZones) {
      const d = dist2D(p, s);
      if (d <= 95) best.push({ id: s.id, d });
    }
    best.sort((u, v) => u.d - v.d);
    for (const b of best.slice(0, 2)) {
      coastalSeaByProvince[p.id].push(b.id);
      seaAdj[b.id].add(p.id); // allows amphibious landing
    }
  }

  const landAdjPlain = {};
  for (const [k, set] of Object.entries(landAdj)) landAdjPlain[k] = [...set];
  const seaAdjPlain = {};
  for (const [k, set] of Object.entries(seaAdj)) seaAdjPlain[k] = [...set];

  return {
    nodes,
    seaZones,
    landAdj: landAdjPlain,
    seaAdj: seaAdjPlain,
    coastalSeaByProvince,
  };
}

/**
 * A* pathfinder across land, sea (with Day-1 starting amphibious transport), or air.
 */
export function findPath(state, graph, startId, goalId, domain = 'land', allowAmphibious = true) {
  if (startId === goalId) return [startId];
  const startNode = graph.nodes[startId];
  const goalNode = graph.nodes[goalId];
  if (!startNode || !goalNode) return null;

  // Air units fly direct point-to-point
  if (domain === 'air') return [startId, goalId];

  const open = new Set([startId]);
  const cameFrom = {};
  const gScore = { [startId]: 0 };
  const fScore = { [startId]: dist2D(startNode, goalNode) };

  const getNeighbors = (id) => {
    const node = graph.nodes[id];
    if (!node) return [];
    if (domain === 'naval') {
      return (graph.seaAdj[id] || []).filter((n) => graph.nodes[n]?.kind === 'sea');
    }
    // Land domain (with amphibious sea crossing enabled by Day-1 starting transport)
    if (node.kind === 'land') {
      const land = graph.landAdj[id] || [];
      if (!allowAmphibious) return land;
      const seas = graph.coastalSeaByProvince[id] || [];
      return [...land, ...seas];
    }
    // Currently embarked at sea
    return graph.seaAdj[id] || [];
  };

  let iterations = 0;
  while (open.size > 0 && iterations < 2500) {
    iterations += 1;
    let current = null;
    let bestF = Infinity;
    for (const id of open) {
      const f = fScore[id] ?? Infinity;
      if (f < bestF) {
        bestF = f;
        current = id;
      }
    }
    if (current === goalId) {
      const path = [current];
      while (cameFrom[current]) {
        current = cameFrom[current];
        path.unshift(current);
      }
      return path;
    }
    open.delete(current);

    for (const neighbor of getNeighbors(current)) {
      const curNode = graph.nodes[current];
      const nNode = graph.nodes[neighbor];
      if (!nNode) continue;
      const baseDist = Math.max(10, dist2D(curNode, nNode));
      const terrain = TERRAIN_MODIFIERS[nNode.terrain] || TERRAIN_MODIFIERS.plains;
      const prov = state.provinces[neighbor];
      const highwayMult = prov?.hasHighway ? MILITARY_HIGHWAY_SPEED_MULTIPLIER : 1.0;
      const seaPenalty = (domain === 'land' && nNode.kind === 'sea') ? 1.35 : 1.0;
      const stepCost = (baseDist / (terrain.move * highwayMult)) * seaPenalty;
      const tentativeG = (gScore[current] ?? Infinity) + stepCost;

      if (tentativeG < (gScore[neighbor] ?? Infinity)) {
        cameFrom[neighbor] = current;
        gScore[neighbor] = tentativeG;
        fScore[neighbor] = tentativeG + dist2D(nNode, goalNode);
        open.add(neighbor);
      }
    }
  }

  return null;
}

export function getEffectiveUnitSpeed(state, unit, nodeId) {
  const prov = state.provinces[nodeId];
  const sea = state.seaZones?.[nodeId];
  const terrainKey = prov ? (Object.values(state.cities).some((c) => c.provinceId === nodeId) ? 'urban' : prov.terrain) : (sea?.terrain || 'plains');
  const terrainMult = (TERRAIN_MODIFIERS[terrainKey] || TERRAIN_MODIFIERS.plains).move;
  const highwayMult = (unit.domain === 'land' && prov?.hasHighway) ? MILITARY_HIGHWAY_SPEED_MULTIPLIER : 1.0;
  return Number((unit.speed * terrainMult * highwayMult).toFixed(2));
}

export function orderUnitMove(state, graph, unitId, targetNodeId) {
  const unit = state.units[unitId];
  if (!unit || unit.hp <= 0) return { ok: false, error: 'Unit not found or destroyed' };

  // Level 1 Airbase check for launching aircraft from a city province
  if (unit.domain === 'air') {
    const originCity = Object.values(state.cities).find(
      (c) => c.provinceId === unit.locationId && c.nationId === unit.ownerId
    );
    if (originCity) {
      const caps = getAirbaseCapabilities(originCity);
      if (!caps.canLaunchAircraft) {
        return { ok: false, error: 'City requires Level 1 Airbase (and mobilization) to launch aircraft' };
      }
    }
  }

  const nation = state.nations[unit.ownerId];
  const allowAmphibious = Boolean(nation?.startingTransportUnlocked);
  const path = findPath(state, graph, unit.locationId, targetNodeId, unit.domain, allowAmphibious);
  if (!path || path.length < 2) {
    return { ok: false, error: 'No valid path to target location' };
  }

  unit.path = path.slice(1);
  unit.moveProgress = 0;
  unit.status = 'moving';
  return { ok: true, unitId, path };
}

export const AIRLIFT_SPEED_PX_PER_HOUR = 110; // strategic airlift cruise speed in map px per in-game hour
export const AIRLIFT_MIN_HOURS = 1;

/** Destination is valid for airlift if owned by the unit's nation, a coalition ally, or a right-of-way partner. */
export function canAirliftTo(state, nationId, destNationId) {
  if (!destNationId) return false;
  if (destNationId === nationId) return true;
  const a = state.nations[nationId];
  const b = state.nations[destNationId];
  if (a?.coalitionId && b?.coalitionId && a.coalitionId === b.coalitionId) return true;
  const rel = getRelation(state.relations, nationId, destNationId);
  return rel === 'coalition' || rel === 'right_of_way';
}

/**
 * Air transport ground units between cities. Requires:
 *  - origin owned city with a Level 2 airbase (mobilized),
 *  - destination city owned by the same nation or an active coalition ally / right-of-way partner,
 *    mobilized, with at least a Level 1 airbase.
 * The unit enters an 'airlift' transit state and arrives after a distance-based flight time.
 */
export function orderAirTransportUnit(state, unitId, destinationCityId) {
  const unit = state.units[unitId];
  const destCity = state.cities[destinationCityId];
  if (!unit || unit.hp <= 0) return { ok: false, error: 'Unit not found' };
  if (!unit.canAirTransport) return { ok: false, error: 'Unit cannot be air-transported' };
  if (unit.status === 'airlift') return { ok: false, error: 'Unit is already in airlift transit' };
  if (!destCity) return { ok: false, error: 'Destination city not found' };

  const originCity = Object.values(state.cities).find(
    (c) => c.provinceId === unit.locationId && c.nationId === unit.ownerId
  );
  if (!originCity) return { ok: false, error: 'Unit must be stationed at an owned city to air transport' };

  const originCaps = getAirbaseCapabilities(originCity);
  if (!originCaps.canAirTransportUnits) {
    return {
      ok: false,
      error: 'Unit air transport requires Level 2 City Airbase at origin (Level 1 only launches aircraft)',
    };
  }

  if (!canAirliftTo(state, unit.ownerId, destCity.nationId)) {
    return { ok: false, error: 'Airlift destination must be owned by your nation or a coalition ally / right-of-way partner' };
  }
  if (destCity.provinceId === unit.locationId) return { ok: false, error: 'Unit is already at the destination' };

  const destCaps = getAirbaseCapabilities(destCity);
  if (!destCaps.canLaunchAircraft) {
    return { ok: false, error: 'Destination city requires a mobilized Level 1+ Airbase' };
  }

  const distance = Math.hypot((destCity.x || 0) - (unit.x || 0), (destCity.y || 0) - (unit.y || 0));
  const hours = Math.max(AIRLIFT_MIN_HOURS, Math.ceil(distance / AIRLIFT_SPEED_PX_PER_HOUR));
  unit.status = 'airlift';
  unit.path = [];
  unit.moveProgress = 0;
  unit.airlift = {
    fromCityId: originCity.id,
    toCityId: destCity.id,
    destinationProvinceId: destCity.provinceId,
    destX: destCity.x,
    destY: destCity.y,
    hoursRemaining: hours,
    totalHours: hours,
  };
  return { ok: true, unitId, fromCityId: originCity.id, toCityId: destCity.id, travelHours: hours };
}

function hostileTo(state, a, b) {
  if (a.ownerId === b.ownerId) return false;
  return a.ownerId === 'INSURGENTS' || b.ownerId === 'INSURGENTS' || areAtWar(state.relations, a.ownerId, b.ownerId);
}

function isGround(u) {
  return u.domain === 'land' || u.domain === 'missile';
}

/** Only units flagged canCapture (infantry classes) can seize provinces and cities. */
function canSeize(u) {
  return u.canCapture === true;
}

function tryCaptureAt(state, unit, clock, eventsOut) {
  if (!unit || unit.hp <= 0 || !canSeize(unit) || unit.status === 'airlift') return false;
  const prov = state.provinces[unit.locationId];
  if (!prov || prov.ownerId === unit.ownerId) return false;
  const hostileOwner = unit.ownerId === 'INSURGENTS' || areAtWar(state.relations, unit.ownerId, prov.ownerId);
  if (!hostileOwner) return false;
  const defenders = Object.values(state.units).filter(
    (u) => u.id !== unit.id && u.hp > 0 && u.locationId === unit.locationId && isGround(u) && hostileTo(state, unit, u)
  );
  if (defenders.length > 0) return false;
  return captureProvince(state, unit, prov.id, clock, eventsOut);
}

// ---------------- Combat Resolution, Province Capture & Insurgency ----------------

export function getProvinceDefenseMultiplier(state, provinceId, adjacency = {}) {
  const prov = state.provinces[provinceId];
  if (!prov) return 1.0;

  const hasCity = Object.values(state.cities).some((c) => c.provinceId === provinceId);
  const terrainKey = hasCity ? 'urban' : prov.terrain;
  const terrainDef = (TERRAIN_MODIFIERS[terrainKey] || TERRAIN_MODIFIERS.plains).defense;
  const bunkerBonus = (prov.bunkerLevel || 0) * 0.12;

  const owner = state.nations[prov.ownerId];
  const choke = owner?.chokepoint;
  let chokeBonus = 0;
  if (choke) {
    const isBorderProv = (adjacency[provinceId] || []).some(
      (nid) => state.provinces[nid] && state.provinces[nid].ownerId !== prov.ownerId
    );
    chokeBonus = isBorderProv ? (choke.borderTownDefenseBonus || choke.defenseBonus) : choke.defenseBonus;
  }

  const borderMods = getCoalitionBorderModifiers(state, provinceId, adjacency);
  return Number((terrainDef + bunkerBonus + chokeBonus + borderMods.defenseBonus).toFixed(3));
}

export function resolveCombat(state, attacker, defender, adjacency, clock, eventsOut = []) {
  if (!attacker || !defender || attacker.hp <= 0 || defender.hp <= 0) return null;

  const defMult = getProvinceDefenseMultiplier(state, defender.locationId, adjacency);
  const atkHpRatio = Math.max(0.3, attacker.hp / attacker.maxHp);
  const defHpRatio = Math.max(0.3, defender.hp / defender.maxHp);

  const rawAtkDmg = (attacker.attack[defender.armorClass] || 2) * atkHpRatio;
  const rawDefDmg = (defender.defense[attacker.armorClass] || 2) * defHpRatio * defMult;

  const damageToDefender = Number(Math.max(1, rawAtkDmg / Math.sqrt(defMult)).toFixed(2));
  const damageToAttacker = Number(Math.max(0.5, rawDefDmg * 0.75).toFixed(2));

  defender.hp = Number(Math.max(0, defender.hp - damageToDefender).toFixed(2));
  attacker.hp = Number(Math.max(0, attacker.hp - damageToAttacker).toFixed(2));

  const battleReport = {
    type: 'battle',
    day: clock.getDay(),
    hour: clock.getHour(),
    locationId: defender.locationId,
    attackerId: attacker.id,
    attackerNation: attacker.ownerId,
    defenderId: defender.id,
    defenderNation: defender.ownerId,
    damageToDefender,
    damageToAttacker,
    defenseMultiplier: defMult,
    defenderDestroyed: defender.hp <= 0,
    attackerDestroyed: attacker.hp <= 0,
  };
  applySurpriseStrike(state, attacker, defender, battleReport);
  doctrineCombatAdjust(state, attacker, defender, battleReport);

  eventsOut.push(battleReport);

  if (defender.hp <= 0) delete state.units[defender.id];
  if (attacker.hp <= 0) delete state.units[attacker.id];

  return battleReport;
}

export function captureProvince(state, unit, provinceId, clock, eventsOut = []) {
  const prov = state.provinces[provinceId];
  if (!prov || !unit.canCapture || prov.ownerId === unit.ownerId) return false;

  const oldOwnerId = prov.ownerId;
  prov.ownerId = unit.ownerId;
  prov.morale = Math.max(20, (prov.morale || 65) - 30);
  prov.capturedDay = clock.getDay();
  prov.insurgencyRisk = Math.min(1, (prov.insurgencyRisk || 0) + 0.25);

  // Transfer any cities in this province and require ~24h re-mobilization
  for (const city of Object.values(state.cities)) {
    if (city.provinceId === provinceId) {
      city.nationId = unit.ownerId;
      city.morale = Math.max(25, city.morale - 30);
      city.mobilized = false;
      const homeland = city.originalOwnerId || city.originalNationId;
      if (unit.ownerId === homeland) {
        // Homeland liberation: begins the standard ~24h re-mobilization
        city.isOccupied = false;
        city.isAnnexed = true;
        city.mobilizationHoursRemaining = CITY_MOBILIZATION_HOURS;
      } else {
        // Foreign occupation: stays unmobilized until the 10-day annexation completes
        city.isOccupied = true;
        city.isAnnexed = false;
        city.mobilizationHoursRemaining = 0;
      }
      city.annexationCancelled = false;
    }
  }

  if (state.nations[oldOwnerId]) {
    state.nations[oldOwnerId].morale = Math.max(15, state.nations[oldOwnerId].morale - 3);
    state.nations[oldOwnerId].victoryPoints = Math.max(0, (state.nations[oldOwnerId].victoryPoints || 0) - 5);
  }
  if (state.nations[unit.ownerId]) {
    state.nations[unit.ownerId].morale = Math.min(100, state.nations[unit.ownerId].morale + 2);
    state.nations[unit.ownerId].victoryPoints = (state.nations[unit.ownerId].victoryPoints || 0) + 5;
  }

  eventsOut.push({
    type: 'province_captured',
    provinceId,
    provinceName: prov.name,
    fromNation: oldOwnerId,
    toNation: unit.ownerId,
    day: clock.getDay(),
  });
  return true;
}

/**
 * Hourly movement & combat tick.
 */
export function tickUnitsHour(state, graph, clock, eventsOut = []) {
  // 0. Advance airlifts in transit
  for (const unit of Object.values(state.units)) {
    if (unit.status !== 'airlift' || !unit.airlift) continue;
    unit.airlift.hoursRemaining -= 1;
    if (unit.airlift.hoursRemaining <= 0) {
      const dest = state.cities[unit.airlift.toCityId];
      const destProvId = dest ? dest.provinceId : unit.airlift.destinationProvinceId;
      // If the destination is no longer friendly on arrival, return to origin
      if (dest && canAirliftTo(state, unit.ownerId, dest.nationId)) {
        unit.locationId = destProvId;
        unit.x = dest.x;
        unit.y = dest.y;
      }
      unit.airlift = null;
      unit.status = 'idle';
      eventsOut.push({ type: 'airlift_arrived', unitId: unit.id, nationId: unit.ownerId, locationId: unit.locationId, day: clock.getDay() });
    }
  }

  // 1. Movement
  for (const unit of Object.values(state.units)) {
    if (unit.hp <= 0 || unit.status === 'airlift') continue;
    if (unit.path && unit.path.length > 0) {
      // Units locked in combat with a hostile unit in the same location cannot advance
      const engaged = Object.values(state.units).some(
        (o) => o.id !== unit.id && o.hp > 0 && o.locationId === unit.locationId && hostileTo(state, unit, o)
      );
      if (engaged) { unit.status = 'combat'; continue; }
      unit.status = 'moving';
      const nextNodeId = unit.path[0];
      const curNode = graph.nodes[unit.locationId];
      const nextNode = graph.nodes[nextNodeId];
      if (!curNode || !nextNode) {
        unit.path = [];
        unit.status = 'idle';
        continue;
      }
      const segmentDist = Math.max(15, dist2D(curNode, nextNode));
      const effSpeed = getEffectiveUnitSpeed(state, unit, unit.locationId);
      unit.moveProgress += effSpeed / segmentDist;
      if (unit.moveProgress >= 1) {
        unit.locationId = nextNodeId;
        unit.x = nextNode.x;
        unit.y = nextNode.y;
        unit.embarked = unit.domain === 'land' && nextNode.kind === 'sea';
        unit.moveProgress = 0;
        unit.path.shift();
        if (unit.path.length === 0) unit.status = 'idle';
      }
    } else if (unit.status !== 'combat') {
      unit.status = 'idle';
    }
  }

  // 2. Combat: resolve each engaged pair exactly once per hourly tick, per location
  const byLocation = new Map();
  for (const u of Object.values(state.units)) {
    if (u.hp <= 0 || u.status === 'airlift') continue;
    let bucket = byLocation.get(u.locationId);
    if (!bucket) { bucket = []; byLocation.set(u.locationId, bucket); }
    bucket.push(u);
  }
  const resolvedPairs = new Set();
  for (const [loc, bucket] of byLocation) {
    if (bucket.length < 2) continue;
    const prov = state.provinces[loc];
    for (let i = 0; i < bucket.length; i++) {
      for (let j = i + 1; j < bucket.length; j++) {
        const x = bucket[i], y = bucket[j];
        if (!state.units[x.id] || !state.units[y.id] || x.hp <= 0 || y.hp <= 0) continue;
        if (!hostileTo(state, x, y)) continue;
        const pairKey = [x.id, y.id].sort().join(':');
        if (resolvedPairs.has(pairKey)) continue;
        resolvedPairs.add(pairKey);
        // The unit belonging to the province owner defends (keeps terrain bonus); otherwise stable order
        let attacker = x, defender = y;
        if (prov && y.ownerId === prov.ownerId && x.ownerId !== prov.ownerId) { attacker = x; defender = y; }
        else if (prov && x.ownerId === prov.ownerId && y.ownerId !== prov.ownerId) { attacker = y; defender = x; }
        attacker.status = 'combat';
        defender.status = 'combat';
        resolveCombat(state, attacker, defender, graph.landAdj, clock, eventsOut);
      }
    }
  }

  // 3. Capture: any ground unit standing in a hostile province with no hostile ground defenders seizes it
  for (const unit of Object.values(state.units)) {
    tryCaptureAt(state, unit, clock, eventsOut);
  }
}

/**
 * Daily insurgency tick:
 * Low-morale / newly conquered provinces, chokepoints with morale stress, and coalition border cities
 * accumulate insurgency risk and can spawn rogue insurgent cells if left ungarrisoned.
 */
export function tickInsurgencyDay(state, adjacency, clock, eventsOut = [], rng = Math.random) {
  for (const prov of Object.values(state.provinces)) {
    const owner = state.nations[prov.ownerId];
    if (!owner) continue;

    const borderMods = getCoalitionBorderModifiers(state, prov.id, adjacency);
    const chokeRisk = owner.chokepoint?.insurgencyRiskBonus || 0;
    const moraleStress = prov.morale < 50 ? (50 - prov.morale) / 120 : 0;

    const garrisoned = Object.values(state.units).some(
      (u) => u.locationId === prov.id && u.ownerId === prov.ownerId && u.hp > 0
    );

    if (garrisoned) {
      prov.insurgencyRisk = Number(Math.max(0, (prov.insurgencyRisk || 0) - 0.12).toFixed(3));
      prov.morale = Math.min(100, (prov.morale || 60) + 2);
      continue;
    }

    const delta = moraleStress + borderMods.insurgencyRiskBonus * 0.35 + chokeRisk * 0.35 - 0.04;
    prov.insurgencyRisk = Number(Math.max(0, Math.min(1, (prov.insurgencyRisk || 0) + delta)).toFixed(3));

    if (prov.insurgencyRisk >= 0.65 && prov.morale < 45 && rng() < 0.35) {
      const insurgent = createUnitInstance(state, 'INSURGENTS', 'insurgent_militia', prov.id);
      state.units[insurgent.id] = insurgent;
      prov.insurgencyRisk = 0.25;
      eventsOut.push({
        type: 'insurgency_spawned',
        provinceId: prov.id,
        provinceName: prov.name,
        nationId: prov.ownerId,
        unitId: insurgent.id,
        day: clock.getDay(),
      });
    }
  }
}


// ---------------- Unit Stack Split / Merge & Combat Preview ----------------

export function splitUnitStack(state, nationId, unitId, ratio = 0.5) {
  const unit = state.units[unitId];
  if (!unit || unit.hp <= 0) return { ok: false, error: 'Unit not found' };
  if (unit.ownerId !== nationId) return { ok: false, error: 'Cannot split a unit you do not own' };
  if (unit.status === 'airlift') return { ok: false, error: 'Cannot split a unit mid-airlift' };
  if (unit.hp < 16) return { ok: false, error: 'Unit HP too low to split (min 16 HP)' };

  const clamped = Math.max(0.25, Math.min(0.75, Number(ratio) || 0.5));
  const splitHp = Math.max(8, Math.floor(unit.hp * clamped));
  const remainHp = Number((unit.hp - splitHp).toFixed(2));
  if (remainHp < 8) return { ok: false, error: 'Remaining HP too low to split' };

  const newUnit = createUnitInstance(state, nationId, unit.type, unit.locationId);
  newUnit.hp = splitHp;
  newUnit.maxHp = Math.max(splitHp, UNIT_CATALOG[unit.type]?.maxHp || unit.maxHp);
  newUnit.morale = unit.morale;
  newUnit.embarked = unit.embarked;
  newUnit.x = unit.x;
  newUnit.y = unit.y;
  newUnit.stackSize = Math.max(1, Math.floor((unit.stackSize || 1) / 2));
  newUnit.level = unit.level || 1;
  if (unit.servicedCount != null) {
    newUnit.servicedCount = Math.max(1, Math.round(unit.servicedCount * clamped));
    unit.servicedCount = Math.max(1, unit.servicedCount - newUnit.servicedCount);
    newUnit.maxHp = unit.maxHp;
  }

  unit.hp = remainHp;
  unit.stackSize = Math.max(1, (unit.stackSize || 1) - newUnit.stackSize);
  state.units[newUnit.id] = newUnit;
  return { ok: true, originalUnit: unit, newUnit };
}

export function mergeProvinceUnits(state, nationId, provinceId, unitIds = null) {
  const filterSet = Array.isArray(unitIds) && unitIds.length > 0 ? new Set(unitIds) : null;
  const eligible = Object.values(state.units).filter((u) =>
    u.hp > 0 &&
    u.ownerId === nationId &&
    u.locationId === provinceId &&
    u.status !== 'airlift' &&
    (!filterSet || filterSet.has(u.id))
  );

  if (eligible.length < 2) {
    return { ok: false, error: 'Need at least 2 units in the same province to merge' };
  }

  const byType = new Map();
  for (const u of eligible) {
    if (!byType.has(u.type)) byType.set(u.type, []);
    byType.get(u.type).push(u);
  }

  let mergedCount = 0;
  const survivingUnitIds = [];
  for (const [type, list] of byType.entries()) {
    if (list.length < 2) {
      survivingUnitIds.push(list[0].id);
      continue;
    }
    const baseTpl = UNIT_CATALOG[type];
    const capHp = (baseTpl?.maxHp || list[0].maxHp) * 3;
    const primary = list[0];
    let combinedHp = primary.hp;
    let combinedStack = primary.stackSize || 1;

    for (let i = 1; i < list.length; i++) {
      const other = list[i];
      if (combinedHp + other.hp > capHp) {
        survivingUnitIds.push(other.id);
        continue;
      }
      combinedHp = Number((combinedHp + other.hp).toFixed(2));
      combinedStack += other.stackSize || 1;
      if (primary.servicedCount != null && other.servicedCount != null) primary.servicedCount += other.servicedCount;
      delete state.units[other.id];
      mergedCount += 1;
    }
    primary.hp = combinedHp;
    primary.maxHp = Math.max(primary.maxHp, combinedHp);
    primary.stackSize = combinedStack;
    survivingUnitIds.push(primary.id);
  }

  if (mergedCount === 0) {
    return { ok: false, error: 'No same-type units available to merge (or stack at max capacity)' };
  }
  return { ok: true, mergedCount, survivingUnitIds };
}

export function getCombatPreview(state, graph, nationId, attackerIds, targetProvinceId) {
  const targetProv = state.provinces[targetProvinceId];
  const targetNode = graph?.nodes?.[targetProvinceId];
  if (!targetProv && !targetNode) return { ok: false, error: 'Invalid target location' };

  const idList = Array.isArray(attackerIds) ? attackerIds : [attackerIds];
  const attackers = idList
    .map((id) => state.units[id])
    .filter((u) => u && u.hp > 0 && u.ownerId === nationId);
  if (attackers.length === 0) return { ok: false, error: 'No valid attacking units selected' };

  const targetOwnerId = targetProv ? targetProv.ownerId : null;
  const defenders = Object.values(state.units).filter((u) => {
    if (u.hp <= 0 || u.status === 'airlift' || u.locationId !== targetProvinceId) return false;
    if (u.ownerId === nationId) return false;
    if (areAllies(state.relations, nationId, u.ownerId)) return false;
    return true;
  });

  const defMult = targetProv ? getProvinceDefenseMultiplier(state, targetProvinceId, graph?.adjacency || {}) : 1.0;
  const hasCity = Object.values(state.cities).some((c) => c.provinceId === targetProvinceId);
  const terrainKey = targetProv ? (hasCity ? 'urban' : targetProv.terrain) : 'shallow_ocean';
  const terrainDef = (TERRAIN_MODIFIERS[terrainKey] || TERRAIN_MODIFIERS.plains).defense;
  const bunkerLevel = targetProv?.bunkerLevel || 0;
  const bunkerBonus = Number((bunkerLevel * 0.12).toFixed(2));
  const ownerNation = targetOwnerId ? state.nations[targetOwnerId] : null;
  const chokeBonus = ownerNation?.chokepoint ? ownerNation.chokepoint.defenseBonus : 0;
  const borderMods = targetProv ? getCoalitionBorderModifiers(state, targetProvinceId, graph?.adjacency || {}) : { defenseBonus: 0 };

  let attackerPower = 0;
  for (const a of attackers) {
    const ratio = Math.max(0.3, a.hp / (a.maxHp || 100));
    const avgAtk = ((a.attack?.soft || 2) + (a.attack?.hard || 2)) * 0.5;
    attackerPower += avgAtk * ratio * (a.hp / 30);
  }

  let defenderPower = 0;
  for (const d of defenders) {
    const ratio = Math.max(0.3, d.hp / (d.maxHp || 100));
    const avgDef = ((d.defense?.soft || 2) + (d.defense?.hard || 2)) * 0.5;
    defenderPower += avgDef * ratio * defMult * (d.hp / 30);
  }

  // ETA calculation from primary attacker
  const lead = attackers[0];
  let etaHours = 0;
  let highwaySpeedBonus = false;
  let transitMode = 'In Position';
  let transitNote = '';
  let reachable = true;
  let crossesSea = false;
  if (lead.locationId !== targetProvinceId && graph) {
    const allowAmphib = state.nations[nationId]?.startingTransportUnlocked !== false;
    const path = findPath(state, graph, lead.locationId, targetProvinceId, lead.domain, allowAmphib);
    transitMode = lead.domain === 'air' ? 'Air Sortie' : lead.domain === 'naval' ? 'Naval Transit' : 'Ground';
    if (!path || path.length < 2) {
      reachable = false;
    } else if (lead.domain === 'land') {
      crossesSea = path.some((id) => graph.nodes[id]?.kind === 'sea');
      if (crossesSea) {
        transitMode = 'Sea Transport';
        transitNote = 'Embarkation & landing add handling time; escort recommended.';
      }
    }
    if (path && path.length > 1) {
      let totalH = 0;
      for (let i = 0; i < path.length - 1; i++) {
        const nA = graph.nodes[path[i]];
        const nB = graph.nodes[path[i + 1]];
        const segDist = Math.max(15, dist2D(nA || { x: 0, y: 0 }, nB || { x: 0, y: 0 }));
        const spd = Math.max(1, getEffectiveUnitSpeed(state, lead, path[i]));
        if (state.provinces[path[i]]?.hasHighway) highwaySpeedBonus = true;
        totalH += segDist / spd;
      }
      if (crossesSea) totalH += 6; // embarkation / unloading
      etaHours = Math.max(1, Math.ceil(totalH));
    }
  }
  if (!reachable) {
    // No land/sea route: offer strategic airlift estimate when possible, otherwise out of range
    const a = graph?.nodes?.[lead.locationId];
    const b = graph?.nodes?.[targetProvinceId];
    const d = a && b ? dist2D(a, b) : 0;
    if (lead.domain === 'land' && lead.canAirTransport) {
      transitMode = 'Air Transport';
      transitNote = 'No ground route — requires Level 2 airbase airlift to a friendly destination.';
      etaHours = Math.max(1, Math.ceil(d / 110));
    } else {
      transitMode = lead.domain === 'land' ? 'Out of Range / Sea Transport Required' : 'Out of Range';
      transitNote = 'No valid route to this target.';
      etaHours = 0;
    }
  }
  const transitLabel = etaHours > 0 ? transitMode + ' · ' + etaHours + 'h' : transitMode;

  // Stealth surprise estimate for the opening strike
  let surprise = null;
  const stealthAtk = attackers.find((u) => u.stealth);
  if (stealthAtk && targetOwnerId) {
    const sb = surpriseBonusFor(state, stealthAtk, targetProvinceId, targetOwnerId);
    if (sb.pct > 0) surprise = { pct: sb.pct, detected: sb.detected, detectedBy: sb.detectedBy, unit: getUnitDisplayMeta(stealthAtk, stealthAtk.ownerId).shortModel, alreadyUsed: Boolean(stealthAtk.surpriseUsed) };
  }
  const attackerPlatforms = attackers.map((u) => {
    const m = getUnitDisplayMeta(u, u.ownerId, u.level, state);
    return { id: u.id, displayName: m.displayName, servicedLabel: m.servicedLabel, level: m.level, stealth: m.stealth };
  });
  const defenderPlatforms = defenders.map((u) => {
    const m = getUnitDisplayMeta(u, u.ownerId, u.level, state);
    return { id: u.id, displayName: m.displayName, servicedLabel: m.servicedLabel, level: m.level, stealth: m.stealth };
  });

  const ratio = defenderPower <= 0.1 ? 5.0 : attackerPower / defenderPower;
  let verdict = 'Risky';
  if (ratio >= 1.8) verdict = 'Decisive Victory';
  else if (ratio >= 1.15) verdict = 'Favorable';
  else if (ratio < 0.8) verdict = 'Disadvantaged';

  const estimatedDefenderLossPct = defenders.length === 0 ? 0 : Math.min(100, Math.round(Math.min(1, ratio * 0.72) * 100));
  const estimatedAttackerLossPct = defenders.length === 0 ? 0 : Math.min(95, Math.round(Math.min(1, (1 / Math.max(0.25, ratio)) * 0.52) * 100));

  const needsWarDeclaration = Boolean(
    targetOwnerId &&
    targetOwnerId !== nationId &&
    !areAtWar(state.relations, nationId, targetOwnerId) &&
    !areAllies(state.relations, nationId, targetOwnerId)
  );

  return {
    ok: true,
    targetProvinceId,
    targetName: targetProv?.name || targetProvinceId,
    targetOwnerId,
    attackerCount: attackers.length,
    defenderCount: defenders.length,
    attackerPower: Number(attackerPower.toFixed(1)),
    defenderPower: Number(defenderPower.toFixed(1)),
    defenseMultiplier: defMult,
    etaHours,
    transitMode,
    transitLabel,
    transitNote,
    reachable,
    crossesSea,
    surprise,
    attackerPlatforms,
    defenderPlatforms,
    estimatedAttackerLossPct,
    estimatedDefenderLossPct,
    verdict,
    needsWarDeclaration,
    modifiers: {
      terrain: terrainKey,
      terrainDefense: terrainDef,
      bunkerLevel,
      bunkerBonus,
      chokepointBonus: chokeBonus,
      borderCityBonus: borderMods.defenseBonus || 0,
      highwaySpeedBonus,
    },
  };
}

// Operation Cold War — Pass 2: Military Doctrines, Real-World Named Platforms, Stealth Surprise,
// Multi-Tier Upgrades (L1–L4), Global Resource Market & Trade, Intel Agents, Missile Strikes, City Economy.

import { areAllies, areAtWar, getRelation } from './geopolitics.js';
import { RESOURCE_TYPES } from './economy.js';
import { UNIT_CATALOG, RESEARCH_TREE } from './units_research.js';

// ---------------------------------------------------------------------------
// 1. Doctrines
// ---------------------------------------------------------------------------

export const DOCTRINES = {
  western: {
    id: 'western',
    name: 'Western Doctrine',
    perks: '+15% air superiority & stealth surprise edge · +5–10% mobilization cost',
    airEdge: 0.15,
    mobilizationCostMult: 1.08,
  },
  eastern: {
    id: 'eastern',
    name: 'Eastern Doctrine',
    perks: '−15% armor/artillery/SAM cost · faster mass ground production · +10% SAM defense',
    groundCostMult: 0.85,
    groundTimeMult: 0.85,
    samDefenseMult: 1.10,
  },
  european: {
    id: 'european',
    name: 'European Doctrine',
    perks: '−15% mobilization & research time on precision/mechanized forces · +10% coastal defense',
    precisionTimeMult: 0.85,
    coastalDefenseMult: 1.10,
  },
};

const WESTERN = ['USA','CAN','AUS','NZL','JPN','KOR','ISR','GBR','TWN','SAU','PHL','SGP','ARE','QAT','KWT','BHR','JOR','COL','MEX','BRA','ARG','CHL','PER','EGY','MAR','THA','PAK','IDN','MYS','IND','KWT','OMN','BRN','JAM','TTO','BHS','BRB','DOM','CRI','PAN','GTM','HND','SLV','ECU','URY','PRY','GUY','SUR','FJI','PNG','LKA','BGD','NPL','KEN','NGA','GHA','ZAF','BWA','NAM','TUN','LBN','IRQ','AFG','GRL','PRI','VIR','GUM','ASM','MNP','CYM','TCA','FLK','SGS','IOT','JEY','IMN','IOA','HMD'];
const EASTERN = ['RUS','CHN','IRN','PRK','BLR','SRB','CUB','VEN','SYR','NIC','MMR','LAO','KHM','DZA','SDN','ERI','TKM','UZB','TJK','KGZ','KAZ','ARM','AZE','MNG','AGO','ZWE','MLI','BFA','NER','CAF','COD','GNQ','YEM','LBY','SOL','SDS','SOM','ETH','TZA','UGA','MOZ','MDG','ZMB','MWI','BDI','RWA','GIN','TCD','MRT','KAS','HKG','ABW','CUW'];
const EUROPEAN = ['FRA','DEU','ITA','ESP','POL','SWE','NOR','FIN','NLD','UKR','BEL','DNK','CZE','AUT','CHE','ROU','HUN','GRC','PRT','IRL','HRV','SVK','SVN','BGR','EST','LVA','LTU','LUX','ISL','ALB','MKD','MNE','BIH','MDA','CYP','MLT','AND','LIE','SMR','KOS','TUR','GEO','CYN','SPM','WLF','PYF','NCL','ATF','ALD','FRO'];

const DOCTRINE_BY_ISO = {};
for (const c of WESTERN) DOCTRINE_BY_ISO[c] = 'western';
for (const c of EASTERN) DOCTRINE_BY_ISO[c] = 'eastern';
for (const c of EUROPEAN) DOCTRINE_BY_ISO[c] = 'european';

export function getDoctrineId(iso3) {
  return DOCTRINE_BY_ISO[iso3] || 'western';
}

export function getDoctrine(iso3) {
  return DOCTRINES[getDoctrineId(iso3)];
}

// Eastern platform family: China-aligned vs Russia-aligned
const CHINA_FAMILY = new Set(['CHN','PRK','KHM','LAO','MMR','PAK','HKG']);
export function platformFamily(iso3) {
  const d = getDoctrineId(iso3);
  if (d === 'western') return 'western';
  if (d === 'european') return 'european';
  return CHINA_FAMILY.has(iso3) ? 'eastern_chn' : 'eastern_rus';
}

export function assignDoctrines(state) {
  for (const n of Object.values(state.nations)) {
    n.doctrine = getDoctrineId(n.id);
  }
}

// ---------------------------------------------------------------------------
// 2. Named platforms
// ---------------------------------------------------------------------------

const P = (displayName, shortModel, portrait, tierRole, extra = {}) => ({ displayName, shortModel, portrait, tierRole, stealth: false, radarSig: 1.0, surpriseBonusPct: 0, ...extra });

export const PLATFORMS = {
  air_superiority_fighter: {
    unitsPerSquadron: 24,
    by: {
      western: P('F-16 Fighting Falcon', 'F-16', 'f16_falcon.webp', 'Mass Prod.'),
      eastern_rus: P('MiG-29 Fulcrum', 'MiG-29', 'mig29_fulcrum.webp', 'Mass Prod.'),
      eastern_chn: P('J-10 Vigorous Dragon', 'J-10', 'j10_vigorous.webp', 'Mass Prod.'),
      european: P('Eurofighter Typhoon', 'Typhoon', 'eurofighter_typhoon.webp', 'Mass Prod.'),
    },
    upgrades: ['Block 50', 'Block 52', 'Block 70', 'Block 72 Viper'],
  },
  stealth_fighter: {
    unitsPerSquadron: 6,
    by: {
      western: P('F-22 Raptor', 'F-22', 'f22_raptor.webp', 'Rare Stealth', { stealth: true, radarSig: 0.25, surpriseBonusPct: 50 }),
      eastern_rus: P('Su-57 Felon', 'Su-57', 'su57_felon.webp', 'Rare Stealth', { stealth: true, radarSig: 0.3, surpriseBonusPct: 48 }),
      eastern_chn: P('J-20 Mighty Dragon', 'J-20', 'j20_mighty_dragon.webp', 'Rare Stealth', { stealth: true, radarSig: 0.28, surpriseBonusPct: 50 }),
      european: P('F-35A Lightning II (FCAS Block)', 'F-35A', 'f35_lightning.webp', 'Rare Stealth', { stealth: true, radarSig: 0.3, surpriseBonusPct: 45 }),
    },
    upgrades: ['Initial Operational', 'Modernization Increment 1', 'Increment 3.2', 'Block 5 Upgrade'],
  },
  strike_fighter: {
    unitsPerSquadron: 12,
    by: {
      western: P('F-35 Lightning II', 'F-35', 'f35_lightning.webp', 'Stealth Strike', { stealth: true, radarSig: 0.3, surpriseBonusPct: 35 }),
      eastern_rus: P('Su-34 Fullback', 'Su-34', 'su34_fullback.webp', 'Strike'),
      eastern_chn: P('J-16 Hidden Dragon', 'J-16', 'strike_fighter.webp', 'Strike'),
      european: P('Dassault Rafale', 'Rafale', 'rafale_strike.webp', 'Strike'),
    },
    upgrades: ['Baseline', 'Block 3F', 'Block 4', 'Block 4 TR-3'],
  },
  heavy_bomber: {
    unitsPerSquadron: 4,
    by: {
      western: P('B-2 Spirit', 'B-2', 'b2_spirit.webp', 'Stealth Strategic', { stealth: true, radarSig: 0.2, surpriseBonusPct: 45 }),
      eastern_rus: P('Tu-160 Blackjack', 'Tu-160', 'tu160_blackjack.webp', 'Strategic'),
      eastern_chn: P('H-6K Strategic Bomber', 'H-6K', 'h6k_bomber.webp', 'Strategic'),
      european: P('European Strategic Bomber Wing', 'Strat. Bomber', 'heavy_bomber.webp', 'Strategic'),
    },
    upgrades: ['Block 20', 'Block 30', 'DMS-M', 'Radar Modernization'],
  },
  main_battle_tank: {
    unitsPerSquadron: 40,
    by: {
      western: P('M1A2 SEPv3 Abrams', 'M1A2', 'm1a2_abrams.webp', 'Heavy Armor'),
      eastern_rus: P('T-90M Proryv', 'T-90M', 't90m_tank.webp', 'Heavy Armor'),
      eastern_chn: P('Type 99A', 'ZTZ-99A', 'type99a_tank.webp', 'Heavy Armor'),
      european: P('Leopard 2A8', 'Leo 2A8', 'leopard_2a8.webp', 'Heavy Armor'),
    },
    upgrades: ['SEP v2', 'SEP v3', 'SEP v3 Trophy', 'SEP v4'],
  },
  mobile_artillery: {
    unitsPerSquadron: 18,
    by: {
      western: P('M142 HIMARS', 'HIMARS', 'himars_mlrs.webp', 'Precision Fires'),
      eastern_rus: P('2S19 Msta-S', 'Msta-S', 'msta_spg.webp', 'Self-Propelled Fires'),
      eastern_chn: P('PCL-191 MLRS', 'PCL-191', 'mobile_artillery.webp', 'Rocket Fires'),
      european: P('PzH 2000', 'PzH 2000', 'pzh2000_spg.webp', 'Precision Fires'),
    },
    upgrades: ['Baseline', 'Guided Munitions', 'Extended Range', 'PrSM Integration'],
  },
};

const GENERIC_COUNTS = {
  motorized_infantry: 600, mechanized_infantry: 450, airborne_infantry: 500, recon_vehicle: 60,
  sam_battery: 8, corvette: 1, destroyer: 1, attack_submarine: 1, aircraft_carrier: 1,
  cruise_missile_battery: 6, insurgent_militia: 300,
};
const GENERIC_PORTRAITS = {
  motorized_infantry: 'motorized_infantry.webp', mechanized_infantry: 'mechanized_infantry.webp',
  airborne_infantry: 'airborne_infantry.webp', recon_vehicle: 'recon_vehicle.webp', sam_battery: 'sam_battery.webp',
  corvette: 'corvette.webp', destroyer: 'destroyer.webp', attack_submarine: 'attack_submarine.webp',
  aircraft_carrier: 'aircraft_carrier.webp', cruise_missile_battery: 'cruise_missile_battery.webp',
  insurgent_militia: 'insurgent_militia.webp',
};
const GENERIC_UPGRADES = ['Standard', 'Improved', 'Advanced', 'Elite'];

// Concise card titles for tight ~110px mobile unit cards (no ellipsis on 390px iPhone).
const CARD_TITLES = {
  'F-16 Fighting Falcon': 'F-16 Falcon',
  'F-22 Raptor': 'F-22 Raptor',
  'F-35 Lightning II': 'F-35 Lightning',
  'F-35A Lightning II (FCAS Block)': 'F-35A Lightning',
  'B-2 Spirit': 'B-2 Spirit',
  'MiG-29 Fulcrum': 'MiG-29 Fulcrum',
  'J-10 Vigorous Dragon': 'J-10 Dragon',
  'J-20 Mighty Dragon': 'J-20 Dragon',
  'Eurofighter Typhoon': 'Eurofighter',
  'Su-57 Felon': 'Su-57 Felon',
  'Su-34 Fullback': 'Su-34 Fullback',
  'J-16 Hidden Dragon': 'J-16 Dragon',
  'Dassault Rafale': 'Rafale',
  'Tu-160 Blackjack': 'Tu-160',
  'H-6K Strategic Bomber': 'H-6K Bomber',
  'European Strategic Bomber Wing': 'Strat. Bomber',
  'M1A2 SEPv3 Abrams': 'M1A2 SEPv3',
  'T-90M Proryv': 'T-90M Proryv',
  'Type 99A': 'Type 99A',
  'Leopard 2A8': 'Leopard 2A8',
  'M142 HIMARS': 'M142 HIMARS',
  '2S19 Msta-S': '2S19 Msta-S',
  'PCL-191 MLRS': 'PCL-191 MLRS',
  'PzH 2000': 'PzH 2000',
  'Motorized Infantry Battalion': 'Motorized Inf.',
  'Mechanized Infantry Brigade': 'Mechanized Inf.',
  'Airborne Assault Battalion': 'Airborne Inf.',
  'Armored Recon Squadron': 'Recon Squadron',
  'Self-Propelled Artillery Battery': 'SP Artillery',
  'Mobile SAM Battery': 'SAM Battery',
  'Guided-Missile Corvette': 'Corvette',
  'Aegis Guided-Missile Destroyer': 'Destroyer',
  'Attack Submarine': 'Attack Sub',
  'Fleet Aircraft Carrier': 'Carrier',
  'Cruise Missile Launcher': 'Cruise Missiles',
  'Rogue Insurgent Cell': 'Militia',
};

export function cardTitleFor(displayName) {
  if (CARD_TITLES[displayName]) return CARD_TITLES[displayName];
  const n = String(displayName || '');
  if (n.length <= 16) return n;
  return n.replace(/\b(Battalion|Brigade|Regiment|Squadron|Battery|Wing)\b/g, '').replace(/\s+/g, ' ').trim();
}

export const UPGRADE_CLASSES = ['air_superiority_fighter', 'stealth_fighter', 'strike_fighter', 'heavy_bomber', 'main_battle_tank', 'mobile_artillery'];

export function platformLevelOf(state, nationId, unitType) {
  return state.research?.[nationId]?.platformLevels?.[unitType] || 1;
}

export function getUnitDisplayMeta(unitOrTypeId, iso3 = 'USA', level = null, state = null) {
  const isObj = unitOrTypeId && typeof unitOrTypeId === 'object';
  const typeId = isObj ? unitOrTypeId.type : unitOrTypeId;
  const owner = isObj ? (unitOrTypeId.ownerId || iso3) : iso3;
  const tpl = UNIT_CATALOG[typeId] || {};
  const fam = platformFamily(owner);
  const doctrine = getDoctrineId(owner);
  const plat = PLATFORMS[typeId];
  const base = plat ? plat.by[fam] : null;
  let lvl = level;
  if (lvl == null && isObj && unitOrTypeId.level) lvl = unitOrTypeId.level;
  if (lvl == null && state) lvl = platformLevelOf(state, owner, typeId);
  lvl = Math.max(1, Math.min(4, Number(lvl) || 1));
  const ups = plat ? plat.unitsPerSquadron : (GENERIC_COUNTS[typeId] || 1);
  const stackSize = isObj ? (unitOrTypeId.stackSize || 1) : 1;
  const hpRatio = isObj && unitOrTypeId.maxHp ? Math.max(0, Math.min(1, unitOrTypeId.hp / unitOrTypeId.maxHp)) : 1;
  const serviced = isObj && unitOrTypeId.servicedCount != null
    ? Math.max(0, Math.round(unitOrTypeId.servicedCount * hpRatio))
    : Math.max(1, Math.round(ups * stackSize * hpRatio));
  const shortModel = base ? base.shortModel : (tpl.name || typeId);
  const upgrades = plat ? plat.upgrades : GENERIC_UPGRADES;
  const unitWord = tpl.domain === 'air' ? shortModel + 's' : tpl.category === 'naval' ? 'hull' + (serviced === 1 ? '' : 's') : tpl.category === 'infantry' ? 'troops' : shortModel + 's';
  const tierRole = base ? base.tierRole : (tpl.category === 'infantry' ? 'Ground Forces' : 'Standard');
  return {
    typeId,
    displayName: base ? base.displayName : (tpl.name || typeId),
    shortModel,
    cardTitle: cardTitleFor(base ? base.displayName : (tpl.name || typeId)),
    portrait: base ? base.portrait : (GENERIC_PORTRAITS[typeId] || 'motorized_infantry.webp'),
    doctrine,
    doctrineName: DOCTRINES[doctrine].name,
    tierRole,
    stealth: Boolean(base?.stealth),
    radarSig: base ? base.radarSig : 1.0,
    surpriseBonusPct: base ? base.surpriseBonusPct : 0,
    unitsPerSquadron: ups,
    level: lvl,
    levelLabel: 'Lv.' + lvl,
    upgradeName: upgrades[lvl - 1],
    servicedCount: serviced,
    servicedLabel: serviced + ' ' + unitWord + ' · Lv.' + lvl + ' · ' + tierRole,
  };
}

// ---------------------------------------------------------------------------
// 3. Catalog additions: stealth fighter + L2–L4 platform upgrades
// ---------------------------------------------------------------------------

export function registerPass2Catalog() {
  if (!UNIT_CATALOG.stealth_fighter) {
    UNIT_CATALOG.stealth_fighter = {
      id: 'stealth_fighter',
      name: '5th-Gen Stealth Air Superiority Wing',
      category: 'air',
      domain: 'air',
      armorClass: 'air',
      hp: 34,
      attack: { soft: 5.0, hard: 4.0, air: 20.0, naval: 4.0 },
      defense: { soft: 4.0, hard: 3.0, air: 19.0, naval: 3.0 },
      speed: 100,
      range: 8,
      requiresResearch: 'air_stealth_gen5',
      requiredBuilding: { type: 'airbase', level: 2 },
      productionHours: 36,
      cost: { money: 4200, manpower: 160, components: 1900, electronics: 1600, fuel: 700, rareMaterials: 520 },
      upkeep: { money: 55, electronics: 8, fuel: 10 },
      canCapture: false,
      canAirTransport: false,
      stealth: true,
    };
  }
  if (!RESEARCH_TREE.air_stealth_gen5) {
    RESEARCH_TREE.air_stealth_gen5 = {
      id: 'air_stealth_gen5', name: '5th-Gen Stealth Fighter Program', category: 'air', tier: 3, minDay: 2,
      prereqs: ['air_strike'], hours: 30,
      cost: { money: 3600, components: 1400, electronics: 1300, rareMaterials: 500 },
    };
  }
  for (const cls of UPGRADE_CLASSES) {
    const base = UNIT_CATALOG[cls];
    if (!base) continue;
    for (let lvl = 2; lvl <= 4; lvl++) {
      const id = 'upg_' + cls + '_l' + lvl;
      if (RESEARCH_TREE[id]) continue;
      const prev = lvl === 2 ? (cls === 'stealth_fighter' ? 'air_stealth_gen5' : base.requiresResearch) : 'upg_' + cls + '_l' + (lvl - 1);
      RESEARCH_TREE[id] = {
        id,
        name: (PLATFORMS[cls]?.by.western.shortModel || base.name) + ' Upgrade → L' + lvl,
        category: base.category === 'armor' ? 'armor' : base.category === 'support' ? 'support' : 'air',
        tier: lvl,
        minDay: lvl === 2 ? 2 : lvl === 3 ? 4 : 7,
        prereqs: prev ? [prev] : [],
        hours: 12 + lvl * 6,
        cost: { money: 900 * lvl, components: 300 * lvl, electronics: 220 * lvl },
        platformUpgrade: { unitType: cls, level: lvl },
      };
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Doctrine modifiers
// ---------------------------------------------------------------------------

const EASTERN_GROUND_DISCOUNT = new Set(['main_battle_tank', 'recon_vehicle', 'mobile_artillery', 'sam_battery']);
const EASTERN_GROUND_FAST = new Set(['motorized_infantry', 'mechanized_infantry', 'airborne_infantry', 'recon_vehicle', 'main_battle_tank', 'mobile_artillery', 'sam_battery']);
const EUROPEAN_PRECISION = new Set(['mechanized_infantry', 'main_battle_tank', 'mobile_artillery', 'strike_fighter', 'stealth_fighter', 'cruise_missile_battery', 'sam_battery']);

export function doctrineCostFor(iso3, unitType, cost) {
  const d = getDoctrineId(iso3);
  let mult = 1;
  if (d === 'western') mult = DOCTRINES.western.mobilizationCostMult;
  else if (d === 'eastern' && EASTERN_GROUND_DISCOUNT.has(unitType)) mult = DOCTRINES.eastern.groundCostMult;
  const out = {};
  for (const [k, v] of Object.entries(cost || {})) out[k] = Math.round(v * mult);
  return out;
}

export function doctrineTimeFor(iso3, unitType, hours) {
  const d = getDoctrineId(iso3);
  let mult = 1;
  if (d === 'eastern' && EASTERN_GROUND_FAST.has(unitType)) mult = DOCTRINES.eastern.groundTimeMult;
  else if (d === 'european' && EUROPEAN_PRECISION.has(unitType)) mult = DOCTRINES.european.precisionTimeMult;
  return Math.max(1, Math.round(hours * mult));
}

export function doctrineResearchTimeFor(iso3, tech, hours) {
  const d = getDoctrineId(iso3);
  if (d !== 'european') return hours;
  const precision = ['armor', 'support', 'air', 'missiles'].includes(tech?.category) || tech?.id === 'inf_mechanized';
  return precision ? Math.max(1, Math.round(hours * DOCTRINES.european.precisionTimeMult)) : hours;
}

// ---------------------------------------------------------------------------
// 5. Unit decoration (level, serviced count, stealth flags, doctrine range)
// ---------------------------------------------------------------------------

export function decorateUnit(state, unit) {
  if (!unit) return unit;
  const meta = getUnitDisplayMeta(unit.type, unit.ownerId, null, state);
  const lvl = platformLevelOf(state, unit.ownerId, unit.type);
  if ((unit.level || 1) < lvl || !unit.level) applyLevelToUnit(unit, lvl);
  if (unit.unitsPerSquadron == null) unit.unitsPerSquadron = meta.unitsPerSquadron;
  if (unit.servicedCount == null) unit.servicedCount = meta.unitsPerSquadron * (unit.stackSize || 1);
  unit.stealth = meta.stealth;
  unit.radarSig = meta.radarSig;
  unit.platformName = meta.displayName;
  if (!unit._doctrineApplied) {
    unit._doctrineApplied = true;
    if (getDoctrineId(unit.ownerId) === 'western' && unit.domain === 'air') {
      unit.range = Number((unit.range * 1.15).toFixed(2));
    }
  }
  return unit;
}

export function applyLevelToUnit(unit, lvl) {
  const prev = unit.level || 1;
  if (lvl <= prev && unit.level) return;
  const steps = lvl - prev;
  const f = Math.pow(1.08, steps);
  unit.maxHp = Number((unit.maxHp * f).toFixed(2));
  unit.hp = Number((unit.hp * f).toFixed(2));
  for (const k of Object.keys(unit.attack || {})) unit.attack[k] = Number((unit.attack[k] * f).toFixed(2));
  for (const k of Object.keys(unit.defense || {})) unit.defense[k] = Number((unit.defense[k] * f).toFixed(2));
  if (unit.stealth && unit.radarSig) unit.radarSig = Number(Math.max(0.1, unit.radarSig * Math.pow(0.95, steps)).toFixed(3));
  unit.level = lvl;
}

export function applyPlatformUpgrade(state, nationId, unitType, level) {
  const r = state.research[nationId];
  if (!r) return;
  r.platformLevels = r.platformLevels || {};
  r.platformLevels[unitType] = Math.max(r.platformLevels[unitType] || 1, level);
  for (const u of Object.values(state.units)) {
    if (u.ownerId === nationId && u.type === unitType) applyLevelToUnit(u, level);
  }
}

// Realistic starting serviced fleets: many workhorse fighters, few rare stealth elites.
const STARTING_STEALTH_POWERS = new Set(['USA', 'RUS', 'CHN']);
const STARTING_STRIKE_POWERS = new Set(['USA', 'ISR', 'GBR', 'AUS', 'JPN', 'KOR', 'ITA', 'NOR', 'NLD', 'DNK']);
const STARTING_BOMBER_POWERS = new Set(['USA', 'RUS', 'CHN']);

export function diversifyStartingAirForces(state, createUnitInstance) {
  for (const nationId of Object.keys(state.nations)) {
    const wings = Object.values(state.units).filter((u) => u.ownerId === nationId && u.type === 'air_superiority_fighter');
    if (wings.length === 0) continue;
    const loc = wings[0].locationId;
    const add = (type) => {
      const u = createUnitInstance(state, nationId, type, loc);
      state.units[u.id] = u;
    };
    if (nationId === 'USA') {
      // USA: keep workhorse F-16 wings, add 1 rare F-22 wing, 2 F-35 strike wings, 1 B-2 wing
      add('stealth_fighter');
      add('strike_fighter');
      add('strike_fighter');
      add('heavy_bomber');
    } else {
      if (STARTING_STEALTH_POWERS.has(nationId)) add('stealth_fighter');
      if (STARTING_STRIKE_POWERS.has(nationId) && wings.length >= 1) {
        wings[wings.length - 1].type = 'strike_fighter';
        const t = UNIT_CATALOG.strike_fighter;
        Object.assign(wings[wings.length - 1], { name: t.name, hp: t.hp, maxHp: t.hp, attack: { ...t.attack }, defense: { ...t.defense }, speed: t.speed, range: t.range });
      }
      if (STARTING_BOMBER_POWERS.has(nationId)) add('heavy_bomber');
    }
  }
  for (const u of Object.values(state.units)) decorateUnit(state, u);
}

// ---------------------------------------------------------------------------
// 6. Stealth surprise first strike
// ---------------------------------------------------------------------------

export function targetHasDetection(state, locationId, defenderNationId) {
  // L2+ SAM battery unit in the province, or a city with L2+ airbase (radar) / L3 army base (integrated air defense)
  const sam = Object.values(state.units).some((u) => u.hp > 0 && u.locationId === locationId && u.type === 'sam_battery' && (u.level || 1) >= 1 &&
    (u.ownerId === defenderNationId || areAllies(state.relations, u.ownerId, defenderNationId)));
  if (sam) return { detected: true, by: 'SAM battery' };
  const city = Object.values(state.cities).find(
    (c) => c.provinceId === locationId && (c.nationId === defenderNationId || areAllies(state.relations, c.nationId, defenderNationId))
  );
  if (city && (city.buildings?.airbase || 0) >= 2) return { detected: true, by: 'L2 airbase radar' };
  const stealthEscort = Object.values(state.units).some((u) => u.hp > 0 && u.locationId === locationId && u.stealth &&
    (u.ownerId === defenderNationId || areAllies(state.relations, u.ownerId, defenderNationId)));
  if (stealthEscort) return { detected: true, by: 'stealth escort' };
  return { detected: false, by: null };
}

/** Returns surprise bonus fraction for attacker vs defenders at location (0 if none). */
export function surpriseBonusFor(state, attacker, locationId, defenderNationId) {
  const meta = getUnitDisplayMeta(attacker.type, attacker.ownerId);
  if (!meta.stealth || !meta.surpriseBonusPct) return { bonus: 0, detected: false, detectedBy: null, pct: 0 };
  const det = targetHasDetection(state, locationId, defenderNationId);
  let pct = meta.surpriseBonusPct;
  if (getDoctrineId(attacker.ownerId) === 'western') pct += 5; // Western stealth edge
  pct += ((attacker.level || 1) - 1) * 2;
  if (det.detected) pct = Math.round(pct * 0.25); // sharply reduced by L2+ SAM / radar
  pct = Math.min(60, pct);
  return { bonus: pct / 100, detected: det.detected, detectedBy: det.by, pct };
}

export function applySurpriseStrike(state, attacker, defender, battleReport) {
  if (!attacker.stealth || attacker.surpriseUsed) return;
  attacker.surpriseUsed = true;
  const s = surpriseBonusFor(state, attacker, defender.locationId, defender.ownerId);
  if (s.bonus <= 0) return;
  const extra = Number((battleReport.damageToDefender * s.bonus).toFixed(2));
  defender.hp = Number(Math.max(0, defender.hp - extra).toFixed(2));
  battleReport.damageToDefender = Number((battleReport.damageToDefender + extra).toFixed(2));
  // Surprise also blunts the defender's return fire on the opening strike
  const refund = Number((battleReport.damageToAttacker * s.bonus * 0.5).toFixed(2));
  attacker.hp = Number(Math.min(attacker.maxHp, attacker.hp + refund).toFixed(2));
  battleReport.damageToAttacker = Number(Math.max(0, battleReport.damageToAttacker - refund).toFixed(2));
  battleReport.surpriseStrike = true;
  battleReport.surpriseBonusPct = s.pct;
  battleReport.surpriseDetected = s.detected;
  battleReport.surpriseDetectedBy = s.detectedBy;
  battleReport.defenderDestroyed = defender.hp <= 0;
  battleReport.attackerDestroyed = attacker.hp <= 0;
}

export function doctrineCombatAdjust(state, attacker, defender, report) {
  // Eastern doctrine: +10% SAM defense (SAM reduces incoming damage)
  if (defender.hp > 0 && defender.type === 'sam_battery' && getDoctrineId(defender.ownerId) === 'eastern') {
    const cut = Number((report.damageToDefender * 0.10).toFixed(2));
    defender.hp = Number(Math.min(defender.maxHp, defender.hp + cut).toFixed(2));
    report.damageToDefender = Number((report.damageToDefender - cut).toFixed(2));
  }
  // Western doctrine: +15% air superiority for non-stealth fighters in air-to-air fights
  if (attacker.domain === 'air' && defender.armorClass === 'air' && !attacker.stealth && getDoctrineId(attacker.ownerId) === 'western') {
    const extra = Number((report.damageToDefender * 0.15).toFixed(2));
    defender.hp = Number(Math.max(0, defender.hp - extra).toFixed(2));
    report.damageToDefender = Number((report.damageToDefender + extra).toFixed(2));
    report.doctrineAirEdge = 15;
  }
  // European doctrine: +10% coastal defense for defenders in coastal provinces
  if (defender.hp > 0 && getDoctrineId(defender.ownerId) === 'european' && state._coastalProvinces?.has?.(defender.locationId)) {
    const cut = Number((report.damageToDefender * 0.10).toFixed(2));
    defender.hp = Number(Math.min(defender.maxHp, defender.hp + cut).toFixed(2));
    report.damageToDefender = Number((report.damageToDefender - cut).toFixed(2));
    report.doctrineCoastalDefense = 10;
  }
  report.defenderDestroyed = defender.hp <= 0;
  report.attackerDestroyed = attacker.hp <= 0;
}

// ---------------------------------------------------------------------------
// 7. Global Resource Market & Bilateral Trade
// ---------------------------------------------------------------------------

export const MARKET_RESOURCES = ['manpower', 'supplies', 'components', 'fuel', 'electronics', 'rareMaterials'];
export const MARKET_BASE_PRICE = { manpower: 1.2, supplies: 1.6, components: 2.4, fuel: 2.0, electronics: 3.2, rareMaterials: 4.5, money: 1 };
export const MARKET_FEE = 0.04;

const ME_STATES = new Set(['IRN', 'ISR', 'SAU', 'IRQ', 'SYR', 'YEM', 'ARE', 'QAT', 'KWT', 'BHR', 'OMN', 'LBN', 'JOR']);

function marketTargetMultipliers(wp) {
  return {
    manpower: 1,
    supplies: 1 + wp.totalWars * 0.03,
    components: 1 + wp.totalWars * 0.025,
    fuel: 1 + wp.middleEastWars * 0.14 + wp.totalWars * 0.02,
    electronics: 1 + wp.totalWars * 0.05 + wp.middleEastWars * 0.03,
    rareMaterials: 1 + wp.totalWars * 0.055 + wp.middleEastWars * 0.02,
  };
}

export function initMarket(state) {
  if (state.market) return;
  const wp = warPressure(state);
  const targets = marketTargetMultipliers(wp);
  const prices = { money: 1 };
  const history = { money: [1] };
  const OPENING_POINTS = 8;
  // Seed a deterministic 8-point pre-Day-1 sparkline ramping from pre-crisis base into Day-1 war pressure
  for (const r of MARKET_RESOURCES) {
    const base = MARKET_BASE_PRICE[r];
    const targetMult = targets[r];
    // Open at ~65% of active Day-1 war-pressure lift so markets visibly react immediately while still leaving room to climb
    const openMult = 1 + (targetMult - 1) * 0.65;
    const pts = [];
    for (let i = 0; i < OPENING_POINTS; i++) {
      const frac = i / (OPENING_POINTS - 1);
      const wave = 0.008 * Math.sin((i + 1) * 1.15 + r.length * 0.7);
      const mult = 1 + (openMult - 1) * (0.15 + 0.85 * frac) + wave * (1 - 0.35 * frac);
      pts.push(Number((base * mult).toFixed(3)));
    }
    history[r] = pts;
    prices[r] = pts[pts.length - 1];
  }
  state.market = { prices, history, pressure: {}, trades: 0, nudgedEscalations: [] };
  state.tradeOffers = state.tradeOffers || [];
  state._tradeSeq = state._tradeSeq || 1;
}

export function nudgeMarketOnEscalation(state, triggerId) {
  initMarket(state);
  const m = state.market;
  if (!Array.isArray(m.nudgedEscalations)) m.nudgedEscalations = [];
  if (triggerId && m.nudgedEscalations.includes(triggerId)) return;
  if (triggerId) m.nudgedEscalations.push(triggerId);
  const wp = warPressure(state);
  const targets = marketTargetMultipliers(wp);
  for (const r of MARKET_RESOURCES) {
    const base = MARKET_BASE_PRICE[r];
    const target = base * targets[r];
    const next = Number((m.prices[r] + (target - m.prices[r]) * 0.42).toFixed(3));
    m.prices[r] = next;
    if (!Array.isArray(m.history[r])) m.history[r] = [base];
    m.history[r].push(next);
    if (m.history[r].length > 48) m.history[r].shift();
  }
}

export function warPressure(state) {
  const wars = (state.activeWars || []).filter((w) => w.active);
  let me = 0, major = 0;
  for (const w of wars) {
    const a = w.aggressor || w.aggressorId || w.a || w.attackerId || (w.parties && w.parties[0]);
    const b = w.defender || w.defenderId || w.b || (w.parties && w.parties[1]);
    if (ME_STATES.has(a) || ME_STATES.has(b)) me += 1;
    major += 1;
  }
  return { middleEastWars: me, totalWars: major };
}

export function tickMarketHour(state, clock) {
  initMarket(state);
  const m = state.market;
  const wp = warPressure(state);
  const targets = marketTargetMultipliers(wp);
  const t = clock ? ((clock.getDay() - 1) * 24 + clock.getHour()) : 0;
  for (const r of MARKET_RESOURCES) {
    const base = MARKET_BASE_PRICE[r];
    const wobble = 1 + 0.025 * Math.sin((t + r.length * 3) / 5);
    const target = base * targets[r] * wobble * (1 + (m.pressure[r] || 0));
    m.prices[r] = Number((m.prices[r] + (target - m.prices[r]) * 0.12).toFixed(3));
    m.pressure[r] = (m.pressure[r] || 0) * 0.9;
  }
  if ((clock?.getHour?.() ?? 0) % 2 === 0) {
    for (const r of MARKET_RESOURCES) {
      m.history[r].push(m.prices[r]);
      if (m.history[r].length > 48) m.history[r].shift();
    }
  }
}

export function getMarket(state) {
  initMarket(state);
  const wp = warPressure(state);
  return {
    prices: { ...state.market.prices },
    history: Object.fromEntries(Object.entries(state.market.history).map(([k, v]) => [k, [...v]])),
    basePrices: { ...MARKET_BASE_PRICE },
    feePct: MARKET_FEE * 100,
    warPressure: wp,
    resources: [...MARKET_RESOURCES],
  };
}

export function buyResource(state, nationId, resource, amount) {
  initMarket(state);
  const econ = state.economies[nationId];
  amount = Math.floor(Number(amount) || 0);
  if (!econ || !MARKET_RESOURCES.includes(resource)) return { ok: false, error: 'Invalid resource' };
  if (amount <= 0) return { ok: false, error: 'Amount must be positive' };
  const unit = state.market.prices[resource];
  const cost = Math.ceil(unit * amount * (1 + MARKET_FEE));
  if ((econ.resources.money || 0) < cost) return { ok: false, error: 'Insufficient money (' + cost + ' needed)' };
  econ.resources.money -= cost;
  econ.resources[resource] = (econ.resources[resource] || 0) + amount;
  state.market.pressure[resource] = (state.market.pressure[resource] || 0) + Math.min(0.2, amount / 20000);
  state.market.trades += 1;
  return { ok: true, resource, amount, cost, unitPrice: unit };
}

export function sellResource(state, nationId, resource, amount) {
  initMarket(state);
  const econ = state.economies[nationId];
  amount = Math.floor(Number(amount) || 0);
  if (!econ || !MARKET_RESOURCES.includes(resource)) return { ok: false, error: 'Invalid resource' };
  if (amount <= 0) return { ok: false, error: 'Amount must be positive' };
  if ((econ.resources[resource] || 0) < amount) return { ok: false, error: 'Insufficient ' + formatBuildingName(resource) + ' in stock' };
  const unit = state.market.prices[resource];
  const revenue = Math.floor(unit * amount * (1 - MARKET_FEE));
  econ.resources[resource] -= amount;
  econ.resources.money = (econ.resources.money || 0) + revenue;
  state.market.pressure[resource] = (state.market.pressure[resource] || 0) - Math.min(0.2, amount / 20000);
  state.market.trades += 1;
  return { ok: true, resource, amount, revenue, unitPrice: unit };
}

function shortageScore(econ, resource) {
  const have = econ?.resources?.[resource] || 0;
  const net = (econ?.lastHourlyNet?.[resource] || 0) * 24;
  return (have < 500 ? 2 : have < 2000 ? 1 : 0) + (net < 0 ? 1 : 0);
}

export function proposeTrade(state, fromId, toId, give, want, clock) {
  initMarket(state);
  if (!state.nations[fromId] || !state.nations[toId] || fromId === toId) return { ok: false, error: 'Invalid trade partner' };
  const rel = getRelation(state.relations, fromId, toId);
  if (rel === 'war' || areAtWar(state.relations, fromId, toId)) return { ok: false, error: 'Cannot trade with a nation at war with you' };
  const clean = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => RESOURCE_TYPES.includes(k) && Number(v) > 0).map(([k, v]) => [k, Math.floor(Number(v))]));
  const g = clean(give), w = clean(want);
  if (!Object.keys(g).length || !Object.keys(w).length) return { ok: false, error: 'Offer must give and request at least one resource' };
  const fromEcon = state.economies[fromId];
  for (const [k, v] of Object.entries(g)) if ((fromEcon.resources[k] || 0) < v) return { ok: false, error: 'You lack ' + formatBuildingName(k) + ' to offer' };

  // AI evaluation
  const toEcon = state.economies[toId];
  const value = (o) => Object.entries(o).reduce((s, [k, v]) => s + v * (state.market.prices[k] || 1), 0);
  const givesValue = value(g); // what partner receives
  const wantsValue = value(w); // what partner pays
  let score = givesValue / Math.max(1, wantsValue);
  for (const k of Object.keys(g)) score += 0.12 * shortageScore(toEcon, k);
  for (const k of Object.keys(w)) score -= 0.15 * shortageScore(toEcon, k);
  if (areAllies(state.relations, fromId, toId)) score += 0.15;
  if (rel === 'sanctioned' || (state.nations[toId].sanctionedBy || []).includes(fromId)) score -= 0.3;
  let canPay = true;
  for (const [k, v] of Object.entries(w)) if ((toEcon.resources[k] || 0) < v) canPay = false;

  state._tradeSeq = (state._tradeSeq || 1) + 1;
  const offer = { id: 'trade_' + state._tradeSeq, fromId, toId, give: g, want: w, day: clock?.getDay?.() ?? 1, status: 'pending', score: Number(score.toFixed(2)) };
  if (canPay && score >= 0.95) {
    for (const [k, v] of Object.entries(g)) { fromEcon.resources[k] -= v; toEcon.resources[k] = (toEcon.resources[k] || 0) + v; }
    for (const [k, v] of Object.entries(w)) { toEcon.resources[k] -= v; fromEcon.resources[k] = (fromEcon.resources[k] || 0) + v; }
    offer.status = 'accepted';
  } else {
    offer.status = 'rejected';
    offer.reason = !canPay ? toId + ' cannot afford the requested resources' : toId + ' judged the offer unfavorable (score ' + offer.score + ')';
  }
  state.tradeOffers.push(offer);
  if (state.tradeOffers.length > 60) state.tradeOffers.shift();
  return { ok: true, offer };
}

// ---------------------------------------------------------------------------
// 8. Intelligence agents
// ---------------------------------------------------------------------------

export const AGENT_TYPES = {
  recon: { id: 'recon', name: 'Recon Agent', upkeep: 120, desc: 'Reveals fogged enemy stacks & destinations in the target country' },
  sabotage: { id: 'sabotage', name: 'Sabotage Agent', upkeep: 180, desc: 'Daily chance to dent morale or damage buildings' },
  economic: { id: 'economic', name: 'Economic Spy', upkeep: 150, desc: 'Siphons resources from the target nation daily' },
};

export function deployAgent(state, nationId, targetId, type, clock) {
  if (!AGENT_TYPES[type]) return { ok: false, error: 'Unknown agent type' };
  if (!state.nations[nationId] || !state.nations[targetId] || nationId === targetId) return { ok: false, error: 'Invalid target' };
  const econ = state.economies[nationId];
  const cost = AGENT_TYPES[type].upkeep * 3;
  if ((econ.resources.money || 0) < cost) return { ok: false, error: 'Need ' + cost + ' money to deploy' };
  state.agents = state.agents || [];
  if (state.agents.some((a) => a.ownerId === nationId && a.targetId === targetId && a.type === type && a.active)) {
    return { ok: false, error: 'A ' + AGENT_TYPES[type].name + ' is already active there' };
  }
  econ.resources.money -= cost;
  state._agentSeq = (state._agentSeq || 0) + 1;
  const agent = { id: 'agent_' + state._agentSeq, ownerId: nationId, targetId, type, active: true, deployedDay: clock?.getDay?.() ?? 1, ops: 0, successes: 0 };
  state.agents.push(agent);
  return { ok: true, agent, cost };
}

export function recallAgent(state, nationId, agentId) {
  const a = (state.agents || []).find((x) => x.id === agentId && x.ownerId === nationId);
  if (!a) return { ok: false, error: 'Agent not found' };
  a.active = false;
  return { ok: true };
}

export function tickAgentsDay(state, clock, eventsOut = [], rng = Math.random) {
  for (const a of state.agents || []) {
    if (!a.active) continue;
    const econ = state.economies[a.ownerId];
    const upkeep = AGENT_TYPES[a.type].upkeep;
    if (!econ || (econ.resources.money || 0) < upkeep) { a.active = false; a.endedReason = 'funding'; continue; }
    econ.resources.money -= upkeep;
    a.ops += 1;
    if (a.type === 'recon') continue;
    const tgt = state.economies[a.targetId];
    let success = false;
    if (a.type === 'sabotage') {
      if (rng() < 0.55) {
        success = true;
        const cities = Object.values(state.cities).filter((c) => c.nationId === a.targetId);
        const city = cities[Math.floor(rng() * cities.length)];
        if (city) {
          city.morale = Math.max(10, (city.morale || 60) - 6);
          const bKeys = Object.keys(city.buildings || {}).filter((k) => city.buildings[k] > 0);
          if (bKeys.length && rng() < 0.35) city.buildings[bKeys[Math.floor(rng() * bKeys.length)]] -= 1;
        }
      }
    } else if (a.type === 'economic' && tgt) {
      if (rng() < 0.7) {
        success = true;
        for (const r of ['money', 'supplies', 'fuel', 'electronics']) {
          const take = Math.floor(Math.min(tgt.resources[r] || 0, (tgt.resources[r] || 0) * 0.015 + 20));
          tgt.resources[r] -= take;
          econ.resources[r] = (econ.resources[r] || 0) + take;
        }
      }
    }
    if (success) a.successes += 1;
    const caught = rng() < (a.type === 'sabotage' ? 0.14 : 0.1);
    if (caught) {
      a.active = false;
      a.endedReason = 'caught';
      eventsOut.push({ type: 'agent_caught', agentType: a.type, ownerId: a.ownerId, targetId: a.targetId, day: clock?.getDay?.() ?? 1 });
    } else if (success && a.type === 'sabotage') {
      eventsOut.push({ type: 'sabotage_success', ownerId: a.ownerId, targetId: a.targetId, day: clock?.getDay?.() ?? 1 });
    }
  }
}

export function reconTargetsFor(state, viewerId) {
  const set = new Set();
  for (const a of state.agents || []) if (a.active && a.type === 'recon' && a.ownerId === viewerId) set.add(a.targetId);
  return set;
}

// ---------------------------------------------------------------------------
// 9. Missile / strategic strikes
// ---------------------------------------------------------------------------

export const MISSILE_RANGE_PX = 1500;
export const MISSILE_COST = { money: 600, electronics: 80, fuel: 60 };

function nodePos(state, graph, id) {
  const p = state.provinces[id];
  if (p) return { x: p.x, y: p.y };
  const s = graph?.nodes?.[id] || state.seaZones?.[id];
  return s ? { x: s.x, y: s.y } : null;
}

export function getMissilePreview(state, graph, nationId, launcherId, targetProvinceId) {
  const launcher = state.units[launcherId];
  const target = state.provinces[targetProvinceId];
  if (!launcher || launcher.ownerId !== nationId) return { ok: false, error: 'Launcher not found' };
  if (launcher.type !== 'cruise_missile_battery' && launcher.type !== 'heavy_bomber') return { ok: false, error: 'Select a cruise missile battery or strategic bomber' };
  if (!target) return { ok: false, error: 'Invalid target' };
  const from = nodePos(state, graph, launcher.locationId);
  const to = { x: target.x, y: target.y };
  const dx = Math.abs((from?.x || 0) - to.x);
  const dist = Math.hypot(Math.min(dx, 3600 - dx), (from?.y || 0) - to.y);
  const rangeMult = launcher.type === 'heavy_bomber' ? 1.6 : 1;
  const inRange = dist <= MISSILE_RANGE_PX * rangeMult;
  const hostile = target.ownerId !== nationId && !areAllies(state.relations, nationId, target.ownerId);
  const samUnits = Object.values(state.units).filter((u) => u.hp > 0 && u.type === 'sam_battery' &&
    (u.locationId === targetProvinceId || (graph?.landAdj?.[targetProvinceId] && [...graph.landAdj[targetProvinceId]].includes(u.locationId))) &&
    (u.ownerId === target.ownerId || areAllies(state.relations, u.ownerId, target.ownerId)));
  const city = Object.values(state.cities).find((c) => c.provinceId === targetProvinceId);
  let intercept = 8 + samUnits.length * 22 + ((city?.buildings?.airbase || 0) >= 2 ? 10 : 0) + (target.bunkerLevel || 0) * 4;
  if (getDoctrineId(target.ownerId) === 'eastern' && samUnits.length) intercept += 6;
  if (launcher.type === 'heavy_bomber' && getUnitDisplayMeta('heavy_bomber', nationId).stealth) intercept *= 0.6;
  intercept = Math.round(Math.max(5, Math.min(85, intercept)));
  const lvl = launcher.level || 1;
  const baseDamage = (launcher.type === 'heavy_bomber' ? 26 : 20) * (1 + (lvl - 1) * 0.08);
  const unitsThere = Object.values(state.units).filter((u) => u.hp > 0 && u.locationId === targetProvinceId && u.ownerId !== nationId);
  const etaHours = Math.max(1, Math.ceil(dist / 260));
  return {
    ok: true, launcherId, targetProvinceId, targetName: target.name || targetProvinceId, targetOwnerId: target.ownerId,
    distancePx: Math.round(dist), inRange, hostile, samCount: samUnits.length,
    interceptionPct: intercept, expectedDamage: Number((baseDamage * (1 - intercept / 100)).toFixed(1)), baseDamage: Number(baseDamage.toFixed(1)),
    unitsAtTarget: unitsThere.length, cityName: city?.name || null, etaHours,
    cost: { ...MISSILE_COST }, from: from || { x: 0, y: 0 }, to,
  };
}

export function launchMissileStrike(state, graph, nationId, launcherId, targetProvinceId, clock, eventsOut = [], rng = Math.random) {
  const pv = getMissilePreview(state, graph, nationId, launcherId, targetProvinceId);
  if (!pv.ok) return pv;
  if (!pv.inRange) return { ok: false, error: 'Target out of missile range' };
  if (!pv.hostile) return { ok: false, error: 'Target must be an enemy or neutral foreign province' };
  const econ = state.economies[nationId];
  for (const [k, v] of Object.entries(MISSILE_COST)) if ((econ.resources[k] || 0) < v) return { ok: false, error: 'Insufficient ' + formatBuildingName(k) + ' for strike' };
  for (const [k, v] of Object.entries(MISSILE_COST)) econ.resources[k] -= v;
  const launcher = state.units[launcherId];
  const intercepted = rng() * 100 < pv.interceptionPct;
  const target = state.provinces[targetProvinceId];
  const result = { ok: true, intercepted, interceptionPct: pv.interceptionPct, damage: 0, unitsHit: [], buildingDamaged: null, targetName: pv.targetName };
  if (!intercepted) {
    const dmg = pv.baseDamage;
    result.damage = dmg;
    for (const u of Object.values(state.units)) {
      if (u.hp > 0 && u.locationId === targetProvinceId && (u.ownerId === target.ownerId || areAllies(state.relations, u.ownerId, target.ownerId))) {
        const hit = Number((dmg * (u.domain === 'air' ? 0.35 : 0.6)).toFixed(2));
        u.hp = Number(Math.max(0, u.hp - hit).toFixed(2));
        result.unitsHit.push({ id: u.id, damage: hit, destroyed: u.hp <= 0 });
      }
    }
    for (const u of Object.values(state.units)) if (u.hp <= 0) delete state.units[u.id];
    const city = Object.values(state.cities).find((c) => c.provinceId === targetProvinceId);
    if (city) {
      city.morale = Math.max(5, (city.morale || 60) - 8);
      const keys = Object.keys(city.buildings || {}).filter((k) => city.buildings[k] > 0);
      if (keys.length && rng() < 0.6) { const k = keys[Math.floor(rng() * keys.length)]; city.buildings[k] -= 1; result.buildingDamaged = k; }
    }
    target.morale = Math.max(5, (target.morale || 60) - 5);
  }
  state._missileSeq = (state._missileSeq || 0) + 1;
  state.missileArcs = state.missileArcs || [];
  state.missileArcs.push({
    id: 'msl_' + state._missileSeq, fromX: pv.from.x, fromY: pv.from.y, toX: pv.to.x, toY: pv.to.y,
    nationId, targetOwnerId: target.ownerId, intercepted, launchedTotalHour: clock ? ((clock.getDay() - 1) * 24 + clock.getHour()) : 0, ttlHours: 3,
  });
  const atWar = areAtWar(state.relations, nationId, target.ownerId);
  eventsOut.push({
    type: 'missile_strike', nationId, targetOwnerId: target.ownerId, targetName: pv.targetName, intercepted,
    damage: result.damage, launcherType: launcher.type, atWar, day: clock?.getDay?.() ?? 1,
  });
  result.arc = state.missileArcs[state.missileArcs.length - 1];
  return result;
}

export function tickMissileArcs(state, clock) {
  if (!state.missileArcs?.length) return;
  const now = clock ? ((clock.getDay() - 1) * 24 + clock.getHour()) : 0;
  state.missileArcs = state.missileArcs.filter((a) => now - a.launchedTotalHour < a.ttlHours);
}

// ---------------------------------------------------------------------------
// 10. Per-city economy breakdown
// ---------------------------------------------------------------------------

export function getCityEconomyBreakdown(state, cityId, adjacency = {}) {
  const city = state.cities[cityId];
  if (!city) return null;
  const nation = state.nations[city.nationId];
  const gdpFactor = Math.max(0.5, Math.min(4.0, Math.pow((nation?.baseline2026?.gdpBillions || 60) / 250, 0.32)));
  const moraleMult = Math.max(0.25, Math.min(1.25, (city.morale || 50) / 75));
  const mobMult = city.mobilized ? 1.0 : 0.35;
  const occMult = city.isOccupied && !city.isAnnexed ? 0.35 : 1.0;
  const armsBonus = 1 + (city.buildings?.armsIndustry || 0) * 0.18;
  const recruitBonus = 1 + (city.buildings?.recruitingOffice || 0) * 0.20;
  const capBonus = city.isCapital ? 1.35 : 1.0;
  const base = moraleMult * mobMult * occMult * capBonus * gdpFactor;
  const sanction = Math.max(0.6, 1 - (nation?.sanctionedBy?.length || 0) * 0.05);
  const k = 24 * 0.15 * sanction;
  const daily = {
    money: 180 * base * k, manpower: 55 * base * recruitBonus * k, supplies: 48 * base * armsBonus * k,
    components: 32 * base * armsBonus * k, fuel: 36 * base * armsBonus * k, electronics: 20 * base * armsBonus * k,
    rareMaterials: 14 * base * armsBonus * k,
  };
  for (const r of Object.keys(daily)) daily[r] = Number(daily[r].toFixed(1));
  const prov = state.provinces[city.provinceId];
  const perks = [];
  if (city.isCapital) perks.push('Capital +35% output');
  if (nation?.chokepoint) perks.push('Chokepoint nation defense bonus');
  const neighbors = adjacency[city.provinceId] || [];
  const borderAlly = [...neighbors].some((nid) => {
    const np = state.provinces[nid];
    return np && np.ownerId !== city.nationId && areAllies(state.relations, np.ownerId, city.nationId);
  });
  if (borderAlly) perks.push('Coalition border city');
  if ((city.buildings?.armsIndustry || 0) > 0) perks.push('Industry L' + city.buildings.armsIndustry + ' +' + Math.round(city.buildings.armsIndustry * 18) + '%');
  if (!city.mobilized) perks.push('Unmobilized: 35% output');
  if (city.isOccupied && !city.isAnnexed) perks.push('Occupied: 35% output');
  return {
    cityId, name: city.name, daily,
    population: city.population || 0,
    morale: Math.round(city.morale ?? 60),
    insurgencyRisk: Number(((prov?.insurgencyRisk ?? city.insurgencyRisk ?? 0) * 100).toFixed(0)),
    perks,
  };
}

// ---------------------------------------------------------------------------
// 11. Save migration
// ---------------------------------------------------------------------------

export function ensurePass2State(state, graph) {
  registerPass2Catalog();
  assignDoctrines(state);
  initMarket(state);
  state.agents = state.agents || [];
  state.missileArcs = state.missileArcs || [];
  state.tradeOffers = state.tradeOffers || [];
  for (const r of Object.values(state.research || {})) r.platformLevels = r.platformLevels || {};
  if (graph?.coastalSeaByProvince) {
    state._coastalProvinces = new Set(Object.entries(graph.coastalSeaByProvince).filter(([, v]) => v && v.length).map(([k]) => k));
  }
  for (const u of Object.values(state.units || {})) decorateUnit(state, u);
  applyPass3Fixes(state);
}

// ---------------------------------------------------------------------------
// 12. Pass 3: human-readable labels, pluralization, terrain corrections
// ---------------------------------------------------------------------------

export const BUILDING_NAMES = {
  airbase: 'Airbase',
  armyBase: 'Army Base',
  navalBase: 'Naval Base',
  armsIndustry: 'Arms Industry',
  recruitingOffice: 'Recruiting Office',
  bunkers: 'Bunkers',
  bunker: 'Bunker',
  secretWeaponsLab: 'Secret Weapons Lab',
  militaryHighway: 'Military Highway',
  port: 'Port',
  radarStation: 'Radar Station',
};

export function formatBuildingName(id) {
  if (id == null || id === '') return 'Building';
  const key = String(id);
  if (BUILDING_NAMES[key]) return BUILDING_NAMES[key];
  const words = key.replace(/[_-]+/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim().split(/\s+/);
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || 'Building';
}

export function pluralize(n, singular, plural) {
  const count = Number(n) || 0;
  return count + ' ' + (Math.abs(count) === 1 ? singular : (plural || singular + 's'));
}

// Short nation labels for tight mobile subtitles.
const SHORT_NATION_NAMES = {
  USA: 'USA', GBR: 'UK', RUS: 'Russia', CHN: 'China', KOR: 'South Korea', PRK: 'North Korea',
  ARE: 'UAE', COD: 'DR Congo', COG: 'Congo', CAF: 'CAR', BIH: 'Bosnia', DOM: 'Dominican Rep.',
  GNQ: 'Eq. Guinea', PNG: 'Papua N.G.', TTO: 'Trinidad', SAU: 'Saudi Arabia', ZAF: 'South Africa',
  CZE: 'Czechia', NLD: 'Netherlands', NZL: 'New Zealand',
};
export function shortNationName(nationOrId, fallbackName) {
  const id = typeof nationOrId === 'object' && nationOrId ? nationOrId.id : nationOrId;
  const name = (typeof nationOrId === 'object' && nationOrId ? nationOrId.name : fallbackName) || String(id || '');
  if (SHORT_NATION_NAMES[id]) return SHORT_NATION_NAMES[id];
  return name.length > 16 ? String(id || name) : name;
}

export function cleanDisplayName(name) {
  return typeof name === 'string' ? name.replace(/\s{2,}/g, ' ').trim() : name;
}

// Provinces whose majority-area terrain misrepresents the flatland / coastal capital they are named for.
// Washington, D.C. Province spans the Appalachians, but the capital itself sits on the Atlantic coastal plain / Piedmont.
export const TERRAIN_CORRECTIONS = {
  p57: { terrain: 'forests', reason: 'Washington, D.C. lies on the coastal plain / Piedmont, not in the Appalachians' },
};

export function applyPass3Fixes(state) {
  for (const [pid, fix] of Object.entries(TERRAIN_CORRECTIONS)) {
    const p = state.provinces?.[pid];
    if (p && p.terrain !== fix.terrain) p.terrain = fix.terrain;
  }
  for (const p of Object.values(state.provinces || {})) p.name = cleanDisplayName(p.name);
  for (const c of Object.values(state.cities || {})) c.name = cleanDisplayName(c.name);
  for (const n of Object.values(state.nations || {})) n.name = cleanDisplayName(n.name);
}

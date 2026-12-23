// Operation Cold War — Geopolitics, 2026 Military Baselines, Starting Cities, Coalitions & Escalations

export const SUPERPOWER_STARTING_CITIES = 10;
export const SUPPORTIVE_STARTING_CITIES = 6;
export const STANDARD_STARTING_CITIES = 3;

export const SUPERPOWER_CODES = new Set([
  'USA', 'RUS', 'CHN', 'IND', 'GBR', 'FRA', 'DEU', 'JPN', 'BRA',
]);

// Major regional / coalition supportive powers: 6 starting cities each
export const SUPPORTIVE_POWER_CODES = new Set([
  'KOR', 'PRK', 'UKR', 'IRN', 'ISR', 'TUR', 'POL', 'PAK', 'EGY', 'SAU',
  'ITA', 'ESP', 'AUS', 'CAN', 'TWN', 'IDN', 'MEX', 'VNM', 'SWE', 'FIN',
  'NOR', 'NLD', 'GRC', 'ZAF', 'NGA',
]);

export function getPowerCityTier(code) {
  if (SUPERPOWER_CODES.has(code)) return 'superpower';
  if (SUPPORTIVE_POWER_CODES.has(code)) return 'supportive';
  return 'standard';
}

export function getStartingCityQuota(code) {
  const tier = getPowerCityTier(code);
  if (tier === 'superpower') return SUPERPOWER_STARTING_CITIES;
  if (tier === 'supportive') return SUPPORTIVE_STARTING_CITIES;
  return STANDARD_STARTING_CITIES;
}

// Realistic 2026 order-of-battle & economic baselines (proportional scaling for Day 1 force & economy seeding)
export const MILITARY_BASELINES_2026 = {
  USA: { powerTier: 'superpower', activePersonnel: 1328000, armorCount: 4650, artilleryCount: 3000, combatAircraft: 1850, navalVessels: 295, carriers: 11, gdpBillions: 29200, defenseBudgetBillions: 895 },
  CHN: { powerTier: 'superpower', activePersonnel: 2035000, armorCount: 5000, artilleryCount: 6200, combatAircraft: 1580, navalVessels: 370, carriers: 3, gdpBillions: 18800, defenseBudgetBillions: 250 },
  RUS: { powerTier: 'superpower', activePersonnel: 1320000, armorCount: 3400, artilleryCount: 5400, combatAircraft: 1150, navalVessels: 230, carriers: 1, gdpBillions: 2150, defenseBudgetBillions: 140 },
  IND: { powerTier: 'superpower', activePersonnel: 1455000, armorCount: 4200, artilleryCount: 3600, combatAircraft: 680, navalVessels: 150, carriers: 2, gdpBillions: 4100, defenseBudgetBillions: 86 },
  GBR: { powerTier: 'superpower', activePersonnel: 148000, armorCount: 227, artilleryCount: 240, combatAircraft: 170, navalVessels: 70, carriers: 2, gdpBillions: 3600, defenseBudgetBillions: 81 },
  FRA: { powerTier: 'superpower', activePersonnel: 205000, armorCount: 222, artilleryCount: 260, combatAircraft: 240, navalVessels: 95, carriers: 1, gdpBillions: 3200, defenseBudgetBillions: 64 },
  DEU: { powerTier: 'superpower', activePersonnel: 184000, armorCount: 310, artilleryCount: 250, combatAircraft: 210, navalVessels: 65, carriers: 0, gdpBillions: 4700, defenseBudgetBillions: 88 },
  JPN: { powerTier: 'superpower', activePersonnel: 247000, armorCount: 520, artilleryCount: 480, combatAircraft: 320, navalVessels: 155, carriers: 2, gdpBillions: 4200, defenseBudgetBillions: 58 },
  BRA: { powerTier: 'superpower', activePersonnel: 360000, armorCount: 440, artilleryCount: 540, combatAircraft: 165, navalVessels: 110, carriers: 0, gdpBillions: 2300, defenseBudgetBillions: 25 },

  // Major regional & frontline powers
  KOR: { powerTier: 'major', activePersonnel: 500000, armorCount: 2200, artilleryCount: 5800, combatAircraft: 410, navalVessels: 160, carriers: 0, gdpBillions: 1870, defenseBudgetBillions: 48 },
  PRK: { powerTier: 'major', activePersonnel: 1280000, armorCount: 3500, artilleryCount: 8600, combatAircraft: 460, navalVessels: 180, carriers: 0, gdpBillions: 40, defenseBudgetBillions: 6 },
  UKR: { powerTier: 'major', activePersonnel: 900000, armorCount: 1500, artilleryCount: 2100, combatAircraft: 110, navalVessels: 25, carriers: 0, gdpBillions: 195, defenseBudgetBillions: 55 },
  IRN: { powerTier: 'major', activePersonnel: 610000, armorCount: 1990, artilleryCount: 3200, combatAircraft: 190, navalVessels: 105, carriers: 0, gdpBillions: 430, defenseBudgetBillions: 15 },
  ISR: { powerTier: 'major', activePersonnel: 170000, armorCount: 1370, artilleryCount: 950, combatAircraft: 330, navalVessels: 65, carriers: 0, gdpBillions: 540, defenseBudgetBillions: 31 },
  TUR: { powerTier: 'major', activePersonnel: 355000, armorCount: 2230, artilleryCount: 2300, combatAircraft: 260, navalVessels: 150, carriers: 1, gdpBillions: 1340, defenseBudgetBillions: 25 },
  POL: { powerTier: 'major', activePersonnel: 216000, armorCount: 950, artilleryCount: 850, combatAircraft: 115, navalVessels: 45, carriers: 0, gdpBillions: 860, defenseBudgetBillions: 38 },
  PAK: { powerTier: 'major', activePersonnel: 654000, armorCount: 2600, artilleryCount: 3100, combatAircraft: 380, navalVessels: 115, carriers: 0, gdpBillions: 380, defenseBudgetBillions: 11 },
  EGY: { powerTier: 'major', activePersonnel: 438000, armorCount: 3600, artilleryCount: 3100, combatAircraft: 340, navalVessels: 140, carriers: 0, gdpBillions: 400, defenseBudgetBillions: 6 },
  SAU: { powerTier: 'major', activePersonnel: 257000, armorCount: 840, artilleryCount: 720, combatAircraft: 280, navalVessels: 55, carriers: 0, gdpBillions: 1120, defenseBudgetBillions: 78 },
  ITA: { powerTier: 'major', activePersonnel: 165000, armorCount: 200, artilleryCount: 240, combatAircraft: 210, navalVessels: 130, carriers: 2, gdpBillions: 2380, defenseBudgetBillions: 38 },
  ESP: { powerTier: 'major', activePersonnel: 133000, armorCount: 320, artilleryCount: 260, combatAircraft: 160, navalVessels: 90, carriers: 1, gdpBillions: 1730, defenseBudgetBillions: 24 },
  AUS: { powerTier: 'major', activePersonnel: 59000, armorCount: 75, artilleryCount: 60, combatAircraft: 110, navalVessels: 48, carriers: 0, gdpBillions: 1800, defenseBudgetBillions: 36 },
  CAN: { powerTier: 'major', activePersonnel: 68000, armorCount: 82, artilleryCount: 70, combatAircraft: 85, navalVessels: 60, carriers: 0, gdpBillions: 2240, defenseBudgetBillions: 30 },
  TWN: { powerTier: 'major', activePersonnel: 169000, armorCount: 650, artilleryCount: 1200, combatAircraft: 290, navalVessels: 95, carriers: 0, gdpBillions: 810, defenseBudgetBillions: 20 },
  VNM: { powerTier: 'regional', activePersonnel: 450000, armorCount: 1300, artilleryCount: 1800, combatAircraft: 75, navalVessels: 100, carriers: 0, gdpBillions: 470, defenseBudgetBillions: 8 },
  IDN: { powerTier: 'regional', activePersonnel: 400000, armorCount: 330, artilleryCount: 410, combatAircraft: 110, navalVessels: 240, carriers: 0, gdpBillions: 1450, defenseBudgetBillions: 10 },
  BLR: { powerTier: 'regional', activePersonnel: 63000, armorCount: 520, artilleryCount: 780, combatAircraft: 65, navalVessels: 0, carriers: 0, gdpBillions: 75, defenseBudgetBillions: 1.5 },
  CUB: { powerTier: 'regional', activePersonnel: 49000, armorCount: 900, artilleryCount: 650, combatAircraft: 40, navalVessels: 15, carriers: 0, gdpBillions: 105, defenseBudgetBillions: 1.2 },
  FIN: { powerTier: 'regional', activePersonnel: 24000, armorCount: 200, artilleryCount: 700, combatAircraft: 64, navalVessels: 40, carriers: 0, gdpBillions: 310, defenseBudgetBillions: 7.5 },
  SWE: { powerTier: 'regional', activePersonnel: 25000, armorCount: 120, artilleryCount: 80, combatAircraft: 96, navalVessels: 55, carriers: 0, gdpBillions: 620, defenseBudgetBillions: 13 },
  GRC: { powerTier: 'regional', activePersonnel: 142000, armorCount: 1240, artilleryCount: 1100, combatAircraft: 220, navalVessels: 115, carriers: 0, gdpBillions: 255, defenseBudgetBillions: 8 },
  SYR: { powerTier: 'regional', activePersonnel: 130000, armorCount: 1200, artilleryCount: 900, combatAircraft: 90, navalVessels: 20, carriers: 0, gdpBillions: 20, defenseBudgetBillions: 1.5 },
  LBN: { powerTier: 'minor', activePersonnel: 60000, armorCount: 240, artilleryCount: 180, combatAircraft: 10, navalVessels: 15, carriers: 0, gdpBillions: 22, defenseBudgetBillions: 0.8 },
  IRQ: { powerTier: 'regional', activePersonnel: 193000, armorCount: 400, artilleryCount: 350, combatAircraft: 75, navalVessels: 25, carriers: 0, gdpBillions: 265, defenseBudgetBillions: 6 },
  YEM: { powerTier: 'regional', activePersonnel: 66000, armorCount: 200, artilleryCount: 220, combatAircraft: 20, navalVessels: 18, carriers: 0, gdpBillions: 22, defenseBudgetBillions: 1 },
  SGP: { powerTier: 'regional', activePersonnel: 51000, armorCount: 170, artilleryCount: 160, combatAircraft: 100, navalVessels: 40, carriers: 0, gdpBillions: 530, defenseBudgetBillions: 15 },
  PAN: { powerTier: 'minor', activePersonnel: 26000, armorCount: 10, artilleryCount: 10, combatAircraft: 8, navalVessels: 15, carriers: 0, gdpBillions: 88, defenseBudgetBillions: 0.9 },
  DNK: { powerTier: 'regional', activePersonnel: 20000, armorCount: 44, artilleryCount: 40, combatAircraft: 42, navalVessels: 35, carriers: 0, gdpBillions: 420, defenseBudgetBillions: 9.5 },
  NOR: { powerTier: 'regional', activePersonnel: 23000, armorCount: 52, artilleryCount: 48, combatAircraft: 52, navalVessels: 45, carriers: 0, gdpBillions: 510, defenseBudgetBillions: 11 },
  NLD: { powerTier: 'regional', activePersonnel: 42000, armorCount: 46, artilleryCount: 54, combatAircraft: 58, navalVessels: 50, carriers: 0, gdpBillions: 1180, defenseBudgetBillions: 23 },
  EST: { powerTier: 'minor', activePersonnel: 7700, armorCount: 44, artilleryCount: 36, combatAircraft: 4, navalVessels: 8, carriers: 0, gdpBillions: 44, defenseBudgetBillions: 1.5 },
  LVA: { powerTier: 'minor', activePersonnel: 7500, armorCount: 30, artilleryCount: 40, combatAircraft: 4, navalVessels: 10, carriers: 0, gdpBillions: 46, defenseBudgetBillions: 1.4 },
  LTU: { powerTier: 'minor', activePersonnel: 23000, armorCount: 60, artilleryCount: 45, combatAircraft: 4, navalVessels: 10, carriers: 0, gdpBillions: 82, defenseBudgetBillions: 2.6 },
  MEX: { powerTier: 'regional', activePersonnel: 250000, armorCount: 120, artilleryCount: 140, combatAircraft: 80, navalVessels: 140, carriers: 0, gdpBillions: 1850, defenseBudgetBillions: 12 },
  ZAF: { powerTier: 'regional', activePersonnel: 70000, armorCount: 195, artilleryCount: 160, combatAircraft: 45, navalVessels: 40, carriers: 0, gdpBillions: 410, defenseBudgetBillions: 3.2 },
  NGA: { powerTier: 'regional', activePersonnel: 135000, armorCount: 250, artilleryCount: 220, combatAircraft: 45, navalVessels: 60, carriers: 0, gdpBillions: 390, defenseBudgetBillions: 3.5 },
};

export function getMilitaryBaseline(countryCode, countryMeta = {}, provinceCount = 1, cityPopulation = 0) {
  if (MILITARY_BASELINES_2026[countryCode]) {
    return { ...MILITARY_BASELINES_2026[countryCode] };
  }
  const scale = Math.max(0.25, Math.min(2.5, (provinceCount * 0.25) + (cityPopulation / 15_000_000)));
  return {
    powerTier: provinceCount >= 5 ? 'regional' : 'minor',
    activePersonnel: Math.round(18000 * scale),
    armorCount: Math.round(60 * scale),
    artilleryCount: Math.round(55 * scale),
    combatAircraft: Math.round(14 * scale),
    navalVessels: Math.round(10 * scale),
    carriers: 0,
    gdpBillions: Math.round(35 * scale),
    defenseBudgetBillions: Number((0.7 * scale).toFixed(2)),
  };
}

// Strategic chokepoint nations (buffed defenses, maritime interdiction, and special morale/insurgency traits)
export const CHOKEPOINT_NATIONS = {
  KOR: {
    chokepointName: 'Korean DMZ & Strait',
    defenseBonus: 0.40,
    borderTownDefenseBonus: 0.45,
    navalInterdiction: 0.20,
    moraleManagementPenalty: -8, // harder morale management due to constant frontline alert
    moraleRecoveryMultiplier: 0.75,
    insurgencyRiskBonus: 0.06,
  },
  EGY: {
    chokepointName: 'Suez Canal',
    defenseBonus: 0.35,
    borderTownDefenseBonus: 0.25,
    navalInterdiction: 0.30,
    moraleManagementPenalty: -3,
    moraleRecoveryMultiplier: 0.90,
    insurgencyRiskBonus: 0.04,
  },
  PAN: {
    chokepointName: 'Panama Canal',
    defenseBonus: 0.35,
    borderTownDefenseBonus: 0.25,
    navalInterdiction: 0.30,
    moraleManagementPenalty: -2,
    moraleRecoveryMultiplier: 0.95,
    insurgencyRiskBonus: 0.02,
  },
  TUR: {
    chokepointName: 'Turkish Straits (Bosphorus & Dardanelles)',
    defenseBonus: 0.35,
    borderTownDefenseBonus: 0.30,
    navalInterdiction: 0.28,
    moraleManagementPenalty: -3,
    moraleRecoveryMultiplier: 0.90,
    insurgencyRiskBonus: 0.03,
  },
  IRN: {
    chokepointName: 'Strait of Hormuz',
    defenseBonus: 0.35,
    borderTownDefenseBonus: 0.30,
    navalInterdiction: 0.32,
    moraleManagementPenalty: -4,
    moraleRecoveryMultiplier: 0.85,
    insurgencyRiskBonus: 0.05,
  },
  SGP: {
    chokepointName: 'Strait of Malacca',
    defenseBonus: 0.35,
    borderTownDefenseBonus: 0.35,
    navalInterdiction: 0.28,
    moraleManagementPenalty: -2,
    moraleRecoveryMultiplier: 0.95,
    insurgencyRiskBonus: 0.02,
  },
  YEM: {
    chokepointName: 'Bab el-Mandeb',
    defenseBonus: 0.30,
    borderTownDefenseBonus: 0.25,
    navalInterdiction: 0.25,
    moraleManagementPenalty: -6,
    moraleRecoveryMultiplier: 0.80,
    insurgencyRiskBonus: 0.08,
  },
  DNK: {
    chokepointName: 'Danish Straits',
    defenseBonus: 0.30,
    borderTownDefenseBonus: 0.25,
    navalInterdiction: 0.22,
    moraleManagementPenalty: -1,
    moraleRecoveryMultiplier: 0.95,
    insurgencyRiskBonus: 0.01,
  },
  ESP: {
    chokepointName: 'Strait of Gibraltar',
    defenseBonus: 0.30,
    borderTownDefenseBonus: 0.25,
    navalInterdiction: 0.22,
    moraleManagementPenalty: -1,
    moraleRecoveryMultiplier: 0.95,
    insurgencyRiskBonus: 0.01,
  },
};

export const PREFORMED_COALITIONS = [
  {
    id: 'nato',
    name: 'NATO (North Atlantic Treaty Organization)',
    shortName: 'NATO',
    leaderId: 'USA',
    ideology: 'western_alliance',
    members: [
      'USA', 'GBR', 'FRA', 'DEU', 'CAN', 'ITA', 'ESP', 'POL', 'TUR', 'NLD',
      'BEL', 'NOR', 'DNK', 'PRT', 'GRC', 'CZE', 'HUN', 'ROU', 'BGR', 'SVK',
      'SVN', 'HRV', 'ALB', 'MNE', 'MKD', 'EST', 'LVA', 'LTU', 'FIN', 'SWE',
      'ISL', 'LUX',
    ],
  },
  {
    id: 'eurasian_axis',
    name: 'Moscow-Tehran-Pyongyang Axis',
    shortName: 'Eurasian Axis',
    leaderId: 'RUS',
    ideology: 'revisionist_axis',
    members: ['RUS', 'BLR', 'IRN', 'PRK'],
  },
  {
    id: 'sino_pacific',
    name: 'Sino-Pacific Strategic Partnership',
    shortName: 'Sino-Pacific',
    leaderId: 'CHN',
    ideology: 'eastern_bloc',
    members: ['CHN', 'PAK', 'KHM', 'LAO', 'MMR'],
  },
  {
    id: 'indo_pacific_accord',
    name: 'Indo-Pacific Security Accord',
    shortName: 'Indo-Pacific',
    leaderId: 'JPN',
    ideology: 'pacific_defense',
    members: ['JPN', 'KOR', 'AUS', 'PHL'],
  },
  {
    id: 'gulf_shield',
    name: 'Gulf Strategic Shield',
    shortName: 'Gulf Shield',
    leaderId: 'SAU',
    ideology: 'regional_stability',
    members: ['SAU', 'ARE', 'QAT', 'EGY', 'JOR'],
  },
];

// Starting active wars on Day 1
export const STARTING_ACTIVE_WARS = [
  {
    id: 'war_rus_ukr',
    aggressor: 'RUS',
    defender: 'UKR',
    name: 'Russia–Ukraine War',
    startedDay: 1,
    headline: 'Heavy Fighting Continues Across Eastern Ukraine Frontlines',
  },
  {
    id: 'war_usa_irn',
    aggressor: 'USA',
    defender: 'IRN',
    name: 'US–Iran Conflict',
    startedDay: 1,
    headline: 'US Carrier Strike Groups and Iranian Coastal Batteries Exchange Fire in the Persian Gulf',
  },
];

// EXACT 5 Geopolitical Escalation Triggers
export const ESCALATION_TRIGGERS = [
  {
    id: 'nk_sk',
    name: 'Korean Peninsula Flashpoint',
    aggressor: 'PRK',
    targets: ['KOR'],
    minDay: 4,
    tensionThreshold: 55,
    headline: 'FLASHPOINT: North Korea Launches Artillery Barrage & Armor Thrust Across the DMZ into South Korea',
    summary: 'Pyongyang has broken the armistice, testing South Korea\'s fortified border towns and chokepoint defenses.',
    threatSpike: 35,
    moraleShockTarget: -10,
  },
  {
    id: 'israel_me',
    name: 'Middle East Regional Escalation',
    aggressor: 'ISR',
    targets: ['LBN', 'SYR'],
    secondaryTension: ['IRN'],
    minDay: 3,
    tensionThreshold: 50,
    headline: 'ESCALATION: Israeli Defense Forces Launch Cross-Border Operations Against Regional Militias and Neighboring Bases',
    summary: 'Hostilities widen across the Levant as Israel strikes northern border staging zones, raising regional alert levels.',
    threatSpike: 30,
    moraleShockTarget: -8,
  },
  {
    id: 'china_taiwan',
    name: 'Taiwan Strait Crisis',
    aggressor: 'CHN',
    targets: ['TWN'],
    secondaryTension: ['USA', 'JPN'],
    minDay: 6,
    tensionThreshold: 65,
    headline: 'CRISIS: China Initiates Naval Blockade and Amphibious Mobilization Against Taiwan',
    summary: 'PLA Eastern Theater Command activates joint air-sea operations across the Taiwan Strait, triggering Indo-Pacific high alert.',
    threatSpike: 45,
    moraleShockTarget: -12,
  },
  {
    id: 'us_cuba',
    name: 'Caribbean Standoff — US–Cuba Intervention',
    aggressor: 'USA',
    targets: ['CUB'],
    secondaryTension: ['RUS'],
    minDay: 5,
    tensionThreshold: 60,
    headline: 'CARIBBEAN CRISIS: United States Enforces Maritime Quarantine and Strike Operations Against Cuba',
    summary: 'Following intelligence of foreign missile deployments in the Western Hemisphere, Washington initiates direct action against Havana.',
    threatSpike: 32,
    moraleShockTarget: -10,
  },
  {
    id: 'russia_europe',
    name: 'Eastern Flank Breakthrough — Russia vs. European Nation',
    aggressor: 'RUS',
    targets: ['POL'],
    secondaryTargets: ['EST', 'LTU'],
    minDay: 7,
    tensionThreshold: 70,
    headline: 'ARTICLE 5 ALERT: Russian Forces Cross European Frontier Toward Poland, Igniting Continental Crisis',
    summary: 'Moscow widens the European theater beyond Ukraine, putting NATO eastern flank defenses on full war footing.',
    threatSpike: 50,
    moraleShockTarget: -10,
  },
];

export function relationKey(a, b) {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

export function getRelation(relations, a, b) {
  if (a === b) return 'self';
  return relations[relationKey(a, b)] || 'peace';
}

export function setRelation(relations, a, b, status) {
  if (a === b) return;
  relations[relationKey(a, b)] = status;
}

export function areAtWar(relations, a, b) {
  return getRelation(relations, a, b) === 'war';
}

export function areAllies(relations, a, b) {
  const rel = getRelation(relations, a, b);
  return rel === 'coalition' || rel === 'right_of_way' || a === b;
}

/**
 * Deterministic starting city builder:
 * - Global superpowers -> 10 starting cities
 * - Non-global powers -> 3 starting cities
 * Uses real entries from data/cities.json first, then deterministically creates named regional cities
 * across owned provinces so every nation hits its exact starting quota.
 */

export function computePowerIndex(baseline) {
  if (!baseline) return 25;
  const score =
    (baseline.activePersonnel || 0) / 12000 +
    (baseline.armorCount || 0) / 28 +
    (baseline.artilleryCount || 0) / 35 +
    (baseline.combatAircraft || 0) * 0.22 +
    (baseline.navalVessels || 0) * 0.45 +
    (baseline.carriers || 0) * 28 +
    (baseline.defenseBudgetBillions || 0) * 0.35 +
    Math.sqrt(Math.max(1, baseline.gdpBillions || 10)) * 0.8;
  return Math.max(15, Math.round(score));
}

function cleanCityName(name) {
  return String(name || '').replace(/\s{2,}/g, ' ').trim();
}

const REAL_CITY_NAMES_BY_ISO = {
  USA: ['Seattle', 'Houston', 'Phoenix', 'Denver', 'Atlanta', 'Boston', 'Philadelphia', 'San Diego', 'Norfolk', 'Anchorage', 'Honolulu', 'New Orleans'],
  CHN: ['Guangzhou', 'Shenzhen', 'Wuhan', "Xi'an", 'Tianjin', 'Nanjing', 'Hangzhou', 'Qingdao', 'Harbin', 'Dalian'],
  RUS: ['Novosibirsk', 'Yekaterinburg', 'Kazan', 'Vladivostok', 'Murmansk', 'Rostov-on-Don', 'Volgograd', 'Samara', 'Kaliningrad', 'Sochi'],
  IND: ['Pune', 'Ahmedabad', 'Jaipur', 'Kochi', 'Visakhapatnam', 'Chandigarh', 'Lucknow', 'Surat', 'Nagpur', 'Bhopal'],
  GBR: ['Manchester', 'Birmingham', 'Glasgow', 'Edinburgh', 'Liverpool', 'Bristol', 'Portsmouth', 'Belfast', 'Leeds', 'Plymouth'],
  FRA: ['Marseille', 'Lyon', 'Toulouse', 'Nice', 'Bordeaux', 'Strasbourg', 'Toulon', 'Nantes', 'Lille', 'Brest'],
  DEU: ['Munich', 'Hamburg', 'Frankfurt', 'Cologne', 'Stuttgart', 'Düsseldorf', 'Leipzig', 'Bremen', 'Kiel', 'Dresden'],
  JPN: ['Osaka', 'Nagoya', 'Sapporo', 'Fukuoka', 'Yokohama', 'Kobe', 'Sendai', 'Hiroshima', 'Naha', 'Yokosuka'],
  BRA: ['Rio de Janeiro', 'Brasília', 'Salvador', 'Fortaleza', 'Belo Horizonte', 'Manaus', 'Curitiba', 'Recife', 'Porto Alegre', 'Belém'],
  KOR: ['Busan', 'Incheon', 'Daegu', 'Daejeon', 'Gwangju', 'Ulsan', 'Jeju', 'Pyeongtaek'],
  PRK: ['Hamhung', 'Chongjin', 'Nampo', 'Wonsan', 'Sinuiju', 'Kaesong', 'Sariwon'],
  UKR: ['Kharkiv', 'Odesa', 'Dnipro', 'Lviv', 'Zaporizhzhia', 'Mykolaiv', 'Vinnytsia', 'Poltava'],
  IRN: ['Isfahan', 'Mashhad', 'Tabriz', 'Shiraz', 'Bandar Abbas', 'Ahvaz', 'Kermanshah', 'Bushehr'],
  ISR: ['Tel Aviv', 'Haifa', 'Beersheba', 'Eilat', 'Ashdod', 'Netanya', 'Tiberias'],
  TUR: ['Istanbul', 'Ankara', 'Izmir', 'Antalya', 'Adana', 'Bursa', 'Trabzon', 'Mersin'],
  SAU: ['Riyadh', 'Jeddah', 'Dammam', 'Mecca', 'Medina', 'Tabuk', 'Jubail', 'Abha'],
  EGY: ['Cairo', 'Alexandria', 'Suez', 'Port Said', 'Luxor', 'Aswan', 'Sharm El-Sheikh'],
  PAK: ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Peshawar', 'Quetta', 'Gwadar'],
  IDN: ['Jakarta', 'Surabaya', 'Bandung', 'Medan', 'Makassar', 'Semarang', 'Balikpapan', 'Palembang'],
  MEX: ['Guadalajara', 'Monterrey', 'Tijuana', 'Veracruz', 'Puebla', 'Mérida', 'Acapulco', 'Cancún'],
  CAN: ['Toronto', 'Montreal', 'Vancouver', 'Calgary', 'Ottawa', 'Halifax', 'Edmonton', 'Winnipeg'],
  AUS: ['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide', 'Darwin', 'Canberra', 'Hobart'],
  ITA: ['Rome', 'Milan', 'Naples', 'Turin', 'Palermo', 'Genoa', 'Venice', 'Taranto'],
  ESP: ['Madrid', 'Barcelona', 'Valencia', 'Seville', 'Bilbao', 'Málaga', 'Cádiz', 'Zaragoza'],
  POL: ['Warsaw', 'Kraków', 'Gdańsk', 'Wrocław', 'Poznań', 'Szczecin', 'Lublin'],
  VNM: ['Hanoi', 'Da Nang', 'Haiphong', 'Can Tho', 'Nha Trang', 'Hue'],
  THA: ['Bangkok', 'Chiang Mai', 'Phuket', 'Pattaya', 'Hat Yai', 'Udon Thani'],
  PHL: ['Manila', 'Cebu', 'Davao', 'Zamboanga', 'Iloilo', 'Subic Bay'],
  ZAF: ['Johannesburg', 'Cape Town', 'Durban', 'Pretoria', 'Gqeberha', 'Bloemfontein'],
  NGA: ['Lagos', 'Abuja', 'Kano', 'Port Harcourt', 'Ibadan', 'Kaduna'],
  ARG: ['Buenos Aires', 'Córdoba', 'Rosario', 'Mendoza', 'Mar del Plata', 'Ushuaia'],
  COL: ['Bogotá', 'Medellín', 'Cali', 'Cartagena', 'Barranquilla', 'Bucaramanga'],
  VEN: ['Caracas', 'Maracaibo', 'Valencia', 'Barquisimeto', 'Puerto La Cruz', 'Ciudad Guayana'],
  CUB: ['Havana', 'Santiago de Cuba', 'Camagüey', 'Holguín', 'Cienfuegos', 'Matanzas'],
  TWN: ['Taipei', 'Kaohsiung', 'Taichung', 'Tainan', 'Hualien', 'Keelung'],
  SYR: ['Damascus', 'Aleppo', 'Latakia', 'Homs', 'Tartus', 'Deir ez-Zor'],
  IRQ: ['Baghdad', 'Basra', 'Mosul', 'Erbil', 'Kirkuk', 'Najaf'],
  LBN: ['Beirut', 'Tripoli', 'Sidon', 'Tyre', 'Zahle'],
  JOR: ['Amman', 'Aqaba', 'Irbid', 'Zarqa', 'Madaba'],
  NLD: ['Amsterdam', 'Rotterdam', 'The Hague', 'Utrecht', 'Eindhoven', 'Groningen'],
  SWE: ['Stockholm', 'Gothenburg', 'Malmö', 'Uppsala', 'Karlskrona', 'Luleå'],
  NOR: ['Oslo', 'Bergen', 'Trondheim', 'Stavanger', 'Tromsø', 'Narvik'],
  FIN: ['Helsinki', 'Tampere', 'Turku', 'Oulu', 'Rovaniemi', 'Vaasa'],
  GRC: ['Athens', 'Thessaloniki', 'Patras', 'Heraklion', 'Piraeus', 'Alexandroupoli'],
  ROU: ['Bucharest', 'Cluj-Napoca', 'Constanța', 'Timișoara', 'Iași', 'Brașov'],
  BLR: ['Minsk', 'Gomel', 'Brest', 'Grodno', 'Vitebsk', 'Mogilev'],
  KAZ: ['Astana', 'Almaty', 'Shymkent', 'Aktau', 'Karaganda', 'Aktobe'],
  ARE: ['Abu Dhabi', 'Dubai', 'Sharjah', 'Fujairah', 'Al Ain'],
  QAT: ['Doha', 'Al Wakrah', 'Al Khor', 'Dukhan'],
  YEM: ["Sana'a", 'Aden', 'Al Hudaydah', 'Taiz', 'Mukalla'],
  OMN: ['Muscat', 'Salalah', 'Sohar', 'Duqm'],
  DZA: ['Algiers', 'Oran', 'Constantine', 'Annaba', 'Tamanrasset'],
  MAR: ['Rabat', 'Casablanca', 'Tangier', 'Marrakesh', 'Agadir'],
  ETH: ['Addis Ababa', 'Dire Dawa', 'Bahir Dar', 'Mekelle', 'Hawassa'],
  KEN: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret'],
  CHL: ['Santiago', 'Valparaíso', 'Concepción', 'Antofagasta', 'Punta Arenas'],
  PER: ['Lima', 'Arequipa', 'Trujillo', 'Cusco', 'Iquitos', 'Callao'],
};

const GEO_SUFFIXES = ['Harbor', 'Heights', 'Valley', 'Bay', 'Crossing', 'Ridge', 'Plains', 'Landing', 'Point', 'Basin'];

function cleanProvBase(provName, countryName) {
  const raw = cleanCityName(provName || countryName || 'Central')
    .replace(/\s+(Province|Region|Territory|Prefecture|Oblast|State|District|Zone|Sector)$/i, '')
    .replace(/^United States of America$/i, 'Columbia')
    .trim();
  return raw || cleanCityName(countryName) || 'Central';
}

function pickFallbackCityName(nationCode, countryName, prov, usedNames, idx) {
  const curated = REAL_CITY_NAMES_BY_ISO[nationCode] || [];
  for (const cand of curated) {
    if (!usedNames.has(cand.toLowerCase())) {
      usedNames.add(cand.toLowerCase());
      return cand;
    }
  }
  const base = cleanProvBase(prov?.name, countryName);
  if (!usedNames.has(base.toLowerCase())) {
    usedNames.add(base.toLowerCase());
    return base;
  }
  for (let i = 0; i < GEO_SUFFIXES.length; i++) {
    const suf = GEO_SUFFIXES[(idx + i) % GEO_SUFFIXES.length];
    const cand = i % 2 === 0 ? `${base} ${suf}` : `Port ${base}`;
    const finalCand = usedNames.has(cand.toLowerCase()) ? `New ${base} ${suf}` : cand;
    if (!usedNames.has(finalCand.toLowerCase())) {
      usedNames.add(finalCand.toLowerCase());
      return finalCand;
    }
  }
  const alt = `Upper ${base}`;
  usedNames.add(alt.toLowerCase());
  return alt;
}

function buildStartingCitiesForNation(nationCode, countryName, ownedProvinces, realCities, targetCount) {
  const sortedReal = [...realCities].sort((a, b) => {
    if (Boolean(a.cap) !== Boolean(b.cap)) return a.cap ? -1 : 1;
    return (b.pop || 0) - (a.pop || 0);
  });

  const chosen = [];
  const usedProvinces = new Set();
  const usedNames = new Set();

  const addReal = (rc) => {
    const prov = ownedProvinces.find((p) => p.id === rc.p) || ownedProvinces[0];
    if (!prov) return;
    const cleaned = cleanCityName(rc.n);
    usedProvinces.add(prov.id);
    usedNames.add(cleaned.toLowerCase());
    chosen.push({
      id: `city_${nationCode}_${chosen.length + 1}`,
      name: cleaned,
      nationId: nationCode,
      originalNationId: nationCode,
      originalOwnerId: nationCode,
      isOccupied: false,
      isAnnexed: true,
      provinceId: prov.id,
      x: rc.x ?? prov.x,
      y: rc.y ?? prov.y,
      isCapital: chosen.length === 0,
      population: rc.pop || 500000,
      isStartingCity: true,
      isConstructedCity: false,
      mobilized: true,
      mobilizationHoursRemaining: 0,
      morale: 75,
      buildings: {
        airbase: chosen.length === 0 ? 1 : 0,
        armyBase: chosen.length === 0 ? 1 : 0,
        navalBase: 0,
        armsIndustry: chosen.length === 0 ? 1 : 0,
        recruitingOffice: 1,
        bunkers: 0,
      },
    });
  };

  for (const rc of sortedReal) {
    if (chosen.length >= targetCount) break;
    const prov = ownedProvinces.find((p) => p.id === rc.p) || ownedProvinces[0];
    if (prov && usedProvinces.has(prov.id)) continue;
    addReal(rc);
  }

  const remainingProvs = ownedProvinces.filter((p) => !usedProvinces.has(p.id));
  let idx = 0;

  while (chosen.length < targetCount && ownedProvinces.length > 0 && idx < remainingProvs.length) {
    const prov = remainingProvs[idx];
    const cityName = pickFallbackCityName(nationCode, countryName, prov, usedNames, chosen.length);
    const offsetAngle = chosen.length * 1.7;
    const sameProvCount = chosen.filter((c) => c.provinceId === prov.id).length;
    const jitter = sameProvCount > 0 ? 4 * sameProvCount : 0;

    chosen.push({
      id: `city_${nationCode}_${chosen.length + 1}`,
      name: cityName,
      nationId: nationCode,
      originalNationId: nationCode,
      originalOwnerId: nationCode,
      isOccupied: false,
      isAnnexed: true,
      provinceId: prov.id,
      x: Number(((prov.x || 0) + Math.cos(offsetAngle) * jitter).toFixed(1)),
      y: Number(((prov.y || 0) + Math.sin(offsetAngle) * jitter).toFixed(1)),
      isCapital: chosen.length === 0,
      population: chosen.length === 0 ? 1200000 : 380000,
      isStartingCity: true,
      isConstructedCity: false,
      mobilized: true,
      mobilizationHoursRemaining: 0,
      morale: 72,
      buildings: {
        airbase: chosen.length === 0 ? 1 : 0,
        armyBase: chosen.length === 0 ? 1 : 0,
        navalBase: 0,
        armsIndustry: chosen.length === 0 ? 1 : 0,
        recruitingOffice: 1,
        bunkers: 0,
      },
    });
    idx += 1;
  }

  const leftoverReal = sortedReal.filter((rc) => !usedNames.has(cleanCityName(rc.n).toLowerCase()));
  let shareIdx = 0;
  while (chosen.length < targetCount && ownedProvinces.length > 0) {
    if (shareIdx < leftoverReal.length) {
      addReal(leftoverReal[shareIdx]);
      shareIdx += 1;
      continue;
    }
    const prov = ownedProvinces[chosen.length % ownedProvinces.length];
    const cityName = pickFallbackCityName(nationCode, countryName, prov, usedNames, chosen.length);
    const sameProvCount = chosen.filter((c) => c.provinceId === prov.id).length;
    const jitter = 4 * (sameProvCount + 1);
    const offsetAngle = chosen.length * 1.7;
    chosen.push({
      id: `city_${nationCode}_${chosen.length + 1}`,
      name: cityName,
      nationId: nationCode,
      originalNationId: nationCode,
      originalOwnerId: nationCode,
      isOccupied: false,
      isAnnexed: true,
      provinceId: prov.id,
      x: Number(((prov.x || 0) + Math.cos(offsetAngle) * jitter).toFixed(1)),
      y: Number(((prov.y || 0) + Math.sin(offsetAngle) * jitter).toFixed(1)),
      isCapital: chosen.length === 0,
      population: 350000,
      isStartingCity: true,
      isConstructedCity: false,
      mobilized: true,
      mobilizationHoursRemaining: 0,
      morale: 72,
      buildings: { airbase: 0, armyBase: 0, navalBase: 0, armsIndustry: 0, recruitingOffice: 1, bunkers: 0 },
    });
  }

  return chosen;
}

export function createInitialGeopolitics(mapData, options = {}) {
  const rawCountries = mapData.countries?.countries || mapData.countries || [];
  const rawProvinces = mapData.provinces?.provinces || mapData.provinces || [];
  const rawCities = mapData.cities?.cities || mapData.cities || [];

  const countryByCode = new Map();
  for (const c of rawCountries) {
    countryByCode.set(c.c, c);
  }

  const provincesByCountry = new Map();
  const provinces = {};
  for (const p of rawProvinces) {
    const provObj = {
      id: p.id,
      name: p.n,
      ownerId: p.c,
      originalOwnerId: p.c,
      countryName: p.cn,
      terrain: p.t || 'plains',
      x: p.x,
      y: p.y,
      area: p.a || 100,
      nearestCities: p.nc || [],
      morale: 75,
      hasHighway: false,
      insurgencyRisk: 0,
      bunkerLevel: 0,
      capturedDay: null,
    };
    provinces[p.id] = provObj;
    if (!provincesByCountry.has(p.c)) provincesByCountry.set(p.c, []);
    provincesByCountry.get(p.c).push(provObj);
  }

  const realCitiesByCountry = new Map();
  for (const rc of rawCities) {
    const prov = provinces[rc.p];
    const code = prov ? prov.ownerId : null;
    if (!code) continue;
    if (!realCitiesByCountry.has(code)) realCitiesByCountry.set(code, []);
    realCitiesByCountry.get(code).push(rc);
  }

  const nations = {};
  const cities = {};

  for (const c of rawCountries) {
    const code = c.c;
    const ownedProvs = provincesByCountry.get(code) || [];
    const realCities = realCitiesByCountry.get(code) || [];
    const totalPop = realCities.reduce((sum, rc) => sum + (rc.pop || 0), 0);
    const powerCityTier = getPowerCityTier(code);
    const isSuperpower = powerCityTier === 'superpower';
    const isSupportivePower = powerCityTier === 'supportive';
    const targetCityCount = getStartingCityQuota(code);
    const baseline = getMilitaryBaseline(code, c, ownedProvs.length, totalPop);
    const chokepoint = CHOKEPOINT_NATIONS[code] || null;

    const nationCities = buildStartingCitiesForNation(code, c.n, ownedProvs, realCities, targetCityCount);
    for (const city of nationCities) {
      if (chokepoint) {
        city.morale = Math.max(45, city.morale + chokepoint.moraleManagementPenalty);
      }
      cities[city.id] = city;
    }

    nations[code] = {
      id: code,
      name: c.n,
      color: c.col || '#6688aa',
      isPlayer: options.playerNationId === code,
      isSuperpower,
      isSupportivePower,
      powerCityTier,
      startingCityQuota: targetCityCount,
      baseline2026: baseline,
      powerIndex: computePowerIndex(baseline),
      gdpBillions: Math.round(baseline.gdpBillions || 0),
      population: totalPop || nationCities.reduce((s, x) => s + (x.population || 0), 0),
      chokepoint,
      coalitionId: null,
      formerCoalitionNeighbors: [], // tracks allies who left coalition for border defense bonus
      startingTransportUnlocked: true,
      morale: chokepoint ? Math.max(50, 75 + chokepoint.moraleManagementPenalty) : 75,
      tension: 35,
      sanctionsAgainst: [],
      sanctionedBy: [],
      victoryPoints: nationCities.length * 10 + ownedProvs.length,
    };
  }

  // Diplomatic relations
  const relations = {};

  // Build pre-formed coalitions (only keeping valid nation codes present in data/countries.json)
  const coalitions = {};
  for (const def of PREFORMED_COALITIONS) {
    const validMembers = def.members.filter((m) => Boolean(nations[m]));
    if (validMembers.length === 0) continue;
    const leaderId = validMembers.includes(def.leaderId) ? def.leaderId : validMembers[0];

    coalitions[def.id] = {
      id: def.id,
      name: def.name,
      shortName: def.shortName,
      leaderId,
      ideology: def.ideology,
      members: [...validMembers],
      reserve: {
        money: 25000,
        manpower: 10000,
        supplies: 8000,
        components: 5000,
        fuel: 6000,
        electronics: 3500,
        rareMaterials: 2500,
      },
      memberContributions: Object.fromEntries(
        validMembers.map((m) => [
          m,
          { money: 0, manpower: 0, supplies: 0, components: 0, fuel: 0, electronics: 0, rareMaterials: 0 },
        ])
      ),
      pendingApplications: {}, // applicantId -> { applicantId, appliedDay, leaderApproved, votes: { [memberId]: boolean }, status }
      formerMembers: [],
      createdDay: 1,
    };

    for (const m of validMembers) {
      nations[m].coalitionId = def.id;
    }
    for (let i = 0; i < validMembers.length; i++) {
      for (let j = i + 1; j < validMembers.length; j++) {
        setRelation(relations, validMembers[i], validMembers[j], 'coalition');
      }
    }
  }

  // Activate starting wars (Russia-Ukraine, US-Iran)
  const activeWars = [];
  for (const war of STARTING_ACTIVE_WARS) {
    if (nations[war.aggressor] && nations[war.defender]) {
      setRelation(relations, war.aggressor, war.defender, 'war');
      nations[war.aggressor].tension = Math.min(100, nations[war.aggressor].tension + 25);
      nations[war.defender].tension = Math.min(100, nations[war.defender].tension + 30);
      activeWars.push({ ...war, active: true });
    }
  }

  // Initialize 5 escalation trigger states
  const escalations = {};
  for (const trig of ESCALATION_TRIGGERS) {
    escalations[trig.id] = {
      ...trig,
      triggered: false,
      triggeredDay: null,
      triggeredHour: null,
    };
  }

  return {
    nations,
    provinces,
    cities,
    coalitions,
    relations,
    activeWars,
    escalations,
    globalTension: 45,
  };
}

/**
 * Evaluate the 5 escalation triggers.
 * Supports automatic evaluation based on day & tension, or explicit triggerId force-fire for scenarios/tests.
 */
export const ESCALATION_COOLDOWN_HOURS = 72; // minimum in-game hours between automatic escalations
export const ESCALATION_GLOBAL_TENSION_CAP = 60; // global tension feedback can never by itself cascade triggers

export function evaluateEscalations(state, clock, options = {}) {
  const day = clock.getDay();
  const hour = clock.getHour();
  const totalHour = Math.floor(clock.elapsedGameHours);
  const fired = [];

  for (const trig of Object.values(state.escalations)) {
    if (trig.triggered) continue;
    if (!state.nations[trig.aggressor]) continue;

    const forceThis = options.forceTriggerId === trig.id;
    // Automatic triggers key off the aggressor's own tension (dampened global feedback), not cascade feedback
    const aggressorTension = state.nations[trig.aggressor].tension || 0;
    const dampedGlobal = Math.min(state.globalTension || 0, ESCALATION_GLOBAL_TENSION_CAP) * 0.5;
    const effectiveTension = Math.max(aggressorTension, dampedGlobal);
    const meetsCondition = day >= trig.minDay && effectiveTension >= trig.tensionThreshold;
    const lastHour = state.lastEscalationHour;
    const coolingDown = Number.isFinite(lastHour) && totalHour - lastHour < ESCALATION_COOLDOWN_HOURS;

    if (!forceThis && (!meetsCondition || coolingDown)) continue;
    if (!forceThis && fired.length > 0) continue; // at most one automatic escalation per evaluation

    trig.triggered = true;
    trig.triggeredDay = day;
    trig.triggeredHour = hour;
    state.lastEscalationHour = totalHour;

    const affectedTargets = [];
    const allTargets = [...new Set([...(trig.targets || []), ...(trig.secondaryTargets || [])])];
    for (const targetId of allTargets) {
      if (!state.nations[targetId]) continue;
      setRelation(state.relations, trig.aggressor, targetId, 'war');
      state.activeWars.push({
        id: `war_${trig.id}_${targetId}`,
        aggressor: trig.aggressor,
        defender: targetId,
        name: `${state.nations[trig.aggressor].name}–${state.nations[targetId].name} War`,
        startedDay: day,
        active: true,
        escalationId: trig.id,
      });
      state.nations[targetId].morale = Math.max(15, state.nations[targetId].morale + (trig.moraleShockTarget || -8));
      state.nations[targetId].tension = Math.min(100, state.nations[targetId].tension + trig.threatSpike);
      affectedTargets.push(targetId);
    }

    state.nations[trig.aggressor].tension = Math.min(100, state.nations[trig.aggressor].tension + trig.threatSpike);
    for (const secId of trig.secondaryTension || []) {
      if (state.nations[secId]) {
        state.nations[secId].tension = Math.min(100, state.nations[secId].tension + Math.round(trig.threatSpike * 0.6));
      }
    }
    state.globalTension = Math.min(100, (state.globalTension || 45) + 3);

    fired.push({
      id: trig.id,
      name: trig.name,
      aggressor: trig.aggressor,
      targets: affectedTargets,
      day,
      hour,
      headline: trig.headline,
      summary: trig.summary,
    });
  }

  return fired;
}

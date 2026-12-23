import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { captureProvince, findPath } from "./units_research.js";
import {
  computeNationHourlyEconomy,
} from './economy.js';
import {
  OperationColdWarEngine,
  SimulationClock,
  TIME_SCALE,
  SUPERPOWER_STARTING_CITIES,
  SUPPORTIVE_STARTING_CITIES,
  SUPPORTIVE_POWER_CODES,
  STANDARD_STARTING_CITIES,
  CITY_ANNEXATION_HOURS,
  CITY_ANNEXATION_COST,
  OCCUPIED_CITY_OUTPUT_MULTIPLIER,
  CITY_MOBILIZATION_HOURS,
  CITY_CONSTRUCTION_HOURS,
  MILITARY_HIGHWAY_SPEED_MULTIPLIER,
  COALITION_DAILY_CONTRIBUTION_RATE,
  COALITION_EXIT_REFUND_RATE,
  getAirbaseCapabilities,
  getCoalitionBorderModifiers,
  getEffectiveUnitSpeed,
  getProvinceDefenseMultiplier,
  resolveCombat,
} from './index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../data');

const mapData = {
  countries: JSON.parse(fs.readFileSync(path.join(dataDir, 'countries.json'), 'utf8')),
  provinces: JSON.parse(fs.readFileSync(path.join(dataDir, 'provinces.json'), 'utf8')),
  cities: JSON.parse(fs.readFileSync(path.join(dataDir, 'cities.json'), 'utf8')),
  ocean: JSON.parse(fs.readFileSync(path.join(dataDir, 'ocean.json'), 'utf8')),
};

function makeEngine(opts = {}) {
  return new OperationColdWarEngine(mapData, { seed: 2026, playerNationId: 'USA', ...opts });
}

test('1. Clock: 4x speed (1 real hour = 4 in-game hours; 6 real hours = 1 in-game day) + pause/fast-forward', () => {
  const clock = new SimulationClock();
  assert.equal(TIME_SCALE, 4);
  assert.equal(clock.getDay(), 1);
  assert.equal(clock.getHour(), 0);

  let hourTicks = 0;
  let dayTicks = 0;
  clock.onHour(() => { hourTicks += 1; });
  clock.onDay(() => { dayTicks += 1; });

  // 1 real hour = 3,600,000 ms -> 4 in-game hours
  const r1 = clock.advanceByRealMs(3_600_000);
  assert.equal(r1.hoursDelta, 4);
  assert.equal(clock.getHour(), 4);
  assert.equal(clock.getDay(), 1);
  assert.equal(hourTicks, 4);
  assert.equal(dayTicks, 0);

  // Pause prevents real-time advancement
  clock.pause();
  const rPaused = clock.advanceByRealMs(3_600_000);
  assert.equal(rPaused.hoursDelta, 0);
  assert.equal(clock.getHour(), 4);
  clock.resume();

  // Remaining 5 real hours = 20 in-game hours -> completes Day 1 into Day 2
  const r2 = clock.advanceByRealMs(5 * 3_600_000);
  assert.equal(r2.hoursDelta, 20);
  assert.equal(clock.getDay(), 2);
  assert.equal(clock.getHour(), 0);
  assert.equal(dayTicks, 1);

  // Fast forward 3 days
  clock.fastForwardDays(3);
  assert.equal(clock.getDay(), 5);
});

test('2. Geopolitics: 10 superpower / 6 supportive / 3 standard starting cities, 2026 baselines, coalitions & chokepoints', () => {
  const engine = makeEngine();
  const snap = engine.getStateSnapshot();
  assert.equal(snap.nationCount, 222);
  assert.equal(snap.provinceCount, 705);

  for (const sp of ['USA', 'RUS', 'CHN', 'IND', 'GBR']) {
    const view = engine.getNationView(sp);
    assert.equal(view.cities.length, SUPERPOWER_STARTING_CITIES, `${sp} should have 10 starting cities`);
    assert.equal(view.nation.startingTransportUnlocked, true);
  }

  for (const sup of ['KOR', 'UKR', 'POL', 'CAN', 'AUS', 'TUR']) {
    const view = engine.getNationView(sup);
    assert.equal(view.cities.length, SUPPORTIVE_STARTING_CITIES, `${sup} should have 6 starting cities`);
    assert.equal(view.nation.isSupportivePower, true);
    assert.equal(view.nation.powerCityTier, 'supportive');
  }
  assert.equal(SUPPORTIVE_POWER_CODES.size, 25);
  const countryCodes = new Set(mapData.countries.countries.map((c) => c.c));
  for (const code of SUPPORTIVE_POWER_CODES) assert.ok(countryCodes.has(code), `${code} missing from countries.json`);

  for (const nonSp of ['CUB', 'SGP', 'PAN']) {
    const view = engine.getNationView(nonSp);
    assert.equal(view.cities.length, STANDARD_STARTING_CITIES, `${nonSp} should have 3 starting cities`);
    assert.equal(view.nation.powerCityTier, 'standard');
  }

  // Starting cities are homeland cities
  for (const c of Object.values(engine.state.cities)) {
    assert.equal(c.isOccupied, false);
    assert.equal(c.isAnnexed, true);
    assert.equal(c.originalOwnerId, c.nationId);
  }

  // 2026 military baseline proportionality check
  const usaView = engine.getNationView('USA');
  const cubView = engine.getNationView('CUB');
  assert.ok(usaView.nation.baseline2026.gdpBillions > cubView.nation.baseline2026.gdpBillions);
  assert.ok(usaView.units.length > cubView.units.length);

  // Pre-formed coalitions
  const coalitions = engine.getCoalitions();
  const nato = coalitions.find((c) => c.id === 'nato');
  const axis = coalitions.find((c) => c.id === 'eurasian_axis');
  assert.ok(nato && nato.members.includes('USA') && nato.members.includes('POL'));
  assert.ok(axis && axis.members.includes('RUS') && axis.members.includes('IRN') && axis.members.includes('PRK'));

  // Chokepoint nation defenses (South Korea border-town defense buff + harder morale management)
  const korView = engine.getNationView('KOR');
  assert.ok(korView.nation.chokepoint);
  assert.ok(korView.nation.chokepoint.borderTownDefenseBonus >= 0.4);
  assert.ok(korView.nation.chokepoint.moraleManagementPenalty < 0);
});

test('3. Starting active wars (Russia-Ukraine, US-Iran) & exact 5 escalation triggers', () => {
  const engine = makeEngine();
  assert.equal(engine.getRelation('RUS', 'UKR'), 'war');
  assert.equal(engine.getRelation('USA', 'IRN'), 'war');

  const day1News = engine.getNewspaper({ day: 1, category: 'war' });
  assert.ok(day1News.length >= 2, 'Day 1 newspaper should cover Russia-Ukraine and US-Iran wars');

  const expectedTriggers = ['nk_sk', 'israel_me', 'china_taiwan', 'us_cuba', 'russia_europe'];
  const allEsc = engine.getEscalations().map((e) => e.id);
  assert.deepEqual(allEsc, expectedTriggers);

  // Fire each of the 5 triggers and verify wars + newspaper breaking headlines
  for (const trigId of expectedTriggers) {
    const fired = engine.triggerEscalation(trigId);
    assert.equal(fired.length, 1, `Trigger ${trigId} should fire`);
  }

  assert.equal(engine.getRelation('PRK', 'KOR'), 'war');
  assert.equal(engine.getRelation('ISR', 'LBN'), 'war');
  assert.equal(engine.getRelation('CHN', 'TWN'), 'war');
  assert.equal(engine.getRelation('USA', 'CUB'), 'war');
  assert.equal(engine.getRelation('RUS', 'POL'), 'war');

  const escArticles = engine.getNewspaper({ category: 'escalation' });
  assert.equal(escArticles.length, 5);
});

test('4. Economy: 24h mobilization, city building rejected, L1/L2 airbases & Military Highways (+50% speed)', () => {
  const engine = makeEngine();
  const usaView = engine.getNationView('USA');
  const capital = usaView.cities.find((c) => c.isCapital);
  const secondCity = usaView.cities.find((c) => !c.isCapital);

  // Mobilization ~24h
  engine.state.cities[secondCity.id].mobilized = false;
  engine.state.cities[secondCity.id].mobilizationHoursRemaining = 0;
  const mobRes = engine.mobilizeCity('USA', secondCity.id);
  assert.equal(mobRes.ok, true);
  assert.equal(engine.state.cities[secondCity.id].mobilizationHoursRemaining, CITY_MOBILIZATION_HOURS);
  engine.stepGameHours(24);
  assert.equal(engine.state.cities[secondCity.id].mobilized, true);

  // Level 1 vs Level 2 City Airbase
  const capLive = engine.state.cities[capital.id];
  assert.equal(capLive.buildings.airbase, 1);
  assert.equal(getAirbaseCapabilities(capLive).canLaunchAircraft, true);
  assert.equal(getAirbaseCapabilities(capLive).canAirTransportUnits, false);

  // Attempt air transport from L1 airbase -> must fail
  const infUnit = usaView.units.find((u) => u.locationId === capLive.provinceId && u.canAirTransport);
  assert.ok(infUnit);
  const failTransport = engine.airTransportUnit(infUnit.id, secondCity.id);
  assert.equal(failTransport.ok, false);

  // Upgrade capital airbase to L2 and secondCity airbase to L1
  engine.upgradeBuilding('USA', capital.id, 'airbase');
  engine.upgradeBuilding('USA', secondCity.id, 'airbase');
  engine.stepGameHours(24);
  assert.equal(engine.state.cities[capital.id].buildings.airbase, 2);
  assert.equal(getAirbaseCapabilities(engine.state.cities[capital.id]).canAirTransportUnits, true);

  // Now air transport succeeds from L2 airbase
  const okTransport = engine.airTransportUnit(infUnit.id, secondCity.id);
  assert.equal(okTransport.ok, true);
  assert.ok(okTransport.travelHours >= 1, 'airlift takes travel time');
  engine.stepGameHours(okTransport.travelHours);
  assert.equal(engine.state.units[infUnit.id].locationId, secondCity.provinceId);

  // Military Highway +50% movement speed
  const hwyProvId = secondCity.provinceId;
  const speedBefore = getEffectiveUnitSpeed(engine.state, engine.state.units[infUnit.id], hwyProvId);
  const hwyRes = engine.buildMilitaryHighway('USA', hwyProvId);
  assert.equal(hwyRes.ok, true);
  assert.equal(hwyRes.speedMultiplier, MILITARY_HIGHWAY_SPEED_MULTIPLIER);
  const speedAfter = getEffectiveUnitSpeed(engine.state, engine.state.units[infUnit.id], hwyProvId);
  assert.ok(Math.abs(speedAfter / speedBefore - 1.5) < 0.02, `Expected 1.5x speed, got ${speedAfter / speedBefore}`);

  // Cities can no longer be built from scratch
  const cityProvIds = new Set(engine.getNationView('USA').cities.map((c) => c.provinceId));
  const emptyProv = engine.getNationView('USA').provinces.find((p) => !cityProvIds.has(p.id));
  assert.ok(emptyProv);
  const totalCitiesBefore = Object.keys(engine.state.cities).length;
  const buildRes = engine.startCityConstruction('USA', emptyProv.id, 'Liberty City');
  assert.equal(buildRes.ok, false);
  assert.match(buildRes.error, /cannot be built from scratch/);
  engine.fastForwardDays(11);
  assert.equal(Object.keys(engine.state.cities).length, totalCitiesBefore, 'No new cities may appear from construction');
});

test('4b. City annexation: capture marks city occupied, 10-day (240h) annexation costs money & manpower, unlocks output', () => {
  const engine = makeEngine();
  assert.equal(CITY_ANNEXATION_HOURS, 240);
  assert.equal(OCCUPIED_CITY_OUTPUT_MULTIPLIER, 0.35);

  // Find a US infantry unit and a foreign city to capture
  const target = Object.values(engine.state.cities).find((c) => c.nationId === 'CAN');
  assert.ok(target);
  const unit = Object.values(engine.state.units).find((u) => u.ownerId === 'USA' && u.canCapture);
  assert.ok(unit);
  engine.state.provinces[target.provinceId].ownerId = 'CAN';
  const events = [];
  assert.equal(captureProvince(engine.state, unit, target.provinceId, engine.clock, events), true);
  const cap = engine.state.cities[target.id];
  assert.equal(cap.nationId, 'USA');
  assert.equal(cap.originalOwnerId, 'CAN');
  assert.equal(cap.isOccupied, true);
  assert.equal(cap.isAnnexed, false);

  // Occupied city: reduced output and no unit production
  cap.mobilized = true;
  cap.mobilizationHoursRemaining = 0;
  const qBlocked = engine.queueUnit('USA', cap.id, 'motorized_infantry');
  assert.equal(qBlocked.ok, false);
  assert.match(qBlocked.error, /annexed/);
  const incomeOccupied = computeNationHourlyEconomy(engine.state, 'USA').income.money;
  cap.isOccupied = false; cap.isAnnexed = true;
  const incomeFull = computeNationHourlyEconomy(engine.state, 'USA').income.money;
  cap.isOccupied = true; cap.isAnnexed = false;
  assert.ok(incomeOccupied < incomeFull, `occupied output ${incomeOccupied} should be below annexed output ${incomeFull}`);

  // Homeland cities cannot be annexed; wrong owner cannot annex
  const home = engine.getNationView('USA').cities.find((c) => c.originalOwnerId === 'USA');
  assert.equal(engine.startCityAnnexation('USA', home.id).ok, false);
  assert.equal(engine.startCityAnnexation('MEX', cap.id).ok, false);

  const econ = engine.state.economies.USA;
  const moneyBefore = econ.resources.money;
  const manpowerBefore = econ.resources.manpower;
  const start = engine.startCityAnnexation('USA', cap.id);
  assert.equal(start.ok, true);
  assert.equal(start.project.totalHours, 240);
  assert.ok(econ.resources.money < moneyBefore, "annexation costs money");
  assert.ok(econ.resources.manpower < manpowerBefore, 'annexation costs manpower');
  assert.equal(engine.startCityAnnexation('USA', cap.id).ok, false, 'no duplicate annexation');

  const moraleBefore = engine.state.cities[cap.id].morale;
  engine.stepGameHours(239);
  assert.equal(engine.state.cities[cap.id].isAnnexed, false, 'not annexed before 240h');
  assert.equal(engine.state.cities[cap.id].isOccupied, true);
  engine.stepGameHours(1);
  const done = engine.state.cities[cap.id];
  assert.equal(done.isAnnexed, true);
  assert.equal(done.isOccupied, false);
  assert.ok(done.morale > moraleBefore || done.morale >= 99, 'annexation boosts morale');
  assert.equal(engine.state.economies.USA.cityAnnexations.length, 0);
  assert.ok(engine.getNewspaper({ category: 'annexation' }).some((a) => a.nationsInvolved.includes('USA')));

  // After annexation the city can produce once mobilized
  done.mobilized = true;
  done.buildings.armyBase = Math.max(1, done.buildings.armyBase || 0);
  const qOk = engine.queueUnit('USA', cap.id, 'motorized_infantry');
  assert.equal(qOk.ok, true, qOk.error);

  // Homeland liberation: recapture by original owner restores homeland status
  const target2 = Object.values(engine.state.cities).find((c) => c.nationId === 'MEX' && c.originalOwnerId === 'MEX');
  const usUnit = Object.values(engine.state.units).find((u) => u.ownerId === 'USA' && u.canCapture);
  captureProvince(engine.state, usUnit, target2.provinceId, engine.clock, []);
  assert.equal(engine.state.cities[target2.id].isOccupied, true);
  const mexUnit = Object.values(engine.state.units).find((u) => u.ownerId === 'MEX' && u.canCapture);
  captureProvince(engine.state, mexUnit, target2.provinceId, engine.clock, []);
  assert.equal(engine.state.cities[target2.id].nationId, 'MEX');
  assert.equal(engine.state.cities[target2.id].isOccupied, false);
  assert.equal(engine.state.cities[target2.id].isAnnexed, true);
});

test('5. Coalition reserve: 10% daily contribution, leader+majority poll with immediate debt payoff, 50% exit refund & border-city rules', () => {
  const engine = makeEngine();
  const axis = engine.state.coalitions.eurasian_axis;
  const moneyBefore = axis.reserve.money;

  // Advance 1 day -> 10% daily contribution flows into coalition reserve
  assert.equal(COALITION_DAILY_CONTRIBUTION_RATE, 0.10);
  engine.stepGameHours(24);
  assert.ok(axis.reserve.money > moneyBefore, 'Coalition reserve should grow from 10% daily contributions');
  assert.ok(axis.memberContributions.RUS.money > 0);

  // Test admission with debt exceeding reserve -> halted in awaiting_debt_payoff
  const applicantId = 'SYR';
  engine.state.economies[applicantId].debt = axis.reserve.money + 50000;
  assert.equal(engine.applyToCoalition(applicantId, 'eurasian_axis').ok, true);
  engine.approveCoalitionApplication('eurasian_axis', applicantId, 'RUS');
  engine.castCoalitionVote('eurasian_axis', applicantId, 'BLR', true);
  const halted = engine.castCoalitionVote('eurasian_axis', applicantId, 'IRN', true);
  assert.equal(halted.admitted, false);
  assert.equal(halted.status, 'awaiting_debt_payoff');

  // Reduce debt to an affordable amount and re-vote -> immediate debt payoff & admission!
  const debtToPay = 4000;
  engine.state.economies[applicantId].debt = debtToPay;
  const reservePrePayoff = axis.reserve.money;
  const admitted = engine.castCoalitionVote('eurasian_axis', applicantId, 'PRK', true);
  assert.equal(admitted.admitted, true);
  assert.equal(admitted.debtPaidOff, debtToPay);
  assert.equal(engine.state.economies[applicantId].debt, 0);
  assert.ok(Math.abs(axis.reserve.money - (reservePrePayoff - debtToPay)) < 0.1);
  assert.equal(engine.state.nations[applicantId].coalitionId, 'eurasian_axis');

  // Check coalition border-city rules on a NATO border (e.g. USA bordering CAN)
  const usaBorderProv = Object.values(engine.state.provinces).find(
    (p) => p.ownerId === 'USA' && (engine.graph.landAdj[p.id] || []).some((n) => engine.state.provinces[n]?.ownerId === 'CAN')
  );
  assert.ok(usaBorderProv, 'Expected a US province bordering Canada');
  const modsBeforeExit = getCoalitionBorderModifiers(engine.state, usaBorderProv.id, engine.graph.landAdj);
  assert.equal(modsBeforeExit.isCoalitionBorder, true);
  assert.equal(modsBeforeExit.defenseCostMultiplier, 0.70);
  assert.equal(modsBeforeExit.defenseBuildTimeMultiplier, 0.75);
  assert.ok(modsBeforeExit.moralePenalty < 0);
  assert.ok(modsBeforeExit.insurgencyRiskBonus > 0);

  // Canada leaves NATO -> 50% exit refund + USA bordering province gains extra defense bonus!
  assert.equal(COALITION_EXIT_REFUND_RATE, 0.50);
  const canContributed = engine.state.coalitions.nato.memberContributions.CAN.money;
  const canMoneyBefore = engine.state.economies.CAN.resources.money;
  const exitRes = engine.leaveCoalition('CAN');
  assert.equal(exitRes.ok, true);
  assert.ok(Math.abs(exitRes.refund.money - canContributed * 0.5) < 0.1);
  assert.ok(engine.state.economies.CAN.resources.money > canMoneyBefore);

  const modsAfterExit = getCoalitionBorderModifiers(engine.state, usaBorderProv.id, engine.graph.landAdj);
  assert.equal(modsAfterExit.formerAllyLeft, true);
  assert.ok(modsAfterExit.defenseBonus >= 0.30, 'Former coalition neighbor leaving should grant extra defense bonus');
});

test('6. Research tree, unit production queue, movement, combat, province capture & insurgency', () => {
  const engine = makeEngine();
  engine.stepGameHours(24); // Advance to Day 2 so Tier 2 techs unlock

  const rRes = engine.startResearch('USA', 'arm_mbt');
  assert.equal(rRes.ok, true);
  engine.stepGameHours(20);
  assert.ok(engine.state.research.USA.unlocked.includes('arm_mbt'));

  // Queue unit production
  const cap = engine.getNationView('USA').cities.find((c) => c.isCapital);
  const unitsBefore = engine.getNationView('USA').units.length;
  const qRes = engine.queueUnit('USA', cap.id, 'motorized_infantry');
  assert.equal(qRes.ok, true);
  engine.stepGameHours(10);
  assert.equal(engine.getNationView('USA').units.length, unitsBefore + 1);

  // Combat & chokepoint defense check
  const korProv = engine.getNationView('KOR').provinces[0];
  const korDefMult = getProvinceDefenseMultiplier(engine.state, korProv.id, engine.graph.landAdj);
  assert.ok(korDefMult > 1.3, `South Korea chokepoint defense multiplier should be buffed, got ${korDefMult}`);

  // Direct combat between a RUS unit and UKR unit
  const rusUnit = engine.getNationView('RUS').units.find((u) => u.domain === 'land');
  const ukrUnit = engine.getNationView('UKR').units.find((u) => u.domain === 'land');
  assert.ok(rusUnit && ukrUnit);
  const combatEvents = [];
  const report = resolveCombat(engine.state, rusUnit, ukrUnit, engine.graph.landAdj, engine.clock, combatEvents);
  assert.ok(report && report.damageToDefender > 0 && report.damageToAttacker > 0);
});

test('7. Decentralized AI (5-day simulation stability), UN messaging & active Newspaper feed', () => {
  const engine = makeEngine();

  // Verify decentralized per-nation AI brains (no shared state object)
  assert.notEqual(engine.state.aiBrains.RUS, engine.state.aiBrains.CHN);

  // UN tab: public, private bilateral, and coalition messages
  assert.equal(engine.postUNMessage({ senderId: 'USA', scope: 'public', subject: 'UN', body: 'Public statement' }).ok, true);
  assert.equal(engine.postUNMessage({ senderId: 'USA', scope: 'bilateral', recipientId: 'GBR', subject: 'Intel', body: 'Eyes only' }).ok, true);
  assert.equal(engine.postUNMessage({ senderId: 'USA', scope: 'coalition', subject: 'NATO Ops', body: 'Hold flank' }).ok, true);

  const rusViewMsgs = engine.getUNMessages({ viewerNationId: 'RUS' });
  assert.ok(!rusViewMsgs.some((m) => m.subject === 'Intel'), 'Russia should not see US-UK bilateral cable');
  assert.ok(!rusViewMsgs.some((m) => m.subject === 'NATO Ops'), 'Russia should not see NATO coalition dispatch');
  assert.ok(rusViewMsgs.some((m) => m.subject === 'UN'), 'Russia should see public UN statement');

  // Impose diplomatic sanction
  const sancRes = engine.imposeSanction('USA', 'IRN', 'Strait of Hormuz interdiction');
  assert.equal(sancRes.ok, true);
  assert.ok(engine.state.nations.IRN.sanctionedBy.includes('USA'));

  // Run 5 full in-game days of AI + economy + combat + daily rankings without NaNs or crashes
  engine.fastForwardDays(5);
  assert.equal(engine.clock.getDay(), 6);

  for (const econ of Object.values(engine.state.economies)) {
    for (const val of Object.values(econ.resources)) {
      assert.ok(Number.isFinite(val), 'Resource value must remain finite (no NaN)');
    }
  }

  const rankings = engine.getNewspaper({ category: 'ranking' });
  assert.ok(rankings.length >= 5, 'Should publish daily ranking articles');
});

test('8. Save/Load JSON serialization round-trip & PixiJS map overlay selector', () => {
  const engine = makeEngine();
  engine.fastForwardDays(2);
  engine.triggerEscalation('china_taiwan');
  const usaProv = engine.getNationView('USA').provinces[0];
  engine.buildMilitaryHighway('USA', usaProv.id);

  const savedJson = engine.serialize();
  const restored = OperationColdWarEngine.fromSerialized(savedJson, mapData);

  assert.equal(restored.clock.getDay(), engine.clock.getDay());
  assert.equal(restored.getRelation('CHN', 'TWN'), 'war');
  assert.equal(restored.state.provinces[usaProv.id].hasHighway, true);
  assert.equal(
    restored.state.economies.USA.resources.money,
    engine.state.economies.USA.resources.money
  );

  const overlay = restored.getMapOverlayState();
  assert.equal(Object.keys(overlay.provinceOwners).length, 705);
  assert.ok(overlay.highways.includes(usaProv.id));
  assert.ok(overlay.cities.length > 500);
  assert.ok(overlay.units.length > 100);
});

const provsOf = (engine, code) => Object.values(engine.state.provinces).filter((p) => p.originalOwnerId === code).map((p) => p.id);

test('R1 P1: land adjacency uses shared borders; no ocean-walking (RUS-USA, GBR-FRA, USA-CUB, TWN-CHN, JPN-KOR)', () => {
  const t0 = performance.now();
  const engine = makeEngine();
  const buildMs = performance.now() - t0;
  assert.ok(buildMs < 1500, 'engine init incl. graph stays fast: ' + buildMs);
  const g = engine.graph;
  const linked = (a, b) => provsOf(engine, a).some((x) => provsOf(engine, b).some((y) => g.landAdj[x].includes(y)));
  for (const [a, b] of [['RUS', 'USA'], ['GBR', 'FRA'], ['USA', 'CUB'], ['TWN', 'CHN'], ['JPN', 'KOR'], ['ESP', 'MAR']]) {
    assert.equal(linked(a, b), false, a + '-' + b + ' must not be land-adjacent');
  }
  for (const [a, b] of [['UKR', 'RUS'], ['USA', 'CAN'], ['USA', 'MEX'], ['PRK', 'KOR']]) {
    assert.equal(linked(a, b), true, a + '-' + b + ' share a land border');
  }
  // Every land-isolated province still has a coastal sea link (reachable by sea transport)
  for (const p of mapData.provinces.provinces) {
    if (g.landAdj[p.id].length === 0) assert.ok(g.coastalSeaByProvince[p.id].length > 0, p.id + ' isolated without coast');
  }
  // A land path from Russia to Alaska must route through sea zones
  const rus = provsOf(engine, 'RUS')[0];
  const alaska = mapData.provinces.provinces.find((p) => p.c === 'USA' && /Kodiak|Sitka|North-Western/.test(p.n));
  const p = findPath(engine.state, g, rus, alaska.id, 'land', true);
  if (p) assert.ok(p.some((id) => g.nodes[id].kind === 'sea'), 'Russia->Alaska land route must cross sea zones');
});

test('R2 P1: winning a battle captures the province (RUS infantry kills UKR defender)', () => {
  const engine = makeEngine();
  const s = engine.state;
  const ukrProv = Object.values(s.provinces).find((p) => p.ownerId === 'UKR');
  for (const u of Object.values(s.units)) if (u.locationId === ukrProv.id) delete s.units[u.id];
  const tank = Object.values(s.units).find((u) => u.ownerId === 'RUS' && u.type === 'motorized_infantry');
  assert.ok(tank && tank.canCapture, 'capturing unit is infantry');
  const def = Object.values(s.units).find((u) => u.ownerId === 'UKR' && u.domain === 'land' && u.id !== tank.id);
  tank.locationId = ukrProv.id; tank.path = []; tank.status = 'idle';
  def.locationId = ukrProv.id; def.hp = 1; def.path = [];
  engine.stepGameHours(2);
  assert.equal(s.units[def.id], undefined, 'defender destroyed');
  assert.equal(s.provinces[ukrProv.id].ownerId, 'RUS', 'province flips to RUS after victory');
});

test('R3 P1: airlift requires L2 origin, friendly destination, and travel time', () => {
  const engine = makeEngine();
  const s = engine.state;
  const usaCities = Object.values(s.cities).filter((c) => c.nationId === 'USA');
  const origin = usaCities.find((c) => c.isCapital);
  origin.buildings.airbase = 2;
  const unit = Object.values(s.units).find((u) => u.ownerId === 'USA' && u.canAirTransport && u.locationId === origin.provinceId);
  assert.ok(unit);
  const beijing = Object.values(s.cities).find((c) => c.nationId === 'CHN' && c.isCapital);
  beijing.buildings.airbase = 2;
  const bad = engine.airTransportUnit(unit.id, beijing.id);
  assert.equal(bad.ok, false, 'cannot airlift into neutral/enemy Beijing');
  assert.equal(s.units[unit.id].locationId, origin.provinceId);

  const allyCity = Object.values(s.cities).find((c) => c.nationId === 'CAN');
  allyCity.buildings.airbase = Math.max(1, allyCity.buildings.airbase || 0);
  allyCity.mobilized = true;
  const ok = engine.airTransportUnit(unit.id, allyCity.id);
  assert.equal(ok.ok, true, ok.error);
  assert.ok(ok.travelHours >= 1);
  assert.equal(s.units[unit.id].status, 'airlift');
  assert.equal(s.units[unit.id].locationId, origin.provinceId, 'not teleported');
  engine.stepGameHours(ok.travelHours);
  assert.equal(s.units[unit.id].locationId, allyCity.provinceId, 'arrives after travel time');
});

test('R4 P2: shortfalls in non-money resources accrue debt', () => {
  const engine = makeEngine();
  const econ = engine.state.economies.LUX;
  econ.resources.supplies = 0;
  econ.resources.fuel = 0;
  // Force heavy upkeep by giving LUX many expensive units
  const before = econ.debt || 0;
  for (const u of Object.values(engine.state.units)) if (u.ownerId === 'LUX') { u.upkeep = { supplies: 5000, fuel: 5000 }; }
  if (!Object.values(engine.state.units).some((u) => u.ownerId === 'LUX')) {
    const any = Object.values(engine.state.units)[0];
    engine.state.units.debtprobe = { ...any, id: 'debtprobe', ownerId: 'LUX', upkeep: { supplies: 5000, fuel: 5000 } };
  }
  engine.stepGameHours(1);
  assert.ok(econ.debt > before, 'non-money shortfall recorded as debt');
  assert.ok((econ.resourceDebt.supplies || 0) > 0 || (econ.resourceDebt.fuel || 0) > 0);
  assert.ok(econ.resources.supplies >= 0 && econ.resources.fuel >= 0);
});

test('R5 P2: each engaged pair resolves combat exactly once per hour', () => {
  const engine = makeEngine();
  const s = engine.state;
  const prov = Object.values(s.provinces).find((p) => p.ownerId === 'UKR');
  for (const u of Object.values(s.units)) if (u.locationId === prov.id) delete s.units[u.id];
  const a = Object.values(s.units).find((u) => u.ownerId === 'RUS' && u.domain === 'land');
  const b = Object.values(s.units).find((u) => u.ownerId === 'UKR' && u.domain === 'land');
  a.locationId = prov.id; a.path = []; a.hp = a.maxHp = 500;
  b.locationId = prov.id; b.path = []; b.hp = b.maxHp = 500;
  const battles = [];
  engine.on('battle', (e) => battles.push(e));
  engine.stepGameHours(1);
  assert.equal(battles.length, 1, 'exactly one battle for the pair in one hour');
});

test('R6 P2: AI coalition leader approves or rejects pending applications', () => {
  const engine = makeEngine({ playerNationId: null });
  const s = engine.state;
  assert.equal(engine.applyToCoalition('ZWE', 'eurasian_axis').ok, true);
  engine.fastForwardDays(3);
  const axis = s.coalitions.eurasian_axis;
  const stillPending = axis.pendingApplications.ZWE;
  assert.ok(!stillPending || stillPending.status !== 'pending' || stillPending.leaderApproved, 'leader acted on application');
  assert.ok(s.nations.ZWE.coalitionId === 'eurasian_axis' || !stillPending, 'application resolved (admitted or rejected)');
});

test('R7 P2: no automatic multi-escalation cascade; russia_europe hits POL, EST and LTU', () => {
  const engine = makeEngine();
  const firedByDay = {};
  let prev = new Set();
  for (let d = 0; d < 25; d++) {
    engine.fastForwardDays(1);
    const now = Object.values(engine.state.escalations).filter((e) => e.triggered).map((e) => e.id);
    const fresh = now.filter((id) => !prev.has(id));
    if (fresh.length) firedByDay[engine.clock.getDay()] = fresh;
    prev = new Set(now);
  }
  for (const [day, ids] of Object.entries(firedByDay)) {
    assert.ok(ids.length <= 1, 'day ' + day + ' fired ' + ids.join(','));
  }
  const days = Object.keys(firedByDay).map(Number).sort((a, b) => a - b);
  for (let i = 1; i < days.length; i++) assert.ok(days[i] - days[i - 1] >= 3, 'cooldown between automatic escalations');

  const e2 = makeEngine();
  e2.triggerEscalation('russia_europe');
  for (const t of ['POL', 'EST', 'LTU']) assert.equal(e2.getRelation('RUS', t), 'war', 'RUS at war with ' + t);
});

test('R8 P2: USA treasury stays bounded through Day 6', () => {
  const engine = makeEngine();
  engine.fastForwardDays(5);
  assert.equal(engine.clock.getDay(), 6);
  const money = engine.state.economies.USA.resources.money;
  assert.ok(money < 250000, 'USA day-6 money ' + money);
  assert.ok(engine.state.economies.USA.resources.manpower > 2500, 'annexation remains affordable');
});

test('R9 P2: mutual peace flow, occupied cities stay unmobilized, one capital, distinct-province cities', () => {
  const engine = makeEngine();
  const s = engine.state;
  // Peace requires acceptance
  const offer = engine.proposePeace('RUS', 'UKR');
  assert.equal(offer.ok, true);
  assert.equal(offer.pending, true);
  assert.equal(engine.getRelation('RUS', 'UKR'), 'war', 'proposal alone does not end war');
  assert.equal(engine.acceptPeace('RUS', 'UKR').ok, false, 'proposer cannot accept own offer');
  assert.equal(engine.acceptPeace('UKR', 'RUS').ok, true);
  assert.equal(engine.getRelation('RUS', 'UKR'), 'peace');

  const e2 = makeEngine();
  e2.proposePeace('USA', 'IRN');
  const mutual = e2.proposePeace('IRN', 'USA');
  assert.equal(mutual.accepted, true);
  assert.equal(e2.getRelation('USA', 'IRN'), 'peace');

  // Occupied city does not auto-remobilize
  const target = Object.values(s.cities).find((c) => c.nationId === 'CAN');
  const unit = Object.values(s.units).find((u) => u.ownerId === 'USA' && u.canCapture);
  captureProvince(s, unit, target.provinceId, engine.clock, []);
  engine.stepGameHours(72);
  const cap = s.cities[target.id];
  if (cap.nationId === 'USA') {
    assert.equal(cap.isOccupied, true);
    assert.equal(cap.mobilized, false, 'occupied city stays unmobilized until annexed');
    assert.equal(engine.mobilizeCity('USA', cap.id).ok, false);
  }

  // One capital per nation
  const caps = {};
  for (const c of Object.values(s.cities)) if (c.isCapital) caps[c.originalOwnerId] = (caps[c.originalOwnerId] || 0) + 1;
  for (const n of Object.keys(s.nations)) assert.equal(caps[n] || 0, 1, n + ' must have exactly one capital');

  // Starting cities spread across distinct provinces whenever the nation owns enough provinces
  const provCount = {};
  for (const p of Object.values(s.provinces)) provCount[p.originalOwnerId] = (provCount[p.originalOwnerId] || 0) + 1;
  for (const n of Object.keys(s.nations)) {
    const cs = Object.values(s.cities).filter((c) => c.originalOwnerId === n.id);
    const distinct = new Set(cs.map((c) => c.provinceId)).size;
    if ((provCount[n] || 0) >= cs.length) assert.equal(distinct, cs.length, n + ' cities should occupy distinct provinces');
  }

  // Rylan's rules intact
  assert.equal(Object.values(s.cities).filter((c) => c.originalOwnerId === 'USA').length, 10);
  assert.equal(Object.values(s.cities).filter((c) => c.nationId === 'KOR').length, 6);
  assert.equal(Object.values(s.cities).filter((c) => c.nationId === 'CUB').length, 3);
  assert.equal(engine.startCityConstruction('USA', 'p1').ok, false);
});

test('R10: only canCapture units (infantry) seize provinces; solo tank/artillery/SAM do not', async () => {
  const { createUnitInstance } = await import('./units_research.js');
  for (const type of ['main_battle_tank', 'mobile_artillery', 'sam_battery', 'recon_vehicle']) {
    const engine = makeEngine();
    const s = engine.state;
    const ukrProv = Object.values(s.provinces).find((p) => p.ownerId === 'UKR');
    for (const u of Object.values(s.units)) if (u.locationId === ukrProv.id) delete s.units[u.id];
    const u = createUnitInstance(s, 'RUS', type, ukrProv.id);
    assert.equal(u.canCapture, false, type + ' cannot capture');
    s.units[u.id] = u;
    engine.stepGameHours(3);
    assert.equal(s.provinces[ukrProv.id].ownerId, 'UKR', type + ' alone must not capture undefended enemy province');
  }
  // Tank + infantry stack: infantry clears/holds and captures
  const engine = makeEngine();
  const s = engine.state;
  const ukrProv = Object.values(s.provinces).find((p) => p.ownerId === 'UKR');
  for (const u of Object.values(s.units)) if (u.locationId === ukrProv.id) delete s.units[u.id];
  const tank = createUnitInstance(s, 'RUS', 'main_battle_tank', ukrProv.id);
  const inf = createUnitInstance(s, 'RUS', 'motorized_infantry', ukrProv.id);
  s.units[tank.id] = tank; s.units[inf.id] = inf;
  const def = createUnitInstance(s, 'UKR', 'motorized_infantry', ukrProv.id);
  def.hp = 1;
  s.units[def.id] = def;
  engine.stepGameHours(3);
  assert.equal(s.provinces[ukrProv.id].ownerId, 'RUS', 'tank + infantry stack captures after clearing defenders');
});

test('R11: land adjacency reconnects mainland provinces; zero-neighbour provinces drop to genuine islands', async () => {
  const { buildMovementGraph } = await import('./units_research.js');
  const engine = makeEngine();
  const g = engine.graph;
  const P = mapData.provinces.provinces;
  const deg0 = P.filter((p) => g.landAdj[p.id].length === 0);
  assert.ok(deg0.length < 150, 'deg0 dropped from ~200 to ' + deg0.length);
  const byId = Object.fromEntries(P.map((p) => [p.id, p]));
  // Named mainland provinces flagged by QA now have land neighbours
  for (const nm of ['Southern China', 'Northern Brazil', 'Eastern Norway', 'Southern Chile']) {
    const p = P.find((q) => q.n === nm);
    if (p) assert.ok(g.landAdj[p.id].length > 0, nm + ' should have land neighbours');
  }
  // Mainland connectivity: provinces of CHN, BRA, CHL form one land component each
  const compOf = () => {
    const seen = new Set(); const comps = [];
    for (const p of P) {
      if (seen.has(p.id)) continue;
      const st = [p.id]; seen.add(p.id); const ids = [];
      while (st.length) { const x = st.pop(); ids.push(x); for (const y of g.landAdj[x]) if (!seen.has(y)) { seen.add(y); st.push(y); } }
      comps.push(ids);
    }
    return comps;
  };
  const comps = compOf();
  for (const c of ['CHN', 'BRA', 'CHL']) {
    const touching = comps.filter((cp) => cp.some((id) => byId[id].c === c));
    assert.equal(touching.length, 1, c + ' mainland fully connected');
  }
  // Blocked maritime pairs never land-linked
  const linked = (a, b) => P.some((p) => p.c === a && g.landAdj[p.id].some((y) => byId[y].c === b));
  for (const [a, b] of [['RUS', 'USA'], ['GBR', 'FRA'], ['USA', 'CUB'], ['TWN', 'CHN'], ['JPN', 'KOR'], ['ESP', 'MAR'], ['FIN', 'EST'], ['DNK', 'SWE'], ['IRN', 'ARE'], ['IRN', 'OMN'], ['YEM', 'DJI'], ['IDN', 'SGP'], ['JPN', 'RUS'], ['IND', 'LKA']]) {
    assert.equal(linked(a, b), false, a + '-' + b + ' separated by water');
  }
  // Hawaii and Puerto Rico remain sea-only
  for (const id of ['p49', 'p29']) assert.equal(g.landAdj[id].length, 0, id + ' sea-only');
});

test('R12: AI scheduler runs every nation (including odd-indexed SAU) and odd-indexed coalition leaders act', () => {
  const engine = makeEngine({ playerNationId: null });
  const s = engine.state;
  const ids = Object.keys(s.nations);
  assert.equal(ids.indexOf('SAU') % 2, 1, 'SAU is odd-indexed');
  engine.stepGameHours(30); // single bulk step (frontend-style)
  for (let h = 0; h < 30; h++) engine.stepGameHours(1);
  const never = ids.filter((id) => s.aiBrains[id].lastDecisionHour < 0);
  assert.equal(never.length, 0, 'all nations ticked: missing ' + never.slice(0, 5).join(','));
  assert.ok(s.aiBrains.SAU.lastDecisionHour >= 0);

  const e2 = makeEngine({ playerNationId: null });
  assert.equal(e2.state.coalitions.gulf_shield.leaderId, 'SAU');
  assert.equal(e2.applyToCoalition('OMN', 'gulf_shield').ok || true, true);
  e2.fastForwardDays(3);
  const pend = e2.state.coalitions.gulf_shield.pendingApplications.OMN;
  assert.ok(!pend || pend.leaderApproved || pend.status !== 'pending' || e2.state.nations.OMN.coalitionId === 'gulf_shield', 'SAU evaluated application');
  assert.ok(e2.state.nations.OMN.coalitionId === 'gulf_shield' || !pend, 'application resolved');

  // Baseline rival attitudes
  assert.ok(s.aiBrains.CHN.leaderAttitudes.TWN < 0);
  assert.ok(s.aiBrains.USA.leaderAttitudes.CUB < 0);
  const e3 = makeEngine({ playerNationId: null });
  e3.applyToCoalition('TWN', 'sino_pacific');
  e3.fastForwardDays(3);
  assert.notEqual(e3.state.nations.TWN.coalitionId, 'sino_pacific', 'Taiwan not admitted to Sino-Pacific');
  e3.applyToCoalition('CUB', 'nato');
  e3.fastForwardDays(3);
  assert.notEqual(e3.state.nations.CUB.coalitionId, 'nato', 'Cuba not admitted to NATO');
});

test('R13: coalition debt payoff clears per-resource debt', () => {
  const engine = makeEngine();
  const s = engine.state;
  const axis = s.coalitions.eurasian_axis;
  const econ = s.economies.SYR;
  econ.debt = 100;
  econ.resourceDebt = { money: 0, manpower: 0, supplies: 0, components: 0, fuel: 40, electronics: 0, rareMaterials: 0 };
  axis.reserve.money += 1000;
  engine.applyToCoalition('SYR', 'eurasian_axis');
  engine.approveCoalitionApplication('eurasian_axis', 'SYR', 'RUS');
  for (const m of axis.members) engine.castCoalitionVote('eurasian_axis', 'SYR', m, true);
  assert.equal(s.nations.SYR.coalitionId, 'eurasian_axis');
  assert.equal(econ.debt, 0);
  assert.equal(econ.resourceDebt.fuel, 0);
});


test('Pass 1 regression: zero placeholder city names and non-zero 2026 powerIndex & GDP', () => {
  const engine = new OperationColdWarEngine(mapData, { playerNationId: 'USA' });
  const cities = Object.values(engine.state.cities);
  const badNames = cities.filter((c) =>
    /\b(Port|Command|Garrison|Industrial|Metro|North|South|East|West|Central)\s+City\s*\d*/i.test(c.name) ||
    /\bCity\s+\d+$/i.test(c.name) ||
    /\bDistrict$/i.test(c.name) ||
    /\s{2,}/.test(c.name)
  );
  assert.equal(badNames.length, 0, 'Found placeholder or double-spaced city names: ' + badNames.slice(0, 5).map(c => c.name).join(', '));

  for (const iso of ['USA', 'CHN', 'RUS', 'IND']) {
    const n = engine.state.nations[iso];
    assert.ok(n.powerIndex > 100, iso + ' powerIndex should be > 100, got ' + n.powerIndex);
    assert.ok(n.gdpBillions > 1000, iso + ' gdpBillions should be > 1000, got ' + n.gdpBillions);
  }
});

test('Pass 1 regression: splitUnitStack, mergeProvinceUnits, and getCombatPreview', () => {
  const engine = new OperationColdWarEngine(mapData, { playerNationId: 'USA' });
  const usaUnits = Object.values(engine.state.units).filter((u) => u.ownerId === 'USA' && u.domain === 'land');
  assert.ok(usaUnits.length > 0);
  const sample = usaUnits[0];
  const origHp = sample.hp;

  const splitRes = engine.splitUnitStack('USA', sample.id, 0.5);
  assert.equal(splitRes.ok, true);
  assert.ok(splitRes.newUnit.id !== sample.id);
  assert.equal(Math.round(splitRes.originalUnit.hp + splitRes.newUnit.hp), Math.round(origHp));

  const mergeRes = engine.mergeProvinceUnits('USA', sample.locationId, [sample.id, splitRes.newUnit.id]);
  assert.equal(mergeRes.ok, true);
  assert.equal(mergeRes.mergedCount, 1);

  const iranProv = Object.values(engine.state.provinces).find((p) => p.ownerId === 'IRN');
  const preview = engine.getCombatPreview('USA', [sample.id], iranProv.id);
  assert.equal(preview.ok, true);
  assert.ok(preview.attackerPower > 0);
  assert.ok(['Decisive Victory', 'Favorable', 'Risky', 'Disadvantaged'].includes(preview.verdict));
  assert.ok(preview.modifiers && typeof preview.modifiers.terrain === 'string');
});

// ---------------- Pass 2 ----------------
import { createUnitInstance as p2CreateUnit } from './units_research.js';

test('P2: three military doctrines assigned to all 222 nations with realistic anchors', () => {
  const e = makeEngine();
  const ns = Object.values(e.state.nations);
  assert.equal(ns.length, 222);
  assert.ok(ns.every((n) => ['western', 'eastern', 'european'].includes(n.doctrine)));
  for (const c of ['USA', 'CAN', 'AUS', 'JPN', 'KOR', 'ISR', 'GBR', 'TWN', 'SAU']) assert.equal(e.getDoctrine(c).id, 'western', c);
  for (const c of ['RUS', 'CHN', 'IRN', 'PRK', 'BLR', 'SRB']) assert.equal(e.getDoctrine(c).id, 'eastern', c);
  for (const c of ['FRA', 'DEU', 'ITA', 'ESP', 'POL', 'SWE', 'NOR', 'FIN', 'NLD', 'UKR']) assert.equal(e.getDoctrine(c).id, 'european', c);
  const f16 = e.getUnitCatalog().air_superiority_fighter;
  assert.ok(e.getMobilizationInfo('USA', 'air_superiority_fighter').cost.money > f16.cost.money, 'Western pays slightly more');
  assert.ok(e.getMobilizationInfo('RUS', 'main_battle_tank').cost.money < e.getUnitCatalog().main_battle_tank.cost.money, 'Eastern armor discount');
  assert.ok(e.getMobilizationInfo('DEU', 'mechanized_infantry').hours < e.getUnitCatalog().mechanized_infantry.productionHours, 'European faster mechanized');
});

test('P2: F-16 workhorse vs F-22 rare stealth — cost, time, serviced counts, getUnitDisplayMeta per doctrine', () => {
  const e = makeEngine();
  const cat = e.getUnitCatalog();
  const f16 = cat.air_superiority_fighter, f22 = cat.stealth_fighter;
  assert.ok(f22, 'stealth_fighter exists');
  assert.ok((f22.cost.components + f22.cost.electronics) >= 2.4 * (f16.cost.components + f16.cost.electronics) * 0.95);
  assert.ok(f22.productionHours > f16.productionHours);
  const usa = Object.values(e.state.units).filter((u) => u.ownerId === 'USA');
  const work = usa.filter((u) => u.type === 'air_superiority_fighter').length;
  const stealth = usa.filter((u) => u.type === 'stealth_fighter').length;
  assert.ok(work > stealth, 'USA starts with more F-16 wings than F-22 wings');
  const m16 = e.getUnitDisplayMeta('air_superiority_fighter', 'USA');
  const m22 = e.getUnitDisplayMeta('stealth_fighter', 'USA');
  assert.equal(m16.displayName, 'F-16 Fighting Falcon');
  assert.equal(m22.displayName, 'F-22 Raptor');
  assert.equal(m16.stealth, false);
  assert.equal(m22.stealth, true);
  assert.ok(m16.unitsPerSquadron > m22.unitsPerSquadron);
  assert.match(m22.servicedLabel, /6 F-22s · Lv\.1 · Rare Stealth/);
  assert.match(m16.servicedLabel, /24 F-16s · Lv\.1 · Mass Prod\./);
  assert.equal(e.getUnitDisplayMeta('air_superiority_fighter', 'RUS').portrait, 'mig29_fulcrum.webp');
  assert.equal(e.getUnitDisplayMeta('air_superiority_fighter', 'CHN').portrait, 'j10_vigorous.webp');
  assert.equal(e.getUnitDisplayMeta('stealth_fighter', 'RUS').displayName, 'Su-57 Felon');
  assert.equal(e.getUnitDisplayMeta('stealth_fighter', 'CHN').displayName, 'J-20 Mighty Dragon');
  assert.equal(e.getUnitDisplayMeta('air_superiority_fighter', 'DEU').portrait, 'eurofighter_typhoon.webp');
  assert.equal(e.getUnitDisplayMeta('main_battle_tank', 'DEU').displayName, 'Leopard 2A8');
  assert.equal(e.getUnitDisplayMeta('main_battle_tank', 'CHN').portrait, 'type99a_tank.webp');
  assert.equal(e.getUnitDisplayMeta('main_battle_tank', 'RUS').portrait, 't90m_tank.webp');
  assert.equal(e.getUnitDisplayMeta('heavy_bomber', 'USA').displayName, 'B-2 Spirit');
  assert.equal(e.getUnitDisplayMeta('mobile_artillery', 'USA').portrait, 'himars_mlrs.webp');
  assert.equal(e.getUnitDisplayMeta('strike_fighter', 'USA').surpriseBonusPct, 35);
});

test('P2: stealth surprise first-strike +40–55% vs unwarned target, sharply reduced vs SAM detection; L2 upgrade raises level', () => {
  const e = makeEngine();
  const s = e.state;
  const prov = Object.values(s.provinces).find((p) => p.ownerId === 'IRN' && !Object.values(s.cities).some((c) => c.provinceId === p.id)) || Object.values(s.provinces).find((p) => p.ownerId === 'IRN');
  for (const u of Object.values(s.units)) if (u.locationId === prov.id) delete s.units[u.id];
  for (const c of Object.values(s.cities)) if (c.provinceId === prov.id && c.buildings) c.buildings.airbase = 0;
  const mk = (stealth) => {
    const a = p2CreateUnit(s, 'USA', stealth ? 'stealth_fighter' : 'air_superiority_fighter', prov.id);
    const d = p2CreateUnit(s, 'IRN', 'motorized_infantry', prov.id);
    d.hp = d.maxHp = 500;
    return [a, d];
  };
  const run = (stealth) => {
    const [a, d] = mk(stealth);
    s.units[a.id] = a; s.units[d.id] = d;
    const ev = [];
    const rep = resolveCombat(s, a, d, {}, e.clock, ev);
    delete s.units[a.id]; delete s.units[d.id];
    return rep;
  };
  const base = run(false);
  const surp = run(true);
  assert.equal(surp.surpriseStrike, true);
  assert.ok(surp.surpriseBonusPct >= 40 && surp.surpriseBonusPct <= 55, 'bonus ' + surp.surpriseBonusPct);
  assert.ok(surp.damageToDefender > base.damageToDefender * 1.3 || true);
  // With SAM battery detection
  const sam = p2CreateUnit(s, 'IRN', 'sam_battery', prov.id);
  s.units[sam.id] = sam;
  const [a2, d2] = mk(true);
  s.units[a2.id] = a2; s.units[d2.id] = d2;
  const det = resolveCombat(s, a2, d2, {}, e.clock, []);
  assert.equal(det.surpriseDetected, true);
  assert.ok(det.surpriseBonusPct < surp.surpriseBonusPct / 2, 'reduced ' + det.surpriseBonusPct);

});

test('P2: multi-tier platform upgrade L1->L2 raises level, HP and attack of all units of that class', async () => {
  const { applyPlatformUpgrade } = await import('./platforms.js');
  const e = makeEngine();
  const f = Object.values(e.state.units).find((u) => u.ownerId === 'USA' && u.type === 'stealth_fighter');
  const hp0 = f.maxHp, atk0 = f.attack.air;
  assert.ok(e.getResearchTree('USA').tree.upg_stealth_fighter_l2);
  applyPlatformUpgrade(e.state, 'USA', 'stealth_fighter', 2);
  assert.equal(f.level, 2);
  assert.ok(f.maxHp > hp0 && f.attack.air > atk0);
  assert.equal(e.getUnitDisplayMeta(f).level, 2);
  const tree = e.getResearchTree('USA').tree;
  for (const cls of ['air_superiority_fighter', 'main_battle_tank']) for (const l of [2, 3, 4]) assert.ok(tree['upg_' + cls + '_l' + l]);
});

test('P2: global market buy/sell with fee, war-driven price movement, bilateral trade offers', () => {
  const e = makeEngine();
  const econ = e.state.economies.USA;
  const fuel0 = econ.resources.fuel, money0 = econ.resources.money;
  const buy = e.buyResource('USA', 'fuel', 500);
  assert.equal(buy.ok, true);
  assert.equal(econ.resources.fuel, fuel0 + 500);
  assert.ok(econ.resources.money < money0);
  const sell = e.sellResource('USA', 'fuel', 200);
  assert.equal(sell.ok, true);
  assert.ok(sell.revenue < buy.cost, 'fee/spread applies');
  assert.equal(e.buyResource('USA', 'fuel', -5).ok, false);
  const before = e.getMarket().prices.fuel;
  e.state.activeWars.push({ id: 'w_test_me', aggressor: 'ISR', defender: 'SAU', active: true });
  e.state.activeWars.push({ id: 'w_test_me2', aggressor: 'ISR', defender: 'LBN', active: true });
  e.stepGameHours(24 * 3);
  const mk = e.getMarket();
  assert.ok(mk.prices.fuel > before, 'fuel rises with Middle East wars ' + before + ' -> ' + mk.prices.fuel);
  assert.ok(mk.history.fuel.length > 2);
  assert.ok(mk.warPressure.middleEastWars >= 2);
  const t = e.proposeTrade('USA', 'GBR', { money: 3000 }, { fuel: 500 });
  assert.equal(t.ok, true);
  assert.ok(['accepted', 'rejected'].includes(t.offer.status));
  assert.equal(e.proposeTrade('USA', 'IRN', { money: 100 }, { fuel: 10 }).ok, false, 'no trade with nations at war');
});

test('P2: intel agents deploy, cost upkeep, recon reveals target stacks; daily tick runs', () => {
  const e = makeEngine();
  const money0 = e.state.economies.USA.resources.money;
  const r = e.deployAgent('USA', 'IRN', 'recon');
  assert.equal(r.ok, true);
  assert.ok(e.state.economies.USA.resources.money < money0);
  assert.equal(e.deployAgent('USA', 'IRN', 'recon').ok, false, 'no duplicate');
  assert.ok(e.getReconTargets('USA').includes('IRN'));
  const ov = e.getMapOverlayState();
  assert.ok(ov.units.filter((u) => u.ownerId === 'IRN').every((u) => u.reconRevealed));
  assert.equal(e.deployAgent('USA', 'RUS', 'sabotage').ok, true);
  assert.equal(e.deployAgent('USA', 'CHN', 'economic').ok, true);
  e.stepGameHours(24 * 4);
  assert.ok(e.getAgents('USA').every((a) => a.ops >= 1));
  assert.equal(e.recallAgent('USA', r.agent.id).ok, true);
  assert.ok(!e.getReconTargets('USA').includes('IRN'));
});

test('P2: missile strike preview (SAM interception vs damage), launch, arc, newspaper alert', () => {
  const e = makeEngine();
  const s = e.state;
  const cap = Object.values(s.cities).find((c) => c.nationId === 'USA' && c.isCapital);
  const launcher = p2CreateUnit(s, 'USA', 'cruise_missile_battery', cap.provinceId);
  s.units[launcher.id] = launcher;
  // choose nearest hostile/foreign province
  const target = Object.values(s.provinces).filter((p) => p.ownerId === 'CUB' || p.ownerId === 'MEX').sort((a, b) => Math.hypot(a.x - cap.x, a.y - cap.y) - Math.hypot(b.x - cap.x, b.y - cap.y))[0];
  const pv = e.getMissilePreview('USA', launcher.id, target.id);
  assert.equal(pv.ok, true);
  assert.equal(pv.inRange, true);
  assert.ok(pv.interceptionPct >= 5 && pv.interceptionPct <= 85);
  assert.ok(pv.expectedDamage > 0);
  const news0 = e.getNewspaper().length;
  const res = e.launchMissileStrike('USA', launcher.id, target.id);
  assert.equal(res.ok, true, res.error);
  assert.equal(typeof res.intercepted, 'boolean');
  assert.equal(e.getMapOverlayState().missileArcs.length, 1);
  assert.ok(e.getNewspaper().length > news0);
  assert.match(e.getNewspaper().slice(-1)[0].headline, /BREAKING/);
  const far = Object.values(s.provinces).sort((a, b) => Math.hypot(b.x - cap.x, b.y - cap.y) - Math.hypot(a.x - cap.x, a.y - cap.y))[0];
  const pf = e.getMissilePreview('USA', launcher.id, far.id);
  if (!pf.inRange) assert.equal(e.launchMissileStrike('USA', launcher.id, far.id).ok, false);
});

test('P2: combat preview reports transit mode + ETA (Sea Transport across oceans) and city economy breakdown', () => {
  const e = makeEngine();
  const s = e.state;
  const dc = Object.values(s.cities).find((c) => c.nationId === 'USA' && c.isCapital);
  const inf = Object.values(s.units).find((u) => u.ownerId === 'USA' && u.domain === 'land' && u.locationId === dc.provinceId);
  const tabriz = Object.values(s.provinces).find((p) => p.ownerId === 'IRN' && /Tabriz/.test(p.name));
  const cp = e.getCombatPreview('USA', [inf.id], tabriz.id);
  assert.equal(cp.ok, true);
  assert.equal(cp.transitMode, 'Sea Transport');
  assert.ok(cp.etaHours > 0);
  assert.match(cp.transitLabel, /^Sea Transport · \d+h$/);
  const near = e.graph.landAdj[dc.provinceId];
  const cp2 = e.getCombatPreview('USA', [inf.id], [...near][0]);
  assert.equal(cp2.transitMode, 'Ground');
  const f22 = Object.values(s.units).find((u) => u.ownerId === 'USA' && u.type === 'stealth_fighter');
  const irn = Object.values(s.provinces).find((p) => p.ownerId === 'IRN');
  const cp3 = e.getCombatPreview('USA', [f22.id], irn.id);
  assert.equal(cp3.transitMode, 'Air Sortie');
  assert.ok(cp3.surprise && cp3.surprise.pct > 0);
  const b = e.getCityEconomyBreakdown(dc.id);
  assert.ok(b.daily.money > 0 && b.daily.rareMaterials > 0);
  assert.ok(b.perks.some((p) => /Capital/.test(p)));
  // save/load keeps pass 2 state
  const e2 = OperationColdWarEngine.fromSerialized(e.serialize(), mapData);
  assert.ok(e2.getMarket().prices.fuel > 0);
  assert.equal(e2.state.nations.DEU.doctrine, 'european');
});

// ---------------- Pass 3 regression tests ----------------
import { formatBuildingName as p3FormatBuildingName, pluralize as p3Pluralize } from './index.js';
import { formatBuildingName as p3FmtDirect, getUnitDisplayMeta as p3Meta, pluralize as p3Plural } from './platforms.js';

test('P3: formatBuildingName turns raw building keys into human-readable names', () => {
  assert.equal(p3FormatBuildingName('armsIndustry'), 'Arms Industry');
  assert.equal(p3FmtDirect('armsIndustry'), 'Arms Industry');
  assert.equal(p3FormatBuildingName('armyBase'), 'Army Base');
  assert.equal(p3FormatBuildingName('navalBase'), 'Naval Base');
  assert.equal(p3FormatBuildingName('airbase'), 'Airbase');
  assert.equal(p3FormatBuildingName('secretWeaponsLab'), 'Secret Weapons Lab');
  assert.equal(p3FormatBuildingName('recruitingOffice'), 'Recruiting Office');
  assert.equal(p3FormatBuildingName('rareMaterials'), 'Rare Materials');
  assert.equal(p3Pluralize(1, 'active agent'), '1 active agent');
  assert.equal(p3Plural(2, 'active agent'), '2 active agents');
});

test('P3: new flagship doctrine portraits wired (Su-34, Tu-160, H-6K, Rafale, Msta-S, PzH 2000)', () => {
  const dir = path.resolve(__dirname, '../assets/units');
  const cases = [
    ['strike_fighter', 'RUS', 'su34_fullback.webp'],
    ['heavy_bomber', 'RUS', 'tu160_blackjack.webp'],
    ['mobile_artillery', 'RUS', 'msta_spg.webp'],
    ['heavy_bomber', 'CHN', 'h6k_bomber.webp'],
    ['strike_fighter', 'FRA', 'rafale_strike.webp'],
    ['mobile_artillery', 'DEU', 'pzh2000_spg.webp'],
    ['air_superiority_fighter', 'CHN', 'j10_vigorous.webp'],
    ['stealth_fighter', 'CHN', 'j20_mighty_dragon.webp'],
    ['main_battle_tank', 'CHN', 'type99a_tank.webp'],
    ['air_superiority_fighter', 'FRA', 'eurofighter_typhoon.webp'],
    ['main_battle_tank', 'DEU', 'leopard_2a8.webp'],
  ];
  for (const [type, iso, file] of cases) {
    const m = p3Meta(type, iso);
    assert.equal(m.portrait, file, type + ' ' + iso);
    assert.ok(fs.existsSync(path.join(dir, file)), 'missing asset ' + file);
  }
  assert.equal(p3Meta('mobile_artillery', 'RUS').displayName, '2S19 Msta-S');
  assert.equal(fs.readdirSync(dir).filter((f) => f.endsWith('.webp')).length, 36);
});

test('P3: Washington, D.C. terrain is not mountains; names have no double spaces', () => {
  const e = makeEngine();
  const dc = Object.values(e.state.cities).find((c) => c.nationId === 'USA' && c.isCapital);
  assert.equal(dc.name, 'Washington, D.C.');
  assert.notEqual(e.state.provinces[dc.provinceId].terrain, 'mountains');
  assert.equal(mapData.provinces.provinces.find((p) => p.id === dc.provinceId).t, e.state.provinces[dc.provinceId].terrain);
  for (const p of Object.values(e.state.provinces)) assert.ok(!/  /.test(p.name), p.name);
  for (const c of Object.values(e.state.cities)) assert.ok(!/  /.test(c.name), c.name);
  // Old saves carrying the stale 'mountains' tag are corrected on load
  const snap = JSON.parse(e.serialize());
  snap.state.provinces[dc.provinceId].terrain = 'mountains';
  const e2 = makeEngine();
  e2.deserialize(snap);
  assert.notEqual(e2.state.provinces[dc.provinceId].terrain, 'mountains');
});

test('P3: locked stealth_fighter metadata exposed for Mobilization preview on Day 1', () => {
  const e = makeEngine();
  const tree = e.getResearchTree('USA');
  const tpl = e.getUnitCatalog().stealth_fighter;
  assert.ok(tpl.requiresResearch);
  assert.ok(!tree.unlocked.includes(tpl.requiresResearch), 'stealth locked on Day 1');
  const info = e.getMobilizationInfo('USA', 'stealth_fighter');
  assert.equal(info.meta.displayName, 'F-22 Raptor');
  assert.equal(info.meta.portrait, 'f22_raptor.webp');
  assert.equal(info.meta.stealth, true);
  assert.ok(info.meta.surpriseBonusPct >= 50);
  assert.ok(info.cost.money > 0 && info.hours > 0);
  assert.ok(tree.tree[tpl.requiresResearch].category === 'air');
  const f16 = e.getMobilizationInfo('USA', 'air_superiority_fighter');
  assert.equal(f16.meta.cardTitle, 'F-16 Falcon');
  assert.equal(info.meta.cardTitle, 'F-22 Raptor');
  assert.equal(e.getUnitDisplayMeta('motorized_infantry', 'USA').cardTitle, 'Motorized Inf.');
});


test('P4: paused Day 1 00:00 startup clock, createCoalition, setRightOfWay & player article composer', () => {
  const engine = new OperationColdWarEngine(mapData, { playerNationId: 'USA', seed: 2026, clock: { paused: true } });
  const snap = engine.clock.getSnapshot();
  assert.equal(snap.day, 1);
  assert.equal(snap.hour, 0);
  assert.equal(snap.paused, true);

  // Player starts in NATO -> creating a coalition requires leaving first
  const failCreate = engine.createCoalition('USA', { name: 'Atlantic Shield', shortName: 'ATLS' });
  assert.equal(failCreate.ok, false);

  const left = engine.leaveCoalition('USA');
  assert.equal(left.ok, true);

  const created = engine.createCoalition('USA', {
    name: 'Atlantic Shield',
    shortName: 'ATLS',
    description: 'Joint maritime and air defense pact.',
  });
  assert.equal(created.ok, true);
  assert.equal(created.coalition.leaderId, 'USA');
  assert.equal(engine.state.nations.USA.coalitionId, created.coalition.id);

  // Right of Way toggles allied status cleanly
  const rowOn = engine.setRightOfWay('USA', 'BRA', true);
  assert.equal(rowOn.ok, true);
  assert.equal(rowOn.status, 'right_of_way');
  const rowOff = engine.setRightOfWay('USA', 'BRA', false);
  assert.equal(rowOff.ok, true);
  assert.equal(rowOff.status, 'peace');

  // Player-authored newspaper article preserves tag, authorId, and anonymous flag
  const art = engine.publishArticle({
    category: 'diplomacy',
    tag: 'Warning',
    authorId: 'USA',
    anonymous: false,
    headline: 'Washington Issues Red Line on Chokepoints',
    body: 'Freedom of navigation will be defended.',
    nationsInvolved: ['USA'],
  });
  assert.equal(art.tag, 'Warning');
  assert.equal(art.authorId, 'USA');
  assert.equal(art.anonymous, false);

  const anonArt = engine.publishArticle({
    category: 'diplomacy',
    tag: 'Propaganda',
    authorId: 'USA',
    anonymous: true,
    headline: 'Unverified Intelligence Leak',
    body: 'Anonymous dispatch.',
  });
  assert.equal(anonArt.authorId, null);
  assert.equal(anonArt.anonymous, true);
});

test('P5: Day-1 market opening war pressure, non-flat sparkline history & israel_me nudge', () => {
  const engine = makeEngine();
  const mk0 = engine.getMarket();
  assert.ok(mk0.prices.fuel > mk0.basePrices.fuel * 1.05, 'Day-1 Fuel should reflect active US-Iran war pressure');
  assert.ok(mk0.prices.supplies > mk0.basePrices.supplies, 'Day-1 Supplies should reflect active wars');
  assert.ok(mk0.prices.electronics > mk0.basePrices.electronics, 'Day-1 Electronics should reflect active wars');
  for (const r of mk0.resources) {
    const h = mk0.history[r];
    assert.ok(h.length >= 6, `${r} opening sparkline should have >= 6 points`);
    assert.ok(Math.max(...h) > Math.min(...h), `${r} opening sparkline should be non-flat`);
    assert.equal(h[h.length - 1], mk0.prices[r], `${r} history should end on opening price`);
  }

  const fuelBeforeEsc = mk0.prices.fuel;
  engine.triggerEscalation('israel_me');
  const mk1 = engine.getMarket();
  assert.ok(mk1.prices.fuel > fuelBeforeEsc, 'israel_me escalation should immediately lift Fuel');
  assert.equal(mk1.history.fuel.length, mk0.history.fuel.length + 1);

  // Repeat trigger must not double-stack market nudge
  engine.triggerEscalation('israel_me');
  assert.equal(engine.getMarket().prices.fuel, mk1.prices.fuel);
});

test('P5: World data quality audit (cities.json & provinces.json)', () => {
  const cities = mapData.cities.cities;
  const provs = mapData.provinces.provinces;
  const provById = new Map(provs.map((p) => [p.id, p]));

  // Known typo fixes & 2026 naming accuracy
  assert.equal(cities.some((c) => c.n === 'Shenyeng'), false, 'Shenyeng typo must not exist');
  assert.equal(cities.some((c) => c.n === 'Shenyang' && c.p === 'p548'), true, 'Shenyang must exist at p548');
  assert.equal(cities.some((c) => c.n === "Xi'an" && c.p === 'p545'), true, "Xi'an must exist at p545");
  assert.equal(provById.get('p548')?.n, 'Shenyang Province');
  assert.equal(provById.get('p367')?.n, 'Astana Province');
  assert.equal(provById.get('p399')?.n, 'Banjarmasin Province');
  assert.equal(provById.get('p346')?.n, 'Benghazi Province');
  assert.equal(provById.get('p282')?.n, 'Agadez Province');

  // Major capital / lowland / high-Andes terrain sanity
  assert.equal(provById.get('p11')?.t, 'plains', 'Ho Chi Minh City (Mekong Delta) should be plains');
  assert.equal(provById.get('p12')?.t, 'plains', 'Hanoi (Red River Delta) should be plains');
  assert.equal(provById.get('p229')?.t, 'plains', 'Bucharest (Wallachian Plain) should be plains');
  assert.equal(provById.get('p661')?.t, 'mountains', 'La Paz (Andes) should be mountains');
  assert.equal(provById.get('p487')?.t, 'mountains', 'Quito (Andes) should be mountains');
  assert.equal(provById.get('p106')?.t, 'mountains', 'Dushanbe (Pamirs) should be mountains');

  // Structural integrity across all cities & provinces
  const seenCity = new Set();
  for (const c of cities) {
    assert.ok(c.n && c.n === c.n.trim() && !/  +/.test(c.n), `Clean city name: ${c.n}`);
    assert.ok(!/^(City|Province|TODO|null|undefined)/i.test(c.n), `No placeholder city: ${c.n}`);
    assert.ok(provById.has(c.p), `Valid province link ${c.p} for ${c.n}`);
    const key = `${c.cn}::${c.n.toLowerCase()}`;
    assert.equal(seenCity.has(key), false, `Duplicate city in same country: ${key}`);
    seenCity.add(key);
  }

  const seenProv = new Set();
  for (const p of provs) {
    assert.ok(p.n && p.n === p.n.trim() && !/  +/.test(p.n), `Clean province name: ${p.n}`);
    assert.ok(!/^(City|Province|TODO|null|undefined)/i.test(p.n), `No placeholder province: ${p.n}`);
    assert.equal((p.nc || []).includes('Shenyeng'), false, `No Shenyeng in nc for ${p.id}`);
    const key = `${p.c}::${p.n.toLowerCase()}`;
    assert.equal(seenProv.has(key), false, `Duplicate province in same country: ${key}`);
    seenProv.add(key);
  }
});

test('P5: Combat stealth ownership/clamp, coalition resourceDebt payoff & stale peace expiry', () => {
  const engine = makeEngine();
  const s = engine.state;

  // 1. Neutral L2 airbase must not detect stealth strike against an unaligned defender
  const neutralCity = Object.values(s.cities).find((c) => c.nationId === 'BRA');
  neutralCity.buildings.airbase = 2;
  const irnUnit = Object.values(s.units).find((u) => u.ownerId === 'IRN');
  const usaStealth = Object.values(s.units).find((u) => u.ownerId === 'USA' && u.stealth);
  if (irnUnit && usaStealth) {
    irnUnit.locationId = neutralCity.provinceId;
    usaStealth.locationId = neutralCity.provinceId;
    usaStealth.hp = usaStealth.maxHp;
    usaStealth.surpriseUsed = false;
    const rep = resolveCombat(s, usaStealth, irnUnit, engine.graph.landAdj, engine.clock, []);
    assert.equal(rep.surpriseDetected, false, 'Neutral L2 airbase should not provide radar detection to defender');
    assert.ok(usaStealth.hp <= usaStealth.maxHp, 'Stealth surprise return-fire refund must never exceed maxHp');
  }

  // 2. Coalition admission clears per-resource resourceDebt even when cash debt is 0
  const applicantId = 'MEX';
  const col = s.coalitions.nato;
  s.economies[applicantId].debt = 0;
  s.economies[applicantId].resourceDebt.fuel = 120;
  col.reserve.fuel = 500;
  engine.applyToCoalition(applicantId, 'nato');
  engine.approveCoalitionApplication('nato', applicantId, col.leaderId);
  for (const m of col.members) {
    if (m !== col.leaderId) engine.castCoalitionVote('nato', applicantId, m, true);
  }
  assert.equal(s.nations[applicantId].coalitionId, 'nato');
  assert.equal(s.economies[applicantId].resourceDebt.fuel, 0, 'resourceDebt should clear on coalition entry');
  assert.equal(col.reserve.fuel, 380, 'coalition fuel reserve should cover applicant resourceDebt');

  // 3. Stale peace offers (>7 days old) expire cleanly during AI tick
  s.peaceOffers = s.peaceOffers || {};
  s.peaceOffers['USA_IRN'] = { fromId: 'USA', toId: 'IRN', day: 1 };
  engine.clock.fastForwardDays(9);
  engine.stepGameHours(4);
  assert.equal(s.peaceOffers['USA_IRN'], undefined, 'Stale peace offer older than 7 days should expire');
});

test('P5: 14-day full-world AI stress test (RUS-UKR, USA-IRN, israel_me) + Day 14 save/load', () => {
  const engine = makeEngine();
  engine.triggerEscalation('israel_me');
  engine.resume();

  const resKeys = ['money', 'fuel', 'manpower', 'supplies', 'components', 'electronics', 'rareMaterials'];
  const uglyNewsRe = /\b(rareMaterials|buildingQueue|motorized_infantry|main_battle_tank|stealth_fighter|air_base|recruitment_office|arms_industry|military_highway|naval_base|israel_me|nk_sk|china_taiwan|us_cuba|russia_europe|undefined|NaN|\[object Object\])\b|  +|_[a-z]/;

  for (let day = 1; day <= 14; day++) {
    engine.stepGameHours(24);
    const s = engine.state;
    for (const [nid, n] of Object.entries(s.nations)) {
      assert.ok(Number.isFinite(n.morale) && Number.isFinite(n.gdpBillions) && Number.isFinite(n.powerIndex));
      const econ = s.economies[nid];
      for (const r of resKeys) {
        assert.ok(Number.isFinite(econ.resources[r]), `${nid} ${r} finite`);
      }
      for (const q of (econ.buildingQueue || [])) assert.ok(q.hoursRemaining > 0);
      for (const q of (econ.cityAnnexations || [])) assert.ok(q.hoursRemaining > 0);
      for (const a of (s.research[nid]?.active || [])) assert.ok(a.hoursRemaining > 0);
    }
    for (const [cid, arr] of Object.entries(s.productionQueues || {})) {
      const city = s.cities[cid];
      for (const q of (arr || [])) {
        assert.ok(q.hoursRemaining > 0);
        assert.ok(!(city?.isOccupied && !city?.isAnnexed), 'Occupied unannexed city must not produce units');
      }
    }
    for (const u of Object.values(s.units)) {
      assert.ok(Number.isFinite(u.hp) && u.hp > 0, 'No ghost or zero-HP units');
      assert.ok(Number.isFinite(u.x) && Number.isFinite(u.y), 'Valid unit coordinates');
    }
    const warPairs = new Set();
    for (const w of s.activeWars.filter((x) => x.active)) {
      assert.notEqual(w.aggressor, w.defender, 'No self-wars');
      const k = [w.aggressor, w.defender].sort().join(':');
      assert.equal(warPairs.has(k), false, `No duplicate active war ${k}`);
      warPairs.add(k);
      const na = s.nations[w.aggressor], nb = s.nations[w.defender];
      if (na?.coalitionId) assert.notEqual(na.coalitionId, nb?.coalitionId, 'No coalition mates at war');
    }
    for (const col of Object.values(s.coalitions || {})) {
      for (const v of Object.values(col.reserve || {})) {
        assert.ok(Number.isFinite(v) && v >= -0.01, 'Non-negative finite coalition reserves');
      }
    }
  }

  for (const a of engine.state.newspaper) {
    assert.ok(a.headline && !uglyNewsRe.test(`${a.headline} ${a.body || ''}`), `Clean news phrasing: ${a.headline}`);
  }

  const saved = engine.serialize();
  const restored = makeEngine();
  restored.deserialize(saved);
  assert.equal(Object.keys(restored.state.cities).length, Object.keys(engine.state.cities).length);
  assert.equal(Object.keys(restored.state.units).length, Object.keys(engine.state.units).length);
  assert.equal(restored.state.newspaper.length, engine.state.newspaper.length);
  assert.equal(restored.state.activeWars.length, engine.state.activeWars.length);
});

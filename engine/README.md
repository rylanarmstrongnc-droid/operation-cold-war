# Operation Cold War — Core Simulation & AI Engine

Zero-dependency ES module simulation engine compatible with both modern browsers (`<script type="module">`) and Node 24 (`node --test`).

## Module Structure

- `engine/clock.js` — 4x simulation clock (1 real hour = 4 in-game hours; 1 in-game day = 6 real hours), pause/resume, fast-forward hooks.
- `engine/geopolitics.js` — 2026 realistic military power baselines, starting cities (10 for superpowers, 6 for supportive powers, 3 for standard/minor powers), pre-formed modern coalitions (NATO, Eurasian Axis, Sino-Pacific, Indo-Pacific Accord, Gulf Shield), strategic chokepoint nations (South Korea DMZ, Suez, Panama, Bosphorus, Hormuz, Malacca, Bab el-Mandeb, Danish Straits, Gibraltar), starting active wars (Russia–Ukraine, US–Iran), and 5 escalation triggers (`nk_sk`, `israel_me`, `china_taiwan`, `us_cuba`, `russia_europe`).
- `engine/economy.js` — 7-resource economy (`money`, `manpower`, `supplies`, `components`, `fuel`, `electronics`, `rareMaterials`), ~24h city mobilization, 10-day (240h) city annexation (cities can never be built from scratch; the only way to gain cities is to capture and annex occupied cities, which produce 35% and cannot build units until annexed), Level 1 (fly aircraft out only) / Level 2 (unit air transport) city airbases, Day-1 starting transport, Military Highways (+50% movement speed), coalition 10% daily reserve contributions, leader-approval + majority-poll admission with immediate debt payoff, 50% exit refund, and coalition border-city rules.
- `engine/units_research.js` — Original 6-category research tree (Infantry, Armor, Support, Air, Naval, Missiles), unit catalog & production queues, land/sea/air movement & A* pathfinding, combat resolution, province capture, and insurgency mechanics.
- `engine/ai_diplomacy.js` — Decentralized per-nation AI decision loop (morale/threat/resource-vulnerability driven, no shared hive-mind), UN tab messaging (`public`, `bilateral`, `coalition`), diplomatic sanctions, and active global Newspaper feed.
- `engine/index.js` — Single `OperationColdWarEngine` facade class with event emitter, PixiJS map selectors, player action API, and JSON save/load serialization.

## Quick Frontend Integration (`app.js`)

```js
import { OperationColdWarEngine } from './engine/index.js';

const engine = new OperationColdWarEngine(
  { countries: countryData, provinces: provData, cities: cityData, ocean: oceanData, routes: routeData },
  { playerNationId: 'USA', seed: 2026 }
);

engine.on('day_changed', ({ day }) => console.log('New Day:', day));
engine.on('escalation_triggered', (esc) => console.log('Breaking News:', esc.headline));

// Advance in requestAnimationFrame or interval:
engine.step(realDeltaMs);

// Pull PixiJS map overlays:
const overlay = engine.getMapOverlayState();
// overlay.provinceOwners, overlay.highways, overlay.cities, overlay.units, overlay.insurgencyAlerts
```

## Running Tests

```bash
node --test engine/test.mjs
```

## City Rules (updated)

- Starting cities: 10 for superpowers (`SUPERPOWER_CODES`), 6 for supportive powers (`SUPPORTIVE_POWER_CODES`), 3 for all other nations. Each nation exposes `powerCityTier` (`superpower` | `supportive` | `standard`) and `isSupportivePower`.
- Starting cities are homeland cities: `isOccupied: false`, `isAnnexed: true`, `originalOwnerId` = starting owner.
- Cities cannot be built from scratch. `startCityConstruction(...)` always returns `{ ok: false, error: 'Cities cannot be built from scratch; capture and annex an occupied city instead.' }`.
- Capturing a foreign city marks it `isOccupied: true`, `isAnnexed: false`. Occupied cities produce 35% output and cannot queue units.
- Recapture by the city's `originalOwnerId` is a homeland liberation (`isOccupied: false`, `isAnnexed: true`).
- `startCityAnnexation(nationId, cityId)` starts a 240 in-game hour annexation (costs money, manpower, supplies, components). `cancelCityAnnexation(nationId, cityId)` cancels and refunds.
- On completion the city becomes annexed with a morale boost, full output, and emits `city_annexed` plus a Newspaper item (category `annexation`).
- AI nations annex occupied cities they hold when they have surplus resources.

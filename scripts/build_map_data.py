#!/usr/bin/env python3
"""
Operation Cold War - world layer map data builder.

Source: Natural Earth 1:50m (public domain) countries, populated places, lakes.
Output (in ../data): provinces.json, countries.json, cities.json, ocean.json

All province subdivisions are ORIGINAL: generated here by clipping Voronoi cells
(seeded by farthest-point sampling + Lloyd relaxation) against each country's
Natural Earth outline. No third-party game map data is used.

Usage:  python scripts/build_map_data.py
"""
import json, math, os, random
import numpy as np
from shapely.geometry import shape, Polygon, MultiPolygon, Point, box, MultiPoint
from shapely.ops import unary_union, voronoi_diagram
from shapely.prepared import prep
from shapely.validation import make_valid

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RAW = os.path.join(ROOT, "raw")
OUT = os.path.join(ROOT, "data")
os.makedirs(OUT, exist_ok=True)

# ---------------- projection: equirectangular, lat clamped to [-58, 84] ----------------
LAT_TOP, LAT_BOT = 84.0, -58.0
SCALE = 10.0  # map units per degree
MAP_W = 360.0 * SCALE
MAP_H = (LAT_TOP - LAT_BOT) * SCALE

def proj(lon, lat):
    lat = max(LAT_BOT, min(LAT_TOP, lat))
    return ((lon + 180.0) * SCALE, (LAT_TOP - lat) * SCALE)

def unproj(x, y):
    return (x / SCALE - 180.0, LAT_TOP - y / SCALE)

def project_geom(g):
    from shapely.ops import transform
    def f(xs, ys, zs=None):
        return ([(x + 180.0) * SCALE for x in xs],
                [(LAT_TOP - max(LAT_BOT, min(LAT_TOP, y))) * SCALE for y in ys])
    return transform(f, g)

def polys_of(g):
    if g is None or g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    if hasattr(g, "geoms"):
        out = []
        for gg in g.geoms:
            out.extend(polys_of(gg))
        return out
    return []

def fix(g):
    if g is None or g.is_empty:
        return g
    if not g.is_valid:
        g = make_valid(g)
    return unary_union(polys_of(g)) if polys_of(g) else g

# ---------------- load ----------------
countries_raw = json.load(open(os.path.join(RAW, "ne_50m_admin_0_countries.geojson")))
places_raw = json.load(open(os.path.join(RAW, "ne_50m_populated_places.geojson")))
lakes_raw = json.load(open(os.path.join(RAW, "ne_50m_lakes.geojson")))

# ---------------- cities ----------------
places = []
for f in places_raw["features"]:
    p = f["properties"]
    lon, lat = p["LONGITUDE"], p["LATITUDE"]
    if lat < LAT_BOT or lat > LAT_TOP:
        continue
    places.append(dict(name=p["NAME"], country=p["ADM0NAME"], a3=p["ADM0_A3"],
                       capital=bool(p["ADM0CAP"]), pop=int(p["POP_MAX"] or 0),
                       scalerank=p["SCALERANK"], worldcity=bool(p["WORLDCITY"]),
                       megacity=bool(p["MEGACITY"]), lon=lon, lat=lat))

# pick ~170 major cities: all capitals of decent size + biggest cities, then fill by population
sel = {}
for c in places:
    if c["capital"] and (c["pop"] >= 150000 or c["scalerank"] <= 4):
        sel[c["name"] + c["a3"]] = c
for c in sorted(places, key=lambda c: -c["pop"])[:110]:
    sel[c["name"] + c["a3"]] = c
cities = sorted(sel.values(), key=lambda c: -c["pop"])[:175]
# ensure big capitals included; cap list
city_keys = set(id(c) for c in cities)

# ---------------- countries ----------------
SKIP = {"ATA"}
countries = []
for f in countries_raw["features"]:
    p = f["properties"]
    a3 = p["ADM0_A3"]
    if a3 in SKIP:
        continue
    g = fix(project_geom(shape(f["geometry"])))
    if g.is_empty:
        continue
    countries.append(dict(a3=a3, name=p["NAME_LONG"] or p["NAME"], short=p["NAME"],
                          pop=int(p["POP_EST"] or 0), geom=g, labelrank=p["LABELRANK"],
                          sov=p.get("SOV_A3") or a3))

# merge duplicates by a3 (rare)
merged = {}
for c in countries:
    if c["a3"] in merged:
        merged[c["a3"]]["geom"] = unary_union([merged[c["a3"]]["geom"], c["geom"]])
    else:
        merged[c["a3"]] = c
countries = list(merged.values())

# punch out large lakes so they read as water
lakes = []
for f in lakes_raw["features"]:
    g = fix(project_geom(shape(f["geometry"])))
    if not g.is_empty and g.area > 12:
        lakes.append(g)
lake_union = unary_union(lakes) if lakes else None
if lake_union is not None:
    lp = prep(lake_union)
    for c in countries:
        if c["geom"].intersects(lake_union):
            c["geom"] = fix(c["geom"].difference(lake_union))

land_union = unary_union([c["geom"] for c in countries])

# ---------------- province subdivision ----------------
TARGET_TOTAL = 560
random.seed(1947)
np.random.seed(1947)

areas = {c["a3"]: c["geom"].area for c in countries}
# weight: sqrt(area) gives big countries more provinces but keeps small ones at 1
weights = {a: math.sqrt(max(v, 0.0)) for a, v in areas.items()}
BOOST = {"USA": 1.35, "RUS": 1.25, "CHN": 1.3, "IND": 1.25, "BRA": 1.2, "CAN": 1.1,
         "AUS": 1.1, "IRN": 1.15, "TUR": 1.15, "SAU": 1.1, "DEU": 1.2, "FRA": 1.2,
         "GBR": 1.15, "UKR": 1.2, "POL": 1.1, "JPN": 1.1, "KOR": 1.0, "PRK": 1.0,
         "PAK": 1.1, "MEX": 1.1, "EGY": 1.1, "ISR": 1.0}
for a in weights:
    weights[a] *= BOOST.get(a, 1.0)

MIN_AREA_MULTI = 60.0   # map units^2 ; countries smaller than this stay single
n_prov = {}
for c in countries:
    n_prov[c["a3"]] = 1
budget = TARGET_TOTAL - len(countries)
elig = [c for c in countries if c["geom"].area >= MIN_AREA_MULTI]
wsum = sum(weights[c["a3"]] for c in elig)
for c in elig:
    extra = budget * weights[c["a3"]] / wsum
    n_prov[c["a3"]] = 1 + int(round(extra))
# cap: a province should not be tinier than ~ MIN province size
for c in elig:
    maxn = max(1, int(c["geom"].area / 45.0))
    n_prov[c["a3"]] = min(n_prov[c["a3"]], maxn)

def sample_points_in(poly, n, tries=4000):
    minx, miny, maxx, maxy = poly.bounds
    pp = prep(poly)
    pts = []
    t = 0
    while len(pts) < n * 12 and t < tries * 3:
        t += 1
        x = random.uniform(minx, maxx); y = random.uniform(miny, maxy)
        if pp.contains(Point(x, y)):
            pts.append((x, y))
    if not pts:
        rp = poly.representative_point()
        return [(rp.x, rp.y)]
    # farthest point sampling
    P = np.array(pts)
    start = int(np.argmin(((P - P.mean(axis=0)) ** 2).sum(axis=1)))
    chosen = [start]
    d = ((P - P[start]) ** 2).sum(axis=1)
    while len(chosen) < min(n, len(P)):
        i = int(np.argmax(d))
        chosen.append(i)
        d = np.minimum(d, ((P - P[i]) ** 2).sum(axis=1))
    return [tuple(P[i]) for i in chosen]

def subdivide(geom, n):
    if n <= 1:
        return polys_of(geom) and [unary_union(polys_of(geom))]
    allparts = [p for p in polys_of(geom)]
    # Tiny islands never get subdivided and do not consume the province budget.
    parts = [p for p in allparts if p.area >= 25.0]
    islands = [p for p in allparts if p.area < 25.0]
    if not parts:
        return allparts
    # Split the budget across the landmasses by area, giving the largest first.
    # (Natural Earth splits e.g. the Russian mainland into several polygons.)
    alloc = [0] * len(parts)
    by_area = sorted(range(len(parts)), key=lambda i: -parts[i].area)
    biggest = parts[by_area[0]].area
    major = [i for i in by_area if parts[i].area >= max(25.0, 0.02 * biggest)]
    minor = [i for i in by_area if i not in major]
    for i in major:
        alloc[i] = 1
    left = n - len(major)
    if left < 0:
        # more major islands than budget: keep the largest as separate provinces
        left = 0
    mtot = sum(parts[i].area for i in major) or 1.0
    raw = {i: left * parts[i].area / mtot for i in major}
    for i in major:
        add = int(math.floor(raw[i]))
        alloc[i] += add; left -= add
    for i in sorted(major, key=lambda i: -(raw[i] - math.floor(raw[i]))):
        if left <= 0:
            break
        alloc[i] += 1; left -= 1
    if left > 0:
        alloc[by_area[0]] += left
    for i in minor:
        alloc[i] = 1
    islands = islands + []
    out = []
    for part, k in zip(parts, alloc):
        if k <= 0:
            continue
        if k == 1 or part.area < 40:
            out.append(part)
            continue
        seeds = sample_points_in(part, k)
        if len(seeds) <= 1:
            out.append(part)
            continue
        for _ in range(3):  # Lloyd relaxation for more even, organic provinces
            vd = voronoi_diagram(MultiPoint(seeds), envelope=part.envelope.buffer(50))
            cells = []
            newseeds = []
            for cell in vd.geoms:
                cc = fix(cell.intersection(part))
                if cc.is_empty or cc.area < 1e-6:
                    continue
                cells.append(cc)
                rp = cc.centroid if cc.contains(cc.centroid) else cc.representative_point()
                newseeds.append((rp.x, rp.y))
            if len(newseeds) >= 2:
                seeds = newseeds
        vd = voronoi_diagram(MultiPoint(seeds), envelope=part.envelope.buffer(50))
        got = []
        for cell in vd.geoms:
            cc = fix(cell.intersection(part))
            for q in polys_of(cc):
                if q.area > 0.5:
                    got.append(q)
        # merge tiny slivers into the neighbour sharing the longest border
        if got:
            big = [q for q in got if q.area >= 6.0]
            small = [q for q in got if q.area < 6.0]
            if not big:
                big = [max(got, key=lambda q: q.area)]
                small = [q for q in got if q is not big[0]]
            for s in small:
                best, bl = None, -1
                for j, b in enumerate(big):
                    l = s.buffer(0.05).intersection(b.buffer(0.05)).area
                    if l > bl:
                        best, bl = j, l
                big[best] = unary_union([big[best], s])
            out.extend(big)
    out.extend(islands)
    return out

provinces = []  # dict(country idx, geom)
for ci, c in enumerate(countries):
    subs = subdivide(c["geom"], n_prov[c["a3"]]) or [c["geom"]]
    subs = [unary_union(polys_of(s)) for s in subs if polys_of(s)]
    # Attach small offshore islands to the nearest province of the same country
    big = [s for s in subs if s.area >= 25.0]
    small = [s for s in subs if s.area < 25.0]
    if not big and small:
        big = [unary_union(small)]; small = []
    for s in small:
        j = min(range(len(big)), key=lambda j: big[j].distance(s))
        big[j] = unary_union([big[j], s])
    for s in big:
        provinces.append(dict(ci=ci, geom=s))

print("countries", len(countries), "provinces", len(provinces))

# ---------------- terrain (Natural Earth physical regions + biome heuristics) ----------------
regions_raw = json.load(open(os.path.join(RAW, "ne_50m_geography_regions_polys.geojson")))

def region_union(pred):
    gs = []
    for f in regions_raw["features"]:
        p = f["properties"]
        if pred(p.get("FEATURECLA") or "", p.get("NAME") or ""):
            g = fix(project_geom(shape(f["geometry"])))
            if g is not None and not g.is_empty:
                gs.append(g)
    return unary_union(gs) if gs else Polygon()

MOUNTAIN_PLATEAUS = {"PLATEAU OF TIBET", "ETHIOPIAN HIGHLANDS"}
mtn_regions = region_union(lambda fc, n: fc == "Range/mtn" or n in MOUNTAIN_PLATEAUS)
desert_regions = region_union(lambda fc, n: fc == "Desert" and n not in ("PUNJAB", "CAATINGAS"))
forest_basins = region_union(lambda fc, n: n in ("AMAZON BASIN", "CONGO BASIN", "SELVAS"))
tundra_regions = region_union(lambda fc, n: fc == "Tundra" or n in ("NORTH SLOPE",))
plain_regions = region_union(lambda fc, n: fc in ("Plain", "Lowland") or n in ("GREAT ARTESIAN BASIN", "MURRAY-DARLING BASIN", "SICHUAN BASIN"))

# Supplement forests/jungle, taiga and extra deserts with lon/lat boxes (fallback where NE has no polygon)
FOREST_BOXES = [
    (-92, -77, 7, 18), (-85, -74, 0, 9),            # Central America
    (-80, -66, -4, 8),                              # NW Amazon fringe
    (8, 31, -6, 5),                                 # Congo / Guinea forest
    (-13, 8, 4.5, 9.5),                             # Upper Guinea forest
    (95, 141, -9, 8), (92, 109, 8, 22),             # SE Asia / Indonesia
    (73, 77.5, 8, 16), (79.5, 82, 6, 9.5),           # Western Ghats, Sri Lanka
    (-130, -122, 40, 60), (-124, -120, 38, 42),      # Pacific NW
    (-92, -67, 33, 47.5),                           # Eastern US forests
    (-95, -75, 46, 56),                             # Canadian shield south
    (-140, -60, 50, 60),                            # Boreal Canada
    (5, 32, 58, 68), (30, 60, 56, 66),               # Scandinavia / NW Russia taiga
    (60, 160, 52, 67.5),                            # Siberian taiga
    (140, 146, -43.5, -40.5), (166, 178.5, -47, -36),# Tasmania, NZ
    (10, 26, 44, 51.5), (20, 30, 41, 45),            # Central Europe / Balkans forests
    (128, 146, 42, 54),                             # Russian Far East / NE China
    (36, 41, -12, -2),                              # Madagascar east
    (-56, -40, -30, -12),                           # Atlantic forest Brazil
    (100, 108, -3, 6),
]
MOUNTAIN_BOXES = [
    (-106.5, -96.5, 16.5, 21.5),   # Sierra Madre del Sur / Oaxaca highlands
    (-93.5, -88.5, 13.5, 17.5),    # Chiapas / Guatemala highlands
    (-80.5, -62.5, 6.5, 11.5),     # Venezuelan highlands
]
DESERT_BOXES = [
    (-71, -66, -50, -40),          # Patagonian steppe (arid)
    (37, 50.5, 3, 12.5),           # Horn of Africa
    (114, 141, -31.5, -18.5),      # Australian outback
    (120, 138, -33, -29),
    (44, 56, 17, 28),              # Arabian interior
    (66, 71, 36, 42),              # Karakum / Kyzylkum fringes
]

def in_boxes(lon, lat, boxes):
    return any(a <= lon <= b and c <= lat <= d for (a, b, c, d) in boxes)

SAMPLE_STEP = 1.6  # map units (~0.16 deg)

def sample_terrain(g):
    """Classify terrain by majority vote of sample points inside the province."""
    minx, miny, maxx, maxy = g.bounds
    gp = prep(g)
    pts = []
    nx = max(1, int((maxx - minx) / SAMPLE_STEP))
    ny = max(1, int((maxy - miny) / SAMPLE_STEP))
    if nx * ny > 900:
        f = math.sqrt(nx * ny / 900.0)
        nx = max(1, int(nx / f)); ny = max(1, int(ny / f))
    for i in range(nx):
        for j in range(ny):
            x = minx + (i + 0.5) * (maxx - minx) / nx
            y = miny + (j + 0.5) * (maxy - miny) / ny
            if gp.contains(Point(x, y)):
                pts.append((x, y))
    if not pts:
        rp = g.representative_point()
        pts = [(rp.x, rp.y)]
    votes = {}
    for (x, y) in pts:
        pt = Point(x, y)
        lon, lat = unproj(x, y)
        if mtn_regions.contains(pt) or in_boxes(lon, lat, MOUNTAIN_BOXES):
            t = "mountains"
        elif desert_regions.contains(pt) or in_boxes(lon, lat, DESERT_BOXES):
            t = "deserts"
        elif forest_basins.contains(pt) or in_boxes(lon, lat, FOREST_BOXES):
            t = "forests"
        elif tundra_regions.contains(pt) or lat >= 69.5 or (lat >= 64 and -55 < lon < -15):
            t = "plains"   # tundra / ice-free polar lowlands read as cold plains
        else:
            t = "plains"
        votes[t] = votes.get(t, 0) + 1
    return max(votes.items(), key=lambda kv: kv[1])[0]

for p in provinces:
    g = p["geom"]
    rp = g.representative_point()
    cx, cy = g.centroid.x, g.centroid.y
    if not g.contains(Point(cx, cy)):
        cx, cy = rp.x, rp.y
    lon, lat = unproj(cx, cy)
    # NOTE: provinces are never flipped to 'urban' - cities get their own localized urban districts.
    p.update(cx=cx, cy=cy, lon=lon, lat=lat, terrain=sample_terrain(g))

# ---------------- province naming ----------------
from shapely.strtree import STRtree
prov_geoms = [p["geom"] for p in provinces]
tree = STRtree(prov_geoms)

def find_prov(pt):
    for i in tree.query(pt):
        if prov_geoms[i].contains(pt) or prov_geoms[i].distance(pt) < 0.3:
            return int(i)
    # nearest
    d = [(prov_geoms[i].distance(pt), i) for i in range(len(prov_geoms))]
    return int(min(d)[1])

for c in places:
    c["x"], c["y"] = proj(c["lon"], c["lat"])
    c["prov"] = find_prov(Point(c["x"], c["y"]))

by_prov_places = {}
for c in sorted(places, key=lambda c: (-int(c["capital"]), -c["pop"])):
    by_prov_places.setdefault(c["prov"], []).append(c)

country_prov_count = {}
for p in provinces:
    country_prov_count[p["ci"]] = country_prov_count.get(p["ci"], 0) + 1

def direction(p, c):
    cg = c["geom"]
    ccx, ccy = cg.centroid.x, cg.centroid.y
    dx, dy = p["cx"] - ccx, p["cy"] - ccy
    if math.hypot(dx, dy) < 3:
        return "Central"
    ang = math.degrees(math.atan2(-dy, dx))  # y down
    dirs = ["Eastern", "North-Eastern", "Northern", "North-Western", "Western", "South-Western", "Southern", "South-Eastern"]
    return dirs[int(((ang + 22.5) % 360) // 45)]

used_names = set()
for i, p in enumerate(provinces):
    c = countries[p["ci"]]
    if country_prov_count[p["ci"]] == 1:
        name = c["short"]
    else:
        cands = by_prov_places.get(i, [])
        if cands:
            name = cands[0]["name"] + " Province"
        else:
            name = direction(p, c) + " " + c["short"]
    base = name; k = 2
    while name in used_names:
        name = f"{base} {k}"; k += 1
    used_names.add(name)
    p["name"] = name
    p["id"] = f"p{i+1}"

# ---------------- ocean zones ----------------
land_prep = prep(land_union)
shelf_sources = [q for q in polys_of(land_union) if q.area >= 12.0]
shelf = unary_union(shelf_sources).buffer(22.0, quad_segs=4)  # ~2.2 degrees coastal shelf
world_box = box(0, 0, MAP_W, MAP_H)
ocean_area = fix(world_box.difference(land_union))

def sea_name(lon, lat):
    if lat < -50:
        return "Southern Ocean"
    if lat > 66:
        return "Arctic Ocean"
    # specific seas
    if 30 <= lon <= 46 and 12 <= lat <= 30: return "Red Sea"
    if 48 <= lon <= 57 and 23 <= lat <= 30.5: return "Persian Gulf"
    if -98 <= lon <= -80 and 18 <= lat <= 30.5: return "Gulf of Mexico"
    if -88 <= lon <= -60 and 9 <= lat <= 22: return "Caribbean Sea"
    if 0 <= lon <= 42 and 30 <= lat <= 46: return "Mediterranean Sea"
    if 27 <= lon <= 42 and 41 <= lat <= 47.5: return "Black Sea"
    if -6 <= lon <= 12 and 50 <= lat <= 61: return "North Sea"
    if 10 <= lon <= 30 and 53.5 <= lat <= 66: return "Baltic Sea"
    if 127 <= lon <= 142 and 33 <= lat <= 52: return "Sea of Japan"
    if 117 <= lon <= 127 and 24 <= lat <= 41: return "Yellow & East China Sea"
    if 105 <= lon <= 121 and 3 <= lat <= 23: return "South China Sea"
    if 32 <= lon <= 77 and 5 <= lat <= 25.5: return "Arabian Sea"
    if 78 <= lon <= 99 and 5 <= lat <= 22: return "Bay of Bengal"
    if -180 <= lon <= -140 and 50 <= lat <= 66: return "Bering Sea & Gulf of Alaska"
    if 140 <= lon <= 157 and -25 <= lat <= -10: return "Coral Sea"
    if -10 <= lon <= 10 and 56 <= lat <= 70: return "Norwegian Sea"
    if lon < -25 or lon > 150:
        hemi = "North" if lat >= 0 else "South"
        if -100 < lon < -25 or lon > 150:
            if lon > 150 or lon < -70:
                return f"{hemi} Pacific"
        return f"{hemi} Atlantic"
    if -25 <= lon <= 150 and lat < 30 and (lon > 20 or lat < 0):
        if 20 <= lon <= 150:
            return "Indian Ocean" if not (lon > 95 and lat > 0) else "Indian Ocean"
    if -80 <= lon <= -25:
        return ("North" if lat >= 0 else "South") + " Atlantic"
    return ("North" if lat >= 0 else "South") + " Pacific"

# Ocean grid: 12 deg lon x 10 deg lat cells, clipped to ocean, split shelf vs deep
zones = []
shelf_prep = prep(shelf)
LON_STEP, LAT_STEP = 12.0, 10.0
lat = LAT_TOP
while lat > LAT_BOT + 1e-6:
    lat2 = max(LAT_BOT, lat - LAT_STEP)
    lon = -180.0
    while lon < 180.0 - 1e-6:
        lon2 = lon + LON_STEP
        x0, y0 = proj(lon, lat); x1, y1 = proj(lon2, lat2)
        cell = box(x0, y0, x1, y1)
        if cell.intersects(ocean_area):
            oc = fix(cell.intersection(ocean_area))
            if not oc.is_empty and oc.area > 4:
                sh = fix(oc.intersection(shelf))
                dp = fix(oc.difference(shelf))
                clon, clat = (lon + lon2) / 2, (lat + lat2) / 2
                nm = sea_name(clon, clat)
                for geom, terr in ((sh, "shallow_ocean"), (dp, "deep_ocean")):
                    if geom is None or geom.is_empty:
                        continue
                    ps = [q for q in polys_of(geom) if q.area > 3]
                    if not ps:
                        continue
                    gg = unary_union(ps)
                    if gg.area < 8:
                        continue
                    rp = gg.representative_point()
                    zones.append(dict(geom=gg, terrain=terr, name=nm, cx=rp.x, cy=rp.y))
        lon = lon2
    lat = lat2

# merge tiny deep/shallow pieces? keep simple.

# ---------------- serialize ----------------
SIMPLIFY_LAND = 0.35
SIMPLIFY_OCEAN = 0.6

def ring_coords(ring, prec=1):
    pts = []
    for x, y in ring.coords:
        q = (round(x, prec), round(y, prec))
        if not pts or pts[-1] != q:
            pts.append(q)
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return [[a, b] for a, b in pts]

def geom_to_polys(g, tol, prec=1):
    g2 = g.simplify(tol, preserve_topology=True)
    out = []
    for q in polys_of(g2):
        if q.area < 0.4:
            continue
        rings = [ring_coords(q.exterior, prec)]
        if len(rings[0]) < 3:
            continue
        for h in q.interiors:
            r = ring_coords(h, prec)
            if len(r) >= 3:
                rings.append(r)
        out.append(rings)
    return out

TERRAINS = {
    "plains":        {"label": "Plains",        "move": 1.0,  "defense": 1.0,  "color": "#5d7a45"},
    "mountains":     {"label": "Mountains",     "move": 0.5,  "defense": 1.5,  "color": "#8a7a6a"},
    "forests":       {"label": "Forests",       "move": 0.75, "defense": 1.25, "color": "#2f5a3a"},
    "deserts":       {"label": "Deserts",       "move": 0.7,  "defense": 0.9,  "color": "#b39a5e"},
    "urban":         {"label": "Urban",         "move": 0.85, "defense": 1.4,  "color": "#8c8f99"},
    "shallow_ocean": {"label": "Shallow Ocean", "move": 1.0,  "defense": 1.1,  "color": "#1f5f86"},
    "deep_ocean":    {"label": "Deep Ocean",    "move": 1.2,  "defense": 1.0,  "color": "#0b2a45"},
}

city_pts = [(c["x"], c["y"], c["name"]) for c in cities]
def nearest_cities(x, y, k=3):
    d = sorted(city_pts, key=lambda q: (q[0]-x)**2 + (q[1]-y)**2)[:k]
    return [q[2] for q in d]

prov_out = []
for i, p in enumerate(provinces):
    c = countries[p["ci"]]
    near = []
    prov_out.append({
        "id": p["id"], "n": p["name"], "c": c["a3"], "cn": c["short"], "t": p["terrain"],
        "x": round(p["cx"], 1), "y": round(p["cy"], 1),
        "a": round(p["geom"].area, 1),
        "nc": nearest_cities(p["cx"], p["cy"]),
        "p": geom_to_polys(p["geom"], SIMPLIFY_LAND),
    })
prov_out = [p for p in prov_out if p["p"]]

# cities output
cities_out = []
valid_ids = {p["id"] for p in prov_out}
for k, c in enumerate(cities):
    pi = c["prov"]
    cities_out.append({
        "n": c["name"], "cn": c["country"], "cap": c["capital"], "pop": c["pop"],
        "lat": round(c["lat"], 3), "lon": round(c["lon"], 3),
        "x": round(c["x"], 1), "y": round(c["y"], 1),
        "p": provinces[pi]["id"],
    })

# ---------------- localized urban districts around major cities ----------------
# Each major city gets a compact organic urban footprint sized by population, clipped to land.
def urban_district(cx, cy, pop, seed):
    rng = random.Random(seed)
    r = 2.4 + 5.2 * math.sqrt(max(pop, 50000) / 3.7e7)
    r = max(2.6, min(r, 8.0))
    n = 22
    phase = [rng.uniform(0, math.tau) for _ in range(3)]
    amp = [rng.uniform(0.05, 0.13) for _ in range(3)]
    sx, sy = rng.uniform(0.85, 1.25), rng.uniform(0.8, 1.15)
    rot = rng.uniform(0, math.pi)
    pts = []
    for k in range(n):
        a = math.tau * k / n
        rr = r * (1 + sum(amp[j] * math.sin((j + 2) * a + phase[j]) for j in range(3)))
        px, py = rr * math.cos(a) * sx, rr * math.sin(a) * sy
        pts.append((cx + px * math.cos(rot) - py * math.sin(rot), cy + px * math.sin(rot) + py * math.cos(rot)))
    poly = fix(Polygon(pts).buffer(0))
    return poly

urban_out = []
district_geoms = []
for k, c in enumerate(cities):
    d = urban_district(c["x"], c["y"], c["pop"], seed=hash(c["name"]) % 100000 + k)
    d = fix(d.intersection(land_union))
    if d is None or d.is_empty:
        continue
    # avoid heavy overlaps: subtract earlier (larger) districts
    if district_geoms:
        d = fix(d.difference(unary_union(district_geoms)))
    parts = [q for q in polys_of(d) if q.area > 0.8]
    if not parts:
        continue
    cp = Point(c["x"], c["y"])
    keep = [q for q in parts if q.distance(cp) < 0.5] or [max(parts, key=lambda q: q.area)]
    d = unary_union(keep)
    district_geoms.append(d)
    pi = c["prov"]
    urban_out.append({
        "n": c["name"], "c": countries[provinces[pi]["ci"]]["a3"], "p": provinces[pi]["id"],
        "x": round(c["x"], 1), "y": round(c["y"], 1), "pop": c["pop"],
        "g": geom_to_polys(d, 0.12),
    })
urban_out = [u for u in urban_out if u["g"]]

# ---------------- political colors (curated + graph coloring so neighbours differ) ----------------
def hex2rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def rgb2hex(t):
    return "#%02x%02x%02x" % tuple(max(0, min(255, int(round(v)))) for v in t)
def darken(h, f=0.46):
    return rgb2hex(tuple(v * f for v in hex2rgb(h)))
def lighten(h, f=0.45):
    return rgb2hex(tuple(v + (255 - v) * f for v in hex2rgb(h)))

FIXED = {
    "USA": "#2b6fd6", "RUS": "#c93636", "CHN": "#e0922a",
    "CAN": "#d65a8a", "MEX": "#3aa655", "GBR": "#7b4fc9", "FRA": "#3f5fb5",
    "DEU": "#5d6670", "IND": "#e07b39", "BRA": "#2e9e5b", "JPN": "#d94f7a",
    "AUS": "#2aa7a0", "ITA": "#6aa84f", "ESP": "#c9a227", "TUR": "#b5474f",
    "IRN": "#4f9d69", "SAU": "#3c8f5a", "UKR": "#d6c23a", "POL": "#c2566f",
    "KOR": "#4a7fd1", "PRK": "#8c3b3b", "PAK": "#3f8f4f", "EGY": "#c2a14a",
    "ZAF": "#3b9aa8", "ARG": "#6fb3d9", "IDN": "#b5563a", "ISR": "#5b8fd6",
    "KAZ": "#4fb0c6", "NGA": "#4caf50",
}
PALETTE = ["#8e6cc9", "#c97b4a", "#4aa3c9", "#b5c94a", "#c94a9e", "#4ac98e", "#c9b04a",
           "#6c8ec9", "#c96c6c", "#7fc94a", "#a04ac9", "#4ac9c0", "#c98e4a", "#8ec96c",
           "#c94a6c", "#4a6cc9", "#b0c96c", "#c96cb0"]

by_a3 = {c["a3"]: c for c in countries}
# adjacency via buffered boundaries
adj = {c["a3"]: set() for c in countries}
geoms_list = [c["geom"] for c in countries]
ctree = STRtree(geoms_list)
for i, c in enumerate(countries):
    gi = c["geom"].buffer(1.2)
    for j in ctree.query(gi):
        j = int(j)
        if j <= i:
            continue
        if gi.intersects(countries[j]["geom"].buffer(1.2)):
            adj[c["a3"]].add(countries[j]["a3"])
            adj[countries[j]["a3"]].add(c["a3"])

pol = {}
# sovereign inheritance: US, Russian, Chinese dependencies share the sovereign colour
for c in countries:
    sov = c.get("sov")
    if c["a3"] in FIXED:
        pol[c["a3"]] = FIXED[c["a3"]]
    elif sov in ("US1", "RU1", "CH1"):
        sov = {"US1": "USA", "RU1": "RUS", "CH1": "CHN"}[sov]
        pol[c["a3"]] = FIXED[sov]
order = sorted(countries, key=lambda c: -len(adj[c["a3"]]))
for c in order:
    a = c["a3"]
    if a in pol:
        continue
    used = {pol[n] for n in adj[a] if n in pol}
    pick = next((col for col in PALETTE if col not in used), None)
    if pick is None:
        pick = PALETTE[len(pol) % len(PALETTE)]
    pol[a] = pick

# countries output
country_to_provs = {}
for p in prov_out:
    country_to_provs.setdefault(p["c"], []).append(p["id"])
countries_out = []
for ci, c in enumerate(countries):
    ids = country_to_provs.get(c["a3"], [])
    if not ids:
        continue
    # label at centroid of largest polygon part
    parts = polys_of(c["geom"])
    big = max(parts, key=lambda q: q.area)
    rp = big.centroid if big.contains(big.centroid) else big.representative_point()
    minx, miny, maxx, maxy = big.bounds
    countries_out.append({
        "c": c["a3"], "n": c["short"], "x": round(rp.x, 1), "y": round(rp.y, 1),
        "w": round(maxx - minx, 1), "h": round(maxy - miny, 1),
        "a": round(c["geom"].area, 1), "lr": c["labelrank"], "np": len(ids),
        "col": pol.get(c["a3"], "#888888"), "dark": darken(pol.get(c["a3"], "#888888")),
        "lite": lighten(pol.get(c["a3"], "#888888")),
        "p": geom_to_polys(c["geom"], SIMPLIFY_LAND),
    })

ocean_out = []
for k, z in enumerate(zones):
    ocean_out.append({
        "id": f"s{k+1}", "n": z["name"] + (" (Coastal)" if z["terrain"] == "shallow_ocean" else " (Open)"),
        "t": z["terrain"], "x": round(z["cx"], 1), "y": round(z["cy"], 1),
        "p": geom_to_polys(z["geom"], SIMPLIFY_OCEAN),
        "nc": nearest_cities(z["cx"], z["cy"]),
    })
ocean_out = [z for z in ocean_out if z["p"]]

# lakes for drawing (visual only)
lakes_out = []
for g in lakes:
    lakes_out.extend(geom_to_polys(g, 0.5))

meta = {"width": MAP_W, "height": MAP_H, "latTop": LAT_TOP, "latBottom": LAT_BOT, "scale": SCALE,
        "source": "Natural Earth 1:50m (public domain). Original Voronoi province subdivisions.",
        "terrains": TERRAINS}

def dump(name, obj):
    path = os.path.join(OUT, name)
    with open(path, "w") as f:
        json.dump(obj, f, separators=(",", ":"), ensure_ascii=False)
    print(name, os.path.getsize(path) // 1024, "KB")

dump("provinces.json", {"meta": meta, "provinces": prov_out})
dump("countries.json", {"countries": countries_out})
dump("cities.json", {"cities": cities_out})
dump("ocean.json", {"zones": ocean_out, "lakes": lakes_out})
dump("urban.json", {"districts": urban_out})

from collections import Counter
print("terrain counts", Counter(p["t"] for p in prov_out))
print("ocean zones", Counter(z["t"] for z in ocean_out))
print("cities", len(cities_out), "countries", len(countries_out), "provinces", len(prov_out), "urban districts", len(urban_out))

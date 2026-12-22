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
                          pop=int(p["POP_EST"] or 0), geom=g, labelrank=p["LABELRANK"]))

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

# ---------------- terrain ----------------
# (lon_min, lon_max, lat_min, lat_max, terrain, weight)  -- weight lets stronger features win overlaps
REGIONS = [
    # deserts
    (-17, 34, 16, 31.5, "deserts", 3), (34, 36.5, 21, 31.5, "deserts", 3),
    (35, 59.5, 13, 31.8, "deserts", 3), (43, 62, 25, 36.5, "deserts", 2),
    (52, 67, 36.5, 45.5, "deserts", 2), (68, 76.5, 24, 30.5, "deserts", 2),
    (76, 91, 36.5, 42.5, "deserts", 3), (90, 114, 37.5, 46.5, "deserts", 3),
    (57, 66, 25, 31.5, "deserts", 2), (61, 67, 29, 33, "deserts", 2),
    (11.5, 26.5, -29.5, -18, "deserts", 3), (11.5, 15.5, -29, -17, "deserts", 3),
    (-71.5, -68, -28, -17.5, "deserts", 3), (-69.5, -65.5, -40, -28, "deserts", 2),
    (-116, -103, 25.5, 37.5, "deserts", 2), (-116.5, -112.5, 31, 37, "deserts", 2),
    (114, 144, -31.5, -18.5, "deserts", 3), (37, 50.5, 3, 12.5, "deserts", 2),
    (66.5, 75, 38.5, 44, "deserts", 2), (-71, -66, -50, -40, "deserts", 2),
    (44, 50, 5, 12, "deserts", 2), (34.5, 36, 28, 31.5, "deserts", 3),
    # mountains
    (-124, -104.5, 33, 60, "mountains", 3), (-150, -125, 55, 69, "mountains", 3),
    (-140, -129, 55, 61, "mountains", 3), (-80.5, -62.5, 6, 12.5, "mountains", 2),
    (-79.5, -66.5, -18, 6, "mountains", 3), (-73.5, -66.5, -40, -18, "mountains", 3),
    (-74.5, -68.5, -55, -40, "mountains", 3), (5.5, 16.5, 44, 48, "mountains", 4),
    (6, 16, 45.5, 47.5, "mountains", 4), (72, 96.5, 27, 36.5, "mountains", 4),
    (66, 76, 33, 39.5, "mountains", 4), (78, 100, 28.5, 37.5, "mountains", 3),
    (39.5, 49.5, 39.5, 43.5, "mountains", 4), (57.5, 62.5, 51, 67.5, "mountains", 3),
    (-9.5, 11, 29.5, 36.5, "mountains", 3), (44, 53, 27.5, 36.5, "mountains", 3),
    (5, 18, 59, 70.5, "mountains", 3), (34.5, 43, 4, 15.5, "mountains", 3),
    (-106.5, -96.5, 17, 24.5, "mountains", 2), (-93.5, -88.5, 13.5, 17.5, "mountains", 2),
    (137, 141, 34.5, 38.5, "mountains", 3), (166, 178.5, -46.5, -40.5, "mountains", 3),
    (19, 26.5, 44.5, 48, "mountains", 3), (42.5, 48, 41.5, 43.5, "mountains", 4),
    (92, 101, 21, 29, "mountains", 2), (20, 30, 41, 44.5, "mountains", 2),
    (29, 41.5, 36.5, 41.5, "mountains", 3), (60, 72, 33, 38, "mountains", 2),
    (-83.5, -78, 35, 39.5, "mountains", 2), (12, 20, 62, 68, "mountains", 3),
    (85, 100, 46, 52.5, "mountains", 2), (86, 120, 48, 56, "mountains", 2),
    (128, 142, 60, 68, "mountains", 2), (155, 163, 52, 61, "mountains", 2),
    (67, 76, 36, 40, "mountains", 3), (35, 37.5, 33, 34.5, "mountains", 2),
    (43.5, 45.5, 12.5, 16, "mountains", 3), (-3, 3, 42.3, 43.3, "mountains", 3),
    # forests
    (-75, -47, -15, 5.5, "forests", 2), (-79, -66, -4, 3, "forests", 2),
    (11, 30.5, -5.5, 4.5, "forests", 2), (95, 141, -9, 8, "forests", 2),
    (92, 109.5, 8, 25, "forests", 1), (60, 165, 52, 67.5, "forests", 2),
    (30, 60, 56, 66.5, "forests", 2), (-135, -58, 49.5, 62, "forests", 2),
    (5, 30, 58, 67, "forests", 2), (-92, -67, 32, 47.5, "forests", 1),
    (-125, -120, 40, 55, "forests", 1), (-85, -74, 0, 15, "forests", 1),
    (10, 25, 44, 52, "forests", 1), (21, 32, -4, 4, "forests", 2),
    (140, 146, -43.5, -40.5, "forests", 1), (166, 178, -47, -35, "forests", 1),
    (-130, -123, 49, 60, "forests", 2), (73, 77.5, 8, 15, "forests", 1),
    (-56, -48, -28, -20, "forests", 1), (36, 41, -12, -2, "forests", 1),
    (-90, -82, 10, 17, "forests", 1), (100, 108, -3, 6, "forests", 2),
]

def classify(lon, lat):
    best, bw = None, -1
    for (a, b, c, d, t, w) in REGIONS:
        if a <= lon <= b and c <= lat <= d and w > bw:
            best, bw = t, w
    if best:
        return best
    # high-latitude tundra reads as plains; default plains
    return "plains"

# urban: provinces containing a megacity/large city or a major capital
urban_pts = []
for c in places:
    if c["pop"] >= 3000000 or (c["capital"] and c["pop"] >= 1500000):
        x, y = proj(c["lon"], c["lat"])
        urban_pts.append(Point(x, y))

for p in provinces:
    g = p["geom"]
    rp = g.representative_point()
    cx, cy = g.centroid.x, g.centroid.y
    if not g.contains(Point(cx, cy)):
        cx, cy = rp.x, rp.y
    lon, lat = unproj(cx, cy)
    t = classify(lon, lat)
    gp = prep(g)
    if g.area < 9000 and any(gp.contains(u) for u in urban_pts):
        t = "urban"
    p.update(cx=cx, cy=cy, lon=lon, lat=lat, terrain=t)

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

from collections import Counter
print("terrain counts", Counter(p["t"] for p in prov_out))
print("ocean zones", Counter(z["t"] for z in ocean_out))
print("cities", len(cities_out), "countries", len(countries_out), "provinces", len(prov_out))

#!/usr/bin/env python3
"""Build ocean/sea label positions (and named marine areas) from Natural Earth
50m geography marine polygons (public domain). Output: data/sea_labels.json"""
import json, os
from shapely.geometry import shape
from shapely.ops import polylabel

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
RAW = os.path.join(ROOT, "raw"); OUT = os.path.join(ROOT, "data")
SCALE, LAT_TOP = 10.0, 84.0
px = lambda lon: round((lon + 180.0) * SCALE, 1)
py = lambda lat: round((LAT_TOP - lat) * SCALE, 1)

# tier: 0 = major oceans (always), 1 = major seas, 2 = regional seas, 3 = minor seas/gulfs/straits
TIER = {
    "Arctic Ocean": 0, "SOUTHERN OCEAN": 0, "North Atlantic Ocean": 0, "North Pacific Ocean": 0,
    "South Pacific Ocean": 0, "INDIAN OCEAN": 0, "South Atlantic Ocean": 0,
    "North Sea": 1, "Baltic Sea": 1, "Bering Sea": 1,
}
RENAME = {
    "SOUTHERN OCEAN": "Southern Ocean", "INDIAN OCEAN": "Indian Ocean",
    "North Atlantic Ocean": "Atlantic Ocean", "South Atlantic Ocean": "Atlantic Ocean",
    "North Pacific Ocean": "Pacific Ocean", "South Pacific Ocean": "Pacific Ocean",
    "Bahía de Campeche": "Bay of Campeche", "Golfo de California": "Gulf of California",
    "Golfo de Panamá": "Gulf of Panama", "Golfo San Jorge": "San Jorge Gulf",
}
SKIP = {"Luzon Strait", "Scotia Sea", "Drake Passage", "Great Barrier Reef", "Inner Seas", "Inner Sea",
        "The North Western Passages", "Strait of Gibraltar", "Amazon River", "Yangtze River", "Columbia River"}
# manual label nudges (lon, lat) where the pole of inaccessibility sits awkwardly
NUDGE = {
    "Mediterranean Sea": (17.5, 34.3),
    "Arctic Ocean": (-40.0, 81.0),
    "Southern Ocean": (-20.0, -63.5),
    "North Atlantic Ocean": (-40.0, 36.0),
    "South Atlantic Ocean": (-15.0, -27.0),
}

g = json.load(open(os.path.join(RAW, "ne_50m_geography_marine_polys.geojson")))
labels, areas = [], []
for f in g["features"]:
    p = f["properties"]
    name = p["name"]
    if p["featurecla"] == "river" or name in SKIP:
        continue
    geom = shape(f["geometry"])
    parts = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    parts = [q for q in parts if q.area > 0.5]
    if not parts:
        continue
    tier = TIER.get(name, min(p["scalerank"], 3))
    disp = RENAME.get(name, name)
    # named area rings (for naming tapped sea zones), simplified
    simp = geom.simplify(0.15, preserve_topology=True)
    sparts = list(simp.geoms) if simp.geom_type == "MultiPolygon" else [simp]
    areas.append({"n": disp, "r": [[[round(x, 2), round(y, 2)] for x, y in q.exterior.coords] for q in sparts]})
    parts.sort(key=lambda q: -q.area)
    for i, q in enumerate(parts[:2]):
        if i == 1 and not (tier == 0 or name == "Bering Sea"):
            continue
        if i == 1 and q.area < parts[0].area * 0.15:
            continue
        try:
            pt = polylabel(q, 0.1)
        except Exception:
            pt = q.representative_point()
        lon, lat = pt.x, pt.y
        if name in NUDGE and i == 0:
            lon, lat = NUDGE[name]
        if lat < -57.5 or lat > 83.5:
            continue
        labels.append({"n": disp, "x": px(lon), "y": py(lat), "t": tier, "k": p["featurecla"]})

labels.sort(key=lambda l: (l["t"], l["n"]))
json.dump({"labels": labels, "areas": areas}, open(os.path.join(OUT, "sea_labels.json"), "w"), separators=(",", ":"), ensure_ascii=False)
print("labels", len(labels), "areas", len(areas), os.path.getsize(os.path.join(OUT, "sea_labels.json")) // 1024, "KB")
for l in labels:
    print(l["t"], l["n"], l["x"], l["y"])

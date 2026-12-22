#!/usr/bin/env python3
"""
Operation Cold War - route network builder.

Generates ../data/routes.json:
  - overland road network between adjacent land provinces (primary trunk corridors
    between major city hubs + secondary regional roads), with every road polyline
    verified to stay on land
  - ports / embarkation points on coastal provinces
  - maritime travel lanes (port approaches, coastal feeders, deep-ocean corridors
    through the world's canals and straits), verified to stay on water

Usage:  python scripts/build_routes.py
"""
import json, math, os, heapq, sys
import numpy as np
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely.validation import make_valid
from shapely.prepared import prep
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = '/workspace/operation-cold-war'
DATA = os.path.join(ROOT, "data")

LAT_TOP, SCALE = 84.0, 10.0
def proj(lon, lat):
    return ((lon + 180.0) * SCALE, (LAT_TOP - lat) * SCALE)

def polys_of(g):
    if g is None or g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if hasattr(g, "geoms"):
        out = []
        for gg in g.geoms:
            out.extend(polys_of(gg))
        return out
    return []

def load_polys(polys):
    out = []
    for poly in polys:
        g = Polygon(poly[0], poly[1:])
        if not g.is_valid:
            g = make_valid(g)
        out.extend(p for p in polys_of(g) if p.area > 0.05)
    return out

prov_data = json.load(open(os.path.join(DATA, "provinces.json")))
provinces = prov_data["provinces"]
meta = prov_data["meta"]
MAP_W, MAP_H = meta["width"], meta["height"]
cities = json.load(open(os.path.join(DATA, "cities.json")))["cities"]
ocean = json.load(open(os.path.join(DATA, "ocean.json")))
terrains = meta["terrains"]

prov_by_id = {p["id"]: p for p in provinces}

# ---------------- raster masks (2 px per map unit) ----------------
F = 2
RW, RH = int(MAP_W * F), int(MAP_H * F)

def rasterize(geoms):
    img = Image.new("L", (RW, RH), 0)
    d = ImageDraw.Draw(img)
    for g in geoms:
        for p in polys_of(g):
            d.polygon([(x * F, y * F) for x, y in p.exterior.coords], fill=255)
            for h in p.interiors:
                d.polygon([(x * F, y * F) for x, y in h.coords], fill=0)
    return np.array(img) > 0

pieces = []          # province pieces
piece_prov = []
for p in provinces:
    for g in load_polys(p["p"]):
        pieces.append(g)
        piece_prov.append(p["id"])
land_union = unary_union(pieces)
land_mask = rasterize([land_union])
print("pieces", len(pieces), "land px", land_mask.sum(), file=sys.stderr)

def mask_at(mask, x, y):
    ix, iy = int(x * F), int(y * F)
    if ix < 0 or iy < 0 or ix >= RW or iy >= RH:
        return False
    return bool(mask[iy, ix])

def seg_samples(a, b, step=0.25):
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    n = max(1, int(L / step))
    return [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]


# ---------------- piece labels + land adjacency (raster) ----------------
from scipy import ndimage

lab = np.zeros((RH, RW), dtype=np.int32)
order = sorted(range(len(pieces)), key=lambda i: -pieces[i].area)  # small pieces win overlaps
for i in order:
    p = pieces[i]
    img = Image.new("L", (RW, RH), 0)
    dd = ImageDraw.Draw(img)
    dd.polygon([(x * F, y * F) for x, y in p.exterior.coords], fill=1)
    for hh in p.interiors:
        dd.polygon([(x * F, y * F) for x, y in hh.coords], fill=0)
    lab[np.array(img) > 0] = i + 1
lab[~land_mask] = 0
for _ in range(80):  # fill sliver gaps between simplified province edges with nearest piece
    empty = land_mask & (lab == 0)
    if not empty.any():
        break
    new = lab.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy == 0 and dx == 0:
                continue
            sh = np.zeros_like(lab)
            ys0, ys1 = max(0, dy), RH + min(0, dy)
            xs0, xs1 = max(0, dx), RW + min(0, dx)
            sh[ys0:ys1, xs0:xs1] = lab[ys0 - dy:ys1 - dy, xs0 - dx:xs1 - dx]
            m = empty & (new == 0) & (sh > 0)
            new[m] = sh[m]
    lab = new

contact = {}  # (i, j) -> list of pixel coords
for dy, dx in ((1, 0), (0, 1), (1, 1), (1, -1)):
    a = lab[:RH - dy, :RW - dx] if dx >= 0 else lab[:RH - dy, -dx:]
    b = lab[dy:, dx:] if dx >= 0 else lab[dy:, :RW + dx]
    ys, xs = np.nonzero((a > 0) & (b > 0) & (a != b))
    for y, x in zip(ys, xs):
        u, v = int(a[y, x]) - 1, int(b[y, x]) - 1
        key = (min(u, v), max(u, v))
        contact.setdefault(key, []).append((x + dx / 2, y + dy / 2))
print("adjacent piece pairs", len(contact), file=sys.stderr)

land_cc, n_cc = ndimage.label(land_mask, structure=np.ones((3, 3)))

# ---------------- nodes (province centres / city hubs) ----------------
cities_by_prov = {}
for c in cities:
    cities_by_prov.setdefault(c["p"], []).append(c)

def piece_index_at(x, y):
    ix, iy = int(x * F), int(y * F)
    if 0 <= ix < RW and 0 <= iy < RH and lab[iy, ix] > 0:
        return int(lab[iy, ix]) - 1
    return None

def pole(g):
    # coarse pole of inaccessibility
    best = None
    minx, miny, maxx, maxy = g.bounds
    for n in (14,):
        for i in range(n + 1):
            for j in range(n + 1):
                x = minx + (maxx - minx) * i / n
                y = miny + (maxy - miny) * j / n
                pt = Point(x, y)
                if g.contains(pt):
                    d = g.boundary.distance(pt)
                    if best is None or d > best[0]:
                        best = (d, x, y)
    if best is None:
        rp = g.representative_point()
        return (rp.x, rp.y)
    return (best[1], best[2])

piece_area = [g.area for g in pieces]
main_piece = {}
for i, pid in enumerate(piece_prov):
    if pid not in main_piece or piece_area[i] > piece_area[main_piece[pid]]:
        main_piece[pid] = i

node_of_piece = {}   # piece -> node index
nodes = []           # dict(x, y, piece, prov, hub, name)
piece_city = {}
for pid, cs in cities_by_prov.items():
    for c in sorted(cs, key=lambda c: -(c.get("pop") or 0)):
        pi = piece_index_at(c["x"], c["y"])
        if pi is None or piece_prov[pi] != pid:
            # city marker slightly off its polygon: find nearest piece of the province
            cands = [i for i, q in enumerate(piece_prov) if q == pid]
            if not cands:
                continue
            pi = min(cands, key=lambda i: pieces[i].distance(Point(c["x"], c["y"])))
            if pieces[pi].distance(Point(c["x"], c["y"])) > 6:
                continue
        if pi not in piece_city:
            piece_city[pi] = c

prov_has_city_piece = {}
for pi in piece_city:
    prov_has_city_piece.setdefault(piece_prov[pi], set()).add(pi)

for i, pid in enumerate(piece_prov):
    if i in piece_city:
        c = piece_city[i]
        x, y = c["x"], c["y"]
        if piece_index_at(x, y) != i:
            x, y = pole(pieces[i])
        nodes.append({"x": x, "y": y, "piece": i, "prov": pid, "hub": True, "name": c["n"], "pop": c.get("pop") or 0, "cap": c.get("cap", False)})
        node_of_piece[i] = len(nodes) - 1
    elif main_piece[pid] == i and pid not in prov_has_city_piece:
        x, y = pole(pieces[i])
        nodes.append({"x": x, "y": y, "piece": i, "prov": pid, "hub": False, "name": prov_by_id[pid]["n"]})
        node_of_piece[i] = len(nodes) - 1
print("nodes", len(nodes), "hubs", sum(n["hub"] for n in nodes), file=sys.stderr)

# ---------------- land A* ----------------
# terrain cost
terr_cost = np.ones((RH, RW), dtype=np.float32)
for p in provinces:
    cst = {"plains": 1.0, "forests": 1.2, "deserts": 1.25, "mountains": 1.7}.get(p["t"], 1.0)
    if cst == 1.0:
        continue
    img = Image.new("L", (RW, RH), 0)
    dd = ImageDraw.Draw(img)
    for g in load_polys(p["p"]):
        dd.polygon([(x * F, y * F) for x, y in g.exterior.coords], fill=1)
    terr_cost[np.array(img) > 0] = cst

NB = [(-1, 0, 1), (1, 0, 1), (0, -1, 1), (0, 1, 1), (-1, -1, 1.4142), (-1, 1, 1.4142), (1, -1, 1.4142), (1, 1, 1.4142)]

def astar(mask, cost, start, goal, bbox, extra=None):
    """start/goal: (x,y) pixels; bbox: (x0,y0,x1,y1) inclusive pixel bounds. returns pixel path or None"""
    x0, y0, x1, y1 = bbox
    sx, sy = start
    gx, gy = goal
    W = x1 - x0 + 1
    INF = float("inf")
    dist = {}
    prev = {}
    h = lambda x, y: math.hypot(x - gx, y - gy)
    pq = [(h(sx, sy), 0.0, sx, sy)]
    dist[(sx, sy)] = 0.0
    found = False
    while pq:
        f, dcur, x, y = heapq.heappop(pq)
        if dcur > dist.get((x, y), INF):
            continue
        if (x, y) == (gx, gy):
            found = True
            break
        for dx, dy, w in NB:
            nx, ny = x + dx, y + dy
            if nx < x0 or ny < y0 or nx > x1 or ny > y1 or not mask[ny, nx]:
                continue
            if dx and dy and not (mask[y, nx] and mask[ny, x]):
                continue  # no diagonal squeeze through corners
            nd = dcur + w * float(cost[ny, nx])
            if nd < dist.get((nx, ny), INF):
                dist[(nx, ny)] = nd
                prev[(nx, ny)] = (x, y)
                heapq.heappush(pq, (nd + h(nx, ny), nd, nx, ny))
    if not found:
        return None
    path = [(gx, gy)]
    while path[-1] != (sx, sy):
        path.append(prev[path[-1]])
    return path[::-1]

def nearest_valid(mask, x, y, allowed=None, rmax=12):
    if mask[y, x] and (allowed is None or allowed[y, x]):
        return (x, y)
    for r in range(1, rmax + 1):
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if max(abs(dx), abs(dy)) != r:
                    continue
                nx, ny = x + dx, y + dy
                if 0 <= nx < RW and 0 <= ny < RH and mask[ny, nx] and (allowed is None or allowed[ny, nx]):
                    return (nx, ny)
    return None

def px(pt):
    return (min(RW - 1, max(0, int(pt[0] * F))), min(RH - 1, max(0, int(pt[1] * F))))

def to_map(path):
    return [((x + 0.5) / F, (y + 0.5) / F) for x, y in path]

# ---------------- node adjacency through non-node pieces ----------------
import collections
padj = collections.defaultdict(set)
for (i, j) in contact:
    padj[i].add(j)
    padj[j].add(i)

# pieces reachable from each node without passing another node
node_pieces = set(node_of_piece.keys())
owner = {}  # non-node piece -> node piece that claims it (same landmass connection)
for np_ in node_pieces:
    stack = [np_]
    seen = {np_}
    while stack:
        cur = stack.pop()
        for nb in padj[cur]:
            if nb in seen or nb in node_pieces:
                continue
            seen.add(nb)
            stack.append(nb)
            owner.setdefault(nb, np_)

node_links = {}  # (na, nb) node indices -> list of pieces chain
def node_for_piece(pc):
    if pc in node_of_piece:
        return node_of_piece[pc]
    if pc in owner:
        return node_of_piece[owner[pc]]
    return None

for (i, j), pts in contact.items():
    a, b = node_for_piece(i), node_for_piece(j)
    if a is None or b is None or a == b:
        continue
    key = (min(a, b), max(a, b))
    if key not in node_links:
        node_links[key] = (i, j, pts)
print("node links", len(node_links), file=sys.stderr)

par = list(range(len(nodes)))
def find(x):
    while par[x] != x:
        par[x] = par[par[x]]
        x = par[x]
    return x
for (a, b) in node_links:
    par[find(a)] = find(b)
comps = collections.Counter(find(i) for i in range(len(nodes)))
print("node components", len(comps), sorted(comps.values())[-12:], file=sys.stderr)

# ---------------- road geometry ----------------
def path_on_land(a, b, allowed_pieces=None, margin=40):
    pa, pb = px(a), px(b)
    allowed = None
    mask = land_mask
    if allowed_pieces is not None:
        allowed = np.isin(lab, [p + 1 for p in allowed_pieces])
        # dilate allowed by 2 px to bridge rasterization slivers, but keep on land
        allowed = ndimage.binary_dilation(allowed, iterations=2) & land_mask
        mask = allowed
    sa = nearest_valid(mask, *pa)
    sb = nearest_valid(mask, *pb)
    if sa is None or sb is None:
        return None
    x0 = max(0, min(sa[0], sb[0]) - margin); x1 = min(RW - 1, max(sa[0], sb[0]) + margin)
    y0 = max(0, min(sa[1], sb[1]) - margin); y1 = min(RH - 1, max(sa[1], sb[1]) + margin)
    p = astar(mask, terr_cost, sa, sb, (x0, y0, x1, y1))
    if p is None and allowed_pieces is not None:
        return path_on_land(a, b, None, margin * 2)
    if p is None:
        return None
    return to_map(p)

def line_on_land(pts, tol_water=0):
    bad = 0
    for u, v in zip(pts, pts[1:]):
        for x, y in seg_samples(u, v):
            if not mask_at(land_mask, x, y):
                bad += 1
    return bad

def simplify(pts, tol):
    if len(pts) < 3:
        return pts
    ls = LineString(pts).simplify(tol, preserve_topology=False)
    return list(ls.coords)

def chaikin(pts, iters=2):
    for _ in range(iters):
        if len(pts) < 3:
            return pts
        out = [pts[0]]
        for u, v in zip(pts, pts[1:]):
            out.append((u[0] * 0.75 + v[0] * 0.25, u[1] * 0.75 + v[1] * 0.25))
            out.append((u[0] * 0.25 + v[0] * 0.75, u[1] * 0.25 + v[1] * 0.75))
        out.append(pts[-1])
        pts = out
    return pts

def smooth_on_land(pts):
    base = simplify(pts, 1.2)
    sm = chaikin(base, 2)
    if line_on_land(sm) == 0:
        return sm
    if line_on_land(base) == 0:
        return base
    return pts

prov_pieces = collections.defaultdict(list)
for i, pid in enumerate(piece_prov):
    prov_pieces[pid].append(i)

roads = []
fail = 0
for (a, b), (i, j, pts) in node_links.items():
    na, nb = nodes[a], nodes[b]
    A, B = (na["x"], na["y"]), (nb["x"], nb["y"])
    allowed = set(prov_pieces[na["prov"]]) | set(prov_pieces[nb["prov"]]) | {i, j}
    # include intermediate non-node pieces claimed by either node
    for pc, ow in owner.items():
        if ow in (na["piece"], nb["piece"]):
            allowed.add(pc)
    straight = [A, B]
    if line_on_land(straight) == 0 and math.hypot(B[0] - A[0], B[1] - A[1]) < 400:
        pts_line = straight
    else:
        pts_line = path_on_land(A, B, allowed)
    if pts_line is None:
        fail += 1
        continue
    pts_line = smooth_on_land(pts_line)
    roads.append({"a": a, "b": b, "pts": pts_line})
print("roads", len(roads), "failed", fail, file=sys.stderr)

if os.environ.get("DEBUG_IMG"):
    base = Image.open(os.path.join(DATA, "world_satellite.webp")).convert("RGB").resize((int(MAP_W), int(MAP_H)))
    dr = ImageDraw.Draw(base)
    for r_ in roads:
        dr.line(r_["pts"], fill=(255, 60, 60), width=2)
    for n in nodes:
        col = (255, 255, 0) if n["hub"] else (255, 255, 255)
        dr.ellipse([n["x"] - 2, n["y"] - 2, n["x"] + 2, n["y"] + 2], fill=col)
    base.save("/tmp/roads_dbg.png")

viol = []
for r_ in roads:
    bad = line_on_land(r_["pts"])
    if bad:
        viol.append((bad, nodes[r_["a"]]["name"], nodes[r_["b"]]["name"]))
print("roads crossing water", len(viol), sorted(viol, reverse=True)[:20], file=sys.stderr)

# ---------------- primary trunk corridors ----------------
radj = collections.defaultdict(list)
def plen(pts):
    return sum(math.hypot(v[0] - u[0], v[1] - u[1]) for u, v in zip(pts, pts[1:]))
for idx, r_ in enumerate(roads):
    L = plen(r_["pts"])
    r_["len"] = L
    radj[r_["a"]].append((r_["b"], L, idx))
    radj[r_["b"]].append((r_["a"], L, idx))

def dijkstra(src):
    dist = {src: 0.0}
    prev = {}
    pq = [(0.0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, 1e18):
            continue
        for v, L, idx in radj[u]:
            nd = d + L
            if nd < dist.get(v, 1e18):
                dist[v] = nd
                prev[v] = (u, idx)
                heapq.heappush(pq, (nd, v))
    return dist, prev

hubs = [i for i, n in enumerate(nodes) if n["hub"]]
primary = set()
for hsrc in hubs:
    dist, prev = dijkstra(hsrc)
    reach = sorted([h for h in hubs if h != hsrc and h in dist], key=lambda h: dist[h])
    for h in reach[:3]:
        cur = h
        while cur != hsrc:
            u, idx = prev[cur]
            primary.add(idx)
            cur = u
# capitals: connect each capital to its 2 nearest capital hubs as well
caps = [i for i in hubs if nodes[i].get("cap")]
for hsrc in caps:
    dist, prev = dijkstra(hsrc)
    reach = sorted([h for h in caps if h != hsrc and h in dist], key=lambda h: dist[h])
    for h in reach[:2]:
        cur = h
        while cur != hsrc:
            u, idx = prev[cur]
            primary.add(idx)
            cur = u
for idx, r_ in enumerate(roads):
    r_["k"] = "primary" if idx in primary else "secondary"
print("primary", len(primary), "secondary", len(roads) - len(primary), file=sys.stderr)

if os.environ.get("DEBUG_IMG2"):
    base = Image.open(os.path.join(DATA, "world_satellite.webp")).convert("RGB").resize((int(MAP_W), int(MAP_H)))
    dr = ImageDraw.Draw(base)
    for r_ in roads:
        if r_["k"] == "secondary":
            dr.line(r_["pts"], fill=(255, 255, 255), width=1)
    for r_ in roads:
        if r_["k"] == "primary":
            dr.line(r_["pts"], fill=(255, 170, 40), width=3)
    base.save("/tmp/roads_dbg2.png")

# ======================= MARITIME =======================
sea_polys = [g for z in ocean["zones"] for g in load_polys(z["p"])]
sea_mask = rasterize(sea_polys) & ~land_mask
lake_polys = []
for rings in ocean.get("lakes", []):
    for ring in rings:
        if len(ring) >= 3:
            g = Polygon(ring)
            if not g.is_valid:
                g = make_valid(g)
            lake_polys.extend(polys_of(g))
lake_mask = rasterize(lake_polys)
print("sea px", sea_mask.sum(), "lake px", lake_mask.sum(), file=sys.stderr)

# canals: carve narrow navigable passages (pixel coords collected along polylines)
CANALS = {
    "Suez Canal": [(32.55, 31.27), (32.35, 31.23), (32.32, 30.85), (32.35, 30.45), (32.55, 30.0), (32.58, 29.93)],
    "Panama Canal": [(-79.92, 9.39), (-79.8, 9.25), (-79.68, 9.12), (-79.57, 9.0), (-79.52, 8.89)],
}
STRAITS = {  # narrow passages pinched shut by rasterisation; carved like canals
    "Bosporus": [(29.0, 41.25), (29.05, 41.1), (29.0, 40.97)],
    "Dardanelles": [(26.15, 40.12), (26.4, 40.2), (26.7, 40.4)],
}
canal_mask = np.zeros_like(land_mask)
canal_lines = {}
for name, ll in CANALS.items():
    pts = [proj(lon, lat) for lon, lat in ll]
    canal_lines[name] = pts
    img = Image.new("L", (RW, RH), 0)
    dd = ImageDraw.Draw(img)
    dd.line([(x * F, y * F) for x, y in pts], fill=1, width=3)
    canal_mask |= np.array(img) > 0
for name, ll in STRAITS.items():
    img = Image.new("L", (RW, RH), 0)
    dd = ImageDraw.Draw(img)
    dd.line([(x * F, y * F) for x, y in [proj(*q) for q in ll]], fill=1, width=3)
    canal_mask |= (np.array(img) > 0)
nav_mask = (sea_mask | canal_mask) & ~lake_mask

# ---------------- ports ----------------
sea_near = ndimage.binary_dilation(sea_mask, iterations=3)
prov_nodes = collections.defaultdict(list)
for i, n in enumerate(nodes):
    prov_nodes[n["prov"]].append(i)

def nearest_mask_px(mask, x, y, rmax=40):
    ix, iy = px((x, y))
    best = None
    for r in range(0, rmax + 1):
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if max(abs(dx), abs(dy)) != r:
                    continue
                nx, ny = ix + dx, iy + dy
                if 0 <= nx < RW and 0 <= ny < RH and mask[ny, nx]:
                    d = math.hypot(dx, dy)
                    if best is None or d < best[0]:
                        best = (d, nx, ny)
        if best is not None and r > best[0] + 1:
            break
    return best

ports = []
for p in provinces:
    nidx = prov_nodes.get(p["id"], [])
    if not nidx:
        continue
    coastal = False
    for pc in prov_pieces[p["id"]]:
        if pc not in node_of_piece and pc not in owner:
            pass
    # province is coastal if any of its pieces touches the sea
    pcs = [pc + 1 for pc in prov_pieces[p["id"]]]
    sub = np.isin(lab, pcs)
    if not (sub & sea_near).any():
        continue
    # choose the node: prefer a hub city that is near the coast
    cand = sorted(nidx, key=lambda i: (not nodes[i]["hub"], -(nodes[i].get("pop") or 0)))
    chosen = None
    for i in cand:
        nm = nearest_mask_px(sea_mask, nodes[i]["x"], nodes[i]["y"], 60)
        if nm is None:
            continue
        if chosen is None or (nodes[i]["hub"] and not nodes[chosen[0]]["hub"]) or nm[0] < chosen[1][0] * 0.5:
            chosen = (i, nm)
        if nodes[i]["hub"] and chosen[0] == i:
            break
    if chosen is None:
        continue
    i, nm = chosen
    n = nodes[i]
    ax, ay = (nm[1] + 0.5) / F, (nm[2] + 0.5) / F
    # anchor: a short way out to sea from the nearest sea pixel
    ports.append({"n": n["name"], "prov": p["id"], "c": p["c"], "node": i, "x": n["x"], "y": n["y"],
                  "ax": ax, "ay": ay, "hub": n["hub"], "d": nm[0] / F})
print("ports", len(ports), "city ports", sum(pp["hub"] for pp in ports), file=sys.stderr)

# ---------------- water routing (scipy sparse Dijkstra on the sea raster) ----------------
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra as sp_dijkstra

dist_coast = ndimage.distance_transform_edt(~land_mask) / F  # map units to nearest land
sea_cost = (1.0 + 0.9 * np.exp(-dist_coast / 8.0)).astype(np.float32)

_nav_idx = -np.ones((RH, RW), dtype=np.int64)
_ys, _xs = np.nonzero(nav_mask)
_nav_idx[_ys, _xs] = np.arange(len(_ys))
_N = len(_ys)
_rows, _cols, _vals = [], [], []
for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
    y2, x2 = _ys + dy, _xs + dx
    ok = (y2 < RH) & (x2 >= 0) & (x2 < RW)
    a_ = np.nonzero(ok)[0]
    j_ = _nav_idx[y2[a_], x2[a_]]
    good = j_ >= 0
    a_, j_ = a_[good], j_[good]
    w = np.full(len(a_), math.hypot(dy, dx), dtype=np.float32) * 0.5 * (sea_cost[_ys[a_], _xs[a_]] + sea_cost[_ys[j_], _xs[j_]])
    _rows.append(a_); _cols.append(j_); _vals.append(w)
SEA_G = csr_matrix((np.concatenate(_vals), (np.concatenate(_rows), np.concatenate(_cols))), shape=(_N, _N))
del _rows, _cols, _vals
print("sea graph nodes", _N, file=sys.stderr)

def nav_node_near(x, y, rmax=40):
    nm = nearest_mask_px(nav_mask, x, y, rmax)
    if nm is None:
        return None
    return int(_nav_idx[nm[2], nm[1]])

_pred_cache = {}
class Sources:
    """shortest-path trees from one or more source pixels"""
    def __init__(self, src_nodes, limit=None):
        kw = {"limit": limit} if limit is not None else {}
        self.d, self.pred, self.src = sp_dijkstra(SEA_G, directed=False, indices=list(src_nodes), return_predecessors=True, min_only=True, **kw)
    def path_to(self, node):
        if node is None or not np.isfinite(self.d[node]):
            return None
        out = []
        cur = node
        guard = 0
        while cur >= 0:
            out.append(((_xs[cur] + 0.5) / F, (_ys[cur] + 0.5) / F))
            nxt = self.pred[cur]
            if nxt == cur or nxt < 0:
                break
            cur = nxt
            guard += 1
            if guard > 200000:
                return None
        return out[::-1]

def sources_from(nodes_):
    key = tuple(sorted(set(int(n) for n in nodes_)))
    if key not in _pred_cache:
        if len(_pred_cache) > 6:
            _pred_cache.clear()
        _pred_cache[key] = Sources(key)
    return _pred_cache[key]

def water_route(a, b, margin=None, cost=None):
    sa = nav_node_near(a[0], a[1])
    sb = nav_node_near(b[0], b[1])
    if sa is None or sb is None:
        return None
    p = sources_from([sa]).path_to(sb)
    if p is None or len(p) < 1:
        return None
    return [tuple(a)] + p + [tuple(b)] if False else p

# ---------------- corridor network ----------------
# trunk waypoints (lon, lat); edges routed on water by A*
WP = {
    # North Atlantic
    "ny": (-72.5, 39.8), "hal": (-62, 42), "nfl": (-50, 45), "midatl_n": (-40, 47), "midatl_n2": (-28, 49),
    "w_ire": (-16, 52), "w_chan": (-6.5, 49.3), "biscay": (-6, 45.5), "c_fin": (-10, 43.5), "lisbon_off": (-10.5, 38.5),
    "gib_w": (-7.2, 35.9),
    "channel": (-1.5, 50.1), "dover": (1.3, 50.95), "northsea": (3, 53.5), "northsea_n": (2.5, 57.5),
    "norwegian": (4, 62), "norway_n": (12, 68.5), "skag": (9.5, 57.8), "kattegat": (11.6, 56.9),
    "baltic": (17, 56.5), "baltic_n": (20, 59.3), "finland_g": (24.5, 59.8), "baltic_e": (20, 57.8),
    "atl_mid": (-45, 38), "atl_mid2": (-30, 39), "azores": (-25, 38),
    "bermuda": (-66, 33), "hatteras": (-74, 34), "florida_e": (-79.5, 28), "bahamas": (-76.5, 26),
    "cuba_n": (-80, 23.8), "florida_st": (-79.8, 24.2), "gulf_e": (-84, 25.5), "gulf_mid": (-89, 25.5), "gulf_w": (-94.5, 26),
    "yucatan_ch": (-86, 21.8), "carib_w": (-81, 17.5), "carib_mid": (-74, 15), "carib_e": (-66, 15.5),
    "windward": (-73.7, 20), "mona": (-67.8, 18.2),
    "panama_n": (-79.9, 9.7), "panama_s": (-79.45, 8.55),
    # South Atlantic
    "satl_nw": (-45, 25), "satl_w": (-36, 12), "recife": (-33.5, -7), "satl_mid": (-25, -15), "bahia": (-37, -14),
    "rio": (-42, -24), "plata": (-53, -36), "satl_sw": (-40, -38), "satl_s": (-25, -35), "satl_se": (-5, -25),
    "africa_sw": (10, -20), "goodhope": (18.5, -35.5), "agulhas": (27, -35.5),
    "wafrica": (-18, 15), "wafrica_s": (-8, 4), "guinea": (2, 2.5), "morocco": (-11, 31), "canary": (-16, 28),
    # Mediterranean
    "gib_e": (-4.3, 36), "alboran": (-2, 36.1), "balearic": (3, 38.8), "lion": (4.5, 42), "sardinia_w": (6.5, 40),
    "tyrrh": (11.5, 40), "sicily_w": (11, 37.8), "sicily_st": (12.3, 37.3), "ionian": (18, 37.5),
    "med_c": (17, 34.5), "med_e": (28, 33.5), "levant": (33.5, 32.5), "adriatic": (16.5, 42.5), "adriatic_n": (13.5, 44.5),
    "aegean": (25, 38.5), "dardanelles": (26.1, 40.0), "marmara": (28, 40.75), "bosporus": (29.05, 41.1),
    "blacksea": (31.5, 42.8), "blacksea_e": (35, 43.5), "blacksea_n": (31.5, 45),
    "suez_n": (32.33, 31.45), "suez_s": (32.55, 29.75),
    # Red Sea / Indian
    "redsea_n": (34, 27), "redsea_m": (38, 20), "redsea_s": (41.5, 15), "bab": (43.3, 12.6), "aden": (47, 12.2),
    "somalia": (52, 11), "arabia_s": (58, 14), "arabiansea": (63, 15), "india_w": (70, 17), "india_sw": (75, 7.5),
    "mald": (70, 0), "chagos": (75, -8), "ind_c": (75, -20), "ind_sw": (60, -25), "ind_s": (50, -35),
    "moz_n": (42, -12), "moz_s": (38, -22), "africa_e": (41, -4), "srilanka_e": (83, 6), "bengal": (88, 14), "bengal_s": (85, 6),
    "andaman": (95, 8), "malacca_n": (97.5, 6), "malacca": (100.5, 3), "malacca_s": (103, 1.4), "singapore": (104.6, 1.25),
    "hormuz_out": (58.5, 24.8), "hormuz": (56.5, 26.5), "gulf_p": (52.5, 26.8), "gulf_pn": (50, 28),
    # Pacific west
    "scs_s": (106, 3.5), "scs": (110, 8), "scs_n": (114, 14), "scs_ne": (118, 19), "luzon_w": (119, 16),
    "taiwan_s": (120.5, 21.5), "taiwan_e": (122.5, 23.5), "taiwan_st": (119.5, 24.5),
    "eastchina": (124, 28), "eastchina_n": (126, 31.5), "korea_s": (128.8, 33.5), "korea_st": (129.5, 34.5),
    "yellow": (123.5, 35.5), "bohai": (120.5, 38.3),
    "japan_s": (134, 32.5), "japan_e": (138, 33.5), "tokyo_off": (140.8, 34.5), "japan_ne": (143, 37),
    "japansea": (134, 39), "japansea_n": (137, 43), "vlad": (132.5, 42),
    "java": (110, -5.5), "java_e": (116, -6.5), "banda": (125, -6), "timor": (127, -9.5),
    "sulawesi": (119.5, -3), "makassar": (118, -2), "celebes": (122, 3), "phil_s": (123, 8), "phil_e": (127, 11),
    "luzon_e": (124, 16),
    "aus_nw": (118, -16), "aus_n": (130, -9.5), "coral": (150, -15), "aus_e": (154.5, -26), "tasman": (157, -35),
    "sydney": (152.3, -34), "bass": (146, -39.5), "aus_s": (135, -36.5), "aus_sw": (114, -34),
    "nz_w": (172, -35), "nz_e": (176, -41),
    # Pacific north / east
    "npac_w": (150, 35), "npac_w2": (160, 38), "npac_m": (180 - 0.01, 42), "npac_m2": (-165, 44), "npac_e": (-145, 46),
    "npac_s": (170, 30), "npac_s2": (-160, 30), "hawaii": (-157.5, 22), "hawaii_e": (-150, 24),
    "cal_n": (-126, 40), "sf_off": (-123.8, 37.5), "la_off": (-119.5, 33.2), "baja_w": (-116, 27), "mex_w": (-107, 18),
    "camerica": (-92, 12), "panama_pac": (-80.3, 7), "colombia_p": (-80, 4),
    "seattle": (-126, 47.5), "alaska_g": (-145, 57), "aleut": (-165, 53),
    "peru": (-80, -10), "chile_n": (-73, -22), "chile_s": (-75, -40), "chile_ss": (-77, -50),
    "cpac_e": (-100, 0), "cpac_m": (-130, -5), "cpac_w": (-160, -10), "spac": (-150, -25), "polynesia": (-140, -18),
    "galapagos": (-90, -2),
    # Southern ocean
    "capehorn": (-67, -57), "drake": (-65, -57.5),
}
TRUNK = [
    # trans-atlantic north
    ("ny", "hal"), ("hal", "nfl"), ("nfl", "midatl_n"), ("midatl_n", "midatl_n2"), ("midatl_n2", "w_ire"), ("w_ire", "w_chan"),
    ("ny", "atl_mid"), ("atl_mid", "atl_mid2"), ("atl_mid2", "azores"), ("azores", "lisbon_off"), ("w_ire", "biscay"),
    ("w_chan", "biscay"), ("biscay", "c_fin"), ("c_fin", "lisbon_off"), ("lisbon_off", "gib_w"),
    ("w_chan", "channel"), ("channel", "dover"), ("dover", "northsea"), ("northsea", "northsea_n"), ("northsea_n", "norwegian"),
    ("norwegian", "norway_n"), ("northsea", "skag"), ("skag", "kattegat"), ("kattegat", "baltic"), ("baltic", "baltic_e"),
    ("baltic_e", "baltic_n"), ("baltic_n", "finland_g"),
    # us east coast & gulf
    ("ny", "hatteras"), ("hatteras", "florida_e"), ("florida_e", "bahamas"), ("bahamas", "florida_st"), ("florida_st", "cuba_n"),
    ("ny", "bermuda"), ("bermuda", "atl_mid"), ("hatteras", "bermuda"),
    ("cuba_n", "gulf_e"), ("gulf_e", "gulf_mid"), ("gulf_mid", "gulf_w"),
    ("cuba_n", "yucatan_ch"), ("yucatan_ch", "carib_w"), ("carib_w", "carib_mid"), ("carib_mid", "carib_e"),
    ("cuba_n", "windward"), ("windward", "mona"), ("mona", "carib_e"),
    ("carib_w", "panama_n"),
    ("panama_n", "panama_s"),
    # south atlantic
    ("azores", "satl_nw"), ("satl_nw", "satl_w"), ("satl_w", "recife"), ("recife", "bahia"), ("bahia", "rio"), ("rio", "plata"),
    ("plata", "satl_sw"), ("satl_sw", "satl_s"), ("satl_s", "satl_se"), ("satl_se", "africa_sw"), ("africa_sw", "goodhope"),
    ("recife", "satl_mid"), ("satl_mid", "satl_se"),
    ("gib_w", "morocco"), ("morocco", "canary"), ("canary", "wafrica"), ("lisbon_off", "canary"), ("wafrica", "wafrica_s"),
    ("wafrica_s", "guinea"), ("guinea", "africa_sw"), ("wafrica_s", "recife"),
    ("carib_e", "satl_nw"),
    # mediterranean
    ("gib_w", "gib_e"), ("gib_e", "alboran"), ("alboran", "balearic"), ("balearic", "lion"), ("balearic", "sardinia_w"),
    ("sardinia_w", "tyrrh"), ("tyrrh", "sicily_w"), ("sicily_w", "sicily_st"), ("sicily_st", "ionian"), ("ionian", "med_c"),
    ("alboran", "med_c"), ("med_c", "med_e"), ("med_e", "levant"), ("ionian", "adriatic"), ("adriatic", "adriatic_n"),
    ("ionian", "aegean"), ("aegean", "dardanelles"), ("dardanelles", "marmara"), ("marmara", "bosporus"), ("bosporus", "blacksea"),
    ("blacksea", "blacksea_e"), ("blacksea", "blacksea_n"),
    ("levant", "suez_n"), ("suez_n", "suez_s"),
    # red sea / indian ocean
    ("suez_s", "redsea_n"), ("redsea_n", "redsea_m"), ("redsea_m", "redsea_s"), ("redsea_s", "bab"), ("bab", "aden"),
    ("aden", "somalia"), ("somalia", "africa_e"), ("africa_e", "moz_n"), ("moz_n", "moz_s"), ("moz_s", "agulhas"), ("agulhas", "goodhope"),
    ("aden", "arabia_s"), ("arabia_s", "arabiansea"), ("arabiansea", "india_w"), ("india_w", "india_sw"),
    ("arabia_s", "hormuz_out"), ("hormuz_out", "hormuz"), ("hormuz", "gulf_p"), ("gulf_p", "gulf_pn"),
    ("somalia", "mald"), ("mald", "india_sw"), ("india_sw", "srilanka_e"), ("srilanka_e", "bengal_s"), ("bengal_s", "bengal"),
    ("srilanka_e", "andaman"), ("bengal_s", "andaman"), ("andaman", "malacca_n"), ("malacca_n", "malacca"), ("malacca", "malacca_s"),
    ("malacca_s", "singapore"),
    ("mald", "chagos"), ("chagos", "ind_c"), ("ind_c", "ind_sw"), ("ind_sw", "ind_s"), ("ind_s", "agulhas"), ("ind_sw", "moz_s"),
    ("chagos", "malacca_n"),
    # southeast asia
    ("singapore", "scs_s"), ("scs_s", "scs"), ("scs", "scs_n"), ("scs_n", "scs_ne"), ("scs_ne", "taiwan_s"), ("taiwan_s", "taiwan_e"),
    ("scs_ne", "taiwan_st"), ("taiwan_st", "eastchina"), ("taiwan_e", "eastchina"), ("eastchina", "eastchina_n"),
    ("eastchina_n", "korea_s"), ("korea_s", "korea_st"), ("korea_st", "japan_s"), ("japan_s", "japan_e"), ("japan_e", "tokyo_off"),
    ("tokyo_off", "japan_ne"), ("korea_st", "japansea"), ("japansea", "japansea_n"), ("japansea", "vlad"),
    ("eastchina", "yellow"), ("yellow", "bohai"),
    ("singapore", "java"), ("java", "java_e"), ("java_e", "banda"), ("banda", "timor"), ("java_e", "makassar"), ("makassar", "sulawesi"),
    ("sulawesi", "celebes"), ("celebes", "phil_s"), ("phil_s", "phil_e"), ("phil_e", "luzon_e"), ("luzon_e", "taiwan_e"),
    ("phil_s", "scs_n"), ("scs", "luzon_w"), ("luzon_w", "scs_ne"),
    ("timor", "aus_n"), ("java_e", "aus_nw"), ("aus_nw", "aus_sw"), ("aus_sw", "aus_s"), ("aus_s", "bass"), ("bass", "sydney"),
    ("sydney", "aus_e"), ("aus_e", "coral"), ("coral", "banda"), ("sydney", "tasman"), ("tasman", "nz_w"), ("nz_w", "nz_e"),
    ("aus_sw", "ind_c"),
    # trans-pacific
    ("tokyo_off", "npac_w"), ("npac_w", "npac_w2"), ("npac_w2", "npac_m"), ("npac_m", "npac_m2"), ("npac_m2", "npac_e"),
    ("npac_e", "seattle"), ("seattle", "cal_n"), ("npac_e", "alaska_g"), ("alaska_g", "aleut"), ("aleut", "npac_m2"),
    ("tokyo_off", "npac_s"), ("npac_s", "npac_s2"), ("npac_s2", "hawaii"), ("hawaii", "hawaii_e"), ("hawaii_e", "la_off"),
    ("sf_off", "cal_n"), ("sf_off", "la_off"), ("la_off", "baja_w"), ("baja_w", "mex_w"), ("mex_w", "camerica"),
    ("camerica", "panama_pac"), ("panama_pac", "colombia_p"), ("panama_s", "panama_pac"),
    ("colombia_p", "peru"), ("peru", "chile_n"), ("chile_n", "chile_s"), ("chile_s", "chile_ss"), ("chile_ss", "capehorn"),
    ("capehorn", "drake"), ("drake", "plata"),
    ("panama_pac", "galapagos"), ("galapagos", "cpac_e"), ("cpac_e", "cpac_m"), ("cpac_m", "cpac_w"), ("cpac_w", "polynesia"),
    ("polynesia", "spac"), ("spac", "nz_e"), ("hawaii", "cpac_w"),
    ("luzon_e", "npac_s"),
]

wp_xy = {k: proj(*v) for k, v in WP.items()}
corridor_edges = []
cfail = []
for a, b in TRUNK:
    pa, pb = wp_xy[a], wp_xy[b]
    straight = [pa, pb]
    bad = 0
    for u, v in zip(straight, straight[1:]):
        for x, y in seg_samples(u, v):
            if not mask_at(nav_mask, x, y):
                bad += 1
    if bad == 0 and not (a, b) in [("suez_n", "suez_s"), ("panama_n", "panama_s")]:
        pts = straight
    else:
        pts = water_route(pa, pb)
    if pts is None:
        cfail.append((a, b))
        continue
    corridor_edges.append({"a": a, "b": b, "pts": pts})
print("corridor edges", len(corridor_edges), "failed", cfail, file=sys.stderr)

# ---------------- lanes: corridors + port approaches + coastal feeders ----------------
def line_on_water(pts):
    bad = 0
    for u, v in zip(pts, pts[1:]):
        for x, y in seg_samples(u, v, 0.25):
            if not mask_at(nav_mask, x, y):
                bad += 1
    return bad

def chaikin_open(pts, iters=2):
    for _ in range(iters):
        if len(pts) < 3:
            return pts
        out = [pts[0]]
        for u, v in zip(pts, pts[1:]):
            out.append((u[0] * 0.75 + v[0] * 0.25, u[1] * 0.75 + v[1] * 0.25))
            out.append((u[0] * 0.25 + v[0] * 0.75, u[1] * 0.25 + v[1] * 0.75))
        out.append(pts[-1])
        pts = out
    return pts

def smooth_on_water(pts, tol=1.5):
    if len(pts) < 3:
        return pts
    base = list(LineString(pts).simplify(tol).coords)
    sm = chaikin_open(base, 2)
    if line_on_water(sm) == 0:
        return sm
    if line_on_water(base) == 0:
        return base
    return pts

lanes = []
corridor_px = set()
for e in corridor_edges:
    pts = smooth_on_water(e["pts"])
    canal = (e["a"], e["b"]) in (("suez_n", "suez_s"), ("panama_n", "panama_s"), ("panama_s", "panama_pac"))
    lanes.append({"k": "canal" if canal else "trunk", "pts": pts})
    for u, v in zip(e["pts"], e["pts"][1:]):
        for x, y in seg_samples(u, v, 0.5):
            corridor_px.add(px((x, y)))
corr_nodes = [int(_nav_idx[y, x]) for x, y in corridor_px if _nav_idx[y, x] >= 0]
print("corridor raster nodes", len(corr_nodes), file=sys.stderr)

# keep ports whose anchor is reasonably close to the sea (skip odd inland cases)
ports = [pp for pp in ports if pp["d"] <= 25]

# port approach: node -> anchor (short link, drawn as embarkation spur)
for pp in ports:
    pp["approach"] = [[round(pp["x"], 1), round(pp["y"], 1)], [round(pp["ax"], 1), round(pp["ay"], 1)]]

# multi-source tree from every corridor pixel -> nearest corridor point for each port
tree_corr = Sources(corr_nodes)

# graph of ports + corridor: connect each port to nearest corridor, plus to nearby ports along the coast
port_nodes = []
for pp in ports:
    port_nodes.append(nav_node_near(pp["ax"], pp["ay"], 30))

feeders = []
for pi, pp in enumerate(ports):
    pn = port_nodes[pi]
    if pn is None:
        continue
    path = tree_corr.path_to(pn)
    if path is None:
        continue
    pp["corr_d"] = float(tree_corr.d[pn]) / F
    feeders.append({"k": "feeder", "port": pi, "pts": path[::-1]})
print("port feeders", len(feeders), file=sys.stderr)

# coastal port-to-port links: for each port, link to its nearest 1-2 ports if the sea route between them is short
from scipy.spatial import cKDTree
pxy = np.array([[pp["ax"], pp["ay"]] for pp in ports])
kd = cKDTree(pxy)
port_links = set()
cand_pairs = []
for pi in range(len(ports)):
    d, js = kd.query(pxy[pi], k=min(5, len(ports)))
    for dd_, j in zip(np.atleast_1d(d)[1:], np.atleast_1d(js)[1:]):
        if dd_ < 140:
            cand_pairs.append((pi, int(j)))

# route each candidate with dijkstra from that port (cached per source)
link_geo = {}
by_src = collections.defaultdict(list)
for a_, b_ in cand_pairs:
    by_src[a_].append(b_)
for a_, bs in by_src.items():
    if port_nodes[a_] is None:
        continue
    S = Sources([port_nodes[a_]], limit=170 * F * 1.6)
    for b_ in bs:
        if port_nodes[b_] is None:
            continue
        dist = float(S.d[port_nodes[b_]]) / F
        straight = math.hypot(*(pxy[a_] - pxy[b_]))
        if not np.isfinite(dist) or dist > 170 or dist > straight * 2.2 + 10:
            continue
        key = (min(a_, b_), max(a_, b_))
        if key in link_geo:
            continue
        path = S.path_to(port_nodes[b_])
        if path:
            link_geo[key] = (dist, path)

# keep a sparse coastal network: each port keeps its shortest 2 links (union)
per_port = collections.defaultdict(list)
for (a_, b_), (dist, path) in link_geo.items():
    per_port[a_].append((dist, (a_, b_)))
    per_port[b_].append((dist, (a_, b_)))
keep = set()
for pi, lst in per_port.items():
    for dist, key in sorted(lst)[:2]:
        keep.add(key)
coastal_links = []
for key in keep:
    dist, path = link_geo[key]
    coastal_links.append({"k": "coastal", "a": key[0], "b": key[1], "pts": path})
print("coastal port links", len(coastal_links), file=sys.stderr)

# Merge feeders: drop feeder if port already on corridor or feeder duplicates coastal route; keep feeders that reach the trunk
for f_ in feeders:
    lanes.append(f_)
for c_ in coastal_links:
    lanes.append(c_)

bad_lanes = []
for L in lanes:
    L["pts"] = smooth_on_water(L["pts"], 1.2 if L["k"] in ("feeder", "coastal") else 1.8)
    bad = line_on_water(L["pts"])
    if bad:
        bad_lanes.append((bad, L["k"]))
print("lanes", len(lanes), collections.Counter(L["k"] for L in lanes), "lanes crossing land", len(bad_lanes), bad_lanes[:10], file=sys.stderr)

# ---------------- output ----------------
def rp(pts):
    return [[round(float(x), 1), round(float(y), 1)] for x, y in pts]

out = {
    "meta": {"note": "Original route network generated by scripts/build_routes.py from the province/sea geometry.",
              "highwayBonus": 1.5},
    "roads": [{"a": nodes[r_["a"]]["prov"], "b": nodes[r_["b"]]["prov"], "k": r_["k"], "pts": rp(r_["pts"])} for r_ in roads],
    "lanes": [dict({"k": L["k"], "pts": rp(L["pts"])}, **({"port": L["port"]} if "port" in L else {})) for L in lanes],
    "ports": [{"n": pp["n"], "p": pp["prov"], "c": pp["c"], "x": round(pp["x"], 1), "y": round(pp["y"], 1),
               "ax": round(pp["ax"], 1), "ay": round(pp["ay"], 1), "hub": bool(pp["hub"])} for pp in ports],
    "canals": {k: rp(v) for k, v in canal_lines.items()},
}
# split lanes that jump across the antimeridian / map edge so nothing streaks across the map
_split = []
for L in out["lanes"]:
    pts = L["pts"]; cur = [pts[0]]; parts = []
    for u, v in zip(pts, pts[1:]):
        if abs(u[0] - v[0]) > MAP_W / 2:
            parts.append(cur); cur = [v]
        else:
            cur.append(v)
    parts.append(cur)
    for p in parts:
        if len(p) >= 2:
            d = dict(L); d["pts"] = p; _split.append(d)
out["lanes"] = _split
with open(os.path.join(DATA, "routes.json"), "w") as f:
    json.dump(out, f, separators=(",", ":"))
print("wrote routes.json", os.path.getsize(os.path.join(DATA, "routes.json")), file=sys.stderr)

if os.environ.get("DEBUG_SEA"):
    base = Image.open(os.path.join(DATA, "world_satellite.webp")).convert("RGB").resize((int(MAP_W), int(MAP_H)))
    dr = ImageDraw.Draw(base)
    for r_ in roads:
        dr.line(r_["pts"], fill=(255, 200, 80) if r_["k"] == "primary" else (230, 230, 230), width=2 if r_["k"] == "primary" else 1)
    cols = {"trunk": (80, 255, 255), "canal": (255, 80, 255), "feeder": (120, 255, 140), "coastal": (255, 255, 120)}
    for L in lanes:
        dr.line([tuple(p) for p in L["pts"]], fill=cols[L["k"]], width=2 if L["k"] in ("trunk", "canal") else 1)
    for pp in ports:
        dr.line([(pp["x"], pp["y"]), (pp["ax"], pp["ay"])], fill=(255, 255, 255), width=1)
        dr.ellipse([pp["ax"] - 2, pp["ay"] - 2, pp["ax"] + 2, pp["ay"] + 2], fill=(255, 255, 255))
    base.save("/tmp/sea_dbg.png")

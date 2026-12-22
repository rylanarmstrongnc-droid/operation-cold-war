#!/usr/bin/env python3
"""
Build data/world_satellite.jpg: a public-domain satellite-style equirectangular base map
cropped to the game projection (lon -180..180, lat 84..-58), aligned 1:1 with the
Natural Earth province polygons.

Land  : NASA Blue Marble (Land shallow topo, via Wikimedia Commons, public domain)
Ocean : Natural Earth II with Shaded Relief and Water (naturalearthdata.com, public domain)
        -> real bathymetry: light coastal shelves, darker deep ocean, visible trenches.
"""
import os
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from rasterio.features import rasterize
from affine import Affine
import json
from shapely.geometry import shape

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RAW = os.path.join(ROOT, "raw")
OUT = os.path.join(ROOT, "data")

LAT_TOP, LAT_BOT = 84.0, -58.0
Image.MAX_IMAGE_PIXELS = None

ne2 = Image.open(os.path.join(RAW, "NE2_50M_SR_W", "NE2_50M_SR_W", "NE2_50M_SR_W.tif")).convert("RGB")
bm_path = os.path.join(RAW, "bluemarble_land.jpg")
bm = Image.open(bm_path).convert("RGB")

W_FULL = 8640  # 24 px per degree
H_FULL = 4320
ne2 = ne2.resize((W_FULL, H_FULL), Image.LANCZOS)
bm = bm.resize((W_FULL, H_FULL), Image.LANCZOS)

# land mask from Natural Earth countries (lon/lat), rasterized at full resolution
countries = json.load(open(os.path.join(RAW, "ne_50m_admin_0_countries.geojson")))
geoms = [shape(f["geometry"]).buffer(0) for f in countries["features"]]
transform = Affine(360.0 / W_FULL, 0, -180.0, 0, -180.0 / H_FULL, 90.0)
mask = rasterize([(g, 1) for g in geoms], out_shape=(H_FULL, W_FULL), transform=transform, fill=0, dtype="uint8")
mask_img = Image.fromarray(mask * 255).filter(ImageFilter.GaussianBlur(1.2))
m = np.asarray(mask_img).astype(np.float32) / 255.0
m = m[..., None]

land = np.asarray(bm).astype(np.float32)
ocean = np.asarray(ne2).astype(np.float32)

# deepen/enrich the bathymetry a little so shelves vs deep ocean read clearly
o = ocean / 255.0
o = np.clip((o - 0.5) * 1.12 + 0.5, 0, 1)
o = o * np.array([0.86, 0.95, 1.04], dtype=np.float32)  # slightly cooler, darker deep water
ocean = np.clip(o, 0, 1) * 255.0

# brighten land satellite a touch
l = land / 255.0
l = np.clip((l - 0.5) * 1.08 + 0.52, 0, 1)
land = l * 255.0

comp = land * m + ocean * (1 - m)
img = Image.fromarray(comp.astype(np.uint8))
img = ImageEnhance.Color(img).enhance(1.12)
img = ImageEnhance.Contrast(img).enhance(1.05)

# crop to lat 84 .. -58
top = int(round((90.0 - LAT_TOP) / 180.0 * H_FULL))
bot = int(round((90.0 - LAT_BOT) / 180.0 * H_FULL))
img = img.crop((0, top, W_FULL, bot))
# output width 4320 (12 px per degree)
out_w = 4320
out_h = int(round(img.height * out_w / img.width))
img = img.resize((out_w, out_h), Image.LANCZOS)
path = os.path.join(OUT, "world_satellite.webp")
img.save(os.path.join(OUT, "world_satellite.webp"), "WEBP", quality=72, method=6)
print(path, img.size, os.path.getsize(path) // 1024, "KB")

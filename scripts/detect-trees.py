# Esri World Imagery (z=18) uydu mozaiginden YTÜ Davutpaşa kampüsü ağaç konumlarını ve taç ölçeklerini çıkarır.
# Kullanım: python scripts/detect-trees.py [uydu_onbellek_dizini]
import json
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH = sys.argv[1] if len(sys.argv) > 1 else os.path.join(REPO, "data", "sat-cache")

with open(os.path.join(SCRATCH, "sat_meta.json"), "r", encoding="utf-8") as f:
    meta = json.load(f)
with open(os.path.join(REPO, "public", "campus-data.json"), "r", encoding="utf-8") as f:
    cdata = json.load(f)
with open(os.path.join(REPO, "data", "overrides.json"), "r", encoding="utf-8") as f:
    overrides = json.load(f)

sat = Image.open(os.path.join(SCRATCH, "campus_sat_z18.png")).convert("RGB")
W, H = sat.size
arr = np.asarray(sat, dtype=np.float32) / 255.0

Z = meta["z"]
N = 2 ** Z
tx0, ty0 = meta["tx0"], meta["ty0"]
LAT0, LON0 = meta["LAT0"], meta["LON0"]
M_LAT, M_LON = meta["M_LAT"], meta["M_LON"]

def world_to_px(x, z):
    lat = LAT0 - z / M_LAT
    lon = LON0 + x / M_LON
    px = ((lon + 180.0) / 360.0 * N - tx0) * 256.0
    r = math.radians(lat)
    py = ((1.0 - math.log(math.tan(r) + 1.0 / math.cos(r)) / math.pi) / 2.0 * N - ty0) * 256.0
    return (px, py)

def px_to_world(px, py):
    lon = (tx0 + px / 256.0) / N * 360.0 - 180.0
    n_y = math.pi - 2.0 * math.pi * (ty0 + py / 256.0) / N
    lat = math.degrees(math.atan(math.sinh(n_y)))
    x = (lon - LON0) * M_LON
    z = -(lat - LAT0) * M_LAT
    return (x, z)

p0 = world_to_px(0, 0)
p1 = world_to_px(100, 0)
PX_PER_M = math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 100.0
print(f"Image {W}x{H}, scale = {PX_PER_M:.3f} px/m ({1.0 / PX_PER_M:.3f} m/px)")

# ---------- 1. Geçerli kampüs maskesi (bina, yol, saha, otopark, süs ağaçları hariç) ----------
def poly_px(pts):
    return [world_to_px(x, z) for x, z in pts]

campus_im = Image.new("L", (W, H), 0)
ImageDraw.Draw(campus_im).polygon(poly_px(cdata["campus"]), fill=255)
valid = np.asarray(campus_im) > 0

# Binalar (+3.0 m tampon; iç avlular b.ho açık kalır)
bld_im = Image.new("L", (W, H), 0)
bld_draw = ImageDraw.Draw(bld_im)
for b in cdata["buildings"]:
    if not b.get("c"):
        continue
    bld_draw.polygon(poly_px(b["p"]), fill=255)
    for ho in b.get("ho", []):
        bld_draw.polygon(poly_px(ho), fill=0)
bld_mask = np.asarray(bld_im) > 0
r_bld = int(round(3.0 * PX_PER_M))
yy, xx = np.ogrid[-r_bld:r_bld + 1, -r_bld:r_bld + 1]
bld_mask = ndimage.binary_dilation(bld_mask, structure=(xx * xx + yy * yy <= r_bld * r_bld))
valid &= ~bld_mask

# Saha, pist, otopark, havuz ve oyun alanları (+1.5 m tampon)
area_im = Image.new("L", (W, H), 0)
area_draw = ImageDraw.Draw(area_im)
for a in cdata["areas"]:
    if a["k"] in ("pitch", "track", "sport", "water", "playground", "parking"):
        area_draw.polygon(poly_px(a["p"]), fill=255)
area_mask = np.asarray(area_im) > 0
r_area = int(round(1.6 * PX_PER_M))
yy, xx = np.ogrid[-r_area:r_area + 1, -r_area:r_area + 1]
area_mask = ndimage.binary_dilation(area_mask, structure=(xx * xx + yy * yy <= r_area * r_area))
valid &= ~area_mask

# Yollar ve yaya yolları
road_im = Image.new("L", (W, H), 0)
road_draw = ImageDraw.Draw(road_im)
for r in cdata["roads"]:
    if len(r["p"]) < 2:
        continue
    pad = 2.0 if r["w"] >= 5 else 2.2
    pw = max(3, int(round((r["w"] + pad) * PX_PER_M)))
    road_draw.line(poly_px(r["p"]), fill=255, width=pw)
valid &= (np.asarray(road_im) == 0)

# Özel bölgeler: Yıldız Store Ring Terminali, Ortabahçe bayrak/sahne, 2 süs ağacı, A Kapısı, duraklar
excl_im = Image.new("L", (W, H), 0)
excl_draw = ImageDraw.Draw(excl_im)
def excl_circle(cx, cz, rad_m):
    px, py = world_to_px(cx, cz)
    rp = rad_m * PX_PER_M
    excl_draw.ellipse((px - rp, py - rp, px + rp, py + rp), fill=255)

excl_circle(-185.0, -50.0, 10.0)   # ORTABAHCE_MERKEZ bayrak
excl_circle(-220.0, -13.0, 14.0)   # SAHNE (Ortabahçe sahnesi)
for st in overrides.get("susAgaclari", []):
    excl_circle(st["x"], st["z"], st.get("r", 4.6) + 4.5)  # 2 süs ağacı çevresi boş kalsın
for d in overrides.get("duraklar", []):
    excl_circle(d["x"], d["z"], 5.0)
# Yıldız Store Ring Terminali dikdörtgeni
c_t, s_t = 0.925, 0.380
term_pts = [
    (133 + u * c_t - v * s_t, -15 + u * s_t + v * c_t)
    for u, v in [(-58, -22), (50, -22), (50, 24), (-58, 24)]
]
excl_draw.polygon(poly_px(term_pts), fill=255)
# A Kapısı ve metro üst geçidi çevresi
excl_circle(555.0, 495.0, 22.0)
valid &= (np.asarray(excl_im) == 0)

# ---------- 2. Uydu görüntüsünden ağaç tacı bölümleme ----------
R, G, B = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
L = 0.299 * R + 0.587 * G + 0.114 * B
maxc = np.maximum(np.maximum(R, G), B)
minc = np.minimum(np.minimum(R, G), B)
S = (maxc - minc) / (maxc + 1e-5)
exg = 2.0 * G - R - B

# 3B taç dokusu (yerel parlaklık pürüzlülüğü; düz biçilmiş çimde çok düşük)
L_smooth = ndimage.gaussian_filter(L, sigma=2.4)
rough = ndimage.gaussian_filter(np.abs(L - L_smooth), sigma=2.2)

# Güneş GD'dan geldiği için ağaç taçlarının KB (-dx, -dy) yanında koyu gölge bulunur
dark_shadow = (L < 0.22).astype(np.float32)
# KB'deki gölgeyi GD'ya (yani ağacın kendi üzerine) taşır: shift (+dy, +dx) = (+2..+9, +2..+9)
sh_conv = ndimage.maximum_filter(dark_shadow, size=7)
nw_shadow = np.zeros_like(L)
for shift_y, shift_x in [(3, 3), (5, 4), (4, 6), (7, 5)]:
    shifted = np.roll(np.roll(dark_shadow, shift_y, axis=0), shift_x, axis=1)
    nw_shadow = np.maximum(nw_shadow, ndimage.maximum_filter(shifted, size=5))

# Ağaç kriterleri:
# 1) Koyu yapraklı / herdemyeşil ağaçlar (selvi, çam, koyu gövdeli taçlar)
evergreen = (
    (G >= R * 1.02) & (G >= B * 0.98) &
    (exg > 0.020) & (L > 0.055) & (L < 0.28) &
    (rough > 0.018)
)
# 2) Güneş alan yapraklı ağaç taçları (zengin yeşil + KB gölge komşuluğu veya yüksek taç dokusu)
sunlit_tree = (
    (G > R + 0.025) & (G > B + 0.020) & (exg > 0.060) &
    (S > 0.16) & (L > 0.14) & (L < 0.55) &
    (((nw_shadow > 0.5) & (rough > 0.020)) | (rough > 0.032))
)

raw_canopy = (evergreen | sunlit_tree) & valid

# Küçük gürültüleri ve ince duvar/çit gölge şeritlerini temizle
struct3 = np.ones((3, 3), dtype=bool)
canopy = ndimage.binary_opening(raw_canopy, structure=struct3)
canopy = ndimage.binary_closing(canopy, structure=struct3) & valid

# ---------- 3. Bireysel ağaç merkezleri (yerel maksimum) ve taç ölçeği ----------
dist = ndimage.distance_transform_edt(canopy)
score = ndimage.gaussian_filter(canopy.astype(np.float32), sigma=2.5) + 0.25 * np.minimum(dist, 8.0)

# Minimum ~4.5 m aralıkla yerel tepe noktaları; dist >= 2.4 ince çit/çalı şeritlerini eler
local_max = (score == ndimage.maximum_filter(score, size=10)) & canopy & (score > 0.72) & (dist >= 2.4)

# Çift pikselleri (aynı değerde komşu tepe) tekilleştir
labeled, n_lbl = ndimage.label(local_max)
coords_px = ndimage.center_of_mass(local_max, labeled, range(1, n_lbl + 1))

# Ağaç noktalarını dünyaya çevir ve gerçek taç genişliğinden ölçek hesapla
trees = []
for py, px in coords_px:
    iy, ix = int(round(py)), int(round(px))
    if not (0 <= iy < H and 0 <= ix < W) or not valid[iy, ix]:
        continue
    # Gerçek ağaç tacı en az %50 yerel doluluğa sahip olmalı (taş/merdiven kenarı çalılarını eler)
    local_fill = float(np.mean(canopy[max(0, iy - 4):min(H, iy + 5), max(0, ix - 4):min(W, ix + 5)]))
    if local_fill < 0.48:
        continue
    local_r_px = float(np.max(dist[max(0, iy - 2):min(H, iy + 3), max(0, ix - 2):min(W, ix + 3)]))
    # IcosahedronGeometry r=1.9 m (çap 3.8 m). scale 0.65..1.65 arası doğal dağılım:
    sc = 0.65 + 0.52 * min(1.0, local_r_px / 5.8) + 0.40 * local_fill
    sc = max(0.65, min(1.60, sc))
    wx, wz = px_to_world(px, py)
    trees.append([round(wx, 1), round(wz, 1), round(sc, 2), (px, py, sc)])

# Son bir yakınlık filtresi (3.4 m'den yakın kopyaları at)
trees_final = []
cells = {}
MIN_D = 3.4
for item in trees:
    x, z, sc, _ = item
    cx, cz = int(math.floor(x / 5.0)), int(math.floor(z / 5.0))
    too_close = False
    for dx in (-1, 0, 1):
        for dz in (-1, 0, 1):
            for ox, oz in cells.get((cx + dx, cz + dz), ()):
                if math.hypot(ox - x, oz - z) < MIN_D:
                    too_close = True
                    break
            if too_close:
                break
        if too_close:
            break
    if not too_close:
        trees_final.append(item)
        cells.setdefault((cx, cz), []).append((x, z))

out_data = {
    "kaynak": "Esri World Imagery (z=18 uydu görüntüsü) üzerinden otomatik taç ve gölge tespiti",
    "not": "Ortabahçe'deki 2 süslenebilir ağaç (susAgaclari) hariç kampüs içi ağaç konumları; her öğe [x, z, olcek].",
    "trees": [[x, z, sc] for x, z, sc, _ in trees_final],
}
out_path = os.path.join(REPO, "data", "campus-trees.json")
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(out_data, f, ensure_ascii=False, separators=(",", ":"))

print(f"Detected {len(trees_final)} real campus trees -> {out_path}")

# ---------- 4. Görsel doğrulama katmanları ----------
ov = sat.copy()
draw = ImageDraw.Draw(ov)
for _, _, _, (px, py, sc) in trees_final:
    rr = 2.2 * sc * PX_PER_M * 0.75
    draw.ellipse((px - rr, py - rr, px + rr, py + rr), outline=(255, 50, 220), width=2)
    draw.ellipse((px - 1.5, py - 1.5, px + 1.5, py + 1.5), fill=(255, 240, 40))

ov.resize((W // 3, H // 3), Image.Resampling.LANCZOS).save(os.path.join(SCRATCH, "trees_overlay_full.png"))

def save_crop(name, wx, wz, half_px=340):
    px, py = world_to_px(wx, wz)
    x0, y0 = max(0, int(px - half_px)), max(0, int(py - half_px))
    x1, y1 = min(W, int(px + half_px)), min(H, int(py + half_px))
    ov.crop((x0, y0, x1, y1)).save(os.path.join(SCRATCH, name))

save_crop("overlay_ortabahce.png", -185, -50, 380)
save_crop("overlay_kimya.png", 65, -165, 360)
save_crop("overlay_egitim_yurt.png", -410, -330, 380)
save_crop("overlay_teknopark_akapi.png", 140, 450, 420)
print("Saved verification overlays in scratch.")

#!/usr/bin/env python3
"""Chroma-key magenta -> transparent, crop, resize, save webp."""
import os, sys
from PIL import Image

ROOT = "/workspace/work/crash-ring"
RAW = os.path.join(ROOT, "assets_raw")
OUT = os.path.join(ROOT, "assets")
os.makedirs(OUT, exist_ok=True)

# name -> (target height, quality, is_background)
SPEC = {
    "title": 0,
    "blaze_full": 360, "volt_full": 360, "tank_full": 380,
    "blaze_port": 260, "volt_port": 260, "tank_port": 260,
    "e_thug": 300, "e_shield": 300, "e_runner": 280,
    "e_bomber": 290, "e_brute": 340, "e_drone": 250,
    "boss_jo": 460, "boss_rip": 460, "boss_king": 500, "boss_queen": 470, "boss_crane": 520,
    "bg_alley": 0, "bg_roof": 0, "bg_ring": 0, "bg_club": 0, "bg_dock": 0,
}
ICONS = ["ic_bolt", "ic_flame", "ic_giant", "ic_shock", "ic_blood", "ic_clone",
         "ic_frost", "ic_iron", "ic_frenzy", "ic_focus", "ic_regen", "ic_magnet",
         "ic_blast", "ic_time", "ic_aura", "ic_spin",
         "ic_quake", "ic_venom", "ic_thorns", "ic_static", "ic_comet", "ic_drum",
         "ic_twin", "ic_hook", "ic_heat", "ic_bomb", "ic_mirror", "ic_wild"]


def chroma(im):
    im = im.convert("RGBA")
    px = im.load()
    w, h = im.size
    # magenta detection with soft edge
    def is_bg(r, g, b):
        return r > 140 and b > 140 and g < 120 and (r - g) > 70 and (b - g) > 70
    # flood from border to avoid nuking magenta inside the character
    seen = bytearray(w * h)
    stack = []
    for x in range(w):
        stack.append((x, 0)); stack.append((x, h - 1))
    for y in range(h):
        stack.append((0, y)); stack.append((w - 1, y))
    while stack:
        x, y = stack.pop()
        if x < 0 or y < 0 or x >= w or y >= h:
            continue
        i = y * w + x
        if seen[i]:
            continue
        r, g, b, a = px[x, y]
        if not is_bg(r, g, b):
            continue
        seen[i] = 1
        px[x, y] = (r, g, b, 0)
        stack.append((x + 1, y)); stack.append((x - 1, y))
        stack.append((x, y + 1)); stack.append((x, y - 1))
    # despeckle: soften remaining near-magenta fringe into transparency
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if is_bg(r, g, b) and r > 200 and b > 200:
                px[x, y] = (r, g, b, 0)
    return im


def trim(im, pad=6):
    bbox = im.getbbox()
    if not bbox:
        return im
    l, t, r, b = bbox
    l = max(0, l - pad); t = max(0, t - pad)
    r = min(im.size[0], r + pad); b = min(im.size[1], b + pad)
    return im.crop((l, t, r, b))


def resize_h(im, target):
    w, h = im.size
    if h <= target:
        return im
    s = target / h
    return im.resize((max(1, int(w * s)), target), Image.LANCZOS)


def main():
    total = 0
    for name in os.listdir(RAW):
        if not name.endswith(".png"):
            continue
        key = name[:-4]
        if key == "test_blaze":
            continue
        src = os.path.join(RAW, name)
        im = Image.open(src)
        if key.startswith("bg_") or key == "title":
            w, h = im.size
            tw = 640
            im = im.convert("RGB").resize((tw, int(h * tw / w)), Image.LANCZOS)
            q = 82
        else:
            im = resize_h(trim(chroma(im), 4), SPEC.get(key, 160) if not key.startswith("ic_") else 132)
            q = 88
        dst = os.path.join(OUT, key + ".webp")
        im.save(dst, "WEBP", quality=q, method=6)
        sz = os.path.getsize(dst)
        total += sz
        print("%-12s %5dx%-5d %6.1f KB" % (key, im.size[0], im.size[1], sz / 1024))
    print("total %.2f MB" % (total / 1024 / 1024))


if __name__ == "__main__":
    main()

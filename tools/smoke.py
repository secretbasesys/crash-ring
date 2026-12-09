#!/usr/bin/env python3
"""CRASH RING smoke: load, console errors, title/battle screenshots."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"
SHOTS = "/workspace/work/crash-ring/shots"
os.makedirs(SHOTS, exist_ok=True)

W, H = int(sys.argv[1]) if len(sys.argv) > 1 else 390, int(sys.argv[2]) if len(sys.argv) > 2 else 844

errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg.on("console", lambda m: errors.append(("console." + m.type, m.text)) if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errors.append(("pageerror", str(e))))
    pg.goto(URL)
    pg.wait_for_timeout(1200)
    pg.screenshot(path=f"{SHOTS}/smoke_title_{W}x{H}.png")
    st = pg.evaluate("()=>window.CR_QA? window.CR_QA.state(): null")
    print("title state:", st)
    pg.evaluate("()=>{CR_QA.start('blaze',0)}")
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{SHOTS}/smoke_battle_{W}x{H}.png")
    pg.wait_for_timeout(1500)
    st = pg.evaluate("()=>CR_QA.state()")
    print("battle state:", json.dumps(st, ensure_ascii=False)[:800])
    pg.screenshot(path=f"{SHOTS}/smoke_battle2_{W}x{H}.png")
    print("errors:", errors[:12])
    print("crashErr:", pg.evaluate("()=>window.__crashErr||null"))
    b.close()

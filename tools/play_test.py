#!/usr/bin/env python3
"""CRASH RING real-input play test: drag joystick, punch, charge, dodge."""
import os, sys, json, math, time
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"
SHOTS = "/workspace/work/crash-ring/shots"
os.makedirs(SHOTS, exist_ok=True)
W = int(sys.argv[1]) if len(sys.argv) > 1 else 390
H = int(sys.argv[2]) if len(sys.argv) > 2 else 844
TAG = f"{W}x{H}"

errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg.on("console", lambda m: errors.append((m.type, m.text)) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append(("pageerror", str(e))))
    pg.goto(URL)
    pg.wait_for_timeout(900)
    print("view:", pg.evaluate("()=>CR_QA.view().view"))
    pg.evaluate("()=>CR_QA.start('blaze',0)")
    pg.wait_for_timeout(700)
    pg.screenshot(path=f"{SHOTS}/play_{TAG}_a_start.png")
    # joystick drag toward nearest enemy using real mouse
    t0 = time.time()
    shot = 0
    while time.time() - t0 < 26:
        st = pg.evaluate("()=>CR_QA.state()")
        pl = pg.evaluate("()=>CR_QA.player()")
        if st["mode"] == "cards":
            pg.screenshot(path=f"{SHOTS}/play_{TAG}_cards.png")
            ids = pg.evaluate("()=>CR_QA.cards()")
            print("cards:", ids)
            pg.click("#cardList .card:first-child")
            pg.wait_for_timeout(300)
            pg.screenshot(path=f"{SHOTS}/play_{TAG}_after_card.png")
            continue
        # pick nearest enemy
        if st["porder"]:
            px, py = pl["x"], pl["y"]
            e = min(st["porder"], key=lambda q: (q["x"] - px) ** 2 + (q["y"] - py) ** 2)
            vr = pg.evaluate("()=>CR_QA.view()")
            camx, camy = vr["cam"]["x"], vr["cam"]["y"]
            sc = vr["view"]["scale"]
            sx = (e["x"] - camx) * sc + W / 2
            sy = (e["y"] - camy) * sc + H / 2
            ang = math.atan2(sy - H * 0.6, sx - W * 0.4)
        else:
            ang = 0.3
        # drag joystick
        pg.mouse.move(W * 0.4, H * 0.6)
        pg.mouse.down()
        pg.mouse.move(W * 0.4 + math.cos(ang) * 52, H * 0.6 + math.sin(ang) * 52, steps=2)
        pg.wait_for_timeout(180)
        pg.mouse.up()
        # punch button taps
        bb = pg.query_selector("#btnPunch").bounding_box()
        pg.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2)
        pg.mouse.down()
        pg.wait_for_timeout(60)
        pg.mouse.up()
        pg.wait_for_timeout(90)
        if shot < 4 and time.time() - t0 > 6 * (shot + 1):
            pg.screenshot(path=f"{SHOTS}/play_{TAG}_b{shot}.png")
            shot += 1
            
    st = pg.evaluate("()=>CR_QA.state()")
    print("end state:", json.dumps({k: st[k] for k in ("mode", "wave", "hp", "kills", "coins", "enemies", "shake", "combo", "offscreenTele", "offscreenAttacks")}, ensure_ascii=False))
    pg.screenshot(path=f"{SHOTS}/play_{TAG}_z_end.png")
    print("errors:", errors[:6])
    print("crashErr:", pg.evaluate("()=>window.__crashErr||null"))
    b.close()

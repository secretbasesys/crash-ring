#!/usr/bin/env python3
"""v1.1.0 hero shots from real input (no state injection beyond the arena start)."""
import os
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CH = "/workspace/.cache/chrome/chrome-linux64/chrome"
SH = "/workspace/work/crash-ring/shots"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CH, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: print("ERR", e))
    pg.goto("file:///workspace/downloads/crash-ring.html#qa")
    pg.wait_for_timeout(1000)
    pg.click('[data-act="newrun"]'); pg.wait_for_timeout(300)
    pg.click('.charCard[data-act="pick:blaze"]'); pg.wait_for_timeout(300)
    # a returning player would have the alley cleared — mark it so the rooftop card is open
    pg.evaluate("()=>{ CR.G.meta.arenaClear.alley=true; CR.G.saveMeta(); CR.UI.renderMap(); }")
    pg.wait_for_timeout(200)
    # arena 1 = rooftop helipad
    pg.click('.arenaCard[data-act="arena:1"]')
    pg.wait_for_timeout(2600)
    bb = pg.query_selector("#btnPunch").bounding_box()
    cx, cy = bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2
    # walk in and brawl with real taps until a comic shout is on screen
    got = False
    for round_ in range(14):
        pg.mouse.move(cx, cy); pg.mouse.down(); pg.wait_for_timeout(40); pg.mouse.up()
        pg.wait_for_timeout(170)
        if pg.evaluate("()=>CR.G.pops.some(q=>q.comic)"):
            pg.screenshot(path=f"{SH}/v11_hero_roof_390.png")
            got = True
            break
    print("comic shot", got)
    pg.wait_for_timeout(400)
    # guard-break shot against the shield enemy with real hold
    pg.mouse.move(cx, cy); pg.mouse.down(); pg.wait_for_timeout(820); pg.mouse.up()
    pg.wait_for_timeout(190)
    pg.screenshot(path=f"{SH}/v11_hero_hold_390.png")
    # a plain battle moment with the skill chips
    pg.wait_for_timeout(900)
    pg.screenshot(path=f"{SH}/v11_hero_battle_390.png")
    pg.close()
    b.close()

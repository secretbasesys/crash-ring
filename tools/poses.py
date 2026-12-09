#!/usr/bin/env python3
"""CRASH RING staged screenshots for visual review."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"
SHOTS = "/workspace/work/crash-ring/shots"
W, H = 390, 844
os.makedirs(SHOTS, exist_ok=True)
errors = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(900)

    def snap(name):
        pg.wait_for_timeout(60)
        pg.screenshot(path=f"{SHOTS}/pose_{name}.png")

    # 1. impact
    pg.evaluate("""()=>{
      CR_QA.start('blaze',0);
      const G=CR.G, p=G.player; p.x=G.W/2; p.y=G.H/2; G.cam.x=p.x; G.cam.y=p.y;
      G.ents.length=0;
      CR_QA.spawnAt('thug', p.x+70, p.y-6);
      CR_QA.spawnAt('thug', p.x+120, p.y+40);
      CR_QA.spawnAt('shield', p.x-90, p.y+30);
    }""")
    pg.wait_for_timeout(700)
    pg.evaluate("()=>{ CR_QA.punch(2); }")
    pg.wait_for_timeout(130)
    snap("impact")
    pg.wait_for_timeout(400)
    snap("impact2")

    # 2. charge heavy
    pg.evaluate("()=>{ CR_QA.heavy(1.0) }")
    pg.wait_for_timeout(260)
    snap("heavy")

    # 3. just dodge
    pg.evaluate("()=>{ CR_QA.just() }")
    pg.wait_for_timeout(90)
    snap("just")

    # 4. skills applied visuals
    pg.evaluate("""()=>{ ['bolt','flame','giant','shock','clone'].forEach(id=>CR_QA.give(id));
      CR_QA.setHp(999); }""")
    pg.wait_for_timeout(300)
    pg.evaluate("()=>{ CR_QA.punch(2) }")
    pg.wait_for_timeout(150)
    snap("skills")

    # 5. boss – arena 1
    pg.evaluate("()=>{ CR_QA.start('tank',1); }")
    pg.wait_for_timeout(600)
    pg.evaluate("()=>{ const G=CR.G; CR_QA.bossNow('rip'); }")
    pg.wait_for_timeout(1400)
    snap("boss_rip")

    # 6. arena 3 background
    pg.evaluate("()=>{ CR_QA.start('volt',2); }")
    pg.wait_for_timeout(1400)
    snap("arena3")

    # 7. many enemies brawl
    pg.evaluate("""()=>{ const G=CR.G,p=G.player;p.x=G.W/2;p.y=G.H/2;G.cam.x=p.x;G.cam.y=p.y;
      for(let i=0;i<7;i++){ const a=i/7*6.28; CR_QA.spawnAt(['thug','runner','bomber','brute','drone'][i%5], p.x+Math.cos(a)*150, p.y+Math.sin(a)*110);} }""")
    pg.wait_for_timeout(1600)
    snap("brawl")
    print("errors:", errors[:5])
    b.close()

#!/usr/bin/env python3
"""v1.3 framing shots: boss + wave fights at each viewport."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CH = "/workspace/.cache/chrome/chrome-linux64/chrome"
SH = "/workspace/work/crash-ring/shots"
tag = sys.argv[1] if len(sys.argv) > 1 else "v13"

VIEWS = [(390, 844), (320, 568), (844, 390), (1280, 800)]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CH, args=["--no-sandbox"])
    for W, H in VIEWS:
        pg = b.new_page(viewport={"width": W, "height": H})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto("file:///workspace/downloads/crash-ring.html#qa"); pg.wait_for_timeout(900)
        pg.evaluate("""()=>{CR_QA.start('blaze',2);const G=CR.G,p=G.player;
          p.x=G.W/2;p.y=G.H*0.55;G.cam.x=p.x;G.cam.y=p.y;
          ['bolt','flame','shock'].forEach(s=>CR_QA.give(s));CR_QA.setHp(160);}""")
        pg.wait_for_timeout(500)
        pg.evaluate("()=>CR_QA.bossNow('queen')")
        pg.wait_for_timeout(2200)
        st = pg.evaluate("""()=>{const G=CR.G,v=G.view,p=G.player;
          const boss=G.ents.find(e=>e.kind==='boss'&&!e.dead);
          const ps=G.toScreen(p.x,p.y);
          const bs=boss?G.toScreen(boss.x,boss.y):null;
          return {w:v.w,h:v.h,scale:+v.scale.toFixed(3),top:v.top,bot:v.bot,cy:v.cy,
            wu:+v.wu.toFixed(0),hu:+v.hu.toFixed(0),W:G.W,H:G.H,
            player:[Math.round(ps.x),Math.round(ps.y)],
            boss:bs?[Math.round(bs.x),Math.round(bs.y)]:null,
            fill:+(v.hu/G.H).toFixed(2)}}""")
        print(W, H, json.dumps(st), "errs", errs[:2])
        pg.screenshot(path=f"{SH}/{tag}_boss_{W}x{H}.png")
        # wave shot with a crowd
        pg.evaluate("""()=>{const G=CR.G,p=G.player;G.ents.length=0;G.run.spawnQueue=[];
          ['thug','shield','runner','bomber','brute','drone'].forEach((t,i)=>{
            const a=i/6*Math.PI*2; CR_QA.spawnAt(t,p.x+Math.cos(a)*120,p.y+Math.sin(a)*105);});}""")
        pg.wait_for_timeout(900)
        pg.screenshot(path=f"{SH}/{tag}_wave_{W}x{H}.png")
        pg.close()
    b.close()

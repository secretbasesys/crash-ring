#!/usr/bin/env python3
"""Final hero screenshots."""
import os
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CH = "/workspace/.cache/chrome/chrome-linux64/chrome"
SH = "/workspace/work/crash-ring/shots"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CH, args=["--no-sandbox"])
    # 390 hero: king boss fight
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.goto("file:///workspace/downloads/crash-ring.html#qa"); pg.wait_for_timeout(900)
    pg.evaluate("""()=>{
      CR_QA.start('blaze',2);
      const G=CR.G,p=G.player; p.x=G.W/2; p.y=G.H*0.55; G.cam.x=p.x; G.cam.y=p.y;
      ['bolt','flame','shock'].forEach(s=>CR_QA.give(s));
      CR_QA.setHp(160);
    }""")
    pg.wait_for_timeout(700)
    pg.evaluate("()=>CR_QA.bossNow('queen')")
    pg.wait_for_timeout(2400)
    pg.evaluate("""()=>{ const G=CR.G, p=G.player; const b=G.ents.find(e=>e.kind==='boss');
      if (b) { b.x=p.x+118; b.y=p.y-38; b.st='idle'; b.cd=1.2; G.cam.x=p.x+40; G.cam.y=p.y-20; }
      for(let i=0;i<20;i++) G.update(1/60);
      for(let i=0;i<3;i++){ G.startPunch(); CR.G.update(1/60); } }""")
    pg.wait_for_timeout(120)
    pg.screenshot(path=f"{SH}/final_king_390.png")
    pg.evaluate("""()=>{const G=CR.G; const b=G.ents.find(e=>e.kind==='boss'); if(b){ b.hp=b.maxHp*0.45; } }""")
    pg.wait_for_timeout(500)
    pg.evaluate("""()=>{const G=CR.G; const b=G.ents.find(e=>e.kind==='boss'); if(b) G.hitEnemy(b, 9999,{from:G.player, crit:true}); }""")
    pg.wait_for_timeout(1800)
    pg.screenshot(path=f"{SH}/final_win_390.png")
    pg.close()

    # desktop
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    pg.goto("file:///workspace/downloads/crash-ring.html#qa"); pg.wait_for_timeout(900)
    pg.evaluate("""()=>{
      CR_QA.start('tank',1);
      const G=CR.G,p=G.player; p.x=G.W/2; p.y=G.H/2; G.cam.x=p.x; G.cam.y=p.y;
      ['giant','blast','frost'].forEach(s=>CR_QA.give(s));
    }""")
    pg.wait_for_timeout(700)
    pg.evaluate("""()=>{const G=CR.G,p=G.player;
      for(let i=0;i<5;i++){ const a=i/5*6.28; CR_QA.spawnAt(['thug','shield','runner','bomber','brute'][i], p.x+Math.cos(a)*130, p.y+Math.sin(a)*100); }
    }""")
    pg.wait_for_timeout(1400)
    pg.evaluate("()=>{ CR.G.startPunch(); CR.G.update(1/60); CR.G.startPunch(); }")
    pg.wait_for_timeout(180)
    pg.screenshot(path=f"{SH}/final_desktop_1280.png")
    pg.close()
    print("ok")
    b.close()

#!/usr/bin/env python3
import os
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CH="/workspace/.cache/chrome/chrome-linux64/chrome"; SH="/workspace/work/crash-ring/shots"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CH,args=["--no-sandbox"])
    for W,H in [(390,844),(320,568)]:
        pg=b.new_page(viewport={"width":W,"height":H})
        pg.goto("file:///workspace/downloads/crash-ring.html#qa"); pg.wait_for_timeout(900)
        pg.evaluate("""()=>{CR_QA.start('blaze',4);const G=CR.G,p=G.player;
          G.banner=null; G.ents.length=0; G.run.spawnQueue=[]; G.run.pending=0;
          p.x=G.W/2;p.y=G.H/2;G.cam.x=p.x;G.cam.y=p.y;
          const vr=G.viewRect();
          CR_QA.spawnAt('thug', vr.x-170, p.y-60);
          CR_QA.spawnAt('runner', vr.x+vr.w+150, p.y+40);
          CR_QA.spawnAt('bomber', p.x+90, vr.y-160);
          CR_QA.spawnAt('drone', p.x-70, vr.y+vr.h+150);
          G.ents.forEach(e=>{e.st='idle';e.cd=999;e.enterT=0;});
          for(let i=0;i<20;i++) G.update(1/60);
          G.banner=null;}""")
        pg.wait_for_timeout(300)
        pg.evaluate("()=>{CR.G.banner=null; CR.R.frame();}")
        pg.screenshot(path=f"{SH}/v13_markers_{W}x{H}.png")
        print(W,H,pg.evaluate("()=>CR.G.qa.markers"))
        pg.close()
    b.close()

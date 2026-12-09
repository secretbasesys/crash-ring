#!/usr/bin/env python3
import os
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CH="/workspace/.cache/chrome/chrome-linux64/chrome"; SH="/workspace/work/crash-ring/shots"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CH,args=["--no-sandbox"])
    pg=b.new_page(viewport={"width":1280,"height":720}, device_scale_factor=1)
    pg.goto("file:///workspace/downloads/crash-ring.html#qa"); pg.wait_for_timeout(900)
    pg.evaluate("""()=>{CR_QA.start('blaze',4);const G=CR.G,p=G.player;
      G.banner=null; ['bolt','flame','giant'].forEach(s=>CR_QA.give(s));
      p.x=G.W/2;p.y=G.H*0.55;G.cam.x=p.x;G.cam.y=p.y-10;
      const rr=[['thug',150,-40],['shield',170,60],['runner',-160,30],['bomber',-150,-80],['brute',90,-130],['drone',-60,-150]];
      rr.forEach(([t,dx,dy])=>CR_QA.spawnAt(t,p.x+dx,p.y+dy));
      CR_QA.spawnBoss('king');
      G.ents.forEach(e=>{ if(e.kind==='enemy'){ e.st='idle'; e.cd=999; } });
      const b=G.ents.find(e=>e.kind==='boss'); if(b){b.x=p.x+250;b.y=p.y-70;b.st='idle';b.cd=999;}
      for(let i=0;i<40;i++) G.update(1/60);
      G.banner=null; G.cam.x=p.x+40; G.cam.y=p.y-20;
      for(let i=0;i<12;i++){ G.startPunch(); G.update(1/60); }
      CR.R.frame();}""")
    pg.wait_for_timeout(250)
    pg.screenshot(path=f"{SH}/v13_thumb_1280.png")
    print("ok")
    pg.close(); b.close()

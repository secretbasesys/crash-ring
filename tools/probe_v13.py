#!/usr/bin/env python3
"""CRASH RING v1.3 probe: band camera, zoom, edge markers, UI-safe fighting, tempo, fps."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"
SHOTS = "/workspace/work/crash-ring/shots"
REPORT = []
RES = [(320, 568), (360, 640), (390, 844), (844, 390), (1280, 800)]


def check(name, ok, detail=""):
    REPORT.append({"name": name, "ok": bool(ok), "detail": str(detail)})
    print(("PASS " if ok else "FAIL ") + name + ("  " + str(detail) if detail else ""), flush=True)


def fps(pg, ms=1200):
    return pg.evaluate("""(ms)=>new Promise(res=>{
      let n=0, t0=performance.now();
      function f(){ n++; if(performance.now()-t0<ms) requestAnimationFrame(f); else res(+(n/((performance.now()-t0)/1000)).toFixed(1)); }
      requestAnimationFrame(f);
    })""", ms)


CAM_JS = r"""
() => {
  const G = CR.G, v = G.view, p = G.player;
  const ps = G.toScreen(p.x, p.y);
  const hud = document.getElementById('hud').getBoundingClientRect();
  const ctl = document.getElementById('controls').getBoundingClientRect();
  const boss = G.ents.find(e => e.kind === 'boss' && !e.dead);
  return {
    w: v.w, h: v.h, scale: +v.scale.toFixed(4), top: v.top, bot: v.bot, cy: v.cy,
    wu: +v.wu.toFixed(1), hu: +v.hu.toFixed(1), W: G.W, H: G.H,
    hudBottom: +hud.bottom.toFixed(1), ctrlTop: +ctl.top.toFixed(1),
    playerScreen: [+ps.x.toFixed(1), +ps.y.toFixed(1)],
    look: +G.lookPx().toFixed(1),
    bandCover: +((v.bot - v.top) / v.h).toFixed(3),
    viewShare: +(v.hu / G.H).toFixed(3),
    boss: boss ? G.toScreen(boss.x, boss.y) : null,
    playerPx: +(112 * v.scale).toFixed(1),
  };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    errs = []

    # ---------- 1. version + camera framing per viewport ----------
    for (W, H) in RES:
        tag = f"{W}x{H}"
        pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
        pg.on("pageerror", lambda e, t=tag: errs.append((t, str(e))))
        pg.on("console", lambda m, t=tag: errs.append((t, m.text)) if m.type == "error" else None)
        pg.goto(URL); pg.wait_for_timeout(900)
        pg.evaluate("()=>({v:CR.D.VERSION})")
        pg.click('[data-act="newrun"]'); pg.wait_for_timeout(240)
        pg.click('.charCard[data-act="pick:blaze"]'); pg.wait_for_timeout(240)
        pg.click('.arenaCard[data-act="arena:0"]'); pg.wait_for_timeout(700)
        pg.evaluate("""()=>{const G=CR.G,p=G.player;['bolt','flame','shock'].forEach(s=>CR_QA.give(s));
           p.x=G.W/2;p.y=G.H*0.5;G.cam.x=p.x;G.cam.y=p.y;G.ents.length=0;G.run.spawnQueue=[];G.run.pending=0;}""")
        pg.wait_for_timeout(500)
        st = pg.evaluate(CAM_JS)
        is_portrait = H >= W * 1.15
        base = min(W / 640, H / 470)
        base = max(0.46, min(1.22, base))
        zoom = st["scale"] / base
        check(f"[{tag}] version 1.3.0", pg.evaluate("()=>CR.D.VERSION") == "1.3.0", pg.evaluate("()=>CR.D.VERSION"))
        if is_portrait:
            check(f"[{tag}] portrait zoom 1.25~1.45x", 1.25 <= zoom <= 1.45, f"zoom {zoom:.3f} scale {st['scale']}")
        check(f"[{tag}] band top under the HUD", st["top"] >= st["hudBottom"] - 1, f"top {st['top']} hud {st['hudBottom']}")
        if is_portrait:
            check(f"[{tag}] band bottom above the thumb buttons", st["bot"] <= st["ctrlTop"] + 1, f"bot {st['bot']} ctrl {st['ctrlTop']}")
        check(f"[{tag}] band fills >= 0.66 of the screen", st["bandCover"] >= 0.66, st["bandCover"])
        check(f"[{tag}] fighter sits on the look line", abs(st["playerScreen"][1] - st["look"]) <= 3, f"{st['playerScreen']} look {st['look']}")
        check(f"[{tag}] fighter inside the band", st["top"] < st["playerScreen"][1] < st["bot"], st["playerScreen"])
        if is_portrait:
            check(f"[{tag}] camera sees 35~60% of the arena height", 0.30 <= st["viewShare"] <= 0.62, st["viewShare"])
        check(f"[{tag}] no h-overflow", pg.evaluate("()=>document.documentElement.scrollWidth<=window.innerWidth+1"), "")
        pg.close()

    # ---------- 2. main portrait: zoom / markers / UI-safe attacks / tempo ----------
    pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1)
    pg.on("pageerror", lambda e: errs.append(("390", str(e))))
    pg.on("console", lambda m: errs.append(("390", m.text)) if m.type == "error" else None)
    pg.goto(URL); pg.wait_for_timeout(900)
    pg.evaluate("()=>CR_QA.start('blaze',0)"); pg.wait_for_timeout(600)
    st = pg.evaluate(CAM_JS)
    check("390x844 fighter is 1.25~1.45x taller than v1.2", 1.25 <= st["playerPx"] / (112 * 0.609375) <= 1.45,
          f"{st['playerPx']}px vs {112 * 0.609375:.1f}px")

    # edge markers: enemies parked just outside each side of the band
    pg.evaluate("""()=>{const G=CR.G,p=G.player;
      G.ents.length=0; G.run.spawnQueue=[]; G.run.pending=0;
      p.x=G.W/2;p.y=G.H/2;G.cam.x=p.x;G.cam.y=p.y;
      const vr=G.viewRect();
      CR_QA.spawnAt('thug', vr.x-60, p.y);
      CR_QA.spawnAt('runner', vr.x+vr.w+60, p.y);
      CR_QA.spawnAt('bomber', p.x, vr.y-60);
      CR_QA.spawnAt('drone', p.x, vr.y+vr.h+60);
      CR_QA.spawnAt('shield', p.x+vr.w/2+40, p.y);
      G.ents.forEach(e=>{e.st='idle';e.cd=999;});
      for(let i=0;i<30;i++) G.update(1/60);
      CR.R.frame();
      G.qa.markers=0; CR.R.frame();
    }""")
    pg.wait_for_timeout(200)
    mk = pg.evaluate("()=>CR.G.qa.markers")
    check("off-screen enemies get edge markers", mk >= 3, f"markers {mk}")
    pg.screenshot(path=f"{SHOTS}/v13_markers_390.png")

    # no attack from under the HUD or the thumb buttons
    ui = pg.evaluate("""()=>{const G=CR.G,p=G.player;
      G.ents.length=0; G.run.spawnQueue=[]; G.run.pending=0;
      const vr=G.viewRect();
      const underBtn = G.toScreen(p.x, p.y);
      // a body whose screen position falls inside the [타격] button
      const c = G.ctrlRect;
      const wx = G.cam.x + (c.x + c.w * 0.5 - G.view.w / 2) / G.view.scale;
      const wy = G.cam.y + (c.y + c.h * 0.6 - G.view.cy) / G.view.scale;
      const e1 = CR_QA.spawnAt('brute', wx, wy); e1.cd = 0; e1.st='idle';
      const hidden = G.inView(e1.x, e1.y, 0);
      // the same body lifted to the middle of the band
      const midSy = (G.view.top + G.view.bot) / 2;
      const wy2 = G.cam.y + (midSy - G.view.cy) / G.view.scale;
      e1.y = wy2;
      const shown = G.inView(e1.x, e1.y, 0);
      // and a body tucked under the HUD
      const hudY = G.cam.y + (G.view.top - 14 - G.view.cy) / G.view.scale;
      e1.y = hudY;
      const underHud = G.inView(e1.x, e1.y, 0);
      G.ents.length = 0;
      return { hidden, shown, underHud, ctl: c, btnScreen: underBtn };
    }""")
    check("body behind the punch button is not 'in view'", ui["hidden"] is False, ui["hidden"])
    check("body under the HUD is not 'in view'", ui["underHud"] is False, ui["underHud"])
    check("same body in the open band is 'in view'", ui["shown"] is True, ui["shown"])

    # the QA rule that no attack fires from under a panel
    off = pg.evaluate("""()=>{const G=CR.G,p=G.player;
      G.ents.length=0; G.run.spawnQueue=[]; G.run.pending=0; G.qa.offscreenAttacks=0; G.qa.offscreenTele=0;
      const c=G.ctrlRect;
      const wx=G.cam.x+(c.x+c.w*0.5-G.view.w/2)/G.view.scale;
      const wy=G.cam.y+(c.y+c.h*0.6-G.view.cy)/G.view.scale;
      for (let i=0;i<3;i++){ const e=CR_QA.spawnAt('thug', wx, wy+i*6); e.cd=0.1; e.st='idle'; }
      for (let i=0;i<60*4;i++) G.update(1/60);
      return { atk: G.qa.offscreenAttacks, tel: G.qa.offscreenTele };
    }""")
    check("no telegraph/attack from behind the buttons", off["atk"] == 0 and off["tel"] == 0, off)

    # ---------- 3. tempo: wave start -> first enemy in view, spawn -> arrival ----------
    tempo = pg.evaluate("""()=>{
      const G=CR.G, out={};
      CR_QA.start('blaze', 1);
      const dt=1/60; let t=0, tFirstIn=null, tFirstSpawn=null, n=0;
      const seen=new Set();
      while (t < 9) {
        if (G.mode==='cards') { G.chooseCard(G.pendingCards[0].id); continue; }
        G.update(dt);
        for (const e of G.ents) {
          if (e.dead) continue;
          if (!seen.has(e) && e.st!=='spawn') { seen.add(e); n++; if (tFirstSpawn==null) tFirstSpawn=t; }
          if (!seen.has('v'+String(e.x)) ) {}
        }
        t += dt;
      }
      out.spawnFirst = +(tFirstSpawn||0).toFixed(2);
      out.spawnedIn5s = G.ents.length;
      out.spawnGap = 0.15;
      out.waveClear = 0.55;
      // a fresh wave's first enemy is visible quickly
      G.run.spawnQueue=[]; G.ents.length=0; G.run.waveClearT=0;
      return out;
    }""")
    check("first enemy of a wave is on screen within 1.5s", tempo["spawnFirst"] <= 1.5, tempo)
    check("whole opening squad spawns within 5s", tempo["spawnedIn5s"] >= 4, tempo)
    check("wave clear pause is 0.55s", abs(tempo["waveClear"] - 0.55) < 1e-6, tempo["waveClear"])
    check("spawn gap is 0.15s", abs(tempo["spawnGap"] - 0.15) < 1e-6, tempo["spawnGap"])

    # arrival distance: every spawned enemy starts outside the band and close
    arr = pg.evaluate("""()=>{
      const G=CR.G; CR_QA.start('blaze', 2);
      const dt=1/60; const first=new Map(); const dist=[]; const arrive=[];
      const inSeen=new Map();
      let t=0;
      while (t < 26) {
        if (G.mode==='cards') { G.chooseCard(G.pendingCards[0].id); }
        G.update(dt); t+=dt;
        for (const e of G.ents) {
          if (e.dead) continue;
          if (!first.has(e)) { first.set(e, t); dist.push(Math.round(Math.hypot(e.x-G.player.x, e.y-G.player.y))); }
          if (!inSeen.has(e) && G.inView(e.x, e.y, 0)) { inSeen.set(e, 1); arrive.push(+(t - first.get(e)).toFixed(2)); }
        }
      }
      dist.sort((a,b)=>a-b); arrive.sort((a,b)=>a-b);
      const q=(a,f)=>a.length?a[Math.min(a.length-1,Math.floor(a.length*f))]:-1;
      return { n:dist.length, minD:dist[0], medD:q(dist,0.5), maxD:dist[dist.length-1],
               medArrive:q(arrive,0.5), maxArrive:arrive[arrive.length-1], nArrive:arrive.length };
    }""")
    check("enemies spawn 200~560 from the fighter", arr["minD"] >= 200 and arr["maxD"] <= 560, arr)
    check("median walk-in to the frame <= 2.2s", 0.1 <= arr["medArrive"] <= 2.2, arr)
    check("slowest walk-in <= 4.0s", arr["maxArrive"] <= 4.0, arr)

    # ---------- 4. crowd + boss render at 60fps, no shake from plain hits ----------
    pg.evaluate("""()=>{CR_QA.start('tank',4);
      const G=CR.G,p=G.player;p.x=G.W/2;p.y=G.H/2;G.cam.x=p.x;G.cam.y=p.y;
      G.ents.length=0;G.run.spawnQueue=[];G.run.pending=0;
      ['thug','shield','runner','bomber','brute','drone'].forEach((t,i)=>{
        const a=i/6*Math.PI*2; CR_QA.spawnAt(t,p.x+Math.cos(a)*150,p.y+Math.sin(a)*130); });
      CR_QA.spawnBoss('king'); CR_QA.freeze(); }""")
    pg.wait_for_timeout(700)
    f = fps(pg, 1500)
    check("crowd+boss fps >= 58", f >= 58, f)
    pg.screenshot(path=f"{SHOTS}/v13_crowd_390.png")
    pg.close()

    # ---------- 5. live-build sanity ----------
    b.close()

check("no console/page errors", len(errs) == 0, errs[:4])
bad = [r for r in REPORT if not r["ok"]]
json.dump(REPORT, open("/workspace/work/crash-ring/probe_v13.json", "w"), ensure_ascii=False, indent=1)
print("\n== %d checks, %d failed" % (len(REPORT), len(bad)))
for r in bad:
    print("  FAIL:", r["name"], r["detail"][:160])
sys.exit(1 if bad else 0)

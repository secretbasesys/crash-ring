#!/usr/bin/env python3
"""CRASH RING v1.1.0 probe: toast placement, font split, camera vs thumb buttons."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"
SHOTS = "/workspace/work/crash-ring/shots"
os.makedirs(SHOTS, exist_ok=True)
REPORT = []


def check(name, ok, detail=""):
    REPORT.append({"name": name, "ok": bool(ok), "detail": str(detail)})
    print(("PASS " if ok else "FAIL ") + name + ("  " + str(detail) if detail else ""), flush=True)


RECTS = r"""
() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect();
    return {x:b.left,y:b.top,w:b.width,h:b.height,r:b.right,b:b.bottom}; };
  const G = CR.G;
  const sc = G.view.scale, W = G.view.w, H = G.view.h;
  const scr = (x, y) => ({ x: (x - G.cam.x) * sc + W / 2, y: (y - G.cam.y) * sc + H / 2 });
  const p = G.player;
  let player = null;
  if (p) {
    const fp = scr(p.x, p.y);
    const hpx = 112 * sc, wpx = 68 * sc;
    player = { x: fp.x - wpx/2, y: fp.y - hpx, w: wpx, h: hpx, r: fp.x + wpx/2, b: fp.y };
  }
  const boss = G.ents.find(e => e.kind === 'boss' && !e.dead);
  let bossR = null;
  if (boss) {
    const bs = scr(boss.x, boss.y);
    const hpx = boss.def.h * sc, wpx = hpx * 0.62;
    bossR = { x: bs.x - wpx/2, y: bs.y - hpx, w: wpx, h: hpx, r: bs.x + wpx/2, b: bs.y };
  }
  const toastEls = Array.from(document.querySelectorAll('#toasts .toast')).filter(e => {
    const c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0.05;
  });
  const toasts = toastEls.map(r);
  const strip = r(document.getElementById('toasts'));
  // wave banner band, straight from render.js
  const banner = { x: W/2 - 215, y: (H < 520 ? H*0.34 : H*0.185) - 38, w: 430, h: 76, r: W/2 + 215, b: (H < 520 ? H*0.34 : H*0.185) + 38 };
  return {
    W, H, scale: +sc.toFixed(3),
    strip, toasts, player, boss: bossR,
    hud: r(document.getElementById('hud')),
    bossbar: r(document.getElementById('bossBar')),
    controls: r(document.getElementById('controls')),
    cardList: r(document.getElementById('cardList')),
    cards: Array.from(document.querySelectorAll('#cardList .card')).map(r),
    toastCount: toastEls.length,
    toastText: toastEls.map(e => e.textContent),
    banner: banner,
    bannerActive: !!G.banner,
    ctrlTopPx: G.ctrlTopPx, bottomPad: +G.bottomPad.toFixed(1),
  };
}
"""

INTER = r"""
(arr) => {
  const a = arr[0], b = arr[1];
  if (!a || !b) return 0;
  const w = Math.min(a.r, b.r) - Math.max(a.x, b.x);
  const h = Math.min(a.b, b.b) - Math.max(a.y, b.y);
  return (w > 0 && h > 0) ? +(w * h).toFixed(1) : 0;
}
"""


def inter(pg, a, b):
    return pg.evaluate(INTER, [a, b])


def main():
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        for (W, H) in [(320, 568), (360, 640), (390, 844), (1280, 800), (844, 390)]:
            tag = f"{W}x{H}"
            pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
            pg.on("pageerror", lambda e, t=tag: errs.append((t, str(e))))
            pg.on("console", lambda m, t=tag: errs.append((t, m.text)) if m.type == "error" else None)
            pg.goto(URL)
            pg.wait_for_timeout(1100)
            check(f"[{tag}] version", pg.evaluate("()=>CR.D.VERSION") == "1.1.0", pg.evaluate("()=>CR.D.VERSION"))

            # --- title: display vs body font ---
            fonts = pg.evaluate("""()=>{
              const f = (s)=>{const e=document.querySelector(s); return e?getComputedStyle(e).fontFamily:'';};
              return {logo:f('.logoSnap'), btn:f('#btnContinue'), card:(()=>{const c=document.querySelector('.card .cl'); return c?getComputedStyle(c).fontFamily:''})()};
            }""")
            check(f"[{tag}] title uses display face", "CrashSans" in fonts["logo"], fonts["logo"][:40])

            # enter battle
            pg.evaluate("()=>CR_QA.start('blaze',0)")
            pg.wait_for_timeout(400)
            pg.evaluate("""()=>{ const G=CR.G,p=G.player; G.ents.length=0; G.run.spawnQueue=[];
              const e=CR_QA.spawnAt('brute',90,90); e.hp=9999; e.maxHp=9999; CR_QA.freeze();
              p.x=G.W/2; p.y=G.H*0.55; G.cam.x=p.x; G.cam.y=p.y; }""")
            pg.wait_for_timeout(900)
            st = pg.evaluate(RECTS)
            check(f"[{tag}] menu/controls measured", st["controls"] is not None and st["controls"]["h"] > 10, st["controls"])

            # toast while a wave banner is up -> held
            pg.evaluate("()=>{ CR.G.banner={text:'WAVE 2',sub:'네온 뒷골목',t:1.6,col:'#FF2FA0'}; CR.UI.toast('업적 — 첫 링','첫 시합을 시작했다'); }")
            pg.wait_for_timeout(700)
            st = pg.evaluate(RECTS)
            check(f"[{tag}] toast waits for the wave banner", st["bannerActive"] and st["toastCount"] == 0,
                  f"banner={st['bannerActive']} toasts={st['toastCount']}")
            pg.screenshot(path=f"{SHOTS}/v11_{tag}_banner.png")

            # banner off -> chip appears under the HUD
            pg.evaluate("()=>{ CR.G.banner=null; }")
            pg.wait_for_timeout(900)
            st = pg.evaluate(RECTS)
            check(f"[{tag}] toast chip shows after banner", st["toastCount"] == 1, st["toastText"])
            if st["toastCount"]:
                t = st["toasts"][0]
                if st["H"] >= 520:
                    check(f"[{tag}] toast below HUD", t["y"] >= st["hud"]["b"] - 1, f"toast {t['y']:.0f} hudBottom {st['hud']['b']:.0f}")
                if st["bossbar"]:
                    check(f"[{tag}] toast clear of boss bar", inter(pg, t, st["bossbar"]) == 0, "")
                check(f"[{tag}] toast clear of thumb buttons", inter(pg, t, st["controls"]) == 0, inter(pg, t, st["controls"]))
                check(f"[{tag}] toast x player overlap 0", inter(pg, t, st["player"]) == 0, inter(pg, t, st["player"]))
                check(f"[{tag}] toast one line", t["h"] <= 34, t["h"])
                pg.screenshot(path=f"{SHOTS}/v11_{tag}_toast.png")

            # cards screen with achievements arriving -> no toast over the cards
            pg.evaluate("""()=>{ const G=CR.G; G.ents.length=0; G.run.spawnQueue=[]; CR_QA.skipWave(); }""")
            pg.wait_for_timeout(1700)
            pg.evaluate("()=>{ CR.UI.toast('업적 — 20연타','한 번에 20연타'); CR.UI.toast('도감 — 블레이즈','새로 발견'); }")
            pg.wait_for_timeout(600)
            st = pg.evaluate(RECTS)
            check(f"[{tag}] cards screen open", pg.is_visible("#cardList .card"))
            check(f"[{tag}] no toast over skill cards", st["toastCount"] == 0, st["toastText"])
            for c in st["cards"]:
                check(f"[{tag}] card/toast intersection 0", all(inter(pg, t, c) == 0 for t in st["toasts"]), "")
                break
            pg.screenshot(path=f"{SHOTS}/v11_{tag}_cards.png")

            # card body font is the gothic, card name the display face
            if pg.is_visible("#cardList .card"):
                body = pg.evaluate("()=>getComputedStyle(document.querySelector('#cardList .card .cl')).fontFamily")
                name = pg.evaluate("()=>getComputedStyle(document.querySelector('#cardList .card .cn')).fontFamily")
                check(f"[{tag}] card body is gothic", "CrashSans" not in body, body[:34])
                check(f"[{tag}] card name is display", "CrashSans" in name, name[:34])

            # boss vs thumb buttons: park the fighter at the bottom wall, boss right beside him
            pg.evaluate("()=>{ if(CR.G.mode==='cards') CR_QA.choose(CR_QA.cards()[0]); }")
            pg.wait_for_timeout(600)
            pg.evaluate("""()=>{ const G=CR.G;
              G.ents.length=0; G.run.spawnQueue=[]; G.run.isBossWave=false;
              const p=G.player; p.x=G.W-140; p.y=G.H-90; G.cam.x=p.x; G.cam.y=p.y;
              G.spawnBoss('king'); const b=G.ents.find(e=>e.kind==='boss');
              b.x=p.x-30; b.y=G.H-64; b.st='idle'; b.cd=999; b.tel=null;
              G.run.isBossWave=true;
              for(let i=0;i<90;i++) G.update(1/60);
              CR.R.frame();
            }""")
            pg.wait_for_timeout(500)
            st = pg.evaluate(RECTS)
            check(f"[{tag}] boss in frame", st["boss"] is not None, "")
            if st["boss"] and st["controls"]:
                ov = inter(pg, st["boss"], st["controls"])
                check(f"[{tag}] boss does not hide behind buttons", ov == 0, f"overlap {ov} bossBottom {st['boss']['b']:.0f} ctrlTop {st['controls']['y']:.0f}")
                check(f"[{tag}] boss fully on screen", st["boss"]["b"] <= st["H"] + 1 and st["boss"]["y"] >= -1, st["boss"])
                check(f"[{tag}] player above buttons", st["player"]["b"] <= st["controls"]["y"] + 1,
                      f"playerBottom {st['player']['b']:.0f} ctrlTop {st['controls']['y']:.0f}")
            pg.screenshot(path=f"{SHOTS}/v11_{tag}_boss.png")
            pg.close()
        b.close()

    check("no console/page errors", len(errs) == 0, errs[:6])
    bad = [r for r in REPORT if not r["ok"]]
    print("\n== %d checks, %d failed" % (len(REPORT), len(bad)))
    for r in bad:
        print("  FAIL:", r["name"], r["detail"][:200])
    json.dump(REPORT, open("/workspace/work/crash-ring/probe_v11.json", "w"), ensure_ascii=False, indent=1)
    return 1 if bad else 0


sys.exit(main())

#!/usr/bin/env python3
"""CRASH RING real-input E2E across 5 viewports."""
import os, sys, json, math, time
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"
SHOTS = "/workspace/work/crash-ring/shots"
os.makedirs(SHOTS, exist_ok=True)
REPORT = []
RES = [(320, 568), (360, 640), (390, 844), (1280, 800), (844, 390)]


def check(name, ok, detail=""):
    REPORT.append({"name": name, "ok": bool(ok), "detail": str(detail)})
    print(("PASS " if ok else "FAIL ") + name + ("  " + str(detail) if detail else ""), flush=True)


def overflow(pg):
    return pg.evaluate("()=>({sw:document.documentElement.scrollWidth, iw:window.innerWidth, sh:document.documentElement.scrollHeight, ih:window.innerHeight})")


def fps(pg, ms=1200):
    return pg.evaluate("""(ms)=>new Promise(res=>{
      let n=0, t0=performance.now();
      function f(){ n++; if(performance.now()-t0<ms) requestAnimationFrame(f); else res(+(n/((performance.now()-t0)/1000)).toFixed(1)); }
      requestAnimationFrame(f);
    })""", ms)


RECTS_JS = r"""
() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect();
    return {x:b.left,y:b.top,w:b.width,h:b.height,r:b.right,b:b.bottom}; };
  const G = CR.G, sc = G.view.scale, W = G.view.w, H = G.view.h;
  const scr = (x, y) => ({ x: (x - G.cam.x) * sc + W / 2, y: (y - G.cam.y) * sc + H / 2 });
  const p = G.player;
  let player = null;
  if (p) { const fp = scr(p.x, p.y); const hpx = 112 * sc, wpx = 68 * sc;
    player = { x: fp.x - wpx/2, y: fp.y - hpx, w: wpx, h: hpx, r: fp.x + wpx/2, b: fp.y }; }
  const boss = G.ents.find(e => e.kind === 'boss' && !e.dead);
  let bossR = null;
  if (boss) { const bs = scr(boss.x, boss.y); const hpx = boss.def.h * sc, wpx = hpx * 0.62;
    bossR = { x: bs.x - wpx/2, y: bs.y - hpx, w: wpx, h: hpx, r: bs.x + wpx/2, b: bs.y }; }
  const toastEls = Array.from(document.querySelectorAll('#toasts .toast')).filter(e => {
    const c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0.05; });
  const by = (H < 520 ? H*0.34 : H*0.185);
  return {
    W, H, stripStyle: getComputedStyle(document.getElementById('toasts')).top,
    toasts: toastEls.map(r), toastCount: toastEls.length, toastText: toastEls.map(e => e.textContent),
    player, boss: bossR, hud: r(document.getElementById('hud')), bannerActive: !!G.banner,
    bossbar: r(document.getElementById('bossBar')), controls: r(document.getElementById('controls')),
    banner: { x: W/2 - 215, y: by - 38, w: 430, h: 76, r: W/2 + 215, b: by + 38 },
    cards: Array.from(document.querySelectorAll('#cardList .card')).map(r),
  };
}
"""
INTER_JS = r"""
(arr) => { const a = arr[0], b = arr[1]; if (!a || !b) return 0;
  const w = Math.min(a.r, b.r) - Math.max(a.x, b.x);
  const h = Math.min(a.b, b.b) - Math.max(a.y, b.y);
  return (w > 0 && h > 0) ? +(w * h).toFixed(1) : 0; }
"""


def toast_checks(pg, tag):
    """v1.1.0: the toast strip must never cover the fighter, the wave banner, the skill cards or the thumb buttons."""
    pg.evaluate("()=>CR_QA.start('blaze',0)")
    pg.wait_for_timeout(500)
    pg.evaluate("""()=>{ const G=CR.G, p=G.player; G.ents.length=0; G.run.spawnQueue=[];
      const e=CR_QA.spawnAt('brute',90,90); e.hp=9999; e.maxHp=9999; CR_QA.freeze();
      p.x=G.W/2; p.y=G.H*0.55; G.cam.x=p.x; G.cam.y=p.y; }""")
    pg.wait_for_timeout(600)
    # a banner on screen and a toast that must wait for it
    pg.evaluate("()=>{ CR.G.banner={text:'WAVE 2',sub:'네온 뒷골목',t:3.0,col:'#FF2FA0'}; CR.UI.toast('업적 — 첫 링','첫 시합을 시작했다'); }")
    bad = []
    for _ in range(3):
        pg.wait_for_timeout(380)
        st = pg.evaluate(RECTS_JS)
        bad.append((st["bannerActive"], st["toastCount"]))
    check(f"[{tag}] no toast while the wave banner is up",
          all(b for b, n in bad) and all(n == 0 for b, n in bad), bad)
    pg.evaluate("()=>{ CR.G.banner=null; }")
    pg.wait_for_timeout(900)
    st = pg.evaluate(RECTS_JS)
    check(f"[{tag}] toast chip under HUD", st["toastCount"] == 1 and st["toasts"][0]["y"] >= st["hud"]["b"] - 1,
          f"{st['toastText']} y={st['toasts'][0]['y'] if st['toastCount'] else None}")
    if st["toastCount"]:
        t = st["toasts"][0]
        check(f"[{tag}] toast x player overlap 0", pg.evaluate(INTER_JS, [t, st["player"]]) == 0,
              pg.evaluate(INTER_JS, [t, st["player"]]))
        check(f"[{tag}] toast clear of thumb buttons", pg.evaluate(INTER_JS, [t, st["controls"]]) == 0,
              pg.evaluate(INTER_JS, [t, st["controls"]]))
        check(f"[{tag}] toast is one thin line", t["h"] <= 34, t["h"])
        if st["H"] >= 520:
            check(f"[{tag}] toast sits under the HUD", t["y"] >= st["hud"]["b"] - 1, f"{t['y']:.0f} vs {st['hud']['b']:.0f}")
    # cards open + fresh toasts -> nothing may sit on the cards
    pg.evaluate("()=>{ const G=CR.G; G.ents.length=0; G.run.spawnQueue=[]; CR_QA.skipWave(); }")
    pg.wait_for_timeout(1700)
    pg.evaluate("()=>{ CR.UI.toast('업적 — 20연타','한 번에 20연타'); CR.UI.toast('도감 — 블레이즈','새로 발견'); }")
    pg.wait_for_timeout(500)
    st = pg.evaluate(RECTS_JS)
    cards = pg.is_visible("#cardList .card")
    check(f"[{tag}] no toast over skill cards", cards and st["toastCount"] == 0, f"cards={cards} toasts={st['toastCount']}")
    body = pg.evaluate("()=>getComputedStyle(document.querySelector('#cardList .card .cl')).fontFamily")
    name = pg.evaluate("()=>getComputedStyle(document.querySelector('#cardList .card .cn')).fontFamily")
    check(f"[{tag}] card copy uses the gothic", "CrashSans" not in body, body[:30])
    check(f"[{tag}] card title keeps the display face", "CrashSans" in name, name[:30])
    pg.evaluate("()=>{ if(CR.G.mode==='cards') CR_QA.choose(CR_QA.cards()[0]); }")
    pg.wait_for_timeout(500)


def run(pg, W, H, tag):
    # ---------- title ----------
    pg.goto(URL)
    pg.wait_for_timeout(900)
    ov = overflow(pg)
    check(f"[{tag}] title no h-overflow", ov["sw"] <= ov["iw"] + 1, ov)
    check(f"[{tag}] title buttons visible", pg.is_visible('[data-act="newrun"]'))
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_1title.png")

    # ---------- character select ----------
    pg.click('[data-act="newrun"]')
    pg.wait_for_timeout(260)
    check(f"[{tag}] 3 fighters listed", pg.eval_on_selector_all(".charCard", "els=>els.length") == 3)
    ov = overflow(pg)
    check(f"[{tag}] select no h-overflow", ov["sw"] <= ov["iw"] + 1, ov)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_2select.png")
    pg.click('.charCard[data-act="pick:blaze"]')
    pg.wait_for_timeout(260)
    check(f"[{tag}] 6 arenas listed", pg.eval_on_selector_all(".arenaCard", "els=>els.length") == 6)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_3map.png")
    pg.click('.arenaCard[data-act="arena:0"]')
    pg.wait_for_timeout(700)
    st = pg.evaluate("()=>CR_QA.state()")
    check(f"[{tag}] battle started", st["mode"] == "battle" and st["char"] == "blaze", st["mode"])

    # ---------- joystick ----------
    p0 = pg.evaluate("()=>CR_QA.player()")
    pg.mouse.move(W * 0.38, H * 0.62)
    pg.mouse.down()
    pg.mouse.move(W * 0.38 + 55, H * 0.62, steps=3)
    pg.wait_for_timeout(500)
    p1 = pg.evaluate("()=>CR_QA.player()")
    pg.mouse.up()
    dx = p1["x"] - p0["x"]
    check(f"[{tag}] joystick moves right", dx > 40, f"dx={dx:.0f}")
    pg.mouse.move(W * 0.38, H * 0.62)
    pg.mouse.down()
    pg.mouse.move(W * 0.38, H * 0.62 - 55, steps=3)
    pg.wait_for_timeout(400)
    p2 = pg.evaluate("()=>CR_QA.player()")
    pg.mouse.up()
    check(f"[{tag}] joystick moves up", p2["y"] < p1["y"] - 25, f"dy={p2['y'] - p1['y']:.0f}")

    # ---------- punches: enemy in front, combo + shake ----------
    pg.evaluate("""()=>{
      const G=CR.G,p=G.player; G.ents.length=0; G.run.spawnQueue=[];
      p.x=G.W/2;p.y=G.H/2;G.cam.x=p.x;G.cam.y=p.y;
      CR_QA.spawnAt('brute', p.x+58, p.y);
      CR_QA.spawnAt('thug', p.x+52, p.y+34);
    }""")
    pg.wait_for_timeout(500)
    pg.evaluate("()=>CR_QA.freeze()")
    bb = pg.query_selector("#btnPunch").bounding_box()
    hits0 = pg.evaluate("()=>CR_QA.hits()")
    combo = 0
    maxshake = 0.0
    for i in range(6):
        pg.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2)
        pg.mouse.down(); pg.wait_for_timeout(45); pg.mouse.up()
        pg.wait_for_timeout(150)
        s = pg.evaluate("()=>CR_QA.state()")
        maxshake = max(maxshake, s["shake"])
    s = pg.evaluate("()=>CR_QA.state()")
    hits1 = pg.evaluate("()=>CR_QA.hits()")
    check(f"[{tag}] punches hit enemies", hits1 - hits0 >= 3, f"hits +{hits1-hits0}")
    check(f"[{tag}] normal punch shake == 0", maxshake == 0, f"max={maxshake}")

    # ---------- heavy charge ----------
    hv0 = pg.evaluate("()=>CR_QA.counters().heavies")
    pg.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2)
    pg.mouse.down()
    pg.wait_for_timeout(950)
    pg.mouse.up()
    pg.wait_for_timeout(260)
    hv1 = pg.evaluate("()=>CR_QA.counters().heavies")
    check(f"[{tag}] charged heavy fires", hv1 > hv0, f"heavies {hv0}->{hv1}")
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_4battle.png")

    # ---------- dodge + just ----------
    bd = pg.query_selector("#btnDodge").bounding_box()
    pg.mouse.move(bd["x"] + bd["width"] / 2, bd["y"] + bd["height"] / 2)
    pg.mouse.down(); pg.wait_for_timeout(40); pg.mouse.up()
    pg.wait_for_timeout(90)
    pl = pg.evaluate("()=>CR_QA.player()")
    check(f"[{tag}] dodge consumes cooldown", pl["dashCd"] > 0, f"cd={pl['dashCd']:.2f}")
    pg.evaluate("()=>CR_QA.just()")
    pg.wait_for_timeout(80)
    pl = pg.evaluate("()=>CR_QA.player()")
    check(f"[{tag}] just dodge grants crit", pl["critNext"] > 0 or pl["just"] > 0, pl)

    # ---------- wave clear -> cards ----------
    pg.evaluate("()=>CR_QA.skipWave()")
    pg.wait_for_timeout(1600)
    st = pg.evaluate("()=>CR_QA.state()")
    check(f"[{tag}] cards open after wave", st["mode"] == "cards", st["mode"])
    if st["mode"] == "cards":
        ids = pg.evaluate("()=>CR_QA.cards()")
        check(f"[{tag}] 3 card choices", len(ids) == 3, ids)
        pg.screenshot(path=f"{SHOTS}/e2e_{tag}_5cards.png")
        pg.click("#cardList .card:first-child")
        pg.wait_for_timeout(600)
        st = pg.evaluate("()=>CR_QA.state()")
        check(f"[{tag}] card applied", ids[0] in st["skills"], st["skills"])
        # v1.2: every wave pays two cards — take the bonus pick too
        for _ in range(3):
            if pg.evaluate("()=>CR.G.mode") != "cards":
                break
            pg.click("#cardList .card:first-child")
            pg.wait_for_timeout(450)
        st = pg.evaluate("()=>CR_QA.state()")
        check(f"[{tag}] next wave started", st["mode"] == "battle" and st["wave"] == 1, st["wave"])
        chips = pg.eval_on_selector_all("#skillRow .skillchip", "els=>els.length")
        check(f"[{tag}] hud skill chip shown", chips >= 1, chips)
        pg.screenshot(path=f"{SHOTS}/e2e_{tag}_6applied.png")

    # ---------- boss + victory ----------
    pg.evaluate("()=>CR_QA.bossNow('jo')")
    pg.wait_for_timeout(1600)
    st = pg.evaluate("()=>CR_QA.state()")
    check(f"[{tag}] boss wave active", st["boss"] and any(e["t"] == 'jo' for e in st["porder"]), st["porder"][:2])
    check(f"[{tag}] boss bar visible", pg.is_visible("#bossBar"))
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_7boss.png")
    pg.evaluate("""()=>{ const G=CR.G; const b=G.ents.find(e=>e.kind==='boss'); if(b) G.hitEnemy(b, 99999, {from:G.player, crit:true}); }""")
    pg.wait_for_timeout(2200)
    st = pg.evaluate("()=>CR_QA.state()")
    check(f"[{tag}] victory result shown", st["mode"] == "result", st["mode"])
    check(f"[{tag}] result has retry", pg.is_visible('[data-act="retry"]'))
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_8result.png")

    # ---------- continue after reload ----------
    pg.click('[data-act="retry"]')
    pg.wait_for_timeout(700)
    pg.evaluate("()=>CR_QA.skipWave()")
    pg.wait_for_timeout(500)
    pg.evaluate("()=>{ if(CR.G.mode==='cards') CR.choose(CR_QA.cards()[0]); }")
    pg.wait_for_timeout(400)
    before = pg.evaluate("()=>CR_QA.state()")
    pg.evaluate("()=>CR.G.saveRun()")
    pg.reload()
    pg.wait_for_timeout(1100)
    has_cont = pg.is_visible("#btnContinue")
    check(f"[{tag}] continue button after reload", has_cont)
    if has_cont:
        pg.click("#btnContinue")
        pg.wait_for_timeout(700)
        after = pg.evaluate("()=>CR_QA.state()")
        check(f"[{tag}] run resumed", after["mode"] == "battle" and after["wave"] == before["wave"], f"{before['wave']}->{after['wave']}")
        pg.screenshot(path=f"{SHOTS}/e2e_{tag}_9resume.png")

    # ---------- pause / gym / codex ----------
    pg.click("#btnPause")
    pg.wait_for_timeout(250)
    check(f"[{tag}] pause screen", pg.is_visible('[data-act="resume"]'))
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_10pause.png")
    pg.click('[data-act="resume"]')
    pg.wait_for_timeout(200)
    pg.click("#btnPause"); pg.wait_for_timeout(200)
    pg.click('[data-act="quit"]')
    pg.wait_for_timeout(500)
    check(f"[{tag}] quit shows result", pg.evaluate("()=>CR_QA.state().mode") == "result")
    pg.click('#resultBtns [data-act="title"], #scrResult [data-act="title"]')
    pg.wait_for_timeout(400)
    pg.evaluate("()=>{ CR.G.meta.coins = 5000; CR.G.saveMeta(); CR.UI.renderTitle(); }")
    pg.click('[data-act="gym"]')
    pg.wait_for_timeout(300)
    check(f"[{tag}] gym rows", pg.eval_on_selector_all(".gymRow", "els=>els.length") == 6)
    before_lv = pg.evaluate("()=>CR.G.meta.gym.power||0")
    pg.click('.gymBuy[data-act="buy:power"]')
    pg.wait_for_timeout(300)
    after_lv = pg.evaluate("()=>CR.G.meta.gym.power||0")
    check(f"[{tag}] gym purchase", after_lv == before_lv + 1, f"{before_lv}->{after_lv}")
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_11gym.png")
    pg.click('#scrGym .xbtn')
    pg.wait_for_timeout(250)
    pg.click('[data-act="codex"]')
    pg.wait_for_timeout(300)
    check(f"[{tag}] codex cards", pg.eval_on_selector_all(".codexCard", "els=>els.length") >= 3)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_12codex.png")
    pg.click('.tab[data-act="tab:적"]')
    pg.wait_for_timeout(200)
    check(f"[{tag}] codex tab switch", pg.eval_on_selector_all(".codexCard", "els=>els.length") == 6)
    ov = overflow(pg)
    check(f"[{tag}] codex no h-overflow", ov["sw"] <= ov["iw"] + 1, ov)
    pg.click('#scrCodex .xbtn')
    pg.wait_for_timeout(200)

    # ---------- v1.1.0 toast placement / font split ----------
    toast_checks(pg, tag)

    # ---------- fps ----------
    pg.evaluate("()=>CR_QA.start('tank',2)")
    pg.wait_for_timeout(900)
    f = fps(pg, 1500)
    check(f"[{tag}] fps >= 50", f >= 50, f)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_13arena3.png")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    errs = []
    for (W, H) in RES:
        tag = f"{W}x{H}"
        pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
        pg.on("pageerror", lambda e, t=tag: errs.append((t, "pageerror", str(e))))
        pg.on("console", lambda m, t=tag: errs.append((t, m.type, m.text)) if m.type == "error" else None)
        run(pg, W, H, tag)
        pg.close()
    b.close()

check("console/page errors 0", len(errs) == 0, errs[:6])
bad = [r for r in REPORT if not r["ok"]]
print("\n== %d checks, %d failed" % (len(REPORT), len(bad)))
for r in bad:
    print("  FAIL:", r["name"], r["detail"][:160])
json.dump(REPORT, open("/workspace/work/crash-ring/e2e_report.json", "w"), ensure_ascii=False, indent=1)
sys.exit(1 if bad else 0)

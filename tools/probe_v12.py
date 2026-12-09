#!/usr/bin/env python3
"""CRASH RING v1.2.0 probe: content volume, evolution, ultimates, phases, gimmicks,
training appearance, the applied-card overlay fix, and old-save migration."""
import os, sys, json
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


RECTS = r"""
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
  return {
    W, H, player, boss: bossR,
    toasts: toastEls.map(r), toastCount: toastEls.length,
    hud: r(document.getElementById('hud')), controls: r(document.getElementById('controls')),
    skills: r(document.getElementById('skillRow')), bossbar: r(document.getElementById('bossBar')),
    skillsHidden: getComputedStyle(document.getElementById('skillRow')).display === 'none',
    badge: r(document.getElementById('applyBadge')), badgeVisible: !!document.querySelector('#applyBadge:not(.hidden)'),
    cardList: r(document.getElementById('cardList')), cards: Array.from(document.querySelectorAll('#cardList .card')).map(r),
    ult: r(document.getElementById('btnUlt')), punch: r(document.getElementById('btnPunch')),
    ultReady: document.getElementById('btnUlt').classList.contains('ready'),
  };
}
"""
INTER = r"""
(arr) => { const a = arr[0], b = arr[1]; if (!a || !b) return 0;
  const w = Math.min(a.r, b.r) - Math.max(a.x, b.x);
  const h = Math.min(a.b, b.b) - Math.max(a.y, b.y);
  return (w > 0 && h > 0) ? +(w * h).toFixed(1) : 0; }
"""


def inter(pg, a, b):
    return pg.evaluate(INTER, [a, b])


def boot(pg):
    pg.goto(URL)
    pg.wait_for_timeout(1000)


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    errs = []
    pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
    boot(pg)

    # ---------- volume ----------
    v = pg.evaluate("()=>({ver:CR.D.VERSION, sk:CR.D.SKILLS.length, ar:CR.D.ARENAS.length, bo:Object.keys(CR.D.BOSSES).length, ac:CR.D.ACHIEVEMENTS.length, cx:CR.D.CODEX.length, tr:CR.D.TRAIN.length, chars:CR.D.CHARS.map(c=>({id:c.id,p:c.passive&&c.passive.name,u:c.ult&&c.ult.name}))})")
    check("version 1.2.0", v["ver"] == "1.2.0", v["ver"])
    check("28+ skill cards", v["sk"] >= 28, v["sk"])
    check("5 arenas", v["ar"] == 5, v["ar"])
    check("5 bosses", v["bo"] == 5, v["bo"])
    check("40+ achievements", v["ac"] >= 40, v["ac"])
    check("40+ codex entries", v["cx"] >= 40, v["cx"])
    check("every fighter has a passive + ultimate", all(c["p"] and c["u"] for c in v["chars"]), v["chars"])
    check("distinct skill ids", pg.evaluate("()=>new Set(CR.D.SKILLS.map(s=>s.id)).size===CR.D.SKILLS.length"))
    check("every skill has an evolution name", pg.evaluate("()=>CR.D.SKILLS.every(s=>s.evo&&s.evoTxt)"))

    # ---------- screens ----------
    pg.screenshot(path=f"{SHOTS}/v12_title.png")
    pg.click('[data-act="newrun"]'); pg.wait_for_timeout(300)
    check("select shows passives", pg.eval_on_selector_all(".charSkill", "els=>els.length") == 6)
    pg.screenshot(path=f"{SHOTS}/v12_select.png")
    pg.click('.charCard[data-act="pick:blaze"]'); pg.wait_for_timeout(300)
    check("map lists 6 cards (5 + endless)", pg.eval_on_selector_all(".arenaCard", "els=>els.length") == 6)
    check("new arenas on the map", pg.evaluate("()=>document.body.textContent.includes('지하 격투 클럽') && document.body.textContent.includes('항구 크레인 부두')"))
    pg.screenshot(path=f"{SHOTS}/v12_map.png")

    # ---------- applied card: no centre overlay ----------
    pg.evaluate("()=>CR_QA.start('blaze',0)")
    pg.wait_for_timeout(400)
    pg.evaluate("""()=>{ const G=CR.G; G.ents.length=0; G.run.spawnQueue=[]; CR_QA.skipWave(); }""")
    pg.wait_for_timeout(1500)
    check("cards open", pg.evaluate("()=>CR.G.mode") == "cards")
    check("two picks per wave", pg.evaluate("()=>CR.G.run.picksLeft") == 2)
    pg.click("#cardList .card:first-child"); pg.wait_for_timeout(500)
    check("no apply badge element", pg.evaluate("()=>!document.getElementById('applyBadge')"))
    check("no toast over the bonus card screen", pg.evaluate(RECTS)["toastCount"] == 0)
    pg.click("#cardList .card:first-child"); pg.wait_for_timeout(1900)
    st = pg.evaluate(RECTS)
    check("battle resumed after both picks", pg.evaluate("()=>CR.G.mode") == "battle")
    check("apply toast chip instead of the centre card", st["toastCount"] >= 1 and st["toasts"][0]["h"] <= 34, st["toastCount"])
    if st["toastCount"]:
        check("apply chip x player 0", inter(pg, st["toasts"][0], st["player"]) == 0)
        check("apply chip x buttons 0", inter(pg, st["toasts"][0], st["controls"]) == 0)
    pg.screenshot(path=f"{SHOTS}/v12_applied.png")

    # ---------- evolution ----------
    pg.evaluate("""()=>{ const G=CR.G; if(G.mode==='cards'){ G.run.picksLeft=0; G.mode='battle'; CR.UI.hideCards(); } }""")
    pg.evaluate("""()=>{ const G=CR.G; G.run.skills=['giant','giant']; G.recalc(false);
      G.pendingCards=[CR.D.SKILL_BY.giant]; G.run.picksLeft=1; G.mode='cards'; CR.UI.showCards(G.pendingCards); }""")
    pg.wait_for_timeout(250)
    check("third copy flagged as evolution", pg.evaluate("()=>!!document.querySelector('#cardList .card.evoNextCard')"))
    pg.screenshot(path=f"{SHOTS}/v12_evocard.png")
    pg.evaluate("()=>CR.G.chooseCard('giant')")
    pg.wait_for_timeout(300)
    ev = pg.evaluate("()=>({evos:CR.G.run.evos, reach:CR.G.player.reach, txt:document.querySelector('#skillRow .skillchip.evo')?document.querySelector('#skillRow .skillchip.evo').title:''})")
    check("evolution counted", ev["evos"] == 1, ev)
    check("evolution raises reach (giant->거인)", ev["reach"] >= 104, ev["reach"])
    check("HUD chip marked evolved", "MAX" in ev["txt"] or "거인" in ev["txt"], ev["txt"])

    # ---------- ultimate ----------
    pg.evaluate("()=>{ CR_QA.start('tank',0); CR.G.ents.length=0; CR.G.run.spawnQueue=[]; }")
    pg.evaluate("""()=>{ const G=CR.G,p=G.player; p.x=G.W/2; p.y=G.H/2; G.cam.x=p.x; G.cam.y=p.y;
      CR_QA.spawnAt('brute', p.x+70, p.y); CR_QA.freeze(); p.ult=100; CR.UI.syncHud(); }""")
    pg.wait_for_timeout(250)
    st = pg.evaluate(RECTS)
    check("ult button lights up at 100", st["ultReady"], st["ultReady"])
    hp0 = pg.evaluate("()=>CR.G.ents[0].hp")
    pg.evaluate("()=>CR.G.castUlt()")
    pg.wait_for_timeout(900)
    u = pg.evaluate("()=>({ult:CR.G.player.ult, used:CR.G.meta.total.ults, hp:CR.G.ents[0]?CR.G.ents[0].hp:0})")
    check("ult cast spends the gauge", u["ult"] < 50 and u["used"] >= 1, u)
    check("ult hurts nearby enemies", u["hp"] < hp0, f"{hp0}->{u['hp']}")
    pg.screenshot(path=f"{SHOTS}/v12_ult.png")

    # ---------- passives ----------
    pas = pg.evaluate("""()=>{ const G=CR.G;
      CR_QA.start('volt',0); const p=G.player; G.ents.length=0; G.run.spawnQueue=[];
      p.dashCd = 0.4; G.justDodge(); const voltCd = p.dashCd;
      CR_QA.start('tank',0); const q=G.player; q.hp=q.maxHp; q.charging=true; q.iframe=0; G.damagePlayer(20, q.x+50, q.y); const tankDmg = q.maxHp-q.hp; q.charging=false;
      CR_QA.start('blaze',0); const r=G.player; r.comboTimer=2; r.heat=0; G.hitEnemy(CR_QA.spawnAt('brute', r.x+50, r.y), 5, {from:r, noHitstop:true});
      return {voltCd, tankDmg, heat:r.heat}; }""")
    check("volt just dodge refunds the dash", pas["voltCd"] == 0, pas["voltCd"])
    check("tank takes half while charging", 0 < pas["tankDmg"] < 15, pas["tankDmg"])
    check("blaze heat builds on hits", pas["heat"] >= 1, pas["heat"])

    # ---------- arena gimmicks ----------
    gim = pg.evaluate("""()=>{ const G=CR.G;
      CR_QA.start('blaze',2); const p=G.player; p.x=G.W/2; p.y=G.H/2; G.cam.x=p.x; G.cam.y=p.y;
      G.ents.length=0; G.run.spawnQueue=[]; G.run.cleared=true; let spot=0, phase=0;
      for(let i=0;i<600;i++){ G.update(1/60); if(G.run.gim){ phase=Math.max(phase,G.run.gim.phase); if(p.spot) spot=1; } }
      return {phase, spot}; }""")
    check("club spotlight fires", gim["phase"] >= 1, gim)
    check("club spotlight buffs the fighter inside", gim["spot"] == 1, gim["spot"])
    pg.evaluate("""()=>{ CR_QA.start('blaze',2); CR.G.run.cleared=true; CR.G.run.gim={cd:0,x:CR.G.player.x,y:CR.G.player.y,t:0,phase:0}; for(let i=0;i<90;i++) CR.G.update(1/60); CR.R.frame(); }""")
    pg.wait_for_timeout(150)
    pg.screenshot(path=f"{SHOTS}/v12_club_spot.png")
    gim2 = pg.evaluate("""()=>{ const G=CR.G;
      CR_QA.start('blaze',3); const p=G.player; p.x=G.W/2; p.y=G.H/2; G.cam.x=p.x; G.cam.y=p.y;
      G.ents.length=0; G.run.spawnQueue=[]; G.run.cleared=true; const hp0=p.hp; let phase=0;
      for(let i=0;i<600;i++){ G.update(1/60);
        if(G.run.gim && G.run.gim.phase===1){ p.x=G.run.gim.x; p.y=G.run.gim.y; }
        if(G.run.gim) phase=Math.max(phase,G.run.gim.phase); }
      return {phase, hp0, hp:p.hp}; }""")
    check("dock crane telegraphs", gim2["phase"] >= 1, gim2["phase"])
    check("dock crane slams the marked spot", gim2["hp"] < gim2["hp0"], gim2)
    pg.evaluate("""()=>{ CR_QA.start('blaze',3); CR.G.run.cleared=true; CR.G.run.gim={cd:0,x:CR.G.player.x,y:CR.G.player.y,t:0,phase:0}; for(let i=0;i<70;i++) CR.G.update(1/60); CR.R.frame(); }""")
    pg.wait_for_timeout(150)
    pg.screenshot(path=f"{SHOTS}/v12_dock_crane.png")

    # ---------- applied toast during a boss fight covers nothing ----------
    pg.evaluate("""()=>{ const G=CR.G; CR_QA.start('blaze',2); const p=G.player; p.x=G.W/2; p.y=G.H*0.6; G.cam.x=p.x; G.cam.y=p.y;
      G.ents.length=0; G.run.spawnQueue=[]; G.run.isBossWave=true; G.run.bossActive=true; const e=G.spawnBoss('queen'); G.run.isBossWave=true;
      e.x=p.x-60; e.y=p.y-240; e.st='idle'; e.cd=999; G.banner=null; G.run.cleared=true;
      for(let i=0;i<30;i++) G.update(1/60); CR.R.frame(); CR.UI.toast('적용 — 거대 주먹','사거리 +26 · 2중첩'); }""")
    pg.wait_for_timeout(800)
    st = pg.evaluate(RECTS)
    check("boss fight: apply toast shown", st["toastCount"] >= 1, st["toastCount"])
    if st["toastCount"]:
        t = st["toasts"][0]
        check("boss fight: toast x boss 0", inter(pg, t, st["boss"]) == 0, inter(pg, t, st["boss"]))
        check("boss fight: toast x player 0", inter(pg, t, st["player"]) == 0, inter(pg, t, st["player"]))
        check("boss fight: toast x buttons 0", inter(pg, t, st["controls"]) == 0, inter(pg, t, st["controls"]))
        check("boss fight: toast one line", t["h"] <= 34, t["h"])
    check("boss fight: boss bar clear of the skill chips",
          st["skillsHidden"] or inter(pg, st["bossbar"], st["skills"]) == 0,
          f"hidden={st['skillsHidden']} overlap={inter(pg, st['bossbar'], st['skills'])}")
    check("boss fight: boss bar under the HUD", st["bossbar"]["y"] >= st["hud"]["y"], st["bossbar"])
    pg.evaluate("()=>{ const G=CR.G, p=G.player; G.ents.forEach(e=>{ if(e.kind==='boss'&&!e.dead) G.killEnemy(e); }); G.run.isBossWave=false; G.run.spawnQueue=[]; CR.UI.syncHud(); }")
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{SHOTS}/v12_boss_toast.png")

    # ---------- every boss has a working phase 2 ----------
    for bid in ["jo", "rip", "queen", "crane", "king"]:
        r = pg.evaluate("""(bid)=>{ const G=CR.G;
          CR_QA.start('blaze',0); const p=G.player; p.x=G.W/2; p.y=G.H/2; G.cam.x=p.x; G.cam.y=p.y;
          G.ents.length=0; G.run.spawnQueue=[]; G.run.isBossWave=true; G.run.bossActive=true;
          const e=G.spawnBoss(bid); G.run.isBossWave=true;
          e.st='idle'; e.cd=0.2; e.hp=e.maxHp*0.45;
          let ph=0, tel=0;
          for(let i=0;i<480;i++){ G.update(1/60); if(e.phase===2) ph=2; if(e.tel) tel++; if(e.dead) break; }
          return {ph, tel, mode:G.mode, err:window.__crashErr||null}; }""", bid)
        check(f"boss {bid} enters phase 2", r["ph"] == 2, r)
        check(f"boss {bid} keeps attacking in phase 2", r["tel"] > 10 and r["err"] is None, r)
    # screenshots of the new bosses
    for bid, name in (("queen", "v12_queen"), ("crane", "v12_crane")):
        pg.evaluate("""(bid)=>{ const G=CR.G;
          CR_QA.start('blaze',0); const p=G.player; p.x=G.W/2; p.y=G.H*0.58; G.cam.x=p.x; G.cam.y=p.y;
          G.ents.length=0; G.run.spawnQueue=[]; G.run.isBossWave=true; G.run.bossActive=true;
          const e=G.spawnBoss(bid); G.run.isBossWave=true; e.st='idle'; e.cd=999;
          e.hp=e.maxHp*0.4; for(let i=0;i<40;i++) G.update(1/60); CR.R.frame(); }""", bid)
        pg.wait_for_timeout(600)
        pg.screenshot(path=f"{SHOTS}/{name}.png")

    # ---------- training + appearance ----------
    tp = pg.evaluate("""()=>{ const G=CR.G; G.meta.tp=40; G.meta.train.blaze={hp:0,dmg:0,spd:0}; G.saveMeta();
      const before=G.lookFor('blaze').title; CR_QA.train('blaze','hp',3);
      return {before, after:CR.G.lookFor('blaze').title, tp:CR.G.meta.tp, spent:CR.G.meta.tpSpent, look:CR.G.lookFor('blaze')}; }""")
    check("training spends TP", tp["tp"] == 40 - 4, tp)
    check("training changes the fighter look tier", tp["before"] != tp["after"], tp)
    check("look carries glove/trunks/aura colours", all(k in tp["look"] for k in ("glove", "trunks", "aura")), tp["look"])
    pg.evaluate("()=>{ CR.G.startRun('blaze',0); }")
    pg.wait_for_timeout(700)
    pg.screenshot(path=f"{SHOTS}/v12_trained.png")
    pg.evaluate("()=>{ CR.UI.show('train'); CR.G.mode='train'; }")
    pg.wait_for_timeout(400)
    pg.screenshot(path=f"{SHOTS}/v12_train.png")
    check("train screen renders 3 rows", pg.eval_on_selector_all("#trainList .gymRow", "els=>els.length") == 3)

    # ---------- achievements from real records ----------
    ach = pg.evaluate("""()=>{ const G=CR.G; const before=G.meta.ach.length;
      G.meta.total.dmg=21000; G.meta.total.kills=1200; G.checkTotals();
      return {added:G.meta.ach.length-before, has:['dmg20k','kill1000'].every(a=>G.meta.ach.includes(a))}; }""")
    check("record achievements unlock (dmg 20k / kills 1000)", ach["has"], ach)

    # ---------- old save migration (v1 keys kept) ----------
    mig = pg.evaluate("""()=>{ localStorage.setItem('crash_ring_meta_v1', JSON.stringify({v:1,coins:777,gym:{power:2},unlocked:{blaze:true,volt:true},arenaClear:{alley:true,roof:true,ring:true},codex:['c_blaze'],ach:['first'],total:{kills:42,just:3,runs:2,dmg:99}}));
      localStorage.setItem('crash_ring_run_v1', JSON.stringify({t:1,char:'blaze',arena:1,wave:2,hp:50,maxHp:112,coins:30,skills:['giant'],time:20,kills:9}));
      return true; }""")
    pg.reload(); pg.wait_for_timeout(1200)
    m = pg.evaluate("""()=>({coins:CR.G.meta.coins, gym:CR.G.meta.gym.power, tp:CR.G.meta.tp, train:CR.G.meta.train.blaze,
      clears:Object.keys(CR.G.meta.arenaClear).filter(k=>CR.G.meta.arenaClear[k]), save:!!CR.G.loadRun()})""")
    check("old coins/gym survive", mig and m["coins"] == 777 and m["gym"] == 2, m)
    check("new TP/train fields default in", m["tp"] == 0 and m["train"] == {"hp": 0, "dmg": 0, "spd": 0}, m)
    check("arenaClear keeps old arenas", set(["alley", "roof", "ring"]).issubset(set(m["clears"])), m["clears"])
    check("old run snapshot still resumable", m["save"], m["save"])
    pg.click("#btnContinue"); pg.wait_for_timeout(900)
    rs = pg.evaluate("()=>CR_QA.state()")
    check("old snapshot resumes into its arena", rs["mode"] == "battle" and rs["arena"] == 1 and rs["wave"] == 2, {k: rs[k] for k in ("mode", "arena", "wave")})

    # ---------- 5 resolutions: fps, console, corpus ----------
    for (W, H) in RES:
        tag = f"{W}x{H}"
        p2 = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
        e2 = []
        p2.on("pageerror", lambda e, t=tag: e2.append(str(e)))
        p2.on("console", lambda m, t=tag: e2.append(m.text) if m.type == "error" else None)
        p2.goto(URL); p2.wait_for_timeout(900)
        p2.evaluate("()=>CR_QA.start('tank',4)")
        p2.wait_for_timeout(900)
        f = p2.evaluate("""()=>new Promise(res=>{let n=0,t0=performance.now();function f(){n++;if(performance.now()-t0<1400)requestAnimationFrame(f);else res(+(n/((performance.now()-t0)/1000)).toFixed(1));}requestAnimationFrame(f);})""")
        check(f"[{tag}] fps >= 50", f >= 50, f)
        ov = p2.evaluate("()=>({sw:document.documentElement.scrollWidth, ih:window.innerWidth})")
        check(f"[{tag}] no h-overflow", ov["sw"] <= ov["ih"] + 1, ov)
        off = p2.evaluate("""()=>{ const G=CR.G; G.ents.length=0; G.run.spawnQueue=[]; G.run.cleared=true;
          const p=G.player; p.x=G.W/2; p.y=G.H/2; G.cam.x=p.x; G.cam.y=p.y; const vr=G.viewRect();
          [[vr.x-220, vr.y-150],[vr.x+vr.w+220, vr.y+vr.h+150],[vr.x+vr.w/2, vr.y-320]].forEach((c,i)=>{
            ['runner','bomber','drone','thug'].forEach((t,j)=>{ const e=CR_QA.spawnAt(t, c[0]+j*12, c[1]+j*8); e.cd=0.1+j*0.1; }); });
          G.qa.offscreenTele=0; G.qa.offscreenAttacks=0;
          for(let i=0;i<240;i++) G.update(1/60);
          return {tele:G.qa.offscreenTele, atk:G.qa.offscreenAttacks}; }""")
        check(f"[{tag}] no off-screen telegraph/attack", off["tele"] == 0 and off["atk"] == 0, off)
        st = p2.evaluate(RECTS)
        check(f"[{tag}] ult button on screen", st["ult"] is not None and st["ult"]["b"] <= H + 1, st["ult"])
        check(f"[{tag}] ult clear of punch", inter(p2, st["ult"], st["punch"]) == 0, "")
        check(f"[{tag}] no console/page errors", len(e2) == 0, e2[:3])
        p2.close()

    check("no console/page errors overall", len(errs) == 0, errs[:6])
    b.close()

bad = [r for r in REPORT if not r["ok"]]
print("\n== %d checks, %d failed" % (len(REPORT), len(bad)))
for r in bad:
    print("  FAIL:", r["name"], r["detail"][:200])
json.dump(REPORT, open("/workspace/work/crash-ring/probe_v12.json", "w"), ensure_ascii=False, indent=1)
sys.exit(1 if bad else 0)

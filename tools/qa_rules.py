#!/usr/bin/env python3
"""CRASH RING rule checks: no screen shake on normal punches, no off-screen attacks."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"
REPORT = []


def check(name, ok, detail=""):
    REPORT.append({"name": name, "ok": bool(ok), "detail": str(detail)})
    print(("PASS " if ok else "FAIL ") + name + ("  " + str(detail) if detail else ""), flush=True)


RULES_JS = r"""
() => {
  const G = CR.G, out = {};
  const inview = (x, y, pad) => G.inView(x, y, pad || 0);

  // ---------- 1. normal punches: zero camera shake ----------
  CR_QA.start('blaze', 0);
  const p = G.player;
  p.x = G.W / 2; p.y = G.H / 2; G.cam.x = p.x; G.cam.y = p.y;
  G.ents.length = 0; G.run.spawnQueue = []; G.cam.shake = 0;
  for (let i = 0; i < 4; i++) CR_QA.spawnAt('thug', p.x + 55 + i * 4, p.y + (i - 2) * 26);
  G.ents.forEach(e => { e.cd = 999; });
  let maxShake = 0, kills = 0, hits = 0;
  const h0 = G.qa.hits;
  for (let i = 0; i < 60 * 12; i++) {
    if (i % 8 === 0) G.startPunch();
    G.ents.forEach(e => { if (!e.dead) e.cd = 999; });
    G.update(1 / 60);
    CR.R.frame();
    maxShake = Math.max(maxShake, G.cam.shake);
  }
  out.punchShake = +maxShake.toFixed(3);
  out.punchHits = G.qa.hits - h0;
  out.punchKills = G.run.kills;

  // ---------- 2. off-screen enemies never attack / telegraph ----------
  CR_QA.start('blaze', 0);
  const p2 = G.player;
  p2.x = G.W / 2; p2.y = G.H / 2; G.cam.x = p2.x; G.cam.y = p2.y;
  G.ents.length = 0; G.run.spawnQueue = [];
  const corners = [[40, 40], [G.W - 40, 40], [40, G.H - 40], [G.W - 40, G.H - 40], [G.W / 2, 40], [G.W / 2, G.H - 40]];
  let spawned = 0;
  corners.forEach((c) => {
    ['thug', 'shield', 'runner', 'bomber', 'brute', 'drone'].forEach((t, i) => {
      const e = CR_QA.spawnAt(t, c[0] + (i % 3) * 18, c[1] + (i % 2) * 16);
      e.cd = 0.1 + i * 0.1; spawned++;
    });
  });
  // hold the player still (bot-less) so enemies stay far / walk in
  let teleOff = 0, atkOff = 0, projOff = 0, telOffFrames = 0, entered = 0, sawTel = 0;
  const projSeen = new Set();
  for (let i = 0; i < 60 * 14; i++) {
    G.input = { x: 0, y: 0, len: 0 };
    // count before update
    G.projs.forEach(pr => {
      if (pr.hostile && !projSeen.has(pr)) {
        projSeen.add(pr);
        if (!inview(pr.x, pr.y, 4)) projOff++;
      }
    });
    G.update(1 / 60);
    CR.R.frame();
    for (const e of G.ents) {
      if (e.dead) continue;
      if (e.tel && !inview(e.x, e.y, 30)) telOffFrames++;
      if (e.tel) sawTel++;
      if (inview(e.x, e.y, 30)) entered = 1;
    }
  }
  out.offscreenAttacks = G.qa.offscreenAttacks;
  out.offscreenTele = G.qa.offscreenTele;
  out.telOffFrames = telOffFrames;
  out.projOff = projOff;
  out.enemiesEnteredView = entered;
  out.telegraphedSomewhere = sawTel > 0;
  out.aliveAfter = G.aliveEnemies();

  // ---------- 3. shake cap ----------
  CR_QA.start('tank', 2);
  let maxCap = 0;
  G.cam.shake = 100;
  for (let i = 0; i < 60 * 3; i++) { G.update(1 / 60); CR.R.frame(); maxCap = Math.max(maxCap, G.cam.shake); }
  out.shakeCap = +maxCap.toFixed(2);
  // decode: sample decays to 0
  out.shakeAfter3s = +G.cam.shake.toFixed(2);

  // ---------- 4. boss death shake stays under cap ----------
  CR_QA.start('blaze', 0);
  G.run.waveIdx = G.arena().waves; G.beginWave(); G.run.spawnQueue = ['boss:jo'];
  for (let i = 0; i < 90; i++) { G.update(1 / 60); }
  const b = G.ents.find(e => e.kind === 'boss');
  let bossShakePeak = 0;
  if (b) G.hitEnemy(b, 99999, { from: G.player, crit: true });
  for (let i = 0; i < 60 * 2; i++) { G.update(1 / 60); CR.R.frame(); bossShakePeak = Math.max(bossShakePeak, G.cam.shake); }
  out.bossDeathShake = +bossShakePeak.toFixed(2);

  // ---------- 5. just-dodge window is the last ~0.22s only ----------
  CR_QA.start('blaze', 0);
  const pj = G.player;
  pj.x = G.W / 2; pj.y = G.H / 2; G.cam.x = pj.x; G.cam.y = pj.y;
  G.ents.length = 0; G.run.spawnQueue = []; G.projs.length = 0;
  const armTel = (left, dur) => {
    const e = CR_QA.spawnAt('brute', pj.x + 140, pj.y);
    e.cd = 999; e.hp = 9999; e.maxHp = 9999; e.st = 'tele';
    e.tel = { kind: 'arc', t: Math.max(0, dur - left), dur: dur, ang: 0, r: 100, arc: 1.2, fired: false };
    return e;
  };
  const tryDodge = () => { pj.dashCd = 0; pj.dashT = 0; const before = pj.justCount; G.dodge(); return pj.justCount - before; };
  armTel(0.62, 0.9); out.justEarly = tryDodge();
  G.ents.length = 0; armTel(0.20, 0.9); out.justLate = tryDodge();
  G.ents.length = 0;
  G.projs.push({ hostile: true, kind: 'bullet', x: pj.x - 92, y: pj.y - 42, vx: 470, vy: 0, t: 0, life: 2, r: 7, dmg: 8 });
  out.justBulletNear = tryDodge();
  G.projs.length = 0;
  G.projs.push({ hostile: true, kind: 'bullet', x: pj.x - 230, y: pj.y - 42, vx: 470, vy: 0, t: 0, life: 2, r: 7, dmg: 8 });
  out.justBulletFar = tryDodge();
  G.projs.length = 0;
  out.justWindow = G.JUST_WINDOW;
  return out;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(900)
    r = pg.evaluate(RULES_JS)
    print(json.dumps(r, ensure_ascii=False, indent=1))

    check("normal punches deal damage", r["punchHits"] >= 6, f"hits={r['punchHits']} kills={r['punchKills']}")
    check("normal punch shake == 0", r["punchShake"] == 0, r["punchShake"])
    check("normal kills shake == 0", r["punchKills"] >= 1 and r["punchShake"] == 0, f"kills={r['punchKills']} shake={r['punchShake']}")
    check("no off-screen attack counters", r["offscreenAttacks"] == 0 and r["offscreenTele"] == 0, r)
    check("no telegraph frames while off-screen", r["telOffFrames"] == 0, r["telOffFrames"])
    check("no hostile projectile spawned off-screen", r["projOff"] == 0, r["projOff"])
    check("enemies still enter view and attack", r["enemiesEnteredView"] == 1 and r["telegraphedSomewhere"], r)
    check("shake capped at 5.0", r["shakeCap"] <= 5.0, r["shakeCap"])
    check("shake decays to 0", r["shakeAfter3s"] == 0, r["shakeAfter3s"])
    check("boss death shake <= 5.0", r["bossDeathShake"] <= 5.0, r["bossDeathShake"])
    check("just window is 0.22s", abs(r["justWindow"] - 0.22) < 1e-6, r["justWindow"])
    check("early dodge is not a just dodge", r["justEarly"] == 0, r["justEarly"])
    check("dodge in the last 0.22s is a just dodge", r["justLate"] == 1, r["justLate"])
    check("bullet at 0.20s away is a just dodge", r["justBulletNear"] == 1, r["justBulletNear"])
    check("bullet at 0.49s away is not a just dodge", r["justBulletFar"] == 0, r["justBulletFar"])
    check("no page errors", len(errs) == 0, errs[:3])
    b.close()

bad = [x for x in REPORT if not x["ok"]]
json.dump(REPORT, open("/workspace/work/crash-ring/rules_report.json", "w"), ensure_ascii=False, indent=1)
print("\n== %d checks, %d failed" % (len(REPORT), len(bad)))
sys.exit(1 if bad else 0)

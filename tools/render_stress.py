#!/usr/bin/env python3
"""CRASH RING render/state stress: 3 fighters x 3 arenas x 3 bosses x skill combos."""
import os, sys, json, itertools, random
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"
REPORT = []


def check(name, ok, detail=""):
    REPORT.append({"name": name, "ok": bool(ok), "detail": str(detail)})


STATE_JS = """()=>{
  const G=CR.G, ctx=document.getElementById('cv').getContext('2d');
  const t=ctx.getTransform();
  let bad=[];
  const fin=(v)=>typeof v==='number' && isFinite(v);
  if(G.player && !(fin(G.player.x)&&fin(G.player.y)&&fin(G.player.hp))) bad.push('player');
  G.ents.forEach(e=>{ if(!(fin(e.x)&&fin(e.y)&&fin(e.hp))) bad.push('ent:'+e.type); });
  G.projs.forEach(q=>{ if(!(fin(q.x)&&fin(q.y))) bad.push('proj'); });
  G.fx.forEach(f=>{ if(f.x!==undefined && !(fin(f.x)&&fin(f.y))) bad.push('fx:'+f.k); });
  return {
    bad, transform:[t.a,t.b,t.c,t.d,t.e,t.f], alpha:ctx.globalAlpha, comp:ctx.globalCompositeOperation,
    dash:ctx.getLineDash().length, ents:G.ents.length, fx:G.fx.length, err:window.__crashErr||null,
    mode:G.mode, wave:G.run?G.run.waveIdx:null, boss:G.run?!!G.run.isBossWave:false,
    hp:G.player?G.player.hp:null, cam:[G.cam.x,G.cam.y,G.cam.shake]
  };
}"""

SKILL_SETS = [
    ['bolt', 'flame', 'giant'],
    ['shock', 'blast', 'spin'],
    ['clone', 'magnet', 'frost'],
    ['iron', 'frenzy', 'focus'],
    ['regen', 'blood', 'aura'],
    ['time', 'bolt', 'shock'],
]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
    pg.goto(URL)
    pg.wait_for_timeout(900)

    chars = ['blaze', 'volt', 'tank']
    arenas = [0, 1, 2, 3, 4]
    bosses = ['jo', 'rip', 'queen', 'crane', 'king']
    n = 0
    for ch, ar, bo in itertools.product(chars, arenas, bosses):
        sk = random.choice(SKILL_SETS)
        pg.evaluate("""([ch,ar,bo,sk])=>{
          CR_QA.start(ch, ar);
          const G=CR.G;
          G.ents.length=0; G.run.waveIdx=G.arena().waves; G.beginWave(); G.run.spawnQueue=['boss:'+bo];
        }""", [ch, ar, bo, sk])
        pg.wait_for_timeout(320)
        pg.evaluate("([sk])=>{ sk.forEach(id=>CR_QA.give(id)); }", [sk])
        # simulate 6 seconds at 60fps, pressing punch/dodge occasionally
        pg.evaluate("""()=>{
          for(let i=0;i<180;i++){
            if(i%14===0) CR.G.startPunch();
            if(i%37===0) CR.G.dodge();
            if(i%53===0) CR.G.startHeavy(0.8);
            CR.G.update(1/60);
          }
          CR.R.frame();
        }""")
        st = pg.evaluate(STATE_JS)
        ok = (not st["bad"]) and st["err"] is None and abs(st["transform"][0] - 1) < 1e-6 and st["alpha"] == 1 and st["comp"] == "source-over"
        check(f"stress {ch}/{ar}/{bo} [{','.join(sk)}]", ok, json.dumps({k: st[k] for k in ("bad", "transform", "alpha", "mode", "wave", "boss", "ents", "err")}, ensure_ascii=False))
        n += 1

    # skills all at once + endless
    pg.evaluate("()=>{ CR_QA.start('tank',5); }")
    pg.wait_for_timeout(300)
    pg.evaluate("""()=>{ CR.D.SKILLS.forEach(s=>{ for(let i=0;i<s.max;i++) CR_QA.give(s.id); }); }""")
    pg.evaluate("""()=>{
      const G=CR.G;
      for(let i=0;i<600;i++){ if(i%9===0) G.startPunch(); if(i%29===0) G.dodge(); if(i%40===0) G.startHeavy(0.9); G.update(1/60); }
      CR.R.frame();
    }""")
    st = pg.evaluate(STATE_JS)
    check("stress all-skills endless", (not st["bad"]) and st["err"] is None and st["alpha"] == 1, json.dumps({k: st[k] for k in ("bad", "alpha", "mode", "ents", "fx", "err")}, ensure_ascii=False))

    # every enemy type on screen at once
    pg.evaluate("""()=>{
      CR_QA.start('blaze',0); const G=CR.G, p=G.player; p.x=G.W/2; p.y=G.H/2; G.cam.x=p.x; G.cam.y=p.y;
      Object.keys(CR.D.ENEMIES).forEach((t,i)=>{ CR_QA.spawnAt(t, p.x+Math.cos(i)*160, p.y+Math.sin(i)*120); });
      for(let i=0;i<420;i++){ if(i%11===0) G.startPunch(); G.update(1/60); }
      CR.R.frame();
    }""")
    st = pg.evaluate(STATE_JS)
    check("stress all enemy types", (not st["bad"]) and st["err"] is None, json.dumps({k: st[k] for k in ("bad", "mode", "ents", "err")}, ensure_ascii=False))

    check("pageerrors", len(errs) == 0, errs[:5])
    b.close()

bad = [r for r in REPORT if not r["ok"]]
print(json.dumps({"total": len(REPORT), "failed": len(bad), "fails": bad}, ensure_ascii=False, indent=1)[:4000])
open("/workspace/work/crash-ring/render_stress.json", "w").write(json.dumps(REPORT, ensure_ascii=False, indent=1))
sys.exit(1 if bad else 0)

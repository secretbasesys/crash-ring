/* CRASH RING — renderer (comic cel-shaded) */
(function () {
  const R = {};
  const G = () => CR.G;
  let cv, ctx, dpr = 1, W = 390, H = 844;
  let htPat = null, inkPat = null;
  const INK = '#141418';
  const PAPER = '#FFF8E7';

  R.init = function (canvas) {
    cv = canvas;
    ctx = cv.getContext('2d');
    htPat = ctx.createPattern(CR.A.halftone('#141418', 10, 1.5), 'repeat');
    R.resize();
  };

  R.resize = function () {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  };

  R.font = function (size, weight, body) {
    const fam = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Pretendard", system-ui, sans-serif';
    return (weight || 900) + ' ' + size + 'px ' + (body ? fam : '"CrashSans", ' + fam);
  };

  function txt(s, x, y, size, col, align, stroke, strokeW, rot) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    // small Korean labels read better in the gothic; the comic face is for shouting
    ctx.font = R.font(size, 900, size < 26 && /[\uAC00-\uD7A3]/.test(String(s || '')));
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (stroke !== false) {
      ctx.lineWidth = strokeW || Math.max(2, size * 0.22);
      ctx.strokeStyle = stroke || INK;
      ctx.strokeText(s, 0, 0);
    }
    ctx.fillStyle = col || PAPER;
    ctx.fillText(s, 0, 0);
    ctx.restore();
  }
  R.txt = txt;

  /* ---------- background ---------- */
  R.drawGround = function () {
    const G_ = G();
    const a = G_.arena();
    const img = CR.A.img[a.bg];
    ctx.fillStyle = a.ink || '#1a1720';
    ctx.fillRect(-200, -200, G_.W + 400, G_.H + 400);
    if (img) {
      const T = 1040;
      const nx = Math.ceil(G_.W / T), ny = Math.ceil(G_.H / T);
      ctx.save();
      ctx.globalAlpha = a.id === 'ring' ? 0.30 : 0.40;
      for (let iy = 0; iy < ny; iy++) {
        for (let ix = 0; ix < nx; ix++) {
          const x = ix * T, y = iy * T;
          ctx.save();
          ctx.translate(x + (ix % 2 ? T : 0), y + (iy % 2 ? T : 0));
          ctx.scale(ix % 2 ? -1 : 1, iy % 2 ? -1 : 1);
          ctx.drawImage(img, 0, 0, T, T);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    // arena tint wash + light pool in the middle
    const cx = G_.W / 2, cy = G_.H / 2;
    const rad = Math.max(G_.W, G_.H) * 0.62;
    const g = ctx.createRadialGradient(cx, cy, rad * 0.12, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,248,231,0.16)');
    g.addColorStop(0.45, 'rgba(20,16,26,0.10)');
    g.addColorStop(1, 'rgba(8,6,14,0.62)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, G_.W, G_.H);
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = a.tint;
    ctx.fillRect(0, 0, G_.W, G_.H);
    ctx.restore();
    // static pads left by the shock boots
    if (G_.run && G_.run.pads && G_.run.pads.length) {
      G_.run.pads.forEach((pd) => {
        const k = Math.min(1, pd.t / pd.life);
        ctx.save();
        ctx.globalAlpha = 0.5 * (1 - k * 0.5);
        const grd = ctx.createRadialGradient(pd.x, pd.y, 4, pd.x, pd.y, pd.r);
        grd.addColorStop(0, 'rgba(140,240,255,0.55)');
        grd.addColorStop(0.6, 'rgba(90,215,255,0.25)');
        grd.addColorStop(1, 'rgba(40,120,255,0)');
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.ellipse(pd.x, pd.y, pd.r, pd.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#8FE3FF'; ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 7]);
        ctx.beginPath(); ctx.ellipse(pd.x, pd.y, pd.r, pd.r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 3; i++) {
          const a = G_.time * 4 + i * 2.1;
          const ex = pd.x + Math.cos(a) * pd.r * 0.5, ey = pd.y + Math.sin(a * 1.3) * pd.r * 0.3;
          ctx.strokeStyle = i % 2 ? '#FFFFFF' : '#5AD7FF'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(ex, ey - 8); ctx.lineTo(ex + 5, ey - 2); ctx.lineTo(ex - 2, ey + 1); ctx.lineTo(ex + 4, ey + 8); ctx.stroke();
        }
        ctx.restore();
      });
    }
    // daily fire pits
    if (G_.firePits) {
      G_.firePits.forEach((f) => {
        const burning = f.t > f.warn;
        ctx.save();
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        if (!burning) {
          const k = Math.min(1, f.t / f.warn);
          ctx.fillStyle = 'rgba(255,90,40,0.14)';
          ctx.fill();
          ctx.strokeStyle = '#FF7A2F'; ctx.lineWidth = 3; ctx.setLineDash([12, 9]); ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r * k, 0, Math.PI * 2);
          ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 5; ctx.stroke();
        } else {
          const fade = Math.min(1, (f.warn + f.burn - f.t) / 0.5);
          ctx.globalAlpha = 0.85 * fade;
          const grd = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.r);
          grd.addColorStop(0, '#FFF1A8'); grd.addColorStop(0.45, '#FF9A2F'); grd.addColorStop(0.8, 'rgba(230,60,20,0.75)'); grd.addColorStop(1, 'rgba(160,30,10,0)');
          ctx.fillStyle = grd; ctx.fill();
          ctx.globalAlpha = 0.95 * fade;
          for (let i = 0; i < 9; i++) {
            const a = G_.time * 3 + i * 1.7;
            const fx = f.x + Math.cos(a) * f.r * 0.55;
            const fy = f.y + Math.sin(a * 1.3) * f.r * 0.36;
            const hgt = 16 + Math.sin(a * 2.3) * 7;
            ctx.beginPath();
            ctx.ellipse(fx, fy - hgt * 0.55, 7, hgt, Math.sin(a) * 0.2, 0, Math.PI * 2);
            ctx.fillStyle = i % 3 === 0 ? '#FFF1A8' : (i % 3 === 1 ? '#FFC93C' : '#FF6A2F');
            ctx.fill();
            ctx.strokeStyle = 'rgba(20,20,24,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
          }
        }
        ctx.restore();
      });
    }
    // painted fight ring decal
    const R0 = Math.min(G_.W, G_.H) * 0.3;
    ctx.save();
    ctx.globalAlpha = 0.30;
    ctx.strokeStyle = '#FFF3D0';
    ctx.lineWidth = 5;
    ctx.setLineDash([24, 22]);
    ctx.beginPath(); ctx.arc(cx, cy, R0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.10;
    ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(cx, cy, R0 + 14, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    R.drawBarrier(a);
  };

  /* arena gimmicks: the club spotlight and the dock crane are drawn under everyone */
  R.drawArenaGim = function () {
    const G_ = G(), a = G_.arena();
    const g = G_.run && G_.run.gim;
    if (!g || G_.run.endless) return;
    if (a.gimmick === 'spotlight' && g.phase > 0) {
      const k = g.phase === 1 ? Math.min(1, g.t / 1.1) : 1;
      ctx.save();
      const grd = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, 132);
      grd.addColorStop(0, 'rgba(255,248,231,' + (0.30 * k) + ')');
      grd.addColorStop(0.55, 'rgba(255,210,63,' + (0.16 * k) + ')');
      grd.addColorStop(1, 'rgba(255,210,63,0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.ellipse(g.x, g.y, 132, 96, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = g.phase === 1 ? '#FFD23F' : '#FFF8E7';
      ctx.lineWidth = g.phase === 1 ? 4 : 6;
      ctx.setLineDash(g.phase === 1 ? [16, 10] : []);
      ctx.beginPath(); ctx.ellipse(g.x, g.y, 132, 96, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      if (g.phase === 2) {
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = '#FFF8E7';
        ctx.beginPath();
        ctx.moveTo(g.x - 60, g.y - 520); ctx.lineTo(g.x + 60, g.y - 520);
        ctx.lineTo(g.x + 132, g.y); ctx.lineTo(g.x - 132, g.y);
        ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.9;
        txt('SPOTLIGHT', g.x, g.y - 150, 13, '#FFD23F', 'center', INK, 3);
      }
      ctx.restore();
    }
    if (a.gimmick === 'crane' && g.phase === 1) {
      const vr = G_.viewRect();
      const top = vr.y - 40;
      const k = g.phase === 1 ? Math.min(1, g.t / 1.15) : 0;
      ctx.save();
      if (g.phase === 1) {
        ctx.strokeStyle = INK; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(g.x, top); ctx.lineTo(g.x, g.y - 26); ctx.stroke();
        ctx.strokeStyle = '#B9C4D0'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(g.x, top); ctx.lineTo(g.x, g.y - 26); ctx.stroke();
        ctx.save();
        ctx.translate(g.x, g.y - 20);
        ctx.fillStyle = '#8C96A0'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 13, Math.PI * 0.1, Math.PI * 1.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-16, -22); ctx.stroke();
        ctx.restore();
        ctx.beginPath();
        ctx.arc(g.x, g.y, 92, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,90,40,0.16)'; ctx.fill();
        ctx.strokeStyle = '#FF3B5C'; ctx.lineWidth = 4; ctx.setLineDash([12, 9]); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(g.x, g.y, 92 * k, 0, Math.PI * 2);
        ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 6; ctx.stroke();
        txt('!', g.x, g.y - 116, 30, '#FF3B5C', 'center', INK, 6);
      }
      ctx.restore();
    }
  };

  R.drawBarrier = function (a) {
    const G_ = G();
    const bw = 44;
    ctx.save();
    // outer wall
    ctx.fillStyle = INK;
    ctx.fillRect(-bw, -bw, G_.W + bw * 2, bw);
    ctx.fillRect(-bw, G_.H, G_.W + bw * 2, bw);
    ctx.fillRect(-bw, -bw, bw, G_.H + bw * 2);
    ctx.fillRect(G_.W, -bw, bw, G_.H + bw * 2);
    // hazard dashes along the inner lip
    ctx.lineWidth = 16;
    ctx.setLineDash([34, 26]);
    ctx.strokeStyle = a.tint;
    ctx.globalAlpha = 0.9;
    ctx.strokeRect(-10, -10, G_.W + 20, G_.H + 20);
    ctx.setLineDash([]);
    // paper lip
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#FFF8E7';
    ctx.lineWidth = 3;
    ctx.strokeRect(-2, -2, G_.W + 4, G_.H + 4);
    ctx.restore();
  };

  /* ---------- telegraphs ---------- */
  function teleFill(t) {
    return Math.min(1, t * 1.15);
  }

  R.drawTele = function (e) {
    const t = e.tel;
    if (!t) return;
    const k = Math.min(1, t.t / t.dur);
    ctx.save();
    ctx.globalAlpha = 0.9;
    if (t.kind === 'arc' || t.kind === 'bossArc') {
      const r = t.r || 60, arc = t.arc || 1.2;
      ctx.translate(e.x, e.y - 8);
      ctx.rotate(t.ang);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, -arc / 2, arc / 2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,60,80,0.20)';
      ctx.fill();
      ctx.strokeStyle = '#FF3B5C'; ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r * k, -arc / 2, arc / 2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,59,92,0.30)';
      ctx.fill();
    } else if (t.kind === 'lane' || t.kind === 'bossLane') {
      const len = t.len || 320, w = t.w || 46;
      ctx.translate(e.x, e.y - 8);
      ctx.rotate(t.ang);
      ctx.fillStyle = 'rgba(255,60,80,0.18)';
      ctx.strokeStyle = '#FF3B5C'; ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.rect(0, -w / 2, len, w); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,59,92,0.34)';
      ctx.fillRect(0, -w / 2, len * k, w);
      // arrow head
      ctx.beginPath();
      ctx.moveTo(len, 0); ctx.lineTo(len - 26, -w * 0.62); ctx.lineTo(len - 26, w * 0.62);
      ctx.closePath(); ctx.fillStyle = '#FF3B5C'; ctx.fill();
    } else if (t.kind === 'circle' || t.kind === 'bossCircles') {
      const pts = t.pts || [[t.x, t.y]];
      const rr = t.r || 62;
      pts.forEach((pt) => {
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], rr, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,60,80,0.16)';
        ctx.fill();
        ctx.strokeStyle = '#FF3B5C'; ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], rr * k, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,90,90,0.9)'; ctx.lineWidth = 6;
        ctx.stroke();
        // crosshair
        ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pt[0] - rr * 0.4, pt[1]); ctx.lineTo(pt[0] + rr * 0.4, pt[1]);
        ctx.moveTo(pt[0], pt[1] - rr * 0.4); ctx.lineTo(pt[0], pt[1] + rr * 0.4);
        ctx.stroke();
      });
    } else if (t.kind === 'sight') {
      const ang = Math.atan2(G().player.y - e.y, G().player.x - e.x);
      const len = 460;
      ctx.strokeStyle = 'rgba(255,60,80,' + (0.4 + 0.5 * k) + ')';
      ctx.lineWidth = 2.5 + k * 2;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y - 30);
      ctx.lineTo(e.x + Math.cos(ang) * len, e.y - 30 + Math.sin(ang) * len);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(e.x + Math.cos(ang) * len * k, e.y - 30 + Math.sin(ang) * len * k, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#FF3B5C'; ctx.fill();
    } else if (t.kind === 'bossFan') {
      ctx.translate(e.x, e.y - 50);
      ctx.rotate(t.ang);
      const spread = t.spread || 1.4;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 460, -spread / 2, spread / 2); ctx.closePath();
      ctx.fillStyle = 'rgba(255,60,80,0.14)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,60,80,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 460, -spread / 2 * k, spread / 2 * k); ctx.closePath();
      ctx.fillStyle = 'rgba(255,59,92,0.18)'; ctx.fill();
    } else if (t.kind === 'bossBurst') {
      ctx.beginPath();
      ctx.arc(e.x, e.y - 50, 330 * k, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,60,80,0.14)'; ctx.fill();
      ctx.strokeStyle = '#FF3B5C'; ctx.lineWidth = 3; ctx.setLineDash([10, 12]); ctx.stroke(); ctx.setLineDash([]);
    } else if (t.kind === 'bossSlam') {
      const pts = t.pts && t.pts.length ? t.pts : [[e.x, e.y]];
      pts.forEach((pt) => {
        ctx.save();
        if (t.hook) {
          // a crane hook hangs on a cable right above the marked spot
          const vr = G().viewRect();
          ctx.strokeStyle = 'rgba(20,20,24,0.85)'; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(pt[0], vr.y - 30); ctx.lineTo(pt[0], pt[1] - 24); ctx.stroke();
          ctx.strokeStyle = '#B9C4D0'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(pt[0], vr.y - 30); ctx.lineTo(pt[0], pt[1] - 24); ctx.stroke();
          ctx.fillStyle = '#8C96A0'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(pt[0], pt[1] - 18, 12, 0, Math.PI * 1.6); ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], t.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,90,40,0.16)'; ctx.fill();
        ctx.strokeStyle = '#FF8A00'; ctx.lineWidth = 5; ctx.stroke();
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], t.r * k, 0, Math.PI * 2);
        ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 7; ctx.stroke();
        [-1, 1].forEach((s) => {
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(pt[0], pt[1], t.r + 30 + i * 26, 0, Math.PI);
            ctx.strokeStyle = 'rgba(255,210,63,' + (0.5 - i * 0.12) + ')';
            ctx.lineWidth = 3; ctx.stroke();
          }
        });
        ctx.restore();
      });
    }
    ctx.restore();
    // exclamation marker
    const blink = 0.6 + 0.4 * Math.sin(G().time * 26);
    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * blink;
    txt('!', e.x, e.y - e.def.h * 1.06 - 16, 34, '#FF3B5C', 'center', INK, 6);
    ctx.restore();
  };

  /* ---------- entities ---------- */
  function shadow(x, y, w, a) {
    ctx.save();
    ctx.globalAlpha = a == null ? 0.35 : a;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.55, w * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  R.drawPlayer = function (p) {
    const c = p.char;
    const bob = p.st === 'idle' ? Math.sin(G().time * 6) * 2 : 0;
    const moving = Math.hypot(p.vx, p.vy) > 40;
    const lean = moving && p.st !== 'attack' ? Math.sin(G().time * 12) * 0.03 : 0;
    // dash trail
    if (p.trail.length) {
      p.trail.forEach((t, i) => {
        const k = 1 - t.t / 0.2;
        ctx.save();
        ctx.globalAlpha = 0.25 * k;
        CR.A.spr(ctx, c.full, t.x, t.y, 108, { alpha: 0.6, flip: false });
        ctx.restore();
      });
    }
    shadow(p.x, p.y, 66, 0.42);
    // feet ring stays on the ground under the fighter
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 34, 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // aura
    if (p.aura > 0) {
      const ready = p.auraT <= 0;
      ctx.save();
      ctx.globalAlpha = ready ? 0.55 + 0.2 * Math.sin(G().time * 4) : 0.16;
      ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 56, 46, 58, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // cast flash
    if (p.castFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.castFlash) * 0.7;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(p.x, p.y - 56, 70, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const hurt = p.hurtT > 0 ? Math.min(1, p.hurtT * 3) : 0;
    const flip = Math.cos(p.facing) < -0.08;
    // ground spotlight + ink contour so the fighter never melts into the floor
    ctx.save();
    const lg = ctx.createRadialGradient(p.x, p.y - 6, 6, p.x, p.y - 6, 92);
    lg.addColorStop(0, 'rgba(255,248,231,0.22)');
    lg.addColorStop(1, 'rgba(255,248,231,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 6, 92, 42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const halo = CR.A.flash[c.full];
    const inkc = CR.A.tinted(c.full, '#141418');
    if (halo) {
      const hh = 112 * 1.10, ww = hh * (halo.width / halo.height);
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      if (flip) ctx.scale(-1, 1);
      if (inkc) {
        ctx.globalAlpha = 0.85;
        ctx.drawImage(inkc, -ww * 0.58, -hh * 1.04, ww * 1.16, hh * 1.04);
      }
      ctx.globalAlpha = 0.34;
      ctx.drawImage(halo, -ww * 0.545, -hh * 1.02, ww * 1.09, hh * 1.02);
      ctx.restore();
    }
    CR.A.spr(ctx, c.full, p.x, p.y + bob, 112, {
      flash: hurt > 0.2 ? 1 : 0, alpha: p.iframe > 0 && p.dashT > 0 ? 0.55 : 1,
      flip, rot: lean
    });
    // training look: glove wraps, trunks stripe and the champion aura grow with 단련
    const look = p.look || CR.D.LOOKS[0];
    const lookLv = look.lv || 0;
    if (lookLv > 0) {
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      if (flip) ctx.scale(-1, 1);
      // trunks stripe across the waist
      ctx.fillStyle = look.trunks;
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-13, -43); ctx.lineTo(13, -43); ctx.lineTo(11, -35); ctx.lineTo(-11, -35);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // buckle in the glove colour, so the belt reads as a trunks stripe
      ctx.fillStyle = look.glove;
      ctx.fillRect(-3.5, -42, 7, 6);
      ctx.strokeRect(-3.5, -42, 7, 6);
      // glove wraps on both fists (hand anchors come with each fighter)
      (c.hands || [[-11, -53], [9, -53]]).forEach((pt) => {
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], 6.4, 0, Math.PI * 2);
        ctx.fillStyle = look.glove; ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = look.glove; ctx.lineWidth = 3.4; ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 8.4, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.restore();
      if (lookLv >= 3) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = look.aura; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 36, 12, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (lookLv >= 6) {
        ctx.save();
        const pulse = 0.45 + 0.18 * Math.sin(G().time * 4);
        ctx.globalAlpha = lookLv >= 12 ? pulse + 0.15 : pulse * 0.7;
        ctx.strokeStyle = look.aura; ctx.lineWidth = lookLv >= 9 ? 5 : 3;
        ctx.beginPath(); ctx.ellipse(p.x, p.y - 50, 48, 62, 0, 0, Math.PI * 2); ctx.stroke();
        if (lookLv >= 9) {
          for (let i = 0; i < 4; i++) {
            const a = G().time * 2 + i * 1.6;
            ctx.fillStyle = i % 2 ? look.aura : '#FFF8E7';
            ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * 40, p.y - 52 + Math.sin(a * 1.2) * 46, 3, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
      }
    }
    // fist glow during attacks
    if (p.atk && p.atk.t < p.atk.windup + p.atk.active) {
      const a = p.atk, k = a.t < a.windup ? a.t / a.windup : 1;
      const fx = p.x + Math.cos(p.facing) * (a.reach * 0.72) * k;
      const fy = p.y - 52 + Math.sin(p.facing) * (a.reach * 0.5) * k;
      const charge = a.heavy ? a.charge || 0 : 0;
      const sz = (10 + k * 10 + charge * 14) * (a.step === 2 ? 1.25 : 1) * (p.fistScale || 1);
      ctx.save();
      ctx.globalAlpha = 0.95;
      const col = a.heavy ? '#FFD23F' : G().fistColor();
      ctx.fillStyle = col;
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      star(fx, fy, sz, sz * 0.45, 6, true);
      if (G().hasSkill('flame')) { ctx.fillStyle = 'rgba(255,122,47,0.55)'; star(fx, fy, sz * 1.5, sz * 0.6, 7, true); }
      if (G().hasSkill('bolt')) { ctx.strokeStyle = '#6BD5FF'; ctx.lineWidth = 3; star(fx, fy, sz * 1.7, sz * 0.7, 5, false); }
      ctx.restore();
    }
    // charging a heavy punch — the fist winds up until it is let go
    if (p.charging) {
      const ch = Math.max(0, Math.min(1, p.charge || 0));
      const fx = p.x + Math.cos(p.facing) * (p.reach * 0.7);
      const fy = p.y - 54 + Math.sin(p.facing) * (p.reach * 0.45);
      const pulse = 0.92 + Math.sin(G().time * 18) * 0.08;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(fx, fy, (17 + ch * 26) * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,210,63,' + (0.18 + ch * 0.28) + ')';
      ctx.beginPath(); ctx.arc(fx, fy, 11 + ch * 17, 0, Math.PI * 2); ctx.fill();
      const n = 3 + Math.round(ch * 4);
      for (let i = 0; i < n; i++) {
        const a = G().time * (6 + ch * 11) + i * (Math.PI * 2 / n);
        const rr = (24 + ch * 22) * pulse;
        ctx.fillStyle = i % 2 ? '#FFF6E2' : '#FFD23F';
        ctx.beginPath(); ctx.arc(fx + Math.cos(a) * rr, fy + Math.sin(a) * rr * 0.72, 2.6 + ch * 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.45 + ch * 0.4;
      ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 28 + ch * 26, 10 + ch * 8, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // just-dodge ring
    if (p.justT > 0) {
      ctx.save();
      ctx.globalAlpha = p.justT / 0.4;
      ctx.strokeStyle = '#8FE3FF'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(p.x, p.y - 50, 70 * (1.4 - p.justT), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  };

  // the fighter's chevron, drawn last so a crowd can never swallow him
  R.drawPlayerMarker = function (p) {
    ctx.save();
    ctx.globalAlpha = 0.95;
    const by = p.y - 128 + Math.sin(G().time * 5) * 3;
    ctx.fillStyle = '#FFD23F'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, by + 10); ctx.lineTo(p.x - 9, by - 4); ctx.lineTo(p.x + 9, by - 4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  };

  function star(x, y, r1, r2, n, fill) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? r2 : r1;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (fill) { ctx.fill(); ctx.stroke(); } else ctx.stroke();
  }

  R.drawEnemy = function (e) {
    const d = e.def;
    const isBoss = e.kind === 'boss';
    const key = isBoss ? d.icon : 'e_' + e.type;
    const dead = e.dead;
    const k = dead ? Math.max(0, e.deadT / 0.42) : 1;
    ctx.save();
    if (dead) {
      ctx.globalAlpha = Math.max(0, Math.min(1, k));
      ctx.translate(e.x, e.y);
      ctx.rotate((1 - k) * 0.9 * (e.deadT % 2 ? 1 : -1));
      ctx.translate(-e.x, -e.y);
    }
    shadow(e.x, e.y, e.r * 2.4, dead ? 0.15 : 0.3);
    if (e.st === 'spawn') {
      ctx.save();
      ctx.globalAlpha = 0.8;
      const sc = 1 + Math.max(0, e.stT) * 0.6;
      ctx.beginPath(); ctx.arc(e.x, e.y - 8, e.r * 2.2 * sc, 0, Math.PI * 2);
      ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 4; ctx.stroke();
      ctx.restore();
    }
    const bob = d.fly ? Math.sin(G().time * 4 + e.orbit) * 4 - 26 : 0;
    const flip = Math.cos(e.facing) < -0.08;
    const hh = d.h * (dead ? k : 1);
    const slowTint = e.slow > 0;
    CR.A.spr(ctx, key, e.x, e.y + bob, hh, { flash: e.flash > 0 ? Math.min(1, e.flash * 7) : 0, flip: flip });
    if (isBoss && e.phase === 2 && !dead) {
      // phase two: the boss burns with a ring of energy
      ctx.save();
      const pl = 0.55 + 0.25 * Math.sin(G().time * 6);
      ctx.globalAlpha = pl * 0.8;
      ctx.strokeStyle = e.def.col || '#FF3B5C'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(e.x, e.y - d.h * 0.48, e.r * 1.5, d.h * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = pl * 0.5;
      for (let i = 0; i < 3; i++) {
        const a = G().time * 3 + i * 2.1;
        ctx.fillStyle = '#FF3B5C';
        ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * e.r * 1.6, e.y - d.h * 0.5 + Math.sin(a) * d.h * 0.55, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (slowTint) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#7CDFFF';
      ctx.beginPath(); ctx.arc(e.x, e.y - hh * 0.45, e.r + 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (e.burn) {
      for (let i = 0; i < 3; i++) {
        const a = G().time * 6 + i * 2;
        ctx.fillStyle = i % 2 ? '#FF7A2F' : '#FFD23F';
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(e.x + Math.sin(a) * 12, e.y - hh * 0.7 - (G().time * 60 + i * 14) % 40, 5 - i, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (e.stun > 0) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      for (let i = 0; i < 3; i++) {
        const a = G().time * 8 + i * 2.1;
        txt('✶', e.x + Math.cos(a) * 26, e.y - hh - 10 + Math.sin(a) * 6, 16, '#FFD23F', 'center', INK, 3);
      }
      ctx.restore();
    }
    // elite/boss hp bar
    if (!dead && (isBoss || e.maxHp > 45)) {
      const bw = isBoss ? 120 : 44, bh = isBoss ? 9 : 5;
      const bx = e.x - bw / 2, by = e.y - hh - (isBoss ? 34 : 20);
      ctx.save();
      ctx.fillStyle = INK; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = '#3B2A33'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = isBoss ? (e.rage ? '#FF3B5C' : '#FFD23F') : '#FF8A00';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
      ctx.restore();
    }
  };

  R.drawProjs = function () {
    G().projs.forEach((q) => {
      if (q.kind === 'bomb') {
        shadow(q.x, q.y, 26, 0.3);
        ctx.save();
        ctx.translate(q.x, q.y - 18);
        ctx.rotate(q.t * 8);
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3A3A44';
        ctx.beginPath(); ctx.arc(-3, -3, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(6, -10); ctx.quadraticCurveTo(14, -20, 8, -24); ctx.stroke();
        ctx.restore();
        ctx.save(); ctx.globalAlpha = 0.7;
        ctx.fillStyle = '#FFD23F';
        ctx.beginPath(); ctx.arc(8 + q.x, q.y - 42, 4 + Math.sin(q.t * 30) * 2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = INK; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.018, q.y - q.vy * 0.018); ctx.stroke();
        ctx.strokeStyle = q.pink ? '#FF7BD5' : '#FF3B5C'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.014, q.y - q.vy * 0.014); ctx.stroke();
        ctx.fillStyle = '#FFF6E2';
        ctx.beginPath(); ctx.arc(q.x, q.y, q.r * 0.55, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    });
  };

  /* ---------- fx ---------- */
  R.drawFx = function () {
    const G_ = G();
    G_.fx.forEach((f) => {
      const k = f.t / f.life;
      ctx.save();
      if (f.k === 'ring') {
        const r = f.r0 + (f.r1 - f.r0) * k;
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = f.col; ctx.lineWidth = f.w * (1 - k * 0.6);
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = (1 - k) * 0.5;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(f.x, f.y, r * 0.82, 0, Math.PI * 2); ctx.stroke();
      } else if (f.k === 'rays') {
        ctx.globalAlpha = 1 - k;
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot || 0);
        ctx.fillStyle = f.col;
        for (let i = 0; i < f.n; i++) {
          ctx.rotate(Math.PI * 2 / f.n);
          ctx.beginPath();
          ctx.moveTo(0, -3); ctx.lineTo(f.len * (1 - k * 0.4), 0); ctx.lineTo(0, 3);
          ctx.closePath(); ctx.fill();
        }
      } else if (f.k === 'p') {
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = f.col;
        if (f.soft) {
          ctx.beginPath(); ctx.arc(f.x, f.y, f.size * (1 + k), 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillRect(f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
        }
      } else if (f.k === 'swing') {
        ctx.globalAlpha = 1 - k;
        ctx.translate(f.x, f.y - 46);
        ctx.rotate(f.ang);
        ctx.strokeStyle = f.col; ctx.lineWidth = f.big ? 10 : 6;
        ctx.beginPath();
        ctx.arc(0, 0, f.r, -0.7 + k * 0.5, 0.7 + k * 0.5);
        ctx.stroke();
      } else if (f.k === 'lane') {
        ctx.globalAlpha = 1 - k;
        ctx.translate(f.x, f.y - 8);
        ctx.rotate(f.ang);
        ctx.fillStyle = f.col;
        ctx.globalAlpha = (1 - k) * 0.4;
        ctx.fillRect(0, -(f.thick ? 56 : 28), f.len, f.thick ? 112 : 56);
      } else if (f.k === 'bolt') {
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = f.col; ctx.lineWidth = 5; ctx.lineJoin = 'round';
        ctx.beginPath();
        const seg = 6;
        ctx.moveTo(f.x, f.y);
        for (let i = 1; i < seg; i++) {
          const t = i / seg;
          ctx.lineTo(lerp(f.x, f.x2, t) + CR.G.rnd(-12, 12), lerp(f.y, f.y2, t) + CR.G.rnd(-12, 12));
        }
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
      } else if (f.k === 'hurt') {
        ctx.globalAlpha = (1 - k) * 0.5;
        const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.22, W / 2, H / 2, H * 0.62);
        g.addColorStop(0, 'rgba(255,0,0,0)');
        g.addColorStop(1, 'rgba(255,20,40,0.9)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      } else if (f.k === 'clone') {
        ctx.globalAlpha = (1 - k) * 0.7;
        const p = G_.player;
        CR.A.spr(ctx, p.char.full, f.x, f.y, 112, { alpha: 0.7 });
        ctx.globalAlpha = (1 - k) * 0.5;
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.ellipse(f.x, f.y - 56, 34, 52, 0, 0, Math.PI * 2); ctx.fill();
      } else if (f.k === 'dash') {
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = '#FFF6E2'; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(f.x, f.y - 46, 40 + k * 30, f.ang + 2.2, f.ang + 4.1);
        ctx.stroke();
      } else if (f.k === 'slow') {
        ctx.globalAlpha = (1 - k) * 0.35;
        ctx.strokeStyle = f.col; ctx.lineWidth = 18;
        ctx.strokeRect(6, 6, W - 12, H - 12);
      } else if (f.k === 'crack') {
        ctx.globalAlpha = 1 - k;
        ctx.translate(f.x, f.y - 8);
        ctx.rotate(f.ang);
        const L = f.len;
        ctx.strokeStyle = '#141418'; ctx.lineWidth = 10; ctx.lineJoin = 'round';
        for (let s = -1; s <= 1; s += 2) {
          ctx.beginPath();
          for (let i = 0; i <= 6; i++) {
            const xx = (i / 6) * L;
            const yy = s * (f.w / 2) * Math.sin(i * 1.7 + 0.4) * (0.4 + 0.6 * Math.sin(i / 6 * Math.PI));
            if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
          }
          ctx.stroke();
        }
        ctx.strokeStyle = f.col; ctx.lineWidth = 5;
        for (let s = -1; s <= 1; s += 2) {
          ctx.beginPath();
          for (let i = 0; i <= 6; i++) {
            const xx = (i / 6) * L;
            const yy = s * (f.w / 2) * Math.sin(i * 1.7 + 0.4) * (0.4 + 0.6 * Math.sin(i / 6 * Math.PI));
            if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = (1 - k) * 0.8;
        ctx.fillStyle = '#FFD23F';
        ctx.fillRect(0, -f.w / 2, 26, f.w);
      } else if (f.k === 'apply') {
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = f.col; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(G_.player.x, G_.player.y - 40, 40 + k * 90, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    });
    // pops
    G_.pops.forEach((q) => {
      const k = q.t / q.life;
      const pop = k < 0.18 ? 0.6 + k / 0.18 * 0.55 : 1.15 - (k - 0.18) * 0.2;
      ctx.save();
      ctx.globalAlpha = k > 0.72 ? (1 - k) / 0.28 : 1;
      ctx.translate(q.x, q.y);
      ctx.rotate(q.rot);
      ctx.scale(pop, pop);
      if (q.comic) {
        // comic-book shout: ink-outlined burst behind the word
        ctx.font = R.font(q.size * 0.62);
        const w = Math.max(30, ctx.measureText(q.text).width * 0.66);
        const h = q.size * 0.5;
        ctx.save();
        ctx.rotate(-0.07);
        ctx.fillStyle = q.col;
        ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineJoin = 'round';
        burst(0, 0, w + 10, h + 6, 10);
        ctx.fill(); ctx.stroke();
        ctx.restore();
        txt(q.text, 0, 0, q.size * 0.62, INK, 'center', false);
      } else {
        txt(q.text, 0, 0, q.size, q.col, 'center', INK, Math.max(3, q.size * 0.24));
      }
      ctx.restore();
    });
  };

  function burst(cx, cy, rx, ry, n) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const k = i % 2 ? 0.62 : 1;
      const px = cx + Math.cos(a) * rx * k;
      const py = cy + Math.sin(a) * ry * k;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  /* ---------- edge markers ---------- */
  const MARK_COL = { thug: '#FF8A8A', shield: '#9FD8FF', runner: '#FFD23F', bomber: '#FF9A2F', brute: '#FF6A6A', drone: '#7CDFFF' };
  R.drawOffscreenMarkers = function () {
    const G_ = G();
    const vr = G_.viewRect();
    const hw = vr.w / 2 - 30, hh = vr.h / 2 - 30;
    const reach = Math.max(vr.w, vr.h) * 1.15;
    const marks = [];
    G_.ents.forEach((e) => {
      if (e.dead) return;
      if (G_.inView(e.x, e.y, -8)) return;
      const dx = e.x - G_.cam.x, dy = e.y - G_.cam.y;
      const dist = Math.hypot(dx, dy);
      if (dist > reach) return;
      marks.push({ e, dx, dy, dist, boss: e.kind === 'boss' });
    });
    // bosses first, then the nearest few enemies — a crowded edge is worse than none
    marks.sort((a, b) => (b.boss - a.boss) || (a.dist - b.dist));
    let shown = 0;
    marks.forEach((m) => {
      const e = m.e;
      if (!m.boss) {
        if (shown >= 5) return;
        shown++;
      }
      const ang = Math.atan2(m.dy, m.dx);
      const s = Math.min(hw / Math.abs(Math.cos(ang) || 1e-6), hh / Math.abs(Math.sin(ang) || 1e-6));
      const mx = G_.cam.x + Math.cos(ang) * s, my = G_.cam.y + Math.sin(ang) * s;
      const col = m.boss ? '#FF3B5C' : (MARK_COL[e.type] || '#FF8A8A');
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);
      if (m.boss) {
        ctx.fillStyle = '#FF3B5C';
        ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -13); ctx.lineTo(-4, 0); ctx.lineTo(-10, 13);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        // a chevron in the enemy's colour, so a type you cannot see yet still reads
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#141418';
        ctx.beginPath(); ctx.arc(-2, 0, 14, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = col;
        ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-6, -11); ctx.lineTo(-1, 0); ctx.lineTo(-6, 11);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        if (e.type === 'runner') {
          ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-18, -8); ctx.lineTo(-14, 0); ctx.lineTo(-18, 8);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
      ctx.restore();
      // a small pip for the ones that shoot you from range
      if (!m.boss && (e.def.range || e.type === 'bomber')) {
        ctx.save();
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(mx - Math.cos(ang) * 26, my - Math.sin(ang) * 26, 4.2, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = 0.9;
      if (m.boss) txt(e.def.name, mx - Math.cos(ang) * 26, my - Math.sin(ang) * 26, 13, '#FF8A8A', 'center', INK, 3);
      ctx.restore();
    });
    if (G_.qa) G_.qa.markers = marks.length;
  };

  /* ---------- screen space overlays ---------- */
  R.drawOverlay = function () {
    const G_ = G();
    const vy = G_.view.cy || H / 2;
    const vh = (G_.view.bot || H) - (G_.view.top || 0);
    // vignette — darkest at the edges of the visible band, not of the whole screen
    const g = ctx.createRadialGradient(W / 2, vy, Math.min(W, vh) * 0.42, W / 2, vy, Math.max(W, vh) * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(8,4,14,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // halftone film
    if (htPat) {
      ctx.save();
      ctx.globalAlpha = 0.05;
      ctx.fillStyle = htPat;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    // banner
    if (G_.banner) {
      const b = G_.banner;
      b.t -= 1 / 60;
      const k = Math.max(0, Math.min(1, b.t / 0.32));
      const inK = Math.min(1, (2.0 - b.t) * 6);
      if (b.t <= 0) { G_.banner = null; }
      else {
        ctx.save();
        ctx.globalAlpha = k;
        const y = H < 520 ? H * 0.34 : H * 0.185;
        const skew = -0.05;
        ctx.translate(W / 2, y);
        ctx.rotate(skew);
        const tw = Math.min(W * 0.98, 430);
        ctx.fillStyle = INK;
        ctx.fillRect(-tw / 2 - 10, -38, tw + 20, 76);
        ctx.fillStyle = b.col || '#FFC93C';
        ctx.fillRect(-tw / 2, -32, tw, 64);
        ctx.globalAlpha = Math.min(1, inK);
        txt(b.text, 0, -6, Math.min(42, W * (H < 520 ? 0.05 : 0.075), H < 520 ? 30 : 42), '#141418', 'center', false);
        if (b.sub) txt(b.sub, 0, 24, Math.min(14, W * 0.033), 'rgba(20,20,24,0.78)', 'center', false);
        ctx.restore();
        if (b.boss) {
          ctx.save();
          ctx.globalAlpha = 0.9;
          txt('BOSS', 16, 24, 12, '#FF3B5C', 'left', INK, 3);
          ctx.restore();
        }
      }
    }
    // combo
    const p = G_.player;
    if (p && p.comboCount >= 3) {
      const k = Math.min(1, p.comboTimer / 0.4);
      ctx.save();
      ctx.globalAlpha = 0.9 * k;
      txt(p.comboCount + ' HITS', W - 18, H * 0.30, Math.min(34, W * 0.07), '#FFD23F', 'right', INK, 6);
      ctx.restore();
    }
    // slow-mo label
    if (G_.slowmo > 0) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      txt('JUST TIME', W / 2, H * 0.12, 16, '#8FE3FF', 'center', INK, 4);
      ctx.restore();
    }
  };

  R.frame = function () {
    const G_ = G();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    const sc = G_.view.scale * dpr;
    let sx = 0, sy = 0;
    if (G_.cam.shake > 0) {
      sx = (Math.random() * 2 - 1) * G_.cam.shake * dpr;
      sy = (Math.random() * 2 - 1) * G_.cam.shake * dpr;
    }
    ctx.setTransform(sc, 0, 0, sc, W * dpr / 2 - G_.cam.x * sc + sx, (G_.view.cy || H / 2) * dpr - G_.cam.y * sc + sy);
    R.drawGround();
    R.drawArenaGim();
    // ground telegraph first
    G_.ents.forEach((e) => { if (!e.dead) R.drawTele(e); });
    const list = G_.ents.slice().sort((a, b) => a.y - b.y);
    list.forEach((e) => {
      if (e.y < (G_.player ? G_.player.y : 0)) {
        if (e.kind === 'player') R.drawPlayer(e); else R.drawEnemy(e);
      }
    });
    if (G_.player) R.drawPlayer(G_.player);
    list.forEach((e) => {
      if (e.y >= (G_.player ? G_.player.y : 0)) R.drawEnemy(e);
    });
    if (G_.player && !G_.player.dead) R.drawPlayerMarker(G_.player);
    R.drawProjs();
    R.drawFx();
    R.drawOffscreenMarkers();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    R.drawOverlay();
  };

  function lerp(a, b, t) { return a + (b - a) * t; }

  window.CR = window.CR || {};
  CR.R = R;
})();

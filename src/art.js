/* CRASH RING — art loading and sprite draw helpers */
(function () {
  const A = {};
  A.img = {};
  A.flash = {};
  A.ready = false;
  A.failed = [];

  A.load = function (onDone) {
    const src = window.CR_ASSETS || {};
    const keys = Object.keys(src);
    let left = keys.length;
    if (!left) { A.ready = true; onDone && onDone(); return; }
    keys.forEach((k) => {
      const im = new Image();
      im.onload = () => {
        A.img[k] = im;
        A.flash[k] = makeFlash(im);
        if (--left === 0) { A.ready = true; onDone && onDone(); }
      };
      im.onerror = () => {
        A.failed.push(k);
        if (--left === 0) { A.ready = true; onDone && onDone(); }
      };
      im.src = src[k];
    });
  };

  function makeFlash(im) {
    const c = document.createElement('canvas');
    c.width = im.naturalWidth || 1;
    c.height = im.naturalHeight || 1;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  A.has = (k) => !!A.img[k];

  function makeTint(im, col) {
    const c = document.createElement('canvas');
    c.width = im.naturalWidth || 1; c.height = im.naturalHeight || 1;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  A.tintCache = {};
  A.tinted = function (key, col) {
    const id = key + '|' + col;
    if (!A.tintCache[id] && A.img[key]) A.tintCache[id] = makeTint(A.img[key], col);
    return A.tintCache[id];
  };

  /* draw image with feet anchored at (x,y) in world units, height h */
  A.spr = function (ctx, key, x, y, h, o) {
    const im = A.img[key];
    if (!im) return false;
    o = o || {};
    const hh = h * (o.scale || 1);
    const ww = hh * (im.naturalWidth / im.naturalHeight);
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (o.flip) ctx.scale(-1, 1);
    if (o.flash > 0) {
      const f = A.flash[key];
      if (f) { ctx.globalAlpha *= Math.min(1, o.flash); ctx.drawImage(f, -ww / 2, -hh, ww, hh); }
    } else {
      ctx.drawImage(im, -ww / 2, -hh, ww, hh);
    }
    ctx.restore();
    return true;
  };

  A.sprH = function (key, h, o) {
    const im = A.img[key];
    if (!im) return { w: h * 0.6, h: h };
    const hh = h * ((o && o.scale) || 1);
    return { w: hh * (im.naturalWidth / im.naturalHeight), h: hh };
  };

  /* one-off procedural textures */
  A.halftone = function (color, step, r) {
    const c = document.createElement('canvas');
    c.width = c.height = step * 8;
    const g = c.getContext('2d');
    g.fillStyle = color;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const off = (y % 2) * step * 0.5;
        g.beginPath();
        g.arc(x * step + off + step / 2, y * step + step / 2, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    return c;
  };

  window.CR = window.CR || {};
  CR.A = A;
})();

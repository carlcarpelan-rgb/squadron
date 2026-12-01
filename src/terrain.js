/* ===================== Squadron: the ground, as if photographed from high up =====================
   One continuous landscape, worked out pixel by pixel from layers of noise, so there are no seams:
   the Channel, the white cliffs, the Weald's patchwork of fields and woods, small towns, then London
   thickening into streets and roofs, the Thames twice, and the docks.
   It is painted at low resolution and scaled up, which gives the softness of a photograph taken from far above.
   Coordinates: X across (0..360 is the play area), D along the route (distance flown, in units; up the screen). */
const TERR = (() => {
  const H = 640;
  const COAST = 2.45 * H, CITY0 = 8.1 * H, CITY1 = 9.7 * H, RIVER1 = 10.6 * H, RIVER2 = 13.55 * H, AF_X = 180, AF_D = 7.55 * H;

  /* ---------- noise ---------- */
  function hash2(x, y) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct) { let s = 0, a = .5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); n += a; f *= 2.03; a *= .5; } return s / n; }
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const fract = x => x - Math.floor(x);

  /* ---------- the big shapes ---------- */
  const coastAt = X => COAST + 26 * (fbm(X * .008, 3.1, 3) - .5) * 2 + 7 * Math.sin(X * .027);
  const riverAt = (X, base) => base + 34 * Math.sin(X * .0105 + (base > RIVER2 - 1 ? 2.4 : .8)) + 10 * Math.sin(X * .029 + 1.7);
  const riverW = (X, base) => (base > RIVER2 - 1 ? 62 : 52) + 6 * Math.sin(X * .021);
  const roads = [D => 120 + 70 * Math.sin(D * .0019 + .5) + 22 * Math.sin(D * .0061), D => 250 + 60 * Math.sin(D * .0016 + 2.2) + 18 * Math.sin(D * .0071 + 1)];
  const railAt = D => 300 + 40 * Math.sin(D * .0024 + 1.3);
  function urban(X, D) { // how built-up the ground is, 0..1
    let u = sstep(CITY0, CITY1, D) * (.75 + .5 * fbm(X * .006, D * .006, 3));
    // market towns and villages in the country: blobs on a loose grid
    const gx = Math.floor(X / 260), gy = Math.floor(D / 300);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = gx + i, cy = gy + j, r = hash2(cx * 7 + 3, cy * 13 + 5);
      if (r > .55) continue;
      const px = (cx + .2 + .6 * hash2(cx, cy * 3)) * 260, py = (cy + .2 + .6 * hash2(cx * 5, cy)) * 300;
      if (py < COAST + 120) continue;
      const rad = r < .12 ? 44 : 16 + 10 * hash2(cx, cy + 9), d = Math.hypot(X - px, (D - py) * 1.2);
      u = Math.max(u, Math.exp(-(d / rad) * (d / rad)) * 1.05);
    }
    return Math.min(1.1, u);
  }
  const isWater = (X, D) => D < coastAt(X) || Math.abs(D - riverAt(X, RIVER1)) < riverW(X, RIVER1) / 2 || Math.abs(D - riverAt(X, RIVER2)) < riverW(X, RIVER2) / 2;

  /* ---------- colours ---------- */
  const FIELDS = [[94, 116, 60], [106, 126, 68], [84, 104, 54], [118, 132, 78], [100, 120, 64], [166, 150, 98], [154, 140, 90], [178, 160, 108], [122, 100, 74], [110, 90, 68], [78, 96, 52], [138, 134, 84]];
  const ROOFS = [[92, 90, 94], [108, 96, 90], [126, 100, 86], [84, 86, 92], [138, 126, 110], [100, 92, 88], [118, 108, 100]];

  // Biggin Hill: mown grass, the perimeter track, three hangars, blast pens with Spitfires parked in them
  const PENS = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + .3; PENS.push([Math.cos(a) * 150, Math.sin(a) * 104, a]); }
  function airfield(X, D, out) {
    const ax = X - AF_X, ad = D - AF_D;
    if (Math.abs(ax) > 178 || Math.abs(ad) > 150) return false;
    const e = Math.pow(Math.abs(ax) / 162, 4) + Math.pow(Math.abs(ad) / 116, 4);
    // hangars and buildings along the north side
    for (const [hx, hw] of [[-84, 34], [-34, 34], [16, 34]]) if (ax > hx && ax < hx + hw && ad > 120 && ad < 140) { const q = (ad - 120) / 20, v = 108 + 36 * Math.sin(q * Math.PI); out[0] = v; out[1] = v + 2; out[2] = v + 4; if (ax - hx < 1 || hx + hw - ax < 1) { out[0] *= .7; out[1] *= .7; out[2] *= .7; } return true; }
    for (const [bx, bd, bw, bh] of [[64, 122, 16, 10], [86, 124, 10, 8], [-110, 124, 14, 9], [104, 112, 8, 6]]) if (ax > bx && ax < bx + bw && ad > bd && ad < bd + bh) { out[0] = 120; out[1] = 106; out[2] = 92; return true; }
    if (e > 1.08) return false;
    // blast pens: a horseshoe of earth, open to the field, a Spitfire inside
    for (const [px, pd, a] of PENS) {
      const dx = ax - px, dd = ad - pd, r = Math.hypot(dx, dd);
      if (r < 13) {
        const ca = Math.cos(-a), sa = Math.sin(-a), lx = dx * ca - dd * sa, ly = dx * sa + dd * ca; // in the pen's own frame, opening towards the field
        if (r > 9.5 && lx > -6) { const v = 112 + vnoise(X, D) * 14; out[0] = v; out[1] = v - 6; out[2] = v - 24; return true; }
        if (r < 8.5 && ((Math.abs(lx - 1) < 1 && Math.abs(ly) < 6) || (Math.abs(lx - 2) < 4.5 && Math.abs(ly) < .9) || (Math.abs(lx + 3.5) < .8 && Math.abs(ly) < 2.2))) { out[0] = 58; out[1] = 70; out[2] = 44; return true; }
        out[0] = 98; out[1] = 100; out[2] = 90; return true;
      }
    }
    // the perimeter track
    if (e > .84 && e < .95) { const v = 104 + vnoise(X * .5, D * .5) * 10; out[0] = v; out[1] = v; out[2] = v - 4; return true; }
    // the grass, mown in broad stripes, scuffed where the aircraft take off
    const stripe = Math.sin(ax * .11) > 0 ? 1.05 : .97, t = vnoise(X * .3, D * .3);
    out[0] = 108 * stripe + t * 8; out[1] = 132 * stripe + t * 8; out[2] = 72 * stripe;
    if (Math.abs(ad + ax * .3) < 14 && e < .8) { const k = .2 * (1 - Math.abs(ad + ax * .3) / 14); out[0] += 30 * k; out[1] += 14 * k; out[2] += 10 * k; }
    return true;
  }
  // the colour of one point of ground, before haze and grain
  function ground(X, D, out) {
    let r, g, b;
    const coast = coastAt(X);
    if (D < coast) { // the Channel
      const depth = Math.min(1, (coast - D) / 160);
      const big = fbm(X * .004, D * .004, 3), wave = vnoise(X * .9, D * 3.4) * .6 + vnoise(X * 2.1, D * 6) * .4;
      r = 34 + 26 * (1 - depth) + 14 * big; g = 70 + 34 * (1 - depth) + 16 * big; b = 86 + 22 * (1 - depth) + 12 * big;
      const lift = (wave - .5) * 14; r += lift; g += lift; b += lift;
      const glint = Math.pow(Math.max(0, vnoise(X * .5, D * 2.2) - .62) * 2.6, 3) * 70; r += glint; g += glint; b += glint;
      const surf = coast - D; // surf: lines of white water running onto the shingle
      if (surf < 14) { const w = Math.max(0, Math.sin(surf * 1.1 - X * .02) * .5 + .5) * (1 - surf / 14) * (vnoise(X * .3, D * .8) * .6 + .5); r += (238 - r) * w * .8; g += (242 - g) * w * .8; b += (240 - b) * w * .8; }
      out[0] = r; out[1] = g; out[2] = b; return;
    }
    const above = D - coast;
    if (above < 3) { const s = vnoise(X * 2, D * 2) * 20; out[0] = 176 + s; out[1] = 166 + s; out[2] = 140 + s; return; } // shingle
    if (above < 19) { // the white cliffs: chalk streaked with flint, darker at the foot, a lip of grass at the top
      const q = (above - 3) / 16, streak = vnoise(X * 1.6, D * .25) * .7 + vnoise(X * 5, D * .6) * .3;
      const v = 206 + 32 * q - 40 * (1 - q) * (1 - q) + (streak - .5) * 40;
      out[0] = v; out[1] = v - 4; out[2] = v - 16; if (above > 17.5) { out[0] = 88; out[1] = 112; out[2] = 60; } return;
    }
    // the two crossings of the Thames: embankment walls, tidal mud, grey-green water, a few bridges
    for (const base of [RIVER1, RIVER2]) {
      if (Math.abs(D - base) > 140) continue;
      const rc = riverAt(X, base), hw = riverW(X, base) / 2, dd = Math.abs(D - rc);
      if (dd < hw + 2.4) {
        const bo = base > RIVER1 ? 60 : 0;
        for (const bx of [-60, 70, 200, 330, 460]) { const e = Math.abs(X - bx - bo); if (e < 2.6) { const v = e > 1.8 ? 118 : 156; out[0] = v; out[1] = v - 4; out[2] = v - 10; return; } }
        if (dd > hw) { out[0] = 164; out[1] = 158; out[2] = 146; return; }
        if (dd > hw - 3.2 - 2 * vnoise(X * .1, base)) { const t = vnoise(X * .8, D * .8); out[0] = 104 + t * 16; out[1] = 92 + t * 14; out[2] = 76 + t * 10; return; } // mud at low water
        const sheen = fbm(X * .015, D * .06, 2), rip = vnoise(X * .6, D * 2.4);
        r = 62 + 22 * sheen + (rip - .5) * 9; g = 76 + 20 * sheen + (rip - .5) * 9; b = 72 + 16 * sheen + (rip - .5) * 7;
        if (hash2(Math.floor(X / 16), Math.floor(D / 6)) < .025 && fract(X / 16) < .6 && fract(D / 6) < .5) { r = 46; g = 40; b = 34; } // barges
        out[0] = r; out[1] = g; out[2] = b; return;
      }
    }
    // the docks: basins of dark water with ships, south of the second crossing
    if (D > RIVER2 + 40 && D < RIVER2 + 150) {
      const bx = Math.floor((X + 400) / 64), inX = fract((X + 400) / 64);
      if (hash2(bx, 77) < .6 && inX > .12 && inX < .72 && D > RIVER2 + 52 && D < RIVER2 + 138) {
        const ship = hash2(bx, Math.floor(D / 26)) < .55 && (inX < .26 || inX > .58) && fract(D / 26) < .78;
        if (ship) { const v = 60 + 30 * (fract(D / 26) > .3 && fract(D / 26) < .42 ? 1 : 0); out[0] = v; out[1] = v - 6; out[2] = v - 12; return; }
        out[0] = 52; out[1] = 66; out[2] = 66; return;
      }
    }
    if (Math.abs(D - AF_D) < 152 && airfield(X, D, out)) return;
    // the land: fields in rows, as the enclosures left them, hedges between, woods here and there
    const reg = hash2(Math.floor((X + 2000) / 320), Math.floor(D / 360)), ang = (reg - .5) * .6, ca = Math.cos(ang), sa = Math.sin(ang);
    let qx = X * ca - D * sa, qy = X * sa + D * ca;
    qx += (fbm(X * .012, D * .012, 2) - .5) * 16; qy += (fbm(X * .012 + 7, D * .012, 2) - .5) * 16; // hedges are never quite straight
    const RH = 26 + 8 * reg, ry = Math.floor(qy / RH), fy = qy / RH - ry;
    const shift = hash2(ry, 11) * 60, colW = 30 + 34 * hash2(ry, 12), cxi = Math.floor((qx + shift) / colW), fxc = (qx + shift) / colW - cxi;
    let id = hash2(cxi, ry), ey = Math.min(fy, 1 - fy) * RH, ex = Math.min(fxc, 1 - fxc) * colW;
    if (id < .3) { const half = fy < .5 ? 0 : 1; id = hash2(cxi * 3 + half, ry * 7 + 1); ey = Math.min(ey, Math.abs(fy - .5) * RH); }
    const pick = id < .5 ? 0 : id < .66 ? 1 : id < .82 ? 2 : 3; // grass, young crops, stubble, plough
    const FC = [[96, 118, 64], [112, 130, 72], [158, 146, 100], [120, 104, 80]][pick], vary = (hash2(cxi * 9, ry * 4) - .5) * .16;
    r = FC[0] * (1 + vary); g = FC[1] * (1 + vary * .8); b = FC[2] * (1 + vary * .6);
    const tex = vnoise(X * .5, D * .5) * .6 + vnoise(X * 1.4, D * 1.4) * .4, shade0 = (tex - .5) * .1 + (fbm(X * .03, D * .03, 2) - .5) * .1;
    r *= 1 + shade0; g *= 1 + shade0; b *= 1 + shade0;
    if (pick >= 2) { const s2 = Math.sin(qy * 2.6) * .035; r *= 1 + s2; g *= 1 + s2; b *= 1 + s2; } // the lines left by the plough or the reaper
    const edge = Math.min(ex, ey);
    if (edge < 1.7) { const tr = vnoise(X * .7, D * .7), k = (1 - edge / 1.7) * (tr > .3 ? .55 + .35 * tr : .2); r += (54 - r) * k; g += (70 - g) * k; b += (42 - b) * k; }
    if (edge < 3.2 && vnoise(X * .35, D * .35) > .78) { const k = (1 - edge / 3.2) * .7; r += (48 - r) * k; g += (64 - g) * k; b += (38 - b) * k; } // hedgerow oaks
    const w = fbm(X * .012 + 40, D * .012, 4);
    if (w > .64) { const k = sstep(.64, .68, w), cl = vnoise(X * 1.1, D * 1.1) * .7 + vnoise(X * 2.6, D * 2.6) * .3; r += (46 + cl * 26 - r) * k; g += (62 + cl * 28 - g) * k; b += (38 + cl * 16 - b) * k; }
    // towns and the city: blocks of roofs between streets, the tone shifting district by district
    const u = urban(X, D), thr = .3 + .2 * vnoise(X * .05, D * .05);
    if (u > thr) {
      const k = sstep(thr, thr + .14, u);
      const dist = hash2(Math.floor((X + 1000) / 230), Math.floor(D / 260)), a2 = (dist - .5) * .7, c2 = Math.cos(a2), s2 = Math.sin(a2), sc = .8 + .5 * dist;
      const ux = (X * c2 - D * s2) / sc + dist * 97, uy = (X * s2 + D * c2) / sc + dist * 53;
      const bx = ux / 16, by = uy / 13, fbx = bx - Math.floor(bx), fby = by - Math.floor(by), blk = hash2(Math.floor(bx), Math.floor(by));
      const tone = fbm(X * .01, D * .01, 3), ind = fbm(X * .006 + 20, D * .006, 2) > .6;
      let ur, ug, ub;
      const artery = (bx / 5 - Math.floor(bx / 5)) < .03 || (by / 4 - Math.floor(by / 4)) < .04;
      if (artery) { ur = 150; ug = 146; ub = 138; }
      else if (fbx < .09 || fby < .12) { ur = 124; ug = 120; ub = 114; }
      else {
        const hs = hash2(Math.floor(ux / 2.8), Math.floor(by * 2)), t2 = vnoise(ux * .6, uy * .6);
        // warm brick and red tile in some districts, grey slate in others, sooty in the industrial parts
        const warm = [128, 102, 86], slate = [96, 94, 98], soot = [84, 80, 78];
        const base = ind ? soot : (tone > .5 ? warm : slate), alt = tone > .5 ? slate : warm;
        const c3 = hs < .7 ? base : alt;
        ur = c3[0] * (.88 + t2 * .24); ug = c3[1] * (.88 + t2 * .24); ub = c3[2] * (.88 + t2 * .24);
        if (blk < .14) { const t4 = vnoise(Math.floor(bx * 2), Math.floor(by * 2)); ur = 118 + 30 * t4; ug = 114 + 28 * t4; ub = 108 + 24 * t4; } // a big flat roof
        else if (fby > .46 && fby < .6) { const t5 = vnoise(X * 1.5, D * 1.5); ur = ur * .9 + t5 * 12; ug = ug * .92 + t5 * 18; ub = ub * .9; } // back yards
      }
      // parks and commons
      const pk = fbm(X * .008 + 3, D * .008, 3);
      if (pk > .7 && D > CITY0) { const q = sstep(.7, .73, pk), t6 = vnoise(X * 1.2, D * 1.2); const tree = t6 > .7 ? 1 : 0; ur += ((tree ? 58 : 92) - ur) * q; ug += ((tree ? 76 : 112) - ug) * q; ub += ((tree ? 44 : 64) - ub) * q; }
      const plot = u < .65 ? (hash2(Math.floor(ux / 6), Math.floor(uy / 7)) < (u - thr) * 2.4 ? 1 : 0) : 1;
      const m = k * (plot || (fbx < .09 || fby < .12 ? .7 : .1));
      r += (ur - r) * m; g += (ug - g) * m; b += (ub - b) * m;
      if (D > CITY0 + 200) { const s3 = fbm(X * .02 + 9, D * .02, 2); if (s3 > .74) { const q = sstep(.74, .8, s3) * .45; r *= 1 - q * .6; g *= 1 - q * .62; b *= 1 - q * .64; } } // the burned-out blocks
    }
    // roads and the railway across the country
    if (u < .7) {
      for (const R of roads) { const dx = Math.abs(X - R(D)); if (dx < 1.3) { const k = (1 - dx / 1.3) * .8; r += (172 - r) * k; g += (164 - g) * k; b += (146 - b) * k; } }
      const dr = Math.abs(X - railAt(D)); if (dr < 1.4 && D > COAST + 200) { const k = (1 - dr / 1.4) * .7; r += (78 - r) * k; g += (72 - g) * k; b += (64 - b) * k; }
    }
    out[0] = r; out[1] = g; out[2] = b;
  }

  /* ---------- painting a strip, a few rows at a time ---------- */
  // strip i covers D from i*H to (i+1)*H; its canvas is gw units wide, X from -off to gw-off
  function start(i, gw, kp, route) {
    route = route || { d0: 0, dir: 1 };
    const w = Math.ceil(gw * kp), h = Math.ceil(H * kp);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d'), img = cx.createImageData(w, h);
    return { i, gw, kp, w, h, cv, cx, img, row: 0, done: false, fires: [], route };
  }
  // a square of ground centred on (cx, cd), size units across, north up: for circling over one place
  function area(cx, cd, size, kp) {
    const w = Math.ceil(size * kp), cv = document.createElement('canvas'); cv.width = w; cv.height = w;
    const c2 = cv.getContext('2d');
    return { i: 0, gw: 360, kp, w, h: w, cv, cx: c2, img: c2.createImageData(w, w), row: 0, done: false, fires: [], route: { d0: 0, dir: 1 }, area: { x0: cx - size / 2, d1: cd + size / 2 }, size };
  }
  const tmp = [0, 0, 0];
  function step(job, rows) {
    const { i, gw, kp, w, h, img } = job, off = (gw - 360) / 2, px = img.data;
    const end = Math.min(h, job.row + rows);
    for (let y = job.row; y < end; y++) {
      const D = job.area ? job.area.d1 - (y + .5) / kp : job.route.d0 + job.route.dir * ((i + 1) * H - (y + .5) / kp);
      for (let x = 0; x < w; x++) {
        const X = job.area ? job.area.x0 + (x + .5) / kp : (x + .5) / kp - off;
        ground(X, D, tmp);
        let r = tmp[0], g = tmp[1], b = tmp[2];
        // the shadows of high cloud, the haze of distance, the grain of the film
        const cs = fbm(X * .005 + 50, D * .005, 3); const sh = 1 - .12 * sstep(.58, .74, cs); r *= sh; g *= sh; b *= sh;
        const lt = 1 + (fbm(X * .002 + 11, D * .002, 2) - .5) * .16; r *= lt; g *= lt; b *= lt;
        const L = (r + g + b) / 3; r += (L - r) * .18; g += (L - g) * .18; b += (L - b) * .18;
        r += (168 - r) * .14; g += (178 - g) * .14; b += (184 - b) * .14;
        if (job.route.night) { const L2 = (r + g + b) / 3; r = L2 * .16 + r * .06 + 3; g = L2 * .18 + g * .06 + 6; b = L2 * .26 + b * .08 + 14; } // night: the moon, and the blackout
        const n = (hash2(x * 3 + i * 911, y * 7) - .5) * 9; r += n; g += n; b += n;
        const p = (y * w + x) * 4; px[p] = r; px[p + 1] = g; px[p + 2] = b; px[p + 3] = 255;
      }
    }
    job.row = end;
    if (end >= h) {
      job.cx.putImageData(img, 0, 0); job.done = true; job.img = null;
      // fires burning in the bombed parts of London
      const R = mulberry32(i * 31 + 7);
      const night = job.route.night;
      for (let n = 0; n < (job.area ? 0 : night ? 90 : 40); n++) {
        const X = R() * 400 - 20, Dy = R() * H, D = job.route.d0 + job.route.dir * (i * H + Dy);
        if (D > CITY0 + 300 && urban(X, D) > .7 && !isWater(X, D) && fbm(X * .02 + 9, D * .02, 2) > (night ? .6 : .66)) job.fires.push([X + off, H - Dy]);
      }
    }
    return job.done;
  }
  return { area, start, step, isWater, urban, H, CITY0, AF_X, AF_D };
})();

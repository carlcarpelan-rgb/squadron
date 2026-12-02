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


  /* ===================== the other lands ===================== */
  // a shared hill-shade: light from the top left, so slopes facing it are bright and slopes away are dark
  function shadeHill(e, X, D, f, gain) { const dx = f(X + 1.5, D) - f(X - 1.5, D), dd = f(X, D + 1.5) - f(X, D - 1.5); return clamp01(1 + (-dx + dd) * (gain || 6)); }
  const clamp01 = v => v < 0 ? 0 : v > 1.6 ? 1.6 : v;
  const mix3 = (o, c, k) => { o[0] += (c[0] - o[0]) * k; o[1] += (c[1] - o[1]) * k; o[2] += (c[2] - o[2]) * k; };

  /* ---------- Norway: the open sea and skerries, then a fjord winding between mountains, snow on the tops ---------- */
  const N_COAST = 1.4 * H;
  const fjordX = D => 180 + 95 * Math.sin(D * .0021 + .6) + 32 * Math.sin(D * .0063 + 2);
  const fjordW = D => 78 + 34 * Math.sin(D * .0037 + 1) + Math.max(0, N_COAST + 420 - D) * .7;
  const nCoast = X => N_COAST + 70 * (fbm(X * .012, 7, 3) - .5) + 18 * (vnoise(X * .06, 3) - .5); // a ragged coastline, not a ruler
  const nIsle = (X, D) => fbm(X * .02, D * .02, 3) + (vnoise(X * .09, D * .09) - .5) * .08;
  const NAF_X = 258, NAF_D = N_COAST + 720, NAF_ANG = .62; // the airfield: its centre, and the angle of the cross runway
  const nAfMask = (X, D) => 1 - sstep(140, 230, Math.hypot((X - NAF_X) * 1.45, (D - NAF_D) * .62) + (fbm(X * .03, D * .03, 2) - .5) * 60);
  function nHeight(X, D) { // 0 at the water's edge, rising into ridged mountains; low and rocky out at the coast
    if (D < nCoast(X)) return Math.max(0, nIsle(X, D) - .64) * 1.1;  // skerries: low humps of rock with a little green
    return nHeight0(X, D) * (1 - .92 * nAfMask(X, D));
  }
  function nRunway(X, D) { // distance outside the nearest runway (negative inside), and which way it runs
    const dx = X - NAF_X, dd = D - NAF_D;
    const a = Math.max(Math.abs(dx) - 9, Math.abs(dd) - 170);                                   // the main runway, along the coast
    const c = Math.cos(NAF_ANG), s2 = Math.sin(NAF_ANG), u = dx * c + dd * s2, v = -dx * s2 + dd * c;
    const b = Math.max(Math.abs(v) - 8, Math.abs(u) - 120);                                   // the cross runway
    return Math.min(a, b);
  }
  function nAirfield(X, D, out) { // mown grass, concrete runways with their joints, a perimeter track
    const m = nAfMask(X, D); if (m < .98) return false;
    const st = Math.floor((X - NAF_X + 400) / 18) % 2, t = vnoise(X * .3, D * .3);
    out[0] = 92 + st * 8 + t * 10; out[1] = 112 + st * 8 + t * 10; out[2] = 66 + st * 4 + t * 6;
    const rw = nRunway(X, D);
    if (rw < 0) { const j = (fract((D - NAF_D) / 14) < .06 || fract((X - NAF_X) / 9) < .05) ? -14 : 0, sc = vnoise(X * .8, D * .8) * 10; out[0] = 150 + sc + j; out[1] = 148 + sc + j; out[2] = 140 + sc + j; if (rw > -1.2) { out[0] -= 30; out[1] -= 30; out[2] -= 30; } }
    else if (rw < 2.5) { out[0] *= .8; out[1] *= .8; out[2] *= .8; }
    return true;
  }
  function nHeight0(X, D) {
    const inland = sstep(N_COAST - 80, N_COAST + 520, D), away = Math.max(0, Math.abs(X - fjordX(D)) - fjordW(D) / 2);
    const ridge = 1 - Math.abs(2 * fbm(X * .009 + 3, D * .009, 4) - 1), crag = fbm(X * .03, D * .03, 3);
    return (away / 230 * (.45 + .75 * ridge) + crag * .16 * Math.min(1, away / 25)) * (.22 + .78 * inland);
  }
  const nWater = (X, D) => D < nCoast(X) ? nIsle(X, D) < .66 : Math.abs(X - fjordX(D)) < fjordW(D) / 2 + 30 * (fbm(X * .02, D * .02, 3) - .5) + 8 * (vnoise(X * .1, D * .1) - .5);
  function norway(X, D, out) {
    if (!(D < nCoast(X)) && nAirfield(X, D, out)) return;
    if (nWater(X, D)) { // dark, cold water; lighter in the shallows, a sheen down the middle
      const sea = D < nCoast(X), nearShore = sea ? Math.max(0, (nIsle(X, D) - .56) * 9) : 1 - Math.min(1, Math.abs(Math.abs(X - fjordX(D)) - fjordW(D) / 2) / 26), rip = vnoise(X * .7, D * 2.2), sh = fbm(X * .01, D * .03, 2);
      out[0] = 26 + 14 * sh + nearShore * 18 + (rip - .5) * 8; out[1] = 48 + 16 * sh + nearShore * 22 + (rip - .5) * 8; out[2] = 60 + 16 * sh + nearShore * 18 + (rip - .5) * 6;
      if (!sea && nearShore > .85) { out[0] += 30; out[1] += 30; out[2] += 26; } // the rim of ice and foam along the shore
      return;
    }
    const e = nHeight(X, D), lit = .35 + .65 * shadeHill(e, X, D, nHeight, 30);
    let c;
    const v = (fbm(X * .05, D * .05, 2) - .5) * .12, ev = e + v;
    if (e < .04) c = [118, 112, 100];                                          // rock and shingle at the waterline
    else if (ev < .36) { const t = vnoise(X * 1.1, D * 1.1); c = [40 + t * 22, 56 + t * 24, 42 + t * 12]; } // spruce forest
    else if (ev < .55) { const t = vnoise(X * .6, D * .6); c = [100 + t * 22, 94 + t * 16, 74 + t * 10]; }   // the bare fell, birch and heather
    else if (ev < .78) { const t = vnoise(X * 2, D * 2); c = [116 + t * 26, 114 + t * 24, 112 + t * 22]; }  // grey rock
    else c = [222, 228, 236];                                                    // snow
    const sn = ev > .72 ? sstep(.72, .84, ev) : 0; if (sn > 0) { c = [c[0] + (222 - c[0]) * sn, c[1] + (228 - c[1]) * sn, c[2] + (236 - c[2]) * sn]; }
    out[0] = c[0] * lit; out[1] = c[1] * lit; out[2] = c[2] * lit * (lit < 1 ? 1.05 : 1); // shadowed snow goes blue
    // small farms and fishing villages along the shore: red and ochre wooden houses
    if (e < .3 && e > .03) { const hx = Math.floor(X / 4.5), hd = Math.floor(D / 3.5), hh = hash2(hx, hd); if (hh < .035 && vnoise(X * .02, D * .02) > .5) { const col = hh < .018 ? [150, 52, 40] : [196, 160, 80]; out[0] = col[0] * lit; out[1] = col[1] * lit; out[2] = col[2] * lit; } }
    if (e > .03 && e < .3 && vnoise(X * .015 + 4, D * .015) > .7) { const t = vnoise(X * .4, D * .4); mix3(out, [100 + t * 20, 118 + t * 16, 70], .3); } // a clearing, a meadow
  }

  /* ---------- North Africa: the sea and the coast road, then sand, dunes, rocky escarpments, dry wadis ---------- */
  const A_COAST = 1.25 * H;
  const aCoast = X => A_COAST + 30 * Math.sin(X * .012) + 14 * (fbm(X * .02, 1, 2) - .5) - (Math.abs(X - 120) < 60 ? 70 * Math.cos((X - 120) / 60 * Math.PI / 2) : 0); // a harbour bay
  const roadA = D => 210 + 60 * Math.sin(D * .0015 + 1);
  function aHeight(X, D) { return Math.max(0, fbm(X * .004 + 9, D * .004, 4) - .55) * 3; }
  function desert(X, D, out) {
    const cst = aCoast(X);
    if (D < cst) { const depth = Math.min(1, (cst - D) / 120), rip = vnoise(X * .6, D * 2.4); out[0] = 40 + 60 * (1 - depth) + (rip - .5) * 10; out[1] = 96 + 60 * (1 - depth) + (rip - .5) * 10; out[2] = 128 + 40 * (1 - depth) + (rip - .5) * 8; if (cst - D < 4) { out[0] = out[1] = out[2] = 236; } return; }
    // sand, warm and pale, rippled into dunes whose crests catch the light
    const t = fbm(X * .01, D * .01, 3), rip = Math.sin((X * .6 + D * .25) * .5 + fbm(X * .02, D * .02, 2) * 8);
    out[0] = 206 + t * 22 + rip * 6; out[1] = 178 + t * 20 + rip * 5; out[2] = 128 + t * 16 + rip * 3;
    const dune = fbm(X * .008 + 2, D * .016, 3), dl = Math.sin(dune * 20); if (dl > .85) { const k = (dl - .85) * 4; out[0] -= 30 * k; out[1] -= 30 * k; out[2] -= 26 * k; }
    // the stony desert and the escarpments, hill-shaded
    const e = aHeight(X, D); if (e > 0) { const lit = shadeHill(e, X, D, aHeight), g = vnoise(X * 1.2, D * 1.2); const k = Math.min(1, e * 3); mix3(out, [150 + g * 30, 118 + g * 22, 82 + g * 14], k); out[0] *= lit; out[1] *= lit; out[2] *= lit; }
    // a dry wadi winding across
    const w = Math.abs(fbm(X * .006 + 30, D * .006, 3) - .5); if (w < .02) mix3(out, [176, 150, 108], (1 - w / .02) * .7);
    // the coast road and the tracks of a whole army
    const dr = Math.abs(X - roadA(D)); if (D > cst + 20) { if (dr < 4.6) { const j = vnoise(X * .9, D * .9); mix3(out, [92 + j * 14, 88 + j * 12, 80 + j * 10], dr < 3.8 ? .92 : .5); if (dr > 3.6) mix3(out, [196, 170, 124], .4); } else if (dr < 9) mix3(out, [214, 190, 142], (1 - (dr - 4.6) / 4.4) * .45); } // the tarmac road, dust blown along its edges
    for (const a of [.35, -.5, .9]) { const tr = Math.abs(((X * Math.cos(a) + D * Math.sin(a)) * .05 + fbm(X * .01, D * .01, 2) * 3) % 1 - .5); if (tr < .012) mix3(out, [180, 154, 110], .5); }
    // the town at the harbour: white walls, flat roofs
    if (Math.abs(X - 120) < 70 && D > cst && D < cst + 90) { const bx = Math.floor(X / 6), bd = Math.floor(D / 6), hh = hash2(bx, bd); if (hh < .55) { const v = 206 + hh * 60; out[0] = v; out[1] = v - 4; out[2] = v - 14; if ((X % 6) < 1 || (D % 6) < 1) { out[0] *= .7; out[1] *= .7; out[2] *= .7; } } }
    // scorched ground where the battle went through
    if (fbm(X * .03 + 7, D * .03, 2) > .76) { out[0] *= .72; out[1] *= .7; out[2] *= .68; }
  }

  /* ---------- Normandy: the sea and the beaches, then the bocage: small fields walled with thick hedges, stone villages ---------- */
  const F_COAST = 1.35 * H;
  const fCoast = X => F_COAST + 14 * Math.sin(X * .01) + 6 * Math.sin(X * .04);
  const roadN = D => 172 + 58 * Math.sin(D * .0019 + .4) + 18 * Math.sin(D * .0061 + 1);
  function normandy(X, D, out) {
    const cst = fCoast(X);
    if (D < cst - 34) { const depth = Math.min(1, (cst - 34 - D) / 120), rip = vnoise(X * .7, D * 2.2); out[0] = 46 + 30 * (1 - depth) + (rip - .5) * 10; out[1] = 78 + 30 * (1 - depth) + (rip - .5) * 10; out[2] = 88 + 24 * (1 - depth) + (rip - .5) * 8; const surf = cst - 34 - D; if (surf < 8) { const k = (1 - surf / 8) * (Math.sin(surf * 1.6 - X * .05) * .5 + .5); mix3(out, [230, 234, 232], k * .8); } return; }
    if (D < cst) { const wet = (cst - D) / 34, t = vnoise(X * .8, D * 2); out[0] = 196 - wet * 50 + t * 10; out[1] = 182 - wet * 48 + t * 10; out[2] = 146 - wet * 40 + t * 8; if (Math.sin(D * 1.4 + X * .02) > .92) { out[0] *= .9; out[1] *= .9; out[2] *= .9; }
      // the obstacles on the beach: rows of steel hedgehogs, stakes with mines on them
      const row = (cst - D) / 9, fr = fract(row), cx2 = fract(X / 11 + Math.floor(row) * .5); if (row > .6 && row < 3.4 && Math.abs(fr - .5) < .14 && Math.abs(cx2 - .5) < .14) { const a = Math.abs(fr - .5) < .05 || Math.abs(cx2 - .5) < .05; if (a) { out[0] = 54; out[1] = 50; out[2] = 46; } }
      return; } // the beach, wet below the tide line
    if (D < cst + 16) { const t = vnoise(X * .5, D * .5); out[0] = 104 + t * 20; out[1] = 118 + t * 20; out[2] = 74; if (D < cst + 4) { out[0] *= .7; out[1] *= .7; out[2] *= .7; } return; } // the bluff
    // the bocage: little fields, all shapes, behind banks of hedge and trees
    const rg = hash2(Math.floor((X + 900) / 170), Math.floor(D / 190)), ra = (rg - .5) * 1.1, rc = Math.cos(ra), rs = Math.sin(ra);
    const wx = X * rc - D * rs + (fbm(X * .025, D * .025, 2) - .5) * 26, wy = X * rs + D * rc + (fbm(X * .025 + 3, D * .025, 2) - .5) * 26;
    const RH = 15 + 8 * rg, ry = Math.floor(wy / RH), fy = wy / RH - ry, cw = 13 + 18 * hash2(ry, 5), cxi = Math.floor((wx + hash2(ry, 6) * 40) / cw), fxc = (wx + hash2(ry, 6) * 40) / cw - cxi;
    const id = hash2(cxi, ry), FC = [[104, 128, 66], [116, 136, 72], [96, 118, 60], [150, 140, 92], [124, 132, 70], [88, 110, 58]][(id * 6) | 0];
    const tt = vnoise(X * .5, D * .5) * .6 + vnoise(X * 1.4, D * 1.4) * .4;
    out[0] = FC[0] * (.92 + tt * .16); out[1] = FC[1] * (.92 + tt * .16); out[2] = FC[2] * (.92 + tt * .16);
    if (id > .82) { const o = vnoise(X * 1.6, D * 1.6); if (o > .55) mix3(out, [62, 84, 44], .7); } // an orchard
    const edge = Math.min(Math.min(fy, 1 - fy) * RH, Math.min(fxc, 1 - fxc) * cw);
    if (edge < 2.6) { const tr = vnoise(X * .8, D * .8), k = (1 - edge / 2.6) * (.6 + .35 * tr); mix3(out, [44 + tr * 14, 60 + tr * 16, 36], k); } // hedges thick with trees
    // stone villages and the town, grey roofs and pale walls
    const vil = fbm(X * .006 + 70, D * .006, 3) + (D > 8 * H ? .25 : 0);
    if (vil > .66) { const bx = Math.floor(X / 5), bd = Math.floor(D / 5), hh = hash2(bx, bd); if (hh < (vil - .6) * 2.2) { const v = 118 + hh * 70; out[0] = v; out[1] = v - 2; out[2] = v - 4; if (fract(X / 5) < .18 || fract(D / 5) < .18) { out[0] *= .75; out[1] *= .75; out[2] *= .75; } } }
    // the main road, and the lanes, white with chalk dust
    { const dr = Math.abs(X - roadN(D)); if (dr < 4.4) { const j = vnoise(X, D); mix3(out, [168 + j * 16, 162 + j * 14, 146 + j * 12], dr < 3.6 ? .95 : .5); } else if (dr < 6.5) mix3(out, [52, 70, 40], .55); } // its hedges close along it
    for (const [a, o] of [[.05, 140], [-.08, 260]]) { const dr = Math.abs(X - (o + D * a % 400) - 30 * Math.sin(D * .004 + o)); if (dr < 1.8) mix3(out, [176, 170, 152], (1 - dr / 1.8) * .85); }
    // shell holes, thicker near the coast and in the town
    const sh = hash2(Math.floor(X / 9), Math.floor(D / 9)); if (sh < (D < cst + 300 || D > 8 * H ? .1 : .025)) { const dx = fract(X / 9) - .5, dd = fract(D / 9) - .5, r = Math.hypot(dx, dd); if (r < .22) { out[0] = 82 - r * 60; out[1] = 72 - r * 60; out[2] = 58 - r * 50; } }
  }
  const iceAt = (X, D) => fbm(X * .011 + 31, D * .011, 4) + (vnoise(X * .07, D * .07) - .5) * .06 - .26 * (1 - sstep(70, 150, Math.abs(X - 180))) + sstep(0, 12 * H, D) * .06;
  function arctic(X, D, out) {
    const f = iceAt(X, D), sw = Math.sin((X * .25 + D * .9) * .32 + fbm(X * .02, D * .02, 2) * 6), rip = vnoise(X * .8, D * 2.4);
    out[0] = 30 + sw * 3 + (rip - .5) * 6; out[1] = 46 + sw * 3 + (rip - .5) * 6; out[2] = 60 + sw * 4 + (rip - .5) * 5;
    if (f > .56) { // brash ice, then the floes: white, a little blue in the hollows, ridged where they have been pressed together
      const k = sstep(.56, .62, f), t = fbm(X * .05, D * .05, 3) * .7 + vnoise(X * .4, D * .4) * .3, crack = Math.abs(fbm(X * .02 + 5, D * .02, 3) - .5);
      const ice = [192 + t * 36, 203 + t * 30, 212 + t * 26];
      if (crack < .012 && f > .64) { ice[0] = 60; ice[1] = 80; ice[2] = 96; }                    // a crack of open water across the floe
      else if (crack < .03) { ice[0] -= 22; ice[1] -= 18; ice[2] -= 10; }                       // pressed up into a ridge beside it
      if (f < .62) { ice[0] *= .82; ice[1] *= .86; ice[2] *= .92; } // the soft grey edge of broken ice
      mix3(out, ice, k);
    } else if (f > .52) { const k = (f - .52) / .04; if (vnoise(X * .35, D * .35) > 1 - k * .35) mix3(out, [150, 166, 178], .45); } // loose pieces drifting off the edge
  }
  const WORLDS = { norway, desert, normandy, arctic };
  const WATER = { arctic: (X, D) => iceAt(X, D) < .58, norway: (X, D) => !(D >= nCoast(X) && nAfMask(X, D) > .98) && nWater(X, D), desert: (X, D) => D < aCoast(X), normandy: (X, D) => D < fCoast(X) - 34 };
  const worldOf = r => (r && r.world) || 'england';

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
  function area(cx, cd, size, kp, world) {
    const w = Math.ceil(size * kp), cv = document.createElement('canvas'); cv.width = w; cv.height = w;
    const c2 = cv.getContext('2d');
    return { i: 0, gw: 360, kp, w, h: w, cv, cx: c2, img: c2.createImageData(w, w), row: 0, done: false, fires: [], route: { d0: 0, dir: 1, world }, area: { x0: cx - size / 2, d1: cd + size / 2 }, size };
  }
  const tmp = [0, 0, 0];
  function step(job, rows) {
    const { i, gw, kp, w, h, img } = job, off = (gw - 360) / 2, px = img.data;
    const end = Math.min(h, job.row + rows);
    for (let y = job.row; y < end; y++) {
      const D = job.area ? job.area.d1 - (y + .5) / kp : job.route.d0 + job.route.dir * ((i + 1) * H - (y + .5) / kp);
      for (let x = 0; x < w; x++) {
        const X = job.area ? job.area.x0 + (x + .5) / kp : (x + .5) / kp - off;
        const wf = WORLDS[job.route.world]; if (wf) wf(X, D, tmp); else ground(X, D, tmp);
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
        if (!job.route.world && D > CITY0 + 300 && urban(X, D) > .7 && !isWater(X, D) && fbm(X * .02 + 9, D * .02, 2) > (night ? .6 : .66)) job.fires.push([X + off, H - Dy]);
      }
    }
    return job.done;
  }
  const isWaterW = (X, D, world) => world && WATER[world] ? WATER[world](X, D) : isWater(X, D);
  const urbanW = (X, D, world) => world && world !== 'england' ? 0 : urban(X, D);
  const roadX = (world, D) => world === 'desert' ? roadA(D) : world === 'normandy' ? roadN(D) : 180;
  return { roadX, A_COAST, F_COAST, aCoast, fCoast, fjordX, fjordW, N_COAST, NAF_X, NAF_D, NAF_ANG, nRunway, area, start, step, isWater: isWaterW, urban: urbanW, H, CITY0, AF_X, AF_D };
})();

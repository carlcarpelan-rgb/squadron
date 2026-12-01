/* ===================== Squadron: the ground =====================
   South-east England, September 1940, seen from a few thousand feet.
   Drawn in game units (the play area is 360 wide); the canvas is scaled first.
   The view is top-down with a slant: every building shows its front (south) wall under its roof, and tall
   things rise up the screen. The sun comes from the top left, so shadows fall down and to the right.
   Each strip of ground is 640 units tall. Painting goes from the top of a strip to the bottom, so things
   in front overlap the roofs of things behind. */

const OB = .55;                       // how much of a building's height shows as its front wall
const SUNX = .42, SUNY = .55;         // shadow offset per unit of height
const GREEN = { dark: '#2b4220', mid: '#3a5729', light: '#567a38' };

function paintGround(c, Wpx, Hpx, kind, seed, k) {
  const W = Wpx / k, H = Hpx / k;
  c.save(); c.scale(k, k);
  const R = mulberry32(seed);
  const g = { c, W, H, k, R, r: (a, b) => a + R() * (b - a), pick: a => a[(R() * a.length) | 0], fires: [] };
  (GROUND[kind] || GROUND.fields)(g);
  c.restore();
  return g.fires;
}

/* ---------- basic shapes ---------- */
function poly(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); }
function path(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); }
function boxShadow(c, x, y, w, d, h, a) {
  const dx = SUNX * h, dy = SUNY * h;
  c.fillStyle = 'rgba(14,18,12,' + (a || .32) + ')';
  poly(c, [x + w, y, x + w + dx, y + dy, x + w + dx, y + d + dy, x + dx, y + d + dy, x, y + d, x + w, y + d]); c.fill();
}
function grain(c, g, x, y, w, h, n, a, size) {
  for (let i = 0; i < n; i++) { c.fillStyle = g.R() < .5 ? 'rgba(255,255,230,' + a + ')' : 'rgba(0,0,0,' + a + ')'; const s = (size || 1) * g.r(.4, 1.6); c.fillRect(x + g.R() * w, y + g.R() * h, s, s * g.r(.5, 1)); }
}

/* ---------- roofs ---------- */
function roofGable(c, x, y, w, d, base, ridgeAlongW) {
  const L = shade(base, .14), D = shade(base, -.26);
  if (ridgeAlongW) { c.fillStyle = L; c.fillRect(x, y, w, d / 2); c.fillStyle = D; c.fillRect(x, y + d / 2, w, d / 2); }
  else { c.fillStyle = L; c.fillRect(x, y, w / 2, d); c.fillStyle = D; c.fillRect(x + w / 2, y, w / 2, d); }
  c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = .16; c.beginPath(); // courses of slate or tile
  if (ridgeAlongW) for (let t = y + .55; t < y + d; t += .55) { c.moveTo(x, t); c.lineTo(x + w, t); }
  else for (let t = x + .55; t < x + w; t += .55) { c.moveTo(t, y); c.lineTo(t, y + d); }
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = .22; c.beginPath();
  if (ridgeAlongW) { c.moveTo(x, y + d / 2); c.lineTo(x + w, y + d / 2); } else { c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + d); }
  c.stroke();
}
function roofHip(c, x, y, w, d, base) {
  const m = Math.min(w, d) / 2, x1 = x + w, y1 = y + d;
  const [ax, ay, bx, by] = w >= d ? [x + m, y + m, x1 - m, y + m] : [x + m, y + m, x + m, y1 - m];
  c.fillStyle = shade(base, .18); poly(c, [x, y, x1, y, bx, by, ax, ay]); c.fill();
  c.fillStyle = shade(base, .04); poly(c, [x, y, ax, ay, bx, by, x, y1]); c.fill();
  c.fillStyle = shade(base, -.2); poly(c, [x1, y, bx, by, ax, ay, x1, y1]); c.fill();
  c.fillStyle = shade(base, -.3); poly(c, [x, y1, x1, y1, bx, by, ax, ay]); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = .2; path(c, [x, y, ax, ay, bx, by, x1, y]); c.stroke();
}
function roofFlat(c, g, x, y, w, d, base) {
  c.fillStyle = base; c.fillRect(x, y, w, d);
  grain(c, g, x, y, w, d, w * d / 6, .05, .8);
  c.strokeStyle = shade(base, .25); c.lineWidth = .5; c.strokeRect(x + .25, y + .25, w - .5, d - .5); // parapet
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = .2; c.strokeRect(x + .55, y + .55, w - 1.1, d - 1.1);
}
function chimney(c, x, y, w) {
  w = w || 1.4;
  c.fillStyle = 'rgba(14,18,12,.3)'; c.fillRect(x + .6, y + .5, w, 1.2);
  c.fillStyle = '#6e4a3a'; c.fillRect(x, y - .4, w, 1.6);       // its front, in shade
  c.fillStyle = '#9a6e58'; c.fillRect(x, y - .9, w, .7);         // its top
  c.fillStyle = '#3a2a22'; for (let i = 0; i < Math.max(1, Math.round(w / .7)); i++) c.fillRect(x + .12 + i * .65, y - 1.15, .42, .5); // pots
}

/* ---------- a building, seen from above at a slant ----------
   x, y: back-left corner of its footprint; w across, d deep, h tall.
   o: wall, roof, type ('gable' ridge along the front, 'gableEnd' ridge front to back, 'hip', 'flat'),
      storeys, bay (window spacing), door (every n bays), chim (chimney positions along the ridge, 0..1) */
function building(c, g, x, y, w, d, h, o) {
  const E = h * OB, wall = o.wall || '#9a8468', roof = o.roof || '#5a5c62', type = o.type || 'gable';
  if (!o.noShadow) boxShadow(c, x, y, w, d, h);
  // the front wall
  const fy = y + d - E;
  const gr = c.createLinearGradient(0, fy, 0, y + d); gr.addColorStop(0, shade(wall, -.12)); gr.addColorStop(1, shade(wall, -.38));
  c.fillStyle = gr; c.fillRect(x, fy, w, E);
  const storeys = o.storeys || Math.max(1, Math.round(h / 4)), sh = E / storeys, bay = o.bay || 2.2;
  if (E > 1.6 && o.windows !== false) {
    for (let s = 0; s < storeys; s++) {
      const wy = fy + s * sh + sh * .28, wh = Math.max(.45, sh * .48);
      for (let t = x + bay * .5; t < x + w - .4; t += bay) {
        const isDoor = o.door && s === storeys - 1 && Math.round((t - x) / bay - .5) % o.door === 0;
        if (isDoor) { c.fillStyle = o.doorCol || '#2a2420'; c.fillRect(t - .35, fy + E - sh * .78, .7, sh * .78); continue; }
        c.fillStyle = '#26303a'; c.fillRect(t - .38, wy, .76, wh);
        c.fillStyle = 'rgba(220,215,200,.55)'; c.fillRect(t - .42, wy + wh, .84, .14); // the sill
        if (g.R() < .15) { c.fillStyle = 'rgba(200,220,235,.35)'; c.fillRect(t - .38, wy, .38, wh * .5); } // a glint
      }
    }
  }
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, y + d - .25, w, .25);
  // the roof, raised by the height
  const ry = y - E;
  if (type === 'flat') roofFlat(c, g, x, ry, w, d, roof);
  else if (type === 'hip') roofHip(c, x, ry, w, d, roof);
  else roofGable(c, x, ry, w, d, roof, type === 'gable');
  if (type === 'gableEnd') { // the gable wall shows as a triangle above the front
    const pitch = Math.min(w * .45, 4);
    c.fillStyle = shade(wall, -.06); poly(c, [x, fy, x + w / 2, fy - pitch, x + w, fy]); c.fill();
    c.fillStyle = 'rgba(0,0,0,.12)'; poly(c, [x + w / 2, fy - pitch, x + w, fy, x + w / 2, fy]); c.fill();
  }
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .22; c.strokeRect(x, ry, w, d + E);
  if (o.chim) for (const q of o.chim) chimney(c, x + w * q - .7, ry + (type === 'gable' ? d / 2 : d * .3));
  return ry;
}
function tree(c, x, y, s, g) {
  const R = g.R;
  c.fillStyle = 'rgba(12,20,8,.3)'; ell(c, x + s * .7, y + s * .9, s * 1.05, s * .85); c.fill();
  c.fillStyle = '#3a2c1e'; c.fillRect(x - s * .08, y, s * .16, s * .5); // a glimpse of trunk
  y -= s * .45;
  for (let i = 0; i < 6; i++) { const a = R() * TAU, d = s * .38 * R(); c.fillStyle = GREEN.dark; ell(c, x + Math.cos(a) * d, y + Math.sin(a) * d, s * .6, s * .6); c.fill(); }
  for (let i = 0; i < 5; i++) { const a = R() * TAU, d = s * .3 * R(); c.fillStyle = GREEN.mid; ell(c, x + Math.cos(a) * d - s * .12, y + Math.sin(a) * d - s * .14, s * .42, s * .42); c.fill(); }
  for (let i = 0; i < 4; i++) { c.fillStyle = GREEN.light; ell(c, x - s * .28 + R() * s * .25, y - s * .3 + R() * s * .25, s * .22, s * .22); c.fill(); }
  c.fillStyle = 'rgba(200,225,150,.28)'; ell(c, x - s * .35, y - s * .38, s * .1, s * .1); c.fill();
}
function lane(c, pts, w, col, edge) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (edge) { c.strokeStyle = edge; c.lineWidth = w + .9; path(c, pts); c.stroke(); }
  c.strokeStyle = col; c.lineWidth = w; path(c, pts); c.stroke();
}
function hedge(c, g, pts, trees) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(12,20,8,.28)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(pts[0] + .9, pts[1] + 1.2); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i] + .9, pts[i + 1] + 1.2); c.stroke();
  c.strokeStyle = GREEN.dark; c.lineWidth = 1.8; path(c, pts); c.stroke();
  c.strokeStyle = GREEN.mid; c.lineWidth = .8; c.beginPath(); c.moveTo(pts[0] - .3, pts[1] - .3); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i] - .3, pts[i + 1] - .3); c.stroke();
  if (trees) for (let i = 0; i < pts.length - 2; i += 2) {
    const len = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
    for (let t = g.r(6, 20); t < len; t += g.r(18, 46)) { const q = t / len; tree(c, lerp(pts[i], pts[i + 2], q), lerp(pts[i + 1], pts[i + 3], q), g.r(2.8, 4.4), g); }
  }
}

/* ---------- farmland: a patchwork made by cutting the land again and again ---------- */
function cutPoly(P, px, py, ang) { // split a convex polygon [[x,y]...] by a line through (px,py)
  const nx = -Math.sin(ang), ny = Math.cos(ang), A = [], B = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], da = (a[0] - px) * nx + (a[1] - py) * ny, db = (b[0] - px) * nx + (b[1] - py) * ny;
    (da >= 0 ? A : B).push(a);
    if (da * db < 0) { const t = da / (da - db), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; A.push(q); B.push(q); }
  }
  return [A, B];
}
const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
function patchwork(g, x0, y0, x1, y1, size) {
  const out = [], edges = [];
  const go = (P, depth) => {
    const A = area(P);
    if (A < size * (g.R() * .9 + .6) || depth > 9) { out.push(P); return; }
    let cx0 = 0, cy0 = 0; for (const p of P) { cx0 += p[0]; cy0 += p[1]; } cx0 /= P.length; cy0 /= P.length;
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9; for (const p of P) { mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]); mny = Math.min(mny, p[1]); mxy = Math.max(mxy, p[1]); }
    const wide = mxx - mnx > mxy - mny;
    const ang = (wide ? Math.PI / 2 : 0) + g.r(-.35, .35);
    const [a, b] = cutPoly(P, cx0 + g.r(-.15, .15) * (mxx - mnx), cy0 + g.r(-.15, .15) * (mxy - mny), ang);
    if (a.length < 3 || b.length < 3) { out.push(P); return; }
    // remember the cut as a boundary (its two ends are the shared points)
    const shared = a.filter(p => b.includes(p)); if (shared.length === 2) edges.push([shared[0][0], shared[0][1], shared[1][0], shared[1][1]]);
    go(a, depth + 1); go(b, depth + 1);
  };
  go([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0);
  return { fields: out, edges };
}
const FIELD = [
  { col: '#7d9a4e', kind: 'grass' }, { col: '#6f8c44', kind: 'grass' }, { col: '#86a052', kind: 'grass' }, { col: '#768f48', kind: 'grass' },
  { col: '#c9b46c', kind: 'stubble' }, { col: '#bda65e', kind: 'stubble' }, { col: '#d2bd78', kind: 'stubble' },
  { col: '#8a6c47', kind: 'plough' }, { col: '#7c6040', kind: 'plough' },
  { col: '#8aa65a', kind: 'crop' }, { col: '#6a8a3e', kind: 'hops' }, { col: '#79954a', kind: 'orchard' }
];
function field(g, P, f) {
  const { c } = g, flat = []; for (const p of P) flat.push(p[0], p[1]);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  c.save(); poly(c, flat); c.clip();
  c.fillStyle = f.col; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let i = 0; i < 3; i++) { const gx = g.r(x0, x1), gy = g.r(y0, y1), r0 = g.r(12, 34); const gr = c.createRadialGradient(gx, gy, 0, gx, gy, r0); gr.addColorStop(0, g.R() < .5 ? 'rgba(255,250,210,.1)' : 'rgba(0,0,0,.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(gx - r0, gy - r0, r0 * 2, r0 * 2); }
  // furrows follow the longest edge
  let ang = 0, best = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  const ca = Math.cos(ang), sa = Math.sin(ang), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, span = Math.hypot(x1 - x0, y1 - y0);
  const rows = (gap, col, wid) => { c.strokeStyle = col; c.lineWidth = wid; c.beginPath(); for (let t = -span; t < span; t += gap) { c.moveTo(mx - ca * span - sa * t, my - sa * span + ca * t); c.lineTo(mx + ca * span - sa * t, my + sa * span + ca * t); } c.stroke(); };
  if (f.kind === 'plough') { rows(1.05, 'rgba(40,24,10,.24)', .45); rows(1.05, 'rgba(255,230,190,.07)', .16); }
  if (f.kind === 'crop') rows(1.3, 'rgba(40,60,20,.15)', .45);
  if (f.kind === 'stubble') {
    rows(1.5, 'rgba(120,90,40,.14)', .28);
    if (g.R() < .75) for (let t = -span; t < span; t += 6) for (let s = -span; s < span; s += 4.5) { // stooks standing in rows
      const px = mx + ca * s - sa * t, py = my + sa * s + ca * t; if (px < x0 || px > x1 || py < y0 || py > y1) continue;
      c.fillStyle = 'rgba(60,45,20,.35)'; ell(c, px + .5, py + .6, .85, .6); c.fill(); c.fillStyle = '#e2d08e'; ell(c, px, py, .75, .75); c.fill(); c.fillStyle = '#f2e4ac'; ell(c, px - .2, py - .2, .3, .3); c.fill();
    }
  }
  if (f.kind === 'hops') { // a Kent hop garden: rows of poles strung with bines
    c.fillStyle = '#5d7a36'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let t = -span; t < span; t += 2.2) for (let s = -span; s < span; s += 2.2) { const px = mx + ca * s - sa * t, py = my + sa * s + ca * t; if (px < x0 || px > x1 || py < y0 || py > y1) continue; c.fillStyle = 'rgba(10,20,6,.35)'; ell(c, px + .4, py + .5, .8, .8); c.fill(); c.fillStyle = '#4c6c2c'; ell(c, px, py, .8, .8); c.fill(); c.fillStyle = '#7d9e4c'; ell(c, px - .2, py - .2, .35, .35); c.fill(); }
  }
  if (f.kind === 'orchard') for (let t = -span; t < span; t += 5.5) for (let s = -span; s < span; s += 5.5) { const px = mx + ca * s - sa * t, py = my + sa * s + ca * t; if (px < x0 + 2 || px > x1 - 2 || py < y0 + 2 || py > y1 - 2) continue; tree(c, px, py, 1.7, g); }
  if (f.kind === 'grass') {
    grain(c, g, x0, y0, x1 - x0, y1 - y0, (x1 - x0) * (y1 - y0) / 16, .045, .8);
    if (g.R() < .4) { const n = g.r(6, 18) | 0, hx = g.r(x0 + 8, x1 - 8), hy = g.r(y0 + 8, y1 - 8), cow = g.R() < .35;
      for (let i = 0; i < n; i++) { const px = hx + g.r(-12, 12), py = hy + g.r(-9, 9); c.fillStyle = 'rgba(0,0,0,.25)'; ell(c, px + .5, py + .5, cow ? 1.1 : .7, cow ? .6 : .45); c.fill(); c.fillStyle = cow ? (g.R() < .5 ? '#5a3c28' : '#2a2420') : '#efebdf'; ell(c, px, py, cow ? 1.1 : .7, cow ? .6 : .45); c.fill(); } }
    if (g.R() < .35) tree(c, g.r(x0 + 6, x1 - 6), g.r(y0 + 6, y1 - 6), g.r(3.6, 5), g); // a lone oak
  }
  c.restore();
}
function farmland(g, y0, y1, o) {
  o = o || {};
  const { c, W } = g;
  c.fillStyle = '#6f8a45'; c.fillRect(0, y0, W, y1 - y0);
  const pw = patchwork(g, -20, y0, W + 20, y1, o.size || 3600);
  for (const P of pw.fields) field(g, P, g.pick(FIELD));
  for (const e of pw.edges) if (g.R() < .85) hedge(c, g, e, g.R() < .8);
  hedge(c, g, [-20, y0 + .5, W + 20, y0 + .5], true); // the top edge: a hedge, so strips meet along one
  return pw;
}
function wood(g, x, y, rx, ry) {
  const pts = []; for (let i = 0; i < rx * ry / 9; i++) { const a = g.R() * TAU, d = Math.sqrt(g.R()); pts.push([x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry]); }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [px, py] of pts) tree(g.c, px, py, g.r(3.2, 5), g);
}
// a Kent farm: farmhouse, a long barn, and an oast house with its round kilns and white cowls
function farm(g, x, y) {
  const { c } = g;
  c.fillStyle = '#a3936e'; c.fillRect(x - 4, y - 4, 44, 34); grain(c, g, x - 4, y - 4, 44, 34, 60, .07);
  building(c, g, x + 22, y - 2, 16, 10, 7, { wall: '#6a5a48', roof: '#5a4c40', type: 'gable', windows: false }); // the barn
  oast(g, x + 2, y);
  building(c, g, x + 18, y + 16, 13, 8, 7, { wall: '#9a5a44', roof: '#8c4632', type: 'hip', chim: [.25, .75], bay: 2.6, door: 3 }); // the farmhouse
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) tree(c, x - 14 + i * 5, y + 4 + j * 5, 2, g);
}
function oast(g, x, y) {
  const { c } = g;
  building(c, g, x + 7, y + 2, 12, 8, 7, { wall: '#9a5a44', roof: '#8c4632', type: 'gable', windows: false });
  for (let i = 0; i < 2; i++) {
    const kx = x + 2 + i * 0, ky = y + 2 + i * 9, r = 3.6, h = 12, E = h * OB;
    c.fillStyle = 'rgba(14,18,12,.3)'; ell(c, kx + SUNX * h, ky + SUNY * h, r, r); c.fill();
    const gr = c.createLinearGradient(kx - r, 0, kx + r, 0); gr.addColorStop(0, '#a8644c'); gr.addColorStop(1, '#6a3a2c');
    c.fillStyle = gr; c.fillRect(kx - r, ky - E, r * 2, E); ell(c, kx, ky, r, r * .5); c.fill();
    c.fillStyle = '#8c4632'; poly(c, [kx - r, ky - E, kx, ky - E - 6, kx + r, ky - E]); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; poly(c, [kx, ky - E - 6, kx + r, ky - E, kx, ky - E]); c.fill();
    c.fillStyle = '#f2efe6'; poly(c, [kx - 1.2, ky - E - 5, kx, ky - E - 8.5, kx + 1.4, ky - E - 5.4]); c.fill(); c.fillStyle = '#c8c4b8'; c.fillRect(kx - .1, ky - E - 8.6, 1.6, .6); // the cowl
  }
}
function church(g, x, y, spire) {
  const { c } = g;
  c.fillStyle = '#6f8f48'; c.fillRect(x - 12, y - 10, 52, 34);
  for (let i = 0; i < 14; i++) { c.fillStyle = '#9c988c'; c.fillRect(x - 8 + g.r(0, 44), y - 6 + g.r(0, 26), .7, .5); } // gravestones
  tree(c, x - 8, y - 4, 4, g); tree(c, x + 36, y + 18, 3.6, g);
  building(c, g, x + 9, y + 2, 20, 9, 9, { wall: '#a89a7c', roof: '#5d6066', type: 'gable', storeys: 1, bay: 3 });
  building(c, g, x + 29, y + 3.5, 7, 6, 7, { wall: '#a89a7c', roof: '#5d6066', type: 'gable', windows: false });
  towerBox(c, g, x, y + 1, 9, 9, 24, { wall: '#b0a284', cap: spire ? 'spire' : 'battlement', capCol: '#5d6066' });
}
// a tower: same slant as the buildings, but with a cap on top
function towerBox(c, g, x, y, w, d, h, o) {
  o = o || {};
  const E = h * OB, wall = o.wall || '#b8a888';
  boxShadow(c, x, y, w, d, h * (o.cap === 'spire' ? 1.6 : 1), .34);
  const fy = y + d - E;
  const gr = c.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, shade(wall, -.06)); gr.addColorStop(1, shade(wall, -.34));
  c.fillStyle = gr; c.fillRect(x, fy, w, E);
  if (o.windows !== false) { c.fillStyle = 'rgba(30,26,22,.6)'; for (let yy = fy + 2.5; yy < y + d - 3; yy += 5) c.fillRect(x + w / 2 - .4, yy, .8, 2); }
  if (o.face) o.face(x, fy, w, E);
  const ty = y - E, cap = o.capCol || '#5d6066';
  if (o.cap === 'spire') { const sh = Math.max(w, d) * 1.8; c.fillStyle = shade(cap, .16); poly(c, [x, ty + d, x + w / 2, ty + d / 2 - sh, x + w / 2, ty + d]); c.fill(); c.fillStyle = shade(cap, -.25); poly(c, [x + w / 2, ty + d, x + w / 2, ty + d / 2 - sh, x + w, ty + d]); c.fill(); }
  else if (o.cap === 'pyramid') { roofHip(c, x, ty, w, d, cap); }
  else { c.fillStyle = shade(wall, .1); c.fillRect(x, ty, w, d); c.fillStyle = shade(wall, -.18); c.fillRect(x + .7, ty + .7, w - 1.4, d - 1.4); if (o.cap === 'battlement') { c.fillStyle = shade(wall, .22); for (let i = 0; i < 4; i++) c.fillRect(x + i * w / 4, ty + d - .8, w / 8, .8); for (const px of [x, x + w - 1]) for (const py of [ty, ty + d - 1]) c.fillRect(px, py - .8, 1, 1.8); } }
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .22; c.strokeRect(x, ty, w, d + E);
  return ty;
}
function village(g, x, y) {
  const { c } = g;
  const roofs = ['#8c4632', '#9a5038', '#7e4030', '#a35a40', '#5b5f66', '#6a5a4c'];
  const walls = ['#e8e0cc', '#d8ccb0', '#9a5a44', '#a46a50', '#ece6d6'];
  // the lanes, the green and its pond
  c.fillStyle = '#7fa050'; poly(c, [x - 8, y + 6, x + 26, y + 6, x + 4, y + 30]); c.fill();
  c.fillStyle = '#3d6a72'; ell(c, x + 8, y + 14, 3.6, 2.2); c.fill(); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = .25; c.stroke();
  lane(c, [-10, y + g.r(-8, 8), x - 40, y - 2, x, y + 2, x + 40, y, g.W + 10, y + g.r(-8, 8)], 3.4, '#b9a888', 'rgba(70,60,40,.5)');
  lane(c, [x + g.r(-20, 20), y - 120, x - 4, y - 40, x, y, x + 6, y + 50, x + g.r(-20, 20), y + 120], 3, '#b9a888', 'rgba(70,60,40,.5)');
  // cottages along the lanes, back to front
  const spots = [];
  for (let i = -5; i <= 5; i++) { if (Math.abs(i) < 1) continue; spots.push([x + i * 10 - 4, y - 9, 0]); spots.push([x + i * 10 - 4, y + 8, 0]); }
  for (let j = -4; j <= 4; j++) { if (Math.abs(j) < 1) continue; spots.push([x - 16, y + j * 11, 1]); spots.push([x + 8, y + j * 11, 1]); }
  spots.sort((a, b) => a[1] - b[1]);
  for (const [hx, hy] of spots) {
    if (g.R() < .25) continue;
    const w = g.r(6, 9), d = g.r(5, 6.5), wall = g.pick(walls);
    c.fillStyle = g.R() < .5 ? '#6f9046' : '#7c9a52'; c.fillRect(hx - 1, hy - 8, w + 2, 8);
    building(c, g, hx, hy, w, d, g.r(5, 7), { wall, roof: g.pick(roofs), type: g.R() < .5 ? 'hip' : 'gable', chim: [g.R() < .5 ? .2 : .8], bay: 2.4, door: 2, doorCol: g.pick(['#2a3a5a', '#3a2a20', '#2a4a2a']) });
    if (g.R() < .45) tree(c, hx + w + g.r(1, 4), hy + d + g.r(-1, 2), g.r(2.4, 3.6), g);
  }
  church(g, x - 70, y - 50, g.R() < .5);
  // the pub, on the corner
  building(c, g, x + 22, y - 24, 14, 8, 8, { wall: '#ece6d6', roof: '#6a5a4c', type: 'gable', chim: [.15, .85], bay: 2.6, door: 3 });
}

/* ---------- the sea and the coast ---------- */
function sea(g, y0, y1) {
  const { c, W } = g;
  c.fillStyle = '#2b5c6c'; c.fillRect(0, y0, W, y1 - y0);
  for (let i = 0; i < (y1 - y0) / 12; i++) { const x = g.r(-40, W), y = g.r(y0, y1); c.fillStyle = g.R() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,20,30,.07)'; ell(c, x, y, g.r(30, 80), g.r(4, 9)); c.fill(); }
  c.lineCap = 'round';
  for (let i = 0; i < (y1 - y0) * W / 220; i++) {
    const x = g.r(0, W), y = g.r(y0, y1), w = g.r(2, 6);
    c.strokeStyle = 'rgba(230,245,250,' + g.r(.08, .3) + ')'; c.lineWidth = g.r(.25, .5);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - .7, x + w, y); c.stroke();
  }
}
function ship(g, x, y, L, kind) { // kind: 'coaster', 'destroyer', 'trawler'
  const { c } = g, B = L * (kind === 'destroyer' ? .11 : .17), a = -Math.PI / 2 + g.r(-.15, .15);
  c.save(); c.translate(x, y); c.rotate(a);
  const wk = c.createLinearGradient(-L * .5, 0, -L * 3.5, 0); wk.addColorStop(0, 'rgba(235,245,248,.55)'); wk.addColorStop(1, 'rgba(235,245,248,0)');
  c.fillStyle = wk; poly(c, [-L * .45, -B * .45, -L * 3.5, -B * 2.6, -L * 3.5, B * 2.6, -L * .45, B * .45]); c.fill();
  c.strokeStyle = 'rgba(235,245,248,.35)'; c.lineWidth = .45; c.beginPath(); c.moveTo(L * .5, 0); c.lineTo(-L * 2.2, -B * 4.5); c.moveTo(L * .5, 0); c.lineTo(-L * 2.2, B * 4.5); c.stroke();
  c.fillStyle = 'rgba(240,250,252,.6)'; ell(c, L * .5, 0, 1.2, B * .4); c.fill(); // bow wave
  const hull = [L * .55, 0, L * .25, B / 2, -L * .5, B / 2, -L * .5, -B / 2, L * .25, -B / 2];
  c.fillStyle = 'rgba(0,10,20,.35)'; c.save(); c.translate(1, 1.3); poly(c, hull); c.fill(); c.restore();
  c.fillStyle = kind === 'destroyer' ? '#6a7378' : '#3a3632'; poly(c, hull); c.fill();
  c.fillStyle = kind === 'destroyer' ? '#8a9398' : '#8a7458';
  if (kind === 'destroyer') { c.fillRect(-L * .2, -B * .3, L * .32, B * .6); c.fillStyle = '#5a6266'; for (const t of [.38, -.38]) { ell(c, L * t, 0, B * .32, B * .32); c.fill(); c.fillRect(L * t, -.15, t > 0 ? 2.2 : -2.2, .3); } c.fillStyle = '#3a3e40'; c.fillRect(-L * .05, -B * .2, L * .08, B * .4); }
  else { c.fillRect(-L * .35, -B * .3, L * .45, B * .6); c.fillStyle = '#d8d0c0'; c.fillRect(-L * .32, -B * .25, L * .12, B * .5); c.fillStyle = '#2a2a2a'; ell(c, -L * .22, 0, B * .14, B * .14); c.fill(); }
  c.restore();
}
function coast(g, cy) { // fields above cy, the white cliffs facing us, a shingle beach, the Channel
  const { c, W, H } = g;
  sea(g, cy, H);
  ship(g, W * .3, cy + 180, 34, 'destroyer'); ship(g, W * .72, cy + 120, 20, 'coaster'); ship(g, W * .78, cy + 190, 20, 'coaster');
  farmland(g, 0, cy + 2, { size: 3200 });
  // the cliff: its top edge wanders, its face drops towards us, white chalk streaked grey
  const top = []; for (let x = -6; x <= W + 6; x += 4) top.push([x, cy + Math.sin(x * .03) * 5 + Math.sin(x * .11) * 2 + g.r(-.8, .8)]);
  const face = 22;
  c.fillStyle = '#e9e5d8'; c.beginPath(); c.moveTo(top[0][0], top[0][1]); for (const [x, y] of top) c.lineTo(x, y); for (let i = top.length - 1; i >= 0; i--) c.lineTo(top[i][0], top[i][1] + face + Math.sin(i * .9) * 1.5); c.closePath(); c.fill();
  c.save(); c.clip();
  for (let i = 0; i < W * 1.6; i++) { const x = g.r(0, W), yt = cy + Math.sin(x * .03) * 5; c.strokeStyle = g.R() < .65 ? 'rgba(120,112,95,' + g.r(.1, .25) + ')' : 'rgba(255,255,255,.6)'; c.lineWidth = g.r(.15, .55); c.beginPath(); c.moveTo(x, yt + g.r(0, 6)); c.lineTo(x + g.r(-.8, .8), yt + g.r(8, face + 2)); c.stroke(); }
  for (let i = 0; i < 6; i++) { c.strokeStyle = 'rgba(110,100,85,.25)'; c.lineWidth = .3; c.beginPath(); c.moveTo(0, cy + 5 + i * 3); for (let x = 0; x <= W; x += 8) c.lineTo(x, cy + 5 + i * 3 + Math.sin(x * .03) * 5 + g.r(-.4, .4)); c.stroke(); } // the flint bands
  const fg = c.createLinearGradient(0, cy, 0, cy + face + 6); fg.addColorStop(0, 'rgba(255,255,255,.15)'); fg.addColorStop(.6, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(70,62,48,.35)'); c.fillStyle = fg; c.fillRect(0, cy - 8, W, face + 16);
  c.restore();
  c.strokeStyle = '#5d7a3a'; c.lineWidth = 1.4; path(c, top.flat()); c.stroke();
  // shingle, then the surf
  const by = cy + face + 1;
  c.fillStyle = '#b4a88e'; c.fillRect(0, by - 2, W, 7); grain(c, g, 0, by - 2, W, 7, W * 3, .16, .5);
  for (let r2 = 0; r2 < 4; r2++) { c.strokeStyle = 'rgba(245,250,250,' + (.7 - r2 * .16) + ')'; c.lineWidth = 1 - r2 * .2; c.beginPath(); for (let x = 0; x <= W; x += 3) c.lineTo(x, by + 5.5 + r2 * 3.2 + Math.sin(x * .17 + r2 * 2) * .9); c.stroke(); }
  // on the cliff top: a radar station, its tall masts, and a coastal gun battery
  const rx = g.r(W * .15, W * .35);
  for (let i = 0; i < 4; i++) mast(g, rx + i * 16, cy - 14 - (i % 2) * 6, 70);
  building(c, g, rx + 10, cy - 40, 14, 7, 5, { wall: '#9a9488', roof: '#5a5c5e', type: 'flat', storeys: 1, bay: 3 });
  const bx = g.r(W * .6, W * .8);
  for (let i = 0; i < 3; i++) { const px = bx + i * 13, py = cy - 12; c.fillStyle = '#8f8b7c'; ell(c, px, py, 4, 3.2); c.fill(); c.fillStyle = '#4c4c44'; ell(c, px, py, 2.2, 1.7); c.fill(); c.fillStyle = '#3a3a34'; c.fillRect(px - .3, py - 6, .6, 6); }
}
function mast(g, x, y, h) { // a lattice mast of the Chain Home radar
  const { c } = g, E = h * OB;
  c.strokeStyle = 'rgba(14,18,12,.28)'; c.lineWidth = .9; c.beginPath(); c.moveTo(x, y); c.lineTo(x + SUNX * h, y + SUNY * h); c.stroke();
  c.strokeStyle = '#6a6c66'; c.lineWidth = .35; c.beginPath();
  c.moveTo(x - 1.6, y); c.lineTo(x - .5, y - E); c.moveTo(x + 1.6, y); c.lineTo(x + .5, y - E);
  for (let t = 0; t < E; t += 2.2) { const q = t / E, a = 1.6 - q * 1.1, b = 1.6 - (t + 2.2) / E * 1.1; c.moveTo(x - a, y - t); c.lineTo(x + b, y - t - 2.2); c.moveTo(x + a, y - t); c.lineTo(x - b, y - t - 2.2); }
  c.stroke();
  c.strokeStyle = '#8a8c86'; c.lineWidth = .25; for (let t = E * .55; t < E; t += E * .12) { c.beginPath(); c.moveTo(x - 4, y - t); c.lineTo(x + 4, y - t); c.stroke(); } // the aerial curtains
}

/* ---------- towns and suburbs ---------- */
function street(c, x, y, w, h, o) {
  o = o || {};
  c.fillStyle = o.pave || '#959084'; c.fillRect(x, y, w, h);
  const p = Math.min(w, h) > 7 ? 1.4 : .9;
  c.fillStyle = o.road || '#58585a';
  if (w > h) c.fillRect(x, y + p, w, h - p * 2); else c.fillRect(x + p, y, w - p * 2, h);
  c.fillStyle = 'rgba(255,255,255,.18)';
  if (w > h) { c.fillRect(x, y + p - .15, w, .15); c.fillRect(x, y + h - p, w, .15); } else { c.fillRect(x + p - .15, y, .15, h); c.fillRect(x + w - p, y, .15, h); }
}
function traffic(g, x, y, w, horiz) { // buses, cabs, vans, a cart
  const { c } = g;
  for (let t = g.r(0, 20); t < w; t += g.r(14, 40)) {
    const kind = g.R(), L = kind < .25 ? 7 : kind < .6 ? 3.4 : 4.2, col = kind < .25 ? '#b3261e' : kind < .6 ? '#1c1c1e' : g.pick(['#3a4a6a', '#5a4a3a', '#2a4a3a', '#c8c0a8']);
    const px = horiz ? x + t : x + (g.R() < .5 ? .8 : 2.8), py = horiz ? y + (g.R() < .5 ? .8 : 2.8) : y + t;
    const ww = horiz ? L : 1.8, hh = horiz ? 1.8 : L;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(px + .4, py + .5, ww, hh);
    c.fillStyle = col; c.fillRect(px, py, ww, hh);
    if (kind < .25) { c.fillStyle = '#e8e0cc'; c.fillRect(px + (horiz ? 0 : .3), py + (horiz ? .3 : 0), horiz ? L : 1.2, horiz ? 1.2 : L); c.fillStyle = col; c.fillRect(px + (horiz ? 0 : .4), py + (horiz ? .4 : 0), horiz ? L : 1, horiz ? 1 : L); } // a double-decker's cream band
    else { c.fillStyle = 'rgba(180,210,230,.5)'; c.fillRect(px + (horiz ? L * .55 : .3), py + (horiz ? .3 : L * .55), horiz ? .8 : 1.2, horiz ? 1.2 : .8); }
  }
}
// a row of terraced houses along a street. front: which side faces the street ('down' = towards us)
function terrace(g, x, y, len, o) {
  const { c } = g; o = o || {};
  const fw = o.front || 5, d = o.depth || 8, h = o.h || 8, wall = o.wall || g.pick(['#9a7c5c', '#a48a68', '#8e4a38', '#9c6a50']), roof = o.roof || g.pick(['#565860', '#5e6168', '#4e5058', '#62585a']);
  const n = Math.max(1, Math.round(len / fw)), f = len / n;
  // back extensions, behind (up the screen) from each house
  if (o.backs !== false) for (let i = 0; i < n; i++) { const ex = x + i * f + (i % 2 ? f - 2.6 : .2); building(c, g, ex, y - 6, 2.4, 6, h * .65, { wall, roof, type: 'gableEnd', windows: false }); }
  boxShadow(c, x, y, len, d, h);
  // each house: same roof line, slight differences in slates and front doors
  for (let i = 0; i < n; i++) {
    const hx = x + i * f;
    building(c, g, hx, y, f + .02, d, h, { wall: g.R() < .15 ? shade(wall, g.r(-.1, .1)) : wall, roof: g.R() < .2 ? shade(roof, g.r(-.08, .1)) : roof, type: 'gable', noShadow: true, storeys: o.storeys || 2, bay: f / 2, door: 2, doorCol: g.pick(['#2a2420', '#3a2a20', '#1e2a3a', '#2a3a2a', '#5a2420']) });
    if (o.bays && g.R() < .9) { const E = h * OB; c.fillStyle = shade(wall, -.25); c.fillRect(hx + f * .52, y + d - E * .5 - .3, f * .36, E * .5); c.fillStyle = '#5e6168'; c.fillRect(hx + f * .5, y + d - E * .5 - 1, f * .4, .8); } // bay windows
  }
  // party-wall chimney stacks along the ridge
  const ry = y - h * OB + d / 2;
  for (let i = 1; i < n; i += 1) if (i % 2 === 1 || o.allChim) chimney(c, x + i * f - .8, ry, 1.6);
  c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = .2; c.beginPath(); for (let i = 1; i < n; i++) { c.moveTo(x + i * f, ry - d / 2); c.lineTo(x + i * f, ry + d / 2); } c.stroke();
}
function yards(g, x, y, w, d, n) { // the backs: small yards and gardens, walls between
  const { c } = g, fw = w / n;
  for (let i = 0; i < n; i++) {
    const gx = x + i * fw;
    c.fillStyle = g.pick(['#7a7466', '#857f70', '#6f8a45', '#7a9450', '#6e6a5e', '#8b8466']); c.fillRect(gx, y, fw, d);
    if (g.R() < .35) { c.fillStyle = '#6e5a42'; c.fillRect(gx + fw * .2, y + d * .25, fw * .6, d * .5); c.fillStyle = 'rgba(60,90,30,.6)'; for (let t = y + d * .3; t < y + d * .7; t += .9) c.fillRect(gx + fw * .25, t, fw * .5, .35); } // digging for victory
    if (g.R() < .12) { c.fillStyle = '#7f8580'; c.fillRect(gx + fw * .2, y + d * .3, fw * .6, 2.2); c.fillStyle = '#5e6a4a'; c.fillRect(gx + fw * .2, y + d * .3 - .6, fw * .6, .8); } // an Anderson shelter
    if (g.R() < .1) tree(c, gx + fw / 2, y + d * .7, g.r(1.8, 2.8), g);
  }
  c.strokeStyle = 'rgba(80,60,45,.7)'; c.lineWidth = .3; c.beginPath(); for (let i = 0; i <= n; i++) { c.moveTo(x + i * fw, y); c.lineTo(x + i * fw, y + d); } c.stroke();
}
// one city block: terraces back to back with yards between (painted top to bottom)
function terraceBlock(g, x, y, w, d, o) {
  o = o || {};
  const td = 8, h = o.h || g.r(7.5, 9), E = h * OB;
  const n = Math.max(1, Math.round(w / 5));
  const wall = o.wall || g.pick(['#9a7c5c', '#a48a68', '#8e4a38', '#9c6a50', '#b09474']), roof = g.pick(['#565860', '#5e6168', '#4e5058', '#62585a']);
  // the top row faces up the screen: we see its back and its roof
  building(g.c, g, x, y + E * .2, w, td, h, { wall: shade(wall, -.05), roof, type: 'gable', storeys: 2, bay: w / n / 2 });
  yards(g, x, y + td + E * .2, w, d - td * 2 - E * .2, n);
  terrace(g, x, y + d - td, w, { wall, roof, h, front: w / n, bays: o.bays });
}
function mansions(g, x, y, w, d) { // a red brick mansion block, five storeys, flat roof with a light well and rows of chimneys
  const { c } = g, h = g.r(18, 24), E = h * OB;
  c.fillStyle = '#6e6a5e'; c.fillRect(x, y, w, d);
  const bx = x + 1, by = y + d * .2, bw = w - 2, bd = d * .8 - 1;
  building(c, g, bx, by, bw, bd, h, { wall: g.pick(['#9a4a38', '#a85a44', '#8a4234']), roof: g.pick(['#5a5c62', '#625e5a']), type: 'flat', storeys: 5, bay: 2, door: 6 });
  const ry = by - E;
  c.fillStyle = '#3a3634'; c.fillRect(bx + bw * .3, ry + bd * .3, bw * .4, bd * .4); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(bx + bw * .3, ry + bd * .3, bw * .4, 1.2);
  for (let t = bx + 3; t < bx + bw - 3; t += g.r(5, 8)) { chimney(c, t, ry + 2.6, 2.2); chimney(c, t, ry + bd - 1.6, 2.2); }
}
function warehouse(g, x, y, w, d) {
  const { c } = g, h = g.r(12, 18);
  c.fillStyle = '#6e6a5e'; c.fillRect(x, y, w, d);
  const wall = g.pick(['#7a5a44', '#8a6a50', '#6a5848']);
  if (g.R() < .5) building(c, g, x + 1, y + d * .25, w - 2, d * .75 - 1, h, { wall, roof: '#4e5054', type: 'flat', storeys: 4, bay: 2.4, door: 4, doorCol: '#3a2a20' });
  else { // a north-light roof: a row of gables facing us
    boxShadow(c, x + 1, y + d * .25, w - 2, d * .75 - 1, h);
    for (let t = 0; t < w - 2.5; t += 6) building(c, g, x + 1 + t, y + d * .25, Math.min(6, w - 2 - t), d * .75 - 1, h, { wall, roof: '#5a5c60', type: 'gableEnd', noShadow: true, storeys: 3, bay: 2 });
  }
  for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(30,30,30,.5)'; c.fillRect(x + g.r(2, w - 4), y + d * .25 - h * OB + g.r(1, d * .5), 1.4, 1.4); }
}
function boardSchool(g, x, y, w, d) { // a tall London board school and its asphalt playground
  const { c } = g;
  c.fillStyle = '#7d7a70'; c.fillRect(x, y, w, d); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = .25; c.strokeRect(x + 4, y + d * .6, w - 8, d * .3);
  building(c, g, x + w * .15, y + d * .1, w * .7, d * .4, 22, { wall: '#b08a5a', roof: '#5a5c62', type: 'hip', storeys: 3, bay: 2.4, chim: [.2, .5, .8] });
  towerBox(c, g, x + w * .45, y + d * .05, 5, 5, 30, { wall: '#b08a5a', cap: 'pyramid', capCol: '#5a5c62', windows: false });
}
function gasHolder(g, x, y, r) { // a gasometer: a steel drum in its frame of columns
  const { c } = g, h = r * 1.4, E = h * OB;
  c.fillStyle = 'rgba(14,18,12,.32)'; ell(c, x + SUNX * h, y + SUNY * h, r, r * .9); c.fill();
  const gr = c.createLinearGradient(x - r, 0, x + r, 0); gr.addColorStop(0, '#7a8078'); gr.addColorStop(.4, '#8a9088'); gr.addColorStop(1, '#4a504a');
  c.fillStyle = gr; c.fillRect(x - r, y - E, r * 2, E); ell(c, x, y, r, r * .3); c.fill();
  c.fillStyle = '#7e847c'; ell(c, x, y - E, r, r * .9); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = .3; ell(c, x, y - E, r * .7, r * .62); c.stroke();
  c.strokeStyle = '#3e3a36'; c.lineWidth = .7; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI; const px = x - Math.cos(a) * r * 1.05; c.beginPath(); c.moveTo(px, y + Math.sin(a) * r * .3); c.lineTo(px, y - E - 2 + Math.sin(a) * r * .3); c.stroke(); }
  c.strokeStyle = '#3e3a36'; c.lineWidth = .4; for (const t of [.35, .7, 1]) { c.beginPath(); c.ellipse(x, y - E * t - (t === 1 ? 2 : 0), r * 1.05, r * .3, 0, 0, Math.PI); c.stroke(); }
}
function square(g, x, y, w, d) {
  const { c } = g;
  c.fillStyle = '#5f7f3e'; c.fillRect(x, y, w, d);
  c.strokeStyle = '#2a2a26'; c.lineWidth = .35; c.strokeRect(x + .6, y + .6, w - 1.2, d - 1.2);
  lane(c, [x + 1, y + 1, x + w - 1, y + d - 1], 1.4, '#bfb294'); lane(c, [x + w - 1, y + 1, x + 1, y + d - 1], 1.4, '#bfb294');
  c.fillStyle = '#8b9088'; c.fillRect(x + w / 2 - 5, y + d / 2 - 1.6, 10, 3.2); c.fillStyle = '#5e6a4a'; c.fillRect(x + w / 2 - 5, y + d / 2 - 2.2, 10, .8); // a trench shelter
  for (let t = 4; t < d - 2; t += 7) { tree(c, x + 3.5, y + t, 3.2, g); tree(c, x + w - 3.5, y + t, 3.2, g); }
  for (let t = 10; t < w - 8; t += 7) { tree(c, x + t, y + 3.5, 3.2, g); tree(c, x + t, y + d - 3.5, 3.2, g); }
}
function ruin(g, x, y, w, d) { // a block hit in the raids: shells of walls, rubble, and it still burns
  const { c } = g;
  c.fillStyle = '#75695c'; c.fillRect(x, y, w, d);
  grain(c, g, x, y, w, d, w * d / 3, .22, 1.2);
  for (let i = 0; i < w * d / 40; i++) { c.fillStyle = g.pick(['#8a6a54', '#6a5a4a', '#9a8a74', '#4a4038']); c.fillRect(x + g.r(0, w - 2), y + g.r(0, d - 2), g.r(.8, 2.4), g.r(.6, 1.6)); }
  const sc = c.createRadialGradient(x + w / 2, y + d / 2, 0, x + w / 2, y + d / 2, Math.max(w, d) * .5); sc.addColorStop(0, 'rgba(20,14,10,.7)'); sc.addColorStop(1, 'rgba(20,14,10,0)'); c.fillStyle = sc; c.fillRect(x, y, w, d);
  // what still stands: a gable wall here, a front with empty windows there
  const E = 8 * OB;
  for (let i = 0; i < 3; i++) {
    const sx = x + g.r(0, w - 8), sy = y + g.r(4, d - 2), sw = g.r(4, 9);
    c.fillStyle = 'rgba(14,18,12,.3)'; c.fillRect(sx + 2, sy, sw, 2.5);
    c.fillStyle = '#8a6a54'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx, sy - E * g.r(.5, 1)); for (let t = 0; t < sw; t += 1.2) c.lineTo(sx + t, sy - E * g.r(.3, 1)); c.lineTo(sx + sw, sy); c.closePath(); c.fill();
    c.fillStyle = '#1c1612'; for (let t = sx + .8; t < sx + sw - .6; t += 2.2) c.fillRect(t, sy - E * .7, .7, .9);
  }
  g.fires.push([x + w / 2, y + d / 2]);
}
// London: rows of blocks between streets. skip(x, y, w, d) keeps blocks out of a landmark's way
function londonGrid(g, y0, y1, skip, o) {
  const { c, W } = g; o = o || {};
  c.fillStyle = '#959084'; c.fillRect(0, y0, W, y1 - y0);
  let y = y0, row = 0;
  while (y < y1 - 24) {
    const main = row % 3 === 0, sw = main ? 11 : 7.5;
    const bd = Math.min(g.r(42, 56), y1 - y - sw - 2);
    street(c, 0, y, W, sw); if (main) traffic(g, 0, y + 1.4, W, true);
    const blocks = [];
    let x = -g.r(0, 40);
    while (x < W) { const bw = g.r(46, 92); blocks.push([x, bw]); x += bw; }
    for (const [bx0, bw] of blocks) {
      street(c, bx0, y + sw, 7, bd);
      const bx = bx0 + 7, by = y + sw, bww = bw - 7;
      if (skip && skip(bx, by, bww, bd)) continue;
      const r = g.R();
      if (r < .05) square(g, bx, by, bww, bd);
      else if (r < .05 + (o.ruin || .1)) ruin(g, bx, by, bww, bd);
      else if (r < .22 + (o.ruin || .1)) (o.industry ? warehouse : mansions)(g, bx, by, bww, bd);
      else if (r < .27 + (o.ruin || .1)) warehouse(g, bx, by, bww, bd);
      else if (r < .3 + (o.ruin || .1)) boardSchool(g, bx, by, bww, bd);
      else terraceBlock(g, bx, by, bww, bd, { bays: g.R() < .5 });
    }
    y += bd + sw; row++;
  }
  if (y < y1) street(c, 0, y, W, y1 - y);
}

/* ---------- the river ---------- */
function thames(g, yc, width, o) {
  const { c, W } = g; o = o || {};
  const wv = x => Math.sin(x * .008 + (o.ph || 0)) * (o.bend || 8);
  const top = [], bot = [];
  for (let x = -10; x <= W + 10; x += 8) { top.push(x, yc - width / 2 + wv(x)); bot.push(x, yc + width / 2 + wv(x)); }
  // the embankment walls, granite, with a road along the top
  c.fillStyle = '#a49e8e'; c.beginPath(); c.moveTo(top[0], top[1] - 9); for (let i = 0; i < top.length; i += 2) c.lineTo(top[i], top[i + 1] - 9); for (let i = bot.length - 2; i >= 0; i -= 2) c.lineTo(bot[i], bot[i + 1] + 5); c.closePath(); c.fill();
  c.fillStyle = '#58585a'; c.beginPath(); c.moveTo(top[0], top[1] - 8); for (let i = 0; i < top.length; i += 2) c.lineTo(top[i], top[i + 1] - 8); for (let i = top.length - 2; i >= 0; i -= 2) c.lineTo(top[i], top[i + 1] - 3); c.closePath(); c.fill();
  // the water: grey-green, darker in the channel, flecked
  const wg = c.createLinearGradient(0, yc - width / 2, 0, yc + width / 2); wg.addColorStop(0, '#506862'); wg.addColorStop(.5, '#3e5653'); wg.addColorStop(1, '#4c645e');
  c.fillStyle = wg; c.beginPath(); c.moveTo(top[0], top[1]); for (let i = 0; i < top.length; i += 2) c.lineTo(top[i], top[i + 1]); for (let i = bot.length - 2; i >= 0; i -= 2) c.lineTo(bot[i], bot[i + 1]); c.closePath(); c.fill();
  c.save(); c.clip();
  for (let i = 0; i < W * width / 26; i++) { const x = g.r(0, W), y = g.r(yc - width / 2 - 10, yc + width / 2 + 10); c.strokeStyle = 'rgba(220,235,230,' + g.r(.04, .13) + ')'; c.lineWidth = .28; c.beginPath(); c.moveTo(x, y); c.lineTo(x + g.r(3, 9), y + g.r(-.2, .2)); c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.moveTo(top[0], top[1]); for (let i = 0; i < top.length; i += 2) c.lineTo(top[i], top[i + 1] + 2.5); for (let i = top.length - 2; i >= 0; i -= 2) c.lineTo(top[i], top[i + 1]); c.closePath(); c.fill(); // the wall's shadow on the water
  c.restore();
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .4; path(c, top); c.stroke(); path(c, bot); c.stroke();
  c.fillStyle = '#c4bca8'; c.beginPath(); c.moveTo(bot[0], bot[1]); for (let i = 0; i < bot.length; i += 2) c.lineTo(bot[i], bot[i + 1]); for (let i = bot.length - 2; i >= 0; i -= 2) c.lineTo(bot[i], bot[i + 1] + 1.2); c.closePath(); c.fill(); // the south wall's face, lit
  if (o.trees !== false) for (let i = 0; i < top.length; i += 2) if (g.R() < .55) tree(c, top[i] + g.r(0, 6), top[i + 1] - 11, 2.8, g);
  return x => [yc - width / 2 + wv(x), yc + width / 2 + wv(x)];
}
function barges(g, x, y, n) {
  const { c } = g;
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
    const bx = x + i * 12.5, by = y + j * 5.2;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(bx + .6, by + .8, 11.5, 4.4);
    c.fillStyle = '#3a2e24'; rr(c, bx, by, 11.5, 4.4, 1.4); c.fill();
    c.fillStyle = g.R() < .5 ? '#6a5a44' : '#2a2622'; c.fillRect(bx + 1.4, by + .9, 8.6, 2.6);
    c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = .2; for (let t = 1.4; t < 10; t += 1.2) { c.beginPath(); c.moveTo(bx + t, by + .9); c.lineTo(bx + t, by + 3.5); c.stroke(); }
  }
}
function tug(g, x, y, dir) {
  const { c } = g;
  c.save(); c.translate(x, y); c.scale(dir, 1);
  const wk = c.createLinearGradient(-4, 0, -40, 0); wk.addColorStop(0, 'rgba(230,240,236,.5)'); wk.addColorStop(1, 'rgba(230,240,236,0)'); c.fillStyle = wk; poly(c, [-4, -1.2, -40, -6, -40, 6, -4, 1.2]); c.fill();
  c.fillStyle = 'rgba(0,0,0,.3)'; poly(c, [7, .8, 3, 2.8, -5, 2.8, -5, -1.2, 3, -1.2]); c.fill();
  c.fillStyle = '#2a2622'; poly(c, [6.5, 0, 2.5, 2, -5.5, 2, -5.5, -2, 2.5, -2]); c.fill();
  c.fillStyle = '#d8d0c0'; c.fillRect(-2.5, -1.2, 4, 2.4); c.fillStyle = '#1a1a1a'; c.fillRect(-1, -.5, 1.2, 1); c.fillStyle = '#b3261e'; c.fillRect(-1, -.5, 1.2, .35);
  c.restore();
}
function bridge(g, x, bt, bb, w, o) {
  const { c } = g; o = o || {};
  const y0 = bt - 10, y1 = bb + 6, n = o.arches || 5;
  for (let i = 1; i < n; i++) { const t = bt + (bb - bt) * i / n; c.fillStyle = 'rgba(235,245,240,.35)'; ell(c, x + w / 2 + 1, t + 2.6, w * .55, 1.2); c.fill(); c.fillStyle = 'rgba(0,0,0,.2)'; ell(c, x + w / 2 + 3, t + 1, w * .5, 1); c.fill(); }
  c.fillStyle = 'rgba(10,14,12,.4)'; c.fillRect(x + 3, y0, w, y1 - y0);
  c.fillStyle = o.stone || '#aaa290'; c.fillRect(x, y0, w, y1 - y0);
  c.fillStyle = '#58585a'; c.fillRect(x + 1.6, y0, w - 3.2, y1 - y0);
  c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x, y0, .4, y1 - y0);
  c.fillStyle = '#2a2a28'; for (let t = y0 + 4; t < y1; t += 7) { c.fillRect(x + .3, t, .8, .8); c.fillRect(x + w - 1.1, t, .8, .8); }
  traffic(g, x + 1.8, y0 + 2, y1 - y0 - 6, false);
}

/* ---------- landmarks ---------- */
// the Palace of Westminster along the north bank: x, y is the back-left of its footprint
function westminsterPalace(g, x, y, len) {
  const { c } = g, d = 52, h = 24, stone = '#c4ae84', lead = '#5a6068';
  boxShadow(c, x, y, len, d, h);
  // the inner ranges around courtyards: lower roofs
  c.fillStyle = '#4e545c'; c.fillRect(x, y - h * OB, len, d);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) {
    const qx = x + 12 + i * (len - 22) / 7, qy = y - h * OB + 8 + j * 20, qw = (len - 22) / 7 - 6, qd = 12;
    c.fillStyle = '#8c8470'; c.fillRect(qx, qy, qw, qd);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(qx, qy, qw, 3); c.fillStyle = shade(stone, -.2); c.fillRect(qx, qy + 3 - .6, qw, .6);
  }
  // roof ridges, lead, catching the light
  for (let j = 0; j < 3; j++) { const ry = y - h * OB + 2 + j * 20; c.fillStyle = shade(lead, .1); c.fillRect(x, ry, len, 3); c.fillStyle = shade(lead, -.2); c.fillRect(x, ry + 3, len, 3); }
  // the river front: a long gothic wall of tall windows and buttresses, pinnacles along the top
  const fy = y + d - h * OB;
  const gr = c.createLinearGradient(0, fy, 0, y + d); gr.addColorStop(0, shade(stone, -.05)); gr.addColorStop(1, shade(stone, -.32));
  c.fillStyle = gr; c.fillRect(x, fy, len, h * OB);
  c.fillStyle = 'rgba(40,32,22,.5)'; for (let t = x + 1.2; t < x + len - 1; t += 2.4) for (let s = 0; s < 3; s++) c.fillRect(t, fy + 1.6 + s * 4.1, .7, 2.6);
  c.fillStyle = shade(stone, .15); for (let t = x; t < x + len; t += 9.6) c.fillRect(t, fy, .8, h * OB);
  c.fillStyle = '#dcc89e'; for (let t = x + .6; t < x + len; t += 2.4) { poly(c, [t - .35, fy, t, fy - 1.6, t + .35, fy]); c.fill(); }
  // the terrace on the river
  c.fillStyle = '#b8a882'; c.fillRect(x - 2, y + d, len + 4, 3);
  // the Central Lobby's spire and Westminster Hall behind
  const mx = x + len * .45;
  towerBox(c, g, mx - 5, y + 14, 10, 10, 50, { wall: stone, cap: 'spire', capCol: '#5d6470', windows: false });
  building(c, g, x + len * .62, y - 30, 26, 46, 26, { wall: stone, roof: '#5a6068', type: 'gableEnd', storeys: 1, bay: 4 }); // Westminster Hall
  // Victoria Tower: the great square tower at the far end, flying the Union flag
  const vt = towerBox(c, g, x - 2, y + 18, 22, 22, 94, { wall: stone, cap: 'flat', face: (fx, fy2, fw, fh) => { c.fillStyle = 'rgba(40,30,20,.4)'; for (let i = 0; i < 3; i++) c.fillRect(fx + fw * (.18 + i * .26), fy2 + fh * .1, fw * .12, fh * .5); c.fillStyle = 'rgba(30,24,18,.8)'; c.fillRect(fx + fw * .3, fy2 + fh * .72, fw * .4, fh * .28); } });
  c.fillStyle = '#dcc89e'; for (const [px, py] of [[-2, 0], [17, 0], [-2, 19], [17, 19]]) { c.fillRect(x + px, vt + py - 3, 3, 4); poly(c, [x + px, vt + py - 3, x + px + 1.5, vt + py - 7, x + px + 3, vt + py - 3]); c.fill(); }
  c.fillStyle = '#2a2a2a'; c.fillRect(x + 9, vt - 8, .4, 15);
  union(c, x + 9.4, vt - 8, 9, 5);
  // Big Ben, at the bridge end
  bigBen(c, x + len - 2, y + d + 2);
}
function union(c, x, y, w, h) { // the Union flag, flying
  c.save(); c.beginPath(); for (let t = 0; t <= w; t += 1) c.lineTo(x + t, y + Math.sin(t * .8) * .4); for (let t = w; t >= 0; t -= 1) c.lineTo(x + t, y + h + Math.sin(t * .8) * .4); c.closePath(); c.clip();
  c.fillStyle = '#1f3a7a'; c.fillRect(x, y - 1, w, h + 2);
  c.strokeStyle = '#eee'; c.lineWidth = h * .3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + h); c.moveTo(x + w, y); c.lineTo(x, y + h); c.stroke();
  c.strokeStyle = '#b3261e'; c.lineWidth = h * .1; c.stroke();
  c.fillStyle = '#eee'; c.fillRect(x, y + h * .34, w, h * .32); c.fillRect(x + w * .4, y - 1, w * .2, h + 2);
  c.fillStyle = '#b3261e'; c.fillRect(x, y + h * .4, w, h * .2); c.fillRect(x + w * .44, y - 1, w * .12, h + 2);
  c.restore();
}
function bigBen(c, x, y) { // x, y: front-left corner of its foot
  const w = 10, d = 10, h = 96, E = h * OB, stone = '#ccb68a';
  boxShadow(c, x, y - d, w, d, h * 1.15, .36);
  const fy = y - E;
  const sg = c.createLinearGradient(x, 0, x + w, 0); sg.addColorStop(0, shade(stone, .04)); sg.addColorStop(.6, shade(stone, -.16)); sg.addColorStop(1, shade(stone, -.34));
  c.fillStyle = sg; c.fillRect(x, fy, w, E);
  // the shaft's gothic panels
  c.strokeStyle = 'rgba(70,52,28,.4)'; c.lineWidth = .22; c.beginPath(); for (let t = 1.4; t < w; t += 1.8) { c.moveTo(x + t, fy + 15); c.lineTo(x + t, y - .5); } c.stroke();
  c.beginPath(); for (let t = fy + 17; t < y; t += 4.2) { c.moveTo(x, t); c.lineTo(x + w, t); } c.stroke();
  c.fillStyle = 'rgba(40,30,20,.45)'; for (let t = fy + 18; t < y - 3; t += 8.4) c.fillRect(x + w / 2 - .5, t, 1, 2.4);
  // the clock: gilded frame, opal face, black hands
  const cx0 = x + w / 2, cy0 = fy + 8.6;
  c.fillStyle = '#6a4c1a'; c.fillRect(x + .3, fy + 3.2, w - .6, 10.8);
  c.fillStyle = '#d8b04a'; c.fillRect(x + .7, fy + 3.6, w - 1.4, 10);
  c.fillStyle = '#f6f1e2'; ell(c, cx0, cy0, 3.9, 3.9); c.fill();
  c.strokeStyle = '#1e1e1e'; c.lineWidth = .3; ell(c, cx0, cy0, 3.9, 3.9); c.stroke(); ell(c, cx0, cy0, 3.1, 3.1); c.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.beginPath(); c.moveTo(cx0 + Math.cos(a) * 3.1, cy0 + Math.sin(a) * 3.1); c.lineTo(cx0 + Math.cos(a) * 3.8, cy0 + Math.sin(a) * 3.8); c.stroke(); }
  c.lineWidth = .45; c.beginPath(); c.moveTo(cx0, cy0); c.lineTo(cx0 + .9, cy0 - 2.5); c.moveTo(cx0, cy0); c.lineTo(cx0 - 2.4, cy0 + .9); c.stroke();
  c.fillStyle = '#1e1e1e'; ell(c, cx0, cy0, .35, .35); c.fill();
  // the belfry, open arches, then the gilded band
  c.fillStyle = shade(stone, -.08); c.fillRect(x - .4, fy - 5.4, w + .8, 5.8);
  c.fillStyle = 'rgba(26,22,18,.8)'; for (let i = 0; i < 4; i++) { c.fillRect(x + .5 + i * 2.4, fy - 4.6, 1.3, 3.8); ell(c, x + 1.15 + i * 2.4, fy - 4.6, .65, .5); c.fill(); }
  c.fillStyle = '#d8b04a'; c.fillRect(x - .4, fy - 6, w + .8, .7);
  // the spire: slate blue iron, gilt edges, pinnacles at the corners
  const ty = fy - 6, sp = 14;
  c.fillStyle = '#5a6474'; poly(c, [x - .4, ty, x + w / 2, ty - sp, x + w / 2, ty]); c.fill();
  c.fillStyle = '#363e4a'; poly(c, [x + w / 2, ty - sp, x + w + .4, ty, x + w / 2, ty]); c.fill();
  c.strokeStyle = '#d8b04a'; c.lineWidth = .28; path(c, [x - .4, ty, x + w / 2, ty - sp, x + w + .4, ty]); c.stroke();
  c.fillStyle = 'rgba(216,176,74,.7)'; for (let i = 1; i < 4; i++) { const q = i / 4; c.fillRect(x + w / 2 - (w / 2) * (1 - q) + .2, ty - sp * q, (w) * (1 - q) - .4, .3); }
  for (const px of [x - .6, x + w - .6]) { c.fillStyle = '#d8b04a'; poly(c, [px, ty + .2, px + .6, ty - 3.6, px + 1.2, ty + .2]); c.fill(); }
  c.fillStyle = '#d8b04a'; ell(c, x + w / 2, ty - sp - .6, .6, .6); c.fill(); c.fillRect(x + w / 2 - .13, ty - sp - 3.6, .26, 3);
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .25; c.strokeRect(x, fy, w, E);
}
function abbey(g, x, y) { // Westminster Abbey: nave, transepts, the two west towers
  const { c } = g, s = '#c0ad86', roof = '#5a6068';
  c.fillStyle = '#8c8470'; c.fillRect(x + 12, y + 12, 26, 20); c.fillStyle = '#62833f'; c.fillRect(x + 16, y + 16, 18, 12); // the cloister
  building(c, g, x + 40, y - 18, 16, 46, 30, { wall: s, roof, type: 'gableEnd', storeys: 2, bay: 3 }); // transepts
  building(c, g, x + 8, y, 74, 16, 32, { wall: s, roof, type: 'gable', storeys: 2, bay: 3.2 }); // nave and choir
  c.fillStyle = shade(roof, -.1); ell(c, x + 84, y - 10, 8, 8); c.fill();
  for (const ty of [-3, 9]) towerBox(c, g, x, ty + y, 9, 9, 62, { wall: s, cap: 'battlement' });
}
function stPauls(g, x, y) { // x, y: centre of the crossing, on the ground
  const { c } = g, stone = '#d6cdb6', lead = '#6e7a82';
  // the cross-shaped body: choir to the east, nave to the west, transepts, all with a balustrade
  building(c, g, x - 12, y - 40, 24, 74, 30, { wall: stone, roof: lead, type: 'gableEnd', storeys: 2, bay: 3 });
  building(c, g, x - 76, y - 11, 152, 22, 30, { wall: stone, roof: lead, type: 'gable', storeys: 2, bay: 3.4 });
  c.fillStyle = shade(lead, -.15); ell(c, x + 80, y - 16.5 + 5, 10, 9); c.fill();
  // the west front: two baroque towers
  for (const ty of [-15, 6]) { const tt = towerBox(c, g, x - 84, y + ty, 10, 10, 64, { wall: stone, cap: 'flat', windows: false }); c.fillStyle = lead; c.beginPath(); c.ellipse(x - 79, tt + 5, 4.5, 6, 0, Math.PI, TAU); c.fill(); c.fillStyle = '#e0bc50'; c.fillRect(x - 79.2, tt - 3.5, .4, 2.6); }
  // the drum ringed with columns, the dome, the lantern, the golden cross
  const R0 = 18, drumH = 40, E = drumH * OB, base = y - 30 * OB; // the drum stands on the crossing roof
  boxShadow(c, x - R0, y - R0, R0 * 2, R0 * 2, 111, .26);
  const dg = c.createLinearGradient(x - R0, 0, x + R0, 0); dg.addColorStop(0, shade(stone, .08)); dg.addColorStop(.55, shade(stone, -.12)); dg.addColorStop(1, shade(stone, -.4));
  c.fillStyle = dg; c.fillRect(x - R0, base - E, R0 * 2, E); ell(c, x, base, R0, R0 * .35); c.fill();
  c.fillStyle = 'rgba(30,26,20,.42)'; for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * Math.PI, px = x - Math.cos(a) * R0 * .96; c.fillRect(px - .45, base - E + 2.6, .9, E - 4); }
  c.fillStyle = shade(stone, .1); c.fillRect(x - R0 - .8, base - E - 1.4, R0 * 2 + 1.6, 1.8);
  const top = base - E - 1.4, DH = 30;
  const gd = c.createRadialGradient(x - 8, top - DH * .7, 2, x, top - 8, R0 * 1.5); gd.addColorStop(0, '#c6d0d4'); gd.addColorStop(.45, '#84929a'); gd.addColorStop(1, '#3a444a');
  c.fillStyle = gd; c.beginPath(); c.ellipse(x, top, R0 - .6, DH, 0, Math.PI, TAU); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(30,38,42,.4)'; c.lineWidth = .22; for (let i = 1; i < 10; i++) { const q = -1 + i / 5; c.beginPath(); c.ellipse(x, top, Math.abs(q) * (R0 - .6), DH, 0, q < 0 ? Math.PI : Math.PI * 1.5, q < 0 ? Math.PI * 1.5 : TAU); c.stroke(); }
  c.fillStyle = stone; c.fillRect(x - 2.8, top - DH - 9, 5.6, 10); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + .2, top - DH - 9, 2.6, 10);
  c.fillStyle = 'rgba(30,26,20,.5)'; for (let i = 0; i < 3; i++) c.fillRect(x - 2.2 + i * 1.8, top - DH - 7, .6, 5);
  c.fillStyle = lead; poly(c, [x - 3, top - DH - 9, x, top - DH - 14, x + 3, top - DH - 9]); c.fill();
  c.fillStyle = '#e0bc50'; ell(c, x, top - DH - 15, 1.2, 1.2); c.fill(); c.fillRect(x - .22, top - DH - 20, .44, 4.6); c.fillRect(x - 1.3, top - DH - 18.8, 2.6, .44);
}
function towerBridge(g, x, bt, bb) { // the bridge's deck centred on x, from the north bank (bt) to the south (bb)
  const { c } = g, stone = '#bcb096', w = 13, t1 = bt + (bb - bt) * .27, t2 = bt + (bb - bt) * .75;
  const steel = '#8aa2b2';
  for (const [a, b] of [[bt - 12, t1], [t2, bb + 8]]) { // the side spans hang from chains
    c.fillStyle = 'rgba(10,14,12,.4)'; c.fillRect(x - w / 2 + 3, a, w, b - a);
    c.fillStyle = '#58585a'; c.fillRect(x - w / 2, a, w, b - a);
    traffic(g, x - w / 2 + 2.4, a + 2, b - a - 6, false);
    for (const s of [-1, 1]) { c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x + s * (w / 2 + .6) + 1, a); c.quadraticCurveTo(x + s * (w / 2 + 1.6) + 1, (a + b) / 2, x + s * (w / 2 + .6) + 1, b); c.stroke(); c.strokeStyle = steel; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x + s * (w / 2 + .6), a - 3); c.quadraticCurveTo(x + s * (w / 2 + 1.6), (a + b) / 2 - 6, x + s * (w / 2 + .6), b - 3); c.stroke(); }
  }
  c.fillStyle = 'rgba(10,14,12,.4)'; c.fillRect(x - w / 2 + 3, t1, w, t2 - t1);
  c.fillStyle = '#4e4e4a'; c.fillRect(x - w / 2, t1, w, t2 - t1);
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = .3; c.beginPath(); c.moveTo(x - w / 2, (t1 + t2) / 2); c.lineTo(x + w / 2, (t1 + t2) / 2); c.stroke();
  // the towers: square, gothic, with four turrets each, standing on piers in the river
  const tw = 17, th = 44, E = th * OB;
  const towerAt = ty => {
    c.fillStyle = 'rgba(230,240,236,.3)'; ell(c, x + 2, ty + tw / 2 + 2, tw * .7, 2.4); c.fill();
    const top = towerBox(c, g, x - tw / 2, ty - tw / 2, tw, tw, th, { wall: stone, cap: 'pyramid', capCol: '#56606a', windows: false, face: (fx, fy, fw, fh) => {
      c.fillStyle = 'rgba(40,32,24,.45)'; for (let i = 0; i < 3; i++) c.fillRect(fx + fw * (.22 + i * .24), fy + fh * .12, fw * .1, fh * .22);
      c.fillStyle = 'rgba(26,22,18,.75)'; c.beginPath(); c.moveTo(fx + fw * .28, fy + fh); c.lineTo(fx + fw * .28, fy + fh * .55); c.quadraticCurveTo(fx + fw * .5, fy + fh * .4, fx + fw * .72, fy + fh * .55); c.lineTo(fx + fw * .72, fy + fh); c.fill(); } });
    for (const [px, py] of [[0, 0], [tw - 3.4, 0], [0, tw - 3.4], [tw - 3.4, tw - 3.4]]) {
      const qx = x - tw / 2 + px, qy = top + py;
      c.fillStyle = shade(stone, -.12); c.fillRect(qx, qy - 3.5, 3.4, 4.2); c.fillStyle = shade(stone, .12); c.fillRect(qx, qy - 3.5, 1.4, 4.2);
      c.fillStyle = '#56606a'; poly(c, [qx - .2, qy - 3.5, qx + 1.7, qy - 9.5, qx + 3.6, qy - 3.5]); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; poly(c, [qx + 1.7, qy - 9.5, qx + 3.6, qy - 3.5, qx + 1.7, qy - 3.5]); c.fill();
      c.fillStyle = '#d8b04a'; c.fillRect(qx + 1.5, qy - 11.4, .4, 2);
    }
    return top;
  };
  towerAt(t2);
  // the high walkways, from tower top to tower top
  const wy1 = t1 - tw / 2 - E + 6, wy2 = t2 - tw / 2 - E + 6;
  c.fillStyle = 'rgba(10,14,12,.25)'; c.fillRect(x - w / 2 + 10, wy1 + 30, w - 3, wy2 - wy1);
  for (const s of [-1, 1]) { c.fillStyle = steel; c.fillRect(x + s * 4.2 - 1.8, wy1, 3.6, wy2 - wy1); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + s * 4.2 + .6, wy1, 1.2, wy2 - wy1); c.strokeStyle = 'rgba(40,50,60,.5)'; c.lineWidth = .2; c.beginPath(); for (let t = wy1; t < wy2; t += 2) { c.moveTo(x + s * 4.2 - 1.8, t); c.lineTo(x + s * 4.2 + 1.8, t + 2); } c.stroke(); }
  towerAt(t1);
}
function theTower(g, x, y) { // the Tower of London: the White Tower inside two rings of walls, a grassed moat
  const { c } = g, W2 = 84, D2 = 70, stone = '#cfc6ae';
  c.fillStyle = '#6f8f48'; c.fillRect(x - 8, y - 8, W2 + 16, D2 + 16);
  c.fillStyle = '#a29a86'; c.fillRect(x, y, W2, D2);
  c.fillStyle = '#7d9a52'; c.fillRect(x + 10, y + 10, W2 - 20, D2 - 20); // the inner ward's lawns
  c.fillStyle = '#b6ae98'; c.fillRect(x + 30, y + 10, 24, D2 - 20);
  const wall = (x0, y0, ww, dd, h) => {
    const E = h * OB;
    boxShadow(c, x0, y0, ww, 2.6, h); boxShadow(c, x0 + ww - 2.6, y0, 2.6, dd, h);
    for (const [wx, wy, wl, wd] of [[x0, y0, ww, 2.6], [x0, y0, 2.6, dd], [x0 + ww - 2.6, y0, 2.6, dd], [x0, y0 + dd - 2.6, ww, 2.6]]) { c.fillStyle = shade(stone, -.3); c.fillRect(wx, wy + wd - E, wl, E); c.fillStyle = stone; c.fillRect(wx, wy - E, wl, wd); }
    c.fillStyle = shade(stone, .15); for (let t = x0; t < x0 + ww; t += 2) { c.fillRect(t, y0 - E - .6, 1, .6); c.fillRect(t, y0 + dd - 2.6 - E - .6, 1, .6); }
    for (const [px, py] of [[0, 0], [ww, 0], [0, dd], [ww, dd], [ww / 2, 0], [0, dd / 2], [ww, dd / 2], [ww / 2, dd]]) { const qx = x0 + px, qy = y0 + py; c.fillStyle = 'rgba(14,18,12,.3)'; ell(c, qx + SUNX * h * 1.2, qy + SUNY * h * 1.2, 3.6, 3.6); c.fill(); c.fillStyle = shade(stone, -.25); c.fillRect(qx - 3.6, qy - E * 1.2, 7.2, E * 1.2); ell(c, qx, qy, 3.6, 1.6); c.fill(); c.fillStyle = stone; ell(c, qx, qy - E * 1.2, 3.6, 3.6); c.fill(); c.fillStyle = 'rgba(0,0,0,.2)'; ell(c, qx + .6, qy - E * 1.2 + .6, 2.5, 2.5); c.fill(); }
  };
  wall(x, y, W2, D2, 10);
  wall(x + 10, y + 10, W2 - 20, D2 - 20, 14);
  // the White Tower
  const kx = x + W2 / 2 - 15, ky = y + D2 / 2 - 6, kw = 30, kd = 26, kh = 36;
  const top = towerBox(c, g, kx, ky, kw, kd, kh, { wall: '#e6dece', cap: 'battlement', windows: false, face: (fx, fy, fw, fh) => { c.fillStyle = 'rgba(40,32,24,.5)'; for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) c.fillRect(fx + 3 + i * 5.6, fy + 3 + j * 7, 1.2, 3); c.fillStyle = shade('#e6dece', .1); for (let i = 0; i < 4; i++) c.fillRect(fx + i * fw / 3 - .4, fy, .8, fh); } });
  for (const [px, py, round] of [[0, 0, 0], [kw - 5, 0, 1], [0, kd - 5, 0], [kw - 5, kd - 5, 0]]) {
    const qx = kx + px, qy = top + py;
    c.fillStyle = '#ddd5c4'; if (round) { ell(c, qx + 2.5, qy + 2.5, 3.2, 3.2); c.fill(); } else c.fillRect(qx, qy - 1, 5, 6);
    const gd = c.createRadialGradient(qx + 1.6, qy - 1.6, .3, qx + 2.5, qy, 3.4); gd.addColorStop(0, '#c4ced2'); gd.addColorStop(1, '#4e5a60');
    c.fillStyle = gd; c.beginPath(); c.ellipse(qx + 2.5, qy + .8, 2.8, 4.4, 0, Math.PI, TAU); c.fill();
    c.fillStyle = '#d8b04a'; c.fillRect(qx + 2.3, qy - 5.2, .4, 1.8); ell(c, qx + 2.5, qy - 3.4, .5, .5); c.fill();
  }
}
function docks(g, y0, y1) { // the Surrey Commercial Docks: basins and ships, warehouses, timber, cranes, and fire
  const { c, W } = g;
  c.fillStyle = '#7a7466'; c.fillRect(0, y0, W, y1 - y0); grain(c, g, 0, y0, W, y1 - y0, W * (y1 - y0) / 24, .06);
  let x = 8;
  while (x < W - 30) {
    const bw = g.r(56, 72), by = y0 + 34, bd = y1 - y0 - 56;
    c.fillStyle = '#a29a88'; c.fillRect(x - 2, by - 2, bw + 4, bd + 4);
    c.fillStyle = '#3f5552'; c.fillRect(x, by, bw, bd);
    c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, by, bw, 3); c.fillRect(x, by, 2, bd);
    for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(220,235,230,.08)'; c.lineWidth = .3; const px = g.r(x, x + bw - 6), py = g.r(by, by + bd); c.beginPath(); c.moveTo(px, py); c.lineTo(px + 6, py); c.stroke(); }
    // ships moored along the quays, nose to tail
    for (let t = by + 4; t < by + bd - 40; t += g.r(44, 54)) { cargoShip(g, x + 7, t, 38); if (g.R() < .7) cargoShip(g, x + bw - 7, t + 18, 38); }
    // the warehouse range along the far quay
    const wx = x + bw + 8;
    timber(g, wx - 4, y0 + 4, 22);
    for (let t = by; t < by + bd - 14; t += g.r(40, 52)) {
      const wd = g.r(30, 40);
      if (g.R() < .4) { ruin(g, wx, t, 20, wd); continue; }
      building(c, g, wx, t + 10, 20, wd - 10, g.r(14, 20), { wall: g.pick(['#7a5a44', '#8a6a50']), roof: '#4e5054', type: 'flat', storeys: 4, bay: 2.4, door: 4 });
      if (g.R() < .5) g.fires.push([wx + g.r(4, 16), t + g.r(6, wd - 6)]);
    }
    for (let t = by + 12; t < by + bd; t += g.r(30, 42)) crane(g, x + bw + 3, t);
    x = wx + 26;
  }
}
function timber(g, x, y, w) { // stacks of Baltic timber, the yards that burned for days
  const { c } = g;
  for (let i = 0; i < 4; i++) { const sx = x + (i % 2) * 11, sy = y + Math.floor(i / 2) * 9; building(c, g, sx, sy, 9, 6, 5, { wall: '#9a7c50', roof: '#b4945c', type: 'flat', windows: false }); }
}
function cargoShip(g, x, y, L) { // moored bow up the screen
  const { c } = g, B = 7;
  c.save(); c.translate(x, y + L / 2); c.rotate(-Math.PI / 2);
  const hull = [L * .5, 0, L * .32, B / 2, -L * .5, B / 2, -L * .5, -B / 2, L * .32, -B / 2];
  c.fillStyle = 'rgba(0,0,0,.35)'; c.save(); c.translate(-1.6, 1.2); poly(c, hull); c.fill(); c.restore();
  c.fillStyle = '#3a3836'; poly(c, hull); c.fill();
  c.fillStyle = '#5a4a3a'; c.fillRect(-L * .48, -B * .4, L * .9, B * .8);
  c.fillStyle = '#6a5a48'; for (const t of [-.38, -.18, .14, .32]) { c.fillRect(L * t - 2.6, -B * .3, 5.2, B * .6); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(L * t - 2.6, B * .2, 5.2, B * .1); c.fillStyle = '#6a5a48'; }
  c.fillStyle = '#ddd6c6'; c.fillRect(-L * .04 - 2.6, -B * .38, 5, B * .76); c.fillStyle = '#2a2a2a'; ell(c, -L * .04 + 3.6, 0, 1.2, 1.2); c.fill(); c.fillStyle = '#b3261e'; c.fillRect(-L * .04 + 3, -.5, 1.2, 1);
  c.strokeStyle = '#2a2622'; c.lineWidth = .3; for (const t of [-.28, .24]) { c.beginPath(); c.moveTo(L * t, -B * .5); c.lineTo(L * t, B * .5); c.stroke(); }
  c.restore();
}
function crane(g, x, y) {
  const { c } = g, h = 22, E = h * OB;
  c.strokeStyle = 'rgba(14,18,12,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + SUNX * h, y + SUNY * h); c.stroke();
  c.fillStyle = '#3a3430'; c.fillRect(x - 1.4, y - E, 2.8, E);
  c.fillStyle = '#4a4440'; c.fillRect(x - 2.4, y - E - 3, 4.8, 3.6);
  c.strokeStyle = '#2a2622'; c.lineWidth = .8; c.beginPath(); c.moveTo(x - 1, y - E - 2); c.lineTo(x - 16, y - E - 6 + g.r(-3, 3)); c.stroke();
  c.lineWidth = .2; c.beginPath(); c.moveTo(x - 15, y - E - 6); c.lineTo(x - 15, y - E + 4); c.stroke();
}

/* ---------- the strips ---------- */
const GROUND = {
  sea(g) { sea(g, 0, g.H); if (g.R() < .8) ship(g, g.r(60, g.W - 60), g.r(120, g.H - 120), g.R() < .4 ? 34 : 20, g.R() < .4 ? 'destroyer' : 'coaster'); if (g.R() < .5) ship(g, g.r(40, g.W - 40), g.r(60, g.H - 60), 14, 'trawler'); },
  coast(g) { coast(g, g.H * .55); },
  fields(g) { farmland(g, 0, g.H); farm(g, g.r(40, g.W - 80), g.r(100, g.H - 140)); wood(g, g.r(40, g.W - 40), g.r(60, g.H - 60), g.r(14, 24), g.r(10, 18)); },
  village(g) { farmland(g, 0, g.H); village(g, g.W / 2 + g.r(-30, 30), g.H * .52); farm(g, g.r(30, g.W - 80), g.H * .14); },
  town(g) { // a market town on the way in: the high street, the church, the railway
    const { c, W, H } = g;
    farmland(g, 0, H * .18); farmland(g, H * .84, H);
    c.fillStyle = '#959084'; c.fillRect(0, H * .18, W, H * .66);
    let y = H * .18;
    while (y < H * .84 - 30) {
      street(c, 0, y, W, 8); if (g.R() < .5) traffic(g, 0, y + 1, W, true);
      const bd = Math.min(g.r(38, 48), H * .84 - y - 10);
      let x = -g.r(0, 20);
      while (x < W) { const bw = g.r(40, 70); street(c, x, y + 8, 6, bd); if (g.R() < .08) square(g, x + 6, y + 8, bw - 6, bd); else terraceBlock(g, x + 6, y + 8, bw - 6, bd, { wall: g.pick(['#9a5a44', '#a46a50', '#d8ccb0', '#8e4a38']), h: 8 }); x += bw; }
      y += bd + 8;
    }
    street(c, 0, y, W, H * .84 - y);
    church(g, W / 2 - 20, H * .4, true);
  },
  suburb(g) { // between the wars: semis with bay windows and front gardens, a park, the railway into town
    const { c, W, H } = g;
    c.fillStyle = '#6f8a45'; c.fillRect(0, 0, W, H);
    const roofs = ['#8c4632', '#9a5038', '#7e4030', '#a35a40', '#6a4a3e'];
    const px = g.r(30, W - 150), py = 6 + 50 * Math.floor(g.r(2, (H - 220) / 50)) + 28, inPark = (x, y) => x > px - 18 && x < px + 122 && y > py - 14 && y < py + 102;
    for (let y = 6; y < H - 30; y += 50) {
      street(c, 0, y + 22, W, 7, { pave: '#a8a294', road: '#66666a' });
      if (g.R() < .4) traffic(g, 0, y + 23, W, true);
      for (const row of [0, 1]) {
        const ry = row ? y + 33 : y + 6;
        for (let t = g.r(-10, 0); t < W; t += g.r(21, 25)) {
          if (inPark(t, ry) || inPark(t + 17, ry)) continue;
          c.fillStyle = '#7a9a50'; c.fillRect(t - 1, ry - 6, 20, 22);
          c.strokeStyle = '#3a5729'; c.lineWidth = .7; c.beginPath(); c.moveTo(t - 1, ry - 6); c.lineTo(t - 1, ry + 16); c.stroke();
          building(c, g, t, ry, 17, 8, 8, { wall: g.pick(['#e8e0cc', '#ddd4bc', '#e4dcc4', '#c8a88a']), roof: g.pick(roofs), type: 'hip', storeys: 2, bay: 2.2, door: 4, chim: [.5] });
          const E = 8 * OB; c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(t + 2, ry + 8 - E * .55, 3.4, E * .55); c.fillRect(t + 11.6, ry + 8 - E * .55, 3.4, E * .55); // the bays
          c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = .3; c.beginPath(); c.moveTo(t + 8.5, ry - E); c.lineTo(t + 8.5, ry + 8); c.stroke();
          if (g.R() < .5) tree(c, t + g.r(2, 16), ry + 12, g.r(1.6, 2.6), g);
        }
      }
    }
    // a park with a pond
    c.fillStyle = '#6a8c44'; c.fillRect(px, py, 120, 100); c.strokeStyle = '#2a2a26'; c.lineWidth = .4; c.strokeRect(px, py, 120, 100);
    lane(c, [px, py + 50, px + 60, py + 40, px + 120, py + 52], 1.6, '#c4b898'); lane(c, [px + 60, py, px + 60, py + 40, px + 70, py + 100], 1.6, '#c4b898');
    c.fillStyle = '#3d6a72'; ell(c, px + 90, py + 22, 16, 9); c.fill(); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = .3; c.stroke();
    for (let i = 0; i < 16; i++) tree(c, px + g.r(4, 116), py + g.r(4, 96), g.r(2.8, 4.4), g);
    gasHolder(g, W - 50, 80, 16);
    const rx = W * .64;
    c.fillStyle = '#7d7466'; c.fillRect(rx - 7, 0, 14, H);
    for (const off of [-3, 3]) { c.strokeStyle = '#3e3328'; c.lineWidth = .35; c.beginPath(); for (let t = 0; t < H; t += 1.1) { c.moveTo(rx + off - 1.8, t); c.lineTo(rx + off + 1.8, t); } c.stroke(); c.strokeStyle = '#b0b4b6'; c.lineWidth = .25; c.beginPath(); for (const s of [-1.2, 1.2]) { c.moveTo(rx + off + s, 0); c.lineTo(rx + off + s, H); } c.stroke(); }
    train(g, rx + 3, g.r(100, H - 200));
  },
  london(g) { londonGrid(g, 0, g.H, null, { ruin: .12 }); },
  westminster(g) { // the Thames at Westminster: the bridge, the Houses of Parliament, the Abbey, the hospital across the water
    const { c, W, H } = g;
    const yc = H * .63, rw = 88, ox = W / 2 - 170;
    const nb = yc - rw / 2 - 170;
    londonGrid(g, 0, nb, null, { ruin: .06 });
    c.fillStyle = '#959084'; c.fillRect(0, nb, W, 170);
    // St James's Park: the lake, the trees, Horse Guards beside it
    c.fillStyle = '#62833f'; c.fillRect(-10, nb + 6, ox + 40, 70);
    c.fillStyle = '#3d6a72'; ell(c, ox - 30, nb + 40, 60, 10); c.fill(); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = .3; c.stroke();
    for (let i = 0; i < 26; i++) tree(c, g.r(-10, ox + 30), g.R() < .5 ? nb + g.r(10, 26) : nb + g.r(54, 72), g.r(3, 4.6), g);
    // Whitehall: government offices in Portland stone
    for (let i = 0; i < 3; i++) building(c, g, ox + 230 + i * 44, nb + 6, 38, 30, 26, { wall: '#d0c6ae', roof: '#5a5c62', type: 'flat', storeys: 5, bay: 2.2, door: 8, chim: [.2, .8] });
    lane(c, [-10, nb + 92, W + 10, nb + 92], 8, '#58585a', '#959084'); traffic(g, 0, nb + 89, W, true);
    // Parliament Square
    c.fillStyle = '#6f9046'; c.fillRect(ox + 240, nb + 100, 76, 44);
    for (let i = 0; i < 8; i++) tree(c, ox + 244 + i * 10, nb + 104, 3, g);
    const bank = thames(g, yc, rw, { bend: 3, trees: false });
    const [bt, bb] = bank(W / 2);
    abbey(g, ox + 40, bt - 150);
    westminsterPalace(g, ox + 34, bt - 66, 232);
    barges(g, ox + 50, bb - 16, 4); tug(g, W * .2, yc + 8, 1);
    bridge(g, ox + 296, bt, bb, 18);
    // the south bank: St Thomas' Hospital, its pavilions in a row
    c.fillStyle = '#959084'; c.fillRect(0, bb + 5, W, H - bb - 5);
    for (let i = 0; i < 9; i++) { const hx = ox - 76 + i * 40; building(c, g, hx, bb + 22, 28, 30, 22, { wall: '#b09474', roof: '#5a5c62', type: 'hip', storeys: 4, bay: 2.4, chim: [.2, .8] }); }
    lane(c, [-10, bb + 62, W + 10, bb + 62], 8, '#58585a', '#959084'); traffic(g, 0, bb + 59, W, true);
    if (bb + 70 < H) londonGrid(g, bb + 68, H, null, { ruin: .1 });
  },
  stpauls(g) { // the City, with St Paul's standing in the smoke
    const { c, W, H } = g;
    const x = W / 2 + 10, y = H * .6;
    londonGrid(g, 0, H, (bx, by, bw, bd) => bx + bw > x - 108 && bx < x + 108 && by + bd > y - 90 && by < y + 46, { ruin: .22 });
    for (const [bx, bw] of [[x - 150, 40], [x + 110, 50]]) building(c, g, bx, y - 70, bw, 30, 22, { wall: '#c8bea6', roof: '#5a5c62', type: 'flat', storeys: 4, bay: 2.2, chim: [.3, .7] });
    c.fillStyle = '#9a9484'; c.fillRect(x - 100, y - 80, 200, 122);
    c.fillStyle = '#62833f'; c.fillRect(x - 96, y - 76, 192, 114);
    for (let i = 0; i < 20; i++) { const tx = x - 92 + g.R() * 184, ty = g.R() < .5 ? y - 72 + g.R() * 12 : y + 26 + g.R() * 10; tree(c, tx, ty, g.r(2.6, 3.6), g); }
    stPauls(g, x, y);
  },
  towerbridge(g) { // Tower Bridge, the Tower of London, St Katharine Docks, Butler's Wharf
    const { c, W, H } = g;
    const yc = H * .62, rw = 150;
    londonGrid(g, 0, yc - rw / 2 - 120, null, { ruin: .16 });
    c.fillStyle = '#959084'; c.fillRect(0, yc - rw / 2 - 120, W, 120);
    const bank = thames(g, yc, rw, { bend: 5, ph: 2, trees: false });
    const bx = W / 2 + 70, [bt, bb] = bank(bx);
    theTower(g, W / 2 - 130, bt - 104);
    c.fillStyle = '#3f5552'; c.fillRect(bx + 20, bt - 100, 64, 44); cargoShip(g, bx + 50, bt - 98, 34);
    building(c, g, bx + 88, bt - 104, 24, 40, 18, { wall: '#8a6a50', roof: '#4e5054', type: 'flat', storeys: 4, bay: 2.4 });
    barges(g, 16, bb - 17, 5); barges(g, W - 110, bt + 6, 4); tug(g, W * .35, yc + 4, -1);
    // Butler's Wharf on the south bank
    c.fillStyle = '#959084'; c.fillRect(0, bb + 5, W, H - bb - 5);
    for (let i = 0; i < 7; i++) { const wx = 4 + i * 52; building(c, g, wx, bb + 30, 42, 24, 20, { wall: '#7a5a44', roof: '#4e5054', type: 'flat', storeys: 5, bay: 2.2, door: 6 }); }
    towerBridge(g, bx, bt, bb);
  },
  docks(g) { londonGrid(g, 0, g.H * .22, null, { ruin: .3, industry: true }); docks(g, g.H * .22, g.H * .86); londonGrid(g, g.H * .86, g.H, null, { ruin: .3, industry: true }); }
};
function train(g, x, y) { // a steam train heading into town, smoke trailing
  const { c } = g;
  for (let i = 0; i < 6; i++) { const cy = y + i * 9; c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x - 1.4 + .6, cy + .8, 2.8, 8); c.fillStyle = i === 0 ? '#1e1e1e' : '#5a3a2a'; c.fillRect(x - 1.4, cy, 2.8, 8); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x - 1.4, cy, 1, 8); }
  for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(235,235,230,' + (.5 - i * .07) + ')'; ell(c, x + i * .8, y - 2 + i * 5, 2 + i * .6, 2 + i * .6); c.fill(); }
}
GROUND.city = GROUND.london;
GROUND.river = GROUND.fields;

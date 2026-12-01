/* ===================== Squadron: art =====================
   Everything is painted in code: planes seen from above, the ground below, clouds.
   Planes are drawn nose up in a box of size L x L and cached; enemies are turned to face down when drawn. */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
}
function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), 0, 0, TAU); }
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

/* ---------- markings ---------- */
function roundel(c, x, y, r) { // RAF upper-wing roundel of 1940: blue ring, red centre
  c.fillStyle = '#25356b'; ell(c, x, y, r, r); c.fill();
  c.fillStyle = '#b3261e'; ell(c, x, y, r * .45, r * .45); c.fill();
}
function balkenkreuz(c, x, y, r, rot) { // black cross with white edges
  c.save(); c.translate(x, y); c.rotate(rot || 0);
  const a = r, b = r * .3, w = r * .14;
  c.fillStyle = '#f3f0e6';
  c.fillRect(-a - w, -b - w, (a + w) * 2, (b + w) * 2); c.fillRect(-b - w, -a - w, (b + w) * 2, (a + w) * 2);
  c.fillStyle = '#16171a';
  c.fillRect(-a, -b, a * 2, b * 2); c.fillRect(-b, -a, b * 2, a * 2);
  c.restore();
}

/* ---------- camouflage: random blobs clipped to the shape just drawn ---------- */
function camo(c, cols, n, L, rnd, size) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = cols[i % cols.length];
    const x = (rnd() - .5) * L, y = (rnd() - .5) * L, r = L * (size || .12) * (.6 + rnd());
    c.beginPath();
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, d = r * (.6 + rnd() * .6); k ? c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d) : c.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    c.closePath(); c.fill();
  }
}
// draws `shape` (a function that builds a path) filled with a base colour, camouflage and a soft light from the top left
function skin(c, shape, base, cols, L, rnd, blobs) {
  c.save(); shape(c); c.clip();
  c.fillStyle = base; c.fillRect(-L, -L, L * 2, L * 2);
  if (cols) camo(c, cols, blobs || 26, L, rnd);
  const g = c.createLinearGradient(-L * .5, -L * .5, L * .5, L * .5);
  g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
  c.fillStyle = g; c.fillRect(-L, -L, L * 2, L * 2);
  c.restore();
  shape(c); c.strokeStyle = 'rgba(10,12,10,.75)'; c.lineWidth = Math.max(1, L * .012); c.stroke();
}
function panelLines(c, L, ys) { c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = Math.max(.5, L * .005); for (const y of ys) { c.beginPath(); c.moveTo(-L * .5, y * L); c.lineTo(L * .5, y * L); c.stroke(); } }
function canopy(c, x, y, w, h) {
  const g = c.createLinearGradient(x - w, y - h, x + w, y + h);
  g.addColorStop(0, '#d6eef7'); g.addColorStop(.4, '#6f9fb6'); g.addColorStop(1, '#25414f');
  c.fillStyle = g; ell(c, x, y, w, h); c.fill();
  c.strokeStyle = 'rgba(20,25,25,.8)'; c.lineWidth = Math.max(.5, w * .12); c.stroke();
  c.strokeStyle = 'rgba(20,25,25,.5)'; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w, y); c.stroke();
}

/* ---------- the planes. Each paints into a context already centred, nose up, in an L-sized box. ---------- */
const PLANES = {
  // Supermarine Spitfire: elliptical wings, RAF dark earth and dark green
  spitfire(c, L) {
    const rnd = mulberry32(11);
    const wing = c => { c.beginPath(); c.ellipse(0, L * .02, L * .5, L * .13, 0, 0, TAU); };
    const tail = c => { c.beginPath(); c.ellipse(0, L * .38, L * .17, L * .055, 0, 0, TAU); };
    const body = c => { c.beginPath(); c.moveTo(0, -L * .42); c.bezierCurveTo(L * .07, -L * .4, L * .065, L * .1, L * .03, L * .42); c.lineTo(-L * .03, L * .42); c.bezierCurveTo(-L * .065, L * .1, -L * .07, -L * .4, 0, -L * .42); c.closePath(); };
    const COLS = ['#7a6038', '#3f4a2a'];
    skin(c, tail, '#4a5530', COLS, L, rnd, 8);
    skin(c, wing, '#4a5530', COLS, L, rnd, 30);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-L * .42, L * .02, L * .005, L * .05); c.fillRect(L * .415, L * .02, L * .005, L * .05);
    roundel(c, -L * .31, L * .03, L * .065); roundel(c, L * .31, L * .03, L * .065);
    skin(c, body, '#4a5530', COLS, L, rnd, 12);
    canopy(c, 0, -L * .02, L * .032, L * .07);
    // exhausts and the spinner
    c.fillStyle = '#2a2622'; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.fillRect(s * L * .045 - L * .006, -L * .3 + i * L * .03, L * .012, L * .018);
    c.fillStyle = '#1c1c1a'; ell(c, 0, -L * .43, L * .03, L * .035); c.fill();
  },
  // Messerschmitt Bf 109 E: squared wing tips, splinter camouflage, a yellow nose
  bf109(c, L) {
    const rnd = mulberry32(22);
    const wing = c => { c.beginPath(); c.moveTo(-L * .48, L * .0); c.lineTo(-L * .46, -L * .06); c.lineTo(-L * .06, -L * .12); c.lineTo(L * .06, -L * .12); c.lineTo(L * .46, -L * .06); c.lineTo(L * .48, L * .0); c.lineTo(L * .46, L * .05); c.lineTo(-L * .46, L * .05); c.closePath(); };
    const tail = c => { c.beginPath(); c.moveTo(-L * .17, L * .38); c.lineTo(-L * .15, L * .32); c.lineTo(L * .15, L * .32); c.lineTo(L * .17, L * .38); c.lineTo(L * .15, L * .42); c.lineTo(-L * .15, L * .42); c.closePath(); };
    const body = c => { c.beginPath(); c.moveTo(0, -L * .44); c.bezierCurveTo(L * .07, -L * .42, L * .06, L * .1, L * .025, L * .44); c.lineTo(-L * .025, L * .44); c.bezierCurveTo(-L * .06, L * .1, -L * .07, -L * .42, 0, -L * .44); c.closePath(); };
    const COLS = ['#3d4a3a', '#5e6b58'];
    skin(c, tail, '#56604e', COLS, L, rnd, 6);
    skin(c, wing, '#56604e', COLS, L, rnd, 24);
    balkenkreuz(c, -L * .32, -L * .03, L * .055); balkenkreuz(c, L * .32, -L * .03, L * .055);
    skin(c, body, '#56604e', COLS, L, rnd, 10);
    c.save(); body(c); c.clip(); c.fillStyle = '#e8c23a'; c.fillRect(-L * .1, -L * .46, L * .2, L * .13); c.restore();
    canopy(c, 0, -L * .06, L * .03, L * .07);
    c.fillStyle = '#1c1c1a'; ell(c, 0, -L * .44, L * .025, L * .03); c.fill();
  },
  // Junkers Ju 87 Stuka: cranked wings, long glasshouse canopy
  ju87(c, L) {
    const rnd = mulberry32(33);
    const wing = c => { c.beginPath(); c.moveTo(-L * .5, -L * .02); c.lineTo(-L * .2, -L * .08); c.lineTo(-L * .06, -L * .12); c.lineTo(L * .06, -L * .12); c.lineTo(L * .2, -L * .08); c.lineTo(L * .5, -L * .02); c.lineTo(L * .48, L * .06); c.lineTo(L * .2, L * .04); c.lineTo(-L * .2, L * .04); c.lineTo(-L * .48, L * .06); c.closePath(); };
    const tail = c => { c.beginPath(); c.moveTo(-L * .19, L * .34); c.lineTo(L * .19, L * .34); c.lineTo(L * .17, L * .42); c.lineTo(-L * .17, L * .42); c.closePath(); };
    const body = c => { c.beginPath(); c.moveTo(0, -L * .42); c.bezierCurveTo(L * .08, -L * .4, L * .07, L * .1, L * .03, L * .42); c.lineTo(-L * .03, L * .42); c.bezierCurveTo(-L * .07, L * .1, -L * .08, -L * .4, 0, -L * .42); c.closePath(); };
    const COLS = ['#3b4636', '#59634f'];
    skin(c, tail, '#4d5644', COLS, L, rnd, 6);
    skin(c, wing, '#4d5644', COLS, L, rnd, 26);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = L * .008; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * L * .2, -L * .08); c.lineTo(s * L * .2, L * .04); c.stroke(); }
    balkenkreuz(c, -L * .36, -L * .01, L * .05); balkenkreuz(c, L * .36, -L * .01, L * .05);
    skin(c, body, '#4d5644', COLS, L, rnd, 10);
    canopy(c, 0, -L * .03, L * .035, L * .13);
    // fixed undercarriage spats
    c.fillStyle = '#3a4234'; for (const s of [-1, 1]) { ell(c, s * L * .14, -L * .1, L * .025, L * .06); c.fill(); }
    c.fillStyle = '#1c1c1a'; ell(c, 0, -L * .42, L * .03, L * .03); c.fill();
  },
  // Messerschmitt Bf 110: twin engines on the wings, long canopy, twin fins
  bf110(c, L) {
    const rnd = mulberry32(55);
    const wing = c => { c.beginPath(); c.moveTo(-L * .49, L * .02); c.quadraticCurveTo(-L * .49, -L * .05, -L * .4, -L * .06); c.lineTo(-L * .06, -L * .1); c.lineTo(L * .06, -L * .1); c.lineTo(L * .4, -L * .06); c.quadraticCurveTo(L * .49, -L * .05, L * .49, L * .02); c.lineTo(L * .3, L * .06); c.lineTo(-L * .3, L * .06); c.closePath(); };
    const tail = c => { c.beginPath(); c.rect(-L * .17, L * .36, L * .34, L * .06); };
    const body = c => { c.beginPath(); c.moveTo(0, -L * .42); c.bezierCurveTo(L * .055, -L * .41, L * .05, L * .1, L * .02, L * .42); c.lineTo(-L * .02, L * .42); c.bezierCurveTo(-L * .05, L * .1, -L * .055, -L * .41, 0, -L * .42); c.closePath(); };
    const COLS = ['#4a5548', '#6c7466', '#3c463b'];
    skin(c, tail, '#5c6658', COLS, L, rnd, 6);
    c.fillStyle = '#3a4238'; for (const s of [-1, 1]) { rr(c, s * L * .17 - L * .02, L * .33, L * .04, L * .12, L * .01); c.fill(); }
    skin(c, wing, '#5c6658', COLS, L, rnd, 30);
    balkenkreuz(c, -L * .4, -L * .01, L * .045); balkenkreuz(c, L * .4, -L * .01, L * .045);
    for (const s of [-1, 1]) {
      const nac = c => { c.beginPath(); c.ellipse(s * L * .19, -L * .08, L * .045, L * .14, 0, 0, TAU); };
      skin(c, nac, '#5c6658', COLS, L, rnd, 4);
      c.fillStyle = '#e8c23a'; ell(c, s * L * .19, -L * .21, L * .03, L * .02); c.fill();
      c.fillStyle = '#1c1c1a'; ell(c, s * L * .19, -L * .225, L * .018, L * .018); c.fill();
    }
    skin(c, body, '#5c6658', COLS, L, rnd, 10);
    canopy(c, 0, -L * .14, L * .03, L * .12);
    c.fillStyle = '#1c1c1a'; for (const s of [-1, 1]) c.fillRect(s * L * .012 - L * .004, -L * .44, L * .008, L * .05);
  },
  // Focke-Wulf Fw 200 Condor: the giant. Four engines, long straight wings. Its guns are drawn by the game, so they can be shot off.
  fw200(c, L) {
    const rnd = mulberry32(66);
    const wing = c => { c.beginPath(); c.moveTo(-L * .49, L * .03); c.quadraticCurveTo(-L * .5, -L * .02, -L * .44, -L * .03); c.lineTo(-L * .06, -L * .09); c.lineTo(L * .06, -L * .09); c.lineTo(L * .44, -L * .03); c.quadraticCurveTo(L * .5, -L * .02, L * .49, L * .03); c.lineTo(L * .2, L * .08); c.lineTo(-L * .2, L * .08); c.closePath(); };
    const tail = c => { c.beginPath(); c.moveTo(-L * .16, L * .43); c.quadraticCurveTo(-L * .17, L * .38, -L * .1, L * .37); c.lineTo(L * .1, L * .37); c.quadraticCurveTo(L * .17, L * .38, L * .16, L * .43); c.closePath(); };
    const body = c => { c.beginPath(); c.moveTo(0, -L * .44); c.bezierCurveTo(L * .055, -L * .43, L * .055, L * .1, L * .018, L * .46); c.lineTo(-L * .018, L * .46); c.bezierCurveTo(-L * .055, L * .1, -L * .055, -L * .43, 0, -L * .44); c.closePath(); };
    const COLS = ['#323d30', '#4b5646'];
    skin(c, tail, '#414c3d', COLS, L, rnd, 8);
    skin(c, wing, '#414c3d', COLS, L, rnd, 60);
    panelLines(c, L, []);
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = L * .003; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * L * .06, L * .02); c.lineTo(s * L * .46, L * .0); c.stroke(); }
    balkenkreuz(c, -L * .4, L * .0, L * .03); balkenkreuz(c, L * .4, L * .0, L * .03);
    for (const x of [-.27, -.13, .13, .27]) {
      const nac = c => { c.beginPath(); c.ellipse(x * L, -L * .07, L * .026, L * .085, 0, 0, TAU); };
      skin(c, nac, '#414c3d', COLS, L, rnd, 3);
      c.fillStyle = '#1c1c1a'; ell(c, x * L, -L * .155, L * .014, L * .014); c.fill();
    }
    skin(c, body, '#414c3d', COLS, L, rnd, 20);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = L * .003; for (let y = -.3; y < .4; y += .07) { c.beginPath(); c.moveTo(-L * .04, y * L); c.lineTo(L * .04, y * L); c.stroke(); }
    canopy(c, 0, -L * .35, L * .022, L * .04);
    balkenkreuz(c, 0, L * .3, L * .022);
  },
  // Heinkel He 111: long tapered wings, two engines, glazed nose
  he111(c, L) {
    const rnd = mulberry32(44);
    const wing = c => { c.beginPath(); c.moveTo(-L * .5, L * .04); c.quadraticCurveTo(-L * .48, -L * .02, -L * .3, -L * .05); c.lineTo(-L * .06, -L * .1); c.lineTo(L * .06, -L * .1); c.lineTo(L * .3, -L * .05); c.quadraticCurveTo(L * .48, -L * .02, L * .5, L * .04); c.lineTo(L * .3, L * .08); c.lineTo(-L * .3, L * .08); c.closePath(); };
    const tail = c => { c.beginPath(); c.ellipse(0, L * .4, L * .14, L * .045, 0, 0, TAU); };
    const body = c => { c.beginPath(); c.moveTo(0, -L * .36); c.bezierCurveTo(L * .07, -L * .36, L * .065, L * .1, L * .025, L * .44); c.lineTo(-L * .025, L * .44); c.bezierCurveTo(-L * .065, L * .1, -L * .07, -L * .36, 0, -L * .36); c.closePath(); };
    const COLS = ['#3c4838', '#5b6553'];
    skin(c, tail, '#4f5947', COLS, L, rnd, 6);
    skin(c, wing, '#4f5947', COLS, L, rnd, 34);
    balkenkreuz(c, -L * .38, L * .02, L * .04); balkenkreuz(c, L * .38, L * .02, L * .04);
    for (const s of [-1, 1]) { // engines
      const nac = c => { c.beginPath(); c.ellipse(s * L * .17, -L * .07, L * .04, L * .12, 0, 0, TAU); };
      skin(c, nac, '#4f5947', COLS, L, rnd, 4);
      c.fillStyle = '#1c1c1a'; ell(c, s * L * .17, -L * .19, L * .02, L * .02); c.fill();
    }
    skin(c, body, '#4f5947', COLS, L, rnd, 10);
    // the glazed nose
    const g = c.createRadialGradient(-L * .01, -L * .33, L * .005, 0, -L * .31, L * .07);
    g.addColorStop(0, '#e2f2f8'); g.addColorStop(.5, '#7aa6ba'); g.addColorStop(1, '#2c4855');
    c.fillStyle = g; ell(c, 0, -L * .31, L * .065, L * .065); c.fill();
    c.strokeStyle = 'rgba(20,25,25,.6)'; c.lineWidth = L * .006;
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * L * .022, -L * .37); c.lineTo(i * L * .022, -L * .25); c.stroke(); }
    canopy(c, 0, -L * .17, L * .025, L * .04);
    panelLines(c, L, []);
  }
};
// one cached sprite per plane type and pixel size
const spriteCache = {};
function planeSprite(type, px) {
  const k = type + ':' + px;
  if (spriteCache[k]) return spriteCache[k];
  const cv = mkCanvas(px, px), c = cv.getContext('2d');
  c.translate(px / 2, px / 2); c.lineJoin = 'round';
  PLANES[type](c, px * .98);
  // its shadow: the same outline, solid black
  const sh = mkCanvas(px, px), s2 = sh.getContext('2d');
  s2.drawImage(cv, 0, 0); s2.globalCompositeOperation = 'source-in'; s2.fillStyle = '#000'; s2.fillRect(0, 0, px, px);
  return (spriteCache[k] = { img: cv, shadow: sh });
}

/* ---------- the ground: painted in tall strips, one per part of the route ---------- */
// kind: sea, coast, fields, town, river, city
function paintGround(c, W, H, kind, seed, k) {
  const rnd = mulberry32(seed);
  const R = (a, b) => a + rnd() * (b - a);
  const sea = (y0, y1) => {
    c.fillStyle = '#28596a'; c.fillRect(0, y0, W, y1 - y0);
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1.2 * k;
    for (let i = 0; i < 70 * (y1 - y0) / H; i++) { const x = R(0, W), y = R(y0, y1), w = R(6, 16) * k; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 2 * k, x + w, y); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 18; i++) { ell(c, R(0, W), R(y0, y1), R(30, 90) * k, R(10, 30) * k); c.fill(); }
  };
  const fields = (y0, y1, town) => {
    c.fillStyle = '#5f7a3c'; c.fillRect(0, y0, W, y1 - y0);
    const greens = ['#6b8a42', '#5a7637', '#7d9a4e', '#8fa35a', '#a9a35a', '#c2b26a', '#6f8040', '#53703a'];
    // a patchwork of fields with hedges
    let y = y0 - R(0, 40) * k;
    while (y < y1) {
      const rh = R(40, 90) * k; let x = -R(0, 30) * k;
      while (x < W) {
        const fw = R(40, 110) * k, sk = R(-8, 8) * k;
        c.fillStyle = greens[(rnd() * greens.length) | 0];
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + fw, y + sk); c.lineTo(x + fw + sk, y + rh); c.lineTo(x + sk, y + rh + sk * .5); c.closePath(); c.fill();
        // furrows in some fields
        if (rnd() < .4) { c.strokeStyle = 'rgba(0,0,0,.07)'; c.lineWidth = 1 * k; for (let f = 4 * k; f < fw; f += 5 * k) { c.beginPath(); c.moveTo(x + f, y + 2 * k); c.lineTo(x + f + sk, y + rh - 2 * k); c.stroke(); } }
        c.strokeStyle = '#3d5426'; c.lineWidth = 2.2 * k; c.stroke();
        x += fw;
      }
      y += rh;
    }
    // trees along hedges and in small woods
    for (let i = 0; i < 26; i++) {
      const wx = R(0, W), wy = R(y0, y1), n = rnd() < .2 ? 14 : 3;
      for (let j = 0; j < n; j++) { const tx = wx + R(-24, 24) * k * (n > 3), ty = wy + R(-18, 18) * k * (n > 3), r = R(3.5, 6) * k; c.fillStyle = 'rgba(0,0,0,.25)'; ell(c, tx + 2 * k, ty + 3 * k, r, r * .8); c.fill(); c.fillStyle = rnd() < .5 ? '#2f4a22' : '#3b5a28'; ell(c, tx, ty, r, r); c.fill(); }
    }
    // a lane winding through
    c.strokeStyle = '#b8a67a'; c.lineWidth = 3 * k; c.beginPath();
    let lx = R(W * .2, W * .8); c.moveTo(lx, y0);
    for (let yy = y0; yy <= y1; yy += 40 * k) { lx = clamp(lx + R(-30, 30) * k, 10 * k, W - 10 * k); c.lineTo(lx, yy); }
    c.stroke();
    if (town) for (let i = 0; i < town; i++) village(R(30, W - 30) * 1, R(y0 + 40 * k, y1 - 40 * k));
  };
  const house = (x, y, w, h, roof) => {
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + 2 * k, y + 2 * k, w, h);
    c.fillStyle = roof; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y, w, h / 2);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .8 * k; c.strokeRect(x, y, w, h);
  };
  const village = (x, y) => {
    const roofs = ['#8e3b2c', '#7a4a3a', '#5e5550', '#9a5a40'];
    c.fillStyle = '#9c8f6a'; c.fillRect(x - 30 * k, y - 1.5 * k, 60 * k, 3 * k); c.fillRect(x - 1.5 * k, y - 26 * k, 3 * k, 52 * k);
    for (let i = 0; i < 12; i++) { const hx = x + R(-28, 24) * k, hy = y + R(-24, 20) * k; house(hx, hy, R(5, 9) * k, R(5, 8) * k, roofs[(rnd() * roofs.length) | 0]); }
    // a church
    house(x + 6 * k, y + 6 * k, 6 * k, 16 * k, '#6d6a66'); house(x + 5 * k, y + 20 * k, 8 * k, 6 * k, '#6d6a66');
  };
  const city = (y0, y1) => {
    // street grid with blocks of terraced houses, the odd park and larger building
    c.fillStyle = '#6e685e'; c.fillRect(0, y0, W, y1 - y0);
    const roofs = ['#7d6e62', '#8a5a48', '#6b6560', '#9a8c7a', '#74584a', '#857a6c'];
    let y = y0 - R(0, 30) * k;
    while (y < y1) {
      const bh = R(46, 70) * k; let x = -R(0, 40) * k;
      while (x < W) {
        const bw = R(50, 96) * k, gx = x + 4 * k, gy = y + 4 * k, gw = bw - 8 * k, gh = bh - 8 * k, r = rnd();
        if (r < .1) { // a park
          c.fillStyle = '#56713f'; c.fillRect(gx, gy, gw, gh);
          for (let i = 0; i < 6; i++) { c.fillStyle = '#3b5a28'; ell(c, gx + R(4, gw / k - 4) * k, gy + R(4, gh / k - 4) * k, 4 * k, 4 * k); c.fill(); }
        } else if (r < .2) { // a big building: warehouse, station or office
          c.fillStyle = '#5a554e'; c.fillRect(gx, gy, gw, gh);
          house(gx + 3 * k, gy + 3 * k, gw - 6 * k, gh - 6 * k, rnd() < .5 ? '#6f6a64' : '#7c6a58');
          c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1 * k; for (let f = gx + 8 * k; f < gx + gw - 6 * k; f += 8 * k) { c.beginPath(); c.moveTo(f, gy + 4 * k); c.lineTo(f, gy + gh - 4 * k); c.stroke(); }
        } else { // two terraces back to back, with yards between
          c.fillStyle = '#7f7868'; c.fillRect(gx, gy, gw, gh);
          const th = Math.min(13 * k, gh * .32), col = roofs[(rnd() * roofs.length) | 0];
          house(gx, gy, gw, th, col); house(gx, gy + gh - th, gw, th, roofs[(rnd() * roofs.length) | 0]);
          c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = .8 * k;
          for (let f = gx + 6 * k; f < gx + gw; f += 6 * k) { c.beginPath(); c.moveTo(f, gy); c.lineTo(f, gy + th); c.moveTo(f, gy + gh - th); c.lineTo(f, gy + gh); c.stroke(); }
          if (rnd() < .5) { c.fillStyle = '#5d7445'; c.fillRect(gx + 4 * k, gy + th + 3 * k, gw - 8 * k, gh - th * 2 - 6 * k); }
        }
        x += bw;
      }
      y += bh;
    }
    // bomb damage from earlier raids: dark scorched patches
    for (let i = 0; i < 5; i++) { const fx = R(0, W), fy = R(y0, y1); const g = c.createRadialGradient(fx, fy, 0, fx, fy, R(14, 26) * k); g.addColorStop(0, 'rgba(30,20,15,.65)'); g.addColorStop(1, 'rgba(30,20,15,0)'); c.fillStyle = g; c.fillRect(fx - 30 * k, fy - 30 * k, 60 * k, 60 * k); }
  };
  const river = (y0, y1, wide) => {
    c.strokeStyle = '#2b5866'; c.lineWidth = wide * k; c.lineCap = 'round'; c.beginPath();
    let rx = R(W * .3, W * .7); c.moveTo(rx, y0);
    for (let yy = y0; yy <= y1 + 40 * k; yy += 50 * k) { rx = clamp(rx + R(-50, 50) * k, 40 * k, W - 40 * k); c.lineTo(rx, yy); }
    c.stroke(); c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = wide * k * .3; c.stroke(); c.lineCap = 'butt';
  };
  if (kind === 'sea') sea(0, H);
  else if (kind === 'coast') {
    // fields above, the white cliffs, the Channel below (we fly up, from the sea towards land)
    const cy = H * .55;
    fields(0, cy, 1);
    sea(cy, H);
    c.fillStyle = '#e9e6dc'; c.beginPath(); c.moveTo(0, cy - 6 * k);
    for (let x = 0; x <= W; x += 12 * k) c.lineTo(x, cy + R(-4, 8) * k);
    c.lineTo(W, cy + 26 * k); for (let x = W; x >= 0; x -= 12 * k) c.lineTo(x, cy + 18 * k + R(-3, 6) * k); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(0, cy + 16 * k, W, 4 * k);
    c.fillStyle = 'rgba(255,255,255,.4)'; for (let x = 0; x < W; x += 6 * k) c.fillRect(x, cy + 26 * k + R(0, 4) * k, 4 * k, 1.5 * k); // surf
  }
  else if (kind === 'fields') fields(0, H, 0);
  else if (kind === 'town') fields(0, H, 3);
  else if (kind === 'river') { fields(0, H, 1); river(0, H, 26); }
  else if (kind === 'suburb') { fields(0, H, 0); city(0, H * .42); for (let i = 0; i < 4; i++) village(R(30, W - 30), R(H * .5, H - 40 * k)); }
  else if (kind === 'city') { city(0, H); river(0, H, 34); }
  if (kind !== 'sea') { c.fillStyle = kind === 'city' ? '#5a554d' : '#3d5426'; c.fillRect(0, 0, W, 7 * k); c.fillStyle = kind === 'city' ? '#77716a' : '#b8a67a'; c.fillRect(0, 1.5 * k, W, 4 * k); }
}

/* ---------- clouds: soft puffs, cached in a few shapes ---------- */
function paintCloud(c, w, h, seed) {
  const rnd = mulberry32(seed);
  for (let i = 0; i < 16; i++) {
    const x = w * (.18 + rnd() * .64), y = h * (.3 + rnd() * .4), r = Math.min(w, h) * (.18 + rnd() * .2);
    const g = c.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.6, 'rgba(236,240,244,.75)'); g.addColorStop(1, 'rgba(220,226,232,0)');
    c.fillStyle = g; ell(c, x, y, r, r); c.fill();
  }
}

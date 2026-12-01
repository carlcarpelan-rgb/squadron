/* ===================== Squadron: art =====================
   Everything is painted in code: planes seen from above, the ground below, clouds.
   Planes are drawn nose up in a box of size L x L and cached; enemies are turned to face down when drawn. */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function shade(col, f) { // lighter (f > 0) or darker (f < 0); takes #rrggbb or rgb(...)
  let r, g, b;
  if (col[0] === '#') { const n = parseInt(col.slice(1), 16); r = n >> 16; g = n >> 8 & 255; b = n & 255; }
  else { const m = col.match(/\d+(\.\d+)?/g).map(Number); r = m[0]; g = m[1]; b = m[2]; }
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

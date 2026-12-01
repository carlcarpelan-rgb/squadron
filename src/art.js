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
function poly(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); }
function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), 0, 0, TAU); }
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

function paintCloud(c, w, h, seed) { // a cumulus seen from above: soft puffs, lit on top, grey in their hollows
  const R = mulberry32(seed), m = Math.min(w, h), puffs = [];
  for (let i = 0; i < 34; i++) { const a = R() * TAU, d = Math.sqrt(R()); puffs.push([w * .5 + Math.cos(a) * d * w * .34, h * .5 + Math.sin(a) * d * h * .3, m * (.08 + R() * .14)]); }
  puffs.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1]));
  for (const [x, y, r] of puffs) { // the shaded side first, offset away from the sun
    const g = c.createRadialGradient(x + r * .25, y + r * .3, 0, x + r * .25, y + r * .3, r * 1.15);
    g.addColorStop(0, 'rgba(176,186,198,.55)'); g.addColorStop(.7, 'rgba(170,180,194,.3)'); g.addColorStop(1, 'rgba(170,180,194,0)');
    c.fillStyle = g; c.fillRect(x - r * 1.2, y - r * 1.2, r * 2.8, r * 2.8);
  }
  for (const [x, y, r] of puffs) { // then the lit tops
    const g = c.createRadialGradient(x - r * .25, y - r * .3, 0, x - r * .1, y - r * .1, r);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(244,246,248,.55)'); g.addColorStop(1, 'rgba(236,240,244,0)');
    c.fillStyle = g; c.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4);
  }
}

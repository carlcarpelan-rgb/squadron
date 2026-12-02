/* ===================== Squadron: what is on the ground, drawn =====================
   Guns, ships and forts are painted once, in detail, into canvases of their own (light from the top left,
   shadows to the bottom right, as on the ground and the planes), then turned and placed each frame.
   The parts that move (a gun turning to follow you) are drawn on top, each frame.
   Everything is drawn larger than the part you can hit: it should look like a gun position,
   and still be hard to hit. Units are game units; the painters work at any scale. */

const GA = {}; // the painted canvases, by kind and scale
let gaTheme = 'green'; // what the earth looks like where the painting is done: 'green' or 'sand'
const THEMES = {
  green: { berm: '#58603f', patch: ['rgba(122,104,72,.55)', 'rgba(70,84,46,.6)'], speck: ['rgba(40,52,26,.5)', 'rgba(130,140,86,.45)', 'rgba(150,130,92,.35)', 'rgba(24,28,16,.4)'], floor: '#4b4535', net: 'rgba(58,72,40,.62)', netd: ['rgba(110,118,70,.5)', 'rgba(40,50,28,.55)'] },
  sand: { berm: '#bba070', patch: ['rgba(150,120,80,.5)', 'rgba(222,198,150,.55)'], speck: ['rgba(120,96,60,.45)', 'rgba(232,212,170,.4)', 'rgba(170,140,96,.4)', 'rgba(90,70,44,.3)'], floor: '#8c7350', net: 'rgba(168,140,96,.66)', netd: ['rgba(200,176,130,.5)', 'rgba(120,96,64,.5)'] }
};
const TH = () => THEMES[gaTheme] || THEMES.green;
// a canvas hw x hh units either side of its centre, painted by paint(c) with c in units
function gaSprite(key, hw, hh, k, paint) {
  const id = key + ':' + k.toFixed(3);
  if (GA[id]) return GA[id];
  const cv = mkCanvas(Math.ceil(2 * hw * k), Math.ceil(2 * hh * k)), c = cv.getContext('2d');
  c.translate(hw * k, hh * k); c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round';
  paint(c);
  return (GA[id] = { cv, hw, hh });
}
function gaDraw(sp, x, y, rot, k, alpha) {
  cx.save(); cx.translate(x * k, y * k); cx.rotate(rot); if (alpha != null) cx.globalAlpha = alpha;
  cx.drawImage(sp.cv, -sp.hw * k, -sp.hh * k, 2 * sp.hw * k, 2 * sp.hh * k); cx.restore();
}

/* ---------- small things everything is built from ---------- */
const ringPath = (c, r0, r1) => { c.beginPath(); c.arc(0, 0, r1, 0, TAU); c.arc(0, 0, r0, 0, TAU, true); };
// light from the top left across a shape r units around: rev for a slope that faces the other way
function litGrad(c, r, a, rev) {
  const g = c.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, rev ? 'rgba(0,0,0,' + a + ')' : 'rgba(255,250,228,' + a + ')'); g.addColorStop(.5, 'rgba(0,0,0,0)');
  g.addColorStop(1, rev ? 'rgba(255,250,228,' + a * .7 + ')' : 'rgba(0,0,0,' + a * 1.2 + ')'); return g;
}
function speckle(c, R, n, r, cols, clip) { // grass, grit, wear
  c.save(); if (clip) { clip(); c.clip(); }
  for (let i = 0; i < n; i++) { c.fillStyle = cols[(R() * cols.length) | 0]; const s = r * (.5 + R()); c.fillRect((R() - .5) * 2 * clip.r, (R() - .5) * 2 * clip.r, s, s); }
  c.restore();
}
// a ring of earth thrown up round a pit: lit outside at the top left, inside at the bottom right, grass on it
function wobble(c, R, r, amp) { // a not-quite-round outline, as earth is shovelled
  const p1 = R() * TAU, p2 = R() * TAU, a1 = amp * (.6 + R() * .6), a2 = amp * (.3 + R() * .4); c.beginPath();
  for (let i = 0; i <= 64; i++) { const t = i / 64 * TAU, rr2 = r * (1 + a1 * Math.sin(3 * t + p1) + a2 * Math.sin(7 * t + p2)); c.lineTo(Math.cos(t) * rr2, Math.sin(t) * rr2); }
  c.closePath();
}
function berm(c, R, r0, r1) { // earth thrown up round a pit, turfed over: lit outside at the top left, inside at the bottom right
  const seed = R() * 1e6, out = () => wobble(c, mulberry32(seed), r1, .05), inn = () => wobble(c, mulberry32(seed + 1), r0, .025);
  const both = () => { out(); const p = new Path2D(); void p; };
  c.save(); out(); c.clip();
  const th = TH(); c.fillStyle = th.berm; c.fillRect(-r1, -r1, 2 * r1, 2 * r1);
  for (let i = 0; i < 26; i++) { c.fillStyle = th.patch[R() < .55 ? 0 : 1]; ell(c, (R() - .5) * 2 * r1, (R() - .5) * 2 * r1, 2 + R() * 5, 1.5 + R() * 3.5); c.fill(); } // bare earth and thicker grass
  speckle(c, R, Math.round(r1 * r1 * 1.4), .45, th.speck, Object.assign(() => out(), { r: r1 }));
  c.fillStyle = litGrad(c, r1, .42); c.fillRect(-r1, -r1, 2 * r1, 2 * r1); // the outer slope
  inn(); c.save(); c.clip(); c.fillStyle = litGrad(c, r1, .5, true); c.fillRect(-r1, -r1, 2 * r1, 2 * r1); c.restore(); // the inner slope faces the other way
  c.restore();
  out(); c.strokeStyle = 'rgba(20,24,12,.35)'; c.lineWidth = .5; c.stroke();
  void both;
}
function sandbags(c, R, r, n, w, h) { // a course of sandbags round the inside of a pit
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + R() * .05, x = Math.cos(a) * r, y = Math.sin(a) * r, t = R();
    c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2);
    c.fillStyle = 'rgb(' + (168 + t * 26 | 0) + ',' + (152 + t * 22 | 0) + ',' + (112 + t * 16 | 0) + ')'; rr(c, -w / 2, -h / 2, w, h, h * .45); c.fill();
    c.strokeStyle = 'rgba(40,32,20,.45)'; c.lineWidth = .25; c.stroke();
    c.fillStyle = 'rgba(255,250,230,.25)'; rr(c, -w / 2 + .3, -h / 2 + .2, w - .6, h * .35, h * .2); c.fill();
    c.restore();
  }
}
function crew(c, x, y, a, col) { // a man seen from above: shoulders, and his helmet
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = 'rgba(0,0,0,.25)'; ell(c, .4, .5, 1.5, .95); c.fill();
  c.fillStyle = col || '#5a6250'; ell(c, 0, 0, 1.45, .85); c.fill();
  c.fillStyle = '#454c3e'; ell(c, .1, 0, .75, .75); c.fill();
  c.fillStyle = 'rgba(255,255,240,.35)'; ell(c, -.15, -.2, .3, .25); c.fill();
  c.restore();
}
function ammoBox(c, x, y, a, col) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-1.1, -.6, 2.8, 1.9);
  c.fillStyle = col || '#5c5a3a'; c.fillRect(-1.4, -.9, 2.8, 1.8);
  c.fillStyle = 'rgba(255,255,230,.25)'; c.fillRect(-1.4, -.9, 2.8, .4);
  c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .2; c.strokeRect(-1.4, -.9, 2.8, 1.8);
  c.restore();
}
function shellRack(c, x, y, a, n) { // shells standing ready, brass with grey tips
  c.save(); c.translate(x, y); c.rotate(a);
  for (let i = 0; i < n; i++) { c.fillStyle = '#b8954a'; ell(c, i * 1.1, 0, .45, .45); c.fill(); c.fillStyle = '#6a6c66'; ell(c, i * 1.1, 0, .22, .22); c.fill(); }
  c.restore();
}
function camoNet(c, R, x, y, rx, ry, a) { // a net with scrim, thrown over part of a position
  c.save(); c.translate(x, y); c.rotate(a);
  const pts = []; for (let i = 0; i < 12; i++) { const t = i / 12 * TAU, d = .75 + R() * .4; pts.push(Math.cos(t) * rx * d, Math.sin(t) * ry * d); }
  c.fillStyle = TH().net; poly(c, pts); c.fill();
  c.save(); poly(c, pts); c.clip();
  c.strokeStyle = 'rgba(20,26,14,.45)'; c.lineWidth = .18; c.beginPath();
  for (let d = -rx - ry; d < rx + ry; d += 1.1) { c.moveTo(d, -ry); c.lineTo(d + ry * 2, ry); c.moveTo(d, ry); c.lineTo(d + ry * 2, -ry); } c.stroke();
  for (let i = 0; i < 14; i++) { c.fillStyle = TH().netd[R() < .5 ? 0 : 1]; ell(c, (R() - .5) * rx * 1.6, (R() - .5) * ry * 1.6, .6 + R() * 1.2, .4 + R() * .8); c.fill(); }
  c.restore(); c.restore();
}
function concrete(c, path, r, R, base) { // a cast concrete surface: shuttering marks, stains, lit from the top left
  c.save(); path(); c.clip();
  c.fillStyle = base || '#8f8b81'; c.fillRect(-r, -r, 2 * r, 2 * r);
  c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = .25; c.beginPath(); for (let y = -r; y < r; y += 2.2) { c.moveTo(-r, y); c.lineTo(r, y); } c.stroke();
  for (let i = 0; i < r * 2; i++) { c.fillStyle = R() < .5 ? 'rgba(40,36,28,.12)' : 'rgba(255,255,240,.08)'; ell(c, (R() - .5) * 2 * r, (R() - .5) * 2 * r, 1 + R() * 3, .6 + R() * 2); c.fill(); }
  c.fillStyle = litGrad(c, r, .22); c.fillRect(-r, -r, 2 * r, 2 * r);
  c.restore();
}

/* ---------- the positions, painted once ---------- */
// light flak: a 2 cm Flakvierling in a pit, sandbagged, its crew and ammunition round it
function paintFlakPit(c) {
  const R = mulberry32(2038);
  c.fillStyle = 'rgba(10,14,8,.22)'; ell(c, 1.5, 2, 20.5, 20.5); c.fill();
  berm(c, R, 11.5, 19.5);
  c.fillStyle = TH().floor; ell(c, 0, 0, 11.6, 11.6); c.fill();
  speckle(c, R, 140, .5, ['rgba(90,80,60,.6)', 'rgba(30,26,20,.4)', 'rgba(120,110,80,.35)'], Object.assign(() => { c.beginPath(); c.arc(0, 0, 11.5, 0, TAU); }, { r: 12 }));
  c.fillStyle = 'rgba(0,0,0,.28)'; ringPath(c, 9.5, 11.6); c.fill(); // the shadow of the wall on the floor
  sandbags(c, R, 12.2, 26, 3.2, 1.9);
  ammoBox(c, -7.5, -4.5, .4); ammoBox(c, -6.8, -1.4, .3); ammoBox(c, 6, 7.4, -.6, '#4f5536');
  shellRack(c, 3, -8.4, .15, 4);
  crew(c, -5, 6.6, -.8); crew(c, 7.6, -3.6, 2.4);
  camoNet(c, R, 11, -11, 9, 5, -.75);
}
// a 3.7 cm gun on a concrete tower: a long shadow, a parapet round the platform
function paintFlakTower(c) {
  const R = mulberry32(37);
  c.fillStyle = 'rgba(10,14,8,.32)'; poly(c, [-11, -11, 11, -11, 19, -3, 19, 19, -3, 19, -11, 11]); c.fill();
  const box = () => { c.beginPath(); rr(c, -11.5, -11.5, 23, 23, 2.2); };
  concrete(c, box, 13, R, '#9a968b'); box(); c.strokeStyle = 'rgba(20,20,16,.6)'; c.lineWidth = .5; c.stroke();
  c.fillStyle = '#6e6b62'; rr(c, -9, -9, 18, 18, 1.5); c.fill(); // the well of the platform
  c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-9, -9, 18, 2); c.fillRect(-9, -9, 2, 18);
  ammoBox(c, -6.4, 6, 0); ammoBox(c, 6, 6.4, 0); shellRack(c, -6.6, -6.4, 0, 3);
  crew(c, 6.2, -5.6, 2.3);
  c.fillStyle = 'rgba(255,250,230,.2)'; c.fillRect(-11.5, -11.5, 23, 1.2); // the lit edge of the parapet
}
// the 88: an eight-sided pit lined with timber, niches for the ammunition, the gun on its cross
function paintHeavyPit(c) {
  const R = mulberry32(88);
  c.fillStyle = 'rgba(10,14,8,.22)'; ell(c, 2, 2.5, 27, 27); c.fill();
  berm(c, R, 16, 26.5);
  const oct = () => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + Math.PI / 8; c.lineTo(Math.cos(a) * 17, Math.sin(a) * 17); } c.closePath(); };
  c.fillStyle = '#6e5e46'; oct(); c.fill(); // the revetment: planks
  c.save(); oct(); c.clip(); c.strokeStyle = 'rgba(30,22,12,.35)'; c.lineWidth = .3; for (let r = 14.5; r < 17; r += .8) { c.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 8 * TAU + Math.PI / 8; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); } c.restore();
  c.fillStyle = '#504a39'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + Math.PI / 8; c.lineTo(Math.cos(a) * 14.4, Math.sin(a) * 14.4); } c.closePath(); c.fill();
  speckle(c, R, 160, .5, ['rgba(90,80,60,.55)', 'rgba(30,26,20,.4)'], Object.assign(() => { c.beginPath(); c.arc(0, 0, 14, 0, TAU); }, { r: 14 }));
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; c.save(); c.rotate(a); c.fillStyle = '#2c2820'; c.fillRect(14.2, -2.4, 3.4, 4.8); shellRack(c, 15.2, -1.6, Math.PI / 2, 3); c.restore(); } // ammunition niches in the wall
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(0, 0, 14.4, Math.PI * .75, Math.PI * 1.75); c.arc(0, 0, 12.4, Math.PI * 1.75, Math.PI * .75, true); c.fill();
  // the cross of outriggers the gun stands on, with their levelling jacks
  c.strokeStyle = '#3d4234'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-12, 0); c.lineTo(12, 0); c.moveTo(0, -12); c.lineTo(0, 12); c.stroke();
  c.strokeStyle = 'rgba(255,255,230,.15)'; c.lineWidth = .5; c.beginPath(); c.moveTo(-12, -.8); c.lineTo(12, -.8); c.moveTo(-.8, -12); c.lineTo(-.8, 12); c.stroke();
  c.fillStyle = '#2e3229'; for (const [x, y] of [[-12, 0], [12, 0], [0, -12], [0, 12]]) { ell(c, x, y, 1.6, 1.6); c.fill(); }
  crew(c, -8.5, 6.5, -.6); crew(c, 9, 4, 2.6); crew(c, -4, -10, .9); crew(c, 6, -9.5, 2);
}
// a coastal gun: a round concrete emplacement, earth piled round it, a bunker for the shells beside it
function paintCoastalPit(c) {
  const R = mulberry32(150);
  c.fillStyle = 'rgba(10,14,8,.25)'; ell(c, 2.5, 3, 30, 30); c.fill();
  berm(c, R, 19, 29);
  const ring = () => { c.beginPath(); c.arc(0, 0, 19.4, 0, TAU); };
  concrete(c, ring, 20, R, '#938f84');
  c.fillStyle = '#7d7a70'; ell(c, 0, 0, 15, 15); c.fill();
  c.strokeStyle = 'rgba(30,28,22,.5)'; c.lineWidth = .7; ell(c, 0, 0, 12.6, 12.6); c.stroke(); // the traversing rail
  c.strokeStyle = 'rgba(30,28,22,.25)'; c.lineWidth = .3; for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 12.6, Math.sin(a) * 12.6); c.lineTo(Math.cos(a) * 13.6, Math.sin(a) * 13.6); c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(0, 0, 19.4, Math.PI * .75, Math.PI * 1.75); c.arc(0, 0, 15, Math.PI * 1.75, Math.PI * .75, true); c.fill();
  // the shell bunker, half sunk in the bank at the back
  c.save(); c.translate(-20, 13); c.rotate(.6);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-4, -4, 11, 10);
  const bx = () => { c.beginPath(); rr(c, -5.5, -5, 11, 10, 1.5); }; concrete(c, bx, 7, R, '#8a867c'); bx(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .4; c.stroke();
  c.fillStyle = '#2a2822'; c.fillRect(4, -2, 1.6, 4); c.restore();
  crew(c, 10, 11, -2.3); crew(c, -12, -6, .4); shellRack(c, 7, 14.5, -.3, 3);
  camoNet(c, R, -16, -16, 11, 6, .8); camoNet(c, R, 18, -10, 7, 5, -.6);
}
// a dispersal pen for an aircraft: a horseshoe of turfed earth, open at the front
function paintRevetment(c, r) {
  const R = mulberry32(r * 13);
  c.save(); c.beginPath(); c.rect(-r - 9, -r - 9, r + 9 + r * .2, 2 * r + 18); c.clip();
  c.fillStyle = 'rgba(10,14,8,.22)'; c.save(); c.translate(1.5, 2); ringPath(c, r - 1, r + 6); c.fill(); c.restore();
  c.save(); ringPath(c, r - 1, r + 6); c.clip(); berm(c, R, r - 1, r + 6); c.restore();
  c.restore();
  c.fillStyle = 'rgba(60,52,36,.25)'; ell(c, -r * .1, 0, r * .8, r * .7); c.fill(); // the worn grass where it stands
}
// the battleship's flak: a tub on the deck
function paintTub(c, r) {
  c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, .8, 1, r + .6, r + .6); c.fill();
  c.fillStyle = '#717a7e'; ell(c, 0, 0, r, r); c.fill();
  c.fillStyle = litGrad(c, r, .25); ell(c, 0, 0, r, r); c.fill();
  c.fillStyle = '#4c5458'; ell(c, 0, 0, r - 1.2, r - 1.2); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .35; ell(c, 0, 0, r, r); c.stroke();
}

/* ---------- the guns themselves, each frame, turned to aim ---------- */
function drawGunTop(o, k) {
  const x = o.x * k, y = o.y * k, rc = (o.recoil || 0);
  const sc = pitScale(o);
  cx.save(); cx.translate(x, y); cx.rotate(o.aim); cx.scale(k * sc, k * sc);
  if (o.kind === 'flak') { // four barrels in two pairs, a curved shield, the layer's seat behind
    cx.fillStyle = 'rgba(0,0,0,.3)'; ell(cx, .8, 1, 5.6, 5.6); cx.fill();
    cx.fillStyle = '#3b4035'; ell(cx, 0, 0, 5, 5); cx.fill(); cx.strokeStyle = 'rgba(0,0,0,.5)'; cx.lineWidth = .3; cx.stroke();
    cx.fillStyle = '#20231f'; for (const yy of [-2.5, -1.3, 1.3, 2.5]) { cx.fillRect(2 - rc * 1.5, yy - .35, 12, .7); cx.fillRect(13 - rc * 1.5, yy - .5, 1.8, 1); }
    cx.fillStyle = '#566050'; cx.beginPath(); cx.arc(0, 0, 4.6, -.95, .95); cx.arc(0, 0, 3.4, .95, -.95, true); cx.closePath(); cx.fill();
    cx.fillStyle = 'rgba(255,255,230,.25)'; cx.beginPath(); cx.arc(0, 0, 4.6, -.95, -.2); cx.arc(0, 0, 4.1, -.2, -.95, true); cx.fill();
    crew(cx, -3, 0, 0);
  } else if (o.kind === 'flak37') { // one long barrel, a small shield
    cx.fillStyle = '#3b4035'; ell(cx, 0, 0, 4.2, 4.2); cx.fill();
    cx.fillStyle = '#1e211d'; cx.fillRect(1.5 - rc * 2, -.75, 15, 1.5); cx.fillRect(15 - rc * 2, -1.1, 2.2, 2.2);
    cx.fillStyle = '#5a6352'; cx.fillRect(1.5, -3.6, 1.6, 7.2);
    crew(cx, -2.8, 1.8, 0);
  } else if (o.kind === 'heavy' && !o.tub) { // the 88: its cradle, recuperator over the barrel, the muzzle brake, a shield
    cx.fillStyle = 'rgba(0,0,0,.3)'; cx.fillRect(-4, -2, 32, 5);
    cx.fillStyle = '#41473a'; ell(cx, 0, 0, 4.6, 4.6); cx.fill();
    cx.fillStyle = '#4e5645'; rr(cx, -6, -3, 13, 6, 1.4); cx.fill(); cx.strokeStyle = 'rgba(0,0,0,.45)'; cx.lineWidth = .3; cx.stroke();
    cx.fillStyle = '#23271f'; cx.fillRect(4 - rc * 4, -.85, 24, 1.7); cx.fillRect(26.5 - rc * 4, -1.5, 3, 3);
    cx.fillStyle = '#3a4033'; cx.fillRect(4 - rc * 4, -1.9, 10, 1); // the recuperator
    cx.fillStyle = '#59624f'; cx.fillRect(3, -5.2, 1.4, 3.2); cx.fillRect(3, 2, 1.4, 3.2); // the shield
    cx.fillStyle = 'rgba(255,255,230,.2)'; cx.fillRect(-6, -3, 13, 1);
  } else if (o.kind === 'heavy') { // the battleship's 10.5 cm twin mount
    cx.fillStyle = '#5c656a'; rr(cx, -5, -4, 10, 8, 3); cx.fill(); cx.strokeStyle = 'rgba(0,0,0,.5)'; cx.lineWidth = .3; cx.stroke();
    cx.fillStyle = '#25292b'; for (const yy of [-1.6, 1.6]) cx.fillRect(4 - rc * 3, yy - .55, 13, 1.1);
    cx.fillStyle = 'rgba(255,255,255,.18)'; rr(cx, -5, -4, 10, 2.2, 1.5); cx.fill();
  } else if (o.kind === 'coastal') { // a 15 cm gun behind a shield: a sloped gun house, the long barrel
    cx.fillStyle = 'rgba(0,0,0,.35)'; poly(cx, [-8, -7, 7, -7, 12, -3, 12, 5, 7, 9, -8, 9]); cx.fill();
    cx.fillStyle = '#20231f'; cx.fillRect(9 - rc * 5, -1.5, 34, 3); cx.fillRect(41 - rc * 5, -2, 3, 4);
    cx.fillStyle = '#6c6e62'; poly(cx, [-9, -8, 6, -8, 11, -4, 11, 4, 6, 8, -9, 8]); cx.fill();
    cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.lineWidth = .4; cx.stroke();
    cx.fillStyle = 'rgba(255,255,235,.22)'; poly(cx, [-9, -8, 6, -8, 11, -4, -9, -4]); cx.fill();
    cx.fillStyle = 'rgba(0,0,0,.22)'; poly(cx, [6, 8, 11, 4, 11, -4, 6, -8]); cx.fill();
    cx.fillStyle = 'rgba(70,84,52,.6)'; ell(cx, -3, 3, 4, 2.4); cx.fill(); ell(cx, 2, -4, 3, 2); cx.fill(); // painted over in greens
    cx.fillStyle = '#2b2d26'; cx.fillRect(-9, -1, 2, 2);
  } else if (o.kind === 'turret') { // a battleship's main turret: a big house, sloped front, two great barrels, the rangefinder ears
    cx.fillStyle = 'rgba(0,0,0,.35)'; poly(cx, [-12, -10, 9, -10, 16, -5, 16, 7, 9, 12, -12, 12]); cx.fill();
    cx.fillStyle = '#23272a'; for (const yy of [-3.6, 3.6]) { cx.fillRect(14 - rc * 5, yy - 1.4, 32, 2.8); cx.fillRect(14 - rc * 5, yy - 1.8, 4, 3.6); }
    cx.fillStyle = '#7a8287'; poly(cx, [-14, -11, 8, -11, 15, -6, 15, 6, 8, 11, -14, 11]); cx.fill();
    cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.lineWidth = .45; cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,.2)'; poly(cx, [-14, -11, 8, -11, 15, -6, -14, -6]); cx.fill();
    cx.fillStyle = 'rgba(0,0,0,.2)'; poly(cx, [8, 11, 15, 6, 15, -6, 8, -11]); cx.fill();
    cx.fillStyle = '#5a6266'; cx.fillRect(-12, -13.5, 3, 27); cx.fillStyle = '#3a4044'; ell(cx, -10.5, -13.5, 1.6, 1.6); cx.fill(); ell(cx, -10.5, 13.5, 1.6, 1.6); cx.fill(); // the rangefinder
    cx.strokeStyle = 'rgba(0,0,0,.25)'; cx.lineWidth = .3; cx.beginPath(); cx.moveTo(-5, -11); cx.lineTo(-5, 11); cx.moveTo(2, -11); cx.lineTo(2, 11); cx.stroke();
  }
  if (o.kind === 'flak' && o.tub) {} // drawn with the tub
  cx.restore();
}

/* ---------- ships, painted once, bow to the right ---------- */
function hullPath(c, L, B, bow, sr) {
  const h = L / 2, b = B / 2, xb = h - bow * L;
  c.beginPath(); c.moveTo(h, 0);
  c.bezierCurveTo(h - bow * L * .25, -b * .55, xb + bow * L * .15, -b, xb, -b);
  c.lineTo(-h + sr, -b); c.quadraticCurveTo(-h, -b, -h, -b + sr); c.lineTo(-h, b - sr); c.quadraticCurveTo(-h, b, -h + sr, b);
  c.lineTo(xb, b); c.bezierCurveTo(xb + bow * L * .15, b, h - bow * L * .25, b * .55, h, 0); c.closePath();
}
function hullPaint(c, L, B, bow, sr, hullCol, deckCol, R, dazzle) {
  hullPath(c, L, B, bow, sr); c.fillStyle = hullCol; c.fill();
  if (dazzle) { c.save(); hullPath(c, L, B, bow, sr); c.clip(); c.fillStyle = dazzle; for (let i = 0; i < 7; i++) { const x0 = -L / 2 + i * L / 7 + R() * 6; poly(c, [x0, -B, x0 + 8 + R() * 6, -B, x0 + 2, B, x0 - 7, B]); c.fill(); } c.restore(); }
  c.save(); hullPath(c, L, B, bow, sr); c.clip();
  const g = c.createLinearGradient(0, -B / 2, 0, B / 2); g.addColorStop(0, 'rgba(255,255,240,.22)'); g.addColorStop(.25, 'rgba(0,0,0,0)'); g.addColorStop(.8, 'rgba(0,0,0,.12)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = g; c.fillRect(-L, -B, 2 * L, 2 * B);
  for (let i = 0; i < L / 4; i++) { const x = (R() - .5) * L, s = R() < .5 ? -1 : 1; c.strokeStyle = 'rgba(120,56,26,' + (.2 + R() * .3) + ')'; c.lineWidth = .3; c.beginPath(); c.moveTo(x, s * B / 2); c.lineTo(x + R() * .6, s * (B / 2 - 1 - R() * 1.6)); c.stroke(); } // rust running down from the scuppers
  c.restore();
  // the deck, inside the bulwarks, its planks
  c.save(); c.translate(-.6, 0); c.scale((L - 2.6) / L, (B - 2.6) / B); hullPath(c, L, B, bow, sr); c.restore();
  c.fillStyle = deckCol; c.fill();
  c.save(); c.clip(); c.strokeStyle = 'rgba(40,28,16,.14)'; c.lineWidth = .22; c.beginPath(); for (let y = -B / 2; y < B / 2; y += .9) { c.moveTo(-L, y); c.lineTo(L, y); } c.stroke();
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-L, -B / 2, 2 * L, 1.1); c.restore(); // the shadow of the bulwark on the deck
  hullPath(c, L, B, bow, sr); c.strokeStyle = 'rgba(12,12,12,.85)'; c.lineWidth = .55; c.stroke();
}
function hatch(c, x, y, w, h, col) {
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x - w / 2 + .5, y - h / 2 + .6, w, h);
  c.fillStyle = col; rr(c, x - w / 2, y - h / 2, w, h, .6); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .25; c.beginPath(); for (let i = 1; i < 4; i++) { c.moveTo(x - w / 2 + w * i / 4, y - h / 2); c.lineTo(x - w / 2 + w * i / 4, y + h / 2); } c.stroke();
  c.fillStyle = 'rgba(255,255,230,.18)'; c.fillRect(x - w / 2, y - h / 2, w, h * .25);
  c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = .3; c.strokeRect(x - w / 2, y - h / 2, w, h);
}
function house(c, x, y, w, h, col, R) { // a deckhouse: a block with a lit roof and its shadow
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x - w / 2 + 1, y - h / 2 + 1.2, w, h);
  c.fillStyle = col; rr(c, x - w / 2, y - h / 2, w, h, .8); c.fill();
  const g = c.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2); g.addColorStop(0, 'rgba(255,255,240,.25)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = .3; c.stroke();
}
function funnel(c, x, y, rx, ry, col, band) {
  c.fillStyle = 'rgba(0,0,0,.35)'; ell(c, x + 1.2, y + 1.4, rx, ry); c.fill();
  c.fillStyle = col; ell(c, x, y, rx, ry); c.fill();
  if (band) { c.strokeStyle = band; c.lineWidth = .9; ell(c, x, y, rx * .78, ry * .78); c.stroke(); }
  c.fillStyle = '#111'; ell(c, x, y, rx * .5, ry * .5); c.fill();
  c.fillStyle = 'rgba(255,255,255,.25)'; ell(c, x - rx * .4, y - ry * .45, rx * .3, ry * .22); c.fill();
}
function mast(c, x, B, lens) { // a mast, its crosstree, the derricks over the hatches either side
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .35; c.beginPath(); c.moveTo(x + 1, -B * .32 + 1); c.lineTo(x + 1, B * .32 + 1); c.stroke();
  c.strokeStyle = '#3a342c'; c.lineWidth = .5; c.beginPath(); c.moveTo(x, -B * .32); c.lineTo(x, B * .32); c.stroke();
  c.lineWidth = .35; c.beginPath(); for (const [dx, dy] of lens) { c.moveTo(x, dy * .2); c.lineTo(x + dx, dy); } c.stroke();
  c.fillStyle = '#2a2620'; ell(c, x, 0, 1.1, 1.1); c.fill();
}
function boat(c, x, y) { c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, x + .5, y + .6, 3, 1.1); c.fill(); c.fillStyle = '#e2ddd0'; ell(c, x, y, 3, 1.05); c.fill(); c.fillStyle = '#9b8e78'; ell(c, x, y, 2.2, .55); c.fill(); }

function paintFreighter(c, L, B, pal) {
  const R = mulberry32(L * 7 + B);
  hullPaint(c, L, B, .2, B * .42, pal.hull, pal.deck, R);
  const u = L / 110;
  c.fillStyle = pal.steel; c.save(); c.translate(-.6, 0); c.scale((L - 2.6) / L, (B - 2.6) / B); hullPath(c, L, B, .2, B * .42); c.restore(); c.save(); c.clip(); c.fillRect(L * .32, -B, L, 2 * B); c.fillRect(-L, -B, L * .14, 2 * B); c.restore(); // forecastle and poop in steel
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(L * .32 - .6, -B / 2, .6, B); c.fillRect(-L * .36, -B / 2, .6, B);
  c.fillStyle = '#2a2620'; ell(c, L * .43, -1.6, .9, .9); c.fill(); ell(c, L * .43, 1.6, .9, .9); c.fill(); // the windlass
  c.strokeStyle = 'rgba(30,28,24,.8)'; c.lineWidth = .4; c.beginPath(); c.moveTo(L * .43, -1.6); c.lineTo(L * .47, -B * .24); c.moveTo(L * .43, 1.6); c.lineTo(L * .47, B * .24); c.stroke();
  for (const [x, w] of [[.24, .1], [.1, .1], [-.2, .1], [-.31, .07]]) hatch(c, x * L, 0, w * L, B * .56, pal.hatch);
  mast(c, .17 * L, B, [[-6 * u, 2], [6 * u, -2]]); mast(c, -.255 * L, B, [[-5 * u, -2], [5 * u, 2]]);
  house(c, -.045 * L, 0, .13 * L, B * .72, pal.house, R);
  c.fillStyle = 'rgba(30,40,46,.85)'; for (let i = -2; i <= 2; i++) c.fillRect(.015 * L, i * B * .12 - .5, .8, 1); // the wheelhouse windows
  c.fillStyle = pal.house; c.fillRect(.01 * L, -B * .48, 1.6, B * .96); // the bridge wings
  boat(c, -.07 * L, -B * .43); boat(c, -.07 * L, B * .43);
  funnel(c, -.085 * L, 0, 3.2 * u + 1, 2.6 * u + .8, pal.funnel, pal.band);
  // deck cargo lashed by the hatches
  for (const [x, y] of [[.05, -.3], [.05, .3], [-.14, .32]]) { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x * L + .5, y * B - 1.2, 4, 3); c.fillStyle = '#8a7650'; c.fillRect(x * L, y * B - 1.6, 4, 3); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .2; c.strokeRect(x * L, y * B - 1.6, 4, 3); }
}
function paintTanker(c, L, B) {
  const R = mulberry32(124);
  hullPaint(c, L, B, .16, B * .45, '#38393b', '#6e4c3e', R);
  c.strokeStyle = 'rgba(30,20,16,.6)'; c.lineWidth = .5; c.beginPath(); for (const y of [-2.2, 2.2]) { c.moveTo(-L * .3, y); c.lineTo(L * .4, y); } c.stroke(); // pipelines along the deck
  c.fillStyle = '#9a9488'; c.fillRect(-L * .3, -.7, L * .72, 1.4); // the catwalk
  for (let i = 0; i < 9; i++) { const x = -L * .26 + i * L * .075; for (const y of [-B * .27, B * .27]) { c.fillStyle = '#4a3a30'; ell(c, x, y, 1.2, 1.2); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .25; c.stroke(); } }
  house(c, L * .14, 0, L * .08, B * .66, '#d6d0c2', R); c.fillStyle = 'rgba(30,40,46,.85)'; for (let i = -2; i <= 2; i++) c.fillRect(L * .175, i * B * .11 - .4, .7, .8);
  house(c, -L * .41, 0, L * .14, B * .78, '#cfc9bb', R); boat(c, -L * .4, -B * .43); boat(c, -L * .4, B * .43);
  funnel(c, -L * .43, 0, 3.4, 2.8, '#2a2624', '#c8b040');
}
function paintFlakShip(c, L, B) {
  const R = mulberry32(96);
  hullPaint(c, L, B, .22, B * .45, '#5a6266', '#7d8183', R, 'rgba(40,46,50,.55)');
  c.fillStyle = '#868c8e'; c.save(); c.translate(-.6, 0); c.scale((L - 2.6) / L, (B - 2.6) / B); hullPath(c, L, B, .22, B * .45); c.restore(); c.save(); c.clip(); c.fillRect(L * .2, -B, L, 2 * B); c.restore();
  house(c, L * .06, 0, L * .17, B * .66, '#8b9295', R);
  c.fillStyle = 'rgba(30,40,46,.85)'; for (let i = -2; i <= 2; i++) c.fillRect(L * .14, i * B * .11 - .4, .8, .8);
  house(c, -L * .22, 0, L * .12, B * .58, '#7f8689', R);
  funnel(c, -L * .06, 0, 3.4, 2.8, '#3c4246', null);
  mast(c, L * .2, B, [[-4, 2]]);
  boat(c, -L * .06, -B * .42); boat(c, -L * .06, B * .42);
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .3; for (const x of [-L * .4, -L * .43]) { c.beginPath(); c.moveTo(x, -B * .3); c.lineTo(x, B * .3); c.stroke(); } // depth-charge rails
}
function paintDestroyer(c, L, B) { // the convoy's escort: slim, fast, two funnels, guns fore and aft
  const R = mulberry32(92);
  hullPaint(c, L, B, .26, B * .45, '#5f686e', '#7a8186', R, 'rgba(110,124,132,.4)');
  for (const [x, s] of [[.3, 1], [.2, 1], [-.33, -1], [-.42, -1]]) { c.save(); c.translate(x * L, 0); c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, -2.2, -2, 5, 4.6, 1.2); c.fill(); c.fillStyle = '#8b9398'; rr(c, -2.6, -2.2, 5, 4.4, 1.4); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .25; c.stroke(); c.fillStyle = '#2a2e30'; c.fillRect(s > 0 ? 2.3 : -8.3, -.4, 6, .8); c.restore(); }
  house(c, L * .1, 0, L * .1, B * .7, '#8b9398', R);
  funnel(c, -L * .02, 0, 2.6, 2.1, '#3e4448', null); funnel(c, -L * .13, 0, 2.6, 2.1, '#3e4448', null);
  c.save(); c.translate(-L * .23, 0); c.rotate(.5); c.fillStyle = '#3a4044'; for (let i = -1.5; i <= 1.5; i++) c.fillRect(-4, i * 1.1 - .35, 8, .7); c.restore(); // the torpedo tubes
  mast(c, L * .04, B, []);
  c.fillStyle = '#2c3034'; for (let i = 0; i < 4; i++) { ell(c, -L * .47, -B * .25 + i * B * .16, .6, .6); c.fill(); } // depth charges
}
function paintSboat(c, L, B) { // an E-boat: long and low, built for speed; a gun forward, torpedo tubes either side
  const R = mulberry32(42);
  hullPaint(c, L, B, .34, B * .4, '#6c7478', '#8a9194', R);
  for (const s of [-1, 1]) { c.fillStyle = '#4a5054'; rr(c, L * .02, s * B * .3 - .9, L * .3, 1.8, .9); c.fill(); }
  house(c, -L * .06, 0, L * .2, B * .5, '#9aa2a5', R);
  c.fillStyle = 'rgba(30,40,46,.85)'; c.fillRect(L * .03, -B * .18, .8, B * .36);
  c.fillStyle = '#3a3f42'; c.fillRect(-L * .4, -B * .25, 3, B * .5);
}
function paintUboat(c, L, B) { // a U-boat on the surface: the casing, the conning tower, the deck gun
  const R = mulberry32(7);
  c.fillStyle = 'rgba(20,30,36,.45)'; ell(c, 0, 0, L * .52, B * .7); c.fill(); // the hull under the water
  c.beginPath(); c.moveTo(L / 2, 0); c.quadraticCurveTo(L * .2, -B / 2, -L * .1, -B * .42); c.quadraticCurveTo(-L * .42, -B * .3, -L / 2, 0); c.quadraticCurveTo(-L * .42, B * .3, -L * .1, B * .42); c.quadraticCurveTo(L * .2, B / 2, L / 2, 0); c.closePath();
  c.fillStyle = '#5b6064'; c.fill(); c.save(); c.clip(); c.fillStyle = litGrad(c, L / 2, .25); c.fillRect(-L, -B, 2 * L, 2 * B); c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = .25; for (let x = -L / 2; x < L / 2; x += 1.6) { c.beginPath(); c.moveTo(x, -B); c.lineTo(x, B); c.stroke(); } c.restore();
  c.strokeStyle = 'rgba(10,12,12,.8)'; c.lineWidth = .4; c.stroke();
  c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, -L * .1 + 1, -B * .3 + 1, L * .2, B * .6, B * .3); c.fill();
  c.fillStyle = '#6d7377'; rr(c, -L * .1, -B * .3, L * .2, B * .6, B * .3); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.stroke();
  c.fillStyle = '#3a3f42'; ell(c, -L * .02, 0, 1.6, 1.6); c.fill(); // the hatch, the periscope standards
  c.fillStyle = '#2a2e30'; c.fillRect(L * .22, -.5, 6, 1); ell(c, L * .22, 0, 1.4, 1.4); c.fill(); // the deck gun
  c.strokeStyle = 'rgba(30,30,30,.8)'; c.lineWidth = .25; c.beginPath(); c.moveTo(L * .48, 0); c.lineTo(-L * .08, 0); c.moveTo(L * .08, 0); c.lineTo(-L * .48, 0); c.stroke(); // the jumping wire
}

/* ---------- the fort on its rock ---------- */
function paintFort(c, L, B, f) {
  const R = mulberry32(1941 + f);
  // the rock: a rough granite headland, the sea breaking on it
  const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, wet = Math.sin(a) * f > 0, d = (wet ? .88 : .98) + R() * (wet ? .16 : .06); pts.push(Math.cos(a) * L * .5 * d, Math.sin(a) * B * .5 * d * (wet ? 1.04 : 1.1)); }
  c.strokeStyle = 'rgba(236,244,246,.55)'; c.lineWidth = 3; poly(c, pts); c.stroke();
  c.fillStyle = 'rgba(10,14,12,.35)'; c.save(); c.translate(3, 4); poly(c, pts); c.fill(); c.restore();
  c.fillStyle = '#76736a'; poly(c, pts); c.fill();
  c.save(); poly(c, pts); c.clip();
  for (let i = 0; i < 90; i++) { c.fillStyle = R() < .5 ? 'rgba(40,38,32,.22)' : 'rgba(210,205,190,.16)'; ell(c, (R() - .5) * L, (R() - .5) * B, 2 + R() * 6, 1 + R() * 4); c.fill(); }
  c.fillStyle = litGrad(c, L / 2, .25); c.fillRect(-L, -B, 2 * L, 2 * B);
  // grass and heather on top, worn into paths
  c.fillStyle = 'rgba(84,98,58,.85)'; const top = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, d = .62 + R() * .16; top.push(Math.cos(a) * L * .5 * d, Math.sin(a) * B * .5 * d - f * B * .08); } poly(c, top); c.fill();
  speckle(c, R, 900, .6, ['rgba(60,74,40,.5)', 'rgba(120,124,80,.4)', 'rgba(90,70,50,.3)'], Object.assign(() => poly(c, top), { r: L / 2 }));
  c.restore();
  poly(c, pts); c.strokeStyle = 'rgba(20,20,16,.6)'; c.lineWidth = .6; c.stroke();
  // concrete roads between the guns
  c.strokeStyle = '#a19c90'; c.lineWidth = 3; c.beginPath(); c.moveTo(-L * .34, f * B * .26); c.lineTo(-L * .1, f * B * .05); c.lineTo(L * .34, f * B * .26); c.moveTo(-L * .1, f * B * .05); c.lineTo(-L * .05, -f * B * .3); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = .4; c.stroke();
  // a zigzag of trenches along the landward side, sandbags on the lip
  c.strokeStyle = '#3c3426'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 12; i++) { const x = -L * .4 + i * L * .067; c.lineTo(x, -f * B * (.36 + (i % 2) * .05)); } c.stroke();
  c.strokeStyle = 'rgba(190,175,130,.55)'; c.lineWidth = .6; c.stroke();
  // barbed wire beyond it
  c.strokeStyle = 'rgba(40,36,30,.7)'; c.lineWidth = .3; c.setLineDash([.8, .8]); c.beginPath(); for (let i = 0; i <= 30; i++) { const x = -L * .44 + i * L * .03; c.lineTo(x, -f * B * (.44 + Math.sin(i * 1.7) * .01)); } c.stroke(); c.setLineDash([]);
  // the command post with its rangefinder, and the barracks huts
  c.save(); c.translate(-L * .16, -f * B * .36);
  const cp = () => { c.beginPath(); rr(c, -10, -8, 20, 16, 2.5); }; c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-8, -6, 21, 17); concrete(c, cp, 11, R, '#8f8b80'); cp(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = .4; c.stroke();
  c.fillStyle = '#5d625a'; ell(c, 0, 0, 4.4, 4.4); c.fill(); c.fillStyle = '#41463f'; c.fillRect(-11, -1, 22, 2); ell(c, -11, 0, 1.4, 1.4); c.fill(); ell(c, 11, 0, 1.4, 1.4); c.fill();
  c.restore();
  for (const [x, y] of [[-L * .44, -f * B * .1], [L * .43, -f * B * .1]]) { c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-8, -3, 18, 9); c.fillStyle = '#6a5642'; c.fillRect(-9, -4.5, 18, 9); c.fillStyle = 'rgba(255,240,210,.18)'; c.fillRect(-9, -4.5, 18, 4.5); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = .3; c.strokeRect(-9, -4.5, 18, 9); c.beginPath(); c.moveTo(-9, 0); c.lineTo(9, 0); c.stroke(); c.restore(); }
  camoNet(c, R, L * .14, -f * B * .3, 12, 6, .1); camoNet(c, R, -L * .44, f * B * .2, 8, 5, 1.2);
}

/* ---------- the battleship ---------- */
function paintBattleship(c, L, B) {
  const R = mulberry32(1944);
  hullPaint(c, L, B, .28, B * .45, '#6b7378', '#a89676', R, 'rgba(56,62,68,.6)');
  // steel forecastle and quarterdeck edges, the breakwater, the anchor gear
  c.fillStyle = '#8c9192'; c.save(); c.translate(-.6, 0); c.scale((L - 2.6) / L, (B - 2.6) / B); hullPath(c, L, B, .28, B * .45); c.restore(); c.save(); c.clip(); c.fillRect(L * .4, -B, L, 2 * B); c.restore();
  c.strokeStyle = '#5c6266'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(L * .3, -B * .36); c.lineTo(L * .36, 0); c.lineTo(L * .3, B * .36); c.stroke();
  c.fillStyle = '#2e3236'; for (const y of [-3, 3]) { ell(c, L * .44, y, 1.6, 1.6); c.fill(); } c.strokeStyle = '#2a2e30'; c.lineWidth = .7; c.beginPath(); c.moveTo(L * .44, -3); c.lineTo(L * .47, -B * .22); c.moveTo(L * .44, 3); c.lineTo(L * .47, B * .22); c.stroke();
  // the secondary turrets along each side
  for (const x of [40, 14, -44]) for (const s of [-1, 1]) { c.save(); c.translate(x, s * 16); c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, -3.2, -2.6, 7.4, 6.2, 1.6); c.fill(); c.fillStyle = '#7d858a'; rr(c, -3.8, -3, 7.4, 6, 1.8); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .3; c.stroke(); c.fillStyle = '#25292b'; c.fillRect(3.4, -1.4, 7, .9); c.fillRect(3.4, .5, 7, .9); c.restore(); }
  // the superstructure: the forward tower with its rangefinder, the funnel, the catapult and its Arados, the after tower
  house(c, 48, 0, 26, B * .46, '#899196', R); house(c, 50, 0, 14, B * .3, '#9aa2a6', R); // the forward tower
  c.fillStyle = '#4e565a'; c.fillRect(47, -B * .3, 2.4, B * .6); ell(c, 48, -B * .3, 1.5, 1.5); c.fill(); ell(c, 48, B * .3, 1.5, 1.5); c.fill(); // its rangefinder
  c.fillStyle = '#3c4246'; ell(c, 50, 0, 3, 3); c.fill();
  house(c, 14, 0, 30, B * .36, '#838b90', R);
  funnel(c, 12, 0, 7, 5.2, '#3c4246', '#5c6266');
  c.strokeStyle = '#3a4044'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-32, -B * .44); c.lineTo(-32, B * .44); c.stroke(); // the catapult across the deck
  const ar = planeSprite('ar196', 64); for (const s of [-1, 1]) { c.save(); c.translate(-32, s * 11); c.rotate(s * Math.PI / 2); c.globalAlpha = .3; c.drawImage(ar.shadow, -7, -6.5, 15, 15); c.globalAlpha = 1; c.drawImage(ar.img, -7.5, -7.5, 15, 15); c.restore(); }
  house(c, -58, 0, 20, B * .4, '#899196', R); c.fillStyle = '#4e565a'; c.fillRect(-59, -B * .28, 2.2, B * .56); ell(c, -58, -B * .28, 1.4, 1.4); c.fill(); ell(c, -58, B * .28, 1.4, 1.4); c.fill();
  for (const s of [-1, 1]) for (const x of [-8, 30]) boat(c, x, s * 10);
  c.strokeStyle = '#2a2e30'; c.lineWidth = .6; c.beginPath(); c.moveTo(34, -B * .46); c.lineTo(34, B * .46); c.stroke(); // the mainmast yard
}
// the torpedo nets round her anchorage: a double line of floats
function drawNets(o, k) {
  const T = GK.battleship, a = T.L / 2 + 20, b = T.B / 2 + 16;
  cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa); cx.scale(k, k);
  cx.fillStyle = 'rgba(200,190,150,.75)';
  for (const off of [0, 3.5]) { const n = 120; for (let i = 0; i < n; i++) { const t = i / n * TAU; const x = Math.cos(t) * (a + off), y = Math.sin(t) * (b + off) * (Math.abs(Math.cos(t)) > .9 ? 1 : 1); if (Math.cos(t) > .82) continue; ell(cx, x, y, .7, .7); cx.fill(); } } // open at the bow
  cx.restore();
}

/* ---------- vehicles: tanks, trucks, half-tracks (bow to the right) ---------- */
const VPAL = {
  sand: { body: '#c2a468', dark: '#8e7444', stripe: null, canvas: '#b39a6a' },
  green: { body: '#a99158', dark: '#6e5e38', stripe: '#56643a', canvas: '#7d7a58' }
};
function tracks(c, L, B, w) { // two tracks along the sides, their links
  for (const s of [-1, 1]) {
    const y = s * (B / 2 - w / 2);
    c.fillStyle = '#2c2a26'; rr(c, -L / 2, y - w / 2, L, w, w * .45); c.fill();
    c.strokeStyle = 'rgba(120,112,96,.5)'; c.lineWidth = .3; c.beginPath(); for (let x = -L / 2 + .8; x < L / 2; x += 1.2) { c.moveTo(x, y - w / 2 + .3); c.lineTo(x, y + w / 2 - .3); } c.stroke();
    c.fillStyle = 'rgba(255,255,240,.12)'; c.fillRect(-L / 2 + 1, y - w / 2, L - 2, w * .25);
  }
}
function camoStripes(c, L, B, col, R) { if (!col) return; c.fillStyle = col; for (let i = 0; i < 6; i++) { const x = -L / 2 + R() * L; c.beginPath(); c.moveTo(x, -B); c.bezierCurveTo(x + 3, -B / 3, x - 3, B / 3, x + 2, B); c.lineTo(x + 2 + 1.6 + R() * 1.4, B); c.bezierCurveTo(x - 1.4, B / 3, x + 4.4, -B / 3, x + 1.6 + R(), -B); c.fill(); } }
function paintTankHull(c, L, B, pal, tiger) {
  const R = mulberry32(L * 3 + (tiger ? 9 : 1)), tw = B * .26;
  c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, -L / 2 + 1.5, -B / 2 + 2, L, B, 2); c.fill();
  tracks(c, L, B, tw);
  const hb = () => { c.beginPath(); rr(c, -L / 2 + .5, -B / 2 + tw * .75, L - 1, B - tw * 1.5, 1.4); };
  c.save(); hb(); c.clip(); c.fillStyle = pal.body; c.fillRect(-L, -B, 2 * L, 2 * B); camoStripes(c, L, B, pal.stripe, R);
  c.fillStyle = litGrad(c, L / 2, .25); c.fillRect(-L, -B, 2 * L, 2 * B);
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(L * .32, -B, 1, 2 * B); // the glacis plate
  c.strokeStyle = 'rgba(30,24,14,.45)'; c.lineWidth = .3; for (let x = -L * .45; x < -L * .2; x += 1.1) { c.beginPath(); c.moveTo(x, -B * .22); c.lineTo(x, B * .22); c.stroke(); } // the engine grilles
  c.restore(); hb(); c.strokeStyle = 'rgba(20,16,10,.7)'; c.lineWidth = .4; c.stroke();
  c.fillStyle = pal.dark; ell(c, L * .38, -B * .2, 1.2, 1.2); c.fill(); ell(c, L * .38, B * .2, 1.2, 1.2); c.fill(); // the drivers' hatches
  if (!tiger) { c.fillStyle = '#5a5244'; for (let i = 0; i < 3; i++) c.fillRect(-L * .5 + .2, -B * .25 + i * 2.2, 1.4, 1.6); } // jerrycans on the back
  c.fillStyle = '#3a342a'; c.fillRect(L * .44, -B * .32, 1.2, B * .64); // spare track links on the bow
}
function paintTruck(c, L, B, pal, tanker) {
  c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, -L / 2 + 1, -B / 2 + 1.4, L, B, 1.5); c.fill();
  c.fillStyle = '#26241f'; for (const x of [L * .32, -L * .1, -L * .3]) for (const s of [-1, 1]) c.fillRect(x - 1.4, s * B / 2 - (s > 0 ? 1.1 : 0), 2.8, 1.1); // the wheels
  if (tanker) { c.fillStyle = '#7a7a70'; rr(c, -L * .5, -B * .42, L * .66, B * .84, B * .42); c.fill(); c.fillStyle = litGrad(c, L / 2, .3); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .3; c.stroke(); }
  else { c.fillStyle = pal.canvas; rr(c, -L * .5, -B * .45, L * .68, B * .9, 1); c.fill(); c.strokeStyle = 'rgba(40,30,20,.45)'; c.lineWidth = .35; for (let x = -L * .44; x < L * .16; x += 2.6) { c.beginPath(); c.moveTo(x, -B * .45); c.lineTo(x, B * .45); c.stroke(); } c.fillStyle = litGrad(c, L / 2, .25); rr(c, -L * .5, -B * .45, L * .68, B * .9, 1); c.fill(); }
  c.fillStyle = pal.body; rr(c, L * .2, -B * .4, L * .3, B * .8, 1.2); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .3; c.stroke();
  c.fillStyle = 'rgba(30,40,46,.85)'; c.fillRect(L * .26, -B * .32, 1.2, B * .64); // the windscreen
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(L * .36, -B * .3, .4, B * .6);
}
function paintHalftrack(c, L, B, pal) {
  const R = mulberry32(7);
  c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, -L / 2 + 1.5, -B / 2 + 1.8, L, B, 1.5); c.fill();
  c.save(); c.beginPath(); c.rect(-L / 2, -B, L * .7, 2 * B); c.clip(); tracks(c, L, B, B * .28); c.restore();
  c.fillStyle = '#26241f'; for (const s of [-1, 1]) c.fillRect(L * .3, s * B / 2 - (s > 0 ? 1.6 : 0), 3.4, 1.6);
  c.fillStyle = pal.body; rr(c, -L * .48, -B * .36, L * .96, B * .72, 1.2); c.fill(); camoStripes(c, L, B * .7, pal.stripe, R);
  c.fillStyle = litGrad(c, L / 2, .25); rr(c, -L * .48, -B * .36, L * .96, B * .72, 1.2); c.fill();
  c.fillStyle = pal.dark; rr(c, -L * .44, -B * .3, L * .62, B * .6, 1); c.fill(); // the open platform for the gun
  c.fillStyle = pal.body; rr(c, L * .2, -B * .32, L * .28, B * .64, 1); c.fill(); c.fillStyle = 'rgba(30,40,46,.85)'; c.fillRect(L * .22, -B * .26, 1, B * .52);
  c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .35; rr(c, -L * .48, -B * .36, L * .96, B * .72, 1.2); c.stroke();
}
// the turret, turned to aim each frame: a Panzer IV with its long 7.5 cm, or a Tiger's 8.8
function drawTankTurret(o, k, tiger, pal, pos) { // k may include the drawing scale; pos undoes it for the position
  const L = GK[o.kind].L, rc = o.recoil || 0, ps = pos || 1;
  cx.save(); cx.translate(o.x * k * ps, o.y * k * ps); cx.rotate(o.aim); cx.scale(k, k);
  const tl = tiger ? L * .42 : L * .38, tb = tiger ? GK[o.kind].B * .62 : GK[o.kind].B * .56;
  cx.fillStyle = 'rgba(0,0,0,.35)'; rr(cx, -tl / 2 + 1.2, -tb / 2 + 1.5, tl, tb, 2); cx.fill();
  cx.fillStyle = '#2a2822'; cx.fillRect(tl / 2 - 1 - rc * 3, -.9, L * (tiger ? .62 : .58), 1.8); cx.fillRect(tl / 2 - 1 + L * (tiger ? .62 : .58) - 2.4 - rc * 3, -1.4, 2.4, 2.8); // the gun and its muzzle brake
  cx.fillStyle = pal.body; rr(cx, -tl / 2, -tb / 2, tl, tb, tiger ? 2.4 : 1.8); cx.fill();
  cx.fillStyle = litGrad(cx, tl / 2, .3); rr(cx, -tl / 2, -tb / 2, tl, tb, tiger ? 2.4 : 1.8); cx.fill();
  cx.strokeStyle = 'rgba(20,16,10,.7)'; cx.lineWidth = .4; cx.stroke();
  if (!tiger) { cx.fillStyle = pal.dark; cx.fillRect(-tl / 2 - 1.4, -tb / 2 - .6, tl * .9, .9); cx.fillRect(-tl / 2 - 1.4, tb / 2 - .3, tl * .9, .9); } // the side skirts round the turret
  cx.fillStyle = pal.dark; ell(cx, -tl * .22, tiger ? -tb * .2 : 0, 2, 2); cx.fill(); cx.fillStyle = 'rgba(255,255,240,.3)'; ell(cx, -tl * .22 - .5, (tiger ? -tb * .2 : 0) - .5, .8, .8); cx.fill(); // the commander's cupola
  cx.restore();
}

/* ---------- a V-1 site: the launching ramp, its building like a ski laid on its side ---------- */
function paintRamp(c) {
  const R = mulberry32(1944);
  c.fillStyle = 'rgba(40,30,20,.35)'; ell(c, 34, 0, 18, 9); c.fill(); // the ground scorched at the end of the ramp
  // the ramp: two concrete walls rising toward the launch end, the rails between them
  c.fillStyle = 'rgba(0,0,0,.35)'; poly(c, [-36, -5, 34, -3.5, 36, 7, -34, 7]); c.fill();
  const ramp = () => { c.beginPath(); c.moveTo(-36, -6); c.lineTo(34, -4); c.lineTo(34, 4); c.lineTo(-36, 6); c.closePath(); };
  concrete(c, ramp, 38, R, '#9a968c'); ramp(); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = .5; c.stroke();
  c.fillStyle = '#5a5850'; c.beginPath(); c.moveTo(-34, -2.6); c.lineTo(34, -1.6); c.lineTo(34, 1.6); c.lineTo(-34, 2.6); c.closePath(); c.fill();
  c.strokeStyle = '#2a2824'; c.lineWidth = .5; c.beginPath(); c.moveTo(-34, -1.1); c.lineTo(34, -.7); c.moveTo(-34, 1.1); c.lineTo(34, .7); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = .3; for (let x = -32; x < 34; x += 4) { c.beginPath(); c.moveTo(x, -5.5); c.lineTo(x, 5.5); c.stroke(); } // the sections
  // the steam generator block at the foot of the ramp
  c.save(); c.translate(-42, 0); const blk = () => { c.beginPath(); rr(c, -7, -8, 14, 16, 2); }; c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-5, -6, 15, 17); concrete(c, blk, 10, R, '#8e8a80'); blk(); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = .4; c.stroke(); c.fillStyle = '#4a4842'; ell(c, 0, 0, 3, 3); c.fill(); c.restore();
}
function paintSki(c) { // the storage building, curved like a ski, under a camouflage net
  const R = mulberry32(21);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.moveTo(-24, -1); c.lineTo(18, -1); c.quadraticCurveTo(30, -1, 30, 12); c.lineTo(25, 12); c.quadraticCurveTo(25, 7, 18, 8); c.lineTo(-22, 8); c.closePath(); c.fill();
  const sk = () => { c.beginPath(); c.moveTo(-26, -4); c.lineTo(16, -4); c.quadraticCurveTo(28, -4, 28, 9); c.lineTo(22, 9); c.quadraticCurveTo(22, 3, 16, 4); c.lineTo(-26, 4); c.closePath(); };
  concrete(c, sk, 30, R, '#958f82'); sk(); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = .4; c.stroke();
  camoNet(c, R, -6, 0, 14, 5, 0);
}

/* ---------- the Atlantic Wall: a casemate facing the sea, a Tobruk pit ---------- */
function paintCasemate(c) {
  const R = mulberry32(669);
  c.fillStyle = 'rgba(10,14,8,.3)'; poly(c, [-14, -14, 12, -14, 22, -22, 26, -18, 18, -8, 18, 12, 26, 22, 22, 26, 12, 18, -14, 18]); c.fill();
  // earth heaped over the back and sides
  c.save(); c.fillStyle = TH().berm; ell(c, -6, 0, 22, 20); c.fill(); speckle(c, R, 300, .5, TH().speck, Object.assign(() => { c.beginPath(); c.ellipse(-6, 0, 22, 20, 0, 0, TAU); }, { r: 22 })); c.fillStyle = litGrad(c, 22, .35); ell(c, -6, 0, 22, 20); c.fill(); c.restore();
  // the concrete: a thick roof, wing walls splayed out either side of the embrasure, facing +x
  const box = () => { c.beginPath(); c.moveTo(-14, -14); c.lineTo(12, -14); c.lineTo(20, -22); c.lineTo(23, -19); c.lineTo(16, -10); c.lineTo(16, 10); c.lineTo(23, 19); c.lineTo(20, 22); c.lineTo(12, 14); c.lineTo(-14, 14); c.closePath(); };
  concrete(c, box, 24, R, '#9a968a'); box(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = .5; c.stroke();
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-14, 12, 28, 2); c.fillRect(12, -14, 2, 28);
  c.fillStyle = '#1e1c18'; c.fillRect(14, -6, 3, 12); // the embrasure
  camoNet(c, R, -6, -8, 9, 5, .2);
}
function paintTobruk(c) {
  const R = mulberry32(58);
  c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, 1, 1.4, 9.5, 9.5); c.fill();
  c.save(); c.fillStyle = TH().berm; ell(c, 0, 0, 9.5, 9.5); c.fill(); c.restore();
  const ring = () => { c.beginPath(); c.arc(0, 0, 6.5, 0, TAU); }; concrete(c, ring, 7, R, '#9a968a'); ring(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .4; c.stroke();
  c.fillStyle = '#26241f'; ell(c, 0, 0, 3.4, 3.4); c.fill();
}
// a fuel dump: drums in rows under a net
function paintDump(c) {
  const R = mulberry32(200);
  c.fillStyle = 'rgba(0,0,0,.25)'; ell(c, 1.5, 2, 15, 11); c.fill();
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { if (R() < .12) continue; const x = -11 + i * 3.6 + (j % 2) * 1.8, y = -7 + j * 3.4; c.fillStyle = 'rgba(0,0,0,.35)'; ell(c, x + .5, y + .6, 1.6, 1.6); c.fill(); c.fillStyle = R() < .5 ? '#4e5a3a' : '#6c5a3a'; ell(c, x, y, 1.6, 1.6); c.fill(); c.fillStyle = 'rgba(255,255,230,.3)'; ell(c, x - .5, y - .5, .6, .6); c.fill(); }
  camoNet(c, R, 2, -2, 10, 6, .4);
}
// a landing craft: a blunt grey box, its ramp up at the bow, men packed in
function paintLcvp(c, L, B) {
  c.fillStyle = 'rgba(0,8,16,.3)'; rr(c, -L / 2 + 1, -B / 2 + 1.2, L, B, 1.5); c.fill();
  c.fillStyle = '#6a7276'; rr(c, -L / 2, -B / 2, L, B, 1.5); c.fill(); c.fillStyle = litGrad(c, L / 2, .25); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = .35; c.stroke();
  c.fillStyle = '#4c5458'; c.fillRect(L / 2 - 2.2, -B / 2 + .6, 1.6, B - 1.2);
  c.fillStyle = '#5d5f48'; for (let i = 0; i < 12; i++) { ell(c, -L * .34 + (i % 6) * L * .1, (i < 6 ? -1 : 1) * B * .18, .7, .7); c.fill(); } // helmets
}

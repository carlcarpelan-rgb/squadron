/* ===================== Squadron: the aircraft =====================
   Each plane is drawn nose up, centred, in a box L pixels wide, at twice the size it is shown and then scaled
   down, so its edges are smooth. The light comes from the top left, as on the ground.
   Parts are built from outlines (wing, fuselage, nacelles, tail), each filled with its paint and camouflage,
   then shaded: fuselages round, wings lit along the leading edge, shadow where a wing meets the body. */

/* ---------- outlines ---------- */
// a smooth width profile from control points [[y, halfWidth], ...] (fractions of L)
function profile(pts) {
  return y => {
    if (y <= pts[0][0]) return pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) {
      const [y0, w0] = pts[i], [y1, w1] = pts[i + 1];
      if (y <= y1) { const t = (y - y0) / (y1 - y0), s = t * t * (3 - 2 * t); return w0 + (w1 - w0) * s; }
    }
    return pts[pts.length - 1][1];
  };
}
// a body (fuselage or nacelle) along y from y0 to y1, centred on x
function bodyPath(c, L, x, y0, y1, hw) {
  const N = 40; c.beginPath();
  for (let i = 0; i <= N; i++) { const y = y0 + (y1 - y0) * i / N; c.lineTo((x + hw(y)) * L, y * L); }
  for (let i = N; i >= 0; i--) { const y = y0 + (y1 - y0) * i / N; c.lineTo((x - hw(y)) * L, y * L); }
  c.closePath();
}
// a pair of wings (or tailplanes): le(f) and te(f) give the leading and trailing edge at f = |x| / tip, round: tip rounding
function wingPath(c, L, tip, le, te, o) {
  o = o || {}; const N = 36, x0 = o.x0 || 0, r = o.round == null ? .5 : o.round;
  const X = f => (x0 + (tip - x0) * f);
  c.beginPath();
  for (let i = N; i >= 0; i--) c.lineTo(-X(i / N) * L, le(i / N) * L);
  for (let i = 0; i <= N; i++) c.lineTo(X(i / N) * L, le(i / N) * L);
  c.quadraticCurveTo((tip + (te(1) - le(1)) * r) * L, (le(1) + te(1)) / 2 * L, tip * L, te(1) * L);
  for (let i = N; i >= 0; i--) c.lineTo(X(i / N) * L, te(i / N) * L);
  for (let i = 0; i <= N; i++) c.lineTo(-X(i / N) * L, te(i / N) * L);
  c.quadraticCurveTo(-(tip + (te(1) - le(1)) * r) * L, (le(1) + te(1)) / 2 * L, -tip * L, le(1) * L);
  c.closePath();
}

/* ---------- paint ---------- */
// soft-edged? no: camouflage was sprayed or brushed with fairly hard edges. RAF: flowing shapes; Luftwaffe: straight-edged splinters.
function rafCamo(c, L, seed, earth, green) {
  const R = mulberry32(seed);
  c.fillStyle = earth; c.fillRect(-L, -L, L * 2, L * 2);
  c.fillStyle = green;
  for (let n = 0; n < 16; n++) { // broad curving bands, each a closed smooth loop
    const cx0 = (R() - .5) * L, cy0 = (R() - .5) * L, rx = L * (.12 + R() * .16), ry = L * (.07 + R() * .1), a0 = R() * TAU, pts = [];
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, d = .7 + R() * .5; pts.push([cx0 + Math.cos(a + a0) * rx * d, cy0 + Math.sin(a + a0) * ry * d]); }
    c.beginPath();
    for (let k = 0; k < 8; k++) { const p = pts[k], q = pts[(k + 1) % 8]; const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; k ? c.quadraticCurveTo(p[0], p[1], mx, my) : c.moveTo(mx, my); }
    const p = pts[0], q = pts[1]; c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    c.fill();
  }
}
function splinter(c, L, seed, a, b) { // a straight-edged two-tone pattern: cut the square again and again, colour the pieces
  const R = mulberry32(seed);
  c.fillStyle = a; c.fillRect(-L, -L, L * 2, L * 2);
  const cut = (P, px, py, ang) => { const nx = -Math.sin(ang), ny = Math.cos(ang), A = [], B = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], dp = (p[0] - px) * nx + (p[1] - py) * ny, dq = (q[0] - px) * nx + (q[1] - py) * ny; (dp >= 0 ? A : B).push(p); if (dp * dq < 0) { const t = dp / (dp - dq), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; A.push(m); B.push(m); } } return [A, B]; };
  let pieces = [[[-L, -L], [L, -L], [L, L], [-L, L]]];
  for (let n = 0; n < 7; n++) { const next = []; for (const P of pieces) { if (P.length < 3) continue; const [A, B] = cut(P, (R() - .5) * L * .8, (R() - .5) * L * .8, R() * Math.PI); next.push(A, B); } pieces = next; }
  c.fillStyle = b;
  for (const P of pieces) if (P.length > 2 && R() < .5) { c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); }
}
// fill the current path with paint, then shade it; kind: 'body' (round across x, centred on cxs) or 'wing'
function finish(c, L, path, paint, kind, o) {
  o = o || {};
  c.save(); path(); c.clip();
  paint();
  if (kind === 'body') {
    const w = o.hw * L, x = (o.cx || 0) * L, g = c.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(.14, 'rgba(0,0,0,.06)'); g.addColorStop(.32, 'rgba(255,255,240,.26)'); g.addColorStop(.46, 'rgba(255,255,240,.06)');
    g.addColorStop(.7, 'rgba(0,0,0,.1)'); g.addColorStop(.9, 'rgba(0,0,0,.36)'); g.addColorStop(1, 'rgba(0,0,0,.55)');
    c.fillStyle = g; c.fillRect(-L, -L, L * 2, L * 2);
  } else {
    const g = c.createLinearGradient(-L * .5, -L * .3, L * .5, L * .3);
    g.addColorStop(0, 'rgba(255,255,240,.12)'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.16)');
    c.fillStyle = g; c.fillRect(-L, -L, L * 2, L * 2);
    if (o.le) { // the leading edge catches the light; the trailing edge falls away
      c.lineWidth = L * .022; c.strokeStyle = 'rgba(255,255,235,.16)'; c.beginPath(); o.le(); c.stroke();
      c.lineWidth = L * .008; c.strokeStyle = 'rgba(255,255,235,.22)'; c.stroke();
    }
    if (o.te) { c.lineWidth = L * .02; c.strokeStyle = 'rgba(0,0,0,.16)'; c.beginPath(); o.te(); c.stroke(); }
  }
  if (o.after) o.after();
  // wear: a fine speckle of chipped and dirty paint
  const R = mulberry32(o.seed || 9);
  for (let i = 0; i < 260; i++) { c.fillStyle = R() < .5 ? 'rgba(255,255,240,.07)' : 'rgba(0,0,0,.08)'; const s = L * (.002 + R() * .004); c.fillRect((R() - .5) * L, (R() - .5) * L, s, s); }
  c.restore();
  path(); c.strokeStyle = o.edge || 'rgba(14,16,12,.85)'; c.lineWidth = Math.max(1, L * .0045); c.stroke();
}
function lines(c, L, segs, a) { // panel lines: a dark seam with a faint lit edge beside it
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,' + (a || .28) + ')'; c.lineWidth = Math.max(.6, L * .0028); c.beginPath(); for (const s of segs) { c.moveTo(s[0] * L, s[1] * L); for (let i = 2; i < s.length; i += 2) c.lineTo(s[i] * L, s[i + 1] * L); } c.stroke();
  c.strokeStyle = 'rgba(255,255,240,' + (a || .28) * .4 + ')'; c.beginPath(); for (const s of segs) { c.moveTo(s[0] * L + L * .002, s[1] * L + L * .002); for (let i = 2; i < s.length; i += 2) c.lineTo(s[i] * L + L * .002, s[i + 1] * L + L * .002); } c.stroke();
}
// the shadow a fuselage throws onto the wing beside it
function rootShadow(c, L, x, y0, y1, w) {
  const g = c.createLinearGradient((x + w * .6) * L, 0, (x + w * 2.4) * L, 0);
  g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect((x + w * .6) * L, y0 * L, w * 1.8 * L, (y1 - y0) * L);
  const g2 = c.createLinearGradient((x - w * .6) * L, 0, (x - w * 1.8) * L, 0);
  g2.addColorStop(0, 'rgba(0,0,0,.25)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g2; c.fillRect((x - w * 1.8) * L, y0 * L, w * 1.2 * L, (y1 - y0) * L);
}
function glass(c, L, path, frames) { // a canopy: dark glass, the sky reflected in it, a hard highlight, its frames
  c.save(); path(); c.clip();
  const b = c.getTransform ? null : null; void b;
  c.fillStyle = '#1c2a32'; c.fillRect(-L, -L, L * 2, L * 2);
  const g = c.createLinearGradient(-L * .06, -L * .1, L * .06, L * .1); g.addColorStop(0, 'rgba(190,220,235,.85)'); g.addColorStop(.45, 'rgba(90,130,150,.45)'); g.addColorStop(1, 'rgba(20,30,36,0)');
  c.fillStyle = g; c.fillRect(-L, -L, L * 2, L * 2);
  if (frames) frames();
  c.restore();
  path(); c.strokeStyle = 'rgba(20,22,20,.9)'; c.lineWidth = Math.max(1, L * .005); c.stroke();
}
function spinner(c, L, x, y, r, col) {
  const g = c.createRadialGradient((x - r * .35) * L, (y - r * .4) * L, r * .1 * L, x * L, y * L, r * L);
  g.addColorStop(0, shade(col, .55)); g.addColorStop(.5, col); g.addColorStop(1, shade(col, -.55));
  c.fillStyle = g; c.beginPath(); c.ellipse(x * L, y * L, r * L, r * 1.25 * L, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = Math.max(.6, L * .003); c.stroke();
}
function exhaust(c, L, x, y0, y1, w) { // soot streaming back from the exhaust stubs
  const g = c.createLinearGradient(0, y0 * L, 0, y1 * L); g.addColorStop(0, 'rgba(20,18,16,.65)'); g.addColorStop(1, 'rgba(20,18,16,0)');
  c.fillStyle = g; c.beginPath(); c.moveTo((x - w * .5) * L, y0 * L); c.lineTo((x + w * .5) * L, y0 * L); c.lineTo((x + w * 1.4) * L, y1 * L); c.lineTo((x - w * 1.2) * L, y1 * L); c.closePath(); c.fill();
  c.fillStyle = '#2a2420'; for (let i = 0; i < 3; i++) c.fillRect((x - w * .45) * L, (y0 + i * .018) * L, w * .9 * L, .009 * L);
}
function rafRoundel(c, L, x, y, r) { // 1940 upper-wing roundel: dark blue ring, red centre
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(x * L + L * .002, y * L + L * .002, r * L, 0, TAU); c.fill();
  c.fillStyle = '#26366a'; c.beginPath(); c.arc(x * L, y * L, r * L, 0, TAU); c.fill();
  c.fillStyle = '#a8261f'; c.beginPath(); c.arc(x * L, y * L, r * .42 * L, 0, TAU); c.fill();
}
function cross(c, L, x, y, r) { // the Balkenkreuz: black, with white flanks
  c.save(); c.translate(x * L, y * L);
  const a = r * L, b = r * .22 * L, w = r * .22 * L;
  c.fillStyle = '#f1eee4'; c.fillRect(-a, -b - w, a * 2, (b + w) * 2); c.fillRect(-b - w, -a, (b + w) * 2, a * 2);
  c.fillStyle = '#121314'; c.fillRect(-a + w * .2, -b, a * 2 - w * .4, b * 2); c.fillRect(-b, -a + w * .2, b * 2, a * 2 - w * .4);
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = Math.max(.5, L * .002); c.strokeRect(-a, -b - w, a * 2, (b + w) * 2);
  c.restore();
}

/* ---------- the aircraft ---------- */
const PLANES = {
  // Supermarine Spitfire Mk I: the elliptical wing; Dark Earth and Dark Green
  spitfire(c, L, mk) {
    const mk5 = !!mk, mk9 = mk === 9;
    const earth = mk5 ? '#6f7372' : '#6e5c3f', green = '#3e4a30', camo = () => rafCamo(c, L, mk5 ? 43 : 41, earth, green);
    const tip = .48, c0 = .215, yq = -.07, ch = f => c0 * Math.sqrt(Math.max(0, 1 - f * f));
    const le = f => yq - .28 * ch(f), te = f => yq + .72 * ch(f);
    const hw = profile([[-.4, .018], [-.37, .036], [-.3, .045], [-.12, .047], [.05, .04], [.22, .024], [.38, .012]]);
    const ttip = .17, tc = f => .085 * Math.sqrt(Math.max(0, 1 - f * f)), tle = f => .345 - .3 * tc(f), tte = f => .345 + .7 * tc(f);
    // tailplane
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: 0 }), camo, 'wing', { seed: 3, le: () => { for (let i = 0; i <= 20; i++) { const f = -1 + i / 10; c.lineTo(f * ttip * L, tle(Math.abs(f)) * L); } } });
    lines(c, L, [[-ttip * .9, .37, ttip * .9, .37]], .3);
    // wings
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: 0 }), camo, 'wing', {
      seed: 5, le: () => { for (let i = 0; i <= 40; i++) { const f = -1 + i / 20; c.lineTo(f * tip * L, le(Math.abs(f)) * L); } },
      te: () => { for (let i = 0; i <= 40; i++) { const f = -1 + i / 20; c.lineTo(f * tip * L, te(Math.abs(f)) * L); } },
      after: () => {
        rootShadow(c, L, 0, -.16, .12, .045);
        if (mk9) for (const s of [-1, 1]) { c.save(); c.beginPath(); c.rect(s > 0 ? .17 * L : -.33 * L, -L, .16 * L, 2 * L); c.clip(); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#141414' : '#e8e6de'; c.fillRect((s > 0 ? .17 : -.33) * L + i * .032 * L, -L, .032 * L, 2 * L); } c.restore(); } // invasion stripes
        rafRoundel(c, L, -.38, -.065, .045); rafRoundel(c, L, .38, -.065, .045);
        if (mk5) for (const s of [-1, 1]) { c.fillStyle = '#26282a'; c.fillRect(s * .19 * L - L * .005, (le(.19 / tip) - .05) * L, L * .01, L * .055); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(s * .19 * L, (le(.19 / tip) + .03) * L, .012 * L, .03 * L, 0, 0, TAU); c.fill(); for (const x of [.25, .28]) { c.fillStyle = 'rgba(25,20,15,.8)'; c.fillRect(s * x * L - L * .003, le(x / tip) * L, L * .006, L * .008); } } // the Hispano barrels and their blisters
        else for (const s of [-1, 1]) for (const x of [.17, .2, .23, .28]) { c.fillStyle = 'rgba(25,20,15,.8)'; c.fillRect(s * x * L - L * .003, le(x / tip) * L, L * .006, L * .008); } // gun ports, patched over
      }
    });
    for (const s of [-1, 1]) lines(c, L, [[s * .25, te(.25 / tip) - .005, s * .43, te(.43 / tip) - .004], [s * .25, te(.25 / tip) - .04, s * .25, te(.25 / tip)], [s * .06, -.02, s * .25, -.02], [s * .1, le(.1 / tip) + .02, s * .4, le(.4 / tip) + .015]], .26);
    // fuselage
    finish(c, L, () => bodyPath(c, L, 0, -.4, .39, hw), camo, 'body', { hw: .047, seed: 7, after: () => {
      exhaust(c, L, -.045, -.33, -.16, .012); exhaust(c, L, .045, -.33, -.16, .012);
      lines(c, L, [[-.04, -.27, .04, -.27], [-.044, -.2, .044, -.2], [-.04, .1, .04, .1], [-.03, .22, .03, .22]], .22);
      c.fillStyle = mk5 ? '#b9c6a6' : '#c8b46e'; if (mk5) c.fillRect(-L, .25 * L, L * 2, .03 * L); else c.fillRect(-.02 * L, .26 * L, .04 * L, .01 * L);
      if (mk9) { for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#141414' : '#e8e6de'; c.fillRect(-L, (.12 + i * .02) * L, 2 * L, .02 * L); } c.fillStyle = '#e8e6de'; c.fillRect(-.012 * L, -.36 * L, .024 * L, .024 * L); c.fillStyle = '#b3261e'; c.fillRect(-.012 * L, -.36 * L, .012 * L, .012 * L); c.fillRect(0, -.348 * L, .012 * L, .012 * L); } // the fuselage stripes; the Polish check on the nose
    } });
    // the fin seen from above, the canopy, the spinner
    c.fillStyle = shade(green, -.2); c.beginPath(); c.ellipse(0, .36 * L, .008 * L, .05 * L, 0, 0, TAU); c.fill();
    glass(c, L, () => { c.beginPath(); c.ellipse(0, -.075 * L, .026 * L, .07 * L, 0, 0, TAU); }, () => { c.strokeStyle = 'rgba(30,30,28,.9)'; c.lineWidth = L * .004; c.beginPath(); c.moveTo(-.03 * L, -.11 * L); c.lineTo(.03 * L, -.11 * L); c.moveTo(-.03 * L, -.04 * L); c.lineTo(.03 * L, -.04 * L); c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-.009 * L, -.1 * L, .005 * L, .02 * L, -.1, 0, TAU); c.fill(); });
    spinner(c, L, 0, -.415, .025, mk5 ? '#b9c6a6' : '#2e2a26');
  },
  spitfire5(c, L) { PLANES.spitfire(c, L, 5); },
  spitfire9(c, L) { PLANES.spitfire(c, L, 9); },
  // Hawker Hurricane Mk IIc, tropicalised: a thick wing with four cannon, a humped back; Dark Earth and Middle Stone
  hurricane(c, L) {
    const camo = () => rafCamo(c, L, 51, '#b09a6c', '#7a6544');
    const tip = .47, le = f => -.105 + .035 * f, te = f => .105 - .055 * f;
    const hw = profile([[-.4, .02], [-.37, .044], [-.28, .052], [-.1, .055], [.1, .045], [.25, .026], [.38, .012]]);
    const ttip = .16, tle = f => .3 + .01 * f, tte = f => .37 - .02 * f;
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: .6 }), camo, 'wing', { seed: 52 });
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .7 }), camo, 'wing', {
      seed: 53, le: () => { c.moveTo(-tip * L, le(1) * L); c.lineTo(0, le(0) * L); c.lineTo(tip * L, le(1) * L); },
      after: () => { rootShadow(c, L, 0, -.12, .1, .052); rafRoundel(c, L, -.34, -.03, .05); rafRoundel(c, L, .34, -.03, .05);
        for (const s of [-1, 1]) for (const x of [.16, .21]) { c.fillStyle = '#26282a'; c.fillRect(s * x * L - .005 * L, (le(x / tip) - .06) * L, .01 * L, .065 * L); } } // four Hispanos
    });
    for (const s of [-1, 1]) lines(c, L, [[s * .07, -.02, s * .45, -.022], [s * .22, te(.47) - .03, s * .44, te(.94) - .025]], .26);
    finish(c, L, () => bodyPath(c, L, 0, -.4, .38, hw), camo, 'body', { hw: .055, seed: 54, after: () => { exhaust(c, L, -.05, -.32, -.16, .012); exhaust(c, L, .05, -.32, -.16, .012); lines(c, L, [[-.05, -.26, .05, -.26], [-.04, .12, .04, .12]], .22); } });
    c.fillStyle = shade('#7a6544', -.2); c.beginPath(); c.ellipse(0, .35 * L, .009 * L, .05 * L, 0, 0, TAU); c.fill();
    glass(c, L, () => { c.beginPath(); c.ellipse(0, -.06 * L, .028 * L, .07 * L, 0, 0, TAU); }, () => { c.strokeStyle = 'rgba(30,30,28,.9)'; c.lineWidth = L * .004; c.beginPath(); c.moveTo(-.03 * L, -.1 * L); c.lineTo(.03 * L, -.1 * L); c.moveTo(-.03 * L, -.03 * L); c.lineTo(.03 * L, -.03 * L); c.stroke(); });
    spinner(c, L, 0, -.415, .026, '#2e2a26');
  },
  // Macchi C.202 Folgore: slim and clean, sand with green 'smoke rings', a white band on the fuselage
  c202(c, L) {
    const camo = () => { c.fillStyle = '#c3a66c'; c.fillRect(-L, -L, 2 * L, 2 * L); const R = mulberry32(202); c.strokeStyle = 'rgba(70,84,48,.75)'; c.lineWidth = L * .008; for (let i = 0; i < 70; i++) { c.beginPath(); c.arc((R() - .5) * L, (R() - .5) * L, L * (.012 + R() * .012), 0, TAU); c.stroke(); } };
    const tip = .46, le = f => -.1 + .025 * f, te = f => .09 - .06 * f;
    const hw = profile([[-.42, .022], [-.39, .036], [-.3, .043], [-.1, .044], [.1, .034], [.26, .02], [.38, .01]]);
    finish(c, L, () => wingPath(c, L, .15, f => .3 + .01 * f, f => .37 - .03 * f, { round: .6 }), camo, 'wing', { seed: 55 });
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .7 }), camo, 'wing', { seed: 56, after: () => { rootShadow(c, L, 0, -.12, .1, .044); c.fillStyle = 'rgba(240,238,230,.85)'; for (const s of [-1, 1]) { c.save(); c.beginPath(); c.rect(s > 0 ? (tip - .07) * L : -tip * L, -L, .07 * L, 2 * L); c.clip(); wingPath(c, L, tip, le, te, { round: .7 }); c.fill(); c.restore(); } } }); // white wingtips? no: the theatre's white undersides show at the tips
    for (const s of [-1, 1]) lines(c, L, [[s * .06, -.02, s * .42, -.022], [s * .2, te(.43) - .03, s * .43, te(.93) - .025]], .26);
    finish(c, L, () => bodyPath(c, L, 0, -.42, .38, hw), camo, 'body', { hw: .044, seed: 57, after: () => { c.fillStyle = '#efece2'; c.fillRect(-L, .18 * L, 2 * L, .035 * L); exhaust(c, L, -.042, -.32, -.16, .011); exhaust(c, L, .042, -.32, -.16, .011); } });
    glass(c, L, () => { c.beginPath(); c.moveTo(-.022 * L, -.13 * L); c.lineTo(.022 * L, -.13 * L); c.lineTo(.026 * L, -.02 * L); c.lineTo(-.026 * L, -.02 * L); c.closePath(); }, () => { c.strokeStyle = 'rgba(40,42,36,.95)'; c.lineWidth = L * .005; c.beginPath(); c.moveTo(-.03 * L, -.08 * L); c.lineTo(.03 * L, -.08 * L); c.stroke(); });
    spinner(c, L, 0, -.425, .022, '#3a3a34');
  },
  // Savoia-Marchetti SM.79: three engines, the hump behind the cockpit, long tapering wings
  sm79(c, L) {
    const camo = () => { c.fillStyle = '#c1a46c'; c.fillRect(-L, -L, 2 * L, 2 * L); const R = mulberry32(79); for (let i = 0; i < 120; i++) { c.fillStyle = 'rgba(80,90,56,.55)'; ell(c, (R() - .5) * L, (R() - .5) * L, L * (.006 + R() * .012), L * (.005 + R() * .01)); c.fill(); } };
    const tip = .49, ch = f => .2 - .11 * f, le = f => -.09 + .04 * f, te = f => le(f) + ch(f);
    const hw = profile([[-.42, .024], [-.38, .04], [-.25, .048], [-.12, .056], [.05, .046], [.25, .026], [.42, .011]]);
    finish(c, L, () => wingPath(c, L, .16, f => .34, f => .41 - .02 * f, { round: .6 }), camo, 'wing', { seed: 58 });
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .5 }), camo, 'wing', { seed: 59, after: () => { rootShadow(c, L, 0, -.1, .1, .05); for (const s of [-1, 1]) rootShadow(c, L, s * .2, -.06, .06, .026); } });
    for (const s of [-1, 1]) {
      lines(c, L, [[s * .06, -.01, s * .47, .0], [s * .25, te(.51) - .03, s * .46, te(.94) - .02]], .26);
      const nh = profile([[-.2, .014], [-.18, .026], [-.12, .028], [-.04, .02], [-.01, .008]]);
      finish(c, L, () => bodyPath(c, L, s * .2, -.2, -.01, nh), camo, 'body', { hw: .028, cx: s * .2, seed: 60 + s });
      c.fillStyle = '#3a3830'; c.beginPath(); c.ellipse(s * .2 * L, -.2 * L, .026 * L, .01 * L, 0, 0, TAU); c.fill(); spinner(c, L, s * .2, -.205, .012, '#3a3a34');
    }
    finish(c, L, () => bodyPath(c, L, 0, -.42, .43, hw), camo, 'body', { hw: .056, seed: 62, after: () => { c.fillStyle = '#efece2'; c.fillRect(-L, .2 * L, 2 * L, .03 * L); c.fillStyle = '#3a3830'; c.fillRect(-L, -L, 2 * L, (1 - .4) * L); } });
    glass(c, L, () => { c.beginPath(); c.moveTo(-.024 * L, -.3 * L); c.lineTo(.024 * L, -.3 * L); c.lineTo(.026 * L, -.2 * L); c.lineTo(-.026 * L, -.2 * L); c.closePath(); });
    c.fillStyle = shade('#c1a46c', -.15); c.beginPath(); c.ellipse(0, -.1 * L, .03 * L, .07 * L, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(30,40,46,.8)'; c.fillRect(-.012 * L, -.05 * L, .024 * L, .03 * L); // the hump and its gun position
    spinner(c, L, 0, -.43, .016, '#3a3a34');
  },
  // Junkers Ju 52: three engines, corrugated metal, broad wings with the Junkers flaps; dark green with a white theatre band
  ju52(c, L) {
    const a = '#3e4a36', b = '#2e382a', camo = () => splinter(c, L, 52, a, b), corr = (x0, x1, y0, y1) => { c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = L * .002; c.beginPath(); for (let x = x0; x < x1; x += .012) { c.moveTo(x * L, y0 * L); c.lineTo(x * L, y1 * L); } c.stroke(); };
    const tip = .48, ch = f => .22 - .1 * f, le = f => -.11 + .04 * f, te = f => le(f) + ch(f);
    const hw = profile([[-.4, .026], [-.37, .044], [-.25, .05], [0, .05], [.2, .034], [.42, .012]]);
    finish(c, L, () => wingPath(c, L, .17, f => .32, f => .41, { round: .3 }), camo, 'wing', { seed: 63 });
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .4 }), camo, 'wing', { seed: 64, after: () => { c.save(); wingPath(c, L, tip, le, te, { round: .4 }); c.clip(); c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = L * .002; c.beginPath(); for (let y = -.11; y < .12; y += .01) { c.moveTo(-L, y * L); c.lineTo(L, y * L); } c.stroke(); c.restore(); rootShadow(c, L, 0, -.1, .1, .05); for (const s of [-1, 1]) { rootShadow(c, L, s * .21, -.08, .05, .024); cross(c, L, s * .38, -.02, .035); } } });
    for (const s of [-1, 1]) { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(s > 0 ? .05 * L : -tip * L, (te(.5) + .004) * L, (tip - .05) * L, .012 * L); } // the separate flaps behind the wing
    for (const s of [-1, 1]) { const nh = profile([[-.2, .012], [-.18, .026], [-.12, .028], [0, .02], [.04, .008]]); finish(c, L, () => bodyPath(c, L, s * .21, -.2, .04, nh), camo, 'body', { hw: .028, cx: s * .21, seed: 65 + s }); spinner(c, L, s * .21, -.205, .012, '#2e2a26'); }
    finish(c, L, () => bodyPath(c, L, 0, -.4, .42, hw), camo, 'body', { hw: .05, seed: 67, after: () => { corr(-.05, .05, -.2, .4); c.fillStyle = '#e6e4dc'; c.fillRect(-L, .22 * L, 2 * L, .04 * L); c.fillStyle = '#2a2a26'; c.fillRect(-L, -L, 2 * L, (1 - .37) * L); } });
    glass(c, L, () => { c.beginPath(); c.moveTo(-.03 * L, -.32 * L); c.lineTo(.03 * L, -.32 * L); c.lineTo(.034 * L, -.26 * L); c.lineTo(-.034 * L, -.26 * L); c.closePath(); });
    spinner(c, L, 0, -.41, .016, '#2e2a26');
  },
  // Messerschmitt Me 323 Gigant: a glider given six engines; a high wing braced by struts, a fuselage like a barn
  me323(c, L) {
    const a = '#3c4834', b = '#2c3628', camo = () => splinter(c, L, 323, a, b);
    const tip = .49, le = f => -.15 + .02 * f, te = f => .02 - .02 * f;
    const hw = profile([[-.44, .04], [-.4, .066], [-.3, .072], [.1, .07], [.3, .04], [.44, .014]]);
    finish(c, L, () => wingPath(c, L, .18, f => .36, f => .44 - .02 * f, { round: .3 }), camo, 'wing', { seed: 68 });
    finish(c, L, () => bodyPath(c, L, 0, -.44, .44, hw), camo, 'body', { hw: .072, seed: 69, after: () => { c.fillStyle = '#e6e4dc'; c.fillRect(-L, .24 * L, 2 * L, .04 * L); lines(c, L, [[0, -.44, 0, -.36]], .4); } }); // the clamshell nose doors
    for (const s of [-1, 1]) { c.strokeStyle = '#2a2e26'; c.lineWidth = L * .006; c.beginPath(); c.moveTo(s * .06 * L, .0); c.lineTo(s * .2 * L, -.06 * L); c.stroke(); } // the wing struts
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .3 }), camo, 'wing', { seed: 70, after: () => { rootShadow(c, L, 0, -.15, .02, .07); for (const x of [-.36, -.24, -.12, .12, .24, .36]) rootShadow(c, L, x, -.14, .0, .02); cross(c, L, -.44, -.07, .03); cross(c, L, .44, -.07, .03); } });
    for (const x of [-.36, -.24, -.12, .12, .24, .36]) { const nh = profile([[-.22, .01], [-.2, .02], [-.14, .022], [-.06, .018], [-.02, .008]]); finish(c, L, () => bodyPath(c, L, x, -.22, -.02, nh), camo, 'body', { hw: .022, cx: x, seed: 71 + x * 10 }); spinner(c, L, x, -.222, .01, '#2e2a26'); }
    glass(c, L, () => { c.beginPath(); c.moveTo(-.02 * L, -.3 * L); c.lineTo(.02 * L, -.3 * L); c.lineTo(.022 * L, -.24 * L); c.lineTo(-.022 * L, -.24 * L); c.closePath(); });
  },
  // Messerschmitt Me 262: the jet. Swept wings, two turbines slung beneath, a shark's nose with four cannon
  me262(c, L) {
    const camo = () => { c.fillStyle = '#6e7458'; c.fillRect(-L, -L, 2 * L, 2 * L); const R = mulberry32(262); for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(70,66,58,.7)'; ell(c, (R() - .5) * L, (R() - .5) * L, L * (.03 + R() * .05), L * (.02 + R() * .03)); c.fill(); } };
    const tip = .48, le = f => -.06 + .13 * f, te = f => .1 + .03 * f;
    const hw = profile([[-.44, .006], [-.4, .026], [-.3, .04], [-.1, .042], [.15, .03], [.32, .016], [.42, .008]]);
    finish(c, L, () => wingPath(c, L, .16, f => .33 + .05 * f, f => .41 + .02 * f, { round: .3 }), camo, 'wing', { seed: 72 });
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .4 }), camo, 'wing', { seed: 73, after: () => { rootShadow(c, L, 0, -.06, .12, .042); cross(c, L, -.36, .1, .035); cross(c, L, .36, .1, .035); } });
    for (const s of [-1, 1]) { const nh = profile([[-.16, .022], [-.14, .03], [0, .03], [.12, .024], [.16, .012]]); finish(c, L, () => bodyPath(c, L, s * .2, -.16, .16, nh), () => { c.fillStyle = '#5c6248'; c.fillRect(-L, -L, 2 * L, 2 * L); }, 'body', { hw: .03, cx: s * .2, seed: 74 + s }); c.fillStyle = '#1a1a18'; c.beginPath(); c.ellipse(s * .2 * L, -.158 * L, .02 * L, .007 * L, 0, 0, TAU); c.fill(); }
    finish(c, L, () => bodyPath(c, L, 0, -.44, .42, hw), camo, 'body', { hw: .042, seed: 76, after: () => { c.fillStyle = '#1a1a18'; for (const x of [-.012, -.004, .004, .012]) c.fillRect((x - .002) * L, -.36 * L, .004 * L, .02 * L); } });
    glass(c, L, () => { c.beginPath(); c.ellipse(0, -.1 * L, .022 * L, .06 * L, 0, 0, TAU); });
  },
  // the Mistel: a Ju 88 packed with explosive, flown into its target by the Fw 190 riding on its back
  mistel(c, L) {
    PLANES.ju88(c, L);
    c.fillStyle = '#c8b040'; c.beginPath(); c.ellipse(0, -.37 * L, .05 * L, .03 * L, 0, 0, TAU); c.fill(); // the warhead nose in place of the cockpit
    c.strokeStyle = '#2a2c28'; c.lineWidth = L * .006; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * .04 * L, -.06 * L); c.lineTo(s * .13 * L, -.1 * L); c.moveTo(0, .1 * L); c.lineTo(0, .04 * L); } c.stroke(); // the struts
    c.save(); c.translate(0, -.02 * L); c.scale(.56, .56); c.globalAlpha = .35; c.fillStyle = '#000'; c.translate(.03 * L, .04 * L); c.beginPath(); c.ellipse(0, 0, .48 * L, .1 * L, 0, 0, TAU); c.fill(); c.restore();
    c.save(); c.translate(0, -.04 * L); c.scale(.56, .56); PLANES.fw190(c, L); c.restore();
  },
  // the V-1: a stubby cigar with short wings, its pulse jet riding on its back
  v1(c, L) {
    const col = () => { c.fillStyle = '#6e7466'; c.fillRect(-L, -L, 2 * L, 2 * L); };
    finish(c, L, () => wingPath(c, L, .14, f => .32, f => .38, { round: 0 }), col, 'wing', { seed: 80 });
    finish(c, L, () => wingPath(c, L, .26, f => -.02, f => .07, { round: .1 }), col, 'wing', { seed: 81 });
    finish(c, L, () => bodyPath(c, L, 0, -.44, .32, profile([[-.44, .01], [-.4, .04], [-.2, .055], [.2, .05], [.32, .02]])), col, 'body', { hw: .055, seed: 82, after: () => { c.fillStyle = '#7a4a2a'; c.fillRect(-L, -L, 2 * L, (1 - .38) * L); } });
    finish(c, L, () => bodyPath(c, L, 0, .02, .48, profile([[.02, .02], [.06, .03], [.4, .028], [.48, .024]])), () => { c.fillStyle = '#4a4c44'; c.fillRect(-L, -L, 2 * L, 2 * L); }, 'body', { hw: .03, seed: 83 });
    c.fillStyle = '#16161a'; c.beginPath(); c.ellipse(0, .48 * L, .022 * L, .006 * L, 0, 0, TAU); c.fill();
  },
  // Focke-Wulf Fw 190 A: the radial engine in a tight round cowling, a wide-track wing, a blown canopy; grey splinter
  fw190(c, L) {
    const a = '#4c544c', b = '#7b7984', camo = () => splinter(c, L, 190, a, b);
    const tip = .47, le = f => -.115 + .045 * f, te = f => .095 - .075 * f;
    const hw = profile([[-.42, .052], [-.39, .062], [-.31, .06], [-.12, .052], [.06, .039], [.24, .022], [.38, .011]]);
    const ttip = .16, tle = f => .3 + .012 * f, tte = f => .375 - .03 * f;
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: .55 }), camo, 'wing', { seed: 31 });
    lines(c, L, [[-ttip * .9, .355, ttip * .9, .355]], .3);
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .65 }), camo, 'wing', {
      seed: 32, le: () => { c.moveTo(-tip * L, le(1) * L); c.lineTo(0, le(0) * L); c.lineTo(tip * L, le(1) * L); },
      te: () => { c.moveTo(-tip * L, te(1) * L); c.lineTo(0, te(0) * L); c.lineTo(tip * L, te(1) * L); },
      after: () => {
        rootShadow(c, L, 0, -.12, .1, .048);
        cross(c, L, -.32, -.03, .045); cross(c, L, .32, -.03, .045);
        for (const s of [-1, 1]) for (const x of [.085, .2]) { c.fillStyle = 'rgba(20,20,18,.85)'; c.fillRect(s * x * L - L * .004, (le(x / tip) - .012) * L, L * .008, L * .02); } // the cannon in the roots and out along the wing
      }
    });
    for (const s of [-1, 1]) lines(c, L, [[s * .2, te(.2 / tip) - .035, s * .44, te(.94) - .03], [s * .2, te(.2 / tip) - .035, s * .2, te(.2 / tip)], [s * .06, -.02, s * .42, -.025], [s * .1, le(.21) + .028, s * .43, le(.92) + .024]], .26);
    finish(c, L, () => bodyPath(c, L, 0, -.42, .385, hw), camo, 'body', { hw: .062, seed: 33, after: () => {
      c.fillStyle = '#2b2e2a'; c.fillRect(-L, -L, L * 2, (-.385 + 1) * L);       // the cowling ring
      c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = L * .003; c.beginPath(); for (let i = -4; i <= 4; i++) { c.moveTo(i * .011 * L, -.385 * L); c.lineTo(i * .011 * L, -.36 * L); } c.stroke(); // the cooling gills
      exhaust(c, L, -.054, -.3, -.12, .013); exhaust(c, L, .054, -.3, -.12, .013);
      lines(c, L, [[-.058, -.3, .058, -.3], [-.052, -.2, .052, -.2], [-.035, .12, .035, .12]], .22);
    } });
    c.fillStyle = shade(a, -.25); c.fillRect(-.006 * L, .3 * L, .012 * L, .09 * L);
    glass(c, L, () => { c.beginPath(); c.ellipse(0, -.06 * L, .03 * L, .085 * L, 0, 0, TAU); }, () => { c.strokeStyle = 'rgba(40,42,36,.9)'; c.lineWidth = L * .005; c.beginPath(); c.moveTo(-.034 * L, -.115 * L); c.lineTo(.034 * L, -.115 * L); c.stroke(); c.fillStyle = 'rgba(255,255,255,.65)'; c.beginPath(); c.ellipse(-.01 * L, -.08 * L, .006 * L, .025 * L, -.1, 0, TAU); c.fill(); });
    spinner(c, L, 0, -.425, .03, '#2b322c');
    c.strokeStyle = 'rgba(240,240,230,.8)'; c.lineWidth = L * .004; c.beginPath(); c.arc(0, -.425 * L, .016 * L, .5, 2.6); c.stroke(); // the white spiral on the spinner
  },
  // Arado Ar 196: a floatplane; two long floats under a square-cut wing, a long glasshouse for pilot and gunner; sea greens
  ar196(c, L) {
    const a = '#3f4b3c', b = '#2d3934', camo = () => splinter(c, L, 196, a, b);
    const tip = .48, le = f => -.1 + .01 * f, te = f => .085 - .01 * f;
    const hw = profile([[-.4, .046], [-.37, .054], [-.3, .05], [-.1, .045], [.1, .033], [.26, .019], [.4, .01]]);
    const ttip = .17, tle = f => .3, tte = f => .38 - .02 * f;
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: .4 }), camo, 'wing', { seed: 34 });
    for (const s of [-1, 1]) { // the floats, seen below the wing, with their struts
      const fh = profile([[-.36, .006], [-.32, .022], [-.2, .03], [0, .03], [.15, .02], [.24, .006]]);
      finish(c, L, () => bodyPath(c, L, s * .15, -.36, .24, fh), () => { c.fillStyle = shade(b, .2); c.fillRect(-L, -L, L * 2, L * 2); }, 'body', { hw: .03, cx: s * .15, seed: 35 + s });
      c.strokeStyle = '#1e2420'; c.lineWidth = L * .006; c.beginPath(); c.moveTo(s * .05 * L, -.05 * L); c.lineTo(s * .14 * L, -.16 * L); c.stroke();
    }
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .2 }), camo, 'wing', {
      seed: 36, le: () => { c.moveTo(-tip * L, le(1) * L); c.lineTo(tip * L, le(1) * L); },
      after: () => { rootShadow(c, L, 0, -.1, .09, .044); cross(c, L, -.36, -.008, .042); cross(c, L, .36, -.008, .042); }
    });
    for (const s of [-1, 1]) lines(c, L, [[s * .24, .045, s * .47, .045], [s * .24, .045, s * .24, .085], [s * .05, -.03, s * .46, -.03]], .26);
    finish(c, L, () => bodyPath(c, L, 0, -.4, .4, hw), camo, 'body', { hw: .047, seed: 37, after: () => {
      c.fillStyle = '#2b2e2a'; c.fillRect(-L, -L, L * 2, (-.375 + 1) * L);
      exhaust(c, L, -.044, -.34, -.2, .011); exhaust(c, L, .044, -.34, -.2, .011);
      lines(c, L, [[-.04, -.28, .04, -.28], [-.035, .16, .035, .16]], .22);
    } });
    c.fillStyle = shade(a, -.25); c.fillRect(-.006 * L, .32 * L, .012 * L, .09 * L);
    glass(c, L, () => { c.beginPath(); c.moveTo(-.024 * L, -.2 * L); c.lineTo(.024 * L, -.2 * L); c.lineTo(.026 * L, .08 * L); c.lineTo(-.026 * L, .08 * L); c.closePath(); }, () => { c.strokeStyle = 'rgba(40,42,36,.95)'; c.lineWidth = L * .005; c.beginPath(); for (let y = -.17; y < .08; y += .04) { c.moveTo(-.03 * L, y * L); c.lineTo(.03 * L, y * L); } c.stroke(); });
    spinner(c, L, 0, -.405, .024, '#2b2e2a');
  },
  // Messerschmitt Bf 109 E: square-cut wings and tail, a yellow nose for the Channel front
  bf109(c, L) {
    const a = '#566050', b = '#8c907e', camo = () => splinter(c, L, 77, a, b);
    const tip = .45, le = f => -.105 + .02 * f, te = f => .085 - .06 * f;
    const hw = profile([[-.42, .02], [-.39, .034], [-.3, .042], [-.1, .043], [.08, .034], [.25, .02], [.37, .01]]);
    const ttip = .15, tle = f => .3 + .01 * f, tte = f => .37 - .02 * f;
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: .4 }), camo, 'wing', { seed: 2, after: () => { c.fillStyle = '#d8b53a'; c.fillRect(-L, .2 * L, L * 2, .2 * L * 0); } });
    lines(c, L, [[-ttip * .9, .355, ttip * .9, .355]], .3);
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .55 }), camo, 'wing', {
      seed: 4, le: () => { c.moveTo(-tip * L, le(1) * L); c.lineTo(0, le(0) * L); c.lineTo(tip * L, le(1) * L); },
      te: () => { c.moveTo(-tip * L, te(1) * L); c.lineTo(0, te(0) * L); c.lineTo(tip * L, te(1) * L); },
      after: () => {
        rootShadow(c, L, 0, -.12, .1, .042);
        c.fillStyle = '#e0bc3e'; for (const s of [-1, 1]) { c.save(); c.beginPath(); c.rect(s > 0 ? (tip - .05) * L : -tip * L, -L, .05 * L, L * 2); c.clip(); wingPath(c, L, tip, le, te, { round: .55 }); c.fill(); c.restore(); } // yellow wingtips
        cross(c, L, -.31, -.02, .05); cross(c, L, .31, -.02, .05);
      }
    });
    for (const s of [-1, 1]) lines(c, L, [[s * .22, te(.22 / tip) - .035, s * .42, te(.42 / tip) - .03], [s * .22, te(.22 / tip) - .035, s * .22, te(.22 / tip)], [s * .05, -.015, s * .4, -.015], [s * .12, le(.27) + .025, s * .4, le(.9) + .022]], .26);
    finish(c, L, () => bodyPath(c, L, 0, -.42, .385, hw), () => { camo(); c.fillStyle = '#e0bc3e'; c.fillRect(-L, -L, L * 2, (-.27 + 1) * L); }, 'body', { hw: .043, seed: 6, after: () => {
      exhaust(c, L, -.042, -.3, -.15, .011); exhaust(c, L, .042, -.3, -.15, .011);
      lines(c, L, [[-.04, -.27, .04, -.27], [-.042, -.18, .042, -.18], [-.035, .12, .035, .12]], .22);
    } });
    c.fillStyle = shade(a, -.25); c.fillRect(-.006 * L, .31 * L, .012 * L, .085 * L);
    glass(c, L, () => { c.beginPath(); c.moveTo(-.022 * L, -.15 * L); c.lineTo(.022 * L, -.15 * L); c.lineTo(.026 * L, -.02 * L); c.lineTo(-.026 * L, -.02 * L); c.closePath(); }, () => { c.strokeStyle = 'rgba(40,42,36,.95)'; c.lineWidth = L * .005; c.beginPath(); for (const y of [-.12, -.085, -.05]) { c.moveTo(-.03 * L, y * L); c.lineTo(.03 * L, y * L); } c.moveTo(0, -.15 * L); c.lineTo(0, -.02 * L); c.stroke(); });
    spinner(c, L, 0, -.43, .022, '#e0bc3e');
  },
  // Junkers Ju 87 B: the Stuka; cranked wings, a long glasshouse canopy, the spatted wheels poking ahead of the wing
  ju87(c, L) {
    const a = '#525a46', b = '#30372b', camo = () => splinter(c, L, 87, a, b);
    const tip = .48, le = f => -.1 + .015 * f, te = f => .075 - .045 * f;
    const hw = profile([[-.4, .03], [-.36, .045], [-.25, .05], [-.05, .05], [.15, .036], [.33, .015], [.4, .012]]);
    const ttip = .17, tle = f => .3, tte = f => .38 - .015 * f;
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: .5 }), camo, 'wing', { seed: 8 });
    for (const s of [-1, 1]) { c.strokeStyle = '#2a2e26'; c.lineWidth = L * .005; c.beginPath(); c.moveTo(s * .03 * L, .36 * L); c.lineTo(s * .1 * L, .33 * L); c.stroke(); } // the tail struts
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .6 }), camo, 'wing', {
      seed: 9, le: () => { c.moveTo(-tip * L, le(1) * L); c.lineTo(0, le(0) * L); c.lineTo(tip * L, le(1) * L); },
      after: () => { rootShadow(c, L, 0, -.12, .1, .05); cross(c, L, -.34, -.015, .045); cross(c, L, .34, -.015, .045); }
    });
    for (const s of [-1, 1]) {
      lines(c, L, [[s * .15, le(.31), s * .15, te(.31)], [s * .2, .04, s * .45, .03], [s * .16, -.07, s * .44, -.068]], .3); // the crank, the dive brakes
      // the spatted undercarriage, ahead of the wing at the crank
      const x = s * .15; c.fillStyle = shade(a, -.1); c.beginPath(); c.ellipse(x * L, -.13 * L, .016 * L, .036 * L, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(10,12,10,.8)'; c.lineWidth = L * .004; c.stroke();
      c.fillStyle = 'rgba(255,255,240,.18)'; c.beginPath(); c.ellipse((x - .006) * L, -.14 * L, .005 * L, .022 * L, 0, 0, TAU); c.fill();
    }
    finish(c, L, () => bodyPath(c, L, 0, -.4, .4, hw), camo, 'body', { hw: .05, seed: 10, after: () => {
      exhaust(c, L, -.048, -.33, -.2, .012); exhaust(c, L, .048, -.33, -.2, .012);
      c.fillStyle = 'rgba(20,20,18,.6)'; c.fillRect(-.03 * L, -.39 * L, .06 * L, .025 * L); // the chin radiator
      lines(c, L, [[-.045, -.24, .045, -.24], [-.04, .18, .04, .18]], .22);
      c.fillStyle = '#e0bc3e'; c.fillRect(-.03 * L, .27 * L, .06 * L, .012 * L);
    } });
    glass(c, L, () => { c.beginPath(); c.moveTo(-.024 * L, -.17 * L); c.lineTo(.024 * L, -.17 * L); c.lineTo(.028 * L, .07 * L); c.lineTo(-.028 * L, .07 * L); c.closePath(); }, () => { c.strokeStyle = 'rgba(40,42,36,.95)'; c.lineWidth = L * .005; c.beginPath(); for (let y = -.14; y < .07; y += .035) { c.moveTo(-.03 * L, y * L); c.lineTo(.03 * L, y * L); } c.moveTo(0, -.17 * L); c.lineTo(0, .07 * L); c.stroke(); });
    spinner(c, L, 0, -.41, .022, '#2e2a26');
  },
  // Messerschmitt Bf 110 C: two engines, a long canopy, twin fins at the ends of the tailplane
  bf110(c, L) {
    const a = '#566050', b = '#8c907e', camo = () => splinter(c, L, 110, a, b);
    const tip = .49, le = f => -.085 + .03 * f, te = f => .075 - .05 * f;
    const hw = profile([[-.4, .016], [-.36, .03], [-.25, .036], [-.05, .036], [.15, .026], [.34, .014], [.39, .012]]);
    const ttip = .16, tle = f => .33, tte = f => .385;
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: 0 }), camo, 'wing', { seed: 11 });
    for (const s of [-1, 1]) { finish(c, L, () => { c.beginPath(); c.ellipse(s * .16 * L, .355 * L, .012 * L, .05 * L, 0, 0, TAU); }, () => { c.fillStyle = shade(a, -.15); c.fillRect(-L, -L, L * 2, L * 2); }, 'body', { hw: .012, cx: s * .16, seed: 12 }); }
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .7 }), camo, 'wing', {
      seed: 13, le: () => { c.moveTo(-tip * L, le(1) * L); c.lineTo(0, le(0) * L); c.lineTo(tip * L, le(1) * L); },
      after: () => { rootShadow(c, L, 0, -.1, .09, .036); for (const s of [-1, 1]) rootShadow(c, L, s * .18, -.09, .06, .03); cross(c, L, -.38, -.01, .04); cross(c, L, .38, -.01, .04); }
    });
    for (const s of [-1, 1]) {
      lines(c, L, [[s * .26, te(.53) - .03, s * .46, te(.94) - .026], [s * .05, -.01, s * .45, -.01]], .26);
      const nh = profile([[-.3, .016], [-.27, .03], [-.2, .034], [-.04, .03], [.04, .008]]);
      finish(c, L, () => bodyPath(c, L, s * .18, -.3, .04, nh), camo, 'body', { hw: .034, cx: s * .18, seed: 14 + s, after: () => { exhaust(c, L, s * .18 + .03, -.2, -.05, .008); exhaust(c, L, s * .18 - .03, -.2, -.05, .008); } });
      spinner(c, L, s * .18, -.305, .018, '#2e2a26');
    }
    finish(c, L, () => bodyPath(c, L, 0, -.4, .39, hw), camo, 'body', { hw: .036, seed: 16, after: () => { lines(c, L, [[-.03, -.3, .03, -.3], [-.03, .15, .03, .15]], .22); c.fillStyle = '#1a1a1a'; for (const x of [-.01, .01]) c.fillRect((x - .002) * L, -.415 * L, .004 * L, .03 * L); } });
    glass(c, L, () => { c.beginPath(); c.moveTo(-.02 * L, -.24 * L); c.lineTo(.02 * L, -.24 * L); c.lineTo(.022 * L, .02 * L); c.lineTo(-.022 * L, .02 * L); c.closePath(); }, () => { c.strokeStyle = 'rgba(40,42,36,.95)'; c.lineWidth = L * .005; c.beginPath(); for (let y = -.2; y < .02; y += .04) { c.moveTo(-.03 * L, y * L); c.lineTo(.03 * L, y * L); } c.stroke(); });
  },
  // Dornier Do 17 Z: the 'flying pencil'; a slim body, two radial engines, twin fins at the ends of the tail
  do17(c, L) {
    const a = '#525a46', b = '#30372b', camo = () => splinter(c, L, 17, a, b);
    const tip = .49, ch = f => .17 - .08 * f, le = f => -.07 + .03 * f, te = f => le(f) + ch(f);
    const hw = profile([[-.43, .02], [-.4, .042], [-.3, .046], [-.15, .036], [.1, .028], [.3, .02], [.42, .014]]);
    const ttip = .15, tle = f => .34, tte = f => .4;
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: .3 }), camo, 'wing', { seed: 31 });
    for (const s of [-1, 1]) finish(c, L, () => { c.beginPath(); c.ellipse(s * .15 * L, .37 * L, .013 * L, .055 * L, 0, 0, TAU); }, () => { c.fillStyle = shade(a, -.12); c.fillRect(-L, -L, L * 2, L * 2); }, 'body', { hw: .013, cx: s * .15, seed: 32 });
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .6 }), camo, 'wing', {
      seed: 33, le: () => { c.moveTo(-tip * L, le(1) * L); c.lineTo(0, le(0) * L); c.lineTo(tip * L, le(1) * L); },
      te: () => { c.moveTo(-tip * L, te(1) * L); c.lineTo(0, te(0) * L); c.lineTo(tip * L, te(1) * L); },
      after: () => { rootShadow(c, L, 0, -.08, .1, .036); for (const s of [-1, 1]) rootShadow(c, L, s * .16, -.07, .07, .03); cross(c, L, -.38, .0, .04); cross(c, L, .38, .0, .04); }
    });
    for (const s of [-1, 1]) {
      lines(c, L, [[s * .25, te(.51) - .03, s * .46, te(.94) - .025], [s * .06, .0, s * .46, .01]], .26);
      const nh = profile([[-.21, .03], [-.18, .034], [-.1, .032], [.02, .024], [.08, .008]]);
      finish(c, L, () => bodyPath(c, L, s * .16, -.21, .08, nh), camo, 'body', { hw: .034, cx: s * .16, seed: 34 + s, after: () => { c.fillStyle = 'rgba(20,18,16,.7)'; c.beginPath(); c.ellipse(s * .16 * L, -.205 * L, .026 * L, .012 * L, 0, 0, TAU); c.fill(); } });
      spinner(c, L, s * .16, -.215, .014, '#2e2a26');
    }
    finish(c, L, () => bodyPath(c, L, 0, -.43, .42, hw), camo, 'body', { hw: .046, seed: 36, after: () => { lines(c, L, [[-.03, -.12, .03, -.12], [-.025, .2, .025, .2]], .22); } });
    glass(c, L, () => { c.beginPath(); c.moveTo(-.036 * L, -.3 * L); c.quadraticCurveTo(-.044 * L, -.42 * L, 0, -.435 * L); c.quadraticCurveTo(.044 * L, -.42 * L, .036 * L, -.3 * L); c.closePath(); },
      () => { c.strokeStyle = 'rgba(40,42,36,.9)'; c.lineWidth = L * .004; c.beginPath(); for (const y of [-.4, -.36, -.33]) { c.moveTo(-.05 * L, y * L); c.lineTo(.05 * L, y * L); } c.moveTo(0, -.44 * L); c.lineTo(0, -.3 * L); c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-.016 * L, -.38 * L, .005 * L, .022 * L, .2, 0, TAU); c.fill(); });
  },
  // Junkers Ju 88 A: the fast bomber; round engine fronts, the faceted 'beetle's eye' nose, a single tall fin
  ju88(c, L) {
    const a = '#525a46', b = '#30372b', camo = () => splinter(c, L, 88, a, b);
    const tip = .49, ch = f => .19 - .1 * f, le = f => -.08 + .04 * f * f, te = f => le(f) + ch(f);
    const hw = profile([[-.37, .034], [-.33, .05], [-.2, .056], [.05, .046], [.25, .026], [.4, .012]]);
    const ttip = .17, tch = f => .085 * Math.sqrt(Math.max(0, 1 - f * f)), tle = f => .345 - .3 * tch(f), tte = f => .345 + .7 * tch(f);
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: 0 }), camo, 'wing', { seed: 41 });
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .5 }), camo, 'wing', {
      seed: 42, le: () => { for (let i = 0; i <= 40; i++) { const f = -1 + i / 20; c.lineTo(f * tip * L, le(Math.abs(f)) * L); } },
      te: () => { for (let i = 0; i <= 40; i++) { const f = -1 + i / 20; c.lineTo(f * tip * L, te(Math.abs(f)) * L); } },
      after: () => { rootShadow(c, L, 0, -.09, .11, .05); for (const s of [-1, 1]) rootShadow(c, L, s * .17, -.06, .08, .03); cross(c, L, -.37, le(.75) + ch(.75) * .45, .035); cross(c, L, .37, le(.75) + ch(.75) * .45, .035); }
    });
    for (const s of [-1, 1]) {
      lines(c, L, [[s * .24, te(.49) - .03, s * .46, te(.94) - .02], [s * .06, le(.12) + .07, s * .46, le(.94) + .045]], .26);
      const nh = profile([[-.24, .03], [-.21, .033], [-.14, .033], [.03, .028], [.1, .01]]);
      finish(c, L, () => bodyPath(c, L, s * .17, -.24, .1, nh), camo, 'body', { hw: .033, cx: s * .17, seed: 43 + s, after: () => { c.strokeStyle = 'rgba(20,18,16,.75)'; c.lineWidth = L * .006; c.beginPath(); c.ellipse(s * .17 * L, -.235 * L, .028 * L, .01 * L, 0, 0, TAU); c.stroke(); exhaust(c, L, s * .17 + .026, -.17, -.04, .007); exhaust(c, L, s * .17 - .026, -.17, -.04, .007); } });
      spinner(c, L, s * .17, -.245, .016, '#2e2a26');
    }
    finish(c, L, () => bodyPath(c, L, 0, -.37, .43, hw), camo, 'body', { hw: .056, seed: 45, after: () => { lines(c, L, [[-.045, -.05, .045, -.05], [-.04, .2, .04, .2]], .22); } });
    c.fillStyle = shade(a, -.25); c.fillRect(-.007 * L, .33 * L, .014 * L, .1 * L);
    // the faceted glass nose and the cockpit canopy behind it
    glass(c, L, () => { c.beginPath(); c.moveTo(-.044 * L, -.26 * L); c.lineTo(-.04 * L, -.34 * L); c.lineTo(-.02 * L, -.375 * L); c.lineTo(.02 * L, -.375 * L); c.lineTo(.04 * L, -.34 * L); c.lineTo(.044 * L, -.26 * L); c.closePath(); },
      () => { c.strokeStyle = 'rgba(40,42,36,.9)'; c.lineWidth = L * .004; c.beginPath(); for (const y of [-.35, -.32, -.29]) { c.moveTo(-.05 * L, y * L); c.lineTo(.05 * L, y * L); } for (const x of [-.02, 0, .02]) { c.moveTo(x * L, -.38 * L); c.lineTo(x * L, -.26 * L); } c.stroke(); });
    glass(c, L, () => { c.beginPath(); c.ellipse(0, -.21 * L, .034 * L, .05 * L, 0, 0, TAU); }, () => { c.strokeStyle = 'rgba(40,42,36,.9)'; c.lineWidth = L * .004; c.beginPath(); c.moveTo(-.04 * L, -.21 * L); c.lineTo(.04 * L, -.21 * L); c.moveTo(0, -.26 * L); c.lineTo(0, -.16 * L); c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-.012 * L, -.23 * L, .005 * L, .018 * L, .2, 0, TAU); c.fill(); });
  },
  // Heinkel He 111 H: long tapered wings, two engines, the fully glazed nose
  he111(c, L) {
    const a = '#525a46', b = '#30372b', camo = () => splinter(c, L, 111, a, b);
    const tip = .49, ch = f => .2 - .12 * f, le = f => -.09 + .05 * f * f, te = f => le(f) + ch(f);
    const hw = profile([[-.37, .03], [-.33, .046], [-.2, .052], [.05, .046], [.25, .026], [.4, .012]]);
    const ttip = .16, tch = f => .085 * Math.sqrt(Math.max(0, 1 - f * f)), tle = f => .34 - .3 * tch(f) + .0, tte = f => .34 + .7 * tch(f);
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: 0 }), camo, 'wing', { seed: 17 });
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .5 }), camo, 'wing', {
      seed: 18, le: () => { for (let i = 0; i <= 40; i++) { const f = -1 + i / 20; c.lineTo(f * tip * L, le(Math.abs(f)) * L); } },
      te: () => { for (let i = 0; i <= 40; i++) { const f = -1 + i / 20; c.lineTo(f * tip * L, te(Math.abs(f)) * L); } },
      after: () => { rootShadow(c, L, 0, -.1, .1, .05); for (const s of [-1, 1]) rootShadow(c, L, s * .17, -.06, .08, .028); cross(c, L, -.37, le(.75) + ch(.75) * .45, .035); cross(c, L, .37, le(.75) + ch(.75) * .45, .035); }
    });
    for (const s of [-1, 1]) {
      lines(c, L, [[s * .25, te(.51) - .03, s * .46, te(.94) - .02], [s * .06, le(.12) + .07, s * .46, le(.94) + .04]], .26);
      const nh = profile([[-.24, .016], [-.21, .028], [-.14, .032], [-.01, .028], [.06, .008]]);
      finish(c, L, () => bodyPath(c, L, s * .17, -.24, .06, nh), camo, 'body', { hw: .032, cx: s * .17, seed: 19 + s, after: () => { exhaust(c, L, s * .17 + .028, -.17, -.03, .008); exhaust(c, L, s * .17 - .028, -.17, -.03, .008); } });
      spinner(c, L, s * .17, -.245, .017, '#2e2a26');
    }
    finish(c, L, () => bodyPath(c, L, 0, -.37, .42, hw), camo, 'body', { hw: .052, seed: 21, after: () => { lines(c, L, [[-.045, -.15, .045, -.15], [-.04, .2, .04, .2]], .22); c.fillStyle = '#1c2a32'; c.beginPath(); c.ellipse(0, .02 * L, .014 * L, .022 * L, 0, 0, TAU); c.fill(); } });
    c.fillStyle = shade(a, -.25); c.fillRect(-.007 * L, .33 * L, .014 * L, .09 * L);
    // the glazed nose: a dome of panes, the pilot sitting in it
    glass(c, L, () => { c.beginPath(); c.moveTo(-.046 * L, -.24 * L); c.quadraticCurveTo(-.05 * L, -.39 * L, 0, -.395 * L); c.quadraticCurveTo(.05 * L, -.39 * L, .046 * L, -.24 * L); c.closePath(); },
      () => { c.strokeStyle = 'rgba(40,42,36,.9)'; c.lineWidth = L * .004; c.beginPath(); for (const y of [-.36, -.32, -.28]) { c.moveTo(-.05 * L, y * L); c.lineTo(.05 * L, y * L); } for (const x of [-.022, 0, .022]) { c.moveTo(x * L, -.4 * L); c.lineTo(x * L, -.24 * L); } c.stroke(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-.02 * L, -.34 * L, .006 * L, .03 * L, .2, 0, TAU); c.fill(); });
  },
  // Focke-Wulf Fw 200 Condor: the giant. Its gun turrets and bombs are drawn by the game, so they can be shot off.
  fw200(c, L) {
    const a = '#4e5644', b = '#2f362a', camo = () => splinter(c, L, 200, a, b);
    const tip = .49, ch = f => .16 - .08 * f, le = f => -.085 + .045 * f, te = f => le(f) + ch(f);
    const hw = profile([[-.44, .016], [-.41, .036], [-.33, .052], [.1, .05], [.3, .03], [.45, .012]]);
    const ttip = .17, tle = f => .37 + .01 * f, tte = f => .43 - .02 * f;
    finish(c, L, () => wingPath(c, L, ttip, tle, tte, { round: .5 }), camo, 'wing', { seed: 22 });
    finish(c, L, () => wingPath(c, L, tip, le, te, { round: .5 }), camo, 'wing', {
      seed: 23, le: () => { c.moveTo(-tip * L, le(1) * L); c.lineTo(0, le(0) * L); c.lineTo(tip * L, le(1) * L); },
      te: () => { c.moveTo(-tip * L, te(1) * L); c.lineTo(0, te(0) * L); c.lineTo(tip * L, te(1) * L); },
      after: () => { rootShadow(c, L, 0, -.09, .08, .05); for (const x of [-.27, -.13, .13, .27]) rootShadow(c, L, x, -.06, .06, .022); cross(c, L, -.42, -.01, .03); cross(c, L, .42, -.01, .03); }
    });
    for (const s of [-1, 1]) lines(c, L, [[s * .06, -.01, s * .47, -.01], [s * .3, te(.61) - .025, s * .47, te(.96) - .02], [s * .06, te(.12) - .02, s * .3, te(.61) - .02]], .24);
    for (const x of [-.27, -.13, .13, .27]) {
      const nh = profile([[-.16, .012], [-.14, .022], [-.08, .025], [.04, .02], [.08, .01]]);
      finish(c, L, () => bodyPath(c, L, x, -.16, .08, nh), camo, 'body', { hw: .025, cx: x, seed: 24 + x * 10, after: () => { exhaust(c, L, x + .02, -.1, .02, .006); exhaust(c, L, x - .02, -.1, .02, .006); } });
      spinner(c, L, x, -.162, .013, '#2e2a26');
    }
    finish(c, L, () => bodyPath(c, L, 0, -.44, .46, hw), camo, 'body', { hw: .052, seed: 30, after: () => {
      c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = L * .0025; c.beginPath(); for (let y = -.3; y < .42; y += .055) { c.moveTo(-.05 * L, y * L); c.lineTo(.05 * L, y * L); } c.stroke();
      c.fillStyle = 'rgba(28,40,48,.85)'; for (let y = -.28; y < .2; y += .045) { c.fillRect(-.046 * L, y * L, .008 * L, .018 * L); } // cabin windows down the left side
    } });
    c.fillStyle = shade(a, -.25); c.fillRect(-.006 * L, .37 * L, .012 * L, .09 * L);
    glass(c, L, () => { c.beginPath(); c.moveTo(-.028 * L, -.36 * L); c.quadraticCurveTo(0, -.41 * L, .028 * L, -.36 * L); c.lineTo(.034 * L, -.31 * L); c.lineTo(-.034 * L, -.31 * L); c.closePath(); }, () => { c.strokeStyle = 'rgba(40,42,36,.9)'; c.lineWidth = L * .003; c.beginPath(); c.moveTo(0, -.4 * L); c.lineTo(0, -.31 * L); c.moveTo(-.035 * L, -.34 * L); c.lineTo(.035 * L, -.34 * L); c.stroke(); });
  }
};

const spriteCache = {};
function planeSprite(type, px) {
  const k = type + ':' + px;
  if (spriteCache[k]) return spriteCache[k];
  const ss = Math.min(2, 1400 / px), big = mkCanvas(px * ss, px * ss), b = big.getContext('2d');
  b.translate(px * ss / 2, px * ss / 2); b.lineJoin = 'round';
  PLANES[type](b, px * ss * .98);
  const cv = mkCanvas(px, px), c = cv.getContext('2d');
  c.imageSmoothingQuality = 'high'; c.drawImage(big, 0, 0, px, px);
  const sh = mkCanvas(px, px), s2 = sh.getContext('2d');
  s2.drawImage(cv, 0, 0); s2.globalCompositeOperation = 'source-in'; s2.fillStyle = '#000'; s2.fillRect(0, 0, px, px);
  return (spriteCache[k] = { img: cv, shadow: sh });
}

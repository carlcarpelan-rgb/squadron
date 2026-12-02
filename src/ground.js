/* ===================== Squadron: on the ground and on the water =====================
   Guns, ships and parked aircraft. Each sits at a place on the landscape (X, D) and moves with it, so it
   scrolls past, or turns with the ground when circling. A gun turns to follow you and fires its own way:
   light flak in quick bursts, the 88s by bursting a shell where you are about to be, the coastal guns
   with one big shell that breaks up where it lands. Some are made of parts: a flak ship and its guns,
   a coastal fort, a battleship. */

const GK = {
  flak:      { hp: 6, r: 10, score: 150, coins: 2, gun: 'light' },
  flak37:    { hp: 9, r: 10, score: 200, coins: 2, gun: 'light37' },
  heavy:     { hp: 12, r: 12, score: 250, coins: 3, gun: 'heavy' },
  coastal:   { hp: 28, r: 15, score: 500, coins: 5, gun: 'coastal', armour: .5 },
  turret:    { hp: 46, r: 16, score: 900, coins: 6, gun: 'main', armour: .5 },   // a battleship's main turret
  freighter: { hp: 22, L: 110, B: 20, score: 400, coins: 4, ship: true },
  tanker:    { hp: 26, L: 124, B: 20, score: 500, coins: 4, ship: true },
  flakship:  { hp: 26, L: 96, B: 18, score: 500, coins: 5, ship: true },
  uboat:     { hp: 14, L: 72, B: 10, score: 800, coins: 6, ship: true },
  sboat:     { hp: 6, L: 42, B: 9, score: 300, coins: 3, ship: true },
  parked:    { hp: 3, r: 12, score: 200, coins: 2 },
  taxi:      { hp: 4, r: 12, score: 400, coins: 3 },                            // a fighter taking off: catch it on the runway
  smoke:     { hp: 4, r: 7, score: 150, coins: 1 },
  // on the roads and in the desert
  tank:      { hp: 12, L: 30, B: 17, r: 11, score: 400, coins: 3, gun: 'tank', armour: .6, veh: true },
  tiger:     { hp: 40, L: 36, B: 20, r: 13, score: 1000, coins: 6, gun: 'tank88', armour: .35, veh: true },
  truck:     { hp: 4, L: 24, B: 10, r: 8, score: 120, coins: 1, veh: true },
  fueltruck: { hp: 3, L: 24, B: 10, r: 8, score: 150, coins: 1, veh: true, boom: true },
  halftrack: { hp: 9, L: 28, B: 12, r: 9, score: 300, coins: 2, gun: 'light', veh: true },
  dump:      { hp: 4, r: 13, score: 250, coins: 2, boom: true },
  // the V-1 sites and the Atlantic Wall
  ramp:      { hp: 26, r: 16, score: 800, coins: 6, armour: .5 },
  ski:       { hp: 18, r: 14, score: 400, coins: 3, armour: .5 },
  casemate:  { hp: 30, r: 14, score: 600, coins: 5, gun: 'coastal', armour: .5 },
  tobruk:    { hp: 6, r: 8, score: 150, coins: 1, gun: 'mg' },
  // ours: not to be shot at
  lcvp:      { L: 18, B: 7, friendly: true, ship: true },
  allydd:    { L: 92, B: 12, friendly: true, ship: true },
  fort:      { hp: 1, L: 240, B: 150, shield: true },                           // a rock with guns on it: the guns are what you shoot
  battleship:{ hp: 1, L: 300, B: 46, shield: true }
};

/* ---------- placing things on the map ---------- */
// where something is on screen, and which way it points there (its heading on the ground is hd)
function gScreen(o) {
  const [x, y] = groundToScreen(o.X, o.D), [x1, y1] = groundToScreen(o.X + Math.cos(o.hd), o.D + Math.sin(o.hd));
  o.x = x; o.y = y; o.sa = Math.atan2(y1 - y, x1 - x);
}
// a part sits at (lx across, ly along) its parent, in screen units
function gPlacePart(o) {
  const p = o.par, c = Math.cos(p.hd), s = Math.sin(p.hd);
  // along the heading, and across it (to its right, on the map)
  o.X = p.X + c * o.ly + s * o.lx; o.D = p.D + s * o.ly - c * o.lx; o.hd = p.hd;
}
// a spot of water (for a ship) or of land (for a gun) near X at D
function gFind(X, D, wantWater) {
  for (let r = 0; r < 200; r += 6) for (const s of [1, -1]) { const x = X + r * s; if (TERR.isWater(x, D, ROUTE.world) === wantWater) return x; }
  return X;
}
function gAdd(kind, X, D, o) {
  const T = GK[kind], g = Object.assign({ kind, X, D, hd: Math.PI / 2, hp: T.hp, max: T.hp, aim: Math.PI / 2, fireT: rnd(1, 2.5), flash: 0, dead: false, t: 0, x: -999, y: -999, sa: 0 }, o || {});
  G.gnd.push(g); return g;
}
function gPart(par, kind, lx, ly, o) { const g = gAdd(kind, par.X, par.D, Object.assign({ par, lx, ly, grp: par.grp, final: par.final }, o || {})); (par.parts = par.parts || []).push(g); gPlacePart(g); return g; }
// the mission's list: [seconds until it reaches the top of the screen, kind, where across, options]
// where across: a number (0..360 on screen), or by the fjord: 'L' or 'R' bank, 'C' in the middle; 'sea' and 'isle' find water or land
function gSpawnList(list) {
  for (const it of list) {
    if (it[0] === 'abs') { const [, kind, X, D, o] = it; gBuild(kind, X, D, Object.assign({}, o)); continue; } // at a place on the map
    const [t, kind, where0, o0] = it; let where = where0;
    const o = Object.assign({}, o0 || {}), D = ROUTE.d0 + ROUTE.dir * (M.scroll * t + H + 50);
    let X = typeof where === 'number' ? where : W / 2;
    if (where === 'L' || where === 'R' || where === 'C') {
      const fx = TERR.fjordX(D), fw = TERR.fjordW(D), off = o.off || 0, room = kind === 'fort' ? 75 : 22;
      // a bank that would put it off the screen: the other bank instead
      if (where !== 'C' && (where === 'L' ? fx - fw / 2 - 18 - off < room : fx + fw / 2 + 18 + off > W - room)) where = where === 'L' ? 'R' : 'L';
      X = where === 'C' ? fx + off : fx + (where === 'L' ? -1 : 1) * (fw / 2 + 18 + off);
      if (where !== 'C') X = gFind(X, D, false); else X = gFind(X, D, true);
      if (kind === 'coastal' || kind === 'fort') o.face = where === 'L' ? 1 : -1; // it looks out over the water
    }
    if (where === 'sea' || (GK[kind].ship && typeof where === 'number')) X = gFind(typeof o.x === 'number' ? o.x : X, D, true);
    if (where === 'isle') X = gFind(o.x != null ? o.x : X, D, false);
    if (where === 'road') { X = TERR.roadX(ROUTE.world, D) + (o.off || 0); if (GK[kind].veh) o.road = true; }
    if (GK[kind].ship) o.hd = o.hd != null ? o.hd : Math.PI / 2 + (ROUTE.dir < 0 ? Math.PI : 0);
    gBuild(kind, X, D, o);
  }
}
function gBuild(kind, X, D, o) {
  const g = gAdd(kind, X, D, o);
  if (kind === 'flakship') for (const ly of [30, -10, -36]) gPart(g, 'flak', 0, ly, { tub: true });
  if (kind === 'uboat') gPart(g, 'flak', 0, 6, { tub: true, hp: 4, max: 4 });
  if (kind === 'sboat') gPart(g, 'flak', 0, 9, { tub: true, hp: 3, max: 3 });
  if (kind === 'fort') { // three coastal guns facing the water, two light guns and an 88 on the landward side
    g.hd = Math.PI / 2;
    const f = o.face || 1;
    for (const ly of [-76, 0, 76]) gPart(g, 'coastal', f * 36, ly, { face: f, hp: 34, max: 34 });
    gPart(g, 'flak', -f * 42, -72); gPart(g, 'flak', -f * 42, 72); gPart(g, 'heavy', -f * 38, 4);
  }
  if (kind === 'battleship') { // Anton and Bruno forward, Dora and Caesar aft (the raised one drawn over the lower)
    for (const [ly, nm] of [[99, 'Anton'], [75, 'Bruno'], [-106, 'Dora'], [-82, 'Caesar']]) gPart(g, 'turret', 0, ly, { name: nm });
    for (const s of [-1, 1]) for (const ly of [27, -16]) gPart(g, 'heavy', s * 16, ly, { tub: true, hp: 14, max: 14 });
    for (const [lx, ly] of [[0, 120], [0, -130], [-18, 58], [18, 58], [-18, -62], [18, -62], [-19, 2], [19, 2]]) gPart(g, 'flak', lx, ly, { tub: true });
  }
  return g;
}
const gLive = o => !o.dead && !(o.par && o.par.dead);
const gTargets = () => G.gnd.filter(o => gLive(o) && !GK[o.kind].shield);

/* ---------- each frame ---------- */
function updateGround(dt, playing) {
  for (const o of G.gnd) {
    if (o.par) gPlacePart(o);
    else if (o.road && !o.dead) { // a vehicle on the road: it follows the road's bends
      o.D += (o.v || 0) * dt; const sl = (TERR.roadX(ROUTE.world, o.D + 2) - TERR.roadX(ROUTE.world, o.D - 2)) / 4, sg = o.v < 0 ? -1 : 1;
      o.X = TERR.roadX(ROUTE.world, o.D) + (o.off || 0); o.hd = Math.atan2(sg, sl * sg);
    }
    else if (o.v && !o.dead) { o.X += Math.cos(o.hd) * o.v * dt; o.D += Math.sin(o.hd) * o.v * dt; }
    gScreen(o);
    o.t += dt; if (o.flash > 0) o.flash -= dt * 6;
    if (o.dead) {
      o.deadT = (o.deadT || 0) + dt;
      if (o.deadT < 7 && o.y > -40 && o.y < H + 40 && Math.random() < dt * (GK[o.kind].ship ? 7 : 4)) G.fx.push({ k: 'plume', x: o.x + rnd(-4, 4), y: o.y + rnd(-4, 4), vx: rnd(8, 14), vy: rnd(-8, -3), t: 0, life: rnd(2.6, 3.8), r: rnd(4, 7), drag: .1, ground: true });
      continue;
    }
    if (o.par && o.par.dead) continue;
    updateSurprises(dt, o);
    if (GK[o.kind].veh && (o.v || o.road) && Math.random() < dt * 8 && o.y > -30 && o.y < H + 30) { const back = GK[o.kind].L * .55; G.fx.push({ k: 'dust', x: o.x - Math.cos(o.sa) * back + rnd(-3, 3), y: o.y - Math.sin(o.sa) * back + rnd(-3, 3), vx: rnd(-5, 5), vy: rnd(-5, 5), t: 0, life: rnd(1.2, 2), r: rnd(4, 7), drag: .5, ground: true }); }
    if (o.kind === 'lcvp' && o.v && !TERR.isWater(o.X + Math.cos(o.hd) * 10, o.D + Math.sin(o.hd) * 10, ROUTE.world)) o.v = 0; // run up on the beach
    if (o.kind === 'allydd' && G.mode === 'play' && o.y > 0 && o.y < H && (o.gunT = (o.gunT || rnd(1, 3)) - dt) <= 0) { // a destroyer close in, firing on the bluffs
      o.gunT = rnd(1.6, 3); G.fx.push({ k: 'flashb', x: o.x + Math.cos(o.sa) * 30, y: o.y + Math.sin(o.sa) * 30, vx: 0, vy: 0, t: 0, life: .1, r: 12, ground: true });
      const t = G.gnd.filter(g => !g.dead && !GK[g.kind].friendly && g.y > 0 && g.y < H * .6); const tg = t.length ? t[(Math.random() * t.length) | 0] : null;
      if (tg) setTimeout(() => { if (G.mode === 'play') explode(tg.x + rnd(-30, 30), tg.y + rnd(-30, 30), .6, true); }, 600);
    }
    if (o.kind === 'ramp' && G.mode === 'play' && o.y > 20 && o.y < H - 60 && (o.lT = (o.lT == null ? rnd(2, 5) : o.lT) - dt) <= 0) { // a V-1 off the ramp
      o.lT = rnd(7, 10); const a = o.sa, e = enemy('v1', o.x + Math.cos(a) * 34, o.y + Math.sin(a) * 34, 'v1', { hd: a, sp: 90, noSeen: true, alt: .5 }); e.rot = a + Math.PI / 2;
      if (!G.saidV1) { G.saidV1 = true; G.msg = { text: 'V-1 LAUNCH', sub: '', t: 0 }; }
      for (let i = 0; i < 8; i++) G.fx.push({ k: 'smoke', x: o.x + rnd(-8, 8), y: o.y + rnd(-8, 8), vx: rnd(-20, 20), vy: rnd(-20, 20), t: 0, life: 1.5, r: rnd(6, 10), drag: 1, ground: true });
    }
    if (o.par && o.par.kind === 'uboat' && o.par.surf < .95) continue; // its gun is manned once it is up
    if (o.hp < o.max * .5 && GK[o.kind].ship && Math.random() < dt * 5) G.fx.push({ k: 'plume', x: o.x + rnd(-6, 6), y: o.y + rnd(-6, 6), vx: rnd(8, 14), vy: rnd(-6, -2), t: 0, life: 2.6, r: rnd(3, 5), drag: .1, ground: true });
    const on = o.y > 8 && o.y < H - 70 && o.x > -6 && o.x < W + 6;
    const T = GK[o.kind];
    if (!T.gun) continue;
    // turn to follow the plane: the light guns quickly, the big ones slowly
    const want = Math.atan2(P.y - o.y, P.x - o.x); let da = want - o.aim; da = Math.atan2(Math.sin(da), Math.cos(da));
    const tr = T.gun === 'light' || T.gun === 'light37' || T.gun === 'mg' ? 3 : T.gun === 'tank' || T.gun === 'tank88' ? 1.4 : 1.2; o.aim += clamp(da, -tr * dt, tr * dt);
    if (!playing || !on || !P.alive || P.enter > 0) continue;
    o.fireT -= dt;
    if (o.fireT <= 0) gFire(o, T.gun);
    if (o.burst > 0) { o.bT -= dt; if (o.bT <= 0) { o.bT = o.bI || .085; o.burst--; const sp = o.bS || 250, a = leadAng(o.x, o.y, sp) + rnd(-.06, .06), m = o.kind === 'flak37' ? 17 : 14; shoot(o.x + Math.cos(o.aim) * m, o.y + Math.sin(o.aim) * m, a, sp, { r: o.bR || 3.4 }); G.fx.push({ k: 'muzzle', x: o.x + Math.cos(o.aim) * m, y: o.y + Math.sin(o.aim) * m, vx: 0, vy: 0, t: 0, life: .05, r: 4 }); o.recoil = .5; if (Snd.rate('flk', 70)) Snd.eshot(); } }
  }
  // scrolling: what passes below the screen is behind us
  if (!orbiting()) for (const o of G.gnd) if (!o.par && o.y > H + 110) {
    o.gone = true;
    if (o.tgt && !o.dead && G.tgt && G.mode === 'play') { G.tgt.lost++; G.msg = { text: GK[o.kind].ship ? 'SHIP GOT AWAY' : 'TARGET MISSED', sub: '', t: 1.6 }; }
  }
  G.gnd = G.gnd.filter(o => !(o.gone || (o.par && o.par.gone)));
  // the 88s: a shell climbing to where you will be, then a black burst
  for (const f of G.flak) {
    f.t += dt;
    if (f.t >= f.T && !f.done) {
      f.done = true;
      G.fx.push({ k: 'puff', x: f.x, y: f.y, vx: 0, vy: SCROLL * .4, t: 0, life: 2.4, r: 15, drag: .3 });
      G.fx.push({ k: 'flashb', x: f.x, y: f.y, vx: 0, vy: 0, t: 0, life: .12, r: 30 });
      for (let i = 0; i < 4; i++) G.fx.push({ k: 'puff', x: f.x + rnd(-10, 10), y: f.y + rnd(-10, 10), vx: rnd(-14, 14), vy: SCROLL * .4 + rnd(-10, 10), t: 0, life: rnd(1.6, 2.4), r: rnd(7, 11), drag: .4 });
      for (let i = 0; i < 6; i++) shoot(f.x, f.y, i / 6 * TAU + rnd(0, 1), 95, { r: 2.6, k: 'frag', life: .7 });
      if (playing && Math.hypot(P.x - f.x, P.y - f.y) < 25) hurtPlayer(2);
      for (const w of P.wing) if (Math.hypot(w.x - f.x, w.y - f.y) < 25) hurtWingman(w);
      if (Snd.rate('88', 90)) Snd.tone(110, .25, 'sawtooth', .07, 40);
      G.shake = Math.max(G.shake, .25);
    }
  }
  G.flak = G.flak.filter(f => !f.done);
}
// where to aim to hit a plane that keeps moving as it does now
function leadAng(x, y, sp) {
  const d = Math.hypot(P.x - x, P.y - y), t = d / (sp * (G.spd || 1));
  return Math.atan2(P.y + P.vy * t * .8 - y, P.x + P.vx * t * .8 - x);
}
function gFire(o, gun) {
  const d = 1 + ((G.diff || 1) - 1) * .7; // the guns on the ground get better a little more slowly than the fighters
  if (gun === 'light' || gun === 'light37') { // in range only, and never more than three firing at once
    if (Math.hypot(P.x - o.x, P.y - o.y) > 270 || G.gnd.filter(x => x.burst > 0).length >= 4) { o.fireT = rnd(.3, .6); return; }
    const big = gun === 'light37'; o.fireT = rnd(1.7, 2.5) / d; o.burst = big ? 3 : 4; o.bT = 0; o.bI = big ? .17 : .085; o.bR = big ? 4.3 : 3.4; o.bS = big ? 235 : 250;
  }
  if (gun === 'mg') { if (Math.hypot(P.x - o.x, P.y - o.y) > 240) { o.fireT = rnd(.3, .6); return; } o.fireT = rnd(1.3, 2) / d; o.burst = 5; o.bT = 0; o.bI = .07; o.bR = 3; o.bS = 280; }
  if (gun === 'tank' || gun === 'tank88') { // the tank gun, laid on you: one round, high velocity
    const big = gun === 'tank88'; o.fireT = (big ? rnd(2.6, 3.4) : rnd(2.8, 3.8)) / d;
    const sp = big ? 240 : 210, a = leadAng(o.x, o.y, sp), L = GK[o.kind].L * (big ? .62 : .58) + 4;
    shoot(o.x + Math.cos(o.aim) * L, o.y + Math.sin(o.aim) * L, a, sp, { r: big ? 5.5 : 4.5, k: 'shot', dmg: big ? 2 : 1 });
    G.fx.push({ k: 'flashb', x: o.x + Math.cos(o.aim) * L, y: o.y + Math.sin(o.aim) * L, vx: 0, vy: 0, t: 0, life: .1, r: big ? 18 : 12, ground: true });
    for (let i = 0; i < 4; i++) G.fx.push({ k: 'dust', x: o.x + Math.cos(o.aim) * L + rnd(-4, 4), y: o.y + Math.sin(o.aim) * L + rnd(-4, 4), vx: Math.cos(o.aim) * 20, vy: Math.sin(o.aim) * 20, t: 0, life: 1, r: rnd(4, 6), drag: 1.5, ground: true });
    o.recoil = 1; Snd.tone(big ? 80 : 110, .3, 'sawtooth', .07, 40); return;
  }
  if (gun === 'heavy') { // the shell is fused to burst where you are going; the batteries take turns
    if (G.flak.length >= 2) { o.fireT = rnd(.4, .9); return; }
    o.fireT = rnd(3, 3.8) / d;
    const t = 1.05, tx = clamp(P.x + P.vx * t * .7 + rnd(-12, 12), 12, W - 12), ty = clamp(P.y + P.vy * t * .7 + rnd(-12, 12), 40, H - 20);
    G.flak.push({ x: tx, y: ty, sx: o.x, sy: o.y, t: 0, T: t });
    G.fx.push({ k: 'muzzle', x: o.x + Math.cos(o.aim) * 16, y: o.y + Math.sin(o.aim) * 16, vx: 0, vy: 0, t: 0, life: .08, r: 7 });
    o.recoil = 1;
  }
  if (gun === 'coastal' || gun === 'main') { // one big shell, aimed ahead of you; it breaks up where it comes down
    if (G.eb.filter(b => b.k === 'shell').length >= 3) { o.fireT = rnd(.4, .9); return; }
    o.fireT = (gun === 'main' ? rnd(4.4, 5.6) : rnd(3.6, 4.6)) / d;
    const sp = gun === 'main' ? 150 : 165, a = leadAng(o.x, o.y, sp), dist = Math.hypot(P.x - o.x, P.y - o.y);
    const n = 1;
    for (let i = 0; i < n; i++) shoot(o.x + Math.cos(o.aim) * 22, o.y + Math.sin(o.aim) * 22, a + (i - (n - 1) / 2) * .09, sp, { r: 6.5, k: 'shell', dmg: 2, T: dist / (sp * (G.spd || 1)) + .35 });
    for (let i = 0; i < 6; i++) G.fx.push({ k: 'smoke', x: o.x + Math.cos(o.aim) * 26 + rnd(-5, 5), y: o.y + Math.sin(o.aim) * 26 + rnd(-5, 5), vx: Math.cos(o.aim) * 30 + rnd(-10, 10), vy: Math.sin(o.aim) * 30 + rnd(-10, 10), t: 0, life: rnd(.8, 1.3), r: rnd(5, 8), drag: 1.5, ground: true });
    G.fx.push({ k: 'flashb', x: o.x + Math.cos(o.aim) * 24, y: o.y + Math.sin(o.aim) * 24, vx: 0, vy: 0, t: 0, life: .12, r: 22, ground: true });
    o.recoil = 1; G.shake = Math.max(G.shake, .2); Snd.tone(70, .4, 'sawtooth', .1, 30);
  }
}
// a bullet over the ground: does it hit a gun, a ship, a parked aircraft?
function hitGround(b) {
  for (const o of G.gnd) {
    if (!gLive(o) || o.y < -20 || o.y > H + 20) continue;
    const T = GK[o.kind];
    if (T.shield || T.friendly || (o.kind === 'uboat' && o.surf < .5) || (o.par && o.par.kind === 'uboat' && o.par.surf < .5)) continue;
    let hit;
    if (T.ship || T.veh) { const dx = b.x - o.x, dy = b.y - o.y, c = Math.cos(o.sa), s = Math.sin(o.sa), u = dx * c + dy * s, v = -dx * s + dy * c; hit = Math.abs(u) < T.L / 2 && Math.abs(v) < T.B / 2 + 1; if (hit && o.parts && o.parts.some(p => gLive(p) && Math.hypot(b.x - p.x, b.y - p.y) < GK[p.kind].r)) hit = false; }
    else hit = Math.hypot(b.x - o.x, b.y - o.y) < (o.r || T.r);
    if (!hit) continue;
    let d = b.d; if (T.armour && b.k === 'b' && b.ammo !== 'ap') { d *= T.armour; if (Snd.rate('arm', 90)) Snd.ping(); }
    gDamage(o, d); G.hits++;
    G.fx.push({ k: 'spark', x: b.x, y: b.y, vx: rnd(-60, 60), vy: rnd(-60, 30), t: 0, life: .18, r: 2, drag: 4 });
    return true;
  }
  // the deck or concrete of a fort or a battleship: the bullet sparks off it
  for (const o of G.gnd) {
    if (!gLive(o) || !GK[o.kind].shield) continue;
    const T = GK[o.kind], dx = b.x - o.x, dy = b.y - o.y, c = Math.cos(o.sa), s = Math.sin(o.sa), u = dx * c + dy * s, v = -dx * s + dy * c;
    if (Math.abs(u) < T.L / 2 && Math.abs(v) < T.B / 2) { if (Math.random() < .3) G.fx.push({ k: 'spark', x: b.x, y: b.y, vx: rnd(-90, 90), vy: rnd(-90, 30), t: 0, life: .15, r: 2, drag: 4 }); return b.k !== 'b'; }
  }
  return false;
}
function gDamage(o, d) {
  if (!gLive(o)) return;
  o.hp -= d; o.flash = 1;
  if (o.hp > 0) { Snd.hit(); return; }
  gKill(o, true);
}
function gKill(o, scored) {
  o.dead = true; o.deadT = 0;
  const T = GK[o.kind], big = T.ship ? 1.3 : o.kind === 'coastal' || o.kind === 'turret' ? 1.1 : o.kind === 'parked' ? .8 : .6;
  explode(o.x, o.y, big);
  if (!T.ship) G.decals.push({ x: o.x, y: o.y, r: (o.r || T.r || 10) * .7 });
  if (scored) {
    G.score += T.score || 0;
    for (let i = 0; i < (T.coins || 0); i++) G.items.push({ k: 'coin', x: o.x + rnd(-10, 10), y: o.y + rnd(-10, 10), vx: rnd(-50, 50), vy: rnd(-70, 0), t: 0 });
    if ((o.kind === 'coastal' || o.kind === 'turret') && RNG() < .25) G.items.push({ k: P.hp < P.max ? 'repair' : 'roll', x: o.x, y: o.y, vx: 0, vy: 20, t: 0 });
  }
  if (T.boom) { // fuel: it goes up, and takes what is near it
    explode(o.x, o.y, 1.6); G.flash = Math.max(G.flash, .2);
    for (const g of G.gnd) if (g !== o && gLive(g) && !GK[g.kind].shield && !GK[g.kind].friendly && Math.hypot(g.x - o.x, g.y - o.y) < 36) gDamage(g, 8);
  }
  if (o.tgt && G.tgt) { G.tgt.done++; if (T.ship || G.tgt.done === G.tgt.need) G.msg = { text: G.tgt.done === G.tgt.need ? G.tgt.what : 'SHIP SUNK', sub: G.tgt.done + ' of ' + G.tgt.need, t: 1.2 }; }
  if (o.parts) for (const p of o.parts) if (!p.dead) { p.dead = true; p.deadT = 0; }
  // a fort or a ship that has lost all its guns
  const par = o.par;
  if (par && GK[par.kind].shield && !par.dead && par.parts.every(p => p.dead)) { par.dead = true; par.deadT = 0; G.shake = 1; G.flash = .4; for (let i = 0; i < 5; i++) explode(par.x + rnd(-30, 30), par.y + rnd(-20, 20), 1.2, i > 0); }
}

/* ---------- drawing (the painters are in groundart.js) ---------- */
const SHIP_ART = {
  freighter: c => paintFreighter(c, GK.freighter.L, GK.freighter.B, { hull: '#3b3430', deck: '#6e5d49', steel: '#7a7266', house: '#dcd5c5', funnel: '#262220', band: '#a03a2a', hatch: '#565b42' }),
  tanker: c => paintTanker(c, GK.tanker.L, GK.tanker.B),
  flakship: c => paintFlakShip(c, GK.flakship.L, GK.flakship.B),
  uboat: c => paintUboat(c, GK.uboat.L, GK.uboat.B),
  lcvp: c => paintLcvp(c, GK.lcvp.L, GK.lcvp.B), allydd: c => paintDestroyer(c, GK.allydd.L, GK.allydd.B),
  sboat: c => paintSboat(c, GK.sboat.L, GK.sboat.B)
};
const PIT_ART = { flak: [22, paintFlakPit, 1.2], flak37: [20, paintFlakTower, 1.15], heavy: [30, paintHeavyPit, 1.15], coastal: [32, paintCoastalPit, 1.1] }; // painted bigger than they can be hit
const pitScale = o => o.kind === 'parked' || o.kind === 'smoke' ? 1 : o.tub ? (o.par && o.par.kind === 'uboat' ? .75 : 1) : (PIT_ART[o.kind] || [0, 0, 1])[2];
const pitSprite = (kind, k) => { const [r, paint, sc] = PIT_ART[kind]; return gaSprite('pit_' + kind + gaTheme, r * sc, r * sc, k, c => { c.scale(sc, sc); paint(c); }); };
const themeOf = w => w === 'desert' ? 'sand' : 'green';
const VEH_ART = {
  tank: (c, pal) => paintTankHull(c, GK.tank.L, GK.tank.B, pal, false), tiger: (c, pal) => paintTankHull(c, GK.tiger.L, GK.tiger.B, pal, true),
  truck: (c, pal) => paintTruck(c, GK.truck.L, GK.truck.B, pal, false), fueltruck: (c, pal) => paintTruck(c, GK.fueltruck.L, GK.fueltruck.B, pal, true),
  halftrack: (c, pal) => paintHalftrack(c, GK.halftrack.L, GK.halftrack.B, pal)
};
function drawVehicle(o, k) {
  const T = GK[o.kind], pal = VPAL[gaTheme], VS = 1.3, s = gaSprite('veh_' + o.kind + gaTheme, (T.L / 2 + 3) * VS, (T.B / 2 + 3) * VS, k, c => { c.scale(VS, VS); VEH_ART[o.kind](c, pal); }); // drawn larger than they can be hit
  cx.save(); cx.translate((o.x + 2.5) * k, (o.y + 3) * k); cx.rotate(o.sa); cx.fillStyle = 'rgba(30,20,10,.32)'; rr(cx, -T.L / 2 * VS * k, -T.B / 2 * VS * k, T.L * VS * k, T.B * VS * k, 3 * k); cx.fill(); cx.restore(); // a hard desert shadow
  gaDraw(s, o.x, o.y, o.sa, k);
  if (o.dead) { // burnt out: blackened, smoking
    cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa); cx.fillStyle = 'rgba(20,16,12,.72)'; rr(cx, -T.L / 2 * VS * k, -T.B / 2 * VS * k, T.L * VS * k, T.B * VS * k, 2 * k); cx.fill(); cx.restore();
    scorch(o, k, T.r); return;
  }
  if (o.kind === 'tank' || o.kind === 'tiger') drawTankTurret(o, k * VS, o.kind === 'tiger', pal, 1 / VS);
  if (o.kind === 'halftrack') { const sv = o.x, sy = o.y; o.x = sv - Math.cos(o.sa) * 5; o.y = sy - Math.sin(o.sa) * 5; const kind = o.kind; o.kind = 'flak'; o.tub = true; drawGunTop(o, k); o.kind = kind; o.tub = false; o.x = sv; o.y = sy; }
  if (o.flash > 0) { cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = o.flash * .5; gaDraw(s, o.x, o.y, o.sa, k); cx.restore(); }
  if (o.tgt) { cx.strokeStyle = 'rgba(255,90,60,' + (.2 + .2 * Math.sin(G.t * 5)) + ')'; cx.lineWidth = 1 * k; cx.setLineDash([4 * k, 3 * k]); ell(cx, o.x * k, o.y * k, (T.L * .75) * k, (T.L * .75) * k); cx.stroke(); cx.setLineDash([]); }
}
const SITE_ART = { ramp: [48, 14, paintRamp], ski: [32, 14, paintSki], casemate: [28, 28, paintCasemate], tobruk: [11, 11, paintTobruk], dump: [17, 13, paintDump] };
function drawSite(o, k) {
  const [hw, hh, paint] = SITE_ART[o.kind], s = gaSprite('site_' + o.kind + gaTheme, hw, hh, k, paint);
  gaDraw(s, o.x, o.y, o.sa, k);
  if (o.dead) { scorch(o, k, GK[o.kind].r * 1.2); return; }
  if (o.kind === 'casemate') { // the gun in the embrasure, traversing only as far as the walls allow
    let d = o.aim - o.sa; d = Math.atan2(Math.sin(d), Math.cos(d)); const a = o.sa + clamp(d, -.55, .55);
    cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(a); cx.scale(k, k); cx.fillStyle = '#22241f'; cx.fillRect(12 - (o.recoil || 0) * 4, -1.4, 20, 2.8); cx.fillRect(30 - (o.recoil || 0) * 4, -1.9, 2.6, 3.8); cx.restore();
  }
  if (o.kind === 'tobruk') { cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.aim); cx.scale(k, k); cx.fillStyle = '#1e201c'; cx.fillRect(1, -.45, 9, .9); crew(cx, -1, 0, 0); cx.restore(); }
  if (o.flash > 0) { cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgba(255,220,160,' + o.flash * .45 + ')'; ell(cx, o.x * k, o.y * k, (GK[o.kind].r + 4) * k, (GK[o.kind].r + 4) * k); cx.fill(); cx.globalCompositeOperation = 'source-over'; }
  if (o.tgt) { cx.strokeStyle = 'rgba(255,90,60,' + (.2 + .2 * Math.sin(G.t * 5)) + ')'; cx.lineWidth = 1 * k; cx.setLineDash([4 * k, 3 * k]); ell(cx, o.x * k, o.y * k, (GK[o.kind].r + 8) * k, (GK[o.kind].r + 8) * k); cx.stroke(); cx.setLineDash([]); }
}
function drawGround(k) {
  gaTheme = themeOf(ROUTE.world);
  for (const o of G.gnd) if (o.kind === 'battleship' && o.y > -260 && o.y < H + 260) drawNets(o, k);
  for (const o of G.gnd) {
    if (o.par || o.y < -170 || o.y > H + 170) continue;
    const T = GK[o.kind];
    if (T.ship) drawGShip(o, k); else if (T.veh) drawVehicle(o, k); else if (SITE_ART[o.kind]) drawSite(o, k); else if (o.kind === 'fort') drawFort(o, k); else if (o.kind === 'battleship') drawBattleship(o, k); else drawGun(o, k);
    if (o.parts && !(o.kind === 'uboat' && o.surf < .7)) for (const p of o.parts) drawGun(p, k);
  }
}
function drawGun(o, k) {
  const T = GK[o.kind], hr = o.r || T.r;
  if (o.recoil > 0) o.recoil = Math.max(0, o.recoil - .06);
  if (o.kind === 'taxi') { // on its wheels, rolling; lifting off at the end
    const lift = clamp(((o.run || 0) - 170) / 60, 0, 1);
    if (o.dead) { scorch(o, k, 10); return; }
    drawPlane(o.type, o.x, o.y, o.size * (1 + lift * .15), o.sa + Math.PI / 2, 0, 1, .1 + lift * .8, o.flash);
    if (o.v > 20) { cx.fillStyle = 'rgba(200,190,160,' + Math.min(.35, o.v / 300) + ')'; ell(cx, (o.x - Math.cos(o.sa) * 24) * k, (o.y - Math.sin(o.sa) * 24) * k, 10 * k, 10 * k); cx.fill(); } // the prop wash blowing up dust
    return;
  }
  if (o.kind === 'parked') {
    if (!o.dead) { // an earth revetment open towards the runway
      const rv = Math.round(o.size * .55); gaDraw(gaSprite('revet' + rv, rv + 8, rv + 8, k, c => paintRevetment(c, rv)), o.x, o.y, o.sa, k);
      drawPlane(o.type || 'bf109', o.x, o.y, o.size, o.sa + Math.PI / 2, 0, 1, .12, o.flash);
    } else { const sp = planeSprite(o.type || 'bf109', Math.round(o.size * k)); cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa + Math.PI / 2); cx.globalAlpha = .75; cx.drawImage(sp.shadow, -o.size * k / 2, -o.size * k / 2, o.size * k, o.size * k); cx.restore(); scorch(o, k, o.size * .3); }
    return;
  }
  if (o.kind === 'smoke') { // a smoke generator: a drum on the shore
    cx.save(); cx.translate(o.x * k, o.y * k); cx.scale(k, k);
    cx.fillStyle = 'rgba(0,0,0,.3)'; ell(cx, 1, 1.4, 4.4, 4.4); cx.fill(); cx.fillStyle = o.dead ? '#2a2620' : '#5c5f52'; ell(cx, 0, 0, 4, 4); cx.fill(); cx.fillStyle = 'rgba(255,255,230,.25)'; ell(cx, -1, -1, 1.6, 1.6); cx.fill();
    cx.restore(); return;
  }
  const art = PIT_ART[o.kind];
  const ts = pitScale(o);
  if (o.tub) gaDraw(gaSprite('tub' + (o.kind === 'heavy' ? 8 : 6) + ts, 9 * ts, 9 * ts, k, c => { c.scale(ts, ts); paintTub(c, o.kind === 'heavy' ? 8 : 6); }), o.x, o.y, 0, k, o.dead ? .6 : 1);
  else if (art) gaDraw(pitSprite(o.kind, k), o.x, o.y, o.sa, k);
  if (o.dead) { scorch(o, k, hr); return; }
  drawGunTop(o, k);
  if (o.flash > 0) { cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgba(255,220,160,' + o.flash * .45 + ')'; ell(cx, o.x * k, o.y * k, (hr + 4) * k, (hr + 4) * k); cx.fill(); cx.globalCompositeOperation = 'source-over'; }
}
function scorch(o, k, r) { // what is left: blackened, the wreck of the gun twisted
  cx.save(); cx.translate(o.x * k, o.y * k); cx.scale(k, k);
  const g = cx.createRadialGradient(0, 0, 0, 0, 0, r * 1.5); g.addColorStop(0, 'rgba(16,12,10,.85)'); g.addColorStop(.6, 'rgba(30,24,18,.55)'); g.addColorStop(1, 'rgba(30,24,18,0)');
  cx.fillStyle = g; ell(cx, 0, 0, r * 1.5, r * 1.5); cx.fill();
  cx.strokeStyle = '#1c1c1a'; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(-r * .4, -r * .2); cx.lineTo(r * .7, r * .3); cx.moveTo(-r * .2, r * .5); cx.lineTo(r * .3, -r * .6); cx.stroke();
  if (o.deadT < 5) { cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgba(255,120,40,' + (.18 + Math.random() * .14) * (1 - o.deadT / 5) + ')'; for (let i = 0; i < 3; i++) { ell(cx, Math.sin(i * 2.1) * r * .3, Math.cos(i * 1.7) * r * .3, r * .16, r * .16); cx.fill(); } cx.globalCompositeOperation = 'source-over'; }
  cx.restore();
}
function drawGShip(o, k) {
  const T = GK[o.kind], L = T.L, B = T.B, sink = o.dead ? o.deadT : 0;
  let a = o.dead ? Math.max(0, 1 - sink / 4) : 1;
  if (o.kind === 'uboat') { // surfacing and diving; before that only the feather of a periscope
    if (o.surf < .3 && !o.dead) { cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa); cx.scale(k, k); cx.strokeStyle = 'rgba(240,248,250,.7)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(-14, -3); cx.lineTo(6, 0); cx.lineTo(-14, 3); cx.stroke(); cx.fillStyle = '#222'; ell(cx, 6, 0, 1, 1); cx.fill(); cx.restore(); }
    a *= o.surf != null ? o.surf : 1;
  }
  if (a <= .01 && !o.dead) return;
  cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa); cx.scale(k, k);
  if (o.dead) { cx.fillStyle = 'rgba(18,20,18,' + Math.min(.3, sink * .12) + ')'; ell(cx, 0, 0, L * .5 + Math.min(sink, 5) * 2, B * .8 + Math.min(sink, 5) * 1.5); cx.fill(); }
  const sp = Math.abs(o.v || 0);
  if (sp > 1 && !o.dead && a > .5) { // the wake: two lines of white water spreading behind, a bow wave
    const len = L * (.9 + sp / 40), w = B * (.9 + sp / 60), wk = cx.createLinearGradient(-L * .5, 0, -L * .5 - len, 0); wk.addColorStop(0, 'rgba(236,244,246,.45)'); wk.addColorStop(1, 'rgba(236,244,246,0)'); cx.fillStyle = wk;
    poly(cx, [-L * .45, -B * .42, -L * .5 - len, -w, -L * .5 - len, -w * .6, -L * .5, -B * .08, -L * .5, B * .08, -L * .5 - len, w * .6, -L * .5 - len, w, -L * .45, B * .42]); cx.fill();
    cx.fillStyle = 'rgba(236,244,246,.25)'; ell(cx, -L * .5 - len * .3, 0, len * .3, B * .3); cx.fill();
    cx.strokeStyle = 'rgba(240,248,250,.6)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(L * .2, -B * .55); cx.quadraticCurveTo(L * .44, -B * .3, L * .5 + 1, 0); cx.quadraticCurveTo(L * .44, B * .3, L * .2, B * .55); cx.stroke();
  }
  cx.restore();
  // the shadow on the water, then the ship
  cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa); cx.globalAlpha = a * (o.dead ? .9 : 1);
  cx.fillStyle = 'rgba(0,8,16,.3)'; cx.save(); cx.scale(k, k); cx.translate(2, 2.6); hullPath(cx, L, B, .2, B * .42); cx.fill(); cx.restore();
  const s = gaSprite('ship_' + o.kind, L / 2 + 2, B / 2 + 2, k, SHIP_ART[o.kind]);
  cx.drawImage(s.cv, -s.hw * k, -s.hh * k, 2 * s.hw * k, 2 * s.hh * k);
  if (o.flash > 0) { cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = o.flash * .5; cx.drawImage(s.cv, -s.hw * k, -s.hh * k, 2 * s.hw * k, 2 * s.hh * k); }
  cx.restore();
  if (o.tgt && !o.dead && !T.friendly) { cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa); cx.strokeStyle = 'rgba(255,90,60,' + (.22 + .22 * Math.sin(G.t * 5)) + ')'; cx.lineWidth = 1.2 * k; cx.setLineDash([5 * k, 4 * k]); ell(cx, 0, 0, (L * .58) * k, (B * 1.05) * k); cx.stroke(); cx.restore(); }
}
function drawFort(o, k) {
  const T = GK.fort, f = o.face || 1, s = gaSprite('fort' + f, T.L / 2 + 8, T.B / 2 + 8, k, c => paintFort(c, T.L, T.B, f));
  cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa); cx.drawImage(s.cv, -s.hw * k, -s.hh * k, 2 * s.hw * k, 2 * s.hh * k); cx.restore();
}
function drawBattleship(o, k) {
  const T = GK.battleship, s = gaSprite('bship', T.L / 2 + 2, T.B / 2 + 2, k, c => paintBattleship(c, T.L, T.B));
  cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa);
  cx.fillStyle = 'rgba(0,8,16,.35)'; cx.save(); cx.scale(k, k); cx.translate(3, 4); hullPath(cx, T.L, T.B, .28, T.B * .45); cx.fill(); cx.restore();
  cx.drawImage(s.cv, -s.hw * k, -s.hh * k, 2 * s.hw * k, 2 * s.hh * k);
  if (o.dead) { cx.fillStyle = 'rgba(20,18,16,.4)'; cx.save(); cx.scale(k, k); hullPath(cx, T.L, T.B, .28, T.B * .45); cx.fill(); cx.restore(); }
  cx.restore();
}
function drawFlakMarks(k) { // the 88s' shells on their way up: a small dark dot climbing, and the ring where it will burst
  for (const f of G.flak) {
    const q = f.t / f.T, x = lerp(f.sx, f.x, q), y = lerp(f.sy, f.y, q);
    cx.fillStyle = 'rgba(30,24,20,' + (.4 + q * .5) + ')'; ell(cx, x * k, y * k, (1.2 + q * 1.4) * k, (1.2 + q * 1.4) * k); cx.fill();
    cx.strokeStyle = 'rgba(40,30,26,' + (.12 + q * .3) + ')'; cx.lineWidth = 1 * k; ell(cx, f.x * k, f.y * k, (25 + (1 - q) * 20) * k, (25 + (1 - q) * 20) * k); cx.stroke();
  }
}

/* ---------- surprises: things that happen in the middle of a mission ---------- */
const at = (x, y) => screenToGround(x, y);
const EVENTS = {
  uboat(o) { // a periscope, then a U-boat surfaces: it fights on the surface a while, and at a convoy it fires torpedoes
    const [X, D] = at(o.x, o.y), u = gBuild('uboat', X, D, { hd: Math.PI / 2 * ROUTE.dir, v: M.scroll * .95, surf: 0, stay: o.stay || 10, torp: !!o.torp, mark: true });
    u.v = (ROUTE.dir > 0 ? 1 : -1) * M.scroll * .95; u.hd = Math.PI / 2;
    G.msg = { text: 'U-BOAT!', sub: o.torp ? 'Surfacing by the convoy' : 'Surfacing in the Leads', t: 0 }; Snd.radio();
  },
  sboats(o) { // E-boats racing down the fjord at us, their guns going
    for (let i = 0; i < (o.n || 3); i++) { const [X0, D] = at(W / 2, -60 - i * 70), X = TERR.fjordX(D) + (i - 1) * 16; gBuild('sboat', X, D, { hd: -Math.PI / 2, v: 75 }); }
    G.msg = { text: 'E-BOATS!', sub: 'Coming down the fjord', t: 0 }; Snd.radio();
  },
  scramble(o) { // fighters rolling down the runway: shoot them before they are off the ground
    for (let i = 0; i < (o.n || 3); i++) gBuild('taxi', TERR.NAF_X + (i - 1) * 4, TERR.NAF_D + 150 + i * 6, { hd: -Math.PI / 2, v: 0, type: 'fw190', size: 40, wait: i * 2.2, mark: true });
    G.msg = { text: 'SCRAMBLE!', sub: 'Fighters are taking off', t: 0 }; Snd.radio(); Snd.siren();
  },
  storm(o) { G.storm = { t: 0, T: o.T || 18 }; G.msg = { text: 'SANDSTORM', sub: 'A ghibli is blowing in', t: 0 }; Snd.radio(); },
  scatter(o) { // the column breaks off the road and runs for it across the desert
    for (const g of G.gnd) if (g.road && !g.dead && g.y > -120 && g.y < H) { g.road = false; g.hd += (Math.random() < .5 ? -1 : 1) * rnd(.9, 1.5); g.v = rnd(28, 40); }
    G.msg = { text: 'THEY ARE SCATTERING', sub: 'The column is leaving the road', t: 0 }; Snd.radio();
  },
  mas(o) { // Italian torpedo boats running in at the convoy from ahead
    const xs = G.ships.filter(s => !s.sunk).map(s => s.x); for (let i = 0; i < (o.n || 3); i++) { const [X, D] = at((xs[i % Math.max(1, xs.length)] || W / 2) + rnd(-20, 20), -50 - i * 60); gBuild('sboat', X, D, { hd: -Math.PI / 2, v: 70, torp: true }); }
    G.msg = { text: 'MAS BOATS!', sub: 'Torpedo boats, going for the ships', t: 0 }; Snd.radio();
  },
  tigers(o) { // heavy tanks come over the rise
    for (let i = 0; i < (o.n || 2); i++) { const [X, D] = at(W * (.3 + .4 * i) + rnd(-20, 20), -50 - i * 30); gBuild('tiger', X, D, { hd: -Math.PI / 2 * ROUTE.dir, v: 10, tgt: !!o.tgt }); if (o.tgt && G.tgt) G.tgt.total++; }
    G.msg = { text: 'TIGERS!', sub: 'Heavy tanks. Only cannon will stop them.', t: 0 }; Snd.radio();
  },
  priller(o) { // two fighters right down on the beach, strafing along it
    spawnWave([0, 'cross', 'fw190', 2, { from: 1, y: o.y || 360 }]); for (const e of G.enemies) if (e.g === groupId) e.alt = .3;
    G.msg = { text: 'TWO FOCKE-WULFS', sub: 'Strafing along the beach', t: 0 }; Snd.radio();
  },
  jets(o) { spawnWave([0, 'jets', 'me262', o.n || 2, {}]); G.msg = { text: 'JETS!', sub: 'Me 262s, faster than anything we have', t: 0 }; Snd.radio(); },
  v1salvo(o) { spawnWave([0, 'v1s', 'v1', o.n || 5, { tgt: true }]); if (G.tgt) G.tgt.total += o.n || 5; G.msg = { text: 'A SALVO', sub: 'Five at once from the coast', t: 0 }; Snd.siren(); },
  smoke(o) { // the smoke generators on the shores open up, and the fjord fills with smoke
    for (const g of G.gnd) if (g.kind === 'smoke') g.on = true;
    G.msg = { text: 'SMOKE SCREEN', sub: 'They are hiding her', t: 0 }; Snd.radio();
  }
};
function updateSurprises(dt, o) {
  if (o.kind === 'uboat') {
    const t = o.t;
    o.surf = t < 2.4 ? 0 : t < 4 ? (t - 2.4) / 1.6 : t < 4 + o.stay ? 1 : Math.max(0, 1 - (t - 4 - o.stay) / 1.6);
    if (t > 5.6 + o.stay && !o.dead) o.gone = true; // dived: gone
    if (o.torp && !o.fired && t > 5.5 && o.surf === 1) { // two torpedoes at the nearest ship
      o.fired = true; const s = G.ships.filter(x => !x.sunk).sort((a, b) => Math.abs(a.y - o.y) - Math.abs(b.y - o.y))[0];
      if (s) { const d = Math.sign(s.x - o.x); for (const dy of [-6, 6]) G.torps.push({ x: o.x + d * 30, y: s.y + dy * .5 + (o.y - s.y) * .1, vx: d * 80, t: 0 }); Snd.splash(); }
    }
  }
  if (o.kind === 'sboat' && o.torp && !o.fired && !o.dead) { // a torpedo at whichever ship is ahead of it
    const s = G.ships.find(x => !x.sunk && Math.abs(x.x - o.x) < 26 && x.y - o.y > 50 && x.y - o.y < 190);
    if (s) { o.fired = true; G.torps.push({ x: o.x, y: o.y + 22, vx: 0, vy: 150, t: 0 }); Snd.splash(); }
  }
  if (o.kind === 'taxi' && !o.dead) { // rolling, faster and faster, then off the ground and into the fight
    if (o.wait > 0) { o.wait -= dt; return; }
    o.v = Math.min(115, o.v + 34 * dt); o.run = (o.run || 0) + o.v * dt;
    if (o.run > 230) { o.gone = true; const e = enemy('fw190', o.x, o.y, 'hunt', { hd: o.sa, side: RNG() < .5 ? 1 : -1, stay: 16, alt: .3 }); e.vx = Math.cos(o.sa) * 150; e.vy = Math.sin(o.sa) * 150; }
  }
  if (o.kind === 'smoke' && o.on && !o.dead && Math.random() < dt * 1.3) G.fx.push({ k: 'smog', x: o.x, y: o.y, vx: rnd(-6, 6), vy: rnd(-6, 6), t: 0, life: rnd(11, 15), r: rnd(14, 20), drag: .05, ground: true });
}

/* ---------- missions that set up something special ---------- */
const fjordHd = D => Math.atan2(1, (TERR.fjordX(D + 2) - TERR.fjordX(D - 2)) / 4); // which way the fjord runs, on the map
const SETUPS = {
  tirpitz() { // at anchor in the fjord, nose up it, with flak on both shores
    const [X, D] = orbitXD(), hd = fjordHd(D);
    gBuild('battleship', X, D, { hd, final: true });
    for (const [dd, side, kind] of [[-260, -1, 'heavy'], [-140, 1, 'flak'], [-30, -1, 'flak'], [90, 1, 'heavy'], [200, -1, 'flak'], [300, 1, 'flak'], [-330, 1, 'flak'], [380, -1, 'heavy']]) {
      const DD = D + dd, XX = gFind(TERR.fjordX(DD) + side * (TERR.fjordW(DD) / 2 + 26), DD, false);
      gAdd(kind, XX, DD, {});
    }
    for (const [dd, side] of [[-150, -1], [-40, 1], [60, -1], [170, 1], [-230, 1], [250, -1]]) { const DD = D + dd; gAdd('smoke', gFind(TERR.fjordX(DD) + side * (TERR.fjordW(DD) / 2 + 8), DD, false), DD, {}); } // smoke generators along the water
  }
};

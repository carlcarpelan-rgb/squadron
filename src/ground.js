/* ===================== Squadron: on the ground and on the water =====================
   Guns, ships and parked aircraft. Each sits at a place on the landscape (X, D) and moves with it, so it
   scrolls past, or turns with the ground when circling. A gun turns to follow you and fires its own way:
   light flak in quick bursts, the 88s by bursting a shell where you are about to be, the coastal guns
   with one big shell that breaks up where it lands. Some are made of parts: a flak ship and its guns,
   a coastal fort, a battleship. */

const GK = {
  flak:      { hp: 6, r: 10, score: 150, coins: 2, gun: 'light' },
  heavy:     { hp: 10, r: 12, score: 250, coins: 3, gun: 'heavy' },
  coastal:   { hp: 24, r: 15, score: 500, coins: 5, gun: 'coastal', armour: .5 },
  turret:    { hp: 40, r: 13, score: 900, coins: 6, gun: 'main', armour: .5 },   // a battleship's main turret
  freighter: { hp: 16, L: 54, B: 11, score: 400, coins: 4, ship: true },
  flakship:  { hp: 22, L: 46, B: 10, score: 500, coins: 5, ship: true },
  parked:    { hp: 3, r: 12, score: 200, coins: 2 },
  fort:      { hp: 1, L: 104, B: 64, shield: true },                            // a concrete platform: its guns are what you shoot
  battleship:{ hp: 1, L: 236, B: 38, shield: true }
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
      const fx = TERR.fjordX(D), fw = TERR.fjordW(D), off = o.off || 0, room = kind === 'fort' ? 62 : 22;
      // a bank that would put it off the screen: the other bank instead
      if (where !== 'C' && (where === 'L' ? fx - fw / 2 - 18 - off < room : fx + fw / 2 + 18 + off > W - room)) where = where === 'L' ? 'R' : 'L';
      X = where === 'C' ? fx + off : fx + (where === 'L' ? -1 : 1) * (fw / 2 + 18 + off);
      if (where !== 'C') X = gFind(X, D, false); else X = gFind(X, D, true);
      if (kind === 'coastal' || kind === 'fort') o.face = where === 'L' ? 1 : -1; // it looks out over the water
    }
    if (where === 'sea' || (GK[kind].ship && typeof where === 'number')) X = gFind(typeof o.x === 'number' ? o.x : X, D, true);
    if (where === 'isle') X = gFind(o.x != null ? o.x : X, D, false);
    if (GK[kind].ship) o.hd = o.hd != null ? o.hd : Math.PI / 2 + (ROUTE.dir < 0 ? Math.PI : 0);
    gBuild(kind, X, D, o);
  }
}
function gBuild(kind, X, D, o) {
  const g = gAdd(kind, X, D, o);
  if (kind === 'flakship') { gPart(g, 'flak', 0, 13, { tub: true }); gPart(g, 'flak', 0, -14, { tub: true }); }
  if (kind === 'fort') { // three coastal guns along the front, a pair of light guns and an 88 behind
    g.hd = Math.PI / 2;
    const f = o.face || 1;
    for (const ly of [-34, 0, 34]) gPart(g, 'coastal', f * 16, ly, { face: f, hp: 30, max: 30 });
    gPart(g, 'flak', -f * 20, -26); gPart(g, 'flak', -f * 20, 26); gPart(g, 'heavy', -f * 24, 0);
  }
  if (kind === 'battleship') {
    for (const [ly, nm] of [[86, 'Anton'], [58, 'Bruno'], [-58, 'Caesar'], [-86, 'Dora']]) gPart(g, 'turret', 0, ly, { name: nm, rear: ly < 0 });
    for (const s of [-1, 1]) { gPart(g, 'heavy', s * 12, 18, { tub: true, hp: 12, max: 12 }); gPart(g, 'heavy', s * 12, -24, { tub: true, hp: 12, max: 12 }); }
    for (const [lx, ly] of [[-13, 38], [13, 38], [-13, -40], [13, -40], [0, 108], [0, -108], [-14, 2], [14, 2]]) gPart(g, 'flak', lx, ly, { tub: true });
  }
  return g;
}
const gLive = o => !o.dead && !(o.par && o.par.dead);
const gTargets = () => G.gnd.filter(o => gLive(o) && !GK[o.kind].shield);

/* ---------- each frame ---------- */
function updateGround(dt, playing) {
  for (const o of G.gnd) {
    if (o.par) gPlacePart(o);
    else if (o.v && !o.dead) { o.X += Math.cos(o.hd) * o.v * dt; o.D += Math.sin(o.hd) * o.v * dt; }
    gScreen(o);
    o.t += dt; if (o.flash > 0) o.flash -= dt * 6;
    if (o.dead) {
      o.deadT = (o.deadT || 0) + dt;
      if (o.deadT < 7 && o.y > -40 && o.y < H + 40 && Math.random() < dt * (GK[o.kind].ship ? 7 : 4)) G.fx.push({ k: 'plume', x: o.x + rnd(-4, 4), y: o.y + rnd(-4, 4), vx: rnd(8, 14), vy: rnd(-8, -3), t: 0, life: rnd(2.6, 3.8), r: rnd(4, 7), drag: .1, ground: true });
      continue;
    }
    if (o.par && o.par.dead) continue;
    if (o.hp < o.max * .5 && GK[o.kind].ship && Math.random() < dt * 5) G.fx.push({ k: 'plume', x: o.x + rnd(-6, 6), y: o.y + rnd(-6, 6), vx: rnd(8, 14), vy: rnd(-6, -2), t: 0, life: 2.6, r: rnd(3, 5), drag: .1, ground: true });
    const on = o.y > 8 && o.y < H - 70 && o.x > -6 && o.x < W + 6;
    const T = GK[o.kind];
    if (!T.gun) continue;
    // turn to follow the plane: the light guns quickly, the big ones slowly
    const want = Math.atan2(P.y - o.y, P.x - o.x); let da = want - o.aim; da = Math.atan2(Math.sin(da), Math.cos(da));
    o.aim += clamp(da, -(T.gun === 'light' ? 3 : 1.2) * dt, (T.gun === 'light' ? 3 : 1.2) * dt);
    if (!playing || !on || !P.alive || P.enter > 0) continue;
    o.fireT -= dt;
    if (o.fireT <= 0) gFire(o, T.gun);
    if (o.burst > 0) { o.bT -= dt; if (o.bT <= 0) { o.bT = .085; o.burst--; const a = leadAng(o.x, o.y, 250) + rnd(-.06, .06); shoot(o.x + Math.cos(o.aim) * 9, o.y + Math.sin(o.aim) * 9, a, 250, { r: 3.4 }); G.fx.push({ k: 'muzzle', x: o.x + Math.cos(o.aim) * 10, y: o.y + Math.sin(o.aim) * 10, vx: 0, vy: 0, t: 0, life: .05, r: 4 }); if (Snd.rate('flk', 70)) Snd.eshot(); } }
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
  const d = 1 + ((G.diff || 1) - 1) * .5; // the guns on the ground get better more slowly than the fighters
  if (gun === 'light') { // in range only, and never more than three firing at once
    if (Math.hypot(P.x - o.x, P.y - o.y) > 270 || G.gnd.filter(x => x.burst > 0).length >= 3) { o.fireT = rnd(.3, .6); return; }
    o.fireT = rnd(1.7, 2.5) / d; o.burst = 4; o.bT = 0;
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
    if (T.shield) continue;
    let hit;
    if (T.ship) { const dx = b.x - o.x, dy = b.y - o.y, c = Math.cos(o.sa), s = Math.sin(o.sa), u = dx * c + dy * s, v = -dx * s + dy * c; hit = Math.abs(u) < T.L / 2 && Math.abs(v) < T.B / 2 + 1; if (hit && o.parts && o.parts.some(p => gLive(p) && Math.hypot(b.x - p.x, b.y - p.y) < GK[p.kind].r)) hit = false; }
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
    if ((o.kind === 'coastal' || o.kind === 'turret') && RNG() < .4) G.items.push({ k: P.hp < P.max ? 'repair' : 'roll', x: o.x, y: o.y, vx: 0, vy: 20, t: 0 });
  }
  if (o.tgt && G.tgt) { G.tgt.done++; G.msg = { text: GK[o.kind].ship ? 'SHIP SUNK' : 'TARGET DESTROYED', sub: G.tgt.done + ' of ' + G.tgt.need, t: 1.4 }; }
  if (o.parts) for (const p of o.parts) if (!p.dead) { p.dead = true; p.deadT = 0; }
  // a fort or a ship that has lost all its guns
  const par = o.par;
  if (par && GK[par.kind].shield && !par.dead && par.parts.every(p => p.dead)) { par.dead = true; par.deadT = 0; G.shake = 1; G.flash = .4; for (let i = 0; i < 5; i++) explode(par.x + rnd(-30, 30), par.y + rnd(-20, 20), 1.2, i > 0); }
}

/* ---------- drawing ---------- */
function drawGround(k) {
  for (const o of G.gnd) {
    if (o.y < -140 || o.y > H + 140 || o.par) continue;
    const T = GK[o.kind];
    if (T.ship) drawGShip(o, k); else if (o.kind === 'fort') drawFort(o, k); else if (o.kind === 'battleship') drawBattleship(o, k); else drawGun(o, k);
    if (o.parts) for (const p of o.parts) drawGun(p, k);
  }
}
// ground shading helper: the shadow a thing throws to the bottom right
const gShadow = (x, y, rx, ry, a) => { cx.fillStyle = 'rgba(10,14,10,' + (a || .28) + ')'; ell(cx, x, y, rx, ry); cx.fill(); };
function drawGun(o, k) {
  const x = o.x * k, y = o.y * k, T = GK[o.kind];
  if (o.recoil > 0) o.recoil = Math.max(0, o.recoil - .08);
  if (o.dead) {
    if (o.kind === 'parked') { const sp = planeSprite(o.type || 'bf109', Math.round(o.size * k)); cx.save(); cx.translate(x, y); cx.rotate(o.sa + Math.PI / 2); cx.globalAlpha = .8; cx.drawImage(sp.shadow, -o.size * k / 2, -o.size * k / 2, o.size * k, o.size * k); cx.restore(); }
    cx.fillStyle = 'rgba(24,20,16,.7)'; ell(cx, x, y, (o.r || T.r) * .9 * k, (o.r || T.r) * .8 * k); cx.fill();
    return;
  }
  const fl = o.flash > 0 ? o.flash : 0;
  if (o.kind === 'parked') {
    // an earth revetment open towards the runway, and the aircraft in it
    cx.save(); cx.translate(x, y); cx.rotate(o.sa);
    cx.fillStyle = 'rgba(70,64,46,.85)'; cx.beginPath(); cx.arc(-2 * k, 0, 17 * k, Math.PI * .55, Math.PI * 1.45); cx.arc(-2 * k, 0, 13 * k, Math.PI * 1.45, Math.PI * .55, true); cx.closePath(); cx.fill();
    cx.restore();
    drawPlane(o.type || 'bf109', o.x, o.y, o.size, o.sa - Math.PI / 2 + Math.PI, 0, 1, .12, fl);
    return;
  }
  if (o.kind === 'flak') {
    if (o.tub) { gShadow(x + 1.2 * k, y + 1.6 * k, 7.5 * k, 7.5 * k); cx.fillStyle = '#6f777b'; ell(cx, x, y, 7 * k, 7 * k); cx.fill(); cx.strokeStyle = 'rgba(0,0,0,.45)'; cx.lineWidth = 1 * k; cx.stroke(); cx.fillStyle = '#3c4244'; ell(cx, x, y, 5 * k, 5 * k); cx.fill(); }
    else { // a ring of sandbags
      gShadow(x + 2 * k, y + 2.5 * k, 11 * k, 11 * k);
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, bx = x + Math.cos(a) * 9 * k, by = y + Math.sin(a) * 9 * k; cx.fillStyle = i % 2 ? '#a99b74' : '#998c66'; cx.save(); cx.translate(bx, by); cx.rotate(a + Math.PI / 2); ell(cx, 0, 0, 2.6 * k, 1.7 * k); cx.fill(); cx.restore(); }
      cx.fillStyle = '#4a4638'; ell(cx, x, y, 6.6 * k, 6.6 * k); cx.fill();
    }
    cx.save(); cx.translate(x, y); cx.rotate(o.aim);
    cx.fillStyle = '#2c302c'; ell(cx, 0, 0, 3.4 * k, 3.4 * k); cx.fill();
    cx.fillStyle = '#5c6258'; cx.fillRect(-1.5 * k, -3.6 * k, 3 * k, 7.2 * k); // the shield
    cx.fillStyle = '#1b1d1c'; for (const dy of [-1.7, -.6, .6, 1.7]) cx.fillRect(1.5 * k, (dy - .3) * k, 8.5 * k, .6 * k);
    cx.restore();
  } else if (o.kind === 'heavy') {
    if (o.tub) { gShadow(x + 1.2 * k, y + 1.6 * k, 9.5 * k, 9.5 * k); cx.fillStyle = '#6f777b'; ell(cx, x, y, 9 * k, 9 * k); cx.fill(); cx.strokeStyle = 'rgba(0,0,0,.45)'; cx.lineWidth = 1 * k; cx.stroke(); }
    else { // an earth berm, eight-sided, and the gun on its cross of outriggers
      gShadow(x + 2 * k, y + 3 * k, 14 * k, 14 * k);
      cx.fillStyle = '#7d7254'; poly(cx, Array.from({ length: 16 }, (_, i) => i % 2 ? y + Math.sin(Math.floor(i / 2) / 8 * TAU + .39) * 13 * k : x + Math.cos(Math.floor(i / 2) / 8 * TAU + .39) * 13 * k)); cx.fill();
      cx.fillStyle = '#5a5340'; ell(cx, x, y, 9.5 * k, 9.5 * k); cx.fill();
      cx.strokeStyle = '#3a3a30'; cx.lineWidth = 1.6 * k; cx.beginPath(); for (const a of [.785, 2.356]) { cx.moveTo(x - Math.cos(a) * 8 * k, y - Math.sin(a) * 8 * k); cx.lineTo(x + Math.cos(a) * 8 * k, y + Math.sin(a) * 8 * k); } cx.stroke();
    }
    cx.save(); cx.translate(x, y); cx.rotate(o.aim);
    cx.fillStyle = '#3c4238'; rr(cx, -4 * k, -3 * k, 8 * k, 6 * k, 1.5 * k); cx.fill();
    cx.fillStyle = '#1e211e'; cx.fillRect((2 - (o.recoil || 0) * 3) * k, -.8 * k, 15 * k, 1.6 * k); cx.fillRect((16 - (o.recoil || 0) * 3) * k, -1.2 * k, 2.4 * k, 2.4 * k);
    cx.restore();
  } else if (o.kind === 'coastal' || o.kind === 'turret') {
    const big = o.kind === 'turret';
    if (!big && !o.par) { // a concrete casemate facing the water
      cx.save(); cx.translate(x, y); cx.rotate(o.sa + (o.face || 1) * Math.PI / 2);
      gShadow(3 * k, 4 * k, 17 * k, 15 * k, .35);
      cx.fillStyle = '#8f8b80'; rr(cx, -15 * k, -13 * k, 30 * k, 26 * k, 5 * k); cx.fill();
      const g = cx.createLinearGradient(-15 * k, -13 * k, 15 * k, 13 * k); g.addColorStop(0, 'rgba(255,255,240,.18)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); cx.fillStyle = g; cx.fill();
      cx.fillStyle = 'rgba(70,84,52,.55)'; ell(cx, -6 * k, 5 * k, 7 * k, 4 * k); cx.fill(); ell(cx, 7 * k, -6 * k, 5 * k, 3 * k); cx.fill(); // camouflage paint
      cx.restore();
    }
    cx.save(); cx.translate(x, y);
    if (big) { cx.rotate(o.aim); gShadow(2 * k, 3 * k, 13 * k, 11 * k, .35); cx.fillStyle = '#7d858a'; poly(cx, [-11 * k, -10 * k, 6 * k, -10 * k, 12 * k, -5 * k, 12 * k, 5 * k, 6 * k, 10 * k, -11 * k, 10 * k]); cx.fill(); cx.strokeStyle = 'rgba(0,0,0,.5)'; cx.lineWidth = 1 * k; cx.stroke(); cx.fillStyle = 'rgba(255,255,255,.14)'; cx.fillRect(-10 * k, -9 * k, 18 * k, 4 * k); cx.fillStyle = '#25292b'; for (const dy of [-4, 4]) cx.fillRect((11 - (o.recoil || 0) * 4) * k, (dy - 1.2) * k, 24 * k, 2.4 * k); }
    else { cx.fillStyle = '#5e5d56'; ell(cx, 0, 0, 8 * k, 8 * k); cx.fill(); cx.fillStyle = 'rgba(255,255,240,.18)'; ell(cx, -2 * k, -2 * k, 4 * k, 4 * k); cx.fill(); cx.rotate(o.aim); cx.fillStyle = '#222523'; cx.fillRect((5 - (o.recoil || 0) * 4) * k, -1.7 * k, 22 * k, 3.4 * k); cx.fillRect((25 - (o.recoil || 0) * 4) * k, -2.3 * k, 3 * k, 4.6 * k); }
    cx.restore();
  }
  if (fl > 0) { cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgba(255,220,160,' + fl * .5 + ')'; ell(cx, x, y, (o.r || T.r) * k, (o.r || T.r) * k); cx.fill(); cx.globalCompositeOperation = 'source-over'; }
  if (o.final || o.mark) { cx.strokeStyle = 'rgba(255,90,60,' + (.25 + .3 * Math.sin(G.t * 6)) + ')'; cx.lineWidth = 1 * k; ell(cx, x, y, ((o.r || T.r) + 3) * k, ((o.r || T.r) + 3) * k); cx.stroke(); }
}
function drawGShip(o, k) {
  const T = GK[o.kind], L = T.L, B = T.B, sink = o.dead ? o.deadT : 0, a = o.dead ? Math.max(0, 1 - sink / 3.5) : 1;
  cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa); cx.scale(k, k);
  if (o.dead) { cx.fillStyle = 'rgba(18,20,18,' + Math.min(.3, sink * .12) + ')'; ell(cx, 0, 0, L * .5 + Math.min(sink, 5) * 2, B * .8 + Math.min(sink, 5) * 1.5); cx.fill(); }
  cx.globalAlpha = a;
  if (o.v && !o.dead) { // the wake: a widening V of white water behind, a bow wave in front
    const wk = cx.createLinearGradient(-L * .5, 0, -L * 1.9, 0); wk.addColorStop(0, 'rgba(236,244,246,.42)'); wk.addColorStop(1, 'rgba(236,244,246,0)'); cx.fillStyle = wk;
    poly(cx, [-L * .45, -B * .4, -L * 1.9, -B * 1.3, -L * 1.9, -B * .9, -L * .5, -B * .1, -L * .5, B * .1, -L * 1.9, B * .9, -L * 1.9, B * 1.3, -L * .45, B * .4]); cx.fill();
    cx.fillStyle = 'rgba(240,248,250,.6)'; ell(cx, L * .5, 0, 1.4, B * .5); cx.fill();
  }
  const hull = [L * .5, 0, L * .32, -B / 2, -L * .46, -B / 2, -L * .5, -B * .3, -L * .5, B * .3, -L * .46, B / 2, L * .32, B / 2];
  cx.fillStyle = 'rgba(0,8,16,.35)'; cx.save(); cx.translate(1.5, 2); poly(cx, hull); cx.fill(); cx.restore();
  if (o.kind === 'freighter') {
    cx.fillStyle = '#403830'; poly(cx, hull); cx.fill();
    cx.fillStyle = '#5e5040'; for (const t of [.22, .02, -.3]) cx.fillRect(L * t - L * .07, -B * .3, L * .14, B * .6); // hatches
    cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = .5; for (const t of [.22, .02, -.3]) for (let i = -1; i <= 1; i++) { cx.beginPath(); cx.moveTo(L * t - L * .07, i * B * .15); cx.lineTo(L * t + L * .07, i * B * .15); cx.stroke(); }
    cx.fillStyle = '#d6cfbf'; cx.fillRect(-L * .17, -B * .34, L * .12, B * .68); cx.fillStyle = '#26221e'; ell(cx, -L * .12, 0, B * .17, B * .17); cx.fill(); // the bridge and the funnel
    cx.fillStyle = '#6a2e22'; cx.fillRect(-L * .5, -B * .3, L * .03, B * .6);
  } else {
    cx.fillStyle = '#5b646a'; poly(cx, hull); cx.fill();
    cx.fillStyle = '#7c868c'; cx.fillRect(-L * .12, -B * .28, L * .2, B * .56); cx.fillStyle = '#2e3236'; ell(cx, -L * .04, 0, B * .16, B * .16); cx.fill();
  }
  const g = cx.createLinearGradient(0, -B / 2, 0, B / 2); g.addColorStop(0, 'rgba(255,255,240,.14)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); cx.fillStyle = g; poly(cx, hull); cx.fill();
  cx.strokeStyle = 'rgba(10,12,12,.7)'; cx.lineWidth = .8; poly(cx, hull); cx.stroke();
  if (o.flash > 0) { cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgba(255,200,120,' + o.flash * .5 + ')'; poly(cx, hull); cx.fill(); cx.globalCompositeOperation = 'source-over'; }
  if (o.tgt && !o.dead) { cx.strokeStyle = 'rgba(255,90,60,' + (.2 + .25 * Math.sin(G.t * 5)) + ')'; cx.lineWidth = 1; ell(cx, 0, 0, L * .6, B * 1.2); cx.stroke(); }
  cx.restore();
}
function drawFort(o, k) {
  const T = GK.fort;
  cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa); cx.scale(k, k);
  cx.fillStyle = 'rgba(10,14,10,.3)'; rr(cx, -T.L / 2 + 4, -T.B / 2 + 5, T.L, T.B, 10); cx.fill();
  cx.fillStyle = o.dead ? '#5e5a52' : '#8a867c'; rr(cx, -T.L / 2, -T.B / 2, T.L, T.B, 10); cx.fill();
  const g = cx.createLinearGradient(-T.L / 2, -T.B / 2, T.L / 2, T.B / 2); g.addColorStop(0, 'rgba(255,255,240,.16)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); cx.fillStyle = g; cx.fill();
  cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = .8; for (const t of [-.3, 0, .3]) { cx.beginPath(); cx.moveTo(T.L * t, -T.B / 2); cx.lineTo(T.L * t, T.B / 2); cx.stroke(); }
  cx.fillStyle = 'rgba(64,78,48,.5)'; for (const [a, b2, r1, r2] of [[-30, 14, 16, 8], [24, -16, 14, 9], [40, 18, 10, 6]]) { ell(cx, a, b2, r1, r2); cx.fill(); }
  cx.restore();
}
// the battleship, drawn once into a canvas of its own (bow to the right), then turned with the ground
function battleshipSprite(k) {
  const key = 'bship' + k.toFixed(3);
  if (V[key]) return V[key];
  const T = GK.battleship, L = T.L, B = T.B, s = 2 * k, cv2 = mkCanvas((L + 8) * s, (B + 8) * s), c = cv2.getContext('2d');
  c.translate((L + 8) / 2 * s, (B + 8) / 2 * s); c.scale(s, s);
  const hull = []; for (let i = 0; i <= 40; i++) { const u = -1 + i / 20, x = u * L / 2, w = B / 2 * (u > .35 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - .35) / .65, 2))) : u < -.82 ? .82 + (u + 1) * .9 : 1); hull.push([x, w]); }
  const path = () => { c.beginPath(); hull.forEach(([x, w], i) => i ? c.lineTo(x, -w) : c.moveTo(x, -w)); for (let i = hull.length - 1; i >= 0; i--) c.lineTo(hull[i][0], hull[i][1]); c.closePath(); };
  // grey and dark-grey splinter camouflage on the hull sides, a wooden deck down the middle
  c.save(); path(); c.clip();
  c.fillStyle = '#6b7378'; c.fillRect(-L, -B, L * 2, B * 2);
  c.fillStyle = '#4a5156'; const R = mulberry32(1941); for (let n = 0; n < 9; n++) { const x0 = (R() - .5) * L; poly(c, [x0, -B, x0 + 20 + R() * 20, -B, x0 + 6 + R() * 26, B, x0 - 12, B]); c.fill(); }
  c.fillStyle = '#a89676'; c.fillRect(-L * .44, -B * .36, L * .84, B * .72);
  c.strokeStyle = 'rgba(60,46,30,.35)'; c.lineWidth = .3; for (let y = -B * .34; y < B * .36; y += 1.6) { c.beginPath(); c.moveTo(-L * .44, y); c.lineTo(L * .4, y); c.stroke(); }
  c.fillStyle = '#8a8f8c'; c.fillRect(L * .36, -B * .2, L * .1, B * .4); // the forecastle in steel
  const g = c.createLinearGradient(0, -B / 2, 0, B / 2); g.addColorStop(0, 'rgba(255,255,240,.16)'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); c.fillStyle = g; c.fillRect(-L, -B, L * 2, B * 2);
  c.restore();
  path(); c.strokeStyle = 'rgba(10,12,12,.85)'; c.lineWidth = .9; c.stroke();
  // the superstructure: the tower, the funnel, the boats and the catapult
  c.fillStyle = '#7f878b'; rr(c, -L * .2, -B * .3, L * .36, B * .6, 4); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .6; c.stroke();
  c.fillStyle = '#9aa2a5'; rr(c, L * .02, -B * .18, L * .12, B * .36, 3); c.fill(); c.stroke();
  c.fillStyle = '#5a6064'; ell(c, L * .08, 0, 5, 5); c.fill();
  c.fillStyle = '#353a3d'; rr(c, -L * .1, -B * .14, L * .09, B * .28, 3); c.fill(); c.fillStyle = '#1c1e20'; rr(c, -L * .09, -B * .1, L * .07, B * .2, 2); c.fill(); // the funnel
  c.fillStyle = '#c8c4b4'; for (const s2 of [-1, 1]) { rr(c, -L * .18, s2 * B * .22 - 2, 14, 4, 2); c.fill(); }
  c.strokeStyle = '#3a3e40'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-L * .2, -B * .4); c.lineTo(-L * .2, B * .4); c.stroke();
  V[key] = { c: cv2, s }; return V[key];
}
function drawBattleship(o, k) {
  const T = GK.battleship, sp = battleshipSprite(k);
  cx.save(); cx.translate(o.x * k, o.y * k); cx.rotate(o.sa);
  cx.fillStyle = 'rgba(236,244,246,.35)'; ell(cx, T.L / 2 * k, 0, 3 * k, T.B * .45 * k); cx.fill();
  cx.fillStyle = 'rgba(0,8,16,.35)'; ell(cx, 3 * k, 4 * k, T.L / 2 * k, T.B / 2 * k); cx.fill();
  cx.drawImage(sp.c, -(T.L + 8) / 2 * k, -(T.B + 8) / 2 * k, (T.L + 8) * k, (T.B + 8) * k);
  if (o.dead) { cx.fillStyle = 'rgba(20,18,16,.45)'; ell(cx, 0, 0, T.L * .4 * k, T.B * .45 * k); cx.fill(); }
  cx.restore();
}
function drawFlakMarks(k) { // the 88s' shells on their way up: a small dark dot climbing, and the ring where it will burst
  for (const f of G.flak) {
    const q = f.t / f.T, x = lerp(f.sx, f.x, q), y = lerp(f.sy, f.y, q);
    cx.fillStyle = 'rgba(30,24,20,' + (.4 + q * .5) + ')'; ell(cx, x * k, y * k, (1.2 + q * 1.4) * k, (1.2 + q * 1.4) * k); cx.fill();
    cx.strokeStyle = 'rgba(40,30,26,' + (.12 + q * .3) + ')'; cx.lineWidth = 1 * k; ell(cx, f.x * k, f.y * k, (25 + (1 - q) * 20) * k, (25 + (1 - q) * 20) * k); cx.stroke();
  }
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
  }
};

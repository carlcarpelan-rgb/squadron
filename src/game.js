/* ===================== Squadron: the game =====================
   A vertical scrolling air combat game. The play area is 360 x 640 units, scaled to fit the screen.
   Mission 1: Battle of Britain. Intercept a raid over the Channel before it reaches London. */
const W = 360, H = 640, GW = 760;             // play area, and the width of the ground we paint (wider, for wide screens)
const $ = id => document.getElementById(id);
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
const Save = {
  d: { coins: 0, best: 0, missions: 0, mute: false },
  load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem('squadron.v1') || '{}')); } catch (e) { /* fresh */ } },
  put() { try { localStorage.setItem('squadron.v1', JSON.stringify(this.d)); } catch (e) { /* private mode */ } }
};
Save.load();

/* ---------- sound: everything synthesised ---------- */
const Snd = {
  ctx: null, master: null, eng: null, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    this.master = this.ctx.createGain(); this.master.gain.value = Save.d.mute ? 0 : .7; this.master.connect(this.ctx.destination);
    const n = this.ctx.sampleRate, buf = this.ctx.createBuffer(1, n, n), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  },
  mute(m) { Save.d.mute = m; Save.put(); if (this.master) this.master.gain.value = m ? 0 : .7; },
  noise(dur, vol, f0, f1, type, q) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); f.Q.value = q || 1;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + .05);
  },
  tone(f0, dur, type, vol, f1, at) {
    if (!this.ctx) return; const t = this.ctx.currentTime + (at || 0);
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .05);
  },
  rate(k, ms) { const n = performance.now(); if (this.last[k] && n - this.last[k] < ms) return false; this.last[k] = n; return true; },
  gun() { if (this.rate('gun', 70)) this.noise(.06, .09, 3200, 900, 'bandpass', 1.5); },
  eshot() { if (this.rate('es', 90)) this.tone(520, .08, 'square', .025, 300); },
  hit() { if (this.rate('hit', 40)) this.noise(.05, .08, 2000, 600, 'highpass'); },
  boom(big) { this.noise(big ? 1.4 : .6, big ? .5 : .3, big ? 900 : 1400, 60); this.tone(big ? 70 : 110, big ? .9 : .4, 'sine', big ? .35 : .2, 30); },
  hurt() { this.noise(.3, .35, 600, 80); this.tone(90, .3, 'sawtooth', .12, 50); },
  pickup() { [784, 988, 1319].forEach((f, i) => this.tone(f, .12, 'triangle', .12, f, i * .05)); },
  coin() { if (this.rate('coin', 50)) this.tone(1568, .08, 'square', .04, 2093); },
  roll() { this.noise(.5, .2, 400, 2400, 'bandpass', 2); },
  alarm() { this.tone(880, .12, 'square', .06); this.tone(660, .12, 'square', .06, 660, .14); },
  engine(on) {
    if (!this.ctx) return;
    if (on && !this.eng) {
      const t = this.ctx.currentTime, g = this.ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(.05, t + 1);
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
      const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(); o1.type = o2.type = 'sawtooth'; o1.frequency.value = 62; o2.frequency.value = 63.5;
      const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(); lfo.frequency.value = 7; lg.gain.value = 6; lfo.connect(lg); lg.connect(o1.frequency);
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master); o1.start(); o2.start(); lfo.start();
      this.eng = { g, o: [o1, o2, lfo] };
    } else if (!on && this.eng) {
      const e = this.eng; this.eng = null; const t = this.ctx.currentTime;
      e.g.gain.cancelScheduledValues(t); e.g.gain.setValueAtTime(e.g.gain.value, t); e.g.gain.linearRampToValueAtTime(0, t + .5);
      e.o.forEach(o => o.stop(t + .6));
    }
  }
};

/* ---------- the mission ---------- */
// the route below us, by distance flown: what kind of ground each 640-unit strip shows
const ROUTE = ['sea', 'sea', 'coast', 'fields', 'town', 'fields', 'river', 'town', 'suburb', 'city', 'city', 'city', 'city'];
const SCROLL = 55; // units per second
// enemy waves, by seconds into the mission
const WAVES = [
  [3, 'v', 'bf109', 5, { x: .5 }],
  [9, 'sweep', 'bf109', 4, { from: -1 }],
  [14, 'bombers', 'he111', 2, { escort: 2 }],
  [21, 'stukas', 'ju87', 3, {}],
  [26, 'sweep', 'bf109', 5, { from: 1, red: true }],
  [31, 'bombers', 'he111', 3, { escort: 0 }],
  [37, 'v', 'bf109', 5, { x: .3 }], [39, 'v', 'bf109', 5, { x: .7 }],
  [45, 'stukas', 'ju87', 4, {}],
  [50, 'loop', 'bf109', 6, { red: true }],
  [56, 'bombers', 'he111', 3, { escort: 3 }],
  [63, 'sweep', 'bf109', 5, { from: -1 }], [65, 'sweep', 'bf109', 5, { from: 1 }],
  [71, 'stukas', 'ju87', 5, {}],
  [77, 'bombers', 'he111', 4, { escort: 2 }],
  [84, 'loop', 'bf109', 6, { red: true }],
  [90, 'v', 'bf109', 7, { x: .5 }],
  [99, 'boss', 'he111', 5, {}]
];
const TYPES = {
  bf109: { size: 46, hp: 3, speed: 150, score: 100, coins: 1, fire: [1.6, 2.6] },
  ju87: { size: 52, hp: 5, speed: 120, score: 200, coins: 2, fire: [1.2, 1.8] },
  he111: { size: 104, hp: 26, speed: 26, score: 600, coins: 5, fire: [1.3, 1.9] }
};

const G = { mode: 'title', t: 0, dist: 0, shake: 0, flash: 0, enemies: [], pb: [], eb: [], fx: [], items: [], clouds: [], hiClouds: [], wave: 0, groups: {}, score: 0, coinsRun: 0, kills: 0, shots: 0, hits: 0, boss: null, msg: null, endT: 0 };
const P = { x: W / 2, y: H - 110, vx: 0, hp: 5, max: 5, gun: 1, rolls: 3, rollT: 0, inv: 0, fireT: 0, alive: true, bank: 0 };
const V = { cw: 1, ch: 1, dpr: 1, s: 1, ox: 0, oy: 0, chunks: {} };
const cv = $('game'), cx = cv.getContext('2d');
let RNG = mulberry32(1);
const rnd = (a, b) => a + RNG() * (b - a);

function layout() {
  V.dpr = Math.min(2, window.devicePixelRatio || 1);
  V.cw = window.innerWidth; V.ch = window.innerHeight;
  cv.width = Math.round(V.cw * V.dpr); cv.height = Math.round(V.ch * V.dpr);
  cv.style.width = V.cw + 'px'; cv.style.height = V.ch + 'px';
  V.s = Math.min(V.ch / H, V.cw / W);
  V.ox = (V.cw - W * V.s) / 2; V.oy = (V.ch - H * V.s) / 2;
  V.chunks = {}; // repaint the ground at the new size
  V.planePx = {};
}
window.addEventListener('resize', layout);

/* ---------- starting and ending ---------- */
function startMission() {
  groupId = 0;
  RNG = mulberry32(1940);
  Object.assign(G, { mode: 'play', t: 0, dist: 0, shake: 0, flash: 0, enemies: [], pb: [], eb: [], fx: [], items: [], wave: 0, groups: {}, score: 0, coinsRun: 0, kills: 0, shots: 0, hits: 0, boss: null, endT: 0, msg: { text: 'SCRAMBLE!', sub: '15 September 1940 · over the Channel', t: 0 } });
  Object.assign(P, { x: W / 2, y: H - 110, vx: 0, hp: 5, max: 5, gun: 1, rolls: 3, rollT: 0, inv: 1.5, fireT: 0, alive: true, bank: 0 });
  G.clouds = []; G.hiClouds = [];
  for (let i = 0; i < 6; i++) G.clouds.push(newCloud(rnd(-100, H), false));
  for (let i = 0; i < 3; i++) G.hiClouds.push(newCloud(rnd(-300, H), true));
  ['brief', 'result', 'pauseO', 'title'].forEach(id => $(id).hidden = true);
  $('hud').hidden = false;
  Snd.init(); Snd.engine(true);
}
function newCloud(y, hi) { return { x: rnd(-60, W + 60), y, w: rnd(140, 260) * (hi ? 1.3 : 1), h: rnd(80, 130) * (hi ? 1.3 : 1), seed: (RNG() * 9) | 0, sp: hi ? rnd(1.6, 2.2) : rnd(.55, .8) }; }
function endMission(won) {
  if (G.mode !== 'play') return;
  G.mode = won ? 'won' : 'lost'; G.endT = 0;
  Snd.engine(false);
  const bonus = won ? 50 + P.hp * 10 : 0;
  G.coinsRun += bonus;
  Save.d.coins += G.coinsRun; Save.d.best = Math.max(Save.d.best, G.score); if (won) Save.d.missions++; Save.put();
  setTimeout(() => showResult(won, bonus), won ? 2200 : 1600);
}
function showResult(won, bonus) {
  $('hud').hidden = true;
  $('resKick').textContent = won ? 'Mission accomplished' : 'Shot down';
  $('resTitle').textContent = won ? 'The raid is broken' : 'Bail out!';
  $('resBody').textContent = won ? 'London is safe tonight. The squadron is back at Biggin Hill.' : 'You made it out of the cockpit. Your plane did not. The raid flies on.';
  $('resScore').textContent = G.score.toLocaleString('en');
  $('resKills').textContent = G.kills;
  $('resAcc').textContent = G.shots ? Math.round(G.hits / G.shots * 100) + '%' : '-';
  $('resCoins').textContent = '+' + G.coinsRun + (bonus ? ' (incl. ' + bonus + ' bonus)' : '');
  $('resBank').textContent = Save.d.coins.toLocaleString('en');
  $('result').hidden = false;
}

/* ---------- spawning ---------- */
let groupId = 0;
function enemy(type, x, y, path, extra) {
  const T = TYPES[type];
  const e = Object.assign({ type, x, y, vx: 0, vy: 0, hp: T.hp, max: T.hp, t: 0, path, fireT: rnd(T.fire[0], T.fire[1]) * .7, size: T.size, flash: 0, rot: Math.PI, smoke: 0 }, extra || {});
  G.enemies.push(e); return e;
}
function spawnWave(w) {
  const [, kind, type, n, o] = w, g = ++groupId;
  G.groups[g] = { left: n, n, red: !!o.red, killed: 0 };
  if (kind === 'v') for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; enemy(type, W * o.x + k * 30, -40 - Math.abs(k) * 26, 'dive', { g, ph: i }); }
  if (kind === 'sweep') for (let i = 0; i < n; i++) enemy(type, o.from < 0 ? -30 - i * 34 : W + 30 + i * 34, 60 + i * 12, 'sweep', { g, dir: -o.from, ph: i });
  if (kind === 'loop') for (let i = 0; i < n; i++) enemy(type, W * (.2 + .6 * (i % 2)), -40 - i * 40, 'loop', { g, ph: i, side: i % 2 ? 1 : -1 });
  if (kind === 'stukas') for (let i = 0; i < n; i++) enemy(type, W * (.2 + .6 * i / Math.max(1, n - 1)), -60 - i * 60, 'stuka', { g, ph: i });
  if (kind === 'bombers') {
    for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; enemy(type, W / 2 + k * 92, -70 - Math.abs(k) * 50, 'bomber', { g, ph: i }); }
    if (o.escort) for (let i = 0; i < o.escort; i++) { G.groups[g].left++; G.groups[g].n++; enemy('bf109', W * (.15 + .7 * (i % 2)), -160 - i * 40, 'escort', { g, ph: i }); }
  }
  if (kind === 'boss') {
    // the main raid: a box of bombers that comes down, holds station and fights it out
    G.boss = { g, total: 0, t: 0 };
    const spots = [[0, 0], [-90, -40], [90, -40], [-175, -85], [175, -85]];
    spots.slice(0, n).forEach(([dx, dy], i) => { const e = enemy(type, W / 2 + dx * .9, -110 + dy, 'boss', { g, ph: i, home: [W / 2 + dx * .9, 160 + dy], hp: 120, max: 120 }); G.boss.total += e.max; });
    G.msg = { text: 'THE MAIN RAID', sub: 'Break them before they reach the city', t: 0 };
  }
}

/* ---------- update ---------- */
const keys = {};
const ptr = { on: false, lx: 0, ly: 0, dx: 0, dy: 0, lastTap: 0 };
function update(dt) {
  G.t += dt;
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 3);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.5);
  if (G.msg) { G.msg.t += dt; if (G.msg.t > 3.2) G.msg = null; }
  const playing = G.mode === 'play';
  G.dist += SCROLL * dt * (G.mode === 'won' ? 2 : 1);
  // clouds drift past at their own heights
  for (const c of G.clouds) { c.y += SCROLL * c.sp * dt; if (c.y > H + 80) Object.assign(c, newCloud(-c.h - rnd(0, 200), false)); }
  for (const c of G.hiClouds) { c.y += SCROLL * c.sp * dt; if (c.y > H + 120) Object.assign(c, newCloud(-c.h - rnd(100, 500), true)); }
  if (playing) {
    while (G.wave < WAVES.length && G.t >= WAVES[G.wave][0]) spawnWave(WAVES[G.wave++]);
    updatePlayer(dt);
  } else if (G.mode === 'won') { G.endT += dt; P.y -= dt * 60 * G.endT; }
  else G.endT += dt;
  updateEnemies(dt, playing);
  updateBullets(dt, playing);
  updateItems(dt, playing);
  for (const f of G.fx) { f.t += dt; f.x += f.vx * dt; f.y += (f.vy + (f.ground ? SCROLL : 0)) * dt; f.vx *= 1 - (f.drag || 0) * dt; f.vy *= 1 - (f.drag || 0) * dt; }
  G.fx = G.fx.filter(f => f.t < f.life);
  if (playing && G.boss && !G.enemies.some(e => e.g === G.boss.g && e.path === 'boss')) { G.msg = { text: 'RAID BROKEN', sub: 'Well done, squadron', t: 0 }; endMission(true); }
}
function updatePlayer(dt) {
  const sp = 230;
  let mx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
  let my = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
  const ox = P.x;
  if (mx || my) { const l = Math.hypot(mx, my); P.x += mx / l * sp * dt; P.y += my / l * sp * dt; }
  if (ptr.dx || ptr.dy) { P.x += ptr.dx; P.y += ptr.dy; ptr.dx = ptr.dy = 0; } // finger drags the plane by as much as it moves
  P.x = clamp(P.x, 16, W - 16); P.y = clamp(P.y, 60, H - 30);
  P.vx = lerp(P.vx, (P.x - ox) / Math.max(dt, 1e-3), .2);
  P.bank = clamp(P.vx / 260, -1, 1);
  if (P.inv > 0) P.inv -= dt;
  if (P.rollT > 0) P.rollT = Math.max(0, P.rollT - dt);
  // guns: always firing
  P.fireT -= dt;
  if (P.fireT <= 0) {
    P.fireT = .11;
    const guns = [[[-7, 0]], [[-7, 0], [7, 0]], [[-12, 2], [-4, 0], [4, 0], [12, 2]], [[-14, 2], [-5, 0], [5, 0], [14, 2]]][P.gun - 1];
    for (const [gx, gy] of guns) G.pb.push({ x: P.x + gx, y: P.y - 18 + gy, vx: 0, vy: -620, d: 1 });
    if (P.gun >= 3) { G.pb.push({ x: P.x - 10, y: P.y - 14, vx: -110, vy: -600, d: 1 }); G.pb.push({ x: P.x + 10, y: P.y - 14, vx: 110, vy: -600, d: 1 }); }
    if (P.gun >= 4) { G.pb.push({ x: P.x - 14, y: P.y - 10, vx: -210, vy: -560, d: 1 }); G.pb.push({ x: P.x + 14, y: P.y - 10, vx: 210, vy: -560, d: 1 }); }
    G.shots += guns.length; Snd.gun();
  }
  if (P.hp <= 2 && Math.random() < dt * 14) G.fx.push({ k: 'smoke', x: P.x + rnd(-5, 5), y: P.y + 10, vx: rnd(-10, 10), vy: 70, t: 0, life: 1.1, r: rnd(4, 7), drag: .5, ground: false });
}
function roll() {
  if (G.mode !== 'play' || P.rollT > 0 || P.rolls <= 0) return;
  P.rolls--; P.rollT = .9; P.inv = Math.max(P.inv, .95); Snd.roll();
}
function hurtPlayer(n) {
  if (P.inv > 0 || P.rollT > 0 || G.mode !== 'play' || window.__god) return;
  P.hp -= n; P.inv = 1.3; G.shake = .5; G.flash = .6; Snd.hurt();
  for (let i = 0; i < 10; i++) G.fx.push({ k: 'spark', x: P.x, y: P.y, vx: rnd(-160, 160), vy: rnd(-160, 160), t: 0, life: .4, r: 2, drag: 3 });
  if (P.hp === 1) Snd.alarm();
  if (P.hp <= 0) { P.alive = false; explode(P.x, P.y, 1.4); endMission(false); }
}
function fireAt(e, speed, spread, n) {
  const a = Math.atan2(P.y - e.y, P.x - e.x);
  for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * spread; G.eb.push({ x: e.x + Math.cos(b) * e.size * .3, y: e.y + Math.sin(b) * e.size * .3, vx: Math.cos(b) * speed, vy: Math.sin(b) * speed, r: 4 }); }
  Snd.eshot();
}
function updateEnemies(dt, playing) {
  for (const e of G.enemies) {
    e.t += dt; if (e.flash > 0) e.flash -= dt * 6;
    const T = TYPES[e.type];
    if (e.path === 'dive') { e.vy = T.speed * .8; e.vx = Math.sin(e.t * 1.6 + e.ph) * 50; e.rot = Math.PI + Math.atan2(-e.vx, e.vy) * .4; }
    else if (e.path === 'sweep') { // in from the side in a long curve
      const k = Math.min(1, e.t / 2.4); e.vx = e.dir * T.speed * (1 - k * .55); e.vy = 30 + k * 120; e.rot = Math.atan2(e.vy, e.vx) - Math.PI / 2 + Math.PI;
    }
    else if (e.path === 'loop') { // come down, turn and climb away
      const ang = Math.min(Math.PI, Math.max(0, (e.t - 1.2) * 1.4));
      e.vy = Math.cos(ang) * T.speed; e.vx = Math.sin(ang) * T.speed * .7 * e.side; e.rot = Math.atan2(e.vy, e.vx) - Math.PI / 2 + Math.PI;
    }
    else if (e.path === 'stuka') { // drop onto you, then pull away
      if (e.t < 1.1) { e.vy = 70; e.vx = (P.x - e.x) * 1.2; }
      else if (e.t < 2.4) { e.vy = 300; e.vx *= .95; if (!e.shot && playing) { e.shot = 1; fireAt(e, 200, .18, 3); } }
      else { e.vy -= 420 * dt; e.vx += (e.x < W / 2 ? -1 : 1) * 200 * dt; }
      e.rot = Math.atan2(e.vy, e.vx) - Math.PI / 2 + Math.PI;
    }
    else if (e.path === 'bomber') { e.vy = T.speed; e.vx = Math.sin(e.t * .5 + e.ph) * 8; e.rot = Math.PI; }
    else if (e.path === 'escort') { e.vy = e.t < 2 ? 120 : 30; e.vx = Math.sin(e.t * 1.3 + e.ph * 2) * 90; e.rot = Math.PI + Math.atan2(-e.vx, Math.max(30, e.vy)) * .5; if (e.t > 9) e.vy = 160; }
    else if (e.path === 'boss') { // into position, then hold and weave
      const [hx, hy] = e.home, k = Math.min(1, e.t / 6);
      const tx = hx + Math.sin(G.t * .4) * 30, ty = hy + Math.sin(G.t * .7 + e.ph) * 8;
      e.vx = (tx - e.x) * (k < 1 ? .8 : 1.5); e.vy = (ty - e.y) * (k < 1 ? .8 : 1.5); e.rot = Math.PI;
    }
    e.x += e.vx * dt; e.y += e.vy * dt;
    // fire when on screen
    if (playing && e.y > 10 && e.y < H - 120) {
      e.fireT -= dt;
      if (e.fireT <= 0) {
        e.fireT = rnd(T.fire[0], T.fire[1]);
        if (e.type === 'bf109' && e.path !== 'stuka') fireAt(e, 190, 0, 1);
        else if (e.type === 'he111') {
          if (e.path === 'boss') { e.fireT *= .8; const sw = (G.t * 2 + e.ph) % 3; if (sw < 1) fireAt(e, 170, .22, 3); else if (sw < 2) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + G.t; G.eb.push({ x: e.x, y: e.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120 + 30, r: 4 }); } Snd.eshot(); } else fireAt(e, 210, .1, 2); }
          else fireAt(e, 165, .2, 3);
        }
      }
    }
    if (e.hp < e.max * .5 && Math.random() < dt * (e.size > 80 ? 20 : 10)) G.fx.push({ k: 'smoke', x: e.x + rnd(-e.size * .2, e.size * .2), y: e.y - e.size * .1, vx: rnd(-8, 8), vy: -20, t: 0, life: 1.2, r: rnd(4, 8) * e.size / 60, drag: .5, ground: true });
    // ramming
    if (playing && Math.hypot(e.x - P.x, e.y - P.y) < e.size * .32 + 10) { hurtPlayer(1); damage(e, 4); }
  }
  // gone off screen (the bosses never leave)
  G.enemies = G.enemies.filter(e => {
    if (e.hp <= 0) return false;
    const out = e.y > H + 120 || e.y < -400 || e.x < -260 || e.x > W + 260;
    if (out && e.t > 3) { const gr = G.groups[e.g]; if (gr) { gr.left--; gr.escaped = true; } return false; }
    return true;
  });
}
function damage(e, d) {
  e.hp -= d; e.flash = 1; G.hits++;
  if (e.hp > 0) { Snd.hit(); return; }
  G.kills++; G.score += TYPES[e.type].score * (e.path === 'boss' ? 3 : 1);
  explode(e.x, e.y, e.size / 50);
  const coins = TYPES[e.type].coins * (e.path === 'boss' ? 4 : 1);
  for (let i = 0; i < coins; i++) G.items.push({ k: 'coin', x: e.x + rnd(-12, 12), y: e.y + rnd(-12, 12), vx: rnd(-50, 50), vy: rnd(-60, 10), t: 0 });
  const gr = G.groups[e.g];
  if (gr) {
    gr.left--; gr.killed++;
    // a whole formation shot down: a reward
    if (gr.left === 0 && gr.killed === gr.n && !gr.escaped) { if (gr.red || e.g === 1) G.items.push({ k: 'pow', x: e.x, y: e.y, vx: 0, vy: 20, t: 0 }); else if (P.hp < P.max) G.items.push({ k: 'repair', x: e.x, y: e.y, vx: 0, vy: 20, t: 0 }); else for (let i = 0; i < 5; i++) G.items.push({ k: 'coin', x: e.x + rnd(-14, 14), y: e.y + rnd(-14, 14), vx: rnd(-60, 60), vy: rnd(-70, 0), t: 0 }); }
  }
  if (e.type === 'he111' && e.path !== 'boss' && RNG() < .3) G.items.push({ k: P.hp < P.max ? 'repair' : 'roll', x: e.x, y: e.y, vx: 0, vy: 20, t: 0 });
}
function explode(x, y, k) {
  G.shake = Math.max(G.shake, .25 + k * .25); Snd.boom(k > 1.5);
  for (let i = 0; i < 18 * k; i++) G.fx.push({ k: 'fire', x: x + rnd(-8, 8) * k, y: y + rnd(-8, 8) * k, vx: rnd(-90, 90) * k, vy: rnd(-90, 90) * k, t: 0, life: rnd(.35, .7), r: rnd(6, 12) * k, drag: 3 });
  for (let i = 0; i < 12 * k; i++) G.fx.push({ k: 'smoke', x: x + rnd(-10, 10) * k, y: y + rnd(-10, 10) * k, vx: rnd(-40, 40) * k, vy: rnd(-40, 40) * k, t: 0, life: rnd(.8, 1.6), r: rnd(8, 14) * k, drag: 1.5, ground: true });
  for (let i = 0; i < 8 * k; i++) G.fx.push({ k: 'debris', x, y, vx: rnd(-160, 160), vy: rnd(-160, 160), t: 0, life: rnd(.6, 1.1), r: rnd(2, 4), drag: 1, rot: rnd(0, TAU) });
  G.fx.push({ k: 'ring', x, y, vx: 0, vy: 0, t: 0, life: .4, r: 30 * k });
}
function updateBullets(dt, playing) {
  for (const b of G.pb) { b.x += b.vx * dt; b.y += b.vy * dt; }
  for (const b of G.pb) {
    if (b.dead) continue;
    for (const e of G.enemies) {
      const r = e.size * (e.type === 'he111' ? .4 : .38);
      if (Math.abs(b.x - e.x) < r && Math.abs(b.y - e.y) < r * (e.type === 'he111' ? .55 : .7)) {
        b.dead = true; damage(e, b.d);
        G.fx.push({ k: 'spark', x: b.x, y: b.y, vx: rnd(-60, 60), vy: rnd(-80, 10), t: 0, life: .18, r: 2, drag: 4 });
        break;
      }
    }
  }
  G.pb = G.pb.filter(b => !b.dead && b.y > -20 && b.x > -20 && b.x < W + 20);
  for (const b of G.eb) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (playing && Math.hypot(b.x - P.x, b.y - P.y) < b.r + 6) { b.dead = true; hurtPlayer(1); }
  }
  G.eb = G.eb.filter(b => !b.dead && b.y < H + 20 && b.y > -40 && b.x > -40 && b.x < W + 40);
}
function updateItems(dt, playing) {
  for (const it of G.items) {
    it.t += dt;
    const d = Math.hypot(P.x - it.x, P.y - it.y);
    if (playing && d < 70) { it.vx += (P.x - it.x) * 8 * dt; it.vy += (P.y - it.y) * 8 * dt; } // drawn to the plane
    else { it.vx *= 1 - 2 * dt; it.vy += ((it.k === 'coin' ? 60 : 45) - it.vy) * 2 * dt; }
    it.x += it.vx * dt; it.y += it.vy * dt;
    if (playing && d < 18) {
      it.dead = true;
      if (it.k === 'coin') { G.coinsRun++; G.score += 10; Snd.coin(); }
      else {
        Snd.pickup();
        if (it.k === 'pow') { if (P.gun < 4) P.gun++; else G.score += 1000; G.msg = { text: P.gun < 4 ? 'GUNS UP' : '+1000', sub: '', t: 1.6 }; }
        if (it.k === 'repair') { P.hp = Math.min(P.max, P.hp + 1); G.msg = { text: 'REPAIRED', sub: '', t: 1.6 }; }
        if (it.k === 'roll') { P.rolls = Math.min(5, P.rolls + 1); G.msg = { text: '+1 ROLL', sub: '', t: 1.6 }; }
      }
    }
  }
  G.items = G.items.filter(i => !i.dead && i.y < H + 30);
}

/* ---------- drawing ---------- */
function chunk(i) {
  const k = V.s * V.dpr, key = i;
  if (!V.chunks[key]) {
    const c = mkCanvas(GW * k, H * k);
    paintGround(c.getContext('2d'), GW * k, H * k, ROUTE[Math.min(i, ROUTE.length - 1)], 100 + i * 7, k);
    V.chunks[key] = c;
    for (const kk in V.chunks) if (+kk < i - 2) delete V.chunks[kk];
  }
  return V.chunks[key];
}
function planeImg(type, size) {
  const px = Math.round(size * V.s * V.dpr), k = type + px;
  return planeSprite(type, px);
}
function drawPlane(type, x, y, size, rot, bank, alpha, alt, flash) {
  const sp = planeImg(type, size), k = V.s * V.dpr, w = size * k;
  // shadow on the ground, further away the higher the plane
  cx.save(); cx.globalAlpha = .28 * (alpha == null ? 1 : alpha);
  cx.translate((x + 14 * alt) * k, (y + 22 * alt) * k); cx.rotate(rot); cx.scale((1 - Math.abs(bank) * .25) * .8, .8);
  cx.drawImage(sp.shadow, -w / 2, -w / 2, w, w); cx.restore();
  cx.save(); cx.globalAlpha = alpha == null ? 1 : alpha;
  cx.translate(x * k, y * k); cx.rotate(rot); cx.scale(1 - Math.abs(bank) * .25, 1);
  cx.drawImage(sp.img, -w / 2, -w / 2, w, w);
  if (flash > 0) { cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = Math.min(1, flash) * .55; cx.drawImage(sp.img, -w / 2, -w / 2, w, w); }
  // the propeller disc
  cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = .35;
  cx.fillStyle = '#ddd'; ell(cx, 0, -w * .45, w * (type === 'he111' ? .0 : .13), w * .02); cx.fill();
  if (type === 'he111') for (const s of [-1, 1]) { ell(cx, s * w * .17, -w * .2, w * .07, w * .012); cx.fill(); }
  cx.restore();
}
function cloud(c, sh) {
  const k = V.s * V.dpr, key = 'cl' + c.seed;
  if (!V[key] || V[key].k !== k) { const cvs = mkCanvas(300 * k, 160 * k); paintCloud(cvs.getContext('2d'), 300 * k, 160 * k, c.seed + 1); V[key] = { c: cvs, k }; }
  const img = V[key].c;
  if (sh) { cx.save(); cx.globalAlpha = .12; cx.filter = 'brightness(0)'; cx.drawImage(img, (c.x - c.w / 2 + 40) * k, (c.y - c.h / 2 + 60) * k, c.w * k, c.h * k); cx.restore(); }
  else cx.drawImage(img, (c.x - c.w / 2) * k, (c.y - c.h / 2) * k, c.w * k, c.h * k);
}
function render() {
  const k = V.s * V.dpr, d = V.dpr;
  cx.setTransform(1, 0, 0, 1, 0, 0);
  cx.fillStyle = '#0d1114'; cx.fillRect(0, 0, cv.width, cv.height);
  const sx = G.shake > 0 ? (Math.random() - .5) * G.shake * 10 : 0, sy = G.shake > 0 ? (Math.random() - .5) * G.shake * 10 : 0;
  cx.setTransform(1, 0, 0, 1, (V.ox + sx) * d, (V.oy + sy) * d);
  // ground: strips of 640 units, the newest at the top
  const off = (GW - W) / 2;
  const i0 = Math.floor(G.dist / H);
  for (let i = i0; i <= i0 + 1; i++) {
    const y = H - (i + 1) * H + G.dist;
    cx.drawImage(chunk(i), -off * k, y * k - 1);
  }
  // low clouds and their shadows, under the planes
  for (const c of G.clouds) cloud(c, true);
  cx.save(); cx.globalAlpha = .55; for (const c of G.clouds) cloud(c, false); cx.restore();
  // ground smoke from wrecks
  for (const f of G.fx) if (f.k === 'smoke' && f.ground) { const a = 1 - f.t / f.life; cx.fillStyle = 'rgba(60,60,60,' + a * .35 + ')'; ell(cx, f.x * k, f.y * k, f.r * (1 + f.t) * k, f.r * (1 + f.t) * k); cx.fill(); }
  // items
  for (const it of G.items) drawItem(it, k);
  // enemies, then the player
  for (const e of G.enemies) drawPlane(e.type, e.x, e.y, e.size, e.rot, 0, 1, e.type === 'he111' ? 1.2 : 1, e.flash);
  if (P.alive && G.mode !== 'title') {
    const rollK = P.rollT > 0 ? Math.cos((1 - P.rollT / .9) * TAU) : 1;
    const blink = P.inv > 0 && P.rollT <= 0 && Math.floor(G.t * 16) % 2;
    drawPlane('spitfire', P.x, P.y, 54 * (P.rollT > 0 ? 1.15 : 1), 0, P.rollT > 0 ? 1 - Math.abs(rollK) : P.bank, blink ? .45 : 1, P.rollT > 0 ? 2 : 1.4, 0);
  }
  // bullets
  cx.lineCap = 'round';
  for (const b of G.pb) { cx.strokeStyle = 'rgba(255,240,170,.95)'; cx.lineWidth = 2.2 * k; cx.beginPath(); cx.moveTo(b.x * k, b.y * k); cx.lineTo((b.x - b.vx * .018) * k, (b.y - b.vy * .018) * k); cx.stroke(); }
  for (const b of G.eb) {
    const g = cx.createRadialGradient(b.x * k, b.y * k, 0, b.x * k, b.y * k, b.r * 2 * k);
    g.addColorStop(0, '#fff4c4'); g.addColorStop(.35, '#ff8a2a'); g.addColorStop(1, 'rgba(255,80,20,0)');
    cx.fillStyle = g; ell(cx, b.x * k, b.y * k, b.r * 2 * k, b.r * 2 * k); cx.fill();
  }
  // effects
  for (const f of G.fx) {
    const a = 1 - f.t / f.life;
    if (f.k === 'fire') { const g = cx.createRadialGradient(f.x * k, f.y * k, 0, f.x * k, f.y * k, f.r * k); g.addColorStop(0, 'rgba(255,245,200,' + a + ')'); g.addColorStop(.4, 'rgba(255,150,40,' + a * .9 + ')'); g.addColorStop(1, 'rgba(200,40,10,0)'); cx.fillStyle = g; ell(cx, f.x * k, f.y * k, f.r * k, f.r * k); cx.fill(); }
    else if (f.k === 'smoke' && !f.ground) { cx.fillStyle = 'rgba(70,70,70,' + a * .5 + ')'; ell(cx, f.x * k, f.y * k, f.r * (1 + f.t) * k, f.r * (1 + f.t) * k); cx.fill(); }
    else if (f.k === 'spark') { cx.fillStyle = 'rgba(255,230,150,' + a + ')'; cx.fillRect((f.x - 1) * k, (f.y - 1) * k, f.r * k, f.r * k); }
    else if (f.k === 'debris') { cx.save(); cx.translate(f.x * k, f.y * k); cx.rotate(f.rot + f.t * 9); cx.fillStyle = 'rgba(40,44,36,' + a + ')'; cx.fillRect(-f.r * k, -f.r * .5 * k, f.r * 2 * k, f.r * k); cx.restore(); }
    else if (f.k === 'ring') { cx.strokeStyle = 'rgba(255,230,180,' + a * .6 + ')'; cx.lineWidth = 3 * k * a; ell(cx, f.x * k, f.y * k, f.r * (1 + f.t * 3) * k, f.r * (1 + f.t * 3) * k); cx.stroke(); }
  }
  // high clouds pass over everything
  cx.save(); cx.globalAlpha = .75; for (const c of G.hiClouds) cloud(c, false); cx.restore();
  // darken outside the play area on wide screens
  cx.setTransform(1, 0, 0, 1, 0, 0);
  if (V.ox > 1) { const g1 = cx.createLinearGradient(0, 0, V.ox * d, 0); g1.addColorStop(0, 'rgba(8,10,12,.92)'); g1.addColorStop(1, 'rgba(8,10,12,.55)'); cx.fillStyle = g1; cx.fillRect(0, 0, V.ox * d, cv.height); const g2 = cx.createLinearGradient(cv.width, 0, cv.width - V.ox * d, 0); g2.addColorStop(0, 'rgba(8,10,12,.92)'); g2.addColorStop(1, 'rgba(8,10,12,.55)'); cx.fillStyle = g2; cx.fillRect(cv.width - V.ox * d, 0, V.ox * d, cv.height); }
  if (G.flash > 0) { cx.fillStyle = 'rgba(255,60,40,' + G.flash * .25 + ')'; cx.fillRect(0, 0, cv.width, cv.height); }
  cx.setTransform(1, 0, 0, 1, V.ox * d, V.oy * d);
  if (G.mode === 'play' || G.mode === 'won' || G.mode === 'lost') hud(k);
}
function drawItem(it, k) {
  const x = it.x * k, y = it.y * k, bob = Math.sin(it.t * 6) * 2 * k;
  if (it.k === 'coin') {
    const w = Math.abs(Math.cos(it.t * 5)) * 6 * k + 1.5 * k;
    cx.fillStyle = '#7a5410'; ell(cx, x + 1 * k, y + 1 * k, w, 7 * k); cx.fill();
    cx.fillStyle = '#f5c542'; ell(cx, x, y, w, 7 * k); cx.fill();
    cx.fillStyle = '#fff1b0'; ell(cx, x - w * .3, y - 2 * k, w * .3, 2 * k); cx.fill();
    return;
  }
  const col = it.k === 'pow' ? '#d93a2b' : it.k === 'repair' ? '#2e9a52' : '#2f6fd6';
  const g = cx.createRadialGradient(x, y + bob, 0, x, y + bob, 22 * k); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = g; ell(cx, x, y + bob, 22 * k, 22 * k); cx.fill();
  cx.fillStyle = col; rr(cx, x - 12 * k, y - 12 * k + bob, 24 * k, 24 * k, 6 * k); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = 2 * k; cx.stroke();
  cx.fillStyle = '#fff'; cx.font = '700 ' + (14 * k) + 'px "Barlow Semi Condensed", sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText(it.k === 'pow' ? 'P' : it.k === 'repair' ? '+' : 'R', x, y + bob + 1 * k);
}
function hud(k) {
  cx.textBaseline = 'top'; cx.textAlign = 'left';
  // score and coins
  cx.fillStyle = 'rgba(0,0,0,.45)'; rr(cx, 8 * k, 8 * k, 130 * k, 40 * k, 8 * k); cx.fill();
  cx.fillStyle = '#fff'; cx.font = (18 * k) + 'px "Saira Stencil One", sans-serif'; cx.fillText(G.score.toLocaleString('en'), 16 * k, 12 * k);
  cx.fillStyle = '#f5c542'; cx.font = '700 ' + (13 * k) + 'px "Barlow Semi Condensed", sans-serif'; cx.fillText('● ' + G.coinsRun, 16 * k, 32 * k);
  // armour: one bar per hit you can take
  for (let i = 0; i < P.max; i++) { cx.fillStyle = i < P.hp ? (P.hp <= 1 ? '#ff4a3a' : P.hp <= 2 ? '#ffb02e' : '#7fd36a') : 'rgba(255,255,255,.18)'; rr(cx, (12 + i * 16) * k, (H - 22) * k, 12 * k, 10 * k, 3 * k); cx.fill(); }
  // rolls left
  for (let i = 0; i < P.rolls; i++) { cx.strokeStyle = '#9fd2ff'; cx.lineWidth = 2.4 * k; cx.beginPath(); cx.arc((12 + P.max * 16 + 14 + i * 18) * k, (H - 17) * k, 6 * k, .3, TAU - .3); cx.stroke(); }
  // distance to London along the right edge
  const total = WAVES[WAVES.length - 1][0] + 15, prog = clamp(G.t / total, 0, 1);
  cx.fillStyle = 'rgba(0,0,0,.4)'; rr(cx, (W - 10) * k, 92 * k, 4 * k, 200 * k, 2 * k); cx.fill();
  cx.fillStyle = '#ffd166'; rr(cx, (W - 10) * k, (92 + 200 * (1 - prog)) * k, 4 * k, 200 * prog * k, 2 * k); cx.fill();
  cx.fillStyle = 'rgba(255,255,255,.75)'; cx.font = '600 ' + (10 * k) + 'px "Barlow Semi Condensed", sans-serif'; cx.textAlign = 'right'; cx.fillText('LONDON', (W - 4) * k, 76 * k);
  // the boss's strength
  if (G.boss) {
    const left = G.enemies.filter(e => e.g === G.boss.g && e.path === 'boss').reduce((a, e) => a + Math.max(0, e.hp), 0);
    cx.fillStyle = 'rgba(0,0,0,.5)'; rr(cx, 60 * k, 56 * k, (W - 120) * k, 8 * k, 4 * k); cx.fill();
    cx.fillStyle = '#e0483a'; rr(cx, 60 * k, 56 * k, (W - 120) * left / G.boss.total * k, 8 * k, 4 * k); cx.fill();
  }
  // messages
  if (G.msg) {
    const a = Math.min(1, G.msg.t * 4, (3.2 - G.msg.t) * 2);
    cx.globalAlpha = Math.max(0, a); cx.textAlign = 'center';
    cx.fillStyle = 'rgba(0,0,0,.5)'; cx.font = (34 * k) + 'px "Saira Stencil One", sans-serif'; cx.fillText(G.msg.text, (W / 2 + 2) * k, (H * .36 + 2) * k);
    cx.fillStyle = '#fff3d6'; cx.fillText(G.msg.text, W / 2 * k, H * .36 * k);
    if (G.msg.sub) { cx.font = '600 ' + (14 * k) + 'px "Barlow Semi Condensed", sans-serif'; cx.fillStyle = '#ffd98a'; cx.fillText(G.msg.sub, W / 2 * k, (H * .36 + 42) * k); }
    cx.globalAlpha = 1;
  }
}

/* ---------- the loop ---------- */
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if (G.mode !== 'paused' && G.mode !== 'title' && G.mode !== 'brief') update(dt);
  else if (G.mode === 'title' || G.mode === 'brief') { G.t += dt; G.dist += SCROLL * dt; for (const c of G.clouds.concat(G.hiClouds)) { c.y += SCROLL * c.sp * dt; if (c.y > H + 120) Object.assign(c, newCloud(-c.h - 100, c.sp > 1)); } }
  render();
  requestAnimationFrame(frame);
}

/* ---------- input ---------- */
addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') roll();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyM') { Snd.init(); Snd.mute(!Save.d.mute); muteIcon(); }
  if ((e.code === 'Enter' || e.code === 'Space') && G.mode === 'brief') startMission();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (G.mode === 'play') togglePause(); });
cv.addEventListener('pointerdown', e => {
  Snd.init();
  if (G.mode !== 'play') return;
  const now = performance.now();
  if (now - ptr.lastTap < 280) roll(); // double tap: barrel roll
  ptr.lastTap = now; ptr.on = true; ptr.lx = e.clientX; ptr.ly = e.clientY; cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  if (!ptr.on) return;
  const m = IS_TOUCH ? 1.25 : 1; // a thumb moves less than it should
  ptr.dx += (e.clientX - ptr.lx) / V.s * m; ptr.dy += (e.clientY - ptr.ly) / V.s * m; ptr.lx = e.clientX; ptr.ly = e.clientY;
});
const ptrUp = () => { ptr.on = false; };
cv.addEventListener('pointerup', ptrUp); cv.addEventListener('pointercancel', ptrUp);
function togglePause() {
  if (G.mode === 'play') { G.mode = 'paused'; $('pauseO').hidden = false; Snd.engine(false); }
  else if (G.mode === 'paused') { G.mode = 'play'; $('pauseO').hidden = true; Snd.engine(true); lastT = performance.now(); }
}
function muteIcon() { $('btnMute').classList.toggle('off', Save.d.mute); }

/* ---------- screens ---------- */
function showTitle() {
  G.mode = 'title'; ['brief', 'result', 'pauseO', 'hud'].forEach(id => $(id).hidden = true); $('title').hidden = false;
  $('titleCoins').textContent = Save.d.coins ? '● ' + Save.d.coins.toLocaleString('en') + ' coins in the squadron fund' : '';
}
function showBrief() { G.mode = 'brief'; ['title', 'result', 'pauseO', 'hud'].forEach(id => $(id).hidden = true); $('brief').hidden = false; Snd.init(); }
$('btnPlay').addEventListener('click', showBrief);
$('btnGo').addEventListener('click', startMission);
$('btnAgain').addEventListener('click', showBrief);
$('btnMenu').addEventListener('click', showTitle);
$('btnPause').addEventListener('click', togglePause);
$('btnResume').addEventListener('click', togglePause);
$('btnQuit').addEventListener('click', () => { Snd.engine(false); showTitle(); });
$('btnMute').addEventListener('click', () => { Snd.init(); Snd.mute(!Save.d.mute); muteIcon(); });
$('btnRoll').addEventListener('pointerdown', e => { e.stopPropagation(); roll(); });
if (IS_TOUCH) document.body.classList.add('touch');
$('ctrlHint').textContent = IS_TOUCH ? 'Drag anywhere to fly · double tap or ⟳ to roll' : 'Arrows or WASD to fly · Space to roll · P pause · M sound';

layout(); muteIcon();
for (let i = 0; i < 6; i++) G.clouds.push(newCloud(rnd(-100, H), false));
for (let i = 0; i < 3; i++) G.hiClouds.push(newCloud(rnd(-300, H), true));
showTitle();
requestAnimationFrame(frame);
window.__sq = { G, P, update, render, startMission, showBrief, roll, Save, set god(v) { window.__god = v; } };

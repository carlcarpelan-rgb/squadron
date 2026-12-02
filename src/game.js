/* ===================== Squadron: the game =====================
   A vertical scrolling air combat game. The play area is 360 x 640 units, scaled to fit the screen.
   Mission 1: Battle of Britain. Intercept a raid over the Channel before it reaches London. */
const W = 360, H = 640, GW_MAX = 1120;         // play area, and the widest ground we paint (for wide screens)
const $ = id => document.getElementById(id);
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
const Save = {
  d: { coins: 0, best: 0, missions: 0, mute: false, up: {}, pilot: 'ashby', done: {}, bests: {} },
  load() {
    try { Object.assign(this.d, JSON.parse(localStorage.getItem('squadron.v1') || '{}')); } catch (e) { /* fresh */ }
    this.d.up = Object.assign({ armour: 0, engine: 0, rolls: 0, radio: 0, magnet: 0, cannons: 0, wing: 0, bigwing: 0 }, this.d.up);
    if (this.d.up.guns) { this.d.coins += [0, 180, 580][this.d.up.guns] || 0; delete this.d.up.guns; } // the old 'start at a higher gun step' upgrade is gone: its coins come back
    this.d.ammoOwned = this.d.ammoOwned || ['std']; this.d.ammo = this.d.ammo || 'std'; this.d.medals = this.d.medals || {};
    this.d.done = this.d.done || {}; this.d.bests = this.d.bests || {};
    if (this.d.done.m1) { this.d.done.bob4 = true; delete this.d.done.m1; } if (this.d.bests.m1) { this.d.bests.bob4 = this.d.bests.m1; delete this.d.bests.m1; } // the Big Raid used to be the only mission
  },
  put() { try { localStorage.setItem('squadron.v1', JSON.stringify(this.d)); } catch (e) { /* private mode */ } }
};
Save.load();

/* ---------- sound: everything synthesised ---------- */
const Snd = {
  ctx: null, master: null, sfx: null, mus: null, eng: null, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const C = this.ctx;
    this.master = C.createGain(); this.master.gain.value = Save.d.mute ? 0 : .8;
    // a gentle compressor keeps big explosions from clipping
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .2;
    this.master.connect(comp); comp.connect(C.destination);
    this.sfx = C.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master);
    this.mus = C.createGain(); this.mus.gain.value = .5; this.mus.connect(this.master);
    const n = C.sampleRate * 2, buf = C.createBuffer(1, n, C.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  },
  mute(m) { Save.d.mute = m; Save.put(); if (this.master) this.master.gain.value = m ? 0 : .8; },
  noise(dur, vol, f0, f1, type, q, at, out) {
    if (!this.ctx) return; const t = this.ctx.currentTime + (at || 0);
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); f.Q.value = q || 1;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(out || this.sfx); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
  },
  tone(f0, dur, type, vol, f1, at, out, attack) {
    if (!this.ctx) return; const t = this.ctx.currentTime + (at || 0);
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (attack || .006)); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g); g.connect(out || this.sfx); o.start(t); o.stop(t + dur + .05);
  },
  rate(k, ms) { const n = performance.now(); if (this.last[k] && n - this.last[k] < ms) return false; this.last[k] = n; return true; },
  // eight Brownings: a short rattle of cracks with a low thump under it
  gun() {
    if (!this.rate('gun', 60)) return;
    for (let i = 0; i < 3; i++) this.noise(.03, .07, 4200, 1400, 'bandpass', 1.2, i * .028 + Math.random() * .008);
    this.tone(160, .05, 'triangle', .07, 70);
  },
  rocket() { this.noise(.55, .14, 500, 3200, 'bandpass', 2.5); this.noise(.2, .1, 1800, 300, 'lowpass'); },
  eshot() { if (this.rate('es', 70)) { this.noise(.05, .045, 1600, 500, 'bandpass', 2); this.tone(300, .05, 'square', .018, 180); } },
  hit() { if (this.rate('hit', 35)) { this.noise(.04, .07, 3000, 900, 'highpass'); this.tone(900 + Math.random() * 300, .03, 'square', .02, 500); } },
  ping() { if (this.rate('ping', 70)) { this.tone(1900 + Math.random() * 500, .09, 'triangle', .05, 1500); this.noise(.03, .04, 6000, 3000, 'highpass'); } },
  boom(size) { // size: 1 fighter, 2 bomber, 3 the giant
    const v = Math.min(1, .45 + size * .2);
    this.tone(90, .35 + size * .25, 'sine', .45 * v, 28);
    this.noise(.6 + size * .45, .42 * v, 1500, 70);
    this.noise(.25, .25 * v, 5000, 800, 'highpass');
    for (let i = 0; i < 4 + size * 4; i++) this.noise(.04, .08 * v, 3000, 1200, 'bandpass', 2, .08 + Math.random() * (.3 + size * .3)); // crackle
  },
  splash() { this.noise(.9, .12, 2400, 300, 'lowpass', 1, .05); },
  hurt() { this.tone(190, .22, 'square', .1, 80); this.noise(.12, .22, 2600, 900, 'bandpass', 3); this.noise(.35, .22, 700, 90); },
  pickup() { [523, 659, 784, 1047].forEach((f, i) => { this.tone(f, .16, 'square', .035, f, i * .055); this.tone(f * 2, .16, 'triangle', .05, f * 2, i * .055); }); },
  coin() { if (this.rate('coin', 45)) { this.tone(1760, .07, 'square', .03, 1760); this.tone(2637, .12, 'square', .025, 2637, .05); } },
  roll() { this.noise(.7, .22, 350, 2600, 'bandpass', 3); this.tone(140, .6, 'sawtooth', .04, 260); },
  strike() { this.noise(2.2, .3, 200, 1800, 'bandpass', 1.5); this.tone(70, 2, 'sawtooth', .06, 140); for (let i = 0; i < 22; i++) this.noise(.03, .06, 4200, 1400, 'bandpass', 1.2, .3 + i * .045); },
  alarm() { for (let i = 0; i < 3; i++) this.tone(740, .1, 'square', .05, 740, i * .18); },
  radio() { this.noise(.12, .06, 2200, 2000, 'bandpass', 4); this.tone(1320, .07, 'sine', .05, 1320, .05); this.tone(1320, .07, 'sine', .05, 1320, .16); this.noise(.3, .03, 2500, 1800, 'bandpass', 6, .05); },
  siren() { // air raid siren over the city
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime;
    const o = C.createOscillator(), o2 = C.createOscillator(), g = C.createGain(); o.type = 'sawtooth'; o2.type = 'sine';
    const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    for (const osc of [o, o2]) { osc.frequency.setValueAtTime(220, t); osc.frequency.linearRampToValueAtTime(560, t + 2.2); osc.frequency.setValueAtTime(560, t + 3); osc.frequency.linearRampToValueAtTime(330, t + 5); osc.frequency.linearRampToValueAtTime(560, t + 6.5); osc.frequency.linearRampToValueAtTime(200, t + 9); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + 1); g.gain.setValueAtTime(.035, t + 7.5); g.gain.linearRampToValueAtTime(0, t + 9);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); o2.start(t); o.stop(t + 9.1); o2.stop(t + 9.1);
  },
  // the Merlin: two saws a fifth apart, a sub, rumble from noise and a putter from an LFO
  engine(on) {
    if (!this.ctx) return; const C = this.ctx;
    if (on && !this.eng) {
      const t = C.currentTime, g = C.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(.075, t + 1.2);
      const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 2;
      const o1 = C.createOscillator(), o2 = C.createOscillator(), o3 = C.createOscillator();
      o1.type = 'sawtooth'; o2.type = 'sawtooth'; o3.type = 'square';
      o1.frequency.value = 58; o2.frequency.value = 87.5; o3.frequency.value = 29;
      const sub = C.createGain(); sub.gain.value = .4; o3.connect(sub); sub.connect(f);
      const am = C.createGain(); am.gain.value = .75; const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.value = 13; lg.gain.value = .25; lfo.connect(lg); lg.connect(am.gain);
      const ns = C.createBufferSource(); ns.buffer = this.noiseBuf; ns.loop = true; const nf = C.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 260; nf.Q.value = .8; const ng = C.createGain(); ng.gain.value = .5;
      ns.connect(nf); nf.connect(ng); ng.connect(am);
      o1.connect(f); o2.connect(f); f.connect(am); am.connect(g); g.connect(this.sfx);
      [o1, o2, o3, lfo].forEach(o => o.start()); ns.start();
      this.eng = { g, f, o1, o2, o3, lfo, all: [o1, o2, o3, lfo, ns] };
    } else if (!on && this.eng) {
      const e = this.eng; this.eng = null; const t = C.currentTime;
      e.g.gain.cancelScheduledValues(t); e.g.gain.setValueAtTime(e.g.gain.value, t); e.g.gain.linearRampToValueAtTime(0, t + .5);
      e.all.forEach(o => o.stop(t + .6));
    }
  },
  throttle(k) { // k: -1 easing off .. 1 full boost
    if (!this.eng) return; const t = this.ctx.currentTime, m = 1 + k * .12;
    this.eng.o1.frequency.setTargetAtTime(58 * m, t, .25); this.eng.o2.frequency.setTargetAtTime(87.5 * m, t, .25); this.eng.o3.frequency.setTargetAtTime(29 * m, t, .25);
    this.eng.f.frequency.setTargetAtTime(420 + k * 160, t, .25); this.eng.lfo.frequency.setTargetAtTime(13 * m, t, .25);
  }
};

/* ---------- music: a march in D minor, played on synthesised drums, bass and brass ---------- */
const Music = {
  on: false, step: 0, next: 0, mode: 'march', timer: null,
  start(mode) { if (!Snd.ctx) return; this.mode = mode || 'march'; if (this.on) return; this.on = true; this.step = 0; this.next = Snd.ctx.currentTime + .1; this.timer = setInterval(() => this.tick(), 50); },
  stop() { this.on = false; clearInterval(this.timer); },
  set(mode) { if (this.mode !== mode) { this.mode = mode; this.step = 0; } },
  tick() {
    const C = Snd.ctx; if (!C || !this.on) return;
    const bpm = this.mode === 'boss' ? 138 : 116, s16 = 60 / bpm / 4;
    if (this.next < C.currentTime) this.next = C.currentTime + .05; // after a stall, do not try to catch up
    while (this.next < C.currentTime + .2) { this.play(this.step, this.next - C.currentTime, s16); this.next += s16; this.step++; }
  },
  snare(at, v) { Snd.noise(.12, .11 * v, 5200, 1800, 'bandpass', .7, at, Snd.mus); Snd.tone(210, .06, 'triangle', .05 * v, 160, at, Snd.mus); },
  kick(at, v) { Snd.tone(110, .3, 'sine', .3 * v, 40, at, Snd.mus); },
  bass(m, at, len) { const f = 440 * Math.pow(2, (m - 69) / 12); Snd.tone(f, len, 'triangle', .16, f, at, Snd.mus); Snd.tone(f, len * .8, 'sawtooth', .035, f, at, Snd.mus); },
  brass(m, at, len) {
    const C = Snd.ctx, t = C.currentTime + at, f = 440 * Math.pow(2, (m - 69) / 12);
    const o1 = C.createOscillator(), o2 = C.createOscillator(), fl = C.createBiquadFilter(), g = C.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = f; o2.frequency.value = f * 1.004;
    const vib = C.createOscillator(), vg = C.createGain(); vib.frequency.value = 5.5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .006, t + .25); vib.connect(vg); vg.connect(o1.frequency); vg.connect(o2.frequency);
    fl.type = 'lowpass'; fl.Q.value = 1.5; fl.frequency.setValueAtTime(500, t); fl.frequency.linearRampToValueAtTime(2600, t + .06); fl.frequency.exponentialRampToValueAtTime(1100, t + Math.min(len, .4));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + .03); g.gain.setValueAtTime(.05, t + len * .8); g.gain.linearRampToValueAtTime(0, t + len);
    o1.connect(fl); o2.connect(fl); fl.connect(g); g.connect(Snd.mus);
    [o1, o2, vib].forEach(o => { o.start(t); o.stop(t + len + .05); });
  },
  play(st, at, s16) {
    const bar = Math.floor(st / 16) % 8, b = st % 16;
    if (this.mode === 'boss') {
      // driving: snare on every sixteenth with accents, a bass that will not settle
      this.snare(at, b % 4 === 0 ? 1 : .35);
      if (b % 8 === 0) this.kick(at, 1.1);
      const line = [38, 38, 39, 38, 38, 38, 41, 40][bar];
      if (b % 2 === 0) this.bass(b % 4 === 2 ? line + 12 : line, at, s16 * 1.6);
      if (b === 0 && bar % 2 === 0) this.brass(bar % 4 === 0 ? 62 : 63, at, s16 * 14);
      return;
    }
    const SN = [1, 0, 0, .5, 1, 0, .5, 0, 1, 0, 0, .5, .8, .5, .6, .9];
    if (SN[b]) this.snare(at, SN[b]);
    if (b === 0 || b === 8) this.kick(at, 1);
    const ROOT = [38, 38, 34, 33, 38, 43, 33, 33][bar];
    if (b % 2 === 0) this.bass([ROOT, ROOT, ROOT + 7, ROOT][(b / 2) % 4], at, s16 * 1.8);
    // the tune comes in every other time round
    if (Math.floor(st / 128) % 2 === 1) {
      const MEL = [
        [[0, 74, 4], [4, 69, 2], [6, 74, 2], [8, 77, 4], [12, 76, 2], [14, 74, 2]],
        [[0, 76, 4], [4, 77, 2], [6, 76, 2], [8, 74, 8]],
        [[0, 70, 4], [4, 74, 2], [6, 77, 2], [8, 77, 4], [12, 76, 2], [14, 74, 2]],
        [[0, 73, 4], [4, 69, 4], [8, 76, 8]],
        [[0, 74, 4], [4, 69, 2], [6, 74, 2], [8, 77, 4], [12, 81, 4]],
        [[0, 79, 4], [4, 77, 2], [6, 76, 2], [8, 74, 4], [12, 70, 4]],
        [[0, 69, 4], [4, 73, 2], [6, 76, 2], [8, 79, 4], [12, 77, 2], [14, 76, 2]],
        [[0, 74, 12]]
      ][bar];
      for (const [s, m, l] of MEL) if (s === b) this.brass(m, at, s16 * l * .95);
    }
  }
};

/* ---------- the mission ---------- */
// which mission is flown, and the route it takes over the landscape (see missions.js)
let SCROLL = 40;             // units per second; each mission sets its own
let M = null;                // the mission being flown
let ROUTE = Object.assign({ key: 'menu', night: false }, MENU_ROUTE);
function setRoute(r, night) {
  const key = r.d0 + ':' + r.dir + ':' + !!night + ':' + (r.world || '');
  if (key === ROUTE.key) return;
  ROUTE = { d0: r.d0, dir: r.dir, night: !!night, world: r.world, key }; V.jobs = {}; V.fires = {};
}
function setMission(id) { M = MISSIONS[id]; M.id = id; setRoute(M.route, M.night); }
const routeD = y => ROUTE.d0 + ROUTE.dir * (G.dist + H - y);        // the ground under a point on screen
const routeY = D => H - ((D - ROUTE.d0) / ROUTE.dir - G.dist);       // where a point of ground is on screen
const finalAt = () => M ? M.final[0] : 120;
const ORBIT_W = .05, ORBIT_SIZE = 1300;                       // circling: radians a second, and the ground painted for it
const orbiting = () => M && M.orbit && G.mode !== 'title';
const orbitC = () => [W / 2, H * (M && M.orbit && M.orbit.cy || .56)]; // where on screen the circle turns: over Tirpitz it is high up, to leave room below
const orbitXD = () => M && M.orbit && M.orbit.X != null ? [M.orbit.X, M.orbit.D] : [TERR.AF_X, TERR.AF_D]; // the place we circle over
function screenToGround(x, y) { // the ground [X, D] under a point on screen
  if (!orbiting()) return [x, routeD(y)];
  const [ox, oy] = orbitC(), [cX, cD] = orbitXD(), c = Math.cos(-G.ang), s = Math.sin(-G.ang), dx = x - ox, dy = y - oy;
  return [cX + dx * c - dy * s, cD - (dx * s + dy * c)];
}
function groundToScreen(X, D) {
  if (!orbiting()) return [X, routeY(D)];
  const [ox, oy] = orbitC(), [cX, cD] = orbitXD(), c = Math.cos(G.ang), s = Math.sin(G.ang), qx = X - cX, qy = cD - D;
  return [ox + qx * c - qy * s, oy + qx * s + qy * c];
}
function spin(o, da, kx, ky) { // turn a thing that sits on the ground along with it
  const [ox, oy] = orbitC(), c = Math.cos(da), s = Math.sin(da), x = o[kx || 'x'] - ox, y = o[ky || 'y'] - oy;
  o[kx || 'x'] = ox + x * c - y * s; o[ky || 'y'] = oy + x * s + y * c;
}
function orbitJob() { // the square of ground we circle over, painted a little each frame until it is ready
  if (!V.orbit || V.orbitKey !== M.id) { const [cX, cD] = orbitXD(); V.orbit = TERR.area(cX, cD, ORBIT_SIZE, clamp(V.s * V.dpr * .32, .5, .75), ROUTE.world); V.orbitKey = M.id; }
  return V.orbit;
}
const TYPES = {
  bf109: { size: 46, hp: 3, speed: 150, score: 100, coins: 1, fire: [1.4, 2.2] },
  ju87: { size: 52, hp: 6, speed: 120, score: 200, coins: 2, fire: [1.2, 1.8] },
  bf110: { size: 68, hp: 14, speed: 110, score: 400, coins: 3, fire: [.9, 1.3] },
  he111: { size: 104, hp: 30, speed: 26, score: 600, coins: 5, fire: [1.1, 1.6] },
  do17: { size: 80, hp: 16, speed: 34, score: 450, coins: 4, fire: [1.2, 1.8] },
  ju88: { size: 86, hp: 22, speed: 40, score: 550, coins: 5, fire: [1, 1.5] },
  fw190: { size: 46, hp: 6, speed: 190, score: 180, coins: 2, fire: [1.1, 1.6] },
  ar196: { size: 52, hp: 5, speed: 110, score: 150, coins: 2, fire: [1.4, 2] },
  c202: { size: 46, hp: 5, speed: 185, score: 170, coins: 2, fire: [1.1, 1.7] },
  sm79: { size: 96, hp: 22, speed: 34, score: 500, coins: 4, fire: [1.1, 1.6] },
  ju52: { size: 92, hp: 14, speed: 30, score: 300, coins: 3, fire: [1.6, 2.4] },
  me323: { size: 170, hp: 45, speed: 22, score: 1200, coins: 8, fire: [1.2, 1.8] },
  me262: { size: 54, hp: 12, speed: 330, score: 600, coins: 4, fire: [.8, 1.2] },
  v1: { size: 34, hp: 3, speed: 260, score: 250, coins: 1, fire: [99, 99] }
};
const GUN_MAX = 6;

const G = { storm: null, gnd: [], flak: [], torps: [], tgt: null, sk: 1, hold: null, ang: 0, diff: 1, spd: 1, mini: null, ships: [], bombs: [], decals: [], lights: [], flares: [], final: null, field: null, friends: [], strike: null, balloons: [], balloonT: 0, mode: 'title', t: 0, dist: 0, shake: 0, flash: 0, enemies: [], pb: [], eb: [], fx: [], items: [], clouds: [], hiClouds: [], wave: 0, groups: {}, score: 0, coinsRun: 0, kills: 0, shots: 0, hits: 0, boss: null, msg: null, endT: 0 };
const P = { wing: [], strikes: 1, x: W / 2, y: H - 110, vx: 0, vy: 0, hp: 4, max: 4, gun: 1, rolls: 3, rollT: 0, inv: 0, fireT: 0, rocketT: 0, alive: true, bank: 0 };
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
  V.gw = clamp(Math.ceil(V.cw / V.s) + 6, W + 20, GW_MAX); // paint only as wide as can be seen
  V.jobs = {}; V.fires = {}; V.vig = null;
}
window.addEventListener('resize', layout);

/* ---------- the plane as the hangar has left it ---------- */
function loadout() {
  const u = Save.d.up;
  const pil = curPilot(), id = pil.id; // the pilot brings his own aircraft
  return { max: 4 + u.armour + (id === 'hollis' ? 1 : id === 'zawada' ? -1 : 0), speed: 230 * (1 + .07 * u.engine) * (id === 'hollis' ? .92 : id === 'zawada' ? 1.08 : 1), gun: 1, rolls: 3 + u.rolls + (id === 'lunde' ? 1 : 0), strikes: 1 + u.radio, magnet: 80 * (1 + .25 * u.magnet),
    cannons: Math.min(2, u.cannons + (id === 'lunde' || id === 'hollis' ? 1 : 0)), wing: u.wing, bigwing: u.bigwing > 0, ammo: Save.d.ammo || 'std', plane: pil.sprite || 'spitfire', rate: id === 'zawada' ? .13 : .16 };
}

/* ---------- starting and ending ---------- */
let groupId = 0;
function startMission() {
  groupId = 0;
  RNG = mulberry32(1940);
  Object.assign(G, { saidWin: false, ships: [], bombs: [], decals: [], lights: [], flares: [], ang: 0, final: null, mini: null, finalSpawned: false, winning: 0, failWhy: null, field: M.obj === 'airfield' ? { hp: 100, flash: 0 } : null, convoyT: M.obj === 'convoy' ? 6 : 0, friends: [], strike: null, balloons: [], balloonT: 0, mode: 'play', seen: 0, t: 0, dist: 0, shake: 0, flash: 0, enemies: [], pb: [], eb: [], fx: [], items: [], wave: 0, groups: {}, score: 0, coinsRun: 0, kills: 0, shots: 0, hits: 0, boss: null, endT: 0, msg: { text: M.start.text, sub: M.start.sub, t: 0 } });
  const lo = loadout();
  Object.assign(P, { rate: lo.rate, plane: lo.plane, cannons: lo.cannons, cannonT: 0, ammo: lo.ammo, bigwing: lo.bigwing, baseWing: lo.wing, wing: [], strikes: lo.strikes, lives: 3, speed: lo.speed, magnet: lo.magnet, x: W / 2, y: H - 110, vx: 0, vy: 0, hp: lo.max, max: lo.max, gun: lo.gun, rolls: lo.rolls, rollT: 0, inv: 1.5, fireT: 0, rocketT: 0, alive: true, bank: 0, enter: 0 });
  G.clouds = []; G.hiClouds = [];
  for (let i = 0; i < 6; i++) G.clouds.push(newCloud(rnd(-100, H), false));
  for (let i = 0; i < 3; i++) G.hiClouds.push(newCloud(rnd(-300, H), true));
  const idx = Math.max(0, MISSION_ORDER.indexOf(M.id));
  if (M.orbit) { const j = orbitJob(); while (!TERR.step(j, 200)); }
  G.diff = 1 + idx * .12; G.spd = Math.min(1.35, 1 + idx * .05); // the later the mission, the more and the faster they fire
  G.hard = M.camp !== 'bob'; if (G.hard) { G.diff *= 1.35; G.spd = Math.min(1.45, G.spd * 1.08); } // after the Battle of Britain: tougher planes, better shots, bigger formations, fewer repairs
  Object.assign(G, { nextBoss: null, storm: null, saidV1: false, gnd: [], flak: [], torps: [], tgt: null, sk: 1, hold: null, ev: 0, extra: [] });
  if (M.ground) gSpawnList(M.ground);
  if (M.setup) SETUPS[M.setup]();
  for (const o of G.gnd) gScreen(o);
  if (M.obj === 'airstrike') { // aircraft to bring down: count those that will come
    const total = M.waves.concat([M.final]).filter(w => w[4] && w[4].tgt).reduce((a, w) => a + w[3], 0);
    G.tgt = { need: M.need, done: 0, lost: 0, total, what: M.what || 'SHOT DOWN', air: true };
  }
  if (M.obj === 'strike') G.tgt = { need: M.need, done: 0, lost: 0, total: G.gnd.filter(o => o.tgt).length, what: M.what || 'TARGETS' };
  for (let i = 0; i < lo.wing; i++) addWingman(i ? -1 : 1);
  UI.hideAll(); $('hud').hidden = false;
  Snd.init(); Snd.engine(true); Snd.radio(); 
}
function failMission(why) { if (G.mode !== 'play') return; G.failWhy = why; G.msg = { text: why.toUpperCase(), sub: '', t: 0 }; endMission(false); }
function newCloud(y, hi) { return { x: rnd(-60, W + 60), y, w: rnd(140, 260) * (hi ? 1.3 : 1), h: rnd(80, 130) * (hi ? 1.3 : 1), seed: (RNG() * 9) | 0, sp: hi ? rnd(1.6, 2.2) : rnd(.55, .8) }; }
function endMission(won) {
  if (G.mode !== 'play') return;
  G.mode = won ? 'won' : 'lost'; G.endT = 0;
  Snd.engine(false); Music.stop();
  const saved = G.ships.length ? G.ships.filter(s => !s.sunk).length * 40 : 0, field = G.field ? Math.round(G.field.hp) : 0;
  const bonus = won ? 50 + P.lives * 25 + P.hp * 10 + saved + field : 0, earned = won ? G.coinsRun + bonus : 0;
  const R = { won, why: G.failWhy, mission: M.id, bonus, earned, collected: G.coinsRun, score: G.score, kills: G.kills, seen: G.seen, best: false };
  Save.d.coins += earned;
  if (won) { Save.d.done[M.id] = true; Save.d.missions++; }
  // medals: completed, every aircraft home, 90% of the raid; each pays once
  const got = [won, won && P.lives === 3, won && G.seen > 0 && G.kills / G.seen >= .9], had = Save.d.medals[M.id] || [false, false, false];
  R.medals = got.map((g, j) => g || had[j]); R.newMedals = got.map((g, j) => g && !had[j]);
  const medalCoins = R.newMedals.reduce((a, n, j) => a + (n ? [150, 200, 250][j] : 0), 0);
  Save.d.medals[M.id] = R.medals; Save.d.coins += medalCoins; R.earned += medalCoins;
  if (G.score > (Save.d.bests[M.id] || 0)) { Save.d.bests[M.id] = G.score; R.best = true; }
  Save.d.best = Math.max(Save.d.best, G.score); Save.put();
  G.endWait = won ? 2.6 : 1.8; G.result = R; // shown when the end has played out, in game time
}

/* ---------- spawning ---------- */
const TURRETS = { he111: [[0, .05]], ju88: [[0, -.13]], leader: [[0, -.3], [0, .05], [0, .3]] };
function enemy(type, x, y, path, extra) {
  const T = TYPES[type];
  extra = extra || {};
  const tp = TURRETS[extra.leader ? 'leader' : type];
  if (tp && !extra.noTurret) extra.turrets = tp.map(([lx, ly]) => ({ lx, ly, hp: extra.leader ? 10 : 7, aim: Math.PI / 2, fireT: rnd(1, 2), burst: 0, bT: 0, flash: 0 }));
  const e = Object.assign({ type, x, y, vx: 0, vy: 0, hp: T.hp, max: T.hp, t: 0, path, fireT: rnd(T.fire[0], T.fire[1]) * .6, size: T.size, flash: 0, rot: Math.PI, wait: 0 }, extra || {});
  if (extra.noSeen) G.seen--;
  if (G.hard && !extra.hp) e.hp = e.max = Math.ceil(T.hp * (T.size < 60 ? 1.7 : 1.4)); // fighters take a lot more now
  G.enemies.push(e); G.seen = (G.seen || 0) + 1; return e;
}
function spawnWave(w) {
  const [, kind, type, n0, o] = w, g = ++groupId, n = G.hard && ['v', 'rise', 'pass', 'sweep', 'rush', 'loop', 'hunt', 'cross', 'torp'].includes(kind) ? n0 + 1 : n0;
  G.groups[g] = { left: n, n, red: !!o.red, killed: 0, bombers: ['bombers', 'block', 'stream'].includes(kind) };
  if (kind === 'v') for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; enemy(type, W * o.x + k * 30, -40 - Math.abs(k) * 26, 'dive', { g, ph: i }); }
  if (kind === 'rush') for (let i = 0; i < n; i++) enemy(type, W * o.x + (i - 1) * 4, -40 - i * 44, 'rush', { g, ph: i });
  if (kind === 'sweep') for (let i = 0; i < n; i++) enemy(type, o.from < 0 ? -30 - i * 34 : W + 30 + i * 34, 60 + i * 12, 'sweep', { g, dir: -o.from, ph: i });
  if (kind === 'loop') for (let i = 0; i < n; i++) enemy(type, W * (.2 + .6 * (i % 2)), -40 - i * 40, 'loop', { g, ph: i, side: i % 2 ? 1 : -1 });
  if (kind === 'stukas') for (let i = 0; i < n; i++) enemy(type, W * (.2 + .6 * i / Math.max(1, n - 1)), -60 - i * 60, 'stuka', { g, ph: i });
  if (kind === 'pass') for (let i = 0; i < n; i++) enemy(type, W * (o.side > 0 ? .25 : .75) + o.side * i * 26, -40 - i * 50, 'pass', { g, ph: i, side: o.side, hd: Math.PI / 2 });
  if (kind === 'rise') for (let i = 0; i < n; i++) enemy(type, W * (.2 + .6 * i / Math.max(1, n - 1)), H + 50, 'rise', { g, ph: i, wait: 1.1 + i * .25, hd: -Math.PI / 2, side: i < n / 2 ? 1 : -1 });
  if (kind === 'cross') for (let i = 0; i < n; i++) enemy(type, o.from > 0 ? W + 40 + i * 46 : -40 - i * 46, o.y + i * 6, 'cross', { g, dir: -o.from, ph: i });
  if (kind === 'heavy') for (let i = 0; i < n; i++) enemy(type, W * (.25 + .5 * i / Math.max(1, n - 1)), -60 - i * 30, 'heavy', { g, ph: i, hy: 120 + (i % 2) * 70 });
  if (kind === 'bombers') {
    for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; enemy(type, W / 2 + k * 92, -70 - Math.abs(k) * 50, 'bomber', { g, ph: i }); }
    if (o.escort) for (let i = 0; i < o.escort; i++) { G.groups[g].left++; G.groups[g].n++; enemy('bf109', W * (.15 + .7 * (i % 2)), -160 - i * 40, 'escort', { g, ph: i }); }
  }
  if (kind === 'four') [[0, 0, -1], [-24, -20, -1], [30, -14, 1], [54, -34, 1]].slice(0, n).forEach(([dx, dy, side], i) => enemy(type, W * o.x + dx - 14, -50 + dy, 'four', { g, ph: i, side, hd: Math.PI / 2 }));
  if (kind === 'circle' || kind === 'lufbery') {
    const stay = kind === 'lufbery'; G.groups[g].c = { x: W / 2, y: -150, a: 0, stay, t: -1, born: G.t };
    for (let i = 0; i < n; i++) enemy(type, W / 2, -150, 'circle', Object.assign({ g, ph: i, n, keep: stay }, stay ? { hp: 22, max: 22 } : {}));
  }
  if (kind === 'block') {
    for (let i = 0; i < n; i++) { const r = Math.floor(i / 3), c = i % 3, cnt = Math.min(3, n - r * 3), k = c - (cnt - 1) / 2; enemy(type, W / 2 + k * 54, -80 - r * 52 - Math.abs(k) * 14, 'bomber', { g, ph: i, bomb: !!o.bomb }); }
    if (o.escort) for (let i = 0; i < o.escort; i++) { G.groups[g].left++; G.groups[g].n++; enemy('bf109', W * (.15 + .7 * (i % 2)), -170 - i * 40, 'escort', { g, ph: i }); }
  }
  if (kind === 'stream') for (let i = 0; i < n; i++) enemy(type, W * .8 - i * 24, -80 - i * 78, 'bomber', { g, ph: i, drift: -20, bomb: !!o.bomb });
  if (kind === 'lowrun') for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; enemy(type, W * o.x + k * 42, -60 - Math.abs(k) * 20, 'lowrun', { g, ph: i, alt: .35, bomb: true }); }
  if (kind === 'divebomb' || kind === 'stukafinal') {
    const fin = kind === 'stukafinal';
    for (let i = 0; i < n; i++) enemy(type, W * (.12 + .76 * ((i * .37 + .1) % 1)), -60 - i * 30, 'divebomb', { g, ph: i, st: 'approach', keep: fin, loopy: fin, delay: i * (fin ? .8 : .45) });
  }
  if (kind === 'holdgroup') [[0, 0], [-110, -34], [110, -34], [0, -78]].slice(0, n).forEach(([dx, dy], i) => enemy(type, W / 2 + dx, -130 + dy, 'boss', { g, ph: i, home: [W / 2 + dx, 160 + dy], hp: 60, max: 60, keep: true, flares: !!o.flares, flT: 1 + i }));
  if (kind === 'leader') {
    const e = enemy('he111', W / 2, -120, 'leader', { g, leader: true, size: 136, hp: 80, max: 80, ph: 0 });
    G.mini = { e, total: 80 + 30 }; G.msg = { text: 'FORMATION LEADER', sub: '', t: 0 }; Snd.radio();
    for (let i = 0; i < 2; i++) { G.groups[g].left++; G.groups[g].n++; enemy('bf109', W * (.2 + .6 * i), -200 - i * 30, 'escort', { g, ph: i }); }
  }
  if (kind === 'condor' || kind === 'gigant' || kind === 'mistel') spawnBoss(kind);
  // torpedo bombers, low over the water, each with a ship picked out
  if (kind === 'torp') for (let i = 0; i < n; i++) enemy(type, o.from > 0 ? W + 70 + i * 50 : -70 - i * 50, (o.y || 200) + (i - (n - 1) / 2) * 64, 'torpedo', { g, ph: i, dir: -o.from, alt: .35, noTurret: true, hp: 8, max: 8 });
  if (kind === 'comb') for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1; enemy(type, side > 0 ? W + 70 + (i >> 1) * 14 : -70 - (i >> 1) * 14, 70 + (i >> 1) * 58, 'torpedo', { g, ph: i, dir: -side, alt: .35, noTurret: true, hp: 8, max: 8 }); } // line abreast from both sides at once: the Golden Comb
  // fighters that stay and fight: in from above, then round and round after you
  if (kind === 'hunt' || kind === 'aces') for (let i = 0; i < n; i++) enemy(type, W * (.2 + .6 * (i % 2)) + rnd(-20, 20), -50 - i * 40, 'hunt', Object.assign({ g, ph: i, side: i % 2 ? 1 : -1, hd: Math.PI / 2, stay: o.stay || 14 }, kind === 'aces' ? { keep: true, hp: 14, max: 14, stay: 999 } : {}));
  if (kind === 'floats') for (let i = 0; i < n; i++) enemy(type, o.from > 0 ? W + 40 + i * 60 : -40 - i * 60, o.y + (i % 2) * 40, 'cross', { g, dir: -o.from, ph: i });
  if (o.rockets) for (const e of G.enemies) if (e.g === g) e.rockets = true;
  if (o.tgt) for (const e of G.enemies) if (e.g === g && e.type === type) e.tgt = true;
  if (o.v1) for (const e of G.enemies) if (e.g === g) e.v1 = true;
  if (kind === 'v1s') for (let i = 0; i < n; i++) enemy('v1', rnd(40, W - 40), -40 - i * 70, 'v1', { g, hd: Math.PI / 2 + rnd(-.12, .12), sp: 250, tgt: !!o.tgt, alt: .6 });
  if (kind === 'jets') for (let i = 0; i < n; i++) enemy('me262', W * (.3 + .4 * (i % 2)) + rnd(-20, 20), -60 - i * 120, 'jet', { g, ph: i });
}
// the closing fight: one group that holds its ground, with its strength shown at the top
function spawnFinal(f) {
  const [t, kind, type, n, o, label, sub] = f;
  if (kind === 'ground') { // already on the map: it is whatever is marked final
    const fin = G.gnd.filter(x => x.final && gLive(x) && !GK[x.kind].shield);
    G.final = { gnd: true, label, total: fin.reduce((a, x) => a + x.max, 0) }; G.msg = { text: label, sub, t: 0 }; Snd.radio(); return;
  }
  spawnWave([t, kind, type, n, o]);
  const g = groupId;
  G.final = kind === 'condor' || kind === 'gigant' || kind === 'mistel' ? { condor: true } : { g, label, total: G.enemies.filter(e => e.g === g).reduce((a, e) => a + e.max, 0) };
  G.msg = { text: label, sub, t: 0 }; Snd.radio();
}

/* ---------- the giants: a big aircraft taken apart, guns first, then what keeps it flying, then the plane ---------- */
// part positions are in the sprite's own frame (nose up, fractions of its size); the plane flies nose down
const BOSSES = {
  condor: { sprite: 'fw200', S: 300, name: 'THE CONDOR', sub: 'Four engines. Leading the raid.', down: ['RAID BROKEN', 'The bombers are turning for home'], escort: 'bf109', core: [22, 70], bay: true,
    engines: [-.27, -.13, .13, .27],
    parts: [['turret', 0, -.36, 26, 15, 1, { gun: 'nose' }], ['turret', 0, -.1, 30, 15, 1, { gun: 'ring' }], ['turret', -.4, 0, 22, 13, 1, { gun: 'twin' }], ['turret', .4, 0, 22, 13, 1, { gun: 'twin' }],
      ['bomb', -.2, .04, 20, 12, 2, { eng: [0, 1] }], ['bomb', .2, .04, 20, 12, 2, { eng: [2, 3] }], ['bomb', -.07, .14, 20, 12, 2, { eng: [1] }], ['bomb', .07, .14, 20, 12, 2, { eng: [2] }], ['core', 0, .06, 160, 40, 3, {}]],
    hull: (dx, dy) => (Math.abs(dx) < .48 && dy > -.09 && dy < .08) || (Math.abs(dx) < .05 && dy > -.44 && dy < .46) || (Math.abs(dx) < .16 && dy > .36 && dy < .44) },
  gigant: { sprite: 'me323', S: 330, name: 'THE GIGANT', sub: 'Six engines, and a company of men inside', down: ['THE GIGANT IS DOWN', 'The last transports are burning on the water'], escort: 'c202', core: [26, 80],
    engines: [-.36, -.24, -.12, .12, .24, .36],
    parts: [['turret', 0, -.38, 26, 15, 1, { gun: 'nose' }], ['turret', -.2, -.06, 24, 13, 1, { gun: 'twin' }], ['turret', .2, -.06, 24, 13, 1, { gun: 'twin' }], ['turret', 0, .1, 30, 15, 1, { gun: 'ring' }],
      ...[-.36, -.24, -.12, .12, .24, .36].map((x, i) => ['eng', x, -.14, 18, 11, 2, { eng: [i] }]), ['core', 0, .02, 190, 40, 3, {}]],
    hull: (dx, dy) => (Math.abs(dx) < .49 && dy > -.16 && dy < .02) || (Math.abs(dx) < .07 && dy > -.44 && dy < .44) || (Math.abs(dx) < .17 && dy > .34 && dy < .44) },
  mistel: { sprite: 'mistel', S: 210, name: 'THE MISTEL', sub: 'A flying bomb the size of a bomber', down: ['THE MISTEL IS DOWN', 'It blew up short of the fleet'], escort: 'fw190', core: [20, 50], dive: true, engY: -.24,
    engines: [-.17, .17],
    parts: [['turret', 0, -.06, 46, 14, 1, { gun: 'twin' }], ['eng', -.17, -.24, 26, 11, 1, { eng: [0] }], ['eng', .17, -.24, 26, 11, 1, { eng: [1] }], ['core', 0, -.04, 50, 34, 2, {}]], hy: 80,
    hull: (dx, dy) => (Math.abs(dx) < .48 && dy > -.1 && dy < .06) || (Math.abs(dx) < .06 && dy > -.42 && dy < .42) }
};
function spawnBoss(id) {
  const def = BOSSES[id || 'condor'], S = def.S;
  const B = G.boss = { def, x: W / 2, y: -200, S, t: 0, phase: 1, fireT: 2, dying: 0, parts: [], escT: 8 };
  for (const [k, lx, ly, hp, r, phase, extra] of def.parts) B.parts.push(Object.assign({ k, lx, ly, hp: hp * (G.hard ? 1.3 : 1), max: hp * (G.hard ? 1.3 : 1), r, phase, flash: 0, fireT: rnd(1, 2), aim: Math.PI / 2, dead: false }, extra));
  B.engines = def.engines.map(x => ({ x, fire: 0 })); G.seen = (G.seen || 0) + 1;
  B.total = B.parts.reduce((a, p) => a + p.max, 0);
  G.msg = { text: def.name, sub: def.sub, t: 0 };
  Snd.siren(); Snd.radio();
}
// world position of a point on the boss
const bossPt = (B, lx, ly) => [B.x - lx * B.S, B.y - ly * B.S];
function bossHull(B, x, y) { return B.def.hull((x - B.x) / B.S, (B.y - y) / B.S); } // is (x, y) over the plane at all?
function updateBoss(dt, playing) {
  if (!G.boss && G.nextBoss && playing && (G.nextBoss.t -= dt) <= 0) { spawnBoss(G.nextBoss.id); G.nextBoss = null; }
  const B = G.boss; if (!B) return;
  B.t += dt;
  if (B.dying) { // going down: spinning slowly, smaller, burning
    B.dying += dt; B.y += 30 * dt; B.rotD = (B.rotD || 0) + dt * .35;
    if (!B.gone && Math.random() < dt * 14) { const p = B.parts[(Math.random() * B.parts.length) | 0]; const [px, py] = bossPt(B, p.lx + rnd(-.1, .1), p.ly + rnd(-.1, .1)); explode(px, py, .6, true); }
    if (!B.gone && Math.random() < dt * 5) Snd.boom(1);
    if (B.gone && B.endT > 0 && (B.endT -= dt) <= 0) endMission(true);
    if (B.dying > 3.2 && !B.gone) { B.gone = true; explode(B.x, B.y, 3.2, true); Snd.boom(3); G.flash = .8; G.msg = { text: B.def.down[0], sub: B.def.down[1], t: 0 }; for (let i = 0; i < 40; i++) G.items.push({ k: 'coin', x: B.x + rnd(-80, 80), y: B.y + rnd(-60, 60), vx: rnd(-80, 80), vy: rnd(-90, 20), t: 0 }); B.endT = 1.8; }
    return;
  }
  if (B.def.dive && B.phase === 2 && playing) { // released: the bomb dives on the nearest ship
    const live = G.ships.filter(s => !s.sunk), s = live.sort((a, b) => Math.hypot(a.x - B.x, a.y - B.y) - Math.hypot(b.x - B.x, b.y - B.y))[0];
    if (!B.diving) { B.diving = 1; B.dsp = 30; G.msg = { text: 'SHE IS DIVING', sub: 'The bomb is away. Stop it before it hits', t: 0 }; Snd.siren(); }
    if (s) {
      B.dsp = Math.min(100, B.dsp + 14 * dt); const dx = s.x - B.x, dy = s.y - B.y, d = Math.hypot(dx, dy) || 1;
      B.x += dx / d * B.dsp * dt; B.y += dy / d * B.dsp * dt; B.rotD = Math.atan2(dy, dx) - Math.PI / 2; B.S = Math.max(150, B.S - 12 * dt);
      if (d < 26) { // it hits: the ship goes, and another is on its way
        s.hp = 0; s.sunk = true; explode(s.x, s.y, 3); Snd.boom(3); G.flash = .8; G.boss = null;
        if (G.ships.some(x => !x.sunk)) { G.msg = { text: 'A SHIP IS HIT', sub: 'Another Mistel is coming', t: 0 }; G.nextBoss = { id: 'mistel', t: 3 }; }
        return;
      }
    }
    for (const e of B.engines) if (Math.random() < dt * 10) { const [ex, ey] = bossPt(B, e.x, -.24); G.fx.push({ k: 'smoke', x: ex, y: ey, vx: 0, vy: -20, t: 0, life: 1, r: 6, drag: .4, ground: true }); }
    return;
  }
  const k = Math.min(1, B.t / 7);
  const sway = B.phase === 3 ? 60 : 40, sp = B.phase === 3 ? .55 : .35;
  const tx = W / 2 + Math.sin(B.t * sp) * sway, ty = (B.def.hy || 168) + Math.sin(B.t * .6) * 14;
  B.x += (tx - B.x) * Math.min(1, dt * (k < 1 ? .6 : 1.4)); B.y += (ty - B.y) * Math.min(1, dt * (k < 1 ? .5 : 1.4));
  for (const e of B.engines) if (e.fire > 0 && Math.random() < dt * 18) { const [ex, ey] = bossPt(B, e.x, B.def.engY || -.06); G.fx.push({ k: 'smoke', x: ex + rnd(-4, 4), y: ey, vx: rnd(-10, 10), vy: -40, t: 0, life: 1.3, r: rnd(6, 10), drag: .4, ground: true }); G.fx.push({ k: 'fire', x: ex + rnd(-4, 4), y: ey + rnd(-4, 4), vx: 0, vy: -30, t: 0, life: .35, r: rnd(5, 9), drag: 1 }); }
  // the phase moves on when everything in it is gone
  const alive = B.parts.filter(p => !p.dead && p.phase === B.phase);
  if (!alive.length && B.phase < 3) {
    B.phase++; G.shake = .6; Snd.radio();
    if (B.phase === 3) B.engines.forEach(e => e.fire = 1);
    B.escT = 1;
  }
  if (!playing || k < .6) return;
  // fighters keep coming to protect it
  B.escT -= dt;
  if (B.escT <= 0) { B.escT = B.phase === 1 ? 14 : 10; const side = RNG() < .5 ? -1 : 1; spawnWave([0, B.phase === 2 ? 'cross' : 'rise', B.def.escort, 3, { from: side, y: 300, side }]); }
  for (const p of B.parts) {
    if (p.dead) continue;
    if (p.flash > 0) p.flash -= dt * 6;
    const [px, py] = bossPt(B, p.lx, p.ly);
    if (p.k === 'turret') {
      const want = Math.atan2(P.y - py, P.x - px); let d = want - p.aim; d = Math.atan2(Math.sin(d), Math.cos(d)); p.aim += clamp(d, -2.2 * dt, 2.2 * dt);
      p.fireT -= dt;
      if (p.fireT <= 0) {
        if (p.gun === 'nose') { p.fireT = 1.5; for (let i = -2; i <= 2; i++) shoot(px, py, p.aim + i * .13, 185); }
        if (p.gun === 'ring') { p.fireT = 2.3; for (let i = 0; i < 12; i++) shoot(px, py, i / 12 * TAU + B.t, 125); }
        if (p.gun === 'twin') { p.fireT = .9; shoot(px, py, p.aim - .04, 230); shoot(px, py, p.aim + .04, 230); }
        Snd.eshot();
      }
    }
    if (p.k === 'core' && p.phase === B.phase) {
      p.fireT -= dt;
      if (p.fireT <= 0) { // spirals from the fuselage, and aimed bursts
        p.fireT = .16; p.spin = (p.spin || 0) + .37;
        const [cx0, cy0] = bossPt(B, 0, -.1);
        for (let a = 0; a < 3; a++) shoot(cx0, cy0, p.spin + a * TAU / 3, 135);
        p.n = (p.n || 0) + 1; if (p.n % 12 === 0) { const a = Math.atan2(P.y - cy0, P.x - cx0); for (let i = -1; i <= 1; i++) shoot(cx0, cy0, a + i * .12, 220); }
        if (p.n % 3 === 0) Snd.eshot();
      }
    }
  }
  // in phase two the fuselage guns fire aimed bursts while you go for the bombs
  if (B.phase === 2) {
    B.fireT -= dt;
    if (B.fireT <= 0) { B.fireT = 1.1; const [gx, gy] = bossPt(B, 0, -.3); const a = Math.atan2(P.y - gy, P.x - gx); for (let i = -1; i <= 1; i++) shoot(gx, gy, a + i * .2, 200); Snd.eshot(); }
  }
  if (playing && bossHull(B, P.x, P.y)) hurtPlayer(1);
}
function hitBoss(b) { // a bullet over the boss: hits a live part of the current phase, or pings off the armour
  const B = G.boss; if (!B || B.dying || B.t < 3) return false;
  for (const p of B.parts) {
    if (p.dead || p.phase !== B.phase) continue;
    const [px, py] = bossPt(B, p.lx, p.ly);
    const rx = p.k === 'core' ? B.def.core[0] : p.r, ry = p.k === 'core' ? B.def.core[1] : p.r;
    if (Math.abs(b.x - px) < rx && Math.abs(b.y - py) < ry) {
      p.hp -= b.d; p.flash = 1; G.hits++;
      if (p.hp <= 0) killPart(B, p, px, py); else Snd.hit();
      return true;
    }
  }
  // armour stops the bullet, unless a live target lies straight ahead of it (the guns sit on top of the plane)
  const ahead = B.parts.some(p => { if (p.dead || p.phase !== B.phase) return false; const [px, py] = bossPt(B, p.lx, p.ly); return Math.abs(b.x - px) < (p.k === 'core' ? B.def.core[0] : p.r) && py < b.y + 4; });
  if (!ahead && bossHull(B, b.x, b.y)) { Snd.ping(); G.fx.push({ k: 'spark', x: b.x, y: b.y, vx: rnd(-90, 90), vy: rnd(-120, 0), t: 0, life: .2, r: 2, drag: 4 }); return true; }
  return false;
}
function killPart(B, p, px, py) {
  p.dead = true; G.score += p.k === 'core' ? 5000 : 800;
  explode(px, py, p.k === 'core' ? 2 : .9);
  for (let i = 0; i < 4; i++) G.items.push({ k: 'coin', x: px + rnd(-10, 10), y: py + rnd(-10, 10), vx: rnd(-60, 60), vy: rnd(-70, 0), t: 0 });
  if (p.k === 'bomb' || p.k === 'eng') { for (const i of p.eng) B.engines[i].fire = 1; G.shake = .7; } // the bomb goes off under the wing, or the engine is hit: it burns
  if (p.k === 'turret' && RNG() < .5) G.items.push({ k: P.hp < P.max ? 'repair' : 'roll', x: px, y: py, vx: 0, vy: 30, t: 0 });
  if (p.k === 'core') { B.dying = .01; G.kills++; }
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
  // the scroll stops while we deal with something on the ground (a fort, an airfield), then picks up again
  if (playing && !G.hold) for (const o of G.gnd) if (o.hold && !o.held && gLive(o) && o.y >= o.hold.y) { o.held = true; G.hold = { o, T: o.hold.T }; if (o.hold.ev) EVENTS[o.hold.ev](o.hold.evo || {}); }
  if (G.hold) { G.hold.T -= dt; const h = G.hold, open = h.o.hold.grp ? G.gnd.some(x => x.grp === h.o.hold.grp && (x.tgt || x.final) && gLive(x)) : gLive(h.o); if (h.T <= 0 || !open || !playing) G.hold = null; }
  G.sk += ((G.hold ? 0 : 1) - G.sk) * Math.min(1, dt * 1.1);
  SCROLL = M ? M.scroll * G.sk : 40;
  G.dist += SCROLL * dt * (G.mode === 'won' ? 2 : 1);
  for (const c of G.clouds) { c.y += SCROLL * c.sp * dt; if (c.y > H + 80) Object.assign(c, newCloud(-c.h - rnd(0, 200) - (TERR.urban(W / 2, routeD(0), ROUTE.world) > .5 ? rnd(300, 700) : 0), false)); }
  for (const c of G.hiClouds) { c.y += SCROLL * c.sp * dt; if (c.y > H + 120) Object.assign(c, newCloud(-c.h - rnd(100, 500), true)); }
  if (playing) {
    while (G.wave < M.waves.length && G.t >= M.waves[G.wave][0]) {
      const w = M.waves[G.wave++]; spawnWave(w);
      // after Britain the sky is never empty: each wave brings a second group in behind it, from another side
      if (G.hard && !G.finalSpawned && !M.noEcho) { const ft = M.fighter || 'bf109', alt = [['rise', 3, {}], ['pass', 3, { side: 1 }], ['hunt', 2, { stay: 12 }], ['cross', 3, { from: -1, y: 140 }], ['pass', 3, { side: -1 }], ['hunt', 2, { stay: 12 }], ['cross', 3, { from: 1, y: 180 }]][G.wave % 7]; G.extra.push([G.t + 3.6, alt[0], ft, alt[1], alt[2]]); }
    }
    for (const x of G.extra) if (!x.done && G.t >= x[0] && !G.finalSpawned) { x.done = true; spawnWave(x); }
    while (M.events && G.ev < M.events.length && G.t >= M.events[G.ev][0]) { const [, name, o] = M.events[G.ev++]; EVENTS[name](o || {}); }
    if (!G.finalSpawned && G.t >= M.final[0]) { G.finalSpawned = true; spawnFinal(M.final); }
    if (G.convoyT && G.t >= G.convoyT) { G.convoyT = 0; spawnConvoy(); }
    updatePlayer(dt);
  } else if (G.mode === 'won') { G.endT += dt; P.y -= dt * 60 * G.endT; }
  else G.endT += dt;
  groundFires(dt); balloons(dt); updateShips(dt, playing); updateGround(dt, playing); updateTorps(dt); updateBombs(dt); updateNight(dt);
  if (orbiting() && G.mode !== 'brief') {
    const da = ORBIT_W * dt; G.ang += da;
    for (const d of G.decals) spin(d, da);
    for (const f of G.fx) if (f.ground) spin(f, da);
    for (const b of G.bombs) if (!b.ship) spin(b, da, 'tx', 'ty');
    for (const c of G.clouds) spin(c, da * c.sp); for (const c of G.hiClouds) spin(c, da * c.sp);
  } else { for (const d of G.decals) d.y += SCROLL * dt; G.decals = G.decals.filter(d => d.y < H + 30); }
  if (G.field && G.field.flash > 0) G.field.flash -= dt * 3;
  if (G.storm && (G.storm.t += dt) > G.storm.T) G.storm = null;
  updateWingmen(dt, playing); updateStrike(dt);
  updateBoss(dt, playing);
  updateEnemies(dt, playing);
  updateBullets(dt, playing);
  updateItems(dt, playing);
  for (const f of G.fx) {
    f.t += dt; f.x += f.vx * dt; f.y += (f.vy + (f.ground ? SCROLL : 0)) * dt; f.vx *= 1 - (f.drag || 0) * dt; f.vy *= 1 - (f.drag || 0) * dt;
    if (f.k === 'wreck') { // falling: trailing smoke, and a crash when it reaches the ground
      f.rot += f.spin * dt;
      if (Math.random() < dt * 30) G.fx.push({ k: 'smoke', x: f.x + rnd(-3, 3), y: f.y + rnd(-3, 3), vx: rnd(-6, 6), vy: 0, t: 0, life: 1, r: rnd(3, 6) * f.size / 50, drag: .5, ground: true });
      if (Math.random() < dt * 14) G.fx.push({ k: 'fire', x: f.x, y: f.y, vx: 0, vy: 0, t: 0, life: .25, r: rnd(3, 6) * f.size / 50, drag: 0, ground: true });
      if (f.t >= f.life && !f.crashed) { f.crashed = true; crash(f.x, f.y + 8, f.size); }
    }
  }
  G.fx = G.fx.filter(f => f.t < f.life);
  // the end: the closing fight is over, or what we defend is lost
  const finalDone = G.final && (G.final.gnd ? !G.gnd.some(o => o.final && gLive(o) && !GK[o.kind].shield) : !G.final.condor && !G.enemies.some(e => e.g === G.final.g));
  if (playing && finalDone && !G.winning && G.finalSpawned) {
    if (G.tgt && G.tgt.done < G.tgt.need) failMission(M.short || 'Too few targets destroyed');
    else if (M.finale === 'bombers') { G.winning = 5; G.boomT = 1.2; G.msg = { text: 'BOMBERS GOING IN', sub: 'The guns are silent', t: 0 }; Snd.radio(); }
    else { G.winning = 1.8; G.msg = { text: M.win[0].toUpperCase(), sub: '', t: 0 }; }
  }
  if (G.winning > 0 && M.finale === 'bombers') { // the strike goes in on the ship: bomb after bomb along its length
    G.boomT -= dt; const B = G.gnd.find(o => o.kind === 'battleship');
    if (B && G.boomT <= 0 && G.winning > .8) { G.boomT = rnd(.18, .4); const u = rnd(-.45, .45) * GK.battleship.L, v = rnd(-.6, .6) * GK.battleship.B; const x = B.x + Math.cos(B.sa) * u - Math.sin(B.sa) * v, y = B.y + Math.sin(B.sa) * u + Math.cos(B.sa) * v; if (Math.random() < .35) G.fx.push({ k: 'splash', x: x + rnd(-30, 30), y: y + rnd(-30, 30), vx: 0, vy: 0, t: 0, life: 1.2, r: 14, ground: true }); else explode(x, y, 1.3); }
    if (G.winning < 2.2 && !G.saidWin) { G.saidWin = true; G.msg = { text: M.win[0].toUpperCase(), sub: '', t: 0 }; }
  }
  if (G.winning > 0 && (G.winning -= dt) <= 0) endMission(true);
  if (playing && G.tgt && G.tgt.total - G.tgt.lost < G.tgt.need) failMission(M.short || 'Too many got away');
  if (playing && G.ships.length && G.ships.every(s => s.sunk)) failMission('The convoy is lost');
  if (playing && G.field && G.field.hp <= 0) failMission('Biggin Hill is out of action');
  if (G.result && G.endWait > 0 && (G.endWait -= dt) <= 0) { const R = G.result; G.result = null; $('hud').hidden = true; UI.result(R); }
}
function updatePlayer(dt) {
  if (P.enter > 0) { P.enter -= dt; P.y += (H - 110 - P.y) * Math.min(1, dt * 4); if (P.enter > 0) return; }
  const sp = P.speed;
  const mx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
  const my = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
  const ox = P.x, oy = P.y;
  if (mx || my) { const l = Math.hypot(mx, my); P.x += mx / l * sp * dt; P.y += my / l * sp * dt; }
  if (ptr.dx || ptr.dy) { P.x += ptr.dx; P.y += ptr.dy; ptr.dx = ptr.dy = 0; } // the finger drags the plane by as much as it moves
  P.x = clamp(P.x, 16, W - 16); P.y = clamp(P.y, 60, H - 30);
  P.vx = lerp(P.vx, (P.x - ox) / Math.max(dt, 1e-3), .2); P.vy = lerp(P.vy, (P.y - oy) / Math.max(dt, 1e-3), .1);
  P.bank = clamp(P.vx / 260, -1, 1);
  Snd.throttle(clamp(-P.vy / 200, -1, 1));
  if (P.inv > 0) P.inv -= dt;
  if (P.rollT > 0) P.rollT = Math.max(0, P.rollT - dt);
  // guns: always firing, at a steady rate. More guns come with power-ups, not a faster trigger.
  P.fireT -= dt;
  if (P.fireT <= 0) {
    P.fireT = P.rate || .16;
    const L = Math.min(P.gun, 4);
    const pat = [[[0, 0]], [[-6, 0], [6, 0]], [[-9, -.07], [0, 0], [9, .07]], [[-12, -.24], [-6, -.12], [0, 0], [6, .12], [12, .24]]][L - 1];
    for (const [gx, a] of pat) G.pb.push({ x: P.x + gx, y: P.y - 18, vx: Math.sin(a) * 620, vy: -Math.cos(a) * 620, d: 1, k: 'b', ammo: P.ammo });
    for (const [gx] of pat) G.fx.push({ k: 'muzzle', x: P.x + gx, y: P.y - 22, vx: 0, vy: 0, t: 0, life: .05, r: 6 });
    G.shots += pat.length; Snd.gun();
  }
  if (P.cannons > 0) { // the 20 mm Hispanos: heavy shells from the wings, whatever the gun step
    P.cannonT -= dt;
    if (P.cannonT <= 0) { P.cannonT = P.cannons >= 2 ? .36 : .55; for (const s of [-1, 1]) G.pb.push({ x: P.x + s * 14, y: P.y - 12, vx: 0, vy: -560, d: 3, k: 'c', ammo: P.ammo }); G.shots += 2; if (Snd.rate('can', 120)) Snd.tone(95, .09, 'square', .07, 60); }
  }
  if (P.gun >= 5) { // rockets from under the wings: straight, then homing
    P.rocketT -= dt;
    if (P.rocketT <= 0) {
      P.rocketT = P.gun >= 6 ? .6 : .7;
      for (const s of [-1, 1]) G.pb.push({ x: P.x + s * 18, y: P.y - 6, vx: s * 30, vy: -260, d: P.gun >= 6 ? 3 : 4, k: P.gun >= 6 ? 'h' : 'r', a: -Math.PI / 2 + s * .25, sp: 260 });
      G.shots += 2; Snd.rocket();
    }
  }
  if (P.hp <= 1 && Math.random() < dt * 16) G.fx.push({ k: 'smoke', x: P.x + rnd(-5, 5), y: P.y + 10, vx: rnd(-10, 10), vy: 70, t: 0, life: 1.1, r: rnd(4, 7), drag: .5, ground: false });
}
/* ---------- wingmen: two Spitfires that fly beside you, fire with you, and take hits for you ---------- */
function addWingman(side) { if (!P.wing.some(w => w.side === side)) P.wing.push({ side, hp: 2, x: P.x + side * 60, y: H + 40, inv: 0, fireT: rnd(0, .3), flash: 0 }); }
function addWingmen() { addWingman(-1); addWingman(1); }
function updateWingmen(dt, playing) {
  for (const w of P.wing) {
    const tx = clamp(P.x + w.side * 36, 12, W - 12), ty = P.y + 12;
    w.x += (tx - w.x) * Math.min(1, dt * 7); w.y += (ty - w.y) * Math.min(1, dt * 7);
    if (w.inv > 0) w.inv -= dt; if (w.flash > 0) w.flash -= dt * 5;
    if (!playing) continue;
    w.fireT -= dt;
    if (w.fireT <= 0) { w.fireT = .2; G.pb.push({ x: w.x, y: w.y - 14, vx: 0, vy: -620, d: 1, k: 'b' }); G.fx.push({ k: 'muzzle', x: w.x, y: w.y - 18, vx: 0, vy: 0, t: 0, life: .05, r: 5 }); }
  }
}
function hurtWingman(w) {
  if (w.inv > 0 || window.__god) return;
  w.hp--; w.inv = 1; w.flash = 1; Snd.hit();
  if (w.hp <= 0) { explode(w.x, w.y, .9); G.fx.push({ k: 'wreck', type: 'spitfire', x: w.x, y: w.y, vx: w.side * 30, vy: 20, rot: 0, spin: w.side * 2.5, size: 42, t: 0, life: 1.4, drag: .8, ground: true }); P.wing = P.wing.filter(o => o !== w); }
}
/* ---------- the squadron strike: radio the rest of the squadron, and they sweep the sky clean ---------- */
function strike() {
  if (G.mode !== 'play' || G.strike || P.strikes <= 0) return;
  P.strikes--; G.strike = { t: 0, hit: false, big: P.bigwing };
  const n = P.bigwing ? 12 : 7;
  for (let i = 0; i < n; i++) G.friends.push({ x: W * (.06 + (i % 7) * .145) + rnd(-6, 6), y: H + 60 + Math.abs((i % 7) - 3) * 34 + (i >= 7 ? 160 : 0), fireT: rnd(0, .1) });
  G.msg = { text: P.bigwing ? 'BIG WING!' : 'TALLY HO!', sub: '', t: 1.2 }; Snd.radio(); Snd.strike();
}
function updateStrike(dt) {
  for (const f of G.friends) {
    f.y -= 520 * dt;
    f.fireT -= dt;
    if (f.fireT <= 0 && f.y < H && f.y > 0) { f.fireT = .07; G.pb.push({ x: f.x, y: f.y - 16, vx: 0, vy: -700, d: 2, k: 'b' }); }
  }
  G.friends = G.friends.filter(f => f.y > -80);
  const S = G.strike; if (!S) return;
  S.t += dt;
  if (!S.hit && S.t > .45) { // everything they pass falls: fighters and bombers on screen, every bullet in the air
    S.hit = true; G.flash = 0; G.shake = .8;
    for (const e of G.enemies) if (!(e.wait > 0) && e.y > -20 && e.y < H + 20) { if (e.keep || e.leader) { if (e.turrets) e.turrets.forEach(t => t.hp -= S.big ? 99 : 5); damage(e, S.big ? 40 : 18); } else damage(e, 999); }
    for (const b of G.eb) G.fx.push({ k: 'spark', x: b.x, y: b.y, vx: 0, vy: 0, t: 0, life: .3, r: 2.5 });
    G.eb = [];
    const B = G.boss; if (B && !B.dying) for (const p of B.parts) if (!p.dead && p.phase === B.phase) { p.hp -= (p.k === 'core' ? 40 : 15) * (S.big ? 2 : 1); p.flash = 1; const [px, py] = bossPt(B, p.lx, p.ly); if (p.hp <= 0) killPart(B, p, px, py); else explode(px, py, .5, true); }
  }
  if (S.t > 2) G.strike = null;
}
function roll() {
  if (G.mode !== 'play' || P.rollT > 0 || P.rolls <= 0) return;
  P.rolls--; P.rollT = .9; P.inv = Math.max(P.inv, .95); Snd.roll();
}
function hurtPlayer(n) {
  if (P.inv > 0 || P.rollT > 0 || G.mode !== 'play' || window.__god) return;
  P.hp -= n; P.inv = 1.4; G.shake = .55; G.flash = .7; Snd.hurt();
  for (let i = 0; i < 12; i++) G.fx.push({ k: 'spark', x: P.x, y: P.y, vx: rnd(-160, 160), vy: rnd(-160, 160), t: 0, life: .4, r: 2, drag: 3 });
  if (P.hp === 1) Snd.alarm();
  if (P.hp <= 0) {
    explode(P.x, P.y, 1.4);
    G.fx.push({ k: 'wreck', type: P.plane || 'spitfire', x: P.x, y: P.y, vx: P.vx * .3, vy: 30, rot: 0, spin: 3, size: 56, t: 0, life: 1.5, drag: .8, ground: true });
    P.lives--;
    if (P.lives <= 0) { P.alive = false; endMission(false); return; }
    // a fresh aircraft comes up from behind, one gun step down, its wingmen gone
    P.gun = Math.max(1, P.gun - 1); P.wing = []; for (let i = 0; i < P.baseWing; i++) addWingman(i ? -1 : 1); P.hp = P.max; P.inv = 3; P.rollT = 0; P.enter = 1;
    P.x = W / 2; P.y = H + 60;
    G.eb = G.eb.filter(b => Math.hypot(b.x - W / 2, b.y - (H - 110)) > 160);
    G.msg = { text: P.lives === 1 ? 'LAST AIRCRAFT' : P.lives + ' AIRCRAFT LEFT', sub: '', t: .8 };
  }
}
function shoot(x, y, a, speed, o) { speed *= G.spd || 1; const b = { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 4, t: 0 }; if (o) Object.assign(b, o); G.eb.push(b); return b; }
function fireAt(e, speed, spread, n) {
  const a = Math.atan2(P.y - e.y, P.x - e.x);
  for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * spread; shoot(e.x + Math.cos(b) * e.size * .3, e.y + Math.sin(b) * e.size * .3, b, speed); }
  Snd.eshot();
}
// heading-based flight for the planes that turn around
function steer(e, sp, turnTo, rate, dt) {
  if (turnTo != null) {
    let d = turnTo - e.hd; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > 2.9) e.hd += e.side * rate * dt; // straight behind: turn the way this plane breaks
    else e.hd += clamp(d, -rate * dt, rate * dt);
  }
  e.vx = Math.cos(e.hd) * sp; e.vy = Math.sin(e.hd) * sp;
}
function updateEnemies(dt, playing) {
  for (const e of G.enemies) {
    if (e.wait > 0) { e.wait -= dt; continue; } // still below the screen: only its warning shows
    e.t += dt; if (e.flash > 0) e.flash -= dt * 6;
    const T = TYPES[e.type];
    let canFire = true;
    if (e.path === 'dive') { e.vy = T.speed * .8; e.vx = Math.sin(e.t * 1.6 + e.ph) * 50; }
    else if (e.path === 'rush') { e.vy = 290; e.vx = 0; canFire = false; if (!e.shot && e.y > 70 && playing) { e.shot = 1; e.burst = 3; e.bT = 0; } }
    else if (e.path === 'sweep') { const k = Math.min(1, e.t / 2.4); e.vx = e.dir * T.speed * (1 - k * .55); e.vy = 30 + k * 120; }
    else if (e.path === 'loop') { const ang = Math.min(Math.PI, Math.max(0, (e.t - 1.2) * 1.4)); e.vy = Math.cos(ang) * T.speed; e.vx = Math.sin(ang) * T.speed * .7 * e.side; }
    else if (e.path === 'stuka') {
      canFire = false;
      if (e.t < 1.1) { e.vy = 70; e.vx = (P.x - e.x) * 1.2; }
      else if (e.t < 2.4) { e.vy = 300; e.vx *= .95; if (!e.shot && playing) { e.shot = 1; fireAt(e, 210, .18, 3); } }
      else { e.vy -= 420 * dt; e.vx += (e.x < W / 2 ? -1 : 1) * 200 * dt; }
    }
    else if (e.path === 'pass') { // dives past you, turns at the bottom and climbs away: catch it from behind
      if (e.y < H - 170 && !e.turning) steer(e, 250, null, 0, dt);
      else { e.turning = 1; steer(e, 210, -Math.PI / 2, 3.2, dt); }
      canFire = !e.turning && e.y < H * .55;
    }
    else if (e.path === 'rise') { // comes up from behind you, turns at the top and dives back down
      if (e.y > 140 && !e.turning) steer(e, 270, null, 0, dt);
      else { e.turning = 1; steer(e, 200, Math.PI / 2, 2.8, dt); }
      canFire = e.turning && e.vy > 100;
    }
    else if (e.path === 'cross') { e.vx = e.dir * 170; e.vy = 12 + Math.sin(e.t * 2 + e.ph) * 20; }
    else if (e.path === 'heavy') { // the Bf 110: comes down, hangs there strafing, then leaves
      if (e.t < 2.5) { e.vy = (e.hy - e.y) * 1.6; e.vx = 0; }
      else if (e.t < 9) { e.vy = (e.hy - e.y) * 2; e.vx = Math.sin((e.t - 2.5) * .9 + e.ph * 2) * 70; }
      else { e.vy = Math.min(Math.max(e.vy, 0) + 120 * dt, 200); e.vx *= .98; }
    }
    else if (e.path === 'bomber') { e.vy = T.speed; e.vx = (e.drift || 0) + Math.sin(e.t * .5 + e.ph) * 8; }
    else if (e.path === 'four') { // a schwarm: in together, then the pairs break apart and come back in
      if (e.t < 1.3) steer(e, 190, null, 0, dt);
      else if (e.t < 2.6) steer(e, 200, Math.PI / 2 - e.side * 1.05, 2.4, dt);
      else steer(e, 215, Math.PI / 2 + e.side * .55, 2, dt);
    }
    else if (e.path === 'circle') { // the Lufbery circle: a turning ring, each guarding the tail of the one ahead
      const c = G.groups[e.g].c;
      if (c.t !== G.t) { c.t = G.t; c.a += dt * .8; c.x = W / 2 + Math.sin(G.t * .3) * 48; const ty = c.stay || G.t - c.born < 14 ? 190 : 1000; c.y += (ty - c.y) * Math.min(1, dt * (ty > 500 ? .35 : .8)); }
      const a = c.a + e.ph / e.n * TAU, nx = c.x + Math.cos(a) * 94, ny = c.y + Math.sin(a) * 76;
      if (e.t < .05) { e.x = nx; e.y = ny; }
      e.vx = (nx - e.x) / Math.max(dt, 1e-3); e.vy = (ny - e.y) / Math.max(dt, 1e-3);
    }
    else if (e.path === 'leader') { // comes down, holds station a while, then lumbers on down the screen
      if (e.t < 20) { const tx = W / 2 + Math.sin(e.t * .35) * 70, ty = 150 + Math.sin(e.t * .6) * 10; e.vx = (tx - e.x) * .9; e.vy = (ty - e.y) * .9; }
      else { e.vy = Math.min(e.vy + 20 * dt, 60); e.vx *= .98; }
    }
    else if (e.path === 'boss') { // into position, then hold station and weave
      const [hx, hy] = e.home, k2 = Math.min(1, e.t / 5), tx = hx + Math.sin(G.t * .4) * 30, ty = hy + Math.sin(G.t * .7 + e.ph) * 8;
      e.vx = (tx - e.x) * (k2 < 1 ? .9 : 1.5); e.vy = (ty - e.y) * (k2 < 1 ? .9 : 1.5);
    }
    else if (e.path === 'lowrun') { e.vy = 215; e.vx = Math.sin(e.t * 1.2 + e.ph) * 22; canFire = e.y > P.y + 20; } // the rear gunner fires once it is past you
    else if (e.path === 'divebomb') { divebomb(e, dt, playing); canFire = false; }
    else if (e.path === 'torpedo') { // in from the side, low over the water, lined up on a ship; the torpedo away, then on over the convoy and out
      if (!e.dropped) {
        const live = G.ships.filter(s => !s.sunk), tg = live.length ? live.reduce((a, s) => Math.abs(s.y - e.y) < Math.abs(a.y - e.y) ? s : a) : null;
        e.vx = e.dir * 72; e.vy = tg ? clamp((tg.y - e.y) * .8, -40, 40) : 0;
        if (tg && (tg.x - e.x) * e.dir < 118 && (tg.x - e.x) * e.dir > 0 && e.x > 4 && e.x < W - 4) { e.dropped = true; if (playing) G.torps.push({ x: e.x + e.dir * 12, y: e.y, vx: e.dir * 80, t: 0 }); if (Snd.rate('splT', 200)) Snd.splash(); }
      } else { e.vx = e.dir * Math.min(170, Math.abs(e.vx) + 120 * dt); e.vy *= 1 - 2 * dt; e.alt = Math.min(1, (e.alt || .35) + dt * .4); }
      canFire = e.dropped && (e.x - P.x) * e.dir > 20; // the rear gunner, once it is past you
    }
    else if (e.path === 'hunt') { // dogfighting: work round above you, dive through, break away, come round again
      const d = Math.hypot(P.x - e.x, P.y - e.y);
      if (e.t > e.stay) steer(e, 240, -Math.PI / 2, 2, dt); // out of fuel and ammunition: home
      else if (e.brk > 0) { e.brk -= dt; steer(e, 245, null, 0, dt); }
      else {
        const tx = clamp(P.x + e.side * 70, 30, W - 30), ty = clamp(P.y - 170, 50, H - 200);
        steer(e, 210, Math.atan2(ty - e.y, tx - e.x), 2.3, dt);
        if (d < 90) { e.brk = .8; e.side = -e.side; }
        if (e.x < 8 || e.x > W - 8 || e.y > H - 40) { e.brk = 0; steer(e, 210, Math.atan2(H * .4 - e.y, W / 2 - e.x), 4, dt); }
      }
      const ang = Math.atan2(P.y - e.y, P.x - e.x), off = Math.abs(Math.atan2(Math.sin(ang - e.hd), Math.cos(ang - e.hd)));
      canFire = off < .4 && d < 300 && e.t < e.stay;
      if (e.keep && e.t > e.stay) e.keep = false;
    }
    else if (e.path === 'v1') { e.sp = Math.min(300, (e.sp || 120) + 160 * dt); e.vx = Math.cos(e.hd) * e.sp; e.vy = Math.sin(e.hd) * e.sp; canFire = false; if (Math.random() < dt * 30) G.fx.push({ k: 'fire', x: e.x - Math.cos(e.hd) * 18, y: e.y - Math.sin(e.hd) * 18, vx: 0, vy: 0, t: 0, life: .15, r: 4, drag: 0 }); }
    else if (e.path === 'jet') { // the Me 262: in fast, one burst from its four cannon, gone
      if (!e.shot) { e.vy = 300; e.vx = clamp((P.x - e.x) * 1.4, -110, 110); if (e.y > 60 && playing) { e.shot = 1; e.burst = 4; e.bT = 0; e.lead = true; } } else { e.vy = 330; e.vx *= .97; }
      canFire = false;
    }
    else if (e.path === 'escort') { e.vy = e.t < 2 ? 120 : 30; e.vx = Math.sin(e.t * 1.3 + e.ph * 2) * 90; if (e.t > 9) e.vy = 160; }
    e.x += e.vx * dt; e.y += e.vy * dt;
    // nose along the flight path, turning smoothly
    const level = e.path === 'bomber' || e.path === 'heavy' || e.path === 'boss' || e.path === 'leader' || (e.path === 'escort' && e.vy < 60);
    const want = level ? Math.PI - clamp(e.vx / 400, -.3, .3) : Math.atan2(e.vy, e.vx) + Math.PI / 2;
    let dr = want - e.rot; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); e.rot += dr * Math.min(1, dt * 8);
    if (playing && e.burst > 0) { e.bT -= dt; if (e.bT <= 0) { e.bT = .09; e.burst--; if (e.lead) { const a = leadAng(e.x, e.y, 255) + rnd(-.03, .03); shoot(e.x + Math.cos(a) * e.size * .3, e.y + Math.sin(a) * e.size * .3, a, 255); Snd.eshot(); } else fireAt(e, 240, 0, 1); } }
    if (playing && e.rockets && e.y > 20 && e.y < H * .62) { // a pair of heavy rockets from under the wings, aimed where you are going
      e.rkT = (e.rkT == null ? rnd(1, 2) : e.rkT) - dt;
      if (e.rkT <= 0) { e.rkT = rnd(3.2, 4.2) / (G.diff || 1); const c = Math.cos(e.rot), s = Math.sin(e.rot); for (const sd of [-1, 1]) { const rx = e.x + sd * .22 * e.size * c, ry = e.y + sd * .22 * e.size * s; shoot(rx, ry, leadAng(rx, ry, 220), 90, { k: 'rocket', r: 5.5, dmg: 2, acc: 260, max: 320 }); } Snd.rocket(); }
    }
    if (e.burn > 0) { e.burn -= dt; e.burnAcc = (e.burnAcc || 0) + dt * 1.6; if (e.burnAcc >= 1) { e.burnAcc -= 1; damage(e, 1); } if (Math.random() < dt * 24) G.fx.push({ k: 'fire', x: e.x + rnd(-e.size * .15, e.size * .15), y: e.y + rnd(-e.size * .1, e.size * .1), vx: rnd(-10, 10), vy: -30, t: 0, life: .35, r: rnd(3, 6) * e.size / 60, drag: 1 }); }
    if (e.turrets && playing && e.y > 0 && e.y < H - 120) for (const t of e.turrets) {
      if (t.hp <= 0) continue; if (t.flash > 0) t.flash -= dt * 6;
      const [tx, ty] = turretPos(e, t), want = Math.atan2(P.y - ty, P.x - tx); let da = want - t.aim; da = Math.atan2(Math.sin(da), Math.cos(da)); t.aim += clamp(da, -2.5 * dt, 2.5 * dt);
      t.fireT -= dt; if (t.fireT <= 0) { t.fireT = rnd(1.5, 2.3) / (G.diff || 1); t.burst = 3; t.bT = 0; }
      if (t.burst > 0) { t.bT -= dt; if (t.bT <= 0) { t.bT = .1; t.burst--; shoot(tx, ty, t.aim + rnd(-.05, .05), 215); Snd.eshot(); } }
    }
    if (armoured(e)) canFire = false; // the gunners in the turrets do the shooting
    if (playing && canFire && e.y > 10 && e.y < H - 140) {
      e.fireT -= dt;
      if (e.fireT <= 0) {
        e.fireT = rnd(T.fire[0], T.fire[1]) / (G.diff || 1);
        if (e.type === 'bf109') { if (G.hard) { e.burst = 2; e.bT = 0; e.lead = true; } else fireAt(e, 210, 0, 1); }
        else if (e.type === 'fw190') { e.burst = 3; e.bT = 0; e.lead = true; }
        else if (e.type === 'ar196') fireAt(e, 190, .12, 2);
        else if (e.type === 'bf110') fireAt(e, 200, .16, 3);
        else if (e.type === 'ju87') fireAt(e, 190, .2, 2);
        else if (e.path === 'boss') { // the closing bombers: their gunners take turns with patterns
          e.fireT *= .85; const sw = Math.floor((G.t * .7 + e.ph) % 3);
          if (sw === 0) fireAt(e, 195, .18, 3);
          else if (sw === 1) { for (let i = 0; i < 9; i++) shoot(e.x, e.y, i / 9 * TAU + G.t, 115); Snd.eshot(); }
          else fireAt(e, 235, .06, 2);
        }
        else fireAt(e, 175, .2, 3);
      }
    }
    if (playing && (e.bomb || (M && M.night && e.path === 'bomber'))) levelBomb(e, dt);
    if (playing && e.v1 && !e.dropped && e.y > 110) { e.dropped = true; for (const s of [-1, 1]) { const c = Math.cos(e.rot), si = Math.sin(e.rot); enemy('v1', e.x + s * .25 * e.size * c, e.y + s * .25 * e.size * si + 12, 'v1', { hd: Math.PI / 2, sp: 110, tgt: true, alt: .6 }); } if (G.tgt) G.tgt.total += 2; G.msg = { text: 'AIR-LAUNCHED', sub: 'V-1s off the Heinkels', t: 0 }; e.path = 'escort'; e.t = 9; } // two V-1s off the wings, then away
    if (e.flares && playing) { e.flT -= dt; if (e.flT <= 0) { e.flT = 3.2; G.flares.push({ x: e.x + rnd(-24, 24), y: e.y + 30, vx: rnd(-10, 10), t: 0, life: 10 }); } }
    if (e.hp < e.max * .5 && Math.random() < dt * (e.size > 80 ? 20 : 10)) G.fx.push({ k: 'smoke', x: e.x + rnd(-e.size * .2, e.size * .2), y: e.y - e.size * .1, vx: rnd(-8, 8), vy: -20, t: 0, life: 1.2, r: rnd(4, 8) * e.size / 60, drag: .5, ground: true });
    if (playing && Math.hypot(e.x - P.x, e.y - P.y) < e.size * .3 + 10) { hurtPlayer(1); damage(e, 5); }
    if (playing && e.hp > 0) for (const w of P.wing) if (Math.hypot(e.x - w.x, e.y - w.y) < e.size * .3 + 8) { hurtWingman(w); damage(e, 5); break; }
  }
  G.enemies = G.enemies.filter(e => {
    if (e.hp <= 0) return false;
    if (e.wait > 0) return true;
    const out = (e.y > H + 120 && e.vy > 0) || (e.y < -90 && e.vy < 0) || e.x < -260 || e.x > W + 260;
    if (out && e.t > 1.5 && !e.keep) { const gr = G.groups[e.g]; if (gr) { gr.left--; gr.escaped = true; } if (e.tgt && G.tgt && G.mode === 'play') { G.tgt.lost++; G.msg = { text: e.type === 'v1' ? 'ONE GOT THROUGH' : 'ONE GOT AWAY', sub: '', t: 1.2 }; } return false; }
    return true;
  });
}
/* ---------- bombs: dive-bombers pick a target and dive on it; level bombers drop sticks as they pass over ---------- */
function diveTarget(e) {
  const alive = G.ships.filter(s => !s.sunk);
  if (alive.length) { const s = alive[(e.ph + (e.runs || 0)) % alive.length]; return { x: s.x, y: s.y, ship: s }; }
  if (G.field) { const [x, y] = groundToScreen(TERR.AF_X + ((e.ph * 53 + (e.runs || 0) * 31) % 180) - 90, TERR.AF_D + ((e.ph * 37) % 100) - 50); return { x, y }; }
  return { x: P.x, y: P.y + 70 };
}
function divebomb(e, dt, playing) {
  if (e.delay > 0) { e.delay -= dt; e.vx = 0; e.vy = 50; return; }
  if (e.st === 'approach') { // into position above the target
    const t = e.tgt = diveTarget(e), dx = t.x - e.x, dy = Math.max(60, t.y - 250) - e.y, d = Math.hypot(dx, dy) || 1;
    e.vx = dx / d * 175; e.vy = dy / d * 175;
    if (d < 26 || e.t > 4.5) { e.st = 'dive'; if (e.type === 'ju87') Snd.tone(900, 1.1, 'sawtooth', .03, 500); } // the siren
  } else if (e.st === 'dive') {
    const t = e.tgt.ship ? e.tgt.ship : e.tgt, dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 1;
    e.vx = dx / d * 290; e.vy = dy / d * 290;
    if (d < 135) { // bomb away, and pull out
      if (playing) G.bombs.push({ x: e.x, y: e.y, tx: t.x + rnd(-13, 13), ty: t.y + rnd(-14, 14), ship: e.tgt.ship, off: [rnd(-13, 13), rnd(-14, 14)], t: 0, T: .7, heavy: true });
      e.st = 'pull'; e.hd = Math.atan2(e.vy, e.vx); e.side = dx > 0 ? -1 : 1;
    }
  } else { // climb away; in the final attack, come round again
    steer(e, 230, -Math.PI / 2, 3.4, dt);
    if (e.loopy && e.y < -70) { e.st = 'approach'; e.t = 0; e.runs = (e.runs || 0) + 1; e.y = -60; e.x = rnd(40, W - 40); }
  }
}
function levelBomb(e, dt) {
  e.bT = (e.bT || 0) - dt;
  if (e.bT > 0 || e.y < 30 || e.y > H - 60) return;
  let tgt = null;
  for (const s of G.ships) if (!s.sunk && Math.abs(s.x - e.x) < 30 && s.y - e.y > 30 && s.y - e.y < 110) tgt = s;
  if (tgt) { e.bT = 2.2; for (let k = 0; k < 2; k++) G.bombs.push({ x: e.x, y: e.y, tx: tgt.x + rnd(-14, 14), ty: tgt.y + rnd(-10, 10), ship: tgt, t: 0, T: .9 + k * .12 }); return; }
  if (G.ships.length) return;
  const gy = e.y + 70, [fX, fD] = screenToGround(e.x, gy), onField = G.field && Math.abs(fX - TERR.AF_X) < 160 && Math.abs(fD - TERR.AF_D) < 110;
  if (G.field && !onField) return;
  if (onField && e.dropped) return;
  if (e.path === 'lowrun' || onField || (M && M.night)) { e.bT = rnd(.9, 1.6); if (onField) e.dropped = true; for (let k = 0; k < (onField ? 3 : 2); k++) G.bombs.push({ x: e.x, y: e.y, tx: e.x + rnd(-8, 8), ty: gy + k * 18, t: 0, T: .8 + k * .1 }); }
}
function updateBombs(dt) {
  for (const b of G.bombs) {
    b.t += dt;
    if (b.ship) { const o = b.off || [b.tx - b.ship.x, b.ty - b.ship.y]; b.off = o; b.tx = b.ship.x + o[0]; b.ty = b.ship.y + o[1]; } else b.ty += SCROLL * dt;
    if (b.t >= b.T) { b.done = true; impact(b); }
  }
  G.bombs = G.bombs.filter(b => !b.done);
}
function impact(b) {
  const x = b.tx, y = b.ty;
  if (b.ship && !b.ship.sunk && Math.abs(x - b.ship.x) < 9 && Math.abs(y - b.ship.y) < b.ship.L * .5) { hitShip(b.ship); explode(x, y, .7, true); Snd.boom(1); return; }
  const [gX, gD] = screenToGround(x, y);
  if (TERR.isWater(gX, gD, ROUTE.world)) { G.fx.push({ k: 'splash', x, y, vx: 0, vy: 0, t: 0, life: 1, r: 9, ground: true }); if (Snd.rate('spl', 120)) Snd.splash(); return; }
  G.decals.push({ x, y, r: rnd(3.5, 5.5) });
  G.fx.push({ k: 'flashb', x, y, vx: 0, vy: 0, t: 0, life: .2, r: 22, ground: true });
  for (let i = 0; i < 4; i++) G.fx.push({ k: 'smoke', x: x + rnd(-4, 4), y: y + rnd(-4, 4), vx: rnd(-10, 10), vy: rnd(-10, 10), t: 0, life: rnd(1.2, 2), r: rnd(5, 8), drag: 1, ground: true });
  if (M && M.night && Math.random() < .5) G.fx.push({ k: 'fire', x, y, vx: 0, vy: 0, t: 0, life: 3, r: 7, drag: 0, ground: true });
  if (Snd.rate('thud', 90)) Snd.tone(65, .35, 'sine', .14, 30);
  if (G.field) { const ax = gX - TERR.AF_X, ad = gD - TERR.AF_D; if (Math.abs(ax) < 160 && Math.abs(ad) < 116) { G.field.hp = Math.max(0, G.field.hp - (b.heavy ? 5 : 2.5)); G.field.flash = 1; } }
}
/* ---------- torpedoes: a dark streak under the water, and its wake ---------- */
function updateTorps(dt) {
  for (const t of G.torps) {
    t.t += dt; t.x += t.vx * dt; t.y += (t.vy || 0) * dt;
    for (const s of G.ships) if (!s.sunk && Math.abs(t.x - s.x) < s.B / 2 + 1 && Math.abs(t.y - s.y) < s.L * .5) {
      t.dead = true; hitShip(s);
      explode(t.x, t.y, .9, true); Snd.boom(2); G.fx.push({ k: 'splash', x: t.x, y: t.y, vx: 0, vy: 0, t: 0, life: 1.4, r: 16, ground: true }); break;
    }
  }
  G.torps = G.torps.filter(t => !t.dead && t.x > -30 && t.x < W + 30 && t.y > -40 && t.y < H + 40);
}
function drawTorps(k) {
  for (const t of G.torps) {
    const sp = Math.hypot(t.vx, t.vy || 0) || 1, ux = t.vx / sp, uy = (t.vy || 0) / sp, len = Math.min(70, t.t * 80), x0 = t.x - ux * len, y0 = t.y - uy * len, g = cx.createLinearGradient(x0 * k, y0 * k, t.x * k, t.y * k);
    g.addColorStop(0, 'rgba(236,244,246,0)'); g.addColorStop(1, 'rgba(236,244,246,.75)');
    cx.strokeStyle = g; cx.lineWidth = 2.4 * k; cx.beginPath(); cx.moveTo(x0 * k, y0 * k); cx.lineTo(t.x * k, t.y * k); cx.stroke();
    cx.save(); cx.translate((t.x + ux * 3) * k, (t.y + uy * 3) * k); cx.rotate(Math.atan2(uy, ux)); cx.fillStyle = 'rgba(20,26,30,.85)'; ell(cx, 0, 0, 4 * k, 1.3 * k); cx.fill(); cx.restore();
  }
}
/* ---------- the convoy ---------- */
function spawnConvoy() {
  const v = SCROLL - 1.5; // they sail the way we fly, a little slower
  G.ships = (M.camp === 'fra' ? [[146, 300, 'collier'], [214, 275, 'collier'], [146, 420, 'collier'], [214, 395, 'collier'], [180, 515, 'destroyer']] : M.camp === 'nor' ? [[146, 125, 'collier'], [214, 100, 'collier'], [146, 250, 'collier'], [214, 225, 'collier'], [180, 370, 'destroyer']] : [[110, 120, 'collier'], [235, 95, 'collier'], [110, 245, 'collier'], [235, 220, 'collier'], [172, 365, 'destroyer']])
    .map(([x, y, kind]) => ({ x, y, kind, v, L: kind === 'destroyer' ? 92 : 80, B: kind === 'destroyer' ? 12 : 16, hp: kind === 'destroyer' ? 5 : 4, max: kind === 'destroyer' ? 5 : 4, t: rnd(0, 5), sunk: false, sink: 0, flash: 0 }));
}
function hitShip(s) {
  s.hp--; s.flash = 1;
  if (s.hp <= 0 && !s.sunk) { s.sunk = true; explode(s.x, s.y, 1.3); if (G.mode === 'play' && G.ships.some(o => !o.sunk)) G.msg = { text: 'SHIP LOST', sub: G.ships.filter(o => !o.sunk).length + ' left', t: 1.4 }; }
}
function updateShips(dt) {
  for (const s of G.ships) {
    s.t += dt; s.y += (SCROLL - s.v) * dt; if (s.flash > 0) s.flash -= dt * 4;
    if (s.kind === 'destroyer') s.x += Math.sin(s.t * .4) * 6 * dt; // the escort zig-zags
    if (s.sunk) s.sink += dt;
    else if (s.hp < s.max && Math.random() < dt * (s.max - s.hp) * 5) G.fx.push({ k: 'plume', x: s.x + rnd(-3, 3), y: s.y + rnd(-6, 6), vx: rnd(8, 14), vy: rnd(-6, -2), t: 0, life: 2.6, r: rnd(3, 5), drag: .1, ground: true });
  }
}
function drawShip(s, k) { // our own ships: colliers and their destroyer, bow up the screen
  const a = s.sunk ? Math.max(0, 1 - s.sink / 4) : 1, L = s.L, B = s.B;
  cx.save(); cx.translate(s.x * k, s.y * k); cx.rotate(-Math.PI / 2); cx.scale(k, k);
  if (s.sunk) { cx.fillStyle = 'rgba(18,20,18,' + Math.min(.3, s.sink * .12) + ')'; ell(cx, 0, 0, L * .5 + Math.min(s.sink, 5) * 2, B * .9 + Math.min(s.sink, 5) * 1.5); cx.fill(); } // the oil
  cx.globalAlpha = a;
  if (!s.sunk) { // the wake streaming back down the screen, the bow wave
    const len = L * 1.3, w = B * 1.3, wk = cx.createLinearGradient(-L * .5, 0, -L * .5 - len, 0); wk.addColorStop(0, 'rgba(236,244,246,.42)'); wk.addColorStop(1, 'rgba(236,244,246,0)'); cx.fillStyle = wk;
    poly(cx, [-L * .45, -B * .42, -L * .5 - len, -w, -L * .5 - len, -w * .6, -L * .5, -B * .08, -L * .5, B * .08, -L * .5 - len, w * .6, -L * .5 - len, w, -L * .45, B * .42]); cx.fill();
    cx.strokeStyle = 'rgba(240,248,250,.6)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(L * .2, -B * .55); cx.quadraticCurveTo(L * .44, -B * .3, L * .5 + 1, 0); cx.quadraticCurveTo(L * .44, B * .3, L * .2, B * .55); cx.stroke();
  }
  cx.fillStyle = 'rgba(0,8,16,.3)'; cx.save(); cx.translate(-2.6, 2); hullPath(cx, L, B, .2, B * .42); cx.fill(); cx.restore();
  cx.restore();
  const sp = gaSprite('own_' + s.kind, L / 2 + 2, B / 2 + 2, k, s.kind === 'destroyer' ? c => paintDestroyer(c, L, B) : c => paintFreighter(c, L, B, { hull: '#4c5154', deck: '#6f6658', steel: '#7d7d76', house: '#c9c6bc', funnel: '#2c2a28', band: '#c8c2b0', hatch: '#5e5c4a' }));
  cx.save(); cx.translate(s.x * k, s.y * k); cx.rotate(-Math.PI / 2); cx.globalAlpha = a;
  cx.drawImage(sp.cv, -sp.hw * k, -sp.hh * k, 2 * sp.hw * k, 2 * sp.hh * k);
  if (s.flash > 0) { cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = s.flash * .5; cx.drawImage(sp.cv, -sp.hw * k, -sp.hh * k, 2 * sp.hw * k, 2 * sp.hh * k); }
  cx.restore();
}
/* ---------- the night: searchlights sweeping, flares, everything else dark ---------- */
function updateNight(dt) {
  if (!M || !M.night) return;
  // circles of searchlight drifting slowly across the sky, in from one side, out at the other
  while (G.lights.length < 4) {
    const fromSide = Math.random() < .5 ? -1 : 1, first = G.t < 1;
    G.lights.push({ sx: first ? rnd(40, W - 40) : fromSide < 0 ? -80 : W + 80, sy: first ? rnd(60, H - 120) : rnd(40, H * .65), vx: -fromSide * rnd(9, 18) * (first ? (Math.random() < .5 ? 1 : -1) : 1), vy: rnd(-6, 10), r: rnd(62, 84), ph: rnd(0, TAU) });
  }
  for (const L of G.lights) { L.sx += L.vx * dt; L.sy += L.vy * dt + Math.sin(G.t * .3 + L.ph) * 4 * dt; }
  G.lights = G.lights.filter(L => L.sx > -120 && L.sx < W + 120 && L.sy > -120 && L.sy < H + 120);
  for (const f of G.flares) { f.t += dt; f.y += SCROLL * .4 * dt; f.x += f.vx * dt; }
  G.flares = G.flares.filter(f => f.t < f.life);
}
function drawNight(k) {
  const d = V.dpr, w = cv.width, h = cv.height;
  if (!V.dark || V.dark.width !== w || V.dark.height !== h) V.dark = mkCanvas(w, h);
  const c = V.dark.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h);
  c.fillStyle = 'rgba(3,6,16,.84)'; c.fillRect(0, 0, w, h);
  c.setTransform(1, 0, 0, 1, V.ox * d, V.oy * d); c.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => { if (a <= 0) return; const g = c.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k); g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(.55, 'rgba(0,0,0,' + a * .6 + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect((x - r) * k, (y - r) * k, 2 * r * k, 2 * r * k); };
  for (const L of G.lights) { // a soft-edged disc of light
    const g = c.createRadialGradient(L.sx * k, L.sy * k, 0, L.sx * k, L.sy * k, L.r * k);
    g.addColorStop(0, 'rgba(0,0,0,.97)'); g.addColorStop(.78, 'rgba(0,0,0,.93)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; ell(c, L.sx * k, L.sy * k, L.r * k, L.r * k); c.fill();
  }
  for (const f of G.fx) if (f.k === 'fire' || f.k === 'flashb') hole(f.x, f.y, f.r * (f.k === 'flashb' ? 2.5 : 3.2), (1 - f.t / f.life) * .75);
  for (const f of G.flares) hole(f.x, f.y, 130, .92 * Math.min(1, (f.life - f.t) / 2));
  for (const m of G.fx) if (m.k === 'muzzle') hole(m.x, m.y, 26, .5);
  if (P.alive) hole(P.x, P.y, 70, .85);
  for (const wm of P.wing) hole(wm.x, wm.y, 40, .45);
  cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(V.dark, 0, 0); cx.restore();
  // the beams in the haze, the glare of the flares, the glow of exhausts
  cx.save(); cx.globalCompositeOperation = 'lighter';
  for (const L of G.lights) { // the cold blue-white of the light, brightest at its rim where the haze catches it
    const s2 = cx.createRadialGradient(L.sx * k, L.sy * k, L.r * .2 * k, L.sx * k, L.sy * k, L.r * k);
    s2.addColorStop(0, 'rgba(200,215,255,.05)'); s2.addColorStop(.82, 'rgba(200,215,255,.09)'); s2.addColorStop(.92, 'rgba(215,228,255,.16)'); s2.addColorStop(1, 'rgba(215,228,255,0)');
    cx.fillStyle = s2; ell(cx, L.sx * k, L.sy * k, L.r * k, L.r * k); cx.fill();
  }
  for (const f of G.flares) { const a = Math.min(1, (f.life - f.t) / 2), fl = .8 + Math.random() * .2; const g = cx.createRadialGradient(f.x * k, f.y * k, 0, f.x * k, f.y * k, 16 * k); g.addColorStop(0, 'rgba(255,250,220,' + a * fl + ')'); g.addColorStop(1, 'rgba(255,220,140,0)'); cx.fillStyle = g; ell(cx, f.x * k, f.y * k, 16 * k, 16 * k); cx.fill(); }
  for (const e of G.enemies) {
    if (e.wait > 0) continue;
    for (const [px, py] of PROPS[e.type] || []) { const ca = Math.cos(e.rot), sa = Math.sin(e.rot), lx = px * e.size + .06 * e.size * Math.sign(px || 1), ly = (py + .1) * e.size; const x = e.x + lx * ca - ly * sa, y = e.y + lx * sa + ly * ca; const g = cx.createRadialGradient(x * k, y * k, 0, x * k, y * k, 4 * k); g.addColorStop(0, 'rgba(255,170,80,.75)'); g.addColorStop(1, 'rgba(255,120,40,0)'); cx.fillStyle = g; ell(cx, x * k, y * k, 4 * k, 4 * k); cx.fill(); }
  }
  cx.restore();
}
const turretPos = (e, t) => { const c = Math.cos(e.rot), s = Math.sin(e.rot); return [e.x + (t.lx * c - t.ly * s) * e.size, e.y + (t.lx * s + t.ly * c) * e.size]; };
const armoured = e => e.turrets && e.turrets.some(t => t.hp > 0);
function damage(e, d, ammo) {
  if (e.hp <= 0) return; // already going down: do not count it twice
  if (ammo !== undefined && armoured(e) && ammo !== 'ap') { d *= .25; if (Snd.rate('arm', 90)) Snd.ping(); } // the gunners' armour turns most of it
  if (ammo === 'inc' && !(e.burn > 0) && Math.random() < .22) e.burn = 3.5; // incendiary: it catches fire
  e.hp -= d; e.flash = 1; G.hits++;
  if (e.hp > 0) { Snd.hit(); return; }
  G.kills++; G.score += TYPES[e.type].score;
  if (e.tgt && G.tgt) G.tgt.done++;
  if (e.type === 'v1') { // the warhead goes up: too close and it takes you with it
    explode(e.x, e.y, 2.2); G.flash = Math.max(G.flash, .3); if (Math.hypot(P.x - e.x, P.y - e.y) < 46) hurtPlayer(2); for (const w of P.wing) if (Math.hypot(w.x - e.x, w.y - e.y) < 46) hurtWingman(w);
  }
  explode(e.x, e.y, e.size / 50);
  // the wreck falls away, spinning, and crashes below
  G.fx.push({ k: 'wreck', type: e.type, x: e.x, y: e.y, vx: e.vx * .3, vy: e.vy * .3 - 10, rot: e.rot, spin: rnd(-3, 3), size: e.size, t: 0, life: e.size > 80 ? 2 : 1.4, drag: .8, ground: true });
  if (e.leader) { G.items.push({ k: 'pow', x: e.x, y: e.y, vx: 0, vy: 20, t: 0 }); for (let i = 0; i < 12; i++) G.items.push({ k: 'coin', x: e.x + rnd(-30, 30), y: e.y + rnd(-20, 20), vx: rnd(-70, 70), vy: rnd(-80, 10), t: 0 }); G.score += 2000; }
  for (let i = 0; i < TYPES[e.type].coins; i++) G.items.push({ k: 'coin', x: e.x + rnd(-12, 12), y: e.y + rnd(-12, 12), vx: rnd(-50, 50), vy: rnd(-60, 10), t: 0 });
  const gr = G.groups[e.g];
  if (gr) {
    gr.left--; gr.killed++;
    if (gr.left === 0 && gr.killed === gr.n && !gr.escaped) { // a whole formation shot down
      if (gr.red || e.g === 1) G.items.push({ k: 'pow', x: e.x, y: e.y, vx: 0, vy: 20, t: 0 });
      else if (gr.bombers && P.wing.length < 2) G.items.push({ k: 'wing', x: e.x, y: e.y, vx: 0, vy: 20, t: 0 });
      else if (P.hp < P.max && RNG() < (G.hard ? .18 : .35)) G.items.push({ k: 'repair', x: e.x, y: e.y, vx: 0, vy: 20, t: 0 });
      else for (let i = 0; i < 5; i++) G.items.push({ k: 'coin', x: e.x + rnd(-14, 14), y: e.y + rnd(-14, 14), vx: rnd(-60, 60), vy: rnd(-70, 0), t: 0 });
    }
  }
  if (e.type === 'he111' && RNG() < (G.hard ? .1 : .25) && P.hp < P.max) G.items.push({ k: 'repair', x: e.x, y: e.y, vx: 0, vy: 20, t: 0 });
  if (e.type === 'bf110') { const r = RNG(); if (r < .3) G.items.push({ k: 'strike', x: e.x, y: e.y, vx: 0, vy: 20, t: 0 }); else if (r < .55) G.items.push({ k: 'roll', x: e.x, y: e.y, vx: 0, vy: 20, t: 0 }); }
}
function explode(x, y, k, quiet) {
  G.shake = Math.max(G.shake, .2 + k * .2); if (!quiet) Snd.boom(k > 1.6 ? 2 : 1);
  G.fx.push({ k: 'flashb', x, y, vx: 0, vy: 0, t: 0, life: .14, r: 34 * k });
  for (let i = 0; i < 16 * k; i++) G.fx.push({ k: 'fire', x: x + rnd(-8, 8) * k, y: y + rnd(-8, 8) * k, vx: rnd(-90, 90) * k, vy: rnd(-90, 90) * k, t: 0, life: rnd(.35, .75), r: rnd(6, 12) * k, drag: 3 });
  for (let i = 0; i < 10 * k; i++) G.fx.push({ k: 'smoke', x: x + rnd(-10, 10) * k, y: y + rnd(-10, 10) * k, vx: rnd(-40, 40) * k, vy: rnd(-40, 40) * k, t: 0, life: rnd(.8, 1.6), r: rnd(8, 14) * k, drag: 1.5, ground: true });
  for (let i = 0; i < 8 * k; i++) G.fx.push({ k: 'debris', x, y, vx: rnd(-170, 170), vy: rnd(-170, 170), t: 0, life: rnd(.6, 1.1), r: rnd(2, 4), drag: 1, rot: rnd(0, TAU) });
  G.fx.push({ k: 'ring', x, y, vx: 0, vy: 0, t: 0, life: .4, r: 30 * k });
}
function crash(x, y, size) { // a wreck reaches the ground: a splash at sea, a burst of fire on land
  if (groundAt(y, x) === 'sea') { G.fx.push({ k: 'splash', x, y, vx: 0, vy: 0, t: 0, life: 1.2, r: size * .35, ground: true }); Snd.splash(); }
  else { G.fx.push({ k: 'flashb', x, y, vx: 0, vy: 0, t: 0, life: .22, r: size * .5, ground: true }); for (let i = 0; i < 6; i++) G.fx.push({ k: 'smoke', x: x + rnd(-8, 8), y: y + rnd(-8, 8), vx: rnd(-15, 15), vy: rnd(-15, 15), t: 0, life: rnd(1.5, 2.5), r: rnd(6, 10), drag: 1, ground: true }); Snd.tone(70, .3, 'sine', .12, 35); }
}
function groundAt(y, x) { // what lies under a point on screen
  const [gX, gD] = screenToGround(x == null ? W / 2 : x, y);
  return TERR.isWater(gX, gD, ROUTE.world) ? 'sea' : 'land';
}
function nearestTarget(x, y) {
  let best = null, bd = 1e9;
  for (const e of G.enemies) { if (e.wait > 0 || e.y < -20) continue; const d = Math.hypot(e.x - x, e.y - y) + (e.y > y ? 200 : 0); if (d < bd) { bd = d; best = [e.x, e.y]; } }
  const B = G.boss;
  if (B && !B.dying) for (const p of B.parts) { if (p.dead || p.phase !== B.phase) continue; const [px, py] = bossPt(B, p.lx, p.ly); const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = [px, py]; } }
  return best;
}
function updateBullets(dt, playing) {
  for (const b of G.pb) {
    if (b.k === 'h') { // homing rockets turn towards the nearest target
      const t = nearestTarget(b.x, b.y);
      if (t) { let d = Math.atan2(t[1] - b.y, t[0] - b.x) - b.a; d = Math.atan2(Math.sin(d), Math.cos(d)); b.a += clamp(d, -4.5 * dt, 4.5 * dt); }
      b.sp = Math.min(440, b.sp + 500 * dt); b.vx = Math.cos(b.a) * b.sp; b.vy = Math.sin(b.a) * b.sp;
    } else if (b.k === 'r') { b.vy = Math.max(-560, b.vy - 700 * dt); b.vx *= 1 - 3 * dt; }
    if (b.k !== 'b' && Math.random() < dt * 40) G.fx.push({ k: 'smoke', x: b.x, y: b.y + 6, vx: rnd(-6, 6), vy: 0, t: 0, life: .5, r: rnd(2, 3.5), drag: .5, ground: true });
    b.x += b.vx * dt; b.y += b.vy * dt;
  }
  for (const b of G.pb) {
    if (b.dead) continue;
    for (const e of G.enemies) {
      if (e.wait > 0 || e.hp <= 0) continue;
      const big = e.type === 'he111' || e.type === 'bf110' || e.type === 'do17' || e.type === 'ju88', r = e.size * .4;
      if (e.turrets) { let hitT = false; for (const t of e.turrets) { if (t.hp <= 0) continue; const [tx, ty] = turretPos(e, t); if (Math.hypot(b.x - tx, b.y - ty) < 7) { t.hp -= b.d; t.flash = 1; hitT = true; G.hits++; if (t.hp <= 0) { explode(tx, ty, .45); G.score += 150; } else Snd.hit(); break; } } if (hitT && b.ammo !== 'ap') { b.dead = true; break; } }
      if (Math.abs(b.x - e.x) < r && Math.abs(b.y - e.y) < r * (big ? .55 : .7)) {
        b.dead = true; damage(e, b.d, b.ammo || 'std');
        if (b.k !== 'b') explode(b.x, b.y, .35, true);
        G.fx.push({ k: 'spark', x: b.x, y: b.y, vx: rnd(-60, 60), vy: rnd(-80, 10), t: 0, life: .18, r: 2, drag: 4 });
        break;
      }
    }
    if (!b.dead && G.boss && hitBoss(b)) { b.dead = true; if (b.k !== 'b') explode(b.x, b.y, .4, true); }
    if (!b.dead) for (const t of G.torps) if (!t.dead && Math.abs(b.x - t.x) < 7 && Math.abs(b.y - t.y) < 12) { t.dead = b.dead = true; G.score += 50; G.fx.push({ k: 'splash', x: t.x, y: t.y, vx: 0, vy: 0, t: 0, life: .8, r: 7, ground: true }); Snd.hit(); break; }
    if (!b.dead && G.gnd.length && hitGround(b)) { b.dead = true; if (b.k !== 'b') explode(b.x, b.y, .4, true); }
  }
  G.pb = G.pb.filter(b => !b.dead && b.y > -30 && b.x > -30 && b.x < W + 30 && b.y < H + 30);
  for (const b of G.eb) {
    b.t += dt;
    if (b.k === 'rocket') { // a heavy rocket: slow off the rail, then faster, trailing smoke
      const sp = Math.hypot(b.vx, b.vy), ns = Math.min(b.max || 330, sp + (b.acc || 220) * dt); b.vx *= ns / sp; b.vy *= ns / sp;
      if (Math.random() < dt * 45) G.fx.push({ k: 'smoke', x: b.x - b.vx * .02, y: b.y - b.vy * .02, vx: rnd(-6, 6), vy: rnd(-6, 6), t: 0, life: .7, r: rnd(2.5, 4), drag: .5, ground: true });
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.life && b.t > b.life) { b.dead = true; continue; }
    if (b.T && b.t >= b.T) { // a shell at the end of its flight: it bursts into splinters
      b.dead = true; explode(b.x, b.y, .5, true); G.fx.push({ k: 'puff', x: b.x, y: b.y, vx: 0, vy: SCROLL * .4, t: 0, life: 1.6, r: 10, drag: .3 });
      for (let i = 0; i < 8; i++) shoot(b.x, b.y, i / 8 * TAU + rnd(0, .4), 110, { r: 3, k: 'frag', life: .9 });
      if (playing && Math.hypot(P.x - b.x, P.y - b.y) < 16) hurtPlayer(b.dmg || 1);
      continue;
    }
    if (playing && P.rollT <= 0 && P.inv <= 0 && Math.hypot(b.x - P.x, b.y - P.y) < b.r + 5) { b.dead = true; hurtPlayer(b.dmg || 1); if (b.k === 'shell' || b.k === 'rocket') explode(b.x, b.y, .5, true); continue; }
    if (playing) for (const w of P.wing) if (w.inv <= 0 && Math.hypot(b.x - w.x, b.y - w.y) < b.r + 6) { b.dead = true; hurtWingman(w); break; }
  }
  G.eb = G.eb.filter(b => !b.dead && b.y < H + 20 && b.y > -40 && b.x > -40 && b.x < W + 40);
}
function updateItems(dt, playing) {
  for (const it of G.items) {
    it.t += dt;
    const d = Math.hypot(P.x - it.x, P.y - it.y);
    if (playing && d < P.magnet) { // close by: it flies straight into the plane, faster the nearer it gets
      const sp = (300 + (P.magnet - d) * 6) * dt, m = Math.min(d, sp) / Math.max(d, .001);
      it.x += (P.x - it.x) * m; it.y += (P.y - it.y) * m; it.vx = 0; it.vy = 0;
    } else { it.vx *= 1 - 2 * dt; it.vy += ((it.k === 'coin' ? 60 : 45) - it.vy) * 2 * dt; it.x += it.vx * dt; it.y += it.vy * dt; }
    if (playing && Math.hypot(P.x - it.x, P.y - it.y) < 24) {
      it.dead = true;
      if (it.k === 'coin') { G.coinsRun++; G.score += 10; Snd.coin(); }
      else {
        Snd.pickup();
        const NAMES = ['', 'GUNS', 'TWIN GUNS', 'TRIPLE GUNS', 'FAN OF FIVE', 'ROCKETS', 'HOMING ROCKETS'];
        if (it.k === 'pow') { if (P.gun < GUN_MAX) { P.gun++; G.msg = { text: NAMES[P.gun], sub: '', t: 1.4 }; } else { G.score += 2000; G.msg = { text: '+2000', sub: '', t: 1.6 }; } }
        if (it.k === 'repair') { P.hp = Math.min(P.max, P.hp + 1); G.msg = { text: 'REPAIRED', sub: '', t: 1.6 }; }
        if (it.k === 'roll') { P.rolls = Math.min(5, P.rolls + 1); G.msg = { text: '+1 ROLL', sub: '', t: 1.6 }; }
        if (it.k === 'wing') { addWingmen(); G.msg = { text: 'WINGMEN', sub: '', t: 1.6 }; }
        if (it.k === 'strike') { P.strikes = Math.min(3, P.strikes + 1); G.msg = { text: '+1 SQUADRON CALL', sub: '', t: 1.6 }; }
      }
    }
  }
  G.items = G.items.filter(i => !i.dead && i.y < H + 30);
}

/* ---------- drawing ---------- */
// the ground comes in strips of 640 units, painted by the terrain a few rows at a time so play never stutters
function paintRes() { return clamp(V.s * V.dpr * .5, .8, 1.25); }
function job(i) {
  if (!V.jobs[i]) V.jobs[i] = TERR.start(i, V.gw, paintRes(), ROUTE);
  return V.jobs[i];
}
function chunk(i, now) { // now: it is needed this frame, so finish it
  const j = job(i);
  if (!j.done && now) while (!TERR.step(j, 200));
  if (j.done && !V.fires[i]) V.fires[i] = j.fires;
  if (j.done && !j.full) { // scale it up once, to screen resolution, so each frame only copies it
    const k = V.s * V.dpr, f = mkCanvas(V.gw * k, H * k + 2), fc = f.getContext('2d'); // 2 px taller, so strips overlap and never show a gap
    fc.imageSmoothingEnabled = true; fc.imageSmoothingQuality = 'high'; fc.drawImage(j.cv, 0, 0, f.width, f.height); j.full = f; j.cv = null;
  }
  for (const kk in V.jobs) if (+kk < i - 3) { delete V.jobs[kk]; delete V.fires[kk]; }
  return j.done ? j.full : null;
}
function prepaint(i) { // spend about 3 ms of each frame on the strips ahead
  const t0 = performance.now();
  for (let n = i; n <= i + 1; n++) { const j = job(n); while (!j.done && performance.now() - t0 < 3) TERR.step(j, 2); if (!j.done) return; }
}
// fires burning in London send up smoke that drifts away on the wind
function groundFires(dt) {
  const i0 = Math.floor(G.dist / H), off = (V.gw - W) / 2;
  for (let i = Math.max(0, i0 - 1); i <= i0 + 1; i++) {
    const F = V.fires[i]; if (!F) continue;
    const y0 = H - (i + 1) * H + G.dist;
    for (const [fx, fy] of F) {
      const x = fx - off, y = y0 + fy;
      if (y < -60 || y > H + 20 || x < -40 || x > W + 40) continue;
      if (Math.random() < dt * 5) G.fx.push({ k: 'plume', x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: rnd(10, 18), vy: rnd(-10, -4), t: 0, life: rnd(3, 4.5), r: rnd(5, 8), drag: .1, ground: true });
      if (Math.random() < dt * 9) G.fx.push({ k: 'fire', x: x + rnd(-4, 4), y: y + rnd(-3, 3), vx: 0, vy: 0, t: 0, life: rnd(.25, .5), r: rnd(3, 6), drag: 0, ground: true });
    }
  }
}
// barrage balloons over London, floating between the ground and us
function balloons(dt) {
  if (G.mode === 'play' && TERR.urban(W / 2, routeD(0), ROUTE.world) > .55 && G.balloonT !== undefined) { G.balloonT -= dt; if (G.balloonT <= 0) { G.balloonT = rnd(2.5, 4.5); G.balloons.push({ x: rnd(10, W - 10), y: -60, rot: rnd(-.5, .5), t: rnd(0, 6) }); } }
  for (const b of G.balloons) { b.y += SCROLL * 1.12 * dt; b.t += dt; }
  G.balloons = G.balloons.filter(b => b.y < H + 120);
}
function drawBalloon(b, k0) {
  const sway = Math.sin(b.t * .7) * .06, x = b.x * k0, y = b.y * k0, k = k0 * 1.8;
  // the cable down to its winch on the ground, and its shadow there
  cx.strokeStyle = 'rgba(30,30,30,.35)'; cx.lineWidth = .5 * k; cx.beginPath(); cx.moveTo(x, y + 6 * k); cx.lineTo(x + 34 * k, y + 52 * k); cx.stroke();
  cx.fillStyle = 'rgba(14,18,12,.22)'; cx.save(); cx.translate(x + 40 * k, y + 56 * k); cx.rotate(b.rot + sway); ell(cx, 0, 0, 5 * k, 11 * k); cx.fill(); cx.restore();
  cx.save(); cx.translate(x, y); cx.rotate(b.rot + sway);
  const gr = cx.createLinearGradient(-6 * k, 0, 6 * k, 0); gr.addColorStop(0, '#e4e6e2'); gr.addColorStop(.45, '#b8bcb8'); gr.addColorStop(1, '#6e726e');
  // the three fins at the tail
  cx.fillStyle = '#9a9e9a'; for (const s of [-1, 1]) { cx.beginPath(); cx.ellipse(s * 4.6 * k, 9 * k, 3 * k, 4.6 * k, s * .5, 0, TAU); cx.fill(); }
  cx.fillStyle = '#868a86'; cx.beginPath(); cx.ellipse(0, 11 * k, 1.6 * k, 4.2 * k, 0, 0, TAU); cx.fill();
  cx.fillStyle = gr; ell(cx, 0, 0, 5.6 * k, 12 * k); cx.fill();
  cx.strokeStyle = 'rgba(0,0,0,.18)'; cx.lineWidth = .3 * k; for (let t = -8; t <= 8; t += 4) { cx.beginPath(); cx.moveTo(-5.4 * k, t * k); cx.quadraticCurveTo(0, (t + 1.4) * k, 5.4 * k, t * k); cx.stroke(); }
  cx.fillStyle = 'rgba(255,255,255,.5)'; ell(cx, -2.2 * k, -5 * k, 1.2 * k, 4 * k); cx.fill();
  cx.restore();
}
const PROPS = { spitfire: [[0, -.45, .13]], bf109: [[0, -.46, .12]], ju87: [[0, -.44, .14]], he111: [[-.17, -.2, .07], [.17, -.2, .07]], bf110: [[-.19, -.235, .08], [.19, -.235, .08]], do17: [[-.16, -.215, .07], [.16, -.215, .07]], ju88: [[-.17, -.245, .075], [.17, -.245, .075]], fw200: [[-.27, -.16, .045], [-.13, -.16, .045], [.13, -.16, .045], [.27, -.16, .045]], fw190: [[0, -.45, .13]], ar196: [[0, -.44, .13]], spitfire5: [[0, -.45, .13]], spitfire9: [[0, -.46, .13]], hurricane: [[0, -.44, .13]], c202: [[0, -.45, .12]], sm79: [[0, -.42, .06], [-.2, -.2, .06], [.2, -.2, .06]], ju52: [[0, -.43, .06], [-.21, -.2, .06], [.21, -.2, .06]], me323: [-.36, -.24, -.12, .12, .24, .36].map(x => [x, -.2, .035]) };
function drawPlane(type, x, y, size, rot, bank, alpha, alt, flash, scale) {
  const k = V.s * V.dpr, sp = planeSprite(type, Math.round(size * k)), w = size * k, sc = scale || 1;
  cx.save(); cx.globalAlpha = .28 * (alpha == null ? 1 : alpha);
  cx.translate((x + 14 * alt) * k, (y + 22 * alt) * k); cx.rotate(rot); cx.scale((1 - Math.abs(bank) * .25) * .8 * sc, .8 * sc);
  cx.drawImage(sp.shadow, -w / 2, -w / 2, w, w); cx.restore();
  cx.save(); cx.globalAlpha = alpha == null ? 1 : alpha;
  cx.translate(x * k, y * k); cx.rotate(rot); cx.scale((1 - Math.abs(bank) * .25) * sc, sc);
  cx.drawImage(sp.img, -w / 2, -w / 2, w, w);
  if (flash > 0) { cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = Math.min(1, flash) * .55; cx.drawImage(sp.img, -w / 2, -w / 2, w, w); cx.globalCompositeOperation = 'source-over'; }
  cx.globalAlpha = .3 * (alpha == null ? 1 : alpha); cx.fillStyle = '#e8e8e0';
  for (const [px, py, r] of PROPS[type] || []) { ell(cx, px * w, py * w, r * w, w * .016); cx.fill(); }
  cx.restore();
}
function cloud(c, sh) {
  const k = V.s * V.dpr, key = 'cl' + c.seed;
  if (!V[key] || V[key].k !== k) { const cvs = mkCanvas(300 * k, 160 * k); paintCloud(cvs.getContext('2d'), 300 * k, 160 * k, c.seed + 1); V[key] = { c: cvs, k }; }
  const img = V[key].c;
  if (sh) { cx.save(); cx.globalAlpha = .12; cx.filter = 'brightness(0)'; cx.drawImage(img, (c.x - c.w / 2 + 40) * k, (c.y - c.h / 2 + 60) * k, c.w * k, c.h * k); cx.restore(); }
  else cx.drawImage(img, (c.x - c.w / 2) * k, (c.y - c.h / 2) * k, c.w * k, c.h * k);
}
function drawBoss(k) {
  const B = G.boss; if (!B || B.gone) return;
  const sc = B.dying ? Math.max(.35, 1 - B.dying * .2) : 1, rot = Math.PI + (B.rotD || 0);
  drawPlane(B.def.sprite, B.x, B.y, B.S, rot, 0, 1, 2.2, 0, sc);
  cx.save(); cx.translate(B.x * k, B.y * k); cx.rotate(rot); cx.scale(sc, sc);
  const L = B.S * k;
  for (const e of B.engines) if (e.fire > 0) { cx.fillStyle = 'rgba(20,16,12,.7)'; ell(cx, e.x * L, (B.def.engY || -.07) * L, .03 * L, .08 * L); cx.fill(); }
  for (const p of B.parts) {
    const x = p.lx * L, y = p.ly * L, live = !p.dead && p.phase === B.phase, pul = live ? .5 + .5 * Math.sin(G.t * 6) : 0;
    if (p.k === 'bomb') {
      if (p.dead) { cx.fillStyle = 'rgba(15,12,10,.75)'; ell(cx, x, y, .03 * L, .045 * L); cx.fill(); continue; }
      cx.fillStyle = '#2f3a33'; rr(cx, x - .012 * L, y - .04 * L, .024 * L, .08 * L, .012 * L); cx.fill();
      cx.fillStyle = '#c8b04a'; cx.fillRect(x - .012 * L, y - .02 * L, .024 * L, .006 * L);
      cx.fillStyle = '#26302a'; cx.fillRect(x - .018 * L, y + .03 * L, .036 * L, .012 * L);
    }
    if (p.k === 'turret') {
      if (p.dead) { cx.fillStyle = 'rgba(15,12,10,.8)'; ell(cx, x, y, .03 * L, .03 * L); cx.fill(); continue; }
      cx.fillStyle = '#2a332b'; ell(cx, x, y, .028 * L, .028 * L); cx.fill();
      const g = cx.createRadialGradient(x - .008 * L, y - .008 * L, 1, x, y, .022 * L); g.addColorStop(0, '#cfe7f0'); g.addColorStop(1, '#3d6070'); cx.fillStyle = g; ell(cx, x, y, .02 * L, .02 * L); cx.fill();
      // its guns point at you (the sprite is turned, so take that off the aim)
      cx.save(); cx.translate(x, y); cx.rotate(p.aim - rot); cx.fillStyle = '#16181a';
      cx.fillRect(.01 * L, -.006 * L, .05 * L, .004 * L); cx.fillRect(.01 * L, .002 * L, .05 * L, .004 * L); cx.restore();
    }
    if (p.k === 'eng') { // an engine to knock out: its cowling glows while it is the target
      if (p.dead) continue;
    }
    if (p.k === 'core' && B.phase === 3 && !p.dead && B.def.bay) { // the bomb bay is open
      cx.fillStyle = '#0d0f0e'; rr(cx, -.03 * L, -.02 * L, .06 * L, .2 * L, .01 * L); cx.fill();
      cx.strokeStyle = 'rgba(255,140,60,' + (.3 + pul * .4) + ')'; cx.lineWidth = .004 * L; cx.stroke();
    }
    if (live && p.flash > 0) { cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgba(255,240,200,' + p.flash * .6 + ')'; ell(cx, x, y, .035 * L, .035 * L); cx.fill(); cx.globalCompositeOperation = 'source-over'; }
    if (live && p.k !== 'core') { cx.strokeStyle = 'rgba(255,90,60,' + (.25 + pul * .45) + ')'; cx.lineWidth = .004 * L; ell(cx, x, y, (p.r + 3) / B.S * L, (p.r + 3) / B.S * L); cx.stroke(); } // live targets glow
  }
  cx.restore();
}
// a sandstorm: the air thick with dust, you can see only what is close to you
function drawStorm(k) {
  const S = G.storm, a = Math.min(1, S.t / 2.5, (S.T - S.t) / 2.5);
  if (a <= 0) return;
  const g = cx.createRadialGradient(P.x * k, P.y * k, 40 * k, P.x * k, P.y * k, 210 * k);
  g.addColorStop(0, 'rgba(196,160,104,' + a * .15 + ')'); g.addColorStop(1, 'rgba(190,152,98,' + a * .82 + ')');
  cx.fillStyle = g; cx.fillRect(-20 * k, -20 * k, (W + 40) * k, (H + 40) * k);
  cx.strokeStyle = 'rgba(230,206,160,' + a * .28 + ')'; cx.lineWidth = 1.2 * k; cx.beginPath();
  for (let i = 0; i < 40; i++) { const y = (i * 53 + G.t * 30) % H, x = ((i * 97 + G.t * 420) % (W + 120)) - 60; cx.moveTo(x * k, y * k); cx.lineTo((x + 40) * k, (y + 4) * k); } cx.stroke();
}
function vignette() {
  const w = W * V.s * V.dpr, h = H * V.s * V.dpr;
  if (!V.vig) { const c = mkCanvas(w, h), g = c.getContext('2d'), gr = g.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, h * .75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,8,4,.42)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); V.vig = c; }
  return V.vig;
}
function render() {
  const k = V.s * V.dpr, d = V.dpr;
  cx.setTransform(1, 0, 0, 1, 0, 0);
  cx.fillStyle = '#0d1114'; cx.fillRect(0, 0, cv.width, cv.height);
  const sx = G.shake > 0 ? (Math.random() - .5) * G.shake * 10 : 0, sy = G.shake > 0 ? (Math.random() - .5) * G.shake * 10 : 0;
  cx.setTransform(1, 0, 0, 1, (V.ox + sx) * d, (V.oy + sy) * d);
  const off = (V.gw - W) / 2, i0 = Math.floor(G.dist / H);
  if (orbiting()) {
    const j = orbitJob(), [ox, oy] = orbitC();
    if (j.done) { cx.save(); cx.translate(ox * k, oy * k); cx.rotate(G.ang); cx.imageSmoothingEnabled = true; cx.drawImage(j.cv, -ORBIT_SIZE / 2 * k, -ORBIT_SIZE / 2 * k, ORBIT_SIZE * k, ORBIT_SIZE * k); cx.restore(); }
    else { const t0 = performance.now(); while (!j.done && performance.now() - t0 < 8) TERR.step(j, 3); }
  } else for (let i = i0 - 1; i <= i0 + 2; i++) { const y = Math.round((H - (i + 1) * H + G.dist) * k); if (y > cv.height - V.oy * d + 20 || y + H * k < -V.oy * d - 20) continue; cx.drawImage(chunk(i, true), Math.round(-off * k), y); }
  if (!orbiting()) prepaint(i0 + 1);
  for (const f of G.fx) {
    if (f.k !== 'splash') continue; const a = 1 - f.t / f.life;
    cx.strokeStyle = 'rgba(235,245,250,' + a * .8 + ')'; cx.lineWidth = 3 * k * a; ell(cx, f.x * k, f.y * k, f.r * (1 + f.t * 2) * k, f.r * (1 + f.t * 2) * .7 * k); cx.stroke();
    cx.fillStyle = 'rgba(240,248,252,' + a * .5 + ')'; ell(cx, f.x * k, f.y * k, f.r * .6 * k, f.r * .4 * k); cx.fill();
  }
  for (const dc of G.decals) { cx.fillStyle = 'rgba(52,40,28,.75)'; ell(cx, dc.x * k, dc.y * k, dc.r * k, dc.r * .9 * k); cx.fill(); cx.strokeStyle = 'rgba(170,150,110,.5)'; cx.lineWidth = 1.2 * k; cx.stroke(); }
  drawGround(k);
  for (const s of G.ships) drawShip(s, k);
  drawTorps(k);
  for (const f of G.fx) if (f.k === 'dust') { const q = f.t / f.life, a = (1 - q) * Math.min(1, q * 6), r = f.r * (1 + q * 1.6); cx.fillStyle = ROUTE.world === 'desert' ? 'rgba(214,190,146,' + a * .5 + ')' : 'rgba(170,160,130,' + a * .38 + ')'; ell(cx, f.x * k, f.y * k, r * k, r * k); cx.fill(); }
  for (const f of G.fx) if (f.k === 'smog') { const q = f.t / f.life, a = Math.min(1, q * 5) * (1 - q), r = f.r * (1 + q * 2.2); const g = cx.createRadialGradient(f.x * k, f.y * k, 0, f.x * k, f.y * k, r * k); g.addColorStop(0, 'rgba(214,214,206,' + a * .72 + ')'); g.addColorStop(.6, 'rgba(200,200,192,' + a * .45 + ')'); g.addColorStop(1, 'rgba(200,200,192,0)'); cx.fillStyle = g; ell(cx, f.x * k, f.y * k, r * k, r * k); cx.fill(); }
  const night = M && M.night && G.mode !== 'title';
  if (night) cx.globalAlpha = .35;
  for (const c of G.clouds) cloud(c, true);
  cx.globalAlpha = 1;
  cx.save(); cx.globalAlpha = night ? .18 : .55; for (const c of G.clouds) cloud(c, false); cx.restore();
  for (const f of G.fx) if (f.k === 'plume') { const q = f.t / f.life, a = Math.min(1, q * 6) * (1 - q); cx.fillStyle = 'rgba(48,44,40,' + a * .42 + ')'; ell(cx, f.x * k, f.y * k, f.r * (1 + q * 3) * k, f.r * (1 + q * 3) * k); cx.fill(); }
  for (const b of G.balloons) drawBalloon(b, k);
  for (const f of G.fx) if (f.k === 'smoke' && f.ground) { const a = 1 - f.t / f.life; cx.fillStyle = 'rgba(58,56,54,' + a * .38 + ')'; ell(cx, f.x * k, f.y * k, f.r * (1 + f.t) * k, f.r * (1 + f.t) * k); cx.fill(); }
  // falling wrecks, below the planes still flying
  for (const f of G.fx) if (f.k === 'wreck') { const q = Math.min(1, f.t / f.life); drawPlane(f.type, f.x, f.y, f.size, f.rot, 0, 1 - q * .3, 1 - q, 0, 1 - q * .55); }
  for (const it of G.items) drawItem(it, k);
  for (const b of G.bombs) { const q = b.t / b.T, x = lerp(b.x, b.tx, q), y = lerp(b.y, b.ty, q), sc = 1 - q * .6; cx.fillStyle = 'rgba(0,0,0,.25)'; ell(cx, (x + 6 * (1 - q)) * k, (y + 8 * (1 - q)) * k, 1.6 * sc * k, 3 * sc * k); cx.fill(); cx.fillStyle = '#26282a'; ell(cx, x * k, y * k, 1.8 * sc * k, 3.6 * sc * k); cx.fill(); }
  drawBoss(k);
  for (const e of G.enemies) {
    if (e.wait > 0) { // warning: something is coming up from behind
      const a = .5 + .5 * Math.sin(G.t * 14); cx.fillStyle = 'rgba(255,80,50,' + a + ')';
      cx.beginPath(); cx.moveTo(e.x * k, (H - 34) * k); cx.lineTo((e.x - 10) * k, (H - 22) * k); cx.lineTo((e.x + 10) * k, (H - 22) * k); cx.closePath(); cx.fill();
      continue;
    }
    drawPlane(e.type, e.x, e.y, e.size, e.rot, 0, 1, e.alt != null ? e.alt : e.size > 70 ? 1.2 : 1, e.flash);
    if (e.turrets) for (const t of e.turrets) {
      const [tx, ty] = turretPos(e, t);
      if (t.hp <= 0) { cx.fillStyle = 'rgba(18,14,10,.85)'; ell(cx, tx * k, ty * k, 4.2 * k, 4.2 * k); cx.fill(); continue; }
      cx.fillStyle = '#23292a'; ell(cx, tx * k, ty * k, 5 * k, 5 * k); cx.fill();
      const gg = cx.createRadialGradient((tx - 1.3) * k, (ty - 1.3) * k, .3 * k, tx * k, ty * k, 3.8 * k); gg.addColorStop(0, '#d6ecf4'); gg.addColorStop(1, '#3d6070'); cx.fillStyle = gg; ell(cx, tx * k, ty * k, 3.6 * k, 3.6 * k); cx.fill();
      cx.save(); cx.translate(tx * k, ty * k); cx.rotate(t.aim); cx.fillStyle = '#141618'; cx.fillRect(2 * k, -1.3 * k, 7 * k, .9 * k); cx.fillRect(2 * k, .4 * k, 7 * k, .9 * k); cx.restore();
      if (t.flash > 0) { cx.fillStyle = 'rgba(255,240,200,' + t.flash * .7 + ')'; ell(cx, tx * k, ty * k, 5 * k, 5 * k); cx.fill(); }
      cx.strokeStyle = 'rgba(255,90,60,' + (.35 + .35 * Math.sin(G.t * 6)) + ')'; cx.lineWidth = .9 * k; ell(cx, tx * k, ty * k, 6.5 * k, 6.5 * k); cx.stroke();
    }
  }
  if (G.mode === 'title') for (const [fx, fy] of [[0, 0], [-46, 34], [46, 34]]) drawPlane('spitfire', W / 2 + fx + Math.sin(G.t * .7 + fx) * 4, H * .74 + fy + Math.sin(G.t * .9 + fy) * 3, 56, 0, Math.sin(G.t * .5 + fx) * .12, 1, 1.6, 0);
  if (G.mode !== 'title') for (const w of P.wing) drawPlane(P.plane || 'spitfire', w.x, w.y, 42, 0, P.bank, w.inv > 0 && Math.floor(G.t * 16) % 2 ? .45 : 1, 1.4, w.flash);
  for (const f of G.friends) drawPlane(P.plane || 'spitfire', f.x, f.y, 50, 0, 0, 1, 1.8, 0);
  if (P.alive && G.mode !== 'title') {
    const rollK = P.rollT > 0 ? Math.cos((1 - P.rollT / .9) * TAU) : 1;
    const blink = P.inv > 0 && P.rollT <= 0 && Math.floor(G.t * 16) % 2;
    drawPlane(P.plane || 'spitfire', P.x, P.y, 56, 0, P.rollT > 0 ? 1 - Math.abs(rollK) : P.bank, blink ? .45 : 1, P.rollT > 0 ? 2 : 1.4, 0, P.rollT > 0 ? 1 + .15 * Math.sin((1 - P.rollT / .9) * Math.PI) : 1);
  }
  if (night) drawNight(k);
  drawFlakMarks(k);
  if (G.storm) drawStorm(k);
  for (const f of G.fx) if (f.k === 'puff') { const q = f.t / f.life, a = (1 - q) * Math.min(1, q * 8); cx.fillStyle = 'rgba(28,24,22,' + a * .55 + ')'; ell(cx, f.x * k, f.y * k, f.r * (1 + q * 1.2) * k, f.r * (1 + q * 1.2) * k); cx.fill(); if (q < .15) { cx.fillStyle = 'rgba(255,150,60,' + (1 - q / .15) * .7 + ')'; ell(cx, f.x * k, f.y * k, f.r * .5 * k, f.r * .5 * k); cx.fill(); } }
  // bullets: glowing tracers, rockets with flame
  cx.lineCap = 'round';
  cx.globalCompositeOperation = 'lighter';
  for (const b of G.pb) {
    if (b.k === 'c') { cx.strokeStyle = 'rgba(255,140,60,.45)'; cx.lineWidth = 7 * k; cx.beginPath(); cx.moveTo(b.x * k, b.y * k); cx.lineTo(b.x * k, (b.y + 14) * k); cx.stroke(); cx.strokeStyle = 'rgba(255,230,170,.95)'; cx.lineWidth = 3 * k; cx.stroke(); continue; }
    if (b.k !== 'b') continue;
    cx.strokeStyle = b.ammo === 'inc' ? 'rgba(255,120,60,.4)' : b.ammo === 'ap' ? 'rgba(160,200,255,.35)' : 'rgba(255,200,90,.35)'; cx.lineWidth = 5 * k; cx.beginPath(); cx.moveTo(b.x * k, b.y * k); cx.lineTo((b.x - b.vx * .02) * k, (b.y - b.vy * .02) * k); cx.stroke();
    cx.strokeStyle = 'rgba(255,248,210,.95)'; cx.lineWidth = 2 * k; cx.stroke();
  }
  cx.globalCompositeOperation = 'source-over';
  for (const b of G.pb) {
    if (b.k === 'b' || b.k === 'c') continue;
    cx.save(); cx.translate(b.x * k, b.y * k); cx.rotate(Math.atan2(b.vy, b.vx));
    const fl = cx.createRadialGradient(-9 * k, 0, 0, -9 * k, 0, 8 * k); fl.addColorStop(0, 'rgba(255,240,180,.95)'); fl.addColorStop(1, 'rgba(255,120,30,0)');
    cx.fillStyle = fl; ell(cx, -10 * k, 0, 8 * k, 4 * k); cx.fill();
    cx.fillStyle = b.k === 'h' ? '#c9cfd2' : '#9aa39b'; rr(cx, -6 * k, -1.8 * k, 12 * k, 3.6 * k, 1.8 * k); cx.fill();
    cx.fillStyle = '#c8372d'; ell(cx, 6 * k, 0, 1.8 * k, 1.8 * k); cx.fill();
    cx.restore();
  }
  for (const b of G.eb) {
    if (b.k === 'rocket') { // a fat rocket, flame behind it
      cx.save(); cx.translate(b.x * k, b.y * k); cx.rotate(Math.atan2(b.vy, b.vx));
      const fl = cx.createRadialGradient(-10 * k, 0, 0, -10 * k, 0, 10 * k); fl.addColorStop(0, 'rgba(255,240,190,.95)'); fl.addColorStop(1, 'rgba(255,110,30,0)'); cx.fillStyle = fl; ell(cx, -11 * k, 0, 10 * k, 5 * k); cx.fill();
      cx.globalCompositeOperation = 'source-over'; cx.fillStyle = '#3a3c36'; rr(cx, -7 * k, -2.4 * k, 14 * k, 4.8 * k, 2.4 * k); cx.fill(); cx.fillStyle = '#7a3a26'; ell(cx, 7 * k, 0, 2.2 * k, 2.2 * k); cx.fill();
      cx.globalCompositeOperation = 'lighter'; cx.restore(); continue;
    }
    if (b.k === 'shot') { // a tank round: a bright streak
      const ang = Math.atan2(b.vy, b.vx); cx.strokeStyle = 'rgba(255,200,120,.5)'; cx.lineWidth = b.r * 1.4 * k; cx.beginPath(); cx.moveTo(b.x * k, b.y * k); cx.lineTo((b.x - Math.cos(ang) * 16) * k, (b.y - Math.sin(ang) * 16) * k); cx.stroke();
      cx.fillStyle = '#fff6d8'; ell(cx, b.x * k, b.y * k, b.r * .7 * k, b.r * .7 * k); cx.fill(); continue;
    }
    if (b.k === 'shell') { // a heavy shell: a hot core and a long glow behind
      const ang = Math.atan2(b.vy, b.vx); cx.strokeStyle = 'rgba(255,140,50,.35)'; cx.lineWidth = 9 * k; cx.beginPath(); cx.moveTo(b.x * k, b.y * k); cx.lineTo((b.x - Math.cos(ang) * 22) * k, (b.y - Math.sin(ang) * 22) * k); cx.stroke();
      const g2 = cx.createRadialGradient(b.x * k, b.y * k, 0, b.x * k, b.y * k, b.r * 2 * k); g2.addColorStop(0, '#fffbe8'); g2.addColorStop(.35, '#ffb050'); g2.addColorStop(1, 'rgba(255,90,20,0)'); cx.fillStyle = g2; ell(cx, b.x * k, b.y * k, b.r * 2 * k, b.r * 2 * k); cx.fill(); continue;
    }
    const g = cx.createRadialGradient(b.x * k, b.y * k, 0, b.x * k, b.y * k, b.r * 2.2 * k);
    g.addColorStop(0, '#fffbe0'); g.addColorStop(.3, '#ff9a3a'); g.addColorStop(.7, 'rgba(230,60,20,.5)'); g.addColorStop(1, 'rgba(255,80,20,0)');
    cx.fillStyle = g; ell(cx, b.x * k, b.y * k, b.r * 2.2 * k, b.r * 2.2 * k); cx.fill();
  }
  for (const f of G.fx) {
    const a = 1 - f.t / f.life;
    if (f.k === 'fire') { const g = cx.createRadialGradient(f.x * k, f.y * k, 0, f.x * k, f.y * k, f.r * k); g.addColorStop(0, 'rgba(255,245,200,' + a + ')'); g.addColorStop(.4, 'rgba(255,150,40,' + a * .9 + ')'); g.addColorStop(1, 'rgba(200,40,10,0)'); cx.fillStyle = g; ell(cx, f.x * k, f.y * k, f.r * k, f.r * k); cx.fill(); }
    else if (f.k === 'flashb') { cx.globalCompositeOperation = 'lighter'; const g = cx.createRadialGradient(f.x * k, f.y * k, 0, f.x * k, f.y * k, f.r * k); g.addColorStop(0, 'rgba(255,255,230,' + a + ')'); g.addColorStop(1, 'rgba(255,180,80,0)'); cx.fillStyle = g; ell(cx, f.x * k, f.y * k, f.r * k, f.r * k); cx.fill(); cx.globalCompositeOperation = 'source-over'; }
    else if (f.k === 'muzzle') { cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgba(255,220,140,' + a * .9 + ')'; ell(cx, f.x * k, f.y * k, 3 * k, 6 * k); cx.fill(); cx.globalCompositeOperation = 'source-over'; }
    else if (f.k === 'smoke' && !f.ground) { cx.fillStyle = 'rgba(70,70,70,' + a * .5 + ')'; ell(cx, f.x * k, f.y * k, f.r * (1 + f.t) * k, f.r * (1 + f.t) * k); cx.fill(); }
    else if (f.k === 'spark') { cx.fillStyle = 'rgba(255,230,150,' + a + ')'; cx.fillRect((f.x - 1) * k, (f.y - 1) * k, f.r * k, f.r * k); }
    else if (f.k === 'debris') { cx.save(); cx.translate(f.x * k, f.y * k); cx.rotate(f.rot + f.t * 9); cx.fillStyle = 'rgba(40,44,36,' + a + ')'; cx.fillRect(-f.r * k, -f.r * .5 * k, f.r * 2 * k, f.r * k); cx.restore(); }
    else if (f.k === 'ring') { cx.strokeStyle = 'rgba(255,230,180,' + a * .6 + ')'; cx.lineWidth = 3 * k * a; ell(cx, f.x * k, f.y * k, f.r * (1 + f.t * 3) * k, f.r * (1 + f.t * 3) * k); cx.stroke(); }
  }
  cx.save(); cx.globalAlpha = night ? .22 : .75; for (const c of G.hiClouds) cloud(c, false); cx.restore();
  cx.drawImage(vignette(), 0, 0);
  cx.setTransform(1, 0, 0, 1, 0, 0);
  if (V.ox > 1) { const g1 = cx.createLinearGradient(0, 0, V.ox * d, 0); g1.addColorStop(0, 'rgba(8,10,12,.92)'); g1.addColorStop(1, 'rgba(8,10,12,.55)'); cx.fillStyle = g1; cx.fillRect(0, 0, V.ox * d, cv.height); const g2 = cx.createLinearGradient(cv.width, 0, cv.width - V.ox * d, 0); g2.addColorStop(0, 'rgba(8,10,12,.92)'); g2.addColorStop(1, 'rgba(8,10,12,.55)'); cx.fillStyle = g2; cx.fillRect(cv.width - V.ox * d, 0, V.ox * d, cv.height); }
  if (V.oy > 1) { cx.fillStyle = 'rgba(8,10,12,.5)'; cx.fillRect(0, 0, cv.width, V.oy * d); cx.fillRect(0, cv.height - V.oy * d, cv.width, V.oy * d); } // the bands above and below the play area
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
  const col = { pow: '#d93a2b', repair: '#2e9a52', roll: '#2f6fd6', wing: '#c8901e', strike: '#6a3fa0' }[it.k];
  const g = cx.createRadialGradient(x, y + bob, 0, x, y + bob, 24 * k); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = g; ell(cx, x, y + bob, 24 * k, 24 * k); cx.fill();
  cx.fillStyle = col; rr(cx, x - 12 * k, y - 12 * k + bob, 24 * k, 24 * k, 6 * k); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = 2 * k; cx.stroke();
  cx.fillStyle = '#fff'; cx.font = '700 ' + (14 * k) + 'px "Barlow Semi Condensed", sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText({ pow: 'P', repair: '+', roll: 'R', wing: 'W', strike: 'S' }[it.k], x, y + bob + 1 * k);
}
function hudTower(x, y, k) { // a small Big Ben: where the route ends
  cx.save(); cx.translate(x, y); cx.scale(k, k);
  cx.fillStyle = 'rgba(0,0,0,.45)'; cx.fillRect(-4.5, -30, 9, 31);
  cx.fillStyle = '#e8d9b0'; cx.fillRect(-2.6, -18, 5.2, 18); cx.fillRect(-3.1, -22, 6.2, 4.4);
  cx.beginPath(); cx.moveTo(-3.1, -22); cx.lineTo(0, -29); cx.lineTo(3.1, -22); cx.closePath(); cx.fill();
  cx.fillStyle = '#2a2a2a'; cx.beginPath(); cx.arc(0, -15, 1.7, 0, TAU); cx.fill(); cx.fillStyle = '#e8d9b0'; cx.beginPath(); cx.arc(0, -15, 1.1, 0, TAU); cx.fill();
  cx.restore();
}
function hudPlane(x, y, k, col) { // a little plane: a call to the squadron, or a life
  cx.save(); cx.translate(x, y); cx.scale(k, k); cx.fillStyle = col || '#d9b3ff';
  cx.beginPath(); cx.ellipse(0, 0, 1.6, 7, 0, 0, TAU); cx.fill(); cx.beginPath(); cx.ellipse(0, -1, 8, 2.2, 0, 0, TAU); cx.fill(); cx.fillRect(-3.4, 4.6, 6.8, 1.8);
  cx.restore();
}
function hud(k) {
  cx.textBaseline = 'top'; cx.textAlign = 'left';
  cx.fillStyle = 'rgba(0,0,0,.45)'; rr(cx, 8 * k, 8 * k, 130 * k, 56 * k, 8 * k); cx.fill();
  for (let i = 0; i < P.lives; i++) hudPlane((22 + i * 20) * k, 52 * k, k, '#efe6cf');
  cx.fillStyle = '#fff'; cx.font = (18 * k) + 'px "Saira Stencil One", sans-serif'; cx.fillText(G.score.toLocaleString('en'), 16 * k, 12 * k);
  cx.fillStyle = '#f5c542'; cx.font = '700 ' + (13 * k) + 'px "Barlow Semi Condensed", sans-serif'; cx.fillText('● ' + G.coinsRun, 16 * k, 32 * k);
  // firepower: one pip per step
  for (let i = 0; i < GUN_MAX; i++) { cx.fillStyle = i < P.gun ? '#ff7a4a' : 'rgba(255,255,255,.18)'; rr(cx, (70 + i * 10) * k, 35 * k, 7 * k, 8 * k, 2 * k); cx.fill(); }
  for (let i = 0; i < P.max; i++) { cx.fillStyle = i < P.hp ? (P.hp <= 1 ? '#ff4a3a' : P.hp <= 2 ? '#ffb02e' : '#7fd36a') : 'rgba(255,255,255,.18)'; rr(cx, (12 + i * 16) * k, (H - 22) * k, 12 * k, 10 * k, 3 * k); cx.fill(); }
  for (let i = 0; i < P.rolls; i++) { cx.strokeStyle = '#9fd2ff'; cx.lineWidth = 2.4 * k; cx.beginPath(); cx.arc((12 + P.max * 16 + 14 + i * 18) * k, (H - 17) * k, 6 * k, .3, TAU - .3); cx.stroke(); }
  for (let i = 0; i < P.strikes; i++) hudPlane((12 + P.max * 16 + 14 + P.rolls * 18 + 8 + i * 20) * k, (H - 17) * k, k);
  const prog = clamp(G.t / (finalAt() + 8), 0, 1);
  cx.fillStyle = 'rgba(0,0,0,.4)'; rr(cx, (W - 10) * k, 92 * k, 4 * k, 200 * k, 2 * k); cx.fill();
  cx.fillStyle = '#ffd166'; rr(cx, (W - 10) * k, (92 + 200 * (1 - prog)) * k, 4 * k, 200 * prog * k, 2 * k); cx.fill();
  hudPlane((W - 8) * k, 82 * k, k * 1.2, '#e0796f');
  const py = (92 + 200 * (1 - prog)) * k; cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo((W - 8) * k, py - 4 * k); cx.lineTo((W - 4.5) * k, py + 2.5 * k); cx.lineTo((W - 11.5) * k, py + 2.5 * k); cx.closePath(); cx.fill(); // our plane's place on the way
  if (G.mini && G.mini.e.hp > 0 && !G.final && G.enemies.includes(G.mini.e)) {
    const e = G.mini.e, left = Math.max(0, e.hp) + e.turrets.reduce((a, t) => a + Math.max(0, t.hp), 0);
    cx.fillStyle = 'rgba(0,0,0,.5)'; rr(cx, 60 * k, 56 * k, (W - 120) * k, 8 * k, 4 * k); cx.fill();
    cx.fillStyle = '#e0913a'; rr(cx, 60 * k, 56 * k, (W - 120) * left / G.mini.total * k, 8 * k, 4 * k); cx.fill();
  }
  if (G.tgt) { // a strike: how many of what we came for
    cx.textAlign = 'center'; cx.fillStyle = 'rgba(239,230,207,.7)'; cx.font = '700 ' + (9 * k) + 'px "Barlow Semi Condensed", sans-serif'; cx.fillText(G.tgt.what, W / 2 * k, 70 * k);
    const n = G.tgt.need; for (let i = 0; i < n; i++) { const x = W / 2 + (i - (n - 1) / 2) * 13; cx.fillStyle = i < G.tgt.done ? '#ffb02e' : 'rgba(239,230,207,.25)'; rr(cx, (x - 5) * k, 82 * k, 10 * k, 6 * k, 2 * k); cx.fill(); }
  }
  if (G.final && G.final.gnd) {
    const left = G.gnd.filter(o => o.final && gLive(o) && !GK[o.kind].shield).reduce((a, o) => a + Math.max(0, o.hp), 0);
    cx.fillStyle = 'rgba(0,0,0,.5)'; rr(cx, 60 * k, 56 * k, (W - 120) * k, 8 * k, 4 * k); cx.fill();
    cx.fillStyle = '#e0483a'; rr(cx, 60 * k, 56 * k, (W - 120) * left / Math.max(1, G.final.total) * k, 8 * k, 4 * k); cx.fill();
  }
  if (G.final && !G.final.condor && !G.final.gnd) {
    const left = G.enemies.filter(e => e.g === G.final.g).reduce((a, e) => a + Math.max(0, e.hp), 0);
    cx.fillStyle = 'rgba(0,0,0,.5)'; rr(cx, 60 * k, 56 * k, (W - 120) * k, 8 * k, 4 * k); cx.fill();
    cx.fillStyle = '#e0483a'; rr(cx, 60 * k, 56 * k, (W - 120) * left / G.final.total * k, 8 * k, 4 * k); cx.fill();
  }
  if (G.ships.length) { // the convoy: one mark per ship
    cx.textAlign = 'center'; cx.fillStyle = 'rgba(239,230,207,.7)'; cx.font = '700 ' + (9 * k) + 'px "Barlow Semi Condensed", sans-serif'; cx.fillText('CONVOY', W / 2 * k, 70 * k);
    G.ships.forEach((s, i) => { const x = W / 2 + (i - (G.ships.length - 1) / 2) * 16, y = 86; cx.fillStyle = s.sunk ? 'rgba(224,72,58,.8)' : s.hp < s.max ? '#ffb02e' : '#efe6cf'; poly(cx, [x * k, (y - 6) * k, (x + 3) * k, (y - 2) * k, (x + 3) * k, (y + 6) * k, (x - 3) * k, (y + 6) * k, (x - 3) * k, (y - 2) * k]); cx.fill(); if (s.sunk) { cx.strokeStyle = '#e0483a'; cx.lineWidth = 1.5 * k; cx.beginPath(); cx.moveTo((x - 5) * k, (y - 5) * k); cx.lineTo((x + 5) * k, (y + 5) * k); cx.stroke(); } });
  }
  if (G.field) { // the airfield: how much of it still works
    cx.textAlign = 'center'; cx.fillStyle = 'rgba(239,230,207,.7)'; cx.font = '700 ' + (9 * k) + 'px "Barlow Semi Condensed", sans-serif'; cx.fillText('BIGGIN HILL', W / 2 * k, 70 * k);
    const q = G.field.hp / 100; cx.fillStyle = 'rgba(0,0,0,.5)'; rr(cx, (W / 2 - 50) * k, 82 * k, 100 * k, 6 * k, 3 * k); cx.fill();
    cx.fillStyle = G.field.flash > 0 ? '#fff' : q > .5 ? '#7fd36a' : q > .25 ? '#ffb02e' : '#ff4a3a'; rr(cx, (W / 2 - 50) * k, 82 * k, 100 * q * k, 6 * k, 3 * k); cx.fill();
  }
  const B = G.boss;
  if (B && !B.gone) {
    const left = B.parts.reduce((a, p) => a + (p.dead ? 0 : Math.max(0, p.hp)), 0);
    cx.fillStyle = 'rgba(0,0,0,.5)'; rr(cx, 60 * k, 56 * k, (W - 120) * k, 8 * k, 4 * k); cx.fill();
    cx.fillStyle = '#e0483a'; rr(cx, 60 * k, 56 * k, (W - 120) * left / B.total * k, 8 * k, 4 * k); cx.fill();
  }
  if (G.msg) {
    const a = Math.min(1, G.msg.t * 4, (3.2 - G.msg.t) * 2);
    cx.globalAlpha = Math.max(0, a); cx.textAlign = 'center';
    cx.fillStyle = 'rgba(0,0,0,.5)'; cx.font = (32 * k) + 'px "Saira Stencil One", sans-serif'; cx.fillText(G.msg.text, (W / 2 + 2) * k, (H * .36 + 2) * k);
    cx.fillStyle = '#fff3d6'; cx.fillText(G.msg.text, W / 2 * k, H * .36 * k);
    if (G.msg.sub) { cx.font = '600 ' + (14 * k) + 'px "Barlow Semi Condensed", sans-serif'; cx.fillStyle = '#ffd98a'; cx.fillText(G.msg.sub, W / 2 * k, (H * .36 + 40) * k); }
    cx.globalAlpha = 1;
  }
}

/* ---------- the loop ---------- */
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if (G.mode !== 'paused' && G.mode !== 'title' && G.mode !== 'brief') update(dt);
  else if (G.mode === 'title' || G.mode === 'brief') { SCROLL = 40; G.t += dt; if (G.mode === 'title') G.dist += SCROLL * dt; G.fx.forEach(f => { f.t += dt; f.y += SCROLL * dt; }); G.fx = G.fx.filter(f => f.t < f.life); for (const c of G.clouds.concat(G.hiClouds)) { c.y += SCROLL * c.sp * dt; if (c.y > H + 120) Object.assign(c, newCloud(-c.h - 100, c.sp > 1)); } }
  render();
  requestAnimationFrame(frame);
}

/* ---------- input ---------- */
addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') roll();
  if (e.code === 'KeyB' || e.code === 'KeyZ' || e.code === 'KeyC') strike();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyM') { Snd.init(); Snd.mute(!Save.d.mute); muteIcon(); }
  UI.key(e);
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
  const m = IS_TOUCH ? 1.25 : 1;
  ptr.dx += (e.clientX - ptr.lx) / V.s * m; ptr.dy += (e.clientY - ptr.ly) / V.s * m; ptr.lx = e.clientX; ptr.ly = e.clientY;
});
const ptrUp = () => { ptr.on = false; };
cv.addEventListener('pointerup', ptrUp); cv.addEventListener('pointercancel', ptrUp);
function togglePause() {
  if (G.mode === 'play') { G.mode = 'paused'; $('pauseO').hidden = false; Snd.engine(false); Music.stop(); }
  else if (G.mode === 'paused') { G.mode = 'play'; $('pauseO').hidden = true; Snd.engine(true);  lastT = performance.now(); }
}
function muteIcon() { $('btnMute').classList.toggle('off', Save.d.mute); }

$('btnPause').addEventListener('click', togglePause);
$('btnResume').addEventListener('click', togglePause);
$('btnQuit').addEventListener('click', () => { Snd.engine(false); G.mode = 'title'; UI.base(); });
$('btnMute').addEventListener('click', () => { Snd.init(); Snd.mute(!Save.d.mute); muteIcon(); });
$('btnRoll').addEventListener('pointerdown', e => { e.stopPropagation(); roll(); });
$('btnStrike').addEventListener('pointerdown', e => { e.stopPropagation(); strike(); });
if (IS_TOUCH) document.body.classList.add('touch');

layout(); muteIcon();
for (let i = 0; i < 6; i++) G.clouds.push(newCloud(rnd(-100, H), false));
for (let i = 0; i < 3; i++) G.hiClouds.push(newCloud(rnd(-300, H), true));
// the screens (ui.js) start the game: UI.init() and the first frame
window.__sq = { get gnd() { return G.gnd; }, addWingman, setMission, MISSIONS, V, prepaint, chunk, strike, addWingmen, G, P, update, render, startMission, roll, loadout, Save, spawnWave, set god(v) { window.__god = v; } };

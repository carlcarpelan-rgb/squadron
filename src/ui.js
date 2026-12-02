/* ===================== Squadron: the screens around the flying =====================
   Title → the base (Campaign, Hangar, Pilots) → briefing → the mission → the result → back to base. */

// what the hangar sells. Levels raise a figure; equipment changes how the plane fights.
const UPGRADES = [
  { sec: 'Aircraft', id: 'armour', name: 'Armour', desc: 'Steel plate behind the seat. Take one more hit.', cost: [200, 450, 800], stat: lv => (4 + lv) + ' hits',
    icon: '<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 6v12M7.5 9.5h9" stroke="currentColor" stroke-width="1.4" opacity=".6"/>' },
  { sec: 'Aircraft', id: 'engine', name: 'Engine', desc: 'More boost from the Merlin. A quicker, nimbler plane.', cost: [150, 350, 650], stat: lv => (100 + lv * 7) + '% speed',
    icon: '<circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M12 9.6C11 6 11.3 3 12 2c.7 1 1 4 0 7.6M14.1 13.2c3.6.9 6 2.6 6.5 3.7-1.2.1-4-.9-6.5-3.7M9.9 13.2c-3.6.9-6 2.6-6.5 3.7 1.2.1 4-.9 6.5-3.7" fill="currentColor"/>' },
  { sec: 'Aircraft', id: 'rolls', name: 'Controls', desc: 'Lighter ailerons. One more barrel roll each mission.', cost: [150, 350], stat: lv => (3 + lv) + ' rolls',
    icon: '<path d="M19 12a7 7 0 1 1-2.1-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M17.5 2.5v4.6h-4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
  { sec: 'Aircraft', id: 'magnet', name: 'Pickup range', desc: 'Coins and crates are drawn to you from further away.', cost: [120, 300], stat: lv => (100 + lv * 25) + '% range',
    icon: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 8h4M14 8h4" stroke="currentColor" stroke-width="1.8"/>' },
  { sec: 'Weapons', id: 'cannons', name: '20 mm cannons', desc: 'Two Hispano cannons in the wings. Heavy shells, whatever your gun step.', cost: [700, 1200], stat: lv => ['none fitted', 'fitted', 'faster feed'][lv],
    icon: '<path d="M8 21V7l1.5-4L11 7v14zM13 21V7l1.5-4L16 7v14z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M6 13h12" stroke="currentColor" stroke-width="1.4"/>' },
  { sec: 'Squadron', id: 'wing', name: 'Wingmen', desc: 'Pilots who fly with you from take-off, and come back with every new aircraft.', cost: [600, 1100], stat: lv => lv + (lv === 1 ? ' wingman' : ' wingmen'),
    icon: '<path d="M12 4l1.6 6h6.4v1.6l-6.4 1.4L12 20l-1.6-7L4 11.6V10h6.4z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M4 18l2-1 2 1M16 18l2-1 2 1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>' },
  { sec: 'Squadron', id: 'radio', name: 'Radio', desc: 'A better set. Call in the squadron once more each mission.', cost: [250, 550], stat: lv => (1 + lv) + ' calls',
    icon: '<path d="M12 13v8M9 21h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="11" r="2" fill="currentColor"/><path d="M8.2 7.2a5.4 5.4 0 0 0 0 7.6M15.8 7.2a5.4 5.4 0 0 1 0 7.6M5.4 4.4a9.4 9.4 0 0 0 0 13.2M18.6 4.4a9.4 9.4 0 0 1 0 13.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' },
  { sec: 'Squadron', id: 'bigwing', name: 'Big Wing', desc: 'Your call brings two squadrons, and they hit the big ones hard.', cost: [900], stat: lv => lv ? 'two squadrons' : 'one squadron',
    icon: '<path d="M3 15l4-1 4 1M9 9l4-1 4 1M13 17l4-1 4 1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' }
];
const AMMO = [
  { id: 'std', name: 'Standard', desc: 'Ball and tracer.', cost: 0 },
  { id: 'inc', name: 'Incendiary', desc: 'De Wilde rounds. A hit can set the target burning.', cost: 800 },
  { id: 'ap', name: 'Armour-piercing', desc: 'Goes straight through turrets and armour plate.', cost: 800 }
];
const MEDALS = [
  { name: 'Mission complete', coins: 150, color: '#b07a3a' },
  { name: 'Every aircraft home', coins: 200, color: '#b8bcc0' },
  { name: '90% of the raid', coins: 250, color: '#e0b84a' }
];
const medalSvg = (i, on) => '<svg class="medal' + (on ? ' on' : '') + '" viewBox="0 0 20 24" aria-label="' + MEDALS[i].name + '"><path d="M6 1h8l-2 8H8z" fill="' + (on ? ['#7a1f1f', '#1f3a7a', '#2a5a2a'][i] : 'rgba(239,230,207,.12)') + '"/><circle cx="10" cy="15" r="7" fill="' + (on ? MEDALS[i].color : 'rgba(239,230,207,.1)') + '" stroke="' + (on ? 'rgba(0,0,0,.35)' : 'rgba(239,230,207,.25)') + '"/>' + (on ? '<circle cx="10" cy="15" r="4.6" fill="none" stroke="rgba(255,255,255,.35)"/>' : '') + '</svg>';
const PILOTS = [
  { id: 'ashby', name: 'Flt Lt Tom Ashby', from: 'British · No. 92 Squadron', plane: 'Spitfire Mk I', trait: 'All-rounder', about: 'Quick, steady and hard to rattle. Eight Browning machine guns.', stats: [3, 3, 3], badge: 'raf', open: true, base: ['Biggin Hill · Kent', 'No. 92 Squadron'] },
  { id: 'lunde', name: 'Lt Erik Lunde', from: 'Norwegian · No. 331 Squadron', plane: 'Spitfire Mk Vb', sprite: 'spitfire5', trait: 'Cannon-armed', about: 'His Mk Vb carries two 20 mm Hispanos from the start, and he keeps his head: one more barrel roll.', stats: [3, 4, 3], badge: 'nor', camp: 'nor', base: ['North Weald · Essex', 'No. 331 Squadron'], bonus: { cannons: 1, rolls: 1 }, lock: 'Joins in the Norway campaign' },
  { id: 'hollis', name: 'Plt Off Jack Hollis', from: 'American volunteer · Eagle Squadron', plane: 'Hurricane Mk IIc', sprite: 'hurricane', trait: 'Brawler', about: 'A slower plane, but four cannon in the wings and armour to take a beating: one more hit.', stats: [2, 4, 4], badge: 'usa', camp: 'naf', base: ['LG 92 · Western Desert', 'No. 33 Squadron'], bonus: { cannons: 1, armour: 1 }, lock: 'Joins in North Africa' },
  { id: 'zawada', name: 'F/O Jan Zawada', from: 'Polish · No. 303 Squadron', plane: 'Spitfire Mk IX', sprite: 'spitfire9', trait: 'Daredevil', about: 'Gets in close before he fires: his guns fire faster and his Spitfire is quicker, but one less hit.', stats: [4, 4, 2], badge: 'pol', camp: 'fra', base: ['Northolt · Middlesex', 'No. 303 Squadron'], bonus: { engine: 1, armour: -1 }, lock: 'Joins in France' }
];
// a campaign opens when the one before it is won; a pilot joins when his campaign opens
const campOpen = id => { const i = CAMPAIGNS.findIndex(c => c.id === id); if (i < 0 || !CAMPAIGN_MISSIONS[id]) return false; if (i === 0) return true; const prev = CAMPAIGN_MISSIONS[CAMPAIGNS[i - 1].id]; return !!(prev && Save.d.done[prev[prev.length - 1]]); };
const pilotOpen = p => p.open || (p.camp && campOpen(p.camp));
const curPilot = () => { const p = PILOTS.find(x => x.id === Save.d.pilot); return p && pilotOpen(p) ? p : PILOTS[0]; };
const CAMPAIGNS = [
  { id: 'bob', name: 'Battle of Britain', when: 'Summer 1940 · South-east England', art: [2, null, .3] },
  { id: 'nor', name: 'Norway', when: '1941–1944 · The fjords and the Arctic', tint: '#3c5868', art: [3, 'norway', .1], lock: 'Win the Battle of Britain to open' },
  { id: 'naf', name: 'North Africa', when: '1941–1943 · The Western Desert', tint: '#8a6e44', art: [2, 'desert', .25], plane: 'hurricane', lock: 'Win in Norway to open' },
  { id: 'fra', name: 'France', when: '1944 · Over Normandy and the Channel', tint: '#5a6a3e', art: [1, 'normandy', .38], plane: 'spitfire9', lock: 'Win in North Africa to open' }
];
const BADGES = { // squadron patches, drawn
  raf: '<circle cx="20" cy="20" r="17" fill="#26366a"/><circle cx="20" cy="20" r="11.4" fill="#efe6cf"/><circle cx="20" cy="20" r="6.6" fill="#a8261f"/>',
  usa: '<circle cx="20" cy="20" r="17" fill="#26366a"/><path d="M20 8.5l2.7 8.3h8.7l-7 5.1 2.7 8.3-7.1-5.1-7.1 5.1 2.7-8.3-7-5.1h8.7z" fill="#efe6cf"/>',
  pol: '<g transform="rotate(45 20 20)"><rect x="8" y="8" width="24" height="24" fill="#efe6cf"/><rect x="8" y="8" width="12" height="12" fill="#b3261e"/><rect x="20" y="20" width="12" height="12" fill="#b3261e"/></g>',
  nor: '<circle cx="20" cy="20" r="17" fill="#b3261e"/><path d="M3 17h13V3h5v14h16v5H21v15h-5V22H3z" fill="#efe6cf"/><path d="M3 18.3h14.3V3h2.4v15.3H37v2.4H19.7V37h-2.4V20.7H3z" fill="#26366a"/>'
};
const ICONS = {
  campaign: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="currentColor" stroke-width="1.4"/>',
  hangar: '<path d="M2 20V10l10-6 10 6v10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M6 20v-7h12v7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8.5 16.5h7M12 14.5v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  pilots: '<circle cx="12" cy="8" r="3.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M7.6 6.2c1-2.6 7.8-2.6 8.8 0" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="1.7"/>',
  coin: '<circle cx="12" cy="12" r="9" fill="#e7b844"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#a8792a" stroke-width="1.4"/><circle cx="12" cy="12" r="9" fill="none" stroke="#8a6220" stroke-width="1"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
};
const svg = (body, cls) => '<svg class="' + (cls || 'ic') + '" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
const badge = id => '<svg class="badge" viewBox="0 0 40 40" aria-hidden="true"><clipPath id="bc' + id + '"><circle cx="20" cy="20" r="17"/></clipPath><g clip-path="url(#bc' + id + ')">' + BADGES[id] + '</g><circle cx="20" cy="20" r="17" fill="none" stroke="rgba(239,230,207,.35)" stroke-width="1.2"/></svg>';
const fmt = n => Math.round(n).toLocaleString('en');

const UI = {
  tab: 'campaign',
  click() { Snd.init(); Snd.tone(1200, .04, 'square', .025, 900); },
  hideAll() { for (const id of ['title', 'base', 'brief', 'result', 'pauseO']) $(id).hidden = true; },
  init() {
    if (IS_TOUCH) document.body.classList.add('touch');
    $('ctrlHint').textContent = IS_TOUCH ? 'Drag anywhere to fly · double tap or ⟳ to roll · ✈ calls in the squadron' : 'Arrows or WASD to fly · Space to roll · B calls in the squadron · P pause · M sound';
    for (const b of document.querySelectorAll('.tabbar button')) b.addEventListener('click', () => { this.click(); this.show(b.dataset.tab); });
    $('title').addEventListener('pointerdown', () => { this.click(); this.base(); });
    $('btnGo').addEventListener('click', () => { this.click(); startMission(); });
    $('btnBriefBack').addEventListener('click', () => { this.click(); this.base(); });
    $('btnHome').addEventListener('click', () => { this.click(); this.base(); });
    $('btnAgain').addEventListener('click', () => { this.click(); this.brief(M.id); });
    for (const el of document.querySelectorAll('.scroll')) el.addEventListener('touchmove', e => e.stopPropagation(), { passive: true });
    this.title();
  },
  key(e) {
    if (G.mode !== 'title') return;
    if (!$('title').hidden) { this.click(); this.base(); return; }
    if (!$('brief').hidden && (e.code === 'Enter' || e.code === 'Space')) startMission();
  },
  title() { this.hideAll(); this.menuBackdrop(); $('title').hidden = false; },
  menuBackdrop() { // the menus fly over the same ground, with nothing else in the sky
    G.mode = 'title'; G.enemies = []; G.eb = []; G.pb = []; G.items = []; G.boss = null; G.friends = []; G.msg = null; P.wing = []; G.result = null;
    $('hud').hidden = true;
  },
  base(tab) {
    this.hideAll(); this.menuBackdrop(); $('base').hidden = false;
    this.show(tab || this.tab);
  },
  show(tab) {
    this.tab = tab;
    for (const b of document.querySelectorAll('.tabbar button')) b.classList.toggle('on', b.dataset.tab === tab);
    for (const t of ['campaign', 'hangar', 'pilots']) $('tab-' + t).hidden = t !== tab;
    $('fund').textContent = fmt(Save.d.coins);
    const bs = curPilot().base || PILOTS[0].base; $('baseWhere').textContent = bs[0]; $('baseSqn').textContent = bs[1];
    this[tab]();
    $('tab-' + tab).scrollTop = 0;
    if (tab === 'campaign') { const open = CAMPAIGNS.filter(c => campOpen(c.id)), last = open[open.length - 1]; if (open.length > 1) { const el = $('camp-' + last.id); if (el) $('tab-campaign').scrollTop = el.offsetTop - 60; } } // the newest campaign in view
  },

  /* ---------- Campaign ---------- */
  campaign() {
    const el = $('tab-campaign');
    el.innerHTML = '<h2 class="sec">Campaigns</h2>' + CAMPAIGNS.map(cp => {
      if (!campOpen(cp.id)) return '<div class="camp locked" style="--tint:' + cp.tint + '"><div class="camp-head"><div><div class="camp-name">' + cp.name + '</div><div class="camp-when">' + cp.when + '</div><div class="camp-lock">' + cp.lock + '</div></div>' + svg(ICONS.lock, 'ic lk') + '</div></div>';
      const ids = CAMPAIGN_MISSIONS[cp.id];
      cp.missions = ids.map((id, i) => Object.assign({ id, play: i === 0 || Save.d.done[ids[i - 1]] || Save.d.done[id] }, MISSIONS[id]));
      return '<div class="camp open" id="camp-' + cp.id + '"><canvas class="camp-art" data-c="' + cp.id + '"></canvas><div class="camp-head over"><div><div class="camp-name">' + cp.name + '</div><div class="camp-when">' + cp.when + '</div></div></div>' +
        '<ol class="missions">' + cp.missions.map((m, i) => m.play
          ? '<li class="mission play" data-m="' + m.id + '"><span class="num">' + (i + 1) + '</span><span class="mt"><b>' + m.name + '</b><small>' + m.date + ' · ' + m.where + '</small></span><span class="ms"><span class="medals">' + [0, 1, 2].map(j => medalSvg(j, (Save.d.medals[m.id] || [])[j])).join('') + '</span>' + (Save.d.bests[m.id] ? '<small>Best ' + fmt(Save.d.bests[m.id]) + '</small>' : '<small class="new">New</small>') + '</span></li>'
          : '<li class="mission locked"><span class="num">' + (i + 1) + '</span><span class="mt"><b>' + m.name + '</b><small>' + m.date + '</small></span><span class="ms">' + svg(ICONS.lock) + '<small>Fly mission ' + i + ' first</small></span></li>').join('') + '</ol></div>';
    }).join('');
    for (const li of el.querySelectorAll('.mission.play')) li.addEventListener('click', () => { this.click(); this.brief(li.dataset.m); });
    for (const cv of el.querySelectorAll('.camp-art')) this.campArt(cv, CAMPAIGNS.find(c => c.id === cv.dataset.c));
  },
  campArt(cv, cp) { // a real slice of each campaign's ground: the white cliffs and the Channel, a fjord in the snow
    if (!cv) return;
    const w = cv.clientWidth || 400, h = cv.clientHeight || 130, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = w * d; cv.height = h * d;
    this.artJobs = this.artJobs || {};
    const [strip, world, at] = cp.art;
    if (!this.artJobs[cp.id]) { const j = this.artJobs[cp.id] = TERR.start(strip, 420, .9, { d0: 0, dir: 1, world }); while (!TERR.step(j, 64)); }
    const src = this.artJobs[cp.id].cv, c = cv.getContext('2d');
    const sh = src.height * .42, sy = src.height * at;
    c.drawImage(src, 0, sy, src.width, sh, 0, 0, cv.width, cv.width * sh / src.width);
    const g = c.createLinearGradient(0, 0, 0, cv.height); g.addColorStop(0, 'rgba(10,13,12,.1)'); g.addColorStop(1, 'rgba(10,13,12,.85)'); c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    const sp = planeSprite(cp.plane || (cp.id === 'nor' ? 'spitfire5' : 'spitfire'), Math.round(46 * d));
    for (const [x, y] of [[.62, .5], [.7, .66], [.54, .66]]) { c.globalAlpha = .3; c.drawImage(sp.shadow, x * cv.width + 10 * d, y * cv.height + 14 * d); c.globalAlpha = 1; c.drawImage(sp.img, x * cv.width, y * cv.height - 18 * d); }
  },

  /* ---------- Hangar ---------- */
  hangar() {
    const el = $('tab-hangar'), u = Save.d.up, lo = loadout();
    const bonus = curPilot().bonus || {};
    const row = up => {
      const lv = u[up.id] || 0, shown = Math.min(lv + (bonus[up.id] || 0), up.id === 'cannons' ? 2 : 99), max = up.cost.length, full = lv >= max, cost = full ? 0 : up.cost[lv], can = !full && Save.d.coins >= cost;
      return '<div class="up' + (full ? ' full' : '') + '" data-u="' + up.id + '"><div class="up-ic">' + svg(up.icon) + '</div><div class="up-t"><b>' + up.name + '</b><small>' + up.desc + '</small>' +
        '<div class="pips">' + Array.from({ length: max }, (_, i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '<span>' + up.stat(shown) + (bonus[up.id] && lv < up.cost.length ? ' with ' + curPilot().name.split(' ').pop() : '') + '</span></div></div>' +
        '<button class="buy' + (can ? '' : ' no') + '"' + (full ? ' disabled' : '') + '>' + (full ? (max > 1 ? 'Max' : 'Fitted') : svg(ICONS.coin, 'ic coin') + fmt(cost)) + '</button></div>';
    };
    const owned = Save.d.ammoOwned, cur = Save.d.ammo;
    const ammo = '<div class="ammo">' + AMMO.map(a => {
      const has = owned.includes(a.id), sel = cur === a.id;
      return '<button class="am' + (sel ? ' sel' : '') + (has ? '' : ' locked') + '" data-a="' + a.id + '"><b>' + a.name + '</b><small>' + a.desc + '</small><span>' + (sel ? 'Loaded' : has ? 'Load' : svg(ICONS.coin, 'ic coin') + fmt(a.cost)) + '</span></button>';
    }).join('') + '</div>';
    const sec = n => '<h2 class="sec">' + n + '</h2><div class="ups">' + UPGRADES.filter(x => x.sec === n).map(row).join('') + '</div>';
    const pl = curPilot();
    el.innerHTML = '<div class="apron"><canvas id="apron"></canvas><div class="apron-tag"><b>' + pl.plane + '</b><small>' + pl.name + '</small></div></div>' +
      '<div class="chips">' + [['Hits', lo.max], ['Speed', Math.round(lo.speed / 2.3) + '%'], ['Rolls', lo.rolls], ['Calls', lo.strikes], ['Wingmen', lo.wing], ['Ammo', AMMO.find(a => a.id === lo.ammo).name.split('-')[0]]].map(([a, b]) => '<div class="chip"><small>' + a + '</small><b>' + b + '</b></div>').join('') + '</div>' +
      sec('Aircraft') + '<h2 class="sec">Weapons</h2>' + ammo + '<div class="ups">' + UPGRADES.filter(x => x.sec === 'Weapons').map(row).join('') + '</div>' + sec('Squadron');
    for (const r of el.querySelectorAll('.up')) r.querySelector('.buy').addEventListener('click', () => this.buy(r.dataset.u));
    for (const b of el.querySelectorAll('.am')) b.addEventListener('click', () => this.ammo(b.dataset.a));
    this.apron($('apron'));
  },
  buy(id) {
    const up = UPGRADES.find(x => x.id === id), lv = Save.d.up[id] || 0;
    if (lv >= up.cost.length) return;
    const cost = up.cost[lv];
    if (Save.d.coins < cost) { Snd.init(); Snd.tone(220, .12, 'square', .04, 160); const b = document.querySelector('.up[data-u="' + id + '"] .buy'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
    Save.d.coins -= cost; Save.d.up[id] = lv + 1; Save.put();
    Snd.init(); Snd.pickup();
    const y = $('tab-hangar').scrollTop; this.hangar(); $('tab-hangar').scrollTop = y; $('fund').textContent = fmt(Save.d.coins);
    document.querySelector('.up[data-u="' + id + '"]').classList.add('flash');
  },
  ammo(id) {
    const a = AMMO.find(x => x.id === id), y = $('tab-hangar').scrollTop;
    if (!Save.d.ammoOwned.includes(id)) {
      if (Save.d.coins < a.cost) { Snd.init(); Snd.tone(220, .12, 'square', .04, 160); const b = document.querySelector('.am[data-a="' + id + '"]'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
      Save.d.coins -= a.cost; Save.d.ammoOwned.push(id); Snd.init(); Snd.pickup();
    } else this.click();
    Save.d.ammo = id; Save.put();
    this.hangar(); $('tab-hangar').scrollTop = y; $('fund').textContent = fmt(Save.d.coins);
  },
  apron(cv) { // the plane on its dispersal pen: concrete, a painted line, its shadow
    const w = cv.clientWidth || 400, h = cv.clientHeight || 190, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'), R = mulberry32(7);
    c.fillStyle = '#7c7a72'; c.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < 2600; i++) { c.fillStyle = R() < .5 ? 'rgba(255,255,240,.05)' : 'rgba(0,0,0,.06)'; const s = (1 + R() * 2.5) * d; c.fillRect(R() * cv.width, R() * cv.height, s, s); }
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1 * d; for (let x = -cv.width; x < cv.width * 2; x += 70 * d) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + cv.height * .3, cv.height); c.stroke(); } // expansion joints in the slabs
    for (let y = 40 * d; y < cv.height; y += 70 * d) { c.beginPath(); c.moveTo(0, y); c.lineTo(cv.width, y - 20 * d); c.stroke(); }
    c.fillStyle = 'rgba(40,36,28,.25)'; c.beginPath(); c.ellipse(cv.width * .3, cv.height * .7, 60 * d, 18 * d, -.2, 0, TAU); c.fill(); // an oil stain
    c.strokeStyle = 'rgba(214,180,70,.75)'; c.lineWidth = 3 * d; c.setLineDash([16 * d, 10 * d]); c.beginPath(); c.moveTo(cv.width * .5, cv.height); c.lineTo(cv.width * .5, 0); c.stroke(); c.setLineDash([]);
    // grass banks of the pen on either side
    const gl = c.createLinearGradient(0, 0, 40 * d, 0); gl.addColorStop(0, '#4c6236'); gl.addColorStop(1, 'rgba(76,98,54,0)'); c.fillStyle = gl; c.fillRect(0, 0, 40 * d, cv.height);
    const gr = c.createLinearGradient(cv.width, 0, cv.width - 40 * d, 0); gr.addColorStop(0, '#4c6236'); gr.addColorStop(1, 'rgba(76,98,54,0)'); c.fillStyle = gr; c.fillRect(cv.width - 40 * d, 0, 40 * d, cv.height);
    const px = Math.round(Math.min(cv.height * 1.15, cv.width * .7)), sp = planeSprite(curPilot().sprite || 'spitfire', px);
    c.save(); c.translate(cv.width / 2, cv.height / 2 + 6 * d); c.rotate(-.12);
    c.globalAlpha = .38; c.drawImage(sp.shadow, -px / 2 + 12 * d, -px / 2 + 16 * d); c.globalAlpha = 1; c.drawImage(sp.img, -px / 2, -px / 2);
    c.restore();
    const v = c.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * .3, cv.width / 2, cv.height / 2, cv.width * .7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = v; c.fillRect(0, 0, cv.width, cv.height);
  },

  /* ---------- Pilots ---------- */
  pilots() {
    const el = $('tab-pilots');
    const cur = curPilot();
    el.innerHTML = '<h2 class="sec">Pilots</h2>' + PILOTS.map(p => {
      const sel = cur.id === p.id, open = pilotOpen(p);
      return '<div class="pilotc' + (open ? '' : ' locked') + (sel ? ' sel' : '') + '" data-p="' + p.id + '">' + badge(p.badge) +
        '<div class="pc-t"><div class="pc-top"><b>' + p.name + '</b>' + (sel ? '<span class="tagsel">Flying</span>' : '') + '</div><small>' + p.from + '</small>' +
        '<div class="pc-plane">' + p.plane + ' · <em>' + p.trait + '</em></div><p>' + p.about + '</p>' +
        '<div class="bars">' + ['Speed', 'Firepower', 'Armour'].map((n, i) => '<div class="bar"><span>' + n + '</span><i>' + Array.from({ length: 5 }, (_, j) => '<u class="' + (j < p.stats[i] ? 'on' : '') + '"></u>').join('') + '</i></div>').join('') + '</div>' +
        (open ? (sel ? '' : '<div class="pc-pick">Fly with ' + p.name.split(' ').pop() + '</div>') : '<div class="pc-lock">' + svg(ICONS.lock) + p.lock + '</div>') + '</div></div>';
    }).join('');
    for (const c of el.querySelectorAll('.pilotc:not(.locked):not(.sel)')) c.addEventListener('click', () => { Save.d.pilot = c.dataset.p; Save.put(); Snd.init(); Snd.pickup(); this.show('pilots'); });
  },

  /* ---------- Briefing ---------- */
  brief(id) {
    this.hideAll(); this.menuBackdrop(); $('brief').hidden = false; Snd.init();
    setMission(id); G.dist = 0; G.mode = 'brief'; // its ground is painted while the briefing is read
    const cp = CAMPAIGNS.find(c => c.id === M.camp), n = CAMPAIGN_MISSIONS[M.camp].indexOf(id) + 1;
    $('briefKick').textContent = cp.name + ' · Mission ' + n; $('briefTitle').textContent = M.name;
    $('briefTags').innerHTML = M.tags.map(t => '<span class="tag">' + t + '</span>').join('');
    $('briefText').innerHTML = M.brief.map(p => '<p>' + p + '</p>').join('');
    const p = curPilot();
    $('briefPilot').innerHTML = badge(p.badge) + '<div><b>' + p.name + ' · ' + p.plane + '</b><span>' + p.trait + '. ' + p.about + '</span></div>';
  },

  /* ---------- Result ---------- */
  result(R) {
    this.hideAll(); $('result').hidden = false; G.mode = 'over'; // the flight's HUD goes away under the card
    $('result').classList.toggle('lost', !R.won);
    $('resKick').textContent = R.won ? 'Mission accomplished' : 'Mission failed';
    $('resTitle').textContent = R.won ? M.win[0] : R.why ? R.why : 'Shot down';
    $('resBody').textContent = R.won ? M.win[1] : R.why ? 'The squadron did what it could. Rearm, and go again.' : 'All three aircraft lost. The raid flies on.';
    $('resScore').textContent = '0'; $('resKills').textContent = R.kills + ' of ' + R.seen; $('resAcc').textContent = (R.seen ? Math.round(R.kills / R.seen * 100) : 0) + '%';
    $('resBest').hidden = !R.best;
    const coins = $('resCoins'); coins.classList.toggle('void', !R.won);
    $('resCoinsLbl').textContent = R.won ? 'Coins paid out' : 'Coins collected · not paid out';
    $('resBonusRow').hidden = !R.won; $('resBonus').textContent = '+' + R.bonus;
    $('resMedals').innerHTML = MEDALS.map((md, j) => '<div class="rm' + (R.medals[j] ? ' on' : '') + (R.newMedals[j] ? ' new' : '') + '">' + medalSvg(j, R.medals[j]) + '<span>' + md.name + '</span>' + (R.newMedals[j] ? '<b>+' + md.coins + '</b>' : '') + '</div>').join('');
    $('resBank').textContent = fmt(Save.d.coins - R.earned);
    // count up: score, then coins into the fund
    $('resBonusLbl').textContent = M.obj === 'convoy' ? 'Bonus for aircraft home and ships saved' : M.obj === 'airfield' ? 'Bonus for aircraft home and the field intact' : M.obj === 'strike' ? 'Bonus for aircraft home and targets destroyed' : 'Bonus for aircraft brought home';
    const t0 = performance.now(), dur = 1100, tick = () => {
      const q = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - q, 3);
      $('resScore').textContent = fmt(R.score * e);
      coins.textContent = (R.won ? '+' : '') + fmt((R.won ? R.earned : R.collected) * e);
      if (R.won) $('resBank').textContent = fmt(Save.d.coins - R.earned + R.earned * e);
      if (q < 1) { if (Math.random() < .3 && R.won) Snd.coin(); requestAnimationFrame(tick); }
    };
    setTimeout(tick, 350);
  }
};

UI.init();
requestAnimationFrame(frame);

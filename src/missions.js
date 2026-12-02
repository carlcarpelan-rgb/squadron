/* ===================== Squadron: the missions =====================
   Each mission is data: where it flies (the route over the one landscape), how fast, by day or night,
   the waves and when they come, the closing fight, and what you are defending.
   route: the ground under the middle of the screen is at D = d0 + dir * distance flown.
   Landmarks on the route (D, in units of 640): the coast 2.45, Biggin Hill 7.55, the edge of London 8.1,
   the Thames 10.6 and 13.55, the docks just past it.
   Waves: [seconds, pattern, aircraft, how many, options]. red: shoot down the whole formation for better guns.
   bomb: level bombers that bomb what you are defending. */
const STRIP = 640;
const MISSIONS = {
  bob1: {
    name: 'Channel Convoy', date: 'July 1940', where: 'Dover Strait', tags: ['JULY 1940', 'HAWKINGE', 'DOVER STRAIT'],
    brief: ['A convoy of colliers is running the Strait of Dover in daylight. The Luftwaffe wants the Channel closed to shipping, and the Stukas are coming for it.',
      'Stay over the ships. Every Stuka that gets into its dive is a ship that may not reach port.'],
    start: { text: 'TALLY HO!', sub: 'July 1940 · over the Strait of Dover' },
    route: { d0: 3.1 * STRIP, dir: -1 }, scroll: 34, obj: 'convoy',
    win: ['Convoy through', 'The colliers have made the Downs. The Stukas have gone home short of a few.'],
    waves: [
      [4, 'v', 'bf109', 5, { x: .5 }],
      [10, 'divebomb', 'ju87', 3, {}],
      [16, 'four', 'bf109', 4, { x: .35 }],
      [22, 'block', 'do17', 3, { bomb: true }],
      [29, 'divebomb', 'ju87', 4, { red: true }],
      [36, 'sweep', 'bf109', 5, { from: 1 }],
      [42, 'divebomb', 'ju87', 4, {}],
      [48, 'four', 'bf109', 4, { x: .65, red: true }],
      [55, 'block', 'do17', 4, { bomb: true, escort: 2 }],
      [63, 'divebomb', 'ju87', 5, {}],
      [68, 'leader', 'he111', 1, {}],
      [76, 'four', 'bf109', 4, { x: .5 }],
      [83, 'divebomb', 'ju87', 5, { red: true }],
      [91, 'block', 'do17', 3, { bomb: true, escort: 2 }]
    ],
    final: [101, 'stukafinal', 'ju87', 9, {}, 'THE MAIN ATTACK', 'Nine Stukas, diving on the convoy']
  },
  bob2: {
    name: 'Eagle Day', date: '13 August 1940', where: 'Over Biggin Hill', tags: ['13 AUGUST 1940', 'BIGGIN HILL', 'ADLERTAG'],
    brief: ['Adlertag: the day the Luftwaffe means to wipe Fighter Command off its own airfields. The raids are heading for Biggin Hill.',
      'Patrol over the field. Every bomber that reaches it leaves craters where the squadron needs to land. If the field goes, we go with it.'],
    start: { text: 'PATROL', sub: '13 August 1940 · over Biggin Hill' },
    route: { d0: 7.55 * STRIP + 230, dir: -1 }, scroll: 0, orbit: true, obj: 'airfield',
    win: ['The field holds', 'Biggin Hill is cratered but working. The squadron lands on its own grass tonight.'],
    waves: [
      [4, 'v', 'bf109', 5, { x: .5 }],
      [10, 'block', 'do17', 3, { bomb: true }],
      [17, 'four', 'bf109', 4, { x: .3 }],
      [23, 'circle', 'bf110', 6, {}],
      [34, 'block', 'he111', 3, { bomb: true, escort: 2 }],
      [42, 'divebomb', 'ju88', 3, { red: true }],
      [50, 'four', 'bf109', 4, { x: .7 }],
      [56, 'block', 'do17', 4, { bomb: true }],
      [64, 'circle', 'bf110', 6, { red: true }],
      [76, 'divebomb', 'ju88', 4, {}],
      [83, 'rise', 'bf109', 4, {}],
      [89, 'block', 'he111', 4, { bomb: true, escort: 3 }]
    ],
    final: [101, 'lufbery', 'bf110', 8, {}, 'THE CIRCLE', 'Eight Bf 110s, circling over the field']
  },
  bob3: {
    name: 'The Hardest Day', date: '18 August 1940', where: 'Kenley to the coast', tags: ['18 AUGUST 1940', 'KENLEY', 'LOW LEVEL'],
    brief: ['They are coming in low today, Dorniers right down on the treetops under the radar, and the Stukas in strength behind them.',
      'Low raiders are quick and hard to catch. Watch your tail: their gunners fire back once they are past you.'],
    start: { text: 'SCRAMBLE!', sub: '18 August 1940 · over Kent' },
    route: { d0: 7.4 * STRIP, dir: -1 }, scroll: 40,
    win: ['Turned back', 'The low raid is broken and the Stukas have paid for it. The hardest day is over.'],
    waves: [
      [4, 'v', 'bf109', 5, { x: .5 }],
      [9, 'lowrun', 'do17', 4, { x: .3 }],
      [14, 'lowrun', 'do17', 4, { x: .7 }],
      [20, 'stukas', 'ju87', 5, {}],
      [26, 'rise', 'bf109', 4, { red: true }],
      [32, 'four', 'bf109', 4, { x: .5 }],
      [38, 'lowrun', 'do17', 6, { x: .5, red: true }],
      [46, 'stukas', 'ju87', 6, {}],
      [53, 'block', 'ju88', 3, { escort: 2 }],
      [60, 'four', 'bf109', 4, { x: .3 }], [61, 'four', 'bf109', 4, { x: .7 }],
      [66, 'leader', 'he111', 1, {}],
      [74, 'lowrun', 'do17', 5, { x: .4 }],
      [76, 'rise', 'bf109', 4, {}],
      [82, 'stukas', 'ju87', 6, { red: true }],
      [90, 'block', 'ju88', 4, { escort: 3 }]
    ],
    final: [101, 'holdgroup', 'ju88', 4, {}, 'THE JU 88s', 'Four fast bombers, and they fight back']
  },
  bob4: {
    name: 'The Big Raid', date: '15 September 1940', where: 'London to the Channel', tags: ['15 SEPTEMBER 1940', 'BIGGIN HILL', 'LONDON TO THE CHANNEL'],
    brief: ['Radar has picked up the biggest raid yet, forming up over France. Bombers, with fighters above them, heading for London.',
      'Leading them is a Condor, a four-engined giant. Climb out over the city and meet them on the way in. Every bomber you bring down is one less over London.'],
    start: { text: 'SCRAMBLE!', sub: '15 September 1940 · out over London' },
    route: { d0: 11.3 * STRIP, dir: -1 }, scroll: 50,
    win: ['The raid is broken', 'The Condor is down and the bombers have turned for France. London is safe tonight.'],
    waves: [
      [3, 'v', 'bf109', 5, { x: .5 }],
      [8, 'rush', 'bf109', 3, { x: .3 }], [9, 'rush', 'bf109', 3, { x: .7 }],
      [13, 'sweep', 'bf109', 5, { from: -1, red: true }],
      [19, 'pass', 'bf109', 4, { side: 1 }],
      [24, 'bombers', 'he111', 2, { escort: 2 }],
      [30, 'stukas', 'ju87', 3, {}],
      [35, 'rise', 'bf109', 3, {}],
      [39, 'cross', 'bf109', 4, { from: 1, y: 150 }],
      [43, 'heavy', 'bf110', 2, {}],
      [47, 'leader', 'he111', 1, {}],
      [55, 'pass', 'bf109', 5, { side: -1, red: true }],
      [60, 'block', 'do17', 4, { escort: 2 }],
      [66, 'rush', 'bf109', 3, { x: .2 }], [66.5, 'rush', 'bf109', 3, { x: .8 }], [68, 'rush', 'bf109', 3, { x: .5 }],
      [72, 'rise', 'bf109', 4, {}],
      [76, 'heavy', 'bf110', 3, {}], [78, 'cross', 'bf109', 4, { from: -1, y: 110 }],
      [84, 'stukas', 'ju87', 5, {}],
      [89, 'loop', 'bf109', 6, { red: true }],
      [95, 'bombers', 'he111', 4, { escort: 3 }],
      [102, 'cross', 'bf109', 5, { from: 1, y: 90 }], [103, 'rush', 'bf109', 3, { x: .5 }],
      [108, 'rise', 'bf109', 4, { red: true }],
      [114, 'heavy', 'bf110', 2, {}], [116, 'four', 'bf109', 4, { x: .5 }]
    ],
    final: [124, 'condor', 'fw200', 1, {}, 'THE CONDOR', 'Four engines. Leading the raid.']
  },
  bob5: {
    name: 'The Blitz', date: 'Night, 7 September 1940', where: 'London by night', tags: ['7 SEPTEMBER 1940', 'NIGHT', 'THE DOCKS'],
    brief: ['The docks are burning, and the bombers are coming back after dark, steering for the fires.',
      'At night you only see what the searchlights catch, and the glow of their exhausts. Stay in the light, and find the pathfinders who are marking the targets.'],
    start: { text: 'NIGHT PATROL', sub: '7 September 1940 · over London' },
    route: { d0: 9.0 * STRIP, dir: 1 }, scroll: 32, night: true,
    win: ['The pathfinders are down', 'Without their flares the stream has scattered. London burns, but it stands.'],
    waves: [
      [4, 'block', 'he111', 3, {}],
      [12, 'block', 'do17', 3, {}],
      [20, 'lowrun', 'ju88', 3, { x: .5 }],
      [28, 'block', 'he111', 4, { red: true }],
      [36, 'stream', 'he111', 5, {}],
      [46, 'block', 'do17', 4, {}],
      [52, 'leader', 'he111', 1, {}],
      [60, 'lowrun', 'ju88', 4, { x: .3 }],
      [66, 'stream', 'he111', 6, { red: true }],
      [72, 'block', 'ju88', 3, {}],
      [80, 'stream', 'do17', 6, {}],
      [90, 'block', 'he111', 5, {}]
    ],
    final: [101, 'holdgroup', 'he111', 4, { flares: true }, 'THE PATHFINDERS', 'They are dropping flares on the docks']
  }
};
/* ===================== Norway =====================
   The Norwegian ground: open sea with skerries up to the coast (D 1.4), then a fjord winding inland between
   mountains; an airfield on the flats beside it (Værnes, D about 2.5). The Arctic is a sea of its own. */
const NAF = { X: TERR.NAF_X, D: TERR.NAF_D };
const TIRPITZ_D = 3550;
Object.assign(MISSIONS, {
  nor1: {
    camp: 'nor', name: 'The Leads', date: 'April 1941', where: 'The Norwegian coast', tags: ['APRIL 1941', 'THE LEADS', 'SHIPPING STRIKE'],
    brief: ['German shipping runs north inside the skerries, in the Leads, where the islands hide it from the open sea. A convoy of freighters is moving up the coast today.',
      'Sink the freighters. Flak ships sail with them, and there are guns on the islands. Six ships sunk, and that cargo never reaches Narvik.'],
    start: { text: 'TALLY HO!', sub: 'April 1941 · the Norwegian Leads' },
    route: { d0: -4300, dir: 1, world: 'norway' }, scroll: 38, obj: 'strike', need: 6, what: 'SHIPS SUNK', short: 'Too many ships got away',
    win: ['Convoy scattered', 'The freighters are burning in the Leads. That cargo will not reach Narvik.'],
    ground: [
      [6, 'flak', 'isle', { x: 60 }], [10, 'freighter', 'sea', { x: 120, tgt: true, v: 8 }], [14, 'flak', 'isle', { x: 290 }],
      [18, 'freighter', 'sea', { x: 230, tgt: true, v: 8 }], [22, 'flakship', 'sea', { x: 150, v: 8 }], [27, 'heavy', 'isle', { x: 80 }],
      [31, 'freighter', 'sea', { x: 260, tgt: true, v: 8 }], [35, 'flak', 'isle', { x: 180 }], [40, 'freighter', 'sea', { x: 100, tgt: true, v: 6 }],
      [44, 'flakship', 'sea', { x: 240, v: 8 }], [48, 'coastal', 'isle', { x: 300 }], [55, 'freighter', 'sea', { x: 170, tgt: true, v: 8 }],
      [60, 'heavy', 'isle', { x: 60 }], [62, 'flak', 'isle', { x: 300 }], [68, 'freighter', 'sea', { x: 250, tgt: true, v: 8 }],
      [72, 'flakship', 'sea', { x: 110, v: 8 }], [78, 'freighter', 'sea', { x: 140, tgt: true, v: 8 }], [82, 'coastal', 'isle', { x: 40 }],
      [86, 'freighter', 'sea', { x: 280, tgt: true, v: 8 }],
      [96, 'flakship', 'sea', { x: 100, final: true, grp: 'fin', hold: { y: 230, T: 999, grp: 'fin' } }], [96, 'flakship', 'sea', { x: 260, final: true, grp: 'fin' }], [99, 'freighter', 'sea', { x: 180, tgt: true, final: true, grp: 'fin' }]
    ],
    waves: [
      [4, 'v', 'bf109', 4, { x: .5 }], [9, 'floats', 'ar196', 2, { from: 1, y: 140 }], [15, 'four', 'bf109', 4, { x: .4 }],
      [21, 'heavy', 'bf110', 2, {}], [27, 'floats', 'ar196', 3, { from: -1, y: 120, red: true }], [33, 'rise', 'bf109', 3, {}],
      [40, 'pass', 'bf109', 4, { side: 1 }], [46, 'heavy', 'bf110', 2, { red: true }], [52, 'floats', 'ar196', 2, { from: 1, y: 100 }],
      [58, 'four', 'bf109', 4, { x: .6, red: true }], [65, 'sweep', 'bf109', 5, { from: -1 }], [72, 'heavy', 'bf110', 3, {}],
      [79, 'rise', 'bf109', 4, {}], [86, 'floats', 'ar196', 3, { from: -1, y: 150 }], [92, 'four', 'bf109', 4, { x: .5 }]
    ],
    events: [[50, 'uboat', { x: 250, y: 150, stay: 11 }]],
    final: [98, 'ground', null, 0, {}, 'THE ESCORT', 'Two flak ships guard the last freighter']
  },
  nor2: {
    camp: 'nor', name: 'Måløy', date: '27 December 1941', where: 'Up the fjord to Vågsøy', tags: ['27 DECEMBER 1941', 'VÅGSØY', 'OPERATION ARCHERY'],
    brief: ['Commandos are going ashore at Måløy, and the guns along the fjord can sink their landing craft. Fly up the fjord ahead of the raid and silence them.',
      'The coastal batteries are slow, but a single shell from one does terrible damage. At the head of the fjord is the fort on Måløy island.'],
    start: { text: 'INTO THE FJORD', sub: '27 December 1941 · Vågsøy' },
    route: { d0: 1900, dir: 1, world: 'norway' }, scroll: 36,
    win: ['The guns are silent', 'The Måløy battery is out of action and the commandos are re-embarking. The fjord was ours today.'],
    ground: [
      [5, 'flak', 'L'], [8, 'coastal', 'R'], [12, 'flak', 'R'], [15, 'heavy', 'L'], [19, 'coastal', 'L'], [23, 'flak', 'L'], [24, 'flak', 'R'],
      [28, 'freighter', 'C', { off: -8 }], [31, 'coastal', 'R'], [35, 'heavy', 'R'], [38, 'flak', 'L'], [42, 'coastal', 'L'], [44, 'flak', 'R'],
      [49, 'heavy', 'L'], [52, 'freighter', 'C', { off: 10 }], [55, 'coastal', 'R'], [58, 'flak', 'L'], [62, 'coastal', 'L'], [63, 'flak', 'R'],
      [67, 'heavy', 'R'], [71, 'flakship', 'C'], [75, 'coastal', 'R'], [76, 'coastal', 'L'], [80, 'flak', 'L'], [83, 'heavy', 'L'], [86, 'flak', 'R'],
      [90, 'coastal', 'R'], [92, 'flak', 'L'],
      [101, 'fort', 'R', { off: 48, final: true, hold: { y: 230, T: 999 } }]
    ],
    waves: [
      [4, 'v', 'bf109', 4, { x: .5 }], [10, 'four', 'bf109', 4, { x: .6 }], [17, 'heavy', 'bf110', 2, { rockets: true }],
      [24, 'pass', 'bf109', 4, { side: -1 }], [31, 'rise', 'bf109', 3, { red: true }], [38, 'heavy', 'bf110', 2, { rockets: true }],
      [46, 'four', 'bf109', 4, { x: .4 }], [53, 'sweep', 'bf109', 5, { from: 1, red: true }], [60, 'heavy', 'bf110', 3, { rockets: true }],
      [68, 'pass', 'bf109', 4, { side: 1 }], [75, 'rise', 'bf109', 4, {}], [82, 'heavy', 'bf110', 2, { rockets: true, red: true }],
      [90, 'four', 'bf109', 4, { x: .5 }], [112, 'pass', 'bf109', 4, { side: -1 }], [126, 'heavy', 'bf110', 2, { rockets: true }]
    ],
    events: [[44, 'sboats', { n: 3 }], [84, 'sboats', { n: 2 }]],
    final: [101, 'ground', null, 0, {}, 'THE FORT', 'Three coastal guns on Måløy island']
  },
  nor3: {
    camp: 'nor', name: 'The Golden Comb', date: '13 September 1942', where: 'The Barents Sea', tags: ['13 SEPTEMBER 1942', 'CONVOY PQ 18', 'BARENTS SEA'],
    brief: ['Convoy PQ 18 is carrying tanks and aircraft to Russia, round the North Cape. The Luftwaffe has torpedo bombers in the north of Norway, and they come in low over the water, in a long line abreast.',
      'Stay with the ships and stop the torpedo bombers before they drop. A torpedo already running can still be stopped.'],
    start: { text: 'CONVOY ESCORT', sub: '13 September 1942 · the Barents Sea' },
    route: { d0: 0, dir: 1, world: 'arctic' }, scroll: 30, fighter: 'bf110', obj: 'convoy',
    win: ['Convoy through', 'PQ 18 sails on towards Archangel. The comb was broken short of the ships.'],
    waves: [
      [8, 'torp', 'he111', 2, { from: -1, y: 160 }], [14, 'divebomb', 'ju88', 3, {}], [20, 'torp', 'he111', 3, { from: 1, y: 220 }],
      [27, 'torp', 'he111', 4, { from: -1, y: 240, red: true }], [34, 'divebomb', 'ju88', 4, {}], [41, 'torp', 'he111', 2, { from: -1, y: 140 }], [42, 'torp', 'he111', 2, { from: 1, y: 300 }],
      [50, 'block', 'ju88', 3, { bomb: true }], [57, 'torp', 'he111', 4, { from: 1, y: 200 }], [64, 'divebomb', 'ju88', 4, { red: true }],
      [71, 'torp', 'he111', 3, { from: -1, y: 180 }], [72, 'torp', 'he111', 3, { from: 1, y: 260 }], [81, 'block', 'ju88', 4, { bomb: true }], [88, 'divebomb', 'ju88', 3, {}]
    ],
    events: [[45, 'uboat', { x: 40, y: 190, stay: 9, torp: true }], [77, 'uboat', { x: 320, y: 240, stay: 9, torp: true }]],
    final: [97, 'comb', 'he111', 10, {}, 'THE GOLDEN COMB', 'Torpedo bombers, line abreast, from both sides']
  },
  nor4: {
    camp: 'nor', name: 'Værnes', date: 'May 1943', where: 'The airfield up the fjord', tags: ['MAY 1943', 'VÆRNES', 'AIRFIELD STRIKE'],
    brief: ['The bombers that hunt the Arctic convoys fly from Værnes, up the fjord. The squadron is going in low to catch them on the ground.',
      'Destroy eight aircraft at the field. The Focke-Wulfs of the defence are already up, and the field is ringed with flak.'],
    start: { text: 'GOING IN LOW', sub: 'May 1943 · Værnes' },
    route: { d0: 0, dir: 1, world: 'norway' }, scroll: 38, fighter: 'fw190', obj: 'strike', need: 8, what: 'AIRCRAFT DESTROYED', short: 'Too many aircraft left intact',
    win: ['Field wrecked', 'Værnes is a field of burning wrecks. Those bombers will not reach the convoys.'],
    ground: [
      [8, 'flak', 'isle', { x: 70 }], [13, 'flak', 'isle', { x: 280 }],
      ['abs', 'heavy', NAF.X - 74, NAF.D - 10, { grp: 'field', hold: { y: 210, T: 40, grp: 'field', ev: 'scramble', evo: { n: 3 } } }],
      ['abs', 'heavy', NAF.X + 70, NAF.D + 70, {}], ['abs', 'flak', NAF.X - 60, NAF.D + 150, {}], ['abs', 'flak', NAF.X + 60, NAF.D - 150, {}],
      ['abs', 'flak', NAF.X + 64, NAF.D - 20, {}], ['abs', 'flak', NAF.X - 64, NAF.D - 140, {}],
      ...[[-30, -150, 'ju88'], [-30, -100, 'bf109'], [-30, -60, 'fw190'], [-30, 52, 'fw190'], [-30, 120, 'ju88'],
        [30, -130, 'ju88'], [30, -78, 'bf109'], [30, -38, 'fw190'], [30, 58, 'bf109'], [30, 100, 'fw190'], [30, 150, 'bf109']]
        .map(([dx, dd, type]) => ['abs', 'parked', NAF.X + dx * 1.15, NAF.D + dd, { type, size: type === 'ju88' ? 62 : 40, hd: dx < 0 ? 0 : Math.PI, tgt: true, grp: 'field' }]),
      [62, 'flak', 'L'], [66, 'heavy', 'R'], [71, 'flak', 'R'], [76, 'coastal', 'L'], [82, 'flak', 'L'], [86, 'heavy', 'R']
    ],
    waves: [
      [4, 'v', 'bf109', 4, { x: .5 }], [10, 'four', 'fw190', 4, { x: .5 }], [17, 'hunt', 'fw190', 2, {}], [24, 'rise', 'fw190', 3, {}],
      [31, 'hunt', 'fw190', 2, {}], [38, 'pass', 'bf109', 4, { side: 1 }], [45, 'heavy', 'bf110', 2, { rockets: true }],
      [52, 'four', 'fw190', 4, { x: .4, red: true }], [59, 'hunt', 'fw190', 3, {}], [67, 'rise', 'fw190', 4, {}],
      [75, 'heavy', 'bf110', 2, { rockets: true }], [83, 'four', 'fw190', 4, { x: .6 }]
    ],
    final: [93, 'aces', 'fw190', 4, {}, 'THE JAGDSTAFFEL', 'Four Focke-Wulfs, and they will not go home']
  },
  nor5: {
    camp: 'nor', name: 'Tirpitz', date: '3 April 1944', where: 'Kåfjord', tags: ['3 APRIL 1944', 'KÅFJORD', 'OPERATION TUNGSTEN'],
    brief: ['Tirpitz is lying in Kåfjord behind her nets, and while she lies there every Arctic convoy is in danger. The Barracudas from the carriers will go in at dawn.',
      'They need her flak silenced first. Go in ahead of them and take out her guns, and keep the fighters off. Her main turrets will fire on aircraft too.'],
    start: { text: 'GO IN!', sub: '3 April 1944 · Kåfjord' },
    route: { d0: 0, dir: 1, world: 'norway' }, scroll: 0, fighter: 'fw190', orbit: { X: TERR.fjordX(TIRPITZ_D), D: TIRPITZ_D, cy: .3 }, setup: 'tirpitz', finale: 'bombers',
    win: ['Tirpitz hit', 'Fourteen hits on the battleship. She will not sail against the convoys for months.'],
    waves: [
      [8, 'four', 'bf109', 4, { x: .5 }], [17, 'hunt', 'fw190', 2, {}], [27, 'pass', 'bf109', 4, { side: 1 }], [36, 'hunt', 'fw190', 3, {}],
      [47, 'four', 'fw190', 4, { x: .4 }], [57, 'rise', 'bf109', 4, { red: true }], [67, 'hunt', 'fw190', 3, {}], [78, 'four', 'fw190', 4, { x: .6 }],
      [89, 'hunt', 'fw190', 3, {}], [100, 'pass', 'fw190', 4, { side: -1, red: true }], [112, 'hunt', 'fw190', 3, {}], [124, 'four', 'fw190', 4, { x: .5 }],
      [136, 'hunt', 'fw190', 3, {}], [148, 'rise', 'fw190', 4, {}], [160, 'hunt', 'fw190', 4, {}], [175, 'four', 'fw190', 4, { x: .5 }], [190, 'hunt', 'fw190', 4, {}]
    ],
    events: [[38, 'smoke', {}]],
    final: [2, 'ground', null, 0, {}, 'TIRPITZ', 'Silence her guns']
  }
});
for (const id of ['bob1', 'bob2', 'bob3', 'bob4', 'bob5']) MISSIONS[id].camp = 'bob';
const CAMPAIGN_MISSIONS = { bob: ['bob1', 'bob2', 'bob3', 'bob4', 'bob5'], nor: ['nor1', 'nor2', 'nor3', 'nor4', 'nor5'] };
const MISSION_ORDER = [].concat(...Object.values(CAMPAIGN_MISSIONS));
const MENU_ROUTE = { d0: 0, dir: 1 };

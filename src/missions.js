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
/* ===================== North Africa =====================
   The desert ground: the sea, the coast at D 1.25 with Tobruk's harbour at X 120, then sand, escarpments, wadis,
   and the road running inland (X 150 to 270). */
const col = (t0, n, gap, kinds, o) => Array.from({ length: n }, (_, i) => [t0 + i * gap, kinds[i % kinds.length], 'road', Object.assign({ off: (i % 2 ? 5 : -5), v: o.v, tgt: true }, o.x || {})]);
Object.assign(MISSIONS, {
  naf1: {
    camp: 'naf', name: 'The Coast Road', date: 'November 1941', where: 'Cyrenaica', tags: ['NOVEMBER 1941', 'OPERATION CRUSADER', 'THE ROAD'],
    brief: ['Rommel\'s supplies come up one road, from the ports to the front. Today a long column is on it: trucks, fuel bowsers, a few tanks, and flak riding with them.',
      'Go down the road and destroy twelve vehicles. The fuel goes up like a bomb, and takes what is beside it. At the end of the road is the dump they are filling.'],
    start: { text: 'DOWN THE ROAD', sub: 'November 1941 · Cyrenaica' },
    route: { d0: 1100, dir: 1, world: 'desert' }, scroll: 38, fighter: 'c202', obj: 'strike', need: 12, what: 'VEHICLES DESTROYED', short: 'Too much got through',
    win: ['The column is burning', 'Smoke all along the road. The front will be short of fuel for a week.'],
    ground: [
      [6, 'flak', 70], [9, 'heavy', 300],
      ...col(8, 6, 3.2, ['truck', 'truck', 'fueltruck', 'halftrack', 'truck', 'tank'], { v: 10 }),
      [30, 'flak', 290], [33, 'flak', 60],
      ...col(34, 7, 3, ['truck', 'fueltruck', 'tank', 'truck', 'halftrack', 'truck', 'fueltruck'], { v: -14 }),
      [55, 'heavy', 50], [58, 'flak37', 310],
      ...col(58, 7, 3, ['tank', 'truck', 'truck', 'fueltruck', 'halftrack', 'truck', 'tank'], { v: 10 }),
      [82, 'flak', 80], [85, 'heavy', 300],
      [99, 'dump', 'road', { off: -46, final: true, grp: 'fin' }], [99, 'dump', 'road', { off: 46, final: true, grp: 'fin' }], [104, 'dump', 'road', { off: -40, final: true, grp: 'fin', hold: { y: 190, T: 999, grp: 'fin' } }],
      [101, 'flak', 'road', { off: -86, final: true, grp: 'fin' }], [101, 'flak', 'road', { off: 86, final: true, grp: 'fin' }], [103, 'halftrack', 'road', { off: 0, final: true, grp: 'fin' }]
    ],
    events: [[52, 'scatter', {}]],
    waves: [
      [4, 'v', 'bf109', 4, { x: .5 }], [11, 'four', 'c202', 4, { x: .4 }], [18, 'stukas', 'ju87', 4, {}], [25, 'pass', 'bf109', 4, { side: 1 }],
      [32, 'sweep', 'c202', 4, { from: -1, red: true }], [40, 'heavy', 'bf110', 2, { rockets: true }], [47, 'four', 'bf109', 4, { x: .6 }],
      [56, 'stukas', 'ju87', 5, { red: true }], [64, 'rise', 'c202', 4, {}], [72, 'pass', 'bf109', 4, { side: -1 }], [80, 'four', 'c202', 4, { x: .5 }], [88, 'heavy', 'bf110', 2, { rockets: true }]
    ],
    final: [101, 'ground', null, 0, {}, 'THE FUEL DUMP', 'Drums by the thousand, under nets']
  },
  naf2: {
    camp: 'naf', name: 'The Tobruk Run', date: 'August 1941', where: 'Off the Libyan coast', tags: ['AUGUST 1941', 'TOBRUK', 'CONVOY'],
    brief: ['Tobruk is besieged, and everything its garrison needs comes in by sea, on the run from Alexandria. Two colliers and a destroyer are making the run in daylight.',
      'Keep the Stukas and the Italian torpedo bombers off them until they reach the harbour. The Regia Marina has fast boats out as well.'],
    start: { text: 'CONVOY ESCORT', sub: 'August 1941 · the Tobruk run' },
    route: { d0: -3300, dir: 1, world: 'desert' }, scroll: 30, fighter: 'bf109', obj: 'convoy',
    win: ['Into Tobruk', 'The ships are alongside in the harbour. The garrison eats, and fights on.'],
    waves: [
      [7, 'divebomb', 'ju87', 3, {}], [13, 'torp', 'sm79', 2, { from: -1, y: 170 }], [19, 'four', 'bf109', 4, { x: .5 }], [25, 'divebomb', 'ju87', 4, { red: true }],
      [31, 'torp', 'sm79', 3, { from: 1, y: 240 }], [38, 'block', 'ju88', 3, { bomb: true }], [44, 'pass', 'c202', 4, { side: 1 }],
      [56, 'divebomb', 'ju87', 4, {}], [62, 'torp', 'sm79', 2, { from: -1, y: 150 }], [63, 'torp', 'sm79', 2, { from: 1, y: 280 }],
      [71, 'four', 'c202', 4, { x: .4, red: true }], [78, 'divebomb', 'ju87', 5, {}], [86, 'torp', 'sm79', 3, { from: -1, y: 210 }]
    ],
    events: [[49, 'mas', { n: 3 }]],
    final: [96, 'stukafinal', 'ju87', 10, {}, 'THE STUKA PARADE', 'Ten Stukas, one after another']
  },
  naf3: {
    camp: 'naf', name: 'El Alamein', date: '24 October 1942', where: 'The Alamein line', tags: ['24 OCTOBER 1942', 'EL ALAMEIN', 'THE 88s'],
    brief: ['The battle has begun. The armour is trying to break through the minefields, and the 88s dug in behind them are killing tanks at two miles.',
      'Knock out six of the 88 batteries. They will turn on you as soon as you are in range. The weather has been threatening all morning.'],
    start: { text: 'OVER THE LINE', sub: '24 October 1942 · El Alamein' },
    route: { d0: 2400, dir: 1, world: 'desert' }, scroll: 34, fighter: 'bf109', obj: 'strike', need: 6, what: '88s KNOCKED OUT', short: 'Too many 88s left firing',
    win: ['The 88s are silent', 'The armour is through the gap. It is the beginning of the end in Africa.'],
    ground: [
      [6, 'flak', 90], [10, 'heavy', 250, { tgt: true }], [14, 'tank', 120, { hd: -Math.PI / 2, v: 6 }], [16, 'flak37', 320],
      [20, 'heavy', 80, { tgt: true }], [24, 'halftrack', 'road', { off: 6, v: -10 }], [27, 'tank', 260, { hd: -Math.PI / 2, v: 6 }],
      [31, 'heavy', 300, { tgt: true }], [34, 'flak', 60], [38, 'tank', 200, { hd: -Math.PI / 2, v: 6 }], [41, 'heavy', 110, { tgt: true }], [44, 'flak', 280],
      [48, 'dump', 330], [52, 'heavy', 240, { tgt: true }], [55, 'flak37', 70], [58, 'tank', 150, { hd: -Math.PI / 2, v: 6 }], [62, 'heavy', 60, { tgt: true }],
      [66, 'halftrack', 'road', { off: -6, v: -10 }], [70, 'heavy', 290, { tgt: true }], [74, 'flak', 180], [78, 'heavy', 130, { tgt: true }], [82, 'tank', 260, { hd: -Math.PI / 2, v: 6 }],
      [86, 'heavy', 220, { tgt: true }],
      [99, 'tank', 120, { hd: -Math.PI / 2, final: true, grp: 'fin' }], [101, 'tank', 240, { hd: -Math.PI / 2, final: true, grp: 'fin' }], [103, 'tank', 180, { hd: -Math.PI / 2, final: true, grp: 'fin' }],
      [97, 'halftrack', 80, { hd: -Math.PI / 2, final: true, grp: 'fin' }], [97, 'halftrack', 290, { hd: -Math.PI / 2, final: true, grp: 'fin' }], [104, 'heavy', 300, { final: true, grp: 'fin', hold: { y: 170, T: 999, grp: 'fin' } }]
    ],
    events: [[46, 'storm', { T: 20 }]],
    waves: [
      [4, 'v', 'bf109', 4, { x: .5 }], [10, 'stukas', 'ju87', 4, {}], [17, 'four', 'bf109', 4, { x: .4 }], [24, 'heavy', 'bf110', 2, { rockets: true }],
      [31, 'pass', 'c202', 4, { side: 1, red: true }], [38, 'stukas', 'ju87', 5, {}], [45, 'rise', 'bf109', 4, {}], [54, 'hunt', 'bf109', 3, {}],
      [62, 'four', 'c202', 4, { x: .6 }], [69, 'stukas', 'ju87', 5, { red: true }], [76, 'pass', 'bf109', 4, { side: -1 }], [84, 'heavy', 'bf110', 3, { rockets: true }], [91, 'four', 'bf109', 4, { x: .5 }]
    ],
    final: [100, 'ground', null, 0, {}, 'THE PANZER COUNTERATTACK', 'Three tanks and their flak, coming for the gap']
  },
  naf4: {
    camp: 'naf', name: 'Tank Busters', date: 'March 1943', where: 'Tunisia', tags: ['MARCH 1943', 'TUNISIA', 'ANTI-TANK'],
    brief: ['A panzer division is moving up to counter-attack, spread across the desert in battle order. Every tank stopped now is one the infantry will not have to face.',
      'Destroy ten tanks. Machine guns do little against their armour: get the cannon on them, and come at the thin plates from above.'],
    start: { text: 'TANK HUNT', sub: 'March 1943 · Tunisia' },
    route: { d0: 3600, dir: 1, world: 'desert' }, scroll: 32, fighter: 'fw190', obj: 'strike', need: 10, what: 'TANKS DESTROYED', short: 'The panzers got through',
    win: ['The counter-attack is broken', 'Burning tanks across ten miles of desert. The infantry hold the wadi.'],
    ground: [
      ...[[8, 100], [9, 230], [16, 60], [17, 170], [18, 290], [27, 130], [28, 250], [37, 80], [38, 200], [39, 310], [48, 150], [49, 270], [58, 100], [59, 220],
        [70, 70], [71, 180], [72, 300], [82, 130], [83, 250]].map(([t, x]) => [t, 'tank', x, { hd: -Math.PI / 2, v: 9, tgt: true }]),
      [12, 'halftrack', 160, { hd: -Math.PI / 2, v: 9 }], [30, 'halftrack', 190, { hd: -Math.PI / 2, v: 9 }], [44, 'halftrack', 210, { hd: -Math.PI / 2, v: 9 }], [62, 'halftrack', 160, { hd: -Math.PI / 2, v: 9 }],
      [22, 'heavy', 320], [52, 'heavy', 40], [76, 'flak37', 330],
      [98, 'tiger', 110, { hd: -Math.PI / 2, v: 4, final: true, grp: 'fin' }], [99, 'tiger', 250, { hd: -Math.PI / 2, v: 4, final: true, grp: 'fin' }], [101, 'tiger', 180, { hd: -Math.PI / 2, v: 4, final: true, grp: 'fin', hold: { y: 150, T: 999, grp: 'fin' } }],
      [100, 'halftrack', 60, { hd: -Math.PI / 2, v: 4, final: true, grp: 'fin' }], [100, 'halftrack', 310, { hd: -Math.PI / 2, v: 4, final: true, grp: 'fin' }]
    ],
    events: [[56, 'tigers', { n: 2, tgt: true }]],
    waves: [
      [4, 'v', 'bf109', 4, { x: .5 }], [11, 'four', 'fw190', 4, { x: .4 }], [18, 'stukas', 'ju87', 4, {}], [25, 'hunt', 'fw190', 2, {}],
      [33, 'pass', 'bf109', 4, { side: 1, red: true }], [41, 'heavy', 'bf110', 2, { rockets: true }], [49, 'four', 'fw190', 4, { x: .6 }],
      [58, 'stukas', 'ju87', 5, {}], [66, 'hunt', 'fw190', 3, {}], [74, 'rise', 'bf109', 4, { red: true }], [82, 'four', 'fw190', 4, { x: .5 }], [90, 'heavy', 'bf110', 2, { rockets: true }]
    ],
    final: [99, 'ground', null, 0, {}, 'THE TIGERS', 'Three heavy tanks, with flak beside them']
  },
  naf5: {
    camp: 'naf', name: 'Palm Sunday', date: '18 April 1943', where: 'Off Cape Bon', tags: ['18 APRIL 1943', 'CAPE BON', 'THE AIRLIFT'],
    brief: ['The Axis army in Tunisia is trapped, and is being kept alive by air: streams of Ju 52 transports flying low over the sea from Sicily, with fighters above them.',
      'Bring down twenty of the transports before they reach the coast. There are Gigants among them today: six engines, and the biggest aircraft you have ever seen.'],
    start: { text: 'TALLY HO!', sub: '18 April 1943 · off Cape Bon' },
    route: { d0: -4200, dir: 1, world: 'desert' }, scroll: 34, fighter: 'c202', obj: 'airstrike', need: 20, what: 'TRANSPORTS DOWN', short: 'Too many transports got through',
    win: ['The airlift is broken', 'Wreckage and life jackets all over the sea off Cape Bon. The trap is shut.'],
    waves: [
      [4, 'stream', 'ju52', 4, { tgt: true }], [9, 'four', 'bf109', 4, { x: .5 }], [14, 'bombers', 'ju52', 3, { tgt: true, escort: 2 }], [20, 'stream', 'ju52', 5, { tgt: true }],
      [26, 'pass', 'c202', 4, { side: 1 }], [31, 'bombers', 'ju52', 3, { tgt: true }], [37, 'four', 'bf109', 4, { x: .3, red: true }], [42, 'stream', 'ju52', 5, { tgt: true }],
      [50, 'bombers', 'me323', 2, { tgt: true, escort: 2 }], [58, 'hunt', 'c202', 3, {}], [63, 'stream', 'ju52', 5, { tgt: true }], [70, 'bombers', 'ju52', 3, { tgt: true, escort: 2 }],
      [77, 'four', 'bf109', 4, { x: .6 }], [82, 'stream', 'ju52', 4, { tgt: true }], [88, 'bombers', 'me323', 2, { tgt: true }]
    ],
    final: [100, 'gigant', 'me323', 1, {}, 'THE GIGANT', 'Six engines, and a company of men inside']
  }
});
/* ===================== France =====================
   Normandy: the sea, the beach at D 1.35 (obstacles on it), the bluff, then the bocage, and the main road
   (X 100 to 250). Diver is flown over Kent, on the English ground, out towards the coast. */
const FC = TERR.F_COAST;
const site = (t, x, o) => [[t, 'ramp', x, Object.assign({ hd: Math.PI / 2 + .45, tgt: true }, o)], [t + 1.4, 'ski', x + (x < 180 ? 70 : -70), Object.assign({ hd: 0, tgt: true }, o)], [t - 1, 'heavy', x < 180 ? 320 : 40, o && o.final ? { final: true, grp: 'fin' } : {}], [t + 3, 'flak', x + (x < 180 ? 30 : -30), o && o.final ? { final: true, grp: 'fin' } : {}]];
Object.assign(MISSIONS, {
  fra1: {
    camp: 'fra', name: 'Noball', date: 'February 1944', where: 'The Pas-de-Calais', tags: ['FEBRUARY 1944', 'NOBALL', 'V-1 SITES'],
    brief: ['In the woods behind the French coast the Germans are building launching ramps, all aimed at London, and the buildings shaped like skis where the flying bombs are kept.',
      'Destroy six of the ramps and their buildings. The sites are ringed with flak, and some of the ramps are already finished.'],
    start: { text: 'NOBALL TARGETS', sub: 'February 1944 · the Pas-de-Calais' },
    route: { d0: FC + 260, dir: 1, world: 'normandy' }, scroll: 36, fighter: 'fw190', obj: 'strike', need: 6, what: 'SITES DESTROYED', short: 'Too many sites left standing',
    win: ['The sites are wrecked', 'Smoking rubble where the ramps stood. Fewer of them will fly at London.'],
    ground: [
      ...site(12, 110), [18, 'flak37', 300], ...site(30, 250), [38, 'heavy', 90], ...site(50, 120), [57, 'flak', 300], ...site(70, 240), [77, 'heavy', 70], [84, 'flak37', 280],
      [97, 'ramp', 110, { hd: Math.PI / 2 + .45, tgt: true, final: true, grp: 'fin' }], [98.5, 'ski', 200, { hd: 0, tgt: true, final: true, grp: 'fin' }],
      [101, 'ramp', 260, { hd: Math.PI / 2 + .45, tgt: true, final: true, grp: 'fin', hold: { y: 180, T: 999, grp: 'fin' } }], [99, 'heavy', 320, { final: true, grp: 'fin' }], [99, 'heavy', 40, { final: true, grp: 'fin' }], [102, 'flak', 180, { final: true, grp: 'fin' }]
    ],
    waves: [
      [4, 'v', 'fw190', 4, { x: .5 }], [11, 'four', 'bf109', 4, { x: .4 }], [18, 'hunt', 'fw190', 2, {}], [25, 'pass', 'fw190', 4, { side: 1 }],
      [33, 'heavy', 'bf110', 2, { rockets: true }], [41, 'four', 'fw190', 4, { x: .6, red: true }], [49, 'rise', 'bf109', 4, {}], [57, 'hunt', 'fw190', 3, {}],
      [65, 'four', 'fw190', 4, { x: .4 }], [73, 'pass', 'bf109', 4, { side: -1, red: true }], [81, 'hunt', 'fw190', 3, {}], [89, 'four', 'fw190', 4, { x: .5 }]
    ],
    final: [100, 'ground', null, 0, {}, 'THE BIG SITE', 'Two ramps ready to fire']
  },
  fra2: {
    camp: 'fra', name: 'D-Day', date: '6 June 1944', where: 'Over the beaches', tags: ['6 JUNE 1944', 'NORMANDY', 'THE LANDINGS'],
    brief: ['The landing craft are going in. On the bluffs above the beach the bunkers are waiting for them: casemates with guns that fire straight down the sand, and machine-gun pits.',
      'Silence eight of the beach defences before the first wave reaches the shore. Then go inland and find the battery that is shelling the beach.'],
    start: { text: 'D-DAY', sub: '6 June 1944 · over the beaches' },
    route: { d0: FC - 1330, dir: 1, world: 'normandy' }, scroll: 30, fighter: 'fw190', obj: 'strike', need: 8, what: 'DEFENCES SILENCED', short: 'The beach defences are still firing',
    win: ['The beach is ours', 'The bunkers are silent and the troops are off the sand. The way inland is open.'],
    ground: [
      ...[[60, -120], [120, -160], [200, -110], [280, -170], [90, -330], [170, -300], [250, -350], [320, -310], [60, -520], [140, -480], [220, -540], [300, -500]].map(([x, dd]) => ['abs', 'lcvp', x, FC + dd, { hd: Math.PI / 2, v: 22 }]),
      ['abs', 'allydd', 40, FC - 640, { hd: 0, v: 0 }], ['abs', 'allydd', 320, FC - 820, { hd: Math.PI, v: 0 }],
      ['abs', 'casemate', 70, FC + 44, { hd: -Math.PI / 2, tgt: true, grp: 'beach' }], ['abs', 'casemate', 290, FC + 40, { hd: -Math.PI / 2, tgt: true, grp: 'beach', hold: { y: 250, T: 55, grp: 'beach' } }],
      ['abs', 'casemate', 180, FC + 70, { hd: -Math.PI / 2, tgt: true, grp: 'beach' }],
      ...[[30, 30], [125, 34], [230, 32], [340, 36], [100, 78], [260, 80]].map(([x, dd]) => ['abs', 'tobruk', x, FC + dd, { tgt: true, grp: 'beach' }]),
      ['abs', 'heavy', 40, FC + 120, { tgt: true, grp: 'beach' }], ['abs', 'heavy', 320, FC + 130, { tgt: true, grp: 'beach' }], ['abs', 'flak', 180, FC + 140, {}],
      [58, 'flak', 70], [62, 'heavy', 300], [66, 'halftrack', 'road', { v: -10 }], [70, 'flak37', 60], [74, 'tank', 'road', { off: 6, v: -10 }], [78, 'flak', 290], [82, 'truck', 'road', { off: -6, v: -12 }],
      [97, 'casemate', 120, { hd: -Math.PI / 2, final: true, grp: 'fin' }], [97, 'casemate', 250, { hd: -Math.PI / 2, final: true, grp: 'fin' }], [100, 'heavy', 60, { final: true, grp: 'fin' }],
      [101, 'tobruk', 190, { final: true, grp: 'fin', hold: { y: 200, T: 999, grp: 'fin' } }], [99, 'tobruk', 320, { final: true, grp: 'fin' }]
    ],
    events: [[34, 'priller', { y: 380 }]],
    waves: [
      [6, 'four', 'fw190', 4, { x: .5 }], [16, 'hunt', 'fw190', 2, {}], [27, 'pass', 'fw190', 4, { side: 1 }], [44, 'heavy', 'ju88', 2, {}],
      [52, 'four', 'fw190', 4, { x: .4, red: true }], [62, 'hunt', 'fw190', 3, {}], [72, 'rise', 'bf109', 4, {}], [82, 'four', 'fw190', 4, { x: .6 }], [90, 'hunt', 'fw190', 2, {}]
    ],
    final: [100, 'ground', null, 0, {}, 'THE BATTERY', 'Two casemates shelling the beach']
  },
  fra3: {
    camp: 'fra', name: 'The Bocage', date: 'June 1944', where: 'South of Bayeux', tags: ['JUNE 1944', 'THE BOCAGE', 'ARMED RECONNAISSANCE'],
    brief: ['The panzer divisions are coming up to the front, moving by road between the hedges. In daylight they are ours.',
      'Destroy twelve vehicles on the roads. Watch the hedgerows: there is flak in every orchard, and the heavy tanks are on the move.'],
    start: { text: 'ROADS IN SIGHT', sub: 'June 1944 · the bocage' },
    route: { d0: 2600, dir: 1, world: 'normandy' }, scroll: 34, fighter: 'fw190', obj: 'strike', need: 12, what: 'VEHICLES DESTROYED', short: 'Too many got through to the front',
    win: ['The roads are blocked', 'Burnt-out tanks in the lanes. That division reaches the front a day late and half the size.'],
    ground: [
      [6, 'flak', 60], [9, 'flak37', 300],
      ...col(10, 6, 3.3, ['truck', 'tank', 'halftrack', 'truck', 'fueltruck', 'tank'], { v: -10 }),
      [32, 'heavy', 70], [35, 'flak', 300],
      ...col(36, 6, 3.2, ['tank', 'truck', 'fueltruck', 'tank', 'halftrack', 'truck'], { v: 8 }),
      [58, 'flak37', 50], [61, 'heavy', 310],
      ...col(62, 6, 3.2, ['halftrack', 'tank', 'truck', 'tank', 'fueltruck', 'truck'], { v: -10 }),
      [85, 'flak', 80],
      [97, 'tiger', 'road', { off: -10, final: true, grp: 'fin' }], [99, 'tiger', 'road', { off: 10, final: true, grp: 'fin' }], [96, 'halftrack', 'road', { off: 34, final: true, grp: 'fin' }],
      [101, 'fueltruck', 'road', { off: -32, final: true, grp: 'fin', hold: { y: 180, T: 999, grp: 'fin' } }], [100, 'flak', 'road', { off: 70, final: true, grp: 'fin' }]
    ],
    events: [[50, 'tigers', { n: 2, tgt: true }], [74, 'jets', { n: 2 }]],
    waves: [
      [4, 'v', 'fw190', 4, { x: .5 }], [11, 'four', 'bf109', 4, { x: .4 }], [18, 'hunt', 'fw190', 2, {}], [25, 'pass', 'fw190', 4, { side: -1 }],
      [33, 'heavy', 'bf110', 2, { rockets: true }], [41, 'four', 'fw190', 4, { x: .6, red: true }], [49, 'rise', 'bf109', 4, {}], [57, 'hunt', 'fw190', 3, {}],
      [65, 'four', 'fw190', 4, { x: .4 }], [81, 'hunt', 'fw190', 3, { red: true }], [89, 'four', 'fw190', 4, { x: .5 }]
    ],
    final: [100, 'ground', null, 0, {}, 'THE TIGERS', 'Two Tigers and their fuel, at the crossroads']
  },
  fra4: {
    camp: 'fra', name: 'Diver', date: 'July 1944', where: 'Over Kent', tags: ['JULY 1944', 'OPERATION DIVER', 'FLYING BOMBS'],
    brief: ['The flying bombs are coming over the Channel day and night, straight for London. They are faster than most of our fighters and they do not turn.',
      'Shoot down twenty-two of them over Kent. Not too close: when the warhead goes up, it takes everything near it.'],
    start: { text: 'DIVER PATROL', sub: 'July 1944 · over Kent' },
    route: { d0: 6 * STRIP, dir: -1 }, scroll: 40, noEcho: true, obj: 'airstrike', need: 22, what: 'V-1s DOWN', short: 'Too many reached London',
    win: ['London is spared', 'Twenty-two fewer craters in the city. The patrols will fly again tonight.'],
    waves: [
      [4, 'v1s', 'v1', 3, { tgt: true }], [10, 'v1s', 'v1', 3, { tgt: true }], [16, 'v1s', 'v1', 4, { tgt: true }], [22, 'four', 'bf109', 4, { x: .5 }],
      [28, 'v1s', 'v1', 4, { tgt: true }], [34, 'v1s', 'v1', 3, { tgt: true }], [40, 'bombers', 'he111', 2, { v1: true }], [46, 'v1s', 'v1', 4, { tgt: true }],
      [52, 'v1s', 'v1', 3, { tgt: true }], [64, 'v1s', 'v1', 4, { tgt: true }], [70, 'bombers', 'he111', 3, { v1: true }], [76, 'v1s', 'v1', 4, { tgt: true }],
      [82, 'four', 'fw190', 4, { x: .4 }], [86, 'v1s', 'v1', 4, { tgt: true }], [92, 'v1s', 'v1', 3, { tgt: true }]
    ],
    events: [[58, 'v1salvo', { n: 5 }]],
    final: [100, 'v1s', 'v1', 8, { tgt: true }, 'THE LAST SALVO', 'Eight at once, spread across the sky']
  },
  fra5: {
    camp: 'fra', name: 'The Seine Bay', date: '24 June 1944', where: 'Off the beachhead', tags: ['24 JUNE 1944', 'THE SEINE BAY', 'MISTEL'],
    brief: ['The invasion fleet lies off the beaches, and the Luftwaffe has something new for it: a bomber full of explosive, flown at the ships by the fighter riding on its back.',
      'Cover the ships. Knock out the fighter and the engines and the bomb is let go: then it dives. Stop it before it reaches a ship.'],
    start: { text: 'FLEET COVER', sub: '24 June 1944 · the Seine Bay' },
    route: { d0: -3200, dir: 1, world: 'normandy' }, scroll: 26, fighter: 'fw190', obj: 'convoy',
    win: ['The fleet is safe', 'The Mistel went into the sea. The ships keep unloading.'],
    ground: [['abs', 'allydd', 50, -2200, { hd: Math.PI / 2, v: 12 }], ['abs', 'allydd', 310, -1500, { hd: Math.PI / 2, v: 12 }], ['abs', 'allydd', 60, -800, { hd: Math.PI / 2, v: 12 }]],
    waves: [
      [7, 'divebomb', 'fw190', 3, {}], [13, 'four', 'fw190', 4, { x: .5 }], [19, 'torp', 'ju88', 2, { from: -1, y: 170 }], [25, 'divebomb', 'fw190', 4, { red: true }],
      [32, 'hunt', 'fw190', 3, {}], [38, 'torp', 'ju88', 2, { from: 1, y: 240 }], [45, 'block', 'ju88', 3, { bomb: true }], [52, 'divebomb', 'fw190', 4, {}],
      [64, 'four', 'fw190', 4, { x: .4, red: true }], [70, 'torp', 'ju88', 2, { from: -1, y: 150 }], [71, 'torp', 'ju88', 2, { from: 1, y: 280 }], [78, 'divebomb', 'fw190', 4, {}], [86, 'hunt', 'fw190', 3, {}]
    ],
    events: [[58, 'jets', { n: 3 }]],
    final: [96, 'mistel', 'mistel', 1, {}, 'THE MISTEL', 'A flying bomb the size of a bomber']
  }
});
for (const id of ['bob1', 'bob2', 'bob3', 'bob4', 'bob5']) MISSIONS[id].camp = 'bob';
const CAMPAIGN_MISSIONS = { bob: ['bob1', 'bob2', 'bob3', 'bob4', 'bob5'], nor: ['nor1', 'nor2', 'nor3', 'nor4', 'nor5'], naf: ['naf1', 'naf2', 'naf3', 'naf4', 'naf5'], fra: ['fra1', 'fra2', 'fra3', 'fra4', 'fra5'] };
const MISSION_ORDER = [].concat(...Object.values(CAMPAIGN_MISSIONS));
const MENU_ROUTE = { d0: 0, dir: 1 };

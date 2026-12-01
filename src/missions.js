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
const MISSION_ORDER = ['bob1', 'bob2', 'bob3', 'bob4', 'bob5'];
const MENU_ROUTE = { d0: 0, dir: 1 };

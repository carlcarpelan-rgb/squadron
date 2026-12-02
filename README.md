# Squadron

A vertical scrolling WWII air combat game. Four campaigns of five missions: the Battle of Britain, Norway, North Africa and France.

Play: open `dist/index.html` in a browser (or `index.html` on GitHub Pages).

## Controls
- Keyboard: arrows or WASD to fly, Space / Shift / X to roll (3 per mission), P or Esc to pause, M for sound.
- Touch: drag anywhere to fly, double tap or the round button to roll.
- The guns fire on their own.

## Build
`node build.js` puts `src/template.html`, the scripts (`art`, `planes`, `terrain`, `missions`, `game`, `ground`, `ui`) and the fonts together into `dist/index.html`.

- `terrain.js`: the landscapes, painted pixel by pixel: England, Norway, the Arctic, the desert, Normandy.
- `missions.js`: every mission as data: route, waves, ground targets, the closing fight.
- `ground.js`: everything on the ground and the water: guns, ships, vehicles, V-1 sites, bunkers, the fort and the battleship, and the surprises.
- `groundart.js`: how they are painted.

All graphics and sound are generated in code. Fonts: Saira Stencil One and Barlow Semi Condensed (SIL Open Font License, see `src/fonts/OFL-LICENSE.txt`).

Test hooks: `window.__sq` (set `__sq.god = true` for no damage).

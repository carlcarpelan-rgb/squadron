# Squadron

A vertical scrolling WWII air combat game. Prototype: one mission, the Battle of Britain.

Play: open `dist/index.html` in a browser (or `index.html` on GitHub Pages).

## Controls
- Keyboard: arrows or WASD to fly, Space / Shift / X to roll (3 per mission), P or Esc to pause, M for sound.
- Touch: drag anywhere to fly, double tap or the round button to roll.
- The guns fire on their own.

## Build
`node build.js` puts `src/template.html`, `src/art.js`, `src/game.js` and the fonts together into `dist/index.html`.

All graphics and sound are generated in code. Fonts: Saira Stencil One and Barlow Semi Condensed (SIL Open Font License, see `src/fonts/OFL-LICENSE.txt`).

Test hooks: `window.__sq` (set `__sq.god = true` for no damage).

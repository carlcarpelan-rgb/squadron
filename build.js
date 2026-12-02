// Builds Squadron into one self-contained file: dist/index.html (fonts and code inlined)
const fs = require('fs'), p = require('path');
const rd = f => fs.readFileSync(p.join(__dirname, f), 'utf8');
const font = (fam, file, w) => `@font-face{font-family:'${fam}';font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(p.join(__dirname, 'src/fonts', file)).toString('base64')}) format('woff2')}`;
const fonts = [
  font('Saira Stencil One', 'saira-stencil-one-latin-400-normal.woff2', 400),
  font('Barlow Semi Condensed', 'barlow-semi-condensed-latin-500-normal.woff2', 500),
  font('Barlow Semi Condensed', 'barlow-semi-condensed-latin-600-normal.woff2', 600),
  font('Barlow Semi Condensed', 'barlow-semi-condensed-latin-700-normal.woff2', 700)
].join('\n');
let html = rd('src/template.html');
const put = (mark, txt) => { if (!html.includes(mark)) throw new Error('missing ' + mark); html = html.replace(mark, () => txt); };
put('/*FONTS*/', fonts);
put('/*ART*/', rd('src/art.js'));
put('/*PLANES*/', rd('src/planes.js'));
put('/*TERRAIN*/', rd('src/terrain.js'));
put('/*MISSIONS*/', rd('src/missions.js'));
put('/*GAME*/', rd('src/game.js'));
put('/*GROUND*/', rd('src/ground.js'));
put('/*GROUNDART*/', rd('src/groundart.js'));
put('/*UI*/', rd('src/ui.js'));
fs.mkdirSync(p.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(p.join(__dirname, 'dist/index.html'), html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');

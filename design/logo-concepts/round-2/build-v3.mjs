import opentype from 'opentype.js'; import fs from 'fs';
const f = opentype.loadSync('fonts/lexend-900.woff');
const INK = '#1A1A1A', OR = '#FF5F00';
const C = 700, LC = 0.84, GAP = 26;
const r = n => Math.round(n*10)/10;
function glyph(ch, x, s) { const b0 = f.getPath(ch,0,0,1000*s).getBoundingBox(); const p = f.getPath(ch, x-b0.x1, 0, 1000*s);
  return { d: p.toPathData(1), x1: x, x2: x + (b0.x2-b0.x1), ox: x-b0.x1 }; }
// v split into a black left arm and an orange 7 whose stem is the v's right arm (font units, Lexend Black v)
function v7(x, barTop = -833, bar = 184, slope = 0.378, RO = 110) {
  const T = ([px,py]) => [x + (px-5)*LC, py*LC], pt = p => T(p).map(r).join(',');
  const left = [[227,0],[5,-535],[231,-535],[315,-233],[315,0]];
  const oc = [624 + slope*(-barTop-535), barTop];               // outer corner
  const ic = [398 + slope*(-(barTop+bar)-535), barTop+bar];      // inner corner
  const u = [624-oc[0], -535-oc[1]], ul = Math.hypot(...u); const un = [u[0]/ul, u[1]/ul];
  const xL = 5;
  const seven = `M${pt([xL,barTop])}L${pt([oc[0]-RO,barTop])}Q${pt(oc)} ${pt([oc[0]+un[0]*RO, oc[1]+un[1]*RO])}` +
    `L${pt([624,-535])}L${pt([391,0])}L${pt([315,0])}L${pt([315,-233])}L${pt(ic)}L${pt([xL,barTop+bar])}Z`;
  const blk = 'M' + left.map(pt).join('L') + 'Z';
  return { d: blk, or: seven, x1: x, x2: x + (624-5)*LC, right: T(oc)[0], top: barTop*LC };
}
let x = 0, ink = [], or = [], top = -C, right = 0, sym;
for (const it of [{ch:'S',s:1},{ch:'e',gap:20},{v:1,gap:20},{ch:'e'},{ch:'n'},{ch:'t'}]) {
  const g = it.v ? v7(x) : glyph(it.ch, x, it.s ?? LC); ink.push(g.d); if (g.or) { or.push(g.or); top = Math.min(top, g.top); sym = g; }
  x = g.x2 + (it.gap ?? GAP); right = Math.max(right, g.right ?? g.x2); }
const svg = (inkP, orP, box, title, ic=INK, oc=OR) => { const [bx,by,w,h] = box.map(r);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bx} ${by} ${w} ${h}" width="${Math.round(w/h*256)}" height="256" role="img" aria-label="${title}"><title>${title}</title><path fill="${ic}" d="${inkP.join('')}"/><path fill="${oc}" d="${orP.join('')}"/></svg>\n`; };
const pad = 30, box = [-pad, -C-pad, right+2*pad, C+2*pad+12];
fs.writeFileSync('r2/v3-lockup.svg', svg(ink, or, box, 'Sevent'));
fs.writeFileSync('r2/v3-lockup-dark.svg', svg(ink, or, box, 'Sevent', '#FFFFFF'));
const w = sym.right - sym.x1, s = Math.max(w, C)*1.14;
fs.writeFileSync('r2/v3-symbol.svg', svg([sym.d], [sym.or], [sym.x1+w/2-s/2, -C/2-s/2, s, s], 'Sevent symbol'));
console.log('ok', top);

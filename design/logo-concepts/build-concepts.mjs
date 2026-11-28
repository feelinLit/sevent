import opentype from 'opentype.js'; import fs from 'fs';
const f = opentype.loadSync('fonts/lexend-900.woff');
const INK = '#1A1A1A', OR = '#FF5F00';
const C = 700, LC = 0.84, XH = 535*LC, GAP = 26, k = C/235;
const r = n => Math.round(n*10)/10;
const P = pts => 'M' + pts.map(p => p.map(r).join(',')).join('L') + 'Z';
// SIXT-proportioned swoosh hung above a stem whose left edge is sx, top at sy
const swoosh = (sx, sy) => { const m = (X,Y) => `${r(sx+(X-219)*k)},${r(sy+(Y-133)*k)}`;
  return `M${m(219,58)}C${m(310,57)} ${m(358,32)} ${m(367,0)}L${m(433,0)}C${m(425,55)} ${m(375,112)} ${m(219,114)}Z`; };
function glyph(ch, x, s) { const b0 = f.getPath(ch,0,0,1000*s).getBoundingBox(); const p = f.getPath(ch, x-b0.x1, 0, 1000*s);
  return { d: p.toPathData(1), x1: x, x2: x + (b0.x2-b0.x1), ox: x-b0.x1 }; }
function lay(seq) { let x = 0, ink = [], orange = [], marks = {}; let minY = -C, maxX = 0;
  for (const it of seq) { const g = it.custom ? it.custom(x) : glyph(it.ch, x, it.s ?? LC);
    ink.push(g.d); if (g.or) { orange.push(g.or); minY = Math.min(minY, g.top ?? minY); }
    if (it.tag) marks[it.tag] = g; x = (g.adv ?? g.x2) + (it.gap ?? GAP); maxX = Math.max(maxX, g.right ?? g.x2); }
  return { ink, orange, marks, minY, maxX }; }
function svgOf(L, box, title, ink=INK, or=OR) {
  const [x,y,w,h] = box.map(r); const H = 256, W = Math.round(w/h*H);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${W}" height="${H}" role="img" aria-label="${title}"><title>${title}</title>`+
    `<path fill="${ink}" d="${L.ink.join('')}"/>` + (L.orange.length ? `<path fill="${or}" d="${L.orange.join('')}"/>` : '') + `</svg>\n`; }
const pad = 30;
const lockup = (L, name) => svgOf(L, [-pad, L.minY-pad, L.maxX+2*pad, -L.minY+2*pad+12], name);
const square = (L, x1, x2, y1, y2, name) => { const w = x2-x1, h = y2-y1, s = Math.max(w,h)*1.12;
  return svgOf(L, [x1+w/2-s/2, y1+h/2-s/2, s, s], name); };

// ---- A: "flying t" — the t's ascender lifts off as the SIXT swoosh (the i-dot move, on the last letter)
const tFlag = x => { const sw = 170, a = x+60, b = a+sw, R = b+100, ft = 140, top = -XH;
  const d = `M${a},${top}L${b},${top}L${b},${-(ft+45)}Q${b},${-ft} ${b+45},${-ft}L${R},${-ft}L${R},0L${a+150},0Q${a},0 ${a},-150Z` +
            P([[x, top],[R-5, top],[R-5, top+150],[x, top+150]]);
  const or = swoosh(a, top); return { d, or, x1: x, x2: R, top: top-133*k, right: a+(433-219)*k, a }; };
// ---- B: "seven" — an orange 7 hooks onto the v's right arm
const v7 = x => { const g = glyph('v', x, LC); const vx = g.ox;
  const X = y => vx + 309*LC + (202/535)*(-y), half = 95, top = -C-110, bar = 165, end = -XH-57, xL = vx+20;
  const P2 = [X(top)+half, top], P3 = [X(end)+half, end], P5 = [X(top+bar)-half, top+bar];
  const u = (a,b) => { const dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy); return [dx/l, dy/l]; };
  const R1 = 150, R2 = 50, d1 = u(P2,P3), d2 = u(P5,[X(end)-half,end]);
  const pt = p => p.map(r).join(',');
  const or = `M${pt([xL,top])}L${pt([P2[0]-R1,top])}Q${pt(P2)} ${pt([P2[0]+d1[0]*R1, P2[1]+d1[1]*R1])}L${pt(P3)}L${pt([X(end)-half,end])}`+
             `L${pt([P5[0]+d2[0]*R2, P5[1]+d2[1]*R2])}Q${pt(P5)} ${pt([P5[0]-R2, P5[1]])}L${pt([xL,top+bar])}Z`;
  return { ...g, or, top, right: Math.max(g.x2, X(top)+half) }; };
// ---- C: "flick T" — the T's right arm flicks up into the swoosh
const tFlick = x => { const s = 1, ox = x-30, bt = -700, bb = -516, sl = ox+246, sr = ox+462, L = sr+40;
  const d = P([[ox+30, bt],[sr, bt],[sr, 0],[sl, 0],[sl, bb],[ox+30, bb]]);
  const or = `M${L},${bt}C${L+120},${bt} ${L+205},${bt-70} ${L+240},${-985}L${L+430},${-985}C${L+400},${bb-150} ${L+270},${bb} ${L},${bb}Z`;
  return { d, or, x1: x, x2: sr, top: -985, right: L+430 }; };

const A = lay([{ch:'S',s:1},{ch:'e'},{ch:'v',gap:22},{ch:'e',gap:22},{ch:'n'},{custom:tFlag, tag:'t'}]);
const B = lay([{ch:'S',s:1},{ch:'e',gap:20},{custom:v7, tag:'v', gap:20},{ch:'e'},{ch:'n'},{ch:'t'}]);
const Cc = lay([{ch:'S',s:1},{ch:'e'},{ch:'v',gap:22},{ch:'e',gap:22},{ch:'n',gap:40},{custom:tFlick, tag:'T'}]);
const out = 'concepts';
fs.writeFileSync(`${out}/a-lockup.svg`, lockup(A, 'Sevent concept A'));
fs.writeFileSync(`${out}/b-lockup.svg`, lockup(B, 'Sevent concept B'));
fs.writeFileSync(`${out}/c-lockup.svg`, lockup(Cc, 'Sevent concept C'));
// symbols: the signature letter only
const sym = (g, name, ex={}) => { const only = { ink:[g.d], orange: g.or?[g.or]:[] }; return square(only, ex.x1 ?? g.x1, ex.x2 ?? g.right ?? g.x2, ex.y1 ?? g.top, 0, name); };
fs.writeFileSync(`${out}/a-symbol.svg`, sym(A.marks.t, 'Sevent A symbol'));
fs.writeFileSync(`${out}/b-symbol.svg`, sym(B.marks.v, 'Sevent B symbol'));
fs.writeFileSync(`${out}/c-symbol.svg`, sym(Cc.marks.T, 'Sevent C symbol'));
console.log('done');

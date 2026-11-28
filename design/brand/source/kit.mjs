// Sevent final kit: master artwork. Lexend Black (SIL OFL) outlines + custom v/7.
import opentype from 'opentype.js'; import fs from 'fs';
const f = opentype.loadSync('fonts/lexend-900.woff');
const INK = '#17150F', OR = '#FF5F00', WHITE = '#FFFFFF';
const C = 700, LC = 0.84, GAP = 26;
const OUT = process.argv[2] || 'kit';
const r = n => Math.round(n);
function glyph(ch, x, s) { const b0 = f.getPath(ch,0,0,1000*s).getBoundingBox(); const p = f.getPath(ch, x-b0.x1, 0, 1000*s);
  return { d: p.toPathData(0), x1: x, x2: x + (b0.x2-b0.x1) }; }
// v = black left arm + orange 7 whose stem is the right arm; g = real gap between them (font units)
function v7(x, g = 30, barTop = -833, bar = 184, slope = 0.378, RO = 110) {
  const T = ([px,py]) => [x + (px-5)*LC, py*LC], pt = p => T(p).map(r).join(',');
  const sL = 315 - g/2, sR = 315 + g/2;
  const yL = -233 - (315-sL)*(302/84);                       // left arm inner edge at sL
  const ic = [398 + slope*(-(barTop+bar)-535), barTop+bar];    // 7 inner corner
  const yR = -233 - (sR-315)*((-(barTop+bar)-233)/(ic[0]-315)); // 7 inner edge at sR
  const oc = [624 + slope*(-barTop-535), barTop];
  const u = [624-oc[0], -535-oc[1]], ul = Math.hypot(...u), un = [u[0]/ul, u[1]/ul];
  const arm = 'M' + [[227,0],[5,-535],[231,-535],[sL,yL],[sL,0]].map(pt).join('L') + 'Z';
  const seven = `M${pt([5,barTop])}L${pt([oc[0]-RO,barTop])}Q${pt(oc)} ${pt([oc[0]+un[0]*RO, oc[1]+un[1]*RO])}` +
    `L${pt([624,-535])}L${pt([391,0])}L${pt([sR,0])}L${pt([sR,yR])}L${pt(ic)}L${pt([5,barTop+bar])}Z`;
  return { arm, seven, x1: x, x2: x + (624-5)*LC, right: T(oc)[0] };
}
function word(g) { let x = 0, ink = [], or = '', right = 0, v;
  for (const it of [{ch:'S',s:1},{ch:'e',gap:20},{v:1,gap:20},{ch:'e'},{ch:'n'},{ch:'t'}]) {
    const q = it.v ? (v = v7(x, g)) : glyph(it.ch, x, it.s ?? LC); ink.push(it.v ? q.arm : q.d); if (it.v) or = q.seven;
    x = q.x2 + (it.gap ?? GAP); right = Math.max(right, q.right ?? q.x2); }
  return { ink: ink.join(''), or, w: right, v }; }
const svg = (vb, body, title = 'Sevent') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.map(r).join(' ')}" width="${r(vb[2]/vb[3]*256)}" height="256" role="img" aria-label="${title}"><title>${title}</title>${body}</svg>\n`;
const paths = (ink, or, ic, oc) => `<path fill="${ic}" d="${ink}"/><path fill="${oc}" d="${or}"/>`;
const W = word(30);
const pad = 0;                                   // masters are tight; clear space is defined in the guide
const hb = [0, -724, Math.ceil(W.w), 736];       // S overshoots 20 above cap height and 10 below baseline
const files = {};
files['sevent-logo.svg'] = svg(hb, paths(W.ink, W.or, INK, OR));
files['sevent-logo-on-dark.svg'] = svg(hb, paths(W.ink, W.or, WHITE, OR));
// symbol: the v7 alone, centred on a square
const sv = v7(0, 30), sw = sv.right, side = 820;
const sx = -(side - sw)/2, sy = -C/2 - side/2;
files['sevent-symbol.svg'] = svg([sx, sy, side, side], paths(sv.arm, sv.seven, INK, OR), 'Sevent symbol');
files['sevent-symbol-on-dark.svg'] = svg([sx, sy, side, side], paths(sv.arm, sv.seven, WHITE, OR), 'Sevent symbol');
// small-size cut: wider gap so the split survives at 16 px, on an ink tile so it works on light and dark tabs
const sm = v7(0, 70), tile = 1000, tx = -(tile - sm.right)/2, ty = -C/2 - tile/2 - 10;
files['sevent-symbol-small-tile.svg'] = svg([tx, ty, tile, tile],
  `<rect x="${r(tx)}" y="${r(ty)}" width="${tile}" height="${tile}" rx="225" fill="${INK}"/>` + paths(sm.arm, sm.seven, WHITE, OR), 'Sevent icon');
// stacked: symbol over the wordmark
const st = (ic, oc) => { const scale = 0.42, ww = W.w*scale, symH = 820, gapY = 120, H = symH + gapY + (C+10)*scale;
  const total = Math.max(ww, symH); return svg([0, 0, total, H],
  `<g transform="translate(${r((total-sw)/2)} ${r(C + (symH-C)/2)})">${paths(sv.arm, sv.seven, ic, oc)}</g>` +
  `<g transform="translate(${r((total-ww)/2)} ${r(symH + gapY + C*scale)}) scale(${scale})">${paths(W.ink, W.or, ic, oc)}</g>`); };
files['sevent-stacked.svg'] = st(INK, OR);
files['sevent-stacked-on-dark.svg'] = st(WHITE, OR);
fs.mkdirSync(OUT, { recursive: true });
for (const [n, s] of Object.entries(files)) fs.writeFileSync(`${OUT}/${n}`, s);
console.log(Object.keys(files).join('\n'));

#!/usr/bin/env node
// Generates all catalog/marketing SVG artwork from server/prisma/seed-data/*.json.
// Usage: npm run assets   (Node built-ins only)
import fs from 'node:fs';
import npath from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = npath.resolve(npath.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = npath.join(ROOT, 'server/prisma/seed-data');
const PUB = npath.join(ROOT, 'client/public');
const IMG = npath.join(PUB, 'images');

/* ------------------------------ colour utils ------------------------------ */
const clamp = (v, a = 0, b = 255) => Math.max(a, Math.min(b, v));
const hex2rgb = (h) => {
  h = h.replace('#', '');
  if (h.length === 3) h = [...h].map((x) => x + x).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const rgb2hex = (r) => '#' + r.map((v) => Math.round(clamp(v)).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => {
  const A = hex2rgb(a), B = hex2rgb(b);
  return rgb2hex(A.map((v, i) => v + (B[i] - v) * t));
};
const L = (c, t) => mix(c, '#ffffff', t);
const D = (c, t) => mix(c, '#000000', t);
const luma = (c) => { const [r, g, b] = hex2rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const r1 = (n) => Math.round(n * 10) / 10;

/* ---------------------------- SVG build context ---------------------------- */
class Ctx {
  constructor(pfx = 'g') { this.pfx = pfx; this.n = 0; this.defs = []; this.cache = new Map(); }
  uid() { return this.pfx + (this.n++).toString(36); }
  grad(kind, stops, attrs) {
    const norm = stops.map((s, i) => (Array.isArray(s) ? s : [i / Math.max(1, stops.length - 1), s]));
    const key = kind + attrs + JSON.stringify(norm);
    if (this.cache.has(key)) return this.cache.get(key);
    const id = this.uid();
    const st = norm.map(([o, c, op]) => `<stop offset="${r1(o * 100)}%" stop-color="${c}"${op !== undefined && op !== 1 ? ` stop-opacity="${op}"` : ''}/>`).join('');
    this.defs.push(`<${kind} id="${id}"${attrs}>${st}</${kind}>`);
    const url = `url(#${id})`;
    this.cache.set(key, url);
    return url;
  }
  lg(stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) { return this.grad('linearGradient', stops, ` x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`); }
  rg(stops, cx = 0.5, cy = 0.5, r = 0.5, fx = cx, fy = cy) { return this.grad('radialGradient', stops, ` cx="${cx}" cy="${cy}" r="${r}" fx="${fx}" fy="${fy}"`); }
  def(markup) { const id = this.uid(); this.defs.push(markup.replace('$ID', id)); return id; }
  blur(sd) { return this.cache.get('blur' + sd) ?? (this.cache.set('blur' + sd, this.def(`<filter id="$ID" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`)), this.cache.get('blur' + sd)); }
  // vertical (top-lit) material
  vert(c, a = 0.22, b = 0.22) { return this.lg([L(c, a), c, D(c, b)]); }
  // cylindrical horizontal shading
  cyl(c, k = 1) { return this.lg([[0, D(c, 0.28 * k)], [0.22, L(c, 0.12 * k)], [0.4, L(c, 0.28 * k)], [0.62, c], [1, D(c, 0.34 * k)]], 0, 0, 1, 0); }
  sphere(c) { return this.rg([[0, L(c, 0.45)], [0.45, c], [1, D(c, 0.4)]], 0.38, 0.32, 0.75); }
  metal(c = '#cbd5e1') { return this.lg([[0, L(c, 0.5)], [0.35, c], [0.55, L(c, 0.35)], [1, D(c, 0.3)]], 0, 0, 1, 1); }
  glossy() { return this.lg([[0, '#fff', 0.55], [1, '#fff', 0]], 0, 0, 1, 1); }
  svg(w, h, body) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${this.defs.join('')}</defs>${body}</svg>\n`;
  }
}

const rect = (x, y, w, h, rx, fill, ex = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${rx ? ` rx="${rx}"` : ''} fill="${fill}"${ex}/>`;
const circ = (cx, cy, r, fill, ex = '') => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${fill}"${ex}/>`;
const ell = (cx, cy, rx, ry, fill, ex = '') => `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${fill}"${ex}/>`;
const path = (d, fill, ex = '') => `<path d="${d}" fill="${fill}"${ex}/>`;
const stroke = (d, col, w, ex = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${ex}/>`;
const op = (o) => ` opacity="${o}"`;
const g = (inner, tr = '', ex = '') => `<g${tr ? ` transform="${tr}"` : ''}${ex}>${inner}</g>`;
const mirror = (inner) => g(inner, 'scale(-1 1)');

// Palette helper: m = main, a = accent, t = tint
const pal = (p) => ({ m: p[0], a: p[1] ?? D(p[0], 0.3), t: p[2] ?? L(p[0], 0.8) });
// readable contrast detail colour against main
const ink = (c) => (luma(c) > 0.6 ? D(c, 0.55) : L(c, 0.75));

/* Every template draws around the origin (≈ ±260) and returns { g, base, sw }:
   base = y of the floor contact, sw = shadow half-width. */
const T = {};

/* ------------------------------- electronics ------------------------------- */
function screenArt(c, x, y, w, h, rx, p, seed = 0) {
  const bg = c.lg([[0, D(p.a, 0.35)], [0.55, p.a], [1, L(p.a, 0.45)]], 0, 0, 1, 1);
  const blobA = c.rg([[0, L(p.a, 0.6), 0.9], [1, L(p.a, 0.6), 0]]);
  const blobB = c.rg([[0, mix(p.a, p.m, 0.5), 0.85], [1, mix(p.a, p.m, 0.5), 0]]);
  const cid = c.def(`<clipPath id="$ID"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/></clipPath>`);
  const sx = seed % 2 ? -1 : 1;
  return g(
    rect(x, y, w, h, rx, bg) +
      circ(x + w * (0.5 + 0.3 * sx), y + h * 0.25, w * 0.55, blobA) +
      circ(x + w * (0.5 - 0.35 * sx), y + h * 0.8, w * 0.6, blobB) +
      path(`M${x} ${y + h * 0.62} C${x + w * 0.3} ${y + h * 0.5} ${x + w * 0.65} ${y + h * 0.78} ${x + w} ${y + h * 0.6} L${x + w} ${y + h} L${x} ${y + h}Z`, '#fff', op(0.12)),
    '',
    ` clip-path="url(#${cid})"`,
  );
}

T.smartphone = (c, p, o) => {
  const W = 236, H = 486, x = -W / 2, y = -H / 2;
  if (o.alt) {
    const body = c.lg([[0, L(p.m, 0.18)], [0.5, p.m], [1, D(p.m, 0.25)]], 0, 0, 1, 1);
    let s = rect(x - 4, y - 4, W + 8, H + 8, 46, D(p.m, 0.35)) + rect(x, y, W, H, 42, body);
    s += rect(x + 18, y + 18, 120, 140, 34, D(p.m, 0.18)) + rect(x + 18, y + 18, 120, 140, 34, 'none', ` stroke="${L(p.m, 0.25)}" stroke-width="2"`);
    for (const [cx, cy] of [[x + 54, y + 54], [x + 54, y + 120], [x + 104, y + 86]]) {
      s += circ(cx, cy, 25, c.metal(D(p.m, 0.1))) + circ(cx, cy, 18, '#0b0d12') + circ(cx, cy, 10, c.rg([[0, L(p.a, 0.3)], [1, '#05060a']], 0.35, 0.35)) + circ(cx - 4, cy - 5, 3, '#fff', op(0.7));
    }
    s += circ(x + 104, y + 136, 6, '#fde68a');
    s += circ(0, 40, 18, 'none', ` stroke="${ink(p.m)}" stroke-width="3"` + op(0.35));
    s += path(`M${x} ${y + 60} L${x + 90} ${y} L${x + 170} ${y} L${x} ${y + 260}Z`, '#fff', op(0.08));
    return { g: s, base: H / 2 + 4, sw: 150 };
  }
  let s = rect(x - 5, y - 5, W + 10, H + 10, 46, c.cyl(D(p.m, 0.05)));
  s += rect(x + W + 4, y + 110, 5, 64, 2, D(p.m, 0.3)) + rect(x - 9, y + 96, 5, 40, 2, D(p.m, 0.3)) + rect(x - 9, y + 146, 5, 40, 2, D(p.m, 0.3));
  s += rect(x + 2, y + 2, W - 4, H - 4, 40, '#07080c');
  s += screenArt(c, x + 10, y + 10, W - 20, H - 20, 32, p, o.seed);
  s += rect(-34, y + 22, 68, 18, 9, '#05060a');
  s += rect(x + 26, y + 70, W - 52, 92, 20, '#fff', op(0.18));
  s += rect(x + 44, y + 92, 70, 12, 6, '#fff', op(0.7)) + rect(x + 44, y + 114, 110, 8, 4, '#fff', op(0.4)) + rect(x + 44, y + 132, 86, 8, 4, '#fff', op(0.3));
  for (let i = 0; i < 4; i++) s += rect(x + 28 + i * 47, y + H - 92, 38, 38, 11, '#fff', op(0.24 + (i % 2) * 0.08));
  s += rect(-40, y + H - 30, 80, 5, 3, '#fff', op(0.6));
  s += path(`M${x + 10} ${y + 10} L${x + 150} ${y + 10} L${x + 10} ${y + 300}Z`, c.glossy(), op(0.35));
  return { g: s, base: H / 2 + 5, sw: 150 };
};

T.laptop = (c, p, o) => {
  const lid = c.lg([[0, L(p.m, 0.3)], [1, D(p.m, 0.1)]]);
  let s = rect(-238, -222, 476, 330, 22, lid);
  s += rect(-230, -214, 460, 314, 16, '#0a0b10');
  s += screenArt(c, -216, -200, 432, 276, 6, p, o.seed);
  s += rect(-190, -170, 180, 110, 10, '#fff', op(0.16)) + rect(-170, -150, 90, 10, 5, '#fff', op(0.65)) + rect(-170, -130, 130, 7, 4, '#fff', op(0.35));
  s += rect(10, -120, 180, 150, 12, '#fff', op(0.12)) + rect(-150, 52, 300, 18, 9, '#fff', op(0.22));
  for (let i = 0; i < 6; i++) s += rect(-132 + i * 46, 55, 12, 12, 4, '#fff', op(0.55));
  s += circ(0, -207, 3, '#1f2937');
  s += path('M-216 -200 L40 -200 L-216 40Z', c.glossy(), op(0.18));
  const deck = c.lg([[0, L(p.m, 0.4)], [0.4, L(p.m, 0.12)], [1, D(p.m, 0.3)]]);
  s += path('M-262 106 L262 106 L300 138 Q302 150 288 150 L-288 150 Q-302 150 -300 138Z', deck);
  s += rect(-262, 104, 524, 8, 4, L(p.m, 0.5));
  s += path('M-56 106 L56 106 Q56 116 46 116 L-46 116 Q-56 116 -56 106Z', D(p.m, 0.22));
  s += rect(-300, 146, 600, 4, 2, D(p.m, 0.45));
  return { g: s, base: 150, sw: 310 };
};

T.tablet = (c, p, o) => {
  const W = 340, H = 470, x = -W / 2, y = -H / 2;
  if (o.alt) {
    let s = rect(x, y, W, H, 38, c.lg([[0, L(p.m, 0.2)], [1, D(p.m, 0.2)]], 0, 0, 1, 1));
    s += rect(x + 22, y + 22, 64, 64, 20, D(p.m, 0.2)) + circ(x + 54, y + 54, 18, '#0b0d12') + circ(x + 54, y + 54, 9, c.rg([[0, L(p.a, 0.3)], [1, '#000']], 0.35, 0.35));
    s += circ(0, 10, 24, 'none', ` stroke="${ink(p.m)}" stroke-width="3"` + op(0.3)) + path(`M${x} ${y + 120} L${x + 120} ${y} L${x + 220} ${y} L${x} ${y + 330}Z`, '#fff', op(0.08));
    s += rect(x + W + 18, y + 30, 16, 400, 8, c.cyl(L(p.a, 0.5))) + path(`M${x + W + 18} ${y + 430} L${x + W + 34} ${y + 430} L${x + W + 26} ${y + 455}Z`, D(p.a, 0.3));
    return { g: s, base: H / 2, sw: 200 };
  }
  let s = rect(x - 6, y - 6, W + 12, H + 12, 40, c.cyl(D(p.m, 0.05)));
  s += rect(x, y, W, H, 34, '#07080c');
  s += screenArt(c, x + 14, y + 14, W - 28, H - 28, 22, p, o.seed);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) s += rect(x + 40 + k * 70, y + 90 + r * 74, 46, 46, 13, '#fff', op(0.16 + ((r + k) % 3) * 0.06));
  s += rect(x + 40, y + 34, 120, 12, 6, '#fff', op(0.6));
  s += circ(0, y + 7, 3, '#1f2937');
  s += path(`M${x + 14} ${y + 14} L${x + 200} ${y + 14} L${x + 14} ${y + 280}Z`, c.glossy(), op(0.3));
  s += rect(x + W + 20, y + 40, 16, 400, 8, c.cyl(L(p.a, 0.5))) + path(`M${x + W + 20} ${y + 440} L${x + W + 36} ${y + 440} L${x + W + 28} ${y + 465}Z`, D(p.a, 0.3));
  return { g: s, base: H / 2 + 6, sw: 210 };
};

T.headphones = (c, p) => {
  const band = D(p.m, 0.12);
  let s = stroke('M-170 60 C-178 -250 178 -250 170 60', band, 34);
  s += stroke('M-150 40 C-150 -205 150 -205 150 40', L(p.m, 0.12), 14, op(0.9));
  s += stroke('M-120 -150 C-60 -200 60 -200 120 -150', '#fff', 5, op(0.25));
  for (const sx of [-1, 1]) {
    let h = rect(150, 10, 26, 78, 10, c.metal('#d1d5db'));
    h += ell(128, 150, 34, 92, D(p.m, 0.5));
    h += ell(168, 150, 66, 100, c.cyl(p.m));
    h += ell(172, 150, 48, 76, c.sphere(L(p.m, 0.08)));
    h += ell(172, 150, 48, 76, 'none', ` stroke="${p.a}" stroke-width="4"`);
    h += ell(186, 118, 12, 26, '#fff', op(0.3));
    s += sx < 0 ? mirror(h) : h;
  }
  return { g: s, base: 250, sw: 230 };
};

T.earbuds = (c, p) => {
  let s = rect(-150, 10, 300, 200, 96, c.lg([[0, L(p.m, 0.35)], [0.6, p.m], [1, D(p.m, 0.18)]]));
  s += path('M-148 76 Q0 86 148 76', 'none', ` stroke="${D(p.m, 0.25)}" stroke-width="3"`);
  s += circ(0, 120, 6, p.a) + circ(0, 120, 14, p.a, op(0.25));
  s += path('M-120 30 Q-60 14 20 18', 'none', ` stroke="#fff" stroke-width="10" stroke-linecap="round"` + op(0.45));
  const ol = ` stroke="${D(p.m, 0.22)}" stroke-width="2"`;
  const bud = (tx, ty, rot) => g(
    rect(-14, 0, 28, 130, 14, c.cyl(p.m), ol) + ell(0, -10, 51, 47, D(p.m, 0.22)) + ell(0, -10, 50, 46, c.sphere(p.m)) + ell(-26, -18, 22, 26, c.sphere(D(p.a, 0.2))) + circ(10, -30, 10, '#fff', op(0.45)) + rect(-6, 110, 12, 18, 6, c.metal()),
    `translate(${tx} ${ty}) rotate(${rot}) scale(1.25)`,
  );
  s += bud(-80, -140, -12) + bud(80, -110, 14);
  return { g: s, base: 210, sw: 180 };
};

T.speaker = (c, p) => {
  const pid = c.def(`<pattern id="$ID" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.4" fill="${D(p.m, 0.35)}"/></pattern>`);
  const body = 'M-140 -170 L-140 220 A140 32 0 0 0 140 220 L140 -170Z';
  let s = path(body, c.cyl(p.m)) + path(body, `url(#${pid})`, op(0.55)) + path(body, c.cyl('#888888', 1), op(0.18));
  s += ell(0, -170, 140, 32, c.lg([L(p.m, 0.35), L(p.m, 0.1)]));
  s += ell(0, -170, 112, 22, D(p.m, 0.1), op(0.5));
  for (const dx of [-40, 0, 40]) s += circ(dx, -170, 9, L(p.m, 0.5));
  s += path('M-140 186 L-140 220 A140 32 0 0 0 140 220 L140 186 A140 32 0 0 1 -140 186Z', D(p.a, 0.05));
  s += rect(150, -100, 18, 220, 9, p.a) + rect(140, -90, 14, 30, 4, D(p.a, 0.2)) + rect(140, 70, 14, 30, 4, D(p.a, 0.2));
  s += rect(-36, 120, 72, 16, 8, p.a, op(0.9));
  return { g: s, base: 252, sw: 170 };
};

T.smartwatch = (c, p, o) => {
  const band = c.vert(p.m, 0.18, 0.3);
  let s = path('M-72 -255 L72 -255 L80 -120 L-80 -120Z', band) + path('M-80 120 L80 120 L72 255 L-72 255Z', band);
  for (let i = 0; i < 4; i++) s += circ(0, 160 + i * 22, 5, D(p.m, 0.4));
  const band2 = o.name?.includes('Band');
  const cw = band2 ? 96 : 116, ch = band2 ? 150 : 136;
  const caseFill = o.name?.includes('Classic') ? c.metal('#d4d4d8') : c.cyl(D(p.m, 0.2));
  s += o.name?.includes('Classic') ? circ(0, 0, 140, caseFill) + circ(0, 0, 128, D(p.m, 0.5)) + circ(0, 0, 112, '#05070b') : rect(-cw, -ch, cw * 2, ch * 2, band2 ? 80 : 58, caseFill) + rect(-cw + 12, -ch + 12, cw * 2 - 24, ch * 2 - 24, band2 ? 70 : 46, '#05070b');
  if (o.name?.includes('Classic')) for (let i = 0; i < 12; i++) s += rect(-2, -136, 4, 9, 2, '#e5e7eb', ` transform="rotate(${i * 30})"`);
  const rings = [[64, p.a], [48, L(p.a, 0.35)], [32, mix(p.a, '#f472b6', 0.6)]];
  rings.forEach(([r, col], i) => {
    const C = 2 * Math.PI * r;
    s += circ(0, -6, r, 'none', ` stroke="${col}" stroke-width="12"` + op(0.22));
    s += circ(0, -6, r, 'none', ` stroke="${col}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${r1(C * (0.78 - i * 0.16))} ${r1(C)}" transform="rotate(-90 0 -6)"`);
  });
  s += rect(-34, 74, 68, 8, 4, '#fff', op(0.55));
  s += rect(cw + 2, -56, 18, 44, 7, c.metal()) + rect(cw - 2, 20, 10, 40, 4, c.metal('#9ca3af'));
  s += path(`M${-cw + 14} ${-ch + 30} L${-cw + 120} ${-ch + 14} L${-cw + 14} ${ch - 80}Z`, '#fff', op(0.1));
  return { g: s, base: 256, sw: 110 };
};

T.charger = (c, p, o) => {
  if (o.name?.includes('Power')) {
    let s = rect(-130, -230, 260, 440, 40, c.lg([[0, L(p.m, 0.28)], [0.5, p.m], [1, D(p.m, 0.25)]], 0, 0, 1, 0));
    s += rect(-130, -230, 260, 440, 40, 'none', ` stroke="${L(p.m, 0.35)}" stroke-width="3"`);
    s += rect(-70, -150, 140, 70, 16, '#05070b') + rect(-50, -128, 70, 26, 6, p.a, op(0.85)) + rect(30, -124, 16, 18, 3, p.a, op(0.5));
    for (let i = 0; i < 4; i++) s += circ(-36 + i * 24, 120, 6, i < 3 ? p.a : D(p.m, 0.3));
    s += rect(-40, 196, 30, 10, 5, '#05070b') + rect(10, 196, 30, 10, 5, '#05070b');
    s += path('M-130 -190 L-60 -230 L10 -230 L-130 40Z', '#fff', op(0.08));
    return { g: s, base: 210, sw: 150 };
  }
  let s = stroke('M0 112 C0 230 -230 220 -210 70 C-200 -10 -150 -40 -190 -120', p.a, 14);
  s += rect(-214, -176, 48, 70, 12, c.cyl(L(p.a, 0.1))) + rect(-202, -196, 24, 24, 5, c.metal());
  s += rect(-24, -264, 18, 70, 5, c.metal()) + rect(40, -264, 18, 70, 5, c.metal());
  s += rect(-120, -210, 240, 300, 44, c.lg([[0, L(p.m, 0.12)], [0.55, p.m], [1, D(p.m, 0.18)]], 0, 0, 1, 1));
  s += rect(-120, -210, 240, 300, 44, 'none', ` stroke="${D(p.m, 0.12)}" stroke-width="3"`);
  s += rect(-36, 20, 72, 22, 11, '#111827') + rect(-36, 52, 72, 22, 11, '#111827') + rect(-28, -10, 56, 14, 7, '#111827', op(0.8));
  s += rect(-26, 26, 52, 10, 5, '#374151');
  s += circ(70, -160, 6, p.a) + path('M-100 -190 L40 -190 L-100 0Z', '#fff', op(0.25));
  s += rect(-22, 90, 44, 26, 8, c.cyl(L(p.a, 0.1)));
  return { g: s, base: 220, sw: 200 };
};

T.keyboard = (c, p) => {
  const kc = p.t;
  const kid = c.def(`<symbol id="$ID" viewBox="0 0 34 32"><rect width="34" height="32" rx="6" fill="${D(kc, 0.18)}"/><rect x="2" y="1" width="30" height="26" rx="5" fill="${L(kc, 0.3)}"/></symbol>`);
  let s = rect(-300, -120, 600, 240, 24, c.vert(p.m, 0.3, 0.3));
  s += rect(-286, -106, 572, 212, 14, D(p.m, 0.35));
  const u = (x, y, w = 34) => `<use href="#${kid}" x="${x}" y="${y}" width="${w}" height="32" preserveAspectRatio="none"/>`;
  for (let r = 0; r < 5; r++) {
    for (let k = 0; k < 14; k++) {
      if (r === 4 && k > 3 && k < 10) continue;
      s += u(-276 + k * 39 + (r % 2) * 6, -96 + r * 39);
    }
  }
  s += u(-276 + 4 * 39, -96 + 4 * 39, 228);
  s += rect(-274, -94, 30, 24, 5, p.a, op(0.9)) + rect(232, -16, 34, 24, 5, p.a, op(0.9));
  s += circ(270, -112, 3, p.a);
  return { g: s, base: 124, sw: 310 };
};

T.mouse = (c, p) => {
  const d = 'M0 -210 C115 -210 135 -60 128 40 C122 175 72 228 0 228 C-72 228 -122 175 -128 40 C-135 -60 -115 -210 0 -210Z';
  let s = path(d, c.rg([[0, L(p.m, 0.4)], [0.5, p.m], [1, D(p.m, 0.4)]], 0.35, 0.3, 0.8));
  s += stroke('M0 -208 L0 -60', D(p.m, 0.4), 3) + stroke('M-124 -40 Q0 -12 124 -40', D(p.m, 0.4), 3, op(0.5));
  s += rect(-11, -160, 22, 58, 11, '#111827') + rect(-7, -154, 14, 46, 7, p.a);
  s += rect(-131, -10, 8, 70, 4, p.a, op(0.85));
  s += path('M-90 -170 C-60 -200 -20 -205 -8 -200 L-8 -80 C-50 -80 -90 -60 -108 -40 C-110 -90 -105 -140 -90 -170Z', '#fff', op(0.18));
  return { g: s, base: 228, sw: 145 };
};

T.camera = (c, p) => {
  let s = path('M-90 -120 L-62 -176 L62 -176 L90 -120Z', c.vert(p.m, 0.3, 0.1));
  s += rect(-240, -124, 480, 270, 34, c.vert(p.m, 0.25, 0.3));
  s += rect(-240, -60, 480, 160, 0, D(p.m, 0.35)) + rect(-240, -60, 480, 160, 0, 'none', ` stroke="${D(p.m, 0.5)}" stroke-width="2"`);
  s += rect(150, -124, 90, 270, 34, D(p.m, 0.25));
  s += ell(180, -132, 30, 10, c.metal()) + rect(150, -140, 60, 14, 6, c.metal('#9ca3af'));
  s += rect(-200, -150, 70, 24, 6, c.metal('#9ca3af')) + rect(-30, -166, 60, 20, 6, '#0b0d12');
  s += circ(0, 20, 150, c.metal(D(p.m, 0.2))) + circ(0, 20, 134, '#111');
  s += circ(0, 20, 118, 'none', ` stroke="${p.a}" stroke-width="5"`);
  s += circ(0, 20, 104, c.rg([[0, '#1e293b'], [0.7, '#0b0d12'], [1, '#000']]));
  s += circ(0, 20, 78, c.rg([[0, mix(p.a, '#312e81', 0.6)], [0.6, '#0f172a'], [1, '#000']], 0.4, 0.4));
  s += circ(0, 20, 36, '#05060a') + ell(-34, -16, 30, 18, '#fff', op(0.35)) + circ(28, 52, 8, '#fff', op(0.25));
  s += circ(-190, -90, 10, '#fef3c7') + circ(200, 20, 10, p.a, op(0.8));
  return { g: s, base: 150, sw: 260 };
};

/* --------------------------------- fashion --------------------------------- */
const fabric = (c, col) => c.lg([[0, D(col, 0.14)], [0.18, L(col, 0.06)], [0.5, L(col, 0.12)], [0.82, col], [1, D(col, 0.18)]], 0, 0, 1, 0);
const fold = (d, col, o = 0.18) => stroke(d, D(col, 0.35), 6, op(o));
const stitch = (d, col, o = 0.5) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.4" stroke-dasharray="7 6"${op(o)}/>`;

T.tshirt = (c, p, o) => {
  const col = p.m;
  const body = 'M-82 -226 C-44 -194 44 -194 82 -226 L196 -182 Q214 -174 222 -156 L262 -62 L176 -24 L160 -74 L162 226 L-162 226 L-160 -74 L-176 -24 L-262 -62 L-222 -156 Q-214 -174 -196 -182Z';
  let s = path(body, fabric(c, col)) + path(body, 'none', ` stroke="${D(col, 0.18)}" stroke-width="2"`);
  s += path('M-82 -226 C-44 -206 44 -206 82 -226 C44 -238 -44 -238 -82 -226Z', D(col, 0.28));
  s += stroke('M-82 -226 C-44 -194 44 -194 82 -226', D(col, 0.12), 12);
  s += fold('M-160 -74 C-150 -20 -150 40 -158 90', col) + fold('M160 -74 C150 -20 150 40 158 90', col) + fold('M-60 120 C-30 160 10 170 40 210', col, 0.1);
  s += stitch('M-158 208 L158 208', D(col, 0.3)) + stitch('M-252 -78 L-182 -44', D(col, 0.3)) + stitch('M252 -78 L182 -44', D(col, 0.3));
  if (o.name?.includes('Polo')) {
    s += path('M-82 -226 L-30 -170 L-8 -224Z', L(col, 0.08)) + path('M82 -226 L30 -170 L8 -224Z', D(col, 0.04));
    s += rect(-14, -200, 28, 110, 4, D(col, 0.06)) + circ(0, -176, 5, ink(col)) + circ(0, -134, 5, ink(col));
  } else s += rect(-24, -150, 48, 30, 4, p.a, op(0.85));
  return { g: s, base: 236, sw: 200 };
};

const longSleeve = 'M-72 -206 C-30 -182 30 -182 72 -206 L186 -168 Q216 -154 226 -104 L262 176 L196 194 L166 -36 L162 224 L-162 224 L-166 -36 L-196 194 L-262 176 L-226 -104 Q-216 -154 -186 -168Z';

T.hoodie = (c, p, o) => {
  const col = p.m;
  let s = path('M-112 -200 C-128 -300 128 -300 112 -200 C70 -170 -70 -170 -112 -200Z', D(col, 0.12));
  s += path(longSleeve, fabric(c, col));
  s += path('M-100 -206 C-96 -276 96 -276 100 -206 C60 -150 -60 -150 -100 -206Z', c.vert(col, 0.1, 0.2));
  s += path('M-66 -204 C-60 -250 60 -250 66 -204 C40 -176 -40 -176 -66 -204Z', D(col, 0.45));
  s += stroke('M-30 -178 L-36 -80', L(p.a, 0.2), 5) + stroke('M30 -178 L36 -80', L(p.a, 0.2), 5);
  s += rect(-41, -82, 10, 22, 4, c.metal()) + rect(31, -82, 10, 22, 4, c.metal());
  s += path('M-104 54 L104 54 L132 168 L-132 168Z', D(col, 0.08)) + path('M-104 54 L104 54 L132 168 L-132 168Z', 'none', ` stroke="${D(col, 0.25)}" stroke-width="2"`);
  s += stroke('M-110 80 L-128 160', D(col, 0.3), 3, op(0.5)) + stroke('M110 80 L128 160', D(col, 0.3), 3, op(0.5));
  s += rect(-162, 190, 324, 36, 6, D(col, 0.12));
  for (let i = -150; i <= 150; i += 12) s += stroke(`M${i} 194 L${i} 222`, D(col, 0.25), 2, op(0.5));
  s += path('M196 194 L262 176 L268 206 L204 226Z', D(col, 0.12)) + path('M-196 194 L-262 176 L-268 206 L-204 226Z', D(col, 0.12));
  s += fold('M-166 -36 C-176 40 -186 110 -196 190', col) + fold('M166 -36 C176 40 186 110 196 190', col);
  if (o.name?.includes('Cloud')) s += stroke('M-160 -60 C-60 -40 60 -40 160 -60', '#fff', 3, op(0.15));
  return { g: s, base: 236, sw: 220 };
};

T.jacket = (c, p, o) => {
  const col = p.m;
  const blazer = o.name?.includes('Blazer');
  let s = path(longSleeve, fabric(c, col));
  if (blazer) {
    s += path('M-72 -206 L-10 40 L-44 -60 L-100 -120 L-76 -150Z', D(col, 0.15)) + path('M72 -206 L-4 40 L44 -60 L100 -120 L76 -150Z', D(col, 0.08));
    s += path('M-72 -206 C-30 -186 30 -186 72 -206 L0 30Z', p.t);
    s += stroke('M0 30 L0 224', D(col, 0.3), 3) + circ(10, 70, 8, D(col, 0.45)) + circ(10, 140, 8, D(col, 0.45));
    s += rect(-140, 90, 90, 8, 3, D(col, 0.25)) + rect(50, 90, 90, 8, 3, D(col, 0.25)) + rect(-130, -90, 60, 6, 3, D(col, 0.25));
  } else {
    s += path('M-80 -206 L-74 -250 Q0 -262 74 -250 L80 -206 C30 -186 -30 -186 -80 -206Z', c.vert(col, 0.12, 0.25));
    if (o.name?.includes('Down')) for (let y = -150; y < 220; y += 54) s += stroke(`M-160 ${y} Q0 ${y + 14} 160 ${y}`, D(col, 0.4), 3, op(0.5)) + stroke(`M-160 ${y + 8} Q0 ${y + 22} 160 ${y + 8}`, L(col, 0.2), 4, op(0.25));
    s += stroke('M0 -250 L0 224', c.metal(), 6) + rect(-8, -246, 16, 30, 4, c.metal());
    s += stroke('M-120 40 L-60 40', p.a, 5) + stroke('M120 40 L60 40', p.a, 5);
    s += rect(-170, 194, 340, 30, 6, D(col, 0.15));
    s += rect(-12, -232, 24, 24, 6, p.a, op(0.9));
  }
  s += fold('M-166 -36 C-176 40 -186 110 -196 190', col) + fold('M166 -36 C176 40 186 110 196 190', col);
  return { g: s, base: 236, sw: 220 };
};

T.dress = (c, p, o) => {
  const col = p.m;
  let s = stroke('M-52 -252 L-70 -168', D(col, 0.15), 6) + stroke('M52 -252 L70 -168', D(col, 0.15), 6);
  const skirt = 'M-84 -40 Q0 -26 84 -40 C122 60 196 170 220 238 Q0 272 -220 238 C-196 170 -122 60 -84 -40Z';
  s += path(skirt, fabric(c, col));
  for (const [x0, x1] of [[-50, -150], [-10, -60], [30, 40], [60, 140]]) s += fold(`M${x0} -20 C${x0} 60 ${x1} 150 ${x1} 240`, col, 0.16);
  s += path('M-76 -170 Q-30 -150 0 -120 Q30 -150 76 -170 L86 -40 Q0 -24 -86 -40Z', fabric(c, L(col, 0.04)));
  if (o.name?.includes('Wrap')) {
    s += stroke('M-76 -170 L60 -40', D(col, 0.3), 3, op(0.6)) + stroke('M60 -40 C130 60 150 160 170 240', D(col, 0.3), 3, op(0.4));
    s += path('M-88 -48 Q0 -30 88 -48 L86 -30 Q0 -14 -86 -30Z', D(col, 0.2)) + path('M70 -36 L104 40 L88 44 L62 -30Z', D(col, 0.2)) + path('M80 -36 L60 50 L74 52 L90 -30Z', D(col, 0.25));
  } else {
    s += path('M-76 -170 Q-30 -150 0 -120 Q30 -150 76 -170 Q30 -136 0 -108 Q-30 -136 -76 -170Z', D(col, 0.2));
    s += stroke('M-50 -140 C-30 -110 -40 -70 -60 -46', '#fff', 6, op(0.22));
  }
  s += path('M-200 230 Q0 262 200 230 L220 238 Q0 272 -220 238Z', D(col, 0.12));
  return { g: s, base: 255, sw: 220 };
};

T.jeans = (c, p) => {
  const col = p.m, thr = p.a;
  const legs = 'M-152 -206 L152 -206 L180 244 L40 244 L8 -40 L-8 -40 L-40 244 L-180 244Z';
  let s = path(legs, fabric(c, col)) + path(legs, c.lg([[0, '#fff', 0.0], [0.5, '#fff', 0.12], [1, '#fff', 0]], 0, 0, 0, 1));
  s += rect(-156, -246, 312, 44, 6, c.vert(col, 0.1, 0.2));
  s += stitch('M-152 -210 L152 -210', thr, 0.8) + stitch('M-152 -240 L152 -240', thr, 0.8);
  s += stitch('M-150 -200 C-100 -150 -60 -150 -40 -200', thr, 0.8) + stitch('M150 -200 C100 -150 60 -150 40 -200', thr, 0.8);
  s += stitch('M0 -202 L0 -110 C0 -80 -20 -60 -30 -50', thr, 0.8);
  s += stitch('M-170 230 L-50 230', thr, 0.7) + stitch('M50 230 L170 230', thr, 0.7);
  for (const x of [-120, -40, 40, 120]) s += rect(x - 6, -252, 12, 54, 3, D(col, 0.08));
  s += circ(0, -224, 12, c.metal('#d4a24c')) + circ(-142, -186, 5, '#b45309') + circ(142, -186, 5, '#b45309');
  s += fold('M-110 -100 C-100 0 -120 120 -110 230', col, 0.14) + fold('M110 -100 C100 0 120 120 110 230', col, 0.14);
  for (const y of [40, 60, 80]) s += stroke(`M-150 ${y} L-60 ${y + 6}`, '#fff', 3, op(0.12));
  s += rect(80, -236, 40, 24, 4, mix(thr, '#78350f', 0.5));
  return { g: s, base: 248, sw: 210 };
};

T.sneaker = (c, p, o) => {
  const col = p.m, acc = p.a;
  const court = o.name?.includes('Court');
  const trail = o.name?.includes('Trail');
  const sole = court ? '#f8fafc' : L(acc, 0.85);
  let s = path('M-262 150 C-272 196 -252 226 -206 226 L236 226 C272 226 282 196 266 160 L-262 150Z', c.vert(sole, 0.3, 0.12));
  s += path('M-268 196 C-260 222 -240 236 -206 236 L236 236 C266 236 280 218 276 196 C270 216 250 224 236 224 L-206 224 C-236 224 -258 214 -268 196Z', trail ? D(col, 0.5) : D(sole, 0.35));
  if (trail) for (let x = -240; x < 260; x += 30) s += rect(x, 230, 16, 12, 3, D(col, 0.55));
  if (!court) s += stroke('M-250 180 C-120 172 80 182 262 178', acc, 8, op(0.85));
  const upper = court
    ? 'M-250 158 C-256 100 -246 40 -214 10 L-160 -20 C-140 -34 -110 -32 -96 -18 L-40 40 C20 64 100 80 170 100 C230 116 264 136 266 162Z'
    : 'M-250 158 C-258 90 -246 22 -212 -12 L-166 -58 C-146 -76 -112 -76 -94 -56 L-38 14 C14 40 90 64 160 92 C226 118 264 140 266 164Z';
  s += path(upper, c.lg([[0, L(col, 0.18)], [0.6, col], [1, D(col, 0.2)]]));
  s += path(upper, 'none', ` stroke="${D(col, 0.25)}" stroke-width="2"`);
  s += path(court ? 'M-214 10 C-190 -6 -150 -18 -110 -24 L-96 -18 C-130 -8 -180 4 -206 22Z' : 'M-212 -12 C-186 -36 -140 -60 -100 -64 L-94 -56 C-134 -44 -180 -20 -204 2Z', D(col, 0.55));
  s += path('M-256 150 C-258 100 -250 60 -230 30 L-190 40 C-200 80 -200 120 -196 158Z', mix(col, acc, 0.5), op(0.9));
  s += path(court ? 'M100 82 C170 98 230 118 262 150 L264 164 L120 158 C110 130 104 106 100 82Z' : 'M110 74 C180 100 236 124 262 150 L264 164 L130 160 C120 130 114 100 110 74Z', L(col, 0.12), op(0.95));
  s += stroke(court ? 'M-160 120 C-80 70 20 120 80 96' : 'M-180 120 C-100 40 0 110 90 70', acc, court ? 10 : 16, op(0.9));
  const laces = court ? [[-80, -4], [-46, 18], [-12, 36], [22, 52]] : [[-82, -40], [-50, -14], [-18, 10], [14, 30], [46, 48]];
  for (const [x, y] of laces) s += stroke(`M${x - 14} ${y - 14} L${x + 18} ${y + 8}`, L(col, 0.8), 6) + circ(x - 16, y - 16, 3.5, D(col, 0.5));
  s += stroke(court ? 'M-120 -30 L60 52' : 'M-120 -70 L80 54', D(col, 0.3), 3, op(0.4));
  s += path('M-230 -40 C-200 -80 -170 -90 -150 -84', 'none', ` stroke="#fff" stroke-width="5" stroke-linecap="round"` + op(0.3));
  return { g: s, base: 236, sw: 270 };
};

T.boot = (c, p) => {
  const col = p.m;
  const leather = c.lg([[0, L(col, 0.18)], [0.5, col], [1, D(col, 0.25)]], 0, 0, 1, 1);
  let s = path('M-196 196 L250 196 L254 226 Q254 236 240 236 L-20 236 L-30 226 L-110 226 L-110 236 L-190 236 Q-200 236 -200 226Z', D(col, 0.6));
  const b = 'M-172 -230 L-44 -230 L-34 24 C40 56 150 92 222 136 C254 156 262 178 256 198 L-190 198 C-198 100 -186 -110 -172 -230Z';
  s += path(b, leather) + path(b, 'none', ` stroke="${D(col, 0.35)}" stroke-width="2"`);
  s += path('M-150 -226 L-66 -226 L-80 -20 Q-108 0 -136 -20Z', D(col, 0.45)) + path('M-146 -200 L-70 -200', 'none', ` stroke="${D(col, 0.6)}" stroke-width="2"`);
  for (let y = -200; y < -30; y += 12) s += stroke(`M-140 ${y} L-76 ${y}`, D(col, 0.6), 1.5, op(0.6));
  s += path('M-60 -230 L-40 -230 L-38 -280 Q-50 -292 -62 -280Z', D(col, 0.3));
  s += stitch('M-188 186 L246 186', L(col, 0.45), 0.8) + stitch('M60 70 C110 92 160 112 210 140', L(col, 0.45), 0.5);
  s += path('M-160 -210 C-150 -100 -156 40 -166 160', 'none', ` stroke="#fff" stroke-width="8" stroke-linecap="round"` + op(0.15));
  s += path('M110 96 C150 110 200 130 232 152', 'none', ` stroke="#fff" stroke-width="6" stroke-linecap="round"` + op(0.25));
  return { g: s, base: 236, sw: 250 };
};

T.heel = (c, p) => {
  const col = p.m;
  let s = path('M-196 52 L-156 58 L-168 236 L-180 236Z', c.lg([D(col, 0.1), D(col, 0.45)], 0, 0, 1, 0));
  s += rect(-186, 232, 24, 8, 3, '#111827');
  s += path('M-206 40 C-210 0 -186 -24 -164 -14 C-84 22 18 120 142 168 C202 188 246 198 252 214 C252 230 224 236 192 232 C100 224 0 190 -82 124 C-122 92 -170 70 -206 62Z', c.lg([[0, L(col, 0.35)], [0.5, col], [1, D(col, 0.3)]], 0, 0, 1, 1));
  s += path('M-196 36 C-196 8 -182 -6 -166 0 C-90 34 10 118 130 166 C60 150 -60 80 -120 52 C-150 40 -180 36 -196 36Z', D(col, 0.5));
  s += path('M-160 14 C-120 34 -60 76 0 112', 'none', ` stroke="#fff" stroke-width="6" stroke-linecap="round"` + op(0.4));
  s += path('M-82 124 C0 190 100 224 192 232 C224 236 252 230 252 214 L256 222 C250 238 220 242 190 240 C96 232 -6 196 -88 130Z', D(col, 0.55));
  return { g: s, base: 240, sw: 240 };
};

T.bag = (c, p, o) => {
  const col = p.m;
  const leather = c.lg([[0, L(col, 0.2)], [0.5, col], [1, D(col, 0.3)]], 0, 0, 1, 1);
  if (o.name?.includes('Crossbody')) {
    let s = stroke('M-130 -10 C-150 -240 150 -240 130 -10', D(col, 0.2), 10);
    s += rect(-160, -30, 320, 240, 44, leather);
    s += path('M-160 10 Q-160 -30 -116 -30 L116 -30 Q160 -30 160 10 L160 70 Q0 110 -160 70Z', c.vert(col, 0.12, 0.25));
    s += stitch('M-148 64 Q0 102 148 64', L(col, 0.35), 0.6) + rect(-26, 80, 52, 30, 8, c.metal(p.a)) + rect(-14, 88, 28, 14, 4, D(p.a, 0.3));
    s += circ(-130, -22, 10, c.metal(p.a)) + circ(130, -22, 10, c.metal(p.a));
    return { g: s, base: 210, sw: 180 };
  }
  let s = stroke('M-116 -64 C-120 -250 120 -250 116 -64', D(col, 0.3), 22);
  s += path('M-196 -70 L196 -70 L226 218 Q226 236 208 236 L-208 236 Q-226 236 -226 218Z', leather);
  s += stroke('M-96 -64 C-100 -220 100 -220 96 -64', c.vert(col, 0.1, 0.2), 22);
  s += path('M-196 -70 L196 -70 L192 -40 L-192 -40Z', D(col, 0.2));
  s += stitch('M-186 -34 L186 -34', L(col, 0.4), 0.6) + stitch('M-214 222 L214 222', L(col, 0.4), 0.6);
  for (const x of [-96, 96]) s += rect(x - 16, -80, 32, 40, 6, c.metal(p.a));
  s += rect(-36, -46, 72, 22, 8, c.metal(p.a));
  s += path('M-180 -30 L-150 -30 L-176 200 L-206 200Z', '#fff', op(0.12));
  return { g: s, base: 236, sw: 230 };
};

T.watch = (c, p) => {
  const strap = c.lg([L(p.m, 0.15), p.m, D(p.m, 0.3)], 0, 0, 1, 0);
  let s = path('M-66 -262 L66 -262 L72 -118 L-72 -118Z', strap) + path('M-72 118 L72 118 L66 262 L-66 262Z', strap);
  s += stitch('M-56 -256 L-60 -130', L(p.m, 0.4), 0.6) + stitch('M56 -256 L60 -130', L(p.m, 0.4), 0.6);
  for (let i = 0; i < 3; i++) s += ell(0, 180 + i * 26, 5, 7, D(p.m, 0.5));
  s += rect(-80, -150, 160, 300, 30, c.metal(p.a));
  s += rect(138, -18, 24, 36, 6, c.metal(p.a));
  s += circ(0, 0, 144, c.metal(p.a)) + circ(0, 0, 130, D(p.a, 0.35));
  s += circ(0, 0, 122, c.rg([[0, L(p.t, 0.18)], [1, D(p.t, 0.2)]], 0.4, 0.35, 0.7));
  // minute and hour indices drawn as dashed rings (cheap: 2 elements instead of 60)
  const ring = (r, w, n, len, col, o = 1) => circ(0, 0, r, 'none', ` stroke="${col}" stroke-width="${w}" stroke-dasharray="${r1(len)} ${r1((2 * Math.PI * r) / n - len)}" transform="rotate(${r1(-90 - ((len / (2 * Math.PI * r)) * 360) / 2)})"` + op(o));
  s += ring(112, 8, 60, 2, ink(p.t), 0.6) + ring(106, 20, 12, 6, '#f8fafc');
  s += rect(-6, -78, 12, 84, 5, '#f1f5f9', ' transform="rotate(305)"') + rect(-5, -104, 10, 110, 5, '#f1f5f9', ' transform="rotate(58)"');
  s += rect(-1.5, -110, 3, 130, 1.5, '#f97316', ' transform="rotate(200)"') + circ(0, 0, 9, c.metal(p.a));
  s += path('M-110 -40 C-90 -100 -30 -122 30 -118 C-30 -96 -80 -60 -110 -40Z', '#fff', op(0.3));
  return { g: s, base: 266, sw: 120 };
};

T.sunglasses = (c, p) => {
  const fr = c.metal(p.m);
  const lens = c.lg([[0, D(p.a, 0.4)], [0.55, p.a], [1, L(p.a, 0.25)]]);
  let s = stroke('M-240 -40 L190 40', D(p.m, 0.2), 8, op(0.7)) + stroke('M240 -40 L-190 40', D(p.m, 0.3), 8, op(0.6));
  const half = 'M-240 -54 C-246 -84 -214 -96 -150 -94 C-66 -92 -40 -80 -40 -44 C-40 30 -80 82 -152 82 C-220 82 -244 24 -240 -54Z';
  for (const sx of [-1, 1]) {
    let h = path(half, lens, op(0.94)) + path(half, 'none', ` stroke="${fr}" stroke-width="9"`);
    h += path('M-210 -64 C-180 -80 -130 -80 -100 -70 L-190 40 C-214 10 -220 -30 -210 -64Z', '#fff', op(0.22));
    h += circ(-236, -58, 8, fr) + ell(-60, -20, 6, 10, '#fff', op(0.7));
    s += sx > 0 ? h : mirror(h);
  }
  s += stroke('M-42 -66 Q0 -96 42 -66', fr, 9) + stroke('M-40 -82 Q0 -110 40 -82', fr, 6);
  return { g: s, base: 120, sw: 260 };
};

T.cap = (c, p) => {
  const col = p.m;
  let s = path('M-40 74 C60 54 210 48 290 100 C308 118 282 138 240 132 C150 120 40 118 -40 98Z', c.lg([D(col, 0.1), D(col, 0.4)]));
  s += path('M-40 74 C60 54 210 48 290 100 C210 70 60 72 -40 90Z', L(col, 0.08));
  s += path('M-212 80 C-222 -110 -70 -190 36 -184 C164 -176 214 -64 206 74 Q0 100 -212 80Z', c.rg([[0, L(col, 0.3)], [0.6, col], [1, D(col, 0.3)]], 0.4, 0.3, 0.8));
  s += stroke('M30 -182 C-40 -120 -90 -20 -100 86', D(col, 0.35), 3, op(0.6)) + stroke('M34 -182 C80 -110 110 -20 110 82', D(col, 0.35), 3, op(0.6));
  s += stitch('M-206 64 Q0 84 200 60', L(col, 0.4), 0.6);
  s += ell(33, -184, 22, 9, D(col, 0.2)) + circ(-70, -60, 6, D(col, 0.35)) + circ(130, -60, 6, D(col, 0.35));
  s += rect(-50, -30, 90, 46, 8, p.a, ' transform="rotate(-4)"');
  s += path('M-180 -40 C-160 -120 -90 -170 -20 -176 C-90 -140 -140 -90 -170 0Z', '#fff', op(0.16));
  return { g: s, base: 136, sw: 250 };
};

/* ------------------------------ home & living ------------------------------ */
const WOOD = '#b98a5a';
const woodFill = (c, w = WOOD) => c.lg([[0, L(w, 0.2)], [0.5, w], [1, D(w, 0.3)]], 0, 0, 1, 0);

T.chair = (c, p, o) => {
  const col = p.m, wood = p.a && luma(p.a) < 0.75 ? p.a : WOOD;
  const bouc = c.def(`<pattern id="$ID" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.6" fill="${D(col, 0.12)}"/><circle cx="11" cy="10" r="2.2" fill="${L(col, 0.3)}"/></pattern>`);
  if (o.name?.includes('Dining')) {
    let s = path('M-110 90 L-140 244 L-122 244 L-88 96Z', woodFill(c, wood)) + path('M110 90 L140 244 L122 244 L88 96Z', woodFill(c, wood));
    s += path('M-70 96 L-80 226 L-66 226 L-52 96Z', D(wood, 0.3)) + path('M70 96 L80 226 L66 226 L52 96Z', D(wood, 0.3));
    s += path('M-150 -150 C-150 -220 150 -220 150 -150 L140 -90 C80 -110 -80 -110 -140 -90Z', c.vert(col, 0.25, 0.2));
    s += stroke('M-40 -96 L-30 50', D(col, 0.1), 12) + stroke('M40 -96 L30 50', D(col, 0.1), 12);
    s += path('M-150 40 C-150 20 150 20 150 40 L150 70 C150 100 -150 100 -150 70Z', c.vert(col, 0.2, 0.3));
    s += path('M-120 -170 C-60 -196 60 -196 120 -170', 'none', ` stroke="#fff" stroke-width="6" stroke-linecap="round"` + op(0.3));
    return { g: s, base: 244, sw: 170 };
  }
  let s = path('M-150 100 L-196 244 L-176 244 L-126 100Z', woodFill(c, wood)) + path('M150 100 L196 244 L176 244 L126 100Z', woodFill(c, wood));
  s += path('M-90 100 L-104 216 L-88 216 L-72 100Z', D(wood, 0.35)) + path('M90 100 L104 216 L88 216 L72 100Z', D(wood, 0.35));
  const back = 'M-200 -150 C-210 -250 210 -250 200 -150 L210 60 L-210 60Z';
  s += path(back, c.rg([[0, L(col, 0.25)], [0.7, col], [1, D(col, 0.2)]], 0.5, 0.2, 0.9)) + path(back, `url(#${bouc})`, op(0.55));
  const arm = 'M-236 -60 C-262 -60 -262 120 -236 120 L-170 120 L-170 -60Z';
  s += path(arm, c.vert(col, 0.1, 0.2)) + mirror(path(arm, c.vert(col, 0.1, 0.2)));
  const seat = 'M-200 20 Q-200 -10 -170 -10 L170 -10 Q200 -10 200 20 L200 96 Q200 120 170 120 L-170 120 Q-200 120 -200 96Z';
  s += path(seat, c.vert(col, 0.15, 0.25)) + path(seat, `url(#${bouc})`, op(0.5));
  s += path('M-190 -4 Q0 -24 190 -4', 'none', ` stroke="#fff" stroke-width="8" stroke-linecap="round"` + op(0.3));
  return { g: s, base: 244, sw: 240 };
};

T.sofa = (c, p) => {
  const col = p.m;
  let s = '';
  for (const x of [-270, -210, 210, 270]) s += path(`M${x - 8} 150 L${x + 8} 150 L${x + 5} 196 L${x - 5} 196Z`, D(WOOD, 0.2));
  s += rect(-310, 40, 620, 116, 26, c.vert(col, 0.05, 0.35));
  for (let i = 0; i < 3; i++) s += rect(-246 + i * 166, -140, 160, 186, 36, c.rg([[0, L(col, 0.22)], [1, D(col, 0.12)]], 0.5, 0.3, 0.8));
  for (let i = 0; i < 3; i++) s += rect(-250 + i * 168, 22, 164, 64, 22, c.vert(col, 0.25, 0.15)) + stroke(`M${-230 + i * 168} 30 L${-106 + i * 168} 30`, '#fff', 4, op(0.3));
  const arm = 'M-330 -40 Q-330 -70 -300 -70 L-260 -70 Q-232 -70 -232 -40 L-232 150 L-330 150Z';
  s += path(arm, c.cyl(col, 0.7)) + mirror(path(arm, c.cyl(col, 0.7)));
  s += rect(-120, -110, 90, 80, 22, p.a, ' transform="rotate(-8 -75 -70)"') + rect(60, -106, 80, 74, 20, L(p.a, 0.4), ' transform="rotate(7 100 -70)"');
  return { g: s, base: 196, sw: 330 };
};

T.table = (c, p) => {
  const w = p.m;
  let s = path('M-34 10 C-34 130 -130 190 -150 236 L150 236 C130 190 34 130 34 10Z', c.lg([[0, D(w, 0.2)], [0.4, L(w, 0.1)], [1, D(w, 0.35)]], 0, 0, 1, 0));
  s += ell(0, 236, 150, 10, D(w, 0.4));
  s += ell(0, -8, 280, 64, D(w, 0.35)) + ell(0, -24, 280, 64, c.rg([[0, L(w, 0.28)], [0.7, w], [1, D(w, 0.12)]], 0.45, 0.4, 0.7));
  for (const [rx, ry] of [[220, 46], [160, 32], [90, 18]]) s += ell(10, -24, rx, ry, 'none', ` stroke="${D(w, 0.3)}" stroke-width="2"` + op(0.25));
  s += path('M-200 -60 C-120 -84 40 -86 140 -74', 'none', ` stroke="#fff" stroke-width="8" stroke-linecap="round"` + op(0.25));
  s += ell(60, -40, 70, 18, D(p.a, 0.2), op(0.25)) + path('M0 -40 C0 -100 120 -100 120 -40 Q60 -24 0 -40Z', c.sphere(L(p.t, 0.1)));
  s += circ(40, -78, 18, '#f59e0b') + circ(72, -82, 18, '#84cc16') + circ(56, -100, 16, '#ef4444');
  return { g: s, base: 240, sw: 280 };
};

const mugShape = (c, col, inside = '#5b3a29') => {
  let s = stroke('M100 -60 C190 -60 190 96 96 104', D(col, 0.2), 30) + stroke('M100 -60 C176 -60 176 90 96 98', L(col, 0.1), 14, op(0.5));
  s += path('M-110 -110 L110 -110 L100 140 Q98 170 66 170 L-66 170 Q-98 170 -100 140Z', c.cyl(col, 0.8));
  s += ell(0, -110, 110, 24, D(col, 0.25)) + ell(0, -104, 96, 18, inside);
  for (const [x, y] of [[-60, -40], [-20, 30], [40, -10], [70, 80], [-70, 100], [10, 120], [-40, 60]]) s += circ(x, y, 2.4, D(col, 0.4), op(0.5));
  s += rect(-110, 120, 210, 10, 0, D(col, 0.3), op(0.3));
  return s;
};
T.mug = (c, p, o) => {
  if (o.name?.includes('Pour')) {
    let s = path('M-210 230 L-210 80 Q-210 30 -170 20 L-120 20 Q-80 30 -80 80 L-80 230Z', c.cyl('#e2e8f0'), op(0.75)) + rect(-206, 140, 122, 86, 0, '#78350f', op(0.8));
    s += g(mugShape(c, p.m, D(p.a, 0.2)), 'translate(110 70) scale(.62)');
    s += path('M-60 -170 L130 -170 L80 -40 L-10 -40Z', c.cyl(p.m, 0.8)) + ell(35, -170, 95, 18, D(p.m, 0.2)) + rect(-40, -40, 150, 14, 6, D(p.m, 0.1));
    for (let i = 0; i < 4; i++) s += stroke(`M${-30 + i * 30} -150 L${0 + i * 22} -56`, D(p.m, 0.2), 2, op(0.4));
    s += stroke('M-110 -10 C-80 -40 -60 -40 -40 -20', '#fff', 4, op(0.5));
    return { g: s, base: 230, sw: 250 };
  }
  let s = '';
  if (o.name?.includes('Set')) s += g(mugShape(c, L(p.a, 0.0)), 'translate(-120 -10) scale(.8)') + g(mugShape(c, D(p.m, 0.2)), 'translate(150 30) scale(.72)');
  s += g(mugShape(c, p.m), o.name?.includes('Set') ? 'translate(10 40) scale(.82)' : '');
  for (const x of [-40, 0, 40]) s += stroke(`M${x} -150 C${x - 20} -180 ${x + 20} -200 ${x} -236`, '#fff', 8, op(0.55));
  return { g: s, base: o.name?.includes('Set') ? 180 : 170, sw: o.name?.includes('Set') ? 250 : 150 };
};

T.pan = (c, p, o) => {
  if (o.name?.includes('Oven')) {
    const col = p.m;
    let s = path('M-210 -20 L210 -20 L196 150 Q190 200 140 200 L-140 200 Q-190 200 -196 150Z', c.cyl(col));
    for (const sx of [-1, 1]) s += path(`M${sx * 206} 10 Q${sx * 260} 10 ${sx * 260} 50 Q${sx * 260} 80 ${sx * 200} 80`, 'none', ` stroke="${D(col, 0.2)}" stroke-width="20"`);
    s += ell(0, -24, 224, 46, c.lg([L(col, 0.15), D(col, 0.2)])) + ell(0, -36, 210, 38, c.rg([[0, L(col, 0.35)], [1, col]], 0.45, 0.4, 0.6));
    s += rect(-44, -96, 88, 34, 12, c.metal('#cbd5e1')) + ell(0, -96, 44, 12, L('#cbd5e1', 0.4));
    s += path('M-180 0 C-170 60 -160 120 -150 170', 'none', ` stroke="#fff" stroke-width="10" stroke-linecap="round"` + op(0.25));
    return { g: s, base: 200, sw: 230 };
  }
  const col = p.m;
  let s = path('M150 -10 L310 -110 Q330 -120 338 -102 Q342 -88 326 -78 L176 34Z', c.lg([L(col, 0.15), D(col, 0.25)]));
  s += ell(312, -96, 10, 6, D(col, 0.6));
  s += ell(-30, 70, 226, 120, D(col, 0.35)) + ell(-30, 50, 226, 120, c.lg([L(col, 0.25), D(col, 0.2)]));
  s += ell(-30, 54, 196, 100, c.rg([[0, L(col, 0.12)], [0.7, D(col, 0.15)], [1, D(col, 0.45)]], 0.45, 0.4, 0.6));
  s += path('M-200 30 C-180 -20 -100 -40 -20 -44', 'none', ` stroke="#fff" stroke-width="6" stroke-linecap="round"` + op(0.25));
  s += ell(-60, 60, 54, 34, '#fef3c7') + circ(-56, 60, 18, '#f59e0b') + ell(40, 80, 50, 30, '#fef3c7') + circ(44, 78, 17, '#f59e0b');
  s += path('M-80 -20 l10 14 l14 -6 l-6 16Z', p.a, op(0.9));
  return { g: s, base: 192, sw: 250 };
};

T.knife = (c, p) => {
  const steel = c.lg([[0, '#f8fafc'], [0.45, '#cbd5e1'], [0.55, '#e2e8f0'], [1, '#64748b']]);
  let s = rect(-290, 40, 580, 120, 26, woodFill(c, L(WOOD, 0.15))) + circ(240, 100, 16, D(WOOD, 0.3), op(0.5));
  s += ell(-150, 70, 30, 12, '#65a30d') + ell(-110, 76, 26, 10, '#84cc16') + circ(160, 80, 18, '#ef4444', op(0.9)) + circ(166, 74, 5, '#fff', op(0.5));
  let k = path('M-280 0 C-200 -78 40 -84 150 -80 L150 8 L-250 8 C-278 8 -288 6 -280 0Z', steel);
  for (let i = 0; i < 6; i++) k += stroke(`M${-220 + i * 18} ${-30 + i * 4} C${-120 + i * 10} ${-70 + i * 6} ${20 + i * 6} ${-40 + i * 4} 140 ${-70 + i * 12}`, '#475569', 2, op(0.25));
  k += path('M-280 0 L150 2 L150 8 L-250 8Z', '#fff', op(0.8));
  k += rect(146, -84, 26, 96, 6, c.metal('#94a3b8'));
  k += rect(168, -76, 190, 80, 34, c.lg([L(p.a, 0.2), p.a, D(p.a, 0.4)]));
  for (const x of [210, 260, 310]) k += circ(x, -36, 7, c.metal());
  s += g(k, 'translate(-10 -40) rotate(-14)');
  return { g: s, base: 162, sw: 300 };
};

T.vase = (c, p, o) => {
  const col = p.m;
  if (o.name?.includes('Trio')) {
    let s = '';
    const v = (x, h, col2, w) => {
      const d = `M${x - 14} ${236 - h} L${x + 14} ${236 - h} C${x + 14} ${250 - h + 40} ${x + w} ${236 - h * 0.5} ${x + w} ${200} Q${x + w} 236 ${x} 236 Q${x - w} 236 ${x - w} 200 C${x - w} ${236 - h * 0.5} ${x - 14} ${250 - h + 40} ${x - 14} ${236 - h}Z`;
      return path(d, c.cyl(col2, 0.8), op(0.88)) + path(d, 'none', ` stroke="${L(col2, 0.4)}" stroke-width="2"`) + stroke(`M${x} ${236 - h} C${x - 10} ${200 - h} ${x + 20} ${150 - h} ${x + 4} ${100 - h}`, '#4d7c5a', 4) + circ(x + 4, 96 - h, 14, p.a, op(0.9));
    };
    s += v(-130, 260, L(col, 0.1), 70) + v(140, 200, mix(col, '#a78bfa', 0.4), 76) + v(0, 330, D(col, 0.1), 84);
    return { g: s, base: 236, sw: 240 };
  }
  let s = '';
  const stem = (d, leaves) => stroke(d, '#4d7c5a', 5) + leaves.map(([x, y, r]) => ell(x, y, 26, 10, c.lg(['#86a873', '#4d7c5a']), ` transform="rotate(${r} ${x} ${y})"`)).join('');
  s += stem('M-10 -220 C-30 -300 -80 -330 -110 -380', [[-60, -300, -40], [-96, -350, -60]]) + stem('M10 -220 C30 -290 60 -340 100 -370', [[50, -300, 30], [84, -350, 50]]);
  s += circ(-112, -384, 20, p.a) + circ(102, -374, 16, L(p.a, 0.3)) + circ(0, -380, 14, L(p.a, 0.5)) + stroke('M0 -220 L0 -366', '#4d7c5a', 4);
  const d = 'M-60 -224 L60 -224 C60 -180 40 -170 40 -140 C40 -90 152 -40 152 80 C152 192 90 240 0 240 C-90 240 -152 192 -152 80 C-152 -40 -40 -90 -40 -140 C-40 -170 -60 -180 -60 -224Z';
  s += path(d, c.rg([[0, L(col, 0.35)], [0.6, col], [1, D(col, 0.25)]], 0.38, 0.4, 0.75));
  if (o.name?.includes('Ripple')) for (let y = -60; y < 230; y += 22) s += stroke(`M-150 ${y} Q0 ${y + 18} 150 ${y}`, D(col, 0.25), 3, op(0.22));
  s += ell(0, -224, 60, 10, D(col, 0.4));
  s += path('M-110 20 C-110 -40 -60 -80 -46 -100 C-60 -50 -90 0 -96 80Z', '#fff', op(0.3));
  return { g: s, base: 240, sw: 160 };
};

T.candle = (c, p) => {
  const glow = c.rg([[0, '#fde68a', 0.85], [0.4, '#fbbf24', 0.25], [1, '#fbbf24', 0]]);
  let s = circ(0, -150, 140, glow);
  s += rect(-124, -120, 248, 340, 30, c.cyl(L(p.a, 0.15), 0.7), op(0.6));
  s += rect(-110, -66, 220, 276, 22, c.cyl(p.m, 0.6));
  s += ell(0, -66, 110, 18, L(p.m, 0.25)) + ell(0, -62, 30, 6, D(p.m, 0.15));
  s += stroke('M0 -64 L0 -94', '#1f2937', 3);
  s += path('M0 -170 C22 -136 22 -110 0 -96 C-22 -110 -22 -136 0 -170Z', c.lg(['#fde68a', '#f59e0b', '#ea580c'])) + path('M0 -140 C8 -124 8 -112 0 -104 C-8 -112 -8 -124 0 -140Z', '#fff', op(0.8));
  s += rect(-124, 40, 248, 110, 0, p.t, op(0.95)) + rect(-124, 40, 248, 110, 0, 'none', ` stroke="${p.a}" stroke-width="2"`);
  s += rect(-50, 76, 100, 10, 5, p.a, op(0.8)) + rect(-34, 98, 68, 6, 3, p.a, op(0.5)) + circ(0, 124, 6, p.a, op(0.7));
  s += path('M-110 -110 L-90 -110 L-90 200 L-110 200Z', '#fff', op(0.35));
  return { g: s, base: 220, sw: 150 };
};

T.frame = (c, p, o) => {
  const one = (x, y, w, h, art) => {
    let s = rect(x, y, w, h, 4, woodFill(c, p.m)) + rect(x + 10, y + 10, w - 20, h - 20, 2, 'none', ` stroke="${D(p.m, 0.25)}" stroke-width="3"`);
    s += rect(x + 22, y + 22, w - 44, h - 44, 0, '#fbfaf7');
    const ax = x + w * 0.2, ay = y + h * 0.18, aw = w * 0.6, ah = h * 0.64;
    s += rect(ax, ay, aw, ah, 0, c.lg([L(art, 0.75), L(art, 0.35)]));
    s += circ(ax + aw * 0.7, ay + ah * 0.3, aw * 0.13, '#fbbf24', op(0.9));
    s += path(`M${ax} ${ay + ah * 0.75} L${ax + aw * 0.35} ${ay + ah * 0.45} L${ax + aw * 0.6} ${ay + ah * 0.68} L${ax + aw * 0.78} ${ay + ah * 0.55} L${ax + aw} ${ay + ah * 0.72} L${ax + aw} ${ay + ah} L${ax} ${ay + ah}Z`, D(art, 0.1));
    s += path(`M${ax} ${ay + ah * 0.88} Q${ax + aw * 0.5} ${ay + ah * 0.75} ${ax + aw} ${ay + ah * 0.9} L${ax + aw} ${ay + ah} L${ax} ${ay + ah}Z`, D(art, 0.35));
    s += path(`M${x + 22} ${y + 22} L${x + w * 0.6} ${y + 22} L${x + 22} ${y + h * 0.6}Z`, '#fff', op(0.18));
    return s;
  };
  let s = '';
  if (o.name?.includes('Set')) s += one(-250, -120, 220, 300, '#f472b6') + one(60, -40, 200, 260, '#22c55e');
  s += one(o.name?.includes('Set') ? -110 : -200, o.name?.includes('Set') ? -220 : -250, o.name?.includes('Set') ? 260 : 400, o.name?.includes('Set') ? 440 : 490, p.a);
  return { g: s, base: o.name?.includes('Set') ? 222 : 240, sw: 230 };
};

T.lamp = (c, p, o) => {
  const n = o.name ?? '';
  const glow = c.rg([[0, '#fef3c7', 0.95], [0.5, '#fde68a', 0.35], [1, '#fde68a', 0]]);
  if (n.includes('Pendant')) {
    let s = stroke('M0 -400 L0 -130', '#1f2937', 4) + rect(-30, -404, 60, 14, 5, c.metal('#d4a24c'));
    s += ell(0, 40, 200, 90, glow);
    s += path('M-190 30 C-190 -90 -100 -150 0 -150 C100 -150 190 -90 190 30Z', c.lg([[0, L(p.m, 0.25)], [0.5, p.m], [1, D(p.m, 0.3)]], 0, 0, 1, 0));
    s += ell(0, 30, 190, 28, '#fffbeb') + ell(0, 30, 60, 14, '#fff');
    s += rect(-24, -170, 48, 26, 8, c.metal(p.a)) + path('M-150 -40 C-130 -100 -80 -130 -30 -140', 'none', ` stroke="#fff" stroke-width="8" stroke-linecap="round"` + op(0.3));
    return { g: s, base: 240, sw: 120 };
  }
  if (n.includes('Arc')) {
    let s = stroke('M-170 200 C-170 -280 170 -320 200 -140', c.metal(p.m), 12);
    s += ell(200, -40, 130, 120, glow);
    s += path('M140 -150 C140 -210 260 -210 260 -150 L280 -100 L120 -100Z', c.cyl(p.m)) + ell(200, -100, 80, 14, '#fffbeb');
    s += ell(-170, 214, 90, 22, D(p.a, 0.2)) + rect(-260, 190, 180, 24, 10, c.lg([L('#e7e5e4', 0.3), '#a8a29e']));
    return { g: s, base: 236, sw: 160 };
  }
  if (n.includes('Lantern')) {
    let s = stroke('M-60 -200 C-60 -280 60 -280 60 -200', D(p.m, 0.2), 12);
    s += circ(0, 20, 170, glow);
    s += rect(-110, -210, 220, 50, 20, c.cyl(p.m)) + rect(-100, 160, 200, 70, 20, c.cyl(p.m));
    s += rect(-86, -160, 172, 320, 20, c.cyl('#fef3c7', 0.4), op(0.9));
    for (const x of [-60, 0, 60]) s += rect(x - 6, -160, 12, 320, 4, D(p.m, 0.1), op(0.85));
    s += rect(-40, 180, 80, 14, 7, p.a) + rect(-28, -40, 56, 120, 20, '#fff', op(0.6));
    return { g: s, base: 230, sw: 140 };
  }
  if (n.includes('Orb')) {
    let s = circ(0, -50, 230, glow);
    s += rect(-120, 150, 240, 80, 24, woodFill(c, L(WOOD, 0.2)));
    s += circ(0, -40, 190, c.rg([[0, '#fff'], [0.55, p.m], [1, D(p.m, 0.18)]], 0.42, 0.38, 0.7));
    s += ell(-60, -110, 50, 30, '#fff', op(0.6)) + rect(-30, 200, 60, 8, 4, p.a, op(0.9));
    return { g: s, base: 230, sw: 140 };
  }
  let s = ell(0, 30, 220, 120, glow);
  s += path('M-60 236 C-110 236 -110 120 -60 60 L60 60 C110 120 110 236 60 236Z', c.rg([[0, L(p.a, 0.35)], [0.6, p.a], [1, D(p.a, 0.3)]], 0.4, 0.4, 0.7));
  s += rect(-8, -40, 16, 104, 4, c.metal('#d4a24c'));
  s += path('M-120 -220 L120 -220 L176 -20 L-176 -20Z', c.lg([[0, D(p.m, 0.08)], [0.4, L(p.m, 0.1)], [0.6, L(p.m, 0.2)], [1, D(p.m, 0.12)]], 0, 0, 1, 0));
  for (let x = -100; x <= 100; x += 25) s += stroke(`M${x} -218 L${x * 1.46} -22`, D(p.m, 0.12), 2, op(0.4));
  s += ell(0, -20, 176, 16, '#fffbeb');
  return { g: s, base: 236, sw: 150 };
};

/* --------------------------------- sports --------------------------------- */
const hexHead = (c, col, x, w = 120, h = 230) => {
  const f = c.lg([[0, D(col, 0.35)], [0.24, D(col, 0.1)], [0.25, L(col, 0.18)], [0.75, col], [0.76, D(col, 0.25)], [1, D(col, 0.45)]], 0, 0, 0, 1);
  return rect(x - w / 2, -h / 2, w, h, 14, f) + rect(x - w / 2 + 8, -h / 2 + 4, 10, h - 8, 4, '#fff', op(0.15));
};
T.dumbbell = (c, p, o) => {
  if (o.name?.includes('Adjustable')) {
    let s = path('M-300 120 L300 120 L270 200 L-270 200Z', c.vert('#3f3f46', 0.2, 0.3));
    s += rect(-110, -18, 220, 36, 12, c.lg(['#e5e7eb', '#71717a'])) + rect(-90, -18, 180, 36, 8, c.lg(['#3f3f46', '#18181b']));
    for (const sx of [-1, 1]) {
      let h = '';
      for (let i = 0; i < 6; i++) h += rect(120 + i * 24, -120 + i * 2, 20, 240 - i * 4, 8, c.lg([[0, L(p.m, 0.2)], [0.5, p.m], [1, D(p.m, 0.4)]]));
      h += rect(118, -124, 4, 248, 2, p.a) + circ(130, -140, 12, p.a);
      s += sx < 0 ? mirror(h) : h;
    }
    return { g: s, base: 200, sw: 310 };
  }
  const one = (dy, k) => {
    let s = rect(-130, -16 + dy, 260, 32, 10, c.lg(['#f8fafc', '#a1a1aa', '#d4d4d8', '#71717a']));
    for (let x = -60; x <= 60; x += 8) s += rect(x, -14 + dy, 3, 28, 1, '#52525b', op(0.5));
    s += g(hexHead(c, p.m, -190) + rect(-132, -40, 14, 80, 4, p.a) + hexHead(c, p.m, 190) + rect(118, -40, 14, 80, 4, p.a), `translate(0 ${dy})`);
    return g(s, k ? `scale(${k})` : '');
  };
  const s = g(one(0, 0.88), 'translate(-30 -90)') + g(one(0), 'translate(20 90)');
  return { g: s, base: 205, sw: 300 };
};

T['yoga-mat'] = (c, p) => {
  let s = path('M-310 150 L90 150 L150 210 L-250 210Z', c.lg([L(p.m, 0.2), D(p.m, 0.1)]));
  s += path('M-310 150 L90 150 L90 160 L-310 160Z', D(p.m, 0.35));
  s += stroke('M-230 180 L100 180', L(p.m, 0.4), 2, op(0.6)) + stroke('M-120 150 L-60 210', L(p.m, 0.4), 2, op(0.5));
  s += rect(-250, -80, 420, 200, 0, c.lg([[0, L(p.m, 0.25)], [0.45, p.m], [1, D(p.m, 0.35)]]));
  s += ell(170, 20, 60, 100, c.rg([[0, L(p.m, 0.2)], [1, D(p.m, 0.1)]]));
  let sp = '';
  for (let i = 0; i < 6; i++) sp += ell(170 + i * 2, 20 + i * 2, 54 - i * 9, 92 - i * 15, 'none', ` stroke="${D(p.m, 0.3)}" stroke-width="3"`);
  s += sp;
  for (const x of [-170, 60]) s += rect(x, -86, 26, 212, 6, c.vert(p.a, 0.2, 0.25)) + rect(x + 4, 50, 18, 26, 4, c.metal());
  s += path('M-250 -70 L170 -70 L170 -40 L-250 -40Z', '#fff', op(0.18));
  return { g: s, base: 210, sw: 310 };
};

T.kettlebell = (c, p) => {
  let s = stroke('M-110 -40 C-130 -270 130 -270 110 -40', p.m === '#000000' ? '#111' : D(p.m, 0.1), 44);
  s += stroke('M-96 -60 C-110 -240 -10 -260 30 -250', '#fff', 8, op(0.18));
  s += path('M-180 200 C-230 120 -210 -60 0 -80 C210 -60 230 120 180 200 Q160 230 120 232 L-120 232 Q-160 230 -180 200Z', c.sphere(p.m));
  s += circ(0, 90, 56, p.a) + circ(0, 90, 42, 'none', ` stroke="#fff" stroke-width="4"` + op(0.6));
  s += ell(-80, -10, 60, 28, '#fff', op(0.18), ) + rect(-120, 226, 240, 8, 4, D(p.m, 0.5));
  return { g: s, base: 234, sw: 190 };
};

T.tent = (c, p) => {
  let s = ell(0, 214, 320, 30, '#000', op(0.06));
  for (const [x1, x2] of [[-280, -330], [280, 330]]) s += stroke(`M${x1 * 0.75} ${-40} L${x2} 214`, '#64748b', 2) + rect(x2 - 3, 206, 6, 14, 2, '#475569');
  s += path('M-290 210 C-240 -30 -100 -196 0 -200 C100 -196 240 -30 290 210Z', c.lg([[0, L(p.m, 0.2)], [0.5, p.m], [1, D(p.m, 0.25)]], 0, 0, 1, 0));
  s += stroke('M-290 210 C-200 -60 -60 -190 0 -200', D(p.m, 0.35), 6, op(0.7)) + stroke('M290 210 C200 -60 60 -190 0 -200', D(p.m, 0.35), 6, op(0.7));
  s += stroke('M-200 210 C-150 0 -50 -150 0 -200', L(p.m, 0.3), 3, op(0.5)) + stroke('M200 210 C150 0 50 -150 0 -200', D(p.m, 0.4), 3, op(0.5));
  s += path('M-100 210 C-90 70 -40 -20 0 -40 C40 -20 90 70 100 210Z', c.rg([[0, '#1f2937'], [1, '#0b0d12']], 0.5, 0.8, 0.8));
  s += path('M0 -40 C40 -20 90 70 100 210 L130 210 C110 70 50 -30 0 -40Z', c.vert(p.a, 0.1, 0.2));
  s += ell(70, 30, 20, 60, p.a, ' transform="rotate(20 70 30)"');
  s += path('M-260 160 C-200 0 -120 -120 -40 -170', 'none', ` stroke="#fff" stroke-width="10" stroke-linecap="round"` + op(0.2));
  return { g: s, base: 214, sw: 320 };
};

T.backpack = (c, p, o) => {
  const col = p.m;
  let s = stroke('M-150 -150 C-190 -60 -190 120 -150 190', D(col, 0.35), 34) + stroke('M150 -150 C190 -60 190 120 150 190', D(col, 0.35), 34);
  s += stroke('M-40 -230 C-40 -270 40 -270 40 -230', D(col, 0.3), 14);
  s += rect(-160, -230, 320, 460, 80, c.lg([[0, L(col, 0.18)], [0.6, col], [1, D(col, 0.25)]], 0, 0, 1, 1));
  s += stroke('M-130 -140 Q0 -190 130 -140', p.a, 5) + rect(110, -150, 14, 30, 5, c.metal());
  s += rect(-124, 10, 248, 190, 46, c.vert(D(col, 0.08), 0.1, 0.2));
  s += stroke('M-110 40 L110 40', p.a, 4) + rect(90, 30, 12, 26, 4, c.metal());
  if (!o.name?.includes('Daypack')) {
    for (const x of [-70, 70]) s += rect(x - 12, -200, 24, 400, 6, D(col, 0.4), op(0.9)) + rect(x - 18, -40, 36, 24, 6, '#1f2937');
  } else s += rect(-50, -110, 100, 60, 18, p.a, op(0.85)) + stitch('M-150 -40 L150 -40', L(col, 0.4), 0.5);
  s += path('M-150 -160 C-140 -200 -110 -220 -70 -224 C-120 -180 -140 -100 -146 0Z', '#fff', op(0.15));
  return { g: s, base: 230, sw: 190 };
};

T.bottle = (c, p, o) => {
  const n = o.name ?? '';
  if (n.includes('Shaker')) {
    let s = path('M-110 -120 L110 -120 L96 220 Q94 236 76 236 L-76 236 Q-94 236 -96 220Z', c.cyl(p.m, 0.6), op(0.8));
    for (let y = -60; y < 200; y += 40) s += stroke(`M60 ${y} L90 ${y}`, '#fff', 3, op(0.7));
    s += path('M-104 20 L104 20 L96 220 Q94 236 76 236 L-76 236 Q-94 236 -96 220Z', '#f5f5f4', op(0.6)) + circ(-10, 180, 30, c.metal(), op(0.9));
    s += rect(-122, -190, 244, 76, 18, c.cyl(p.a)) + path('M-40 -190 L40 -190 L30 -236 Q0 -250 -30 -236Z', c.cyl(p.a)) + rect(-60, -236, 50, 14, 6, D(p.a, 0.3));
    s += rect(-96, -110, 16, 300, 8, '#fff', op(0.35));
    return { g: s, base: 236, sw: 130 };
  }
  if (n.includes('Squeeze')) {
    let s = path('M-90 -110 C-110 -60 -90 0 -96 40 C-104 100 -90 180 -86 220 Q-84 236 -66 236 L66 236 Q84 236 86 220 C90 180 104 100 96 40 C90 0 110 -60 90 -110Z', c.cyl(p.m, 0.7));
    s += rect(-100, -160, 200, 56, 14, c.cyl(p.a)) + path('M-36 -160 L36 -160 L24 -230 L-24 -230Z', c.cyl(p.a)) + rect(-14, -256, 28, 30, 8, '#111827');
    s += rect(-96, 60, 192, 70, 0, p.a, op(0.85)) + rect(-60, 84, 120, 10, 5, p.m, op(0.9));
    s += rect(-70, -90, 14, 300, 7, '#fff', op(0.3));
    return { g: s, base: 236, sw: 120 };
  }
  let s = path('M-82 -160 L82 -160 C92 -140 96 -110 96 -80 L96 200 Q96 236 60 236 L-60 236 Q-96 236 -96 200 L-96 -80 C-96 -110 -92 -140 -82 -160Z', c.cyl(p.m));
  s += rect(-74, -250, 148, 96, 22, c.cyl(p.a)) + stroke('M-40 -250 C-40 -300 40 -300 40 -250', D(p.a, 0.2), 14);
  s += rect(-96, -140, 192, 10, 0, D(p.m, 0.3), op(0.4)) + rect(-50, 40, 100, 70, 14, p.a, op(0.9)) + path('M-30 90 L-10 60 L10 80 L30 56', 'none', ` stroke="${p.m}" stroke-width="5" stroke-linejoin="round"`);
  return { g: s, base: 236, sw: 110 };
};

T.bicycle = (c, p, o) => {
  const city = o.name?.includes('City');
  const fr = p.m;
  const wheel = (x) => {
    let s = circ(x, 110, 118, 'none', ` stroke="#1f2937" stroke-width="16"`) + circ(x, 110, 104, 'none', ` stroke="${city ? '#a3a3a3' : '#334155'}" stroke-width="5"`);
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; s += `<line x1="${x}" y1="110" x2="${r1(x + Math.cos(a) * 102)}" y2="${r1(110 + Math.sin(a) * 102)}" stroke="#9ca3af" stroke-width="1.6"/>`; }
    return s + circ(x, 110, 12, c.metal());
  };
  let s = wheel(-190) + wheel(190);
  const frame = city
    ? 'M-190 110 L-10 120 L-70 -70 M-10 120 C30 40 80 0 140 -40 M-190 110 L-70 -70 M140 -40 L190 110'
    : 'M-190 110 L-10 120 L-60 -60 L130 -70 L-10 120 M-190 110 L-60 -60 M130 -70 L190 110';
  s += stroke(frame, D(fr, 0.25), 18) + stroke(frame, c.lg([L(fr, 0.2), fr]), 13);
  if (city) s += stroke('M-290 40 C-260 -26 -120 -26 -92 40', '#475569', 6) + stroke('M92 40 C120 -26 260 -26 290 40', '#475569', 6);
  s += stroke(city ? 'M140 -40 L128 -120 L90 -126 M128 -120 L170 -120' : 'M130 -70 L140 -110 L190 -110 C230 -110 230 -50 200 -54', '#1f2937', 10);
  s += stroke('M-60 -60 L-70 -100', '#1f2937', 9) + path('M-120 -110 C-100 -124 -40 -124 -20 -104 L-50 -96 Q-90 -94 -120 -110Z', '#111827');
  s += circ(-10, 120, 30, 'none', ` stroke="${p.a}" stroke-width="7"`) + stroke('M-10 120 L20 160', '#374151', 8) + rect(10, 156, 30, 10, 3, '#111827');
  if (city) s += path('M160 -150 L250 -150 L240 -96 L170 -96Z', woodFill(c, '#a16207')) + stroke('M160 -150 L250 -150', D('#a16207', 0.3), 4);
  return { g: s, base: 236, sw: 320 };
};

T.helmet = (c, p, o) => {
  const col = p.m;
  let s = stroke('M-150 100 L-110 210 L-20 220', '#1f2937', 6) + stroke('M150 100 L110 210 L-20 220', '#1f2937', 6) + rect(-34, 210, 30, 20, 6, '#111827');
  s += path('M-232 80 C-232 -120 -60 -202 40 -192 C170 -180 244 -80 244 40 C244 82 222 102 190 102 L-200 102 C-222 102 -232 92 -232 80Z', c.rg([[0, L(col, 0.35)], [0.6, col], [1, D(col, 0.25)]], 0.4, 0.3, 0.8));
  s += path('M-232 80 C-200 60 150 56 244 40 L244 60 C222 100 200 102 190 102 L-200 102 C-222 102 -232 92 -232 80Z', '#e5e7eb');
  const vents = [[-160, -40, -50], [-90, -110, -30], [0, -140, -5], [90, -120, 20], [160, -60, 40], [-60, -30, -15], [40, -40, 10], [120, 0, 30]];
  for (const [x, y, r] of vents) s += rect(x - 34, y - 12, 68, 24, 12, D(col, 0.6), ` transform="rotate(${r} ${x} ${y})"`);
  s += stroke('M-220 20 C-120 -120 100 -150 220 -20', p.a, 12, op(0.9));
  if (o.name?.includes('Trail') || o.name?.includes('MTB')) s += path('M150 -100 C210 -100 280 -60 300 -10 L230 0 C210 -40 180 -70 150 -80Z', D(col, 0.4));
  s += path('M-180 -20 C-160 -100 -80 -160 0 -170 C-80 -140 -140 -90 -170 20Z', '#fff', op(0.25));
  return { g: s, base: 224, sw: 260 };
};

/* --------------------------------- beauty --------------------------------- */
const labelBars = (x, y, w, col) => rect(x, y, w * 0.6, 10, 5, col, op(0.85)) + rect(x, y + 20, w, 6, 3, col, op(0.4)) + rect(x, y + 34, w * 0.8, 6, 3, col, op(0.4));
const glassHi = (x, y, h) => rect(x, y, 12, h, 6, '#fff', op(0.4)) + rect(x + 20, y + 10, 5, h * 0.6, 3, '#fff', op(0.25));

T.serum = (c, p, o) => {
  const pump = o.name?.includes('Foundation') || o.name?.includes('Tint');
  const glass = c.cyl(mix(p.m, '#ffffff', 0.15), 0.6);
  const d = 'M-90 -70 C-90 -100 -56 -112 -44 -120 L44 -120 C56 -112 90 -100 90 -70 L90 206 Q90 236 60 236 L-60 236 Q-90 236 -90 206Z';
  let s = path(d, glass, op(pump ? 1 : 0.85));
  if (!pump) s += path('M-82 0 L82 0 L82 204 Q82 228 58 228 L-58 228 Q-82 228 -82 204Z', c.cyl(D(p.m, 0.15), 0.5), op(0.75));
  s += rect(-70, 40, 140, 120, 10, p.t, op(0.95)) + labelBars(-50, 70, 100, D(p.m, 0.3));
  s += rect(-52, -170, 104, 54, 10, c.metal(pump ? D(p.a, 0) : p.a === p.m ? '#d4a24c' : '#d4a24c'));
  if (pump) s += rect(-14, -230, 28, 64, 6, c.cyl(p.a)) + path('M-30 -250 L80 -250 Q92 -250 92 -238 L92 -226 L-30 -226Z', c.cyl(p.a));
  else s += path('M-32 -170 L-32 -244 C-32 -290 32 -290 32 -244 L32 -170Z', c.cyl(p.a === '#1f2937' ? '#111' : D(p.a, 0.1)));
  s += glassHi(-76, -60, 260);
  return { g: s, base: 236, sw: 110 };
};

T['cream-jar'] = (c, p, o) => {
  const jar = c.rg([[0, L(p.m, 0.5)], [0.6, p.m], [1, D(p.m, 0.18)]], 0.4, 0.3, 0.8);
  let s = o.alt ? g(rect(-186, -56, 372, 112, 26, c.cyl(p.a)) + ell(0, -56, 186, 28, L(p.a, 0.2)), 'translate(-40 -70) rotate(-9) scale(.72)') : '';
  s += path('M-176 -10 L176 -10 L166 176 Q160 210 124 210 L-124 210 Q-160 210 -166 176Z', jar);
  s += rect(-120, 50, 240, 90, 12, '#fff', op(0.75)) + labelBars(-90, 70, 180, D(p.a, 0.1));
  s += rect(-160, 0, 12, 180, 6, '#fff', op(0.35));
  if (o.alt) {
    s += ell(0, -10, 176, 34, D(p.m, 0.1)) + ell(0, -10, 156, 26, c.rg([[0, '#fff'], [1, L(p.m, 0.5)]]));
    s += stroke('M-60 -14 C-30 -30 30 -2 60 -16 C40 -4 -20 -24 -40 -10', L(p.m, 0.2), 6);
    return { g: s, base: 210, sw: 220 };
  }
  s += rect(-186, -120, 372, 112, 26, c.cyl(p.a)) + ell(0, -120, 186, 28, c.lg([L(p.a, 0.35), p.a]));
  s += rect(-186, -40, 372, 10, 0, D(p.a, 0.2), op(0.6));
  return { g: s, base: 210, sw: 210 };
};

T.shampoo = (c, p, o) => {
  const n = o.name ?? '';
  const d = 'M-112 -120 C-112 -160 -60 -172 -40 -176 L40 -176 C60 -172 112 -160 112 -120 L112 206 Q112 238 80 238 L-80 238 Q-112 238 -112 206Z';
  let s = path(d, c.cyl(p.m, 0.7));
  s += rect(-90, -40, 180, 180, 14, '#fff', op(0.85)) + rect(-70, -20, 60, 60, 30, p.a, op(0.9)) + labelBars(-70, 60, 140, D(p.a, 0.1));
  if (n.includes('Conditioner') || n.includes('Cleanser')) {
    s += rect(-56, -232, 112, 60, 14, c.cyl(p.a)) + rect(-56, -232, 112, 14, 7, L(p.a, 0.3));
  } else {
    s += rect(-48, -216, 96, 44, 10, c.cyl(p.a)) + rect(-12, -266, 24, 52, 4, c.metal('#e5e7eb'));
    s += path('M-26 -284 L100 -284 Q112 -284 112 -272 L112 -262 L-26 -262Z', c.cyl(p.a));
  }
  s += rect(-98, -110, 14, 300, 7, '#fff', op(0.3));
  return { g: s, base: 238, sw: 130 };
};

T.perfume = (c, p, o) => {
  const sd = hash(o.slug ?? '') % 3;
  const liquid = c.lg([[0, L(p.m, 0.35)], [1, D(p.m, 0.15)]]);
  let s = rect(-156, -60, 312, 296, 34, c.lg([[0, '#fff', 0.7], [0.5, L(p.m, 0.6), 0.5], [1, D(p.m, 0.1), 0.7]], 0, 0, 1, 1));
  s += rect(-136, -20, 272, 236, 22, liquid, op(0.92));
  s += path('M-156 -26 L-120 -60 L-120 236 L-156 200Z', '#fff', op(0.35)) + path('M156 -26 L120 -60 L120 236 L156 200Z', '#000', op(0.12));
  s += rect(-76, 60, 152, 82, 6, '#fff', op(0.85)) + rect(-76, 60, 152, 82, 6, 'none', ` stroke="${p.a}" stroke-width="2"`) + rect(-44, 92, 88, 8, 4, D(p.m, 0.4), op(0.8)) + rect(-28, 110, 56, 5, 3, D(p.m, 0.3), op(0.6));
  s += rect(-34, -104, 68, 46, 8, c.metal(p.a));
  if (sd === 0) s += rect(-74, -250, 148, 150, 18, c.cyl(p.a === '#1c1917' ? '#1c1917' : D(p.a, 0.05)));
  else if (sd === 1) s += circ(0, -170, 84, c.sphere(p.a));
  else s += path('M-90 -104 L90 -104 L60 -250 L-60 -250Z', c.cyl(p.a));
  s += rect(-60, -240, 12, 120, 6, '#fff', op(0.25));
  return { g: s, base: 236, sw: 170 };
};

T.lipstick = (c, p, o) => {
  const casec = p.a;
  let s = rect(-260, 0, 120, 236, 16, c.cyl(casec)) + rect(-260, 20, 120, 8, 0, D(casec, 0.3), op(0.5));
  s += rect(-70, 40, 140, 196, 14, c.cyl(casec)) + rect(-70, 40, 140, 16, 6, D(casec, 0.25));
  s += rect(-54, -60, 108, 104, 6, c.metal('#d4a24c'));
  s += path('M-44 -60 L-44 -200 L44 -250 L44 -60Z', c.cyl(p.m, 0.8)) + path('M-44 -200 L44 -250 L44 -230 L-44 -184Z', L(p.m, 0.25), op(0.6));
  s += rect(-34, -190, 10, 120, 5, '#fff', op(0.3));
  if (o.alt) s += path('M120 160 C170 120 230 140 280 100 C300 90 300 130 280 140 C230 170 170 160 120 190Z', p.m, op(0.9));
  return { g: s, base: 236, sw: 220 };
};

T.palette = (c, p, o) => {
  const casec = p.a;
  let s = rect(-240, -250, 480, 220, 26, c.lg([L(casec, 0.2), D(casec, 0.2)]));
  s += rect(-216, -228, 432, 176, 14, c.lg([[0, '#f8fafc'], [0.5, '#cbd5e1'], [1, '#f1f5f9']], 0, 0, 1, 1)) + path('M-216 -228 L-60 -228 L-200 -52 L-216 -52Z', '#fff', op(0.5));
  s += rect(-250, -30, 500, 260, 26, c.vert(casec, 0.2, 0.3)) + rect(-230, -10, 460, 220, 16, D(casec, 0.35));
  const duo = o.name?.includes('Duo');
  const shades = duo ? [p.m, D(p.a, 0.0)] : Array.from({ length: 12 }, (_, i) => mix(mix(p.m, i % 2 ? '#fff' : '#3b1d0a', (i % 6) / 9), '#e7c8a9', (i >> 1) % 3 === 0 ? 0.3 : 0));
  if (duo) shades.forEach((col, i) => { s += circ(-110 + i * 220, 100, 92, c.rg([[0, L(col, 0.3)], [1, D(col, 0.15)]], 0.4, 0.35, 0.7)) + circ(-110 + i * 220, 100, 92, 'none', ` stroke="#d4a24c" stroke-width="5"`); });
  else shades.forEach((col, i) => {
    const x = -200 + (i % 6) * 70, y = 4 + Math.floor(i / 6) * 100;
    s += rect(x, y, 60, 88, 10, c.rg([[0, L(col, 0.35)], [0.7, col], [1, D(col, 0.15)]], 0.35, 0.3, 0.8));
    if (i % 2) s += ell(x + 22, y + 24, 12, 8, '#fff', op(0.45));
  });
  return { g: s, base: 230, sw: 260 };
};

/* ------------------------------- composition ------------------------------- */
// Approximate visual bounds per template: [half width, top y] (bottom = returned base).
const BOX = {
  smartphone: [125, -248], laptop: [300, -222], tablet: [215, -241], headphones: [235, -232], earbuds: [150, -200], speaker: [170, -205],
  smartwatch: [130, -262], charger: [215, -264], keyboard: [300, -120], mouse: [135, -210], camera: [240, -176], tshirt: [262, -238],
  hoodie: [268, -280], jacket: [268, -262], dress: [220, -252], jeans: [180, -252], sneaker: [276, -90], boot: [256, -292], heel: [256, -30],
  bag: [226, -220], watch: [162, -262], sunglasses: [255, -100], cap: [300, -190], chair: [236, -250], sofa: [330, -140], table: [280, -110],
  mug: [190, -236], pan: [340, -120], knife: [300, -150], vase: [152, -390], candle: [130, -200], frame: [205, -250], lamp: [180, -220],
  dumbbell: [300, -220], 'yoga-mat': [310, -86], kettlebell: [200, -270], tent: [330, -200], backpack: [190, -270], bottle: [110, -300],
  bicycle: [310, -150], helmet: [250, -200], serum: [90, -290], 'cream-jar': [186, -150], shampoo: [112, -284], perfume: [156, -254],
  lipstick: [260, -250], palette: [250, -250],
};
const BOX_BY_NAME = [
  ['charger', 'Power', [130, -230]], ['lamp', 'Pendant', [200, -404]], ['lamp', 'Arc', [300, -320]], ['lamp', 'Lantern', [130, -280]],
  ['lamp', 'Orb', [190, -230]], ['dumbbell', 'Adjustable', [300, -150]], ['mug', 'Pour', [250, -190]], ['mug', 'Set', [250, -236]],
  ['pan', 'Oven', [260, -100]], ['vase', 'Trio', [220, -330]], ['frame', 'Set', [250, -222]], ['chair', 'Dining', [150, -200]],
  ['bottle', 'Shaker', [122, -250]], ['bottle', 'Squeeze', [104, -256]], ['bag', 'Crossbody', [170, -200]],
];
const draw = (c, visual, palette, opts = {}) => {
  const fn = T[visual];
  if (!fn) throw new Error(`No drawing template for visual "${visual}"`);
  const r = fn(c, pal(palette), { seed: hash(opts.slug ?? visual), ...opts });
  const o = BOX_BY_NAME.find(([v, k]) => v === visual && opts.name?.includes(k));
  const [hw, top] = o ? o[2] : BOX[visual];
  return { ...r, hw, top };
};
// scale + floor so the drawn bounds fit a (w × h) box centred at (cx, cy)
const fit = (r, cx, cy, w, h, max = 1.6) => {
  const sc = Math.min(max, w / (2 * r.hw), h / (r.base - r.top));
  return { sc, floor: cy + ((r.base - r.top) / 2) * sc };
};
const shadow = (c, x, y, rx, k = 1) =>
  ell(x, y, rx, rx * 0.11, c.rg([[0, '#0f172a', 0.32 * k], [0.55, '#0f172a', 0.12 * k], [1, '#0f172a', 0]])) +
  ell(x, y, rx * 0.62, rx * 0.05, c.rg([[0, '#0f172a', 0.3 * k], [1, '#0f172a', 0]]));
// Place a drawn template so its floor contact sits at (x, floorY).
const place = (c, r, x, floorY, s, { rot = 0, sh = 1 } = {}) =>
  (sh ? shadow(c, x, floorY, r.sw * s * 1.05, sh) : '') + g(r.g, `translate(${r1(x)} ${r1(floorY - r.base * s)})${rot ? ` rotate(${rot} 0 ${r.base})` : ''} scale(${s})`);
const toneOf = (p) => (luma(p.m) > 0.82 ? p.a : luma(p.m) < 0.12 ? mix(p.m, p.a, 0.5) : p.m);
const dots = (c, col, o = 0.25, sz = 22) => `url(#${c.def(`<pattern id="$ID" width="${sz}" height="${sz}" patternUnits="userSpaceOnUse"><circle cx="${sz / 2}" cy="${sz / 2}" r="2" fill="${col}" fill-opacity="${o}"/></pattern>`)})`;
const lines = (c, col, o = 0.18, sz = 26) => `url(#${c.def(`<pattern id="$ID" width="${sz}" height="${sz}" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="3" height="${sz}" fill="${col}" fill-opacity="${o}"/></pattern>`)})`;
const TWO_UP = new Set(['serum', 'perfume', 'bottle', 'candle', 'shampoo', 'earbuds', 'kettlebell', 'charger', 'mouse', 'watch', 'smartwatch']);
const ALT_VIEW = new Set(['smartphone', 'tablet', 'cream-jar', 'lipstick']);

function heroView(prod) {
  const c = new Ctx('a');
  const p = pal(prod.palette), tone = toneOf(p);
  const tint = mix(L(tone, 0.88), luma(p.t) < 0.6 ? L(p.t, 0.85) : p.t, 0.35);
  let s = rect(0, 0, 800, 800, 0, c.rg([[0, L(tint, 0.6)], [0.6, tint], [1, D(tint, 0.08)]], 0.5, 0.4, 0.75));
  s += rect(0, 560, 800, 240, 0, c.lg([[0, D(tint, 0.06), 0], [1, D(tint, 0.1)]]));
  s += circ(400, 370, 300, c.rg([[0, '#fff', 0.75], [1, '#fff', 0]]));
  const r = draw(c, prod.visual, prod.palette, { name: prod.name, slug: prod.slug });
  const { sc, floor } = fit(r, 400, 395, 600, 560);
  s += place(c, r, 400, floor, sc);
  return c.svg(800, 800, s);
}

function altView(prod) {
  const c = new Ctx('b');
  const p = pal(prod.palette), tone = toneOf(p);
  const h = hash(prod.slug);
  const bgA = L(p.a === p.m ? tone : mix(p.a, tone, 0.35), 0.82), bgB = L(tone, 0.7);
  let s = rect(0, 0, 800, 800, 0, c.lg([bgA, bgB], 0, 0, 1, 1));
  s += circ(h % 2 ? 470 : 330, 380, 300, L(tone, 0.55), op(0.35)) + circ(400, 400, 350, 'none', ` stroke="#fff" stroke-width="2"` + op(0.6)) + circ(400, 400, 250, 'none', ` stroke="#fff" stroke-width="1.5" stroke-dasharray="4 10"` + op(0.7));
  s += rect(0, 620, 800, 180, 0, c.lg([[0, '#fff', 0], [1, '#fff', 0.35]]));
  const opts = { name: prod.name, slug: prod.slug };
  if (ALT_VIEW.has(prod.visual)) {
    const r = draw(c, prod.visual, prod.palette, { ...opts, alt: true });
    const { sc, floor } = fit(r, 400, 395, 580, 560);
    s += place(c, r, 400, floor, sc);
  } else if (TWO_UP.has(prod.visual)) {
    const r2 = draw(c, prod.visual, prod.palette, { ...opts, alt: true });
    const { sc } = fit(r2, 0, 0, 300, 440);
    s += place(c, r2, 275, 560, sc * 0.8, { rot: -8 }) + place(c, r2, 490, 660, sc);
  } else {
    const r = draw(c, prod.visual, prod.palette, { ...opts, alt: true });
    const { sc, floor } = fit(r, 400, 405, 660, 620, 1.9);
    s += place(c, r, h % 3 === 0 ? 420 : 400, floor, sc, { rot: h % 2 ? -7 : 5, sh: 0.8 });
  }
  return c.svg(800, 800, s);
}

function lifestyleView(prod, { visual = prod.visual, palette = prod.palette, name = prod.name, slug = prod.slug } = {}) {
  const c = new Ctx('c');
  const p = pal(palette), tone = toneOf(p);
  const h = hash(slug);
  const wall = mix(L(tone, 0.72), '#f5efe6', 0.45);
  let s = rect(0, 0, 800, 800, 0, c.lg([L(wall, 0.15), wall]));
  s += rect(0, 0, 800, 800, 0, h % 2 ? dots(c, D(tone, 0.2)) : lines(c, '#fff', 0.35));
  s += circ(h % 2 ? 630 : 170, 170, 70, L(p.a, 0.35), op(0.55));
  s += path('M190 800 L190 360 A210 210 0 0 1 610 360 L610 800Z', c.lg([L(wall, 0.45), L(wall, 0.2)]));
  s += rect(0, 640, 800, 160, 0, c.lg([D(wall, 0.06), D(wall, 0.14)]));
  const r = draw(c, visual, palette, { name, slug });
  const wide = r.hw > 255;
  if (!wide) {
    const pod = L(p.a === p.m ? tone : p.a, 0.7);
    s += shadow(c, 400, 708, 180, 0.8);
    s += path('M245 610 L245 700 A155 26 0 0 0 555 700 L555 610Z', c.cyl(pod, 0.6)) + ell(400, 610, 155, 26, L(pod, 0.35));
  }
  const sc = wide ? Math.min(1.2, 420 / (2 * r.hw), 380 / (r.base - r.top)) : Math.min(1.4, 330 / (2 * r.hw), 360 / (r.base - r.top));
  s += place(c, r, 400, wide ? 700 : 612, sc, { sh: wide ? 1 : 0.7 });
  // props: sphere + plant
  const px = h % 2 ? 120 : 680, lx = h % 2 ? 690 : 110;
  s += shadow(c, px, 712, 46, 0.7) + circ(px, 670, 42, c.sphere(L(p.a, 0.1)));
  s += path(`M${lx - 34} 640 L${lx + 34} 640 L${lx + 26} 712 L${lx - 26} 712Z`, c.cyl('#e7e5e4', 0.6));
  for (const [dx, dy, rot, rx] of [[-30, 560, -35, 46], [28, 540, 30, 52], [-6, 500, -5, 48], [34, 600, 55, 36], [-38, 610, -60, 34]]) {
    s += stroke(`M${lx} 640 L${lx + dx * 0.6} ${dy + 20}`, '#4d7c5a', 3) + ell(lx + dx, dy, rx * 0.42, rx, c.lg(['#86a873', '#3f6b4e'], 0, 0, 1, 1), ` transform="rotate(${rot} ${lx + dx} ${dy})"`);
  }
  return c.svg(800, 800, s);
}

function categoryImage(cat, parentChildren) {
  if (!parentChildren) return lifestyleView(null, { visual: cat.visual, palette: cat.palette, name: cat.name, slug: cat.slug });
  const c = new Ctx('k');
  const p = pal(cat.palette), tone = toneOf(p);
  let s = rect(0, 0, 800, 800, 0, c.lg([L(tone, 0.82), L(tone, 0.6)], 0, 0, 1, 1));
  s += circ(400, 360, 320, c.rg([[0, '#fff', 0.8], [1, '#fff', 0]])) + circ(400, 380, 280, 'none', ` stroke="#fff" stroke-width="2"` + op(0.7));
  s += rect(0, 600, 800, 200, 0, c.lg([[0, '#fff', 0], [1, '#fff', 0.4]]));
  const kids = parentChildren.slice(0, 3);
  const spots = [[200, 640, 0.42], [600, 640, 0.42], [400, 690, 0.62]];
  kids.forEach((k, i) => {
    const r = draw(c, k.visual, k.palette, { name: k.name, slug: k.slug });
    const [x, y, sc0] = spots[i];
    const sc = Math.min((i === 2 ? 1.4 : 1) * sc0 * 1.6, (i === 2 ? 340 : 240) / (2 * r.hw), (i === 2 ? 440 : 300) / (r.base - r.top));
    s += place(c, r, x, y, sc);
  });
  return c.svg(800, 800, s);
}

/* --------------------------------- logos --------------------------------- */
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const SERIF = new Set(['atelier-maren', 'maison-riviere', 'aurelle', 'halden-co', 'solenne', 'oakhaven']);
function brandLogo(b, i) {
  const ink2 = '#1f2937';
  const marks = [
    `<circle cx="36" cy="40" r="16" fill="none" stroke="${ink2}" stroke-width="6"/>`,
    `<rect x="20" y="24" width="32" height="32" rx="9" fill="${ink2}"/><rect x="30" y="34" width="12" height="12" rx="3" fill="#fff"/>`,
    `<path d="M36 22 L54 56 L18 56Z" fill="${ink2}"/>`,
    `<path d="M36 22 L52 31 L52 49 L36 58 L20 49 L20 31Z" fill="none" stroke="${ink2}" stroke-width="5" stroke-linejoin="round"/>`,
    `<path d="M36 20 L56 40 L36 60 L16 40Z" fill="${ink2}"/><circle cx="36" cy="40" r="5" fill="#fff"/>`,
    `<circle cx="29" cy="40" r="13" fill="${ink2}"/><circle cx="44" cy="40" r="13" fill="none" stroke="${ink2}" stroke-width="5"/>`,
    `<path d="M20 56 C20 34 34 22 54 22 C54 44 42 56 20 56Z" fill="${ink2}"/><path d="M22 54 L44 32" stroke="#fff" stroke-width="3"/>`,
    `<rect x="18" y="38" width="8" height="18" rx="3" fill="${ink2}"/><rect x="31" y="28" width="8" height="28" rx="3" fill="${ink2}"/><rect x="44" y="20" width="8" height="36" rx="3" fill="${ink2}"/>`,
    `<path d="M18 54 L30 26 L38 44 L44 34 L56 54Z" fill="${ink2}"/>`,
    `<circle cx="36" cy="40" r="18" fill="${ink2}"/><path d="M26 40 A10 10 0 0 1 46 40" fill="none" stroke="#fff" stroke-width="4"/>`,
  ];
  const serif = SERIF.has(b.slug);
  const upper = !serif && i % 3 === 1;
  const label = upper ? b.name.toUpperCase() : b.name;
  const weight = serif ? [400, 500, 600][i % 3] : [800, 600, 700, 500, 300][i % 5];
  const ls = serif ? 1.5 : upper ? 3 : [-0.5, 0.5, 1, -1, 2][i % 5];
  const avail = 156;
  const cw = (serif ? 0.6 : upper ? 0.72 : 0.58) + (weight >= 700 ? 0.05 : 0);
  const fs = Math.min(28, (avail - label.length * ls) / (label.length * cw));
  const family = serif ? "Georgia, 'Times New Roman', serif" : "Inter, 'Helvetica Neue', Arial, sans-serif";
  const body = marks[i % marks.length] + `<text x="68" y="${r1(40 + fs * 0.35)}" font-family="${family}" font-size="${r1(fs)}" font-weight="${weight}" letter-spacing="${ls}" fill="${ink2}"${serif && i % 2 ? ' font-style="italic"' : ''}>${esc(label)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80" width="240" height="80">${body}</svg>\n`;
}

/* -------------------------------- banners -------------------------------- */
function banner(w, h, theme, items, extra = '') {
  const c = new Ctx('h');
  const [d0, d1, d2, glowCol] = theme;
  let s = rect(0, 0, w, h, 0, c.lg([[0, d0], [0.5, d1], [1, d2]], 0, 0.2, 1, 0.8));
  s += rect(0, 0, w, h, 0, dots(c, '#fff', 0.08, 28));
  const gx = w * 0.7, gy = h * 0.5;
  s += circ(gx, gy, h * 0.62, c.rg([[0, glowCol, 0.65], [0.5, glowCol, 0.18], [1, glowCol, 0]]));
  s += circ(gx, gy, h * 0.42, 'none', ` stroke="#fff" stroke-width="2"` + op(0.18)) + circ(gx, gy, h * 0.56, 'none', ` stroke="#fff" stroke-width="1.5" stroke-dasharray="3 12"` + op(0.3));
  s += ell(gx, h * 0.84, w * 0.24, h * 0.06, c.rg([[0, '#fff', 0.22], [1, '#fff', 0]]));
  s += extra;
  for (const it of items) {
    const r = draw(c, it.v, it.p, { name: it.n ?? '', slug: it.v + it.x, alt: it.alt });
    s += place(c, r, it.x, it.y, it.s, { rot: it.rot ?? 0, sh: 0.9 });
  }
  s += rect(0, 0, w * 0.55, h, 0, c.lg([[0, '#000', 0.35], [1, '#000', 0]], 0, 0, 1, 0));
  for (let i = 0; i < 14; i++) {
    const rr = rng(hash(theme.join('') + i));
    s += circ(w * 0.5 + rr() * w * 0.5, rr() * h, 1.5 + rr() * 3, '#fff', op(r1(0.2 + rr() * 0.5)));
  }
  return c.svg(w, h, s);
}

const BANNERS = {
  'hero-1': () => banner(1600, 700, ['#0b0820', '#312e81', '#7c3aed', '#a78bfa'], [
    { v: 'headphones', p: ['#e5e7eb', '#8b5cf6', '#ede9fe'], x: 830, y: 610, s: 0.56, rot: -6 },
    { v: 'laptop', p: ['#a1a1aa', '#6366f1', '#e0e7ff'], x: 1110, y: 580, s: 0.95 },
    { v: 'smartwatch', p: ['#111827', '#34d399', '#d1fae5'], x: 1335, y: 625, s: 0.4 },
    { v: 'smartphone', p: ['#1e1b4b', '#a78bfa', '#ede9fe'], x: 1460, y: 610, s: 0.7, rot: 6 },
  ]),
  'hero-2': () => banner(1600, 700, ['#2a0613', '#9f1239', '#f59e0b', '#fda4af'], [
    { v: 'bag', p: ['#7c4a2d', '#fbbf24', '#fef3c7'], x: 850, y: 620, s: 0.6 },
    { v: 'dress', p: ['#fda4af', '#be123c', '#fff1f2'], x: 1110, y: 625, s: 1.0 },
    { v: 'heel', p: ['#fbbf24', '#92400e', '#fef3c7'], x: 1395, y: 625, s: 0.58 },
    { v: 'sunglasses', p: ['#d4a24c', '#7f1d1d', '#fff'], x: 1400, y: 400, s: 0.45, rot: -10 },
  ]),
  'hero-3': () => banner(1600, 700, ['#021a14', '#065f46', '#14b8a6', '#5eead4'], [
    { v: 'vase', p: ['#f5efe6', '#f97316', '#fff'], x: 840, y: 625, s: 0.55, n: 'Ripple' },
    { v: 'chair', p: ['#efe8dc', '#a47148', '#fff'], x: 1110, y: 625, s: 0.95 },
    { v: 'lamp', p: ['#fef3c7', '#0f766e', '#fffbeb'], x: 1405, y: 625, s: 0.75, n: 'Halo' },
  ]),
  'promo-1': () => banner(1200, 600, ['#020617', '#0f172a', '#334155', '#f59e0b'], [
    { v: 'earbuds', p: ['#f8fafc', '#f59e0b', '#fef3c7'], x: 600, y: 530, s: 0.5 },
    { v: 'sneaker', p: ['#f8fafc', '#f59e0b', '#fff7ed'], x: 870, y: 530, s: 0.7 },
    { v: 'smartwatch', p: ['#111827', '#f59e0b', '#fef3c7'], x: 1110, y: 530, s: 0.45 },
  ], ''),
  'promo-2': () => banner(1200, 600, ['#082f49', '#0369a1', '#22d3ee', '#a5f3fc'], [
    { v: 'yoga-mat', p: ['#0ea5e9', '#facc15', '#e0f2fe'], x: 640, y: 530, s: 0.55 },
    { v: 'dumbbell', p: ['#0f172a', '#22d3ee', '#e0f2fe'], x: 935, y: 530, s: 0.47 },
    { v: 'bottle', p: ['#06b6d4', '#0f172a', '#ecfeff'], x: 1110, y: 530, s: 0.58, n: 'Summit' },
  ]),
  'promo-wide': () => banner(1600, 400, ['#1e1b4b', '#6d28d9', '#db2777', '#f9a8d4'], [
    { v: 'headphones', p: ['#f8fafc', '#db2777', '#fce7f3'], x: 930, y: 355, s: 0.48 },
    { v: 'perfume', p: ['#f9a8d4', '#d4a24c', '#fff'], x: 1150, y: 355, s: 0.55 },
    { v: 'sneaker', p: ['#f8fafc', '#6d28d9', '#ede9fe'], x: 1385, y: 355, s: 0.56 },
  ]),
};

/* ------------------------------ illustrations ------------------------------ */
function aboutScene() {
  const c = new Ctx('s');
  let s = rect(0, 0, 1200, 800, 0, c.lg(['#eef2ff', '#e0e7ff', '#fce7f3'], 0, 0, 1, 1));
  s += rect(0, 0, 1200, 800, 0, dots(c, '#6366f1', 0.12, 30));
  s += rect(120, 90, 360, 300, 24, c.lg(['#c7d2fe', '#a5b4fc'])) + rect(140, 110, 155, 260, 12, c.lg(['#e0f2fe', '#bae6fd'])) + rect(305, 110, 155, 260, 12, c.lg(['#e0f2fe', '#bae6fd']));
  s += circ(390, 180, 36, '#fde68a', op(0.9)) + path('M140 330 C200 290 260 300 295 280 L295 370 L140 370Z', '#a7f3d0', op(0.8));
  // shelf with parcels
  s += rect(700, 150, 380, 14, 6, '#c4b5fd');
  for (const [x, w, h, col] of [[720, 90, 70, '#fcd34d'], [820, 70, 100, '#a78bfa'], [900, 110, 60, '#f9a8d4'], [1020, 50, 80, '#6ee7b7']]) s += rect(x, 150 - h, w, h, 8, c.vert(col, 0.2, 0.15)) + rect(x + w / 2 - 6, 150 - h, 12, h, 0, '#fff', op(0.45));
  s += rect(700, 300, 380, 14, 6, '#c4b5fd');
  s += place(c, draw(c, 'vase', ['#f5efe6', '#f472b6', '#fff']), 760, 300, 0.32, { sh: 0 }) + rect(960, 240, 90, 60, 10, c.vert('#fbcfe8', 0.2, 0.15)) + rect(985, 220, 40, 20, 6, '#f9a8d4');
  // desk
  s += rect(80, 560, 1040, 28, 12, c.vert('#c8a27a', 0.2, 0.2)) + rect(130, 588, 22, 190, 8, D('#c8a27a', 0.25)) + rect(1048, 588, 22, 190, 8, D('#c8a27a', 0.25));
  s += place(c, draw(c, 'laptop', ['#cbd5e1', '#6366f1', '#e0e7ff']), 560, 562, 0.6, { sh: 0.6 });
  s += place(c, draw(c, 'mug', ['#f472b6', '#fff', '#fce7f3']), 830, 562, 0.25, { sh: 0.6 }) + place(c, draw(c, 'lamp', ['#4f46e5', '#fbbf24', '#e0e7ff'], { name: 'Halo' }), 960, 562, 0.42, { sh: 0.6 });
  s += rect(200, 470, 110, 90, 12, c.vert('#f59e0b', 0.2, 0.2)) + stroke('M225 470 C225 430 285 430 285 470', '#b45309', 8);
  // people (abstract)
  const person = (x, y, body, skin, hair, sc = 1) => g(
    path('M-70 220 C-70 90 -40 40 0 40 C40 40 70 90 70 220Z', c.vert(body, 0.15, 0.2)) + rect(-14, 10, 28, 40, 10, skin) + circ(0, -20, 42, skin) + path('M-44 -24 C-48 -80 48 -80 44 -24 C30 -50 -20 -56 -44 -24Z', hair),
    `translate(${x} ${y}) scale(${sc})`,
  );
  s += person(380, 330, '#6366f1', '#f1c27d', '#1f2937') + person(760, 340, '#f59e0b', '#8d5524', '#111827', 0.96);
  s += circ(1100, 700, 120, '#a78bfa', op(0.15)) + circ(80, 720, 80, '#f472b6', op(0.15));
  return c.svg(1200, 800, s);
}

function newsletterScene() {
  const c = new Ctx('n');
  let s = rect(0, 0, 800, 600, 0, c.lg(['#4f46e5', '#7c3aed', '#c026d3'], 0, 0, 1, 1));
  s += rect(0, 0, 800, 600, 0, dots(c, '#fff', 0.12, 26));
  s += circ(640, 120, 160, '#fff', op(0.08)) + circ(140, 500, 200, '#fff', op(0.06));
  s += shadow(c, 400, 500, 260, 1.2);
  s += path('M160 220 L640 220 L640 470 Q640 490 620 490 L180 490 Q160 490 160 470Z', c.vert('#eef2ff', 0.3, 0.1));
  s += rect(210, 110, 380, 300, 16, '#fff') + rect(250, 150, 140, 14, 7, '#6366f1') + rect(250, 184, 300, 10, 5, '#c7d2fe') + rect(250, 206, 260, 10, 5, '#c7d2fe') + rect(250, 228, 280, 10, 5, '#e0e7ff');
  s += circ(520, 300, 40, '#fde68a') + path('M500 300 L515 315 L545 285', 'none', ' stroke="#b45309" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"');
  s += path('M160 240 L400 380 L640 240 L640 470 Q640 490 620 490 L180 490 Q160 490 160 470Z', c.lg(['#e0e7ff', '#c7d2fe']));
  s += path('M160 490 L360 350 M640 490 L440 350', 'none', ' stroke="#a5b4fc" stroke-width="3"');
  s += path('M600 80 L720 40 L680 150 L655 110Z', '#fff', op(0.9)) + path('M655 110 L720 40 L640 98Z', '#e0e7ff') + stroke('M590 120 C540 150 520 130 470 160', '#fff', 3, ' stroke-dasharray="6 8"' + op(0.7));
  for (const [x, y] of [[110, 120], [700, 330], [90, 300], [730, 520]]) s += path(`M${x} ${y - 14} L${x + 4} ${y - 4} L${x + 14} ${y} L${x + 4} ${y + 4} L${x} ${y + 14} L${x - 4} ${y + 4} L${x - 14} ${y} L${x - 4} ${y - 4}Z`, '#fde68a', op(0.9));
  return c.svg(800, 600, s);
}

function authScene() {
  const c = new Ctx('u');
  let s = rect(0, 0, 900, 1200, 0, c.lg(['#312e81', '#4f46e5', '#a855f7', '#ec4899'], 0, 0, 0.6, 1));
  s += rect(0, 0, 900, 1200, 0, dots(c, '#fff', 0.1, 32));
  s += circ(720, 200, 260, '#fff', op(0.07)) + circ(140, 980, 320, '#fff', op(0.06)) + circ(450, 640, 380, c.rg([[0, '#fff', 0.25], [1, '#fff', 0]]));
  const card = (x, y, w, h, rot, v, p, n) => {
    const r = draw(c, v, p, { name: n ?? '' });
    const sc = Math.min((w * 0.36) / r.sw, (h * 0.75) / (r.base + 260));
    return g(rect(-w / 2, -h / 2, w, h, 32, '#fff', op(0.16)) + rect(-w / 2, -h / 2, w, h, 32, 'none', ' stroke="#fff" stroke-width="2"' + op(0.35)) + place(c, r, 0, h / 2 - 40, sc, { sh: 0.6 }), `translate(${x} ${y}) rotate(${rot})`);
  };
  s += card(250, 260, 300, 340, -8, 'smartphone', ['#1e1b4b', '#f472b6', '#fce7f3']);
  s += card(660, 470, 300, 300, 7, 'perfume', ['#f9a8d4', '#d4a24c', '#fff']);
  s += card(260, 700, 320, 280, 5, 'sneaker', ['#f8fafc', '#4f46e5', '#e0e7ff']);
  // shopping bags
  const bagShape = (x, y, w, h, col, k) => g(
    stroke(`M${-w * 0.25} ${-h / 2} C${-w * 0.25} ${-h / 2 - 90} ${w * 0.25} ${-h / 2 - 90} ${w * 0.25} ${-h / 2}`, D(col, 0.3), 12) +
      path(`M${-w / 2} ${-h / 2} L${w / 2} ${-h / 2} L${w / 2 + 16} ${h / 2} L${-w / 2 - 16} ${h / 2}Z`, c.lg([L(col, 0.15), D(col, 0.15)], 0, 0, 1, 1)) +
      path(`M${w / 2} ${-h / 2} L${w / 2 + 16} ${h / 2} L${w / 2 - 20} ${h / 2}Z`, '#000', op(0.12)) + circ(0, -h / 2 + 50, 22 * k, '#fff', op(0.85)),
    `translate(${x} ${y})`,
  );
  s += shadow(c, 600, 1080, 260, 1.4);
  s += bagShape(480, 960, 220, 240, '#fbbf24', 1) + bagShape(700, 990, 180, 180, '#f472b6', 0.8) + bagShape(590, 1010, 160, 150, '#ffffff', 0.7);
  for (let i = 0; i < 18; i++) { const rr = rng(i * 7 + 3); s += circ(rr() * 900, rr() * 1200, 2 + rr() * 4, '#fff', op(r1(0.2 + rr() * 0.5))); }
  return c.svg(900, 1200, s);
}

const IL = { line: '#94a3b8', acc: '#6366f1', soft: '#eef2ff', faint: '#f1f5f9' };
const ls = (d, col = IL.line, w = 4, ex = '') => stroke(d, col, w, ex);
const sparkle = (x, y, r, col = IL.acc) => ls(`M${x - r} ${y} L${x + r} ${y} M${x} ${y - r} L${x} ${y + r}`, col, 3);
const illus = {
  'empty-cart': () => {
    let s = ell(200, 262, 140, 14, IL.faint);
    s += path('M118 110 L300 110 L282 190 Q279 202 266 202 L146 202Z', IL.soft) + ls('M70 80 L104 80 L144 202 Q148 214 160 214 L276 214') + ls('M110 110 L300 110 L282 190 Q279 202 266 202 L146 202');
    s += ls('M160 134 L170 180 M200 134 L204 180 M240 134 L236 180', IL.acc, 3, op(0.6));
    s += circ(168, 240, 14, '#fff', ` stroke="${IL.line}" stroke-width="4"`) + circ(262, 240, 14, '#fff', ` stroke="${IL.line}" stroke-width="4"`);
    s += ls('M320 60 Q336 40 352 60', IL.acc, 3, ' stroke-dasharray="4 7"') + sparkle(90, 40, 8) + sparkle(330, 150, 6, IL.line) + circ(60, 150, 5, 'none', ` stroke="${IL.acc}" stroke-width="3"`);
    return s;
  },
  'empty-wishlist': () => {
    let s = ell(200, 262, 120, 12, IL.faint);
    const heart = 'M200 236 C120 182 92 148 92 112 C92 82 116 60 144 60 C168 60 186 74 200 94 C214 74 232 60 256 60 C284 60 308 82 308 112 C308 148 280 182 200 236Z';
    s += path(heart, IL.soft) + ls(heart) + ls('M128 104 C130 90 140 82 152 80', IL.acc, 4);
    s += path('M330 70 C314 60 308 54 308 46 C308 40 313 36 318 36 C323 36 327 39 330 43 C333 39 337 36 342 36 C347 36 352 40 352 46 C352 54 346 60 330 70Z', 'none', ` stroke="${IL.acc}" stroke-width="3"`);
    s += path('M70 200 C60 194 56 190 56 185 C56 181 59 178 63 178 C66 178 68 180 70 182 C72 180 74 178 77 178 C81 178 84 181 84 185 C84 190 80 194 70 200Z', 'none', ` stroke="${IL.line}" stroke-width="3"`);
    s += sparkle(80, 60, 8) + sparkle(340, 190, 7, IL.line) + '';
    return s;
  },
  'not-found': () => {
    let s = ell(200, 266, 150, 12, IL.faint);
    s += path('M70 90 L150 66 L250 92 L330 68 L330 230 L250 254 L150 228 L70 252Z', IL.soft) + ls('M70 90 L150 66 L250 92 L330 68 L330 230 L250 254 L150 228 L70 252Z') + ls('M150 66 L150 228 M250 92 L250 254', IL.line, 3, op(0.7));
    s += ls('M96 210 C130 190 120 140 170 150 C220 160 200 110 250 120', IL.acc, 4, ' stroke-dasharray="2 10"');
    s += ls('M270 112 L294 136 M294 112 L270 136', '#f43f5e', 5);
    s += path('M110 230 C110 206 92 200 92 184 C92 174 100 166 110 166 C120 166 128 174 128 184 C128 200 110 206 110 230Z', IL.acc) + circ(110, 184, 6, '#fff');
    s += ls('M40 50 Q60 36 80 50 Q100 36 120 50', IL.line, 3, op(0.6)) + sparkle(360, 40, 7);
    return s;
  },
  'no-results': () => {
    let s = ell(200, 264, 140, 12, IL.faint);
    s += rect(96, 64, 150, 186, 14, '#fff', ` stroke="${IL.line}" stroke-width="4"`) + rect(120, 92, 70, 10, 5, IL.soft) + rect(120, 116, 100, 8, 4, IL.faint) + rect(120, 136, 90, 8, 4, IL.faint) + rect(120, 156, 60, 8, 4, IL.faint);
    s += circ(250, 160, 54, IL.soft, op(0.9)) + circ(250, 160, 54, 'none', ` stroke="${IL.acc}" stroke-width="6"`) + ls('M290 200 L332 242', IL.acc, 12);
    s += ls('M232 150 L240 150 M260 150 L268 150', IL.line, 5) + ls('M234 178 Q250 168 266 178', IL.line, 4);
    s += sparkle(330, 80, 8) + sparkle(70, 110, 6, IL.line) + circ(345, 130, 4, IL.line);
    return s;
  },
};
const illusSvg = (k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300" fill="none">${illus[k]()}</svg>\n`;

const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#4f46e5"/><path d="M23 24 V20 a9 9 0 0 1 18 0 V24" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M15 24 H49 L46.5 50 a4 4 0 0 1 -4 3.6 H21.5 a4 4 0 0 1 -4 -3.6Z" fill="#fff"/><path d="M25 34 a7 7 0 0 0 14 0" fill="none" stroke="#4f46e5" stroke-width="3.5" stroke-linecap="round"/></svg>\n`;

/* ----------------------------------- main ----------------------------------- */
function checkXml(name, svg) {
  const stack = [];
  const re = /<(\/?)([a-zA-Z][\w:-]*)[^>]*?(\/?)>/g;
  let m;
  while ((m = re.exec(svg))) {
    const [, close, tag, self] = m;
    if (self) continue;
    if (close) { if (stack.pop() !== tag) throw new Error(`Unbalanced <${tag}> in ${name}`); } else stack.push(tag);
  }
  if (stack.length) throw new Error(`Unclosed tags in ${name}: ${stack.join(',')}`);
  if (/NaN|undefined/.test(svg)) throw new Error(`Bad value in ${name}`);
}

function main() {
  const read = (f) => JSON.parse(fs.readFileSync(npath.join(DATA, f), 'utf8'));
  const categories = read('categories.json'), brands = read('brands.json'), products = read('products.json');
  const files = [];
  const add = (rel, svg) => files.push([rel, svg]);
  for (const p of products) {
    add(`images/products/${p.slug}-1.svg`, heroView(p));
    add(`images/products/${p.slug}-2.svg`, altView(p));
    add(`images/products/${p.slug}-3.svg`, lifestyleView(p));
  }
  for (const top of categories) {
    add(`images/categories/${top.slug}.svg`, categoryImage(top, top.children));
    for (const ch of top.children ?? []) add(`images/categories/${ch.slug}.svg`, categoryImage(ch));
  }
  brands.forEach((b, i) => add(`images/brands/${b.slug}.svg`, brandLogo(b, i)));
  for (const [k, fn] of Object.entries(BANNERS)) add(`images/banners/${k}.svg`, fn());
  add('images/banners/about.svg', aboutScene());
  add('images/banners/newsletter.svg', newsletterScene());
  add('images/banners/auth.svg', authScene());
  for (const k of Object.keys(illus)) add(`images/banners/${k}.svg`, illusSvg(k));
  add('favicon.svg', FAVICON);

  let max = ['', 0];
  for (const [rel, svg] of files) {
    checkXml(rel, svg);
    if (svg.length > max[1]) max = [rel, svg.length];
  }
  for (const dir of ['products', 'categories', 'brands', 'banners']) fs.mkdirSync(npath.join(IMG, dir), { recursive: true });
  for (const [rel, svg] of files) fs.writeFileSync(npath.join(PUB, rel), svg);
  const total = files.reduce((a, [, s]) => a + s.length, 0);
  console.log(`Wrote ${files.length} SVGs (${(total / 1024).toFixed(0)} KB total, largest ${max[0]} ${(max[1] / 1024).toFixed(1)} KB)`);
}

main();

// Shared drawing kit for the profile cards: colours, the embedded font, squares, animation and icons.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// Colour schemes: GitHub's contribution greens. lv = the five contribution levels, name = the shades of the header name.
export const PALETTES = {
  emerald: {
    dark: { name: 'dark', bg: '#0D1117', border: '#30363D', text: '#E6EDF3', sub: '#8B949E', lv: ['#161B22', '#0E4429', '#006D32', '#26A641', '#39D353'], ink: '#3FB950', shades: ['#1F8F3A', '#26A641', '#39D353', '#7EE787'], badge: '2EA043' },
    light: { name: 'light', bg: '#FFFFFF', border: '#D0D7DE', text: '#1F2328', sub: '#59636E', lv: ['#EBEDF0', '#9BE9A8', '#40C463', '#30A14E', '#216E39'], ink: '#1A7F37', shades: ['#2DA44E', '#1A7F37', '#216E39', '#0F5323'], badge: '2EA043' },
  },
};
export const THEMES = { light: {}, dark: {} };
export function usePalette(name) {
  if (!PALETTES[name]) throw new Error(`Unknown palette "${name}". Use one of: ${Object.keys(PALETTES).join(', ')}`);
  for (const t of ['light', 'dark']) { for (const k of Object.keys(THEMES[t])) delete THEMES[t][k]; Object.assign(THEMES[t], PALETTES[name][t]); }
}
usePalette('emerald');

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const fmt = n => typeof n === 'number' ? n.toLocaleString('en-US') : String(n);
export const textWidth = (s, size) => [...String(s)].length * size * 0.6;

// Deterministic randomness, so the same input always draws the same card (and Git sees no change).
export function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
}
const fontCache = new Map();
async function fontFace(weight, chars) {
  const key = weight + chars;
  if (!fontCache.has(key)) {
    const woff2 = fs.readFileSync(path.join(HERE, `node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`));
    const sub = await subsetFont(woff2, chars, { targetFormat: 'woff2' });
    fontCache.set(key, `@font-face{font-family:J;font-weight:${weight};src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2')}`);
  }
  return fontCache.get(key);
}

// One card. Draw with the helpers, then call svg() for the file. The background stays clear, so it suits every GitHub theme.
export class Card {
  constructor(theme, w, h, { title, desc } = {}) {
    Object.assign(this, { T: THEMES[theme], w, h, title, desc });
    this.parts = []; this.defs = []; this.chars = { 400: new Set(), 700: new Set() }; this.delays = new Map();
  }
  add(...s) { this.parts.push(...s); return this; }

  // Class that pops a shape in once, after a delay in seconds.
  once(delay) {
    const key = delay.toFixed(2);
    if (!this.delays.has(key)) this.delays.set(key, `a${this.delays.size.toString(36)}`);
    return this.delays.get(key);
  }
  tile(x, y, w, h) { return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${this.T.lv[0]}"/>`; }

  text(x, y, s, { size = 20, weight = 400, fill = this.T.text, anchor = 'start', cls = '', opacity, spacing } = {}) {
    for (const c of String(s)) this.chars[weight].add(c);
    const extra = [anchor !== 'start' && `text-anchor="${anchor}"`, weight !== 400 && `font-weight="${weight}"`, cls && `class="${cls}"`,
      opacity != null && `opacity="${opacity}"`, spacing && `letter-spacing="${spacing}"`].filter(Boolean).join(' ');
    return `<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" font-size="${size}" fill="${fill}"${extra ? ' ' + extra : ''}>${esc(s)}</text>`;
  }
  // Many squares of one colour as one path (much lighter than separate rects).
  squares(cells, s, fill, { cls = '', r = s * 0.2 } = {}) {
    if (!cells.length) return '';
    // Each square is a smaller square stroked with round joins: the same rounded square in far fewer bytes.
    const k = +r.toFixed(2), e = +(s - 2 * r).toFixed(2), n = v => +v.toFixed(1);
    const d = cells.map(([x, y]) => `M${n(x + k)} ${n(y + k)}h${e}v${e}h-${e}z`).join('');
    const stroke = k ? ` stroke="${fill}" stroke-width="${+(2 * k).toFixed(2)}" stroke-linejoin="round"` : '';
    return `<path d="${d}" fill="${fill}"${stroke}${cls ? ` class="${cls}"` : ''}/>`;
  }
  async svg() {
    const { T, w, h } = this;
    const faces = await Promise.all([400, 700].filter(k => this.chars[k].size).map(k => fontFace(k, [...this.chars[k]].join(''))));
    const css = [
      ...faces,
      `text{font-family:J,ui-monospace,Consolas,monospace}`,
      ...(this.delays.size ? ['@keyframes once{0%{opacity:0;transform:scale(.3)}100%{opacity:1;transform:none}}'] : []),
      ...[...this.delays].map(([d, cls]) => `.${cls}{animation:once .4s ease-out ${d}s backwards;transform-box:fill-box;transform-origin:center}`),
      `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`,
    ].join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t">` +
      `<title id="t">${esc(this.title)}</title>${this.desc ? `<desc>${esc(this.desc)}</desc>` : ''}` +
      `<style>${css}</style>${this.defs.length ? `<defs>${this.defs.join('')}</defs>` : ''}${this.parts.join('')}</svg>`;
  }
}

// 5x7 pixel font for names and headings.
const GLYPHS = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'], D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'], H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'], J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'], N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'], V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'], X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'], Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], 3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], 9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'], '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ',': ['00000', '00000', '00000', '00000', '00110', '00100', '01000'], "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'], '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'], '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};
// Cells [col,row] lit by a string, glyphs 5 wide with 1 column between.
export function pixelText(s) {
  const cells = []; let col = 0;
  for (const ch of s.toUpperCase()) {
    const g = GLYPHS[ch] ?? GLYPHS['?'];
    g.forEach((row, r) => [...row].forEach((v, c) => v === '1' && cells.push([col + c, r])));
    col += 6;
  }
  return { cells, cols: Math.max(0, col - 1) };
}

// Logos. simple-icons where it has one, otherwise a plain drawn icon in the same 24 x 24 box.
const SI = { Tailwind: 'tailwindcss', HTML: 'html5', 'Node.js': 'nodedotjs', Gemini: 'googlegemini', 'Framer Motion': 'framer' };
const LINE = {
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c3 3.2 3 15.8 0 19M12 2.5c-3 3.2-3 15.8 0 19"/>',
  star: '<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/>',
  mail: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M3.5 7l8.5 6.5L20.5 7"/>',
};
const LETTERS = { linkedin: 'in' };

// Brand colours for logos that simple-icons has no colour for (or a colour we replace).
const BRAND = { linkedin: '#0A66C2', globe: null, mail: null, star: '#39D353' };
const siFor = name => { const slug = SI[name] ?? name.toLowerCase(); return icons['si' + slug[0].toUpperCase() + slug.slice(1)]; };
const lum = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
// The logo's brand colour, nudged toward the text colour only when it would be too faint on the card (black logos on a black card).
export function brandColor(name, T) {
  const hex = name in BRAND ? BRAND[name] : siFor(name) ? '#' + siFor(name).hex : null;
  return hex ? readable(hex, T) : T.text;
}
// A logo colour made readable on the card: black or gray logos take the text colour, others are mixed toward it.
export function readable(hex, T) {
  let c = hex.toUpperCase();
  const ch = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  if (contrast(c, T.bg) < 3.2 && Math.max(...ch) - Math.min(...ch) < 40) return T.text; // black or gray logos: plain text colour
  for (let t = 0.1; contrast(c, T.bg) < 3.2 && t <= 1; t += 0.1) c = mix(hex, T.text, t);
  return c;
}

export function iconSvg(name, x, y, size, fill) {
  const k = size / 24, at = `transform="translate(${+x.toFixed(1)} ${+y.toFixed(1)}) scale(${+k.toFixed(4)})"`;
  const si = siFor(name);
  if (si) return `<path ${at} fill="${fill}" d="${si.path}"/>`;
  const line = LINE[name] ?? LINE[name.toLowerCase()];
  if (line) return `<g ${at} fill="none" stroke="${fill}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${line}</g>`;
  if (LETTERS[name]) {
    // Letter logos are drawn as paths-free text inside a rounded square; the card adds the glyphs to its font subset.
    return { letters: LETTERS[name], x, y, size, fill };
  }
  return `<g ${at} fill="none" stroke="${fill}" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="4"/></g>`;
}
// Draws an icon on a card, including letter logos.
export function drawIcon(card, name, x, y, size, fill = card.T.text) {
  const r = iconSvg(name, x, y, size, fill);
  if (typeof r === 'string') return r;
  const fs = r.letters.length > 2 ? size * 0.36 : size * 0.48;
  return `<rect x="${x + size * 0.04}" y="${y + size * 0.04}" width="${size * 0.92}" height="${size * 0.92}" rx="${size * 0.2}" fill="none" stroke="${fill}" stroke-width="${size / 14}"/>` +
    card.text(x + size / 2, y + size / 2 + fs * 0.36, r.letters, { size: fs, weight: 700, anchor: 'middle', fill });
}

// Longest run of days with at least one contribution.
export function longest(days) {
  let best = { days: 0 }, run = [];
  for (const d of days) {
    run = d.count ? [...run, d.date] : [];
    if (run.length > best.days) best = { days: run.length, from: run[0], to: run.at(-1) };
  }
  return best;
}

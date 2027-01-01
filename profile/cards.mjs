// The profile cards. Each has a wide version and a narrow one for phones, drawn at the size they are shown,
// so text sizes here are real pixels. Together the wide ones are about 330 px tall: the profile fits one screen.
import { Card, pixelText, rng, drawIcon, textWidth, brandColor, fmt } from './lib.mjs';

const WIDE = 846, PHONE = 360;

// The name in a pixel font on a contribution graph, in several greens, with the tagline beside it (below it on phones).
export function header(theme, { config }, phone) {
  const h = config.header, text = pixelText(h.line), COLS = text.cols + 2, ROWS = 9;
  const W = phone ? PHONE : WIDE, GW = phone ? PHONE : 566, GP = GW / COLS, GS = GP * 0.8, H = phone ? 108 : 86;
  const c = new Card(theme, W, H, { title: `${h.line}: ${h.role.join(' ').replace(/\.$/, '')}`, desc: `Now ${h.now}.` }), T = c.T;
  const rand = rng('header' + h.line), lit = new Set(text.cells.map(([x, y]) => `${x + 1},${y + 1}`)), base = [];
  const name = Array.from({ length: COLS }, () => T.shades.map(() => []));
  for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
    const at = [x * GP, y * GP];
    if (lit.has(`${x},${y}`)) name[x][Math.floor(rand() * T.shades.length)].push(at); else base.push(at);
  }
  c.add(c.squares(base, GS, T.lv[0]));
  name.forEach((shades, x) => shades.forEach((cells, l) => c.add(c.squares(cells, GS, T.shades[l], { cls: c.once(x * 0.012) }))));
  if (phone) {
    c.add(c.text(0, 76, h.role.join(' '), { size: 14, weight: 700 }), c.text(0, 97, h.now, { size: 13, fill: T.ink }));
  } else {
    h.role.forEach((line, i) => c.add(c.text(594, 22 + i * 20, line, { size: 15, weight: 700 })));
    c.add(c.text(594, 68, h.now, { size: 13, fill: T.ink }));
  }
  return c;
}

// One Connect button: logo and name, or only the logo on phones.
// The gaps between buttons are inside the images, so five of them fill the row exactly and never wrap.
export function connect(theme, item, i, count, phone) {
  const full = phone ? PHONE : WIDE, gap = phone ? 6 : 8, CW = full / count, W = (full - gap * (count - 1)) / count, X = (i * gap) / count, H = phone ? 42 : 34, c = new Card(theme, CW, H, { title: item.name }), T = c.T;
  const size = phone ? 20 : 16, w = phone ? size : size + 8 + textWidth(item.name, 13), x = X + (W - w) / 2, B = H - 4;
  c.add(c.tile(X, 0, W, B), drawIcon(c, item.icon, x, (B - size) / 2, size, brandColor(item.icon, T)));
  if (!phone) c.add(c.text(x + size + 8, B / 2 + 4.6, item.name, { size: 13, weight: 700 }));
  return c;
}

// The numbers that matter, the year as a contribution graph, and the top languages.
export function stats(theme, { gh }, phone) {
  const total = gh.years.reduce((n, y) => n + y.total, 0), year = gh.calendar.reduce((n, d) => n + d.count, 0);
  const items = [[total, 'contributions'], [gh.currentStreak, 'day streak'], [gh.longestStreak, 'best streak'], [gh.commits, 'commits'], [gh.prs, 'pull requests'], [gh.stars, gh.stars === 1 ? 'star' : 'stars']];
  const bytes = Object.values(gh.languages).reduce((a, b) => a + b, 0) || 1;
  const langs = Object.entries(gh.languages).sort((a, b) => b[1] - a[1]).slice(0, phone ? 3 : 4).map(([k, v]) => [k, Math.round((v / bytes) * 100)]).filter(([, p]) => p > 0);
  const W = phone ? PHONE : WIDE, c = new Card(theme, W, phone ? 236 : 130, {
    title: 'GitHub stats', desc: items.map(([n, k]) => `${fmt(n)} ${k}`).join(', ') + `. ${fmt(year)} contributions in the last year. Top languages: ${langs.map(([k, p]) => `${k} ${p}%`).join(', ')}.`,
  }), T = c.T;
  const per = phone ? 3 : 6, col = W / per;
  items.forEach(([n, label], i) => {
    const x = (i % per) * col, y = Math.floor(i / per) * 54;
    c.add(c.text(x, y + 28, fmt(n), { size: 24, weight: 700, fill: i < 3 ? T.ink : T.text }), c.text(x, y + 46, label, { size: 12, fill: T.sub }));
  });

  // The year, one square a day.
  const GY = phone ? 120 : 64, first = new Date(gh.calendar[0].date + 'T00:00:00Z').getUTCDay(), weeks = Math.ceil((gh.calendar.length + first) / 7);
  const P = (phone ? PHONE : 440) / weeks, levels = T.lv.map(() => []);
  gh.calendar.forEach((d, i) => levels[d.level].push([Math.floor((i + first) / 7) * P, GY + ((i + first) % 7) * P]));
  levels.forEach((cells, l) => c.add(c.squares(cells, P * 0.8, T.lv[l])));

  // Languages as one bar.
  const LX = phone ? 0 : 484, LW = W - LX, LY = phone ? 184 : 70, shown = langs.reduce((n, [, p]) => n + p, 0);
  c.defs.push(`<clipPath id="bar"><rect x="${LX}" y="${LY}" width="${LW}" height="9" rx="4.5"/></clipPath>`);
  const colors = theme === 'dark' ? [...T.shades].reverse() : T.shades;
  let x = LX;
  const bar = langs.map(([, p], i) => { const w = (p / shown) * LW, r = `<rect x="${x.toFixed(1)}" y="${LY}" width="${(w - 2).toFixed(1)}" height="9" fill="${colors[i]}"/>`; x += w; return r; });
  c.add(`<g clip-path="url(#bar)">${bar.join('')}</g>`);
  const cols = phone ? 3 : 2, step = LW / cols;
  langs.forEach(([k, p], i) => {
    const px = LX + (i % cols) * step, y = LY + 29 + Math.floor(i / cols) * 19;
    c.add(`<circle cx="${px + 4}" cy="${y - 4}" r="4" fill="${colors[i]}"/>`, c.text(px + 14, y, `${k} ${p}%`, { size: phone ? 11 : 12, fill: T.sub }));
  });
  return c;
}

// The open-source project worked on, as one clickable strip.
export function featured(theme, { config, gh }, phone) {
  const f = config.featured, { stars, prs } = gh.featured, [owner, repo] = f.repo.split('/');
  const W = phone ? PHONE : WIDE, H = phone ? 72 : 44, B = H - 6, mine = `${fmt(prs)} merged PRs`, starText = fmt(stars);
  const c = new Card(theme, W, H, { title: `Contributor to ${f.repo}`, desc: `${f.text}. ${mine} by ${config.name}. ${starText} stars.` }), T = c.T;
  c.add(c.tile(0, 0, W, B), `<rect x="0" y="0" width="4" height="${B}" rx="2" fill="${T.ink}"/>`);
  const y = phone ? 26 : 24, sw = textWidth(starText, 13), sx = W - 14 - sw;
  c.add(c.text(18, y, `${owner}/`, { size: 14, fill: T.sub }), c.text(18 + textWidth(owner + '/', 14), y, repo, { size: 14, weight: 700 }));
  c.add(drawIcon(c, 'star', sx - 19, y - 12, 14, T.ink), c.text(sx, y, starText, { size: 13 }));
  if (phone) c.add(c.text(18, 50, `${f.text} · ${mine}`, { size: 11.5, fill: T.sub }));
  else c.add(c.text(18 + textWidth(f.repo, 14) + 20, y, f.text, { size: 13, fill: T.sub }), c.text(sx - 38, y, mine, { size: 13, weight: 700, fill: T.ink, anchor: 'end' }));
  return c;
}

// Main tools: logo with its name below.
export function stack(theme, { config }, phone) {
  const tools = config.stack, per = phone ? 6 : tools.length, W = phone ? PHONE : WIDE, RH = 46, col = W / per;
  const c = new Card(theme, W, Math.ceil(tools.length / per) * RH, { title: 'Tech stack', desc: tools.join(', ') }), T = c.T;
  tools.forEach((t, i) => {
    const x = (i % per) * col + col / 2, y = Math.floor(i / per) * RH;
    c.add(drawIcon(c, t, x - 10, y + 5, 20, brandColor(t, T)), c.text(x, y + 40, t, { size: phone ? 9 : 11, fill: T.sub, anchor: 'middle' }));
  });
  return c;
}

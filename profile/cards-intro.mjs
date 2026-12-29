// Header, section headings, About, Connect and footer.
import { Card, SIZE, pixelText, rng, drawIcon, textWidth, brandColor } from './lib.mjs';

// Header: the name in a pixel font on a contribution graph, in several greens.
export function header(theme, { config }) {
  const h = config.header, c = new Card(theme, SIZE.full, 324, { title: `${h.line}: ${h.role.replace(/\.$/, '')}`, desc: 'Name drawn in green contribution squares.' });
  const T = c.T, ROWS = 13, text = pixelText(h.line), COLS = text.cols + 2, GP = (SIZE.full - 56) / COLS, GS = GP * 0.8, GX = 28, GY = 28;
  const rand = rng('header' + h.line), lit = new Set(text.cells.map(([x, y]) => `${x + 1},${y + 3}`));
  const base = [], noise = Array.from({ length: COLS }, () => [[], []]), name = Array.from({ length: COLS }, () => T.shades.map(() => []));
  for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
    const at = [GX + x * GP, GY + y * GP];
    base.push(at);
    if (lit.has(`${x},${y}`)) name[x][Math.floor(rand() * T.shades.length)].push(at);
    else if (rand() < 0.42) noise[x][Math.floor(rand() * 2)].push(at);
  }
  c.add(c.squares(base, GS, T.lv[0]));
  noise.forEach((levels, x) => levels.forEach((cells, l) => c.add(c.squares(cells, GS, T.lv[l + 1], { cls: c.anim('hide', 0.5 + x * 0.035, { timing: 'linear' }) }))));
  name.forEach((shades, x) => shades.forEach((cells, l) => c.add(c.squares(cells, GS, T.shades[l], { cls: c.anim('pop', 0.5 + x * 0.035) }))));

  // A soft light that sweeps across the name.
  const clip = [...lit].map(k => k.split(',').map(Number)).map(([x, y]) => [GX + x * GP, GY + y * GP]);
  c.defs.push(`<clipPath id="nm">${c.squares(clip, GS, '#fff')}</clipPath>`,
    `<linearGradient id="gl" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`);
  c.add(`<g clip-path="url(#nm)"><rect x="0" y="${GY}" width="180" height="${ROWS * GP}" fill="url(#gl)" class="${c.anim('sweep', 0, { origin: 'left', timing: 'ease-in-out' })}"/></g>`);

  c.add(c.text(GX, 286, h.role, { size: 26, weight: 700 }), c.text(SIZE.full - GX, 286, h.detail, { size: 20, fill: T.ink, anchor: 'end' }));
  return c;
}

// Section heading: pixel-font title and a trail of contribution squares.
export function heading(theme, title) {
  const c = new Card(theme, SIZE.full, 72, { title, frame: false });
  const T = c.T, P = 7, S = 6, { cells, cols } = pixelText(title), rand = rng(title);
  c.add(c.squares(cells.map(([x, y]) => [4 + x * P, 12 + y * P]), S, T.text, { r: 1 }));
  const start = 4 + cols * P + 24, n = Math.floor((SIZE.full - 4 - start) / P);
  for (let x = 0; x < n; x++) {
    const fade = 1 - x / n, levels = [[], [], [], []];
    for (let y = 0; y < 7; y++) {
      const v = rand() * fade * 1.6;
      levels[v > 1 ? 3 : v > 0.7 ? 2 : v > 0.35 ? 1 : 0].push([start + x * P, 12 + y * P]);
    }
    levels.forEach((cellsAt, l) => c.add(c.squares(cellsAt, S, T.lv[l + (l ? 1 : 0)], { r: 1, cls: l ? c.anim('show', Math.floor(x / 4) * 0.1) : '' })));
  }
  return c;
}

// About: a few lines in a terminal.
export function about(theme, { config }) {
  const a = config.about, c = new Card(theme, SIZE.full, 124 + a.lines.length * 36 + a.facts.length * 40, {
    title: 'About me', desc: [...a.lines, ...a.facts.map(([k, v]) => `${k}: ${v}.`)].join(' '),
  });
  const T = c.T;
  c.add(c.text(40, 54, a.prompt, { size: 19, fill: T.sub }));
  c.add(`<rect x="${40 + textWidth(a.prompt + ' ', 19)}" y="38" width="11" height="21" fill="${T.ink}" class="${c.anim('blink', 0, { duration: 1.1, timing: 'step-end' })}"/>`);
  a.lines.forEach((line, i) => c.add(c.text(40, 102 + i * 36, line, { size: 22 })));
  const Y = 102 + a.lines.length * 36 + 14;
  a.facts.forEach(([k, v], i) => c.add(c.sq(40, Y + i * 40 - 16, 18, T.lv[4 - i], { cls: c.anim('pop', 0.3 + i * 0.25) }),
    c.text(72, Y + i * 40, k, { size: 20, fill: T.sub }), c.text(172, Y + i * 40, v, { size: 20, weight: 700, fill: T.ink })));
  return c;
}

// One Connect button.
export function connect(theme, item, i) {
  const c = new Card(theme, 251, 150, { title: `${item.name}: ${item.handle}` });
  const T = c.T;
  c.add(`<g class="${c.anim('bob', 1 + i * 0.25, { duration: 7, timing: 'ease-in-out' })}">${drawIcon(c, item.icon, 24, 24, 38, brandColor(item.icon, T))}</g>`);
  c.add(c.text(24, 104, item.name, { size: 22, weight: 700 }), c.fit(24, 131, item.handle, 203, { size: 17, fill: T.sub }));
  [[0, 0], [1, 0], [1, 1]].forEach(([x, y], k) => c.add(c.sq(205 + x * 14, 24 + y * 14, 11, T.lv[2 + k], { r: 2, cls: c.anim('pop', 0.3 + i * 0.12 + k * 0.1) })));
  return c;
}

export function footer(theme, { config }) {
  const c = new Card(theme, SIZE.full, 170, { title: 'git push origin main. Everything up-to-date. Thanks for visiting.' });
  const T = c.T, N = 38;
  c.add(c.text(40, 54, `~/${config.username} $ git push origin main`, { size: 21 }));
  for (let k = 0; k < N; k++) c.add(c.sq(40 + k * 31, 76, 25, T.lv[0]), c.sq(40 + k * 31, 76, 25, T.lv[1 + Math.min(3, Math.floor(k / 10))], { cls: c.anim('pop', 0.4 + k * 0.06) }));
  c.add(`<g class="${c.anim('rise', 0.6 + N * 0.06)}">${c.text(40, 140, 'Everything up-to-date', { size: 21, weight: 700, fill: T.ink })}${c.text(SIZE.full - 40, 140, "Thanks for visiting. Let's build something.", { size: 18, fill: T.sub, anchor: 'end' })}</g>`);
  return c;
}

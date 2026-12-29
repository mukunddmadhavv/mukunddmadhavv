// Tech stack card.
import { Card, SIZE, animatedIcon, brandColor, drawIcon } from './lib.mjs';

// Tech stack: rows of 8 tiles, each group labelled.
export function stack(theme, rows, title) {
  const tools = rows.flat().flatMap(g => g.tools);
  const c = new Card(theme, SIZE.full, 30 + rows.length * 166, { title, desc: rows.flat().map(g => `${g.label}: ${g.tools.join(', ')}`).join('. ') });
  const T = c.T, TW = 140, P = 152, X0 = 32;
  let n = 0;
  rows.forEach((groups, r) => {
    const y = 30 + r * 166;
    let col = 0;
    for (const g of groups) {
      c.add(c.text(X0 + col * P, y + 22, g.label.toUpperCase(), { size: 14, weight: 700, fill: T.sub, spacing: 1 }));
      for (const t of g.tools) {
        const x = X0 + col * P, cls = c.anim('once', 0.15 + n * 0.05, { duration: 0.5, count: 1 });
        c.add(`<g class="${cls}"><rect x="${x}" y="${y + 36}" width="${TW}" height="112" rx="12" fill="${T.lv[0]}"/>${animatedIcon(t, x + TW / 2 - 30, y + 42, 60, T) ?? `<g class="${c.anim('bob', 1.2 + n * 0.11, { duration: 8, timing: 'ease-in-out' })}">${drawIcon(c, t, x + TW / 2 - 22, y + 52, 44, brandColor(t, T))}</g>`}${c.fit(x + TW / 2, y + 132, t, TW - 12, { size: 16, anchor: 'middle' })}</g>`);
        col++; n++;
      }
    }
  });
  return c;
}

// The "Git stats" charts: streak ring, rank, languages by repo and by commit, and the activity graph.
// Our own drawings of the widgets the old README loaded from other sites, from the same GitHub data.
import { Card, SIZE, fmt, drawIcon, textWidth } from './lib.mjs';
import { currentStreak, niceDate } from './cards-stats.mjs';

const W = SIZE.half;
const nameOf = config => config.name;
const short = d => niceDate(d).replace(/, \d{4}$/, '');

// Three numbers side by side: all-time contributions, the current streak in a ring, the longest streak.
export function streakRing(theme, { gh, sample }) {
  const total = gh.years.reduce((n, y) => n + y.total, 0), now = currentStreak(gh.calendar), best = gh.longestEver;
  const c = new Card(theme, W, 300, {
    title: 'Streak', sample,
    desc: `${fmt(total)} contributions since ${niceDate(gh.createdAt)}. Current streak ${now.days} days. Longest streak ${best.days} days${best.days ? `, ${niceDate(best.from)} to ${niceDate(best.to)}` : ''}.`,
  });
  const T = c.T, col = W / 3;
  c.add(`<line x1="${col}" x2="${col}" y1="50" y2="250" stroke="${T.border}" stroke-width="2"/><line x1="${col * 2}" x2="${col * 2}" y1="50" y2="250" stroke="${T.border}" stroke-width="2"/>`);
  const side = (x, value, label, note, delay) => `<g class="${c.anim('rise', delay)}">` +
    c.text(x, 140, value, { size: 40, weight: 700, anchor: 'middle' }) + c.text(x, 184, label, { size: 16, anchor: 'middle' }) +
    c.text(x, 214, note, { size: 13, fill: T.sub, anchor: 'middle' }) + '</g>';
  c.add(side(col / 2, fmt(total), 'Total contributions', `${short(gh.createdAt)}, ${gh.createdAt.slice(0, 4)} - now`, 0.2));
  c.add(side(col * 2.5, `${best.days}`, 'Longest streak', best.days ? `${short(best.from)} - ${short(best.to)}, ${best.to.slice(0, 4)}` : 'none yet', 0.5));
  // The ring fills by the current streak against the longest one.
  const cx = col * 1.5, cy = 128, r = 58, len = 2 * Math.PI * r, part = best.days ? Math.min(1, now.days / best.days) : 0;
  c.extraCss.push(`@keyframes ring{0%{stroke-dashoffset:${len}}25%,100%{stroke-dashoffset:${(len * (1 - Math.max(part, 0.02))).toFixed(1)}}}`, `.rg{animation:ring 14s cubic-bezier(.4,0,.2,1) infinite}`);
  c.add(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${T.lv[1]}" stroke-width="9"/>`,
    `<circle class="rg" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${T.ink}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>`);
  // A flame made of squares on top of the ring.
  const FLAME = ['..X..', '.XX..', '.XXX.', 'XXXXX', 'XX.XX', '.X.X.'];
  const cells = FLAME.flatMap((row, y) => [...row].map((ch, x) => ch === 'X' ? [cx - 12.5 + x * 5, cy - r - 18 + y * 5] : null).filter(Boolean));
  c.add(`<rect x="${cx - 18}" y="${cy - r - 22}" width="36" height="34" fill="${T.bg}"/>`, `<g class="${c.anim('bob', 0)}">${c.squares(cells, 4.4, T.ink, { r: 1 })}</g>`);
  c.add(c.text(cx, cy + 14, String(now.days), { size: 40, weight: 700, anchor: 'middle' }),
    c.text(cx, 230, 'Current streak', { size: 16, weight: 700, anchor: 'middle', fill: T.ink }),
    c.text(cx, 256, now.days ? `${short(now.from)} - ${short(now.to)}` : short(gh.today), { size: 13, fill: T.sub, anchor: 'middle' }));
  return c;
}

// Rank in the github-readme-stats way: each number against a typical value, weighted, into S, A+ ... C.
const expCdf = x => 1 - 2 ** -x, logNormCdf = x => x / (1 + x);
export function rankOf(gh) {
  const parts = [[gh.lastYear.commits, 250, 2, expCdf], [gh.prs, 50, 3, expCdf], [gh.issues, 25, 1, expCdf], [0, 2, 1, expCdf],
    [gh.stars, 50, 4, logNormCdf], [gh.followers, 10, 1, logNormCdf]];
  const weight = parts.reduce((n, p) => n + p[2], 0);
  const pct = (1 - parts.reduce((n, [v, med, w, f]) => n + w * f(v / med), 0) / weight) * 100;
  const LEVELS = ['S', 'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'], TOP = [1, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100];
  return { level: LEVELS[TOP.findIndex(t => pct <= t)], pct };
}
export function rank(theme, { gh, sample, config }) {
  const { level, pct } = rankOf(gh);
  const rows = [['star', 'Total stars earned', gh.stars], ['clock', 'Commits (last year)', gh.lastYear.commits], ['pr', 'Pull requests', gh.prs],
    ['issue', 'Issues', gh.issues], ['repo', 'Contributed to (last year)', gh.lastYear.repos]];
  const c = new Card(theme, W, 300, { title: `GitHub rank ${level}`, sample, desc: rows.map(([, k, v]) => `${k}: ${fmt(v)}`).join('. ') + `. Rank ${level}, top ${Math.ceil(pct)}%.` });
  const T = c.T;
  c.add(c.text(28, 48, `${nameOf(config)}'s GitHub stats`, { size: 22, weight: 700 }));
  // Small square icons drawn here, in the accent colour.
  const ICON = {
    star: ['..X..', '.XXX.', 'XXXXX', '.XXX.', 'X...X'], clock: ['.XXX.', 'X.X.X', 'X.XXX', 'X...X', '.XXX.'],
    pr: ['X..XX', 'X...X', 'X...X', 'X...X', 'X...X'], issue: ['.XXX.', 'X.X.X', 'X.X.X', 'X...X', '.XXX.'], repo: ['XXXX.', 'X..X.', 'X..X.', 'XXXX.', 'X.X..'],
  };
  rows.forEach(([icon, label, v], i) => {
    const y = 96 + i * 40, cells = ICON[icon].flatMap((row, yy) => [...row].map((ch, x) => ch === 'X' ? [28 + x * 4.4, y - 18 + yy * 4.4] : null).filter(Boolean));
    c.add(`<g class="${c.anim('rise', 0.2 + i * 0.12)}">${c.squares(cells, 3.6, T.ink, { r: 0.6 })}${c.text(62, y, label, { size: 16 })}${c.text(370, y, fmt(v), { size: 16, weight: 700 })}</g>`);
  });
  const cx = 520, cy = 160, r = 62, len = 2 * Math.PI * r, part = Math.max(0.05, 1 - pct / 100);
  c.extraCss.push(`@keyframes rank{0%{stroke-dashoffset:${len}}25%,100%{stroke-dashoffset:${(len * (1 - part)).toFixed(1)}}}`, `.rk{animation:rank 14s cubic-bezier(.4,0,.2,1) infinite}`);
  c.add(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${T.lv[1]}" stroke-width="10"/>`,
    `<circle class="rk" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${T.ink}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>`,
    `<g class="${c.anim('pop', 0.6)}">${c.text(cx, cy + 14, level, { size: 42, weight: 700, anchor: 'middle' })}</g>`,
    c.text(cx, cy + r + 34, `top ${Math.ceil(pct)}%`, { size: 14, fill: T.sub, anchor: 'middle' }));
  return c;
}

// A donut of the top languages, with a legend on the left.
function donut(theme, title, counts, unit, sample) {
  const top = Object.entries(counts).filter(([k, v]) => k !== 'Other' && v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const sum = top.reduce((n, [, v]) => n + v, 0) || 1;
  const c = new Card(theme, W, 300, { title, sample, desc: top.map(([k, v]) => `${k} ${v} ${unit}`).join(', ') + '.' });
  const T = c.T, cx = 470, cy = 168, r = 92, rin = 54;
  c.add(c.text(28, 48, title, { size: 22, weight: 700 }));
  let a0 = -Math.PI / 2;
  const pt = (a, rr) => `${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`;
  top.forEach(([lang, v], i) => {
    const a1 = a0 + (v / sum) * Math.PI * 2 - (top.length > 1 ? 0.03 : 0), big = a1 - a0 > Math.PI ? 1 : 0, col = [T.lv[4], T.lv[3], T.lv[2], T.lv[1], T.sub, T.border][i];
    const d = top.length === 1
      ? `M${pt(-Math.PI / 2, r)}A${r} ${r} 0 1 1 ${pt(-Math.PI / 2 - 0.001, r)}L${pt(-Math.PI / 2 - 0.001, rin)}A${rin} ${rin} 0 1 0 ${pt(-Math.PI / 2, rin)}Z`
      : `M${pt(a0, r)}A${r} ${r} 0 ${big} 1 ${pt(a1, r)}L${pt(a1, rin)}A${rin} ${rin} 0 ${big} 0 ${pt(a0, rin)}Z`;
    c.add(`<path class="${c.anim('pop', 0.2 + i * 0.12, { origin: `${cx}px ${cy}px` })}" d="${d}" fill="${col}"/>`);
    a0 = a1 + (top.length > 1 ? 0.03 : 0);
    const y = 92 + i * 34;
    c.add(`<g class="${c.anim('rise', 0.2 + i * 0.12)}">${c.sq(28, y - 13, 15, col, { r: 3 })}${c.fit(52, y, lang, 200, { size: 16 })}${c.text(320, y, `${Math.round((v / sum) * 100)}%`, { size: 15, fill: T.sub, anchor: 'end' })}</g>`);
  });
  c.add(c.text(cx, cy + 6, fmt(sum), { size: 22, weight: 700, anchor: 'middle' }), c.text(cx, cy + 26, unit, { size: 12, fill: T.sub, anchor: 'middle' }));
  return c;
}
export const langsByRepo = (theme, { gh, sample }) => {
  const counts = {};
  for (const r of Object.values(gh.repos)) if (r.language) counts[r.language] = (counts[r.language] ?? 0) + 1;
  return donut(theme, 'Top languages by repo', counts, 'repos', sample);
};
export const langsByCommit = (theme, { gh, sample }) => donut(theme, 'Top languages by commit', gh.commitLangs ?? {}, 'commits', sample);

// Profile details and a smooth area chart of contributions per week over the last year.
export function activity(theme, { gh, sample, config }) {
  const cal = gh.calendar, year = cal.reduce((n, d) => n + d.count, 0);
  const weeks = []; for (let i = 0; i < cal.length; i += 7) weeks.push({ date: cal[i].date, n: cal.slice(i, i + 7).reduce((s, d) => s + d.count, 0) });
  const c = new Card(theme, SIZE.full, 340, { title: 'Activity', sample, desc: `${fmt(year)} contributions in the last year, ${gh.repoCount} public repos, on GitHub since ${niceDate(gh.createdAt)}. Busiest week: ${Math.max(...weeks.map(w => w.n))} contributions.` });
  const T = c.T;
  c.add(c.text(28, 56, config.username, { size: 28, weight: 700, fill: T.ink }), c.text(28 + textWidth(config.username + ' ', 28), 56, `(${nameOf(config)})`, { size: 20, fill: T.sub }));
  [['github', `${fmt(gh.years.reduce((n, y) => n + y.total, 0))} contributions on GitHub`], ['repo', `${gh.repoCount} public repos`], ['clock', `Joined GitHub in ${niceDate(gh.createdAt).replace(/ \d+,/, '')}`], ['star', `${gh.stars} stars earned`]]
    .forEach(([icon, text], i) => {
      const y = 126 + i * 46;
      c.add(`<g class="${c.anim('rise', 0.2 + i * 0.12)}">${icon === 'github' ? drawIcon(c, 'github', 28, y - 20, 24, T.text) : c.sq(32, y - 16, 16, T.lv[2 + (i % 3)], { r: 3 })}${c.text(66, y, text, { size: 18 })}</g>`);
    });
  // Chart on the right.
  const L = 560, R = SIZE.full - 70, TOP = 70, BOT = 280, max = Math.max(5, ...weeks.map(w => w.n)), step = Math.ceil(max / 5 / 5) * 5 || 1, ymax = step * 5;
  const x = i => L + (i / (weeks.length - 1)) * (R - L), y = v => BOT - (v / ymax) * (BOT - TOP);
  c.add(c.text(R, 50, 'contributions in the last year', { size: 14, fill: T.sub, anchor: 'end' }));
  for (let v = 0; v <= ymax; v += step) c.add(`<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="${T.border}" stroke-dasharray="3 6"/>`, c.text(R + 12, y(v) + 5, String(v), { size: 13, fill: T.sub }));
  weeks.forEach((w, i) => { if (i % 9 === 0 || i === weeks.length - 1) c.add(c.text(x(i), BOT + 26, `${w.date.slice(2, 4)}/${w.date.slice(5, 7)}`, { size: 13, fill: T.sub, anchor: 'middle' })); });
  // Smooth curve through the weekly points (Catmull-Rom turned into Bezier curves).
  const P = weeks.map((w, i) => [x(i), y(w.n)]);
  let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] ?? P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(BOT, p1[1] + (p2[1] - p0[1]) / 6)], c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(BOT, p2[1] - (p3[1] - p1[1]) / 6)];
    d += `C${c1.map(n => n.toFixed(1)).join(' ')} ${c2.map(n => n.toFixed(1)).join(' ')} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  c.defs.push(`<linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.ink}" stop-opacity=".55"/><stop offset="1" stop-color="${T.ink}" stop-opacity=".05"/></linearGradient>`,
    `<clipPath id="reveal"><rect class="rv" x="${L}" y="${TOP - 10}" width="${R - L}" height="${BOT - TOP + 12}"/></clipPath>`);
  c.extraCss.push(`@keyframes reveal{0%{transform:scaleX(0)}30%,100%{transform:scaleX(1)}}`, `.rv{transform-origin:${L}px 0;animation:reveal 14s cubic-bezier(.4,0,.2,1) infinite}`);
  c.add(`<g clip-path="url(#reveal)"><path d="${d}L${R} ${BOT}L${L} ${BOT}Z" fill="url(#ag)"/><path d="${d}" fill="none" stroke="${T.ink}" stroke-width="3" stroke-linejoin="round"/></g>`);
  c.add(`<line x1="${L}" x2="${R}" y1="${BOT}" y2="${BOT}" stroke="${T.sub}" stroke-width="2"/>`);
  return c;
}

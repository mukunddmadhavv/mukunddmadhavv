// Draws every card (wide and phone, light and dark) into profile/cards/ and writes README.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc, usePalette } from './lib.mjs';
import * as cards from './cards.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..'), CARDS = path.join(HERE, 'cards');
const read = f => JSON.parse(fs.readFileSync(path.join(HERE, f)));
const config = read('config.json');
if (!fs.existsSync(path.join(HERE, 'data/github.json'))) throw new Error('data/github.json is missing. Run "npm run fetch" first.');
const ctx = { config, gh: read('data/github.json') };
usePalette(config.palette);

// [name, (theme, phone) => Card, width in the README, link]
const jobs = [
  ['header', (t, p) => cards.header(t, ctx, p), '100%', config.website],
  ...config.connect.map((item, i, all) => [`connect-${item.icon}`, (t, p) => cards.connect(t, item, i, all.length, p), `${100 / all.length}%`, item.url]),
  ['stats', (t, p) => cards.stats(t, ctx, p), '100%', `https://github.com/${config.username}?tab=repositories`],
  ['featured', (t, p) => cards.featured(t, ctx, p), '100%', `https://github.com/${config.featured.repo}`],
  ['stack', (t, p) => cards.stack(t, ctx, p), '100%'],
];
fs.rmSync(CARDS, { recursive: true, force: true });
fs.mkdirSync(CARDS, { recursive: true });
const pics = {};
for (const [name, draw, width, href] of jobs) {
  let card;
  for (const phone of [true, false]) for (const theme of ['light', 'dark']) {
    card = draw(theme, phone);
    fs.writeFileSync(path.join(CARDS, `${name}${phone ? '-phone' : ''}-${theme}.svg`), await card.svg());
  }
  const src = `profile/cards/${name}`, alt = card.desc ? `${card.title}. ${card.desc}` : card.title;
  const img = `<picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="${src}-phone-dark.svg"><source media="(max-width: 600px)" srcset="${src}-phone-light.svg">` +
    `<source media="(prefers-color-scheme: dark)" srcset="${src}-dark.svg"><img align="top" src="${src}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
  pics[name] = href ? `<a href="${esc(href)}">${img}</a>` : img;
}

// One paragraph with no spaces between images, so the rows sit tight and the links stay on one row.
const readme = ['<!-- Made by profile/render.mjs. Edit profile/config.json and run "npm run render" in profile/, not this file. -->', '',
  `<p align="center">${Object.values(pics).join('')}</p>`].join('\n') + '\n';
fs.writeFileSync(path.join(REPO, 'README.md'), readme);
const files = fs.readdirSync(CARDS), bytes = files.reduce((n, f) => n + fs.statSync(path.join(CARDS, f)).size, 0);
console.log(`${jobs.length} cards, ${files.length} SVG files, ${(bytes / 1e6).toFixed(2)} MB. README.md written.`);

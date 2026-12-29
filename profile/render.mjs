// Draws every card (light and dark) into profile/cards/ and writes README.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISPLAY as D, esc, longest, usePalette, THEMES, STYLE } from './lib.mjs';
import * as intro from './cards-intro.mjs';
import * as st from './cards-stats.mjs';
import * as gs from './cards-gitstats.mjs';
import { stack } from './cards-stack.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..'), CARDS = path.join(HERE, 'cards');
const read = f => JSON.parse(fs.readFileSync(path.join(HERE, f)));
const config = read('config.json');
if (!fs.existsSync(path.join(HERE, 'data/github.json'))) throw new Error('data/github.json is missing. Run "npm run fetch" first.');
const ctx = { config, gh: read('data/github.json'), longest };
STYLE.border = config.border;
usePalette(config.palette);

// ---- Cards: [name, theme => Card] ----
const slug = r => `repo-${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
const HEADINGS = { connect: 'Connect with me', stats: 'GitHub stats', repos: 'Top repositories', contributions: 'Contributions', stars: 'Stars & trophies', stack: 'Tech stack' };
const jobs = [
  ['header', t => intro.header(t, ctx)],
  ['about', t => intro.about(t, ctx)],
  ...config.connect.map((item, i) => [`connect-${item.icon}`, t => intro.connect(t, item, i)]),
  ['stats', t => st.stats(t, ctx)],
  ['languages', t => st.languages(t, ctx)],
  ['streak-ring', t => gs.streakRing(t, ctx)],
  ['rank', t => gs.rank(t, ctx)],
  ['langs-repo', t => gs.langsByRepo(t, ctx)],
  ['langs-commit', t => gs.langsByCommit(t, ctx)],
  ['activity', t => gs.activity(t, ctx)],
  ...config.repos.map((item, i) => [slug(item), t => st.repo(t, item, i, ctx)]),
  ['streak', t => st.streak(t, ctx)],
  ['summary', t => st.summary(t, ctx)],
  ['star-history', t => st.starHistory(t, ctx)],
  ['trophies', t => st.trophies(t, ctx)],
  ['stack', t => stack(t, config.stack, 'Tech stack')],
  ['footer', t => intro.footer(t, ctx)],
  ...Object.entries(HEADINGS).map(([id, title]) => [`h-${id}`, t => intro.heading(t, title)]),
];
fs.rmSync(CARDS, { recursive: true, force: true });
fs.mkdirSync(CARDS, { recursive: true });
const alt = {};
for (const [name, draw] of jobs) for (const theme of ['light', 'dark']) {
  const card = draw(theme);
  fs.writeFileSync(path.join(CARDS, `${name}-${theme}.svg`), await card.svg());
  alt[name] = card.desc ? `${card.title}. ${card.desc}` : card.title;
}

// ---- README ----
const pic = (name, width, href) => {
  const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${esc(alt[name])}"></picture>`;
  return href ? `<a href="${esc(href)}">${img}</a>` : img;
};
const row = (...items) => `<p align="center">\n${items.flat().join('\n')}\n</p>`;
const h = id => `<h3 align="center">${pic(`h-${id}`, D.full)}</h3>`;
const user = `https://github.com/${config.username}`;
const readme = [
  '<!-- Made by profile/render.mjs. Edit profile/config.json and run "npm run render" in profile/, not this file. -->',
  row(pic('header', D.full, config.website)),
  h('connect'),
  row(config.connect.map(c => pic(`connect-${c.icon}`, D.fifth, c.url))),
  row(`<img src="https://komarev.com/ghpvc/?username=${config.username}&label=Profile%20views&color=${THEMES.dark.badge}&style=for-the-badge" alt="Profile views">`),
  row(pic('about', D.full)),
  h('stats'),
  row(pic('stats', D.half), pic('languages', D.half)),
  row(pic('streak-ring', D.half), pic('rank', D.half)),
  row(pic('langs-repo', D.half), pic('langs-commit', D.half)),
  row(pic('activity', D.full)),
  h('repos'),
  row(config.repos.map(r => pic(slug(r), D.third, `${user}/${r.name}`))),
  h('contributions'),
  row(pic('streak', D.full, user)),
  row(pic('summary', D.full)),
  h('stars'),
  row(pic('star-history', D.full, `${user}?tab=repositories`)),
  row(pic('trophies', D.full)),
  h('stack'),
  row(pic('stack', D.full)),
  row(pic('footer', D.full)),
].join('\n\n') + '\n';
fs.writeFileSync(path.join(REPO, 'README.md'), readme);

const bytes = fs.readdirSync(CARDS).reduce((n, f) => n + fs.statSync(path.join(CARDS, f)).size, 0);
console.log(`${jobs.length} cards, ${jobs.length * 2} SVG files, ${(bytes / 1e6).toFixed(2)} MB. README.md written.`);

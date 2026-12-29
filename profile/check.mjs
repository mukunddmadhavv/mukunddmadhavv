// Checks the rendered cards before they are committed.
// 1. Every SVG parses as an image, has a <title>, and uses no script, hover, or outside resources.
// 2. Every local file the README points to exists, and every config repo is a public repo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..'), CARDS = path.join(HERE, 'cards');
const read = f => JSON.parse(fs.readFileSync(path.join(HERE, f)));
const problems = [], files = fs.readdirSync(CARDS).filter(f => f.endsWith('.svg'));

await Promise.all(files.map(async f => {
  const svg = fs.readFileSync(path.join(CARDS, f), 'utf8');
  if (!/^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) problems.push(`${f}: does not start with an <svg> element`);
  if (!/<title[^>]*>[^<]+<\/title>/.test(svg)) problems.push(`${f}: no <title>`);
  if (/<script|\son[a-z]+=|:hover|javascript:/i.test(svg)) problems.push(`${f}: has script or hover, which GitHub strips`);
  if (/(href|src)="https?:/.test(svg) || /url\(["']?https?:/.test(svg)) problems.push(`${f}: loads something from the web, which GitHub blocks`);
  if (/undefined|NaN/.test(svg)) problems.push(`${f}: has a missing value`);
  try { await sharp(Buffer.from(svg)).png().toBuffer(); } catch (e) { problems.push(`${f}: does not render (${e.message})`); }
}));
const readme = fs.readFileSync(path.join(REPO, 'README.md'), 'utf8');
for (const [, p] of readme.matchAll(/(?:src|srcset)="(profile\/[^"]+)"/g)) if (!fs.existsSync(path.join(REPO, p))) problems.push(`README.md: ${p} is missing`);
const { repos } = read('data/github.json');
for (const r of read('config.json').repos) if (!repos[r.name]) problems.push(`config.json: ${r.name} is not one of your public repos`);

if (problems.length) { console.log(problems.join('\n')); process.exit(1); }
console.log(`All good: ${files.length} SVG files, every README file exists.`);

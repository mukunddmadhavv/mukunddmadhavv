// Reads public GitHub numbers and saves them to data/github.json (ignored by Git, fetched fresh each time).
// Only public activity is counted by repo; the contribution calendar is the one GitHub shows on the profile.
// Uses GITHUB_TOKEN, or your `gh` login when run on your own computer.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { longest } from './lib.mjs';

const dir = new URL('./', import.meta.url);
const login = JSON.parse(fs.readFileSync(new URL('config.json', dir))).username;
const token = process.env.GITHUB_TOKEN;

async function gql(query, variables = {}) {
  const body = JSON.stringify({ query, variables });
  let json;
  if (token) {
    const res = await fetch('https://api.github.com/graphql', { method: 'POST', body, headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30000) });
    json = await res.json();
    if (!res.ok) throw new Error(`GitHub answered ${res.status}: ${json.message}`);
  } else {
    json = JSON.parse(execFileSync('gh', ['api', 'graphql', '--input', '-'], { input: body, maxBuffer: 64e6, timeout: 30000 }));
  }
  if (json.errors) throw new Error(json.errors.map(e => e.message).join('; '));
  return json.data;
}

const { user, prs, issues } = await gql(`query($login:String!,$prs:String!,$issues:String!){
  user(login:$login){createdAt followers{totalCount} contributionsCollection{contributionYears}}
  prs:search(type:ISSUE,query:$prs){issueCount} issues:search(type:ISSUE,query:$issues){issueCount}}`,
  { login, prs: `author:${login} is:pr is:public`, issues: `author:${login} is:issue is:public` });

// Public, non-fork repos only.
const repos = [];
for (let after = null, more = true; more;) {
  const { user: u } = await gql(`query($login:String!,$after:String){user(login:$login){
    repositories(first:50,after:$after,privacy:PUBLIC,ownerAffiliations:OWNER,isFork:false){
      pageInfo{hasNextPage endCursor}
      nodes{name stargazerCount forkCount primaryLanguage{name} languages(first:20){edges{size node{name}}}}}}}`, { login, after });
  repos.push(...u.repositories.nodes);
  ({ hasNextPage: more, endCursor: after } = u.repositories.pageInfo);
}

// When each repo was starred. The Actions token cannot read this on other repos, so fall back to a public request without it.
async function starDates(repo) {
  const dates = [];
  for (let page = 1; ; page++) {
    const url = `https://api.github.com/repos/${login}/${repo}/stargazers?per_page=100&page=${page}`;
    const get = auth => fetch(url, { headers: { accept: 'application/vnd.github.star+json', ...auth }, signal: AbortSignal.timeout(30000) });
    let res = await get(token ? { authorization: `Bearer ${token}` } : {});
    if (!res.ok && token) res = await get({});
    if (!res.ok) throw new Error(`Star dates for ${repo}: GitHub answered ${res.status}`);
    const list = await res.json();
    dates.push(...list.map(x => x.starred_at.slice(0, 10)));
    if (list.length < 100) return dates;
  }
}
const stars = (await Promise.all(repos.filter(r => r.stargazerCount).map(r => starDates(r.name)))).flat().sort();

const languages = {};
for (const r of repos) for (const { size, node } of r.languages.edges) languages[node.name] = (languages[node.name] ?? 0) + size;

// One calendar per year for the totals and the all-time streak, plus the rolling last year for the graph.
const FIELDS = `contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}
  commitContributionsByRepository(maxRepositories:100){repository{isPrivate primaryLanguage{name}} contributions{totalCount}}
  totalPullRequestContributions totalIssueContributions`;
const days = c => c.contributionCalendar.weeks.flatMap(w => w.contributionDays);
const publicRepos = c => c.commitContributionsByRepository.filter(r => !r.repository.isPrivate);
const commitsIn = c => publicRepos(c).reduce((n, r) => n + r.contributions.totalCount, 0);
const years = [], all = new Map(), commitLangs = {};
let commits = 0;
for (const year of [...user.contributionsCollection.contributionYears].sort()) {
  const { user: u } = await gql(`query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){${FIELDS}}}}`,
    { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` });
  const c = u.contributionsCollection;
  years.push({ year, total: c.contributionCalendar.totalContributions });
  commits += commitsIn(c);
  for (const r of publicRepos(c)) {
    const lang = r.repository.primaryLanguage?.name ?? 'Other';
    commitLangs[lang] = (commitLangs[lang] ?? 0) + r.contributions.totalCount;
  }
  for (const d of days(c)) if (d.date.startsWith(String(year))) all.set(d.date, d.contributionCount);
}
const { user: last } = await gql(`query($login:String!){user(login:$login){contributionsCollection{${FIELDS}}}}`, { login });
const lc = last.contributionsCollection;
const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const calendar = days(lc).map(d => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] }));
const today = calendar.at(-1).date;

const data = {
  today, createdAt: user.createdAt.slice(0, 10), followers: user.followers.totalCount,
  commits, prs: prs.issueCount, issues: issues.issueCount,
  stars: repos.reduce((n, r) => n + r.stargazerCount, 0), repoCount: repos.length,
  languages, years, calendar, commitLangs,
  lastYear: { commits: commitsIn(lc), repos: publicRepos(lc).length },
  longestEver: longest([...all].filter(([d]) => d <= today).map(([date, count]) => ({ date, count }))),
  repos: Object.fromEntries(repos.map(r => [r.name, { stars: r.stargazerCount, forks: r.forkCount, language: r.primaryLanguage?.name ?? null }])),
  starDates: stars,
};
fs.mkdirSync(new URL('data/', dir), { recursive: true });
fs.writeFileSync(new URL('data/github.json', dir), JSON.stringify(data));
console.log(`GitHub: ${data.commits} commits, ${data.prs} PRs, ${data.issues} issues, ${data.stars} stars, ${data.repoCount} repos, ${data.years.map(y => `${y.year}: ${y.total}`).join(', ')}`);

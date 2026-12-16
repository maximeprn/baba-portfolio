/**
 * doctor — checks that this machine is ready to work on the site.
 *
 *   npm run doctor
 *
 * Read-only: it changes nothing and never prints a secret's value.
 * Exit code 1 only when something REQUIRED is missing.
 */
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const ok = (msg) => console.log(`  OK    ${msg}`);
const info = (msg) => console.log(`  --    ${msg}`);
const bad = (msg) => { console.log(`  FAIL  ${msg}`); failed = true; };
let failed = false;

console.log('\nRequired (to run and edit the site locally)');

const major = Number(process.versions.node.split('.')[0]);
if (major >= 20) ok(`Node ${process.versions.node}`);
else bad(`Node ${process.versions.node} is too old. Install Node 22 or newer (https://nodejs.org).`);

if (existsSync('node_modules/vite')) ok('Dependencies installed');
else bad('Dependencies missing. Run: npm install');

try {
  const cms = JSON.parse(readFileSync('src/data/cms.json', 'utf8'));
  ok(`Content snapshot: ${cms.films?.length ?? 0} films, ${cms.photoProjects?.length ?? 0} photo projects (fetched ${cms._fetchedAt ?? 'unknown'})`);
} catch {
  bad('src/data/cms.json is missing or unreadable. Run: git checkout src/data/cms.json');
}

try {
  const branch = execSync('git rev-parse --abbrev-ref HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  ok(`Git branch: ${branch}`);
} catch {
  info('Not a git checkout (fine for reading, but you cannot push changes).');
}

console.log('\nSanity (content)');
try {
  const url = 'https://e9pgmdfm.apicdn.sanity.io/v2024-01-01/data/query/production?query=' +
    encodeURIComponent('count(*[_type in ["film","photoProject"]])');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const body = await res.json();
  if (res.ok) ok(`Sanity reachable, ${body.result} projects published`);
  else info(`Sanity answered ${res.status}. The site still builds from the saved snapshot.`);
} catch {
  info('Sanity not reachable from here. The site still runs from the saved snapshot.');
}

console.log('\nOptional secrets (.env) — only needed for the task named');
if (!existsSync('.env')) info('No .env file. Create one with: cp .env.example .env');
const SECRETS = [
  ['VITE_VERCEL_DEPLOY_HOOK_URL', 'the Deploy button in the Studio on localhost'],
  ['VITE_VERCEL_DEPLOYMENTS_URL', 'the "see deployments" link in the Studio'],
  ['VITE_GA_MEASUREMENT_ID', 'Google Analytics'],
  ['SANITY_WRITE_TOKEN', 'the cms:* scripts that write to Sanity'],
  ['MUX_TOKEN_ID', 'cms:migrate-blob-to-mux only'],
  ['MUX_TOKEN_SECRET', 'cms:migrate-blob-to-mux only'],
];
for (const [name, use] of SECRETS) {
  if (process.env[name]) ok(`${name} is set`);
  else info(`${name} not set (needed for: ${use})`);
}

console.log(failed
  ? '\nSomething required is missing. Fix the FAIL lines above, then run again.\n'
  : '\nReady. Start the site with: npm run dev\n');
process.exit(failed ? 1 : 0);

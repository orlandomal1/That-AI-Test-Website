/**
 * Runs the leak test both ways for the client-name keys, and reports counts over the built HTML:
 *
 *   names off: every client_* key forced to approved: false. No client name may appear.
 *   names on:  site.config.ts as committed. No anonymised default or descriptor may appear.
 *
 * Each pass builds, runs scripts/leak-test.mjs, then counts. site.config.ts is always restored,
 * and the last build is always of the committed config.
 *
 * Run: npm run leaktest:both
 */
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const CONFIG = path.join(ROOT, 'src', 'site.config.ts');
const DIST = path.join(ROOT, 'dist', 'client'); // what the Vercel adapter serves
const original = fs.readFileSync(CONFIG, 'utf8');

const { approvals } = await import(CONFIG);
const clientKeys = Object.keys(approvals).filter((k) => k.startsWith('client_'));

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return htmlFiles(full);
    return e.name.endsWith('.html') ? [full] : [];
  });
}

/** Case-insensitive occurrence count of each needle across every built HTML page. */
function count(needles) {
  const pages = htmlFiles(DIST).map((f) => fs.readFileSync(f, 'utf8').toLowerCase());
  return Object.fromEntries(
    needles.map((n) => [n, pages.reduce((sum, p) => sum + p.split(n.toLowerCase()).length - 1, 0)]),
  );
}

function pass(label) {
  execSync('npx astro build', { cwd: ROOT, stdio: 'pipe' });
  let leak = 'clean';
  try {
    execSync('node --experimental-strip-types scripts/leak-test.mjs', { cwd: ROOT, stdio: 'pipe' });
  } catch (err) {
    leak = `FAILED\n${err.stdout}${err.stderr}`;
  }
  const names = count(clientKeys.map((k) => approvals[k].approvedValue));
  const descriptors = count(
    clientKeys.flatMap((k) => [approvals[k].default, ...(approvals[k].descriptors ?? [])]),
  );
  console.log(`\n── ${label} ── leaktest: ${leak}`);
  console.log('  client names in built HTML:', names);
  console.log('  anonymised descriptors in built HTML:', descriptors);
  return { leak, names, descriptors };
}

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
let failed = false;

try {
  let off = original;
  for (const key of clientKeys) {
    off = off.replace(new RegExp(`(${key}:\\s*\\{\\s*approved:\\s*)true`), '$1false');
  }
  fs.writeFileSync(CONFIG, off);
  const a = pass('names off');
  if (a.leak !== 'clean' || sum(a.names) !== 0) failed = true;
} finally {
  fs.writeFileSync(CONFIG, original);
}

const b = pass('names on (committed config)');
const allOn = clientKeys.every((k) => approvals[k].approved);
if (b.leak !== 'clean' || (allOn && sum(b.descriptors) !== 0)) failed = true;

console.log(failed ? '\nleaktest:both FAILED' : '\nleaktest:both passed');
process.exit(failed ? 1 : 0);

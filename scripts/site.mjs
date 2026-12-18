// The one list of what the site is. The Pages deploy publishes exactly these
// paths (node scripts/site.mjs <dir> copies them); check-copy and the tests
// read the same list, so a page cannot ship unchecked or be checked unshipped.
import { cpSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const ROOT = resolve(import.meta.dirname, '..');
export const PAGES = ['index.html', 'explainers.html', 'explainers/three-axes.html', 'explainers/rate-case-cost.html', 'campaigns.html', 'organizer-library.html'];
export const DIRS = ['assets', 'data'];

// Every shipped file, as paths relative to the repo root.
export function shippedFiles() {
  const list = [...PAGES];
  for (const dir of DIRS) {
    for (const f of readdirSync(join(ROOT, dir)).sort()) {
      if (statSync(join(ROOT, dir, f)).isFile()) list.push(`${dir}/${f}`);
    }
  }
  return list;
}

if (import.meta.filename === resolve(process.argv[1] ?? '')) {
  const out = process.argv[2];
  if (!out) {
    console.error('usage: node scripts/site.mjs <output directory>');
    process.exit(1);
  }
  for (const file of shippedFiles()) {
    const to = join(resolve(out), file);
    mkdirSync(resolve(to, '..'), { recursive: true });
    cpSync(join(ROOT, file), to);
  }
  console.log(`Copied ${shippedFiles().length} files to ${out}`);
}

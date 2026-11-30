// main.ts — entrypoint: stages this entry into the grader's output
// directory and writes dossier.json there. Node 24, standard library only.
//
// The grader runs this file twice and compares the bytes, so staging has
// to be fully deterministic: the vendored library fixes directory order,
// and nothing here reads a clock, a random source, or the environment
// beyond the output directory itself.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as url from 'node:url';
import { buildDossier as buildEntryDossier, DossierError as DossierProblem } from './vendor/makefun-game.ts';

// The repository root, derived from this file's own URL, and the
// destination directory the grader points at (falling back to /output).
const repoRoot = url.fileURLToPath(new URL('.', import.meta.url));
const { MAKEFUN_OUTPUT_DIR: destDir = '/output' } = process.env;

// The two trees the entry ships, in order. The game tree always ships;
// the screenshots tree ships only when the repository has one.
const trees: Array<[string, boolean]> = [['game', true], ['screenshots', false]];
fs.mkdirSync(destDir, { recursive: true });
for (const [name, required] of trees) {
  const from = path.join(repoRoot, name);
  const to = path.join(destDir, name);
  fs.mkdirSync(to, { recursive: true });
  if (required || fs.existsSync(from)) {
    fs.cpSync(from, to, { recursive: true });
  }
}

// The scorer's limits, from the kit: dossier text at most 160 KiB, at most
// 4 screenshots of 256 KiB, game/ at most 993 files and 48 MiB, and paths
// at most 1000 bytes.
const limits = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993, game_max_bytes: 48 * 1024 * 1024, game_path_max_bytes: 1000,
};

// Build the dossier from the staged tree and write it next to the trees.
try {
  const dossier = buildEntryDossier(destDir, limits);
  fs.writeFileSync(path.join(destDir, 'dossier.json'), dossier);
} catch (error) {
  if (!(error instanceof DossierProblem)) throw error;
  console.error(`main.ts: no dossier.json written: ${error.message}`);
  describeEntry(destDir).forEach((line) => console.error(`  ${line}`));
  process.exitCode = 1;
}

// A short local listing of what the entry holds, so a refusal is easy to
// see without opening the output tree by hand.
function describeEntry(root: string): string[] {
  return [
    ...describeTree(path.join(root, 'game'), 'game'),
    ...describeTree(path.join(root, 'screenshots'), 'screenshots'),
  ];
}

function describeTree(dir: string, rel: string): string[] {
  let children: string[];
  try {
    children = fs.readdirSync(dir).sort();
  } catch {
    return [`${rel} cannot be read`];
  }
  const out: string[] = [];
  for (const name of children) {
    const childRel = [rel, name].filter((part) => part !== '').join('/');
    const child = path.join(dir, name);
    const info = safeStat(child);
    if (info === undefined) {
      out.push(`${childRel} cannot be read`);
    } else if (info.isDirectory()) {
      out.push(...describeTree(child, childRel));
    } else {
      out.push(`${childRel} (${info.size.toLocaleString('en-US')} bytes)`);
    }
  }
  return out;
}

function safeStat(file: string) {
  try {
    return fs.statSync(file);
  } catch {
    return undefined;
  }
}

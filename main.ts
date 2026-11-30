// main.ts — the entry program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into the output
// directory and writes dossier.json with the vendored make.fun library,
// exactly as the competition's gate expects. It runs twice in the grader
// and both runs must write the same bytes, so it does nothing time- or
// order-dependent: directory walks are sorted by the library itself.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps, from the kit: 160 KiB of dossier text, at most 4
// screenshots of 256 KiB, game/ at most 993 entries and 48 MiB, paths
// at most 1000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written: ' + err.message);
    for (const line of quickRefusals(out)) console.error('  ' + line);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// A short local listing of what the entry holds, so a refusal is easy to
// see without opening the output tree by hand.
function quickRefusals(dir: string): string[] {
  const found: string[] = [];
  const walk = (path: string, rel: string): void => {
    let entries: string[] = [];
    try {
      entries = readdirSync(path).sort();
    } catch {
      found.push(rel + ' cannot be read');
      return;
    }
    for (const name of entries) {
      const child = join(path, name);
      const childRel = rel ? rel + '/' + name : name;
      let st;
      try {
        st = statSync(child);
      } catch {
        found.push(childRel + ' cannot be read');
        continue;
      }
      if (st.isDirectory()) walk(child, childRel);
      else found.push(childRel + ' (' + st.size.toLocaleString('en-US') + ' bytes)');
    }
  };
  walk(join(dir, 'game'), 'game');
  walk(join(dir, 'screenshots'), 'screenshots');
  return found;
}

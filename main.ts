// VOIDCHART submission program (Node 22, erasable TypeScript, no build step).
//
// Copies the static game and its screenshots into the output directory,
// then asks the vendored make.fun library to build the canonical dossier
// for that tree. The dossier is deterministic, so the bytes written here
// match what the gate rebuilds.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

process.umask(0o022);

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(targetDir, { recursive: true });
cpSync(join(rootDir, 'game'), join(targetDir, 'game'), { recursive: true });

mkdirSync(join(targetDir, 'screenshots'), { recursive: true });
if (existsSync(join(rootDir, 'screenshots'))) {
  cpSync(join(rootDir, 'screenshots'), join(targetDir, 'screenshots'), { recursive: true });
}

try {
  const payload = buildDossier(targetDir, limits);
  writeFileSync(join(targetDir, 'dossier.json'), payload);
  console.log(`main.ts: wrote ${join(targetDir, 'dossier.json')} (${Buffer.byteLength(payload)} bytes)`);
} catch (failure) {
  if (failure instanceof DossierError) {
    console.error(`main.ts: buildDossier refused this entry: ${failure.message}`);
    console.error('main.ts: fix the named cap, then run again; no dossier.json was written.');
    process.exitCode = 1;
  } else {
    throw failure;
  }
}

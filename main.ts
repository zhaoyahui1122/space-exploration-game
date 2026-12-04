// VOIDCHART — Deep Survey, entered in make.fun's "Make the best space
// exploration game" bounty. Running this program hands the game in: it
// copies the static game under game/ and the screenshots under
// screenshots/ into the output directory (/output in the grader,
// MAKEFUN_OUTPUT_DIR locally), then writes dossier.json there using the
// kit's vendored buildDossier, so the dossier matches the one the gate
// rebuilds, byte for byte.
//
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

process.umask(0o022);

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the gate applies: game/ holds at most 993 entries totalling
// 48 MiB, paths at most 1000 bytes, at most 4 screenshots of 256 KiB
// each, and the dossier text is capped at 160 KiB.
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

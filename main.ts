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

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: game/ at most 993 entries and 48 MiB, paths at most 1000
// bytes, at most 4 screenshots of 256 KiB, dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(outDir, 'dossier.json')} (${Buffer.byteLength(dossier)} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: buildDossier refused this entry: ${err.message}`);
    console.error('main.ts: fix the named cap, then run again; no dossier.json was written.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}

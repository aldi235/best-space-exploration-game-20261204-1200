// HOLLOW REACH — Star Cartographer: hand-in program for the make.fun bounty.
// The playable game lives in game/ as plain static files (canvas, no network).
// This program copies game/ and screenshots/ into the output directory and
// writes dossier.json there using the vendored make.fun library, so the judge
// reads exactly the same summary the scorer rebuilds.
// Run locally with:  MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally with: node serve.ts   (then open the printed address)

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps handed down by the bounty gate: text budget for the dossier, at most
// four screenshots of 256 KiB each, and generous ceilings on the game tree.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(root, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
  cpSync(from, join(outputDir, name), { recursive: true });
}

function countFiles(name: string): number {
  return readdirSync(join(root, name), { recursive: true })
    .filter((entry) => String(entry).includes('.')).length;
}

mkdirSync(outputDir, { recursive: true });
copyTree('game');
copyTree('screenshots');
console.log(`handing in ${countFiles('game')} game files and ${countFiles('screenshots')} screenshots`);

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes) to ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`entry refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

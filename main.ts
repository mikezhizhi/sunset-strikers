// Sunset Strikers — the hand-in program for the best-soccer-game bounty.
// It copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with buildDossier, the kit's
// own dossier writer. Standard library only; Node 22 runs it as-is.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DossierError, buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const src = join(repoRoot, name);
  if (!existsSync(src)) throw new Error(`Sunset Strikers: missing ${name}/ in the repository`);
  cpSync(src, join(outDir, name), { recursive: true });
}

function main(): void {
  // The grader mounts /output itself (mode 0777, owned by root): our user
  // cannot remove, rename or chmod the mount point, so clear only the
  // entries inside it — never the directory itself.
  mkdirSync(outDir, { recursive: true });
  for (const entry of readdirSync(outDir)) {
    rmSync(join(outDir, entry), { recursive: true, force: true });
  }
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  // The grader reads /output as another user: pin the dossier world-readable
  // whatever the process umask is (copied game/screenshot files are already
  // mode 0444, their directories 0555).
  chmodSync(dossierPath, 0o644);
  if (!existsSync(join(outDir, 'game', 'index.html'))) {
    throw new Error('Sunset Strikers: game/index.html did not reach the output');
  }
  console.log(`Sunset Strikers: wrote ${outDir} (game/, screenshots/, dossier.json ${dossier.byteLength} bytes)`);
}

try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier: ${err.message}`);
    process.exit(1);
  }
  throw err;
}

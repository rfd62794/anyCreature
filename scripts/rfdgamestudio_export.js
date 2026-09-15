#!/usr/bin/env node
// rfdgamestudio_export.js — offline export from anyCreature to a target PNG path.
//
// Wraps engine/cli.js (compile) + harness/hero.mjs (render) and copies the
// final hero.png to an explicit target path. The target path is required —
// no default, no inference of which game or repo it belongs to.
//
// Usage:
//   node scripts/rfdgamestudio_export.js <spec.json> <target-png-path>
//
// The target path may point into a sibling repo's tree (e.g. RFDGameStudio's
// creatureArt fixtures directory). That's by design — these are sibling repos
// on the same machine. But the path is always explicit, never guessed.
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');

const [specPath, targetPngPath] = process.argv.slice(2);

if (!specPath || !targetPngPath) {
  console.error('Usage: node scripts/rfdgamestudio_export.js <spec.json> <target-png-path>');
  console.error('Both arguments are required — no defaults, no inference.');
  process.exit(2);
}

if (!fs.existsSync(specPath)) {
  console.error(`Spec file not found: ${specPath}`);
  process.exit(1);
}

const repoRoot = path.resolve(__dirname, '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'acs_export_'));
const tmpGlb = path.join(tmpDir, 'model.glb');
const tmpRenderDir = path.join(tmpDir, 'render');

function run(cmd, label) {
  console.log(`[${label}] ${cmd}`);
  execSync(cmd, { cwd: repoRoot, stdio: 'inherit' });
}

// Step 1: compile spec to GLB
run(`node engine/cli.js "${specPath}" "${tmpGlb}"`, 'compile');

if (!fs.existsSync(tmpGlb)) {
  console.error(`Compile failed — no GLB at ${tmpGlb}`);
  process.exit(1);
}

// Step 2: render hero PNG
run(`node harness/hero.mjs "${tmpGlb}" "${tmpRenderDir}"`, 'render');

const heroPng = path.join(tmpRenderDir, 'hero.png');
if (!fs.existsSync(heroPng)) {
  console.error(`Render failed — no hero.png at ${heroPng}`);
  process.exit(1);
}

// Step 3: copy to the explicit target path
const targetDir = path.dirname(targetPngPath);
fs.mkdirSync(targetDir, { recursive: true });
fs.copyFileSync(heroPng, targetPngPath);

const size = fs.statSync(targetPngPath).size;
console.log(`[done] ${targetPngPath} (${size} bytes)`);

// Cleanup tmp
try {
  fs.rmSync(tmpDir, { recursive: true });
} catch (e) {
  // non-fatal
}

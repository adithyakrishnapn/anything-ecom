import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = process.argv[2];
if (arg && arg !== 'ai') {
  console.error(`Unknown setup target "${arg}". Usage: pnpm setup ai`);
  process.exit(1);
}

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const venvDir = path.join(scriptDir, '.venv');
const modelsDir = path.join(scriptDir, 'models');
const reqFile = path.join(scriptDir, 'requirements.txt');
const isWin = process.platform === 'win32';

const venvPython = path.join(
  venvDir,
  isWin ? 'Scripts' : 'bin',
  isWin ? 'python.exe' : 'python'
);

function run(bin, args) {
  console.log(`\n> ${bin} ${args.join(' ')}`);
  execFileSync(bin, args, { stdio: 'inherit', cwd: scriptDir });
}

fs.mkdirSync(modelsDir, { recursive: true });

if (!fs.existsSync(venvPython)) {
  console.log(`Creating Python virtual environment in ${venvDir}...`);
  const basePython = isWin ? 'python' : 'python3';
  try {
    run(basePython, ['-m', 'venv', venvDir]);
  } catch {
    // fallback if `python` is used on Unix
    run('python', ['-m', 'venv', venvDir]);
  }
} else {
  console.log(`Using existing virtual environment: ${venvDir}`);
}

console.log('\nUpgrading pip...');
run(venvPython, ['-m', 'pip', 'install', '--upgrade', 'pip']);

console.log('\nInstalling AI server dependencies from requirements.txt...');
run(venvPython, ['-m', 'pip', 'install', '-r', reqFile]);

console.log('\nPixForge AI Server setup complete!');
console.log(`Local models folder (gitignored): ${modelsDir}`);
console.log('Start the server with: pnpm run ai');

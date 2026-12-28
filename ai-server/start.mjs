import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const venvDir = path.join(scriptDir, '.venv');
const modelsDir = path.join(scriptDir, 'models');
const isWin = process.platform === 'win32';

const venvPython = path.join(
  venvDir,
  isWin ? 'Scripts' : 'bin',
  isWin ? 'python.exe' : 'python'
);

if (!fs.existsSync(venvPython)) {
  console.error(
    `AI virtual environment not found at ${venvDir}.\nRun this first:\n  pnpm setup ai`
  );
  process.exit(1);
}

fs.mkdirSync(modelsDir, { recursive: true });

const port = process.env.AI_SERVER_PORT || '8090';
const host = process.env.AI_SERVER_HOST || '127.0.0.1';

console.log(`Starting PixForge AI Image Server on http://${host}:${port}`);
console.log(`Using venv Python: ${venvPython}`);
console.log(`Local models directory (gitignored): ${modelsDir}\n`);

const child = spawn(
  venvPython,
  ['-m', 'uvicorn', 'main:app', '--host', host, '--port', port, '--reload'],
  {
    cwd: scriptDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      U2NET_HOME: modelsDir,
      XDG_CACHE_HOME: modelsDir,
    },
  }
);

child.on('exit', (code) => {
  process.exit(code ?? 0);
});

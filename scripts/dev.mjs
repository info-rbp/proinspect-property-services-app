import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const appDir = resolve(root, 'apps/platform');
const viteBin = resolve(root, 'node_modules/vite/bin/vite.js');

const port = process.env.PORT || '3000';
const host = process.env.HOST || '0.0.0.0';

const child = spawn(process.execPath, [viteBin, '--host', host, '--port', port], {
  cwd: appDir,
  stdio: 'inherit',
  env: process.env,
});

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    if (!child.killed) child.kill(signal);
  });
}

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 0);
});

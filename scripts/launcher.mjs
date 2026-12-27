import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const serverDir = path.join(rootDir, 'server');
const clientDir = path.join(rootDir, 'client');

const mode = process.argv[2] === 'preview' ? 'preview' : 'dev';

const serverArgs = mode === 'dev' ? ['--watch', 'src/index.js'] : ['src/index.js'];
const clientArgs =
  mode === 'dev'
    ? ['./node_modules/vite/bin/vite.js', '--host', '0.0.0.0']
    : ['./node_modules/vite/bin/vite.js', 'preview', '--host', '0.0.0.0', '--port', '4173'];

const serverProc = spawn(process.execPath, serverArgs, {
  cwd: serverDir,
  stdio: 'inherit',
});

const clientProc = spawn(process.execPath, clientArgs, {
  cwd: clientDir,
  stdio: 'inherit',
});

function shutdown(code = 0) {
  serverProc.kill();
  clientProc.kill();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

serverProc.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

clientProc.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

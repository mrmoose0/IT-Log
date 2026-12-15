import { spawn } from 'node:child_process';

const isWindows = process.platform === 'win32';
const npxCmd = isWindows ? 'npx.cmd' : 'npx';

const server = spawn(npxCmd, ['tsx', 'watch', 'server/index.ts'], {
  stdio: 'inherit',
  shell: isWindows,
});

const client = spawn(npxCmd, ['vite'], {
  stdio: 'inherit',
  shell: isWindows,
});

function shutdown(signal) {
  if (!server.killed) server.kill(signal);
  if (!client.killed) client.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

server.on('exit', (code) => {
  if (code !== null && code !== 0) {
    console.error(`Server exited with code ${code}`);
  }
});

client.on('exit', (code) => {
  if (code !== null && code !== 0) {
    console.error(`Vite exited with code ${code}`);
  }
  shutdown('SIGTERM');
});

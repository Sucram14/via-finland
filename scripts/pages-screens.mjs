import { spawn } from 'node:child_process';
// Run with a fresh Pages production build. Uses deterministic map fallback for captures.
const child = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', '--config', 'web/playwright.config.ts', '--grep', 'home works|place suggestions'], { stdio: 'inherit', env: { ...process.env, VIA_SCREENSHOTS: '1' } });
child.on('exit', code => { process.exitCode = code || 0; });

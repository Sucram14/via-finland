import { build } from 'esbuild';
import { cp, mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const test = process.argv.includes('--test');
const out = test ? '.test-build' : 'dist/server';
await mkdir(out, { recursive: true });
await build({
  entryPoints: [test ? 'tests/entry.ts' : 'worker/index.ts'], outfile: `${out}/index.mjs`, bundle: true,
  format: 'esm', platform: 'browser', target: 'es2022', minify: !test,
  alias: {
    '@': resolve('vendor'),
    ...(test ? { 'cloudflare:workers': resolve('tests/bindings.ts') } : {}),
  },
  external: test ? [] : ['cloudflare:workers'],
});
if (!test) {
  await cp('dist/server/index.mjs', 'dist/server/index.js');
  await mkdir('dist/.openai', { recursive: true });
  await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
  const source = await readFile('dist/server/index.js', 'utf8');
  if (!source.includes('cloudflare:workers') || !source.includes('fetch')) throw new Error('Invalid Worker artifact.');
}

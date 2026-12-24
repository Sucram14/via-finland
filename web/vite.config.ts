import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { readdir, readFile, writeFile } from 'node:fs/promises';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  plugins: [{
    name: 'via-offline-assets',
    async closeBundle() {
      const output = new URL('../dist-pages/', import.meta.url);
      const assets = (await readdir(new URL('assets/', output))).map(name => './assets/' + name);
      const sw = new URL('sw.js', output);
      await writeFile(sw, (await readFile(sw, 'utf8')).replace("'__VIA_PRECACHE__'", assets.map(name => JSON.stringify(name)).join(',')));
    },
  }],
  build: {
    outDir: '../dist-pages', emptyOutDir: true,
  },
});

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const entry = path.join(repoRoot, 'client', 'src', 'index.ts');
const outfile = path.join(repoRoot, 'src', 'game', 'modules', 'net_server.js');

await esbuild.build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2020',
  external: ['./net_engine.js', 'three'],
  minify: false,
  legalComments: 'none',
  banner: {
    js: '/* CRAZY PING PONG · MOD90 · net_server.js (generado desde /client — NO editar) */',
  },
});

console.log('✓ Generado', outfile);

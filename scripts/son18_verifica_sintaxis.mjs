#!/usr/bin/env node
/* SON18 · verifica la sintaxis JS de TODOS los bloques <script> inline de
 * game.html (node --check por bloque, en ficheros temporales .mjs). */
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const html = readFileSync('/home/z/my-project/public/game.html', 'utf-8');
const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
let m, i = 0, fails = 0, checked = 0;
while ((m = re.exec(html)) !== null) {
  const code = m[1];
  if (!code.trim()) continue;
  i++;
  const tmp = `/tmp/_son18_check_${i}.mjs`;
  writeFileSync(tmp, code);
  try {
    execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' });
    checked++;
  } catch (e) {
    fails++;
    const out = (e.stderr || e.stdout || '').toString().split('\n').slice(0, 6).join('\n');
    console.error(`✗ bloque #${i} (${code.length} chars):\n${out}`);
  }
  unlinkSync(tmp);
}
console.log(`· bloques <script> inline: ${i} · verificados OK: ${checked} · fallos: ${fails}`);
process.exit(fails ? 1 : 0);

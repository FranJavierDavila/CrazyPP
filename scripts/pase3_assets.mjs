// Pase 3: cruza los subdirectorios literales de game.html contra todos los
// nombres de fichero + series numeradas, y valida por HTTP (200 = guardar).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const SITE = "https://crazypp-avt2-gs0b.zai-ai.site";
const OUT = "/home/z/my-project/CrazyPP/public";
const game = await readFile(join(OUT, "game.html"), "utf8");

// subdirectorios literales bajo assets/ (cualquier profundidad)
const dirs = new Set([...game.matchAll(/["']((?:assets|\/assets)\/[A-Za-z0-9_\-]+(?:\/[A-Za-z0-9_\-]+)*\/)["']/g)].map(m => "/" + m[1].replace(/^\//, "")));
// nombres de fichero (bases) en todo el HTML
const bases = new Set([...game.matchAll(/[A-Za-z0-9_\-]+\.(?:png|jpg|jpeg|webp|gif|glb|mp3|wav|ogg|json|mp4)/g)].map(m => m[0]));
const cands = new Set();
for (const d of dirs) for (const b of bases) cands.add(d + b);
// series numeradas en cada dir
for (const d of dirs) {
  for (let i = 0; i <= 40; i++) for (const pre of ["b", "f", "btn_", "icono_", "", "marco"]) cands.add(`${d}${pre}${i}.png`);
}
// pista / partido: texturas típicas de pista
for (const b of ["frente.jpg","suelo.jpg","techo.jpg","derecha.jpg","izquierda.jpg","fondo.jpg","mesa.jpg","red.jpg","pista.jpg"]) {
  cands.add(`/assets/pista/${b}`);
  cands.add(`/assets/pista/texturas/${b}`);
}
const list = [...cands];
console.log(`candidatos: ${list.length} (dirs ${dirs.size} × bases ${bases.size})`);

let saved = 0, bytes = 0;
async function pool(paths, n = 12) {
  const it = [...paths];
  await Promise.all(Array.from({ length: n }, async () => {
    while (it.length) {
      const p = it.shift();
      try {
        const r = await fetch(SITE + encodeURI(p));
        if (!r.ok) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        const dest = join(OUT, p.replace(/^\/+/, ""));
        await mkdir(dirname(dest), { recursive: true });
        await writeFile(dest, buf);
        saved++; bytes += buf.length;
      } catch {}
    }
  }));
}
await pool(list);
console.log(`nuevos: ${saved} (${(bytes / 1048576).toFixed(1)} MB)`);

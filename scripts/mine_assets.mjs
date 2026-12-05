// Minador de rutas construidas dinámicamente: recupera pares
// prefijo+"/" + nombre+".ext" de las concatenaciones del JS del juego
// y valida cada candidato contra el sitio publicado.
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { dirname, join, relative } from "node:path";

const SITE = "https://crazypp-avt2-gs0b.zai-ai.site";
const OUT = resolvePublic();
function resolvePublic() { return "/home/z/my-project/CrazyPP/public"; }

const EXTS = "png|jpg|jpeg|webp|gif|glb|gltf|mp3|wav|ogg|m4a|mp4|webm|json|js|mjs|css|webmanifest|txt|xml|ico|svg|map";
const TEXTY = new Set(["html","htm","js","mjs","json","css","webmanifest","txt","xml","map"]);

async function listFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...await listFiles(p));
    else out.push(p);
  }
  return out;
}

const candidates = new Set();
const rooms = new Set(["neon","observatorio","cabana","dojo","arcano","rascacielos"]);

function extract(text) {
  // 1) literales completos assets/...ext
  const lit = text.match(new RegExp(`assets\\/[\\w.\\-]+(?:\\/[\\w.\\-]+)*\\.(?:${EXTS})`, "g")) || [];
  for (const p of lit) if (!p.includes("${")) candidates.add("/" + p);
  // 2) prefijos+"/" + var + ".ext"  →  dir + fichero
  const chain = new RegExp(
    `["']([\\w.\\-]+(?:\\/[\\w.\\-]+)*\\/)["']\\s*\\+\\s*[^+]{1,80}?\\+\\s*["']([\\w\\-.]+\\.(?:${EXTS}))["']`, "g");
  let m;
  while ((m = chain.exec(text)) !== null) {
    candidates.add("/" + m[1] + m[2]);
    // variantes: el nombre puede llevar subcarpeta intermedia
    candidates.add("/" + m[1] + "a/" + m[2]); // placeholder descartable, solo si 200
  }
  // 3) prefijo sin assets: salas dinámicas "assets/hall/" + sala + "/frente.jpg"
  const roomTpl = new RegExp(`["'](assets\\/[\\w.\\-]+\\/)["']\\s*\\+\\s*[\\w.$\\[\\]"']{1,40}\\s*\\+\\s*["']\\/?([\\w\\-]+)\\/([\\w\\-]+\\.(?:${EXTS}))["']`, "g");
  while ((m = roomTpl.exec(text)) !== null) rooms.add(m[2]);
  // 4) nombres de sala sueltos
  const reId = /["']([a-z0-9_]{3,24})["']/g;
  while ((m = reId.exec(text)) !== null) rooms.add(m[1]);
}

const done = new Set();
let saved = 0, savedBytes = 0;
const savedPaths = [];

async function tryFetch(p, saveIt) {
  try {
    const r = await fetch(SITE + encodeURI(p));
    if (!r.ok) return false;
    const buf = Buffer.from(await r.arrayBuffer());
    if (saveIt) {
      const dest = join(OUT, p.replace(/^\/+/, ""));
      await mkdir(dirname(dest), { recursive: true });
      await writeFile(dest, buf);
      saved++; savedBytes += buf.length; savedPaths.push(p);
      done.add(p);
      const ext = p.split(".").pop().toLowerCase();
      if (TEXTY.has(ext) && buf.length < 8_000_000) extract(buf.toString("utf8"));
    }
    return true;
  } catch { return false; }
}

// corpus: ficheros ya descargados en el espejo
for (const f of await listFiles(OUT)) {
  const ext = f.split(".").pop().toLowerCase();
  if (!TEXTY.has(ext)) continue;
  if (f.includes("vendor" + "/three" + "/build")) continue; // ruido de three.js
  try { extract(await readFile(f, "utf8")); } catch {}
}

// fuerza bruta de salas × plantillas estándar
const hallFiles = ["frente.jpg","suelo.jpg","techo.jpg","derecha.jpg","izquierda.jpg","fondo.jpg","arade.mp3"];
for (const r of [...rooms]) {
  for (const f of hallFiles) candidates.add(`/assets/hall/${r}/${f}`);
  candidates.add(`/assets/hall/${r}/${r}.mp3`);
}

const all = [...candidates];
console.log(`candidatos: ${all.length}`);
// validación en lotes con concurrencia limitada
async function pool(paths, n = 10) {
  const it = [...paths];
  await Promise.all(Array.from({ length: n }, async () => {
    while (it.length) {
      const p = it.shift();
      if (done.has(p)) continue;
      if (p.includes("/a/")) { // variante placeholder: validar sin guardar doble
        if (await tryFetch(p, true)) continue;
        continue;
      }
      await tryFetch(p, true);
    }
  }));
}
for (let round = 1; round <= 5; round++) {
  const batch = [...candidates].filter(p => !done.has(p));
  if (!batch.length) break;
  console.log(`ronda ${round}: ${batch.length} candidatos por validar`);
  await pool(batch.slice(0, 20000));
  for (const r of rooms) for (const f of hallFiles) candidates.add(`/assets/hall/${r}/${f}`);
}
console.log(`nuevos ficheros guardados: ${saved} (${(savedBytes / 1048576).toFixed(1)} MB)`);

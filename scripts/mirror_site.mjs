// Espeja el sitio publicado (juego estático) a CrazyPP/public/
// Fuentes de candidatos: semillas conocidas + refs extraídas de cada fichero
// descargado (html/js/json/css/webmanifest) + fuerza bruta de salas del hall.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const SITE = "https://crazypp-avt2-gs0b.zai-ai.site";
const OUT = resolve("/home/z/my-project/CrazyPP/public");

const EXTS = new Set(["glb","gltf","jpg","jpeg","png","webp","gif","mp3","wav","ogg","m4a","mp4","webm","json","js","mjs","css","html","htm","webmanifest","txt","xml","ico","woff","woff2","ttf","map"]);
const TEXTY = new Set(["html","htm","js","mjs","json","css","webmanifest","txt","xml","map"]);

const seeds = [
  "index.html","game.html","tv.html","telemetria.html","descarga.html","actualizar.html","novedades.html",
  "robots.txt","manifest.webmanifest","logo-192.png",
  "modules/audio_engine.js","modules/avatar_ik.js","modules/mocap_recorder.js","modules/net_engine.js","modules/physics_engine.js",
  "vendor/three/build/three.module.js","vendor/three/MANIFEST.json",
  "vendor/three/addons/loaders/GLTFLoader.js","vendor/three/addons/environments/RoomEnvironment.js","vendor/three/addons/utils/BufferGeometryUtils.js",
  "vendor/socket.io.min.js","vendor/socket.io.min.js.map",
  "sdk/champ_sdk.js",
  "assets/avatares/basico.glb","assets/pala/pala.glb","assets/pala/pala_pro.glb",
  "assets/intro.mp4","assets/audio/voz_en.json","assets/audio/voz_es.json",
  "assets/championships/superpoder.webp","assets/championships/reloj.png","assets/championships/pistol.glb",
  "assets/hall/frente.jpg","assets/hall/suelo.jpg","assets/hall/techo.jpg","assets/hall/derecha.jpg","assets/hall/izquierda.jpg","assets/hall/fondo.jpg",
  "assets/hall/arcano.png","assets/hall/arcano.mp3","assets/hall/candado.png",
];
// salas conocidas del hall × plantillas de ficheros + mp3 propio
const hallRooms = ["neon","observatorio","cabana","dojo","arcano","rascacielos"];
const hallFiles = ["frente.jpg","suelo.jpg","techo.jpg","derecha.jpg","izquierda.jpg","fondo.jpg"];
for (const r of hallRooms) {
  for (const f of hallFiles) seeds.push(`assets/hall/${r}/${f}`);
  seeds.push(`assets/hall/${r}/${r}.mp3`);
}
seeds.push("assets/hall/neon/arcade.mp3");

const queue = new Set(seeds.map(p => "/" + p.replace(/^\/+/, "")));
const done = new Set();
let okCount = 0, failCount = 0, totalBytes = 0;
const okPaths = [], failPaths = [];
const roomNames = new Set();

function extractRefs(text, fromPath) {
  const found = new Set();
  // tokens tipo ruta con extensión conocida (entre comillas, no plantillas)
  const re = /["'()`]((\/?[\w.\-@]+(?:\/[\w.\-@{}$]+)*\.(?:glb|gltf|jpg|jpeg|png|webp|gif|mp3|wav|ogg|m4a|mp4|webm|json|js|mjs|css|html|htm|webmanifest|txt|xml|ico|woff2|woff|ttf|map))(?:\?[\w=&.-]+)?)["'()`]/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    let p = m[1].split("?")[0];
    if (p.includes("${") || p.includes("{")) continue;
    if (!p.startsWith("/")) {
      // relativo respecto al directorio del fichero origen
      const baseDir = fromPath.replace(/\/[^/]*$/, "");
      p = (baseDir + "/" + p).replace(/\/+/g, "/");
    }
    found.add(p.replace(/\/+/g, "/"));
  }
  // nombres de sala (identificadores cortos) para fuerza bruta del hall
  const reId = /["']([a-z0-9_]{3,20})["']/g;
  while ((m = reId.exec(text)) !== null) roomNames.add(m[1]);
  return found;
}

async function fetchOne(p) {
  try {
    const r = await fetch(SITE + encodeURI(p));
    if (!r.ok) { failCount++; failPaths.push(p); return null; }
    const buf = Buffer.from(await r.arrayBuffer());
    totalBytes += buf.length;
    okCount++; okPaths.push(p);
    const dest = join(OUT, p.replace(/^\/+/, ""));
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, buf);
    done.add(p);
    const ext = p.split(".").pop().toLowerCase();
    if (TEXTY.has(ext) && buf.length < 8_000_000) {
      for (const ref of extractRefs(buf.toString("utf8"), p)) {
        if (!done.has(ref) && !queue.has(ref)) queue.add(ref);
      }
    }
    return buf.length;
  } catch { failCount++; failPaths.push(p); return null; }
}

async function pool(paths, n = 8) {
  const it = [...paths];
  const workers = Array.from({ length: n }, async () => {
    while (it.length) { await fetchOne(it.shift()); }
  });
  await Promise.all(workers);
}

for (let round = 1; round <= 6; round++) {
  const batch = [...queue].filter(p => !done.has(p));
  if (!batch.length) break;
  console.log(`ronda ${round}: ${batch.length} candidatos`);
  await pool(batch);
  // fuerza bruta de salas nuevas descubiertas por ronda
  for (const r of roomNames) {
    for (const f of hallFiles) {
      const p = `/assets/hall/${r}/${f}`;
      if (!done.has(p) && !queue.has(p)) queue.add(p);
    }
  }
}
console.log(`OK: ${okCount} ficheros, ${(totalBytes / 1048576).toFixed(1)} MB · fallos: ${failCount}`);
console.log("directorios con contenido:", [...new Set(okPaths.map(p => p.split("/").slice(1, 3).join("/")))].sort().join(", "));

#!/usr/bin/env node
/**
 * Pipeline reproducible de staging y optimización de activos reales para CrazyPP Hub.
 * NUNCA modifica los archivos originales de CrazyPP ni ESQUELETOS.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HUB_ROOT = path.resolve(__dirname, "..");
const CRAZYPP_ROOT = path.resolve(HUB_ROOT, "..");
const WORKSPACE_ROOT = path.resolve(CRAZYPP_ROOT, "..");
const PUBLIC_DIR = path.join(HUB_ROOT, "public");

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function pad4(n) {
  return (n + 3) & ~3;
}

async function optimizeCharacterGlb(srcRel, destRel) {
  const srcPath = path.resolve(WORKSPACE_ROOT, srcRel);
  const outPath = path.resolve(PUBLIC_DIR, destRel);
  ensureDir(path.dirname(outPath));

  if (!fs.existsSync(srcPath)) {
    console.warn(`[SKIP] Modelo origen no encontrado: ${srcPath}`);
    return;
  }

  const raw = fs.readFileSync(srcPath);
  const magic = raw.readUInt32LE(0);
  const version = raw.readUInt32LE(4);
  if (magic !== 0x46546c67 || version !== 2) {
    throw new Error(`El archivo ${srcRel} no es un glTF 2.0 binario válido.`);
  }

  // Leer chunks JSON y BIN
  let offset = 12;
  let jsonBuf = null;
  let binBuf = null;

  while (offset < raw.length) {
    const chunkLen = raw.readUInt32LE(offset);
    const chunkType = raw.readUInt32LE(offset + 4);
    const chunkData = raw.subarray(offset + 8, offset + 8 + chunkLen);
    if (chunkType === 0x4e4f534a) {
      jsonBuf = chunkData;
    } else if (chunkType === 0x004e4942) {
      binBuf = chunkData;
    }
    offset += 8 + chunkLen;
  }

  if (!jsonBuf || !binBuf) {
    throw new Error("maquina.glb no contiene los chunks JSON y BIN esperados.");
  }

  const gltf = JSON.parse(jsonBuf.toString("utf8"));
  const imageByBv = new Map();
  if (Array.isArray(gltf.images)) {
    gltf.images.forEach((img, idx) => {
      if (typeof img.bufferView === "number") {
        imageByBv.set(img.bufferView, { img, idx });
      }
    });
  }

  const newChunks = [];
  let cursor = 0;

  for (let i = 0; i < gltf.bufferViews.length; i++) {
    const bv = gltf.bufferViews[i];
    const start = bv.byteOffset ?? 0;
    const origSlice = binBuf.subarray(start, start + bv.byteLength);
    let finalSlice = Buffer.from(origSlice);

    if (imageByBv.has(i)) {
      const { img, idx } = imageByBv.get(i);
      const label = String(img.name || `image_${idx}`);
      const isNormal = /normal/i.test(label);

      const pipeline = sharp(origSlice).resize(1024, 1024, {
        fit: "inside",
        withoutEnlargement: true,
      });

      if (isNormal) {
        finalSlice = await pipeline
          .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
          .toBuffer();
      } else {
        finalSlice = await pipeline
          .jpeg({ quality: 86, mozjpeg: true })
          .toBuffer();
      }
      img.mimeType = "image/jpeg";
      console.log(
        `  [Maquina GLB] Textura ${idx} (${label}): ${(origSlice.length / 1024).toFixed(0)} KB -> ${(finalSlice.length / 1024).toFixed(0)} KB`
      );
    }

    const paddedLen = pad4(finalSlice.length);
    const paddedBuf =
      paddedLen === finalSlice.length
        ? finalSlice
        : Buffer.concat([finalSlice, Buffer.alloc(paddedLen - finalSlice.length)]);

    bv.byteOffset = cursor;
    bv.byteLength = finalSlice.length;
    newChunks.push(paddedBuf);
    cursor += paddedLen;
  }

  const newBin = Buffer.concat(newChunks);
  if (Array.isArray(gltf.buffers) && gltf.buffers[0]) {
    gltf.buffers[0].byteLength = newBin.length;
  }

  const jsonRaw = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPaddedLen = pad4(jsonRaw.length);
  const jsonPadded =
    jsonPaddedLen === jsonRaw.length
      ? jsonRaw
      : Buffer.concat([jsonRaw, Buffer.alloc(jsonPaddedLen - jsonRaw.length, 0x20)]);

  const totalLen = 12 + 8 + jsonPadded.length + 8 + newBin.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonPadded.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4);

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(newBin.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);

  const finalGlb = Buffer.concat([header, jsonHeader, jsonPadded, binHeader, newBin]);
  fs.writeFileSync(outPath, finalGlb);

  const nodeNames = (gltf.nodes || []).map((n) => n.name || "");
  const mixamoCount = nodeNames.filter((n) => n.startsWith("mixamorig:")).length;
  const hasSocket = nodeNames.includes("PaddleSocket");

  console.log(
    `[OK] ${destRel} generado: ${(raw.length / 1024 / 1024).toFixed(2)} MB -> ${(finalGlb.length / 1024 / 1024).toFixed(2)} MB (${nodeNames.length} nodos, ${mixamoCount} mixamorig, PaddleSocket=${hasSocket})`
  );
}

function copyStatic(srcRel, destRel) {
  const src = path.resolve(WORKSPACE_ROOT, srcRel);
  const dest = path.resolve(PUBLIC_DIR, destRel);
  ensureDir(path.dirname(dest));
  if (!fs.existsSync(src)) {
    throw new Error(`Activo origen no encontrado: ${src}`);
  }
  fs.copyFileSync(src, dest);
  console.log(`[COPY] ${destRel} (${(fs.statSync(dest).size / 1024).toFixed(1)} KB)`);
}

async function optimizeImage(srcRel, destRel, opts) {
  const src = path.resolve(WORKSPACE_ROOT, srcRel);
  const dest = path.resolve(PUBLIC_DIR, destRel);
  ensureDir(path.dirname(dest));
  if (!fs.existsSync(src)) {
    throw new Error(`Imagen origen no encontrada: ${src}`);
  }
  let pipe = sharp(src).resize(opts.width, opts.height ?? opts.width, {
    fit: "inside",
    withoutEnlargement: true,
  });
  if (opts.format === "jpeg") {
    pipe = pipe.jpeg({ quality: opts.quality ?? 84, mozjpeg: true });
  } else {
    pipe = pipe.png({ compressionLevel: 9, adaptiveFiltering: true });
  }
  await pipe.toFile(dest);
  console.log(`[IMG]  ${destRel} (${(fs.statSync(dest).size / 1024).toFixed(1)} KB)`);
}

async function main() {
  console.log("=== CrazyPP Hub · Sincronización y optimización de activos ===");
  await optimizeCharacterGlb("ESQUELETOS/Personajes/maquina.glb", "assets/models/maquina_hub.glb");

  // Avatares adicionales optimizados para CrazyPP Live 3D Broadcast
  await optimizeCharacterGlb("ESQUELETOS/Personajes/Clown.glb", "assets/avatars/clown_hub.glb");
  await optimizeCharacterGlb("ESQUELETOS/Personajes/Wizard.glb", "assets/avatars/wizard_hub.glb");
  await optimizeCharacterGlb("ESQUELETOS/Personajes/astro.glb", "assets/avatars/astro_hub.glb");
  await optimizeCharacterGlb("ESQUELETOS/Personajes/forajido.glb", "assets/avatars/forajido_hub.glb");
  copyStatic("CrazyPP/public/assets/avatares/basico.glb", "assets/avatars/basico.glb");
  copyStatic("CrazyPP/public/assets/avatares/b_female.glb", "assets/avatars/b_female.glb");

  // Modelos, mocap, marca y fuente
  copyStatic("CrazyPP/public/assets/avatares/mocap/basico_idle.glb", "assets/mocap/basico_idle.glb");
  copyStatic("CrazyPP/public/assets/pala/pala_pro.glb", "assets/models/pala_pro.glb");
  copyStatic("CrazyPP/public/logo.svg", "assets/brand/logo.svg");
  copyStatic("CrazyPP/public/logo-192.png", "assets/brand/logo-192.png");
  copyStatic("CrazyPP/public/logo-512.png", "assets/brand/logo-512.png");
  copyStatic("fuentes/Outfit/Outfit-VariableFont_wght.ttf", "fonts/Outfit-VariableFont_wght.ttf");

  // Expresiones Droide (fallback 2D + showcase)
  await optimizeImage("Droide/droide_idle.jpg", "assets/droide/droide_idle.jpg", { width: 900, format: "jpeg", quality: 82 });
  await optimizeImage("Droide/droide_focused.jpg", "assets/droide/droide_focused.jpg", { width: 900, format: "jpeg", quality: 82 });
  await optimizeImage("Droide/droide_victory.jpg", "assets/droide/droide_victory.jpg", { width: 900, format: "jpeg", quality: 82 });

  // Logo principal del juego (con transparencia) y fondo atmosférico del Hall
  await optimizeImage("CrazyPP/public/assets/ui/UI_Default/Main/Logo.png", "assets/brand/logo_main.png", { width: 1024, height: 1024, format: "png" });
  await optimizeImage("CrazyPP/public/assets/hall/frente.jpg", "assets/brand/hall_backdrop.jpg", { width: 1280, height: 1280, format: "jpeg", quality: 76 });

  // Preview de club + sede 3D real del club (CLUB.glb) + estandartes de guerra
  await optimizeImage("CLANES/Clan1_ejemplo.png", "assets/clubs/clan_preview.jpg", { width: 900, format: "jpeg", quality: 84 });
  copyStatic("CrazyPP/public/assets/club/CLUB.glb", "assets/club/CLUB.glb");
  copyStatic("CrazyPP/public/assets/club/Estandarte.glb", "assets/club/Estandarte.glb");
  copyStatic("CrazyPP/public/assets/club/estandarte_azul.png", "assets/clubs/estandarte_azul.png");
  copyStatic("CrazyPP/public/assets/club/estandarte_rojo.png", "assets/clubs/estandarte_rojo.png");

  // Retratos de rivales
  for (const rival of ["maquina", "clown", "wizard", "forajido", "zombi", "astro"]) {
    await optimizeImage(
      `ESQUELETOS/avatares/avt_${rival}.png`,
      `assets/rivals/avt_${rival}.png`,
      { width: 384, height: 384, format: "png" }
    );
  }

  console.log("=== Activos sincronizados correctamente ===");
}

main().catch((err) => {
  console.error("[ERROR sync-assets]", err);
  process.exit(1);
});

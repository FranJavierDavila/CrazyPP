#!/usr/bin/env node
/**
 * Copia `.next/static` y `public` dentro de `.next/standalone` para ejecutar
 * Next.js standalone sin watchers de archivos (ideal en unidades de red SMB).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HUB_ROOT = path.resolve(__dirname, "..");
const STANDALONE_DIR = path.join(HUB_ROOT, ".next", "standalone");

function copyDir(src, dest) {
  if (!fs.existsSync(src)) {
    throw new Error(`No existe el directorio origen: ${src}`);
  }
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true, force: true });
}

export function prepareStandalone() {
  const serverEntry = path.join(STANDALONE_DIR, "server.js");
  if (!fs.existsSync(serverEntry)) {
    throw new Error(
      "No se encontró .next/standalone/server.js. Ejecuta primero la compilación (next build)."
    );
  }

  copyDir(
    path.join(HUB_ROOT, ".next", "static"),
    path.join(STANDALONE_DIR, ".next", "static")
  );
  copyDir(
    path.join(HUB_ROOT, "public"),
    path.join(STANDALONE_DIR, "public")
  );

  const glbCheck = path.join(
    STANDALONE_DIR,
    "public",
    "assets",
    "models",
    "maquina_hub.glb"
  );
  const sizeKb = fs.existsSync(glbCheck)
    ? (fs.statSync(glbCheck).size / 1024).toFixed(0)
    : "MISSING";

  console.log(
    `[OK] Standalone listo en ${STANDALONE_DIR} (maquina_hub.glb: ${sizeKb} KB)`
  );
  return serverEntry;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  prepareStandalone();
}

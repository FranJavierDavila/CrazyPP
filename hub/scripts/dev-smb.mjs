#!/usr/bin/env node
/**
 * Modo desarrollo con polling para unidades de red SMB (evita Watchpack Error: UNKNOWN, watch).
 */
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HUB_ROOT = path.resolve(__dirname, "..");
const nextBin = path.join(HUB_ROOT, "node_modules", "next", "dist", "bin", "next");
const port = process.env.PORT || "3001";

console.log(`Iniciando CrazyPP Hub (dev con polling SMB) en http://localhost:${port} ...`);

const child = spawn(process.execPath, [nextBin, "dev", "--webpack", "-p", port], {
  cwd: HUB_ROOT,
  stdio: "inherit",
  env: {
    ...process.env,
    WATCHPACK_POLLING: "true",
    CHOKIDAR_USEPOLLING: "true",
  },
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});

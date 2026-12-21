#!/usr/bin/env node
/**
 * Arranca CrazyPP Hub usando el build standalone (sin Watchpack ni fs.watch,
 * 100 % compatible con carpetas en red SMB como Y:\).
 */
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { prepareStandalone } from "./prepare-standalone.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HUB_ROOT = path.resolve(__dirname, "..");

const serverEntry = prepareStandalone();
const port = process.env.PORT || "3001";
const hostname = process.env.HOSTNAME || "0.0.0.0";

console.log(`Iniciando CrazyPP Hub en http://localhost:${port} ...`);

const child = spawn(process.execPath, [serverEntry], {
  cwd: HUB_ROOT,
  stdio: "inherit",
  env: {
    ...process.env,
    PORT: port,
    HOSTNAME: hostname,
  },
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});

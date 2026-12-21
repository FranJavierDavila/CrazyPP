/**
 * Cargador Node-only de los módulos canónicos del juego (`physics_engine.js`,
 * `net_engine.js`, `c02_cfg_escena.js`, `c06_logros_stats_ia_rival.js`)
 * usando `pathToFileURL` (seguro en rutas UNC/Windows y Linux) y una sola
 * instancia de Three.js (`shared/three.mjs`).
 */
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { LegacyBundle } from './legacy.d.js';

let cachedPromise: Promise<LegacyBundle> | null = null;
let cachedRoot: string | null = null;

function resolveRepoRoot(explicitRoot?: string): string {
  if (explicitRoot) return path.resolve(explicitRoot);
  if (process.env.LEGACY_ROOT) return path.resolve(process.env.LEGACY_ROOT);
  const here = path.dirname(fileURLToPath(import.meta.url));
  // shared/src -> repoRoot (en local) o dist/shared/src -> server -> repoRoot
  let dir = here;
  for (let i = 0; i < 6; i++) {
    if (existsSync(path.join(dir, 'src', 'game', 'modules', 'physics_engine.js'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(here, '..', '..');
}

export async function loadLegacy(opts?: { root?: string }): Promise<LegacyBundle> {
  const root = resolveRepoRoot(opts?.root);
  if (cachedPromise && cachedRoot === root) {
    return cachedPromise;
  }
  cachedRoot = root;

  cachedPromise = (async () => {
    const g = globalThis as Record<string, unknown>;
    if (typeof g.T !== 'function') {
      g.T = (k: string) => k;
    }
    if (!g.__ppLang) {
      g.__ppLang = 'es';
    }

    const threeCandidates = [
      path.join(root, 'shared', 'three.mjs'),
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'three.mjs'),
    ];
    const threeFound = threeCandidates.find((p) => existsSync(p));
    const threeSpec = threeFound ? pathToFileURL(threeFound).href : 'three';
    const physPath = path.join(root, 'src', 'game', 'modules', 'physics_engine.js');
    const netPath = path.join(root, 'src', 'game', 'modules', 'net_engine.js');
    const c02Path = path.join(root, 'src', 'game', 'core', 'c02_cfg_escena.js');
    const c06Path = path.join(root, 'src', 'game', 'core', 'c06_logros_stats_ia_rival.js');

    let THREE: any;
    try {
      THREE = await import(threeSpec);
    } catch (err) {
      throw new Error(
        `No se pudo cargar three desde ${threeSpec}. Verifica que 'three' está instalado en node_modules: ${(err as Error).message}`,
      );
    }

    const [phys, net, c02, c06] = await Promise.all([
      import(pathToFileURL(physPath).href),
      import(pathToFileURL(netPath).href),
      import(pathToFileURL(c02Path).href),
      import(pathToFileURL(c06Path).href),
    ]);

    const T = g.T as (k: string) => string;
    phys.initPhysicsEngine({
      DIMS: c02.DIMS,
      SERVE_TUNE: c02.SERVE_TUNE,
      T,
    });
    net.initNetEngine({
      T,
      DIMS: c02.DIMS,
      mountQuatFor: c02.mountQuatFor,
      PALA_BLADE_Y: 0,
      PALA_GRIP_Y: 0,
      PALA_SCALE: 1,
      VERSION: '',
    });

    return {
      THREE,
      PPNET: net.PPNET,
      NetLink: net.NetLink,
      stepPhysics: phys.stepPhysics,
      DIMS: c02.DIMS,
      SERVE_TUNE: c02.SERVE_TUNE,
      Rules: c06.Rules,
      BOLA_ASPECTOS: c02.BOLA_ASPECTOS,
    };
  })();

  return cachedPromise;
}

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CLUB1 · fase 337 · parche de integración del CLUB real del dueño como
escenario social del Hall (doctrina AUD18-A: parche idéntico en ambos gemelos).

Anclas únicas por gemelo con asserts — aborta sin escribir si algo no cuadra.
Física c04/c05 y árbitro c06 INTACTOS: este parche sólo toca arte de
escenario (createHall), preset IBL/acústica y el SHELL del SW.

Uso: python3 scripts/club_integra.py
"""
import sys
from pathlib import Path

RAIZ = Path('/home/z/my-project/work/CrazyPP')
GAME = RAIZ / 'public/game.html'
C08 = RAIZ / 'src/game/core/c08_hall_hud.js'
IBL_MONO = RAIZ / 'public/game.html'
AUDIO_PUB = RAIZ / 'public/modules/audio_engine.js'
AUDIO_SRC = RAIZ / 'src/game/modules/audio_engine.js'
SW = RAIZ / 'public/sw.js'
C12 = RAIZ / 'src/game/core/c12_pingponggame.js'

BLOQUE_CLUB = """  /* =====================================================================
   * CLUB1 · fase 337 · EL CLUB REAL DEL DUEÑO COMO ESCENARIO SOCIAL
   * Encargo: «materiales realistas y un mayor realismo en general para que
   * parezca un entorno ultrarrealista, respetando lo que ya está creado».
   * Kill-switch: window.__PP_CLUB_TUNE.enabled = 0 → hall actual byte a
   * byte. Fallback suave: si el GLB no llega (offline, casco viejo), NADA
   * cambia (patrón createHall). Pipeline AAA-7: createOptimizedGLTFLoader
   * (meshopt + KTX2/Basis) + prepareBakedArenaScene (0 luces GLB, sin
   * sombras, aniso ≤ 4). El GLB llega optimizado (47,9 MB → 2,84 MB,
   * texturas ETC1S/UASTC 2048, geometría meshopt) a escala real
   * (14,0×4,49×12,0 m, suelo en y=0): se centra en la estancia (0,0,HALL.cz).
   * ===================================================================== */
  if (typeof window !== 'undefined') window.__PP_CLUB_TUNE = window.__PP_CLUB_TUNE || { enabled: 1, screens: 1, ocultarSala: 1, placas: 1 };
  const CLUB_TUNE = (typeof window !== 'undefined' && window.__PP_CLUB_TUNE) || null;
  if (CLUB_TUNE && CLUB_TUNE.enabled !== 0) {
    try {
      const clubLoader = createOptimizedGLTFLoader(
        (typeof window !== 'undefined' && window.__PP_GAME && window.__PP_GAME.renderer) ? window.__PP_GAME.renderer : null);
      clubLoader.load(
        'assets/club/CLUB.glb',
        (gltf) => {
          try {
            const clubAniso = (typeof hallAniso === 'number') ? hallAniso : 4;
            const prep = prepareBakedArenaScene(gltf.scene, { maxAniso: clubAniso });
            const club = prep && prep.root;
            if (!club) return;
            /* Disciplina AAA-4: el decorado NUNCA PBR — el GLB del dueño
             * trae metallic=1/roughness=1 (sin envMap renderiza NEGRO).
             * Downcast a Lambert conservando el albedo KTX2 y el alfa MASK
             * de LOGO/Player/HallOfFame (alphaTest 0.5). */
            const MASKAS = { 'LOGO': 1, 'Player': 1, 'HallOfFame': 1 };
            const clubPanels = [];
            club.traverse((o) => {
              if (o.isMesh && o.material && o.material.type === 'MeshStandardMaterial') {
                const old = o.material;
                if (old.name === 'Pantalla') {
                  o.material = new THREE.MeshBasicMaterial({ color: 0x0d1118, side: THREE.DoubleSide });
                  clubPanels.push(o);
                } else {
                  const mask = (old.alphaTest || 0) > 0 || MASKAS[old.name] !== undefined;
                  o.material = new THREE.MeshLambertMaterial({
                    map: old.map || null, color: 0xffffff,
                    alphaTest: mask ? 0.5 : 0,
                    side: (old.side !== undefined && old.side !== null) ? old.side : THREE.FrontSide,
                  });
                }
                o.castShadow = false; o.receiveShadow = false;
              }
            });
            /* Pantallas encendidas con contenido de la casa (canvas 100 %
             * vectorial, 0 KB en disco) — ESTRATEGIAS y RELAX. */
            if (CLUB_TUNE.screens !== 0) {
              const pantallasTxt = {
                Pantalla_Estrategias: ['ESTRATEGIAS DEL CLUB', 'SAQUE · GOLPE · EFECTO'],
                PantallaRelax: ['ZONA DE RELAX', 'DESCANSA · JUEGA · COMPITE'],
              };
              for (const pn of clubPanels) {
                try {
                  const nombre = (pn.parent && pn.parent.name) || pn.name || '';
                  const txt = pantallasTxt[nombre] || ['CLUB CRAZY PP', '· · ·'];
                  const cvP = hallCanvas(640, 840);
                  drawHallSign(cvP, txt[0], txt[1]);
                  const texP = new THREE.CanvasTexture(cvP);
                  try { texP.colorSpace = THREE.SRGBColorSpace; texP.anisotropy = 2; } catch (eTP0) { /* */ }
                  pn.material = new THREE.MeshBasicMaterial({ map: texP });
                  pn.material.needsUpdate = true;
                  /* Orientación honesta: si el frente del panel mira hacia
                   * FUERA del club, el texto se vería espejado desde dentro
                   * (hallado en PantallaRelax) → espejo horizontal del canvas. */
                  try {
                    pn.geometry.computeBoundingBox();
                    const bbP = pn.geometry.boundingBox;
                    const ejesP = [Math.abs(bbP.max.x - bbP.min.x), Math.abs(bbP.max.y - bbP.min.y), Math.abs(bbP.max.z - bbP.min.z)];
                    const ejeMin = ejesP.indexOf(Math.min(ejesP[0], ejesP[1], ejesP[2]));
                    pn.updateWorldMatrix(true, false);
                    const nMat = new THREE.Matrix3().getNormalMatrix(pn.matrixWorld);
                    /* la normal GLTF del exportador de Babylon apunta
                     * CONTRARIA al frente visible (verificado en PantallaRelax) */
                    const nW = new THREE.Vector3(ejeMin === 0 ? -1 : 0, ejeMin === 1 ? -1 : 0, ejeMin === 2 ? -1 : 0).applyMatrix3(nMat).normalize();
                    const cP = new THREE.Vector3().addVectors(bbP.min, bbP.max).multiplyScalar(0.5).applyMatrix4(pn.matrixWorld);
                    const cC = new THREE.Vector3(0, 2.2, HALL.cz);
                    if (nW.dot(cC.sub(cP)) < 0) {
                      texP.center.set(0.5, 0.5);
                      texP.repeat.x = -1;
                      texP.needsUpdate = true;
                    }
                  } catch (eP2) { /* sin flip */ }
                } catch (eP1) { /* la pantalla sigue apagada */ }
              }
            }
            club.position.set(0, 0, HALL.cz);
            club.updateMatrixWorld(true);
            g.add(club);
            /* Oculta la caja de 6 caras y las 2 lamparitas del hall (el
             * club trae su propio ambiente pintado en las texturas). */
            if (CLUB_TUNE.ocultarSala !== 0) {
              floor.visible = false; ceil.visible = false;
              for (const w of [wallLeft, wallRight, wallFront, wallBack]) w.visible = false;
              g.traverse((o) => {
                if (o.isMesh && o.geometry && o.geometry.type === 'SphereGeometry'
                  && o.geometry.parameters && Math.abs((o.geometry.parameters.radius || 0) - 0.06) < 0.002) {
                  o.visible = false;
                }
              });
            }
            /* Las placas interactivas del salón se apoyan en el CLUB:
             * gloria+búho en la pared del LOGO (frontal), icono de música
             * encima de la gloria y EL PULSO CRAZY / TU RACHA flanqueando
             * la pared del fondo. Referencias intactas: el raycast de c12
             * y applyHallVariant siguen funcionando sin cambios. */
            if (CLUB_TUNE.placas !== 0) {
              const zF = HALL.cz - 4.98, zT = HALL.cz + 6.98;
              gloriaMesh.position.set(-2.60, 1.60, zF);
              arcMesh.position.set(2.60, 1.70, zF);
              arcMesh.rotation.y = 0;
              musMesh.position.set(-2.60, 2.42, zF + 0.004);
              pulsoMeshL.position.set(-2.55, 1.70, zT);
              pulsoMeshL.rotation.y = Math.PI;
              pulsoMeshR.position.set(2.55, 1.70, zT);
              pulsoMeshR.rotation.y = Math.PI;
            }
            g.userData.clubCargado = true;
            try {
              const gg = (typeof window !== 'undefined' && window.__PP_GAME) || null;
              if (gg && typeof gg.setArenaEnvironment === 'function') gg.setArenaEnvironment('club');
            } catch (eCL1) { /* */ }
          } catch (eClub) { /* el hall de siempre NUNCA muere por el club */ }
        },
        undefined,
        () => { /* CLUB.glb ausente: el hall de siempre queda intacto */ },
      );
    } catch (eClubL) { /* fallback silencioso */ }
  }
"""

PRESET_CLUB = "  club:             { bg: 0x1b1610, ceil: 0x2e2216, wall: 0x2a241e, floor: 0x4a3826, lampA: 0xffeed0, lampB: 0xffd9a0, stripA: 0xe8b45a, stripB: 0xffc890, intensity: 0.85 },\n"
ACUSTICA_CLUB = "  club:             { dur: 0.28, decay: 3.2, lp: 4000, wet: 0.105 },\n"


def lee(p):
    return p.read_text(encoding='utf-8')


def parchea(p, ancla, nuevo, etiqueta, contar=1):
    t = lee(p)
    n = t.count(ancla)
    if n != contar:
        sys.exit(f"ABORTA (nada escrito) — {etiqueta}: ancla x{n} (esperaba x{contar}): {p.name}")
    t = t.replace(ancla, nuevo, contar)
    p.write_text(t, encoding='utf-8')
    print(f"OK {etiqueta} → {p.name}")


# ---- 1 · BLOQUE CLUB en createHall (monolito + espejo c08) ----
ANCLA_HALL = ("    arcono,   // r39 · el búho del Arcano (destello en los ojos; entra c12)\n"
              "  };\n  return g;\n}")
NUEVO_HALL = ("    arcono,   // r39 · el búho del Arcano (destello en los ojos; entra c12)\n"
              "  };\n\n" + BLOQUE_CLUB + "  return g;\n}")
parchea(GAME, ANCLA_HALL, NUEVO_HALL, "bloque CLUB en monolito createHall")
parchea(C08, ANCLA_HALL, NUEVO_HALL, "bloque CLUB en espejo c08 createHall")

# ---- 2 · preset IBL «club» (sólo monolito: ARENA_IBL_PRESETS no existe en fuentes core) ----
ANCLA_IBL = ("  estacion_orbital: { bg: 0x09111c, ceil: 0x142438, wall: 0x111c29, floor: 0x1c2836, lampA: 0xeaf6ff, lampB: 0x62d6ff, stripA: 0x56d4ff, stripB: 0xffffff, intensity: 0.94 },\n};")
NUEVO_IBL = ("  estacion_orbital: { bg: 0x09111c, ceil: 0x142438, wall: 0x111c29, floor: 0x1c2836, lampA: 0xeaf6ff, lampB: 0x62d6ff, stripA: 0x56d4ff, stripB: 0xffffff, intensity: 0.94 },\n"
             + PRESET_CLUB + "};")
parchea(IBL_MONO, ANCLA_IBL, NUEVO_IBL, "preset IBL club (ARENA_IBL_PRESETS)")

# ---- 3 · preset acústico «club» (audio_engine — PARIDAD byte a byte) ----
ANCLA_AC = "  halloween:        { dur: 0.26, decay: 3.6, lp: 4600, wet: 0.10 },\n  passthrough:"
NUEVO_AC = "  halloween:        { dur: 0.26, decay: 3.6, lp: 4600, wet: 0.10 },\n" + ACUSTICA_CLUB + "  passthrough:"
parchea(AUDIO_PUB, ANCLA_AC, NUEVO_AC, "preset acústica club (audio_engine público)")
parchea(AUDIO_SRC, ANCLA_AC, NUEVO_AC, "preset acústica club (audio_engine fuente)")

# ---- 4 · env del hall con club cargado (monolito enterHall) ----
ANCLA_ENV = "    try { this.setArenaEnvironment(hvTgt.id); } catch (eIBL) { /* */ }"
NUEVO_ENV = "    try { this.setArenaEnvironment(this.hallGroup && this.hallGroup.userData && this.hallGroup.userData.clubCargado ? 'club' : hvTgt.id); } catch (eIBL) { /* */ }"
parchea(GAME, ANCLA_ENV, NUEVO_ENV, "env club en enterHall (monolito)")

# ---- 5 · el GLB del club entra en el SHELL del SW (el casco sin red lo recibe) ----
ANCLA_SW = "  './modules/avatar_ik.js',\n"
NUEVO_SW = "  './modules/avatar_ik.js',\n  './assets/club/CLUB.glb',\n"
parchea(SW, ANCLA_SW, NUEVO_SW, "CLUB.glb en SHELL del sw.js")

print("PARCHE CLUB1 COMPLETO")

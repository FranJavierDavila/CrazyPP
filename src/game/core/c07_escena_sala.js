export function createRoom() {
  const g = new THREE.Group();
  const zC = (DIMS.roomBackZ + DIMS.roomFrontZ) / 2;
  const depth = DIMS.roomBackZ - DIMS.roomFrontZ;

  const floorMat = new THREE.MeshStandardMaterial({ color: COLORS.floor, roughness: 0.9, metalness: 0.05 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(DIMS.roomHalfX * 2, depth), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, zC);
  floor.receiveShadow = true;
  g.add(floor);

  const grid = new THREE.GridHelper(Math.max(DIMS.roomHalfX * 2, depth), 20, 0x4a4038, 0x2c2622);
  grid.position.set(0, 0.002, zC);
  g.add(grid);

  // refs para los TEMAS DE SALA (v2.14): applyTheme recolorea en vivo
  g.userData.floorMat = floorMat;
  g.userData.grid = grid;

  // v2.85: CADA PARED tiene SU material (antes compartían uno) para que el
  // campeonato activo pueda vestirlas con arte distinto por plano (room).
  // Visualmente idéntico al núcleo clásico: mismos color/roughness y el
  // applyTheme recolorea las cuatro. Orden FIJO: [izq, der, trasera, frontal].
  const wallMats = [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: COLORS.wall, roughness: 1 }));
  g.userData.wallMats = wallMats;
  g.userData.wallMat = wallMats[0];   // compat con referencias antiguas
  const mkWall = (i, w, h, pos, rotY) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMats[i]);
    m.position.copy(pos);
    m.rotation.y = rotY;
    g.add(m);
  };
  const cx = DIMS.roomHalfX;
  mkWall(0, depth, DIMS.roomHeight, new THREE.Vector3(-cx, DIMS.roomHeight / 2, zC), Math.PI / 2);
  mkWall(1, depth, DIMS.roomHeight, new THREE.Vector3(cx, DIMS.roomHeight / 2, zC), -Math.PI / 2);
  mkWall(2, DIMS.roomHalfX * 2, DIMS.roomHeight, new THREE.Vector3(0, DIMS.roomHeight / 2, DIMS.roomBackZ), Math.PI);
  mkWall(3, DIMS.roomHalfX * 2, DIMS.roomHeight, new THREE.Vector3(0, DIMS.roomHeight / 2, DIMS.roomFrontZ), 0);

  const ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(DIMS.roomHalfX * 2, depth),
    new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 1 }),
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, DIMS.roomHeight, zC);
  g.add(ceil);
  g.userData.ceilMat = ceil.material;

  const panelMat = new THREE.MeshBasicMaterial({ color: 0xf5efe2 });
  g.userData.panelMat = panelMat;
  g.userData.panels = [];   // v2.85: refs para ocultarlos bajo el arte del techo
  for (const px of [-1.4, 1.4]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.4), panelMat);
    panel.rotation.x = Math.PI / 2;
    panel.position.set(px, DIMS.roomHeight - 0.01, -1.2);
    g.add(panel);
    g.userData.panels.push(panel);
  }

  const stripMat = new THREE.MeshBasicMaterial({ color: COLORS.accentAmber });
  g.userData.stripMat = stripMat;
  g.userData.strips = [];   // v2.85: refs para ocultarlas bajo el arte de las paredes
  for (const sx of [-cx + 0.02, cx - 0.02]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, depth * 0.9), stripMat);
    strip.position.set(sx, 2.1, zC);
    g.add(strip);
    g.userData.strips.push(strip);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.33, 48),
    new THREE.MeshBasicMaterial({
      color: COLORS.accentAmber, transparent: true, opacity: 0.45, side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.004, 0);
  g.add(ring);
  g.userData.ringMat = ring.material;

  // v2.30: FUERA las vallas publicitarias del suelo — no aportan nada y
  // distraen al jugador (petición expresa: "fuera todos los carteles del
  // suelo con los mensajes"). La pista queda limpia.

  return g;
}
/* DEPS-FASE2-INICIO (generado por scripts/mod_fase2_generar.mjs — no editar a mano) */
import { COLORS, DIMS, bolaAspectoPorId } from './c02_cfg_escena.js';
import { tmpV } from './c04_fisica_ccd.js';
import * as THREE from 'three';
/* DEPS-FASE2-FIN */

export function createTable() {
  const g = new THREE.Group();
  const topY = DIMS.tableTopY;
  const L = DIMS.tableHalfLength * 2;
  const W = DIMS.tableHalfWidth * 2;

  const topMat = new THREE.MeshStandardMaterial({ color: COLORS.tableBlue, roughness: 0.55, metalness: 0.05 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(W, DIMS.tableThickness, L), topMat);
  top.name = 'ppTableTop';   // v2.56: los campeonatos pueden teñir la superficie (y restaurarla)
  top.position.set(0, topY - DIMS.tableThickness / 2, DIMS.tableCenterZ);
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const lineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const lineH = 0.002;
  const mkLine = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, lineH, d), lineMat);
    m.position.set(x, topY + lineH / 2 - 0.0005, DIMS.tableCenterZ + z);
    m.name = 'ppTableLine';   // r95: relayoutMesa() las reacomoda al cambiar la altura
    g.add(m);
  };
  mkLine(W, 0.02, 0, -DIMS.tableHalfLength + 0.01);
  mkLine(W, 0.02, 0, DIMS.tableHalfLength - 0.01);
  mkLine(0.02, L, -DIMS.tableHalfWidth + 0.01, 0);
  mkLine(0.02, L, DIMS.tableHalfWidth - 0.01, 0);
  mkLine(0.003, L, 0, 0);

  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.frame, roughness: 0.7 });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(W * 0.96, 0.1, 0.03), frameMat);
  apron.position.set(0, topY - DIMS.tableThickness - 0.06, DIMS.tableCenterZ - DIMS.tableHalfLength + 0.05);
  // v2.87: nombres ppTableApron / ppTableLeg para que los campeonatos tiñan
  // el MARCO (mismo patrón que ppTableTop de v2.56). Sólo nombres aditivos.
  apron.name = 'ppTableApron';
  g.add(apron);
  const apron2 = apron.clone();
  apron2.position.z = DIMS.tableCenterZ + DIMS.tableHalfLength - 0.05;
  g.add(apron2);

  for (const lx of [-W / 2 + 0.12, W / 2 - 0.12]) {
    for (const lz of [-L / 2 + 0.15, L / 2 - 0.15]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, topY - DIMS.tableThickness, 0.06), frameMat);
      leg.position.set(lx, (topY - DIMS.tableThickness) / 2, DIMS.tableCenterZ + lz);
      leg.castShadow = true;
      leg.name = 'ppTableLeg';    // v2.87
      leg.userData.h = topY - DIMS.tableThickness;   // r95: escala honesta en relayoutMesa
      g.add(leg);
    }
  }

  const netCanvas = document.createElement('canvas');
  netCanvas.width = 256;
  netCanvas.height = 64;
  const nctx = netCanvas.getContext('2d');
  if (nctx) {
    nctx.clearRect(0, 0, 256, 64);
    nctx.strokeStyle = 'rgba(20,22,25,0.9)';
    nctx.lineWidth = 2;
    for (let x = 0; x <= 256; x += 10) {
      nctx.beginPath(); nctx.moveTo(x, 0); nctx.lineTo(x, 64); nctx.stroke();
    }
    for (let y = 0; y <= 64; y += 10) {
      nctx.beginPath(); nctx.moveTo(0, y); nctx.lineTo(256, y); nctx.stroke();
    }
  }
  const netTex = new THREE.CanvasTexture(netCanvas);
  netTex.wrapS = THREE.RepeatWrapping;
  netTex.wrapT = THREE.RepeatWrapping;
  netTex.repeat.set(6, 1.2);

  const netMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(DIMS.netHalfWidth * 2, DIMS.netTopY - topY),
    new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.05 }),
  );
  netMesh.position.set(0, topY + (DIMS.netTopY - topY) / 2, DIMS.tableCenterZ);
  netMesh.name = 'ppTableNet';   // r95: relayoutMesa()
  g.add(netMesh);

  const band = new THREE.Mesh(
    new THREE.BoxGeometry(DIMS.netHalfWidth * 2, 0.014, 0.006),
    new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 }),
  );
  band.position.set(0, DIMS.netTopY, DIMS.tableCenterZ);
  band.name = 'ppTableBand';   // r95: relayoutMesa()
  g.add(band);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x30343a, roughness: 0.4, metalness: 0.6 });
  for (const px of [-DIMS.netHalfWidth, DIMS.netHalfWidth]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, DIMS.netTopY - topY + 0.02, 12),
      postMat,
    );
    post.position.set(px, topY + (DIMS.netTopY - topY) / 2, DIMS.tableCenterZ);
    post.name = 'ppTablePost';   // r95: relayoutMesa()
    g.add(post);
  }

  return g;
}

/* =====================================================================
 *  r95 · RELAYOUT DE LA MESA VIVA (AJUSTES › MESA › altura)
 *  La altura elegida MUTA DIMS.tableTopY/netTopY (física, IA y saque la
 *  leen en vivo — una sola fuente de verdad) y ESTA función reacomoda la
 *  mesa ya montada SIN reconstruirla: sólo POSICIONES y la ESCALA de las
 *  patas. Cero dispose — las referencias del núcleo y de los campeonatos
 *  (ppTableTop de la mesa.webp de Halloween, _netParts, arkanoide...)
 *  siguen siendo el MISMO objeto. La red mantiene su altura regla-
 *  mentaria (15,25 cm) sobre la nueva superficie.
 * ===================================================================== */
export function relayoutMesa(group) {
  if (!group) return;
  const topY = DIMS.tableTopY;
  const th = DIMS.tableThickness;
  const netH = (DIMS.netTopY != null) ? (DIMS.netTopY - topY) : 0.1525;
  const top = group.getObjectByName('ppTableTop');
  if (top) top.position.y = topY - th / 2;
  for (const m of group.children) {
    if (m.name === 'ppTableLine') {
      m.position.y = topY + 0.002 / 2 - 0.0005;
    } else if (m.name === 'ppTableApron') {
      m.position.y = topY - th - 0.06;
    } else if (m.name === 'ppTableLeg') {
      const h0 = m.userData && m.userData.h ? m.userData.h : (topY - th);
      const h1 = topY - th;
      m.scale.y = h1 / h0;
      m.position.y = h1 / 2;
    } else if (m.name === 'ppTableNet') {
      m.position.y = topY + netH / 2;
    } else if (m.name === 'ppTableBand') {
      m.position.y = topY + netH;
    } else if (m.name === 'ppTablePost') {
      m.position.y = topY + netH / 2;
    } else if (m.name === 'ppHeatMesa') {
      // FASE 221 · MAPA1 · el plano del MAPA DE CALOR sigue a la mesa
      // cuando el dueño cambia la altura (su elevación vive en userData)
      m.position.y = topY + (m.userData && m.userData.elev ? m.userData.elev : 0.0045);
    }
  }
}

/* =====================================================================
 *  r21 (v3.6.117) · SKINS DE BOLA — pintores PROCEDURALES (canvas 2D).
 *  Cero bytes nuevos en el bundle: cada textura nace en runtime de un
 *  canvas 512×256 (equirect de la esfera) y se dibuja con primitivas.
 *  Deterministas: RNG con semilla fija para que la skin sea SIEMPRE igual
 *  (mismo cráter en el mismo punto de Marte en cada casco).
 *  ===================================================================== */
function _bolRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const BOLA_TEX_CANVAS = {};
export function bolaTex(tipo) {
  if (BOLA_TEX_CANVAS[tipo]) return BOLA_TEX_CANVAS[tipo];
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d');
  const rng = _bolRng(20261107);
  const estrella = (x, y, r, col) => {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath(); c.fill();
  };
  const crater = (x, y, r, col) => {
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.5, 0, Math.PI * 2); c.fill();
  };
  /* r24 (v3.6.119) · SPIN LEGIBLE EN LAS PLANAS — queja del dueño tras
   * probar la r23: «el giro es muy sutil y poco realista». Causa raíz:
   * blanca/naranja/menta/neón eran COLOR LISO (sin mapa) — una esfera
   * uniforme NO delata su ω aunque gire. Las pinto como las bolas de
   * verdad: COSTURA ecuatorial de poliplástico + MARCA de fábrica
   * («CRAZY» con pala en miniatura, dos caras opuestas — legible desde
   * cualquier ángulo). El mapa multiplica el color del material: las
   * marcas salen del tono de cada bola. Canvas procedural: cero bytes
   * en el bundle. La ganancia sube aparte en c12 (0.14 → 0.45). */
  if (tipo === 'blanca' || tipo === 'naranja' || tipo === 'menta' || tipo === 'neon') {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 512, 256);
    // costura ecuatorial (el reborde de la bola de poliplástico)
    c.strokeStyle = 'rgba(58,50,42,0.32)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, 128); c.lineTo(512, 128); c.stroke();
    // marca de fábrica en dos caras opuestas (U=0.25 y U=0.75)
    c.fillStyle = 'rgba(58,50,42,0.5)';
    for (const mx of [128, 384]) {
      c.save();
      c.translate(mx, 116); c.rotate(-0.5);
      c.beginPath(); c.ellipse(0, -8, 11, 14, 0, 0, Math.PI * 2); c.fill();
      c.fillRect(-2.5, 2, 5, 17);
      c.restore();
      c.font = '700 17px Outfit, system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('CRAZY', mx, 158);
    }
  }
  if (tipo === 'estrellas') {
    c.fillStyle = '#fff6e8'; c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 14; i++) {
      estrella(rng() * 512, rng() * 256, 10 + rng() * 16, '#e8b45a');
    }
  } else if (tipo === 'playa') {
    const cols = ['#ffffff', '#e34d4d', '#ffffff', '#3f7fe0', '#ffffff', '#3fb55f'];
    const nw = cols.length;
    for (let i = 0; i < nw; i++) {
      c.fillStyle = cols[i];
      c.fillRect((i / nw) * 512, 0, 512 / nw + 1, 256);
    }
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(0, 118, 512, 20);
  } else if (tipo === 'futbol') {
    c.fillStyle = '#f4f4f4'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#1a1a1a';
    const pent = (x, y, r, rot) => {
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = rot + (Math.PI * 2 / 5) * i;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath(); c.fill();
    };
    pent(256, 128, 52, 0);
    for (let i = 0; i < 5; i++) {
      pent(256 + Math.cos((Math.PI * 2 / 5) * i) * 128, 128 + Math.sin((Math.PI * 2 / 5) * i) * 78, 44, 0.6);
    }
  } else if (tipo === 'ocho') {
    c.fillStyle = '#141418'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#f4f4f4';
    c.beginPath(); c.arc(256, 128, 78, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#141418';
    c.font = '800 96px Outfit, system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('8', 256, 130);
  } else if (tipo === 'ojo') {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#d9e6f7';
    c.beginPath(); c.arc(256, 128, 92, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2f7fd0';
    c.beginPath(); c.arc(286, 118, 56, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#101418';
    c.beginPath(); c.arc(298, 112, 26, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.beginPath(); c.arc(272, 98, 10, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#b03a3a'; c.lineWidth = 6;
    for (let i = 0; i < 6; i++) {
      const a0 = rng() * Math.PI * 2;
      c.beginPath(); c.moveTo(256 + Math.cos(a0) * 100, 128 + Math.sin(a0) * 100);
      c.lineTo(256 + Math.cos(a0) * 130, 128 + Math.sin(a0) * 130); c.stroke();
    }
  } else if (tipo === 'holo') {
    const g = c.createLinearGradient(0, 0, 512, 256);
    g.addColorStop(0, '#39d0ff'); g.addColorStop(0.35, '#ff3fa4');
    g.addColorStop(0.7, '#ffe14d'); g.addColorStop(1, '#39d0ff');
    c.fillStyle = g; c.fillRect(0, 0, 512, 256);
    c.fillStyle = 'rgba(255,255,255,0.28)';
    for (let y = 0; y < 256; y += 14) c.fillRect(0, y, 512, 5);
  } else if (tipo === 'disco') {
    c.fillStyle = '#c9d1da'; c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 60; i++) {
      const w = 4 + rng() * 26, h = 4 + rng() * 18;
      c.fillStyle = ['#ffffff', '#aebccf', '#eef3f8', '#8fa3bd'][i % 4];
      c.fillRect(rng() * 512, rng() * 256, w, h);
    }
  } else if (tipo === 'marte') {
    c.fillStyle = '#b0502a'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#8f3c1e';
    for (let i = 0; i < 7; i++) c.fillRect(0, 30 + i * 34 + rng() * 8, 512, 12 + rng() * 10);
    for (let i = 0; i < 12; i++) {
      crater(rng() * 512, rng() * 256, 8 + rng() * 22, '#7a3116');
    }
  } else if (tipo === 'luna') {
    c.fillStyle = '#c9ccd2'; c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 16; i++) {
      crater(rng() * 512, rng() * 256, 6 + rng() * 24, '#a6abb4');
    }
  } else if (tipo === 'tierra') {
    c.fillStyle = '#1e6ed0'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#3fae5a';
    for (let i = 0; i < 9; i++) {
      const x = rng() * 512, y = rng() * 256;
      c.beginPath();
      c.ellipse(x, y, 40 + rng() * 70, 26 + rng() * 40, rng() * 3, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 8; i++) {
      c.beginPath(); c.ellipse(rng() * 512, rng() * 256, 20 + rng() * 40, 8 + rng() * 10, 0, 0, Math.PI * 2); c.fill();
    }
  } else if (tipo === 'lava') {
    c.fillStyle = '#1c0c08'; c.fillRect(0, 0, 512, 256);
    c.strokeStyle = '#ff5a1e'; c.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      c.beginPath();
      let x = rng() * 512, y = rng() * 256;
      c.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (rng() - 0.5) * 120; y += (rng() - 0.5) * 90;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.fillStyle = '#ff9a3d';
    for (let i = 0; i < 20; i++) {
      c.beginPath(); c.arc(rng() * 512, rng() * 256, 2 + rng() * 4, 0, Math.PI * 2); c.fill();
    }
  } else if (tipo === 'saturno') {
    const bands = ['#e8d9a8', '#d9bd7a', '#f0e6c0', '#c9a86a', '#e8d9a8', '#d0b080'];
    for (let i = 0; i < bands.length; i++) {
      c.fillStyle = bands[i];
      c.fillRect(0, (i / bands.length) * 256, 512, 256 / bands.length + 1);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  BOLA_TEX_CANVAS[tipo] = tex;
  return tex;
}

/** r21 · aplica una skin al material de la bola VIVA (sin reconstruir la
 *  malla: la red guarda referencias a ballMesh). Gestiona mapa (dispose del
 *  anterior) y el aro de Saturno. Devuelve el RGB de reposo de la estela. */
export function applyBallSkin(mesh, skin) {
  if (!mesh || !mesh.material || !skin) return [0.75, 0.75, 0.75];
  const mat = mesh.material;
  const prevMap = mat.map;
  mat.map = skin.tex ? bolaTex(skin.tex) : null;
  if (prevMap && prevMap !== mat.map && prevMap.dispose) {
    try { prevMap.dispose(); } catch { /* */ }
  }
  if (mat.map) { mat.map.needsUpdate = true; }
  try { mat.color.setHex(skin.color); } catch { /* */ }
  try { mat.roughness = skin.rough; mat.metalness = skin.metal; } catch { /* */ }
  try { mat.emissive.setHex(skin.emis); mat.emissiveIntensity = skin.emisInt; } catch { /* */ }
  try { mat.needsUpdate = true; } catch { /* */ }
  // aro de Saturno (hijo decorativo — la física vive en ball.pos, intacta)
  let aro = mesh.getObjectByName('ppBolaAro');
  if (skin.ring && !aro) {
    aro = new THREE.Mesh(
      new THREE.TorusGeometry(DIMS.ballRadius * 2.1, DIMS.ballRadius * 0.18, 10, 40),
      new THREE.MeshStandardMaterial({
        color: 0xd9bd7a, roughness: 0.5, metalness: 0.2,
        emissive: 0x554a30, emissiveIntensity: 0.3,
      }),
    );
    aro.name = 'ppBolaAro';
    aro.rotation.x = Math.PI / 2 - 0.35;
    mesh.add(aro);
  } else if (!skin.ring && aro) {
    aro.visible = false;
  }
  if (aro) aro.visible = !!skin.ring;
  const t = skin.trail || [0.75, 0.75, 0.75];
  return [t[0], t[1], t[2]];
}

export function createBall(skin) {
  const def = bolaAspectoPorId(skin && skin.id);
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(DIMS.ballRadius, 48, 32),
    new THREE.MeshStandardMaterial({
      color: COLORS.ball, roughness: 0.35, emissive: 0x555044, emissiveIntensity: 0.35,
    }),
  );
  mesh.castShadow = true;
  try { applyBallSkin(mesh, def); } catch { /* skin es cosmética: nunca rompe */ }

  // BLOC1 · PARTE 1 · ARO DE SPIN — indicador de giro de alta velocidad
  // angular (wMag > 22 rad/s, efecto estroboscópico del casco). UN ÚNICO
  // hijo precreado con UN material: c12 sólo escribe opacity/quaternion/
  // scale por frame — CERO allocations en el bucle. Nombre propio
  // ('ppSpinAro') para no chocar con el 'ppBolaAro' de las skins Saturno.
  // Toro en el plano XY (eje local Z): alineado con normalize(spin) por
  // el tick de c12, con opacidad/ancho ∝ clamp((wMag − 22)/55, 0, 0.75).
  const spinAro = new THREE.Mesh(
    new THREE.TorusGeometry(DIMS.ballRadius * 1.03, DIMS.ballRadius * 0.1, 6, 40),
    new THREE.MeshBasicMaterial({
      color: 0x7fd4ff, transparent: true, opacity: 0, depthWrite: false,
    }),
  );
  spinAro.name = 'ppSpinAro';
  spinAro.visible = false;
  spinAro.renderOrder = 3;
  mesh.add(spinAro);

  const TRAIL_N = 22;
  const positions = new Float32Array(TRAIL_N * 3);
  const colors = new Float32Array(TRAIL_N * 3);
  const ages = new Float32Array(TRAIL_N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // F332 · estela con PUNTOS REDONDOS suaves (canvas radial — antes era
  // un cuadrado literal: petición del dueño al renovar el cometa r106)
  const cvT = document.createElement('canvas');
  cvT.width = cvT.height = 64;
  const c2T = cvT.getContext('2d');
  if (c2T) {
    const gT = c2T.createRadialGradient(32, 32, 2, 32, 32, 30);
    gT.addColorStop(0, 'rgba(255,255,255,1)');
    gT.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    gT.addColorStop(1, 'rgba(255,255,255,0)');
    c2T.fillStyle = gT;
    c2T.fillRect(0, 0, 64, 64);
  }
  const texTrail = new THREE.CanvasTexture(cvT);
  texTrail.colorSpace = THREE.SRGBColorSpace;
  const trail = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: 0xffffff, size: 0.028, transparent: true, opacity: 0.55,
      vertexColors: true, depthWrite: false, map: texTrail,
    }),
  );
  let idx = 0;
  const tmpSpinCross = new THREE.Vector3();
  /** Estela "de retransmisión": color según el EFECTO de la bola.
   *  naranja = lift/topspin (la Magnus la hunde), azul = slice/backspin
   *  (flota), violeta = lateral. Se desvanece con la edad del punto.
   *  r61 · ESTELA DE PODER: si el juego pasa un tinte (poder de pala
   *  ACTIVO), la estela viste SU firma y el color por spin pasa a ser el
   *  respaldo — un vistazo a la bola y sabes qué poder está corriendo. */
  /* r21 · base = RGB de REPOSO de la estela (lo que la skin pinta cuando
   *  no hay poder ni efecto). Por defecto, el gris de siempre. */
  const trailUpdate = (ball, dt, tint, base) => {
    positions[idx * 3] = mesh.position.x;
    positions[idx * 3 + 1] = mesh.position.y;
    positions[idx * 3 + 2] = mesh.position.z;
    ages[idx] = 0;
    let r = 0.75, g = 0.75, b = 0.75;
    if (base && base.length === 3) { r = base[0]; g = base[1]; b = base[2]; }
    if (tint && tint.length === 3) {
      // firma del poder ACTIVO (el núcleo la prepara ya lerp-eada)
      r = tint[0]; g = tint[1]; b = tint[2];
    } else if (ball && ball.spin && ball.vel) {
      tmpSpinCross.crossVectors(ball.spin, ball.vel);   // dirección de la Magnus
      const lift = tmpSpinCross.y;                      // + flota · - se hunde
      const force = Math.min(1, Math.abs(lift) / 9);
      if (force > 0.06) {
        if (lift < 0) {        // topspin → naranja
          r = 0.55 + 0.45 * force; g = 0.32 * force; b = 0.12 * force;
        } else {               // backspin → azul
          r = 0.16 * force; g = 0.55 * force; b = 0.55 + 0.45 * force;
        }
      }
      const side = Math.abs(ball.spin.y) / 18;
      if (side > 0.35 && force <= 0.06) {   // lateral → violeta
        r = 0.55; g = 0.3; b = 0.75;
      }
    }
    colors[idx * 3] = r;
    colors[idx * 3 + 1] = g;
    colors[idx * 3 + 2] = b;
    idx = (idx + 1) % TRAIL_N;
    for (let i = 0; i < TRAIL_N; i++) {
      ages[i] += dt;
      const fade = Math.max(0, 1 - ages[i] / 0.42);
      colors[i * 3] *= 0.86 + 0.14 * fade;
      colors[i * 3 + 1] *= 0.86 + 0.14 * fade;
      colors[i * 3 + 2] *= 0.86 + 0.14 * fade;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  };

  return { mesh, trail, trailUpdate, spinAro };
}

/* =====================================================================
 *  r21 (v3.6.117) · CHISPAS DE BOTE — mini-estallido del color de la skin
 *  cuando la bola toca algo (flashMarker). 100 % cosmético y AYUNO:
 *  pool FIJO de 5 estallidos × 8 partículas (40 puntos totales), cero
 *  asignaciones por bote (todo pre-alocado), vida 0,32 s y se ocultan.
 *  Nada de sombras ni luces: puntos básicos que el Quest 3 no nota.
 *  ===================================================================== */
export function createChispas() {
  const N_BURST = 5, N_PART = 8;
  const VIDA = 0.32;
  const bursts = [];
  for (let b = 0; b < N_BURST; b++) {
    const pos = new Float32Array(N_PART * 3);
    const vel = new Float32Array(N_PART * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.016, transparent: true, opacity: 0, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.visible = false;
    pts.frustumCulled = false;
    bursts.push({ pts, pos, vel, t: -1 });
  }
  let prox = 0;   // siguiente burst del pool (round-robin, sin buscar libre)
  const group = new THREE.Group();
  for (const b of bursts) group.add(b.pts);

  return {
    group,
    /** Dispara un estallido en `p` con el RGB de la skin (r,g,b 0..1). */
    burst(p, rgb) {
      const b = bursts[prox];
      prox = (prox + 1) % N_BURST;
      const r = (rgb && rgb.length === 3) ? rgb[0] : 0.75;
      const g = (rgb && rgb.length === 3) ? rgb[1] : 0.75;
      const bl = (rgb && rgb.length === 3) ? rgb[2] : 0.75;
      for (let i = 0; i < N_PART; i++) {
        b.pos[i * 3] = p.x; b.pos[i * 3 + 1] = p.y; b.pos[i * 3 + 2] = p.z;
        // cono hacia arriba: dispersión horizontal + empuje vertical
        const a = Math.random() * Math.PI * 2;
        const sp = 0.25 + Math.random() * 0.5;
        b.vel[i * 3] = Math.cos(a) * sp * 0.6;
        b.vel[i * 3 + 1] = 0.5 + Math.random() * 0.6;
        b.vel[i * 3 + 2] = Math.sin(a) * sp * 0.6;
      }
      b.pts.material.color.setRGB(r, g, bl);
      b.t = 0;
      b.pts.visible = true;
      b.pts.material.opacity = 0.9;
      b.pts.geometry.attributes.position.needsUpdate = true;
    },
    /** Paso por frame: gravedad suave + fade. Barato (sólo bursts vivos). */
    update(dt) {
      for (const b of bursts) {
        if (b.t < 0) continue;
        b.t += dt;
        if (b.t >= VIDA) { b.t = -1; b.pts.visible = false; continue; }
        const k = 1 - b.t / VIDA;
        for (let i = 0; i < N_PART; i++) {
          b.vel[i * 3 + 1] -= dt * 1.8;                 // gravedad
          b.pos[i * 3] += b.vel[i * 3] * dt;
          b.pos[i * 3 + 1] += b.vel[i * 3 + 1] * dt;
          b.pos[i * 3 + 2] += b.vel[i * 3 + 2] * dt;
        }
        b.pts.material.opacity = 0.9 * k;
        b.pts.geometry.attributes.position.needsUpdate = true;
      }
    },
    dispose() {
      for (const b of bursts) {
        try { b.pts.geometry.dispose(); b.pts.material.dispose(); } catch { /* */ }
      }
    },
  };
}

/* =====================================================================
 *  r108 (v3.6.206) · COMETA DEL PODER — segunda reconstrucción (el dueño
 *  tras la r107: «las estelas siguen muy cutres, deben parecer pequeñas
 *  partículas de chispas que salen como si fuesen la cola de un cometa
 *  dejando una estela de humo azulado; debe ser partículas densas y
 *  pequeñas»). TRES capas en pools FIJOS (cero asignaciones por frame):
 *   · CHISPAS (220): MÁS PEQUEÑAS (0,0095) y MÁS DENSAS (~170/s) —
 *     nacen en la bola y SALEN HACIA ATRÁS (30 % del vuelo + jitter
 *     corto), aditivas, vida 0,5 s: la cola de chispas del cometa.
 *   · RASTRO (140): micro-polvo (0,0065) que marca la línea del vuelo
 *     y se disipa en ~1,1 s.
 *   · HUMO (110): burbujas AZULADAS grandes y lentas (0,055, 12 % de
 *     opacidad) que quedan flotando tras la bola y SE DISIPAN — la
 *     estela de humo del encargo.
 *  El color de chispas/rastro lo pone el NÚCLEO (firma del poder,
 *  _trailFirmaPoder r61 — el verde cripto incluido); el humo es SIEMPRE
 *  azulado (el dueño lo pidió literal). La emisión la manda emitir(pos,
 *  vel, dt, rgb) con deuda interna — el núcleo solo decide SI.
 *  ===================================================================== */
export function createEstelaPoder() {
  // F332 · ADIÓS CUADRADOS: textura radial suave para TODOS los pools de
  // points (canvas 64, patrón fénix r29 — el punto sin map es un cuadrado
  // literal y el dueño lo rechazó al renovar el cometa: «nada de
  // partículas con cuadraditos»).
  const cvS = document.createElement('canvas');
  cvS.width = cvS.height = 64;
  const c2S = cvS.getContext('2d');
  if (c2S) {
    const gS = c2S.createRadialGradient(32, 32, 2, 32, 32, 30);
    gS.addColorStop(0, 'rgba(255,255,255,1)');
    gS.addColorStop(0.4, 'rgba(255,255,255,0.55)');
    gS.addColorStop(1, 'rgba(255,255,255,0)');
    c2S.fillStyle = gS;
    c2S.fillRect(0, 0, 64, 64);
  }
  const texSuave = new THREE.CanvasTexture(cvS);
  texSuave.colorSpace = THREE.SRGBColorSpace;
  const mk = (N, size, opacity) => {
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const base = new Float32Array(N * 3);
    const ages = new Float32Array(N).fill(99);      // nacidas muertas
    for (let i = 0; i < N; i++) pos[i * 3 + 1] = -10;   // fuera de vista
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size, vertexColors: true, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, map: texSuave,
    });
    const pts = new THREE.Points(geo, mat);
    pts.visible = false;
    pts.frustumCulled = false;
    pts.renderOrder = 67;
    return { pos, vel, col, base, ages, geo, mat, pts, N, prox: 0, VIDA: 0 };
  };
  const chispa = mk(220, 0.0095, 0.95);
  chispa.VIDA = 0.5;                                // chispa viva y breve
  const rastro = mk(140, 0.0065, 0.45);
  rastro.VIDA = 1.1;                                // polvo fino que linger
  const humo = mk(110, 0.055, 0.12);
  humo.VIDA = 1.45;                                 // burbuja azulada lenta
  const HUMO_AZUL = [0.5, 0.68, 0.95];              // el «humo azulado» literal
  const grp = new THREE.Group();
  grp.add(chispa.pts);
  grp.add(rastro.pts);
  grp.add(humo.pts);
  const _c = new THREE.Color();
  const naceEn = (L, px, py, pz, dx, dy, dz, rgb, mezclaAzul) => {
    const i = L.prox;
    L.prox = (L.prox + 1) % L.N;
    L.pos[i * 3] = px; L.pos[i * 3 + 1] = py; L.pos[i * 3 + 2] = pz;
    L.vel[i * 3] = dx; L.vel[i * 3 + 1] = dy; L.vel[i * 3 + 2] = dz;
    L.ages[i] = 0;
    if (rgb === 'arcoiris') {
      _c.setHSL(Math.random(), 0.95, 0.6);
      L.base[i * 3] = _c.r; L.base[i * 3 + 1] = _c.g; L.base[i * 3 + 2] = _c.b;
    } else if (mezclaAzul) {
      // el humo tira SIEMPRE al azul con un eco del color del poder
      L.base[i * 3] = HUMO_AZUL[0] * 0.75 + rgb[0] * 0.25;
      L.base[i * 3 + 1] = HUMO_AZUL[1] * 0.75 + rgb[1] * 0.25;
      L.base[i * 3 + 2] = HUMO_AZUL[2] * 0.75 + rgb[2] * 0.25;
    } else {
      L.base[i * 3] = rgb[0]; L.base[i * 3 + 1] = rgb[1]; L.base[i * 3 + 2] = rgb[2];
    }
    L.col[i * 3] = L.base[i * 3];
    L.col[i * 3 + 1] = L.base[i * 3 + 1];
    L.col[i * 3 + 2] = L.base[i * 3 + 2];
    L.pts.visible = true;
    L.geo.attributes.position.needsUpdate = true;
    L.geo.attributes.color.needsUpdate = true;
  };
  const paso = (L, dt, grav, freno) => {
    let vivo = false;
    const pa = L.geo.attributes.position.array;
    const ca = L.geo.attributes.color.array;
    for (let i = 0; i < L.N; i++) {
      if (L.ages[i] >= L.VIDA) continue;
      vivo = true;
      L.ages[i] += dt;
      if (L.ages[i] >= L.VIDA) { pa[i * 3 + 1] = -10; continue; }
      L.vel[i * 3 + 1] -= dt * grav;
      const f = Math.max(0, 1 - dt * freno);
      L.vel[i * 3] *= f;
      L.vel[i * 3 + 1] *= f;
      L.vel[i * 3 + 2] *= f;
      pa[i * 3] += L.vel[i * 3] * dt;
      pa[i * 3 + 1] += L.vel[i * 3 + 1] * dt;
      pa[i * 3 + 2] += L.vel[i * 3 + 2] * dt;
      const k = Math.max(0, 1 - L.ages[i] / L.VIDA);
      ca[i * 3] = L.base[i * 3] * k;
      ca[i * 3 + 1] = L.base[i * 3 + 1] * k;
      ca[i * 3 + 2] = L.base[i * 3 + 2] * k;
    }
    if (vivo) {
      L.geo.attributes.position.needsUpdate = true;
      L.geo.attributes.color.needsUpdate = true;
    } else if (L.pts.visible) L.pts.visible = false;
  };
  let accC = 0, accR = 0, accH = 0;
  return {
    group: grp,
    /** Emisión de cometa: chispas DETRÁS de la bola (contra el vuelo) +
     *  rastro fino + humo azulado. rgb: firma [r,g,b] — o 'arcoiris'. */
    emitir(pos, vel, dt, rgb) {
      accC += dt * 170;                       // DENSAS: ~170 chispas/s
      let n = Math.min(6, Math.floor(accC));
      accC -= n;
      while (n-- > 0) {
        naceEn(chispa,
          pos.x + (Math.random() - 0.5) * 0.016,
          pos.y + (Math.random() - 0.5) * 0.016,
          pos.z + (Math.random() - 0.5) * 0.016,
          -vel.x * 0.30 + (Math.random() - 0.5) * 0.14,
          -vel.y * 0.30 + (Math.random() - 0.5) * 0.14,
          -vel.z * 0.30 + (Math.random() - 0.5) * 0.14,
          rgb, false);
      }
      accR += dt * 70;
      let m = Math.min(3, Math.floor(accR));
      accR -= m;
      while (m-- > 0) {
        naceEn(rastro,
          pos.x + (Math.random() - 0.5) * 0.012,
          pos.y + (Math.random() - 0.5) * 0.012,
          pos.z + (Math.random() - 0.5) * 0.012,
          -vel.x * 0.08 + (Math.random() - 0.5) * 0.05,
          -vel.y * 0.08 + (Math.random() - 0.5) * 0.05,
          -vel.z * 0.08 + (Math.random() - 0.5) * 0.05,
          rgb, false);
      }
      accH += dt * 30;
      let h = Math.min(2, Math.floor(accH));
      accH -= h;
      while (h-- > 0) {
        naceEn(humo,
          pos.x + (Math.random() - 0.5) * 0.05,
          pos.y + (Math.random() - 0.5) * 0.05,
          pos.z + (Math.random() - 0.5) * 0.05,
          -vel.x * 0.05 + (Math.random() - 0.5) * 0.06,
          0.04 + Math.random() * 0.06,               // el humo SUBE despacio
          -vel.z * 0.05 + (Math.random() - 0.5) * 0.06,
          rgb, true);
      }
    },
    /** Paso por frame de las tres capas. */
    update(dt) {
      paso(chispa, dt, 0.5, 3.5);       // chispas: caen y frenan fuerte
      paso(rastro, dt, 0.1, 2.0);       // polvo: casi flota, se disipa
      paso(humo, dt, -0.02, 1.1);       // humo: asciende y se disipa lento
    },
    dispose() {
      try {
        chispa.geo.dispose(); chispa.mat.dispose();
        rastro.geo.dispose(); rastro.mat.dispose();
        humo.geo.dispose(); humo.mat.dispose();
      } catch { /* */ }
    },
  };
}

/* =====================================================================
 *  r107 (v3.6.205) · NUBE DE PRISMAS — RECONSTRUIDA (el dueño: «que
 *  parezcan prismas 3d con caras brillantes o de diferentes tonos para
 *  apreciarlos en 3d, no quiero efecto planos»). El sombreado de
 *  facetas va HORNEADO en los VÉRTICES (dos luces fijas por normal +
 *  tono frío en los flancos y cálido en las tapas): cada cara de cada
 *  prisma refleja distinto aunque la sala no tenga luz — gema facetada
 *  siempre brillante, y el instanceColor arcoíris multiplica por
 *  encima. Pool fijo de 36 instancias (r106 intacto: nace/anillo/vida
 *  4,5-5,5 s/flotación/encogido).
 *  ===================================================================== */
export function createNubePrismas() {
  const N = 36, VIDA = 5.0, FADE = 0.8;
  let geo = new THREE.CylinderGeometry(0.024, 0.024, 0.06, 3);
  geo = geo.toNonIndexed();                  // caras planas: vértices propios
  {
    // SOMBREADO DE FACETAS HORNEADO (el anti-plano del dueño)
    const posA = geo.attributes.position;
    const nV = posA.count;
    const colArr = new Float32Array(nV * 3);
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    const AB = new THREE.Vector3(), AC = new THREE.Vector3(), NR = new THREE.Vector3();
    const L1 = new THREE.Vector3(0.42, 0.78, 0.46).normalize();
    const L2 = new THREE.Vector3(-0.5, 0.25, -0.65).normalize();
    for (let f = 0; f < nV; f += 3) {
      A.fromBufferAttribute(posA, f);
      B.fromBufferAttribute(posA, f + 1);
      C.fromBufferAttribute(posA, f + 2);
      AB.copy(B).sub(A);
      AC.copy(C).sub(A);
      NR.copy(AB).cross(AC).normalize();
      if (NR.lengthSq() < 0.5) NR.set(0, 1, 0);
      let brillo = 0.55 + 0.45 * Math.max(0, NR.dot(L1)) +
        0.18 * Math.max(0, NR.dot(L2));
      // tono por cara: flancos fríos, tapas cálidas (se aprecia el 3D)
      let tr, tg, tb;
      if (Math.abs(NR.y) > 0.7) { tr = 1.06; tg = 1.0; tb = 0.9; }
      else { tr = 0.88; tg = 0.98; tb = 1.1; }
      const k = Math.min(1.15, brillo);
      for (let v = 0; v < 3; v++) {
        colArr[(f + v) * 3] = tr * k;
        colArr[(f + v) * 3 + 1] = tg * k;
        colArr[(f + v) * 3 + 2] = tb * k;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  }
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.96,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 68;
  mesh.visible = false;
  const P = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
  const _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _ax = new THREE.Vector3(), _c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    P.push({ t: -1, vida: VIDA, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      ax: 0, ay: 1, az: 0, w: 3, ang: 0, esc: 1 });
    _c.setHSL(i / N, 0.95, 0.55);
    mesh.setColorAt(i, _c);                    // instanceColor desde el build
    _m.makeScale(0, 0, 0);
    mesh.setMatrixAt(i, _m);                   // muertas: invisibles
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.instanceMatrix.needsUpdate = true;
  let prox = 0;
  return {
    group: mesh,
    /** Nace la nube en p (30 prismas por defecto, anillo de instancias —
     *  dos nubes seguidas re-usan las más viejas, jamás asigna). */
    nace(p, n) {
      const cuantos = Math.min(n || 30, N);
      for (let k = 0; k < cuantos; k++) {
        const i = prox;
        const s = P[i];
        prox = (prox + 1) % N;
        s.t = 0;
        s.vida = VIDA + (Math.random() - 0.5) * 1.0;   // 4,5-5,5 s
        s.x = p.x + (Math.random() - 0.5) * 0.10;
        s.y = p.y + 0.12 + (Math.random() - 0.5) * 0.10;
        s.z = p.z + (Math.random() - 0.5) * 0.10;
        const a = Math.random() * Math.PI * 2;
        const sp = 0.22 + Math.random() * 0.5;
        s.vx = Math.cos(a) * sp;
        s.vy = 0.35 + Math.random() * 0.55;             // brotan hacia arriba
        s.vz = Math.sin(a) * sp;
        const b = Math.random() * Math.PI * 2;
        s.ax = Math.cos(b); s.ay = Math.sin(b); s.az = (Math.random() - 0.5) * 2;
        s.w = 2.2 + Math.random() * 2.6;
        s.ang = Math.random() * Math.PI * 2;
        s.esc = 0.8 + Math.random() * 0.6;
        _c.setHSL(Math.random(), 0.95, 0.55);           // «todos los colores»
        mesh.setColorAt(i, _c);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.visible = true;
    },
    /** Paso por frame: flotar (deriva amortiguada + casi sin gravedad),
     *  girar y encogerse en el último 0,8 s hasta desaparecer. */
    update(dt) {
      let vivo = false;
      for (let i = 0; i < N; i++) {
        const s = P[i];
        if (s.t < 0) continue;
        vivo = true;
        s.t += dt;
        if (s.t >= s.vida) {
          s.t = -1;
          _m.makeScale(0, 0, 0);
          mesh.setMatrixAt(i, _m);
          continue;
        }
        const d = Math.max(0, 1 - dt * 1.5);            // freno del esparcir
        s.vx *= d; s.vz *= d;
        s.vy += (-0.06 + Math.sin(s.t * 2.1 + i * 1.7) * 0.05) * dt;  // flota
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        s.ang += s.w * dt;
        let esc = s.esc;
        const rest = s.vida - s.t;
        if (rest < FADE) esc *= Math.max(0.001, rest / FADE);
        _p.set(s.x, s.y, s.z);
        _ax.set(s.ax, s.ay, s.az).normalize();
        _q.setFromAxisAngle(_ax, s.ang);
        _s.setScalar(esc);
        _m.compose(_p, _q, _s);
        mesh.setMatrixAt(i, _m);
      }
      if (vivo) mesh.instanceMatrix.needsUpdate = true;
      else if (mesh.visible) mesh.visible = false;
    },
    dispose() {
      try { geo.dispose(); mat.dispose(); } catch { /* */ }
    },
  };
}

/* =====================================================================
 *  r107 (v3.6.205) · ESFERA-ESCUDO DE LA ONDA DE CHOQUE — el encargo del
 *  dueño: «emite una onda en forma de esfera azulona semitransparente
 *  con dibujos de pentágonos en su superficie (que simulan una especie
 *  de escudo) desde la pala del jugador empujando la bola cuando este la
 *  golpea; la esfera se centra en la pala en el momento del impacto y
 *  crece empujando la bola con la propia superficie de la esfera». Textura
 *  de pentágonos PROCEDURAL (lienzo, sin assets), aditiva y translúcida;
 *  la superficie PERSIGUE a la bola (radio = distancia al centro + margen,
 *  con crecimiento propio mínimo) — la bola viaja pegada al frente de la
 *  burbuja que la empuja. Muere encogiéndose (el núcleo la corta cuando
 *  la bola toca el suelo o la pala del rival; tope de vida 1,6 s).
 *  ===================================================================== */
export function createOndaEsfera() {
  const MAXR = 1.5, VIDA = 1.6, MUERTE = 0.18, OP = 0.34;
  // — textura de pentágonos (escudo) dibujada en un lienzo —
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 512;
  const g = cv.getContext('2d');
  const penta = (x, y, r, rot) => {
    g.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = rot + k * Math.PI * 2 / 5;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
  };
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 12; col++) {
      const x = (col + (row % 2 ? 0.5 : 0)) * (1024 / 12);
      const y = (row + 0.5) * (512 / 6);
      const r = 30 + ((row * 7 + col * 13) % 3) * 7;
      penta(x, y, r, (row + col) * 0.7);
      g.fillStyle = 'rgba(150, 205, 255, 0.13)';
      g.fill();
      g.strokeStyle = 'rgba(212, 238, 255, 0.9)';
      g.lineWidth = 3.5;
      g.shadowColor = '#8fd2ff';
      g.shadowBlur = 10;
      g.stroke();
      g.shadowBlur = 0;
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  const geo = new THREE.SphereGeometry(1, 30, 22);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 63;
  mesh.visible = false;
  mesh.frustumCulled = false;
  let t = -1, radio = 0.1, muriendo = -1;
  const centro = new THREE.Vector3();
  const _v = new THREE.Vector3();
  return {
    group: mesh,
    viva() { return t >= 0 && muriendo < 0; },
    /** Nace centrada en el punto del impacto (la pala en el golpeo). */
    nace(pos) {
      centro.copy(pos);
      t = 0;
      radio = 0.1;
      muriendo = -1;
      mesh.position.copy(centro);
      mesh.scale.setScalar(radio);
      mat.opacity = 0;
      mesh.visible = true;
    },
    /** Crece empujando: persigue la bola (bola = pos actual o null). */
    update(dt, bola) {
      if (t < 0) return;
      if (muriendo >= 0) {
        muriendo += dt;
        const k = Math.max(0, 1 - muriendo / MUERTE);
        mesh.scale.setScalar(Math.max(0.001, radio * k));
        mat.opacity = OP * k;
        if (muriendo >= MUERTE) { t = -1; mesh.visible = false; }
        return;
      }
      t += dt;
      if (t >= VIDA) { this.muere(); return; }
      let objetivo = radio + dt * 1.4;            // crecimiento propio mínimo
      if (bola) {
        _v.copy(bola).sub(centro);
        const d = _v.length() + 0.06;             // la superficie la alcanza
        if (d > objetivo) objetivo = d;
      }
      radio = Math.min(MAXR, objetivo);
      mesh.scale.setScalar(radio);
      mat.opacity = Math.min(OP, OP * t * 6);     // fade-in rápido
    },
    /** Muere encogiéndose rápido (el núcleo corta con golpe sonoro). */
    muere() {
      if (t < 0) return;
      muriendo = 0;
    },
    dispose() {
      try { geo.dispose(); mat.dispose(); tex.dispose(); } catch { /* */ }
    },
  };
}

/* =====================================================================
 *  r108 (v3.6.206) · CRISTALES DE CRIPTONITA — SUPER CRIPTONITA (el
 *  dueño: «cuando la bola en este estado golpea la mesa hace crecer de
 *  uno a hasta 5 prismas de verde fosforito que simulan cristales de
 *  cuarzo verdosos (deberían parecer cristales veteados verdosos
 *  realistas) que pueden crecer desde 20 hasta 50 cm, aleatorio, sobre
 *  la superficie de la mesa del rival»). Cuarzo HEXAGONAL (prisma +
 *  punta piramidal) con textura de VETAS procedural (venas claras y
 *  oscuras onduladas) y emisivo fosforito que pulsa; crecen con
 *  rebote suave desde la superficie de la mesa. Si la bola los golpea
 *  se ROMPEN (encogido + giro) — el freno y la dirección aleatoria los
 *  aplica el núcleo. Pool fijo de 24 (las viejas se deshacen solas).
 *  ===================================================================== */
export function createCristalesCripto() {
  const N = 24, CRECE = 0.45, MUERTE = 0.3, VIDA = 11.0;
  const FIN_PLAZO = MUERTE + 0.25;   // r110 · vigilante: plazo duro de destrucción
  // — textura de VETAS (cuarzo verdoso realista), lienzo procedural —
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 256;
  const g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 128, 256);
  grad.addColorStop(0, '#0d2f16');
  grad.addColorStop(0.45, '#2f8f4a');
  grad.addColorStop(1, '#1a5c2e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 256);
  for (let v = 0; v < 16; v++) {
    const x0 = (v / 16) * 128 + Math.random() * 6;
    const claro = v % 2 === 0;
    g.strokeStyle = claro ? 'rgba(206, 255, 214, 0.5)' : 'rgba(4, 22, 10, 0.62)';
    g.lineWidth = claro ? 1.6 + Math.random() * 1.6 : 2.4 + Math.random() * 2.6;
    g.beginPath();
    let x = x0;
    g.moveTo(x, -6);
    for (let y = 0; y <= 256; y += 16) {
      x = x0 + Math.sin(y * 0.06 + v * 1.7) * 5 + (Math.random() - 0.5) * 2.4;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let b = 0; b < 6; b++) {                   // bandas horizontales sutiles
    g.fillStyle = 'rgba(11, 46, 22, 0.16)';
    g.fillRect(0, 24 + b * 42 + Math.random() * 8, 128, 5 + Math.random() * 7);
  }
  const tex = new THREE.CanvasTexture(cv);
  const mat = new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: tex, emissive: new THREE.Color(0x39ff6e),
    emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.08,
  });
  const geoC = new THREE.CylinderGeometry(0.55, 1.0, 3.0, 6, 1);  // prisma hex.
  const geoP = new THREE.ConeGeometry(0.55, 1.1, 6);               // punta
  const grupo = new THREE.Group();
  grupo.visible = true;
  const P = [];
  for (let i = 0; i < N; i++) {
    const prism = new THREE.Mesh(geoC, mat);
    prism.position.y = 1.5;
    const tip = new THREE.Mesh(geoP, mat);
    tip.position.y = 3.0 + 0.55;
    const g2 = new THREE.Group();
    g2.add(prism);
    g2.add(tip);
    g2.visible = false;
    grupo.add(g2);
    P.push({ grp: g2, t: -1, crece: 0, roto: -1, h: 0.3, r: 0.05,
      x: 0, y: 0, z: 0, vida: VIDA });
  }
  let prox = 0;
  let finPlazo = -1;   // r110 · s restantes para la destrucción dura tras fin()
  const GEO_ALTO = 4.1;   // prisma 3,0 + punta 1,1 (unidades de la geometría)
  return {
    group: grupo,
    /** Nace UNA cosecha de 1-5 cristales cerca de p (el punto del bote en
     *  la mesa del rival). Alturas 20-50 cm y radios aleatorios. */
    nace(p, topY) {
      finPlazo = -1;                       // r110 · ventana nueva: el plazo viejo muere
      const ty = topY || 0.76;
      const cuantos = 1 + Math.floor(Math.random() * 5);   // 1..5 (spec)
      for (let k = 0; k < cuantos; k++) {
        const s = P[prox];
        prox = (prox + 1) % N;
        s.t = 0;
        s.crece = 0;
        s.roto = -1;
        s.vida = VIDA;
        s.h = 0.20 + Math.random() * 0.30;                 // 20-50 cm (spec)
        s.r = s.h * (0.14 + Math.random() * 0.07);
        s.x = p.x + (Math.random() - 0.5) * 0.18;
        s.z = p.z + (Math.random() - 0.5) * 0.18;
        s.y = ty;
        s.grp.position.set(s.x, s.y, s.z);
        s.grp.rotation.set((Math.random() - 0.5) * 0.24, Math.random() * Math.PI * 2,
          (Math.random() - 0.5) * 0.24);
        s.grp.scale.set(0.001, 0.001, 0.001);              // nace del suelo
        s.grp.visible = true;
      }
      return cuantos;
    },
    /** Crecimiento (con rebote suave) + pulso fosforito + muertes. */
    update(dt) {
      const ph = performance.now() * 0.001;
      mat.emissiveIntensity = 0.42 + 0.3 * (0.5 + 0.5 * Math.sin(ph * 5.2));
      if (finPlazo > 0) {
        // r110 · VIGILANTE de destrucción: el fin() marca roturas que
        // animan MUERTE segundos; si algo las atasca, al vencer el plazo
        // se oculta TODO sin esperar más — la mesa queda limpia SIEMPRE
        // (patrón del vigilante del portal, v3.6.42).
        finPlazo -= dt;
        if (finPlazo <= 0) {
          for (let i = 0; i < N; i++) { P[i].t = -1; P[i].grp.visible = false; }
          finPlazo = -1;
        }
      }
      for (let i = 0; i < N; i++) {
        const s = P[i];
        if (s.t < 0) continue;
        s.t += dt;
        if (s.roto >= 0) {
          s.roto += dt;
          const k = Math.max(0.001, 1 - s.roto / MUERTE);
          s.grp.scale.set(s.r * (1 + s.roto * 3), (s.h / GEO_ALTO) * k,
            s.r * (1 + s.roto * 3));
          s.grp.rotation.y += dt * 18;
          if (s.roto >= MUERTE) { s.t = -1; s.grp.visible = false; }
          continue;
        }
        s.vida -= dt;
        if (s.vida <= 0) { s.t = -1; s.grp.visible = false; continue; }
        if (s.crece < 1) {
          s.crece = Math.min(1, s.crece + dt / CRECE);
          // rebote suave al crecer (ease-out con overshoot corto)
          const e = s.crece;
          const reb = 1 + Math.sin(Math.min(1, e) * Math.PI) * 0.18;
          s.grp.scale.set(s.r * Math.min(1, e * 2.2), (s.h / GEO_ALTO) * e * reb,
            s.r * Math.min(1, e * 2.2));
        }
      }
    },
    /** ¿La bola choca con un cristal? Devuelve su índice o -1. */
    colisiona(pos, rBola) {
      for (let i = 0; i < N; i++) {
        const s = P[i];
        if (s.t < 0 || s.roto >= 0 || s.crece < 0.5) continue;
        const dx = pos.x - s.x;
        const dz = pos.z - s.z;
        const rr = s.r * 0.92 + rBola;
        const crecido = s.h * Math.min(1, s.crece * 1.18);
        if (dx * dx + dz * dz <= rr * rr &&
            pos.y >= s.y - 0.02 && pos.y <= s.y + crecido + 0.08) {
          return i;
        }
      }
      return -1;
    },
    /** Rompe el cristal i (el núcleo aplica el freno/dirección). */
    rompe(i) {
      if (i < 0 || i >= N) return;
      P[i].roto = 0;
    },
    /** Fin de la ventana: todos los cristales vivos se rompen (animación
     *  de MUERTE segundos). r110 · antes quedaban CONGELADOS toda la
     *  partida: el update() que completa la rotura dejaba de correr
     *  (c12 cerraba el frame con _criptoT = 0). Ahora el plazo duro del
     *  vigilante garantiza la destrucción de TODOS aunque algo atasque
     *  la animación, y pendientes() le dice a c12 que siga animando. */
    fin() {
      for (let i = 0; i < N; i++) {
        if (P[i].t >= 0 && P[i].roto < 0) P[i].roto = 0;
      }
      finPlazo = FIN_PLAZO;
    },
    vivos() {
      let n = 0;
      for (let i = 0; i < N; i++) if (P[i].t >= 0 && P[i].roto < 0) n++;
      return n;
    },
    /** r110 · cristales con rotura EN CURSO (los que aún deben animarse
     *  hasta ocultarse — el frame de c12 sigue llamando update() mientras
     *  este contador sea mayor que cero). */
    pendientes() {
      let n = 0;
      for (let i = 0; i < N; i++) if (P[i].t >= 0 && P[i].roto >= 0) n++;
      return n;
    },
    dispose() {
      try { geoC.dispose(); geoP.dispose(); mat.dispose(); tex.dispose(); } catch { /* */ }
    },
  };
}

export function createBlobShadow() {
  // BLOC1 · PARTE 2 · sombra de contacto con borde VARIABLE: UN material
  // shader con dos uniforms (uOpacity, uSharp) — c12 sólo ESCRIBE uniforms
  // y scale por frame (cero allocations). d = distancia radial al centro;
  // el ancho del borde baja de 0.55 (suave, bola alta) a 0.06 (definido,
  // bote inminente) con uSharp — la curva de nitidez la traza c12 con la
  // altura h de la bola sobre el tablero.
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(0.05, 24),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uOpacity: { value: 0.3 },
        uSharp: { value: 0 },
      },
      vertexShader: [
        'varying vec2 vUv;',
        'void main() {',
        '  vUv = uv;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}',
      ].join('\n'),
      fragmentShader: [
        'varying vec2 vUv;',
        'uniform float uOpacity;',
        'uniform float uSharp;',
        'void main() {',
        '  float d = length(vUv - 0.5) * 2.0;',
        '  float w = mix(0.55, 0.06, uSharp);',
        '  float a = (1.0 - smoothstep(1.0 - w, 1.0, d)) * uOpacity;',
        '  if (a < 0.004) discard;',
        '  gl_FragColor = vec4(0.0, 0.0, 0.0, a);',
        '}',
      ].join('\n'),
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  return m;
}

/* =====================================================================
 *  AVT1 · v3.9.0 · AVATAR DEPORTIVO DE MEDIO CUERPO + IK DE DOS HUESOS
 *  ---------------------------------------------------------------------
 *  Espec del dueño (Bloque C · AVT1): un atleta de MEDIO CUERPO que
 *  sostiene la pala del rival (IA y ONLINE — el demo y el entrenamiento
 *  siguen sin cuerpo). Todo lo construido aquí son MALLAS estáticas y
 *  MATERIALES únicos que nacen UNA VEZ en el boot (regla Quest: nada se
 *  crea por partida); c12 sólo escribe transforms y colores (cero
 *  allocations por frame, sin new THREE.Vector3/Quaternion).
 *
 *  · MEDIO CUERPO: el torso desvanece su base (gradiente alfa +
 *    descarte por píxel bajo el umbral, sin escritura de depth en el
 *    hueco) con corte diagonal — nunca hay piernas.
 *  · ESCALA 1:1 DE ESCRITORIO: hombros a 1,35 m del suelo (contrato del
 *    rig r99: brazo 0,270 m · antebrazo 0,267 m) junto a la mesa ITTF
 *    de 0,76 m — un deportivo real, no un sprite gigante.
 *  · CABEZA CON VISERA DEPORTIVA REFLECTANTE: metal 0.95 / roughness
 *    0.08 sobre el PMREM RoomEnvironment de la sala — refleja el mundo
 *    de verdad, sin texturas falsas.
 *  · BADGE DE IDENTIDAD: franjas diagonales en el pecho repintadas SOLO
 *    al cambiar de rival (evento, nunca por frame). Colores medidos de
 *    los sprites webp reales de cada campeonato (present.webp).
 *  · MANGUITO DE CODO (codo manguito): funda deportiva sobre el
 *    antebrazo con anillo de acento del color de la identidad.
 *  · IK ANALÍTICA DE DOS HUESOS (ikDosHuesos): ley de los cosenos,
 *    SIN iteraciones, SIN allocations — exactitud al 1e-9 (arnés).
 * ===================================================================== */

/** Identidades del rival → colores del badge/jersey/visera. «player» es
 *  el genérico (partida rápida IA + online). Medido de los sprites. */
export const AVATAR_IDENTIDADES = {
  clown: { a: 0xff8c14, b: 0xdc3c3c, jersey: 0x2b2b33, visor: 0x141317 },
  wizard: { a: 0x9c8cff, b: 0x3c3c64, jersey: 0x241f3c, visor: 0x0d1220 },
  outlaw: { a: 0xc98a3c, b: 0x8c3c14, jersey: 0x382a1c, visor: 0x161009 },
  zombie: { a: 0x9cb44a, b: 0x64643c, jersey: 0x2e3230, visor: 0x10140f },
  player: { a: 0x5ab9ff, b: 0xe84a3f, jersey: 0x232b38, visor: 0x0c1220 },
};

/** Medidas del esqueleto (r99 · plan_medidas_rig: brazo 0,270 ·
 *  antebrazo 0,267 m — la misma firma que el sistema retirado). */
export const AVAT_BRAZO = 0.270;
export const AVAT_ANTEBRAZO = 0.267;

/* temporales del IK a nivel de módulo: la IK se llama UNA vez por frame
 * (brazo de la pala) — sin reentrada, cero allocations garantizadas. */
const _ikU = new THREE.Vector3();
const _ikPerp = new THREE.Vector3();

/** AVT1 · IK analítica de DOS HUESOS (Hombro→Codo→Muñeca).
 *  Ley de los cosenos: a = (L1²−L2²+d²)/2d es la proyección del codo
 *  sobre el eje hombro→muñeca y h = √(L1²−a²) su altura en el plano
 *  definido por el polo P — E = S + u·a + perp·h es EXACTO (|E−S| = L1,
 *  |W−E| = L2) sin una sola iteración.
 *  S/W/P/outE/outW son THREE.Vector3 propiedad del LLAMADOR (preasignados
 *  en c12); la función no asigna nada. P es la dirección del «polo» que
 *  decide hacia dónde dobla el codo (swivel). Devuelve 1 = alcanzado,
 *  0 = estirado (muñeca clampada a L1+L2), −1 = colapsado (bajo |L1−L2|).
 *  outW recibe SIEMPRE la muñeca clampada (la que usa el brazo). */
export function ikDosHuesos(S, W, P, L1, L2, outE, outW) {
  _ikU.copy(W).sub(S);
  const dRaw = _ikU.length();
  const maxD = L1 + L2 - 0.002;
  const minD = Math.abs(L1 - L2) + 0.004;
  const d = Math.min(maxD, Math.max(minD, dRaw));
  if (dRaw > 1e-9) _ikU.multiplyScalar(1 / dRaw);
  else _ikU.set(0, 1, 0);
  if (outW) outW.copy(S).addScaledVector(_ikU, d);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h2 = L1 * L1 - a * a;
  const h = h2 > 0 ? Math.sqrt(h2) : 0;
  _ikPerp.copy(P).addScaledVector(_ikU, -P.dot(_ikU));
  if (_ikPerp.lengthSq() < 1e-10) {
    // polo degenerado (paralelo al eje): respaldo «codo hacia arriba»
    _ikPerp.set(0, 1, 0).addScaledVector(_ikU, -_ikU.y);
    if (_ikPerp.lengthSq() < 1e-10) _ikPerp.set(1, 0, 0);
  }
  _ikPerp.normalize();
  outE.copy(S).addScaledVector(_ikU, a).addScaledVector(_ikPerp, h);
  return dRaw <= maxD ? (dRaw >= minD ? 1 : -1) : 0;
}

/** AVT1 · CONSTRUCTOR del atleta rival. Geometrías y materiales nacen
 *  aquí UNA vez; c12 mueve transforms por frame y llama setIdentidad()
 *  SOLO cuando cambia el rival (repinta el canvas del badge en ese
 *  evento, jamás en el bucle). Jerarquía:
 *    group (raíz en el SUELO, sin rotación — c12 escribe position)
 *     ├─ torsoG (pivote en la pelvis y=0.88 — c12 escribe rotation YXZ)
 *     │    ├─ torso (pecho + yugo de hombros, material con fundido alfa)
 *     │    ├─ badge (plano con canvas de franjas — evento)
 *     │    ├─ brazoI (brazo libre en guardia — pose fija + vaivén)
 *     │    └─ cabeza (cuello/cráneo/visera — c12 escribe rotation)
 *     └─ brazoD { upper, codo, manguito, aro, fore, mano } (raíz — c12
 *          escribe position/quaternion por frame desde la IK en rig)
 */
export function createAvatarRival() {
  const group = new THREE.Group();
  group.visible = false;

  /* — torso: PECHO + YUGO, un material con fundido de base — el shader
   * se inyecta con onBeforeCompile (manteniendo la luz PBR estándar):
   * alfa = smoothstep sobre la y LOCAL del torso con corte diagonal
   * (position.x desplaza el umbral), descarte bajo 0.015 para que el
   * hueco no escriba depth ni perfore al sprite que hay detrás. */
  const torsoMat = new THREE.MeshStandardMaterial({
    color: AVATAR_IDENTIDADES.player.jersey, roughness: 0.72, metalness: 0.08,
    transparent: true,
  });
  torsoMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vAvF;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvAvF = smoothstep(0.0, 0.30, position.y + position.x * 0.35);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAvF;')
      .replace('#include <alphatest_fragment>',
        '#include <alphatest_fragment>\nif (vAvF < 0.015) discard;\ndiffuseColor.a *= vAvF;');
  };

  const torsoG = new THREE.Group();
  torsoG.position.set(0, 0.88, 0);      // pelvis (hombros quedan a 1,35 m)
  group.add(torsoG);

  const chestGeo = new THREE.CylinderGeometry(0.155, 0.118, 0.50, 14, 1);
  chestGeo.translate(0, 0.30, 0);       // y local 0.05..0.55 sobre la pelvis
  const chest = new THREE.Mesh(chestGeo, torsoMat);
  torsoG.add(chest);
  const yokeGeo = new THREE.SphereGeometry(0.16, 18, 12);
  yokeGeo.scale(1.30, 0.52, 0.78);
  yokeGeo.translate(0, 0.47, 0.01);     // yugo de hombros (junta a ±0.155)
  const yoke = new THREE.Mesh(yokeGeo, torsoMat);
  torsoG.add(yoke);

  /* — BADGE de identidad: canvas 256×128 con franjas diagonales; se
   * repinta SOLO en setIdentidad (evento) — jamás por frame. */
  const badgeCv = document.createElement('canvas');
  badgeCv.width = 256; badgeCv.height = 128;
  const badgeCx = badgeCv.getContext('2d');
  const badgeTex = new THREE.CanvasTexture(badgeCv);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.13),
    new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, depthWrite: false }),
  );
  badge.position.set(0, 0.34, 0.158);   // pecho, delante del cilindro
  torsoG.add(badge);

  /* — CABEZA + VISERA: cráneo en tono jersey, visera esférica (casquete
   * que envuelve los ojos) en METAL puro — con el environment de la sala
   * refleja el mundo de verdad; aro emissive con el acento de identidad. */
  const cabeza = new THREE.Group();
  cabeza.position.set(0, 0.60, 0.02);   // cuello (mundo ≈ 1,48)
  torsoG.add(cabeza);
  const craneoMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f3a, roughness: 0.62, metalness: 0.12,
  });
  const craneo = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 14), craneoMat);
  craneo.position.y = 0.11;
  cabeza.add(craneo);
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0a0e16, metalness: 0.95, roughness: 0.08, envMapIntensity: 1.6,
  });
  // casquete 223° centrado en el frente (+Z local) a la altura de los ojos
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 24, 8, Math.PI / 2 - 1.95, 3.9, 1.18, 0.72),
    visorMat,
  );
  visor.position.set(0, 0.12, 0.004);
  cabeza.add(visor);
  const trimMat = new THREE.MeshStandardMaterial({
    color: AVATAR_IDENTIDADES.player.a, roughness: 0.4, metalness: 0.2,
    emissive: AVATAR_IDENTIDADES.player.a, emissiveIntensity: 0.55,
  });
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.0045, 6, 28), trimMat);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.12;
  cabeza.add(trim);

  /* — MANGUITO del codo: funda + anillo de acento (materiales vivos que
   * setIdentidad re-colorea con .setHex — sin recrear nada). */
  const manguitoMat = new THREE.MeshStandardMaterial({
    color: 0xe8e6e0, roughness: 0.85, metalness: 0.0,
  });
  const aroMat = new THREE.MeshStandardMaterial({
    color: AVATAR_IDENTIDADES.player.a, roughness: 0.55, metalness: 0.1,
  });

  /* — BRAZO DE LA PALA (hombro→codo→muñeca): mallás hijas de la RAÍZ;
   * c12 las posiciona en espacio de rig cada frame desde la IK. */
  const upperGeo = new THREE.CapsuleGeometry(0.042, AVAT_BRAZO - 0.084, 4, 10);
  const foreGeo = new THREE.CapsuleGeometry(0.036, AVAT_ANTEBRAZO - 0.072, 4, 10);
  const upper = new THREE.Mesh(upperGeo, torsoMat);
  const fore = new THREE.Mesh(foreGeo, torsoMat);
  const codo = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), torsoMat);
  const manguito = new THREE.Mesh(
    new THREE.CylinderGeometry(0.053, 0.047, 0.13, 12), manguitoMat);
  const aro = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0555, 0.0555, 0.022, 12), aroMat);
  const mano = new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 10), torsoMat);
  for (const m of [upper, codo, manguito, aro, fore, mano]) group.add(m);

  /* — BRAZO LIBRE en GUARDIA: pose fija relativa al torso (puño cerca del
   * mentón, codo recogido) + vaivén de respiración que c12 escribe en
   * brazoI.rotation.x. Hijas del torsoG (heredan el giro del cuerpo). */
  const brazoI = new THREE.Group();
  brazoI.position.set(0.155, 0.47, 0.01);   // hombro izquierdo (diestro)
  torsoG.add(brazoI);
  const _poseQ = new THREE.Quaternion();
  const _poseD = new THREE.Vector3();
  const _YUP = new THREE.Vector3(0, 1, 0);
  const poseMiembro = (r0, r1, radio) => {
    _poseD.copy(r1).sub(r0);
    const len = _poseD.length();
    _poseD.divideScalar(len || 1);
    _poseQ.setFromUnitVectors(_YUP, _poseD);
    const m = new THREE.Mesh(
      new THREE.CapsuleGeometry(radio, Math.max(0.02, len - radio * 2), 4, 10),
      torsoMat,
    );
    m.position.copy(r0).addScaledVector(_poseD, len / 2);
    m.quaternion.copy(_poseQ);
    brazoI.add(m);
    return m;
  };
  const hombroI = new THREE.Vector3(0, 0, 0);
  const codoI = new THREE.Vector3(0.06, -0.16, 0.10);
  const punoI = new THREE.Vector3(-0.10, -0.02, 0.20);
  poseMiembro(hombroI, codoI, 0.038);
  poseMiembro(codoI, punoI, 0.033);
  const manoI = new THREE.Mesh(new THREE.SphereGeometry(0.041, 12, 10), torsoMat);
  manoI.position.copy(punoI);
  brazoI.add(manoI);
  const codoIesfera = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), torsoMat);
  codoIesfera.position.copy(codoI);
  brazoI.add(codoIesfera);

  /* — BADGE: repintado por identidad (SOLO evento). Franjas diagonales
   * a + b sobre el jersey con borde fino. */
  const setIdentidad = (id) => {
    const I = AVATAR_IDENTIDADES[id] || AVATAR_IDENTIDADES.player;
    torsoMat.color.setHex(I.jersey);
    trimMat.color.setHex(I.a);
    trimMat.emissive.setHex(I.a);
    visorMat.color.setHex(I.visor);
    aroMat.color.setHex(I.a);
    const c = badgeCx;
    c.clearRect(0, 0, 256, 128);
    c.fillStyle = '#10141c';
    c.beginPath();
    if (c.roundRect) c.roundRect(4, 4, 248, 120, 14); else c.rect(4, 4, 248, 120);
    c.fill();
    c.save();
    c.beginPath();
    if (c.roundRect) c.roundRect(4, 4, 248, 120, 14); else c.rect(4, 4, 248, 120);
    c.clip();
    c.fillStyle = '#' + I.a.toString(16).padStart(6, '0');
    c.beginPath(); c.moveTo(28, 124); c.lineTo(118, 4); c.lineTo(168, 4); c.lineTo(78, 124); c.closePath(); c.fill();
    c.fillStyle = '#' + I.b.toString(16).padStart(6, '0');
    c.beginPath(); c.moveTo(96, 124); c.lineTo(186, 4); c.lineTo(236, 4); c.lineTo(146, 124); c.closePath(); c.fill();
    c.restore();
    badgeTex.needsUpdate = true;
  };
  setIdentidad('player');

  return {
    group, torsoG, cabeza, badge,
    brazoD: { upper, codo, manguito, aro, fore, mano },
    brazoI,
    setIdentidad,
    identidad: 'player',
  };
}

/* =====================================================================
 *  v2.80 · DECORADO DE CAMPEONATOS — TROQUELES DE CARTÓN
 *  ---------------------------------------------------------------------
 *  v2.80 · TROQUELES DE CARTÓN — DECORADO POR CAMPEONATO.
 *  Cada campeonato decora la sala con SUS troqueles: el módulo ACTIVO
 *  declara su config en «decor» (locura/index.js y magia/index.js desde
 *  v2.81) y el núcleo —
 *  que sigue sin conocer campeonato alguno — se la lee y monta los
 *  recortes como troqueles de cartón apoyados en el suelo. Un módulo
 *  sin «decor» no muestra troquel alguno (v2.81: ambos campeonatos
 *  traen el suyo — el payaso en locura, el wizard en magia —).
 *  · ANCLADOS AL RIG en offsets fijos respecto a la MESA (el recentrado
 *    de la Quest los mueve con la sala, lección v2.62) y orientados
 *    hacia el punto del JUGADOR (rotación fija, son cartón rígido).
 *  · La textura se usa TAL CUAL: el PNG del artista viene recortado a
 *    SU propia transparencia (v2.80, sin borde añadido) y el plano
 *    cuelga de la base, que queda EXACTAMENTE en el suelo.
 *  · NO tapan nada: marcador y portal (centro del fondo), mapa de
 *    etapas (pared izquierda) y RIVAL (zona derecha del fondo quedan
 *    fuera de los troqueles).
 *  · INTERACTIVOS sin tocar la física de la bola: si la bola pasa cerca
 *    o el jugador roza un troquel con la pala, el cartón se tambalea
 *    (muelle amortiguado anclado a la base) con su "toc" de cartón.
 *    En reposo un vaivén sutil hace que el decorado respire.
 *  · Al cambiar de campeonato (leaveAll/launch) el set anterior se
 *    destruye (dispose de GPU) y se construye el del módulo nuevo; si
 *    el activo no trae decorado, la sala queda limpia.
 *  · Sin textura (file:// o ruta rota) el troquel simplemente no nace.
 * ===================================================================== */
export function createChampDecor(game) {
  const group = new THREE.Group();     // se añade al RIG una sola vez
  group.visible = false;
  let builtFor = null;                 // activeId del set construido (null = aún nada)
  let set = null;                      // { pieces, disposables } del campeonato activo
  const loader = new THREE.TextureLoader();
  let maxAniso = 4;
  try { maxAniso = game.renderer.capabilities.getMaxAnisotropy(); } catch { /* */ }

  function disposeSet() {
    group.clear();
    if (set) for (const d of set.disposables) { try { d.dispose(); } catch { /* */ } }
    set = null;
  }

  /** Construye el decorado del campeonato «id» leyendo mod.decor. */
  function buildFor(id) {
    disposeSet();
    builtFor = id;
    const mod = id ? game.champs.moduleIfLoaded(id) : null;
    const cfg = (mod && mod.decor && Array.isArray(mod.decor.pieces)) ? mod.decor : null;
    if (!cfg || !cfg.pieces.length) return;    // campeonato sin troqueles: sala limpia
    const base = 'championships/' + id + '/';  // rutas relativas a SU carpeta
    const mine = { pieces: [], disposables: [] };
    set = mine;
    for (const pc of cfg.pieces) {
      const p = {
        cfg: pc, holder: null, panel: null, h: pc.h || 1, w: 1,
        angX: 0, avX: 0, angZ: 0, avZ: 0, cool: 0,
        phase: Math.random() * Math.PI * 2, ready: false,
      };
      mine.pieces.push(p);
      loader.load(base + (pc.file || ''), (tex) => {
        if (set !== mine) { try { tex.dispose(); } catch { /* */ } return; }  // set ya sustituido
        try {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          const img = tex.image || {};
          const aspect = (img.width && img.height) ? (img.width / img.height) : 1;
          p.h = pc.h || 1;
          p.w = p.h * aspect;
          mine.disposables.push(tex);

          // panel con el pivote EN LA BASE: el tambaleo parte del suelo
          const pg = new THREE.Group();
          const mat = new THREE.MeshStandardMaterial({
            map: tex, transparent: true, alphaTest: 0.5,
            side: THREE.DoubleSide, roughness: 0.95, metalness: 0,
          });
          const plane = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), mat);
          plane.position.y = p.h / 2;          // base del arte en y=0 (toca suelo)
          plane.castShadow = true;
          // sombra con la FORMA del recorte (no del quad entero)
          plane.customDepthMaterial = new THREE.MeshDepthMaterial({
            depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5,
          });
          pg.add(plane);
          // pie de apoyo (caballete de cartón, como los troqueles reales)
          const leg = new THREE.Mesh(
            new THREE.BoxGeometry(p.w * 0.42, 0.022, 0.26),
            new THREE.MeshStandardMaterial({ color: 0x9a7448, roughness: 1 }),
          );
          leg.position.set(0, 0.012, -0.11);
          leg.rotation.x = 0.55;
          pg.add(leg);

          const holder = new THREE.Group();
          holder.add(pg);
          holder.position.set(pc.x || 0, 0, pc.z || 0);
          // ORIENTACIÓN FIJA hacia el punto donde se coloca el jugador
          holder.rotation.y = Math.atan2(-(pc.x || 0), 0.55 - (pc.z || 0));
          group.add(holder);

          // sombra suave pintada bajo el troquel (patrón del blob de la bola)
          const blob = new THREE.Mesh(
            new THREE.CircleGeometry(Math.max(p.w * 0.55, 0.34), 22),
            new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false }),
          );
          blob.rotation.x = -Math.PI / 2;
          blob.position.set(pc.x || 0, 0.004, pc.z || 0);
          blob.renderOrder = 2;
          group.add(blob);

          mine.disposables.push(plane.geometry, mat, plane.customDepthMaterial,
            leg.geometry, leg.material, blob.geometry, blob.material);
          p.holder = holder;
          p.panel = pg;
          p.ready = true;
        } catch { /* el decorado NUNCA rompe el juego */ }
      }, undefined, () => { /* sin textura: el troquel no nace (file://) */ });
    }
  }

  const tmpV = new THREE.Vector3();
  const knock = (x, strong) => {
    const pan = THREE.MathUtils.clamp(x / 3, -0.9, 0.9);
    game.audio.playOsc(150, 88, 0.11, 'triangle', strong ? 0.18 : 0.14, pan);
    game.audio.playNoise(0.07, 720, 1.1, strong ? 0.12 : 0.09, pan, 'lowpass');
  };
  return {
    group,
    /** Piezas del set ACTIVO (lectura; [] si el campeonato no trae decor). */
    get pieces() { return set ? set.pieces : []; },
    /** Campeonato del set construido ('' = sala sin decorado). */
    get builtFor() { return builtFor || ''; },
    /** Reconstrucción perezosa al cambiar de campeonato + animación viva.
     *  Visible SIEMPRE con el campeonato ACTIVO que declara decor (r70:
     *  también con passthrough — el dueño quiere sus troqueles siempre). */
    update(dt, now) {
      const activeId = (game.champs && game.champs.activeId) || '';
      if (activeId !== builtFor) buildFor(activeId);
      // v2.80: visible sólo si el campeonato activo TRAE decor (v2.81:
      // locura y magia lo traen — cada uno monta SOLO el suyo al activarse).
      // r70 · VISIBLE SIEMPRE, también con passthrough (inAR): el dueño
      // insiste en que los troqueles «han desaparecido» — jugaba con el
      // passthrough del Quest y la condición !game.inAR los escondía
      // SIEMPRE en esas sesiones (la QA headless no lo veía: inAR=false).
      // Los troqueles son cartón apoyado en el suelo del JUGADOR: con
      // passthrough quedan en su sala real, que es donde los quiere.
      const want = !!(set && set.pieces.length) &&
        !game.champDecorHidden;   // v2.95: las pruebas pueden taparlo
      if (group.visible !== want) group.visible = want;
      if (!want || !set) return;
      for (const p of set.pieces) {
        if (!p.ready) continue;
        p.cool = Math.max(0, p.cool - dt);
        // muelles amortiguados sobre la base
        p.avX += (-34 * p.angX - 3.1 * p.avX) * dt;
        p.avZ += (-30 * p.angZ - 3.0 * p.avZ) * dt;
        p.angX = THREE.MathUtils.clamp(p.angX + p.avX * dt, -0.22, 0.22);
        p.angZ = THREE.MathUtils.clamp(p.angZ + p.avZ * dt, -0.26, 0.26);
        p.panel.rotation.x = p.angX;
        p.panel.rotation.z = p.angZ + Math.sin(now * 0.9 + p.phase) * 0.006
          * (p.cfg.sway != null ? p.cfg.sway : 0.5);   // r149 · F-A2: guard NaN — un pack externo sin sway corrompía rotation.z CADA frame (NaN silencioso, mismo patrón que el panNode de c03); el cero explícito se respeta

        if (p.cool > 0) continue;
        // 1) la bola pasa cerca → el cartón se tambalea (la bola NO se toca)
        const bp = game.ball.pos;
        if (Math.hypot(bp.x - p.cfg.x, bp.z - p.cfg.z) < 0.5 && bp.y < p.h + 0.25) {
          p.avX += (game.ball.vel.z > 0 ? -1 : 1) * (1.1 + Math.random() * 0.5);
          p.avZ += (Math.random() - 0.5) * 1.4;
          p.cool = 0.8;
          knock(p.cfg.x, false);
          continue;
        }
        // 2) el jugador roza el troquel con la pala → empujón + háptica
        for (const sim of game.controllerPaddles) {
          if (!sim || !sim.pos || sim.pos.lengthSq() < 1e-4) continue;
          tmpV.copy(sim.pos);
          if (Math.hypot(tmpV.x - p.cfg.x, tmpV.z - p.cfg.z) < 0.55 && tmpV.y < p.h + 0.2) {
            p.avZ += (tmpV.x > p.cfg.x ? 1 : -1) * (1.5 + Math.random() * 0.6);
            p.avX += (Math.random() - 0.5) * 0.8;
            p.cool = 0.5;
            knock(p.cfg.x, true);
            try { game.haptic(sim.index, 0.35, 40); } catch { /* */ }
            break;
          }
        }
      }
    },
  };
}

/* =====================================================================
 *  v2.85 · DECORADO DE SALA del campeonato ACTIVO («room»)
 *  ---------------------------------------------------------------------
 *  Cada campeonato puede VESTIR LOS 6 PLANOS de la sala (suelo, techo y
 *  las 4 paredes) declarando en su módulo:
 *
 *    room: {
 *      floor: 'assets/room/suelo.jpg',   ceil: 'assets/room/techo.jpg',
 *      back:  'assets/room/fondo.jpg',   // trasera (detrás del jugador)
 *      front: 'assets/room/frente.jpg',  // pared del rival
 *      left:  'assets/room/izquierda.jpg',
 *      right: 'assets/room/derecha.jpg',
 *      variants: {                       // OPCIONAL: mood por etapa
 *        final: { tint: 0xb06050 },      //   teñido multiplicativo
 *      },
 *    }
 *
 *  Rutas RELATIVAS a la carpeta del campeonato (como «decor»). Cada clave
 *  es independiente: si falta, ese plano VISTE EL ARTE POR DEFECTO DEL
 *  PARTIDO (v3.6.29, assets/partido/ — antes quedaba con el color del
 *  tema). El sistema es del núcleo (patrón createChampDecor v2.80): se monta al
 *  activar el campeonato, se destruye (dispose GPU) al salir y un fallo
 *  de carga NUNCA rompe el juego (file:// incluido). Los complementos de
 *  la sala clásica que ensuciarían el arte (rejilla del suelo, paneles
 *  luminosos del techo, tiras ámbar de las paredes) se ocultan SOLO
 *  mientras haya arte y vuelven solos al salir. El módulo puede cambiar
 *  el mood por etapa con game.champRoom.useVariant('clave'|null).
 *  ===================================================================== */
/* =====================================================================
 *  v3.0.9-HALL1 · HALL DEL ANFITRIÓN — la estancia donde NACE la sesión
 *  VR: entrar al juego ya no te planta en la cancha vacía sino en la
 *  estancia del anfitrión, que se decora sola con lo conseguido
 *  (insignias de campeonatos, logros CRAZY, PRO CIRCUITO y pieles de
 *  pala). El menú principal se abre aquí delante; al arrancar un modo
 *  el guardián del bucle (exitHall) devuelve al jugador a la cancha.
 *  La estancia vive a 13 m de la cancha: la distancia (y el hecho de
 *  renderizar sólo una de las dos) las aíslan por completo.
 *  ===================================================================== */

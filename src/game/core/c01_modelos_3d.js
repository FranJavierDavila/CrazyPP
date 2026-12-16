import * as THREE from 'three';
/* DEPS-FASE2-INICIO (generado por scripts/mod_fase2_generar.mjs — no editar a mano) */
import { DIMS } from './c02_cfg_escena.js';
import { PADDLE_GEOM } from './c04_fisica_ccd.js';
/* DEPS-FASE2-FIN */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* =====================================================================
 *  MODELO DE PALA (GLB del usuario, incrustado en base64)
 *  Ejes del modelo: hoja hacia +Y, mango hacia -Y, cara normal ±Z.
 *  Escala 0.026 m/unidad -> hoja de 16 cm, pala completa de 26 cm.
 * ===================================================================== */


// v2.38 · PISTOLA DE RAYOS (superpoder de ARKANOID, GLB incrustado).
// A escala real (~26 cm), cañón hacia -Z y empuñadura hacia -Y: se monta
// DIRECTO en el espacio grip del mando libre.


export const PALA_SCALE = 0.026;
// punto de agarre (centro del mango) y centro de la hoja en coordenadas del modelo
export const PALA_GRIP_Y = -2.9;
export const PALA_BLADE_Y = 2.1115;

/**
 * Corrige mallas del GLB con winding/normales invertidos (cara interna hacia
 * fuera): calcula el volumen firmado y, si es negativo, invierte el orden de
 * los triángulos y niega las normales. Así la iluminación, las sombras y los
 * contornos de la pala se ven SIEMPRE correctos, sin depender del exportador.
 */
export function fixInvertedMeshes(root) {
  let fixed = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const bc = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const geo = o.geometry;
    const pos = geo.attributes.position;
    const idx = geo.index;
    const triCount = Math.floor((idx ? idx.count : pos.count) / 3);
    if (!triCount) return;

    let vol = 0;
    for (let i = 0; i < triCount; i++) {
      const i0 = idx ? idx.getX(i * 3) : i * 3;
      const i1 = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
      const i2 = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;
      a.fromBufferAttribute(pos, i0);
      b.fromBufferAttribute(pos, i1);
      c.fromBufferAttribute(pos, i2);
      vol += a.dot(bc.copy(b).cross(c)) / 6;   // volumen firmado
    }
    if (vol > -1e-10) return;                  // bien orientada o abierta: nada

    if (idx) {
      const arr = idx.array;
      for (let i = 0; i < triCount; i++) {
        const s = i * 3;
        const t = arr[s + 1];
        arr[s + 1] = arr[s + 2];
        arr[s + 2] = t;
      }
      idx.needsUpdate = true;
    } else {
      for (const name of Object.keys(geo.attributes)) {
        const attr = geo.attributes[name];
        const v = attr.array;
        const it = attr.itemSize;
        for (let i = 0; i < triCount; i++) {
          const o1 = (i * 3 + 1) * it;
          const o2 = (i * 3 + 2) * it;
          for (let k = 0; k < it; k++) {
            const t = v[o1 + k];
            v[o1 + k] = v[o2 + k];
            v[o2 + k] = t;
          }
        }
        attr.needsUpdate = true;
      }
    }
    const nor = geo.attributes.normal;
    if (nor) {
      for (let i = 0; i < nor.count; i++) {
        nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
      }
      nor.needsUpdate = true;
    }
    fixed++;
  });
  return fixed;
}

/** v3.0.3 · Endurece el modelo tras la carga (opaco, doble cara, sin brillos
 *  metálicos falsos). Compartido por el GLB externo y el incrustado. */
function hardenPaddle(model) {
  const fixedMeshes = fixInvertedMeshes(model);
  if (fixedMeshes) {
    console.info(`Pala: ${fixedMeshes} malla(s) con winding/normales invertidos corregida(s)`);
  }
  model.traverse((o) => {
    if (o.isMesh) {
      // AUDIT3 · SIN SOMBRA DE PALA (petición del dueño: «la raqueta está
      // proyectando sombra… si suprimimos la sombra de la pala igual
      // ganamos también fluidez. La pelota sí, dejarla»): un caster que se
      // mueve CADA FRAME forzaba el volcado del mapa 1024² continuo
      // (FLUID4 de dump-a-demanda, derrotado). La sombra visible de la
      // bola vive en su blob de contacto (updateBlobShadow) y su caster
      // se queda; la pala NO aporta al gameplay — fuera del depth pass.
      o.castShadow = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        // Doble cara: evita caras invertidas del GLB; la pala se ve bien
        // por ambos lados (goma roja / madera) desde cualquier ángulo.
        m.side = THREE.DoubleSide;
        m.shadowSide = THREE.DoubleSide;
        // v2.21 · TRANSPARENCIA FANTASMA: los exportadores suelen marcar
        // BLEND aunque la textura sea RGB sin canal alfa y el alfa base
        // sea 1. GLTFLoader entonces fija transparent=true Y
        // depthWrite=false (three#17706): la pala se dibuja en el pase
        // transparente sin escribir profundidad y, con doble cara, se
        // ven las caras internas (efecto radiografía / "invertida").
        // Si no hay transparencia real, devolvemos el material al pase
        // opaco con depthWrite=true. Es el arreglo definitivo del
        // "efecto invertido" reportado desde la v1.
        if (m.transparent && m.opacity >= 1 && !m.alphaTest) {
          m.transparent = false;
          m.depthWrite = true;
        }
        m.needsUpdate = true;
        if (m.isMeshStandardMaterial) {
          m.metalness = Math.min(m.metalness ?? 0, 0.35);
          m.roughness = Math.max(m.roughness ?? 0.75, 0.45);
          m.envMapIntensity = 0.9;
        }
      }
    }
  });
  return model;
}

/** v3.0.3 · Carga el GLB de la pala desde assets/pala/pala.glb — la pala
 *  no vive dentro del código: sustituir ese archivo cambia la pala de todo
 *  el juego sin tocar nada (pedido del dueño para crecer por assets).
 *  C2 (r129 · ola 3): ya NO hay copia base64 en el HTML — si el GLB falta,
 *  resuelve null y makePaddleVisual dibuja la pala procedural. */
export function loadPaddleModel() {
  return new Promise((resolve) => {
    const loader = new GLTFLoader();
    fetch('assets/pala/pala.glb')
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((buf) => new Promise((res, rej) => loader.parse(buf, '', (g) => res(g), rej)))
      .then((gltf) => {
        console.info('Pala: modelo EXTERNO assets/pala/pala.glb cargado');
        // v3.7.5-PAD1 · calibración milimétrica GLB↔SDF: mide los vértices
        // reales y escribe PADDLE_GEOM (hoja elíptica + mango + mando).
        try { calibratePaddleGeom(gltf.scene); } catch (eCal) { /* sin calibración: legado */ }
        resolve(hardenPaddle(gltf.scene));
      })
      .catch(() => {
        console.warn('Pala: GLB externo no disponible — pala procedural');
        resolve(null);
      });
  });
}

/* =====================================================================
 *  v3.7.5-PAD1 · CALIBRACIÓN MILIMÉTRICA GLB↔SDF (spec del dueño).
 *  Recorre TODOS los vértices del modelo aplicando EXACTAMENTE el
 *  transform de makePaddleVisual(model, 'grip') (matriz mundo relativa a
 *  la raíz · PALA_SCALE · y += −PALA_GRIP_Y·PALA_SCALE) y mide:
 *   · caja envolvente global [minY, maxY];
 *   · separación hoja/mango por PERFIL DE ANCHURA (la hoja es ancha, el
 *     mango estrecho: franjas Y con anchura > 0.6·P90(anchuras) = hoja —
 *     el corte y>42 % + regla |x−midX| del spec se queda corto con el
 *     GLB real, cuya hoja está descentrada 24 mm por la rotación interna
 *     del glTF y cuyo cuello sube por encima del corte);
 *   · centro real de la hoja (bx, by, bz) = centroide de sus vértices,
 *     semiejes rx/ry de su bbox y semigrosor halfT = P90(|z−bz|);
 *   · mango: límites [hanMinY, hanMaxY], eje (hx, hz) y radio de varilla
 *     por MEDIANA de anchura (el flare del cuello no contamina);
 *   · mando/puño: esfera en el origen del grip (−bx, −by, −bz) r 0.036.
 *
 *  v3.7.6-PAD2 · MANGO ORIENTADO A→B Y MANDO ANTI-INVASIÓN:
 *   · extremos A (cuello) y B (base) = centroides del TERCIO SUPERIOR y
 *     TERCIO INFERIOR de los vértices del mango, respecto al centro de la
 *     hoja (bx0, by0, bz0) — el segmento sigue el tilt REAL del GLB;
 *   · radio real hanR = P75 de la distancia PERPENDICULAR de los vértices
 *     del mango al segmento A→B (no la semianchura del bbox, que en
 *     pala_pro.glb daba 42,1 mm), clámpado estrictamente a [0.013, 0.018];
 *   · regla ANTI-SALTO en el cuello: A se recorta a lo largo de B→A hasta
 *     que el casquete superior (A + dir·hanR) no penetre más de 2 mm
 *     dentro del contorno de la elipse de la hoja (adiós al escalón de
 *     +14 mm encima de la goma);
 *   · regla ANTI-INVASIÓN del mando: centro SOBRE EL EJE del mango a
 *     ≥ 0.048 m de A (hacia B) con gripR = 0.026 m — se verifica
 *     matemáticamente que gripY + gripR + ballRadius < −bladeRy.
 *  Escribe PADDLE_GEOM (c04) y lo expone en window.__PP_PADDLE_GEOM para
 *  inspección QA. Cero efectos sobre la pala de la IA (que sigue con los
 *  constantes legados) y sobre los headless sin GLB (calibrated=false).
 *  Una sola vez por carga: fuera del bucle caliente, allocations OK. */
const _calV = new THREE.Vector3();
const _calRel = new THREE.Matrix4();
export function calibratePaddleGeom(model) {
  if (!model || !model.isObject3D) return null;
  model.updateMatrixWorld(true);
  const verts = [];
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    _calRel.copy(model.matrixWorld).invert().multiply(o.matrixWorld);
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      _calV.fromBufferAttribute(pos, i).applyMatrix4(_calRel);
      verts.push(
        _calV.x * PALA_SCALE,
        _calV.y * PALA_SCALE - PALA_GRIP_Y * PALA_SCALE,
        _calV.z * PALA_SCALE,
      );
    }
  });
  const n = verts.length / 3;
  if (n < 24) return null;                       // geometría insuficiente: nada

  // --- bbox global + semigrosor Z por franja (discriminador hoja/mango) ---
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = verts[i * 3], y = verts[i * 3 + 1], z = verts[i * 3 + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const H = maxY - minY;
  if (!(H > 1e-3)) return null;

  // --- separación hoja/mango por perfil de anchura ---
  const NS = 32;
  const wMin = new Float64Array(NS).fill(Infinity);
  const wMax = new Float64Array(NS).fill(-Infinity);
  const zMin = new Float64Array(NS).fill(Infinity);
  const zMax = new Float64Array(NS).fill(-Infinity);
  const wN = new Float64Array(NS);
  for (let i = 0; i < n; i++) {
    const y = verts[i * 3 + 1];
    let s = Math.floor(((y - minY) / H) * NS);
    if (s < 0) s = 0; if (s >= NS) s = NS - 1;
    const x = verts[i * 3], z = verts[i * 3 + 2];
    if (x < wMin[s]) wMin[s] = x;
    if (x > wMax[s]) wMax[s] = x;
    if (z < zMin[s]) zMin[s] = z;
    if (z > zMax[s]) zMax[s] = z;
    wN[s]++;
  }
  const widths = [];
  for (let s = 0; s < NS; s++) if (wN[s] >= 3) widths.push(wMax[s] - wMin[s]);
  if (widths.length < 6) return null;
  widths.sort((a, b) => a - b);
  const wP90 = widths[Math.min(widths.length - 1, Math.ceil(0.9 * (widths.length - 1)))];
  let zMaxAll = 0;
  for (let s = 0; s < NS; s++) if (wN[s] >= 3) { const z0 = (zMax[s] - zMin[s]) / 2; if (z0 > zMaxAll) zMaxAll = z0; }
  // Umbral hoja/mango por BRECHA: el cuarto inferior de la altura es MANGO
  // puro (su anchura máxima es la varilla/base); la hoja es mucho más ancha.
  let hQmax = 0;
  for (let s = 0; s < NS; s++) {
    if (wN[s] < 3) continue;
    const y0 = minY + H * s / NS;
    if (y0 > minY + 0.25 * H) break;             // sólo el cuarto inferior
    const w0 = wMax[s] - wMin[s];
    if (w0 > hQmax) hQmax = w0;
  }
  const wThr = Math.max(1.15 * hQmax, 0.3 * wP90);

  // NÚCLEO de hoja (franjas anchas) + EXTENSIÓN por ADELGAZAMIENTO:
  // la punta/arcos de un disco se afinan continuamente — una franja vecina a
  // la hoja con anchura > 0.3·P90 y SEMIGROSOR Z fino (< 0.62·zMax global)
  // también es hoja (la base ancha y GRUESA del mango de pala_pro.glb no pasa:
  // z 9.4 > 0.62·9.4). Dos pasadas (arriba y abajo) hasta punto fijo.
  const esHoja = new Uint8Array(NS);
  for (let s = 0; s < NS; s++) {
    if (wN[s] < 3) continue;
    if (wMax[s] - wMin[s] > wThr) esHoja[s] = 1;
  }
  const zFine = 0.62 * zMaxAll, wExt = 0.3 * wP90;
  for (let pass = 0; pass < 2; pass++) {
    for (let s = 1; s < NS; s++) {
      if (wN[s] < 3 || esHoja[s]) continue;
      if (!esHoja[s - 1]) continue;
      const zH = (zMax[s] - zMin[s]) / 2;
      if (wMax[s] - wMin[s] > wExt && zH < zFine) esHoja[s] = 1;
    }
    for (let s = NS - 2; s >= 0; s--) {
      if (wN[s] < 3 || esHoja[s]) continue;
      if (!esHoja[s + 1]) continue;
      const zH = (zMax[s] - zMin[s]) / 2;
      if (wMax[s] - wMin[s] > wExt && zH < zFine) esHoja[s] = 1;
    }
  }

  // --- métricas HOJA (franclas anchas/finas) y MANGO (el resto) ---
  let nb = 0;
  let bMinX = Infinity, bMaxX = -Infinity, bMinY = Infinity, bMaxY = -Infinity, bMinZ = Infinity, bMaxZ = -Infinity;
  let hMinY = Infinity, hMaxY = -Infinity;
  const vertsMango = [];                      // PAD2 · vértices clasificados MANGO
  for (let i = 0; i < n; i++) {
    const x = verts[i * 3], y = verts[i * 3 + 1], z = verts[i * 3 + 2];
    let s = Math.floor(((y - minY) / H) * NS);
    if (s < 0) s = 0; if (s >= NS) s = NS - 1;
    if (esHoja[s]) {
      nb++;
      if (x < bMinX) bMinX = x; if (x > bMaxX) bMaxX = x;
      if (y < bMinY) bMinY = y; if (y > bMaxY) bMaxY = y;
      if (z < bMinZ) bMinZ = z; if (z > bMaxZ) bMaxZ = z;
    } else {
      if (y < hMinY) hMinY = y; if (y > hMaxY) hMaxY = y;
      vertsMango.push(x, y, z);
    }
  }
  if (nb < 12 || nb >= n) return null;           // separación sin señal: nada
  // PAD1 · centro REAL de la hoja = CENTRO DE SU CAJA envolvente: el centroide
  // de vértices está sesgado (mallas shell densas en el aro + cuello que baja
  // del disco); el centro de bbox es estable y coincide <1 mm con la medición
  // independiente por mallas del GLB.
  const bx = (bMinX + bMaxX) / 2, by = (bMinY + bMaxY) / 2, bz = (bMinZ + bMaxZ) / 2;
  const rx = (bMaxX - bMinX) / 2, ry = (bMaxY - bMinY) / 2;
  if (!(rx > 0.01 && ry > 0.01)) return null;
  // PAD1 · alcance REAL del mango (para hanY1): los vértices del CUELLO caen
  // en franjas clasificadas hoja (la del disco domina su anchura) pero viven
  // FUERA de la elipse de la hoja y POR DEBAJO de su centro — son mango y
  // suben hMaxY hasta la unión real cuello↔hoja (sin hueco en la unión).
  for (let i = 0; i < n; i++) {
    const x = verts[i * 3], y = verts[i * 3 + 1];
    if (y >= by) continue;                                   // sólo bajo el centro
    const ex = (x - bx) / rx, ey = (y - by) / ry;
    if (ex * ex + ey * ey <= 1) continue;                    // dentro de la hoja
    if (y > hMaxY) hMaxY = y;
  }
  // semigrosor REAL de la hoja: P90(|z − bz|) (el cuello más grueso no manda)
  const dzAbs = [];
  for (let i = 0; i < n; i++) {
    const y = verts[i * 3 + 1];
    let s = Math.floor(((y - minY) / H) * NS);
    if (s < 0) s = 0; if (s >= NS) s = NS - 1;
    if (esHoja[s]) dzAbs.push(Math.abs(verts[i * 3 + 2] - bz));
  }
  dzAbs.sort((a, b) => a - b);
  const halfT = dzAbs[Math.min(dzAbs.length - 1, Math.ceil(0.9 * (dzAbs.length - 1)))];

  // --- mango: eje y radio de VARILLA por mediana (el flare no contamina) ---
  const hH = hMaxY - hMinY;
  const NSH = 12;
  const hW = [], hXc = [], hZc = [];
  for (let s = 0; s < NSH; s++) {
    const y0 = hMinY + hH * s / NSH, y1 = hMinY + hH * (s + 1) / NSH;
    let mnX = Infinity, mxX = -Infinity, sx = 0, sz = 0, cn = 0;
    for (let i = 0; i < n; i++) {
      const y = verts[i * 3 + 1];
      if (y < y0 || y >= y1) continue;
      let s2 = Math.floor(((y - minY) / H) * NS);
      if (s2 < 0) s2 = 0; if (s2 >= NS) s2 = NS - 1;
      if (esHoja[s2]) continue;                    // hoja: fuera
      const x = verts[i * 3], z = verts[i * 3 + 2];
      if (x < mnX) mnX = x; if (x > mxX) mxX = x;
      sx += x; sz += z; cn++;
    }
    if (cn >= 3) { hW.push(mxX - mnX); hXc.push(sx / cn); hZc.push(sz / cn); }
  }
  let hx = 0, hz = 0, hR = 0;
  if (hW.length >= 3) {
    const wSorted = [...hW].sort((a, b) => a - b);
    const med = wSorted[Math.floor(wSorted.length / 2)];
    let cn = 0, sx = 0, sz = 0, mxHalf = 0;
    for (let k = 0; k < hW.length; k++) {
      if (hW[k] > med * 1.3) continue;           // franja del flare del cuello: fuera
      sx += hXc[k]; sz += hZc[k]; cn++;
      if (hW[k] / 2 > mxHalf) mxHalf = hW[k] / 2;
    }
    if (cn > 0) { hx = sx / cn; hz = sz / cn; hR = mxHalf; }
  } else {
    // respaldo: centroide directo del mango
    let sx = 0, sz = 0, cn = 0;
    for (let i = 0; i < n; i++) {
      const y = verts[i * 3 + 1];
      let s = Math.floor(((y - minY) / H) * NS);
      if (s < 0) s = 0; if (s >= NS) s = NS - 1;
      if (esHoja[s]) continue;
      sx += verts[i * 3]; sz += verts[i * 3 + 2]; cn++;
    }
    if (cn > 0) { hx = sx / cn; hz = sz / cn; }
  }

  /* ===================================================================
   *  PAD2 · MANGO ORIENTADO A→B Y MANDO ANTI-INVASIÓN
   *  -------------------------------------------------------------------
   *  A = centroide del TERCIO SUPERIOR del mango (zona cuello) y B =
   *  centroide del TERCIO INFERIOR (base), respecto al centro de la
   *  hoja — el segmento 3D sigue el tilt REAL del GLB (21,5° en
   *  pala.glb, el glTF trae una rotación interna). Radio real = P75 de
   *  la distancia PERPENDICULAR de los vértices del mango al segmento
   *  (la semianchura del bbox inflaba pala_pro.glb a 42,1 mm), clámpado
   *  a [0.013, 0.018] m. A se RECORTA a lo largo de B→A hasta que el
   *  casquete superior (A + dir·hanR) no penetre más de 2 mm dentro del
   *  contorno de la elipse de la hoja (anti-salto del cuello). El mando
   *  se fija SOBRE EL EJE a ≥ 48 mm de A hacia B con gripR = 0.026 m y
   *  se verifica gripY + gripR + ballRadius < −bladeRy (anti-invasión).
   *  =================================================================== */
  let aMx = 0, aMy = -0.086, aMz = 0, bMx = 0, bMy = -0.185, bMz = 0;   // defaults PAD2
  let hanRP75 = 0.015;
  let gripPx = Math.min(-bx, -ry - 0.048), gripPy = Math.min(-by, -ry - 0.048), gripPz = -bz; // respaldo seguro
  {
    const nM = vertsMango.length / 3;
    if (nM >= 12) {
      let mMinY = Infinity, mMaxY = -Infinity;
      for (let i = 0; i < nM; i++) {
        const y = vertsMango[i * 3 + 1];
        if (y < mMinY) mMinY = y;
        if (y > mMaxY) mMaxY = y;
      }
      const mH = mMaxY - mMinY;
      if (mH > 1e-3) {
        let nA = 0, nB = 0, sax = 0, say = 0, saz = 0, sbx = 0, sby = 0, sbz = 0;
        for (let i = 0; i < nM; i++) {
          const x = vertsMango[i * 3], y = vertsMango[i * 3 + 1], z = vertsMango[i * 3 + 2];
          if (y >= mMinY + (2 / 3) * mH) { sax += x; say += y; saz += z; nA++; }
          else if (y <= mMinY + (1 / 3) * mH) { sbx += x; sby += y; sbz += z; nB++; }
        }
        if (nA > 0 && nB > 0) {
          // centroides crudos (frame montura) y vector del segmento
          const axC = sax / nA, ayC = say / nA, azC = saz / nA;
          const bxC = sbx / nB, byC = sby / nB, bzC = sbz / nB;
          const vax = bxC - axC, vay = byC - ayC, vaz = bzC - azC;
          const va2 = vax * vax + vay * vay + vaz * vaz;
          if (va2 > 1e-10) {
            // radio REAL: P75 de la distancia perpendicular al segmento A→B
            const perp = [];
            for (let i = 0; i < nM; i++) {
              const px = vertsMango[i * 3] - axC, py = vertsMango[i * 3 + 1] - ayC, pz = vertsMango[i * 3 + 2] - azC;
              let h = (px * vax + py * vay + pz * vaz) / va2;
              if (h < 0) h = 0; else if (h > 1) h = 1;
              perp.push(Math.hypot(px - vax * h, py - vay * h, pz - vaz * h));
            }
            perp.sort((a, b) => a - b);
            hanRP75 = Math.min(0.018, Math.max(0.013,
              perp[Math.min(perp.length - 1, Math.ceil(0.75 * (perp.length - 1)))]));
            // A/B al FRAME CENTRO-DE-HOJA (resta el centro real de la hoja)
            aMx = axC - bx; aMy = ayC - by; aMz = azC - bz;
            bMx = bxC - bx; bMy = byC - by; bMz = bzC - bz;
            // ANTI-SALTO: recorte de A a lo largo de B→A hasta que el casquete
            // superior (A + dir·hanR) no penetre > 2 mm en el contorno de la
            // elipse (distancia 2D firmada ≥ −2 mm)
            const lab = Math.sqrt(va2);
            const dIx = -vax / lab, dIy = -vay / lab, dIz = -vaz / lab;  // B→A (sube)
            for (let it = 0; it < 32; it++) {
              const px = aMx + dIx * hanRP75, py = aMy + dIy * hanRP75;
              const k0 = Math.hypot(px / rx, py / ry);
              const k1 = Math.hypot(px / (rx * rx), py / (ry * ry));
              const q = k0 > 1e-9 ? (k0 * (k0 - 1)) / Math.max(k1, 1e-9) : -Math.min(rx, ry);
              if (q >= -0.002) break;
              const paso = -q - 0.002;
              aMx -= dIx * paso; aMy -= dIy * paso; aMz -= dIz * paso;
            }
            // ANTI-INVASIÓN: mando SOBRE EL EJE a ≥ 48 mm de A hacia B, con
            // gripR 0.026 — la esfera expandida por la bola JAMÁS solapa la hoja
            const vbx2 = bMx - aMx, vby2 = bMy - aMy, vbz2 = bMz - aMz;
            const vl2 = Math.hypot(vbx2, vby2, vbz2);
            if (vl2 > 1e-6) {
              const gDX = vbx2 / vl2, gDY = vby2 / vl2, gDZ = vbz2 / vl2;
              let gt = 0.048;
              if (gDY < -1e-9) {
                const need = (-ry - 0.026 - DIMS.ballRadius - aMy) / gDY;
                if (need > gt) gt = need;
              }
              if (gt > vl2) gt = vl2;      // tope duro: jamás pasa de B
              gripPx = aMx + gDX * gt;
              gripPy = aMy + gDY * gt;
              gripPz = aMz + gDZ * gt;
            }
          }
        }
      }
    }
  }

  // --- escribir PADDLE_GEOM (frame centro-de-hoja) ---
  const G = PADDLE_GEOM;
  G.bladeOffX = bx;
  G.bladeOffY = by;
  G.bladeOffZ = bz;
  G.bladeRx = rx;
  G.bladeRy = ry;
  G.bladeHalfT = Math.max(0.004, halfT);
  G.hanOffX = hx - bx;
  G.hanOffZ = hz - bz;
  G.hanY0 = hMinY - by;
  G.hanY1 = Math.min(-ry * 0.85, hMaxY - by);
  G.hanAx = aMx; G.hanAy = aMy; G.hanAz = aMz;      // PAD2 · cápsula orientada A→B
  G.hanBx = bMx; G.hanBy = bMy; G.hanBz = bMz;
  G.hanR = hanRP75;                                  // PAD2 · P75 perpendicular, [13, 18] mm
  G.gripOffX = gripPx;                               // PAD2 · mando sobre el eje, ≥ 48 mm de A
  G.gripOffY = gripPy;
  G.gripOffZ = gripPz;
  G.gripR = 0.026;                                   // PAD2 · antes 0.036 invadía la hoja
  G.calibrated = true;
  try { window.__PP_PADDLE_GEOM = G; } catch (e) { /* headless */ }
  console.info(`Pala: PADDLE_GEOM calibrado del GLB · hoja (${(bx * 1000).toFixed(1)}, ${(by * 1000).toFixed(1)}, ${(bz * 1000).toFixed(1)}) mm · rx ${(rx * 1000).toFixed(1)} · ry ${(ry * 1000).toFixed(1)} · halfT ${(G.bladeHalfT * 1000).toFixed(1)} · mango A→B (${(G.hanAx * 1000).toFixed(1)}, ${(G.hanAy * 1000).toFixed(1)}, ${(G.hanAz * 1000).toFixed(1)})→(${(G.hanBx * 1000).toFixed(1)}, ${(G.hanBy * 1000).toFixed(1)}, ${(G.hanBz * 1000).toFixed(1)}) mm · hanR ${(G.hanR * 1000).toFixed(1)} mm · mando (${(G.gripOffX * 1000).toFixed(1)}, ${(G.gripOffY * 1000).toFixed(1)}, ${(G.gripOffZ * 1000).toFixed(1)}) r ${(G.gripR * 1000).toFixed(0)} mm`);
  return G;
}

/**
 * Instancia de la pala.
 *  mode='grip'  -> el punto de agarre queda en el origen (para el mando)
 *  mode='center'-> el centro de la hoja queda en el origen (para la IA)
 */
export function makePaddleVisual(model, mode) {
  const g = new THREE.Group();
  if (model) {
    const inst = model.clone(true);
    inst.scale.setScalar(PALA_SCALE);
    inst.position.y = mode === 'grip'
      ? -PALA_GRIP_Y * PALA_SCALE
      : -PALA_BLADE_Y * PALA_SCALE;
    g.add(inst);
  } else {
    // fallback: pala procedural si el GLB no cargara
    const R = 0.0795;
    const blade = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, 0.014, 32),
      [
        new THREE.MeshStandardMaterial({ color: 0xb98a5a, roughness: 0.7, side: THREE.DoubleSide }),
        new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.95, side: THREE.DoubleSide }),
        new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.95, side: THREE.DoubleSide }),
      ],
    );
    blade.rotation.x = Math.PI / 2;
    blade.position.y = mode === 'grip' ? 0.14 : 0;
    blade.castShadow = false;   // AUDIT3 · sin sombra de pala (como el GLB)
    g.add(blade);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.02, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x8a6540, roughness: 0.8 }),
    );
    handle.position.set(0, mode === 'grip' ? 0.02 : -0.12, -0.055);
    g.add(handle);
  }
  return g;
}

/* =====================================================================
 *  v2.38 · PISTOLA DE RAYOS (superpoder ARKANOID)
 *  Carga el GLB incrustado y devuelve un grupo listo para el mando libre:
 *  cañón hacia -Z, empuñadura hacia -Y, origen en el punto de agarre.
 *  Sin GLB (o si falla): pistola procedural low-poly de respaldo.
 * ===================================================================== */
/* v2.38 · PISTOLA DE RAYOS (superpoder ARKANOID)
 * v2.45 · pistol.glb del JUGADOR: análisis de la geometría real del GLB —
 * el cañón YA apunta a -Z del mundo glTF (PCA de la corrediza: desvío 1,4°)
 * y la empuñadura cae hacia -Y, así que el pitch de montaje es 0 (el 60° de
 * v2.44 la ponía "apuntando al cielo"). El modelo se escala a tamaño real
 * (×0,05 → 18,8 cm de largo) y se RECENTRA dejando el PUÑO en el origen del
 * grip: la mano agarra la empuñadura como en una pistola de verdad. */
const GUN_MOUNT_PITCH = 0;
const GUN_SCALE = 0.05;
const GUN_GRIP = { x: 1.5504, y: -0.9415, z: 1.4313 };   // ancla del puño (coords modelo)
const GUN_MUZZLE = new THREE.Vector3(0.0003, 0.092, -0.163); // boca del cañón (m, en montura)

export function loadGunModel() {
  return new Promise((resolve) => {
    // C2 (r129): el GLB vive en assets/externos/gun.glb (antes base64).
    // Sin GLB o si falla: null → pistola procedural de makeGunVisual.
    const loader = new GLTFLoader();
    fetch('assets/externos/gun.glb')
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((buf) => {
        loader.parse(buf, '', (gltf) => {
        const model = gltf.scene;
        fixInvertedMeshes(model);
        model.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = false;   // AUDIT3 · la pistola acompaña a la mano
                                  // CADA FRAME — mismo coste que la pala, fuera
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (!m) continue;
            m.side = THREE.FrontSide;
            if (m.transparent && m.opacity >= 1 && !m.alphaTest) {
              m.transparent = false;
              m.depthWrite = true;
            }
            m.needsUpdate = true;
            if (m.isMeshStandardMaterial) {
              m.envMapIntensity = 0.9;
              // respeta el emissive de las piezas energéticas del GLB
              if (!m.emissive) m.emissive = new THREE.Color(0x000000);
            }
          }
        });
          resolve(model);
        }, () => resolve(null));
      })
      .catch(() => resolve(null));
  });
}

export function makeGunVisual(model) {
  const g = new THREE.Group();
  if (model) {
    const inner = model.clone(true);
    // v2.45 · ENCAJE EN LA MANO: escala real y el PUÑO de la empuñadura en
    // el origen del grip (cañón nativo hacia -Z, pitch 0 — ver constante).
    inner.scale.setScalar(GUN_SCALE);
    inner.position.set(
      -GUN_GRIP.x * GUN_SCALE,
      -GUN_GRIP.y * GUN_SCALE + 0.012,
      -GUN_GRIP.z * GUN_SCALE);
    inner.rotation.x = GUN_MOUNT_PITCH;
    g.add(inner);
  } else {
    // respaldo procedural: pistola de rayos low-poly (mismo encaje)
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.058, 0.175),
      new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.38, metalness: 0.85 }));
    body.position.set(0, 0.052, -0.03);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0135, 0.0135, 0.07, 16),
      new THREE.MeshStandardMaterial({ color: 0x1f2227, roughness: 0.45, metalness: 0.85 }));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.056, -0.135);
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.015, 16),
      new THREE.MeshStandardMaterial({
        color: 0xff9a3c, emissive: 0xff7a1a, emissiveIntensity: 1.4, roughness: 0.3,
      }));
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0.056, -0.173);
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.118, 0.049),
      new THREE.MeshStandardMaterial({ color: 0x1a1c21, roughness: 0.92, metalness: 0.15 }));
    grip.position.set(0, -0.03, 0.037);
    grip.rotation.x = 0.34;
    g.add(body, barrel, tip, grip);
  }
  return g;
}

/* =====================================================================
 *  CONSTANTES (unidades SI · mesa reglamentaria ITTF)
 * ===================================================================== */

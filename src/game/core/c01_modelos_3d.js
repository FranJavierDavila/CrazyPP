import * as THREE from 'three';

/* ═════════════════════════════════════════════════════════════════════
 * c01 · MODELO DE PALA — EXTRAÍDO del monolito vivo game.html (fuente
 * REAL actual: pala_real.glb del dueño + modo METROS de FASE 202).
 * ═════════════════════════════════════════════════════════════════════ */

const PALA_SCALE = 0.026;

const PALA_GRIP_Y = -2.9;

const PALA_BLADE_Y = 2.1115;

const PALA_UNIDADES = {
  modo: 'legado',            // 'metros' | 'legado'
  escala: PALA_SCALE,        // escala ADICIONAL de montaje (1 en metros)
  gripY: PALA_GRIP_Y,        // Y del agarre en unidades del modelo ('grip')
  hojaY: PALA_BLADE_Y,       // Y del centro de la goma en unidades del modelo
  altoM: 0,                  // alto crudo validado (m)
  gomaM: 0,                  // centro de goma medido (m, frame agarre)
  fatal: null,               // 'cm' | 'alto:…' — integración parada
  validado: false,
};

function calibratePaddleGeom(model) {
  if (!model || !model.isObject3D) return null;
  /* AVT2 fase 202 · VALIDACIÓN DE UNIDADES ANTES DE MEDIR: el GLB del
   * dueño (pala_real.glb) viene en METROS con el origen en el agarre —
   * sus vértices entran CRUDOS (sin PALA_SCALE ni desplazamiento: el
   * frame de calibración ES el frame del asset). La histórica pala.glb
   * conserva byte a byte su camino legado (×0.026, grip a origen). Si el
   * asset viniera en CENTÍMETROS la validación PARA la integración. */
  validarUnidadesPala(model);
  const enMetros = PALA_UNIDADES.modo === 'metros';
  const escCal = enMetros ? 1 : PALA_SCALE;
  const gripShift = enMetros ? 0 : PALA_GRIP_Y * PALA_SCALE;
  model.updateMatrixWorld(true);
  const verts = [];
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    _calRel.copy(model.matrixWorld).invert().multiply(o.matrixWorld);
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      _calV.fromBufferAttribute(pos, i).applyMatrix4(_calRel);
      verts.push(
        _calV.x * escCal,
        _calV.y * escCal - gripShift,
        _calV.z * escCal,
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
  G.modoUnidades = enMetros ? 'metros' : 'legado';   // AVT2 fase 202
  if (enMetros) {
    // AVT2 fase 202 · el CENTRO DE LA GOMA medido alimenta PALA_UNIDADES:
    // el punto visual (0, hojaY, 0) del asset = el centro del disco físico
    // (alineación 1:1 goma visual ↔ disco c04/c05 que exige el dueño)
    PALA_UNIDADES.hojaY = by;
    PALA_UNIDADES.gomaM = +by.toFixed(5);
  }
  try { window.__PP_PADDLE_GEOM = G; } catch (e) { /* headless */ }
  console.info(`Pala: PADDLE_GEOM calibrado del GLB · hoja (${(bx * 1000).toFixed(1)}, ${(by * 1000).toFixed(1)}, ${(bz * 1000).toFixed(1)}) mm · rx ${(rx * 1000).toFixed(1)} · ry ${(ry * 1000).toFixed(1)} · halfT ${(G.bladeHalfT * 1000).toFixed(1)} · mango A→B (${(G.hanAx * 1000).toFixed(1)}, ${(G.hanAy * 1000).toFixed(1)}, ${(G.hanAz * 1000).toFixed(1)})→(${(G.hanBx * 1000).toFixed(1)}, ${(G.hanBy * 1000).toFixed(1)}, ${(G.hanBz * 1000).toFixed(1)}) mm · hanR ${(G.hanR * 1000).toFixed(1)} mm · mando (${(G.gripOffX * 1000).toFixed(1)}, ${(G.gripOffY * 1000).toFixed(1)}, ${(G.gripOffZ * 1000).toFixed(1)}) r ${(G.gripR * 1000).toFixed(0)} mm`);
  return G;
}

function makePaddleVisual(model, mode) {
  const g = new THREE.Group();
  if (model) {
    /* AVT2 fase 202 · el montaje lee PALA_UNIDADES (validadas en carga):
     * en METROS el asset entra 1:1 (escala 1 · el origen del asset ES el
     * agarre · la goma cae en su Y medida) — fin de los constantes duros
     * de la pala histórica en el camino vivo. */
    const U = PALA_UNIDADES;
    const esc = U.modo === 'metros' ? 1 : PALA_SCALE;
    const gripYv = U.modo === 'metros' ? 0 : PALA_GRIP_Y;
    const hojaYv = U.modo === 'metros' ? (U.hojaY || PALA_BLADE_Y) : PALA_BLADE_Y;
    const inst = model.clone(true);
    inst.scale.setScalar(esc);
    inst.position.y = mode === 'grip'
      ? -gripYv * esc
      : -hojaYv * esc;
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
    blade.castShadow = true;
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

export { PALA_SCALE, PALA_GRIP_Y, PALA_BLADE_Y, PALA_UNIDADES,
  calibratePaddleGeom, makePaddleVisual };

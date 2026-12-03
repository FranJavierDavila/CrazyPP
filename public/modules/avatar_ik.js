/* =====================================================================
 * CRAZY PING PONG · AVT2 (v3.10.0) · MÓDULO ES · AVATAR SKINNED IK (GLB)
 * (artefacto de la serie MOD90 — se carga en 05a_modules.html y el
 * monolito lo consume por globalThis.PP_AVIK, patrón PP_PHYS/PP_AUDIO)
 * =====================================================================
 * Módulo del DUEÑO (espec literal, Bloque C · AVT2): carga el GLB de
 * Tripo (rig Mixamo), resuelve IK analítica CERRADA de 2 huesos sobre
 * los huesos REALES mixamorig:RightArm → mixamorig:RightForeArm →
 * mixamorig:RightHand (o los izquierdos si el preset es zurdo) y aplica
 * biomecánica orgánica por fases de golpeo, garantizando CERO
 * allocations por frame y margen estricto tras la mesa (≥ 0,25 m por
 * detrás de su borde, sin invadir jamás el tablero).
 *
 * REVISIÓN del dueño (fase 201 · frente / brazo / encuadre) — 3 fixes:
 *  1 · FRENTE HACIA LA MESA: el GLB real de Tripo («Basico_Male») NO
 *      mira a +Z como decía el JSON — VERIFICADO EN ESCENA (probe +
 *      capturas): la malla visible mira a −Z y el rig viene ESPEJADO
 *      (los hombros Left/Right están intercambiados respecto al cuerpo
 *      visible; el cross de hombros dice +Z y MIENTE). bindGlbAvatar
 *      detecta el frente real muestreando la SkinnedMesh CON skinning
 *      (bandas cara/boca/pecho: densidad + extremo sobre el eje delgado
 *      del busto) y aplica la corrección de yaw en modelHolder, de modo
 *      que el pecho, la visera y el frente del torso miran SIEMPRE a la
 *      mesa y al jugador (root rota por lado; holder corrige el GLB).
 *      El rig espejado se compensa al elegir cadena: el mapa L/R se
 *      resuelve por lado VISUAL del hombro en el frame ya corregido.
 *  2 · CINEMÁTICA DEL BRAZO SIN TORSIÓN NI PLIEGUE HACIA ATRÁS: en vez
 *      de rotaciones acumuladas en mundo que retorcían el bind pose de
 *      Mixamo (cada frame partía de la pose del frame ANTERIOR y el
 *      arco más corto de setFromUnitVectors arrastraba el roll), el
 *      aiming es REST-RELATIVO: aimBoneFromRest reconstruye cada frame
 *      la orientación desde la pose bind (dirección rest del hueso bajo
 *      el parent actual → delta → deseado), de modo que NUNCA hereda
 *      torsión previa (el alias del _vElbowW viejo queda estructural-
 *      mente imposible: no se lee la pose actual). El vector hombro→
 *      muñeca se resuelve con la IK analítica cerrada en mundo y el
 *      POLO del codo se define en ESPACIO DEL TORSO (root ya orientado
 *      a la mesa): abajo/afuera con el signo del hombro VISUAL de la
 *      cadena — derecha: codo bajo y al costado · revés: codo abierto y
 *      alto — con límite de alcance (0.975·(L1+L2), colapso |L1−L2|+8mm)
 *      y límite por encima de tableTopY (muñeca siempre sobre la
 *      superficie; codo también si su proyección cae sobre la mesa).
 *  3 · ESCALA Y ENCUADRE data-driven: la altura/offset del holder ya no
 *      asume malla y∈[0,1] — se MIDEN los bounds reales de la malla
 *      skinneada en bind y la escala coloca el corte del muslo a
 *      h·0.322 y la coronilla EXACTAMENTE a h (1.80 m de referencia en
 *      IA), siempre detrás de su extremo de mesa con el margen del dueño
 *      (stanceBackOffsetM ≥ 0.25) y de frente (fix 1).
 *
 * Integración MOD90 (v3.10.0-AVT2): se carga en 05a_modules.html como
 * los tres motores de MOD90 y el monolito lo consume SOLO por
 * globalThis.PP_AVIK (patrón PP_PHYS/PP_AUDIO/PP_NET) — sin import
 * estático del monolito: si el módulo o el GLB faltan, el rival
 * procedural de AVT1 sigue mandando (degradación elegante).
 * El GLB vive en assets/avatares/basico.glb — ES EL GLB REAL del dueño
 * (Tripo «Basico_Male»: rig mixamorig 65 huesos, malla de medio cuerpo,
 * 1 material, sin animaciones). El generador scripts/gen_avatar_glb_avt2.mjs
 * queda como respaldo regenerable del placeholder si algún día hiciera
 * falta un GLB de prueba.
 * ===================================================================== */

/**
 * src/game/modules/avatar_ik.js
 * Sistema de Avatar 3D Skinned (Mixamo / Tripo GLB) con IK analítico de 2 huesos,
 * biomecánica orgánica por fases de golpeo y cero allocations por frame.
 */

export const AVATAR_PRESETS = {
  basico: {
    id: 'basico',
    glbUrl: 'assets/avatares/basico.glb',
    defaultHeightM: 1.80,
    handedness: 'right',
    jerseyTint: 0xffffff,
    accentHex: 0x38bdf8,
    stanceBackOffsetM: 0.28,
    aggression: 0.55,
    /* fase 201 · override manual del yaw de frente (rad). null = AUTO
     * (detección por malla en bind). Un GLB futuro con frente raro se
     * corrige poniendo aquí su yaw — sin tocar código. */
    facingYawRad: null,
  },
  clown: {
    id: 'clown',
    glbUrl: 'assets/avatares/basico.glb',
    defaultHeightM: 1.78,
    handedness: 'right',
    jerseyTint: 0xffe4e6,
    accentHex: 0xf43f5e,
    stanceBackOffsetM: 0.26,
    aggression: 0.72,
    facingYawRad: null,
  },
  wizard: {
    id: 'wizard',
    glbUrl: 'assets/avatares/basico.glb',
    defaultHeightM: 1.83,
    handedness: 'left',
    jerseyTint: 0xe0e7ff,
    accentHex: 0x8b5cf6,
    stanceBackOffsetM: 0.32,
    aggression: 0.48,
    facingYawRad: null,
  },
  outlaw: {
    id: 'outlaw',
    glbUrl: 'assets/avatares/basico.glb',
    defaultHeightM: 1.82,
    handedness: 'right',
    jerseyTint: 0xfef3c7,
    accentHex: 0xf59e0b,
    stanceBackOffsetM: 0.25,
    aggression: 0.85,
    facingYawRad: null,
  },
  zombie: {
    id: 'zombie',
    glbUrl: 'assets/avatares/basico.glb',
    defaultHeightM: 1.79,
    handedness: 'right',
    jerseyTint: 0xdcfce7,
    accentHex: 0x10b981,
    stanceBackOffsetM: 0.30,
    aggression: 0.62,
    facingYawRad: null,
  },
};

export function createSkinnedAvatarSystem(THREE) {
  // --- Temporales preasignados a nivel de módulo (CERO allocations por frame) ---
  const _vShoulderW = new THREE.Vector3();
  const _vElbowW = new THREE.Vector3();
  const _vWristW = new THREE.Vector3();
  const _vTargetW = new THREE.Vector3();
  const _vClampedWristW = new THREE.Vector3();
  const _vDirW = new THREE.Vector3();
  const _vPoleW = new THREE.Vector3();
  const _vPoleOrthoW = new THREE.Vector3();
  const _vLookTargetW = new THREE.Vector3();
  const _vHeadPosW = new THREE.Vector3();
  const _vHeadFwdW = new THREE.Vector3();
  const _vLocalTmp = new THREE.Vector3();
  const _vOffTargetW = new THREE.Vector3();
  const _vOffPoleW = new THREE.Vector3();
  /* fase 201 · aiming rest-relativo: dirección REST del hueso en mundo */
  const _vRestDirW = new THREE.Vector3();
  const _vJointRestW = new THREE.Vector3();
  const _vScaleTmp = new THREE.Vector3();
  const _mParentDelta = new THREE.Matrix4();
  const _mRestNow = new THREE.Matrix4();
  const _mRot = new THREE.Matrix4();
  const _mDesired = new THREE.Matrix4();
  const _mLocal = new THREE.Matrix4();

  const _qParentW = new THREE.Quaternion();
  const _qParentInvW = new THREE.Quaternion();
  const _qDeltaW = new THREE.Quaternion();
  const _qDesiredLocal = new THREE.Quaternion();
  const _qTwist = new THREE.Quaternion();
  const _qHeadDesired = new THREE.Quaternion();

  const _axisZ = new THREE.Vector3(0, 0, 1);

  /**
   * Resuelve IK analítico de 2 huesos en coordenadas de mundo.
   * Ley de los cosenos · límite de alcance [ |L1−L2|+8mm , 0.975·(L1+L2) ]
   * · el codo cae en el plano definido por el polo (proyección ortogonal).
   */
  function solveTwoBoneWorld(shoulderW, targetW, poleW, lenA, lenB, outElbowW, outWristW) {
    _vDirW.subVectors(targetW, shoulderW);
    let dist = _vDirW.length();
    if (dist < 1e-5) {
      _vDirW.set(0, -1, 0);
      dist = 1e-5;
    } else {
      _vDirW.divideScalar(dist);
    }

    const minReach = Math.abs(lenA - lenB) + 0.008;
    const maxReach = (lenA + lenB) * 0.975;
    const clampedDist = THREE.MathUtils.clamp(dist, minReach, maxReach);

    if (Math.abs(clampedDist - dist) > 1e-5) {
      outWristW.copy(shoulderW).addScaledVector(_vDirW, clampedDist);
      dist = clampedDist;
    } else {
      outWristW.copy(targetW);
    }

    const dotPole = poleW.dot(_vDirW);
    _vPoleOrthoW.copy(poleW).addScaledVector(_vDirW, -dotPole);
    if (_vPoleOrthoW.lengthSq() < 1e-6) {
      _vPoleOrthoW.set(0, -1, 0).addScaledVector(_vDirW, -_vDirW.y);
      if (_vPoleOrthoW.lengthSq() < 1e-6) _vPoleOrthoW.set(1, 0, 0);
    }
    _vPoleOrthoW.normalize();

    const cosA = THREE.MathUtils.clamp(
      (lenA * lenA + dist * dist - lenB * lenB) / (2 * lenA * dist),
      -1,
      1
    );
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

    outElbowW
      .copy(shoulderW)
      .addScaledVector(_vDirW, lenA * cosA)
      .addScaledVector(_vPoleOrthoW, lenA * sinA);
  }


  /**
   * Aplica degradado alpha suave en la base inferior del medio cuerpo (y < 0.14 en malla Tripo).
   */
  function applyLowerBodyFadeShader(material) {
    if (!material || material.userData.__ppFadeApplied) return;
    material.transparent = true;
    material.depthWrite = true;
    material.userData.__ppFadeApplied = true;
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying float vPpLocalY;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vPpLocalY = position.y;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying float vPpLocalY;`
        )
        .replace(
          '#include <dithering_fragment>',
          `float ppFade = smoothstep(0.01, 0.14, vPpLocalY);
           gl_FragColor.a *= ppFade;
           if (gl_FragColor.a < 0.02) discard;
           #include <dithering_fragment>`
        );
    };
    material.customProgramCacheKey = () => 'pp_avatar_lower_fade_v1';
  }

  /**
   * Envuelve una escena GLTF ya cargada (con rig Mixamo) en un controlador biomecánico completo.
   */
  function bindGlbAvatar(gltfScene, options = {}) {
    const preset = { ...AVATAR_PRESETS.basico, ...options };
    const root = new THREE.Group();
    root.name = 'pp_skinned_avatar_root';

    const modelHolder = new THREE.Group();
    modelHolder.name = 'pp_avatar_model_holder';
    modelHolder.add(gltfScene);
    root.add(modelHolder);

    // Indexar huesos Mixamo y mallas
    const bones = {};
    const materials = [];
    let skinnedMesh = null;

    gltfScene.traverse((obj) => {
      if (obj.isBone || obj.name.startsWith('mixamorig:')) {
        bones[obj.name] = obj;
      }
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false; // Evita culling erróneo cuando el hueso se estira
        if (obj.isSkinnedMesh) skinnedMesh = obj;
        if (obj.material) {
          applyLowerBodyFadeShader(obj.material);
          if (preset.jerseyTint !== undefined) {
            obj.material.color.setHex(preset.jerseyTint);
          }
          materials.push(obj.material);
        }
      }
    });

    // Guardar rotaciones base (bind pose) de huesos clave
    const restQuats = {};
    Object.keys(bones).forEach((k) => {
      restQuats[k] = bones[k].quaternion.clone();
    });

    /* fase 201 · datos de aiming REST-RELATIVO por hueso, capturados en
     * bind CON MATRICES COMPLETAS (a prueba del rig ESPEJADO de Tripo:
     * reconstruir direcciones con quaterniones descompuestos invierte el
     * eje cuando hay espejo en la cadena). Para cada hueso de brazo se
     * guarda: matriz mundo del hueso en bind, matriz mundo inversa de su
     * parent en bind, y el offset hueso→hijo en el frame LOCAL del hueso
     * (medido por matrices, no por node.position de padres distintos).
     * Capturado ANTES de la corrección de frente y de la escala (holder
     * a identidad) — los deltas de parent se las llevan solos. */
    const aimRest = {};
    {
      root.updateMatrixWorld(true);
      ['RightArm', 'RightForeArm', 'LeftArm', 'LeftForeArm'].forEach((p) => {
        const b = bones[`mixamorig:${p}`];
        const hijo = bones[`mixamorig:${p.replace('ForeArm', 'Hand').replace('Arm', 'ForeArm')}`];
        if (!b || !hijo || !b.parent) return;
        const mB = b.matrixWorld.clone();
        const mPInv = b.parent.matrixWorld.clone().invert();
        const vHijo = new THREE.Vector3();
        const vB = new THREE.Vector3();
        hijo.getWorldPosition(vHijo);
        b.getWorldPosition(vB);
        const dW = vHijo.sub(vB);
        if (dW.lengthSq() < 1e-8) return;
        // offset hijo en el frame LOCAL del hueso (via matriz inversa)
        const invB = mB.clone().invert();
        const cLoc = new THREE.Vector3();
        hijo.getWorldPosition(cLoc).applyMatrix4(invB);
        const bLoc = new THREE.Vector3();
        b.getWorldPosition(bLoc).applyMatrix4(invB);
        const dLocal = cLoc.sub(bLoc);
        if (dLocal.lengthSq() < 1e-8) return;
        aimRest[b.name] = { mBindBone: mB, mBindParentInv: mPInv, dChildLocal: dLocal.normalize() };
      });
    }

    /* ===================================================================
     * AVT2 fase 201 · AIMING REST-RELATIVO (sin torsión acumulada)
     * -------------------------------------------------------------------
     * Orienta `bone` para que su dirección REST (hueso→hijo medida en la
     * pose bind) apunte hacia `desiredChildPosW`, reconstruida CADA frame
     * desde la pose bind bajo el parent ACTUAL — nunca desde la orientación
     * del frame anterior. Así el «arco más corto» de setFromUnitVectors no
     * arrastra roll acumulado (el twist del bind pose de Mixamo no se
     * retuerce frame a frame) y el alias del antiguo aimBoneAlongWorld
     * (leer la pose ACTUAL en el mismo temporal que el deseado) queda
     * estructuralmente imposible: aquí no se lee la pose actual. Vive en
     * el closure del bind (aimRest por GLB — varios avatares pueden
     * bindearse del mismo sistema); los temporales son de sistema.
     * El espejo del rig se maneja con MATRICES COMPLETAS: el delta del
     * parent (matriz hoy ⊗ matriz bind⁻¹) cancela el espejo/escala
     * constante de la cadena y queda en rotación pura.
     * `rollRad` aplica la pronación/twist VOLUNTARIA alrededor del eje
     * deseado, sobre la base estable de la pose rest.
     * =================================================================== */
    function aimBoneFromRest(bone, childBone, desiredChildPosW, rollRad = 0) {
      const rest = aimRest[bone.name];
      if (!bone || !bone.parent || !childBone || !rest) return;

      bone.parent.updateWorldMatrix(true, false);

      // 1 · delta del parent desde bind (rotación pura: espejo/escala se
      //     cancelan al multiplicar por la inversa de la matriz de bind)
      _mParentDelta.copy(bone.parent.matrixWorld).multiply(rest.mBindParentInv);

      // 2 · matriz mundo REST del hueso HOY (si volviera a su pose bind)
      _mRestNow.copy(_mParentDelta).multiply(rest.mBindBone);

      // 3 · dirección REST hueso→hijo en mundo HOY (rest dir local ⊗ matriz)
      _vRestDirW.copy(rest.dChildLocal).applyMatrix4(_mRestNow);
      const me = _mRestNow.elements;
      _vRestDirW.x -= me[12]; _vRestDirW.y -= me[13]; _vRestDirW.z -= me[14];

      // 4 · dirección deseada (joint → punto deseado del hijo) en mundo
      bone.getWorldPosition(_vShoulderW);
      _vDirW.subVectors(desiredChildPosW, _vShoulderW);
      if (_vDirW.lengthSq() < 1e-8 || _vRestDirW.lengthSq() < 1e-8) return;
      _vRestDirW.normalize();
      _vDirW.normalize();

      // 5 · delta rest→deseado (+ roll voluntario alrededor del deseado)
      _qDeltaW.setFromUnitVectors(_vRestDirW, _vDirW);
      if (Math.abs(rollRad) > 1e-5) {
        _qTwist.setFromAxisAngle(_vDirW, rollRad);
        _qDeltaW.premultiply(_qTwist);
      }

      // 6 · matriz mundo deseada = Rot(delta) ⊗ matriz rest de hoy;
      //     local = parent⁻¹ ⊗ deseada → quat (escala local positiva:
      //     decompose limpio; la escala uniforme del holder se cancela)
      _mRot.makeRotationFromQuaternion(_qDeltaW);
      _mDesired.copy(_mRot).multiply(_mRestNow);
      _mLocal.copy(bone.parent.matrixWorld).invert().multiply(_mDesired);
      _mLocal.decompose(_vJointRestW, _qDesiredLocal, _vScaleTmp);
      bone.quaternion.copy(_qDesiredLocal);
      bone.updateMatrixWorld(true);
    }

    /* =================================================================
     * fase 201 · FIX 1 · FRENTE REAL EN ESCENA + FIX 3 · BOUNDS REALES
     * -----------------------------------------------------------------
     * Se muestrea la SkinnedMesh CON skinning (getVertexPosition +
     * localToWorld) en bind pose y a escala 1 del holder — la geometría
     * VISIBLE, no los joints (el rig de Tripo viene espejado: el cross
     * de hombros dice +Z y miente). El frente del busto vive en el eje
     * DELGADO (profundidad); se vota con 3 bandas anatómicas (cara,
     * boca, pecho — NUNCA la mitad superior del cráneo, que la coleta
     * contamina) por densidad de vértices y extremo de proyección:
     * verificado contra las capturas reales (verdad = −Z para este GLB).
     * Devuelve también los bounds Y nativos para la escala data-driven.
     * ================================================================= */
    let meshNatMinY = 0;      // fallback malla y∈[0,1]
    let meshNatMaxY = 1;
    let frenteEjeMedido = '+Z';
    let frenteYawCorreccion = 0;
    let frenteMetodo = 'sin-malla';

    function detectarFrenteYBounds() {
      if (!skinnedMesh) return;
      const posA = skinnedMesh.geometry.attributes.position;
      if (!posA || !posA.count) return;
      root.updateMatrixWorld(true);
      const n = posA.count;
      const paso = n > 24000 ? Math.ceil(n / 24000) : 1;
      const tmp = new THREE.Vector3();
      const pts = [];                       // (bind-time: 1 sola vez)
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < n; i += paso) {
        if (typeof skinnedMesh.getVertexPosition === 'function') {
          skinnedMesh.getVertexPosition(i, tmp);
        } else {
          tmp.fromBufferAttribute(posA, i);
        }
        skinnedMesh.localToWorld(tmp);
        pts.push(tmp.x, tmp.y, tmp.z);
        if (tmp.x < minX) minX = tmp.x; if (tmp.x > maxX) maxX = tmp.x;
        if (tmp.y < minY) minY = tmp.y; if (tmp.y > maxY) maxY = tmp.y;
        if (tmp.z < minZ) minZ = tmp.z; if (tmp.z > maxZ) maxZ = tmp.z;
      }
      if (!(maxY > minY)) return;
      meshNatMinY = minY;
      meshNatMaxY = maxY;
      frenteMetodo = 'malla';

      // bandas por altura NATIVA (holder aún a escala 1, root en identidad)
      const neck = bones['mixamorig:Neck'];
      const head = bones['mixamorig:Head'];
      const sp2 = bones['mixamorig:Spine2'];
      if (!neck || !head || !sp2) return;
      const pTmp = new THREE.Vector3();
      neck.getWorldPosition(pTmp);
      const yN = pTmp.y;
      head.getWorldPosition(pTmp);
      const yH = pTmp.y;
      sp2.getWorldPosition(pTmp);
      const yS = pTmp.y;

      function votarBanda(y0, y1, ejeX) {
        let nPos = 0, nNeg = 0, ePos = -Infinity, eNeg = Infinity;
        for (let i = 1; i < pts.length; i += 3) {
          const y = pts[i];
          if (y < y0 || y > y1) continue;
          const d = ejeX ? pts[i - 1] : pts[i + 1];
          if (d >= 0) { nPos++; if (d > ePos) ePos = d; }
          else { nNeg++; if (d < eNeg) eNeg = d; }
        }
        if (nPos + nNeg < 8) return 0;
        let v = 0;
        const total = nPos + nNeg;
        if (Math.abs(nPos - nNeg) / total > 0.05) v += nPos > nNeg ? 1 : -1;
        if (Math.abs(Math.abs(ePos) - Math.abs(eNeg)) > 1e-4) {
          v += Math.abs(ePos) > Math.abs(eNeg) ? 1 : -1;
        }
        return v;
      }

      // el frente vive en el eje delgado del busto (profundidad)
      const ejeX = (maxX - minX) < (maxZ - minZ);
      const votos =
        votarBanda(yH - 0.045, yN + (maxY - yN) * 0.35, ejeX) +   // cara/ojos
        votarBanda(yN - 0.05, yN + 0.03, ejeX) +                  // boca
        votarBanda(yS + 0.02, yN - 0.02, ejeX);                   // pecho
      const signo = votos === 0 ? 1 : (votos > 0 ? 1 : -1);
      const fx = ejeX ? signo : 0;
      const fz = ejeX ? 0 : signo;
      frenteEjeMedido = (fx === 0 ? (fz > 0 ? '+Z' : '−Z') : (fx > 0 ? '+X' : '−X'));

      // corrección: rotar el holder para que el frente medido pase a +Z
      let yaw = Math.atan2(-fx, fz);
      if (Math.abs(yaw) < 1e-4) yaw = 0;
      frenteYawCorreccion = yaw;
      // override manual del preset (GLB futuro con frente raro)
      if (typeof preset.facingYawRad === 'number') {
        frenteYawCorreccion = preset.facingYawRad;
        frenteMetodo = 'preset';
      }
      modelHolder.rotation.y = frenteYawCorreccion;
    }

    detectarFrenteYBounds();

    // Lado VISUAL de cada cadena en el frame YA corregido (root en
    // identidad, +X = izquierda del personaje mirando a +Z). El GLB de
    // Tripo viene ESPEJADO: los nombres Left/Right están intercambiados
    // respecto a la malla visible — se compensa aquí, no a mano.
    const sideX = { Right: -1, Left: 1 };
    let cadenaDomNombre = '';
    let cadenaOffNombre = '';
    function refrescaNombresCadenas() {
      const d = getArmChain(true);
      const o = getArmChain(false);
      cadenaDomNombre = d.arm ? d.arm.name : '';
      cadenaOffNombre = o.arm ? o.arm.name : '';
    }
    let rigEspejado = false;
    {
      root.updateMatrixWorld(true);
      const pL = new THREE.Vector3();
      const pR = new THREE.Vector3();
      if (bones['mixamorig:LeftShoulder'] && bones['mixamorig:RightShoulder']) {
        bones['mixamorig:LeftShoulder'].getWorldPosition(pL);
        bones['mixamorig:RightShoulder'].getWorldPosition(pR);
        if (Math.abs(pL.x) > 1e-6) sideX.Left = pL.x > 0 ? 1 : -1;
        if (Math.abs(pR.x) > 1e-6) sideX.Right = pR.x > 0 ? 1 : -1;
        // en un frame corregido mirando a +Z, el hombro IZQUIERDO debe
        // quedar a +X; si no, el rig viene espejado
        rigEspejado = sideX.Left < 0;
      }
    }

    // Calcular escala anatómica real DATA-DRIVEN (fase 201 · FIX 3):
    // se mide la malla real en bind (bounds nativos) y la escala coloca
    // el corte del muslo a h·0.322 y la coronilla EXACTAMENTE a h — sin
    // asumir y∈[0,1]. Para el GLB real del dueño (corte a 0.58 m y
    // coronilla a 1.80 m en una persona de 1.80) el factor de altura
    // visible sigue siendo 0.678 y el corte 0.322.
    function setSubjectHeightMeters(totalHeightM) {
      const h = THREE.MathUtils.clamp(totalHeightM || 1.80, 1.35, 2.15);
      const corteY = h * 0.322;
      const span = Math.max(1e-3, meshNatMaxY - meshNatMinY);
      const s = (h - corteY) / span;
      modelHolder.scale.setScalar(s);
      modelHolder.position.y = corteY - meshNatMinY * s;
    }
    setSubjectHeightMeters(preset.defaultHeightM);

    // Selección de cadena por lado VISUAL (diestro / zurdo). El mapa
    // Left/Right del rig puede venir espejado (GLB Tripo real): se elige
    // la cadena cuyo HOMBRO cae en el lado anatómico pedido, no por nombre.
    let handedness = preset.handedness === 'left' ? 'left' : 'right';
    function getArmChain(isDom) {
      const quieroX = isDom ? (handedness === 'left' ? 1 : -1)
                            : (handedness === 'left' ? -1 : 1);
      let useLeft;
      if (sideX.Left === quieroX && sideX.Right !== quieroX) useLeft = true;
      else if (sideX.Right === quieroX && sideX.Left !== quieroX) useLeft = false;
      else useLeft = (handedness === 'left') === isDom;   // fallback por nombre
      const p = useLeft ? 'Left' : 'Right';
      const sx = sideX[p] || (useLeft ? 1 : -1);
      return {
        sideX: sx,      // +1 lado izquierdo visible · −1 lado derecho visible
        shoulder: bones[`mixamorig:${p}Shoulder`],
        arm: bones[`mixamorig:${p}Arm`],
        foreArm: bones[`mixamorig:${p}ForeArm`],
        hand: bones[`mixamorig:${p}Hand`],
      };
    }

    // Longitudes reales de húmero/antebrazo en mundo (se miden al cambiar
    // la escala — la longitud de los huesos NO depende de la pose, así
    // que no se re-mide cada frame: cero trabajo repetido)
    let lensDom = { upper: 0.31, fore: 0.26 };
    let lensOff = { upper: 0.31, fore: 0.26 };
    let escalaMedida = 0;
    function medirCadena(chain, fallback) {
      if (!chain.arm || !chain.foreArm || !chain.hand) return fallback;
      chain.arm.getWorldPosition(_vShoulderW);
      chain.foreArm.getWorldPosition(_vElbowW);
      chain.hand.getWorldPosition(_vWristW);
      return {
        upper: Math.max(0.18, _vShoulderW.distanceTo(_vElbowW)),
        fore: Math.max(0.16, _vElbowW.distanceTo(_vWristW)),
      };
    }
    function medirCadenasSiCambiaEscala() {
      if (Math.abs(modelHolder.scale.x - escalaMedida) < 1e-6) return;
      root.updateMatrixWorld(true);
      lensDom = medirCadena(getArmChain(true), lensDom);
      lensOff = medirCadena(getArmChain(false), lensOff);
      escalaMedida = modelHolder.scale.x;
      lastUpperLen = lensDom.upper;
      lastForeLen = lensDom.fore;
    }

    // Ancla de pala en la mano dominante (lado VISUAL correcto) y slot en cabeza
    const paddleMount = new THREE.Group();
    paddleMount.name = 'pp_avatar_paddle_mount';
    const headAccessoryMount = new THREE.Group();
    headAccessoryMount.name = 'pp_avatar_head_accessory';

    const domInit = getArmChain(true);
    if (domInit.hand) domInit.hand.add(paddleMount);
    if (bones['mixamorig:Head']) bones['mixamorig:Head'].add(headAccessoryMount);
    refrescaNombresCadenas();

    // Estado interno suavizado (cero allocations en update)
    // AVT2 · FIX del asentado inicial (revisión del dueño): la cadera nacía
    // amortiguada en (0,0) — el centro de la MESA — y el damp exponencial la
    // llevaba DESLIZANDO por el tablero hasta su base tras el borde (violando
    // el «sin invadir NUNCA la mesa» durante el primer segundo). Ahora el 1.er
    // tick ASIENTA la cadera directamente en su base (hipInit) y a partir de
    // ahí sí amortigua: cero deslizamiento, cero allocations y el puente de
    // c12 no necesita ningún pre-asentado artificial.
    let hipInit = false;
    let smoothHipX = 0;
    let smoothHipZ = 0;
    let smoothSpineYaw = 0;
    let smoothSpinePitch = 0.12;
    let smoothHeadQuat = new THREE.Quaternion();
    let headInit = false;
    let breathPhase = 0;
    let lastForeLen = 0.26;
    let lastUpperLen = 0.31;

    /**
     * Actualiza la biomecánica completa del avatar en cada frame.
     * @param {number} dt
     * @param {object} ctx - {
     *   tableCenterZ, tableHalfLength, tableHalfWidth, tableTopY,
     *   sideSign, // +1 si el avatar está en el lado +Z de la mesa, -1 si está en -Z
     *   hmdHeightM, // opcional en online: altura real del casco rival
     *   remoteHeadWorld, remoteHeadQuat, // opcional en online
     *   targetHandWorld, targetHandQuat, // punto objetivo de muñeca/pala en mundo
     *   ballPosWorld, // posición de la bola en mundo
     *   strokePhase, // 'idle' | 'prepare' | 'swing' | 'follow'
     *   strokeType,  // 'drive' | 'smash' | 'push' | 'block' | 'serve'
     *   isBackhand,  // boolean
     *   tossLift     // 0..1 durante lanzamiento de saque
     * }
     */
    function update(dt, ctx) {
      const cDt = Math.min(Math.max(dt || 0.016, 0.001), 0.05);
      breathPhase += cDt * 2.1;

      if (ctx.hmdHeightM) {
        setSubjectHeightMeters(ctx.hmdHeightM);
        medirCadenasSiCambiaEscala();
      }

      const side = ctx.sideSign >= 0 ? 1 : -1;
      const baseBackZ =
        ctx.tableCenterZ + side * (ctx.tableHalfLength + preset.stanceBackOffsetM);

      // 1. Footwork -> Cadera: sigue lateralmente la bola/mano sin invadir jamás la mesa
      const desiredX = THREE.MathUtils.clamp(
        ctx.targetHandWorld ? ctx.targetHandWorld.x * 0.72 : 0,
        -(ctx.tableHalfWidth + 0.35),
        ctx.tableHalfWidth + 0.35
      );

      // Si el objetivo está muy profundo detrás de la mesa, el avatar da medio paso atrás
      let extraBack = 0;
      if (ctx.targetHandWorld) {
        const depthBehindEdge = side * (ctx.targetHandWorld.z - (ctx.tableCenterZ + side * ctx.tableHalfLength));
        if (depthBehindEdge > 0.25) {
          extraBack = Math.min(0.45, (depthBehindEdge - 0.25) * 0.65);
        }
      }
      const desiredZ = baseBackZ + side * extraBack;

      if (!hipInit) {
        // AVT2 · 1.er tick: ASIENTA la base directamente (sin damp desde el
        // origen) — el margen del dueño (≥ 0,25 m tras el borde) se cumple
        // DESDE el primer frame visible.
        smoothHipX = desiredX;
        smoothHipZ = desiredZ;
        hipInit = true;
      } else {
        smoothHipX = THREE.MathUtils.damp(smoothHipX, desiredX, 11, cDt);
        smoothHipZ = THREE.MathUtils.damp(smoothHipZ, desiredZ, 10, cDt);
      }

      root.position.set(smoothHipX, 0, smoothHipZ);
      // Orientación base hacia la mesa (-Z si side=+1, +Z si side=-1);
      // el holder ya corrigió el yaw del GLB en bind (fase 201 · FIX 1):
      // pecho, visera y frente del torso miran SIEMPRE a la mesa.
      root.rotation.set(0, side > 0 ? Math.PI : 0, 0);

      // 2. Restaurar pose base de columna antes de aplicar cinemática directa
      const spine = bones['mixamorig:Spine'];
      const spine1 = bones['mixamorig:Spine1'];
      const spine2 = bones['mixamorig:Spine2'];
      const neck = bones['mixamorig:Neck'];
      const head = bones['mixamorig:Head'];

      if (spine && restQuats['mixamorig:Spine']) spine.quaternion.copy(restQuats['mixamorig:Spine']);
      if (spine1 && restQuats['mixamorig:Spine1']) spine1.quaternion.copy(restQuats['mixamorig:Spine1']);
      if (spine2 && restQuats['mixamorig:Spine2']) spine2.quaternion.copy(restQuats['mixamorig:Spine2']);

      // Inclinación atlética + respiración viva + anticipación de giro según derecha/revés y fase
      const phase = ctx.strokePhase || 'idle';
      const isBH = Boolean(ctx.isBackhand);
      const domSign = handedness === 'right' ? 1 : -1;

      let targetTwist = 0;
      let targetPitch = 0.13 + Math.sin(breathPhase) * 0.015;

      if (phase === 'prepare') {
        targetTwist = isBH ? -0.26 * domSign : 0.32 * domSign;
        targetPitch = 0.17;
      } else if (phase === 'swing') {
        targetTwist = isBH ? 0.18 * domSign : -0.24 * domSign;
        targetPitch = ctx.strokeType === 'smash' ? 0.22 : 0.15;
      } else if (phase === 'follow') {
        targetTwist = isBH ? 0.28 * domSign : -0.34 * domSign;
        targetPitch = 0.12;
      }

      smoothSpineYaw = THREE.MathUtils.damp(smoothSpineYaw, targetTwist, 13, cDt);
      smoothSpinePitch = THREE.MathUtils.damp(smoothSpinePitch, targetPitch, 12, cDt);

      // Repartir rotación orgánicamente entre Spine, Spine1 y Spine2 (30% / 35% / 35%)
      if (spine) {
        spine.rotateX(smoothSpinePitch * 0.30);
        spine.rotateY(smoothSpineYaw * 0.30);
      }
      if (spine1) {
        spine1.rotateX(smoothSpinePitch * 0.35);
        spine1.rotateY(smoothSpineYaw * 0.35);
      }
      if (spine2) {
        spine2.rotateX(smoothSpinePitch * 0.35);
        spine2.rotateY(smoothSpineYaw * 0.35);
      }

      root.updateMatrixWorld(true);

      /* =================================================================
       * 3 · CADENA IK del brazo dominante (Hombro → Codo → Muñeca)
       * fase 201 · FIX 2 · sin torsión ni pliegue hacia atrás:
       *  · el objetivo hombro→muñeca se resuelve con la IK analítica
       *    CERRADA en mundo (ley de los cosenos, alcance clampado);
       *  · el POLO del codo se define en ESPACIO DEL TORSO (root ya
       *    mirando a la mesa): abajo/afuera con el signo del hombro
       *    VISUAL de la cadena — derecha: bajo y al costado · revés:
       *    abierto y alto (nunca pliegue hacia atrás);
       *  · límite por encima de tableTopY: la muñeca SIEMPRE sobre la
       *    superficie y el codo también si su proyección cae sobre la mesa;
       *  · el aiming de los huesos es REST-RELATIVO (aimBoneFromRest):
       *    cada frame se reconstruye desde la pose bind bajo el parent
       *    actual — NUNCA se acumulan rotaciones de mundo del frame
       *    anterior y el bind pose de Mixamo no se retuerce.
       * ================================================================= */
      const dom = getArmChain(true);
      if (dom.arm && dom.foreArm && dom.hand) {
        medirCadenasSiCambiaEscala();

        const minSafeY = (ctx.tableTopY ?? 0.76) + 0.045;
        if (ctx.targetHandWorld) {
          _vTargetW.copy(ctx.targetHandWorld);
        } else {
          // Posición de guardia natural delante del pecho, en el lado
          // VISIBLE de la cadena (sideX), en espacio del torso
          _vLocalTmp.set(dom.sideX * 0.14, 0.22, 0.34);
          _vTargetW.copy(_vLocalTmp);
          root.localToWorld(_vTargetW);
        }

        // Protección estricta: la muñeca/pala nunca baja por debajo de la superficie de la mesa
        if (_vTargetW.y < minSafeY) {
          _vTargetW.y = minSafeY;
        }

        // Polo anatómico del codo en ESPACIO DEL TORSO (root ya mira a la
        // mesa); hacia abajo/afuera coherente con derecha vs revés
        if (isBH) {
          // revés: codo abierto y alto (plano más horizontal)
          _vLocalTmp.set(dom.sideX * 0.90, -0.28, 0.10);
        } else {
          // derecha (forehand): codo bajo y al costado del cuerpo
          _vLocalTmp.set(dom.sideX * 0.55, -1.00, -0.30);
        }
        _vPoleW.copy(_vLocalTmp).applyQuaternion(root.quaternion).normalize();

        dom.arm.getWorldPosition(_vShoulderW);
        solveTwoBoneWorld(
          _vShoulderW,
          _vTargetW,
          _vPoleW,
          lensDom.upper,
          lensDom.fore,
          _vElbowW,
          _vClampedWristW
        );

        // Límite por encima del tablero: muñeca resuelta siempre sobre la
        // superficie; codo también si su proyección cae sobre la mesa
        if (_vClampedWristW.y < minSafeY) _vClampedWristW.y = minSafeY;
        const codoSobreMesa =
          side * (_vElbowW.z - ctx.tableCenterZ) < ctx.tableHalfLength;
        if (codoSobreMesa && _vElbowW.y < minSafeY) _vElbowW.y = minSafeY;

        // Pronación orgánica del antebrazo según fase/golpe (twist
        // VOLUNTARIO sobre la base estable de la pose rest)
        let forearmRoll = 0;
        if (ctx.strokeType === 'drive' || ctx.strokeType === 'smash') {
          forearmRoll = isBH ? -0.28 * domSign : 0.32 * domSign;
        } else if (ctx.strokeType === 'push') {
          forearmRoll = isBH ? 0.22 * domSign : -0.25 * domSign;
        }

        aimBoneFromRest(dom.arm, dom.foreArm, _vElbowW, 0);
        aimBoneFromRest(dom.foreArm, dom.hand, _vClampedWristW, forearmRoll);

        // Orientación de muñeca/pala
        if (ctx.targetHandQuat && dom.hand.parent) {
          dom.hand.parent.getWorldQuaternion(_qParentW);
          _qParentInvW.copy(_qParentW).invert();
          _qDesiredLocal.multiplyQuaternions(_qParentInvW, ctx.targetHandQuat);
          dom.hand.quaternion.slerp(_qDesiredLocal, 1 - Math.exp(-cDt / 0.025));
        } else if (restQuats[dom.hand.name]) {
          dom.hand.quaternion.copy(restQuats[dom.hand.name]);
        }
      }

      // 4. Brazo no dominante: equilibrio atlético y gesto de lanzamiento en saque
      const off = getArmChain(false);
      if (off.arm && off.foreArm && off.hand) {
        medirCadenasSiCambiaEscala();

        const toss = ctx.tossLift ?? 0;
        const counterSwing = -smoothSpineYaw * 0.22;
        _vLocalTmp.set(
          off.sideX * 0.16 + counterSwing,
          0.95 + toss * 0.32 + Math.sin(breathPhase) * 0.01,
          0.26 + toss * 0.14
        );
        _vOffTargetW.copy(_vLocalTmp);
        root.localToWorld(_vOffTargetW);

        // polo del codo del brazo libre: abajo/afuera de SU lado visible
        _vLocalTmp.set(off.sideX * 0.60, -0.85, -0.20);
        _vOffPoleW.copy(_vLocalTmp).applyQuaternion(root.quaternion).normalize();

        off.arm.getWorldPosition(_vShoulderW);
        solveTwoBoneWorld(
          _vShoulderW,
          _vOffTargetW,
          _vOffPoleW,
          lensOff.upper,
          lensOff.fore,
          _vElbowW,
          _vClampedWristW
        );

        aimBoneFromRest(off.arm, off.foreArm, _vElbowW, 0);
        aimBoneFromRest(off.foreArm, off.hand, _vClampedWristW, 0);
      }

      // 5. Cabeza y cuello: tracking real de HMD en online o mirada orgánica a bola en IA
      if (head && head.parent) {
        if (ctx.remoteHeadQuat) {
          head.parent.getWorldQuaternion(_qParentW);
          _qParentInvW.copy(_qParentW).invert();
          _qDesiredLocal.multiplyQuaternions(_qParentInvW, ctx.remoteHeadQuat);
          if (!headInit) {
            smoothHeadQuat.copy(_qDesiredLocal);
            headInit = true;
          } else {
            smoothHeadQuat.slerp(_qDesiredLocal, 1 - Math.exp(-cDt / 0.055));
          }
          head.quaternion.copy(smoothHeadQuat);
        } else {
          head.getWorldPosition(_vHeadPosW);
          if (ctx.ballPosWorld) {
            _vLookTargetW.copy(ctx.ballPosWorld);
          } else {
            _vLocalTmp.set(0, 0.78, 1.35);
            _vLookTargetW.copy(_vLocalTmp);
            root.localToWorld(_vLookTargetW);
          }

          _vDirW.subVectors(_vLookTargetW, _vHeadPosW);
          if (_vDirW.lengthSq() > 1e-6) {
            _vDirW.normalize();
            head.parent.getWorldQuaternion(_qParentW);
            _qParentInvW.copy(_qParentW).invert();
            _vHeadFwdW.copy(_axisZ).applyQuaternion(_qParentW);
            _qDeltaW.setFromUnitVectors(_vHeadFwdW, _vDirW);
            _qHeadDesired.multiplyQuaternions(_qParentInvW, _qDeltaW);

            if (!headInit) {
              smoothHeadQuat.copy(_qHeadDesired);
              headInit = true;
            } else {
              // Retardo visual natural (~85 ms)
              smoothHeadQuat.slerp(_qHeadDesired, 1 - Math.exp(-cDt / 0.085));
            }
            head.quaternion.copy(smoothHeadQuat);
          }
        }
      }
    }

    function setHandedness(hand) {
      handedness = hand === 'left' ? 'left' : 'right';
      const dom = getArmChain(true);
      if (dom.hand && paddleMount.parent !== dom.hand) {
        dom.hand.add(paddleMount);
      }
      refrescaNombresCadenas();
    }

    function setJerseyTint(hex) {
      materials.forEach((m) => m.color.setHex(hex));
    }

    function setVisible(v) {
      root.visible = Boolean(v);
    }

    function getChains() {
      return { dom: getArmChain(true), off: getArmChain(false) };
    }

    function getDebugState() {
      return {
        presetId: preset.id,
        handedness,
        hipX: Number(smoothHipX.toFixed(3)),
        hipZ: Number(smoothHipZ.toFixed(3)),
        upperLenM: Number(lastUpperLen.toFixed(3)),
        foreLenM: Number(lastForeLen.toFixed(3)),
        visible: root.visible,
        hasSkinnedMesh: Boolean(skinnedMesh),
        // fase 201 · diagnóstico del frente y del rig (revisión del dueño)
        frente: {
          ejeMedido: frenteEjeMedido,
          correccionYawRad: Number(frenteYawCorreccion.toFixed(4)),
          metodo: frenteMetodo,
          rigEspejado,
          cadenas: { dom: cadenaDomNombre, off: cadenaOffNombre },
        },
      };
    }

    return {
      root,
      bones,
      paddleMount,
      headAccessoryMount,
      update,
      setSubjectHeightMeters,
      setHandedness,
      setJerseyTint,
      setVisible,
      getChains,
      getDebugState,
    };
  }

  return {
    bindGlbAvatar,
    solveTwoBoneWorld,
    AVATAR_PRESETS,
  };
}

/* AVT2 · REGISTRO doble (patrón PP_PHYS/PP_AUDIO/PP_NET de MOD90):
 * exports ES (arriba, para los arneses ESM de Node) + namespace
 * globalThis.PP_AVIK (el monolito lo consume por el puente — sin
 * import estático: si el módulo falta, el rival procedural de AVT1
 * sigue mandando y el juego arranca igual). */
if (typeof globalThis !== 'undefined') {
  globalThis.PP_AVIK = {
    init: null,   // sin config externa: el sistema nace al llamar createSkinnedAvatarSystem(THREE)
    api: { createSkinnedAvatarSystem, AVATAR_PRESETS },
  };
}

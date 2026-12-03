/* =====================================================================
 * CRAZY PING PONG · AVT2 (v3.10.0) · MÓDULO ES · AVATAR SKINNED IK (GLB)
 * (artefacto de la serie MOD90 — se carga en 05a_modules.html y el
 * monolito lo consume por globalThis.PP_AVIK, patrón PP_PHYS/PP_AUDIO)
 * =====================================================================
 * Módulo del DUEÑO (espec literal, Bloque C · AVT2): carga el GLB de
 * Tripo (rig Mixamo) y resuelve IK analítica CERRADA de 2 huesos sobre
 * los huesos REALES mixamorig, garantizando CERO allocations por frame
 * y margen estricto tras la mesa (≥ 0,25 m por detrás de su borde, sin
 * invadir jamás el tablero).
 *
 * CORRECCIÓN DEFINITIVA (fase 201 · c12 — 5 órdenes literales del dueño,
 * tras verificar EN ESCENA el GLB real «Basico_Male.glb» con renders
 * three.js + bandas de textura):
 *
 *  ORDEN 1 · FRENTE NATIVO A +Z, SIN ESPEJO, SIN CORRECCIÓN DE YAW:
 *      en pose bind la malla YA mira a +Z (cara, cuello en V, franjas
 *      celestes/blancas, logo blanco en el pectoral izquierdo y manguito
 *      negro en el brazo izquierdo — verificado en renders reales). El
 *      antiguo detector de frente por votos (contaminado por la coleta
 *      y por los brazos dentro de las bandas) y su giro de −π SE
 *      ELIMINAN: eran los causantes de que el rival saliera DE ESPALDAS
 *      a la mesa. mixamorig:Hips trae −90° en Y
 *      ([0, −0.7071, 0, 0.7071]) y por eso RightShoulder cae en −X
 *      (brazo derecho DESNUDO, izquierda de pantalla visto de frente) y
 *      LeftShoulder en +X (brazo izquierdo CON MANGUITO, derecha de
 *      pantalla): el rig NO viene espejado — las cadenas van POR NOMBRE.
 *      Diestro → mixamorig:Right{Shoulder,Arm,ForeArm,Hand} (desnudo);
 *      zurdo → mixamorig:Left{...} (manguito). root mira a la mesa:
 *      sideSign −1 (extremo lejano) → rotation.y = 0 · sideSign +1 → π.
 *      modelHolder queda a rotation (0, 0, 0) SIEMPRE.
 *
 *  ORDEN 2 · COLUMNA Y CABEZA EN ESPACIO DE ROOT (NUNCA rotateX ni ejes
 *      locales del hueso — con el Hips a −90° los ejes locales +X/+Z de
 *      Spine/Neck/Head NO son los frontales de la sala): helper sin
 *      allocations applyWorldDeltaFromRest(bone, restQuat, qDeltaWorld)
 *      que aplica un delta de MUNDO sobre la pose bind (parent⁻¹ ⊗
 *      delta ⊗ parent ⊗ rest — sin leer la pose actual, sin acumular).
 *      · Columna: qDeltaRoot = Euler(pitch, yaw, 0, 'YXZ') en el espacio
 *        de root (pitch>0 inclina el pecho hacia +Z/mesa · yaw gira en
 *        derecha/revés), convertido a mundo por conjugación con el
 *        quaternion MUNDO del root, repartido 30 % Spine / 35 % Spine1 /
 *        35 % Spine2, clamp pitch [0.05, 0.28] · yaw [−0.45, 0.45].
 *      · Cabeza: lookTarget y headPos a espacio local de root, ángulos
 *        respecto al frente +Z de root con clamps anatómicos estrictos
 *        (safeDz = max(0.15, dz) — jamás mira hacia atrás · yaw ±0.58 ·
 *        pitch −0.32/+0.28), delta a mundo, slerp τ ≈ 0.085 s, reparto
 *        75 % Head / 25 % Neck (anti-«Exorcista»: la cabeza nunca gira
 *        más de ~33° sobre el torso).
 *
 *  ORDEN 3 · BRAZOS SIEMPRE DELANTE Y POLOS CON SIGNO REAL MEDIDO:
 *      en bind se MIDEN en espacio local de root los signos reales de
 *      cada hombro (domSideX = −1 diestro · +1 zurdo · offSideX el
 *      contrario). Polos del codo en espacio de root (a mundo con el
 *      quaternion del root, normalizados): derecha (0.38·domSideX,
 *      −0.78, −0.45) — codo bajo y fuera de su costado · revés
 *      (0.65·domSideX, +0.18, −0.20) — codo abierto · brazo libre
 *      (0.65·offSideX, −0.72, −0.25). Clamps anti-brazo-en-la-espalda
 *      en espacio local de root ANTES de resolver: mano dominante
 *      localZ ≥ −0.08 (nunca detrás de la espalda) y worldY ≥
 *      tableTopY + 0.045; mano libre en guardia (0.22·offSideX,
 *      tableTopY + 0.16, 0.28) — siempre localZ ≥ +0.20 delante.
 *
 *  ORDEN 4 · PALA EN MANO: ctx.targetHandWorld es el AGARRE (centro del
 *      mango) de la pala rival en mundo (el puente de c12 ya lo aporta;
 *      la pala permanece 100 % visible en su pose física). Footwork: el
 *      hombro dominante busca quedar bajo el agarre (lateral siempre) y,
 *      si el objetivo sale del alcance 0.975·(L1+L2), la cadera lo
 *      persigue (lateral + profundidad) con MARGEN DURO ≥ 0.22 m tras
 *      el borde — el brazo alcanza la empuñadura sin atravesar el
 *      tablero. La mano dominante se alinea con la orientación del
 *      mango vía applyWorldDeltaFromRest con el delta TOPADO a ~90°
 *      (la muñeca jamás se retuerce 180°).
 *
 *  (La escala/encuadre data-driven de la revisión anterior se conserva:
 *  bounds REALES de la malla skinneada → corte del muslo a h·0.322 y
 *  coronilla EXACTA a h ≈ 1.80 m, siempre tras su extremo de mesa.)
 *
 * Integración MOD90 (v3.10.0-AVT2): se carga en 05a_modules.html como
 * los tres motores de MOD90 y el monolito lo consume SOLO por
 * globalThis.PP_AVIK (patrón PP_PHYS/PP_AUDIO/PP_NET) — sin import
 * estático del monolito: si el módulo o el GLB faltan, el rival
 * procedural de AVT1 sigue mandando (degradación elegante).
 * El GLB vive en assets/avatares/basico.glb — ES EL GLB REAL del dueño
 * (Tripo «Basico_Male»: rig mixamorig 65 huesos, 1 material, sin
 * animaciones). ===================================================================== */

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
  const _vLocalTmp = new THREE.Vector3();
  const _vOffTargetW = new THREE.Vector3();
  const _vOffPoleW = new THREE.Vector3();
  const _vTmp1 = new THREE.Vector3();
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
  /* fase 201 · c12 · ORDEN 2/3/4: deltas en espacio de root y escalado
   * de deltas (75/25 cabeza-cuello, tope de muñeca) — todo preasignado */
  const _qRestW = new THREE.Quaternion();
  const _qRestInvW = new THREE.Quaternion();
  const _qDesiredWorldW = new THREE.Quaternion();
  const _qDeltaRootW = new THREE.Quaternion();
  const _qRootW = new THREE.Quaternion();
  const _qRootInvW = new THREE.Quaternion();
  const _qIdW = new THREE.Quaternion(0, 0, 0, 1);
  const _qScaleW = new THREE.Quaternion();
  const _eulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');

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


  /* ===================================================================
   * AVT2 fase 201 · ORDEN 2 del dueño · helper SIN allocations
   * -------------------------------------------------------------------
   * Aplica un delta de rotación dado en MUNDO sobre la pose BIND del
   * hueso (NUNCA sobre la pose actual — no acumula, no retuerce):
   *   1 · bone.parent.getWorldQuaternion(_qParentW)
   *   2 · _qRestW    = parentW ⊗ restQuat          (rest de hoy en mundo)
   *   3 · _qDesiredW = qDeltaWorld ⊗ _qRestW       (rest girado en mundo)
   *   4 · _qParentInvW = parentW⁻¹
   *   5 · bone.quaternion = parentInvW ⊗ _qDesiredW
   * Con el Hips de Mixamo a −90° en Y, los ejes locales de los huesos
   * NO son los frontales de la sala: PROHIBIDO rotateX/rotateY locales
   * o construir deltas con ejes de hueso — el delta SIEMPRE se define
   * en el espacio de root (ya orientado a la mesa) y se convierte a
   * mundo antes de entrar aquí.
   * =================================================================== */
  function applyWorldDeltaFromRest(bone, restQuat, qDeltaWorld) {
    if (!bone || !bone.parent || !restQuat || !qDeltaWorld) return;
    bone.parent.getWorldQuaternion(_qParentW);
    _qRestW.multiplyQuaternions(_qParentW, restQuat);
    _qDesiredWorldW.multiplyQuaternions(qDeltaWorld, _qRestW);
    _qParentInvW.copy(_qParentW).invert();
    bone.quaternion.multiplyQuaternions(_qParentInvW, _qDesiredWorldW);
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

    /* ORDEN 1 · el GLB real del dueño («Basico_Male.glb») mira a +Z en
     * pose bind — VERIFICADO EN ESCENA (renders three.js + textura:
     * cara, cuello en V, franjas, logo en el pectoral izquierdo y
     * manguito en el brazo izquierdo). Ni detección de frente por votos
     * (contaminada por la coleta y los brazos) ni corrección de yaw
     * (el −π antiguo era LO QUE PONÍA AL RIVAL DE ESPALDAS): holder a
     * IDENTIDAD, siempre. */
    modelHolder.rotation.set(0, 0, 0);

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

    /* datos de aiming REST-RELATIVO por hueso, capturados en bind CON
     * MATRICES COMPLETAS. Para cada hueso de brazo se guarda: matriz
     * mundo del hueso en bind, matriz mundo inversa de su parent en
     * bind, y el offset hueso→hijo en el frame LOCAL del hueso. Los
     * deltas de parent (matrices hoy ⊗ bind⁻¹) se llevan solos la
     * rotación del holder/root — capturado con holder a identidad. */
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
     * Orienta `bone` para que su dirección REST (hueso→hijo medida en la
     * pose bind) apunte hacia `desiredChildPosW`, reconstruida CADA frame
     * desde la pose bind bajo el parent ACTUAL — nunca desde la
     * orientación del frame anterior. Cero torsión, alias estructural-
     * mente imposible. `rollRad` aplica pronación/twist VOLUNTARIA.
     * =================================================================== */
    function aimBoneFromRest(bone, childBone, desiredChildPosW, rollRad = 0) {
      const rest = aimRest[bone.name];
      if (!bone || !bone.parent || !childBone || !rest) return;

      bone.parent.updateWorldMatrix(true, false);

      // 1 · delta del parent desde bind (rotación pura)
      _mParentDelta.copy(bone.parent.matrixWorld).multiply(rest.mBindParentInv);

      // 2 · matriz mundo REST del hueso HOY (si volviera a su pose bind)
      _mRestNow.copy(_mParentDelta).multiply(rest.mBindBone);

      // 3 · dirección REST hueso→hijo en mundo HOY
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

      // 6 · matriz mundo deseada = Rot(delta) ⊗ matriz rest de hoy
      _mRot.makeRotationFromQuaternion(_qDeltaW);
      _mDesired.copy(_mRot).multiply(_mRestNow);
      _mLocal.copy(bone.parent.matrixWorld).invert().multiply(_mDesired);
      _mLocal.decompose(_vJointRestW, _qDesiredLocal, _vScaleTmp);
      bone.quaternion.copy(_qDesiredLocal);
      bone.updateMatrixWorld(true);
    }

    /* ORDEN 1 · FRENTE FIJO A +Z (sin detección) + BOUNDS para la escala:
     * sólo se MIDEN los bounds Y reales de la malla skinneada en bind
     * (escala data-driven de la revisión anterior — se conserva). */
    let meshNatMinY = 0;      // fallback malla y∈[0,1]
    let meshNatMaxY = 1;

    function medirBoundsMalla() {
      if (!skinnedMesh) return;
      const posA = skinnedMesh.geometry.attributes.position;
      if (!posA || !posA.count) return;
      root.updateMatrixWorld(true);
      const n = posA.count;
      const paso = n > 24000 ? Math.ceil(n / 24000) : 1;
      const tmp = new THREE.Vector3();
      let minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < n; i += paso) {
        if (typeof skinnedMesh.getVertexPosition === 'function') {
          skinnedMesh.getVertexPosition(i, tmp);
        } else {
          tmp.fromBufferAttribute(posA, i);
        }
        skinnedMesh.localToWorld(tmp);
        if (tmp.y < minY) minY = tmp.y;
        if (tmp.y > maxY) maxY = tmp.y;
      }
      if (!(maxY > minY)) return;
      meshNatMinY = minY;
      meshNatMaxY = maxY;
    }

    medirBoundsMalla();

    /* ===================================================================
     * ORDEN 1 · CADENAS POR NOMBRE (el rig NO viene espejado):
     * diestro → mixamorig:Right{Shoulder,Arm,ForeArm,Hand} (brazo
     * desnudo, cae en −X por el Hips a −90° Y) · zurdo → Left{...}
     * (manguito, en +X). Los SIGNOS REALES se miden en espacio local de
     * root en bind (root en identidad): domSideX = sign(hombro dom),
     * offSideX = sign(hombro libre) — los usan los polos del codo y la
     * guardia (ORDEN 3). El harness bloquea cualquier GLB que viniera
     * con los hombros al revés (assert RightArm.x < −0.10).
     * =================================================================== */
    let handedness = preset.handedness === 'left' ? 'left' : 'right';
    let domSideX = -1;
    let offSideX = 1;
    const domShoulderLocal = new THREE.Vector3(0, 1.37, 0);  // se mide en bind
    const offShoulderLocal = new THREE.Vector3(0, 1.37, 0);

    function getArmChain(isDom) {
      // diestro: dom = Right · zurdo: dom = Left
      const useLeft = handedness === 'left' ? isDom : !isDom;
      const p = useLeft ? 'Left' : 'Right';
      return {
        // signo REAL medido en root-local en bind (ORDEN 3): el de la
        // cadena dominante es domSideX; el de la libre, offSideX
        sideX: isDom ? domSideX : offSideX,
        shoulder: bones[`mixamorig:${p}Shoulder`],
        arm: bones[`mixamorig:${p}Arm`],
        foreArm: bones[`mixamorig:${p}ForeArm`],
        hand: bones[`mixamorig:${p}Hand`],
      };
    }

    /* ORDEN 1 · medición EN ESCENA de los signos reales (root-local):
     * root en identidad en bind → posición mundo = root-local. Se mide
     * el HUESO ARM (la articulación del hombro que usa la IK — no el
     * stub Shoulder). Se re-mide cuando cambia la escala. */
    function medirSignosHombros() {
      root.updateMatrixWorld(true);
      const d = getArmChain(true);
      const o = getArmChain(false);
      if (d.arm) {
        d.arm.getWorldPosition(_vTmp1);
        _vLocalTmp.copy(_vTmp1);
        root.worldToLocal(_vLocalTmp);
        domShoulderLocal.copy(_vLocalTmp);
        if (Math.abs(_vLocalTmp.x) > 1e-6) domSideX = _vLocalTmp.x > 0 ? 1 : -1;
      }
      if (o.arm) {
        o.arm.getWorldPosition(_vTmp1);
        _vLocalTmp.copy(_vTmp1);
        root.worldToLocal(_vLocalTmp);
        offShoulderLocal.copy(_vLocalTmp);
        if (Math.abs(_vLocalTmp.x) > 1e-6) offSideX = _vLocalTmp.x > 0 ? 1 : -1;
      }
    }

    // Calcular escala anatómica real DATA-DRIVEN: bounds REALES de la
    // malla skinneada en bind → corte del muslo a h·0.322 y coronilla
    // EXACTAMENTE a h (1.80 m de referencia en IA).
    function setSubjectHeightMeters(totalHeightM) {
      const h = THREE.MathUtils.clamp(totalHeightM || 1.80, 1.35, 2.15);
      const corteY = h * 0.322;
      const span = Math.max(1e-3, meshNatMaxY - meshNatMinY);
      const s = (h - corteY) / span;
      modelHolder.scale.setScalar(s);
      modelHolder.position.y = corteY - meshNatMinY * s;
    }
    setSubjectHeightMeters(preset.defaultHeightM);

    // Longitudes reales de húmero/antebrazo en mundo (se miden al cambiar
    // la escala — no se re-mide cada frame: cero trabajo repetido)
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
      medirSignosHombros();   // re-mide offsets/signos en root-local
    }

    // Ancla de pala en la mano dominante (cadena POR NOMBRE) y slot en cabeza
    const paddleMount = new THREE.Group();
    paddleMount.name = 'pp_avatar_paddle_mount';
    const headAccessoryMount = new THREE.Group();
    headAccessoryMount.name = 'pp_avatar_head_accessory';

    const domInit = getArmChain(true);
    if (domInit.hand) domInit.hand.add(paddleMount);
    if (bones['mixamorig:Head']) bones['mixamorig:Head'].add(headAccessoryMount);

    let cadenaDomNombre = '';
    let cadenaOffNombre = '';
    function refrescaNombresCadenas() {
      const d = getArmChain(true);
      const o = getArmChain(false);
      cadenaDomNombre = d.arm ? d.arm.name : '';
      cadenaOffNombre = o.arm ? o.arm.name : '';
    }
    refrescaNombresCadenas();
    medirSignosHombros();

    // Estado interno suavizado (cero allocations en update)
    let hipInit = false;
    let smoothHipX = 0;
    let smoothHipZ = 0;
    let smoothSpineYaw = 0;
    let smoothSpinePitch = 0.12;
    let smoothHeadQuat = new THREE.Quaternion();   // online: quat local del peer
    let smoothHeadDelta = new THREE.Quaternion();  // IA: delta mundo suavizado (τ 85 ms)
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
      const tableTopY = ctx.tableTopY ?? 0.76;
      const baseBackZ =
        ctx.tableCenterZ + side * (ctx.tableHalfLength + preset.stanceBackOffsetM);

      // ORDEN 1 · orientación base hacia la mesa: extremo lejano (side −1)
      // mira a +Z; extremo cercano (side +1) mira a −Z. El GLB mira a +Z
      // nativo (holder a identidad) — pecho/cara SIEMPRE a mesa y jugador.
      root.rotation.set(0, side > 0 ? Math.PI : 0, 0);

      /* =================================================================
       * 1 · ORDEN 4 · FOOTWORK: la cadera sigue al AGARRE de la pala.
       *  · lateral SIEMPRE: el hombro dominante busca quedar bajo el
       *    agarre (desiredX = agarre.x − offset mundo del hombro);
       *  · profundidad: base tras el borde (margen del dueño) + medio
       *    paso atrás ante bola profunda + PERSECUCIÓN de alcance si el
       *    agarre sale del radio 0.975·(L1+L2) del brazo;
       *  · MARGEN DURO ≥ 0.22 m tras el borde: la cadera JAMÁS entra.
       * ================================================================= */
      let desiredX = 0;
      let desiredZ = baseBackZ;
      if (ctx.targetHandWorld) {
        // offset MUNDO del hombro dominante respecto a la cadera
        root.getWorldQuaternion(_qRootW);
        _vLocalTmp.set(domShoulderLocal.x, 0, domShoulderLocal.z)
          .applyQuaternion(_qRootW);
        desiredX = THREE.MathUtils.clamp(
          ctx.targetHandWorld.x - _vLocalTmp.x,
          -(ctx.tableHalfWidth + 0.35),
          ctx.tableHalfWidth + 0.35
        );

        // paso atrás ante objetivo profundo detrás del borde (del dueño)
        let extraBack = 0;
        const depthBehindEdge = side *
          (ctx.targetHandWorld.z - (ctx.tableCenterZ + side * ctx.tableHalfLength));
        if (depthBehindEdge > 0.25) {
          extraBack = Math.min(0.45, (depthBehindEdge - 0.25) * 0.65);
        }
        desiredZ = baseBackZ + side * extraBack;

        // PERSECUCIÓN de alcance: si el agarre sale del radio del brazo,
        // la cadera se acerca (lateral + profundidad) hasta que quepa
        const reachMax = (lensDom.upper + lensDom.fore) * 0.975;
        const dyH = domShoulderLocal.y - ctx.targetHandWorld.y;
        const hMax = Math.sqrt(Math.max(0.0004, reachMax * reachMax - dyH * dyH));
        const shX = desiredX + _vLocalTmp.x;
        const shZ = desiredZ + _vLocalTmp.z;
        const dxG = ctx.targetHandWorld.x - shX;
        const dzG = ctx.targetHandWorld.z - shZ;
        const dG = Math.sqrt(dxG * dxG + dzG * dzG);
        if (dG > hMax && dG > 1e-6) {
          const k = (dG - hMax) / dG;
          desiredX += dxG * k;
          desiredZ += dzG * k;
        }
      }

      // MARGEN DURO del dueño (ORDEN 4): cadera a ≥ 0.22 m tras el borde
      const zLim = ctx.tableCenterZ + side * (ctx.tableHalfLength + 0.22);
      if (side < 0) desiredZ = Math.min(desiredZ, zLim);
      else desiredZ = Math.max(desiredZ, zLim);
      desiredX = THREE.MathUtils.clamp(desiredX,
        -(ctx.tableHalfWidth + 0.35), ctx.tableHalfWidth + 0.35);

      if (!hipInit) {
        // 1.er tick: ASIENTA la base directamente (sin damp desde el origen)
        smoothHipX = desiredX;
        smoothHipZ = desiredZ;
        hipInit = true;
      } else {
        smoothHipX = THREE.MathUtils.damp(smoothHipX, desiredX, 11, cDt);
        smoothHipZ = THREE.MathUtils.damp(smoothHipZ, desiredZ, 10, cDt);
      }

      root.position.set(smoothHipX, 0, smoothHipZ);
      root.updateMatrixWorld(true);
      root.getWorldQuaternion(_qRootW);
      _qRootInvW.copy(_qRootW).invert();

      // 2 · columna/neck/head restaurables
      const spine = bones['mixamorig:Spine'];
      const spine1 = bones['mixamorig:Spine1'];
      const spine2 = bones['mixamorig:Spine2'];
      const neck = bones['mixamorig:Neck'];
      const head = bones['mixamorig:Head'];

      /* =================================================================
       * 2 · ORDEN 2 · COLUMNA EN ESPACIO DE ROOT (NUNCA rotateX local:
       * con el Hips a −90° Y, los ejes locales de Spine NO son los
       * frontales de la sala). qDeltaRoot = Euler(pitch, yaw, 0, 'YXZ')
       * con pitch>0 inclinando el pecho hacia +Z (la mesa); a mundo por
       * conjugación con el quaternion MUNDO del root; repartido
       * 30 % / 35 % / 35 % sobre la pose BIND (applyWorldDeltaFromRest);
       * clamps del dueño: pitch [0.05, 0.28] · yaw [−0.45, 0.45].
       * ================================================================= */
      const isBH = Boolean(ctx.isBackhand);
      const domSign = domSideX;    // −1 diestro (Right a −X) · +1 zurdo

      let targetTwist = 0;
      let targetPitch = 0.13 + Math.sin(breathPhase) * 0.015;

      const phase = ctx.strokePhase || 'idle';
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

      const pitchRad = THREE.MathUtils.clamp(smoothSpinePitch, 0.05, 0.28);
      const yawRad = THREE.MathUtils.clamp(smoothSpineYaw, -0.45, 0.45);
      const aplicarColumna = (bone, frac) => {
        if (!bone || !restQuats[bone.name]) return;
        _eulerTmp.set(pitchRad * frac, yawRad * frac, 0, 'YXZ');
        _qDeltaRootW.setFromEuler(_eulerTmp);
        _qDeltaW.copy(_qRootW).multiply(_qDeltaRootW).multiply(_qRootInvW);
        applyWorldDeltaFromRest(bone, restQuats[bone.name], _qDeltaW);
      };
      if (spine) aplicarColumna(spine, 0.30);
      if (spine1) aplicarColumna(spine1, 0.35);
      if (spine2) aplicarColumna(spine2, 0.35);

      root.updateMatrixWorld(true);

      /* =================================================================
       * 3 · ORDEN 3 · CADENA IK del brazo dominante (Hombro → Codo →
       * Muñeca): objetivo = AGARRE de la pala; clamps anti-brazo-en-la-
       * espalda en espacio local de root (localZ ≥ −0.08 · worldY ≥
       * tableTopY+0.045); polos del codo con el SIGNO REAL medido en
       * root (derecha: bajo y a su costado · revés: abierto); IK
       * analítica cerrada en mundo + aiming rest-relativo.
       * ================================================================= */
      const dom = getArmChain(true);
      if (dom.arm && dom.foreArm && dom.hand) {
        medirCadenasSiCambiaEscala();

        const minSafeY = tableTopY + 0.045;
        if (ctx.targetHandWorld) {
          _vTargetW.copy(ctx.targetHandWorld);
        } else {
          // guardia sin objetivo: delante del pecho, lado de la cadena
          _vLocalTmp.set(dom.sideX * 0.14, tableTopY + 0.10, 0.30);
          _vTargetW.copy(_vLocalTmp);
          root.localToWorld(_vTargetW);
        }

        // ORDEN 3 · clamp anti-espalda: localZ ≥ −0.08 en espacio de root
        // (la mano NUNCA cae detrás de la espalda, ni en el backswing)
        _vLocalTmp.copy(_vTargetW);
        root.worldToLocal(_vLocalTmp);
        if (_vLocalTmp.z < -0.08) _vLocalTmp.z = -0.08;
        root.localToWorld(_vLocalTmp);
        _vTargetW.copy(_vLocalTmp);
        // protección estricta de la superficie: muñeca ≥ tableTopY+0.045
        if (_vTargetW.y < minSafeY) _vTargetW.y = minSafeY;

        // ORDEN 3 · polos del codo en espacio de ROOT (signo real medido):
        // derecha (forehand): bajo y fuera de su propio costado ·
        // revés: abierto hacia fuera · a mundo con el quaternion del root
        if (isBH) {
          _vLocalTmp.set(0.65 * dom.sideX, 0.18, -0.20);
        } else {
          _vLocalTmp.set(0.38 * dom.sideX, -0.78, -0.45);
        }
        _vPoleW.copy(_vLocalTmp).applyQuaternion(_qRootW).normalize();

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

        /* ORDEN 4 · alinear la mano (dom.hand) con la orientación del
         * mango: delta MUNDO rest → orientación de la pala, TOPADO a
         * ~90° (slerp identidad→delta) y aplicado con
         * applyWorldDeltaFromRest — la muñeca jamás se retuerce 180°. */
        if (ctx.targetHandQuat && restQuats[dom.hand.name]) {
          dom.hand.parent.getWorldQuaternion(_qParentW);
          _qRestW.multiplyQuaternions(_qParentW, restQuats[dom.hand.name]);
          _qRestInvW.copy(_qRestW).invert();
          _qDeltaW.copy(ctx.targetHandQuat).multiply(_qRestInvW);
          const angDelta = 2 * Math.acos(Math.min(1, Math.abs(_qDeltaW.w)));
          const MAX_MUNECA = 1.57;   // ~90°: giro máximo desde la pose rest
          if (angDelta > MAX_MUNECA) {
            _qScaleW.set(0, 0, 0, 1).slerp(_qDeltaW, MAX_MUNECA / angDelta);
            applyWorldDeltaFromRest(dom.hand, restQuats[dom.hand.name], _qScaleW);
          } else {
            applyWorldDeltaFromRest(dom.hand, restQuats[dom.hand.name], _qDeltaW);
          }
        } else if (restQuats[dom.hand.name]) {
          dom.hand.quaternion.copy(restQuats[dom.hand.name]);
        }
      }

      // 4 · ORDEN 3 · brazo libre: guardia atlética SIEMPRE delante
      const off = getArmChain(false);
      if (off.arm && off.foreArm && off.hand) {
        medirCadenasSiCambiaEscala();

        const toss = ctx.tossLift ?? 0;
        const counterSwing = -smoothSpineYaw * 0.22;
        // objetivo en espacio local de root: (0.22·offSideX,
        // tableTopY+0.16, 0.28) — localZ ≥ +0.20 garantizado delante
        _vLocalTmp.set(
          0.22 * off.sideX + counterSwing,
          tableTopY + 0.16 + toss * 0.32 + Math.sin(breathPhase) * 0.01,
          0.28 + toss * 0.14
        );
        _vOffTargetW.copy(_vLocalTmp);
        root.localToWorld(_vOffTargetW);

        // polo del codo del brazo libre: abajo/afuera de SU lado (signo real)
        _vLocalTmp.set(0.65 * off.sideX, -0.72, -0.25);
        _vOffPoleW.copy(_vLocalTmp).applyQuaternion(_qRootW).normalize();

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

      /* =================================================================
       * 5 · ORDEN 2 · CABEZA en espacio de root (anti-Exorcista): look
       * target y headPos a LOCAL DE ROOT; ángulos respecto al frente +Z
       * de root con clamps anatómicos estrictos (safeDz 0.15 — jamás
       * gira hacia atrás; yaw ±0.58 · pitch −0.32/+0.28); delta a mundo
       * (conjugación), slerp τ ≈ 0.085 s y reparto 75 % Head / 25 %
       * Neck con applyWorldDeltaFromRest sobre la pose bind.
       * ================================================================= */
      if (head) {
        if (ctx.remoteHeadQuat) {
          // online: el peer aporta el quat MUNDO real de su cabeza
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
            // sin bola viva: centro de la mesa, un pelo abajo
            _vLocalTmp.set(0, tableTopY + 0.10, 1.2);
            _vLookTargetW.copy(_vLocalTmp);
            root.localToWorld(_vLookTargetW);
          }

          // ambos puntos a espacio local de root
          _vLocalTmp.copy(_vLookTargetW);
          root.worldToLocal(_vLocalTmp);
          const dx = _vLocalTmp.x;
          const dy = _vLocalTmp.y;
          const dzT = _vLocalTmp.z;
          _vLocalTmp.copy(_vHeadPosW);
          root.worldToLocal(_vLocalTmp);
          const hx = _vLocalTmp.x;
          const hy = _vLocalTmp.y;
          const hz = _vLocalTmp.z;

          const ddx = dx - hx;
          const ddy = dy - hy;
          const ddz = dzT - hz;
          const safeDz = Math.max(0.15, ddz);   // nunca mirar hacia atrás
          const yawH = THREE.MathUtils.clamp(Math.atan2(ddx, safeDz), -0.58, 0.58);
          const pitchH = THREE.MathUtils.clamp(
            Math.atan2(-ddy, Math.sqrt(ddx * ddx + safeDz * safeDz)), -0.32, 0.28);

          _eulerTmp.set(pitchH, yawH, 0, 'YXZ');
          _qDeltaRootW.setFromEuler(_eulerTmp);
          _qDeltaW.copy(_qRootW).multiply(_qDeltaRootW).multiply(_qRootInvW);

          if (!headInit) {
            smoothHeadDelta.copy(_qDeltaW);
            headInit = true;
          } else {
            smoothHeadDelta.slerp(_qDeltaW, 1 - Math.exp(-cDt / 0.085));
          }

          // reparto 75 % Head · 25 % Neck (el total queda en el clamp)
          if (restQuats[head.name]) {
            _qScaleW.set(0, 0, 0, 1).slerp(smoothHeadDelta, 0.75);
            applyWorldDeltaFromRest(head, restQuats[head.name], _qScaleW);
          }
          if (neck && restQuats[neck.name]) {
            _qScaleW.set(0, 0, 0, 1).slerp(smoothHeadDelta, 0.25);
            applyWorldDeltaFromRest(neck, restQuats[neck.name], _qScaleW);
          }
        }
      }
    }

    function setHandedness(hand) {
      handedness = hand === 'left' ? 'left' : 'right';
      medirSignosHombros();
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
        // fase 201 · c12 · ORDEN 1: frente fijo (holder identidad) y
        // signos REALES medidos en root-local
        facing: {
          holderYawRad: modelHolder.rotation.y,
          domSideX,
          offSideX,
          domHombroLocal: {
            x: Number(domShoulderLocal.x.toFixed(4)),
            y: Number(domShoulderLocal.y.toFixed(4)),
            z: Number(domShoulderLocal.z.toFixed(4)),
          },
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
    applyWorldDeltaFromRest,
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

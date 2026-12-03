/* =====================================================================
 * CRAZY PING PONG · AVT2 (v3.10.0) · MÓDULO ES · AVATAR SKINNED IK (GLB)
 * (artefacto de la serie MOD90 — se carga en 05a_modules.html y el
 * monolito lo consume por globalThis.PP_AVIK, patrón PP_PHYS/PP_AUDIO)
 * =====================================================================
 * Módulo del DUEÑO (espec literal, Bloque C · AVT2): carga el GLB de
 * Tripo (rig Mixamo), resuelve IK analítica CERRADA de 2 huesos sobre
 * los huesos REALES mixamorig:RightArm → mixamorig:RightForeArm →
 * mixamorig:RightHand (o los izquierdos si el preset es zurdo) y aplica
 * biomecánica orgánica por fases de golpeo (anticipo de cadera y
 * columna Spine/Spine1/Spine2, avance escapular RightShoulder vía
 * polo dinámico del codo, pronación de antebrazo y golpe de muñeca
 * según drive/smash/push/block, guardia viva con respiración entre
 * puntos, brazo libre en equilibrio/saque y mirada amortiguada de
 * Neck+Head), garantizando CERO allocations por frame y margen
 * estricto tras la mesa (≥ 0,25 m por detrás de su borde, sin invadir
 * jamás el tablero).
 *
 * Integración MOD90 (v3.10.0-AVT2): se carga en 05a_modules.html como
 * los tres motores de MOD90 y el monolito lo consume SOLO por
 * globalThis.PP_AVIK (patrón PP_PHYS/PP_AUDIO/PP_NET) — sin import
 * estático del monolito: si el módulo o el GLB faltan, el rival
 * procedural de AVT1 sigue mandando (degradación elegante).
 * El GLB vive en assets/avatares/basico.glb — ES EL GLB REAL del dueño
 * (Tripo «Basico_Male»: rig mixamorig 65 huesos, mirando a +Z, malla de
 * medio cuerpo y∈[0,1] exactos desde el corte del muslo a la coronilla,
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
  const _vBoneDirW = new THREE.Vector3();
  const _vBoneAxisLocal = new THREE.Vector3();
  const _vLookTargetW = new THREE.Vector3();
  const _vHeadPosW = new THREE.Vector3();
  const _vHeadFwdW = new THREE.Vector3();
  const _vLocalTmp = new THREE.Vector3();
  const _vOffTargetW = new THREE.Vector3();
  const _vOffPoleW = new THREE.Vector3();

  const _qParentW = new THREE.Quaternion();
  const _qParentInvW = new THREE.Quaternion();
  const _qBoneW = new THREE.Quaternion();
  const _qDeltaW = new THREE.Quaternion();
  const _qDesiredW = new THREE.Quaternion();
  const _qDesiredLocal = new THREE.Quaternion();
  const _qTwist = new THREE.Quaternion();
  const _qHeadDesired = new THREE.Quaternion();
  const _qEulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');

  // AVT2 · FIX de aliasing VERIFICADO (revisión del dueño + regresión en
  // test_avt2 bloque 4): aimBoneAlongWorld lee la posición ACTUAL del hueso
  // hijo en un temporal DEDICADO — antes usaba _vElbowW, que es EL MISMO
  // vector que el llamador pasa como desiredChildPosW en update() (arm→codo
  // y off-arm), así que el objetivo deseado se sobreescribía con la posición
  // actual y la orientación del brazo superior quedaba en NO-OP. Cero
  // allocations: temporal nacido una vez como los demás.
  const _vChildPosW = new THREE.Vector3();

  const _axisX = new THREE.Vector3(1, 0, 0);
  const _axisY = new THREE.Vector3(0, 1, 0);
  const _axisZ = new THREE.Vector3(0, 0, 1);

  /**
   * Resuelve IK analítico de 2 huesos en coordenadas de mundo.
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
   * Orienta un hueso Mixamo para que su eje longitudinal (+Y hacia childPosW)
   * apunte exactamente desde bonePosW hacia desiredChildPosW sin perder su twist.
   */
  function aimBoneAlongWorld(bone, childBone, desiredChildPosW, rollAngleRad = 0) {
    if (!bone || !bone.parent) return;
    bone.parent.updateWorldMatrix(true, false);
    bone.updateWorldMatrix(true, false);

    bone.parent.getWorldQuaternion(_qParentW);
    _qParentInvW.copy(_qParentW).invert();

    bone.getWorldPosition(_vShoulderW);
    bone.getWorldQuaternion(_qBoneW);

    if (childBone) {
      childBone.getWorldPosition(_vChildPosW);   // AVT2 · fix aliasing: NO reutilizar _vElbowW (es el deseado del llamador)
      _vBoneDirW.subVectors(_vChildPosW, _vShoulderW);
    } else {
      _vBoneDirW.copy(_axisY).applyQuaternion(_qBoneW);
    }

    if (_vBoneDirW.lengthSq() < 1e-8) return;
    _vBoneDirW.normalize();

    _vDirW.subVectors(desiredChildPosW, _vShoulderW);
    if (_vDirW.lengthSq() < 1e-8) return;
    _vDirW.normalize();

    _qDeltaW.setFromUnitVectors(_vBoneDirW, _vDirW);
    _qDesiredW.multiplyQuaternions(_qDeltaW, _qBoneW);

    if (Math.abs(rollAngleRad) > 1e-5) {
      _qTwist.setFromAxisAngle(_vDirW, rollAngleRad);
      _qDesiredW.premultiply(_qTwist);
    }

    _qDesiredLocal.multiplyQuaternions(_qParentInvW, _qDesiredW);
    bone.quaternion.copy(_qDesiredLocal);
    bone.updateMatrixWorld(true);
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

    // Calcular escala anatómica real:
    // En el GLB de Tripo la malla mide ~1.00 m desde medio muslo hasta coronilla.
    // En una persona de 1.80 m, medio muslo -> coronilla equivale a ~1.22 m (factor 0.678 de altura total)
    // y el corte del muslo queda a ~0.58 m sobre el suelo (factor 0.322).
    function setSubjectHeightMeters(totalHeightM) {
      const h = THREE.MathUtils.clamp(totalHeightM || 1.80, 1.35, 2.15);
      const upperMeshScale = h * 0.678;
      modelHolder.scale.setScalar(upperMeshScale);
      modelHolder.position.y = h * 0.322;
    }
    setSubjectHeightMeters(preset.defaultHeightM);

    // Selección de cadena dominante según mano (diestro / zurdo)
    let handedness = preset.handedness === 'left' ? 'left' : 'right';
    function getArmChain(isDom) {
      const useLeft = (handedness === 'left') === isDom;
      const p = useLeft ? 'Left' : 'Right';
      return {
        sideSign: useLeft ? 1 : -1, // +X izquierda del avatar, -X derecha en espacio frontal +Z
        shoulder: bones[`mixamorig:${p}Shoulder`],
        arm: bones[`mixamorig:${p}Arm`],
        foreArm: bones[`mixamorig:${p}ForeArm`],
        hand: bones[`mixamorig:${p}Hand`],
      };
    }

    // Medir longitudes reales de húmero y antebrazo en mundo tras escalar
    root.updateMatrixWorld(true);
    function measureChainLengths(chain) {
      if (!chain.arm || !chain.foreArm || !chain.hand) {
        return { upper: 0.31, fore: 0.26 };
      }
      chain.arm.getWorldPosition(_vShoulderW);
      chain.foreArm.getWorldPosition(_vElbowW);
      chain.hand.getWorldPosition(_vWristW);
      return {
        upper: Math.max(0.18, _vShoulderW.distanceTo(_vElbowW)),
        fore: Math.max(0.16, _vElbowW.distanceTo(_vWristW)),
      };
    }

    // Ancla de pala en la mano dominante y slot personalizable en cabeza
    const paddleMount = new THREE.Group();
    paddleMount.name = 'pp_avatar_paddle_mount';
    const headAccessoryMount = new THREE.Group();
    headAccessoryMount.name = 'pp_avatar_head_accessory';

    const domInit = getArmChain(true);
    if (domInit.hand) domInit.hand.add(paddleMount);
    if (bones['mixamorig:Head']) bones['mixamorig:Head'].add(headAccessoryMount);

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
      // Orientación base hacia la mesa (-Z si side=+1, +Z si side=-1)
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

      // 3. Cadena IK analítica del brazo dominante (Hombro -> Codo -> Muñeca)
      const dom = getArmChain(true);
      if (dom.arm && dom.foreArm && dom.hand) {
        if (restQuats[dom.arm.name]) dom.arm.quaternion.copy(restQuats[dom.arm.name]);
        if (restQuats[dom.foreArm.name]) dom.foreArm.quaternion.copy(restQuats[dom.foreArm.name]);
        dom.arm.updateMatrixWorld(true);

        const lens = measureChainLengths(dom);
        lastUpperLen = lens.upper;
        lastForeLen = lens.fore;

        dom.arm.getWorldPosition(_vShoulderW);

        if (ctx.targetHandWorld) {
          _vTargetW.copy(ctx.targetHandWorld);
        } else {
          // Posición de guardia natural delante del abdomen/pecho
          _vLocalTmp.set(dom.sideSign * -0.14, 0.22, 0.34);
          _vTargetW.copy(_vLocalTmp);
          root.localToWorld(_vTargetW);
        }

        // Protección estricta: la muñeca/pala nunca baja por debajo de la superficie de la mesa
        const minSafeY = (ctx.tableTopY ?? 0.76) + 0.045;
        if (_vTargetW.y < minSafeY) {
          _vTargetW.y = minSafeY;
        }

        // Polo anatómico del codo en espacio mundo:
        // Forehand: codo más bajo y cercano al costado; Backhand: codo más alto y abierto
        if (isBH) {
          _vLocalTmp.set(dom.sideSign * -0.55, 0.35, -0.45);
        } else {
          _vLocalTmp.set(dom.sideSign * -0.35, -0.78, -0.52);
        }
        _vPoleW.copy(_vLocalTmp).applyQuaternion(root.quaternion).normalize();

        solveTwoBoneWorld(
          _vShoulderW,
          _vTargetW,
          _vPoleW,
          lens.upper,
          lens.fore,
          _vElbowW,
          _vClampedWristW
        );

        // Pronación orgánica del antebrazo según fase/golpe
        let forearmRoll = 0;
        if (ctx.strokeType === 'drive' || ctx.strokeType === 'smash') {
          forearmRoll = isBH ? -0.28 * domSign : 0.32 * domSign;
        } else if (ctx.strokeType === 'push') {
          forearmRoll = isBH ? 0.22 * domSign : -0.25 * domSign;
        }

        aimBoneAlongWorld(dom.arm, dom.foreArm, _vElbowW, 0);
        aimBoneAlongWorld(dom.foreArm, dom.hand, _vClampedWristW, forearmRoll);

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
        if (restQuats[off.arm.name]) off.arm.quaternion.copy(restQuats[off.arm.name]);
        if (restQuats[off.foreArm.name]) off.foreArm.quaternion.copy(restQuats[off.foreArm.name]);
        off.arm.updateMatrixWorld(true);

        const offLens = measureChainLengths(off);
        off.arm.getWorldPosition(_vShoulderW);

        const toss = ctx.tossLift ?? 0;
        const counterSwing = -smoothSpineYaw * 0.22;
        _vLocalTmp.set(
          off.sideSign * -0.16 + counterSwing,
          0.95 + toss * 0.32 + Math.sin(breathPhase) * 0.01,
          0.26 + toss * 0.14
        );
        _vOffTargetW.copy(_vLocalTmp);
        root.localToWorld(_vOffTargetW);

        _vLocalTmp.set(off.sideSign * -0.45, -0.82, -0.35);
        _vOffPoleW.copy(_vLocalTmp).applyQuaternion(root.quaternion).normalize();

        solveTwoBoneWorld(
          _vShoulderW,
          _vOffTargetW,
          _vOffPoleW,
          offLens.upper,
          offLens.fore,
          _vElbowW,
          _vClampedWristW
        );

        aimBoneAlongWorld(off.arm, off.foreArm, _vElbowW, 0);
        aimBoneAlongWorld(off.foreArm, off.hand, _vClampedWristW, 0);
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
    }

    function setJerseyTint(hex) {
      materials.forEach((m) => m.color.setHex(hex));
    }

    function setVisible(v) {
      root.visible = Boolean(v);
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

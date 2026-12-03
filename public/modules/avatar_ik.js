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
 *      localZ ≥ −0.08 (nunca detrás de la espalda); suelos REALES de
 *      la 2.ª revisión: tableTopY−0.16 detrás del borde y
 *      tableTopY+0.02 SOLO sobre la huella X/Z (el minSafeY+0.045 que
 *      arrancaba la mano hacia arriba está RETIRADO); mano libre en
 *      guardia (0.22·offSideX, tableTopY + 0.16, 0.28) — siempre
 *      localZ ≥ +0.20 delante.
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
 *  MEJORAS 1–5 (fase 201 · revisión SHAKEHAND del dueño — agarre real,
 *  posición de cadera y biomecánica fluida):
 *
 *  MEJORA 1 · ESPACIO BIOMECÁNICO REAL TORSO↔PALA (adiós «ala de
 *      pollo»): el torso permanece ~0.38 m detrás de la pala en
 *      guardia/rally y SIEMPRE ≥ 0.28 m tras el borde
 *      (desiredDepthFromCenter = max(halfLength+0.28, paddleDepth+0.38))
 *      y el cuerpo se sitúa 0.22 m hacia su lado NO dominante del pasillo
 *      de la pala (desiredX = paddleX − domSideX·0.22) dejando el costado
 *      de golpeo limpio. Micro-flexión vertical orgánica de rodillas
 *      (root.y ∈ [−0.045, +0.020], damp λ9): agacha con la bola baja
 *      cerca del tablero o en prepare; se eleva al acelerar drive/smash.
 *
 *  MEJORA 2 · OFFSET PALMA↔MUÑECA + ORIENTACIÓN REAL DE PALA (cero
 *      clipping en el antebrazo): el objetivo IK de la muñeca es
 *      grip − (mango→hoja)·0.068 (palmOffsetM medido del rig: Hand→
 *      HandMiddle1 ≈ 0.123 m a escala 1.2225 → palma al 0.068) — la
 *      PALMA cae sobre el mango y la hoja se proyecta FUERA del
 *      antebrazo. La mano se orienta con la base REAL de la pala que el
 *      puente c12 aporta de su quaternion físico (paddleHandleToBlade-
 *      DirW · paddleForehandNormalW): handPalm → cara de derecha (el
 *      pulgar apoya en su base, medido en bind con el test del pulgar),
 *      handFwd → eje del mango con ~20° de desviación cubital (del
 *      rango 20–25° del dueño: el único que además cumple el assert de
 *      palma < 25 mm). El giro axial (twist) total alrededor de
 *      codo→muñeca se reparte 60 % ForeArm / 40 % Hand con clamp de
 *      muñeca ±55° — la malla de la muñeca jamás se retuerce.
 *
 *  MEJORA 3 · AGARRE SHAKEHAND EN LOS 20 HUESOS DE DEDOS POR MANO
 *      (de maniquí a atleta): pose fija desde restQuats al bindear (y
 *      re-aplicada al cambiar handedness). Flexión a palma = +X local
 *      RightHand* / −X local LeftHand* (sign = isRight ? +1 : −1):
 *      dominante Middle/Ring/Pinky envuelven el mango (0.85/1.05/0.70),
 *      Index casi recto sobre la cara de revés (0.18/0.12/0.08), pulgar
 *      hacia la base de la goma de derecha (0.45/0.30/0.20); mano libre
 *      relajada y atlética (0.28/0.38/0.25 · pulgar hacia dentro).
 *
 *  MEJORA 4 · BRAZO LIBRE EN GUARDIA ATLÉTICA + CLAVÍCULA VIVA +
 *      tossLift: objetivo del libre en root-local (0.24·offSideX,
 *      tableTopY+0.16+tossLift·0.28+breath·0.012, 0.34+tossLift·0.14)
 *      con el radio acotado por la ley de los cosenos a la banda de
 *      flexión del codo [65°, 105°] — el codo queda doblado ~85–105° en
 *      guardia, NUNCA colgando recto; polo del codo (0.75·offSideX,
 *      −0.55, −0.35). ctx.tossLift ∈ [0..1] llega del puente c12
 *      sincronizado con el lanzamiento vertical del saque de la IA.
 *      Clavícula viva (dom.shoulder): protracción/elevación sutil
 *      (±6–12° vía applyWorldDeltaFromRest) cuando el brazo se estira
 *      hacia bolas largas o altas — el hombro ya no es una percha.
 *
 *  MEJORA 5 · VALIDACIÓN: getUltimaPose() expone POR FRAME (objeto
 *      preasignado, cero allocations) las medidas de los 3 asserts
 *      nuevos del dueño: pasillo biomecánico (domHandLocal.z ≥ +0.12 en
 *      guardia/golpeo · dist(palmCenter, agarre) < 0.025 m),
 *      anti-clipping pala↔antebrazo (dist(hoja, codo) > dist(mango,
 *      codo)+0.04) y codo libre entre 65° y 130° en guardia — duros en
 *      test_avt2 y probe_avt2_escena.
 *
 *  SOCKET + INVERSIÓN MATRICIAL (fase 201 · 2.ª revisión shakehand del
 *  dueño — «CORRECCIÓN DEFINITIVA DEL AGARRE», fin de la pala flotante):
 *
 *  ORDEN 1 · paddleSocket CALIBRADO dentro de dom.hand: base ortonormal
 *      REAL de la mano medida en bind — eFinger = Hand→Middle1, eRadial =
 *      Pinky1→Index1, ePalm = cross(eFinger, eRadial) con el test del
 *      pulgar (dot contra Thumb2−Middle1 > 0, si no se invierte — apunta
 *      con certeza 100 % al INTERIOR de la palma) y re-ortogonalización
 *      eRadial = ePalm × eFinger. Marco del mango shakehand: socketPosL =
 *      midpoint(Middle1, Ring1) − 0.018 m·eFinger (al pliegue) +
 *      +0.022 m·ePalm (delante de la piel) · socketHandleDirL =
 *      normalize(eRadial·0.88 + eFinger·0.48) (cruza la palma del borde
 *      del meñique a la horquilla pulgar-índice, NUNCA recto con
 *      eFinger) · socketFhNormalL = ePalm · socketSideL = handleDir ×
 *      fhNormal re-ortogonalizado. Grupo THREE hijo de dom.hand con esa
 *      posición/rotación y M_socketLocalInv precalculado (por mano, se
 *      reconstruye al cambiar handedness).
 *
 *  ORDEN 2 · MUÑECA POR INVERSIÓN MATRICIAL EXACTA + PALA VISUAL EN EL
 *      SOCKET: c12 mide el marco REAL de la pala física (PADDLE_GEOM del
 *      GLB: gripCenterLocal, dirLocal mango→hoja, normalLocal goma de
 *      derecha) y por frame compone M_paddleWorld (Matrix4 preasignado).
 *      El módulo resuelve M_handTargetWorld = M_paddleWorld ⊗
 *      M_socketLocalInv y extrae de ahí la posición EXACTA de la muñeca
 *      (_vWristTargetW) y la orientación EXACTA de dom.hand
 *      (_qHandTargetQ) — el paddleSocket coincide al milímetro con el
 *      mango físico (cero aproximaciones, cero desviación cubital
 *      manual: la geometría del socket ya la lleva). La pala visual se
 *      MONTA como clon hijo de paddleSocket (compensado por la escala del
 *      holder: 1/S) — coincide con la física pose por pose; la malla
 *      independiente se oculta en partida y vuelve en «solo pala». El
 *      collider físico (c04/c05) JAMÁS se toca.
 *
 *  ORDEN 3 · SIN el clamp que arrancaba la mano hacia arriba: el suelo
 *      de la muñeca/codo pasa de tableTopY+0.045 a tableTopY−0.16 cuando
 *      está detrás del borde (side·(z−edgeZ) > −0.02) y tableTopY+0.02
 *      SOLO si entra sobre la huella X/Z del tablero. Cadera más cerca
 *      (desiredDepthFromCenter = max(halfLen+0.24, paddleDepth+0.26) —
 *      el brazo GLB mide 0.492 m) y si dist(hombro, muñeca) >
 *      0.84·maxReach se añade inclinación REAL del torso hacia la mesa
 *      (extraLeanPitch hasta +0.22 rad, pitch total ≤ 0.40 rad ≈ 23°).
 *
 *  ORDEN 4 · DEDOS VERIFICADOS CONTRA ePalm + DINÁMICA POR FASES: cada
 *      junta de dedo auto-detecta en bind qué eje local (±X o ±Z) mueve
 *      su falange distal HACIA ePalm (cerrar puño, jamás doblar hacia
 *      atrás) — 4 ensayos ±0.5 rad por junta, tabla por mano. Pose
 *      shakehand: Middle/Ring/Pinky 1.15/1.35/0.85 envolviendo el mango,
 *      Index 0.28/0.18/0.10 semicurvado sobre la goma de revés, Thumb
 *      0.55/0.35/0.20 a la base de la goma de derecha. Dinámica:
 *      prepare yaw ±0.42 rad (derecha) / ∓0.30 (revés) + kneeDip −0.045
 *      + brazo libre equilibrando al lado contrario; swing/follow
 *      descarga ∓0.35 + kneeDip +0.015 en drive/smash + clavícula
 *      acompañando (≤10°).
 *
 *  ORDEN 5 · ASSERTS QUE HACEN IMPOSIBLE LA PALA FLOTANTE: getUltimaPose
 *      expone socketW (mango visual = origen del socket), socketDirW /
 *      socketNormalW (marco visual de la pala) y palmW (contacto de la
 *      palma medido de los huesos VIVOS: midpoint(Middle1, Ring1) con
 *      los mismos offsets reales del socket) — el arnés y el probe
 *      exigen dist(visualPaddleGrip, palmCenter) < 8 mm en 100 % de los
 *      frames, fidelidad visual↔física (hoja < 3.5 cm · normal dot >
 *      0.96), puntas de Middle4/Ring4/Pinky4 < 55 mm del mango y giro de
 *      torso prepare→swing > 20°.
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
  const _vWristLocal = new THREE.Vector3();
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
  /* MEJORAS 1–5 · temporales de la base de mano / pala / twist (el estado
   * vivo por-avatar nace dentro de bindGlbAvatar; aquí SOLO temporales) */
  const _EJE_X = new THREE.Vector3(1, 0, 0);
  const _EJE_Z = new THREE.Vector3(0, 0, 1);
  const _qDedo = new THREE.Quaternion();
  const _vHandFwdW = new THREE.Vector3();
  const _vHandSideW = new THREE.Vector3();
  const _vHandPalmW = new THREE.Vector3();
  const _vPalmCenterW = new THREE.Vector3();
  const _vHandM1W = new THREE.Vector3();
  const _mHandTarget = new THREE.Matrix4();
  const _mHandRest = new THREE.Matrix4();
  const _qHandTargetQ = new THREE.Quaternion();
  const _qHandRestQ = new THREE.Quaternion();
  const _qHandRestInv = new THREE.Quaternion();
  const _qHandBindQ = new THREE.Quaternion();
  const _qHandBindInv = new THREE.Quaternion();
  const _qTwistHand = new THREE.Quaternion();
  const _qSwingHand = new THREE.Quaternion();
  const _vElbowDirW = new THREE.Vector3();
  const _vOffElbowA = new THREE.Vector3();
  const _vOffElbowB = new THREE.Vector3();
  /* MEJORA 2 · offset palma↔muñeca MEDIDO del rig (Hand→HandMiddle1
   * ≈ 0.123 m a escala 1.2225 · el centro de la palma cae al 0.068) y
   * desviación cubital del dueño (20° del rango 20–25°: el único que
   * cumple además el assert palma↔mango < 25 mm) */
  const PALMA_OFFSET_M = 0.068;
  const DESVIACION_CUBITAL = 20 * Math.PI / 180;
  const DESVIACION_CUBITAL_DEG = 20;
  /* SOCKET + INVERSIÓN MATRICIAL · temporales por frame (cero alloc):
   * M_paddleWorld (marco REAL de la pala física en mundo), lectura del
   * M_handTargetWorld y vectores del socket para los asserts. */
  const _mPaddleWorld = new THREE.Matrix4();
  const _mHandTargetMx = new THREE.Matrix4();
  const _vSocketDirTmp = new THREE.Vector3();
  const _vSocketNormalTmp = new THREE.Vector3();
  const _vSocketSideTmp = new THREE.Vector3();
  const _vWristTargetW = new THREE.Vector3();   // muñeca objetivo EXACTA (socket)
  const _vMidKnucklesW = new THREE.Vector3();
  const _vPalmContactW = new THREE.Vector3();
  const _qSocketWorldQ = new THREE.Quaternion();
  /* ORDEN 4 · constantes literales del dueño para el socket (metros
   * REALES: se convierten a unidades locales del GLB al construirlo) */
  const SOCKET_PLIEGUE_M = 0.018;   // −eFinger (hacia el pliegue de la palma)
  const SOCKET_PIEL_M = 0.022;      // +ePalm (justo delante de la piel)
  const SOCKET_DIR_RADIAL = 0.88;   // socketHandleDirL = eRadial·0.88 + eFinger·0.48
  const SOCKET_DIR_FINGER = 0.48;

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
        // MEJORA 2/5 · Middle1 de la mano: centro de la palma (a
        // PALMA_OFFSET_M del hueso Hand) para el assert de pasillo
        handM1: bones[`mixamorig:${p}HandMiddle1`],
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
      /* MEJORA 4.1 · banda de flexión del codo libre [65°, 105°]: radios
       * d(θ) = √(L1²+L2²−2·L1·L2·cos θ) de la ley de los cosenos (el IK
       * acota el objetivo del brazo libre a esta banda — el codo jamás
       * cuelga recto ni se cierra más de la banda del dueño) */
      const q105 = Math.cos(105 * Math.PI / 180);
      const q65 = Math.cos(65 * Math.PI / 180);
      const s2 = lensOff.upper * lensOff.upper + lensOff.fore * lensOff.fore;
      const p2 = 2 * lensOff.upper * lensOff.fore;
      offDmax = Math.sqrt(Math.max(0.01, s2 - p2 * q105));
      offDmin = Math.sqrt(Math.max(0.01, s2 - p2 * q65));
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

    /* ===================================================================
     * MEJORA 3 + ORDEN 4 · AGARRE SHAKEHAND en los huesos REALES de los
     * dedos (2.ª revisión del dueño — verificación contra ePalm)
     * ------------------------------------------------------------------
     * Basico_Male.glb trae 20 huesos por mano (*Thumb1..4 · *Index1..4 ·
     * *Middle1..4 · *Ring1..4 · *Pinky1..4). ORDEN 4.1: el eje local y el
     * signo de flexión de CADA JUNTA se AUTO-DETECTAN en bind (±0.5 rad
     * de ensayo en los ejes locales X y Z de la junta; gana el que mueve
     * la falange distal HACIA ePalm — cerrar el puño hacia dentro, jamás
     * doblar hacia atrás). Pose fija aplicada desde restQuats al bindear
     * y re-aplicada al cambiar handedness (junta 4 → rest, la espec del
     * dueño da ángulos para 1..3):
     *   dominante (shakehand de tenis de mesa, ORDEN 4.1 literal):
     *     Middle/Ring/Pinky 1..3 → 1.15/1.35/0.85 (cerrados envolviendo
     *                              firmemente el mango)
     *     Index 1..3             → 0.28/0.18/0.10 (semicurvado sobre la
     *                              goma de revés, nunca al vacío)
     *     Thumb 1..3             → 0.55/0.35/0.20 (rotado hacia la palma,
     *                              yema en la base de la goma de derecha)
     *   libre (relajada y atlética, nunca tiesa):
     *     todos 1..3             → 0.28/0.38/0.25 · pulgar hacia dentro
     * =================================================================== */
    const DEDOS_DOM = {
      Thumb: [0.55, 0.35, 0.20],
      Index: [0.28, 0.18, 0.10],
      Middle: [1.15, 1.35, 0.85],
      Ring: [1.15, 1.35, 0.85],
      Pinky: [1.15, 1.35, 0.85],
    };
    const DEDOS_LIBRE = {
      Thumb: [0.15, 0.10, 0.08],
      Index: [0.28, 0.38, 0.25],
      Middle: [0.28, 0.38, 0.25],
      Ring: [0.28, 0.38, 0.25],
      Pinky: [0.28, 0.38, 0.25],
    };
    function aplicarPoseDedos(esDom) {
      const tabla = esDom ? DEDOS_DOM : DEDOS_LIBRE;
      const pref = esDom
        ? (handedness === 'left' ? 'Left' : 'Right')
        : (handedness === 'left' ? 'Right' : 'Left');
      const dedos = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
      const signo = pref === 'Right' ? 1 : -1;   // flexión a palma del GLB (respaldo)
      const ejes = flexEje[pref];                // ORDEN 4.1 · auto-detectados
      for (let f = 0; f < dedos.length; f++) {
        const ang = tabla[dedos[f]];
        for (let j = 1; j <= 4; j++) {
          if (j > ang.length) break;             // junta 4 → rest (espec 1..3)
          const b = bones[`mixamorig:${pref}Hand${dedos[f]}${j}`];
          if (!b || !restQuats[b.name]) continue;
          // eje/signo MEDIDO en bind que cierra el dedo hacia ePalm;
          // sin medición (huesos ausentes) → convención ±X del GLB
          const ej = ejes && ejes[dedos[f]] ? ejes[dedos[f]][j - 1] : null;
          _qDedo.setFromAxisAngle(ej && ej.ax === 1 ? _EJE_Z : _EJE_X,
            ang[j - 1] * (ej ? ej.sg : signo));
          b.quaternion.copy(restQuats[b.name]).multiply(_qDedo);
        }
      }
    }

    /* ===================================================================
     * MEJORA 2.2 · BASE ORTONORMAL REAL de cada mano medida en BIND
     * (sin ángulos inventados): handFwd = Hand→HandMiddle1 (eje palma),
     * handSide = HandPinky1→HandIndex1 (lado radial al índice/pulgar),
     * handPalm = cross(handFwd, handSide) orientado al lado INTERIOR de
     * la palma con el TEST DEL PULGAR (dot contra Hand→HandThumb1): si
     * el cross apunta al dorso, se niega — la convención sale MEDIDA del
     * GLB, no asumida. Sirve de contrato estructural del arnés.
     * =================================================================== */
    const marcoManoR = {
      fwd: new THREE.Vector3(), side: new THREE.Vector3(),
      palm: new THREE.Vector3(), testPulgar: 0,
    };
    const marcoManoL = {
      fwd: new THREE.Vector3(), side: new THREE.Vector3(),
      palm: new THREE.Vector3(), testPulgar: 0,
    };
    /* vectores LOCALES del marco (en el espacio del hueso Hand) — la
     * base del marco REST DE HOY en update(): restWorld ⊗ local = marco
     * vivo aunque el antebrazo haya girado (aim) */
    const localMarcoR = {
      fwd: new THREE.Vector3(), side: new THREE.Vector3(), palm: new THREE.Vector3(),
    };
    const localMarcoL = {
      fwd: new THREE.Vector3(), side: new THREE.Vector3(), palm: new THREE.Vector3(),
    };
    function medirMarcoMano(pref, guarda) {
      const bHand = bones[`mixamorig:${pref}Hand`];
      const bM1 = bones[`mixamorig:${pref}HandMiddle1`];
      const bI1 = bones[`mixamorig:${pref}HandIndex1`];
      const bP1 = bones[`mixamorig:${pref}HandPinky1`];
      const bT1 = bones[`mixamorig:${pref}HandThumb1`];
      if (!bHand || !bM1 || !bI1 || !bP1 || !bT1) return false;
      bHand.getWorldPosition(_vPalmCenterW);
      bM1.getWorldPosition(_vHandM1W);
      _vHandFwdW.subVectors(_vHandM1W, _vPalmCenterW);
      bI1.getWorldPosition(_vHandM1W);
      bP1.getWorldPosition(_vHandSideW);
      _vHandSideW.sub(_vHandM1W).negate();          // Pinky1 → Index1
      if (_vHandFwdW.lengthSq() < 1e-8 || _vHandSideW.lengthSq() < 1e-8) return false;
      _vHandFwdW.normalize();
      _vHandSideW.normalize();
      _vHandPalmW.crossVectors(_vHandFwdW, _vHandSideW);
      bT1.getWorldPosition(_vHandM1W).sub(_vPalmCenterW).normalize();
      const tDot = _vHandPalmW.dot(_vHandM1W);
      if (tDot < 0) _vHandPalmW.negate();           // test del pulgar
      /* RE-ORTOGONALIZACIÓN (obligatoria): los huesos de bind vienen con
       * los dedos abiertos — el lado medido (Pinky→Index) NO es ⟂ al eje
       * de palma (fwd·side ≈ 0.27 medido) y una base no ortonormal
       * corrompe el quaternion del marco. Base EXACTA: fwd · palm ⟂ fwd ·
       * side = palm × fwd. */
      _vHandSideW.crossVectors(_vHandPalmW, _vHandFwdW).normalize();
      guarda.fwd.copy(_vHandFwdW);
      guarda.side.copy(_vHandSideW);
      guarda.palm.copy(_vHandPalmW);
      guarda.testPulgar = Math.abs(tDot);
      return true;
    }
    function localizarMarco(pref, mundo, local) {
      const bHand = bones[`mixamorig:${pref}Hand`];
      if (!bHand) return false;
      root.updateMatrixWorld(true);
      bHand.getWorldQuaternion(_qHandBindQ);
      _qHandBindInv.copy(_qHandBindQ).invert();
      local.fwd.copy(mundo.fwd).applyQuaternion(_qHandBindInv);
      local.side.copy(mundo.side).applyQuaternion(_qHandBindInv);
      local.palm.copy(mundo.palm).applyQuaternion(_qHandBindInv);
      return local.fwd.lengthSq() > 0.5 && local.palm.lengthSq() > 0.5;
    }
    function medirMarcosManos() {
      root.updateMatrixWorld(true);
      medirMarcoMano('Right', marcoManoR);
      medirMarcoMano('Left', marcoManoL);
      localizarMarco('Right', marcoManoR, localMarcoR);
      localizarMarco('Left', marcoManoL, localMarcoL);
    }
    medirMarcosManos();

    /* ===================================================================
     * ORDEN 4.1 · AUTO-DETECCIÓN del eje/signo de flexión por junta:
     * para cada junta 1..3 de cada dedo se ensayan 4 rotaciones (±0.5
     * rad en los ejes LOCALES X y Z de la junta) y se elige la que
     * mueve la falange distal HACIA ePalm (medido en local de mano
     * contra el marco bind). Tabla por mano: {Thumb: [{ax,sg}|null..]}.
     * =================================================================== */
    const flexEje = { Right: {}, Left: {} };
    function detectarEjesFlexion(pref) {
      const bHand = bones[`mixamorig:${pref}Hand`];
      if (!bHand || !marcoLocal(pref)) return;
      root.updateMatrixWorld(true);
      const dedos = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
      const ejesEnsayo = [ { ax: 0, vec: _EJE_X, sg: 1 }, { ax: 0, vec: _EJE_X, sg: -1 },
                           { ax: 1, vec: _EJE_Z, sg: 1 }, { ax: 1, vec: _EJE_Z, sg: -1 } ];
      const pHijo0 = new THREE.Vector3(), pHijo1 = new THREE.Vector3();
      const pLoc0 = new THREE.Vector3(), pLoc1 = new THREE.Vector3();
      const qEnsayo = new THREE.Quaternion();
      for (let f = 0; f < dedos.length; f++) {
        const lista = [];
        for (let j = 1; j <= 3; j++) {
          const b = bones[`mixamorig:${pref}Hand${dedos[f]}${j}`];
          const hijo = bones[`mixamorig:${pref}Hand${dedos[f]}${j + 1}`];
          if (!b || !hijo || !restQuats[b.name]) { lista.push(null); continue; }
          hijo.getWorldPosition(pHijo0);
          pLoc0.copy(pHijo0); bHand.worldToLocal(pLoc0);   // hijo en local de mano (bind)
          let mejor = null, mejorDot = -Infinity;
          for (let e = 0; e < ejesEnsayo.length; e++) {
            const ens = ejesEnsayo[e];
            b.quaternion.copy(restQuats[b.name])
              .multiply(qEnsayo.setFromAxisAngle(ens.vec, 0.5 * ens.sg));
            b.updateMatrixWorld(true);
            hijo.getWorldPosition(pHijo1);
            pLoc1.copy(pHijo1); bHand.worldToLocal(pLoc1);
            pLoc1.sub(pLoc0);
            const d = pLoc1.dot(marcoLocal(pref).palm);    // ¿cae hacia el interior de la palma?
            if (d > mejorDot) { mejorDot = d; mejor = { ax: ens.ax, sg: ens.sg }; }
          }
          b.quaternion.copy(restQuats[b.name]);            // restaurar la pose bind
          b.updateMatrixWorld(true);
          lista.push(mejorDot > 1e-4 ? mejor : null);
        }
        flexEje[pref][dedos[f]] = lista;
      }
    }
    function marcoLocal(pref) {
      return pref === 'Right' ? localMarcoR : localMarcoL;
    }
    detectarEjesFlexion('Right');
    detectarEjesFlexion('Left');

    /* ===================================================================
     * ORDEN 1 · paddleSocket CALIBRADO dentro de cada mano (eje
     * shakehand REAL). En pose bind, con las posiciones locales de los
     * huesos de la mano:
     *   eFinger  = normalize(pos(Middle1) − pos(Hand))
     *   eRadial  = normalize(pos(Index1) − pos(Pinky1))
     *   ePalm    = normalize(cross(eFinger, eRadial)) con el test del
     *              pulgar: dot(ePalm, pos(Thumb2) − pos(Middle1)) > 0,
     *              si no se invierte (ePalm apunta 100 % al interior de
     *              la palma) · eRadial re-ortogonalizado = ePalm×eFinger
     *   socketPosL        = midpoint(Middle1, Ring1) − 0.018 m·eFinger +
     *                       0.022 m·ePalm (metros REALES → unidades
     *                       locales dividiendo por la escala del holder)
     *   socketHandleDirL  = normalize(eRadial·0.88 + eFinger·0.48)
     *   socketFhNormalL   = ePalm · socketSideL = handleDir×fhNormal
     * Grupo THREE hijo de la mano + M_socketLocalInv precalculado para
     * la inversión matricial de ORDEN 2 (en metros reales).
     * =================================================================== */
    const sockets = { Right: null, Left: null };
    function construirSocket(pref) {
      const bHand = bones[`mixamorig:${pref}Hand`];
      const bI1 = bones[`mixamorig:${pref}HandIndex1`];
      const bM1 = bones[`mixamorig:${pref}HandMiddle1`];
      const bR1 = bones[`mixamorig:${pref}HandRing1`];
      const bP1 = bones[`mixamorig:${pref}HandPinky1`];
      const bT2 = bones[`mixamorig:${pref}HandThumb2`];
      if (!bHand || !bI1 || !bM1 || !bR1 || !bP1 || !bT2) return null;
      root.updateMatrixWorld(true);
      const localDe = (b) => {
        const v = new THREE.Vector3();
        b.getWorldPosition(v);
        return bHand.worldToLocal(v);
      };
      const pM1 = localDe(bM1), pR1 = localDe(bR1), pI1 = localDe(bI1);
      const pP1 = localDe(bP1), pT2 = localDe(bT2);
      const eFinger = new THREE.Vector3().copy(pM1);           // pos(Hand) = origen local
      const eRadial = new THREE.Vector3().subVectors(pI1, pP1);
      if (eFinger.lengthSq() < 1e-8 || eRadial.lengthSq() < 1e-8) return null;
      eFinger.normalize();
      eRadial.normalize();
      const ePalm = new THREE.Vector3().crossVectors(eFinger, eRadial).normalize();
      // test del pulgar: ePalm debe apuntar al INTERIOR de la palma
      const testT = new THREE.Vector3().subVectors(pT2, pM1);
      if (ePalm.dot(testT) < 0) ePalm.negate();
      eRadial.crossVectors(ePalm, eFinger).normalize();        // re-ortogonaliza
      const escala = Math.max(1e-6, modelHolder.scale.x);
      const pliegue = SOCKET_PLIEGUE_M / escala;               // metros → unidades locales
      const piel = SOCKET_PIEL_M / escala;
      const socketPosL = new THREE.Vector3()
        .addVectors(pM1, pR1).multiplyScalar(0.5)
        .addScaledVector(eFinger, -pliegue)
        .addScaledVector(ePalm, piel);
      const handleDir = new THREE.Vector3()
        .addScaledVector(eRadial, SOCKET_DIR_RADIAL)
        .addScaledVector(eFinger, SOCKET_DIR_FINGER).normalize();
      const fhNormal = new THREE.Vector3().copy(ePalm).normalize();
      const side = new THREE.Vector3().crossVectors(handleDir, fhNormal).normalize();
      fhNormal.crossVectors(side, handleDir).normalize();      // re-ortogonaliza
      const grupo = new THREE.Group();
      grupo.name = `pp_avatar_paddle_socket_${pref}`;
      grupo.position.copy(socketPosL);
      grupo.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(side, handleDir, fhNormal));
      bHand.add(grupo);
      // M_socketLocal para la MATEMÁTICA (metros REALES: T(p_real)·R):
      // inversa de la transformada del socket en el frame de la mano
      const mSocket = new THREE.Matrix4().makeRotationFromQuaternion(grupo.quaternion);
      mSocket.setPosition(socketPosL.x * escala, socketPosL.y * escala, socketPosL.z * escala);
      const matInv = mSocket.invert();
      return { grupo, matInv, pref };
    }
    sockets.Right = construirSocket('Right');
    sockets.Left = construirSocket('Left');
    let socketDomActual = (handedness === 'left') ? sockets.Left : sockets.Right;

    /* ORDEN 2.3 · MONTAJE VISUAL: el clon de la pala (frame centro-de-
     * hoja, como aiPaddleMesh) como hijo del paddleSocket — espejando la
     * transformada LOCAL del socket y compensando la escala del holder
     * (1/S): cuando la mano alcanza su objetivo EXACTO (ORDEN 2), el
     * clon coincide milímetro a milímetro con la pose física de la pala
     * (álgebra: world(clon) = M_hand·T(p_local)·R_socket·Sc(1/S)·p =
     * T(agarre)·R_pala·p). La malla independiente se oculta en partida
     * (visibilidad la decide c12) y vuelve en «solo pala». */
    let palaClonVisual = null;
    let palaClonEscala = 0;
    function montarPalaVisual(clon) {
      if (!clon || !socketDomActual || !socketDomActual.grupo) return false;
      socketDomActual.grupo.add(clon);
      clon.position.copy(socketDomActual.grupo.position);
      clon.quaternion.copy(socketDomActual.grupo.quaternion);
      clon.scale.setScalar(1 / Math.max(1e-6, modelHolder.scale.x));
      palaClonVisual = clon;
      palaClonEscala = modelHolder.scale.x;
      return true;
    }

    aplicarPoseDedos(true);    // agarre shakehand del dueño (MEJORA 3 + ORDEN 4)
    aplicarPoseDedos(false);   // mano libre relajada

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
    let smoothDipY = 0;            // MEJORA 1.3 · micro-flexión de rodillas
    let offDmin = 0.266;           // MEJORA 4.1 · banda de flexión del codo
    let offDmax = 0.391;           //   libre: d(65°) / d(105°) de la ley de
                                   //   los cosenos (re-medida por escala)

    /* MEJORA 5 + ORDEN 5 · registro de pose POR FRAME para los asserts
     * duros del dueño (test_avt2 + probe_avt2_escena leen getUltimaPose()):
     * objeto y vectores PREASIGNADOS — escribir en él no aloca nada. */
    const ultimaPose = {
      fase: 'idle',
      domHandLocalZ: 0,             // pasillo biomecánico (≥ +0.12 guardia)
      offHandLocalZ: 0,
      palmDistM: 0,                 // dist(palmCenter, agarre) (< 0.025 m)
      offElbowDeg: 0,               // ángulo interior del codo libre (65–130)
      gripW: new THREE.Vector3(),   // agarre (c12)
      bladeW: new THREE.Vector3(),  // centro de la hoja (c12/contrato)
      elbowDomW: new THREE.Vector3(),
      elbowOffW: new THREE.Vector3(),
      // ORDEN 5 · pala visual acoplada al socket + contacto de la palma:
      socketW: new THREE.Vector3(),       // mango visual (origen del socket)
      socketDirW: new THREE.Vector3(),    // +Y del socket (mango→hoja visual)
      socketNormalW: new THREE.Vector3(), // +Z del socket (goma de derecha)
      palmW: new THREE.Vector3(),         // contacto de la palma (huesos vivos)
      socketListo: false,           // socket construido y medido este frame
    };

    /**
     * Actualiza la biomecánica completa del avatar en cada frame.
     * @param {number} dt
     * @param {object} ctx - {
     *   tableCenterZ, tableHalfLength, tableHalfWidth, tableTopY,
     *   sideSign, // +1 si el avatar está en el lado +Z de la mesa, -1 si está en -Z
     *   hmdHeightM, // opcional en online: altura real del casco rival
     *   remoteHeadWorld, remoteHeadQuat, // opcional en online
     *   targetHandWorld, targetHandQuat, // agarre de la pala en mundo + orientación
     *   paddleHandleToBladeDirW,  // MEJORA 2 · eje mango→hoja (unitario, mundo)
     *   paddleForehandNormalW,    // MEJORA 2 · normal de la cara de derecha (mundo)
     *   paddleBladeCenterW,       // MEJORA 5 · centro de la hoja (assert anti-clipping)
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
       * 1 · MEJORA 1 · FOOTWORK BIOMECÁNICO: el torso ya NO comparte Z
       * con la pala («ala de pollo» eliminado).
       *  · profundidad: desiredDepthFromCenter = max(halfLen + 0.28,
       *    paddleDepthFromCenter + 0.38) — la pala queda SIEMPRE entre
       *    +0.26 y +0.46 m DELANTE del pecho en guardia/rally normal
       *    (domLocalZ ≥ +0.15) y el torso jamás invade el margen de mesa;
       *  · lateral: el cuerpo se sitúa 0.22 m hacia SU lado NO dominante
       *    del pasillo de la pala (desiredX = paddleX − domSideX·0.22) —
       *    el costado de golpeo queda limpio;
       *  · PERSECUCIÓN de alcance (se conserva): si el agarre sale del
       *    radio 0.975·(L1+L2), la cadera lo persigue;
       *  · MARGEN DURO ≥ 0.22 m tras el borde: piso de la persecución.
       * ================================================================= */
      let desiredX = 0;
      let desiredZ = baseBackZ;
      if (ctx.targetHandWorld) {
        // MEJORA 1.2 · desfase lateral del pasillo (fórmula literal)
        desiredX = THREE.MathUtils.clamp(
          ctx.targetHandWorld.x - domSideX * 0.22,
          -(ctx.tableHalfWidth + 0.45),
          ctx.tableHalfWidth + 0.45
        );

        // MEJORA 1.1 · profundidad biomécánica tras la pala (fórmula literal)
        const paddleDepthFromCenter = ctx.targetHandWorld
          ? side * (ctx.targetHandWorld.z - ctx.tableCenterZ)
          : ctx.tableHalfLength + 0.05;
        const desiredDepthFromCenter = Math.max(
          ctx.tableHalfLength + 0.24,
          paddleDepthFromCenter + 0.26
        );
        desiredZ = ctx.tableCenterZ + side * desiredDepthFromCenter;

        // PERSECUCIÓN de alcance: si el agarre sale del radio del brazo,
        // la cadera se acerca (lateral + profundidad) hasta que el agarre
        // quede DENTRO del radio con holgura (0.85·(L1+L2), no el tope
        // 0.975: con holgura el codo DOBLA hacia su polo — «ala de pollo»
        // y hoja contra el antebrazo eliminados a la vez)
        root.getWorldQuaternion(_qRootW);
        _vLocalTmp.set(domShoulderLocal.x, 0, domShoulderLocal.z)
          .applyQuaternion(_qRootW);
        const reachMax = (lensDom.upper + lensDom.fore) * 0.975;
        // ORDEN 2 · persecución MÁS cercana (0.76 del alcance): con el
        // objetivo en el SOCKET (la muñeca queda ~0.10 m tras el mango),
        // la cadera debe acercarse antes para que el socket alcance el
        // agarre físico sin tocar el clamp 0.975 ni en los swings rápidos
        const reachPurs = (lensDom.upper + lensDom.fore) * 0.76;
        const dyH = domShoulderLocal.y - ctx.targetHandWorld.y;
        const hMax = Math.sqrt(Math.max(0.0004, reachPurs * reachPurs - dyH * dyH));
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
        -(ctx.tableHalfWidth + 0.45), ctx.tableHalfWidth + 0.45);

      /* MEJORA 1.3 · MICRO-FLEXIÓN VERTICAL ORGÁNICA (rodillas, sin
       * mover los pies): agacha ligeramente cuando la bola/pala baja
       * cerca de tableTopY o durante la preparación, y se eleva al
       * acelerar un drive/smash. Banda del dueño [−0.045, +0.020] m,
       * amortiguación λ 9. */
      const faseDip = ctx.strokePhase || 'idle';
      let dipT = 0;
      if (ctx.ballPosWorld) {
        const altBola = ctx.ballPosWorld.y - tableTopY;
        if (altBola < 0.22) {
          dipT -= 0.035 * (1 - Math.max(0, altBola) / 0.22);
        }
      }
      if (faseDip === 'prepare') {
        dipT = -0.045;                 // ORDEN 4.2 · bajada sutil de rodillas
      } else if (faseDip === 'swing' &&
          (ctx.strokeType === 'drive' || ctx.strokeType === 'smash')) {
        dipT = 0.015;                  // ORDEN 4.2 · leve elevación en drive/smash
      }
      dipT = THREE.MathUtils.clamp(dipT, -0.045, 0.020);
      smoothDipY = THREE.MathUtils.damp(smoothDipY, dipT, 9, cDt);

      if (!hipInit) {
        // 1.er tick: ASIENTA la base directamente (sin damp desde el origen)
        smoothHipX = desiredX;
        smoothHipZ = desiredZ;
        hipInit = true;
      } else {
        // λ 15/14: el mango del guion del saque y los swings de la IA se
        // mueven rápido — con el objetivo en el SOCKET la cadera no puede
        // quedarse atrás (el clamp 0.975 recortaría la muñeca)
        smoothHipX = THREE.MathUtils.damp(smoothHipX, desiredX, 15, cDt);
        smoothHipZ = THREE.MathUtils.damp(smoothHipZ, desiredZ, 14, cDt);
      }

      root.position.set(smoothHipX, smoothDipY, smoothHipZ);
      root.updateMatrixWorld(true);
      root.getWorldQuaternion(_qRootW);
      _qRootInvW.copy(_qRootW).invert();

      /* ORDEN 2.3 · el clon de la pala montado en el socket sigue la
       * escala del holder (1/S) si la altura del sujeto cambió */
      if (palaClonVisual && Math.abs(modelHolder.scale.x - palaClonEscala) > 1e-6) {
        palaClonVisual.scale.setScalar(1 / Math.max(1e-6, modelHolder.scale.x));
        palaClonEscala = modelHolder.scale.x;
      }

      /* ================================================================
       * 1.5 · ORDEN 2 · OBJETIVO DE MUÑECA POR INVERSIÓN MATRICIAL
       * EXACTA (adelantado a la columna: la inclinación de ORDEN 3
       * necesita la distancia hombro→muñeca). Con el marco REAL de la
       * pala física que aporta c12 (agarre + eje mango→hoja + normal de
       * la goma de derecha, medidos del GLB en PADDLE_GEOM) y la inversa
       * del socket calibrado (ORDEN 1):
       *    M_handTargetWorld = M_paddleWorld ⊗ M_socketLocalInv
       * de donde salen la POSICIÓN EXACTA de la muñeca (el punto donde
       * el paddleSocket coincide al milímetro con el mango físico) y la
       * ORIENTACIÓN EXACTA de dom.hand. Sin socket (rig sin huesos de
       * mano / arneses antiguos) → respaldo clásico (agarre −
       * PALMA_OFFSET por el eje). Cero allocations (matrices y vectores
       * preasignados).
       * ================================================================ */
      const domObj = getArmChain(true);
      const tienePala = Boolean(ctx.paddleHandleToBladeDirW &&
        ctx.paddleHandleToBladeDirW.lengthSq() > 0.5 &&
        ctx.paddleForehandNormalW &&
        ctx.paddleForehandNormalW.lengthSq() > 0.5);
      const sockDom = (socketDomActual && socketDomActual.grupo) ?
        socketDomActual : null;
      let usaSocket = false;
      if (ctx.targetHandWorld) {
        usaSocket = Boolean(tienePala && sockDom && sockDom.matInv &&
          domObj.hand && restQuats[domObj.hand.name]);
        if (usaSocket) {
          // M_paddleWorld = T(agarre)·Basis(side, mango→hoja, goma dcha)
          _vSocketDirTmp.copy(ctx.paddleHandleToBladeDirW).normalize();
          _vSocketNormalTmp.copy(ctx.paddleForehandNormalW);
          _vSocketNormalTmp.addScaledVector(_vSocketDirTmp,
            -_vSocketNormalTmp.dot(_vSocketDirTmp));
          if (_vSocketNormalTmp.lengthSq() < 1e-6) {
            usaSocket = false;           // cara degenerada → respaldo
          } else {
            _vSocketNormalTmp.normalize();
            _vSocketSideTmp.crossVectors(_vSocketDirTmp, _vSocketNormalTmp)
              .normalize();
            _mPaddleWorld.makeBasis(_vSocketSideTmp, _vSocketDirTmp,
              _vSocketNormalTmp);
            _mPaddleWorld.setPosition(ctx.targetHandWorld.x,
              ctx.targetHandWorld.y, ctx.targetHandWorld.z);
            _mHandTargetMx.multiplyMatrices(_mPaddleWorld, sockDom.matInv);
            // posición EXACTA de la muñeca + orientación EXACTA de la mano
            _mHandTargetMx.decompose(_vTargetW, _qHandTargetQ, _vScaleTmp);
          }
        }
        if (!usaSocket) {
          _vTargetW.copy(ctx.targetHandWorld);
          if (tienePala) {
            _vTargetW.addScaledVector(ctx.paddleHandleToBladeDirW, -PALMA_OFFSET_M);
          }
          _qHandTargetQ.set(0, 0, 0, 1);
        }
      } else {
        // guardia sin objetivo: delante del pecho, lado de la cadena
        _vLocalTmp.set(domObj.sideX * 0.14, tableTopY + 0.10, 0.30);
        _vTargetW.copy(_vLocalTmp);
        root.localToWorld(_vTargetW);
        _qHandTargetQ.set(0, 0, 0, 1);
        usaSocket = false;
      }

      // ORDEN 3 · clamp anti-espalda (root-local z ≥ −0.08) + suelos
      // REALES del dueño: tableTopY−0.16 detrás del borde (el mango y la
      // muñeca viven a la altura del borde o algo por debajo detrás de la
      // mesa) · tableTopY+0.02 SOLO si la muñeca entra sobre la huella
      // X/Z del tablero (fin del minSafeY+0.045 que arrancaba la mano
      // hacia arriba)
      _vLocalTmp.copy(_vTargetW);
      root.worldToLocal(_vLocalTmp);
      if (_vLocalTmp.z < -0.08) _vLocalTmp.z = -0.08;
      root.localToWorld(_vLocalTmp);
      _vTargetW.copy(_vLocalTmp);
      const centroX = ctx.tableCenterX ?? 0;
      const sobreHuella = Math.abs(_vTargetW.x - centroX) <=
          ctx.tableHalfWidth + 0.02 &&
        side * (_vTargetW.z - ctx.tableCenterZ) <=
          ctx.tableHalfLength + 0.02;
      const sueloMuneca = sobreHuella ? tableTopY + 0.02 : tableTopY - 0.16;
      if (_vTargetW.y < sueloMuneca) _vTargetW.y = sueloMuneca;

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
        // ORDEN 4.2 · preparación/backswing: giro de columna MARCADO
        // hacia el lado del golpe (±0.42 rad ≈ 24° en derecha, ∓0.30 en
        // revés)
        targetTwist = isBH ? -0.30 * domSign : 0.42 * domSign;
        targetPitch = 0.17;
      } else if (phase === 'swing' || phase === 'follow') {
        // ORDEN 4.2 · impacto/aceleración y acompañamiento: rotación
        // rápida de descarga atravesando el golpe (yaw ∓0.35 rad)
        targetTwist = isBH ? 0.35 * domSign : -0.35 * domSign;
        targetPitch = ctx.strokeType === 'smash' ? 0.22 : 0.15;
      }
      // ORDEN 3.2 · inclinación REAL del torso hacia la mesa cuando el
      // objetivo exige alcance (el brazo mide 0.492 m): si
      // dist(hombro, muñeca objetivo) > 0.84·maxReach, el pecho se
      // inclina hacia la mesa como un jugador humano (extraLeanPitch
      // hasta +0.22 rad; pitch TOTAL topado a 0.40 rad ≈ 23°)
      if (ctx.targetHandWorld) {
        _vLocalTmp.copy(domShoulderLocal).applyQuaternion(_qRootW);
        _vLocalTmp.add(root.position);
        const reachFull = Math.max(0.2, lensDom.upper + lensDom.fore);
        const dLean = _vLocalTmp.distanceTo(_vTargetW);
        if (dLean > 0.84 * reachFull) {
          targetPitch += 0.22 * Math.min(1, (dLean - 0.84 * reachFull) / 0.12);
        }
      }

      smoothSpineYaw = THREE.MathUtils.damp(smoothSpineYaw, targetTwist, 13, cDt);
      smoothSpinePitch = THREE.MathUtils.damp(smoothSpinePitch, targetPitch, 12, cDt);

      const pitchRad = THREE.MathUtils.clamp(smoothSpinePitch, 0.05, 0.40);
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
       * Muñeca): objetivo de muñeca YA RESUELTO en el bloque 1.5 por
       * inversión matricial exacta (_vTargetW = punto donde el
       * paddleSocket coincide con el mango físico) + clamps anti-brazo-
       * en-la-espalda y suelos REALES (−0.16 tras el borde · +0.02 sobre
       * la huella); polos del codo con el SIGNO REAL medido en root;
       * IK analítica cerrada en mundo + aiming rest-relativo.
       * ================================================================= */
      const dom = getArmChain(true);
      if (dom.arm && dom.foreArm && dom.hand) {
        medirCadenasSiCambiaEscala();

        // ORDEN 3 · polos del codo en espacio de ROOT (signo real medido):
        // derecha (forehand): bajo y fuera de su propio costado ·
        // revés: abierto hacia fuera · a mundo con el quaternion del root
        _vLocalTmp.set(isBH ? (0.65 * dom.sideX) : (0.38 * dom.sideX),
          isBH ? 0.18 : -0.78,
          isBH ? -0.20 : -0.45);
        _vPoleW.copy(_vLocalTmp).applyQuaternion(_qRootW);
        if (tienePala) {
          /* MEJORA 2 · «la hoja continúa la línea del antebrazo»: el codo
           * cae en el lado −dir de la muñeca (dominante: −dir entero) para
           * que el antebrazo prolongue el eje mango→hoja — la hoja se
           * proyecta FUERA del antebrazo (assert anti-clipping del dueño)
           * — cargado con el polo fijo de ORDEN 3 (0.35: abajo/afuera, la
           * carga natural del guardia). */
          _vElbowDirW.copy(ctx.paddleHandleToBladeDirW).normalize();
          _vTmp1.copy(_vElbowDirW).multiplyScalar(-1)
            .addScaledVector(_vPoleW, 0.35);
          _vPoleW.copy(_vTmp1);
        }
        _vPoleW.normalize();

        /* MEJORA 4.3 · CLAVÍCULA VIVA (dom.shoulder): protracción /
         * elevación sutil (±6–12°, banda del dueño) cuando el brazo se
         * estira hacia bolas largas o altas — el hombro no queda rígido
         * como una percha. Delta definido en ESPACIO DE ROOT y llevado a
         * mundo por conjugación, aplicado ANTES de resolver la IK para
         * que la muñeca siga cayendo EXACTA en el agarre. */
        if (ctx.targetHandWorld && dom.shoulder && restQuats[dom.shoulder.name]) {
          _vWristLocal.copy(_vTargetW);
          root.worldToLocal(_vWristLocal);
          const dxs = _vWristLocal.x - domShoulderLocal.x;
          const dys = _vWristLocal.y - domShoulderLocal.y;
          const dzs = _vWristLocal.z - domShoulderLocal.z;
          const brazoTot = Math.max(0.2, lensDom.upper + lensDom.fore);
          const estira = THREE.MathUtils.clamp(
            Math.sqrt(dxs * dxs + dzs * dzs) / brazoTot, 0, 1);
          const alto = THREE.MathUtils.clamp(dys / brazoTot, 0, 1);
          // elevación (encoge el hombro): alrededor del eje Z de root el
          // signo que SUBE el brazo en domSideX es θ·domSideX
          const elev = domSideX * Math.min(0.21, 0.10 * estira + 0.12 * alto);
          // protracción (hombro hacia delante): el signo que EMPUJA a +Z
          // para el brazo en domSideX es −θ·domSideX
          const protra = -domSideX * Math.min(0.17, 0.17 * estira);
          if (Math.abs(elev) > 1e-4 || Math.abs(protra) > 1e-4) {
            _eulerTmp.set(elev, protra, 0, 'YXZ');
            _qDeltaRootW.setFromEuler(_eulerTmp);
            _qDeltaW.copy(_qRootW).multiply(_qDeltaRootW).multiply(_qRootInvW);
            applyWorldDeltaFromRest(dom.shoulder,
              restQuats[dom.shoulder.name], _qDeltaW);
            dom.arm.updateWorldMatrix(true, false);
          }
        }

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

        // ORDEN 3 · suelos REALES de la muñeca/codo resueltos (mismo
        // criterio que el objetivo): tableTopY+0.02 SOLO sobre la huella
        // X/Z del tablero · tableTopY−0.16 detrás del borde o al costado
        const codoSobreHuella = Math.abs(_vElbowW.x - centroX) <=
            ctx.tableHalfWidth + 0.02 &&
          side * (_vElbowW.z - ctx.tableCenterZ) <= ctx.tableHalfLength + 0.02;
        const sueloWrist = sobreHuella ? tableTopY + 0.02 : tableTopY - 0.16;
        const sueloCodo = codoSobreHuella ? tableTopY + 0.02 : tableTopY - 0.16;
        if (_vClampedWristW.y < sueloWrist) _vClampedWristW.y = sueloWrist;
        if (_vElbowW.y < sueloCodo) _vElbowW.y = sueloCodo;

        aimBoneFromRest(dom.arm, dom.foreArm, _vElbowW, 0);

        /* MEJORA 2.2/2.3 + ORDEN 2 · ORIENTACIÓN EXACTA de la mano + 
         * REPARTO 60/40 del twist. CON socket (camino principal): el
         * objetivo sale de la inversión matricial _qHandTargetQ
         * (M_handTargetWorld = M_paddleWorld ⊗ M_socketLocalInv) — el
         * socket shakehand calibrado YA lleva el eje diagonal del mango
         * (eRadial·0.88 + eFinger·0.48, que materializa la desviación
         * cubital) y la orientación de la goma de derecha: cero
         * construcciones manuales. El giro axial TOTAL alrededor de
         * codo→muñeca se reparte 60 % ForeArm (roll del aim) / 40 % Hand
         * (delta restante), con la muñeca TOPADA a ±55° — la malla jamás
         * se retuerce. SIN socket → camino clásico con base construida
         * (dorso a la goma de derecha + 20° cubital del dueño). */
        const manoConSocket = usaSocket && restQuats[dom.hand.name];
        if (!manoConSocket && tienePala && restQuats[dom.hand.name]) {
          _vHandFwdW.copy(ctx.paddleHandleToBladeDirW).normalize();
          _vHandPalmW.copy(ctx.paddleForehandNormalW);
          _vHandPalmW.addScaledVector(_vHandFwdW, -_vHandPalmW.dot(_vHandFwdW));
          if (_vHandPalmW.lengthSq() < 1e-6) {
            // cara degenerada (paralela al eje del mango): sin marco
            // fiable se cae al camino clásico (sin retorcer la muñeca)
            _vHandPalmW.set(0, 0, 0);
          } else {
            _vHandPalmW.normalize();
          }
        }
        if (manoConSocket) {
          // 1 · antebrazo apuntado SIN roll (el delta de la mano se lee
          // DESPUÉS del aim — con el parent ya en su sitio)
          aimBoneFromRest(dom.foreArm, dom.hand, _vClampedWristW, 0);

          // 2 · REST CRUDO de la mano HOY (parent vivo ⊗ restQuat): el
          // objetivo _qHandTargetQ viene de la INVERSIÓN MATRICIAL en el
          // frame del HUESO Hand (no del marco anatómico) — el delta es
          // exactamente target ⊗ restCrudo⁻¹ y applyWorldDeltaFromRest
          // lo lleva a la pose bind sin acumulación. (El marco local se
          // queda para el camino clásico y para el contacto de la palma.)
          dom.hand.parent.getWorldQuaternion(_qParentW);
          _qHandRestQ.multiplyQuaternions(_qParentW, restQuats[dom.hand.name]);
          _qHandRestInv.copy(_qHandRestQ).invert();

          // 3 · objetivo EXACTO: _qHandTargetQ de la inversión matricial
          // (bloque 1.5) — la pose de dom.hand que pone el paddleSocket
          // EXACTAMENTE en el marco del mango físico (ORDEN 2 literal)

          // 4 · delta TOTAL rest-hoy → objetivo, con el eje codo→muñeca
          _qDeltaW.copy(_qHandTargetQ).multiply(_qHandRestInv);
          if (_qDeltaW.w < 0) {
            _qDeltaW.x *= -1; _qDeltaW.y *= -1;
            _qDeltaW.z *= -1; _qDeltaW.w *= -1;
          }
          _vElbowDirW.subVectors(_vClampedWristW, _vElbowW);
          const lenTw = _vElbowDirW.length();
          if (lenTw > 1e-5) {
            _vElbowDirW.divideScalar(lenTw);
            const projAx = _vElbowDirW.x * _qDeltaW.x +
              _vElbowDirW.y * _qDeltaW.y + _vElbowDirW.z * _qDeltaW.z;
            const phi = 2 * Math.atan2(projAx, _qDeltaW.w);
            // 5 · REPARTO 60/40 del twist (dueño): la muñeca lleva su 40 %
            // TOADO a ±55° (su malla jamás se retuerce) y el ANTEBRAZO
            // absorbe el resto (nominalmente el 60 % — rodar el cilindro
            // del antebrazo no retuerce malla visible)
            const phiMano = THREE.MathUtils.clamp(phi * 0.4, -0.96, 0.96);
            aimBoneFromRest(dom.foreArm, dom.hand, _vClampedWristW,
              THREE.MathUtils.clamp(phi - phiMano, -2.2, 2.2));
          }
          // 6 · 40 % restante + swing en la MANO: delta FRESCO contra el
          // rest CRUDO re-leyendo el parent YA girado (el 60 % del
          // antebrazo ya va dentro). El delta se descompone en swing +
          // twist alrededor de codo→muñeca: el SWING (flexión natural de
          // la muñeca hacia el mango) se aplica entero — la palma cae
          // EXACTA sobre el mango — y el TWIST axial queda topado a ±55°
          // (clamp del dueño: la malla de la muñeca jamás se retuerce)
          dom.hand.parent.getWorldQuaternion(_qParentW);
          _qHandRestQ.multiplyQuaternions(_qParentW, restQuats[dom.hand.name]);
          _qHandRestInv.copy(_qHandRestQ).invert();
          _qDeltaW.copy(_qHandTargetQ).multiply(_qHandRestInv);
          if (_qDeltaW.w < 0) {
            _qDeltaW.x *= -1; _qDeltaW.y *= -1;
            _qDeltaW.z *= -1; _qDeltaW.w *= -1;
          }
          if (lenTw > 1e-5) {
            const projH = _vElbowDirW.x * _qDeltaW.x +
              _vElbowDirW.y * _qDeltaW.y + _vElbowDirW.z * _qDeltaW.z;
            // twist residual de la mano (alrededor de codo→muñeca) — ya
            // dentro del tope ±55° por el reparto del paso 5
            _qTwistHand.set(_vElbowDirW.x * projH, _vElbowDirW.y * projH,
              _vElbowDirW.z * projH, _qDeltaW.w);
            if (_qTwistHand.lengthSq() > 1e-10) {
              _qTwistHand.normalize();
              const phiH = THREE.MathUtils.clamp(2 * Math.atan2(projH, _qDeltaW.w),
                -0.96, 0.96);
              // swing = delta ∘ twist⁻¹ (se aplica entero — la palma cae
              // EXACTA sobre el mango) · twist topado ±55°
              _qSwingHand.copy(_qDeltaW).multiply(_qTwistHand.invert());
              _qTwistHand.setFromAxisAngle(_vElbowDirW, phiH);
              _qDeltaW.copy(_qSwingHand).multiply(_qTwistHand);
            }
          }
          applyWorldDeltaFromRest(dom.hand, restQuats[dom.hand.name], _qDeltaW);
        } else if (tienePala && _vHandPalmW.lengthSq() > 0.5 &&
            restQuats[dom.hand.name]) {
          // CAMINO CLÁSICO (sin socket): base objetivo construida —
          // el DORSO de la mano mira a la cara de derecha (agarre
          // shakehand clásico) · fwd → eje mango→hoja · side → palm ×
          // fwd + 20° de desviación cubital del dueño
          aimBoneFromRest(dom.foreArm, dom.hand, _vClampedWristW, 0);
          const marcoLoc = handedness === 'left' ? localMarcoL : localMarcoR;
          dom.hand.parent.getWorldQuaternion(_qParentW);
          _qRestW.multiplyQuaternions(_qParentW, restQuats[dom.hand.name]);
          _vHandFwdW.copy(marcoLoc.fwd).applyQuaternion(_qRestW);
          _vHandSideW.copy(marcoLoc.side).applyQuaternion(_qRestW);
          _vHandPalmW.copy(marcoLoc.palm).applyQuaternion(_qRestW);
          _mHandRest.makeBasis(_vHandFwdW, _vHandSideW, _vHandPalmW);
          _qHandRestQ.setFromRotationMatrix(_mHandRest);
          _qHandRestInv.copy(_qHandRestQ).invert();

          _vHandFwdW.copy(ctx.paddleHandleToBladeDirW).normalize();
          _vHandPalmW.copy(ctx.paddleForehandNormalW).negate();
          _vHandPalmW.addScaledVector(_vHandFwdW, -_vHandPalmW.dot(_vHandFwdW))
            .normalize();
          _vHandSideW.crossVectors(_vHandPalmW, _vHandFwdW).normalize();
          const cosU = Math.cos(DESVIACION_CUBITAL);
          const sinU = Math.sin(DESVIACION_CUBITAL);
          _vTmp1.copy(_vHandFwdW).multiplyScalar(cosU)
            .addScaledVector(_vHandSideW, -sinU);
          _vHandSideW.multiplyScalar(cosU)
            .addScaledVector(_vHandFwdW, sinU).normalize();
          _vHandFwdW.copy(_vTmp1).normalize();
          _mHandTarget.makeBasis(_vHandFwdW, _vHandSideW, _vHandPalmW);
          _qHandTargetQ.setFromRotationMatrix(_mHandTarget);
          applyWorldDeltaFromRest(dom.hand, restQuats[dom.hand.name],
            _qDeltaW.copy(_qHandTargetQ).multiply(_qHandRestInv));
        } else {
          // Pronación orgánica del antebrazo según fase/golpe (twist
          // VOLUNTARIO sobre la base estable de la pose rest) — camino
          // sin marco de pala (arneses antiguos)
          let forearmRoll = 0;
          if (ctx.strokeType === 'drive' || ctx.strokeType === 'smash') {
            forearmRoll = isBH ? -0.28 * domSign : 0.32 * domSign;
          } else if (ctx.strokeType === 'push') {
            forearmRoll = isBH ? 0.22 * domSign : -0.25 * domSign;
          }
          aimBoneFromRest(dom.foreArm, dom.hand, _vClampedWristW, forearmRoll);

          /* ORDEN 4 (fallback) · alinear la mano con la orientación del
           * mango aportada como quaternion directo, TOPADA a ~90°. */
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

        /* MEJORA 5 · muestra de pose para los asserts duros (objeto
         * preasignado — cero allocations): centro de la palma
         * (wrist + handFwd·0.068) contra el AGARRE, codo dominante y
         * pasillo root-local de la mano. */
        dom.hand.getWorldPosition(_vPalmCenterW);
        if (dom.handM1) {
          dom.handM1.getWorldPosition(_vHandM1W);
          _vTmp1.subVectors(_vHandM1W, _vPalmCenterW);
          if (_vTmp1.lengthSq() > 1e-10) {
            _vPalmCenterW.addScaledVector(_vTmp1.normalize(), PALMA_OFFSET_M);
          }
        }
        ultimaPose.palmDistM = ctx.targetHandWorld
          ? +_vPalmCenterW.distanceTo(ctx.targetHandWorld).toFixed(4) : 0;
        if (ctx.targetHandWorld) ultimaPose.gripW.copy(ctx.targetHandWorld);
        if (ctx.paddleBladeCenterW) {
          ultimaPose.bladeW.copy(ctx.paddleBladeCenterW);
        } else if (ctx.targetHandWorld && ctx.paddleHandleToBladeDirW) {
          // contrato c01: hoja a (PALA_BLADE_Y−PALA_GRIP_Y)·PALA_SCALE = 0.1303
          ultimaPose.bladeW.copy(ultimaPose.gripW)
            .addScaledVector(ctx.paddleHandleToBladeDirW, 0.1303);
        }
        ultimaPose.elbowDomW.copy(_vElbowW);

        /* ORDEN 5 · pala visual (socket) y contacto de la palma medido de
         * los HUESOS VIVOS: midpoint(Middle1, Ring1) con los MISMOS
         * offsets reales del socket (−0.018·eFinger +0.022·ePalm) — el
         * arnés exige dist(visualGrip, palmCenter) < 8 mm (100 % de los
         * frames) y fidelidad visual↔física de la hoja/normal. */
        if (socketDomActual && socketDomActual.grupo) {
          socketDomActual.grupo.getWorldQuaternion(_qSocketWorldQ);
          ultimaPose.socketDirW.set(0, 1, 0).applyQuaternion(_qSocketWorldQ);
          ultimaPose.socketNormalW.set(0, 0, 1).applyQuaternion(_qSocketWorldQ);
          socketDomActual.grupo.getWorldPosition(ultimaPose.socketW);
          const bR1v = bones['mixamorig:' +
            (handedness === 'left' ? 'Left' : 'Right') + 'HandRing1'];
          if (dom.handM1 && bR1v) {
            dom.handM1.getWorldPosition(_vMidKnucklesW);
            bR1v.getWorldPosition(_vPalmContactW);
            _vMidKnucklesW.add(_vPalmContactW).multiplyScalar(0.5);
            dom.hand.getWorldPosition(_vPalmContactW);
            _vSocketDirTmp.subVectors(_vMidKnucklesW, _vPalmContactW);
            if (_vSocketDirTmp.lengthSq() > 1e-10) _vSocketDirTmp.normalize();
            dom.hand.getWorldQuaternion(_qSocketWorldQ);
            _vSocketNormalTmp.copy((handedness === 'left' ?
              localMarcoL : localMarcoR).palm).applyQuaternion(_qSocketWorldQ);
            _vMidKnucklesW.addScaledVector(_vSocketDirTmp, -SOCKET_PLIEGUE_M)
              .addScaledVector(_vSocketNormalTmp, SOCKET_PIEL_M);
            ultimaPose.palmW.copy(_vMidKnucklesW);
          }
          ultimaPose.socketListo = true;
        } else {
          ultimaPose.socketListo = false;
        }
      }

      // 4 · MEJORA 4.1 · brazo libre: GUARDIA ATLÉTICA del dueño (codo
      // doblado ~85–105°, NUNCA colgando recto) + acompañamiento del
      // saque (ctx.tossLift del puente c12) + respiración viva
      const off = getArmChain(false);
      if (off.arm && off.foreArm && off.hand) {
        medirCadenasSiCambiaEscala();

        const toss = ctx.tossLift ?? 0;
        // objetivo del dueño en espacio local de root: (0.24·offSideX,
        // tableTopY+0.16+tossLift·0.28+breath·0.012, 0.34+tossLift·0.14)
        // ORDEN 4.2 · en prepare el brazo libre EQUILIBRA hacia el lado
        // contrario del golpe (se abre más y un pelo adelante); en
        // swing/follow vuelve a la guardia
        const equilibra = phase === 'prepare' ? (isBH ? -0.07 : 0.07) : 0;
        _vLocalTmp.set(
          0.24 * off.sideX + equilibra,
          tableTopY + 0.16 + toss * 0.28 + Math.sin(breathPhase) * 0.012,
          0.34 + toss * 0.14 + (phase === 'prepare' ? 0.05 : 0)
        );
        _vOffTargetW.copy(_vLocalTmp);
        root.localToWorld(_vOffTargetW);

        // banda de flexión del codo libre (ley de los cosenos): el radio
        // hombro→muñeca se acota a [d(65°), d(105°)] — el codo queda
        // SIEMPRE doblado dentro de la banda, jamás colgando recto
        off.arm.getWorldPosition(_vShoulderW);
        _vDirW.subVectors(_vOffTargetW, _vShoulderW);
        const dOff = _vDirW.length();
        if (dOff > offDmax) {
          _vOffTargetW.copy(_vShoulderW).addScaledVector(_vDirW, offDmax / dOff);
        } else if (dOff < offDmin && dOff > 1e-5) {
          _vOffTargetW.copy(_vShoulderW).addScaledVector(_vDirW, offDmin / dOff);
        }

        // polo del codo libre del dueño: abierto hacia SU costado y abajo
        // (root-local: (0.75·offSideX, −0.55, −0.35))
        _vLocalTmp.set(0.75 * off.sideX, -0.55, -0.35);
        _vOffPoleW.copy(_vLocalTmp).applyQuaternion(_qRootW).normalize();

        solveTwoBoneWorld(
          _vShoulderW,
          _vOffTargetW,
          _vOffPoleW,
          lensOff.upper,
          lensOff.fore,
          _vElbowW,
          _vClampedWristW
        );

        // MEJORA 5 · ángulo INTERIOR del codo libre (65–130° en guardia)
        // — medido del solve ANTES del aiming (los temporales del aim
        // sobreescriben _vShoulderW/_vDirW)
        _vOffElbowA.subVectors(_vShoulderW, _vElbowW);
        _vOffElbowB.subVectors(_vClampedWristW, _vElbowW);
        const cosOff = (_vOffElbowA.lengthSq() > 1e-10 &&
            _vOffElbowB.lengthSq() > 1e-10)
          ? _vOffElbowA.dot(_vOffElbowB) /
            (_vOffElbowA.length() * _vOffElbowB.length())
          : 1;
        ultimaPose.offElbowDeg = +(
          Math.acos(THREE.MathUtils.clamp(cosOff, -1, 1)) * 180 / Math.PI
        ).toFixed(1);
        ultimaPose.elbowOffW.copy(_vElbowW);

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

      /* MEJORA 5 · cierre del registro de pose del frame: pasillo
       * biomecánico de ambas manos en root-local (los asserts duros del
       * dueño lo miden también por su cuenta; aquí queda expuesto para
       * getUltimaPose()). */
      ultimaPose.fase = phase;
      const cadCierre = getArmChain(true);
      if (cadCierre.hand) {
        _vWristLocal.copy(cadCierre.hand.getWorldPosition(_vTmp1));
        root.worldToLocal(_vWristLocal);
        ultimaPose.domHandLocalZ = +_vWristLocal.z.toFixed(4);
      }
      const cadCierreOff = getArmChain(false);
      if (cadCierreOff.hand) {
        _vWristLocal.copy(cadCierreOff.hand.getWorldPosition(_vTmp1));
        root.worldToLocal(_vWristLocal);
        ultimaPose.offHandLocalZ = +_vWristLocal.z.toFixed(4);
      }
    }

    function setHandedness(hand) {
      handedness = hand === 'left' ? 'left' : 'right';
      medirSignosHombros();
      const dom = getArmChain(true);
      if (dom.hand && paddleMount.parent !== dom.hand) {
        dom.hand.add(paddleMount);
      }
      // ORDEN 1 · el socket dominante pasa a la nueva cadena y el clon
      // visual de la pala se RE-MONTA en él (mismo marco local)
      socketDomActual = (handedness === 'left') ? sockets.Left : sockets.Right;
      if (palaClonVisual) montarPalaVisual(palaClonVisual);
      refrescaNombresCadenas();
      /* MEJORA 3 + ORDEN 4 · el agarre shakehand (dominante) y la mano
       * libre relajada se RE-APLICAN al cambiar la lateralidad: los
       * huesos de dedos de cada mano reciben su pose según su nuevo rol
       * con sus ejes auto-detectados. */
      aplicarPoseDedos(true);
      aplicarPoseDedos(false);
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
        // MEJORA 2/3 · bases de mano medidas en bind (test del pulgar
        // incluido) y constantes del agarre shakehand del dueño
        agarre: {
          palmaOffsetM: PALMA_OFFSET_M,
          desviacionCubitalDeg: DESVIACION_CUBITAL_DEG,
          manoDom: handedness === 'left'
            ? { fwd: marcoManoL.fwd.toArray().map((v) => +v.toFixed(3)),
                palm: marcoManoL.palm.toArray().map((v) => +v.toFixed(3)),
                testPulgar: +marcoManoL.testPulgar.toFixed(3) }
            : { fwd: marcoManoR.fwd.toArray().map((v) => +v.toFixed(3)),
                palm: marcoManoR.palm.toArray().map((v) => +v.toFixed(3)),
                testPulgar: +marcoManoR.testPulgar.toFixed(3) },
        },
        // ORDEN 1/4 · socket shakehand dominante + ejes de flexión
        // auto-detectados de la mano dominante (auditoría del arnés)
        socket: socketDomActual ? {
          pref: socketDomActual.pref,
          posLocal: socketDomActual.grupo.position.toArray()
            .map((v) => +v.toFixed(4)),
          ejesFlexion: flexEje[socketDomActual.pref],
        } : null,
      };
    }

    function getUltimaPose() {
      return ultimaPose;
    }

    return {
      root,
      bones,
      paddleMount,
      headAccessoryMount,
      // ORDEN 1/2 · el paddleSocket dominante ACTUAL (grupo THREE hijo de
      // la mano dominante) y el montaje del clon visual de la pala
      get paddleSocket() {
        return socketDomActual ? socketDomActual.grupo : null;
      },
      montarPalaVisual,
      update,
      setSubjectHeightMeters,
      setHandedness,
      setJerseyTint,
      setVisible,
      getChains,
      getDebugState,
      getUltimaPose,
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

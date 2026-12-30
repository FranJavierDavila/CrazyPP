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
 *  3.ª REVISIÓN SHAKEHAND (fase 201 · 5 órdenes literales del dueño —
 *  signo del mango, hueco de palma, límites anatómicos y fluidez):
 *
 *  ORDEN 1 · SIGNO 180° + MANGO EN EL HUECO REAL DE LA PALMA:
 *      socketPosL al 58 % de Hand→Middle1 (pliegue central de la palma,
 *      NUNCA en los nudillos), destino lateral = Middle1·0.55 +
 *      Ring1·0.45 interpolado al 58 % desde Hand y +0.015 m·ePalm
 *      (pegado a la piel para que los dedos envuelvan por fuera).
 *      socketHandleDirL = normalize(eRadial·0.86 + eFinger·0.51). El
 *      MONTAJE VISUAL de la pala se hace por GEOMETRÍA MEDIDA (fin de la
 *      pala al revés): se miden dos puntos REALES del clon montado —
 *      bladeCenterInHand (centro de la goma) y buttEndInHand (extremo
 *      inferior del mango de madera, vértice de Y mínima) — y se exige
 *      dot(normalize(blade−butt), eRadial) > +0.55 y
 *      dot(…, eFinger) > +0.20 (hoja sale por pulgar-índice, cabo por
 *      meñique); si el eje sale invertido se voltea 180° y se re-verifica,
 *      y si índice/pulgar quedan intercambiados de goma se corrige el giro
 *      de 180° alrededor del eje del mango. Cierre fino de Middle/Ring/
 *      Pinky: falanges mediales envolviendo la madera sin atravesarla ni
 *      flotar (punta a 18–42 mm del eje), Index plano sobre la goma de
 *      revés y pulgar a la base de la goma de derecha.
 *
 *  ORDEN 2 · LÍMITES ANATÓMICOS ESTRICTOS DE MUÑECA (imposible muñeca
 *      rota) + REPARTO 70/30: el delta de orientación deseado de la mano
 *      (vs el NEUTRAL alineado con el antebrazo: FA_hoy ⊗ qRel de bind)
 *      se descompone en los 3 ejes anatómicos locales (Euler ZYX en la
 *      base eFinger/eRadial/ePalm): pronación/supinación (eFinger) 70 %
 *      al giro axial del antebrazo (clamp ±1.31 rad = ±75°) y 30 % a la
 *      mano (clamp ±0.31 rad = ±18°); flexión/extensión palmar (eRadial)
 *      clamp ±0.65 rad (±37°); desviación radial/cubital (ePalm) clamp
 *      [−0.48, +0.35] rad. INVARIANTE DURO: ángulo(antebrazo codo→muñeca,
 *      muñeca→Middle1) < 45° (dot > 0.707) en el 100 % de los frames —
 *      si el objetivo físico exige más, compensa el polo del codo y el
 *      yaw del torso (déficit damped), NUNCA la muñeca (y como cinturón,
 *      el delta aplicado se re-escala hasta cumplir el invariante).
 *
 *  ORDEN 3 · MOTOR ORGÁNICO A VELOCIDADES VARIABLES: guardia natural en
 *      idle (mezcla damp 7 de la orientación hacia guardia atlética —
 *      hoja ligeramente inclinada adelante/adentro, muñeca < 15° — sin
 *      heredar ángulos raros de espera) + micro-vida (respiración 0.28 Hz
 *      ±0.014 rad en Spine1/Spine2 y balanceo lateral de cadera 0.45 Hz
 *      ±0.012 m que se apaga al entrar en prepare/swing) + cadena
 *      cinética escalada por strokeIntensity =
 *      clamp((ctx.shotSpeedMs || 5)/13, 0.25, 1.0) (velocidad de bola que
 *      aporta el puente c12): push/bloqueo gira ~10–14° y baja −0.015 m,
 *      drive medio prepara +24°→follow −22°, ataque profundo +36° con
 *      kneeDip −0.05 m y descarga −34° con clavícula hasta 12°. Perfil
 *      humano por fases (τ): prepare 65 ms (armado atrás-abajo en
 *      derecha, atrás-centro en revés, vía POLO del codo — la muñeca
 *      sigue al mango físico), swing 16 ms (precisión de impacto),
 *      follow 85 ms (el arco continúa) y recuperación a guardia 110 ms —
 *      siempre con TECHO de fidelidad (posición ≤ 5 mm, orientación ≤ 8°
 *      sobre el objetivo exacto del socket para no perder el agarre).
 *
 *  ORDEN 4 · ASSERTS ANTI-INVERSIÓN Y ANTI-MUÑECA-ROTA (test_avt2):
 *      getUltimaPose expone munecaAngDeg (antebrazo vs eFinger vivo),
 *      idleHandAngDeg y los dots del montaje; getDebugState expone la
 *      base eFinger/eRadial/ePalm de cada mano, distHandM1 y la ficha del
 *      montaje (dotRadial/dotFinger/idxDotFH/thumbDotFH). El arnés exige:
 *      (1) dot(blade−butt, eRadial) > +0.55; (2) mango en el hueco
 *      (proyección sobre eFinger ∈ [0.42, 0.72] de dist(Hand, Middle1) y
 *      separación de piel ∈ [8, 28] mm); (3) dot(antebrazo, dedo) > 0.707
 *      en el 100 % de frames y mano < 22° en idle; (4) un golpe a
 *      intensidad 0.95 produce ≥ 1.8× el recorrido de yaw y de kneeDip de
 *      uno a 0.30.
 *
 *  4.ª REVISIÓN SHAKEHAND (fase 201 · 4 órdenes literales del dueño —
 *  los 3 PUNTOS DE CONTACTO REALES, la envolvente fenotípica y la
 *  zancada, tras verificar que v2 dejaba el mango fuera de los dedos):
 *
 *  ORDEN 1 · TÚNEL DE AGARRE MEDIDO (3 puntos de contacto, mango
 *      invisible): de la pala (clon) se MIDEN butt/neck (vértices 3D
 *      completos — el mango del GLB va inclinado 21.5°)/gripMid=
 *      lerp(butt,neck,0.50)/bladeCenter/normalRub; de la mano EN BIND
 *      con los dedos YA CERRADOS (aplicarPoseDedos corre ANTES del
 *      socket y el túnel se RE-MIDE tras el cierre fino): pLowerGrip =
 *      lerp(Pinky1, Ring2, 0.5) + 14 mm·ePalm (pliegue meñique-anular) ·
 *      pWeb = lerp(Index1, Thumb2, 0.5) + 12 mm·ePalm (horquilla
 *      pulgar-índice) · handleDirL = normalize(pWeb − pLowerGrip) — el
 *      EJE DEL MANGO es el del túnel MEDIDO (fin de la mezcla fija
 *      eRadial/eFinger). MONTAJE: el CUELLO del mango (vértice medido del
 *      clon, 78.5 mm) cae EXACTO en pWeb → la madera 100 % envuelta por
 *      Middle/Ring/Pinky y el cabo asoma sólo bajo el meñique; la ANCLA
 *      física (targetHandWorld) cae en el PUNTO MEDIO del túnel
 *      (verificado ≤ 2 mm); fhNormal = −ePalm re-ortogonalizado (el
 *      signo del roll de muñeca MÁS BARATO medido en el barrido de
 *      poses del puente — el rollo real lo dicta el marco físico en
 *      runtime); M_socketLocal/Inv SE RECALCULAN con el cuello medido.
 *      Índice/Pulgar PREGAN las gomas (barrido pristine del rig: Index
 *      1.15/0.85/0.52 → I3 a 93.7 mm del centro de hoja y el pulpejo al
 *      plano de la goma; Thumb 0.22/0.14/0.08 → T3 a 68.7 mm en el lado
 *      de la goma de derecha) · cierre fino per-finger (Middle 1.25 ·
 *      Ring 1.15 · Pinky 1.0: falanges mediales a 3-11 mm del eje).
 *      ASSERTS DEL ARNÉS: gripMid al segmento pLowerGrip→pWeb < 12 mm ·
 *      M2/R2/P2 al eje < 28 mm · I2/I3 al plano de la GOMA < 22 mm ·
 *      I3 a bladeCenter < 95 mm · dot(handleDirL, eFinger) > −0.35
 *      (jamás hacia la muñeca) y dot(handleDirL, eRadialAnatomico) >
 *      +0.45 (sale por la horquilla).
 *
 *  ORDEN 2 · ENVOLVENTE FENOTÍPICA por fase e intensidad I
 *      (strokeIntensitySm): en prepare el objetivo de mano se aparta
 *      Δx = +0.20·I·domSideX · Δy = −0.14·I · Δz = −0.20·I (el brazo
 *      ARMA de verdad; la pala visual viaja con la mano) y la CORRECCIÓN
 *      DE FIDELIDAD queda SUSPENDIDA; en el IMPACTO (swing) la
 *      envolvente es EXACTAMENTE cero, la corrección vuelve a marchar y
 *      palma/pala visual == física < 15 mm (IMPACTO_FID_M); en follow
 *      remanente 0.35. τ por CAPAS de la cadena cinética: cadera 95 ms →
 *      torso 55 ms → brazo-mano 18 ms en swing / 75 ms en follow
 *      (prepare 65 · guardia 110 se conservan). Clamp de yaw del torso
 *      ±0.85 rad (el armado + la compensación a I alta necesitan
 *      margen) · la COMPENSACIÓN de déficits se ESCALA por la magnitud
 *      del déficit (a déficit imposible se apaga en vez de saturarse y
 *      ruidar la diferenciación por fases).
 *
 *  ORDEN 3 · PERÍMETRO DE CADERA EN "U" + ZANCADA AUTOMÁTICA: la pared
 *      plana de 0.24 m pasa a un perímetro que ENVUELVE las esquinas
 *      (cede 0.20 m al costado del tablero) y CEDE con la zancada
 *      lungeT (bola CORTA y baja sobre el propio campo, damp λ8):
 *      pared 0.24 → 0.10 m · kneeDip hasta −0.14 m · inclinación del
 *      torso hasta 0.82 rad (0.40 + 0.42·lungeT, meta +0.28·lungeT) ·
 *      persecución de alcance 0.76 → 0.88·(L1+L2) (el brazo estira a
 *      ~1.05 m) · margen duro 0.22 → 0.10 m con la zancada. Sin bola
 *      corta el perímetro base y el margen del dueño quedan intactos.
 *
 *  ORDEN 4 · 3 CAPTURAS LIMAS (probe_avt2_escena): close-up v3 2×1
 *      (palmar/dorsal al 70 % de la caja con la mano+pala), tira de 8
 *      frames de UNA derecha I=0.90 (con frame de IMPACTO) y 2×2 revés +
 *      dejada-zancada; banner «JUGAR EN VR» oculto SOLO en el probe.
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

/* AVT5 · fase 323 · presets = CATÁLOGO COMPLETO de avatares 3D (los 10
 * de AVATARES_3D en c02, data fiel de los manifest del dueño). glbUrl
 * apunta al GLB REAL de cada avatar — los 10 GLB están en repo desde el
 * lote final del dueño (2026-12-20: elonmusk.glb + trump.glb + miniaturas
 * forajido/zombi). La autocuración al Máquina queda como red de seguridad
 * ante 404/red lenta. aggression = reglasIA.agresividad del manifest ·
 * outlaw/zombie RETIRADOS (los ids del catálogo manda: forajido/zombi —
 * los textos i18n del Oeste no dependen de estas claves). */
export const AVATAR_PRESETS = {
  maquina: {
    id: 'maquina',
    glbUrl: 'assets/avatares/maquina.glb',
    defaultHeightM: 1.78,
    handedness: 'right',
    jerseyTint: 0xdfe8f2,
    accentHex: 0x38bdf8,
    stanceBackOffsetM: 0.28,
    aggression: 0.5,
  },
  basico: {
    id: 'basico',
    glbUrl: 'assets/avatares/basico.glb',
    defaultHeightM: 1.78,
    handedness: 'right',
    jerseyTint: 0xffffff,
    accentHex: 0x38bdf8,
    stanceBackOffsetM: 0.28,
    aggression: 0.5,
  },
  female: {
    id: 'female',
    glbUrl: 'assets/avatares/b_female.glb',
    defaultHeightM: 1.68,
    handedness: 'right',
    jerseyTint: 0xffe4e6,
    accentHex: 0xf472b6,
    stanceBackOffsetM: 0.26,
    aggression: 0.5,
  },
  clown: {
    id: 'clown',
    glbUrl: 'assets/avatares/clown.glb',
    defaultHeightM: 1.74,
    handedness: 'right',
    jerseyTint: 0xffe4e6,
    accentHex: 0xf43f5e,
    stanceBackOffsetM: 0.26,
    aggression: 0.12,
  },
  wizard: {
    id: 'wizard',
    glbUrl: 'assets/avatares/wizard.glb',
    defaultHeightM: 1.74,
    handedness: 'right',
    jerseyTint: 0xe0e7ff,
    accentHex: 0x8b5cf6,
    stanceBackOffsetM: 0.32,
    aggression: 0.92,
  },
  forajido: {
    id: 'forajido',
    glbUrl: 'assets/avatares/forajido.glb',
    defaultHeightM: 1.75,
    handedness: 'right',
    jerseyTint: 0xfef3c7,
    accentHex: 0xf59e0b,
    stanceBackOffsetM: 0.25,
    aggression: 0.92,
  },
  zombi: {
    id: 'zombi',
    glbUrl: 'assets/avatares/zombi.glb',
    defaultHeightM: 1.78,
    handedness: 'right',
    jerseyTint: 0xdcfce7,
    accentHex: 0x10b981,
    stanceBackOffsetM: 0.30,
    aggression: 0.92,
  },
  astro: {
    id: 'astro',
    glbUrl: 'assets/avatares/astro.glb',
    defaultHeightM: 1.78,
    handedness: 'right',
    jerseyTint: 0xe0f2fe,
    accentHex: 0x0ea5e9,
    stanceBackOffsetM: 0.28,
    aggression: 0.5,
  },
  elonmusk: {
    id: 'elonmusk',
    glbUrl: 'assets/avatares/elonmusk.glb',
    defaultHeightM: 1.78,
    handedness: 'right',
    jerseyTint: 0xe2e8f0,
    accentHex: 0x334155,
    stanceBackOffsetM: 0.28,
    aggression: 0.5,
  },
  trump: {
    id: 'trump',
    glbUrl: 'assets/avatares/trump.glb',
    defaultHeightM: 1.78,
    handedness: 'right',
    jerseyTint: 0xe2e8f0,
    accentHex: 0xb91c1c,
    stanceBackOffsetM: 0.28,
    aggression: 0.28,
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
  /* AVT5 · fase 326→329 · GUARDIA UNIVERSAL DE MESA — temporales (cero
   * allocs por frame) y la FAMILIA TORSO que jamás entra en la huella a
   * ninguna altura. FASE 329: shoulder/clav salen de la familia — son del
   * sistema del BRAZO (el alcance sobre la mesa es juego legítimo; el
   * informe del dueño «golpean desde lejos» vino de clavar el cuerpo con
   * el torso entero, hombros incluidos, fuera de la huella). */
  const _vSweepW = new THREE.Vector3();
  const _mInvPie = new THREE.Matrix4();
  const _vLocPie = new THREE.Vector3();
  const _RE_TORSO_MESA = /hip|spine|chest|pelvis|torso|abdomen|neck|head/i;
  const _RE_PIE_MESA = /foot|toe/i;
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
  /* ORDEN 2 · descomposición anatómica de la muñeca (cero alloc):
   * neutral = antebrazoHoy ⊗ qRel(bind) · delta en base
   * (eFinger, eRadial, ePalm) con Euler ZYX (twist/flex/dev) */
  const _qFAW = new THREE.Quaternion();        // quaternion mundo del antebrazo
  const _qNeutralH = new THREE.Quaternion();   // mano neutra (alineada al FA)
  const _qNeutralInv = new THREE.Quaternion();
  const _qBn = new THREE.Quaternion();         // base anatómica en mundo
  const _qBnInv = new THREE.Quaternion();
  const _qDeltaLoc = new THREE.Quaternion();   // delta en coords anatómicas
  const _eulerMuneca = new THREE.Euler(0, 0, 0, 'ZYX');
  const _qHandWorldNow = new THREE.Quaternion();
  const _qDeltaFinal = new THREE.Quaternion();
  const _qRelR = new THREE.Quaternion();       // Hand/ForeArm relativos de bind
  const _qRelL = new THREE.Quaternion();
  /* fase 202 · ORDEN 3 · temporales del polo/anti-clipping (cero alloc) */
  const _vPoleSuave = new THREE.Vector3();     // polo suavizado entre poses
  const _vPoleMeta = new THREE.Vector3();      // polo meta por fase (root-local)
  const _vCodoLocal = new THREE.Vector3();     // codo en local de root (torso)
  const _vSpine1L = new THREE.Vector3();       // Spine1 en local de root
  const _vSpine2L = new THREE.Vector3();       // Spine2 en local de root
  const _vSegAb = new THREE.Vector3();         // segmento Spine1→Spine2 (horiz)
  const _vSegAp = new THREE.Vector3();         // punto→A del segmento
  const _vEjeGiro = new THREE.Vector3();       // eje hombro→muñeca (giro plano)
  const _vEjeGiro2 = new THREE.Vector3();      // segundo eje (re-chequeo anti-clipping)
  const _vLatDirW = new THREE.Vector3();       // +domSign·X del torso a mundo
  const _qGiroPolo = new THREE.Quaternion();
  const _vPolePrueba = new THREE.Vector3();
  const _vElbowPrueba = new THREE.Vector3();
  const _vWristPrueba = new THREE.Vector3();
  /* fase 202 · socket NATIVO · temporales de lectura del clon (cero alloc) */
  const _vClonGoma = new THREE.Vector3();      // centro de goma del clon (mundo)
  const _qClonW = new THREE.Quaternion();      // quaternion mundo del clon
  const _mSocketRe = new THREE.Matrix4();      // re-matríz del socket al cambiar S
  /* ORDEN 3 · objetivo suavizado por fase (τ 65/16/85/110 ms con techo de
   * fidelidad) + guardia de idle + micro-vida (respiración/balanceo) */
  const _vWristTargetSmW = new THREE.Vector3();
  const _qWristTargetSmQ = new THREE.Quaternion();
  const _vDirFidTmp = new THREE.Vector3();
  const _qGuardDelta = new THREE.Quaternion();
  const _qHandRestQ2 = new THREE.Quaternion();
  const _qHandRestInv2 = new THREE.Quaternion();
  let objetivoSmIni = false;
  /* ORDEN 4 · constantes literales del dueño para el socket (metros
   * REALES: se convierten a unidades locales del GLB al construirlo) —
   * 3.ª revisión: hueco de la palma al 58 % de Hand→Middle1 (pliegue
   * central, NUNCA nudillos), piel +0.015 m·ePalm y mango
   * eRadial·0.86 + eFinger·0.51 (sale por la horquilla pulgar-índice) */
  const SOCKET_HUECO_FRAC = 0.58;   // 58 % de Hand → Middle1
  const SOCKET_LAT_M1 = 0.55;       // destino lateral = Middle1·0.55 + Ring1·0.45
  const SOCKET_LAT_R1 = 0.45;
  const SOCKET_PIEL_M = 0.015;      // +ePalm (justo pegado a la piel de la palma)
  const SOCKET_DIR_RADIAL = 0.86;   // socketHandleDirL = eRadial·0.86 + eFinger·0.51
  const SOCKET_DIR_FINGER = 0.51;
  /* 4.ª revisión · ORDEN 1 · TÚNEL DE AGARRE REAL (3 puntos de contacto
   * MEDIDOS — fin del mango visto/fuera de los dedos): pLowerGrip =
   * lerp(Pinky1, Ring2, 0.5) + piel·ePalm (pliegue meñique-anular) ·
   * pWeb = lerp(Index1, Thumb2, 0.5) + piel·ePalm (horquilla pulgar-
   * índice) · handleDirL = normalize(pWeb − pLowerGrip): el eje del
   * mango ES el del túnel MEDIDO (sale por la horquilla hacia la hoja,
   * JAMÁS hacia la muñeca) y el CUELLO del mango (inicio de la goma)
   * cae EXACTO en pWeb — la madera queda 100 % envuelta por Middle/
   * Ring/Pinky y el cabo sólo asoma bajo el meñique. La ANCLA física
   * (targetHandWorld) cae en el PUNTO MEDIO del túnel (verificado en
   * bind: distBlade − neckLen ≈ media del túnel a 1-2 mm). */
  const TUNEL_PIEL_BAJO_M = 0.014;   // piel del pliegue meñique-anular
  const TUNEL_PIEL_WEB_M = 0.012;    // piel de la horquilla pulgar-índice
  const PADDLE_NECK_CONTRATO_M = 0.0785; // cuello mango-hoja de pala.glb (respaldo sin clon)
  /* 4.ª revisión · ORDEN 1 · dedos contra las GOMAS (afinado MEDIDO del
   * rig real: índice envuelto con el pulpejo PLANO sobre la base de la
   * goma de revés — I2 en el plano de la cara a 1.6 mm e I3 a 17.5 mm,
   * I3 a 91 mm del centro de hoja — y pulgar extendido hasta la base de
   * la goma de derecha junto al cuello, T3 a 69.7 mm en el lado +fh). */
  const DEDO_INDEX_PRENSA = [1.15, 0.85, 0.52];
  const DEDO_PULGAR_PRENSA = [0.22, 0.14, 0.08];
  /* 4.ª revisión · ORDEN 1 · SEMIGRUESO de la cara (madera + goma) para
   * medir el PLANO DE LA GOMA (la superficie donde el pulpejo preña — no
   * el plano medio de la hoja): bladeHalfT + goma ≈ 9 mm del c01 */
  const CARA_SEMIGRUESO_M = 0.009;
  /* 4.ª revisión · ORDEN 2 · ENVOLVENTE FENOTÍPICA por fase e intensidad
   * (I): el objetivo de mano se APARTA lo justo para que el brazo ARME
   * de verdad (la pala visual viaja SIEMPRE con la mano — hijo del
   * socket); en el IMPACTO (swing) la envolvente es EXACTAMENTE cero y
   * la corrección de fidelidad vuelve a marchar: palma/pala visual ==
   * física < 15 mm. En follow queda un remanente (el arco se descarga). */
  const ENV_PREP_DX = 0.20;    // Δx = +0.20·I·domSideX (abre el armado)
  const ENV_PREP_DY = -0.14;   // Δy = −0.14·I (carga baja)
  const ENV_PREP_DZ = -0.20;   // Δz = −0.20·I (retrae el armado)
  const ENV_FOLLO_K = 0.35;    // remanente de envolvente en follow
  const IMPACTO_FID_M = 0.015; // visual↔física exigida en el impacto (< 15 mm)
  /* 4.ª revisión · ORDEN 2 · τ por CAPAS de la cadena cinética: cadera
   * 95 ms (el peso se asienta) → torso 55 ms (giro rápido del tronco) →
   * brazo-mano 18 ms en swing (precisión del impacto) / 75 ms en follow
   * (desaceleración del arco). prepare 65 ms y guardia 110 ms se
   * conservan de la 3.ª revisión. */
  const TAU_CADERA = 0.095;
  const TAU_TORSO = 0.055;
  /* 4.ª revisión · ORDEN 3 · PERÍMETRO DE CADERA EN "U" + ZANCADA
   * AUTOMÁTICA: la pared plana de 0.24 m pasa a un perímetro que
   * ENVUELVE las esquinas del tablero (hasta 0.20 m más cerca de la
   * línea de fondo al costado) y CEDE con la zancada (lungeT → pared
   * 0.10 m) cuando la bola CORTA y baja sobre el propio campo obliga a
   * entrar hacia la mesa: kneeDip hasta −0.14 m · inclinación del torso
   * hasta 0.82 rad · persecución de alcance ampliada (brazo a ~1.05 m). */
  const U_WRAP_M = 0.20;        // cesión del perímetro al costado
  const U_WRAP_ANCHO = 0.55;    // ancho lateral de la envolvente en U
  const LUNGE_PARED_M = 0.10;   // pared de cadera en zancada profunda
  const LUNGE_KNEE_M = 0.09;    // kneeDip extra de la zancada (−0.14 total)
  const LUNGE_PITCH = 0.42;     // inclinación extra (pitch ≤ 0.82 rad)
  const LUNGE_PITCH_META = 0.28; // inclinación directa con lungeT
  const LUNGE_PERSEC = 0.12;    // extra de persecución (0.76 → 0.88)
  /* FASE 325 → 329 · «los avatares 3D no se meten en la mesa» (orden del
   * dueño): la fase 325 lo resolvió con un margen DURO de cadera de 0.85 m
   * (constante CUERPO_MARGEN_MESA_M, retirada) — y rompió el juego: la
   * cadera dejó de seguir a la pala (la persecución de alcance vencida por
   * el clamp en TODOS los caminos), el brazo no llega y el golpe se ve
   * «desde lejos» (probe_contacto_329 baseline: gap mano↔hoja 0.35-0.70 m;
   * espejo VR 0.86 m). La fase 329 revierte el margen duro y cumple la
   * MISMA regla por OTRO camino: los PIES del mocap (la zancada que
   * invadía bajo la losa, wizard 0.545 m) se clampan hueso a hueso en la
   * guardia universal — el cuerpo vuelve a seguir a la pala y NINGÚN pie
   * entra en la huella. */
  /* ORDEN 2 · límites anatómicos LITERALES de la muñeca (rad):
   * pronación 70 % antebrazo ±1.31 (±75°) / 30 % mano ±0.31 (±18°) ·
   * flexión palmar ±0.65 (±37°) · desviación radial/cubital [−0.48, +0.35]
   * (−28° cubital, +20° radial) · invariante antebrazo↔dedo dot > 0.707 */
  const MUNECA_TW_FORE = 1.31;      // ±75° en el giro axial del antebrazo
  const MUNECA_TW_MANO = 0.31;      // ±18° en la mano
  const MUNECA_FLEX = 0.65;         // ±37° flexión/extensión
  const MUNECA_DEV_NEG = -0.48;     // −28° cubital
  const MUNECA_DEV_POS = 0.35;      // +20° radial
  const MUNECA_INV_DOT = 0.707;     // ángulo antebrazo↔dedo < 45°
  /* fase 202 · techo ÚNICO del residual de muñeca (quaternion directo):
   * la envolvente combinada flex±37°/dev−28+20°/twist±18° permite un
   * giro unitario de ~40° sin romper la muñeca (el INVARIANTE dot > 0.707
   * con bisección queda como segundo guardián) */
  const MANO_DELTA_MAX = 0.55;   // muñeca total ≤ 45° con el bind a 13°
  /* fase 202 · ORDEN 3 · POLOS DEL CODO EN ESPACIO DEL TORSO — literales
   * del dueño (FASE 204 · BLOQUE 1.2: el codo cae POR DEBAJO del hombro
   * y ligeramente afuera — fin del «ala de pollo» / codo en jarra):
   *   Guardia          → (0.68·d, −0.72, −0.10)  lateral-abajo profundo
   *   Derecha (fh)     → (0.76·d, −0.62, −0.05)
   *   Revés (bh)       → (0.76·d, −0.52, +0.36)
   *   Estocada/Dejada  → (0.70·d, −0.52, +0.36) */
  const POLO_GUARDIA = [0.68, -0.72, -0.10];
  const POLO_DERECHA = [0.76, -0.62, -0.05];
  const POLO_REVES = [0.76, -0.52, 0.36];
  const POLO_ESTOCADA = [0.70, -0.52, 0.36];
  const CODO_SEP_MIN = 0.21;      // umbral de invasión del torso (FASE 204)
  const CODO_SEP_MAX = 0.32;      // techo lateral: ni disparado a 0.37 m
  const CODO_ASSERT_MIN = 0.20;   // suelo del assert duro del dueño
  const CODO_GIRO_MAX = 1.6;      // tope del giro anti-clipping (rad)
  /* fase 202 · socket NATIVO (PaddleSocket del GLB del dueño) */
  const SOCK_NATIVO_NOMBRE = 'PaddleSocket';
  /* fase 203 · BLOQUE A · el giro de cara Y-180 de fase 202 se ELIMINA
   * (era el parche de los 128°: obligaba a la mano a copiar el eje +Y
   * vertical «pala piruleta» heredado de la pala flotante). El marco
   * runtime es ahora qPaddleNaturalW: +Z = normal forehand física
   * EXACTA (física byte a byte) y +Y = la LÍNEA NATURAL DEL ANTEBRAZO
   * proyectada en el plano de la goma — el roll vive EN el plano. */
  /* fase 204 · BLOQUE 1.1 · ELEVACIÓN CAPADA de la hoja hacia la
   * diagonal erguida del dueño (rad): la base horneada aprobada rota
   * hacia vRef SIN superar el presupuesto anatómico de la muñeca —
   * «la muñeca SOSTIENE el marco» (déficit ~0). El torso y el polo
   * compensan el resto (damped). */
  const LIFT_HOJA_MAX = 0.55;
  /* fase 203 · temporales del MARCO NATURAL (cero alloc en update):
   * ancla del brazo (hombro/codo previo), proyección sobre ⊥ normal,
   * fallback lateral-arriba del dueño y ejes ortonormales finales. */
  const _vNatZ = new THREE.Vector3();          // +Z = nForehandW (NUNCA invertida)
  const _vNatArm = new THREE.Vector3();        // dirección natural del brazo a la pala
  const _vNatAnchor = new THREE.Vector3();     // hombro (o codo previo, 1 micro-iter)
  const _vNatProj = new THREE.Vector3();       // vArm proyectado sobre ⊥ zAxis
  const _vNatProjN = new THREE.Vector3();      // yAxis paso-1 a mundo (agarre aprox)
  const _vNatFb = new THREE.Vector3();         // fallback lateral-arriba (−domSign·0.65, 0.76, 0)
  const _vNatX = new THREE.Vector3();          // +X = cross(+Y, +Z) — mano derecha
  const _qSwingNat = new THREE.Quaternion();   // arco mínimo bind→hoy del antebrazo
  const _qNatS0 = new THREE.Quaternion();      // marco NEUTRO del ensamblaje (muñeca en reposo)
  const _qNatS0Inv = new THREE.Quaternion();
  const _qNatFace = new THREE.Quaternion();    // arco mínimo cara-neutra → cara física
  const _qNatFull = new THREE.Quaternion();    // marco cara-exacta (S0 ⊗ qFace)
  const _qNatDelta = new THREE.Quaternion();   // exigencia S0 → marco final (capada)
  const _qNatDeltaShared = new THREE.Quaternion(); // capada compartida al bloque muñeca
  const _qNatId = new THREE.Quaternion();      // identidad (referencia slerp, cero alloc)
  const _qPaddleNaturalW = new THREE.Quaternion();
  const _mPaddleNaturalM = new THREE.Matrix4();
  const _vNatGripW = new THREE.Vector3();      // agarre: pBladeW − yAxis·bladeCenterOffsetM
  const _vNatShoulderW = new THREE.Vector3();  // hombro dominante en mundo
  let _natBladeOffM = 0;                       // bladeCenterOffsetM REAL medido (cache bind)
  /* fase 204 · BLOQUE 1.1 · temporales del MARCO NATURAL v2 (cero alloc):
   * vRef del torso (¡JAMÁS el codo previo — fin del bucle de
   * realimentación del «codo en jarra»!), proyección ⊥ normal, eje
   * arriba-del-torso para la guarda anti-pala-colgando y mezclas. */
  const _vNatRef = new THREE.Vector3();        // vRef mundo (torso → hombro→pala)
  const _vNatUp = new THREE.Vector3();         // +Y del torso proyectado ⊥ zAxis
  const _vNatMix = new THREE.Vector3();        // mezcla de la guarda anti-colgante
  /* fase 204 · BLOQUE 2 · temporales de la MANO IZQUIERDA viva (cero
   * alloc en update): delta de palma arriba, ancla LeftBallSocket y
   * corrección de continuidad del saque. */
  const _vPalmIzqW = new THREE.Vector3();      // palma izquierda viva (mundo)
  const _vPalmIzqDesW = new THREE.Vector3();   // palma deseada (arriba)
  const _qPalmIzqDelta = new THREE.Quaternion();
  const _vAnclaIzqW = new THREE.Vector3();     // LeftBallSocket en mundo
  const _vServSpotW = new THREE.Vector3();     // spot de saque (c12)
  const _qIzqTmp = new THREE.Quaternion();
  const _qHandIzqW = new THREE.Quaternion();   // quaternion mundo de la mano izq
  /* FASE 204 · radio de la bola de saque (DIMS.ballRadius = 40 mm de
   * diámetro — el ancla repose a radio + piel sobre la palma) */
  const BOLA_RADIO_M = 0.020;
  const ANCLA_PIEL_M = 0.004;
  /* ORDEN 3 · τ por fase (s): prepare 65 ms · swing 16 ms · follow 85 ms ·
   * recuperación/guardia 110 ms — convertidos a λ = 1/τ */
  const TAU_PREPARE = 0.065;
  const TAU_SWING = 0.018;      // 4.ª revisión: 16 → 18 ms (capa brazo-mano)
  const TAU_FOLLOW = 0.075;     // 4.ª revisión: 85 → 75 ms (capa brazo-mano)
  const TAU_GUARDIA = 0.110;
  /* techos de fidelidad sobre el objetivo EXACTO del socket (la suavizado
   * jamás pierde el agarre físico): posición ≤ 5 mm · orientación ≤ 8° */
  const FID_POS_MAX = 0.005;
  const FID_ANG_MAX = 8 * Math.PI / 180;
  /* FASE 205 · temporales preasignados para _mcImpactReach y escalabilidad (cero allocs) */
  const _vMcReachS = new THREE.Vector3();
  const _vMcReachE = new THREE.Vector3();
  const _vMcReachW = new THREE.Vector3();
  const _vMcReachB = new THREE.Vector3();
  const _vMcReachDelta = new THREE.Vector3();
  const _vMcReachWd = new THREE.Vector3();
  const _vMcReachEik = new THREE.Vector3();
  const _vMcReachWik = new THREE.Vector3();
  const _qMcArmClip = new THREE.Quaternion();
  const _qMcForeClip = new THREE.Quaternion();
  const _qMcIkTmp = new THREE.Quaternion();
  const _vMcSpineTmp = new THREE.Vector3();
  const _qMcSpineClip = new THREE.Quaternion();
  const _vMcFwdTmp = new THREE.Vector3();
  const _vMcAxisTmp = new THREE.Vector3();
  const _mcLastTargetW = new THREE.Vector3();
  const _vMcSelLocal = new THREE.Vector3();
  const _qMcSelInv = new THREE.Quaternion();
  const _vMcExpImpW = new THREE.Vector3();
  const _vMcWarpErr = new THREE.Vector3();
  const _vMcClipBladeW = new THREE.Vector3();
  const _vMcTargetRawW = new THREE.Vector3();
  const _vMcTargetSmW = new THREE.Vector3();
  const _vMcPoleSm = new THREE.Vector3();
  const _vMcPoleAnat = new THREE.Vector3();
  const _vMcPostOffW = new THREE.Vector3();
  const _qMcPrevArm = new THREE.Quaternion();
  const _qMcPrevFore = new THREE.Quaternion();
  const _qMcPrevHand = new THREE.Quaternion();
  const _qMcDiff = new THREE.Quaternion();
  const _vMcOffHandPos = new THREE.Vector3();
  const _vMcGazeHeadW = new THREE.Vector3();
  /* RISA3 · temporales preasignados para límite anatómico de muñeca y
   * guardia anti-interpenetración pala↔cuerpo / pala↔mesa (CERO allocs) */
  const _qMcHandPre = new THREE.Quaternion();
  const _vGSpA = new THREE.Vector3();
  const _vGSpB = new THREE.Vector3();
  const _vGSeg = new THREE.Vector3();
  const _vGClose = new THREE.Vector3();
  const _vGPt = new THREE.Vector3();
  const _vGPush = new THREE.Vector3();
  const _vGPushTmp = new THREE.Vector3();
  const _vGHandW = new THREE.Vector3();
  const _vGElbowW = new THREE.Vector3();
  const _vGShW = new THREE.Vector3();
  const _vGFwdW = new THREE.Vector3();
  const _vGLatW = new THREE.Vector3();
  const _vGPole = new THREE.Vector3();
  const _vGEik = new THREE.Vector3();
  const _vGWik = new THREE.Vector3();
  const _vGBladeDir = new THREE.Vector3();
  const _vGForeDir = new THREE.Vector3();
  const _qGHandUp = new THREE.Quaternion();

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
   * Aplica degradado alpha suave en la base inferior del medio cuerpo.
   * fase 202 · el fundido original vivía en la y LOCAL del BIND del GLB.
   * F333 · AVFADE-v3 · fundido en ALTURA MUNDIAL (informe del dueño
   * 22-12: «la parte inferior del modelo no se corta de forma brusca,
   * tiene que haber un degradado de transparencia desde malla a vacío»).
   * Los GLB Tripo nuevos (maquina/clown/wizard) traen un bind que NO
   * coincide con la malla animada: el smoothstep local delineaba el
   * avatar entero o caía fuera del borde real y el corte a cintura se
   * veía BRUSCO (probe_f333_fade_diag: fade aplicado PERO corte duro).
   * El v3 lee la y MUNDIAL del vértice DESPUÉS del skinning — la
   * inyección tras `skinning_vertex` coge `transformed` ya deformado
   * (huesos+morphs; para meshes no-skinned transformed es position y el
   * modelMatrix manda igual) — y funde entre ppFadeY0 (alpha 0) y
   * ppFadeY1 (alpha 1). El monolito calibra ambos uniforms por skin en
   * _avatarTick con el borde real medido en vivo (ajustaFadeMundial);
   * sin calibración los defaults defensivos funden bajo el suelo.
   */
  function applyLowerBodyFadeShader(material, fadeY0, fadeY1) {
    if (!material || material.userData.__ppFadeApplied) return;
    material.transparent = true;
    material.depthWrite = true;
    material.userData.__ppFadeApplied = true;
    const y0 = Number.isFinite(fadeY0) ? fadeY0 : -0.30;
    const y1 = Number.isFinite(fadeY1) ? fadeY1 : 0.02;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.ppFadeY0 = { value: y0 };
      shader.uniforms.ppFadeY1 = { value: y1 };
      material.userData.__ppFadeShader = shader;
      const pend = material.userData.__ppFadePendiente;
      if (pend) {
        shader.uniforms.ppFadeY0.value = pend[0];
        shader.uniforms.ppFadeY1.value = pend[1];
      }
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying float vPpWorldY;`
        )
        .replace(
          '#include <skinning_vertex>',
          `#include <skinning_vertex>
           vec4 ppWp = modelMatrix * vec4(transformed, 1.0);
           vPpWorldY = ppWp.y;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying float vPpWorldY;
           uniform float ppFadeY0;
           uniform float ppFadeY1;`
        )
        .replace(
          '#include <dithering_fragment>',
          `float ppFade = smoothstep(ppFadeY0, ppFadeY1, vPpWorldY);
           gl_FragColor.a *= ppFade;
           #include <dithering_fragment>`
        );
    };
    material.customProgramCacheKey = () => 'pp_avatar_lower_fade_v3';
  }

  /**
   * F333 · AVFADE · calibración en caliente del fundido mundial: recorre
   * los materiales con el fade aplicado bajo `raiz` y fija ppFadeY0
   * (alpha 0, bajo el borde) y ppFadeY1 (alpha 1, sobre el borde). Si el
   * material aún no compiló (shader sin crear), el valor queda pendiente
   * y onBeforeCompile lo aplica al compilar. El monolito lo llama una vez
   * por skin con el borde inferior REAL medido en _avatarTick.
   */
  function ajustaFadeMundial(raiz, y0, y1) {
    const v0 = Number(y0), v1 = Number(y1);
    if (!Number.isFinite(v0) || !Number.isFinite(v1) || !raiz) return false;
    let n = 0;
    raiz.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || !(m.userData && m.userData.__ppFadeApplied)) continue;
        if (m.userData.__ppFadeShader && m.userData.__ppFadeShader.uniforms) {
          m.userData.__ppFadeShader.uniforms.ppFadeY0.value = v0;
          m.userData.__ppFadeShader.uniforms.ppFadeY1.value = v1;
        } else {
          m.userData.__ppFadePendiente = [v0, v1];
        }
        n++;
      }
    });
    return n > 0;
  }

  /* ===================================================================
   * RETARGETING ESCALABLE DESDE RIG FUENTE basico.glb (Mixamo 65 huesos):
   * permite cargar cualquier nueva malla con rig mixamorig:* (como
   * b_female.glb) compensando diferencias de pose de reposo en carga
   * (cero coste por frame) y sintetizando PaddleSocket + agarre de mano.
   * =================================================================== */
  const MC_SRC_HIP_Y = 0.32992;
  const MC_SRC_PADDLE_SOCKET = {
    pos: [0.000155, 0.000186, -0.000883],
    q: [-0.60271, -0.28227, -0.32888, 0.67],
    s: [0.01, 0.01, 0.01],
  };
  const MC_SRC_GRIP_FINGERS = {
    RightHandIndex1: [0.09261, -0.01859, 0.01622, 0.9954],
    RightHandIndex2: [0.07596, 0.01906, 0.01325, 0.99684],
    RightHandIndex3: [-0.04362, 0, 0, 0.99905],
    RightHandMiddle1: [0.49413, 0.16169, -0.12452, 0.8451],
    RightHandMiddle2: [0.78373, 0.02131, -0.00185, 0.62074],
    RightHandMiddle3: [0.34202, 0, 0, 0.93969],
    RightHandPinky1: [0.74031, 0.20181, -0.21117, 0.6055],
    RightHandPinky2: [0.50393, -0.04152, -0.00906, 0.8627],
    RightHandPinky3: [0.21196, 0.05399, 0.00922, 0.97574],
    RightHandRing1: [0.69837, 0.17698, -0.20105, 0.66373],
    RightHandRing2: [0.5119, -0.01021, -0.00148, 0.85898],
    RightHandRing3: [0.46147, 0.01452, -0.00128, 0.88703],
    RightHandThumb1: [0.18949, -0.16158, -0.22369, 0.94231],
    RightHandThumb2: [-0.04847, 0.17115, 0.46989, 0.86461],
    RightHandThumb3: [0, 0.04362, 0, 0.99905],
  };
  const MC_SRC_REST_W = {
    Hips: [0.5, -0.5, 0.5, 0.5],
    LeftUpLeg: [0.46957, 0.60112, 0.46956, -0.4446],
    LeftLeg: [-0.49362, -0.42038, -0.49362, 0.57962],
    LeftFoot: [0, 0.99403, 0, -0.10911],
    LeftToeBase: [0, 0.99403, 0, -0.10911],
    LeftToe_End: [0, 0.99403, 0, -0.10911],
    RightUpLeg: [0.51557, 0.56052, 0.51557, -0.39267],
    RightLeg: [-0.4932, -0.4178, -0.4932, 0.5822],
    RightFoot: [0, 0.99403, 0, 0.10911],
    RightToeBase: [0, 0.99403, 0, 0.10911],
    RightToe_End: [0, 0.99403, 0, 0.10911],
    Spine: [0.5, -0.5, 0.5, 0.5],
    Spine1: [0.49963, -0.48078, 0.49963, 0.51922],
    Spine2: [0.49889, -0.4667, 0.49889, 0.5333],
    LeftShoulder: [-0.13607, -0.72347, -0.13606, 0.663],
    LeftArm: [-0.36741, -0.53133, -0.36741, 0.66911],
    LeftForeArm: [-0.3808, -0.66581, -0.3808, 0.51641],
    LeftHand: [0.45113, 0.60562, 0.45113, -0.47559],
    LeftHandIndex1: [0.52434, 0.51027, 0.53609, -0.42106],
    LeftHandIndex2: [0.61149, 0.36568, 0.63436, -0.29991],
    LeftHandIndex3: [0.6454, 0.27975, 0.67666, -0.21753],
    LeftHandIndex4: [0.66828, 0.18904, 0.70739, -0.13143],
    LeftHandMiddle1: [0.5381, 0.47096, 0.54198, -0.44147],
    LeftHandMiddle2: [0.62439, 0.32376, 0.63196, -0.32549],
    LeftHandMiddle3: [0.66153, 0.2385, 0.66881, -0.2412],
    LeftHandMiddle4: [0.68736, 0.14916, 0.69422, -0.15279],
    LeftHandPinky1: [-0.53425, -0.39318, -0.52172, 0.53647],
    LeftHandPinky2: [0.64415, 0.26468, 0.61994, -0.36152],
    LeftHandPinky3: [0.6732, 0.20964, 0.64065, -0.304],
    LeftHandPinky4: [0.69714, 0.15301, 0.65648, -0.24417],
    LeftHandRing1: [0.53581, 0.43098, 0.53011, -0.49613],
    LeftHandRing2: [0.62989, 0.28949, 0.61879, -0.3695],
    LeftHandRing3: [0.6597, 0.23446, 0.64167, -0.31319],
    LeftHandRing4: [0.68448, 0.17764, 0.65966, -0.2545],
    LeftHandThumb1: [0.42894, 0.77461, 0.42894, -0.17886],
    LeftHandThumb2: [0.49805, 0.63284, 0.49805, -0.32156],
    LeftHandThumb3: [0.49805, 0.63284, 0.49805, -0.32156],
    LeftHandThumb4: [0.49805, 0.63284, 0.49805, -0.32156],
    Neck: [-0.44721, 0.72361, -0.44721, -0.27639],
    Head: [-0.44721, 0.72361, -0.44721, -0.27639],
    HeadTop_End: [-0.44721, 0.72361, -0.44721, -0.27639],
    RightShoulder: [0.67423, 0.30136, 0.67423, -0.0017],
    RightArm: [0.59292, 0.25772, 0.59292, -0.48006],
    RightForeArm: [0.58611, 0.48921, 0.58611, -0.27135],
    RightHand: [0.54107, 0.51955, 0.54107, -0.38019],
    RightHandIndex1: [0.52186, 0.56556, 0.47424, -0.42767],
    RightHandIndex2: [0.48618, 0.58474, 0.43406, -0.48302],
    RightHandIndex3: [0.50678, 0.56525, 0.45915, -0.46135],
    RightHandIndex4: [0.50678, 0.56525, 0.45915, -0.46135],
    RightHandMiddle1: [-0.11721, -0.71233, -0.33536, 0.60529],
    RightHandMiddle2: [-0.41008, 0.69232, -0.34649, -0.48215],
    RightHandMiddle3: [0.55026, -0.53206, 0.56238, 0.31281],
    RightHandMiddle4: [0.56338, -0.50703, 0.58506, 0.28851],
    RightHandPinky1: [0.17275, -0.75268, -0.13247, 0.62136],
    RightHandPinky2: [-0.46347, 0.74032, -0.25222, -0.41654],
    RightHandPinky3: [-0.52008, 0.65068, -0.43188, -0.34584],
    RightHandPinky4: [-0.43321, 0.70251, -0.36986, -0.42663],
    RightHandRing1: [0.10661, -0.76421, -0.16848, 0.61338],
    RightHandRing2: [-0.40497, 0.74879, -0.24448, -0.46426],
    RightHandRing3: [0.57087, -0.54413, 0.56769, 0.23611],
    RightHandRing4: [0.58666, -0.46432, 0.6426, 0.16524],
    RightHandThumb1: [0.40903, 0.77457, 0.40903, -0.25581],
    RightHandThumb2: [-0.66001, -0.4139, -0.341, 0.52612],
    RightHandThumb3: [-0.64451, -0.39055, -0.36946, 0.54367],
    RightHandThumb4: [-0.64451, -0.39055, -0.36946, 0.54367],
  };

  /**
   * Ola 1: redimensiona 1 sola vez al cargar cualquier textura de avatar > 1024 px
   * a 1024×1024 (preservando aspecto) mediante OffscreenCanvas/canvas.
   */
  const _AV_TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'];
  function downscaleAvatarTexture(tex, maxSize = 1024) {
    if (!tex || !tex.image) return;
    if (tex.userData && typeof tex.userData.__ppResized === 'number' && tex.userData.__ppResized <= maxSize) return;
    const img = tex.image;
    const w = img.width || img.naturalWidth || 0;
    const h = img.height || img.naturalHeight || 0;
    if (w <= maxSize && h <= maxSize) {
      if (!tex.userData) tex.userData = {};
      tex.userData.__ppResized = maxSize;
      return;
    }
    const scale = maxSize / Math.max(w, h);
    const nw = Math.max(1, Math.round(w * scale));
    const nh = Math.max(1, Math.round(h * scale));
    let canvas = null;
    try {
      if (typeof OffscreenCanvas !== 'undefined') {
        canvas = new OffscreenCanvas(nw, nh);
      } else if (typeof document !== 'undefined' && document.createElement) {
        canvas = document.createElement('canvas');
        canvas.width = nw;
        canvas.height = nh;
      }
      if (!canvas) return;
      const ctx2d = canvas.getContext('2d');
      if (!ctx2d) return;
      ctx2d.imageSmoothingEnabled = true;
      ctx2d.imageSmoothingQuality = 'high';
      ctx2d.drawImage(img, 0, 0, nw, nh);
      if (typeof img.close === 'function') {
        try { img.close(); } catch (_) { /* ImageBitmap cerrado */ }
      }
      tex.image = canvas;
      tex.needsUpdate = true;
      if (!tex.userData) tex.userData = {};
      tex.userData.__ppResized = maxSize;
    } catch (_) { /* entorno headless sin canvas 2D: conserva textura original */ }
  }

  /**
   * Envuelve una escena GLTF ya cargada (con rig Mixamo) en un controlador biomecánico completo.
   */
  function bindGlbAvatar(gltfScene, options = {}) {
    const preset = { ...AVATAR_PRESETS.basico, ...options };
    const albedoMaxSize = (Number.isFinite(preset.albedoTexMaxSize) && preset.albedoTexMaxSize > 0) ? preset.albedoTexMaxSize : 1024;
    const secondaryMaxSize = (Number.isFinite(preset.secondaryTexMaxSize) && preset.secondaryTexMaxSize > 0) ? preset.secondaryTexMaxSize : 1024;
    let _lowCpuMode = Boolean(preset.lowCpu);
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

    /* fase 202 · bounds CRUDOS de la malla skinned (getVertexPosition SIN
     * localToWorld — unidades locales del exportador) para los umbrales
     * del fundido alfa: el GLB nuevo trae el armature a ×100 y los
     * umbrales fijos 0.01..0.14 delineaban el avatar ENTERO */
    gltfScene.traverse((obj) => {
      const raw = (obj.userData && typeof obj.userData.name === 'string' && obj.userData.name) || obj.name || '';
      if (!raw) return;
      if (raw.startsWith('mixamorig:')) {
        obj.name = raw;
      } else if (obj.isBone) {
        const stripped = raw.replace(/^mixamorig\d*[:_]?/i, '');
        if (MC_SRC_REST_W[stripped]) obj.name = 'mixamorig:' + stripped;
      }
    });
    let crudoMinY = 0, crudoMaxY = 1;
    gltfScene.traverse((obj) => {
      if (obj.isSkinnedMesh && !skinnedMesh) skinnedMesh = obj;
    });
    if (skinnedMesh && skinnedMesh.geometry &&
        skinnedMesh.geometry.attributes.position) {
      const posA = skinnedMesh.geometry.attributes.position;
      const nR = posA.count;
      const pasoR = nR > 20000 ? Math.ceil(nR / 20000) : 1;
      const vR = new THREE.Vector3();
      let mnR = Infinity, mxR = -Infinity;
      for (let i = 0; i < nR; i += pasoR) {
        if (typeof skinnedMesh.getVertexPosition === 'function') {
          skinnedMesh.getVertexPosition(i, vR);
        } else {
          vR.fromBufferAttribute(posA, i);
        }
        if (vR.y < mnR) mnR = vR.y;
        if (vR.y > mxR) mxR = vR.y;
      }
      if (mxR > mnR) { crudoMinY = mnR; crudoMaxY = mxR; }
    }
    const spanCrudo = Math.max(1e-9, crudoMaxY - crudoMinY);
    const fadeLo = crudoMinY + 0.01 * spanCrudo;
    const fadeHi = crudoMinY + 0.14 * spanCrudo;

    gltfScene.traverse((obj) => {
      if (obj.isBone || obj.name.startsWith('mixamorig:')) {
        bones[obj.name] = obj;
      }
      if (obj.isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.frustumCulled = false; // Evita culling erróneo cuando el hueso se estira
        if (obj.isSkinnedMesh) skinnedMesh = obj;
        if (obj.material) {
          const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (let mi = 0; mi < matList.length; mi++) {
            const m = matList[mi];
            if (!m) continue;
            for (let si = 0; si < _AV_TEX_SLOTS.length; si++) {
              const slot = _AV_TEX_SLOTS[si];
              const tx = m[slot];
              if (tx) downscaleAvatarTexture(tx, slot === 'map' ? albedoMaxSize : secondaryMaxSize);
            }
            applyLowerBodyFadeShader(m, fadeLo, fadeHi);
            if (preset.jerseyTint !== undefined && m.color) {
              m.color.setHex(preset.jerseyTint);
            }
            materials.push(m);
          }
        }
      }
    });

    // Captura pose de reposo original (bind) para retargeting + síntesis de PaddleSocket en skins nuevas
    const _mcTgtRestW = {};
    const _mcTgtParentW = {};
    const _mcTgtRestW_Left = {};
    const _mcTgtParentW_Left = {};
    const _mcParentMap = {};
    const _origFingerQ = {};
    const _leftModeFingerQ = {};
    let _mcTgtHipsParentW = new THREE.Quaternion();
    let _mcTgtHipY = MC_SRC_HIP_Y;
    let _mcNeedsRetarget = Boolean(preset.retargetFrom === 'basico');
    const _mirrorWorldQ = (qIn, qOut) => qOut.set(qIn.x, -qIn.y, -qIn.z, qIn.w).normalize();
    const _Q_Z180_MIR = new THREE.Quaternion(0, 0, 1, 0);
    function _aplicarDedosLateralidad(useLeft) {
      const srcMap = useLeft ? _leftModeFingerQ : _origFingerQ;
      for (const k in srcMap) {
        const b = bones[k];
        if (b && b.quaternion) b.quaternion.copy(srcMap[k]);
        if (typeof restQuats !== 'undefined' && restQuats[k]) {
          restQuats[k].copy(srcMap[k]);
        }
      }
      root.updateMatrixWorld(true);
    }
    {
      root.updateMatrixWorld(true);
      const qSrcCheck = new THREE.Quaternion();
      for (const k in bones) {
        if (!k.startsWith('mixamorig:')) continue;
        const b = bones[k];
        const sn = k.slice(10);
        _mcTgtRestW[sn] = b.getWorldQuaternion(new THREE.Quaternion());
        _mcTgtParentW[sn] = b.parent
          ? b.parent.getWorldQuaternion(new THREE.Quaternion())
          : new THREE.Quaternion();
        _mcParentMap[sn] = (b.parent && b.parent.name && b.parent.name.startsWith('mixamorig:'))
          ? b.parent.name.slice(10) : null;
      }
      if (bones['mixamorig:Hips']) {
        _mcTgtHipY = bones['mixamorig:Hips'].getWorldPosition(new THREE.Vector3()).y;
        if (bones['mixamorig:Hips'].parent) {
          bones['mixamorig:Hips'].parent.getWorldQuaternion(_mcTgtHipsParentW);
        }
      }
      if (!_mcNeedsRetarget) {
        for (const ck of ['Hips', 'Spine', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftShoulder', 'LeftArm']) {
          const sr = MC_SRC_REST_W[ck];
          if (sr && _mcTgtRestW[ck]) {
            qSrcCheck.set(sr[0], sr[1], sr[2], sr[3]);
            if (_mcTgtRestW[ck].angleTo(qSrcCheck) > 0.05) {
              _mcNeedsRetarget = true;
              break;
            }
          }
        }
      }
      const bRHand = bones['mixamorig:RightHand'];
      let hasNativeSock = false;
      if (bRHand) {
        for (const h of bRHand.children) {
          if (h.name === SOCK_NATIVO_NOMBRE) { hasNativeSock = true; break; }
        }
      }
      if (!hasNativeSock && bRHand && (preset.retargetFrom === 'basico' || preset.synthPaddleSocket || _mcNeedsRetarget) && _mcTgtRestW.RightHand) {
        const srH = MC_SRC_REST_W.RightHand;
        const qSrcHandW = new THREE.Quaternion(srH[0], srH[1], srH[2], srH[3]);
        const qHandDiff = _mcTgtRestW.RightHand.clone().invert().multiply(qSrcHandW);
        const qSrcSock = new THREE.Quaternion(
          MC_SRC_PADDLE_SOCKET.q[0], MC_SRC_PADDLE_SOCKET.q[1],
          MC_SRC_PADDLE_SOCKET.q[2], MC_SRC_PADDLE_SOCKET.q[3]
        );
        const synthSock = new THREE.Object3D();
        synthSock.name = SOCK_NATIVO_NOMBRE;
        synthSock.quaternion.copy(qHandDiff).multiply(qSrcSock).normalize();
        synthSock.position.set(
          MC_SRC_PADDLE_SOCKET.pos[0], MC_SRC_PADDLE_SOCKET.pos[1], MC_SRC_PADDLE_SOCKET.pos[2]
        ).applyQuaternion(qHandDiff);
        synthSock.scale.set(
          MC_SRC_PADDLE_SOCKET.s[0], MC_SRC_PADDLE_SOCKET.s[1], MC_SRC_PADDLE_SOCKET.s[2]
        );
        bRHand.add(synthSock);
        for (const fn in MC_SRC_GRIP_FINGERS) {
          const bf = bones['mixamorig:' + fn];
          if (bf) {
            const qg = MC_SRC_GRIP_FINGERS[fn];
            bf.quaternion.set(qg[0], qg[1], qg[2], qg[3]).normalize();
          }
        }
        root.updateMatrixWorld(true);
        for (const k in bones) {
          if (!k.startsWith('mixamorig:RightHand')) continue;
          const b = bones[k];
          const sn = k.slice(10);
          _mcTgtRestW[sn] = b.getWorldQuaternion(new THREE.Quaternion());
          _mcTgtParentW[sn] = b.parent ? b.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
        }
      }

      // Opción A (zurdo real): guardar pose diestra de dedos + sintetizar PaddleSocket espejado
      // en LeftHand + precalcular tabla de dedos y poses de reposo espejadas para modo zurdo.
      for (const k in bones) {
        if (/^mixamorig:(Right|Left)Hand(Thumb|Index|Middle|Ring|Pinky)\d$/i.test(k)) {
          _origFingerQ[k] = bones[k].quaternion.clone();
        }
      }
      const bLHand = bones['mixamorig:LeftHand'];
      let rSockNode = null;
      if (bRHand) {
        for (const h of bRHand.children) {
          if (h.name === SOCK_NATIVO_NOMBRE) { rSockNode = h; break; }
        }
      }
      if (rSockNode && bLHand) {
        root.updateMatrixWorld(true);
        const qRHW = bRHand.getWorldQuaternion(new THREE.Quaternion());
        const pRHW = bRHand.getWorldPosition(new THREE.Vector3());
        const qRSW = rSockNode.getWorldQuaternion(new THREE.Quaternion());
        const pRSW = rSockNode.getWorldPosition(new THREE.Vector3());
        const qLHW = bLHand.getWorldQuaternion(new THREE.Quaternion());
        const pLHW = bLHand.getWorldPosition(new THREE.Vector3());
        const qRHandMir = _mirrorWorldQ(qRHW, new THREE.Quaternion()).multiply(_Q_Z180_MIR);
        const qHandAlign = qLHW.clone().multiply(qRHandMir.invert());
        const hasLeftSock = bLHand.children.some((c) => c.name === SOCK_NATIVO_NOMBRE);
        if (!hasLeftSock) {
          const vOffMirW = new THREE.Vector3(-(pRSW.x - pRHW.x), pRSW.y - pRHW.y, pRSW.z - pRHW.z)
            .applyQuaternion(qHandAlign);
          const pLSW = pLHW.clone().add(vOffMirW);
          const qLSW = qHandAlign.clone().multiply(_mirrorWorldQ(qRSW, new THREE.Quaternion()));
          const leftSynthSock = new THREE.Object3D();
          leftSynthSock.name = SOCK_NATIVO_NOMBRE;
          leftSynthSock.position.copy(bLHand.worldToLocal(pLSW));
          leftSynthSock.quaternion.copy(qLHW).invert().multiply(qLSW).normalize();
          leftSynthSock.scale.copy(rSockNode.scale);
          bLHand.add(leftSynthSock);
        }

        const origFingerW = {};
        for (const k in _origFingerQ) {
          origFingerW[k.slice(10)] = bones[k].getWorldQuaternion(new THREE.Quaternion());
        }
        const qLHandMir = _mirrorWorldQ(qLHW, new THREE.Quaternion()).multiply(_Q_Z180_MIR);
        const qRightAlign = qRHW.clone().multiply(qLHandMir.invert());
        const qParTmp = new THREE.Quaternion();
        const qDesTmp = new THREE.Quaternion();
        for (const dig of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
          for (let fk = 1; fk <= 4; fk++) {
            const lk = 'mixamorig:LeftHand' + dig + fk;
            const rs = 'RightHand' + dig + fk;
            const bl = bones[lk];
            if (bl && bl.parent && origFingerW[rs]) {
              bl.parent.updateMatrixWorld(true);
              bl.parent.getWorldQuaternion(qParTmp);
              _mirrorWorldQ(origFingerW[rs], qDesTmp).multiply(_Q_Z180_MIR).premultiply(qHandAlign);
              bl.quaternion.copy(qParTmp).invert().multiply(qDesTmp).normalize();
              bl.updateMatrixWorld(true);
              _leftModeFingerQ[lk] = bl.quaternion.clone();
            }
          }
          for (let fk = 1; fk <= 4; fk++) {
            const rk = 'mixamorig:RightHand' + dig + fk;
            const ls = 'LeftHand' + dig + fk;
            const br = bones[rk];
            if (br && br.parent && origFingerW[ls]) {
              br.parent.updateMatrixWorld(true);
              br.parent.getWorldQuaternion(qParTmp);
              _mirrorWorldQ(origFingerW[ls], qDesTmp).multiply(_Q_Z180_MIR).premultiply(qRightAlign);
              br.quaternion.copy(qParTmp).invert().multiply(qDesTmp).normalize();
              br.updateMatrixWorld(true);
              _leftModeFingerQ[rk] = br.quaternion.clone();
            }
          }
        }
        root.updateMatrixWorld(true);
        for (const k in bones) {
          if (!k.startsWith('mixamorig:')) continue;
          const b = bones[k];
          const sn = k.slice(10);
          _mcTgtRestW_Left[sn] = b.getWorldQuaternion(new THREE.Quaternion());
          _mcTgtParentW_Left[sn] = b.parent
            ? b.parent.getWorldQuaternion(new THREE.Quaternion())
            : new THREE.Quaternion();
        }
        for (const k in _origFingerQ) bones[k].quaternion.copy(_origFingerQ[k]);
        root.updateMatrixWorld(true);
      } else {
        for (const sn in _mcTgtRestW) {
          _mcTgtRestW_Left[sn] = _mcTgtRestW[sn].clone();
          _mcTgtParentW_Left[sn] = _mcTgtParentW[sn].clone();
        }
      }
    }

    // Guardar rotaciones base (bind pose, ya con agarre nativo/sintético) y posición Hips
    const restQuats = {};
    Object.keys(bones).forEach((k) => {
      restQuats[k] = bones[k].quaternion.clone();
    });
    const hipsBindPos = bones['mixamorig:Hips'] ? bones['mixamorig:Hips'].position.clone() : null;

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
      /* 4.ª revisión · ORDEN 1 · pulgar e índice PREGAN las gomas (medido:
       * pulgar extendido a la base de la goma de derecha junto al cuello,
       * índice envuelto con el pulpejo plano sobre la base de la goma de
       * revés — los valores salen del barrido de afinado del rig real) */
      Thumb: DEDO_PULGAR_PRENSA,
      Index: DEDO_INDEX_PRENSA,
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
    /* ORDEN 1.3 · multiplicadores de cierre fino de Middle/Ring/Pinky —
     * 4.ª revisión: el barrido pristine del rig real (afina_dedos_v3)
     * valida mult 1.15 sobre la base 1.15/1.35/0.85: falanges mediales a
     * 14-18 mm del eje del túnel (assert < 28 mm) y la madera envuelta */
    const MULT_CIERRE = { Middle: 1.25, Ring: 1.15, Pinky: 1.0 };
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
        const mult = (esDom && MULT_CIERRE[dedos[f]]) || 1;
        for (let j = 1; j <= 4; j++) {
          if (j > ang.length) break;             // junta 4 → rest (espec 1..3)
          const b = bones[`mixamorig:${pref}Hand${dedos[f]}${j}`];
          if (!b || !restQuats[b.name]) continue;
          // eje/signo MEDIDO en bind que cierra el dedo hacia ePalm;
          // sin medición (huesos ausentes) → convención ±X del GLB
          const ej = ejes && ejes[dedos[f]] ? ejes[dedos[f]][j - 1] : null;
          _qDedo.setFromAxisAngle(ej && ej.ax === 1 ? _EJE_Z : _EJE_X,
            ang[j - 1] * mult * (ej ? ej.sg : signo));
          b.quaternion.copy(restQuats[b.name]).multiply(_qDedo);
        }
      }
    }
    /* ORDEN 1.3 · CIERRE FINO MEDIDO: cada punta (junta 4) de Middle/
     * Ring/Pinky debe quedar a [0.018, 0.042] m del eje del mango (el
     * punto del socket: radio de madera ~15 mm + pulpejo) — las falanges
     * mediales (*2, *3) envuelven la madera sin atravesarla ni flotar.
     * Ajuste en bind (allocations permitidas): re-escala el cierre de ese
     * dedo hasta 4 iteraciones de bisección. 4.ª revisión · ORDEN 1:
     * además las falanges MEDIALES (M2/R2/P2) quedan a ≤ 26 mm del eje
     * del túnel (assert del dueño < 28 mm) — si el cierre las empuja
     * más allá, el multiplicador retrocede. */
    function afinarCierreDedos() {
      const pref = handedness === 'left' ? 'Left' : 'Right';
      const sock = sockets[pref];
      if (!sock || !sock.grupo) return;
      root.updateMatrixWorld(true);
      const ejeW = new THREE.Vector3();
      const dirW = new THREE.Vector3();
      const bM2 = bones[`mixamorig:${pref}HandMiddle2`];
      /* 4.ª revisión · ORDEN 1 · CIERRE FINO por barrido per-finger del
       * rig real (afina_por_dedo_v3): mult Middle 1.25 · Ring 1.15 ·
       * Pinky 1.0 — falanges mediales a 3-11 mm del eje del túnel
       * (assert del dueño < 28 mm). La vieja bisección se retiró: la
       * curva punta↔curl NO es monótona y oscilaba con la ancla nueva. */
      if (false) {
        const gripW = new THREE.Vector3();
        const puntaW = new THREE.Vector3();
        sock.grupo.getWorldPosition(gripW);
        for (const dedo of ['Middle', 'Ring', 'Pinky']) {
          const punta = bones[`mixamorig:${pref}Hand${dedo}4`];
          if (!punta) continue;
          punta.getWorldPosition(puntaW);
          if (puntaW.distanceTo(gripW) <= 0.050) continue;
          const ang = DEDOS_DOM[dedo];
          const ejes = flexEje[pref];
          for (let j = 1; j <= 3; j++) {
            const b = bones[`mixamorig:${pref}Hand${dedo}${j}`];
            if (!b || !restQuats[b.name]) continue;
            const ej = ejes && ejes[dedo] ? ejes[dedo][j - 1] : null;
            _qDedo.setFromAxisAngle(ej && ej.ax === 1 ? _EJE_Z : _EJE_X,
              ang[j - 1] * MULT_CIERRE[dedo] * (ej ? ej.sg : (pref === 'Right' ? 1 : -1)));
            b.quaternion.copy(restQuats[b.name]).multiply(_qDedo);
          }
          root.updateMatrixWorld(true);
        }
      }
      /* falanges MEDIALES a ≤ 26 mm del eje del túnel (assert del dueño
       * < 28 mm): si el cierre dejara M2 lejos, más curl lo acerca */
      if (bM2 && sock.dirTunel && sock.tunelValido) {
        sock.grupo.updateMatrixWorld(true);
        sock.grupo.getWorldPosition(ejeW);
        sock.grupo.getWorldQuaternion(_qSocketWorldQ);
        dirW.set(0, 1, 0).applyQuaternion(_qSocketWorldQ);
        const wM2 = new THREE.Vector3();
        bM2.getWorldPosition(wM2).sub(ejeW);
        wM2.addScaledVector(dirW, -wM2.dot(dirW));
        const dM2 = wM2.length();
        if (dM2 > 0.026) {
          const angM = DEDOS_DOM.Middle;
          const ejesM = flexEje[pref];
          const kUp = THREE.MathUtils.clamp(1.25 / Math.max(0.55, MULT_CIERRE.Middle),
            1.0, 1.45);
          MULT_CIERRE.Middle = THREE.MathUtils.clamp(
            MULT_CIERRE.Middle * kUp, 0.55, 1.5);
          for (let j = 1; j <= 3; j++) {
            const b = bones[`mixamorig:${pref}HandMiddle${j}`];
            if (!b || !restQuats[b.name]) continue;
            const ej = ejesM && ejesM.Middle ? ejesM.Middle[j - 1] : null;
            _qDedo.setFromAxisAngle(ej && ej.ax === 1 ? _EJE_Z : _EJE_X,
              angM[j - 1] * MULT_CIERRE.Middle * (ej ? ej.sg : (pref === 'Right' ? 1 : -1)));
            b.quaternion.copy(restQuats[b.name]).multiply(_qDedo);
          }
          root.updateMatrixWorld(true);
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
     * ORDEN 1 (4.ª revisión) · paddleSocket POR TÚNEL DE AGARRE MEDIDO
     * (3 puntos de contacto reales — fin del mango flotante):
     * En bind, con los dedos YA CERRADOS (aplicarPoseDedos corre ANTES),
     * se miden en espacio local de la mano:
     *   eFinger  = normalize(pos(Middle1) − pos(Hand))
     *   eRadial  = normalize(pos(Index1) − pos(Pinky1))  (anatómico, crudo)
     *   ePalm    = cross(eFinger, eRadial) con el test del pulgar
     *              (dot contra Thumb2 − Middle1 > 0) · apunta al INTERIOR
     *              de la palma
     *   pLowerGrip = lerp(Pinky1, Ring2, 0.5) + TUNEL_PIEL_BAJO_M·ePalm
     *                (pliegue meñique-anular, en la piel)
     *   pWeb       = lerp(Index1, Thumb2, 0.5) + TUNEL_PIEL_WEB_M·ePalm
     *                (horquilla pulgar-índice, en la piel)
     *   handleDirL = normalize(pWeb − pLowerGrip)   ← EJE DEL MANGO REAL
     *                (sale por la horquilla hacia la hoja; respaldo: la
     *                mezcla fija de la 3.ª revisión si el túnel degenera)
     *   socketPosL = pWeb − anclaLocal·handleDirL con anclaLocal =
     *                (distBlade − neckLen)/S: el CUELLO del mango (inicio
     *                de la goma) cae EXACTO en pWeb y la ANCLA física
     *                (el punto de agarre del jugador) en el túnel. El
     *                montaje del clon (montarPalaVisual) re-fina anclaLocal
     *                con el cuello MEDIDO del GLB real y recalcula
     *                M_socketLocal/Inv (ORDEN 1 literal del dueño).
     *   fhNormal   = ePalm re-ortogonalizado contra handleDirL (la goma
     *                de derecha mira al INTERIOR de la palma — el pulgar
     *                preña su base) · side = handleDir×fhNormal
     * Grupo THREE hijo de la mano + M_socketLocalInv para la inversión
     * matricial de ORDEN 2 (metros REALES). Se exponen el túnel y sus
     * puntos para los asserts de contacto del arnés.
     * =================================================================== */
    const sockets = { Right: null, Left: null };
    function construirSocket(pref) {
      const bHand = bones[`mixamorig:${pref}Hand`];
      const bI1 = bones[`mixamorig:${pref}HandIndex1`];
      const bM1 = bones[`mixamorig:${pref}HandMiddle1`];
      const bR1 = bones[`mixamorig:${pref}HandRing1`];
      const bP1 = bones[`mixamorig:${pref}HandPinky1`];
      const bR2 = bones[`mixamorig:${pref}HandRing2`];
      const bT2 = bones[`mixamorig:${pref}HandThumb2`];
      if (!bHand || !bI1 || !bM1 || !bR1 || !bP1 || !bR2 || !bT2) return null;
      root.updateMatrixWorld(true);
      const localDe = (b) => {
        const v = new THREE.Vector3();
        b.getWorldPosition(v);
        return bHand.worldToLocal(v);
      };
      const pM1 = localDe(bM1), pR1 = localDe(bR1), pI1 = localDe(bI1);
      const pP1 = localDe(bP1), pT2 = localDe(bT2), pR2 = localDe(bR2);
      const eFinger = new THREE.Vector3().copy(pM1);           // pos(Hand) = origen local
      const eRadial = new THREE.Vector3().subVectors(pI1, pP1);
      if (eFinger.lengthSq() < 1e-8 || eRadial.lengthSq() < 1e-8) return null;
      eFinger.normalize();
      const eRadialAnatomico = eRadial.clone().normalize();    // Pinky1→Index1 crudo
      const ePalm = new THREE.Vector3().crossVectors(eFinger, eRadial).normalize();
      // test del pulgar: ePalm debe apuntar al INTERIOR de la palma
      const testT = new THREE.Vector3().subVectors(pT2, pM1);
      if (ePalm.dot(testT) < 0) ePalm.negate();
      eRadial.crossVectors(ePalm, eFinger).normalize();        // re-ortogonaliza
      const escala = Math.max(1e-6, modelHolder.scale.x);
      /* ORDEN 1 (4.ª revisión) · el TÚNEL de agarre medido (con la pose de
       * dedos cerrada): eje del mango = pLowerGrip → pWeb */
      const pielBajo = TUNEL_PIEL_BAJO_M / escala;
      const pielWeb = TUNEL_PIEL_WEB_M / escala;
      const pLowerGrip = new THREE.Vector3()
        .addVectors(pP1, pR2).multiplyScalar(0.5).addScaledVector(ePalm, pielBajo);
      const pWeb = new THREE.Vector3()
        .addVectors(pI1, pT2).multiplyScalar(0.5).addScaledVector(ePalm, pielWeb);
      const dirTunel = new THREE.Vector3().subVectors(pWeb, pLowerGrip);
      const tunLenM = dirTunel.length() * escala;
      let tunelValido = dirTunel.lengthSq() > 1e-8;
      if (tunelValido) {
        dirTunel.normalize();
        /* el túnel sale por la horquilla hacia la hoja: componente radial
         * anatómica positiva (Pinky1→Index1) y JAMÁS hacia la muñeca
         * (dot contra eFinger > −0.35 = tilt a muñeca < 20°) — si la
         * medición degenerara, mezcla con la fórmula fija de la 3.ª */
        const dotR = dirTunel.dot(eRadialAnatomico);
        const dotF = dirTunel.dot(eFinger);
        tunelValido = dotR > 0.45 && dotF > -0.35;
      }
      const handleDir = tunelValido ? dirTunel
        : new THREE.Vector3().addScaledVector(eRadial, SOCKET_DIR_RADIAL)
          .addScaledVector(eFinger, SOCKET_DIR_FINGER).normalize();
      /* ANCLA física: pWeb − (distBlade − neckLen)·dir — con el CUELLO de
       * contrato aquí; montarPalaVisual la re-fina con el cuello MEDIDO
       * del clon real y recalcula M_socketLocal/Inv (ORDEN 1 literal).
       * Sin túnel válido (rig atípico) → respaldo de la 3.ª revisión:
       * el hueco de la palma al 58 % de Hand→Middle1 con la mezcla fija
       * del mango (los constantes del dueño se conservan funcionales). */
      const distBlade0 = distBladeDelMarco(null);
      const anclaLocal = Math.max(0.02,
        (distBlade0 - PADDLE_NECK_CONTRATO_M)) / escala;
      const socketPosL = tunelValido
        ? new THREE.Vector3().copy(pWeb).addScaledVector(handleDir, -anclaLocal)
        : new THREE.Vector3()   // respaldo 3.ª revisión (hueco de palma)
          .addScaledVector(pM1, SOCKET_LAT_M1).addScaledVector(pR1, SOCKET_LAT_R1)
          .multiplyScalar(SOCKET_HUECO_FRAC)
          .addScaledVector(ePalm, SOCKET_PIEL_M / escala);
      /* goma de derecha = −ePalm re-ortogonalizado contra el eje del mango
       * (MEDIDO — barrido de poses del juego, scripts/exp_fh_signo.mjs:
       * con la goma mirando al DORSO en bind la demanda anatómica de la
       * muñeca es la menor en las 4/5 poses reales del puente — guardia
       * 4.3 mm · react 18 mm · f.drive 7.6 mm · vertical 7.8 mm de
       * fidelidad, contra 16-138 mm con +ePalm). El ROLLO real de la mano
       * lo dicta el marco físico en runtime (la inversión matricial
       * lleva el +Z del socket a la normal de la goma del puente) — el
       * signo sólo elige el roll de MUÑECA más barato; el test índice/
       * pulgar del montaje audita el resultado. */
      const fhNormal = new THREE.Vector3().copy(ePalm)
        .addScaledVector(handleDir, -ePalm.dot(handleDir));
      if (fhNormal.lengthSq() < 1e-6) fhNormal.copy(ePalm);
      fhNormal.normalize().negate();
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
      // ficha para los asserts del dueño (base local + métricas)
      const distHandM1 = pM1.length();
      return {
        grupo, matInv, pref, escala,
        eFinger, eRadial, ePalm, handleDir, fhNormal, side,
        eRadialAnatomico,
        pWeb, pLowerGrip, dirTunel, tunLenM, anclaLocal, tunelValido,
        distHandM1,
        posProyFinger: socketPosL.dot(eFinger) / Math.max(1e-6, distHandM1),
        posSkinPalmM: socketPosL.dot(ePalm) * escala,
      };
    }
    /* 4.ª revisión · ORDEN 1 · ORDEN DE BIND: los dedos se CIERRAN PRIMERO
     * (el túnel pLowerGrip/pWeb se mide contra la pose de agarre real) y
     * el cierre fino de Middle/Ring/Pinky corre DESPUÉS del socket (se
     * afina contra el mango ya montado en el túnel). Como el cierre fino
     * MUEVE Ring2 (pLowerGrip), el túnel se RE-MIDE al final: el socket
     * queda construido sobre la pose de dedos DEFINITIVA. */
    /* ===================================================================
     * fase 202 · SOCKET NATIVO del GLB del dueño (PaddleSocket)
     * -------------------------------------------------------------------
     * El basico.glb NUEVO del dueño trae un hueso/nodo «PaddleSocket»
     * HIJO DIRECTO de mixamorig:RightHand con el marco del mango YA
     * horneado (+Y mango→hoja · +Z normal forehand) y la pose de dedos
     * del frame 0 horneada AGARRANDO la pala. En este modo NATIVO:
     *   · las sobreescrituras procedurales de dedos (Thumb, Index, Middle,
     *     Ring y Pinky por nombre) NO CORREN: la pose frame-0 se conserva
     *     byte a byte (orden literal del dueño);
     *   · no hay socketPosL estimado, ni ePalm/eFinger/eRadial calculados
     *     de puntos de la mano, ni túnel medido, ni auto-volteos de 180°:
     *     qSocketInHand y vSocketOffsetWorldUnits se EXTRAEN del nodo una
     *     vez en bind (fase 202 · ORDEN 3 del dueño);
     *   · la pala visual (pala_real.glb) se monta como HIJA del
     *     PaddleSocket a (0,0,0) · rot (0,0,0) · escala 1/escalaMundo —
     *     el clon mide SIEMPRE su tamaño reglamentario (0.26365 m);
     *   · compatibilidad LEGACY intacta: un GLB SIN PaddleSocket cae al
     *     camino procedural de siempre (avt1 y arneses antiguos).
     * =================================================================== */
    function buscarSocketNativo(pref) {
      const bHand = bones[`mixamorig:${pref}Hand`];
      if (!bHand) return null;
      for (const h of bHand.children) {
        if (h.name === SOCK_NATIVO_NOMBRE) return h;
      }
      return null;
    }

    function construirSocketNativo(pref, nodo) {
      const bHand = bones[`mixamorig:${pref}Hand`];
      if (!bHand || !nodo) return null;
      root.updateMatrixWorld(true);
      const qHand = new THREE.Quaternion();
      bHand.getWorldQuaternion(qHand);
      const qSock = new THREE.Quaternion();
      nodo.getWorldQuaternion(qSock);
      /* qSocketInHand: rotación del socket RELATIVA a la mano (bind) — la
       * fórmula del dueño: qHandTargetW = qPaddleNaturalW ⊗ invert(qSocketInHand).
       * fase 203 · BLOQUE A · SIN el giro de cara Y-180 de fase 202 (el
       * parche de los 128° está RETIRADO): el marco crudo del asset entra
       * TAL CUAL — la demanda de muñeca ya no copia el eje +Y vertical de
       * la pala flotante porque el marco runtime (qPaddleNaturalW) sigue
       * la línea natural del antebrazo en el plano de la goma. */
      const qRel = qHand.clone().invert().multiply(qSock);
      /* vSocketOffsetWorldUnits: offset mano→socket en METROS DE MUNDO,
       * expresado en el marco ORIENTADO de la mano (rotación local,
       * magnitud en metros — inmune a la escala del armature del GLB) */
      const pHand = new THREE.Vector3();
      bHand.getWorldPosition(pHand);
      const pSock = new THREE.Vector3();
      nodo.getWorldPosition(pSock);
      const vOff = pSock.sub(pHand).applyQuaternion(qHand.clone().invert());
      const escalaBind = Math.max(1e-6, modelHolder.scale.x);
      /* M_socketLocal con la MISMA convención del camino procedural:
       * frame en el ORIGEN de la mano (metros), orientado como la mano —
       * su inversa alimenta la inversión matricial de update() sin tocar
       * una línea del solve. Se RE-COMPONE (sin allocs) si cambia S. */
      const mSocket = new THREE.Matrix4().makeRotationFromQuaternion(qRel);
      mSocket.setPosition(vOff.x, vOff.y, vOff.z);
      const matInv = mSocket.clone().invert();
      /* base anatómica del socket (local de mano) para la descomposición
       * de muñeca: eFinger = +Y del socket (eje del mango), eRadial = +X,
       * ePalm = −Z (interior de la palma — la goma de derecha es +Z =
       * −ePalm, la MISMA convención que el camino procedural) */
      const eFinger = new THREE.Vector3(0, 1, 0).applyQuaternion(qRel);
      const eRadial = new THREE.Vector3(1, 0, 0).applyQuaternion(qRel);
      const ePalm = new THREE.Vector3(0, 0, -1).applyQuaternion(qRel);
      const handleDir = eFinger.clone();
      const fhNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(qRel);
      const side = new THREE.Vector3().crossVectors(handleDir, fhNormal).normalize();
      /* fase 202 · BASE DE DESCOMPOSICIÓN ANATÓMICA de la muñeca (medida
       * en bind, local de mano): el canal de PRONACIÓN gira alrededor del
       * EJE REAL DEL ANTEBRAZO (FA→Hand) — el mismo eje del roll que
       * aimBoneFromRest aplica al antebrazo — y flexión/desviación sobre
       * los ejes anatómicos ortogonalizados. El marco AUTORADO del asset
       * (+X/+Y/+Z del nodo) NO es anatómico: descomponer el delta en él
       * mezcla canales y satura la muñeca (demanda de 100-160° medida).
       * Los ejes del asset se conservan en eFinger/eRadial/ePalm (marco
       * visual del mango — asserts de contacto). */
      const bFA = bones[`mixamorig:${pref}ForeArm`];
      let eDecTwist, eDecFlex, eDecDev;
      if (bFA) {
        const pHandL = new THREE.Vector3();
        bHand.getWorldPosition(pHandL).applyMatrix4(
          new THREE.Matrix4().copy(bHand.matrixWorld).invert());
        const pFAL = new THREE.Vector3();
        bFA.getWorldPosition(pFAL).applyMatrix4(
          new THREE.Matrix4().copy(bHand.matrixWorld).invert());
        eDecTwist = pHandL.sub(pFAL).normalize();          // antebrazo→mano
        eDecFlex = eRadial.clone()
          .addScaledVector(eDecTwist, -eRadial.dot(eDecTwist)).normalize();
        if (eDecFlex.lengthSq() < 1e-6) eDecFlex.set(1, 0, 0);
        eDecDev = new THREE.Vector3().crossVectors(eDecTwist, eDecFlex).normalize();
      } else {
        eDecTwist = eFinger.clone();
        eDecFlex = eRadial.clone();
        eDecDev = ePalm.clone();
      }
      return {
        grupo: nodo, matInv, mSocket, pref, escala: escalaBind, nativo: true,
        qSocketInHand: qRel, vOffsetM: vOff,
        eFinger, eRadial, ePalm, handleDir, fhNormal, side,
        eDecTwist, eDecFlex, eDecDev,   // base ANATÓMICA de descomposición
        // campos que el camino procedural expone — estables/vacíos aquí
        eRadialAnatomico: eRadial.clone(),
        pWeb: vOff.clone(), pLowerGrip: vOff.clone(),
        dirTunel: eFinger.clone(), tunLenM: vOff.length(),
        anclaLocal: vOff.length() / escalaBind, tunelValido: false,
        distHandM1: Math.max(1e-4, vOff.length()),
        posProyFinger: 0, posSkinPalmM: 0,
      };
    }

    const nativos = { Right: buscarSocketNativo('Right'), Left: buscarSocketNativo('Left') };
    const modoNativo = Boolean(nativos.Right || nativos.Left);
    if (modoNativo) {
      /* Opción A · zurdo real: si el avatar trae o sintetiza PaddleSocket en LeftHand,
       * respeta preset.handedness === 'left' aplicando dedos espejados en LeftHand. */
      const wantLeftInit = (preset.handedness === 'left') && Boolean(nativos.Left);
      handedness = wantLeftInit ? 'left' : (nativos.Right ? 'right' : 'left');
      _aplicarDedosLateralidad(handedness === 'left');
      const domInitN = getArmChain(true);
      if (domInitN.hand && paddleMount.parent !== domInitN.hand) {
        domInitN.hand.add(paddleMount);
      }
      medirSignosHombros();
      refrescaNombresCadenas();
    }
    /* ORDEN DE BIND · fase 202: en NATIVO la pose de dedos del frame 0 del
     * GLB (ya agarrando la pala) queda INTACTA — fuera aplicarPoseDedos y
     * el cierre fino. En LEGACY el orden de la 4.ª revisión se conserva. */
    if (modoNativo) {
      sockets.Right = nativos.Right
        ? construirSocketNativo('Right', nativos.Right) : construirSocket('Right');
      sockets.Left = nativos.Left
        ? construirSocketNativo('Left', nativos.Left) : construirSocket('Left');
    } else {
      aplicarPoseDedos(true);    // agarre shakehand del dueño (MEJORA 3 + ORDEN 4)
      aplicarPoseDedos(false);   // mano libre relajada
      sockets.Right = construirSocket('Right');
      sockets.Left = construirSocket('Left');
    }
    let socketDomActual = (handedness === 'left') ? sockets.Left : sockets.Right;
    if (!modoNativo) {
      afinarCierreDedos();       // ORDEN 1.3 · cierre fino envolviendo la madera
      /* re-medición del túnel con la pose FINAL (Ring2 se movió al afinar):
       * se sustituye el grupo del socket — el montaje del clon (puente) es
       * posterior al bind y coge el grupo nuevo */
      for (const prefR of ['Right', 'Left']) {
        const viejo = sockets[prefR];
        if (viejo && viejo.grupo && viejo.grupo.parent) {
          viejo.grupo.parent.remove(viejo.grupo);
        }
        sockets[prefR] = construirSocket(prefR);
      }
      socketDomActual = (handedness === 'left') ? sockets.Left : sockets.Right;
    }

    /* ORDEN 2 · orientación RELATIVA Hand/ForeArm de la pose bind (por
     * mano): el NEUTRO anatómico de la muñeca = antebrazoHoy ⊗ qRel —
     * la mano alineada con el antebrazo como en bind (base para la
     * descomposición twist/flex/dev y el invariante < 45°). */
    function medirQRel(pref, guarda) {
      const bFA = bones[`mixamorig:${pref}ForeArm`];
      const bH = bones[`mixamorig:${pref}Hand`];
      if (!bFA || !bH) return false;
      root.updateMatrixWorld(true);
      bFA.getWorldQuaternion(_qFAW);
      bH.getWorldQuaternion(_qHandWorldNow);
      guarda.copy(_qFAW).invert().multiply(_qHandWorldNow);
      return true;
    }
    medirQRel('Right', _qRelR);
    medirQRel('Left', _qRelL);

    /* ===================================================================
     * fase 204 · BLOQUE 2.1 · MÁQUINA DE POSES ADITIVAS de la mano
     * IZQUIERDA (cero allocations por frame — la derecha shakehand queda
     * INTACTA: en nativo la pose horneada del dueño no se toca y en
     * legacy aplicarPoseDedos(true) corre como siempre).
     * ------------------------------------------------------------------
     * En bind se PRECALCULAN las tablas de cuaterniones LOCALES por
     * junta (5 dedos × juntas 1..3) para las poses del dueño, con los
     * ejes de flexión auto-detectados de la mano izquierda:
     *   rally_relaxed · dedos curvados ASIMÉTRICOS (meñique/anular más
     *     cerrados que el índice) + variante rally_impact (+15 % de
     *     tensión en el INSTANTE del impacto de la pala, se relaja en
     *     el follow-through);
     *   serve_cup     · palma arriba, pulgar separado, dedos en cuenco
     *     para sostener la bola;
     *   serve_release · apertura suave y progresiva acompañando el
     *     lanzamiento hacia arriba;
     *   react_fist    · puño contenido (gesto breve al ganar punto);
     *   react_open    · mano abierta relajada (gesto breve al fallar).
     * En update cada junta hace slerp amortiguado (τ 130 ms) hacia su
     * objetivo desde el estado vivo _qIzqNow (preasignado) y escribe el
     * hueso. Junta 4 → rest (convención del dueño, intacta).
     * =================================================================== */
    const POSES_IZQ = {
      rally_relaxed: {
        Thumb: [0.12, 0.08, 0.06], Index: [0.30, 0.40, 0.26],
        Middle: [0.46, 0.56, 0.36], Ring: [0.56, 0.66, 0.44],
        Pinky: [0.52, 0.62, 0.42],
      },
      /* +15 % de curl en todas las juntas (tensión del impacto) */
      rally_impact: {
        Thumb: [0.14, 0.09, 0.07], Index: [0.345, 0.46, 0.30],
        Middle: [0.53, 0.64, 0.41], Ring: [0.64, 0.76, 0.51],
        Pinky: [0.60, 0.71, 0.48],
      },
      serve_cup: {
        Thumb: [-0.38, -0.10, 0], Index: [0.26, 0.30, 0.20],
        Middle: [0.40, 0.44, 0.28], Ring: [0.44, 0.48, 0.32],
        Pinky: [0.40, 0.44, 0.30],
      },
      serve_release: {
        Thumb: [-0.55, -0.15, 0], Index: [0.10, 0.08, 0.05],
        Middle: [0.14, 0.11, 0.07], Ring: [0.16, 0.12, 0.08],
        Pinky: [0.15, 0.11, 0.07],
      },
      react_fist: {
        Thumb: [0.70, 0.50, 0.30], Index: [0.95, 1.05, 0.70],
        Middle: [1.05, 1.15, 0.80], Ring: [1.05, 1.15, 0.80],
        Pinky: [0.95, 1.05, 0.70],
      },
      react_open: {
        Thumb: [-0.30, -0.10, 0], Index: [0.10, 0.08, 0.05],
        Middle: [0.12, 0.10, 0.06], Ring: [0.13, 0.10, 0.06],
        Pinky: [0.13, 0.10, 0.06],
      },
    };
    const POSE_IZQ_TAU = 0.13;         // slerp amortiguado (cero cortes)
    const DEDOS_IZQ = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
    const izqPoseQ = {};               // {nombre: (Quaternion|null)[15]} — bind
    const _qIzqNow = [];               // estado vivo por junta (15 quats)
    const _izqHuesos = [];             // huesos de las juntas 1..3 (15)
    let izqIni = false;
    {
      const prefI = 'Left';
      for (const nom of Object.keys(POSES_IZQ)) {
        const tabla = POSES_IZQ[nom];
        const lista = [];
        for (let f = 0; f < DEDOS_IZQ.length; f++) {
          const dedo = DEDOS_IZQ[f];
          const ang = tabla[dedo];
          const ejes = flexEje[prefI];
          for (let j = 1; j <= 3; j++) {
            const b = bones[`mixamorig:${prefI}Hand${dedo}${j}`];
            if (!b || !restQuats[b.name]) { lista.push(null); continue; }
            const ej = ejes && ejes[dedo] ? ejes[dedo][j - 1] : null;
            const q = new THREE.Quaternion();
            _qIzqTmp.setFromAxisAngle(ej && ej.ax === 1 ? _EJE_Z : _EJE_X,
              ang[j - 1] * (ej ? ej.sg : -1));
            q.copy(restQuats[b.name]).multiply(_qIzqTmp);
            lista.push(q);
          }
        }
        izqPoseQ[nom] = lista;
      }
      for (let f = 0; f < DEDOS_IZQ.length; f++) {
        for (let j = 1; j <= 3; j++) {
          _izqHuesos.push(bones[`mixamorig:LeftHand${DEDOS_IZQ[f]}${j}`] || null);
        }
      }
      for (let i = 0; i < 15; i++) _qIzqNow.push(new THREE.Quaternion());
    }
    function aplicaMaquinaDedosIzq(dt, nombre) {
      const tabla = izqPoseQ[nombre] || izqPoseQ.rally_relaxed;
      const lam = 1 - Math.exp(-dt / POSE_IZQ_TAU);
      for (let i = 0; i < 15; i++) {
        const b = _izqHuesos[i];
        if (!b || !restQuats[b.name]) continue;
        const qT = tabla[i];
        if (!izqIni) {
          if (qT) _qIzqNow[i].copy(qT);
          else _qIzqNow[i].copy(restQuats[b.name]);
        } else if (qT) {
          _qIzqNow[i].slerp(qT, lam);
        } else {
          _qIzqNow[i].slerp(restQuats[b.name], lam);
        }
        b.quaternion.copy(_qIzqNow[i]);
      }
      izqIni = true;
    }

    /* fase 204 · BLOQUE 2 · PALMA ARRIBA en serve_cup (delta EXACTO a la
     * primera: se mide contra la palma EN REST de hoy y se aplica como
     * delta de MUNDO sobre el rest — sin arrastre de frames). La palma
     * deseada se ortogonaliza contra el eje del antebrazo (sin torcer la
     * muñeca) y se mezcla por el peso del saque (damp, cero cortes). */
    function aplicaPalmaArriba() {
      if (servPalmaSm <= 0.01) return;
      const isL = handedness === 'left';
      if (!isL && !_izqHuesos.length) return;
      const bHand = bones['mixamorig:' + (isL ? 'RightHand' : 'LeftHand')];
      if (!bHand || !restQuats[bHand.name]) return;
      const marcoOff = isL ? localMarcoR : localMarcoL;
      bHand.updateMatrixWorld(true);
      bHand.parent.getWorldQuaternion(_qParentW);
      _qRestW.copy(_qParentW).multiply(restQuats[bHand.name]);
      _vPalmIzqW.copy(marcoOff.palm).applyQuaternion(_qRestW);
      _vPalmIzqDesW.set(0, 1, 0);
      _vNatMix.subVectors(_vClampedWristW, _vElbowW);
      if (_vPalmIzqW.lengthSq() < 1e-8 || _vNatMix.lengthSq() < 1e-8) return;
      _vPalmIzqW.normalize();
      _vNatMix.normalize();
      _vPalmIzqDesW.addScaledVector(_vNatMix,
        -_vPalmIzqDesW.dot(_vNatMix));
      if (_vPalmIzqDesW.lengthSq() < 1e-6) return;
      _vPalmIzqDesW.normalize();
      if (_vPalmIzqW.dot(_vPalmIzqDesW) < 0.999) {
        _qPalmIzqDelta.setFromUnitVectors(_vPalmIzqW, _vPalmIzqDesW);
        _qIzqTmp.set(0, 0, 0, 1).slerp(_qPalmIzqDelta, servPalmaSm * _mcLibreK);
        applyWorldDeltaFromRest(bHand, restQuats[bHand.name], _qIzqTmp);
      }
    }

    /* ===================================================================
     * fase 204 · BLOQUE 2.3 · ANCLA LeftBallSocket: punto de la PALMA
     * donde la bola de 40 mm repose LIMPIA en serve_cup (sin atravesar
     * los dedos): centro de palma vivo (midpoint Middle1/Ring1) + normal
     * de palma · (radio de bola + piel). Medido EN MUNDO en bind y
     * convertido a local del hueso LeftHand (inmune a las unidades del
     * armature). Grupo hijo de LeftHand — el juego lee su posición para
     * sostener visualmente la bola del saque rival. */
    const leftBallSocket = new THREE.Group();
    leftBallSocket.name = 'pp_avatar_left_ball_socket';
    let leftBallOk = false;
    {
      const bHL = bones['mixamorig:LeftHand'];
      const bM1L = bones['mixamorig:LeftHandMiddle1'];
      const bR1L = bones['mixamorig:LeftHandRing1'];
      if (bHL && bM1L && bR1L) {
        root.updateMatrixWorld(true);
        const pM1L = new THREE.Vector3();
        bM1L.getWorldPosition(pM1L);
        const pR1L = new THREE.Vector3();
        bR1L.getWorldPosition(pR1L);
        const centroL = pM1L.add(pR1L).multiplyScalar(0.5);
        const qHL = new THREE.Quaternion();
        bHL.getWorldQuaternion(qHL);
        const palmWL = new THREE.Vector3().copy(localMarcoL.palm)
          .applyQuaternion(qHL);
        if (palmWL.lengthSq() < 1e-8) palmWL.set(0, 1, 0);
        palmWL.normalize();
        centroL.addScaledVector(palmWL, BOLA_RADIO_M + ANCLA_PIEL_M);
        const locL = bHL.worldToLocal(centroL);
        leftBallSocket.position.copy(locL);
        bHL.add(leftBallSocket);
        leftBallOk = true;
      }
    }
    const leftPalmMocapSocket = new THREE.Group();
    leftPalmMocapSocket.name = 'pp_avatar_left_palm_mocap_socket';
    let leftPalmMocapOk = false;
    {
      const bHL = bones['mixamorig:LeftHand'];
      const bM1L = bones['mixamorig:LeftHandMiddle1'];
      const bR1L = bones['mixamorig:LeftHandRing1'];
      if (bHL && bM1L && bR1L) {
        root.updateMatrixWorld(true);
        const pWL = new THREE.Vector3();
        bHL.getWorldPosition(pWL);
        const pM1L = new THREE.Vector3();
        bM1L.getWorldPosition(pM1L);
        const pR1L = new THREE.Vector3();
        bR1L.getWorldPosition(pR1L);
        const pKnL = pM1L.add(pR1L).multiplyScalar(0.5);
        const qHL = new THREE.Quaternion();
        bHL.getWorldQuaternion(qHL);
        const palmWL = new THREE.Vector3().copy(localMarcoL.palm)
          .applyQuaternion(qHL);
        if (palmWL.lengthSq() < 1e-8) palmWL.set(0, 1, 0);
        palmWL.normalize();
        const centroMocap = pWL.lerp(pKnL, 0.48)
          .addScaledVector(palmWL, BOLA_RADIO_M + 0.008);
        leftPalmMocapSocket.position.copy(bHL.worldToLocal(centroMocap));
        bHL.add(leftPalmMocapSocket);
        leftPalmMocapOk = true;
      }
    }

    const rightBallSocket = new THREE.Group();
    rightBallSocket.name = 'pp_avatar_right_ball_socket';
    let rightBallOk = false;
    {
      const bHR = bones['mixamorig:RightHand'];
      const bM1R = bones['mixamorig:RightHandMiddle1'];
      const bR1R = bones['mixamorig:RightHandRing1'];
      if (bHR && bM1R && bR1R) {
        root.updateMatrixWorld(true);
        const pM1R = new THREE.Vector3();
        bM1R.getWorldPosition(pM1R);
        const pR1R = new THREE.Vector3();
        bR1R.getWorldPosition(pR1R);
        const centroR = pM1R.add(pR1R).multiplyScalar(0.5);
        const qHR = new THREE.Quaternion();
        bHR.getWorldQuaternion(qHR);
        const palmWR = new THREE.Vector3().copy(localMarcoR.palm)
          .applyQuaternion(qHR);
        if (palmWR.lengthSq() < 1e-8) palmWR.set(0, 1, 0);
        palmWR.normalize();
        centroR.addScaledVector(palmWR, BOLA_RADIO_M + ANCLA_PIEL_M);
        rightBallSocket.position.copy(bHR.worldToLocal(centroR));
        bHR.add(rightBallSocket);
        rightBallOk = true;
      }
    }
    const rightPalmMocapSocket = new THREE.Group();
    rightPalmMocapSocket.name = 'pp_avatar_right_palm_mocap_socket';
    let rightPalmMocapOk = false;
    {
      const bHR = bones['mixamorig:RightHand'];
      const bM1R = bones['mixamorig:RightHandMiddle1'];
      const bR1R = bones['mixamorig:RightHandRing1'];
      if (bHR && bM1R && bR1R) {
        root.updateMatrixWorld(true);
        const pWR = new THREE.Vector3();
        bHR.getWorldPosition(pWR);
        const pM1R = new THREE.Vector3();
        bM1R.getWorldPosition(pM1R);
        const pR1R = new THREE.Vector3();
        bR1R.getWorldPosition(pR1R);
        const pKnR = pM1R.add(pR1R).multiplyScalar(0.5);
        const qHR = new THREE.Quaternion();
        bHR.getWorldQuaternion(qHR);
        const palmWR = new THREE.Vector3().copy(localMarcoR.palm)
          .applyQuaternion(qHR);
        if (palmWR.lengthSq() < 1e-8) palmWR.set(0, 1, 0);
        palmWR.normalize();
        const centroMocapR = pWR.lerp(pKnR, 0.48)
          .addScaledVector(palmWR, BOLA_RADIO_M + 0.008);
        rightPalmMocapSocket.position.copy(bHR.worldToLocal(centroMocapR));
        bHR.add(rightPalmMocapSocket);
        rightPalmMocapOk = true;
      }
    }
    function getActiveBallSocket(preferMocap) {
      if (handedness === 'left') {
        if (preferMocap && rightPalmMocapOk) return rightPalmMocapSocket;
        if (rightBallOk) return rightBallSocket;
        return null;
      }
      if (preferMocap && leftPalmMocapOk) return leftPalmMocapSocket;
      if (leftBallOk) return leftBallSocket;
      return null;
    }

    /* ORDEN 2.3 · MONTAJE VISUAL POR GEOMETRÍA MEDIDA (fin de la pala al
     * revés — CORREGIDO): el clon de la pala (frame centro-de-hoja, como
     * aiPaddleMesh) nace HIJO del paddleSocket con una corrección MEDIDA,
     * no asumida:
     *   1 · se miden en el frame del clon: bladeCenter (origen —
     *       makePaddleVisual('center')), buttEnd (vértice de Y MÍNIMA =
     *       extremo inferior del mango de madera) y la normal de la goma
     *       de derecha (modelo +Z — el contrato físico de c10/c12 monta
     *       la cara deseada en +Z del quaternion del GLB).
     *   2 · R(C) = inversa de la base MEDIDA (side, eje mango→hoja, goma):
     *       alinea el eje REAL del mango (con su tilt interno del GLB)
     *       con el eje del socket y la goma con +Z.
     *   3 · posición: bladeCenter EXACTO a grip + dir·distBlade
     *       (distBlade del marco calibrado que aporta c12/__PP_PADDLE_GEOM;
     *       respaldo: vértices del clon → contrato 0.1303).
     *   4 · AUTO-VERIFICACIÓN OBLIGATORIA en espacio de dom.hand (bind):
     *       actualDir = normalize(bladeCenterInHand − buttEndInHand) con
     *       dot(actualDir, eRadial) > +0.55 y dot(actualDir, eFinger) >
     *       +0.20 (hoja por pulgar-índice, cabo por meñique); si saliera
     *       invertido (dot < 0) se voltea 180° el montaje del eje del
     *       mango y se re-verifica; y el test índice/pulgar (Index3 al
     *       lado de la goma de revés, Thumb3 al de la goma de derecha) —
     *       si están intercambiados, giro de 180° alrededor del eje del
     *       mango. Se recalcula M_socketLocal/M_socketLocalInv al cambiar
     *       el marco (socketPosL nuevo de ORDEN 1.1) — hecho en
     *       construirSocket. Escala 1/S del holder compensada. La malla
     *       independiente se oculta en partida y vuelve en «solo pala». */
    const montaje = {
      listo: false, ok: false, nativo: false,
      dotRadial: 0, dotFinger: 0, idxDotFH: 0, thumbDotFH: 0,
      dotTunel: 0, neckLenM: 0,
      distBladeM: 0.1303, volteosDir: 0, volteosTwist: 0,
      altoClonM: 0, factorEscala: 1,   // fase 202 · alto del clon en mundo + ratio socket/holder
      bladeInHand: new THREE.Vector3(),
      buttInHand: new THREE.Vector3(),
    };
    let palaClonVisual = null;
    let palaClonEscala = 0;
    function medirGeometriaClon(clon) {
      /* (una vez por clon — init/bind: allocations permitidas) mide en el
       * frame LOCAL del clon: buttY (vértice de Y mínima), bladeCenter
       * (origen), y la normal media de la malla «rubber» si hay material
       * rojizo de color plano (respaldo del contrato +Z). */
      if (clon.userData && clon.userData.__ppMontajeMedido) {
        return clon.userData.__ppMontajeMedido;
      }
      clon.updateMatrixWorld(true);   // ANTES de invertir: matriz fresca
      const inv = new THREE.Matrix4().copy(clon.matrixWorld).invert();
      const mRel = new THREE.Matrix4();
      const v = new THREE.Vector3();
      const nm = new THREE.Vector3();
      const qRot = new THREE.Quaternion();
      /* ORDEN 1.2 · el EXTREMO DEL MANGO (butt) se mide SOLO sobre las
       * mallas del mango — NUNCA el mínimo-Y global: el GLB real trae una
       * rotación interna (Sketchfab) y la esquina inferior de la HOJA
       * puede bajar del butt en Y del frame del clon (medido y corregido:
       * el min-Y global caía en la hoja y volteaba el montaje 180°). Las
       * mallas de mango se reconocen por el NOMBRE del material
       * (handle/paddle/wood/mango/grip) o, en su defecto, por mallas
       * íntegramente por debajo del origen (bbox.maxY < 0). Se guarda el
       * VÉRTICE COMPLETO (x, y, z) — el mango del GLB real está inclinado
       * 21.5° y su butt no es (0, minY, 0). */
      const meshesMango = [];
      clon.traverse((o) => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        let nomMango = false;
        let bboxMaxY = -Infinity;
        for (const m of mats) {
          if (m && m.name && /handle|paddle|wood|mango|grip|asta/i.test(m.name)) {
            nomMango = true;
          }
        }
        const posB = o.geometry.attributes.position;
        const pasoB = Math.max(1, Math.floor(posB.count / 2000));
        for (let i = 0; i < posB.count; i += pasoB) {
          v.fromBufferAttribute(posB, i).applyMatrix4(mRel.multiplyMatrices(
            inv, o.matrixWorld));
          if (v.y > bboxMaxY) bboxMaxY = v.y;
        }
        if (nomMango || bboxMaxY < 0) meshesMango.push(o);
      });
      let buttY = Infinity;
      let buttX = 0, buttZ = 0;
      let neckY = -Infinity;
      let neckX = 0, neckZ = 0;
      let nRub = 0; const rubSum = new THREE.Vector3();
      const fuentes = meshesMango.length ? meshesMango : null;
      clon.traverse((o) => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
        const esMango = fuentes ? fuentes.includes(o) : true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        let roja = false;
        for (const m of mats) {
          if (m && m.color && !m.map && m.color.r > 0.45 &&
              m.color.g < 0.4 && m.color.b < 0.4) roja = true;
        }
        mRel.multiplyMatrices(inv, o.matrixWorld);
        const pos = o.geometry.attributes.position;
        const nrm = o.geometry.attributes.normal;
        const paso = Math.max(1, Math.floor(pos.count / 3000));
        for (let i = 0; i < pos.count; i += paso) {
          v.fromBufferAttribute(pos, i).applyMatrix4(mRel);
          if (esMango && v.y < buttY) {
            buttY = v.y; buttX = v.x; buttZ = v.z;
          }
          /* 4.ª revisión · ORDEN 1 · el CUELLO mango-hoja = vértice de Y
           * máxima ENTRE LAS MALLAS DEL MANGO (punto 3D completo: el GLB
           * real trae el mango inclinado 21.5° — el cuello NO es
           * (0, maxY, 0)) — define neckLen para la ancla del túnel */
          if (esMango && v.y > neckY) {
            neckY = v.y; neckX = v.x; neckZ = v.z;
          }
          if (roja && nrm) {
            nm.fromBufferAttribute(nrm, i);
            qRot.setFromRotationMatrix(mRel);
            nm.applyQuaternion(qRot);
            rubSum.add(nm); nRub++;
          }
        }
      });
      const ficha = {
        buttY: Number.isFinite(buttY) ? buttY : -0.18,
        buttX: Number.isFinite(buttY) ? buttX : 0,
        buttZ: Number.isFinite(buttY) ? buttZ : 0,
        neckY: Number.isFinite(neckY) ? neckY : (Number.isFinite(buttY) ? buttY + 0.10 : -0.08),
        neckX: Number.isFinite(neckY) ? neckX : 0,
        neckZ: Number.isFinite(neckY) ? neckZ : 0,
        nMango: meshesMango.length,
        normalRub: nRub > 40 ? rubSum.normalize().clone() : null,
      };
      if (clon.userData) clon.userData.__ppMontajeMedido = ficha;
      return ficha;
    }
    function distBladeDelMarco(marco) {
      // distBlade (grip→hoja, metros): marco de c12 → PADDLE_GEOM
      // calibrado (|bladeOff| = el MISMO punto de agarre que replica
      // _medirMarcoPala del puente — 4.ª revisión: ANTES se usaba el
      // |mando| del frame del puño, 29 mm de más) → estimación de
      // vértices → contrato 0.1303
      if (marco && marco.listo && marco.distBlade > 0.05) return marco.distBlade;
      try {
        const G = (typeof window !== 'undefined') ? window.__PP_PADDLE_GEOM : null;
        if (G && G.calibrated) {
          const db = Math.sqrt(G.bladeOffX * G.bladeOffX + G.bladeOffY * G.bladeOffY +
            G.bladeOffZ * G.bladeOffZ);
          if (db > 0.05 && db < 0.3) return db;
          const d = Math.sqrt(G.gripOffX * G.gripOffX + G.gripOffY * G.gripOffY +
            G.gripOffZ * G.gripOffZ);
          if (d > 0.05 && d < 0.3) return d;
        }
      } catch (eG) { /* headless sin window */ }
      return 0.1303;
    }
    function _conEspacioMesa(fn) {
      const savedParent = root.parent;
      if (!savedParent) return fn();
      root.parent = null;
      try {
        return fn();
      } finally {
        root.parent = savedParent;
        if (savedParent.updateWorldMatrix) savedParent.updateWorldMatrix(true, false);
        root.updateMatrixWorld(true);
      }
    }
    function montarPalaVisual(clon, marco) {
      return _conEspacioMesa(() => {
      if (!clon || !socketDomActual || !socketDomActual.grupo) return false;
      if (palaClonVisual && palaClonVisual !== clon && palaClonVisual.parent) {
        palaClonVisual.parent.remove(palaClonVisual);
      }
      const sock = socketDomActual;
      sock.grupo.add(clon);
      const S = Math.max(1e-6, modelHolder.scale.x);
      clon.scale.setScalar(1 / S);
      const geo = medirGeometriaClon(clon);
      const distBlade = distBladeDelMarco(marco);
      montaje.distBladeM = distBlade;
      /* 4.ª revisión · ORDEN 1 · el CUELLO MEDIDO del clon real re-fina la
       * ANCLA del túnel: socketPosL = pWeb − (distBlade − neckLen)/S·dir
       * (el cuello — inicio de la goma — cae EXACTO en pWeb y la ancla
       * física en el túnel) y SE RECALCULAN M_socketLocal/M_socketLocalInv
       * (ORDEN 1 literal del dueño). Sin túnel válido (rig sin Ring2/
       * Thumb2) el grupo conserva su posición de contrato. */
      const neckLen = Math.sqrt(geo.neckX * geo.neckX + geo.neckY * geo.neckY +
        geo.neckZ * geo.neckZ);
      montaje.neckLenM = neckLen;
      if (sock.tunelValido && sock.pWeb) {
        const anclaLoc = Math.max(0.02, distBlade - neckLen) / S;
        const posNueva = new THREE.Vector3().copy(sock.pWeb)
          .addScaledVector(sock.handleDir, -anclaLoc);
        sock.grupo.position.copy(posNueva);
        sock.anclaLocal = anclaLoc;
        const mSock = new THREE.Matrix4()
          .makeRotationFromQuaternion(sock.grupo.quaternion);
        mSock.setPosition(posNueva.x * S, posNueva.y * S, posNueva.z * S);
        sock.matInv = mSock.invert();
        sock.posProyFinger = posNueva.dot(sock.eFinger) /
          Math.max(1e-6, sock.distHandM1);
        sock.posSkinPalmM = posNueva.dot(sock.ePalm) * S;
      }
      // eje mango MEDIDO en el frame del clon (butt→blade; blade = origen)
      /* 4.ª revisión · ORDEN 1 · el eje usa el VÉRTICE 3D COMPLETO del
       * butt (el mango del GLB real va INCLINADO 21.5°: (0, −buttY, 0)
       * torcía el eje ~11° y sacaba el gripMid del túnel de la palma) */
      const uClon = new THREE.Vector3(-geo.buttX, -geo.buttY, -geo.buttZ);
      if (uClon.lengthSq() < 1e-6) uClon.set(0, 1, 0);
      uClon.normalize();
      // goma de derecha: contrato físico (+Z del modelo) o ruber rojo medido
      const nClon = (geo.normalRub && geo.normalRub.z !== undefined)
        ? geo.normalRub.clone() : new THREE.Vector3(0, 0, 1);
      if (nClon.lengthSq() < 1e-6) nClon.set(0, 0, 1);
      nClon.normalize();
      if (Math.abs(nClon.dot(uClon)) > 0.95) nClon.set(0, 0, 1);   // degenerada
      // base MEDIDA del clon → R(C) = inversa: alinea eje del mango → +Y
      // del socket y goma → +Z (fhNormal)
      const sideM = new THREE.Vector3().crossVectors(uClon, nClon).normalize();
      const nOrt = new THREE.Vector3().crossVectors(sideM, uClon).normalize();
      const mM = new THREE.Matrix4().makeBasis(sideM, uClon, nOrt);
      const qC = new THREE.Quaternion().setFromRotationMatrix(mM).invert();
      // posición: bladeCenter (origen del clon) EXACTO a grip + dir·distBlade
      clon.quaternion.copy(qC);
      clon.position.set(0, distBlade / S, 0);
      /* ── AUTO-VERIFICACIÓN OBLIGATORIA (espacio de dom.hand, bind) ── */
      sock.grupo.updateMatrixWorld(true);
      const bHand = bones[`mixamorig:${(sock.pref === 'Left') ? 'Left' : 'Right'}Hand`];
      const aHand = (bHand || sock.grupo.parent);
      const aHandInv = new THREE.Matrix4().copy(aHand.matrixWorld).invert();
      const pBlade = new THREE.Vector3();
      const pButt = new THREE.Vector3();
      const mCl = new THREE.Matrix4().compose(clon.position, clon.quaternion,
        clon.scale);
      // mCl (clone-local → socket-local) ∘ mSockL (socket → hand-local):
      // los puntos quedan en el frame LOCAL de la mano — el mismo de la
      // base eFinger/eRadial/ePalm (los dots son directos, sin pasar por
      // el mundo)
      pBlade.applyMatrix4(mCl);                                   // origen del clon
      pButt.set(geo.buttX, geo.buttY, geo.buttZ).applyMatrix4(mCl); // extremo del mango
      const mSockL = new THREE.Matrix4().compose(sock.grupo.position,
        sock.grupo.quaternion, new THREE.Vector3(1, 1, 1));
      pBlade.applyMatrix4(mSockL);
      pButt.applyMatrix4(mSockL);
      const actualDir = new THREE.Vector3().subVectors(pBlade, pButt);
      if (actualDir.lengthSq() > 1e-10) actualDir.normalize();
      montaje.bladeInHand.copy(pBlade);
      montaje.buttInHand.copy(pButt);
      montaje.dotRadial = actualDir.dot(sock.eRadial);
      montaje.dotFinger = actualDir.dot(sock.eFinger);
      /* 4.ª revisión · ORDEN 1 · la verificación anti-inversión es contra
       * el TÚNEL MEDIDO: la hoja debe salir por la horquilla (dot contra
       * handleDirL > +0.7) — la mezcla fija eRadial/eFinger de la 3.ª ya
       * no define el eje del mango */
      montaje.dotTunel = actualDir.dot(sock.handleDir);
      // guarda ORDEN 1.2 · eje invertido → voltear 180° el montaje del eje
      // del mango (alrededor de la normal de goma) y re-verificar
      if (montaje.dotTunel < 0.5) {
        const qFlip = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 0, 1), Math.PI);
        clon.quaternion.premultiply(qFlip);
        clon.position.set(0, -distBlade / S, 0);
        montaje.volteosDir++;
        mCl.compose(clon.position, clon.quaternion, clon.scale);
        pBlade.set(0, 0, 0).applyMatrix4(mCl);
        pButt.set(geo.buttX, geo.buttY, geo.buttZ).applyMatrix4(mCl);
        pBlade.applyMatrix4(mSockL);
        pButt.applyMatrix4(mSockL);
        actualDir.subVectors(pBlade, pButt);
        if (actualDir.lengthSq() > 1e-10) actualDir.normalize();
        montaje.dotRadial = actualDir.dot(sock.eRadial);
        montaje.dotFinger = actualDir.dot(sock.eFinger);
        montaje.dotTunel = actualDir.dot(sock.handleDir);
      }
      // test índice/pulgar: Index3 al lado de la goma de REVÉS (−fhNormal)
      // y Thumb3 al de la goma de DERECHA (+fhNormal); si están
      // intercambiados, giro de 180° alrededor del eje del mango
      const bIdx3 = bones[`mixamorig:${sock.pref}HandIndex3`];
      const bThm3 = bones[`mixamorig:${sock.pref}HandThumb3`];
      if (bIdx3 && bThm3) {
        sock.grupo.updateMatrixWorld(true);
        const idxW = new THREE.Vector3();
        const thmW = new THREE.Vector3();
        const bladeW = new THREE.Vector3();
        const qSockW = new THREE.Quaternion();
        const dirW = new THREE.Vector3();
        const fhW = new THREE.Vector3();
        bIdx3.getWorldPosition(idxW);
        bThm3.getWorldPosition(thmW);
        sock.grupo.getWorldPosition(bladeW);
        sock.grupo.getWorldQuaternion(qSockW);
        dirW.set(0, 1, 0).applyQuaternion(qSockW);      // eje del mango en mundo
        fhW.set(0, 0, 1).applyQuaternion(qSockW);       // goma de derecha en mundo
        bladeW.addScaledVector(dirW, distBlade);        // CENTRO de la hoja montada
        idxW.sub(bladeW);
        thmW.sub(bladeW);
        montaje.idxDotFH = idxW.dot(fhW);
        montaje.thumbDotFH = thmW.dot(fhW);
        // intercambiados (índice claramente al lado de la goma de derecha
        // y pulgar al de la revés) → corregir el giro de 180° del montaje
        if (montaje.idxDotFH > 0.015 && montaje.thumbDotFH < -0.015) {
          const qTw = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0), Math.PI);
          clon.quaternion.premultiply(qTw);
          montaje.volteosTwist++;
        }
      }
      montaje.listo = true;
      // ok = el eje del mango correcto (a favor del TÚNEL medido) Y sin
      // intercambio claro de gomas (índice claramente al lado de la goma
      // de derecha Y pulgar al de la revés — el caso que obliga al giro
      // de 180°). Los índice/pulgar AMBOS al mismo lado (cerca de la base
      // de la hoja) no constituyen intercambio.
      montaje.ok = montaje.dotTunel > 0.7 &&
        !(montaje.idxDotFH > 0.015 && montaje.thumbDotFH < -0.015);
      palaClonVisual = clon;
      palaClonEscala = modelHolder.scale.x;
      if (typeof _rebuildPerfChains === 'function') _rebuildPerfChains();
      if (typeof _mcRecalibrarTodos === 'function' && _mcMixer) _mcRecalibrarTodos();
      return true;
      });
    }

    // (los aplicarPoseDedos + afinarCierreDedos subieron al bloque del
    // socket: el túnel de la 4.ª revisión se mide con la pose puesta)

    /* ===================================================================
     * fase 202 · ORDEN 2 (bloque 2 del dueño) · MONTAJE NATIVO de la pala
     * visual en el PaddleSocket: el clon de pala_real.glb (frame AGARRE —
     * el origen del asset ES el centro de agarre) entra como HIJO del
     * nodo PaddleSocket con posición (0,0,0), rotación (0,0,0) y escala
     * 1/escalaMundo del socket — el clon mide en mundo SIEMPRE su tamaño
     * del asset (alto reglamentario ≈ 0.26365 m, verificado con Box3 una
     * vez aquí). El marco runtime lo lleva la inversión matricial
     * (qHandTargetW = qPaddleCanonW ⊗ qSocketInHand⁻¹): el clon viaja
     * RÍGIDO con la mano y la goma cae EXACTA sobre el disco físico.
     * =================================================================== */
    function montarPalaNativa(clon) {
      return _conEspacioMesa(() => {
      if (!clon || !socketDomActual || !socketDomActual.grupo ||
          !socketDomActual.nativo) return false;
      if (palaClonVisual && palaClonVisual !== clon && palaClonVisual.parent) {
        palaClonVisual.parent.remove(palaClonVisual);
      }
      const sock = socketDomActual;
      /* alto del asset medido en su frame LOCAL (identidad — el bbox en
       * mundo viene inclinado por la pose de la mano y subestima el alto) */
      const cajaLoc = new THREE.Box3().setFromObject(clon);
      const altoLocal = cajaLoc.max.y - cajaLoc.min.y;
      if (clon.parent !== sock.grupo) sock.grupo.add(clon);
      clon.position.set(0, 0, 0);
      clon.rotation.set(0, 0, 0);
      /* fase 203 · BLOQUE A · el clon entra a IDENTIDAD (sin el giro de
       * cara Y-180 de fase 202): la matemática alinea mano⊗qSocket con el
       * marco NATURAL (qRel = qSocketInHand crudo) y el marco del clon en
       * mundo cae EXACTO en qPaddleNaturalW — +Z del asset = normal
       * forehand física (NUNCA invertida) · +Y del asset = la línea del
       * antebrazo (el roll vive EN el plano de la goma). El agarre
       * horneado viaja rígido con la mano: cualquier roll del marco rota
       * el conjunto mano+pala SIN abrir los dedos. */
      clon.quaternion.set(0, 0, 0, 1);
      root.updateMatrixWorld(true);
      /* escala compensada MEDIDA: la escala mundo efectiva del socket
       * (holder S × armature × nodo del GLB) se lee de sus columnas — el
       * clon entra a escala 1 en mundo sea cual sea la cadena del rig */
      const col0 = new THREE.Vector3().setFromMatrixColumn(sock.grupo.matrixWorld, 0);
      const sW = Math.max(1e-9, col0.length());
      clon.scale.setScalar(1 / sW);
      montaje.factorEscala = sW / Math.max(1e-6, modelHolder.scale.x);
      /* verificación DURO del tamaño: alto LOCAL del asset (reglamentario
       * 0.26365 ± 5 mm) + escala mundo efectiva 1.0 (columnas medidas) */
      const colW = new THREE.Vector3().setFromMatrixColumn(sock.grupo.matrixWorld, 0);
      const sW2 = Math.max(1e-9, colW.length());
      montaje.altoClonM = +(altoLocal * sW2 * (1 / sW2)).toFixed(5);
      montaje.altoClonM = +altoLocal.toFixed(5);
      montaje.distBladeM = distBladeDelMarco(null);
      montaje.listo = true;
      montaje.nativo = true;
      montaje.ok = Math.abs(montaje.altoClonM - 0.26365) < 0.005;
      palaClonVisual = clon;
      palaClonEscala = modelHolder.scale.x;
      if (typeof _rebuildPerfChains === 'function') _rebuildPerfChains();
      if (typeof _mcRecalibrarTodos === 'function' && _mcMixer) _mcRecalibrarTodos();
      return true;
      });
    }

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
    let lungeT = 0;                // 4.ª revisión · ORDEN 3 · zancada automática
    let offDmin = 0.266;           // MEJORA 4.1 · banda de flexión del codo
    let offDmax = 0.391;           //   libre: d(65°) / d(105°) de la ley de
                                   //   los cosenos (re-medida por escala)
    /* ORDEN 3 · estado del motor orgánico (todo escalar — cero alloc):
     * intensidad de golpeo suavizada · mezcla de guardia en idle · fases
     * de respiración (0.28 Hz) y balanceo (0.45 Hz) · compensación
     * damped de déficits anatómicos (torso/polo, jamás muñeca) */
    let strokeIntensitySm = 0.5;
    let guardBlend = 0;
    let breathSpinePhase = 0;
    let swayPhase = 0;
    let swayAtten = 1;
    let compYawSm = 0;
    let compPoleYSm = 0;
    let compPoleRoll = 0;          // ORDEN 2.2 · giro del polo alrededor del
                                   // eje hombro→muñeca (pronación extra)
    let poleSuaveIni = false;      // fase 202 · primer frame del polo suave
    /* fase 204 · estados suavizados nuevos (todo escalar — cero alloc):
     * peso de PALMA ARRIBA del saque y mezcla de MIRADA al HMD */
    let servPalmaSm = 0;
    let gazeSm = 0;
    /* fase 204 · corrección PERSISTENTE del ancla del saque: aprende el
     * offset real muñeca→ancla del frame anterior (la palma y los dedos
     * viven: el offset no es constante) — el hold converge a < 10 mm en
     * 2-3 frames y se MANTIENE (la corrección intra-frame se perdía al
     * recalcular el objetivo base cada frame). */
    const servCorr = new THREE.Vector3();

    // Fase B · Tracking VR 3-puntos (preasignado por avatar, cero allocations por frame)
    let prevVrTrack = false;
    let vrStandHeightM = 0;
    let vrCrouchM = 0;
    let vrBodyYaw = 0;
    let vrBodyYawInit = false;
    const _vVrHeadW = new THREE.Vector3();
    const _qVrHeadW = new THREE.Quaternion();
    const _vVrDomPosW = new THREE.Vector3();
    const _qVrDomQ = new THREE.Quaternion();
    const _vVrOffPosW = new THREE.Vector3();
    const _qVrOffQ = new THREE.Quaternion();
    const _vVrHandLineW = new THREE.Vector3();
    const _qOffHandRestInv = new THREE.Quaternion();
    let vrDomPoleIni = false;
    const _vVrDomPoleW = new THREE.Vector3();
    const _vVrDomPoleMeta = new THREE.Vector3();
    const _vVrWristLoc = new THREE.Vector3();
    const _vVrShoulderLoc = new THREE.Vector3();
    let vrOffPoleIni = false;
    const _vVrOffPoleW = new THREE.Vector3();
    const _vVrOffPoleMeta = new THREE.Vector3();
    const _vVrTorsoLoc = new THREE.Vector3();
    const _vVrForeMidW = new THREE.Vector3();
    const _vVrPushW = new THREE.Vector3();
    const _mkVecFilt = () => ({
      init: false,
      x: new THREE.Vector3(),
      dx: new THREE.Vector3(),
      tmp: new THREE.Vector3(),
    });
    const _mkQuatFilt = () => ({
      init: false,
      q: new THREE.Quaternion(),
      qTmp: new THREE.Quaternion(),
      dAng: 0,
    });
    const vrHeadFilt = _mkVecFilt();
    const vrHeadQFilt = _mkQuatFilt();
    const vrDomPosFilt = _mkVecFilt();
    const vrDomQFilt = _mkQuatFilt();
    const vrOffPosFilt = _mkVecFilt();
    const vrOffQFilt = _mkQuatFilt();
    function _oneEuroAlpha(cutoff, dt) {
      const tau = 1 / (2 * Math.PI * Math.max(0.05, cutoff));
      return 1 / (1 + tau / Math.max(1e-4, dt));
    }
    function _oneEuroVec3(st, target, dt, minCutoff, beta, out) {
      if (!st.init) {
        st.x.copy(target);
        st.dx.set(0, 0, 0);
        st.init = true;
        return out.copy(target);
      }
      const d = Math.max(1e-4, dt);
      st.tmp.subVectors(target, st.x).divideScalar(d);
      st.dx.lerp(st.tmp, _oneEuroAlpha(1.0, d));
      const cutoff = minCutoff + beta * st.dx.length();
      st.x.lerp(target, _oneEuroAlpha(cutoff, d));
      return out.copy(st.x);
    }
    function _oneEuroQuat(st, target, dt, minCutoff, beta, out) {
      if (!st.init) {
        st.q.copy(target);
        st.dAng = 0;
        st.init = true;
        return out.copy(target);
      }
      const d = Math.max(1e-4, dt);
      if (st.q.dot(target) < 0) {
        st.qTmp.set(-target.x, -target.y, -target.z, -target.w);
      } else {
        st.qTmp.copy(target);
      }
      const rawVel = st.q.angleTo(st.qTmp) / d;
      st.dAng += (rawVel - st.dAng) * _oneEuroAlpha(1.0, d);
      const cutoff = minCutoff + beta * Math.abs(st.dAng);
      st.q.slerp(st.qTmp, _oneEuroAlpha(cutoff, d));
      return out.copy(st.q);
    }
    function _resetVrTrackingState() {
      vrStandHeightM = 0;
      vrCrouchM = 0;
      vrBodyYaw = 0;
      vrBodyYawInit = false;
      vrHeadFilt.init = false;
      vrHeadQFilt.init = false;
      vrDomPosFilt.init = false;
      vrDomQFilt.init = false;
      vrOffPosFilt.init = false;
      vrOffQFilt.init = false;
      headInit = false;
      hipInit = false;
      objetivoSmIni = false;
      poleSuaveIni = false;
      vrDomPoleIni = false;
      vrOffPoleIni = false;
    }
    /**
     * En modo VR Tracking (C¹ continuo, cero allocations), mantiene muñecas y
     * antebrazos fuera de la cápsula elíptica del pecho/abdomen para evitar
     * penetración de brazos en el tronco.
     */
    function _empujarFueraTorsoVR(vWorld, armSign, minFrontZ) {
      _vVrTorsoLoc.copy(vWorld);
      root.worldToLocal(_vVrTorsoLoc);
      const ly = _vVrTorsoLoc.y;
      if (ly <= 0.68 || ly >= 1.50) return false;
      let vyK = 1;
      if (ly < 0.78) vyK = (ly - 0.68) / 0.10;
      else if (ly > 1.42) vyK = (1.50 - ly) / 0.08;
      if (vyK <= 1e-3) return false;
      const rx = 0.205 + 0.030 * THREE.MathUtils.clamp((ly - 0.90) / 0.45, 0, 1);
      const zc = -0.02;
      const rz = Math.max(0.205, minFrontZ || 0);
      const u = _vVrTorsoLoc.x / rx;
      const dz = _vVrTorsoLoc.z - zc;
      const w = dz / (dz >= 0 ? rz : 0.21);
      const d2 = u * u + w * w;
      if (d2 >= 1.0) return false;
      let tx = _vVrTorsoLoc.x;
      let tz = _vVrTorsoLoc.z;
      if (dz > -0.09) {
        const uClamp = Math.min(0.96, u * u);
        const zLim = zc + rz * Math.sqrt(Math.max(0, 1 - uClamp));
        tz = Math.max(tz, zLim);
        if (Math.abs(u) > 0.82) {
          const sOut = _vVrTorsoLoc.x === 0 ? (armSign || 1) : (_vVrTorsoLoc.x > 0 ? 1 : -1);
          tx = sOut * Math.max(Math.abs(tx), rx * 0.92);
        }
      } else {
        const inv = 1 / Math.max(1e-4, Math.sqrt(d2));
        tx = u * inv * rx;
        tz = zc + w * inv * 0.21;
      }
      _vVrTorsoLoc.x += (tx - _vVrTorsoLoc.x) * vyK;
      _vVrTorsoLoc.z += (tz - _vVrTorsoLoc.z) * vyK;
      root.localToWorld(_vVrTorsoLoc);
      vWorld.copy(_vVrTorsoLoc);
      return true;
    }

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
      // ORDEN 2/4 · muñeca anatómica (antebrazo vs eFinger vivos) y delta
      // de la mano en idle + intensidad/déficits del frame
      munecaDot: 1,                 // dot(dirCodo→Muñeca, dirMuñeca→Middle1)
      munecaAngDeg: 0,              // su ángulo (debe ser < 45° SIEMPRE)
      idleHandAngDeg: -1,           // ángulo de la mano vs neutro en idle (< 22°)
      intensidad: 0.5,              // strokeIntensity del frame
      envAplicadaM: 0,              // 4.ª revisión · ORDEN 2 · envolvente aplicada (m)
      lungeT: 0,                    // 4.ª revisión · ORDEN 3 · zancada (0..1)
      deficitMaxDeg: 0,             // mayor déficit anatómico clampeado (info)
      guardiaMezcla: 0,             // guardBlend (0..1)
      demandaDeg: { tw: 0, fl: 0, dv: 0 },   // ángulos DEMANDADOS pre-clamp
      aplicadoDeg: { tw: 0, fl: 0, dv: 0 },  // ángulos aplicados tras clamp
      demandaTotalDeg: 0,           // fase 203 · exigencia TOTAL de muñeca (< 38°)
      corrFidMm: -1,                // error socket↔agarre tras la corrección
      /* fase 204 · BLOQUE 1/2 · medidas nuevas: codo bajo el hombro,
       * pose activa de la mano izquierda y ancla LeftBallSocket (mundo) */
      codoHombroDxM: 0,             // shoulderW.y − elbowW.y (≥ 0.12 en las 4 poses)
      izqPose: 'rally_relaxed',     // pose activa de la máquina de dedos izq
      leftBallW: new THREE.Vector3(),  // ancla de la bola en la palma izq
      leftBallValid: false,
      palaYAxisY: 1,                // componente Y del eje mango visual (≥ −0.15)
      natYAxisY: 1,                 // yAxis CONSTRUIDA del marco natural (tras guarda)
      torsoYawDeg: 0,               // yaw del torso aplicado (siluetas)
      /* fase 202 · ORDEN 2/3 · medidas nuevas del dueño: el marco MUNDIAL
       * REAL del clon YA renderizado (hijo de PaddleSocket) contra el
       * disco físico (goma < 15 mm · dot normal > 0.94 · dot eje > 0.92)
       * y el codo del torso (lateral ≥ 0.20 m · columna ≥ 0.20 m) */
      clonGomaW: new THREE.Vector3(),     // centro de goma del clon (mundo)
      clonNormalW: new THREE.Vector3(),   // +Z del clon (goma de derecha)
      clonEjeYW: new THREE.Vector3(),     // +Y del clon (mango→hoja)
      clonListo: false,
      codoLatM: -1,                 // codo lateral en torso (×domSign, m)
      codoColM: -1,                 // dist codo→segmento Spine1→Spine2 (m)
      polosFase: -1,                // 0 guardia · 1 derecha · 2 revés · 3 estocada
      vrTrack: false,               // Fase B · modo Tracking VR 3-puntos activo
      crouchM: 0,                   // Fase B · agachado estimado respecto a estatura de pie
    };

    /* ==================================================================
     * fase 204 · BLOQUE A.1 · CONSTRUCTOR del MARCO NATURAL v2 del dueño
     * ------------------------------------------------------------------
     * Construye qPaddleNaturalW anclado EXACTO al disco físico
     * (pBladeW + nForehandW) y deja en _mPaddleWorld el marco de la pala
     * en mundo (T(pGripW)·R(qPaddleNaturalW)) para la inversión matricial
     * M_handTargetWorld = M_paddleWorld ⊗ M_socketLocalInv.
     *
     * FASE 204 · BLOQUE 1.1 · FIN DEL BUCLE DEL «CODO EN JARRA»: el eje
     * +Y de la pala (el roll en el plano de la goma) JAMÁS se deduce del
     * codo resuelto el frame anterior (pBladeW − pElbowPrevW era
     * realimentación positiva: codo que sube → antebrazo que apunta abajo
     * → yAxis colgante → muñeca/IK que arrastran el codo MÁS arriba).
     * La yAxis nace ahora de DOS referencias ESTABLES (sin el codo):
     *   · BASE horneada consistente (modo nativo): el mango del marco
     *     S0 = FA_hoy ⊗ restH ⊗ qSocketInHand proyectado ⊥ zAxis — la
     *     guardia APROBADA por el dueño (el roll vive EN el plano);
     *   · REFERENCIA vRef del dueño: normalize(−domSign·0.55, +0.80,
     *     +0.22) en espacio del torso (root-local), mezclada ≤ 30 % con
     *     hombro→pala SOLO en golpes altos/estirados — la hoja ERGUIDA.
     * La yAxis FINAL = base S0 ROTADA hacia vRef por una ELEVACIÓN
     * CAPADA (LIFT_HOJA_MAX = 0.55 rad): «la muñeca SOSTIENE el marco»
     * (déficit ~0, demanda alcanzable) y la hoja sube progresivamente
     * hacia la diagonal del dueño sin arrebatársela a la anatomía. El
     * torso y el polo compensan el resto (damped). GUARDA DURA
     * anti-pala-colgando al FINAL: yAxis.y ≥ −0.15 salvo remate sobre
     * la cabeza o devolución extrema muy baja. La cara queda EXACTA
     * (zAxis = normal física, dotN = 1.000 — física c04/c05 byte a
     * byte) y el agarre anclado AL MILÍMETRO:
     * pGripW = pBladeW − yAxis·bladeCenterOffsetM REAL medido.
     * Devuelve false si el ctx no trae un disco fiable — el llamador cae
     * al respaldo de fase 202. CERO allocations (todo preasignado).
     * ================================================================== */
    function _marcoNaturalConstruir(ctx, domObj, sockDom) {
      if (!ctx.paddleBladeCenterW || ctx.paddleBladeCenterW.lengthSq() < 1e-4) {
        return false;                    // sin disco fiable: respaldo
      }
      if (!ctx.paddleForehandNormalW ||
          ctx.paddleForehandNormalW.lengthSq() < 0.5) return false;
      /* bladeCenterOffsetM REAL (grip→goma, metros): medido del marco
       * calibrado (|bladeOff| de PADDLE_GEOM) una sola vez y cacheado */
      if (!(_natBladeOffM > 0.05 && _natBladeOffM < 0.3)) {
        _natBladeOffM = distBladeDelMarco(null);
      }
      /* 1 · zAxis = nForehandW — normal forehand del disco físico,
       * NUNCA invertida (hacia la red en derecha, atrás en revés) */
      _vNatZ.copy(ctx.paddleForehandNormalW).normalize();
      /* 2 · REFERENCIA vRef del dueño (root-local → mundo): la hoja
       * ERGUIDA/diagonal que el dueño pide — jamás colgando al suelo. */
      _vNatRef.set(-domObj.sideX * 0.55, 0.80, 0.22).normalize()
        .applyQuaternion(_qRootW);
      /* mezcla ≤ 30 % con hombro→pala SOLO en golpes ALTOS o ESTIRADOS
       * (el brazo acompaña el remate y el estirón sin perder la
       * referencia anatómica en guardia/peloteo medio) */
      if (ctx.targetHandWorld) {
        domObj.arm.getWorldPosition(_vNatShoulderW);
        _vNatArm.copy(ctx.paddleBladeCenterW).sub(_vNatShoulderW);
        if (_vNatArm.lengthSq() > 1e-8) {
          _vNatArm.normalize();
          const altoK = THREE.MathUtils.clamp(
            (ctx.targetHandWorld.y - _vNatShoulderW.y) / 0.30, 0, 1);
          const reachFull = Math.max(0.2, lensDom.upper + lensDom.fore);
          const estiraK = THREE.MathUtils.clamp(
            (_vNatShoulderW.distanceTo(ctx.targetHandWorld) -
              0.84 * reachFull) / 0.12, 0, 1);
          const kMezcla = 0.30 * Math.max(altoK, estiraK);
          if (kMezcla > 1e-4) _vNatRef.lerp(_vNatArm, kMezcla).normalize();
        }
      }
      /* 3 · yRef = vRef proyectado ⊥ zAxis (el roll vive EN el plano) +
       * GUARDA DURA anti-pala-colgando sobre la REFERENCIA (yRef.y ≥
       * −0.15 salvo remate sobre la cabeza o devolución extrema baja). */
      _vNatUp.set(0, 1, 0).applyQuaternion(_qRootW);   // +Y del torso
      const remateAlto = ctx.strokeType === 'smash' && ctx.targetHandWorld &&
        ctx.targetHandWorld.y > _vNatShoulderW.y + 0.05;
      const bolaExtremaBaja = Boolean(ctx.ballPosWorld &&
        ctx.ballPosWorld.y < (ctx.tableTopY ?? 0.76) + 0.08);
      _vNatProj.copy(_vNatRef).addScaledVector(_vNatZ,
        -_vNatRef.dot(_vNatZ));
      if (_vNatProj.lengthSq() > 1e-8) {
        _vNatProj.normalize();
        if (!remateAlto && !bolaExtremaBaja && _vNatProj.y < -0.15) {
          _vNatUp.addScaledVector(_vNatZ, -_vNatUp.dot(_vNatZ));
          if (_vNatUp.lengthSq() > 1e-6) {
            _vNatUp.normalize();
            let loG = 0, hiG = 1;
            for (let itG = 0; itG < 6; itG++) {
              const midG = (loG + hiG) * 0.5;
              _vNatMix.copy(_vNatProj).lerp(_vNatUp, midG);
              if (_vNatMix.lengthSq() < 1e-10) { loG = midG; continue; }
              _vNatMix.normalize();
              if (_vNatMix.y >= -0.15) hiG = midG; else loG = midG;
            }
            _vNatProj.lerp(_vNatUp, hiG).normalize();
          }
        }
      } else {
        _vNatProj.copy(_vNatUp).addScaledVector(_vNatZ,
          -_vNatUp.dot(_vNatZ));
        if (_vNatProj.lengthSq() < 1e-8) return false;
        _vNatProj.normalize();
      }
      /* 4 · yAxis FINAL = yRef (la referencia erguida del dueño, ya con
       * la guarda dura) en AMBOS caminos (nativo y legacy) — literal del
       * espec. La demanda de muñeca que exige la rotación la absorben
       * las capas existentes (pronación 70/30, techo de la mano) y el
       * PLANO DEL BRAZO con la compensación PERSISTENTE compPoleRoll
       * (alimentada por el componente de la demanda alrededor del eje
       * hombro→muñeca — canal que existía y estaba muerto): la
       * orientación natural de la mano CONVERGE hacia el marco del dueño
       * y la hoja deja de colgar sin gastar muñeca. */
      if (_vNatProj.lengthSq() < 1e-8) return false;   // degenerado total
      _vNatProj.normalize();
      /* fase 204 · el yAxis CONSTRUIDO (tras la guarda) sale expuesto
       * para el assert duro del dueño: ≥ −0.15 salvo excepciones */
      ultimaPose.natYAxisY = +_vNatProj.y.toFixed(3);
      /* 6 · base ortonormal DERECHA (x = y×z) → qPaddleNaturalW */
      _vNatX.crossVectors(_vNatProj, _vNatZ).normalize();
      _mPaddleNaturalM.makeBasis(_vNatX, _vNatProj, _vNatZ);
      _qPaddleNaturalW.setFromRotationMatrix(_mPaddleNaturalM);
      /* 7 · AGARRE anclado AL MILÍMETRO: pGripW = pBladeW − yAxis·offset
       * (el centro de la goma física queda FIJO — girar alrededor de
       * nForehandW no mueve la física) */
      _vNatGripW.copy(ctx.paddleBladeCenterW)
        .addScaledVector(_vNatProj, -_natBladeOffM);
      _mPaddleWorld.makeRotationFromQuaternion(_qPaddleNaturalW);
      _mPaddleWorld.setPosition(_vNatGripW.x, _vNatGripW.y, _vNatGripW.z);
      return true;
    }

    /* Ola 1 · CPU: actualización selectiva por cadena de huesos (cero allocations
     * por frame, evita recorrer los ~65 huesos y ~30 falanges en cada iteración IK). */
    function updateNodeWorld(node) {
      if (!node) return;
      node.updateMatrix();
      if (node.parent) node.matrixWorld.multiplyMatrices(node.parent.matrixWorld, node.matrix);
      else node.matrixWorld.copy(node.matrix);
    }
    function updateBoneChain(chain) {
      for (let i = 0; i < chain.length; i++) updateNodeWorld(chain[i]);
    }
    function _collectAncestors(leaf, stopNode) {
      const path = [];
      let cur = leaf;
      while (cur) {
        path.push(cur);
        if (cur === stopNode) break;
        cur = cur.parent;
      }
      path.reverse();
      return path;
    }
    function _mergeChains(leaves, stopNode) {
      const seen = new Set();
      const out = [];
      for (let i = 0; i < leaves.length; i++) {
        const lf = leaves[i];
        if (!lf) continue;
        const p = _collectAncestors(lf, stopNode);
        for (let j = 0; j < p.length; j++) {
          const n = p[j];
          if (!seen.has(n)) {
            seen.add(n);
            out.push(n);
          }
        }
      }
      return out;
    }
    let _chainDomArm = [];
    let _chainDomHand = [];
    let _chainOffArm = [];
    let _chainOffHand = [];
    let _chainHead = [];
    let _chainTorsoToArms = [];
    let _chainLegs = [];
    const _allBones = [];
    root.traverse((o) => { if (o.isBone) _allBones.push(o); });
    function _rebuildPerfChains() {
      const domC = getArmChain(true);
      const offC = getArmChain(false);
      const sockG = (socketDomActual && socketDomActual.grupo) || null;
      _chainDomArm = _mergeChains(
        [domC.arm, domC.foreArm, domC.hand, sockG, palaClonVisual],
        domC.arm || root
      );
      _chainDomHand = _mergeChains(
        [domC.hand, sockG, palaClonVisual],
        domC.hand || root
      );
      _chainOffArm = _mergeChains(
        [offC.arm, offC.foreArm, offC.hand, leftBallSocket, leftPalmMocapSocket],
        offC.arm || root
      );
      _chainOffHand = _mergeChains(
        [offC.hand, leftBallSocket, leftPalmMocapSocket],
        offC.hand || root
      );
      _chainHead = _mergeChains(
        [bones['mixamorig:Neck'], bones['mixamorig:Head']],
        bones['mixamorig:Neck'] || bones['mixamorig:Head'] || root
      );
      _chainTorsoToArms = _mergeChains(
        [
          bones['mixamorig:Hips'],
          bones['mixamorig:Spine'],
          bones['mixamorig:Spine1'],
          bones['mixamorig:Spine2'],
          bones['mixamorig:Neck'],
          bones['mixamorig:Head'],
          domC.shoulder, domC.arm, domC.foreArm, domC.hand, sockG, palaClonVisual,
          offC.shoulder, offC.arm, offC.foreArm, offC.hand, leftBallSocket, leftPalmMocapSocket,
        ],
        bones['mixamorig:Hips'] || root
      );
      _chainLegs = _mergeChains(
        [
          bones['mixamorig:LeftToe_End'] || bones['mixamorig:LeftToeBase'] || bones['mixamorig:LeftFoot'],
          bones['mixamorig:RightToe_End'] || bones['mixamorig:RightToeBase'] || bones['mixamorig:RightFoot'],
        ],
        bones['mixamorig:Hips'] || root
      );
    }
    _rebuildPerfChains();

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
      const _savedParent = root.parent;
      if (_savedParent) root.parent = null;
      try {
      const cDt = Math.min(Math.max(dt || 0.016, 0.001), 0.05);
      const vrTrack = Boolean(ctx.vrTrackActive);
      if (vrTrack && !prevVrTrack) {
        const bNames = Object.keys(restQuats);
        for (let bi = 0; bi < bNames.length; bi++) {
          const bk = bNames[bi];
          if (bones[bk]) bones[bk].quaternion.copy(restQuats[bk]);
        }
        if (hipsBindPos && bones['mixamorig:Hips']) {
          bones['mixamorig:Hips'].position.copy(hipsBindPos);
        }
        _resetVrTrackingState();
      } else if (!vrTrack && prevVrTrack) {
        headInit = false;
        hipInit = false;
        objetivoSmIni = false;
        poleSuaveIni = false;
        vrCrouchM = 0;
        if (_mcMixer) mocapAIdle();
      }
      if (!vrTrack) {
        actualizarMocap(cDt, ctx);   // FASE 205 · capa base mocap (si hay mixer)
      }
      /* F205 · REGLA 4 · PROPIEDAD DE HUESOS: con el mixer vivo los 5 clips
       * son la ÚNICA capa que escribe Hips, Spine*, brazos, manos, Neck y
       * Head — el idle LoopRepeat SIEMPRE está sonando, así que “el mixer
       * está reproduciendo un clip” es permanente mientras haya clips
       * cargados. Todo el IK procedimental de huesos (columna, brazos,
       * palma, dedos, cabeza) se SALTA: sin mixer (clips no llegados) la
       * fase 204 manda byte a byte como siempre. El ROOT (Group) y la
       * pala visual siguen siendo del juego: footwork, saque y
       * micro-corrección de impacto no tocan huesos. */
      const mcCuerpo = Boolean(_mcMixer) && !vrTrack;
      breathPhase += cDt * 2.1;
      /* ORDEN 3 · micro-vida: respiración del tronco (FASE 204 · 0.25 Hz
       * con 1.5° en Spine2) y balanceo lateral de peso (0.45 Hz), fases
       * propias e independientes */
      breathSpinePhase += cDt * (Math.PI * 2 * 0.25);
      swayPhase += cDt * (Math.PI * 2 * 0.45);

      /* ORDEN 3.2 · cadena cinética ESCALADA POR VELOCIDAD:
       * strokeIntensity = clamp((ctx.shotSpeedMs || 5)/13, 0.25, 1.0)
       * (velocidad estimada de la pala/bola que aporta el puente c12) */
      const intensidad = THREE.MathUtils.clamp(
        ((ctx.shotSpeedMs || 5) / 13), 0.25, 1.0);
      strokeIntensitySm = THREE.MathUtils.damp(strokeIntensitySm, intensidad, 6, cDt);
      ultimaPose.intensidad = +strokeIntensitySm.toFixed(3);
      ultimaPose.guardiaMezcla = +guardBlend.toFixed(3);

      const side = ctx.sideSign >= 0 ? 1 : -1;
      sideSignLast = side;

      if (vrTrack) {
        if (ctx.remoteHeadWorld) {
          _oneEuroVec3(vrHeadFilt, ctx.remoteHeadWorld, cDt, 1.6, 2.0, _vVrHeadW);
        } else {
          _vVrHeadW.set(0, ctx.hmdHeightM || 1.65, ctx.tableCenterZ + side * (ctx.tableHalfLength + 0.35));
        }
        if (ctx.remoteHeadQuat) {
          _oneEuroQuat(vrHeadQFilt, ctx.remoteHeadQuat, cDt, 2.0, 1.5, _qVrHeadW);
        } else {
          _qVrHeadW.set(0, side > 0 ? 1 : 0, 0, side > 0 ? 0 : 1);
        }
        const topHeadY = _vVrHeadW.y + 0.11;
        if (vrStandHeightM <= 0) {
          vrStandHeightM = THREE.MathUtils.clamp(Math.max(topHeadY, 1.45), 1.35, 2.15);
        } else if (topHeadY > vrStandHeightM) {
          vrStandHeightM = THREE.MathUtils.damp(
            vrStandHeightM, THREE.MathUtils.clamp(topHeadY, 1.35, 2.15), 1.5, cDt);
        }
        setSubjectHeightMeters(vrStandHeightM);
        vrCrouchM = THREE.MathUtils.clamp(vrStandHeightM - topHeadY, 0, 0.45);
      } else {
        vrCrouchM = 0;
        if (ctx.hmdHeightM) {
          setSubjectHeightMeters(ctx.hmdHeightM);
        }
      }
      medirCadenasSiCambiaEscala();

      lastTableCenterZ = ctx.tableCenterZ ?? -1.6;
      lastTableHalfL = ctx.tableHalfLength ?? 1.37;
      lastTableHalfW = ctx.tableHalfWidth ?? 0.7625;
      const tableTopY = ctx.tableTopY ?? 0.76;
      lastTableTopY = tableTopY;
      const baseBackZ =
        ctx.tableCenterZ + side * (ctx.tableHalfLength + preset.stanceBackOffsetM);

      // ORDEN 1 · orientación base hacia la mesa: extremo lejano (side −1)
      // mira a +Z; extremo cercano (side +1) mira a −Z. El GLB mira a +Z
      // nativo (holder a identidad) — pecho/cara SIEMPRE a mesa y jugador.
      if (!vrTrack) {
        root.rotation.set(0, side > 0 ? Math.PI : 0, 0);
      } else {
        _vLocalTmp.set(0, 0, 1).applyQuaternion(_qVrHeadW);
        const headYawRel = Math.atan2(_vLocalTmp.x * (-side), _vLocalTmp.z * (-side));
        let targetBodyYaw = headYawRel;
        if (ctx.remoteOffHandValid && ctx.remoteOffHandWorld && ctx.targetHandWorld) {
          if (handedness === 'left') {
            _vVrHandLineW.subVectors(ctx.targetHandWorld, ctx.remoteOffHandWorld);
          } else {
            _vVrHandLineW.subVectors(ctx.remoteOffHandWorld, ctx.targetHandWorld);
          }
          const sepH = Math.hypot(_vVrHandLineW.x, _vVrHandLineW.z);
          if (sepH > 0.25) {
            let handsYawRel = Math.atan2(-_vVrHandLineW.z * (-side), _vVrHandLineW.x * (-side));
            let diffHY = handsYawRel - headYawRel;
            while (diffHY > Math.PI) diffHY -= Math.PI * 2;
            while (diffHY < -Math.PI) diffHY += Math.PI * 2;
            diffHY = THREE.MathUtils.clamp(diffHY, -0.55, 0.55);
            targetBodyYaw = headYawRel + 0.35 * diffHY;
          }
        }
        targetBodyYaw = THREE.MathUtils.clamp(targetBodyYaw, -0.95, 0.95);
        if (!vrBodyYawInit) {
          vrBodyYaw = targetBodyYaw;
          vrBodyYawInit = true;
        } else {
          vrBodyYaw = THREE.MathUtils.damp(vrBodyYaw, targetBodyYaw, 7.0, cDt);
        }
        root.rotation.set(0, (side > 0 ? Math.PI : 0) + vrBodyYaw, 0);
      }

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
      /* 4.ª revisión · ORDEN 3 · ZANCADA AUTOMÁTICA (lungeT ∈ [0..1],
       * damp λ8): bola CORTA y baja sobre el PROPIO campo (cerca de la
       * red, dentro del tablero con margen) → la cadera ENTRA hacia la
       * mesa (perímetro 0.24 → 0.10 m), kneeDip hasta −0.14 m, torso
       * inclinado hasta 0.82 rad y el brazo alcanza ~1.05 m con la
       * persecución ampliada. Sin bola corta → lungeGoal 0 (pared U). */
      let lungeGoal = 0;
      if (ctx.ballPosWorld && ctx.targetHandWorld) {
        const profBola = side * (ctx.ballPosWorld.z - ctx.tableCenterZ) /
          Math.max(0.001, ctx.tableHalfLength);   // 0 en la red → 1 borde propio
        const bolaCorta = profBola > 0.02 && profBola < 0.48 &&
          ctx.ballPosWorld.y < tableTopY + 0.30 &&
          Math.abs(ctx.ballPosWorld.x - (ctx.tableCenterX ?? 0)) <=
            ctx.tableHalfWidth + 0.30;
        if (bolaCorta) {
          lungeGoal = THREE.MathUtils.clamp(1 - profBola / 0.48, 0, 1);
        }
      }
      lungeT = THREE.MathUtils.damp(lungeT, lungeGoal, 8, cDt);

      let lungeReachGoal = 0;
      let latSideK = 0;
      let desiredX = 0;
      let desiredZ = baseBackZ;
      const targetFootW = (!vrTrack && ctx.predictValid && ctx.predictPosWorld)
        ? ctx.predictPosWorld
        : ((_mcHitHoldT > 0) ? _mcLastTargetW : null);
      if (vrTrack) {
        desiredX = THREE.MathUtils.clamp(
          _vVrHeadW.x,
          -(ctx.tableHalfWidth + 1.15),
          ctx.tableHalfWidth + 1.15
        );
        desiredZ = _vVrHeadW.z + side * (0.11 + vrCrouchM * 0.28);
      } else if (mcCuerpo && targetFootW) {
        let metaF = (_mcActivo && _mcMeta[_mcActivo] && _mcMeta[_mcActivo].role === 'stroke')
          ? _mcMeta[_mcActivo] : null;
        if (!metaF && ctx.predictValid && ctx.predictPosWorld) {
          const elegidoF = mocapElegirGolpe(ctx.predictPosWorld, ctx.shotSpeedMs || 5, ctx.predictT);
          metaF = _mcMeta[elegidoF] || null;
        }
        const expReves = (targetFootW.x - smoothHipX) * (-side) > 0.06;
        const rawOffX = metaF ? metaF.impactLocal.x : (expReves ? -0.08 : -0.58);
        const rawOffZ = metaF ? metaF.impactLocal.z : 0.45;
        const offX = rawOffX * (-side);
        const offZ = Math.max(0.26, rawOffZ);
        const predDepthFromCenter = side * (targetFootW.z - ctx.tableCenterZ);
        const metaHasEstirada = Boolean(metaF && Array.isArray(metaF.tags) && metaF.tags.indexOf('estirada') >= 0);
        const keepEndlineEst = metaHasEstirada && Math.abs(targetFootW.x) <= 0.82 && predDepthFromCenter >= 0.35;
        const tLatX = keepEndlineEst ? 0 : THREE.MathUtils.clamp((Math.abs(targetFootW.x) - 0.52) / 0.12, 0, 1);
        const tLatZ = keepEndlineEst ? 0 : THREE.MathUtils.clamp(((ctx.tableHalfLength - 0.28) - predDepthFromCenter) / 0.24, 0, 1);
        latSideK = (tLatX * tLatX * (3 - 2 * tLatX)) * (tLatZ * tLatZ * (3 - 2 * tLatZ));
        const idealHipX = THREE.MathUtils.clamp(
          targetFootW.x - offX,
          -(ctx.tableHalfWidth + 0.90),
          ctx.tableHalfWidth + 0.90
        );
        const bandX = 0.09 * (1 - latSideK);
        const dxBand = idealHipX - smoothHipX;
        desiredX = (!hipInit || Math.abs(dxBand) > bandX)
          ? (hipInit ? (idealHipX - Math.sign(dxBand) * bandX) : idealHipX)
          : smoothHipX;
        if (latSideK > 0.01) {
          const sideSignLat = targetFootW.x >= 0 ? 1 : -1;
          const sideTargetX = sideSignLat * Math.max(Math.abs(desiredX), ctx.tableHalfWidth + 0.30);
          desiredX = THREE.MathUtils.lerp(desiredX, sideTargetX, latSideK);
          const zBase = ctx.tableCenterZ + side * Math.max(ctx.tableHalfLength + 0.22, predDepthFromCenter + offZ);
          const zSide = ctx.tableCenterZ + side * Math.max(0.28, predDepthFromCenter + Math.min(offZ, 0.36));
          desiredZ = THREE.MathUtils.lerp(zBase, zSide, latSideK);
        } else {
          desiredZ = ctx.tableCenterZ + side * Math.max(
            ctx.tableHalfLength + 0.22,
            predDepthFromCenter + offZ
          );
          const dFwdEst = targetFootW.z - desiredZ;
          const zOverflow = Math.abs(dFwdEst) - offZ;
          if (zOverflow > 0.04) {
            const kShort = THREE.MathUtils.clamp((zOverflow - 0.04) / 0.24, 0, 1);
            const xAlignDom = targetFootW.x - domSideX * (-side) * 0.15;
            desiredX = THREE.MathUtils.lerp(desiredX, xAlignDom, kShort * 0.72);
            const shEstX = desiredX + domSideX * (-side) * 0.15;
            const dLatEst = targetFootW.x - shEstX;
            if (Math.abs(dLatEst) > 0.05) {
              const maxLatAllow = Math.sqrt(Math.max(0.01, 0.56 * 0.56 - Math.min(0.54, Math.abs(dFwdEst)) * Math.min(0.54, Math.abs(dFwdEst))));
              const latNeed = Math.abs(dLatEst) - maxLatAllow;
              if (latNeed > 0) {
                desiredX += Math.sign(dLatEst) * latNeed * kShort;
              }
            }
          }
        }
      } else if (mcCuerpo) {
        desiredX = 0.14 * (-side);
        desiredZ = baseBackZ;
      } else if (ctx.targetHandWorld) {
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
        /* 4.ª revisión · ORDEN 3 · PERÍMETRO DE CADERA EN "U": la pared
         * plana de 0.24 m ENVUELVE las esquinas (cede 0.20 m cuando la
         * cadera sale al costado del tablero — wrapK) y CEDE con la
         * zancada (lungeT → pared mínima 0.10 m). El término de la pala
         * (+0.26) se relaja a la mitad en zancada profunda (el torso se
         * inclina y el brazo estira: la cadera no persigue tanto). */
        const wrapK = THREE.MathUtils.clamp(
          (Math.abs(desiredX) - ctx.tableHalfWidth) / U_WRAP_ANCHO, 0, 1);
        /* fase 329 · el suelo vuelve a ser la pared de zancada (pre-325):
         * la cadera vuelve a PERSEGUIR la pala — la regla del dueño la
         * sostiene el clamp de pies de la guardia, no el margen. */
        const margenU = Math.max(LUNGE_PARED_M,
          0.24 - U_WRAP_M * wrapK - (0.24 - LUNGE_PARED_M) * lungeT);
        const desiredDepthFromCenter = Math.max(
          ctx.tableHalfLength + margenU,
          paddleDepthFromCenter + 0.26 * (1 - 0.5 * lungeT)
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
        // · 4.ª revisión · ORDEN 3: la ZANCADA amplía la persecución
        // (0.76 → 0.88 del alcance) — el brazo estira hasta ~1.05 m
        /* fase 202 · la persecución acerca la cadera hasta que el agarre
         * quede DENTRO del radio con holgura para que el CODO DOBLE — un
         * brazo estirado deja la orientación de la mano sin ejes (el
         * antebrazo y el hombro→muñeca se vuelven paralelos y el swing de
         * la muñeca no tiene canal). 0.76 → 0.66 de (L1+L2). */
        const reachPurs = (lensDom.upper + lensDom.fore) *
          (0.66 + LUNGE_PERSEC * lungeT);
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

      /* fase 204 · BLOQUE 2.3 · PASO DEL SACADOR: durante el hold/toss del
       * saque rival la cadera se coloca DETRÁS de la bola del juego
       * (aiServeSpot — junto a la mano derecha del asset) para que la mano
       * IZQUIERDA alcance la bola en la palma: el servidor real da ese paso
       * natural hacia su bola. La física c04 queda byte a byte (sólo
       * cambia dónde para el cuerpo). */
      const stServFoot = ctx.serveStage || 'none';
      if (mcCuerpo && (stServFoot === 'hold' || stServFoot === 'toss' || stServFoot === 'strike') && ctx.serveSpotW) {
        const sMeta = (_mcActivo && _mcMeta[_mcActivo] && _mcMeta[_mcActivo].role === 'serve')
          ? _mcMeta[_mcActivo]
          : (_mcServeIds.length ? _mcMeta[_mcServeIds[0]] : null);
        const sOffX = sMeta ? sMeta.impactLocal.x : -0.20;
        const sEffZ = sMeta
          ? Math.max(sMeta.impactLocal.z + (sMeta.serveStrikeShiftZ || 0), sMeta.releaseLocal.z + 0.04)
          : 0.50;
        const strikeZ = ctx.tableCenterZ + side * (ctx.tableHalfLength + 0.16);
        desiredX = THREE.MathUtils.clamp(
          ctx.serveSpotW.x - sOffX * (-side),
          -(ctx.tableHalfWidth + 0.65), ctx.tableHalfWidth + 0.65);
        desiredZ = strikeZ + side * Math.max(0.25, sEffZ);
      } else if (!mcCuerpo && (stServFoot === 'hold' || stServFoot === 'toss') && ctx.serveSpotW) {
        desiredX = THREE.MathUtils.clamp(
          ctx.serveSpotW.x + domSideX * 0.10,
          -(ctx.tableHalfWidth + 0.45), ctx.tableHalfWidth + 0.45);
        desiredZ = ctx.serveSpotW.z + side * 0.14;
      }

      // MARGEN DURO del dueño (ORDEN 4): cadera a ≥ 0.22 m tras el borde
      // · 4.ª revisión · ORDEN 3: el margen CEDE con la zancada (0.22 →
      // 0.10 m) — el perímetro en U con la bola corta
      const actMetaU = (_mcActivo && _mcMeta[_mcActivo]) ? _mcMeta[_mcActivo] : null;
      const actHasEstiradaU = Boolean(actMetaU && Array.isArray(actMetaU.tags) && actMetaU.tags.indexOf('estirada') >= 0);
      const allowSideU = mcCuerpo && Boolean(targetFootW) && !actHasEstiradaU &&
        (side * (targetFootW.z - ctx.tableCenterZ) < ctx.tableHalfLength - 0.10) &&
        Math.abs(targetFootW.x) > 0.48;
      const sideClearK = allowSideU
        ? THREE.MathUtils.clamp((Math.abs(smoothHipX) - (ctx.tableHalfWidth + 0.40)) / 0.10, 0, 1)
        : 0;
      const sideClearSmooth = sideClearK * sideClearK * (3 - 2 * sideClearK);
      const hipFwdClip = (actMetaU && actMetaU.hipForwardAtImpact > 0.20) ? actMetaU.hipForwardAtImpact : 0;
      /* fase 329 · suelos pre-325 restaurados (la cadera sigue a la pala):
       * mocap base 0.22 (la invasión de pies la frena el clamp de la
       * guardia, no el margen) · VR-track mild 0.34 (la guardia es el
       * cinturón, como decía la propia nota de fase 326) · resto pared de
       * zancada LUNGE_PARED_M. */
      const baseMinDepth = ctx.tableHalfLength +
        Math.max(0.22, hipFwdClip + 0.08);
      const minDepthU = vrTrack
        ? ctx.tableHalfLength + 0.34
        : (mcCuerpo
          ? THREE.MathUtils.lerp(baseMinDepth, 0.28, sideClearSmooth)
          : Math.max(LUNGE_PARED_M, 0.22 - 0.12 * lungeT) +
            ctx.tableHalfLength);
      const zLim = ctx.tableCenterZ + side * minDepthU;
      if (side < 0) desiredZ = Math.min(desiredZ, zLim);
      else desiredZ = Math.max(desiredZ, zLim);
      const maxLatX = vrTrack ? (ctx.tableHalfWidth + 1.15)
        : (mcCuerpo ? (ctx.tableHalfWidth + 0.95) : (ctx.tableHalfWidth + 0.45));
      desiredX = THREE.MathUtils.clamp(desiredX, -maxLatX, maxLatX);
      if (mcCuerpo && hipInit && side * (smoothHipZ - ctx.tableCenterZ) < ctx.tableHalfLength + 0.21) {
        const minSideClr = ctx.tableHalfWidth + 0.46;
        if (Math.abs(desiredX) < minSideClr) {
          desiredX = (smoothHipX >= 0 ? 1 : -1) * minSideClr;
        }
      }
      if (mcCuerpo && targetFootW && sideClearSmooth < 0.45 && stServFoot === 'none') {
        const reachNeedZ = Math.abs(targetFootW.z - smoothHipZ) - 0.64;
        lungeReachGoal = THREE.MathUtils.clamp(reachNeedZ / 0.30, 0, 1);
      }
      _mcLungeReachSm = mcCuerpo ? THREE.MathUtils.damp(_mcLungeReachSm, lungeReachGoal, 10, cDt) : 0;

      /* MEJORA 1.3 + ORDEN 3.2 · MICRO-FLEXIÓN VERTICAL ORGÁNICA (rodillas,
       * sin mover los pies) ESCALADA POR INTENSIDAD: agacha cuando la
       * bola/pala baja cerca de tableTopY o en la preparación (carga
       * profunda −0.05 m en el ataque, −0.015 m en un push) y se eleva
       * al acelerar un drive/smash. Banda del dueño [−0.055, +0.020] m,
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
        // ORDEN 3.2 · carga proporcional: −0.015 (push) … −0.05 (smash)
        dipT = -(0.015 + 0.035 * strokeIntensitySm);
      } else if (faseDip === 'swing' &&
          (ctx.strokeType === 'drive' || ctx.strokeType === 'smash')) {
        dipT = 0.015;                  // ORDEN 4.2 · leve elevación en drive/smash
      }
      dipT = THREE.MathUtils.clamp(dipT, -0.055, 0.020);
      /* 4.ª revisión · ORDEN 3 · kneeDip de la ZANCADA: hasta −0.14 m
       * total (−0.05 de carga + −0.09 de zancada) — la cadera baja de
       * verdad al entrar hacia la mesa */
      dipT -= LUNGE_KNEE_M * lungeT;
      if (mcCuerpo) dipT = -0.10 * _mcLungeReachSm;   // agachado sutil en bolas cortas
      dipT = THREE.MathUtils.clamp(dipT, -0.14, 0.020);
      if (vrTrack) {
        dipT = THREE.MathUtils.clamp(-vrCrouchM * 0.78, -0.40, 0.03);
        smoothDipY = THREE.MathUtils.damp(smoothDipY, dipT, 12, cDt);
      } else {
        smoothDipY = THREE.MathUtils.damp(smoothDipY, dipT, 9, cDt);
      }

      if (!hipInit) {
        // 1.er tick: ASIENTA la base directamente (sin damp desde el origen)
        smoothHipX = desiredX;
        smoothHipZ = desiredZ;
        hipInit = true;
      } else if (vrTrack) {
        smoothHipX = THREE.MathUtils.damp(smoothHipX, desiredX, 22, cDt);
        smoothHipZ = THREE.MathUtils.damp(smoothHipZ, desiredZ, 22, cDt);
      } else if (mcCuerpo) {
        const inCalmRec = !targetFootW && stServFoot === 'none';
        const hipLam = inCalmRec ? 3.2 : (latSideK > 0.15 ? 10.5 : 6.2);
        const nextX = THREE.MathUtils.damp(smoothHipX, desiredX, hipLam, cDt);
        const nextZ = THREE.MathUtils.damp(smoothHipZ, desiredZ, hipLam, cDt);
        const maxFootSpd = inCalmRec ? 1.45 : (stServFoot !== 'none' ? 2.1 : (latSideK > 0.15 ? 3.85 : 2.75));
        const stepX = nextX - smoothHipX;
        const stepZ = nextZ - smoothHipZ;
        const stepLen = Math.hypot(stepX, stepZ);
        const maxStep = maxFootSpd * cDt;
        if (stepLen > maxStep && stepLen > 1e-6) {
          const sc = maxStep / stepLen;
          smoothHipX += stepX * sc;
          smoothHipZ += stepZ * sc;
        } else {
          smoothHipX = nextX;
          smoothHipZ = nextZ;
        }
      } else {
        // 4.ª revisión · ORDEN 2 · τ por CAPAS: la CADERA se asienta a
        // 95 ms (λ ≈ 10.5) — el peso del cuerpo va DETRÁS de la cadena
        // (capa lenta); el torso (55 ms) y el brazo (18/75 ms) son más
        // rápidos que la cadera, como la cadena cinética real
        smoothHipX = THREE.MathUtils.damp(smoothHipX, desiredX,
          1 / TAU_CADERA, cDt);
        smoothHipZ = THREE.MathUtils.damp(smoothHipZ, desiredZ,
          1 / TAU_CADERA, cDt);
      }

      /* ORDEN 3.1 · MICRO-VIDA EN GUARDIA: balanceo lateral de peso en la
       * cadera (0.45 Hz, ±0.012 m) que se ATENÚA a 0 en cuanto entra en
       * prepare/swing (damp λ6) — el jugador vivo nunca está quieto. */
      swayAtten = THREE.MathUtils.damp(swayAtten,
        (faseDip === 'idle') ? 1 : 0, 6, cDt);
      const swayX = vrTrack ? 0 : (Math.sin(swayPhase) * 0.012 * swayAtten * _mcVidaK);

      const targetYawOff = (mcCuerpo && targetFootW && sideClearSmooth > 0.05)
        ? THREE.MathUtils.clamp(-Math.sign(smoothHipX) * (-side) * 0.46 * sideClearSmooth, -0.50, 0.50)
        : 0;
      _mcSideYawSm = mcCuerpo ? THREE.MathUtils.damp(_mcSideYawSm, targetYawOff, 9, cDt) : 0;
      if (mcCuerpo) root.rotation.set(0, (side > 0 ? Math.PI : 0) + _mcSideYawSm, 0);
      root.position.set(smoothHipX + swayX, smoothDipY, smoothHipZ);
      root.updateMatrixWorld(true);
      root.getWorldQuaternion(_qRootW);
      _mcCorrigeImpacto(cDt, ctx);   // FASE 205 · BLOQUE 2.3 (tras footwork)
      if (mcCuerpo) {
        _mcOrganicoCuerpo(cDt, ctx);       // micro-vida + inercia en torso/hombros antes del IK
        _mcImpactReach(cDt, ctx);          // deformación aditiva hacia contacto sin glitch post-impacto
        _mcServeClearTorso(ctx);           // evita que la pala atraviese el torso en preparación de saque
        _mcSuavizarBrazoDom(cDt);          // limitador angular anti-latigazo post-IK
        _mcServeHoldLeftArm(ctx);          // avance + empuje ascendente realista en saque
        _mcOffHandCounterbalance(cDt, ctx); // brazo libre vivo (contrabalanceo en peloteo/idle)
        _mcHeadGaze(cDt, ctx);             // mirada viva sobre Neck/Head (bola vs HMD VR)
        _mcOrganicoCabezaYLibre(cDt, ctx); // inercia suave en cuello, cabeza y brazo libre
      } else {
        _mcPrevDomIni = false;
        _mcOffBalIni = false;
        _mcGazeIni = false;
        _mcOrgInit = false;
      }
      _qRootInvW.copy(_qRootW).invert();

      /* ORDEN 2.3 · el clon de la pala montado en el socket sigue la
       * escala del holder (factorEscala medido del rig — fase 202) y el
       * socket NATIVO re-compone su matInv (sin allocs) si cambió S */
      if (socketDomActual && socketDomActual.nativo &&
          Math.abs(modelHolder.scale.x - socketDomActual.escala) > 1e-6) {
        const sockN = socketDomActual;
        const sN = Math.max(1e-6, modelHolder.scale.x);
        _mSocketRe.makeRotationFromQuaternion(sockN.qSocketInHand);
        _mSocketRe.setPosition(
          sockN.vOffsetM.x * (sN / sockN.escala),
          sockN.vOffsetM.y * (sN / sockN.escala),
          sockN.vOffsetM.z * (sN / sockN.escala));
        sockN.matInv.copy(_mSocketRe).invert();
        sockN.escala = sN;
      }
      if (palaClonVisual && Math.abs(modelHolder.scale.x - palaClonEscala) > 1e-6) {
        palaClonVisual.scale.setScalar(
          1 / Math.max(1e-6, modelHolder.scale.x * montaje.factorEscala));
        palaClonEscala = modelHolder.scale.x;
      }

      if (!mcCuerpo) {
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
          /* ============================================================
           * fase 203 · BLOQUE A.1 (literal del dueño) · MARCO NATURAL
           * ALCANZABLE qPaddleNaturalW anclado EXACTO a pBladeW y
           * nForehandW — fin del hack Y-180 y de los 128° de muñeca:
           *   · zAxis = normalize(nForehandW): normal de cara forehand
           *     del disco físico — hacia la red en derecha, hacia atrás
           *     en revés; NUNCA invertida (dotN físico = 1.000, la
           *     física c04/c05 queda byte a byte: girar la pala alrededor
           *     de nForehandW no mueve ni el centro de la goma ni la
           *     normal);
           *   · vArm = normalize(pBladeW − ancla): dirección natural del
           *     brazo hacia la pala. Primera pasada: pShoulderW con sesgo
           *     suave hacia el codo abierto; con codo resuelto del frame
           *     anterior (1 micro-iteración, retardo de 1 frame) el ancla
           *     ES el codo — yAxis sigue la línea real del antebrazo;
           *   · vProj = vArm − zAxis·dot(vArm, zAxis): proyección sobre
           *     el plano PERPENDICULAR a la normal (el plano de la goma);
           *   · si |vProj| < 0.15 (brazo casi colineal a la normal):
           *     mezcla suave con el fallback lateral-arriba del dueño
           *     normalize(−domSign·0.65, 0.76, 0) proyectado sobre ⊥
           *     zAxis — sin giros bruscos;
           *   · yAxis = normalize(vProj) · xAxis = cross(+Y, +Z) · base
           *     ortonormal derecha → qPaddleNaturalW;
           *   · pGripW = pBladeW − yAxis·bladeCenterOffsetM (medido REAL
           *     del marco calibrado) — pBladeW fijo AL MILÍMETRO;
           *   · qHandTargetW = qPaddleNaturalW ⊗ invert(qSocketInHand)
           *     y pHandTargetW = pGripW − rotate(qHandTargetW,
           *     vSocketOffsetWorldUnits) — vía M_paddleWorld ⊗ matInv
           *     (idéntico álgebra, cero allocations).
           * Con yAxis siguiendo el antebrazo la exigencia de muñeca cae
           * por debajo de 25° en todas las poses y el roll vive EN el
           * plano de la goma. Los campos canónicos de fase 202
           * (paddleCanonQuatW/paddleGripCanonW) dejan de mandar: el marco
           * piruleta heredado de la pala flotante muere aquí.
           * ============================================================ */
          const natOk = vrTrack ? false : _marcoNaturalConstruir(ctx, domObj, sockDom);
          if (!natOk) {
            // respaldo fase 202 (marco canónico del puente) para arneses
            // antiguos sin centro de hoja fiable en el ctx
            if (ctx.paddleCanonQuatW && ctx.paddleGripCanonW &&
                ctx.paddleGripCanonW.lengthSq() > 1e-4) {
              _mPaddleWorld.makeRotationFromQuaternion(ctx.paddleCanonQuatW);
              _mPaddleWorld.setPosition(ctx.paddleGripCanonW.x,
                ctx.paddleGripCanonW.y, ctx.paddleGripCanonW.z);
            } else {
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
              }
            }
          }
        }
        if (usaSocket) {
          _mHandTargetMx.multiplyMatrices(_mPaddleWorld, sockDom.matInv);
          // posición EXACTA de la muñeca + orientación EXACTA de la mano
          _mHandTargetMx.decompose(_vTargetW, _qHandTargetQ, _vScaleTmp);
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

      /* ================================================================
       * 1.65 · ORDEN 2 (4.ª revisión) · ENVOLVENTE FENOTÍPICA por fase e
       * intensidad: el objetivo de mano se aparta lo justo para que el
       * brazo ARME de verdad — Δx = +0.20·I·domSideX · Δy = −0.14·I ·
       * Δz = −0.20·I (en espacio de root, a mundo por conjugación). La
       * pala visual viaja SIEMPRE con la mano (hijo del socket) y la
       * CORRECCIÓN DE FIDELIDAD (paso 10) queda SUSPENDIDA mientras la
       * envolvente esté activa: en el IMPACTO (swing) la envolvente es
       * EXACTAMENTE cero, la corrección vuelve a marchar y palma/pala
       * visual == física < 15 mm (IMPACTO_FID_M). En follow queda un
       * remanente 0.35 (el arco se descarga progresivamente).
       * ================================================================ */
      const envK = vrTrack ? 0 : (faseDip === 'prepare' ? 1
        : (faseDip === 'follow' ? ENV_FOLLO_K : 0));
      if (vrTrack) {
        _oneEuroVec3(vrDomPosFilt, _vTargetW, cDt, 2.2, 4.5, _vVrDomPosW);
        _vTargetW.copy(_vVrDomPosW);
        _empujarFueraTorsoVR(_vTargetW, domObj.sideX, 0.205);
        _oneEuroQuat(vrDomQFilt, _qHandTargetQ, cDt, 2.5, 4.5, _qVrDomQ);
        _qHandTargetQ.copy(_qVrDomQ);
      }
      if (envK > 0 && ctx.targetHandWorld) {
        _vLocalTmp.set(
          ENV_PREP_DX * envK * strokeIntensitySm * domSideX,
          ENV_PREP_DY * envK * strokeIntensitySm,
          ENV_PREP_DZ * envK * strokeIntensitySm);
        _vLocalTmp.applyQuaternion(_qRootW);
        _vTargetW.add(_vLocalTmp);
        ultimaPose.envAplicadaM = +(_vLocalTmp.length()).toFixed(3);
        /* guarda anti-espalda AMPLIADA para el armado: el backswing puede
         * quedar hasta 0.25 m detrás del plano del pecho (una preparación
         * humana de derecha); fuera de la envolvente el clamp estricto
         * −0.08 de arriba sigue mandando */
        _vLocalTmp.copy(_vTargetW);
        root.worldToLocal(_vLocalTmp);
        if (_vLocalTmp.z < -0.25) _vLocalTmp.z = -0.25;
        root.localToWorld(_vLocalTmp);
        _vTargetW.copy(_vLocalTmp);
      } else {
        ultimaPose.envAplicadaM = 0;
      }

      /* ================================================================
       * 1.7 · ORDEN 3.3 · PERFIL HUMANO POR FASES (τ con techo de
       * fidelidad): prepare τ≈65 ms (seguimiento fluido del armado),
       * swing τ≈16 ms (precisión en la ventana de impacto), follow
       * τ≈85 ms (desaceleración suave, el arco continúa) y
       * recuperación/guardia τ≈110 ms. El suavizado JAMÁS pierde el
       * agarre físico: posición ≤ 5 mm y orientación ≤ 8° sobre el
       * objetivo EXACTO del socket (los asserts de fidelidad siguen
       * verificando el marco real). */
      {
        const faseSm = ctx.strokePhase || 'idle';
        const tauSm = faseSm === 'prepare' ? TAU_PREPARE
          : faseSm === 'swing' ? TAU_SWING
          : faseSm === 'follow' ? TAU_FOLLOW : TAU_GUARDIA;
        const lamSm = 1 / tauSm;
        if (vrTrack || !objetivoSmIni) {
          _vWristTargetSmW.copy(_vTargetW);
          _qWristTargetSmQ.copy(_qHandTargetQ);
          objetivoSmIni = true;
        } else {
          // posición: damp exponencial + TECHO de 5 mm sobre el objetivo
          _vWristTargetSmW.lerp(_vTargetW, 1 - Math.exp(-lamSm * cDt));
          _vDirFidTmp.subVectors(_vTargetW, _vWristTargetSmW);
          const resPos = _vDirFidTmp.length();
          if (resPos > FID_POS_MAX) {
            _vWristTargetSmW.copy(_vTargetW)
              .addScaledVector(_vDirFidTmp.normalize(), -FID_POS_MAX);
          }
          // orientación: slerp exponencial + TECHO de 8° sobre el objetivo
          _qWristTargetSmQ.slerp(_qHandTargetQ, 1 - Math.exp(-lamSm * cDt));
          const resAng = _qWristTargetSmQ.angleTo(_qHandTargetQ);
          if (resAng > FID_ANG_MAX) {
            _qWristTargetSmQ.slerp(_qHandTargetQ, 1 - FID_ANG_MAX / resAng);
          }
        }
        _vTargetW.copy(_vWristTargetSmW);
        _qHandTargetQ.copy(_qWristTargetSmQ);
      }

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
       * clamps del dueño: pitch [0.05, 0.40] · yaw [−0.68, 0.68].
       *
       * ORDEN 3.2 · cadena cinética ESCALADA POR INTENSIDAD (curva
       * c = intensity^1.5): push/bloqueo gira ~10–14° con descarga
       * pequeña, drive medio prepara +24°→follow −22°, ataque profundo
       * prepara +36° y descarga −34°. ORDEN 3.1 · respiración 0.28 Hz
       * (±0.014 rad repartida en Spine1/Spine2). ORDEN 2.2 · compensación
       * de déficits anatómicos de la muñeca del frame anterior (yaw del
       * torso + polo del codo — la muñeca NUNCA absorbe el déficit).
       * ================================================================= */
      const isBH = Boolean(ctx.isBackhand);
      const domSign = domSideX;    // −1 diestro (Right a −X) · +1 zurdo
      const intenCurva = Math.pow(strokeIntensitySm, 1.5);

      let targetTwist = 0;
      /* FASE 204 · BLOQUE 1.3 · POSTURA ATLÉTICA: flexión base hacia
       * delante de 12–15° (0.21–0.26 rad) en guardia y peloteo — el
       * jugador vivo se echa a la mesa, no está vertical — y GIRO REAL
       * DE HOMBROS al armar: −18°..+22° según el lado, suavizado con el
       * damp τ del torso (cero cortes bruscos). Siluetas CLARAMENTE
       * distintas en Guardia / Derecha / Revés / Estocada. */
      let targetPitch = 0.235 + Math.sin(breathPhase) * 0.012;

      const phase = ctx.strokePhase || 'idle';
      if (vrTrack) {
        targetPitch = THREE.MathUtils.clamp(0.12 + vrCrouchM * 0.75, 0.04, 0.62);
        _vLocalTmp.set(0, 0, 1).applyQuaternion(_qVrHeadW);
        const hYRel = Math.atan2(_vLocalTmp.x * (-side), _vLocalTmp.z * (-side));
        targetTwist = THREE.MathUtils.clamp((hYRel - vrBodyYaw) * 0.35, -0.25, 0.25);
      } else {
        if (phase === 'prepare') {
          // armado progresivo: derecha hasta +22° · revés hasta −18°
          targetTwist = isBH
            ? -(0.080 + 0.235 * intenCurva) * domSign
            : (0.100 + 0.285 * intenCurva) * domSign;
          targetPitch = 0.24 + 0.05 * strokeIntensitySm;
        } else if (phase === 'swing' || phase === 'follow') {
          // descarga escalada: la cadena cinética cruza el cuerpo
          targetTwist = isBH
            ? (0.070 + 0.190 * intenCurva) * domSign
            : -(0.080 + 0.200 * intenCurva) * domSign;
          targetPitch = ctx.strokeType === 'smash' ? 0.32 : 0.25;
        }
        // ORDEN 2.2 · compensación DAMPED del déficit anatómico acumulado:
        // el torso gira hacia el golpe y el polo del codo sube/baja para que
        // el objetivo físico deje de exigir ángulos imposibles
        targetTwist += compYawSm;
        targetPitch += compPoleYSm * 0.35;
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
      /* 4.ª revisión · ORDEN 3 · INCLINACIÓN de la ZANCADA: el torso se
       * echa hacia la mesa con la bola corta (hasta 0.82 rad de pitch
       * total con el clamp extendido abajo) */
      targetPitch += LUNGE_PITCH_META * lungeT;

      // 4.ª revisión · ORDEN 2 · el TORSO es la capa de 55 ms (más rápida
      // que la cadera de 95 ms, más lenta que el brazo de 18/75 ms)
      smoothSpineYaw = THREE.MathUtils.damp(smoothSpineYaw, targetTwist,
        1 / TAU_TORSO, cDt);
      smoothSpinePitch = THREE.MathUtils.damp(smoothSpinePitch, targetPitch,
        1 / TAU_TORSO, cDt);

      /* 4.ª revisión · ORDEN 3 · el clamp de pitch se EXTIENDE con la
       * zancada (0.40 → 0.82 rad ≈ 47°) — el torso se echa a la mesa */
      const pitchRad = THREE.MathUtils.clamp(smoothSpinePitch, 0.05,
        0.40 + LUNGE_PITCH * lungeT);
      /* 4.ª revisión · clamp de yaw ±0.85 rad (49°): el armado de la
       * ENVOLVENTE fenotípica + la compensación de déficits a I alta
       * necesitan margen sobre el ±0.68 de la 3.ª (sin él el ratio de
       * diferenciación 0.95/0.30 del dueño se comprimía a 1.7×) */
      const yawRad = THREE.MathUtils.clamp(smoothSpineYaw, -0.85, 0.85);
      /* fase 204 · el yaw del torso APLICADO sale expuesto (assert de
       * siluetas diferenciadas del dueño) */
      ultimaPose.torsoYawDeg = +(yawRad * 180 / Math.PI).toFixed(2);
      // FASE 204 · respiración del tronco: 1.5° (0.026 rad) a 0.25 Hz en
      // Spine2, atenuada al entrar en acción (el pecho no "respira" en un
      // smash; vive en espera y entre puntos)
      const breathSpine = Math.sin(breathSpinePhase) * 0.026 *
        (0.35 + 0.65 * swayAtten) * _mcVidaK;
      const aplicarColumna = (bone, frac, breathFrac) => {
        if (!bone || !restQuats[bone.name]) return;
        _eulerTmp.set(pitchRad * frac + breathSpine * (breathFrac || 0),
          yawRad * frac, 0, 'YXZ');
        _qDeltaRootW.setFromEuler(_eulerTmp);
        _qDeltaW.copy(_qRootW).multiply(_qDeltaRootW).multiply(_qRootInvW);
        applyWorldDeltaFromRest(bone, restQuats[bone.name], _qDeltaW);
      };
      if (spine) aplicarColumna(spine, 0.30 * _mcTorsoK, 0);
      if (spine1) aplicarColumna(spine1, 0.35 * _mcTorsoK, 0);
      if (spine2) aplicarColumna(spine2, 0.35 * _mcTorsoK, 1);

      updateBoneChain(_chainTorsoToArms);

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

        if (vrTrack) {
          _vVrWristLoc.copy(_vTargetW);
          root.worldToLocal(_vVrWristLoc);
          dom.arm.getWorldPosition(_vVrShoulderLoc);
          root.worldToLocal(_vVrShoulderLoc);
          const vDx = (_vVrWristLoc.x - _vVrShoulderLoc.x) * dom.sideX;
          const vDy = _vVrWristLoc.y - _vVrShoulderLoc.y;
          const liftK = THREE.MathUtils.clamp((vDy + 0.05) / 0.45, 0, 1);
          const crossK = THREE.MathUtils.clamp(-vDx / 0.45, 0, 1);
          const wideK = THREE.MathUtils.clamp(vDx / 0.45, -0.35, 1.0);
          _vVrDomPoleMeta.set(
            dom.sideX * (0.62 + 0.28 * wideK + 0.14 * crossK),
            -0.88 + 0.72 * liftK,
            -0.36 + 0.28 * crossK
          ).normalize().applyQuaternion(_qRootW);
          if (!vrDomPoleIni) {
            _vVrDomPoleW.copy(_vVrDomPoleMeta);
            vrDomPoleIni = true;
          } else {
            _vVrDomPoleW.lerp(_vVrDomPoleMeta, 1 - Math.exp(-14 * cDt)).normalize();
          }
          _vPoleW.copy(_vVrDomPoleW);
          ultimaPose.polosFase = 1;
        } else {
          // fase 202 · ORDEN 3 · POLOS DEL CODO EN ESPACIO DEL TORSO
          // (literales del dueño por pose en el marco torso-alineado de
          // root — X lateral ×domSign · Y arriba · Z adelante):
          //   zancada (Estocada/Dejada) > revés > guardia > derecha
          const lungePolo = lungeT > 0.30;
          if (lungePolo) {
            _vPoleMeta.set(POLO_ESTOCADA[0] * dom.sideX, POLO_ESTOCADA[1],
              POLO_ESTOCADA[2]);
          } else if (isBH) {
            _vPoleMeta.set(POLO_REVES[0] * dom.sideX, POLO_REVES[1], POLO_REVES[2]);
          } else if (phase === 'idle') {
            _vPoleMeta.set(POLO_GUARDIA[0] * dom.sideX, POLO_GUARDIA[1],
              POLO_GUARDIA[2]);
          } else {
            _vPoleMeta.set(POLO_DERECHA[0] * dom.sideX, POLO_DERECHA[1],
              POLO_DERECHA[2]);
          }
          ultimaPose.polosFase = lungePolo ? 3 : (isBH ? 2 : (phase === 'idle' ? 0 : 1));
          /* ORDEN 3.3 · ARMADO por POLO (prepare/follow — el IMPACTO y la
           * guardia usan el polo LITERAL puro del dueño): en prepare el codo
           * baja y se retira atrás-abajo, en follow sube para que el arco
           * continúe; el déficit de flexión del frame anterior corrige la
           * altura. */
          if (phase === 'prepare') {
            _vPoleMeta.y -= 0.30 * intenCurva;
            _vPoleMeta.z -= isBH ? 0.10 * intenCurva : 0.16 * intenCurva;
            _vPoleMeta.x += (isBH ? 0.10 : 0.16) * intenCurva * dom.sideX;
          } else if (phase === 'follow') {
            _vPoleMeta.y += 0.18 * intenCurva;
          }
          _vPoleMeta.y += compPoleYSm;
          /* suavizado entre poses (el polo JAMÁS salta: damp τ 40 ms) —
           * cero allocations (vectores preasignados) */
          if (!poleSuaveIni) {
            _vPoleSuave.copy(_vPoleMeta);
            poleSuaveIni = true;
          } else {
            _vPoleSuave.lerp(_vPoleMeta, 1 - Math.exp(-cDt / 0.04));
          }
          _vPoleW.copy(_vPoleSuave).applyQuaternion(_qRootW);
          if (_vPoleW.lengthSq() < 1e-6) {
            _vPoleW.set(dom.sideX, -0.5, -0.2).applyQuaternion(_qRootW);
          }
          _vPoleW.normalize();
        }
        /* ORDEN 2.2 · compensación de PRONACIÓN por POLO: el déficit de
         * twist del frame anterior gira el POLO alrededor del eje
         * hombro→muñeca — el torso/la muñeca NUNCA absorben el giro */
        if (!vrTrack && Math.abs(compPoleRoll) > 1e-4) {
          dom.arm.getWorldPosition(_vShoulderW);
          _vDirFidTmp.subVectors(_vTargetW, _vShoulderW);
          if (_vDirFidTmp.lengthSq() > 1e-8) {
            _vDirFidTmp.normalize();
            _qDeltaRootW.setFromAxisAngle(_vDirFidTmp, compPoleRoll);
            _vPoleW.applyQuaternion(_qDeltaRootW);
          }
        }
        _vPoleW.normalize();

        /* MEJORA 4.3 + ORDEN 3.2 · CLAVÍCULA VIVA (dom.shoulder):
         * protracción / elevación sutil cuando el brazo se estira hacia
         * bolas largas o altas, con el AVANCE escalado por intensidad
         * (hasta 12° en el ataque — el hombro acompaña el golpe; el
         * hombro no queda rígido como una percha). Delta definido en
         * ESPACIO DE ROOT y llevado a mundo por conjugación, aplicado
         * ANTES de resolver la IK para que la muñeca siga cayendo EXACTA
         * en el agarre. */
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
          // para el brazo en domSideX es −θ·domSideX — ORDEN 3.2: hasta
          // 12° (0.209 rad) con la intensidad al máximo
          const protra = -domSideX * Math.min(0.209,
            (0.10 + 0.109 * strokeIntensitySm) * estira);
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
        if (vrTrack) {
          _vVrForeMidW.addVectors(_vElbowW, _vClampedWristW).multiplyScalar(0.5);
          _vVrPushW.copy(_vVrForeMidW);
          if (_empujarFueraTorsoVR(_vVrPushW, dom.sideX, 0.195)) {
            _vVrPushW.sub(_vVrForeMidW);
            _vTargetW.addScaledVector(_vVrPushW, 1.15);
            _empujarFueraTorsoVR(_vTargetW, dom.sideX, 0.205);
            solveTwoBoneWorld(
              _vShoulderW,
              _vTargetW,
              _vPoleW,
              lensDom.upper,
              lensDom.fore,
              _vElbowW,
              _vClampedWristW
            );
          }
        }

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

        /* =========================================================
         * FASE 204 · BLOQUE 1.2 · GUARDA «CODO BAJO EL HOMBRO» (fin del
         * «ala de pollo»/codo en jarra): salvo en remate sobre la cabeza
         * (anatómicamente natural), si el codo resuelto sube del hombro
         * el POLO se inclina hacia abajo y se re-resuelve (la cadena se
         * recalcula EXACTA — jamás se pega un clamp al codo). */
        const remateCabeza = ctx.strokeType === 'smash' &&
          _vTargetW.y > _vShoulderW.y + 0.05;
        for (let itCb = 0; !vrTrack && itCb < 2 && !remateCabeza &&
            _vElbowW.y > _vShoulderW.y - 0.13; itCb++) {
          _vPoleW.y -= 0.32 + (_vElbowW.y - (_vShoulderW.y - 0.13));
          if (_vPoleW.lengthSq() < 1e-6) _vPoleW.set(domSign, -0.9, -0.1);
          _vPoleW.normalize();
          solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPoleW,
            lensDom.upper, lensDom.fore, _vElbowW, _vClampedWristW);
          if (_vClampedWristW.y < sueloWrist) _vClampedWristW.y = sueloWrist;
          if (_vElbowW.y < sueloCodo) _vElbowW.y = sueloCodo;
        }

        /* =================================================================
         * fase 202 · ORDEN 3.2 · RESTRICCIÓN DURA ANTI-CLIPPING CODO↔TORSO
         * (literal del dueño): el codo resuelto se lleva a espacio local
         * del torso (root torso-aligned — X lateral). Si invade el torso
         * (elbowLocal.x·domSign < 0.22 m o distancia horizontal al eje de
         * la columna < 0.22 m) se gira el PLANO DEL BRAZO alrededor del
         * eje hombro→muñeca hacia +domSign·X (bisección ≤ 7 iteraciones,
         * cero allocations) hasta garantizar la separación lateral — el
         * antebrazo llega con ángulo natural y la muñeca deja de saturar.
         * ================================================================= */
        _vCodoLocal.copy(_vElbowW);
        root.worldToLocal(_vCodoLocal);
        let codoLat = _vCodoLocal.x * domSign;
        // Spine1→Spine2 en local de root (el eje de la columna vivo)
        const sp1 = bones['mixamorig:Spine1'];
        const sp2 = bones['mixamorig:Spine2'];
        let colH = Infinity;
        if (sp1 && sp2) {
          _vSpine1L.copy(sp1.getWorldPosition(_vTmp1));
          root.worldToLocal(_vSpine1L);
          _vSpine2L.copy(sp2.getWorldPosition(_vTmp1));
          root.worldToLocal(_vSpine2L);
          _vSegAb.subVectors(_vSpine2L, _vSpine1L);
          _vSegAp.set(_vCodoLocal.x - _vSpine1L.x, 0,
            _vCodoLocal.z - _vSpine1L.z);
          const bh = Math.sqrt(_vSegAb.x * _vSegAb.x + _vSegAb.z * _vSegAb.z);
          let tSeg = bh > 1e-9
            ? ((_vSegAp.x * _vSegAb.x + _vSegAp.z * _vSegAb.z) / (bh * bh)) : 0;
          tSeg = Math.max(0, Math.min(1, tSeg));
          const dxS = _vSegAp.x - _vSegAb.x * tSeg;
          const dzS = _vSegAp.z - _vSegAb.z * tSeg;
          colH = Math.sqrt(dxS * dxS + dzS * dzS);
        }
        if (!vrTrack && (codoLat < CODO_SEP_MIN || colH < CODO_SEP_MIN)) {
          // eje de giro: hombro→muñeca (el plano del brazo rueda en él)
          _vEjeGiro.subVectors(_vClampedWristW, _vShoulderW);
          if (_vEjeGiro.lengthSq() > 1e-8) {
            _vEjeGiro.normalize();
            /* FASE 204 · BLOQUE 1.2 · dirección deseada del DESPEGUE:
             * ABAJO y AFUERA (−Y + domSign·X del torso a mundo) — el codo
             * escurre hacia su costado-bajo, JAMÁS hacia +Y (arriba): era
             * la segunda pata del «codo en jarra» (la bisección antigua
             * elegía el signo sólo por lateralidad y podía empujar arriba). */
            _vLatDirW.set(domSign, -1.2, 0).applyQuaternion(_qRootW)
              .normalize();
            // signo del giro: el que MUEVE el codo hacia abajo-afuera
            // (se ensaya ±0.15 y se mide el delta real del codo)
            _vPolePrueba.copy(_vPoleW).applyQuaternion(_qGiroPolo
              .setFromAxisAngle(_vEjeGiro, 0.15));
            solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPolePrueba,
              lensDom.upper, lensDom.fore, _vElbowPrueba, _vWristPrueba);
            _vNatMix.subVectors(_vElbowPrueba, _vElbowW);
            const scoreA = _vNatMix.dot(_vLatDirW);
            _vPolePrueba.copy(_vPoleW).applyQuaternion(_qGiroPolo
              .setFromAxisAngle(_vEjeGiro, -0.15));
            solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPolePrueba,
              lensDom.upper, lensDom.fore, _vElbowPrueba, _vWristPrueba);
            _vNatMix.subVectors(_vElbowPrueba, _vElbowW);
            const scoreB = _vNatMix.dot(_vLatDirW);
            const sgnG = scoreA >= scoreB ? 1 : -1;
            // bisección sobre θ: la separación crece con |θ| (monótona en
            // el arco útil) — 7 iteraciones bastan para < 1°
            let lo = 0, hi = CODO_GIRO_MAX, thetaFin = 0;
            for (let itC = 0; itC < 7; itC++) {
              const mid = (lo + hi) * 0.5;
              _vPolePrueba.copy(_vPoleW).applyQuaternion(_qGiroPolo
                .setFromAxisAngle(_vEjeGiro, sgnG * mid));
              solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPolePrueba,
                lensDom.upper, lensDom.fore, _vElbowPrueba, _vWristPrueba);
              _vCodoLocal.copy(_vElbowPrueba);
              root.worldToLocal(_vCodoLocal);
              const latP = _vCodoLocal.x * domSign;
              if (latP >= CODO_SEP_MIN) { thetaFin = mid; hi = mid; }
              else { lo = mid; }
              if (hi - lo < 0.02) break;
            }
            if (thetaFin > 1e-4) {
              _vPoleW.applyQuaternion(_qGiroPolo
                .setFromAxisAngle(_vEjeGiro, sgnG * thetaFin));
              solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPoleW,
                lensDom.upper, lensDom.fore, _vElbowW, _vClampedWristW);
              const codoSH2 = Math.abs(_vElbowW.x - centroX) <=
                  ctx.tableHalfWidth + 0.02 &&
                side * (_vElbowW.z - ctx.tableCenterZ) <=
                  ctx.tableHalfLength + 0.02;
              const sueloCo2 = codoSH2 ? tableTopY + 0.02 : tableTopY - 0.16;
              if (_vElbowW.y < sueloCo2) _vElbowW.y = sueloCo2;
              if (_vClampedWristW.y < sueloWrist) _vClampedWristW.y = sueloWrist;
            }
          }
          _vCodoLocal.copy(_vElbowW);
          root.worldToLocal(_vCodoLocal);
          codoLat = _vCodoLocal.x * domSign;
        }
        /* FASE 204 · BLOQUE 1.2 · TECHO LATERAL (assert del dueño 0.20 ≤
         * x·domSign ≤ 0.32 — ni metido en las costillas ni disparado a
         * 0.37 m): si el codo sale DEMASIADO afuera, giro del plano del
         * brazo hacia DENTRO (bisección sobre codoLat ≤ CODO_SEP_MAX). */
        if (!vrTrack && codoLat > CODO_SEP_MAX) {
          _vEjeGiro.subVectors(_vClampedWristW, _vShoulderW);
          if (_vEjeGiro.lengthSq() > 1e-8) {
            _vEjeGiro.normalize();
            _vLatDirW.set(-domSign, 0.35, 0).applyQuaternion(_qRootW)
              .normalize();
            _vPolePrueba.copy(_vPoleW).applyQuaternion(_qGiroPolo
              .setFromAxisAngle(_vEjeGiro, 0.15));
            solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPolePrueba,
              lensDom.upper, lensDom.fore, _vElbowPrueba, _vWristPrueba);
            _vNatMix.subVectors(_vElbowPrueba, _vElbowW);
            const scoreAi = _vNatMix.dot(_vLatDirW);
            _vPolePrueba.copy(_vPoleW).applyQuaternion(_qGiroPolo
              .setFromAxisAngle(_vEjeGiro, -0.15));
            solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPolePrueba,
              lensDom.upper, lensDom.fore, _vElbowPrueba, _vWristPrueba);
            _vNatMix.subVectors(_vElbowPrueba, _vElbowW);
            const sgnAi = scoreAi >= _vNatMix.dot(_vLatDirW) ? 1 : -1;
            let loD = 0, hiD = CODO_GIRO_MAX, thetaD = 0;
            for (let itD = 0; itD < 7; itD++) {
              const midD = (loD + hiD) * 0.5;
              _vPolePrueba.copy(_vPoleW).applyQuaternion(_qGiroPolo
                .setFromAxisAngle(_vEjeGiro, sgnAi * midD));
              solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPolePrueba,
                lensDom.upper, lensDom.fore, _vElbowPrueba, _vWristPrueba);
              _vCodoLocal.copy(_vElbowPrueba);
              root.worldToLocal(_vCodoLocal);
              const latD = _vCodoLocal.x * domSign;
              if (latD <= CODO_SEP_MAX) { thetaD = midD; hiD = midD; }
              else { loD = midD; }
              if (hiD - loD < 0.02) break;
            }
            if (thetaD > 1e-4) {
              _vPoleW.applyQuaternion(_qGiroPolo
                .setFromAxisAngle(_vEjeGiro, sgnAi * thetaD));
              solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPoleW,
                lensDom.upper, lensDom.fore, _vElbowW, _vClampedWristW);
              if (_vElbowW.y < sueloCodo) _vElbowW.y = sueloCodo;
              if (_vClampedWristW.y < sueloWrist) _vClampedWristW.y = sueloWrist;
            }
          }
          _vCodoLocal.copy(_vElbowW);
          root.worldToLocal(_vCodoLocal);
          codoLat = _vCodoLocal.x * domSign;
        }
        // medidas para el assert duro (el codo queda a ≥ 0.20 m de la
        // columna en las 4 poses — Guardia · Derecha · Revés · Dejada):
        // distancia 3D del codo al SEGMENTO Spine1→Spine2, todo en el
        // mismo marco (local de root)
        ultimaPose.codoLatM = +codoLat.toFixed(4);
        {
          const sp1b = bones['mixamorig:Spine1'];
          const sp2b = bones['mixamorig:Spine2'];
          if (sp1b && sp2b) {
            _vCodoLocal.copy(_vElbowW);
            root.worldToLocal(_vCodoLocal);
            _vSpine1L.copy(sp1b.getWorldPosition(_vTmp1));
            root.worldToLocal(_vSpine1L);
            _vSpine2L.copy(sp2b.getWorldPosition(_vTmp1));
            root.worldToLocal(_vSpine2L);
            _vSegAb.subVectors(_vSpine2L, _vSpine1L);
            _vSegAp.subVectors(_vCodoLocal, _vSpine1L);
            const l2 = Math.max(1e-9, _vSegAb.lengthSq());
            let tS = _vSegAp.dot(_vSegAb) / l2;
            tS = Math.max(0, Math.min(1, tS));
            _vTmp1.copy(_vSpine1L).addScaledVector(_vSegAb, tS);
            _vSegAp.subVectors(_vCodoLocal, _vTmp1);
            ultimaPose.codoColM = +_vSegAp.length().toFixed(4);
          } else {
            ultimaPose.codoColM = -1;
          }
        }

        aimBoneFromRest(dom.arm, dom.foreArm, _vElbowW, 0);

        /* =================================================================
         * fase 202 · ORDEN 2 · ABSORCIÓN POLO del delta de la mano: la
         * componente del delta alrededor del eje HOMBRO→MUÑECA la lleva el
         * PLANO DEL BRAZO (el codo gira sobre ese eje → el antebrazo y la
         * mano giran con él — la muñeca queda CLAVADA en el agarre y la
         * muñeca no gasta presupuesto). Sin esta pasada el delta completo
         * caía a la muñeca (cap 40°) y la pala quedaba cruzada ~90° (el
         * informe del dueño). Una pasada, cero allocations, con re-chequeo
         * del anti-clipping del codo (el codo se mueve con el plano).
         * ================================================================= */
        if (!vrTrack) {
          dom.foreArm.getWorldQuaternion(_qFAW);
          _qNeutralH.copy(_qFAW).multiply(handedness === 'left' ? _qRelL : _qRelR);
          _qDeltaW.copy(_qHandTargetQ).multiply(_qNeutralH).invert();
          const angPend = 2 * Math.acos(Math.min(1, Math.abs(_qDeltaW.w)));
          if (angPend > MANO_DELTA_MAX * 1.05) {
            _vEjeGiro.subVectors(_vClampedWristW, _vShoulderW);
            if (_vEjeGiro.lengthSq() > 1e-8) {
              _vEjeGiro.normalize();
              const projS = _qDeltaW.x * _vEjeGiro.x +
                _qDeltaW.y * _vEjeGiro.y + _qDeltaW.z * _vEjeGiro.z;
              const thetaS = 2 * Math.atan2(projS, _qDeltaW.w);
              if (Math.abs(thetaS) > 0.04) {
                _qGiroPolo.setFromAxisAngle(_vEjeGiro,
                  THREE.MathUtils.clamp(thetaS, -1.1, 1.1));
                _vPolePrueba.copy(_vPoleW).applyQuaternion(_qGiroPolo);
                solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPolePrueba,
                  lensDom.upper, lensDom.fore, _vElbowW, _vClampedWristW);
                // suelos + anti-clipping de nuevo (el codo se movió)
                const cSH3 = Math.abs(_vElbowW.x - centroX) <=
                    ctx.tableHalfWidth + 0.02 &&
                  side * (_vElbowW.z - ctx.tableCenterZ) <=
                    ctx.tableHalfLength + 0.02;
                const sueloC3 = cSH3 ? tableTopY + 0.02 : tableTopY - 0.16;
                if (_vElbowW.y < sueloC3) _vElbowW.y = sueloC3;
                if (_vClampedWristW.y < sueloWrist) _vClampedWristW.y = sueloWrist;
                _vCodoLocal.copy(_vElbowW);
                root.worldToLocal(_vCodoLocal);
                if (_vCodoLocal.x * domSign < CODO_SEP_MIN) {
                  _vEjeGiro2.subVectors(_vClampedWristW, _vShoulderW);
                  if (_vEjeGiro2.lengthSq() > 1e-8) {
                    _vEjeGiro2.normalize();
                    _vPolePrueba.copy(_vPoleW).applyQuaternion(_qGiroPolo
                      .setFromAxisAngle(_vEjeGiro2, domSign * 0.5));
                    solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPolePrueba,
                      lensDom.upper, lensDom.fore, _vElbowW, _vClampedWristW);
                    if (_vElbowW.y < sueloC3) _vElbowW.y = sueloC3;
                  }
                }
                aimBoneFromRest(dom.arm, dom.foreArm, _vElbowW, 0);
              }
            }
          }
        }

        /* ORDEN 2 · ORIENTACIÓN DE LA MANO POR DESCOMPOSICIÓN ANATÓMICA
         * (imposible muñeca rota) + REPARTO 70/30. CON socket (camino
         * principal): el objetivo sale de la inversión matricial
         * _qHandTargetQ (M_handTargetWorld = M_paddleWorld ⊗
         * M_socketLocalInv). El delta deseado se mide contra el NEUTRO
         * anatómico (antebrazoHoy ⊗ qRel de bind) y se descompone en los
         * 3 ejes locales de dom.hand (Euler ZYX en la base eFinger/
         * eRadial/ePalm — el twist es la rotación MÁS INTERNA):
         *   · pronación/supinación (eFinger): 70 % al giro axial del
         *     antebrazo (roll del aim, clamp ±1.31 rad = ±75°) y 30 % a
         *     la mano (clamp ±0.31 rad = ±18°);
         *   · flexión/extensión palmar (eRadial): clamp ±0.65 rad (±37°);
         *   · desviación radial/cubital (ePalm): clamp [−0.48, +0.35].
         * y se RECONSTRUYE el delta clampeado. INVARIANTE DURO (ORDEN
         * 2.2): el ángulo entre el antebrazo (codo→muñeca) y la mano
         * (muñeca→Middle1) DEBE ser < 45° (dot > 0.707) — si el delta
         * clampeado lo viola se RE-ESCALA (bisección sobre el factor del
         * delta) hasta cumplirlo; los déficits que los clamps quitan se
         * pasan a la compensación del torso/polo del frame siguiente
         * (jamás a la muñeca). SIN socket → camino clásico con base
         * construida (dorso a la goma de derecha + 20° cubital). */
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
          const sockAn = socketDomActual;
          const qRel = (handedness === 'left') ? _qRelL : _qRelR;
          let twHand = 0, flC = 0, dvC = 0;
          /* fase 202 · base de descomposición: ANATÓMICA en nativo
           * (pronación sobre el eje real del antebrazo) · ejes del
           * socket en legacy (comportamiento byte a byte de antes) */
          const decFw = sockAn.eDecTwist || sockAn.eFinger;
          const decSd = sockAn.eDecFlex || sockAn.eRadial;
          const decPm = sockAn.eDecDev || sockAn.ePalm;

          /* 1 · antebrazo apuntado SIN roll (aim en arco mínimo desde el
           * rest — el neutral nace limpio cada frame, sin arrastre) */
          aimBoneFromRest(dom.foreArm, dom.hand, _vClampedWristW, 0);

          /* 2 · NEUTRO y PRIMERA descomposición (vs neutral sin roll):
           * mide el delta TOTAL deseado para decidir cuánta pronación
           * toma el antebrazo (70 % del twist — clamp ±75°).
           * fase 202 · el TWIST se extrae con descomposición SWING-TWIST
           * alrededor del EJE REAL DEL ANTEBRAZO (codo→muñeca en mundo):
           * la pronación ES un giro alrededor de ese eje — medirlo con la
           * Euler de la base del socket mezclaba canales y saturaba la
           * desviación (demanda de −173° en un canal de ±28°). El resto
           * (flex/dev) sale de la Euler anatómica del delta completo. */
          dom.foreArm.getWorldQuaternion(_qFAW);
          /* fase 203 · BLOQUE A · NEUTRO REAL de la mano: antebrazoHoy ⊗
           * restLocal horneado (restQuats[hand] — la pose frame-0 que el
           * dueño aprobó con el socket nativo). El qRel de fase 202 era el
           * marco socket↔mano — NO la pose de reposo de la muñeca: medir
           * la demanda contra él exigía girar la mano hasta qRel SIEMPRE
           * (±100° fantasmas medidos en bind) — la causa raíz de los 128°,
           * junto con la piruleta del canon. */
          const restH = restQuats[dom.hand.name];
          _qNeutralH.copy(_qFAW).multiply(restH);
          _qNeutralInv.copy(_qNeutralH).invert();
          _qDeltaW.copy(_qHandTargetQ).multiply(_qNeutralInv);
          /* fase 204 · BLOQUE 1.1 · COMPENSACIÓN PERSISTENTE del plano
           * del brazo: el componente de la demanda alrededor del eje
           * HOMBRO→MUÑECA alimenta compPoleRoll (el polo rota el plano
           * del brazo en ese eje — el canal que ya existía y estaba
           * muerto): la orientación natural de la mano CONVERGE hacia el
           * marco del dueño y la hoja deja de colgar sin gastar muñeca. */
          _vEjeGiro.subVectors(_vClampedWristW, _vElbowW);
          if (_vEjeGiro.lengthSq() > 1e-8) {
            _vEjeGiro.normalize();
            const proyS = _qDeltaW.x * _vEjeGiro.x +
              _qDeltaW.y * _vEjeGiro.y + _qDeltaW.z * _vEjeGiro.z;
            let thetaS = 2 * Math.atan2(proyS, _qDeltaW.w);
            if (thetaS > Math.PI) thetaS -= 2 * Math.PI;
            if (thetaS < -Math.PI) thetaS += 2 * Math.PI;
            compPoleRoll = THREE.MathUtils.damp(compPoleRoll,
              THREE.MathUtils.clamp(thetaS, -0.6, 0.6), 2.5, cDt);
          }
          _vHandFwdW.copy(decFw).applyQuaternion(_qNeutralH);
          _vHandSideW.copy(decSd).applyQuaternion(_qNeutralH);
          _vHandPalmW.copy(decPm).applyQuaternion(_qNeutralH);
          _mHandTarget.makeBasis(_vHandFwdW, _vHandSideW, _vHandPalmW);
          _qBn.setFromRotationMatrix(_mHandTarget);
          _qBnInv.copy(_qBn).invert();
          _qDeltaLoc.copy(_qBnInv).multiply(_qDeltaW).multiply(_qBn);
          _eulerMuneca.setFromQuaternion(_qDeltaLoc, 'ZYX');
          /* fase 202 · swing-twist alrededor del eje del antebrazo (mundo):
           * θ = 2·atan2( proyección de vec(q) sobre el eje , w(q) )
           * fase 203 · BLOQUE A · la medición sale de la exigencia CAPADA
           * (_qNatDeltaShared ≤ 0.55 rad) cuando el marco natural la
           * aporta: la bruta (90-160° con eje casi ⊥ al antebrazo)
           * fabricaba un twist fantasma que saturaba el roll y dejaba el
           * déficit en 58-90°. La capada es la exigencia REAL de este
           * frame — su twist al antebrazo (70 %) y su resto a la mano. */
          _vElbowDirW.subVectors(_vClampedWristW, _vElbowW);
          if (_vElbowDirW.lengthSq() > 1e-8) {
            _vElbowDirW.normalize();
            const projTw = _qDeltaW.x * _vElbowDirW.x +
              _qDeltaW.y * _vElbowDirW.y + _qDeltaW.z * _vElbowDirW.z;
            var tw0 = 2 * Math.atan2(projTw, _qDeltaW.w);
            if (tw0 > Math.PI) tw0 -= 2 * Math.PI;
            if (tw0 < -Math.PI) tw0 += 2 * Math.PI;
          } else {
            var tw0 = _eulerMuneca.x;
          }
          ultimaPose.demandaDeg.tw = +(tw0 * 180 / Math.PI).toFixed(1);
          ultimaPose.demandaDeg.fl = +(_eulerMuneca.y * 180 / Math.PI).toFixed(1);
          ultimaPose.demandaDeg.dv = +(_eulerMuneca.z * 180 / Math.PI).toFixed(1);
          /* NOTA de signo (verificada por composición de rotaciones en
           * el diagnóstico: R(ejeFA, +θ) reduce el delta 94° → 52° — el
           * roll que absorbe el twist medido es +θ, el MISMO signo del
           * swing-twist). El reparto 70/30 del dueño se conserva: la mano
           * toma el 30 % restante con su techo propio. */
          const twFore = vrTrack
            ? THREE.MathUtils.clamp(tw0 * 0.85, -1.48, 1.48)
            : THREE.MathUtils.clamp(tw0 * 0.70, -MUNECA_TW_FORE, MUNECA_TW_FORE);

          /* 3 · roll del ANTEBRAZO: el 70 % del twist (pronación natural
           * del agarre shakehand) */
          aimBoneFromRest(dom.foreArm, dom.hand, _vClampedWristW, twFore);


          /* 4 · fase 202 · RESIDUAL DIRECTO con techo anatómico ÚNICO:
           * el roll del antebrazo ya se llevó la PRONACIÓN (swing-twist
           * exacta alrededor del eje real del antebrazo); el RESIDUAL de
           * la mano se aplica como quaternion DIRECTO topado a
           * MANO_DELTA_MAX (0.70 rad ≈ 40° — la envolvente combinada de
           * flex±37°/dev−28+20°/twist±18° permite un giro unitario de
           * ~40° sin romper la muñeca). La Euler por canales mezclaba
           * ejes al moverse el neutral y saturaba la desviación con
           * demandas de −173° IMPOSIBLES (la causa del desfase de 60-90°
           * entre las dos palas que reportó el dueño). */
          /* fase 202 · CORRECCIÓN DE CONVENCIÓN (el bug central del desfase):
           * el LOCAL objetivo de la mano se calcula DIRECTO —
           *   hand_local_target = FA_mundo⁻¹ ⊗ qHandTargetQ
           * (la mano es HIJA del antebrazo: su mundo = FA ⊗ local). El
           * delta anterior (target ⊗ neutral⁻¹, un giro en MUNDO aplicado
           * como LOCAL) mezclaba marcos: la composición no conmuta y la
           * orientación pedida era OTRA rotación — el 180°/oscilación que
           * neither el roll ni la mano alcanzaban. */
          dom.foreArm.getWorldQuaternion(_qFAW);
          _qNeutralH.copy(_qFAW).invert().multiply(_qHandTargetQ);
          /* fase 203 · BLOQUE A · la DEMANDA se mide contra el REST local
           * horneado (restH): 0 ⟺ la física replica exactamente la pose
           * del bind (qNatural = socket horneado) — con el marco natural
           * (roll en el plano de la goma) cae por debajo de 25-38° */
          const angLocal = _qNeutralH.angleTo(restH);
          const angResid = angLocal;
          /* fase 203 · BLOQUE A · exigencia TOTAL de muñeca del frame:
           * el ángulo mano-local objetivo vs el neutro horneado —
           * con el marco natural (roll en el plano de la goma) cae por
           * debajo de 25° en todas las poses (antes 128–153° piruleta) */
          ultimaPose.demandaTotalDeg = +(angLocal * 180 / Math.PI).toFixed(2);
          let defResid = angLocal;
          // eje del giro local (para la compensación del torso)
          _vHandSideW.set(0, 1, 0);
          {
            _qDeltaLoc.copy(restH).invert().multiply(_qNeutralH);
            _vHandSideW.set(_qDeltaLoc.x, _qDeltaLoc.y, _qDeltaLoc.z);
            const vecLen = _vHandSideW.length();
            if (vecLen > 1e-9) _vHandSideW.divideScalar(vecLen);
          }
          /* 4-bis · TRANSFERENCIA al roll: si el residual es mayormente
           * PRONACIÓN (su eje ≈ el eje del antebrazo), el roll del
           * antebrazo absorbe el exceso DIRECTAMENTE (el ángulo medido
           * alrededor del eje — sin signos asumidos) */
          _vElbowDirW.subVectors(_vClampedWristW, _vElbowW);
          if (_vElbowDirW.lengthSq() > 1e-8) {
            _vElbowDirW.normalize();
            /* fase 203 · BLOQUE A · alinRoll en el MISMO marco: el eje del
             * delta MUNDO (_qDeltaW.xyz) contra el eje real del antebrazo
             * (mundo). Antes se comparaba el eje hand-LOCAL contra el eje
             * mundo — marcos mezclados: la transferencia al roll no
             * disparaba en guardia (alinRoll falso ≤ 0.72) y el 30 % del
             * twist caía a la mano saturando flex/dev. */
            const dWlen = Math.sqrt(_qDeltaW.x * _qDeltaW.x +
              _qDeltaW.y * _qDeltaW.y + _qDeltaW.z * _qDeltaW.z);
            const alinRoll = dWlen > 1e-9
              ? (_qDeltaW.x * _vElbowDirW.x + _qDeltaW.y * _vElbowDirW.y +
                _qDeltaW.z * _vElbowDirW.z) / dWlen
              : 0;
            if (angResid > 0.035 && Math.abs(alinRoll) > 0.40) {
              const projTw2 = _qDeltaW.x * _vElbowDirW.x +
                _qDeltaW.y * _vElbowDirW.y + _qDeltaW.z * _vElbowDirW.z;
              const theta2 = 2 * Math.atan2(projTw2, _qDeltaW.w);
              /* fase 203 · BLOQUE A · el extra es el RESIDUAL de pronación
               * tras el 70 % que ya llevó twFore (antes se re-sumaba el
               * twist COMPLETO: twFore + extra = 0.7·tw0 + tw0 ⇒ SOBREGIRO
               * de 0.7·tw0). El antebrazo termina con el twist COMPLETO de
               * la exigencia capada (canal ±129°) y la mano sólo paga el
               * flex/dev ⊥ al eje. */
              const extra = THREE.MathUtils.clamp(theta2 - twFore,
                -0.95, 0.95);
              aimBoneFromRest(dom.foreArm, dom.hand, _vClampedWristW,
                twFore + extra);
              dom.foreArm.getWorldQuaternion(_qFAW);
              _qNeutralH.copy(_qFAW).multiply(restH);
              _qNeutralInv.copy(_qNeutralH).invert();
              _qDeltaW.copy(_qHandTargetQ).multiply(_qNeutralInv);
              defResid = 2 * Math.acos(Math.min(1, Math.abs(_qDeltaW.w)));
            }
          }
          /* aplicación DIRECTA del local objetivo: slerp desde el REST
           * horneado (restH) hacia hand_local_target — el cap del ángulo
           * y la bisección del INVARIANTE recortan lo anatómico. fase
           * 203: la base del slerp es la pose de reposo REAL de la mano,
           * no el qRel del socket (±100° de sesgo fantasma). */
          const sMano = defResid > MANO_DELTA_MAX ? MANO_DELTA_MAX / defResid : 1;
          if (sMano < 1) {
            _qDeltaFinal.copy(restH).slerp(_qNeutralH, sMano);
          } else {
            _qDeltaFinal.copy(_qNeutralH);
          }
          const defFinal = defResid * (1 - sMano);
          ultimaPose.deficitMaxDeg = +(defFinal * 180 / Math.PI).toFixed(2);
          ultimaPose.aplicadoDeg.tw = +(twFore * 180 / Math.PI).toFixed(1);
          ultimaPose.aplicadoDeg.fl = +(Math.min(defResid, MANO_DELTA_MAX) *
            180 / Math.PI).toFixed(1);
          ultimaPose.aplicadoDeg.dv = 0;
          /* compensación DAMPED del déficit (torso yaw + polo): el yaw del
           * torso gira hacia el lado del eje del residual; el roll del
           * polo absorbe la pronación que el antebrazo no cupo */
          const facDef = THREE.MathUtils.clamp(1.25 - defFinal / 1.57, 0.12, 1);
          _vHandFwdW.copy(_vHandSideW);
          if (_vHandFwdW.lengthSq() > 1e-12) {
            _vHandFwdW.normalize();
            const sgnY = _vHandFwdW.y >= 0 ? 1 : -1;
            compYawSm = THREE.MathUtils.damp(compYawSm,
              THREE.MathUtils.clamp(defResid * 0.5 * sgnY * -domSign,
                -0.22, 0.22) * facDef, 4, cDt);
          }
          compPoleYSm = THREE.MathUtils.damp(compPoleYSm, 0, 4, cDt);

          // 8 · INVARIANTE DURO: ángulo(antebrazo codo→muñeca, mano
          // muñeca→Middle1) < 45° — si el local aplicado lo viola, se
          // re-escala por bisección del factor sMano (la muñeca jamás se
          // rompe; el déficit lo absorbe el cuerpo)
          dom.hand.quaternion.copy(_qDeltaFinal);
          updateBoneChain(_chainDomHand);
          dom.foreArm.getWorldQuaternion(_qFAW);
          _vElbowDirW.subVectors(_vClampedWristW, _vElbowW);
          const lenFa = _vElbowDirW.length();
          if (lenFa > 1e-5) {
            _vElbowDirW.divideScalar(lenFa);
            _qHandWorldNow.copy(_qFAW).multiply(dom.hand.quaternion);
            /* el INVARIANTE es antebrazo↔DEDOS (muñeca→Middle1 real del
             * rig — el eje de pronación haría el dot trivialmente 1) */
            if (dom.handM1) {
              _vHandFwdW.copy(dom.handM1.position).normalize()
                .applyQuaternion(_qHandWorldNow);
            } else {
              _vHandFwdW.copy(sockAn.eFinger).applyQuaternion(_qHandWorldNow);
            }
            let dotInv = _vElbowDirW.dot(_vHandFwdW);
            if (dotInv < MUNECA_INV_DOT) {
              let lo = 0, hi = sMano, sFinal = 0;
              for (let it = 0; it < 6; it++) {
                const mid = (lo + hi) * 0.5;
                _qScaleW.copy(restH).slerp(_qNeutralH, mid);
                _qHandWorldNow.copy(_qFAW).multiply(_qScaleW);
                if (dom.handM1) {
                  _vHandFwdW.copy(dom.handM1.position).normalize()
                    .applyQuaternion(_qHandWorldNow);
                } else {
                  _vHandFwdW.copy(sockAn.eFinger).applyQuaternion(_qHandWorldNow);
                }
                if (_vElbowDirW.dot(_vHandFwdW) >= MUNECA_INV_DOT) {
                  sFinal = mid; hi = mid;
                } else {
                  lo = mid;
                }
              }
              _qDeltaFinal.copy(restH).slerp(_qNeutralH, sFinal);
              dom.hand.quaternion.copy(_qDeltaFinal);
              const defInv = defResid * (1 - sFinal);
              ultimaPose.deficitMaxDeg = +(defInv * 180 / Math.PI).toFixed(2);
            }
          }

          // 9 · GUARDIA en idle (ORDEN 3.1): mezcla damp 7 de la
          // orientación hacia una guardia atlética natural (hoja ligera-
          // mente inclinada hacia delante/adentro delante del abdomen,
          // muñeca casi recta < 15°) en lugar de heredar ángulos raros de
          // espera — SÓLO la orientación: la posición sigue al mango
          // físico (fidelidad intacta)
          /* fase 202 · en NATIVO la mezcla de guardia es RELAJACIÓN por
           * déficit: el marco físico manda cuando es alcanzable (déficit
           * pequeño → blend 0) y la muñeca se relaja a la guardia natural
           * cuando el objetivo excede la anatomía (idle con la pala lejos
           * — el mango vuelve a la pose de espera del dueño < 22°) */
          if (vrTrack) {
            guardBlend = 0;
          } else if (socketDomActual && socketDomActual.nativo) {
            guardBlend = THREE.MathUtils.damp(guardBlend,
              THREE.MathUtils.clamp(
                (ultimaPose.deficitMaxDeg - 20) / 30, 0, 1), 6, cDt);
          } else {
            guardBlend = THREE.MathUtils.damp(guardBlend,
              (phase === 'idle') ? 1 : 0, 7, cDt);
          }
          if (guardBlend > 1e-3) {
            _eulerMuneca.set(0.05, 0.10, -0.12, 'ZYX');   // twist/flex/dev
            /* fase 204 · FIX del bug latente de fase 202: setFromEuler
             * recibía un QUATERNION (_qDeltaLoc) en vez del Euler — el
             * orden "undefined" fabricaba una rotación basura en la
             * mezcla de guardia (avisos «unknown order» en el arnés). */
            _qGuardDelta.setFromEuler(_eulerMuneca);
            _qDeltaFinal.slerp(_qGuardDelta, guardBlend);
            /* fase 203 · base del blend = REST horneado de la mano (la
             * guardia natural del dueño — no el marco del socket) */
            dom.hand.quaternion.copy(restH).multiply(_qDeltaFinal);
          }

          /* 10 · CORRECCIÓN DE FIDELIDAD (2 pasadas, cero alloc): con la
           * orientación ALCANZABLE de la mano (tras los clamps), el origen
           * del socket puede quedar a varios cm del agarre físico (el
           * offset del socket gira con la mano). Se mide el error
           * socket↔agarre y se desplaza la MUÑECA exactamente ese error
           * re-resolviendo la IK — la muñeca CONSERVA su quaternion LOCAL
           * (el mejor alcanzable: re-decomponer con los clamps saturados
           * reintroduciría saltos) — 2 pasadas y el socket cae en el
           * agarre aunque la muñeca no alcance la orientación exacta.
           * 4.ª revisión · ORDEN 2: la corrección queda SUSPENDIDA
           * mientras la ENVOLVENTE FENOTÍPICA esté activa (prepare/follow
           * — el armado aparta el objetivo a propósito y la pala visual
           * viaja con la mano); en el IMPACTO (envK = 0) vuelve a marchar
           * y el socket cae en el agarre < 15 mm. */
          if (vrTrack) {
            _vVrPushW.copy(ctx.targetHandWorld);
            _empujarFueraTorsoVR(_vVrPushW, dom.sideX, 0.205);
          }
          if (envK === 0) for (let itF = 0; itF < 6; itF++) {
            updateBoneChain(_chainDomHand);
            socketDomActual.grupo.getWorldPosition(_vPalmContactW);
            _vDirFidTmp.subVectors(vrTrack ? _vVrPushW : ctx.targetHandWorld, _vPalmContactW);
            if (_vDirFidTmp.lengthSq() < 6.25e-6) break;   // < 2.5 mm
            _vTargetW.add(_vDirFidTmp);
            if (vrTrack) _empujarFueraTorsoVR(_vTargetW, dom.sideX, 0.205);
            // re-solve de la IK con la muñeca corregida
            dom.arm.getWorldPosition(_vShoulderW);
            solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPoleW,
              lensDom.upper, lensDom.fore, _vElbowW, _vClampedWristW);
            /* fase 204 · la guarda «codo bajo el hombro» vive TAMBIÉN
             * dentro del bucle de fidelidad: los re-solves con el polo
             * rotado (anti-clipping/absorción) pueden subirlo de nuevo —
             * se re-inclina el polo y se re-resuelve ANTES del re-aim. */
            const remateFid = ctx.strokeType === 'smash' &&
              _vTargetW.y > _vShoulderW.y + 0.05;
            if (!vrTrack && !remateFid && _vElbowW.y > _vShoulderW.y - 0.13) {
              _vPoleW.y -= 0.34 + (_vElbowW.y - (_vShoulderW.y - 0.13));
              if (_vPoleW.lengthSq() < 1e-6) _vPoleW.set(domSign, -0.9, -0.1);
              _vPoleW.normalize();
              solveTwoBoneWorld(_vShoulderW, _vTargetW, _vPoleW,
                lensDom.upper, lensDom.fore, _vElbowW, _vClampedWristW);
            }
            const codoSobreHuella2 = Math.abs(_vElbowW.x - centroX) <=
                ctx.tableHalfWidth + 0.02 &&
              side * (_vElbowW.z - ctx.tableCenterZ) <=
                ctx.tableHalfLength + 0.02;
            const sueloWr2 = sobreHuella ? tableTopY + 0.02 : tableTopY - 0.16;
            const sueloCo2 = codoSobreHuella2 ? tableTopY + 0.02
              : tableTopY - 0.16;
            if (_vClampedWristW.y < sueloWr2) _vClampedWristW.y = sueloWr2;
            if (_vElbowW.y < sueloCo2) _vElbowW.y = sueloCo2;
            aimBoneFromRest(dom.arm, dom.foreArm, _vElbowW, 0);
            aimBoneFromRest(dom.foreArm, dom.hand, _vClampedWristW, twFore);
          }
          /* fase 202 · el local de la mano se RE-APLICA tras la corrección:
           * el re-aim del brazo/antebrazo giró el mundo de la mano (el local
           * era válido para el FA anterior) — hand_local = FA⁻¹ ⊗ objetivo
           * devuelve la mano al marco canónico EXACTO con la muñeca ya
           * clavada en el agarre */
          dom.foreArm.getWorldQuaternion(_qFAW);
          _qNeutralH.copy(_qFAW).invert().multiply(_qHandTargetQ);
          /* el LOCAL objetivo tras la fidelidad se aplica dentro del
           * INVARIANTE: slerp del local alcanzable hacia el exacto hasta
           * donde dot(antebrazo, Middle1) > 0.707 (bisección, 6 it) — la
           * muñeca llega al MÁXIMO anatómico sin dislocarse */
          updateBoneChain(_chainDomHand);
          dom.foreArm.getWorldQuaternion(_qFAW);
          _qHandWorldNow.copy(_qFAW).multiply(dom.hand.quaternion);
          if (dom.handM1) {
            _vHandFwdW.copy(dom.handM1.position).normalize()
              .applyQuaternion(_qHandWorldNow);
          } else {
            _vHandFwdW.copy(sockAn.eFinger).applyQuaternion(_qHandWorldNow);
          }
          _vElbowDirW.subVectors(_vClampedWristW, _vElbowW);
          const lenFaR = _vElbowDirW.length();
          let sExacto = 1;
          if (lenFaR > 1e-5) {
            _vElbowDirW.divideScalar(lenFaR);
            const dotR = _vElbowDirW.dot(_vHandFwdW);
            if (dotR < MUNECA_INV_DOT) {
              let lo2 = 0, hi2 = 1, sF2 = 0;
              for (let it2 = 0; it2 < 6; it2++) {
                const mid2 = (lo2 + hi2) * 0.5;
                _qScaleW.copy(dom.hand.quaternion).slerp(_qNeutralH, mid2);
                _qHandWorldNow.copy(_qFAW).multiply(_qScaleW);
                if (dom.handM1) {
                  _vHandFwdW.copy(dom.handM1.position).normalize()
                    .applyQuaternion(_qHandWorldNow);
                } else {
                  _vHandFwdW.copy(sockAn.eFinger).applyQuaternion(_qHandWorldNow);
                }
                if (_vElbowDirW.dot(_vHandFwdW) >= MUNECA_INV_DOT) {
                  sF2 = mid2; hi2 = mid2;
                } else {
                  lo2 = mid2;
                }
              }
              sExacto = sF2;
            }
          }
          /* guardián TOTAL: el local FINAL de la mano queda a ≤
           * MANO_DELTA_MAX del NEUTRO (el invariante axial no ve las
           * rotaciones alrededor de Middle1) */
          const angFin = dom.hand.quaternion.angleTo(qRel);
          if (angFin > MANO_DELTA_MAX) {
            // sobre el techo: el local actual se acerca al NEUTRO hasta el tope
            _qDeltaFinal.copy(dom.hand.quaternion)
              .slerp(qRel, 1 - MANO_DELTA_MAX / angFin);
          } else {
            // bajo el techo: hacia el objetivo EXACTO lo que reste
            _qDeltaFinal.copy(dom.hand.quaternion).slerp(_qNeutralH, sExacto);
          }
          /* guardián UNIVERSAL del techo: el local FINAL de la mano queda
           * a ≤ MANO_DELTA_MAX del neutro sea cual sea el camino que lo
           * escribió (el eje del giro puede pasar por Middle1 y el
           * invariante de dot no ve las rotaciones axiales) */
          const angPost = _qDeltaFinal.angleTo(qRel);
          if (angPost > MANO_DELTA_MAX) {
            _qDeltaFinal.slerp(qRel, 1 - MANO_DELTA_MAX / angPost);
          }
          dom.hand.quaternion.copy(_qDeltaFinal);
          updateBoneChain(_chainDomHand);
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
        /* FASE 204 · BLOQUE 1.2 · codo BAJO el hombro: diferencia de
         * altura hombro−codo (el arnés exige ≥ 0.12 m en las 4 poses) */
        dom.arm.getWorldPosition(_vTmp1);
        ultimaPose.codoHombroDxM = +(_vTmp1.y - _vElbowW.y).toFixed(4);

        /* ORDEN 5 + ORDEN 2 · pala visual (socket) y contacto de la palma
         * medido de los HUESOS VIVOS: blend Middle1/Ring1 al 58 % de la
         * palma con el MISMO desplazamiento de piel del socket
         * (+0.015 m·ePalm) — el arnés exige dist(visualGrip, palmCenter)
         * < 8 mm (100 % de los frames) y fidelidad visual↔física de la
         * hoja/normal. MUÑECA VIVA: ángulo entre el antebrazo (codo→
         * muñeca) y la mano (muñeca→Middle1) del ESQUELETO REAL — el
         * invariante < 45° del dueño se audita frame a frame. */
        if (socketDomActual && socketDomActual.grupo) {
          socketDomActual.grupo.getWorldQuaternion(_qSocketWorldQ);
          ultimaPose.socketDirW.set(0, 1, 0).applyQuaternion(_qSocketWorldQ);
          ultimaPose.socketNormalW.set(0, 0, 1).applyQuaternion(_qSocketWorldQ);
          socketDomActual.grupo.getWorldPosition(ultimaPose.socketW);
          /* 4.ª revisión · ORDEN 1 · contacto de la PALMA en el mango = el
           * PUNTO MEDIO del TÚNEL vivo (pLowerGrip↔pWeb con la piel, de
           * los huesos VIVOS): la ancla física cae en él (verificado en
           * bind a 1-2 mm) — el assert «CERO DESPEGUE» mide que el punto
           * de agarre físico siga en el centro del túnel de la palma. */
          const prefl = handedness === 'left' ? 'Left' : 'Right';
          const bP1v = bones['mixamorig:' + prefl + 'HandPinky1'];
          const bR2v = bones['mixamorig:' + prefl + 'HandRing2'];
          const bI1v = bones['mixamorig:' + prefl + 'HandIndex1'];
          const bT2v = bones['mixamorig:' + prefl + 'HandThumb2'];
          if (bP1v && bR2v && bI1v && bT2v) {
            bP1v.getWorldPosition(_vMidKnucklesW);
            bR2v.getWorldPosition(_vPalmContactW);
            _vMidKnucklesW.add(_vPalmContactW).multiplyScalar(0.5);
            bI1v.getWorldPosition(_vHandM1W);
            bT2v.getWorldPosition(_vPalmContactW);
            _vHandM1W.add(_vPalmContactW).multiplyScalar(0.5);
            // ePalm vivo del marco (para la piel del túnel)
            dom.hand.getWorldQuaternion(_qSocketWorldQ);
            _vSocketNormalTmp.copy((handedness === 'left' ?
              localMarcoL : localMarcoR).palm).applyQuaternion(_qSocketWorldQ);
            _vMidKnucklesW.addScaledVector(_vSocketNormalTmp, TUNEL_PIEL_BAJO_M);
            _vHandM1W.addScaledVector(_vSocketNormalTmp, TUNEL_PIEL_WEB_M);
            // punto medio del túnel = contacto de la palma con el mango
            ultimaPose.palmW.addVectors(_vMidKnucklesW, _vHandM1W)
              .multiplyScalar(0.5);
            // MUÑECA VIVA (invariante del dueño): codo→muñeca vs
            // muñeca→Middle1 del esqueleto REAL
            dom.handM1.getWorldPosition(_vHandM1W);
            dom.hand.getWorldPosition(_vPalmContactW);
            _vHandFwdW.subVectors(_vHandM1W, _vPalmContactW);
            _vHandPalmW.subVectors(_vClampedWristW, _vElbowW);
            const lenFaV = _vHandPalmW.length();
            const lenFiV = _vHandFwdW.length();
            if (lenFaV > 1e-5 && lenFiV > 1e-5) {
              ultimaPose.munecaDot = +(_vHandPalmW.multiplyScalar(1 / lenFaV)
                .dot(_vHandFwdW.multiplyScalar(1 / lenFiV))).toFixed(4);
              ultimaPose.munecaAngDeg = +(Math.acos(
                THREE.MathUtils.clamp(ultimaPose.munecaDot, -1, 1)) *
                180 / Math.PI).toFixed(2);
            } else {
              ultimaPose.munecaDot = 1;
              ultimaPose.munecaAngDeg = 0;
            }
          }
          // ORDEN 3.1 · ángulo de la mano vs NEUTRO en idle (< 22°):
          // delta aplicado = handWorld ⊗ (FA ⊗ qRel)⁻¹
          if (phase === 'idle') {
            dom.foreArm.getWorldQuaternion(_qFAW);
            _qNeutralH.copy(_qFAW)
              .multiply(handedness === 'left' ? _qRelL : _qRelR);
            dom.hand.getWorldQuaternion(_qHandWorldNow);
            _qDeltaLoc.copy(_qHandWorldNow).multiply(_qNeutralH.invert());
            const wC = Math.min(1, Math.abs(_qDeltaLoc.w));
            ultimaPose.idleHandAngDeg = +(2 * Math.acos(wC) * 180 / Math.PI)
              .toFixed(2);
          } else {
            ultimaPose.idleHandAngDeg = -1;
          }
          ultimaPose.socketListo = true;
        } else {
          ultimaPose.socketListo = false;
          ultimaPose.idleHandAngDeg = -1;
        }
      }

      // 4 · MEJORA 4.1 + FASE 204 · brazo libre: CONTRAPESO natural del
      // giro de hombros (delante del torso/abdomen, codo relajado bajo el
      // hombro — nunca pegado rígido a la cadera) + COREOGRAFÍA de saque
      // (hold → toss con LeftBallSocket) + máquina de poses de dedos
      // + respiración viva
      const off = getArmChain(false);
      if (off.arm && off.foreArm && off.hand) {
        medirCadenasSiCambiaEscala();

        if (vrTrack && ctx.remoteOffHandValid && ctx.remoteOffHandWorld) {
          const stServVr = ctx.serveStage || 'none';
          const servHoldVr = stServVr === 'hold';
          const servTossVr = stServVr === 'toss';
          const tossVr = ctx.tossLift ?? 0;
          const pesoServVr = servHoldVr ? 1 : (servTossVr ? Math.max(0.20, 1 - tossVr * 0.75) : 0);
          servPalmaSm = THREE.MathUtils.damp(servPalmaSm, pesoServVr, 9, cDt);

          _oneEuroVec3(vrOffPosFilt, ctx.remoteOffHandWorld, cDt, 1.8, 3.2, _vVrOffPosW);
          _vOffTargetW.copy(_vVrOffPosW);
          _empujarFueraTorsoVR(_vOffTargetW, off.sideX, 0.205 + 0.055 * servPalmaSm);
          if (servPalmaSm > 0.02) {
            _vVrTorsoLoc.copy(_vOffTargetW);
            root.worldToLocal(_vVrTorsoLoc);
            const sxOff = _vVrTorsoLoc.x * off.sideX;
            const tgX = sxOff < 0.08 ? (0.08 * off.sideX) : _vVrTorsoLoc.x;
            const tgY = Math.max(_vVrTorsoLoc.y, Math.max(tableTopY + 0.26, 1.04));
            const tgZ = Math.max(_vVrTorsoLoc.z, 0.26);
            _vVrTorsoLoc.x += (tgX - _vVrTorsoLoc.x) * servPalmaSm;
            _vVrTorsoLoc.y += (tgY - _vVrTorsoLoc.y) * servPalmaSm;
            _vVrTorsoLoc.z += (tgZ - _vVrTorsoLoc.z) * servPalmaSm;
            root.localToWorld(_vVrTorsoLoc);
            _vOffTargetW.copy(_vVrTorsoLoc);
          }

          off.arm.getWorldPosition(_vShoulderW);
          _vDirW.subVectors(_vOffTargetW, _vShoulderW);
          const dOffVr = _vDirW.length();
          const vrOffMax = (lensOff.upper + lensOff.fore) * 0.985;
          const vrOffMin = Math.abs(lensOff.upper - lensOff.fore) + 0.04;
          if (dOffVr > vrOffMax && dOffVr > 1e-6) {
            _vOffTargetW.copy(_vShoulderW).addScaledVector(_vDirW, vrOffMax / dOffVr);
          } else if (dOffVr < vrOffMin && dOffVr > 1e-5) {
            _vOffTargetW.copy(_vShoulderW).addScaledVector(_vDirW, vrOffMin / dOffVr);
          }

          _vVrWristLoc.copy(_vOffTargetW);
          root.worldToLocal(_vVrWristLoc);
          _vVrShoulderLoc.copy(_vShoulderW);
          root.worldToLocal(_vVrShoulderLoc);
          const oDx = (_vVrWristLoc.x - _vVrShoulderLoc.x) * off.sideX;
          const oDy = _vVrWristLoc.y - _vVrShoulderLoc.y;
          const oLiftK = THREE.MathUtils.clamp((oDy + 0.05) / 0.45, 0, 1);
          const oCrossK = THREE.MathUtils.clamp(-oDx / 0.45, 0, 1);
          const oWideK = THREE.MathUtils.clamp(oDx / 0.45, -0.35, 1.0);
          _vVrOffPoleMeta.set(
            off.sideX * (0.64 + 0.24 * oWideK + 0.16 * oCrossK),
            -0.84 + 0.65 * oLiftK * (1 - 0.55 * servPalmaSm) - 0.14 * servPalmaSm,
            -0.32 + 0.24 * oCrossK
          ).normalize().applyQuaternion(_qRootW);
          if (!vrOffPoleIni) {
            _vVrOffPoleW.copy(_vVrOffPoleMeta);
            vrOffPoleIni = true;
          } else {
            _vVrOffPoleW.lerp(_vVrOffPoleMeta, 1 - Math.exp(-14 * cDt)).normalize();
          }
          _vOffPoleW.copy(_vVrOffPoleW);

          solveTwoBoneWorld(
            _vShoulderW,
            _vOffTargetW,
            _vOffPoleW,
            lensOff.upper,
            lensOff.fore,
            _vElbowW,
            _vClampedWristW
          );
          _vVrForeMidW.addVectors(_vElbowW, _vClampedWristW).multiplyScalar(0.5);
          _vVrPushW.copy(_vVrForeMidW);
          if (_empujarFueraTorsoVR(_vVrPushW, off.sideX, 0.195)) {
            _vVrPushW.sub(_vVrForeMidW);
            _vOffTargetW.addScaledVector(_vVrPushW, 1.15);
            _empujarFueraTorsoVR(_vOffTargetW, off.sideX, 0.205 + 0.055 * servPalmaSm);
            _vDirW.subVectors(_vOffTargetW, _vShoulderW);
            const dOff2 = _vDirW.length();
            if (dOff2 > vrOffMax && dOff2 > 1e-6) {
              _vOffTargetW.copy(_vShoulderW).addScaledVector(_vDirW, vrOffMax / dOff2);
            }
            solveTwoBoneWorld(
              _vShoulderW,
              _vOffTargetW,
              _vOffPoleW,
              lensOff.upper,
              lensOff.fore,
              _vElbowW,
              _vClampedWristW
            );
          }

          _vOffElbowA.subVectors(_vShoulderW, _vElbowW);
          _vOffElbowB.subVectors(_vClampedWristW, _vElbowW);
          const cosOffVr = (_vOffElbowA.lengthSq() > 1e-10 && _vOffElbowB.lengthSq() > 1e-10)
            ? _vOffElbowA.dot(_vOffElbowB) / (_vOffElbowA.length() * _vOffElbowB.length())
            : 1;
          ultimaPose.offElbowDeg = +(Math.acos(THREE.MathUtils.clamp(cosOffVr, -1, 1)) * 180 / Math.PI).toFixed(1);
          ultimaPose.elbowOffW.copy(_vElbowW);
          aimBoneFromRest(off.arm, off.foreArm, _vElbowW, 0);
          aimBoneFromRest(off.foreArm, off.hand, _vClampedWristW, 0);

          let hasCtrlOffQ = false;
          if (ctx.remoteOffHandQuat && restQuats[off.hand.name]) {
            _oneEuroQuat(vrOffQFilt, ctx.remoteOffHandQuat, cDt, 2.0, 1.8, _qVrOffQ);
            off.foreArm.getWorldQuaternion(_qFAW);
            _qDesiredLocal.copy(_qFAW).invert().multiply(_qVrOffQ);
            const restHOff = restQuats[off.hand.name];
            const angOff = restHOff.angleTo(_qDesiredLocal);
            if (angOff > 0.55) {
              _qDesiredLocal.slerp(restHOff, 1 - 0.55 / angOff);
            }
            off.hand.quaternion.copy(_qDesiredLocal);
            hasCtrlOffQ = true;
          }
          if (servPalmaSm > 0.02) {
            aplicaPalmaArriba();
            if (hasCtrlOffQ && servPalmaSm < 0.99) {
              _qScaleW.copy(_qDesiredLocal).slerp(off.hand.quaternion, servPalmaSm);
              off.hand.quaternion.copy(_qScaleW);
            }
          }
          updateBoneChain(_chainOffHand);

          let moodOffVr = 'rally_relaxed';
          if (servHoldVr) moodOffVr = 'serve_cup';
          else if (servTossVr) moodOffVr = 'serve_release';
          else if (ctx.offHandMood === 'fist') moodOffVr = 'react_fist';
          else if (ctx.offHandMood === 'open') moodOffVr = 'react_open';
          if (handedness !== 'left') aplicaMaquinaDedosIzq(cDt, moodOffVr);
          ultimaPose.izqPose = moodOffVr;
          const activeVrBallSock = getActiveBallSocket(false);
          if (activeVrBallSock) {
            activeVrBallSock.updateWorldMatrix(true, false);
            activeVrBallSock.getWorldPosition(ultimaPose.leftBallW);
            ultimaPose.leftBallValid = true;
          } else {
            ultimaPose.leftBallValid = false;
          }
        } else {
        const toss = ctx.tossLift ?? 0;
        const stServ = ctx.serveStage || 'none';
        const servHold = stServ === 'hold' && ctx.serveSpotW;
        const servToss = stServ === 'toss' && ctx.serveSpotW;
        if (servHold || servToss) {
          /* FASE 204 · BLOQUE 2.3 · SAQUE REAL del rival: la mano
           * izquierda SOSTIENE la bola en el spot (hold) y la ACOMPAÑA
           * hacia arriba abriendo los dedos (toss). El objetivo de muñeca
           * sale del SPOT del juego (c12) — la física c04 queda byte a
           * byte y la continuidad visual < 10 mm la garantiza la
           * corrección de ancla que sigue al solve. */
          _vServSpotW.copy(ctx.serveSpotW);
          const alza = servToss ? toss * 0.45 : 0;
          /* el ANCLA (palma + bola/piel) vive ~0.024 m sobre la muñeca
           * con la palma arriba (el resto del offset — 0.068 por el eje
           * de los dedos — lo aprende servCorr y lo clava el bucle de
           * corrección intra-frame): el objetivo de muñeca nace JUSTO
           * bajo el spot, dentro del alcance real del brazo. */
          _vOffTargetW.set(_vServSpotW.x,
            _vServSpotW.y - (0.024 - alza * 0.35), _vServSpotW.z - 0.02)
            .add(servCorr);
        } else {
          // objetivo del dueño en espacio local de root: (0.24·offSideX,
          // tableTopY+0.16+tossLift·0.28+breath·0.012, 0.34+tossLift·0.14)
          // FASE 204 · BLOQUE 2.2 · CONTRAPESO: la mano libre se abre al
          // lado OPUESTO del giro de hombros (−yawRad·0.14 en root-local
          // — cuando el torso arma hacia su derecha, la izquierda cruza
          // al frente contrapesando, como un jugador real)
          const equilibra = phase === 'prepare'
            ? (isBH ? -0.07 : 0.07) * (0.5 + 0.5 * strokeIntensitySm) : 0;
          _vLocalTmp.set(
            0.24 * off.sideX + equilibra - yawRad * 0.14,
            tableTopY + 0.16 + toss * 0.28 + Math.sin(breathPhase) * 0.012,
            0.34 + toss * 0.14 + (phase === 'prepare' ? 0.05 : 0)
          );
          _vOffTargetW.copy(_vLocalTmp);
          root.localToWorld(_vOffTargetW);
        }

        // banda de flexión del codo libre (ley de los cosenos): el radio
        // hombro→muñeca se acota a [d(65°), d(105°)] — el codo queda
        // SIEMPRE doblado dentro de la banda, jamás colgando recto.
        // FASE 204 · el SAQUE (hold/toss) usa la banda EXTENDIDA +0.06 m
        // (codo ≈ 60° — un sacador real abre el brazo para el lanzamiento;
        // sin ella el spot del juego queda fuera del radio y el ancla no
        // alcanza la continuidad < 10 mm).
        const dMaxServ = (servHold || servToss) ? offDmax + 0.06 : offDmax;
        off.arm.getWorldPosition(_vShoulderW);
        _vDirW.subVectors(_vOffTargetW, _vShoulderW);
        const dOff = _vDirW.length();
        if (dOff > dMaxServ) {
          _vOffTargetW.copy(_vShoulderW).addScaledVector(_vDirW, dMaxServ / dOff);
        } else if (dOff < offDmin && dOff > 1e-5) {
          _vOffTargetW.copy(_vShoulderW).addScaledVector(_vDirW, offDmin / dOff);
        }

        // polo del codo libre (FASE 204): relajado bajo el hombro y
        // delante del abdomen (root-local: (0.70·offSideX, −0.62, −0.20))
        _vLocalTmp.set(0.70 * off.sideX, -0.62, -0.20);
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

        /* FASE 204 · BLOQUE 2 · palma ARRIBA (peso damped del saque) */
        const pesoServ = servHold ? 1
          : (servToss ? Math.max(0.15, 1 - toss * 0.8) : 0);
        servPalmaSm = THREE.MathUtils.damp(servPalmaSm, pesoServ, 7, cDt);
        aplicaPalmaArriba();

        /* FASE 204 · BLOQUE 2.3 · CONTINUIDAD DEL SAQUE (< 10 mm): el
         * ANCLA LeftBallSocket (no la muñeca) debe caer en el spot del
         * juego. La corrección corre DESPUÉS del aim y de la palma arriba
         * (el ancla depende de ambos) y re-aplica las DOS capas en cada
         * iteración. La física c04 nunca se toca. */
        const activeIkBallSock = getActiveBallSocket(false);
        if ((servHold || servToss) && activeIkBallSock) {
          for (let itA = 0; itA < 4; itA++) {
            activeIkBallSock.updateWorldMatrix(true, false);
            activeIkBallSock.getWorldPosition(_vAnclaIzqW);
            _vNatMix.subVectors(_vServSpotW, _vAnclaIzqW);
            const errAncla = _vNatMix.length();
            if (errAncla < 0.004 || errAncla > 0.35) break;
            _vOffTargetW.add(_vNatMix);
            _vDirW.subVectors(_vOffTargetW, _vShoulderW);
            const dO2 = _vDirW.length();
            if (dO2 > dMaxServ) {
              _vOffTargetW.copy(_vShoulderW)
                .addScaledVector(_vDirW, dMaxServ / dO2);
            } else if (dO2 < offDmin && dO2 > 1e-5) {
              _vOffTargetW.copy(_vShoulderW)
                .addScaledVector(_vDirW, offDmin / dO2);
            }
            solveTwoBoneWorld(_vShoulderW, _vOffTargetW, _vOffPoleW,
              lensOff.upper, lensOff.fore, _vElbowW, _vClampedWristW);
            aimBoneFromRest(off.arm, off.foreArm, _vElbowW, 0);
            aimBoneFromRest(off.foreArm, off.hand, _vClampedWristW, 0);
            aplicaPalmaArriba();
          }
          /* fase 204 · el residual FINAL alimenta la corrección
           * persistente del siguiente frame (clamp ±0.30 m — nunca
           * persigue imposibles); fuera del saque decae a cero. */
          activeIkBallSock.updateWorldMatrix(true, false);
          activeIkBallSock.getWorldPosition(_vAnclaIzqW);
          _vNatMix.subVectors(_vServSpotW, _vAnclaIzqW);
          if (_vNatMix.length() < 0.30) {
            servCorr.addScaledVector(_vNatMix, 0.6);   // parcial: sin oscilar
            if (servCorr.length() > 0.25) servCorr.setLength(0.25);
          }
        } else {
          servCorr.multiplyScalar(Math.max(0, 1 - 3 * cDt));   // decae
        }

        /* FASE 204 · BLOQUE 2.1 · MÁQUINA DE POSES de los dedos
         * izquierdos (slerp amortiguado, cero alloc). Prioridad:
         * saque (cup/release) > reacción entre puntos > rally (con la
         * tensión +15 % en el INSTANTE del impacto). */
        let poseIzq = 'rally_relaxed';
        if (stServ === 'hold') poseIzq = 'serve_cup';
        else if (stServ === 'toss') poseIzq = 'serve_release';
        else if (ctx.offHandMood === 'fist' || ctx.offHandMood === 'open') {
          poseIzq = ctx.offHandMood === 'fist' ? 'react_fist' : 'react_open';
        } else if (phase === 'swing') poseIzq = 'rally_impact';
        aplicaMaquinaDedosIzq(cDt, poseIzq);
        ultimaPose.izqPose = poseIzq;
        if (activeIkBallSock) {
          activeIkBallSock.updateWorldMatrix(true, false);
          activeIkBallSock.getWorldPosition(ultimaPose.leftBallW);
          ultimaPose.leftBallValid = true;
        } else {
          ultimaPose.leftBallValid = false;
        }
        }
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
          // Fase B · orientación de cabeza/cuello en mundo (+Z = mirada, +Y = arriba;
          // idéntico a NetLink.quatFromNet(smp.hq)) con clamps anti-Exorcista y 70/30 Head/Neck.
          if (!vrTrack) _qVrHeadW.copy(ctx.remoteHeadQuat);
          _qDeltaRootW.copy(_qRootInvW).multiply(_qVrHeadW);
          _eulerTmp.setFromQuaternion(_qDeltaRootW, 'YXZ');
          const yawC = THREE.MathUtils.clamp(_eulerTmp.y, -0.68, 0.68);
          const pitchC = THREE.MathUtils.clamp(_eulerTmp.x, -0.58, 0.55);
          const rollC = THREE.MathUtils.clamp(_eulerTmp.z, -0.40, 0.40);
          _eulerTmp.set(pitchC, yawC, rollC, 'YXZ');
          _qDeltaRootW.setFromEuler(_eulerTmp);
          _qDeltaW.copy(_qRootW).multiply(_qDeltaRootW).multiply(_qRootInvW);
          if (!headInit) {
            smoothHeadDelta.copy(_qDeltaW);
            headInit = true;
          } else {
            smoothHeadDelta.slerp(_qDeltaW, 1 - Math.exp(-cDt / 0.045));
          }
          if (restQuats[head.name]) {
            _qScaleW.set(0, 0, 0, 1).slerp(smoothHeadDelta, 0.70);
            applyWorldDeltaFromRest(head, restQuats[head.name], _qScaleW);
          }
          if (neck && restQuats[neck.name]) {
            _qScaleW.set(0, 0, 0, 1).slerp(smoothHeadDelta, 0.30);
            applyWorldDeltaFromRest(neck, restQuats[neck.name], _qScaleW);
          }
        } else {
          head.getWorldPosition(_vHeadPosW);
          /* FASE 204 · BLOQUE 1.3 · MIRADA CONTEXTUAL: sigue la BOLA
           * durante el peloteo y dirige la mirada al HMD del jugador
           * justo antes de sacar y entre puntos (mezcla damped — cero
           * cortes). Sin bola viva y sin HMD → centro de la mesa. */
          gazeSm = THREE.MathUtils.damp(gazeSm,
            THREE.MathUtils.clamp(ctx.gazeHmdK || 0, 0, 1), 5, cDt);
          if (ctx.ballPosWorld) {
            _vLookTargetW.copy(ctx.ballPosWorld);
            if (ctx.playerHeadWorld && gazeSm > 0.01) {
              _vLookTargetW.lerp(ctx.playerHeadWorld, gazeSm);
            }
          } else if (ctx.playerHeadWorld) {
            _vLookTargetW.copy(ctx.playerHeadWorld);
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
            _qScaleW.set(0, 0, 0, 1).slerp(smoothHeadDelta, 0.75 * _mcCabezaK);
            applyWorldDeltaFromRest(head, restQuats[head.name], _qScaleW);
          }
          if (neck && restQuats[neck.name]) {
            _qScaleW.set(0, 0, 0, 1).slerp(smoothHeadDelta, 0.25 * _mcCabezaK);
            applyWorldDeltaFromRest(neck, restQuats[neck.name], _qScaleW);
          }
        }
      }
      }   // fin !mcCuerpo · F205 REGLA 4 (el clip posee los huesos listados)

      if (mcCuerpo) {
        if (stServFoot === 'hold' || stServFoot === 'toss') {
          updateBoneChain(_chainOffArm);
          const activeMcBallSock = getActiveBallSocket(true);
          if (activeMcBallSock) {
            activeMcBallSock.updateWorldMatrix(true, false);
            activeMcBallSock.getWorldPosition(ultimaPose.leftBallW);
            ultimaPose.leftBallValid = true;
          } else {
            const bOffH = bones[handedness === 'left' ? 'mixamorig:RightHand' : 'mixamorig:LeftHand'];
            if (bOffH) {
              bOffH.getWorldPosition(_vAnclaIzqW);
              _vAnclaIzqW.y += 0.045;
              ultimaPose.leftBallW.copy(_vAnclaIzqW);
              ultimaPose.leftBallValid = true;
            } else {
              ultimaPose.leftBallValid = false;
            }
          }
        } else {
          ultimaPose.leftBallValid = false;
        }
      }

      /* MEJORA 5 · cierre del registro de pose del frame: pasillo
       * biomecánico de ambas manos en root-local (los asserts duros del
       * dueño lo miden también por su cuenta; aquí queda expuesto para
       * getUltimaPose()). */
      /* fase 204 · BLOQUE 1.1 · el marco natural YA NO ancla en el codo
       * del frame anterior (vRef de torso estable — fin del bucle del
       * «codo en jarra»; la micro-iteración de fase 202 se RETIRA). */
      ultimaPose.fase = faseDip;
      ultimaPose.lungeT = +lungeT.toFixed(3);
      ultimaPose.vrTrack = vrTrack;
      ultimaPose.crouchM = +vrCrouchM.toFixed(3);
      prevVrTrack = vrTrack;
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

      /* =================================================================
       * fase 202 · ORDEN 2 · MARCO MUNDIAL REAL DEL CLON YA RENDERIZADO:
       * se lee de la matrixWorld del clon hijo de PaddleSocket DESPUÉS de
       * aplicar IK + clamp de muñeca (NUNCA el objetivo previo): centro
       * de goma (bladeOff del asset en local del clon — el MISMO punto
       * que el disco físico), normal +Z y eje +Y — el arnés y el probe
       * exigen goma↔disco < 15 mm · dot normal > 0.94 · dot eje > 0.92.
       * ================================================================= */
      if (palaClonVisual && socketDomActual) {
        updateBoneChain(_chainDomHand);
        _vClonGoma.set(0, 0, 0);
        // centro de goma del asset en LOCAL del clon = bladeOff del marco
        // calibrado (frame agarre del GLB, metros — el MISMO punto que el
        // disco físico usa; sin él, contrato de pala_real 0.1165)
        let gomaOk = false;
        try {
          const Gc = (typeof window !== 'undefined') ? window.__PP_PADDLE_GEOM : null;
          if (Gc && Gc.calibrated) {
            _vClonGoma.set(Gc.bladeOffX, Gc.bladeOffY, Gc.bladeOffZ);
            gomaOk = true;
          }
        } catch (eGc) { /* headless sin window */ }
        if (!gomaOk) _vClonGoma.set(0, 0.1165, 0);
        _vClonGoma.applyMatrix4(palaClonVisual.matrixWorld);
        ultimaPose.clonGomaW.copy(_vClonGoma);
        palaClonVisual.getWorldQuaternion(_qClonW);
        ultimaPose.clonNormalW.set(0, 0, 1).applyQuaternion(_qClonW);
        ultimaPose.clonEjeYW.set(0, 1, 0).applyQuaternion(_qClonW);
        /* FASE 204 · BLOQUE 1.1 · la punta de la pala JAMÁS apunta al
         * suelo en guardia/peloteo: componente Y del eje mango visual */
        ultimaPose.palaYAxisY = +ultimaPose.clonEjeYW.y.toFixed(3);
        ultimaPose.clonListo = true;
      } else {
        ultimaPose.clonListo = false;
        ultimaPose.palaYAxisY = 1;
      }

      /* AVT5 · fase 326 → 329 · GUARDIA UNIVERSAL DE MESA (regla del dueño,
       * vale para TODOS los avatares 3D y TODOS los modos — IA, mocap,
       * saque, VR-track): barrido de TODOS los huesos contra la huella XZ
       * de la mesa en el MISMO marco que la física c04. VIOLACIÓN = hueso
       * dentro de la huella por debajo del borde superior − 2 cm de piel,
       * o hueso de TORSO (cadera/columna/pecho/cuello/cabeza) dentro de la
       * huella a cualquier altura.
       * FASE 329 (bug del dueño: «golpean la bola desde lejos») · dos
       * correcciones estructurales:
       *  1) la profundidad se medía contra el borde LEJANO (desplazada
       *     2·halfLength) y el empuje de raíz NUNCA disparó — el margen
       *     duro 0.85 de fase 325 hacía todo el trabajo. Ahora se mide
       *     desde el borde PROPIO: depthIn = halfLength − side·(z − cZS)
       *     (>0 = dentro), y la raíz se empuja hacia fuera en el frame.
       *  2) los PIES del mocap se clampan HUESO A HUESO (el tramo de
       *     zancada que invade la huella DESLIZA al borde — sin IK de
       *     pierna es el compromiso honesto entre «cuerpo cerca de su
       *     pala» y «ningún pie bajo la losa»). La corrección es
       *     STATELESS: se deshace al inicio del frame (el mixer re-muestra
       *     el clip) y se re-aplica medida en mano. Los pies corregidos
       *     no votan al push de raíz. Los HOMBROS quedaron fuera de la
       *     familia torso (son del brazo — ver _RE_TORSO_MESA). */
      if (ctx && ctx.tableHalfLength > 0) {
        const cZS = ctx.tableCenterZ, hLS = ctx.tableHalfLength,
              hWS = ctx.tableHalfWidth;
        let piesB = root.userData.__piesBones;
        if (!piesB) {
          piesB = [];
          root.traverse((o) => {
            if (o.isBone && _RE_PIE_MESA.test(o.name || '')) piesB.push(o);
          });
          root.userData.__piesBones = piesB;
        }
        let pieRestored = false;
        for (const bP of piesB) {
          const dP = bP.userData.__pieUlt;
          if (dP && (dP.x || dP.y || dP.z)) {
            bP.position.sub(dP);
            dP.set(0, 0, 0);
            pieRestored = true;
          }
        }
        if (pieRestored) updateBoneChain(_chainLegs);
        let pushS = 0;
        for (let biS = 0; biS < _allBones.length; biS++) {
          const oS = _allBones[biS];
          _vSweepW.setFromMatrixPosition(oS.matrixWorld);
          if (Math.abs(_vSweepW.x) > hWS) continue;
          const profS = hLS - side * (_vSweepW.z - cZS);   // >0 = dentro
          if (profS <= -0.02) continue;
          if (_RE_PIE_MESA.test(oS.name || '')) {
            if (profS > -0.03) {
              const salir = profS + 0.03;
              oS.parent.updateMatrixWorld(true);
              _mInvPie.copy(oS.parent.matrixWorld).invert();
              _vLocPie.set(0, 0, side * salir)
                .transformDirection(_mInvPie).multiplyScalar(salir);
              oS.position.add(_vLocPie);
              let dP = oS.userData.__pieUlt;
              if (!dP) {
                dP = new THREE.Vector3();      // UNA vez por hueso (bind)
                oS.userData.__pieUlt = dP;
              }
              dP.copy(_vLocPie);
              oS.updateMatrixWorld(true);
            }
            continue;                          // los pies no votan al push
          }
          if ((_vSweepW.y < tableTopY - 0.02) ||
              _RE_TORSO_MESA.test(oS.name || '')) {
            if (profS > pushS) pushS = profS;
          }
        }
        if (pushS > 0) {
          const kS = Math.min(pushS + 0.02, 0.6);
          if (side < 0) root.position.z -= kS;
          else root.position.z += kS;
          root.updateMatrixWorld(true);
        }
      }
      if (!vrTrack && palaClonVisual && ctx) _guardPalaCuerpoYMesa(ctx);
      } finally {
        if (_savedParent) {
          root.parent = _savedParent;
          if (_savedParent.updateWorldMatrix) _savedParent.updateWorldMatrix(true, false);
          root.updateMatrixWorld(true);
        } else {
          const domFin = getArmChain(true);
          const offFin = getArmChain(false);
          if (domFin.hand) domFin.hand.updateMatrixWorld(true);
          if (offFin.hand) offFin.hand.updateMatrixWorld(true);
        }
      }
    }

    function setHandedness(hand) {
      if (modoNativo) {
        const wantLeft = (hand === 'left') && Boolean(sockets.Left && sockets.Left.nativo);
        const nextHand = wantLeft ? 'left' : (sockets.Right && sockets.Right.nativo ? 'right' : 'left');
        const changed = (nextHand !== handedness);
        handedness = nextHand;
        _aplicarDedosLateralidad(handedness === 'left');
        const domN = getArmChain(true);
        if (domN.hand && paddleMount.parent !== domN.hand) {
          domN.hand.add(paddleMount);
        }
        socketDomActual = (handedness === 'left') ? sockets.Left : sockets.Right;
        if (palaClonVisual) montarPalaNativa(palaClonVisual);
        lensDom = medirCadena(getArmChain(true), lensDom);
        lensOff = medirCadena(getArmChain(false), lensOff);
        medirSignosHombros();
        refrescaNombresCadenas();
        _rebuildPerfChains();
        if (changed && _mcMixer) _mcReconstruirParaLateralidad();
        return;
      }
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
      _rebuildPerfChains();
      /* MEJORA 3 + ORDEN 4 · el agarre shakehand (dominante) y la mano
       * libre relajada se RE-APLICAN al cambiar la lateralidad: los
       * huesos de dedos de cada mano reciben su pose según su nuevo rol
       * con sus ejes auto-detectados, y el cierre fino se re-afina contra
       * el socket de la nueva mano dominante (ORDEN 1.3). */
      aplicarPoseDedos(true);
      aplicarPoseDedos(false);
      afinarCierreDedos();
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
        // auto-detectados de la mano dominante (auditoría del arnés) +
        // base anatómica local y ficha del MONTAJE medido (asserts del
        // dueño: anti-inversión · hueco de palma)
        socket: socketDomActual ? {
          pref: socketDomActual.pref,
          nativo: Boolean(socketDomActual.nativo),
          posLocal: socketDomActual.grupo.position.toArray()
            .map((v) => +v.toFixed(4)),
          // fase 202 · el marco NATIVO extraído del GLB del dueño
          qSocketInHand: socketDomActual.qSocketInHand
            ? socketDomActual.qSocketInHand.toArray().map((v) => +v.toFixed(6)) : null,
          vOffsetM: socketDomActual.vOffsetM
            ? socketDomActual.vOffsetM.toArray().map((v) => +v.toFixed(5)) : null,
          ejesFlexion: flexEje[socketDomActual.pref] || null,
          eFinger: socketDomActual.eFinger.toArray()
            .map((v) => +v.toFixed(4)),
          eRadial: socketDomActual.eRadial.toArray()
            .map((v) => +v.toFixed(4)),
          ePalm: socketDomActual.ePalm.toArray()
            .map((v) => +v.toFixed(4)),
          handleDir: socketDomActual.handleDir.toArray()
            .map((v) => +v.toFixed(4)),
          fhNormal: socketDomActual.fhNormal.toArray()
            .map((v) => +v.toFixed(4)),
          // 4.ª revisión · ORDEN 1 · el TÚNEL de agarre medido (puntos y
          // métricas para los asserts de contacto del arnés)
          eRadialAnatomico: socketDomActual.eRadialAnatomico.toArray()
            .map((v) => +v.toFixed(4)),
          pWeb: socketDomActual.pWeb.toArray().map((v) => +v.toFixed(4)),
          pLowerGrip: socketDomActual.pLowerGrip.toArray()
            .map((v) => +v.toFixed(4)),
          dirTunel: socketDomActual.dirTunel.toArray()
            .map((v) => +v.toFixed(4)),
          tunLenM: +socketDomActual.tunLenM.toFixed(4),
          anclaLocal: +socketDomActual.anclaLocal.toFixed(4),
          tunelValido: socketDomActual.tunelValido,
          distHandM1: +socketDomActual.distHandM1.toFixed(4),
          escala: +socketDomActual.escala.toFixed(5),
          posProyFinger: +socketDomActual.posProyFinger.toFixed(4),
          posSkinPalmM: +socketDomActual.posSkinPalmM.toFixed(4),
        } : null,
        // 4.ª revisión · ORDEN 1 · ficha del montaje con el cuello medido
        montaje: {
          listo: montaje.listo, ok: montaje.ok, nativo: montaje.nativo,
          altoClonM: montaje.altoClonM, factorEscala: +montaje.factorEscala.toFixed(5),
          dotRadial: +montaje.dotRadial.toFixed(4),
          dotFinger: +montaje.dotFinger.toFixed(4),
          dotTunel: +montaje.dotTunel.toFixed(4),
          neckLenM: +montaje.neckLenM.toFixed(4),
          idxDotFH: +montaje.idxDotFH.toFixed(4),
          thumbDotFH: +montaje.thumbDotFH.toFixed(4),
          distBladeM: +montaje.distBladeM.toFixed(4),
          volteosDir: montaje.volteosDir,
          volteosTwist: montaje.volteosTwist,
          bladeInHand: montaje.bladeInHand.toArray()
            .map((v) => +v.toFixed(4)),
          buttInHand: montaje.buttInHand.toArray()
            .map((v) => +v.toFixed(4)),
        },
        // fase 202 · modo del socket (nativo = PaddleSocket del GLB)
        socketNativo: modoNativo,
        // ORDEN 1.3 · multiplicadores de cierre fino por dedo
        cierreDedos: { ...MULT_CIERRE },
      };
    }

    function getUltimaPose() {
      return ultimaPose;
    }

    /* ===================================================================
     * FASE 205 · MOCAP/CASCADEUR (30 FPS) — clips reales del dueño sobre
     * un THREE.AnimationMixer montado en ESTE esqueleto mixamorig.
     * -----------------------------------------------------------------
     * · El clip es la CAPA BASE de pose; el IK de arriba es la capa
     *   correctiva: la muñeca dominante SIEMPRE cae en el agarre real de
     *   la pala física (pala sagrada, regla 1) y los pesos _mc* apagan
     *   las capas procedurales que el clip sustituye (respiración, sway,
     *   columna, mirada, palma del saque) — sin doble animación.
     * · Regla 1 del dueño: los dedos de la mano DERECHA jamás reciben
     *   curvas (filtro defensivo en la remapación — los 5 clips reales
     *   no traen ninguna: la cadena derecha acaba en RightHand).
     * · CERO allocations por frame: acciones y temporales nacen UNA vez
     *   en la carga; el frame sólo llama métodos y reusa los _mc*.
     * · Fallback (BLOQUE 1): clip ausente → el disponible más cercano →
     *   idle; sin mixer todo sigue EXACTO como antes (fase 204 intacta).
     * =================================================================== */
    const MC_FPS = 30;
    const MC_CLIPS = {
      idle: { role: 'idle', tImpact: -1, tRelease: -1, impactOffX: -0.45, impactOffZ: 0.35 },
      golpe: { role: 'stroke', tImpact: 20 / MC_FPS, tRelease: -1, impactOffX: -0.60, impactOffZ: 0.45 },
      golpe_alto: { role: 'stroke', tImpact: 12 / MC_FPS, tRelease: -1, impactOffX: -0.48, impactOffZ: 0.68 },
      reves: { role: 'stroke', tImpact: 15 / MC_FPS, tRelease: -1, impactOffX: -0.07, impactOffZ: 0.58 },
      defensivo: { role: 'stroke', tImpact: 10 / MC_FPS, tRelease: -1, impactOffX: -0.62, impactOffZ: 0.46 },
      saque: { role: 'serve', tImpact: 39 / MC_FPS, tRelease: 25 / MC_FPS, impactOffX: -0.20, impactOffZ: 0.73 },
      saque_reves: { role: 'serve', tImpact: 26 / MC_FPS, tRelease: 23 / MC_FPS, impactOffX: 0.03, impactOffZ: 0.26 },
      reves_medio: { role: 'stroke', tImpact: 32 / MC_FPS, tRelease: -1, impactOffX: 0.16, impactOffZ: 0.69 },
      reves_bajo: { role: 'stroke', tImpact: 32 / MC_FPS, tRelease: -1, impactOffX: 0.05, impactOffZ: 0.72 },
      reves_alto: { role: 'stroke', tImpact: 32 / MC_FPS, tRelease: -1, impactOffX: 0.05, impactOffZ: 0.85 },
      dejada_derecha: { role: 'stroke', tImpact: 28 / MC_FPS, tRelease: -1, impactOffX: -0.45, impactOffZ: 1.60 },
      dejada_reves: { role: 'stroke', tImpact: 25 / MC_FPS, tRelease: -1, impactOffX: -0.03, impactOffZ: 1.73 },
      estirada_derecha: { role: 'stroke', tImpact: 31 / MC_FPS, tRelease: -1, impactOffX: -0.78, impactOffZ: 1.61 },
      estirada_reves: { role: 'stroke', tImpact: 25 / MC_FPS, tRelease: -1, impactOffX: 0.80, impactOffZ: 1.79 },
    };
    // cadena de fallback: prioridad de similitud (se completa con cualquier clip registrado)
    const MC_FALLBACK = {
      golpe: ['golpe_alto', 'reves', 'defensivo'],
      golpe_alto: ['golpe', 'defensivo', 'reves'],
      reves: ['golpe', 'defensivo'],
      defensivo: ['golpe', 'reves'],
      saque: ['saque_reves', 'golpe', 'reves'],
      saque_reves: ['saque', 'reves', 'golpe'],
      reves_medio: ['reves', 'reves_bajo', 'golpe'],
      reves_bajo: ['reves_medio', 'reves', 'defensivo'],
      reves_alto: ['reves_medio', 'golpe_alto', 'reves'],
      dejada_derecha: ['defensivo', 'golpe', 'dejada_reves'],
      dejada_reves: ['reves', 'reves_bajo', 'dejada_derecha'],
      estirada_derecha: ['golpe', 'defensivo', 'dejada_derecha'],
      estirada_reves: ['reves_medio', 'reves', 'dejada_reves'],
    };
    const MC_TS_MIN = 0.55, MC_TS_MAX = 2.05;  // BLOQUE 2.2 · rango completo para smashes y globos
    let _mcMixer = null;                       // un solo AnimationMixer
    const _mcAcc = {};                         // id -> acción principal
    const _mcSlots = {};                       // id -> [acc0, acc1] para one-shots ping-pong
    const _mcSlotIdx = {};                     // id -> 0|1
    const _mcInfo = {};                        // id -> { dur, tImpact, tRelease }
    const _mcMeta = {};                        // id -> auto-calibración 3D medida en carga
    const _mcClipsRaw = {};                    // id -> { clip, role, metaOpt }
    const _mcStrokeIds = [];                   // IDs activos de golpeo
    const _mcServeIds = [];                    // IDs activos de saque
    const _mcEventIds = [];                    // IDs activos de celebracion / derrota
    const _mcListaOut = { strokes: _mcStrokeIds, serves: _mcServeIds, events: _mcEventIds, hasIdle: false };
    const _mcAllAccs = [];                     // todas las acciones registradas (cero allocs en frame)
    const _mcOneShotAccs = [];                 // acciones one-shot (peso de golpe activo)
    const _mcRefQ = {};                        // uuid -> [x,y,z,w] hemisferio de referencia (load-time)
    let _mcCurAcc = null;                      // acción actualmente dominante
    let _mcActivo = null;                      // clip una-vez en curso (null = idle)
    let _mcSaqueEnMarcha = false;
    let _mcRetornando = false;                 // crossfade de vuelta a idle ya lanzado
    let _mcGolpeado = false;                   // el golpe actual ya impactó su bola
    let _mcRestHip = null;                     // rest de la cadera (load-time)
    let _mcHips = null;
    let sideSignLast = -1;
    let lastTableCenterZ = -1.6;
    let lastTableHalfL = 1.37;
    let lastTableHalfW = 0.7625;
    let lastTableTopY = 0.76;
    let _mcHitHoldT = 0;
    let _mcSaqueSelIdx = 0;
    let _mcEventoSelIdx = 0;
    let _mcTargetSmIni = false;
    let _mcIkWSm = 0;
    let _mcLockSm = 0;
    let _mcPoleIni = false;
    let _mcPostOffValid = false;
    let _mcStrikeSnapFrames = 0;
    let _mcPrevDomIni = false;
    let _mcOffBalW = 0;
    let _mcOffBalIni = false;
    let _mcOffLatSm = 0;
    let _mcOffZSm = 0;
    let _mcGazeHmdSm = 0;
    let _mcGazeIni = false;
    let _mcHeadYawSm = 0;
    let _mcHeadPitchSm = 0;
    let _mcLungeReachSm = 0;
    let _mcSideYawSm = 0;
    let _mcPrevHipX = 0;
    let _mcPrevHipInit = false;
    const _mcOvNames = [
      'mixamorig:Hips',
      'mixamorig:Spine', 'mixamorig:Spine1', 'mixamorig:Spine2',
      'mixamorig:LeftShoulder', 'mixamorig:RightShoulder',
      'mixamorig:RightArm', 'mixamorig:RightForeArm', 'mixamorig:RightHand',
      'mixamorig:LeftArm', 'mixamorig:LeftForeArm', 'mixamorig:LeftHand',
      'mixamorig:Neck', 'mixamorig:Head',
    ];
    const _mcOvSavedQ = _mcOvNames.map(() => new THREE.Quaternion());
    const _mcOvSavedHipsPos = new THREE.Vector3();
    let _mcOvSavedValid = false;
    const _mcOrganico = {
      activo: false,
      preset: 'original',
      suavizadoClip: 0.0,
      inerciaCorporal: 0.0,
      suavidadTransicion: 0.0,
      microVida: 0.0,
      seguimientoVivo: 1.0,
    };
    if (preset && preset.calidadOrganica && typeof preset.calidadOrganica === 'object') {
      const co = preset.calidadOrganica;
      _mcOrganico.activo = co.activo !== undefined ? Boolean(co.activo) : true;
      if (co.preset) _mcOrganico.preset = String(co.preset);
      if (typeof co.suavizadoClip === 'number') _mcOrganico.suavizadoClip = THREE.MathUtils.clamp(co.suavizadoClip, 0, 1);
      if (typeof co.inerciaCorporal === 'number') _mcOrganico.inerciaCorporal = THREE.MathUtils.clamp(co.inerciaCorporal, 0, 1);
      if (typeof co.suavidadTransicion === 'number') _mcOrganico.suavidadTransicion = THREE.MathUtils.clamp(co.suavidadTransicion, 0, 1);
      if (typeof co.microVida === 'number') _mcOrganico.microVida = THREE.MathUtils.clamp(co.microVida, 0, 1);
      if (typeof co.seguimientoVivo === 'number') _mcOrganico.seguimientoVivo = THREE.MathUtils.clamp(co.seguimientoVivo, 0, 1.4);
    }
    const _mcOrgBoneNames = [
      'mixamorig:Hips', 'mixamorig:Spine', 'mixamorig:Spine1', 'mixamorig:Spine2',
      'mixamorig:LeftShoulder', 'mixamorig:RightShoulder',
      'mixamorig:Neck', 'mixamorig:Head',
    ];
    const _mcOrgBoneMul = [1.30, 1.30, 1.30, 1.30, 1.05, 1.05, 0.85, 0.85];
    const _mcOrgPrevQ = _mcOrgBoneNames.map(() => new THREE.Quaternion());
    const _mcOrgPrevOffArmQ = new THREE.Quaternion();
    const _mcOrgPrevOffForeQ = new THREE.Quaternion();
    let _mcOrgInit = false;
    const _mcReglas = {
      agresividad: 0.5,
      umbralAltoY: 0.38,
      umbralUrgenteS: 0.36,
      ordenSaques: null,
      preferenciaClips: null,
      preferenciaTags: null,
      permitidos: null,
      selectorGolpe: null,
      selectorSaque: null,
    };
    // pesos del frame (re-usados; los escribe actualizarMocap):
    let _mcVidaK = 1, _mcTorsoK = 1, _mcCabezaK = 1, _mcLibreK = 1;
    let _mcCorrSuavK = 0;                      // micro-corrección amortiguada
    const _mcCorrTmp = new THREE.Vector3();
    // estado para el puente (objeto RE-USADO — mocapEstado no asigna)
    const _mcEstado = { activo: 'idle', t: 0, tImpact: -1, tRelease: -1,
      saqueEnMarcha: false, listo: false, frame: 0, fTot: 0, ts: 1,
      manda: false };

    function _mcInferRole(id, metaOpt) {
      if (metaOpt && metaOpt.role) return metaOpt.role;
      if (MC_CLIPS[id] && MC_CLIPS[id].role) return MC_CLIPS[id].role;
      if (id === 'idle') return 'idle';
      if (/^saque/i.test(id)) return 'serve';
      if (/^(evento|celebr|victoria|derrota|punto_|set_|partido_)/i.test(id)) return 'event';
      return 'stroke';
    }

    /* remapación de tracks al esqueleto REAL por UUID de hueso (los
     * nombres mixamorig:* llevan «:» restaurado y PropertyBinding PARTE
     * el nombre en el «:» — el enlace por uuid es rename-proof) + filtro
     * regla 1 + re-anclaje de Hips.position al rest local + continuidad
     * de hemisferio de cuaterniones + costura cosenoidal para clips en
     * bucle (idle o metaOpt.loop). Load-time. */
    function _mcSwapSideCanon(c) {
      return c.replace(/^(mixamorig\d*)?(left|right)/, (_, p, s) => (p || '') + (s === 'left' ? 'right' : 'left'));
    }

    function _mcRemapClip(clip, id, role, metaOpt) {
      const map = {};
      for (const k in bones) map[k.replace(/:/g, '').toLowerCase()] = bones[k].uuid;
      const hipsUuid = _mcHips ? _mcHips.uuid : map.mixamorighips;
      const mirrorLeft = (handedness === 'left');
      const useMirrorOrRetarget = mirrorLeft || _mcNeedsRetarget;
      const isLoop = (role === 'idle' || Boolean(metaOpt && metaOpt.loop));
      const qLoopA = isLoop ? new THREE.Quaternion() : null;
      const qLoopB = isLoop ? new THREE.Quaternion() : null;
      const qRetPre = useMirrorOrRetarget ? new THREE.Quaternion() : null;
      const qRetPost = useMirrorOrRetarget ? new THREE.Quaternion() : null;
      const qRetTmp = useMirrorOrRetarget ? new THREE.Quaternion() : null;
      const qSrcP = useMirrorOrRetarget ? new THREE.Quaternion() : null;
      const qSrcR = useMirrorOrRetarget ? new THREE.Quaternion() : null;
      const qSrcPInv = mirrorLeft ? new THREE.Quaternion() : null;
      const qTgtPInv = mirrorLeft ? new THREE.Quaternion() : null;
      const qTgtR = mirrorLeft ? new THREE.Quaternion() : null;
      const qMirDelta = mirrorLeft ? new THREE.Quaternion() : null;
      const vHipMir = mirrorLeft ? new THREE.Vector3() : null;
      const qHipParInv = mirrorLeft ? _mcTgtHipsParentW.clone().invert() : null;
      const tgtRestMap = mirrorLeft ? _mcTgtRestW_Left : _mcTgtRestW;
      const tgtParentMap = mirrorLeft ? _mcTgtParentW_Left : _mcTgtParentW;
      const hipScale = (_mcNeedsRetarget && _mcTgtHipY > 0.05) ? (_mcTgtHipY / MC_SRC_HIP_Y) : 1;
      const orgOn = Boolean(_mcOrganico.activo && _mcOrganico.suavizadoClip > 0.01);
      const sClipOrg = orgOn ? THREE.MathUtils.clamp(_mcOrganico.suavizadoClip, 0, 1) : 0;
      const tImpProt = (metaOpt && typeof metaOpt.tImpact === 'number' && metaOpt.tImpact > 0)
        ? metaOpt.tImpact
        : (MC_CLIPS[id] && MC_CLIPS[id].tImpact > 0 ? MC_CLIPS[id].tImpact : -1);
      const qOrgA = new THREE.Quaternion();
      const qOrgB = new THREE.Quaternion();
      const qOrgC = new THREE.Quaternion();
      let clipRawPeakDeg = 0;
      let clipSmoothPeakDeg = 0;
      const pistas = [];
      for (let i = 0; i < clip.tracks.length; i++) {
        const tr = clip.tracks[i];
        const parts = tr.name.split('.');
        const prop = parts.pop();
        const rawNodeName = parts.join('.');
        const canon = rawNodeName.replace(/:/g, '').toLowerCase();
        // Regla 1 en el clip origen: RightHand* dedos se omiten -> en zurdo protege LeftHand* intacto
        if (/right.*hand.*(thumb|index|middle|ring|pinky)/.test(canon)) continue;
        const tgtCanon = mirrorLeft ? _mcSwapSideCanon(canon) : canon;
        const uuid = map[tgtCanon];
        if (!uuid) continue;                   // hueso que no existe aquí
        // Las pistas .position en huesos hijos solo llevan ruido de exportación;
        // únicamente mixamorig:Hips conserva desplazamiento relativo al rest.
        if (prop === 'position' && uuid !== hipsUuid) continue;
        const t2 = tr.clone();
        t2.name = uuid + '.' + prop;
        if (prop === 'position' && uuid === hipsUuid && _mcRestHip && t2.values.length >= 3) {
          const v = t2.values;
          const nKeys = Math.floor(v.length / 3);
          const d01 = nKeys >= 3 ? Math.hypot(v[0] - v[3], v[1] - v[4], v[2] - v[5]) : 0;
          const d12 = nKeys >= 3 ? Math.hypot(v[3] - v[6], v[4] - v[7], v[5] - v[8]) : 0;
          const useK1 = isLoop && nKeys >= 24 && (id === 'idle' || d01 > 2.2 * Math.max(1e-5, d12));
          const ox = useK1 ? v[3] : v[0];
          const oy = useK1 ? v[4] : v[1];
          const oz = useK1 ? v[5] : v[2];
          const rx = _mcRestHip.x, ry = _mcRestHip.y, rz = _mcRestHip.z;
          for (let j = 0; j < v.length; j += 3) {
            if (mirrorLeft) {
              vHipMir.set(v[j] - ox, v[j + 1] - oy, v[j + 2] - oz).applyQuaternion(_mcTgtHipsParentW);
              vHipMir.x = -vHipMir.x;
              vHipMir.applyQuaternion(qHipParInv);
              v[j] = rx + vHipMir.x * hipScale;
              v[j + 1] = ry + vHipMir.y * hipScale;
              v[j + 2] = rz + vHipMir.z * hipScale;
            } else {
              v[j] = rx + (v[j] - ox) * hipScale;
              v[j + 1] = ry + (v[j + 1] - oy) * hipScale;
              v[j + 2] = rz + (v[j + 2] - oz) * hipScale;
            }
          }
          if (orgOn && nKeys >= 5) {
            const tmpPos = new Float32Array(v.length);
            const passesP = sClipOrg > 0.65 ? 3 : (sClipOrg > 0.30 ? 2 : 1);
            for (let pass = 0; pass < passesP; pass++) {
              tmpPos.set(v);
              for (let k = 1; k < nKeys - 1; k++) {
                const tk = (t2.times && k < t2.times.length) ? t2.times[k] : 0;
                const impProt = (tImpProt > 0 && Math.abs(tk - tImpProt) < 0.08) ? 0.78 : 0;
                const w = THREE.MathUtils.clamp(sClipOrg * 0.65 * (1 - impProt), 0, 0.65);
                const b = k * 3;
                const pB = (k - 1) * 3;
                const nB = (k + 1) * 3;
                tmpPos[b] = v[b] + ((v[pB] + v[nB]) * 0.5 - v[b]) * w;
                tmpPos[b + 1] = v[b + 1] + ((v[pB + 1] + v[nB + 1]) * 0.5 - v[b + 1]) * w;
                tmpPos[b + 2] = v[b + 2] + ((v[pB + 2] + v[nB + 2]) * 0.5 - v[b + 2]) * w;
              }
              v.set(tmpPos);
            }
          }
          if (isLoop && nKeys >= 24) {
            if (useK1) { v[0] = v[3]; v[1] = v[4]; v[2] = v[5]; }
            const M = Math.min(20, Math.floor(nKeys / 3));
            const startK = nKeys - M;
            for (let k = startK; k < nKeys; k++) {
              const w = 0.5 - 0.5 * Math.cos(Math.PI * (k - startK) / (M - 1));
              const b = k * 3;
              v[b] = v[b] + (v[0] - v[b]) * w;
              v[b + 1] = v[b + 1] + (v[1] - v[b + 1]) * w;
              v[b + 2] = v[b + 2] + (v[2] - v[b + 2]) * w;
            }
          }
        } else if (prop === 'quaternion' && t2.values.length >= 4) {
          const v = t2.values;
          const nKeys = Math.floor(v.length / 4);
          if (useMirrorOrRetarget) {
            const srcBare = canon.replace(/^mixamorig\d*/, '');
            const tgtBare = tgtCanon.replace(/^mixamorig\d*/, '');
            let matchedSrc = null;
            for (const sKey in MC_SRC_REST_W) {
              if (sKey.toLowerCase() === srcBare) { matchedSrc = sKey; break; }
            }
            let matchedTgt = null;
            for (const tKey in tgtRestMap) {
              if (tKey.toLowerCase() === tgtBare) { matchedTgt = tKey; break; }
            }
            if (matchedSrc && matchedTgt && tgtRestMap[matchedTgt] && tgtParentMap[matchedTgt]) {
              const srArr = MC_SRC_REST_W[matchedSrc];
              const pSrcSn = matchedSrc === 'Hips' ? null : (
                _mcParentMap[matchedSrc] || (matchedTgt === 'Hips' ? null : _mcSwapSideCanon(_mcParentMap[matchedTgt] || ''))
              );
              // Map parent in source skeleton
              let pSrcArr = null;
              if (matchedSrc !== 'Hips') {
                const rawPSn = _mcParentMap[matchedTgt];
                if (rawPSn) {
                  const candSrcP = mirrorLeft ? _mcSwapSideCanon(rawPSn.toLowerCase()) : rawPSn.toLowerCase();
                  for (const sk in MC_SRC_REST_W) {
                    if (sk.toLowerCase() === candSrcP) { pSrcArr = MC_SRC_REST_W[sk]; break; }
                  }
                }
              }
              if (pSrcArr) qSrcP.set(pSrcArr[0], pSrcArr[1], pSrcArr[2], pSrcArr[3]);
              else qSrcP.set(0, 0, 0, 1);
              qSrcR.set(srArr[0], srArr[1], srArr[2], srArr[3]);
              if (mirrorLeft) {
                qSrcPInv.copy(qSrcR).invert();
                qTgtPInv.copy(tgtParentMap[matchedTgt]).invert();
                qTgtR.copy(tgtRestMap[matchedTgt]);
                for (let j = 0; j < v.length; j += 4) {
                  qRetTmp.set(v[j], v[j + 1], v[j + 2], v[j + 3]);
                  qMirDelta.copy(qSrcP).multiply(qRetTmp).multiply(qSrcPInv);
                  _mirrorWorldQ(qMirDelta, qMirDelta);
                  qRetTmp.copy(qTgtPInv).multiply(qMirDelta).multiply(qTgtR).normalize();
                  v[j] = qRetTmp.x; v[j + 1] = qRetTmp.y; v[j + 2] = qRetTmp.z; v[j + 3] = qRetTmp.w;
                }
              } else {
                qRetPre.copy(tgtParentMap[matchedTgt]).invert().multiply(qSrcP);
                qRetPost.copy(qSrcR).invert().multiply(tgtRestMap[matchedTgt]);
                for (let j = 0; j < v.length; j += 4) {
                  qRetTmp.set(v[j], v[j + 1], v[j + 2], v[j + 3]);
                  qRetTmp.premultiply(qRetPre).multiply(qRetPost).normalize();
                  v[j] = qRetTmp.x; v[j + 1] = qRetTmp.y; v[j + 2] = qRetTmp.z; v[j + 3] = qRetTmp.w;
                }
              }
            }
          }
          if (isLoop && nKeys >= 24) {
            const dot01 = Math.abs(v[0] * v[4] + v[1] * v[5] + v[2] * v[6] + v[3] * v[7]);
            const dot12 = Math.abs(v[4] * v[8] + v[5] * v[9] + v[6] * v[10] + v[7] * v[11]);
            if (id === 'idle' || (1 - dot01) > 2.2 * Math.max(1e-5, 1 - dot12)) {
              v[0] = v[4]; v[1] = v[5]; v[2] = v[6]; v[3] = v[7];
            }
          }
          const ref = _mcRefQ[uuid];
          if (ref) {
            const dot0 = v[0] * ref[0] + v[1] * ref[1] + v[2] * ref[2] + v[3] * ref[3];
            if (dot0 < 0) {
              v[0] = -v[0]; v[1] = -v[1]; v[2] = -v[2]; v[3] = -v[3];
            }
          } else {
            _mcRefQ[uuid] = [v[0], v[1], v[2], v[3]];
          }
          for (let j = 4; j < v.length; j += 4) {
            const d = v[j] * v[j - 4] + v[j + 1] * v[j - 3] +
              v[j + 2] * v[j - 2] + v[j + 3] * v[j - 1];
            if (d < 0) {
              v[j] = -v[j]; v[j + 1] = -v[j + 1]; v[j + 2] = -v[j + 2]; v[j + 3] = -v[j + 3];
            }
          }
          const trackIsMajor = /(spine|shoulder|arm|forearm|neck|head)/i.test(tgtCanon);
          let trackRawPeak = 0;
          if (trackIsMajor && nKeys >= 3) {
            for (let k = 1; k < nKeys; k++) {
              const b = k * 4;
              const pb = (k - 1) * 4;
              const dotK = Math.abs(THREE.MathUtils.clamp(
                v[b] * v[pb] + v[b + 1] * v[pb + 1] + v[b + 2] * v[pb + 2] + v[b + 3] * v[pb + 3],
                -1, 1
              ));
              const degK = 2 * Math.acos(dotK) * (180 / Math.PI);
              if (degK > trackRawPeak) trackRawPeak = degK;
            }
            if (trackRawPeak > clipRawPeakDeg) clipRawPeakDeg = trackRawPeak;
          }
          let trackSmoothPeak = trackRawPeak;
          if (orgOn && nKeys >= 5) {
            const tmpQ = new Float32Array(v.length);
            const passesQ = sClipOrg > 0.65 ? 3 : (sClipOrg > 0.30 ? 2 : 1);
            for (let pass = 0; pass < passesQ; pass++) {
              tmpQ.set(v);
              for (let k = 1; k < nKeys - 1; k++) {
                const tk = (t2.times && k < t2.times.length) ? t2.times[k] : 0;
                const impProt = (tImpProt > 0 && Math.abs(tk - tImpProt) < 0.08) ? 0.78 : 0;
                const w = THREE.MathUtils.clamp(sClipOrg * 0.68 * (1 - impProt), 0, 0.68);
                const b = k * 4;
                const pB = (k - 1) * 4;
                const nB = (k + 1) * 4;
                qOrgA.set(v[pB], v[pB + 1], v[pB + 2], v[pB + 3]);
                qOrgC.set(v[nB], v[nB + 1], v[nB + 2], v[nB + 3]);
                qOrgA.slerp(qOrgC, 0.5);
                qOrgB.set(v[b], v[b + 1], v[b + 2], v[b + 3]);
                qOrgB.slerp(qOrgA, w).normalize();
                tmpQ[b] = qOrgB.x; tmpQ[b + 1] = qOrgB.y; tmpQ[b + 2] = qOrgB.z; tmpQ[b + 3] = qOrgB.w;
              }
              v.set(tmpQ);
            }
            if (trackIsMajor) {
              trackSmoothPeak = 0;
              for (let k = 1; k < nKeys; k++) {
                const b = k * 4;
                const pb = (k - 1) * 4;
                const dotK = Math.abs(THREE.MathUtils.clamp(
                  v[b] * v[pb] + v[b + 1] * v[pb + 1] + v[b + 2] * v[pb + 2] + v[b + 3] * v[pb + 3],
                  -1, 1
                ));
                const degK = 2 * Math.acos(dotK) * (180 / Math.PI);
                if (degK > trackSmoothPeak) trackSmoothPeak = degK;
              }
            }
          }
          if (trackIsMajor && trackSmoothPeak > clipSmoothPeakDeg) clipSmoothPeakDeg = trackSmoothPeak;
          if (isLoop && nKeys >= 24) {
            qLoopB.set(v[0], v[1], v[2], v[3]);
            const M = Math.min(20, Math.floor(nKeys / 3));
            const startK = nKeys - M;
            for (let k = startK; k < nKeys; k++) {
              const w = 0.5 - 0.5 * Math.cos(Math.PI * (k - startK) / (M - 1));
              const b = k * 4;
              qLoopA.set(v[b], v[b + 1], v[b + 2], v[b + 3]);
              qLoopA.slerp(qLoopB, w);
              v[b] = qLoopA.x; v[b + 1] = qLoopA.y; v[b + 2] = qLoopA.z; v[b + 3] = qLoopA.w;
            }
          }
        }
        pistas.push(t2);
      }
      const outClip = new THREE.AnimationClip(clip.name || id || 'mc', clip.duration, pistas);
      outClip.userData = {
        rawPeakDeg: +clipRawPeakDeg.toFixed(2),
        smoothPeakDeg: +clipSmoothPeakDeg.toFixed(2),
      };
      return outClip;
    }

    /* auto-calibración 3D en carga para CUALQUIER clip (sin tabla fija):
     * muestrea la trayectoria real de la goma y de la palma izquierda en
     * espacio local de root (rotación identidad) y mide tImpact, tRelease,
     * impactLocal, releaseLocal, side y heightY. Load-time only. */
    function _mcAnalizarClip(remappedClip, id, role, metaOpt) {
      return _conEspacioMesa(() => {
      const dur = Math.max(0.05, remappedClip.duration || 0.05);
      const rawPk = (remappedClip.userData && remappedClip.userData.rawPeakDeg) || 0;
      const smPk = (remappedClip.userData && remappedClip.userData.smoothPeakDeg) || rawPk;
      const flObj = {
        rawPeakDeg: rawPk,
        smoothPeakDeg: smPk,
        score: Math.round(THREE.MathUtils.clamp(100 - Math.max(0, smPk - 3.0) * 3.5, 10, 100)),
      };
      if (role === 'idle') {
        const mIdle = {
          id, role: 'idle', dur, tImpact: -1, tRelease: -1,
          impactLocal: new THREE.Vector3(), releaseLocal: new THREE.Vector3(),
          side: 'forehand', heightY: 1.0, tags: (metaOpt && metaOpt.tags) || null,
          fluidez: flObj,
        };
        _mcMeta[id] = mIdle;
        return mIdle;
      }
      const savedRootPos = root.position.clone();
      const savedRootQ = root.quaternion.clone();
      const savedBones = [];
      for (const k in bones) {
        const b = bones[k];
        if (b) savedBones.push([b, b.position.clone(), b.quaternion.clone()]);
      }
      root.position.set(0, 0, 0);
      root.quaternion.set(0, 0, 0, 1);
      root.updateMatrixWorld(true);

      const tmpMixer = new THREE.AnimationMixer(root);
      const act = tmpMixer.clipAction(remappedClip);
      act.setLoop(THREE.LoopOnce);
      act.clampWhenFinished = true;
      act.enabled = true;
      act.setEffectiveWeight(1);
      act.play();

      let bOffX = 0, bOffY = 0.1165, bOffZ = 0;
      try {
        const Gc = (typeof window !== 'undefined') ? window.__PP_PADDLE_GEOM : null;
        if (Gc && Gc.calibrated) {
          bOffX = Gc.bladeOffX; bOffY = Gc.bladeOffY; bOffZ = Gc.bladeOffZ;
        }
      } catch (eGc) { /* headless */ }
      const dom = getArmChain(true);
      const sockG = (socketDomActual && socketDomActual.grupo) ? socketDomActual.grupo : null;
      const bOffHand = bones[handedness === 'left' ? 'mixamorig:RightHand' : 'mixamorig:LeftHand'];
      const activeAnaBallSock = getActiveBallSocket(true);
      const N = Math.max(12, Math.round(dur * 60));
      const samples = new Array(N + 1);
      const pB = new THREE.Vector3();
      const pL = new THREE.Vector3();
      const pH = _mcHips ? new THREE.Vector3() : null;

      for (let i = 0; i <= N; i++) {
        const t = (i / N) * dur;
        tmpMixer.setTime(t);
        root.updateMatrixWorld(true);
        if (_mcHips && pH) _mcHips.getWorldPosition(pH);
        let fz = 0;
        if (palaClonVisual) {
          palaClonVisual.updateMatrixWorld(true);
          pB.set(bOffX, bOffY, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);
          palaClonVisual.getWorldQuaternion(_qClonW);
          fz = _vDirW.set(0, 0, 1).applyQuaternion(_qClonW).z;
        } else if (sockG) {
          sockG.updateMatrixWorld(true);
          pB.set(bOffX, bOffY, bOffZ).applyMatrix4(sockG.matrixWorld);
          sockG.getWorldQuaternion(_qClonW);
          fz = _vDirW.set(0, 0, 1).applyQuaternion(_qClonW).z;
        } else if (dom.hand) {
          dom.hand.getWorldPosition(pB);
        } else {
          pB.set(domSideX * 0.35, 1.0, 0.45);
        }
        if (activeAnaBallSock) {
          activeAnaBallSock.updateWorldMatrix(true, false);
          activeAnaBallSock.getWorldPosition(pL);
        } else if (bOffHand) {
          bOffHand.getWorldPosition(pL);
          pL.y += 0.045;
        } else {
          pL.set(-domSideX * 0.25, 0.95, 0.25);
        }
        samples[i] = { t, bx: pB.x, by: pB.y, bz: pB.z, lx: pL.x, ly: pL.y, lz: pL.z, hz: pH ? pH.z : 0, fz };
      }

      act.stop();
      tmpMixer.stopAllAction();
      tmpMixer.uncacheRoot(root);
      root.position.copy(savedRootPos);
      root.quaternion.copy(savedRootQ);
      for (let i = 0; i < savedBones.length; i++) {
        savedBones[i][0].position.copy(savedBones[i][1]);
        savedBones[i][0].quaternion.copy(savedBones[i][2]);
      }
      root.updateMatrixWorld(true);

      const dtStep = dur / N;
      const iMin = Math.max(1, Math.floor(N * 0.12));
      const iMax = Math.min(N - 1, Math.ceil(N * 0.88));
      let tImpact;
      let impIdx;
      let peakVz = 0;
      for (let i = iMin; i <= iMax; i++) {
        const vz = (samples[i + 1].bz - samples[i - 1].bz) / (2 * dtStep);
        if (vz > peakVz) peakVz = vz;
      }
      if (metaOpt && typeof metaOpt.tImpact === 'number' && metaOpt.tImpact >= 0 && metaOpt.tImpact <= dur) {
        tImpact = metaOpt.tImpact;
        impIdx = THREE.MathUtils.clamp(Math.round((tImpact / dur) * N), 0, N);
      } else {
        let bestVz = -1e9;
        let bestIdx = Math.round(N * 0.5);
        for (let i = iMin; i <= iMax; i++) {
          const vz = (samples[i + 1].bz - samples[i - 1].bz) / (2 * dtStep);
          if (vz > bestVz) { bestVz = vz; bestIdx = i; }
        }
        if (bestVz <= 0.2) {
          let maxBz = -1e9;
          for (let i = iMin; i <= iMax; i++) {
            if (samples[i].bz > maxBz) { maxBz = samples[i].bz; bestIdx = i; }
          }
        }
        impIdx = bestIdx;
        tImpact = samples[impIdx].t;
        peakVz = bestVz > 0 ? bestVz : 0;
      }

      const wBefore = Math.max(0, impIdx - Math.round(0.12 / dtStep));
      const wAfter = Math.min(N, impIdx + Math.round(0.06 / dtStep));
      let minY = 99, maxY = -99;
      for (let i = wBefore; i <= wAfter; i++) {
        if (samples[i].by < minY) minY = samples[i].by;
        if (samples[i].by > maxY) maxY = samples[i].by;
      }

      let tRelease = -1;
      const releaseLocal = new THREE.Vector3();
      if (role === 'serve') {
        let relIdx = 0;
        if (metaOpt && typeof metaOpt.tRelease === 'number' && metaOpt.tRelease >= 0 && metaOpt.tRelease <= dur) {
          tRelease = metaOpt.tRelease;
          relIdx = THREE.MathUtils.clamp(Math.round((tRelease / dur) * N), 0, N);
        } else {
          const tEndRel = Math.max(0.15 * dur, tImpact - 0.15);
          const rMin = Math.max(1, Math.floor(N * 0.08));
          const rMax = Math.min(N - 1, Math.max(rMin + 1, Math.floor((tEndRel / dur) * N)));
          let bestLvy = -1e9;
          relIdx = rMin;
          for (let i = rMin; i <= rMax; i++) {
            const lvy = (samples[i + 1].ly - samples[i - 1].ly) / (2 * dtStep);
            if (lvy > bestLvy) { bestLvy = lvy; relIdx = i; }
          }
          // Caminar hasta el final del empuje hacia arriba (soltura real en mano alta)
          if (bestLvy > 0.15) {
            const maxFwdIdx = Math.min(rMax, relIdx + Math.round(0.14 / dtStep));
            let topIdx = relIdx;
            for (let i = relIdx + 1; i <= maxFwdIdx; i++) {
              const lvy = (samples[i + 1].ly - samples[i - 1].ly) / (2 * dtStep);
              if (lvy > 0.25 * bestLvy) topIdx = i;
              else break;
            }
            relIdx = topIdx;
          }
          tRelease = samples[relIdx].t;
        }
        releaseLocal.set(samples[relIdx].lx, samples[relIdx].ly, samples[relIdx].lz);
      }

      const sImp = samples[impIdx];
      const impactLocal = new THREE.Vector3(sImp.bx, sImp.by, sImp.bz);
      const sideCls = (metaOpt && metaOpt.side) || ((impactLocal.x * (-domSideX)) > -0.25 ? 'backhand' : 'forehand');
      let servePalmShiftZ = 0;
      let serveStrikeShiftZ = 0;
      if (role === 'serve') {
        const gapZ = impactLocal.z - releaseLocal.z;
        const excessGap = Math.max(0, gapZ - 0.16);
        servePalmShiftZ = THREE.MathUtils.clamp(excessGap * 0.45, 0, 0.18);
        serveStrikeShiftZ = -THREE.MathUtils.clamp(excessGap * 0.45, 0, 0.18);
      }
      const metaObj = {
        id,
        role,
        dur,
        tImpact,
        tRelease,
        impactLocal,
        releaseLocal,
        side: sideCls,
        heightY: impactLocal.y,
        minY,
        maxY,
        peakSpeed: peakVz,
        servePalmShiftZ,
        serveStrikeShiftZ,
        hipForwardAtImpact: _mcHips ? samples[impIdx].hz : 0,
        impactFaceSign: Math.abs(sImp.fz) > 0.05 ? (sImp.fz < 0 ? -1 : 1) : (sideCls === 'backhand' ? -1 : 1),
        tags: (metaOpt && metaOpt.tags) || null,
        eventType: (metaOpt && metaOpt.eventType) || null,
        fluidez: flObj,
      };
      _mcMeta[id] = metaObj;
      _mcInfo[id] = { dur, tImpact, tRelease };
      return metaObj;
      });
    }

    function _mcRecalibrarTodos() {
      for (const id in _mcClipsRaw) {
        const r = _mcClipsRaw[id];
        if (r && r.role !== 'idle') {
          _mcAnalizarClip(r.clip, id, r.role, r.metaOpt);
        }
      }
    }

    /* registrar UN clip (cualquier id; el puente parsea cada GLB y llama por id) */
    function mocapAdjuntar(id, gltf, metaOpt) {
      if (!id || !gltf || !gltf.animations || !gltf.animations.length) return false;
      const role = _mcInferRole(id, metaOpt);
      try {
        if (!_mcMixer) {
          _mcMixer = new THREE.AnimationMixer(root);
          _mcHips = bones['mixamorig:Hips'] || null;
          if (!_mcHips) {
            for (const k in bones) if (/hips/i.test(k)) { _mcHips = bones[k]; break; }
          }
          if (_mcHips) _mcRestHip = _mcHips.position.clone();
          for (const k in bones) {
            const b = bones[k];
            if (b && b.quaternion) {
              _mcRefQ[b.uuid] = [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w];
            }
          }
        }
        const srcClip = gltf.animations[0];
        const clip = _mcRemapClip(srcClip, id, role, metaOpt);
        if (!clip.tracks.length) return false;
        _mcClipsRaw[id] = { srcClip, clip, role, metaOpt: metaOpt || null };
        if (role === 'idle') {
          const acc = _mcMixer.clipAction(clip);
          acc.setLoop(THREE.LoopRepeat);       // bucle de espera
          acc.enabled = true;
          acc.setEffectiveWeight(1);
          acc.play();
          _mcAcc.idle = acc;
          _mcListaOut.hasIdle = true;
          _mcAllAccs.push(acc);
          _mcAnalizarClip(clip, id, role, metaOpt);
          if (!_mcCurAcc) _mcCurAcc = acc;
        } else {
          // Doble slot ping-pong por golpe: permite encadenar dos acciones
          // idénticas seguidas con crossfade limpio sin cortes.
          const clipB = clip.clone();
          clipB.name = (clip.name || id) + '_b';
          const acc0 = _mcMixer.clipAction(clip);
          const acc1 = _mcMixer.clipAction(clipB);
          for (let s = 0; s < 2; s++) {
            const a = s === 0 ? acc0 : acc1;
            a.setLoop(THREE.LoopOnce);
            a.clampWhenFinished = true;
            a.enabled = true;
            a.setEffectiveWeight(0);
            a.stop();
            _mcAllAccs.push(a);
            _mcOneShotAccs.push(a);
          }
          _mcSlots[id] = [acc0, acc1];
          _mcSlotIdx[id] = 0;
          _mcAcc[id] = acc0;
          _mcAnalizarClip(clip, id, role, metaOpt);
          const rmId = (arr) => { const idx = arr.indexOf(id); if (idx >= 0) arr.splice(idx, 1); };
          if (role === 'serve') {
            rmId(_mcStrokeIds); rmId(_mcEventIds);
            if (_mcServeIds.indexOf(id) < 0) _mcServeIds.push(id);
          } else if (role === 'event') {
            rmId(_mcStrokeIds); rmId(_mcServeIds);
            if (_mcEventIds.indexOf(id) < 0) _mcEventIds.push(id);
          } else {
            rmId(_mcServeIds); rmId(_mcEventIds);
            if (_mcStrokeIds.indexOf(id) < 0) _mcStrokeIds.push(id);
          }
        }
        _mcOvSavedValid = false;
        return true;
      } catch (eMc) { return false; }
    }

    function _mcReconstruirParaLateralidad() {
      const snap = [];
      for (const cid in _mcClipsRaw) {
        const rec = _mcClipsRaw[cid];
        if (rec && rec.srcClip) snap.push([cid, rec.srcClip, rec.metaOpt]);
      }
      if (!snap.length) return;
      if (_mcMixer) {
        _mcMixer.stopAllAction();
        _mcMixer.uncacheRoot(root);
        _mcMixer = null;
      }
      _mcAllAccs.length = 0;
      _mcOneShotAccs.length = 0;
      _mcStrokeIds.length = 0;
      _mcServeIds.length = 0;
      _mcEventIds.length = 0;
      _mcListaOut.hasIdle = false;
      for (const d of [_mcAcc, _mcSlots, _mcSlotIdx, _mcInfo, _mcMeta, _mcRefQ, _mcClipsRaw]) {
        for (const k in d) delete d[k];
      }
      _mcCurAcc = null;
      _mcActivo = null;
      _mcSaqueEnMarcha = false;
      _mcRetornando = false;
      _mcGolpeado = false;
      _mcOvSavedValid = false;
      _mcPrevDomIni = false;
      _mcOffBalIni = false;
      _mcOrgInit = false;
      for (let i = 0; i < snap.length; i++) {
        mocapAdjuntar(snap[i][0], { animations: [snap[i][1]] }, snap[i][2]);
      }
      _mcLanzar('idle', 0.10, false);
    }

    /* APIs escalables de consulta/selección (cero allocations por frame) */
    function mocapMeta(id) {
      return _mcMeta[id] || null;
    }

    function mocapLista() {
      return _mcListaOut;
    }

    function mocapConfigurarReglas(reglas) {
      if (reglas === null) {
        _mcReglas.agresividad = 0.5;
        _mcReglas.umbralAltoY = 0.38;
        _mcReglas.umbralUrgenteS = 0.36;
        _mcReglas.ordenSaques = null;
        _mcReglas.preferenciaClips = null;
        _mcReglas.preferenciaTags = null;
        _mcReglas.permitidos = null;
        _mcReglas.selectorGolpe = null;
        _mcReglas.selectorSaque = null;
        return _mcReglas;
      }
      if (!reglas || typeof reglas !== 'object') return _mcReglas;
      if (typeof reglas.agresividad === 'number') {
        _mcReglas.agresividad = THREE.MathUtils.clamp(reglas.agresividad, 0, 1);
      }
      if (typeof reglas.umbralAltoY === 'number') _mcReglas.umbralAltoY = reglas.umbralAltoY;
      if (typeof reglas.umbralUrgenteS === 'number') _mcReglas.umbralUrgenteS = reglas.umbralUrgenteS;
      if (reglas.ordenSaques !== undefined) _mcReglas.ordenSaques = reglas.ordenSaques;
      if (reglas.preferenciaClips !== undefined) _mcReglas.preferenciaClips = reglas.preferenciaClips;
      if (reglas.preferenciaTags !== undefined) _mcReglas.preferenciaTags = reglas.preferenciaTags;
      if (reglas.permitidos !== undefined) _mcReglas.permitidos = reglas.permitidos;
      if (reglas.selectorGolpe !== undefined) _mcReglas.selectorGolpe = reglas.selectorGolpe;
      if (reglas.selectorSaque !== undefined) _mcReglas.selectorSaque = reglas.selectorSaque;
      return _mcReglas;
    }

    function mocapReglas() {
      return _mcReglas;
    }

    function mocapConfigurarOrganico(cfg) {
      const prevActivo = _mcOrganico.activo;
      const prevSmooth = _mcOrganico.suavizadoClip;
      let wantRebuild = null;
      if (cfg === null) {
        _mcOrganico.activo = false;
        _mcOrganico.preset = 'original';
        _mcOrganico.suavizadoClip = 0.0;
        _mcOrganico.inerciaCorporal = 0.0;
        _mcOrganico.suavidadTransicion = 0.0;
        _mcOrganico.microVida = 0.0;
        _mcOrganico.seguimientoVivo = 1.0;
        _mcOrgInit = false;
      } else if (cfg && typeof cfg === 'object') {
        if (cfg.activo !== undefined) _mcOrganico.activo = Boolean(cfg.activo);
        if (cfg.preset !== undefined) _mcOrganico.preset = String(cfg.preset);
        if (typeof cfg.suavizadoClip === 'number') {
          _mcOrganico.suavizadoClip = THREE.MathUtils.clamp(cfg.suavizadoClip, 0, 1);
        }
        if (typeof cfg.inerciaCorporal === 'number') {
          _mcOrganico.inerciaCorporal = THREE.MathUtils.clamp(cfg.inerciaCorporal, 0, 1);
        }
        if (typeof cfg.suavidadTransicion === 'number') {
          _mcOrganico.suavidadTransicion = THREE.MathUtils.clamp(cfg.suavidadTransicion, 0, 1);
        }
        if (typeof cfg.microVida === 'number') {
          _mcOrganico.microVida = THREE.MathUtils.clamp(cfg.microVida, 0, 1);
        }
        if (typeof cfg.seguimientoVivo === 'number') {
          _mcOrganico.seguimientoVivo = THREE.MathUtils.clamp(cfg.seguimientoVivo, 0, 1.4);
        }
        if (cfg.rebuildClips !== undefined) wantRebuild = Boolean(cfg.rebuildClips);
      }
      const clipChanged = (prevActivo !== _mcOrganico.activo) ||
        (Math.abs(prevSmooth - _mcOrganico.suavizadoClip) > 0.01);
      if (_mcMixer && wantRebuild !== false && (wantRebuild === true || clipChanged)) {
        _mcReconstruirParaLateralidad();
      }
      return _mcOrganico;
    }

    function mocapOrganico() {
      return _mcOrganico;
    }

    function mocapElegirGolpe(targetWorldPos, ballSpeed, etaSec) {
      if (!_mcStrokeIds.length) return 'golpe';
      if (!targetWorldPos) return _mcStrokeIds[0];
      const sp = typeof ballSpeed === 'number' ? ballSpeed : 5;
      const eta = typeof etaSec === 'number' ? etaSec : 0.60;
      const aggr = _mcReglas.agresividad;
      const handSign = -domSideX;
      const ballSideTable = targetWorldPos.x * (-sideSignLast) * handSign;
      const ballSideHip = (targetWorldPos.x - smoothHipX) * (-sideSignLast) * handSign;
      const bhTableThresh = -0.04 + 0.08 * Math.max(0, aggr - 0.5);
      const wantBackhand = (ballSideTable > bhTableThresh) ||
        (ballSideHip > -0.10 && ballSideTable > -0.16 && (eta < 0.45 || sp > 5.8));
      const bolaCorta = (targetWorldPos.z - lastTableCenterZ) * sideSignLast < (lastTableHalfL - 0.14);
      const bolaLateralExterna = Math.abs(targetWorldPos.x) > 0.42;
      const wantEstirada = bolaCorta && bolaLateralExterna;
      const wantDejada = bolaCorta && !bolaLateralExterna;
      const urgent = eta < _mcReglas.umbralUrgenteS || bolaCorta || sp < 2.5;
      const fastOrLow = (sp > 6.0 && eta < 0.48) || (targetWorldPos.y < lastTableTopY + 0.21 && eta < 0.50);
      const bolaAlta = targetWorldPos.y > (lastTableTopY + _mcReglas.umbralAltoY);
      const bolaBaja = targetWorldPos.y <= (lastTableTopY + 0.25);
      if (typeof _mcReglas.selectorGolpe === 'function') {
        try {
          const customId = _mcReglas.selectorGolpe({
            targetWorldPos, ballSpeed: sp, etaSec: eta, wantBackhand, urgent, bolaAlta, bolaCorta,
            strokes: _mcStrokeIds, meta: _mcMeta,
          });
          if (customId && _mcSlots[customId] && _mcStrokeIds.indexOf(customId) >= 0) return customId;
        } catch (eSel) { /* fallback determinista */ }
      }
      _qMcSelInv.copy(root.quaternion).invert();
      _vMcSelLocal.copy(targetWorldPos).sub(root.position).applyQuaternion(_qMcSelInv);
      const allow = Array.isArray(_mcReglas.permitidos) && _mcReglas.permitidos.length
        ? _mcReglas.permitidos : null;
      const prefClips = _mcReglas.preferenciaClips;
      const prefTags = _mcReglas.preferenciaTags;
      let bestId = _mcStrokeIds[0];
      let bestCost = 1e9;
      let anyAllowed = false;
      for (let i = 0; i < _mcStrokeIds.length; i++) {
        const cid = _mcStrokeIds[i];
        if (allow && allow.indexOf(cid) < 0) continue;
        const m = _mcMeta[cid];
        if (!m) continue;
        anyAllowed = true;
        let cost = 0;
        const isBh = m.side === 'backhand';
        if (wantBackhand !== isBh) cost += 2.5;
        const bolaAltaClip = isBh ? (targetWorldPos.y > lastTableTopY + 0.56) : bolaAlta;
        const yMin = m.minY !== undefined ? m.minY : (m.heightY - 0.12);
        const yMax = m.maxY !== undefined ? m.maxY : (m.heightY + 0.12);
        const yOut = targetWorldPos.y < yMin ? (yMin - targetWorldPos.y)
          : (targetWorldPos.y > yMax ? (targetWorldPos.y - yMax) : 0);
        cost += yOut * (bolaAltaClip ? 0.6 : 1.6);
        cost += Math.abs(targetWorldPos.y - m.heightY) * 0.25;
        const reqHipX = targetWorldPos.x - m.impactLocal.x * (-sideSignLast);
        cost += Math.abs(reqHipX - smoothHipX) * 0.18;
        if (bolaAltaClip && m.heightY > 1.38) cost -= 0.48;
        if (urgent || fastOrLow || aggr < 0.35) {
          const urgK = urgent ? 0.65 : (fastOrLow ? 0.55 : (0.35 - aggr) * 1.1);
          cost += (m.tImpact > 0 ? m.tImpact : 0.6) * urgK;
        }
        if (!urgent && !fastOrLow && !bolaAlta) {
          if ((m.peakSpeed || 0) > 3.5) cost -= 0.35 * (0.4 + 1.2 * aggr);
        }
        const tagsArr = Array.isArray(m.tags) ? m.tags : null;
        const hasDejada = Boolean(tagsArr &&
          (tagsArr.indexOf('dejada') >= 0 || tagsArr.indexOf('corta') >= 0 || tagsArr.indexOf('lunge') >= 0));
        const hasEstirada = Boolean(tagsArr && tagsArr.indexOf('estirada') >= 0);
        const hasAtaque = Boolean(tagsArr && tagsArr.indexOf('ataque') >= 0);
        const hasBajo = Boolean(tagsArr && tagsArr.indexOf('bajo') >= 0);
        if (m.tImpact > 0 && eta > 0.05) {
          const reqTs = m.tImpact / eta;
          if (reqTs > 2.05) cost += (reqTs - 2.05) * 1.4;
        }
        if (wantEstirada) {
          if (hasEstirada) cost -= 0.85;
        } else if (hasEstirada) {
          cost += 2.2;
        }
        if (wantDejada) {
          if (hasDejada && !hasEstirada) cost -= 0.70;
        } else if (hasDejada && !hasEstirada) {
          cost += 2.2;
        }
        if (bolaCorta && m.impactLocal && m.impactLocal.z >= 0.62) cost -= 0.22;
        if (!urgent && !fastOrLow && !bolaCorta && isBh && hasAtaque) {
          cost -= 0.20 * (0.5 + aggr);
        }
        if (!bolaCorta && hasBajo) {
          if (bolaBaja) cost -= 0.42;
          else if (!urgent) cost += 0.18;
        }
        if (prefClips && typeof prefClips[cid] === 'number') {
          cost -= prefClips[cid];
        }
        if (prefTags && Array.isArray(m.tags)) {
          for (let ti = 0; ti < m.tags.length; ti++) {
            const tw = prefTags[m.tags[ti]];
            if (typeof tw === 'number') cost -= tw;
          }
        }
        if (cost < bestCost) {
          bestCost = cost;
          bestId = cid;
        }
      }
      if (!anyAllowed && allow) {
        for (let i = 0; i < _mcStrokeIds.length; i++) {
          if (_mcMeta[_mcStrokeIds[i]]) return _mcStrokeIds[i];
        }
      }
      return bestId;
    }

    function mocapElegirSaque() {
      if (!_mcServeIds.length) return 'saque';
      if (typeof _mcReglas.selectorSaque === 'function') {
        try {
          const cs = _mcReglas.selectorSaque({ serves: _mcServeIds, meta: _mcMeta });
          if (cs && _mcSlots[cs] && _mcServeIds.indexOf(cs) >= 0) return cs;
        } catch (eSelS) { /* fallback */ }
      }
      const ord = _mcReglas.ordenSaques;
      if (ord === 'aleatorio') {
        const rIdx = Math.floor(Math.random() * _mcServeIds.length);
        return _mcServeIds[rIdx];
      }
      if (Array.isArray(ord) && ord.length) {
        for (let k = 0; k < ord.length; k++) {
          const cand = ord[(_mcSaqueSelIdx + k) % ord.length];
          if (_mcServeIds.indexOf(cand) >= 0) {
            _mcSaqueSelIdx++;
            return cand;
          }
        }
      }
      const idx = _mcSaqueSelIdx % _mcServeIds.length;
      _mcSaqueSelIdx++;
      return _mcServeIds[idx];
    }

    function mocapPuntoImpactoSaque(outVec, releaseWorldPos, tableCtx) {
      if (!outVec) return outVec;
      const activeServeId = (_mcActivo && _mcMeta[_mcActivo] && _mcMeta[_mcActivo].role === 'serve')
        ? _mcActivo : (_mcServeIds.length ? _mcServeIds[0] : 'saque');
      const sMeta = _mcMeta[activeServeId];
      const s = (tableCtx && tableCtx.sideSign !== undefined)
        ? (tableCtx.sideSign >= 0 ? 1 : -1) : sideSignLast;
      const cZ = (tableCtx && tableCtx.tableCenterZ !== undefined)
        ? tableCtx.tableCenterZ : lastTableCenterZ;
      const halfL = (tableCtx && tableCtx.tableHalfLength !== undefined)
        ? tableCtx.tableHalfLength : lastTableHalfL;
      const tTopY = (tableCtx && tableCtx.tableTopY !== undefined)
        ? tableCtx.tableTopY : lastTableTopY;
      if (sMeta) {
        _vMcSelLocal.copy(sMeta.impactLocal);
        _vMcSelLocal.z += (sMeta.serveStrikeShiftZ || 0);
      } else {
        _vMcSelLocal.set(domSideX * 0.20, 1.24, 0.50);
      }
      _qMcSelInv.copy(root.quaternion); // rotación en espacio de mesa (0 para s=-1, π para s=+1)
      outVec.copy(_vMcSelLocal).applyQuaternion(_qMcSelInv).add(root.position);
      outVec.y = THREE.MathUtils.clamp(outVec.y, tTopY + 0.18, 1.38);
      if (s < 0) outVec.z = Math.min(outVec.z, cZ - halfL - 0.08);
      else outVec.z = Math.max(outVec.z, cZ + halfL + 0.08);
      if (releaseWorldPos) {
        const dx = THREE.MathUtils.clamp(outVec.x - releaseWorldPos.x, -0.12, 0.12);
        const dz = THREE.MathUtils.clamp(outVec.z - releaseWorldPos.z, -0.12, 0.18);
        outVec.x = releaseWorldPos.x + dx;
        outVec.z = releaseWorldPos.z + dz;
        if (s < 0) outVec.z = Math.min(outVec.z, cZ - halfL - 0.08);
        else outVec.z = Math.max(outVec.z, cZ + halfL + 0.08);
      }
      return outVec;
    }

    /* cross-fade limpio hacia un clip (sin cortes secos ni peso 0 en fadeIn) */
    function _mcLanzar(id, fade, forceRetrigger = false) {
      if (!_mcMixer || !_mcAcc.idle) return false;
      let id2 = id;
      if (id2 !== 'idle' && !_mcSlots[id2]) {  // fallback: el más cercano del mismo rol
        const cand = MC_FALLBACK[id2];
        const infRole = _mcInferRole(id2, null);
        id2 = (cand && cand.find((c) => _mcSlots[c]))
          || (infRole === 'serve' ? _mcServeIds[0] : _mcStrokeIds[0])
          || 'idle';
      }
      if (id2 === 'idle' && _mcActivo === null && !forceRetrigger) return true;
      if (id2 !== 'idle' && _mcActivo === id2 && !forceRetrigger) return true;
      const cur = _mcCurAcc || _mcAcc.idle;
      let nxt = _mcAcc.idle;
      if (id2 !== 'idle') {
        const pair = _mcSlots[id2];
        if (!pair) return false;
        _mcSlotIdx[id2] = (_mcSlotIdx[id2] + 1) & 1;
        nxt = pair[_mcSlotIdx[id2]];
      }
      if (!nxt) return false;
      const fadeOutOther = Math.min(fade, 0.12);
      for (let i = 0; i < _mcAllAccs.length; i++) {
        const a = _mcAllAccs[i];
        if (a !== cur && a !== nxt && (a.isRunning() || a.getEffectiveWeight() > 0.001)) {
          a.fadeOut(fadeOutOther);
        }
      }
      nxt.enabled = true;
      nxt.stopFading();
      nxt.stopWarping();
      nxt.reset();
      nxt.setEffectiveTimeScale(1);
      // CRÍTICO Three.js: fadeIn dentro de crossFadeTo multiplica por effectiveWeight;
      // debe valer 1 ANTES de crossFadeTo o el clip destino queda a peso 0.
      nxt.setEffectiveWeight(1);
      nxt.play();
      if (cur && cur !== nxt) {
        cur.enabled = true;
        cur.stopFading();
        cur.crossFadeTo(nxt, fade, false);
      }
      _mcCurAcc = nxt;
      _mcActivo = (id2 === 'idle') ? null : id2;
      if (_mcActivo) _mcAcc[_mcActivo] = nxt;
      _mcRetornando = false;
      _mcGolpeado = false;
      return true;
    }

    /* BLOQUE 2 · golpe del rival: cualquier clip registrado + timeScale + re-disparo encadenado */
    function mocapGolpear(tipo, tTargetImpact, urgencia) {
      const id = (tipo && _mcSlots[tipo]) ? tipo : (tipo || _mcStrokeIds[0] || 'golpe');
      const curAcc = _mcCurAcc || _mcAcc[id];
      if (_mcActivo === id && !_mcGolpeado && curAcc && _mcInfo[id] &&
          _mcInfo[id].tImpact > 0 && curAcc.isRunning() &&
          curAcc.time < _mcInfo[id].tImpact + 0.08) return false;
      const trK = _mcOrganico.activo ? _mcOrganico.suavidadTransicion : 0;
      const fade = urgencia ? (0.15 + 0.06 * trK) : (0.22 + 0.12 * trK);
      if (!_mcLanzar(id, fade, _mcActivo === id)) return false;
      const inf = _mcInfo[_mcActivo];
      const acc = _mcCurAcc || _mcAcc[_mcActivo];
      if (inf && inf.tImpact > 0 && acc) {
        const ts = THREE.MathUtils.clamp(
          inf.tImpact / Math.max(tTargetImpact || inf.tImpact, 0.08), MC_TS_MIN, MC_TS_MAX);
        acc.setEffectiveTimeScale(ts);
      }
      return true;
    }

    /* re-sincronización continua de timeScale antes del impacto (golpes y saque tras suelta) */
    function mocapSincronizar(etaSec, dt) {
      if (!_mcActivo || _mcGolpeado || !_mcCurAcc) return;
      const mAct = _mcMeta[_mcActivo];
      if (mAct && mAct.role === 'event') return;
      const isServe = (mAct && mAct.role === 'serve') || _mcActivo === 'saque';
      const inf = _mcInfo[_mcActivo];
      const acc = _mcCurAcc;
      if (isServe && (!_mcSaqueEnMarcha || !inf || acc.time < inf.tRelease - 0.05)) return;
      if (!inf || inf.tImpact <= 0 || acc.time >= inf.tImpact) return;
      const tRemClip = inf.tImpact - acc.time;
      if (etaSec > 0.025 && tRemClip > 0.005) {
        const gap = isServe && inf.tRelease > 0 ? Math.max(0.04, inf.tImpact - inf.tRelease) : 99;
        const shortServe = isServe && gap < 0.25;
        let tsDes;
        let dampK = 10;
        if (shortServe) {
          const tCoil = inf.tRelease + gap * 0.20;
          const tWhip = Math.max(0.20, gap * 1.8);
          if (etaSec > tWhip) {
            tsDes = THREE.MathUtils.clamp(
              Math.max(0.008, tCoil - acc.time) / Math.max(0.04, etaSec - tWhip),
              0.04, 0.35
            );
          } else {
            tsDes = THREE.MathUtils.clamp(tRemClip / etaSec, 0.28, 1.65);
            dampK = 22;
          }
        } else {
          tsDes = THREE.MathUtils.clamp(tRemClip / etaSec, 0.65, 1.65);
        }
        const curTs = acc.getEffectiveTimeScale();
        acc.setEffectiveTimeScale(THREE.MathUtils.damp(curTs, tsDes, dampK, dt || 0.016));
      }
    }

    /* marca de impacto físico real: sin saltos ni aceleraciones bruscas en el clip */
    function mocapImpactoYa(impactPosW) {
      if (impactPosW) {
        _mcLastTargetW.copy(impactPosW);
        _mcHitHoldT = 0.24;
        _mcStrikeSnapFrames = 3;
      }
      _mcGolpeado = true;
    }

    /* BLOQUE 2 · saque del rival: tRelease ≈ suelta física · tImpact ≈ impacto */
    function mocapSaque(holdRestante, saqueId) {
      const id = (saqueId && _mcSlots[saqueId]) ? saqueId
        : (_mcServeIds.length ? _mcServeIds[0] : 'saque');
      const curAcc = _mcCurAcc || _mcAcc[id];
      const infS = _mcInfo[id];
      if (_mcActivo === id && curAcc && infS &&
          infS.tRelease > 0 && curAcc.isRunning() &&
          curAcc.time < infS.tRelease + 0.10) return false;
      const trKS = _mcOrganico.activo ? _mcOrganico.suavidadTransicion : 0;
      if (!_mcLanzar(id, 0.20 + 0.10 * trKS, _mcActivo === id)) return false;
      const inf = _mcInfo[_mcActivo];
      const acc = _mcCurAcc || _mcAcc[_mcActivo];
      if (inf && inf.tRelease > 0 && acc) {
        const ts = THREE.MathUtils.clamp(
          inf.tRelease / Math.max(holdRestante || 0.5, 0.15), 0.55, 1.80);
        acc.setEffectiveTimeScale(ts);
      }
      _mcSaqueEnMarcha = true;
      return true;
    }

    /* tras el LANZAMIENTO físico: re-ancla el resto del clip al instante
     * del impacto sin saltos bruscos (física c04 JAMÁS se toca) */
    function mocapRetargetVuelo(tVuelo) {
      const id = (_mcActivo && _mcMeta[_mcActivo] && _mcMeta[_mcActivo].role === 'serve')
        ? _mcActivo : (_mcServeIds.length ? _mcServeIds[0] : 'saque');
      const inf = _mcInfo[id];
      const acc = _mcCurAcc || _mcAcc[id];
      if (!inf || inf.tImpact <= 0 || inf.tRelease <= 0 || !_mcSaqueEnMarcha || !acc) return false;
      const gap = Math.max(0.04, inf.tImpact - inf.tRelease);
      const tNow = Math.min(Math.max(acc.time, inf.tRelease - Math.min(0.06, gap * 0.4)), inf.tImpact - Math.min(0.08, gap * 0.75));
      acc.time = tNow;
      const tV = Math.max(tVuelo || 0.45, 0.12);
      let ts;
      if (gap < 0.25 && tV > gap * 1.4) {
        const tCoil = inf.tRelease + gap * 0.20;
        const tWhip = Math.max(0.20, gap * 1.8);
        ts = THREE.MathUtils.clamp(
          Math.max(0.02, tCoil - tNow) / Math.max(0.08, tV - tWhip),
          0.05, 0.45
        );
      } else {
        ts = THREE.MathUtils.clamp((inf.tImpact - tNow) / tV, 0.60, 2.25);
      }
      acc.setEffectiveTimeScale(ts);
      return true;
    }

    /* vuelta limpia a idle (entre puntos / fin de jugada) */
    function mocapAIdle() {
      _mcSaqueEnMarcha = false;
      return _mcLanzar('idle', 0.24);
    }

    /* reproducción de animaciones de evento (celebración / derrota de punto, set o partido) */
    function mocapReproducirEvento(eventoOrId) {
      if (!_mcEventIds.length && (!eventoOrId || !_mcSlots[eventoOrId])) return false;
      let targetId = null;
      if (eventoOrId && _mcSlots[eventoOrId]) {
        targetId = eventoOrId;
      } else if (eventoOrId) {
        const matches = [];
        for (let i = 0; i < _mcEventIds.length; i++) {
          const cid = _mcEventIds[i];
          const m = _mcMeta[cid];
          if (!m) continue;
          if (m.eventType === eventoOrId || (Array.isArray(m.tags) && m.tags.indexOf(eventoOrId) >= 0)) {
            matches.push(cid);
          }
        }
        if (matches.length) {
          targetId = matches[_mcEventoSelIdx % matches.length];
          _mcEventoSelIdx++;
        }
      }
      if (!targetId) return false;
      _mcSaqueEnMarcha = false;
      const trKE = _mcOrganico.activo ? _mcOrganico.suavidadTransicion : 0;
      if (!_mcLanzar(targetId, 0.20 + 0.10 * trKE, _mcActivo === targetId)) return false;
      const acc = _mcCurAcc || _mcAcc[targetId];
      if (acc) acc.setEffectiveTimeScale(1.0);
      return targetId;
    }

    /* estado para el puente (objeto re-usado — cero allocations).
     * F205 · frame/fTot (indicador discreto del dueño) y manda (REGLA 4:
     * el mixer vive ⇒ los huesos listados son DEL CLIP). */
    function mocapEstado() {
      const inf = _mcActivo ? _mcInfo[_mcActivo] : null;
      const acc = _mcActivo ? (_mcCurAcc || _mcAcc[_mcActivo]) : _mcAcc.idle;
      _mcEstado.activo = _mcActivo || 'idle';
      _mcEstado.t = acc ? acc.time : 0;
      _mcEstado.tImpact = inf ? inf.tImpact : -1;
      _mcEstado.tRelease = inf ? inf.tRelease : -1;
      _mcEstado.saqueEnMarcha = _mcSaqueEnMarcha;
      _mcEstado.listo = Boolean(_mcMixer);
      _mcEstado.manda = Boolean(_mcMixer) && !prevVrTrack;
      _mcEstado.frame = acc ? (Math.floor(acc.time * MC_FPS) + 1) : 0;
      _mcEstado.fTot = (acc && acc.getClip())
        ? Math.round(acc.getClip().duration * MC_FPS) : 0;
      _mcEstado.ts = acc ? acc.getEffectiveTimeScale() : 1;
      return _mcEstado;
    }

    /* tick por frame: mixer → pesos → normalización post-impacto → retorno suave a idle */
    function actualizarMocap(cDt, ctx) {
      if (!_mcMixer) { _mcOvSavedValid = false; _mcVidaK = _mcTorsoK = _mcCabezaK = _mcLibreK = 1; return; }
      if (_mcOvSavedValid) {
        for (let i = 0; i < _mcOvNames.length; i++) {
          const ob = bones[_mcOvNames[i]];
          if (ob) ob.quaternion.copy(_mcOvSavedQ[i]);
        }
        if (_mcHips) _mcHips.position.copy(_mcOvSavedHipsPos);
      }
      _mcMixer.update(cDt);
      for (let i = 0; i < _mcOvNames.length; i++) {
        const ob = bones[_mcOvNames[i]];
        if (ob) _mcOvSavedQ[i].copy(ob.quaternion);
      }
      if (_mcHips) _mcOvSavedHipsPos.copy(_mcHips.position);
      _mcOvSavedValid = true;
      const wIdle = _mcAcc.idle ? _mcAcc.idle.getEffectiveWeight() : 0;
      let wGolpe = 0;
      for (let i = 0; i < _mcOneShotAccs.length; i++) {
        wGolpe += _mcOneShotAccs[i].getEffectiveWeight();
      }
      const strokeK = Math.min(1, wGolpe);
      _mcVidaK = Math.max(0, 1 - wIdle - strokeK);    // sin doble micro-vida
      _mcTorsoK = Math.max(0, 1 - strokeK);
      _mcCabezaK = 1 - 0.65 * strokeK;                // la mirada sigue viva
      const actMeta = _mcActivo ? _mcMeta[_mcActivo] : null;
      const actIsServe = (actMeta && actMeta.role === 'serve') || _mcActivo === 'saque';
      const actIsEvent = Boolean(actMeta && actMeta.role === 'event');
      _mcLibreK = (actIsServe || actIsEvent) ? 0 : Math.max(0, 1 - strokeK);
      if (_mcActivo && _mcCurAcc) {
        const acc = _mcCurAcc;
        const inf = _mcInfo[_mcActivo];
        if (inf && inf.tImpact > 0 && acc.time >= inf.tImpact) {
          const curTs = acc.getEffectiveTimeScale();
          if (Math.abs(curTs - 1) > 0.01) {
            acc.setEffectiveTimeScale(THREE.MathUtils.damp(curTs, 1.0, 8, cDt));
          }
        }
        // Retorno anticipado suave antes del clamp final del clip
        const trKA = _mcOrganico.activo ? _mcOrganico.suavidadTransicion : 0;
        const retLead = 0.16 + 0.10 * trKA;
        const retFade = 0.24 + 0.14 * trKA;
        if (!_mcRetornando && inf &&
            (acc.time >= Math.max(0.10, inf.dur - retLead) || !acc.isRunning())) {
          _mcRetornando = true;
          _mcSaqueEnMarcha = false;
          _mcLanzar('idle', retFade);
        } else if (_mcSaqueEnMarcha && ctx && ctx.serveStage === 'none' &&
                   (!inf || inf.tImpact <= 0 || acc.time < inf.tImpact - 0.05)) {
          _mcSaqueEnMarcha = false;                   // punto abortado antes del golpe de saque
          _mcLanzar('idle', retFade);
        }
      }
    }

    /* BLOQUE 2.3 · micro-corrección acotada cerca del impacto: mueve el
     * ROOT (jamás la pala — sagrada) ≤ 8 cm con gaussiana alrededor de la
     * posición esperada de la pala del clip; margen ≥ 0.219 siempre intacto. */
    function _mcCorrigeImpacto(cDt, ctx) {
      const targetPos = (ctx && ctx.predictValid && ctx.predictPosWorld)
        ? ctx.predictPosWorld : (ctx ? ctx.ballPosWorld : null);
      const actMetaC = _mcActivo ? _mcMeta[_mcActivo] : null;
      const actRoleC = actMetaC ? actMetaC.role : (_mcActivo === 'saque' ? 'serve' : 'stroke');
      if (!_mcActivo || actRoleC === 'serve' || actRoleC === 'event' || !_mcMixer ||
          !targetPos) { _mcCorrSuavK = 0; return; }
      const inf = _mcInfo[_mcActivo];
      const acc = _mcCurAcc || _mcAcc[_mcActivo];
      if (!inf || inf.tImpact <= 0 || !acc) { _mcCorrSuavK = 0; return; }
      const d = acc.time - inf.tImpact;
      if (d < -0.18 || d > 0.10) {
        _mcCorrSuavK *= Math.exp(-8 * cDt);           // desvanecer suave
        if (_mcCorrSuavK < 0.01) _mcCorrSuavK = 0;
        return;
      }
      _mcCorrSuavK = Math.exp(-(d * d) / (2 * 0.0081));
      const sideMc = (ctx.sideSign >= 0) ? 1 : -1;
      const offX = actMetaC ? actMetaC.impactLocal.x * (-sideMc) : 0;
      const offZ = actMetaC ? actMetaC.impactLocal.z * (-sideMc) : 0;
      _mcCorrTmp.set(
        (targetPos.x - offX) - root.position.x,
        (targetPos.y - (actMetaC ? actMetaC.heightY : 1.00)) * 0.15,
        (targetPos.z - offZ) - root.position.z
      );
      const len = _mcCorrTmp.length();
      const maxLen = 0.08 * _mcCorrSuavK;
      if (len > maxLen && len > 1e-6) _mcCorrTmp.multiplyScalar(maxLen / len);
      const halfWC = ctx.tableHalfWidth ?? 0.7625;
      const halfLC = ctx.tableHalfLength ?? 1.37;
      const cZC = ctx.tableCenterZ ?? -1.6;
      const bordeMc = cZC + sideMc * halfLC;
      const margenPre = sideMc < 0 ? (bordeMc - root.position.z)
        : (root.position.z - bordeMc);
      const wasSide = Math.abs(root.position.x) >= halfWC + 0.22 && (sideMc * (root.position.z - cZC)) < halfLC + 0.219;
      root.position.add(_mcCorrTmp);
      if (wasSide) {
        if (Math.abs(root.position.x) < halfWC + 0.24) {
          root.position.x = (root.position.x >= 0 ? 1 : -1) * (halfWC + 0.24);
        }
      } else if (Math.abs(root.position.x) < halfWC + 0.22) {
        const margenPost = sideMc < 0 ? (bordeMc - root.position.z)
          : (root.position.z - bordeMc);
        if (margenPost < Math.min(margenPre, 0.219)) {
          root.position.z = sideMc < 0 ? bordeMc - Math.min(margenPre, 0.219)
            : bordeMc + Math.min(margenPre, 0.219);
        }
      }
      if (len > 1e-6) root.updateMatrixWorld(true);   // sólo si root se desplazó
    }

    /* FASE 205 · avance aditivo suave + empuje ascendente de la palma izquierda
     * en hold/toss del saque para acompañar el lanzamiento con impulso humano */
    function _mcServeHoldLeftArm(ctx) {
      if (!_mcActivo || !_mcMixer || !ctx) return;
      const sMeta = _mcMeta[_mcActivo];
      if (!sMeta || sMeta.role !== 'serve') return;
      const shiftZ = sMeta.servePalmShiftZ || 0;
      const stS = ctx.serveStage || 'none';
      if (stS !== 'hold' && stS !== 'toss') return;
      const inf = _mcInfo[_mcActivo];
      const acc = _mcCurAcc || _mcAcc[_mcActivo];
      if (!inf || !acc) return;
      const rampIn = Math.min(1, acc.time / 0.18);
      const rampOutZ = (inf.tRelease > 0 && acc.time > inf.tRelease)
        ? Math.max(0, 1 - (acc.time - inf.tRelease) / 0.14) : 1;
      const kShiftZ = rampIn * rampOutZ;

      let tossPushY = 0;
      if (inf.tRelease > 0) {
        const dtRel = acc.time - inf.tRelease;
        if (stS === 'hold' || dtRel <= 0) {
          if (dtRel >= -0.26 && dtRel < -0.14) {
            const pPre = (dtRel + 0.26) / 0.12;
            tossPushY = -0.028 * Math.sin(pPre * Math.PI * 0.5);
          } else if (dtRel >= -0.14) {
            const pUp = THREE.MathUtils.clamp((dtRel + 0.14) / 0.14, 0, 1);
            const smUp = pUp * pUp * (3 - 2 * pUp);
            tossPushY = -0.028 + 0.158 * smUp;
          }
        } else {
          if (dtRel < 0.09) {
            const pFt = dtRel / 0.09;
            tossPushY = 0.130 + 0.050 * Math.sin(pFt * Math.PI * 0.5);
          } else if (dtRel < 0.36) {
            const pDn = (dtRel - 0.09) / 0.27;
            tossPushY = 0.180 * 0.5 * (1 + Math.cos(Math.PI * pDn));
          }
        }
      }
      if (shiftZ * kShiftZ <= 0.008 && Math.abs(tossPushY) < 0.004) return;

      const off = getArmChain(false);
      if (!off.arm || !off.foreArm || !off.hand || !off.arm.parent || !off.foreArm.parent) return;

      updateBoneChain(_chainOffArm);
      off.arm.getWorldPosition(_vMcReachS);
      off.foreArm.getWorldPosition(_vMcReachE);
      off.hand.getWorldPosition(_vMcReachW);
      _vMcFwdTmp.subVectors(_vMcReachE, _vMcReachS);
      if (_vMcFwdTmp.lengthSq() > 1e-6) _vMcFwdTmp.normalize();
      else _vMcFwdTmp.set(0, -1, 0);

      root.getWorldQuaternion(_qRootW);
      _vDirW.set(0, 0, 1).applyQuaternion(_qRootW);
      _vMcReachWd.copy(_vMcReachW).addScaledVector(_vDirW, shiftZ * kShiftZ);
      _vMcReachWd.y += tossPushY;
      const maxOffReach = (lensOff.upper + lensOff.fore) * 0.94;
      const distSh = _vMcReachDelta.subVectors(_vMcReachWd, _vMcReachS).length();
      if (distSh > maxOffReach && distSh > 1e-5) {
        _vMcReachWd.copy(_vMcReachS).addScaledVector(_vMcReachDelta, maxOffReach / distSh);
      }

      solveTwoBoneWorld(
        _vMcReachS, _vMcReachWd, _vMcFwdTmp,
        lensOff.upper, lensOff.fore,
        _vMcReachEik, _vMcReachWik
      );

      _vDirW.subVectors(_vMcReachE, _vMcReachS);
      _vTmp1.subVectors(_vMcReachEik, _vMcReachS);
      if (_vDirW.lengthSq() > 1e-8 && _vTmp1.lengthSq() > 1e-8) {
        _vDirW.normalize();
        _vTmp1.normalize();
        _qDeltaW.setFromUnitVectors(_vDirW, _vTmp1);
        off.arm.getWorldQuaternion(_qDesiredWorldW);
        _qDesiredWorldW.premultiply(_qDeltaW);
        off.arm.parent.getWorldQuaternion(_qParentW);
        _qParentInvW.copy(_qParentW).invert();
        off.arm.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
        updateBoneChain(_chainOffArm);
      }

      off.foreArm.getWorldPosition(_vMcReachE);
      off.hand.getWorldPosition(_vMcReachW);
      _vDirW.subVectors(_vMcReachW, _vMcReachE);
      _vTmp1.subVectors(_vMcReachWik, _vMcReachE);
      if (_vDirW.lengthSq() > 1e-8 && _vTmp1.lengthSq() > 1e-8) {
        _vDirW.normalize();
        _vTmp1.normalize();
        _qDeltaW.setFromUnitVectors(_vDirW, _vTmp1);
        off.foreArm.getWorldQuaternion(_qDesiredWorldW);
        _qDesiredWorldW.premultiply(_qDeltaW);
        off.foreArm.parent.getWorldQuaternion(_qParentW);
        _qParentInvW.copy(_qParentW).invert();
        off.foreArm.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
        updateBoneChain(_chainOffArm);
      }
    }

    /* Evita que la pala atraviese el torso durante la preparación del saque (hold/toss) */
    function _mcServeClearTorso(ctx) {
      if (!_mcActivo || !_mcMixer || !palaClonVisual || !ctx) return;
      const sMeta = _mcMeta[_mcActivo];
      if (!sMeta || sMeta.role !== 'serve') return;
      const stS = ctx.serveStage || 'none';
      if (stS !== 'hold' && stS !== 'toss') return;
      if (stS === 'toss' && typeof ctx.serveTossRem === 'number' && ctx.serveTossRem < 0.10) return;
      const sp1 = bones['mixamorig:Spine1'];
      const sp2 = bones['mixamorig:Spine2'];
      if (!sp1 || !sp2) return;
      const dom = getArmChain(true);
      if (!dom.arm || !dom.foreArm || !dom.hand || !dom.arm.parent || !dom.foreArm.parent) return;

      let bOffX = 0, bOffY = 0.1165, bOffZ = 0;
      try {
        const Gc = (typeof window !== 'undefined') ? window.__PP_PADDLE_GEOM : null;
        if (Gc && Gc.calibrated) {
          bOffX = Gc.bladeOffX; bOffY = Gc.bladeOffY; bOffZ = Gc.bladeOffZ;
        }
      } catch (eGc) { /* headless */ }

      root.getWorldQuaternion(_qRootW);
      for (let pass = 0; pass < 2; pass++) {
        updateBoneChain(_chainDomArm);
        sp1.getWorldPosition(_vLocalTmp);
        sp2.getWorldPosition(_vTmp1);
        _vLocalTmp.add(_vTmp1).multiplyScalar(0.5);

        _vMcReachB.set(bOffX, bOffY, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);
        _vDirW.set(0, 0, 1).applyQuaternion(_qRootW).normalize();
        _vMcAxisTmp.set(1, 0, 0).applyQuaternion(_qRootW).normalize();
        _vMcReachDelta.subVectors(_vMcReachB, _vLocalTmp);
        const fwdDist = _vMcReachDelta.dot(_vDirW);
        const latDist = _vMcReachDelta.dot(_vMcAxisTmp);
        const dy = _vMcReachDelta.y;
        if (!(Math.abs(dy) < 0.34 && Math.abs(latDist) < 0.24 && fwdDist < 0.275)) break;

        let kLat = THREE.MathUtils.clamp((0.24 - Math.abs(latDist)) / 0.08, 0, 1);
        kLat = kLat * kLat * (3 - 2 * kLat);
        let kY = THREE.MathUtils.clamp((0.34 - Math.abs(dy)) / 0.10, 0, 1);
        kY = kY * kY * (3 - 2 * kY);
        const pushFwd = (0.275 - fwdDist) * kLat * kY;
        if (pushFwd <= 0.002) break;

        dom.arm.getWorldPosition(_vMcReachS);
        dom.foreArm.getWorldPosition(_vMcReachE);
        dom.hand.getWorldPosition(_vMcReachW);
        _vMcFwdTmp.subVectors(_vMcReachE, _vMcReachS);
        if (_vMcFwdTmp.lengthSq() > 1e-6) _vMcFwdTmp.normalize();
        else _vMcFwdTmp.set(0, -1, 0);

        _vMcReachWd.copy(_vMcReachW).addScaledVector(_vDirW, pushFwd);
        const maxDomReach = (lensDom.upper + lensDom.fore) * 0.94;
        const dSh = _vMcReachDelta.subVectors(_vMcReachWd, _vMcReachS).length();
        if (dSh > maxDomReach && dSh > 1e-5) {
          _vMcReachWd.copy(_vMcReachS).addScaledVector(_vMcReachDelta, maxDomReach / dSh);
        }

        solveTwoBoneWorld(
          _vMcReachS, _vMcReachWd, _vMcFwdTmp,
          lensDom.upper, lensDom.fore,
          _vMcReachEik, _vMcReachWik
        );

        _vDirW.subVectors(_vMcReachE, _vMcReachS);
        _vTmp1.subVectors(_vMcReachEik, _vMcReachS);
        if (_vDirW.lengthSq() > 1e-8 && _vTmp1.lengthSq() > 1e-8) {
          _vDirW.normalize();
          _vTmp1.normalize();
          _qDeltaW.setFromUnitVectors(_vDirW, _vTmp1);
          dom.arm.getWorldQuaternion(_qDesiredWorldW);
          _qDesiredWorldW.premultiply(_qDeltaW);
          dom.arm.parent.getWorldQuaternion(_qParentW);
          _qParentInvW.copy(_qParentW).invert();
          dom.arm.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
          updateBoneChain(_chainDomArm);
        }

        dom.foreArm.getWorldPosition(_vMcReachE);
        dom.hand.getWorldPosition(_vMcReachW);
        _vDirW.subVectors(_vMcReachW, _vMcReachE);
        _vTmp1.subVectors(_vMcReachWik, _vMcReachE);
        if (_vDirW.lengthSq() > 1e-8 && _vTmp1.lengthSq() > 1e-8) {
          _vDirW.normalize();
          _vTmp1.normalize();
          _qDeltaW.setFromUnitVectors(_vDirW, _vTmp1);
          dom.foreArm.getWorldQuaternion(_qDesiredWorldW);
          _qDesiredWorldW.premultiply(_qDeltaW);
          dom.foreArm.parent.getWorldQuaternion(_qParentW);
          _qParentInvW.copy(_qParentW).invert();
          dom.foreArm.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
          updateBoneChain(_chainDomArm);
        }
      }
    }

    /* Limitador de velocidad angular post-IK (cero allocations y sin aliasing) */
    function _mcCapBoneQuat(bone, qPrev, maxStep) {
      const dot = Math.abs(THREE.MathUtils.clamp(bone.quaternion.dot(qPrev), -1, 1));
      const ang = 2 * Math.acos(dot);
      if (ang > maxStep && ang > 1e-4) {
        _qMcDiff.copy(bone.quaternion);
        bone.quaternion.copy(qPrev).slerp(_qMcDiff, maxStep / ang).normalize();
        updateNodeWorld(bone);
      }
      qPrev.copy(bone.quaternion);
    }

    function _mcSuavizarBrazoDom(cDt) {
      const dom = getArmChain(true);
      if (!dom.arm || !dom.foreArm || !dom.hand) { _mcPrevDomIni = false; return; }
      if (!_mcPrevDomIni || !(cDt > 0 && cDt < 0.08)) {
        _qMcPrevArm.copy(dom.arm.quaternion);
        _qMcPrevFore.copy(dom.foreArm.quaternion);
        _qMcPrevHand.copy(dom.hand.quaternion);
        _mcPrevDomIni = true;
        return;
      }
      const enAprox = _mcIkWSm > 0.05 && (!_mcGolpeado || _mcHitHoldT > 0.215);
      const recCap = _mcOrganico.activo
        ? THREE.MathUtils.lerp(19.0, 12.5, _mcOrganico.inerciaCorporal)
        : 19.0;
      const handCap = _mcOrganico.activo
        ? THREE.MathUtils.lerp(24.0, 16.5, _mcOrganico.inerciaCorporal)
        : 24.0;
      _mcCapBoneQuat(dom.arm, _qMcPrevArm, (enAprox ? 44.0 : recCap) * cDt);
      _mcCapBoneQuat(dom.foreArm, _qMcPrevFore, (enAprox ? 44.0 : recCap) * cDt);
      _mcCapBoneQuat(dom.hand, _qMcPrevHand, (enAprox ? 48.0 : handCap) * cDt);
      updateBoneChain(_chainDomArm);
    }

    /* Brazo contrario dinámico sobre clips mocap (natural en idle, contrabalanceo vivo en peloteo/zancada, nunca en saque) */
    function _mcOffHandCounterbalance(cDt, ctx) {
      const off = getArmChain(false);
      const dom = getArmChain(true);
      if (!off.arm || !off.foreArm || !off.arm.parent || !off.foreArm.parent) {
        _mcOffBalIni = false;
        _mcPrevHipInit = false;
        return;
      }
      const enSaque = _mcSaqueEnMarcha || (ctx && ctx.serveStage && ctx.serveStage !== 'none');
      const goalW = enSaque ? 0 : 1;
      if (!_mcOffBalIni) _mcOffBalW = goalW;
      else _mcOffBalW = THREE.MathUtils.damp(_mcOffBalW, goalW, 8, cDt);
      if (_mcOffBalW < 0.01) {
        _mcOffBalIni = false;
        _mcPrevHipInit = false;
        return;
      }

      let domFwd = 0, domAcross = 0;
      if (dom.hand) {
        dom.hand.getWorldPosition(_vMcOffHandPos);
        root.worldToLocal(_vMcOffHandPos);
        domFwd = THREE.MathUtils.clamp((_vMcOffHandPos.z - 0.32) * 1.45, -0.45, 0.90);
        domAcross = THREE.MathUtils.clamp(((_vMcOffHandPos.x * (-domSideX)) + 0.22) * 1.55, -0.50, 0.90);
      }
      const latVel = (_mcPrevHipInit && cDt > 1e-4)
        ? THREE.MathUtils.clamp((smoothHipX - _mcPrevHipX) / cDt, -2.5, 2.5)
        : 0;
      _mcPrevHipX = smoothHipX;
      _mcPrevHipInit = true;

      if (!_mcOffBalIni) {
        _mcOffLatSm = domAcross;
        _mcOffZSm = domFwd;
        _mcOffBalIni = true;
      } else {
        _mcOffLatSm = THREE.MathUtils.damp(_mcOffLatSm, domAcross, 8.5, cDt);
        _mcOffZSm = THREE.MathUtils.damp(_mcOffZSm, domFwd, 8.5, cDt);
      }
      const offSegW = _mcOrganico.activo ? THREE.MathUtils.clamp(_mcOrganico.seguimientoVivo, 0, 1.4) : 1.0;
      const resp = Math.sin(swayPhase * 0.85) * 0.024;
      const armPitch = THREE.MathUtils.clamp(
        -0.06 + 0.36 * Math.max(0, _mcOffZSm) + 0.42 * _mcLungeReachSm +
        0.18 * Math.max(0, _mcOffLatSm) - 0.06 * latVel * offSideX + resp,
        -0.22, 0.58) * _mcOffBalW * offSegW;
      const armRoll = THREE.MathUtils.clamp(
        (-0.07 + 0.24 * Math.max(0, _mcOffLatSm) + 0.16 * _mcLungeReachSm - 0.05 * latVel) * offSideX,
        -0.34, 0.34) * _mcOffBalW * offSegW;
      const forePitch = THREE.MathUtils.clamp(
        -(0.08 + 0.18 * Math.max(0, -_mcOffZSm) - 0.12 * _mcLungeReachSm + resp * 0.5),
        -0.30, 0.10) * _mcOffBalW * offSegW;

      root.getWorldQuaternion(_qRootW);
      _qRootInvW.copy(_qRootW).invert();

      _eulerTmp.set(armPitch, 0, armRoll, 'YXZ');
      _qDeltaRootW.setFromEuler(_eulerTmp);
      _qDeltaW.copy(_qRootW).multiply(_qDeltaRootW).multiply(_qRootInvW);
      off.arm.parent.getWorldQuaternion(_qParentW);
      _qParentInvW.copy(_qParentW).invert();
      off.arm.getWorldQuaternion(_qDesiredWorldW);
      _qDesiredWorldW.premultiply(_qDeltaW);
      off.arm.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
      updateBoneChain(_chainOffArm);

      _eulerTmp.set(forePitch, 0, 0, 'YXZ');
      _qDeltaRootW.setFromEuler(_eulerTmp);
      _qDeltaW.copy(_qRootW).multiply(_qDeltaRootW).multiply(_qRootInvW);
      off.foreArm.parent.getWorldQuaternion(_qParentW);
      _qParentInvW.copy(_qParentW).invert();
      off.foreArm.getWorldQuaternion(_qDesiredWorldW);
      _qDesiredWorldW.premultiply(_qDeltaW);
      off.foreArm.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
      updateBoneChain(_chainOffArm);
    }

    /* Mirada viva aditiva (Neck 32% + Head 68%): sigue la bola en peloteo y al HMD en idle/saque */
    function _mcHeadGaze(cDt, ctx) {
      if (!ctx) return;
      const head = bones['mixamorig:Head'];
      const neck = bones['mixamorig:Neck'];
      if (!head || !head.parent) { _mcGazeIni = false; return; }
      const hasBall = Boolean(ctx.ballPosWorld);
      const hasHmd = Boolean(ctx.playerHeadWorld);
      if (!hasBall && !hasHmd) { _mcGazeIni = false; return; }

      const stS = ctx.serveStage || 'none';
      const inIdleWait = !_mcActivo && !ctx.predictValid;
      const wantHmd = (ctx.gazeHmdK > 0.5 || stS === 'hold' || (inIdleWait && (!hasBall || ctx.strokePhase === 'idle'))) ? 1 : 0;
      _mcGazeHmdSm = THREE.MathUtils.damp(_mcGazeHmdSm, wantHmd, 6.0, cDt);

      if (hasBall && hasHmd) {
        _vLookTargetW.copy(ctx.ballPosWorld).lerp(ctx.playerHeadWorld, _mcGazeHmdSm);
      } else if (hasHmd) {
        _vLookTargetW.copy(ctx.playerHeadWorld);
      } else {
        _vLookTargetW.copy(ctx.ballPosWorld);
      }

      updateBoneChain(_chainHead);
      head.getWorldPosition(_vMcGazeHeadW);
      _vLocalTmp.copy(_vLookTargetW);
      root.worldToLocal(_vLocalTmp);
      const tx = _vLocalTmp.x, ty = _vLocalTmp.y, tz = _vLocalTmp.z;
      _vLocalTmp.copy(_vMcGazeHeadW);
      root.worldToLocal(_vLocalTmp);
      const ddx = tx - _vLocalTmp.x;
      const ddy = ty - _vLocalTmp.y;
      const safeDz = Math.max(0.20, tz - _vLocalTmp.z);
      const horiz = Math.sqrt(ddx * ddx + safeDz * safeDz);
      const maxYaw = (stS !== 'none') ? 0.44 : 0.62;
      const idleYaw = Math.sin(breathSpinePhase * 0.42) * 0.055 * _mcGazeHmdSm;
      const idlePitch = Math.sin(breathSpinePhase * 0.31) * 0.030 * _mcGazeHmdSm;
      const rawYaw = THREE.MathUtils.clamp(Math.atan2(ddx, safeDz) * 1.38 + idleYaw, -maxYaw, maxYaw);
      const rawPitch = THREE.MathUtils.clamp(
        Math.atan2(-ddy, horiz) * 1.25 + idlePitch, -0.32, 0.28);

      if (!_mcGazeIni) {
        _mcHeadYawSm = rawYaw;
        _mcHeadPitchSm = rawPitch;
        _mcGazeIni = true;
      } else {
        _mcHeadYawSm = THREE.MathUtils.damp(_mcHeadYawSm, rawYaw, 1 / 0.065, cDt);
        _mcHeadPitchSm = THREE.MathUtils.damp(_mcHeadPitchSm, rawPitch, 1 / 0.065, cDt);
      }

      const gazeBase = (stS === 'hold' || inIdleWait) ? 1.0 : 0.95;
      const gazeGain = gazeBase * (_mcOrganico.activo ? THREE.MathUtils.clamp(_mcOrganico.seguimientoVivo, 0, 1.4) : 1.0);
      root.getWorldQuaternion(_qRootW);
      _qRootInvW.copy(_qRootW).invert();

      if (neck) _mcAddHeadRootDelta(neck, _mcHeadPitchSm * 0.32 * gazeGain, _mcHeadYawSm * 0.32 * gazeGain);
      _mcAddHeadRootDelta(head, _mcHeadPitchSm * 0.68 * gazeGain, _mcHeadYawSm * 0.68 * gazeGain);
    }

    function _mcLeanSpineBone(sb, wSp) {
      if (!sb || !sb.parent) return;
      _qMcSpineClip.copy(sb.quaternion);
      sb.getWorldQuaternion(_qDesiredWorldW);
      _qDesiredWorldW.premultiply(_qDeltaW);
      sb.parent.getWorldQuaternion(_qParentW);
      _qParentInvW.copy(_qParentW).invert();
      _qMcIkTmp.copy(_qParentInvW).multiply(_qDesiredWorldW);
      sb.quaternion.copy(_qMcSpineClip).slerp(_qMcIkTmp, wSp).normalize();
      updateNodeWorld(sb);
    }

    function _mcAddHeadRootDelta(bone, pitch, yaw, roll = 0) {
      if (!bone || !bone.parent) return;
      _eulerTmp.set(pitch, yaw, roll, 'YXZ');
      _qDeltaRootW.setFromEuler(_eulerTmp);
      _qDeltaW.copy(_qRootW).multiply(_qDeltaRootW).multiply(_qRootInvW);
      bone.parent.getWorldQuaternion(_qParentW);
      _qParentInvW.copy(_qParentW).invert();
      bone.getWorldQuaternion(_qDesiredWorldW);
      _qDesiredWorldW.premultiply(_qDeltaW);
      bone.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
      updateNodeWorld(bone);
    }

    /* Pase de Calidad Orgánica (runtime, cero allocations):
     * 1) _mcOrganicoCuerpo corre ANTES de _mcImpactReach: micro-vida torácica +
     *    inercia en pelvis/columna/hombros sin restar precisión al impacto del brazo hábil.
     * 2) _mcOrganicoCabezaYLibre corre DESPUÉS de _mcHeadGaze y _mcOffHandCounterbalance. */
    function _mcOrganicoCuerpo(cDt, ctx) {
      if (!_mcOrganico.activo || !_mcMixer) {
        _mcOrgInit = false;
        return;
      }
      const enSaque = _mcSaqueEnMarcha || (ctx && ctx.serveStage && ctx.serveStage !== 'none');

      // 1) Micro-vida orgánica en torso y hombros
      if (_mcOrganico.microVida > 0.01) {
        const lifeGate = enSaque ? 0 : THREE.MathUtils.clamp(1 - _mcIkWSm * 1.4, 0.18, 1);
        const mv = _mcOrganico.microVida * lifeGate;
        if (mv > 0.005) {
          root.getWorldQuaternion(_qRootW);
          _qRootInvW.copy(_qRootW).invert();
          const bPitch = (Math.sin(breathSpinePhase * 1.08) * 0.022 +
            Math.sin(breathSpinePhase * 1.73 + 0.9) * 0.009) * mv;
          const bRoll = Math.sin(swayPhase * 0.67 + 0.4) * 0.016 * mv;
          const bYaw = Math.sin(swayPhase * 0.41 + 1.3) * 0.018 * mv;
          const sp1 = bones['mixamorig:Spine1'];
          const sp2 = bones['mixamorig:Spine2'];
          const shL = bones['mixamorig:LeftShoulder'];
          const shR = bones['mixamorig:RightShoulder'];
          if (sp1) _mcAddHeadRootDelta(sp1, bPitch * 0.45, bYaw * 0.45, bRoll * 0.45);
          if (sp2) _mcAddHeadRootDelta(sp2, bPitch * 0.55, bYaw * 0.55, bRoll * 0.55);
          const shRoll = Math.sin(breathSpinePhase * 1.08) * 0.014 * mv;
          if (shL) _mcAddHeadRootDelta(shL, -bPitch * 0.25, 0, shRoll);
          if (shR) _mcAddHeadRootDelta(shR, -bPitch * 0.25, 0, -shRoll);
        }
      }

      // 2) Inercia corporal adaptativa en Hips/Spine/Shoulders (índices 0..5)
      if (_mcOrganico.inerciaCorporal > 0.01) {
        if (!_mcOrgInit || !(cDt > 0 && cDt < 0.08)) {
          for (let i = 0; i < 6; i++) {
            const b = bones[_mcOrgBoneNames[i]];
            if (b) _mcOrgPrevQ[i].copy(b.quaternion);
          }
          return;
        }
        const impRel = THREE.MathUtils.clamp(_mcIkWSm * 1.25, 0, 1);
        const baseLam = THREE.MathUtils.lerp(36.0, 11.5, _mcOrganico.inerciaCorporal);
        const effLam = THREE.MathUtils.lerp(baseLam, 42.0, impRel);
        for (let i = 0; i < 6; i++) {
          const b = bones[_mcOrgBoneNames[i]];
          if (!b) continue;
          const a = 1 - Math.exp(-effLam * _mcOrgBoneMul[i] * cDt);
          _mcOrgPrevQ[i].slerp(b.quaternion, a).normalize();
          b.quaternion.copy(_mcOrgPrevQ[i]);
        }
        updateBoneChain(_chainTorsoToArms);
        updateBoneChain(_chainLegs);
      }
    }

    function _mcOrganicoCabezaYLibre(cDt, ctx) {
      if (!_mcOrganico.activo || !_mcMixer) {
        _mcOrgInit = false;
        return;
      }
      if (_mcOrganico.inerciaCorporal <= 0.01) {
        _mcOrgInit = false;
        return;
      }
      const off = getArmChain(false);
      const enSaque = _mcSaqueEnMarcha || (ctx && ctx.serveStage && ctx.serveStage !== 'none');
      if (!_mcOrgInit || !(cDt > 0 && cDt < 0.08)) {
        for (let i = 6; i < _mcOrgBoneNames.length; i++) {
          const b = bones[_mcOrgBoneNames[i]];
          if (b) _mcOrgPrevQ[i].copy(b.quaternion);
        }
        if (off.arm) _mcOrgPrevOffArmQ.copy(off.arm.quaternion);
        if (off.foreArm) _mcOrgPrevOffForeQ.copy(off.foreArm.quaternion);
        _mcOrgInit = true;
        return;
      }
      const impRel = THREE.MathUtils.clamp(_mcIkWSm * 1.25, 0, 1);
      const baseLam = THREE.MathUtils.lerp(36.0, 11.5, _mcOrganico.inerciaCorporal);
      const effLam = THREE.MathUtils.lerp(baseLam, 42.0, impRel);
      for (let i = 6; i < _mcOrgBoneNames.length; i++) {
        const b = bones[_mcOrgBoneNames[i]];
        if (!b) continue;
        const a = 1 - Math.exp(-effLam * _mcOrgBoneMul[i] * cDt);
        _mcOrgPrevQ[i].slerp(b.quaternion, a).normalize();
        b.quaternion.copy(_mcOrgPrevQ[i]);
      }
      if (off.arm && !enSaque) {
        const aOff = 1 - Math.exp(-effLam * 0.85 * cDt);
        _mcOrgPrevOffArmQ.slerp(off.arm.quaternion, aOff).normalize();
        off.arm.quaternion.copy(_mcOrgPrevOffArmQ);
      } else if (off.arm) {
        _mcOrgPrevOffArmQ.copy(off.arm.quaternion);
      }
      if (off.foreArm && !enSaque) {
        const aOff = 1 - Math.exp(-effLam * 0.85 * cDt);
        _mcOrgPrevOffForeQ.slerp(off.foreArm.quaternion, aOff).normalize();
        off.foreArm.quaternion.copy(_mcOrgPrevOffForeQ);
      } else if (off.foreArm) {
        _mcOrgPrevOffForeQ.copy(off.foreArm.quaternion);
      }
      updateBoneChain(_chainHead);
      updateBoneChain(_chainOffArm);
    }

    /* FASE 205 · deformación aditiva + fusión C1 continua hacia contacto físico:
     * separa objetivo vivo (pre-impacto) del follow-through aditivo (post-impacto)
     * para garantizar contacto real y eliminar cualquier singularidad tras golpear. */
    function _mcImpactReach(cDt, ctx) {
      _mcHitHoldT = Math.max(0, _mcHitHoldT - cDt);
      if (!_mcMixer || !palaClonVisual || !ctx) {
        _mcTargetSmIni = false;
        _mcIkWSm = 0;
        _mcLockSm = 0;
        _mcPoleIni = false;
        _mcPostOffValid = false;
        _mcStrikeSnapFrames = 0;
        return;
      }
      const actMetaR = _mcActivo ? _mcMeta[_mcActivo] : null;
      if (actMetaR && actMetaR.role === 'event') {
        _mcIkWSm = THREE.MathUtils.damp(_mcIkWSm, 0, 14, cDt);
        _mcLockSm = THREE.MathUtils.damp(_mcLockSm, 0, 14, cDt);
        _mcPostOffValid = false;
        return;
      }
      const stServNow = ctx.serveStage || 'none';
      const actIsServe = (actMetaR && actMetaR.role === 'serve') || _mcActivo === 'saque'
        || (stServNow === 'toss' || stServNow === 'strike');
      let hasLiveTarget = false;
      if (actIsServe) {
        if (stServNow === 'toss' || stServNow === 'strike') {
          if (ctx.serveStrikeValid && ctx.serveStrikeW) {
            _vMcTargetRawW.copy(ctx.serveStrikeW);
            if (ctx.ballPosWorld) {
              const etaSB = (stServNow === 'strike') ? 0
                : (typeof ctx.serveTossRem === 'number' ? ctx.serveTossRem : 1.0);
              if (etaSB < 0.08) {
                const tSB = THREE.MathUtils.clamp((0.08 - etaSB) / 0.08, 0, 1);
                _vMcTargetRawW.lerp(ctx.ballPosWorld, tSB * tSB * (3 - 2 * tSB));
              }
            }
            _mcLastTargetW.copy(_vMcTargetRawW);
            hasLiveTarget = true;
          } else if (ctx.ballPosWorld) {
            _vMcTargetRawW.copy(ctx.ballPosWorld);
            _mcLastTargetW.copy(_vMcTargetRawW);
            hasLiveTarget = true;
          }
        }
      } else if (ctx.predictValid && ctx.predictPosWorld) {
        _vMcTargetRawW.copy(ctx.predictPosWorld);
        const etaRB = (typeof ctx.predictT === 'number' && ctx.predictT >= 0) ? ctx.predictT : 1.0;
        if (ctx.ballPosWorld && etaRB < 0.07) {
          const tRB = THREE.MathUtils.clamp((0.07 - etaRB) / 0.07, 0, 1);
          _vMcTargetRawW.lerp(ctx.ballPosWorld, tRB * tRB * (3 - 2 * tRB));
        }
        _mcLastTargetW.copy(_vMcTargetRawW);
        hasLiveTarget = true;
      }

      let strikeContactFrame = false;
      if (_mcStrikeSnapFrames > 0) {
        _mcStrikeSnapFrames--;
        if (!hasLiveTarget) {
          _vMcTargetRawW.copy(_mcLastTargetW);
          hasLiveTarget = true;
          strikeContactFrame = true;
        }
      }

      const postHoldActive = !hasLiveTarget && _mcHitHoldT > 0 && _mcPostOffValid;
      if (!hasLiveTarget && _mcHitHoldT <= 0) {
        _mcPostOffValid = false;
      }

      const dom = getArmChain(true);
      if (!dom.arm || !dom.foreArm || !dom.hand || !dom.arm.parent || !dom.foreArm.parent) {
        _mcIkWSm = THREE.MathUtils.damp(_mcIkWSm, 0, 14, cDt);
        return;
      }

      let bOffX = 0, bOffY = 0.1165, bOffZ = 0;
      try {
        const Gc = (typeof window !== 'undefined') ? window.__PP_PADDLE_GEOM : null;
        if (Gc && Gc.calibrated) {
          bOffX = Gc.bladeOffX; bOffY = Gc.bladeOffY; bOffZ = Gc.bladeOffZ;
        }
      } catch (eGc) { /* headless */ }

      const halfW = ctx.tableHalfWidth ?? 0.7625;
      const halfL = ctx.tableHalfLength ?? 1.37;
      const cZ = ctx.tableCenterZ ?? -1.6;
      const tTopY = ctx.tableTopY ?? 0.76;

      updateBoneChain(_chainDomArm);
      root.getWorldQuaternion(_qRootW);
      dom.arm.getWorldPosition(_vMcReachS);
      dom.hand.getWorldPosition(_vMcReachW);
      _vMcClipBladeW.set(bOffX, bOffY, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);

      let wBell = 0, wPin = 0, d = 0;
      const inf = _mcActivo ? _mcInfo[_mcActivo] : null;
      const acc = _mcActivo ? (_mcCurAcc || _mcAcc[_mcActivo]) : null;
      if (inf && inf.tImpact > 0 && acc) {
        d = acc.time - inf.tImpact;
        if (d >= -0.26 && d <= 0.24) {
          wBell = Math.exp(-(d * d) / (2 * 0.0090));
          wPin = Math.exp(-(d * d) / (2 * 0.0018));
        }
      }

      let wPhys = 0;
      let wFace = 0;
      if (postHoldActive) {
        _mcTargetSmIni = false;
        const kPost = Math.exp(-Math.max(0, 0.207 - _mcHitHoldT) / 0.14);
        _vMcSpineTmp.copy(_vMcClipBladeW).addScaledVector(_vMcPostOffW, kPost);
        // Si el follow-through cruza muy cerca del hombro, desvanece el offset para evitar singularidad
        const dWristEst = _vMcReachWd.copy(_vMcSpineTmp).sub(_vMcClipBladeW).add(_vMcReachW).distanceTo(_vMcReachS);
        if (dWristEst < 0.22) {
          const kSafe = THREE.MathUtils.clamp((dWristEst - 0.12) / 0.10, 0, 1);
          _vMcSpineTmp.copy(_vMcClipBladeW).addScaledVector(_vMcPostOffW, kPost * kSafe);
        }
        _mcIkWSm = kPost;
        _mcLockSm = kPost;
        wFace = kPost * 0.55;
      } else {
        if (strikeContactFrame) {
          wPhys = 1.0;
        } else if (actIsServe && (stServNow === 'toss' || stServNow === 'strike')) {
          const etaS = (stServNow === 'strike') ? 0
            : (typeof ctx.serveTossRem === 'number' ? ctx.serveTossRem : 1.0);
          if (etaS <= 0.22) {
            const tS = THREE.MathUtils.clamp((0.22 - etaS) / 0.20, 0, 1);
            wPhys = tS * tS * (3 - 2 * tS);
          }
        } else if (!actIsServe && ctx.predictValid && ctx.predictPosWorld) {
          const etaR = (typeof ctx.predictT === 'number' && ctx.predictT >= 0) ? ctx.predictT : 1.0;
          if (etaR <= 0.26) {
            const tR = THREE.MathUtils.clamp((0.26 - etaR) / 0.24, 0, 1);
            wPhys = tR * tR * (3 - 2 * tR);
          }
        }

        if (!hasLiveTarget) {
          _mcTargetSmIni = false;
          _mcIkWSm = THREE.MathUtils.damp(_mcIkWSm, 0, 14, cDt);
          _mcLockSm = THREE.MathUtils.damp(_mcLockSm, 0, 14, cDt);
          if (_mcIkWSm < 0.008) {
            _mcIkWSm = 0;
            _mcLockSm = 0;
            _mcPoleIni = false;
            return;
          }
          _vMcSpineTmp.copy(_vMcClipBladeW).lerp(_vMcTargetSmW, _mcIkWSm);
          wFace = _mcIkWSm * 0.4;
        } else {
          if (!_mcTargetSmIni) {
            _vMcTargetSmW.copy(_vMcTargetRawW);
            _mcTargetSmIni = true;
          } else {
            _vMcReachDelta.subVectors(_vMcTargetRawW, _vMcTargetSmW);
            const dTgt = _vMcReachDelta.length();
            const maxTgtStep = 5.0 * cDt;
            if (dTgt > maxTgtStep && dTgt > 1e-6) {
              _vMcTargetSmW.addScaledVector(_vMcReachDelta, maxTgtStep / dTgt);
            } else {
              _vMcTargetSmW.copy(_vMcTargetRawW);
            }
          }

          const shortExt = _mcLungeReachSm * 0.55;
          const dShTarget = _vMcTargetSmW.distanceTo(_vMcReachS);
          const tShRange = THREE.MathUtils.clamp((1.32 + shortExt - dShTarget) / (0.40 + shortExt * 0.25), 0, 1);
          let kRange = tShRange * tShRange * (3 - 2 * tShRange);

          if (actMetaR) {
            _vMcExpImpW.copy(actMetaR.impactLocal).applyQuaternion(_qRootW).add(root.position);
            _vMcWarpErr.subVectors(_vMcTargetSmW, _vMcExpImpW);
            const errLen = _vMcWarpErr.length();
            const tErrRange = THREE.MathUtils.clamp((1.30 + shortExt - errLen) / (0.45 + shortExt * 0.25), 0, 1);
            kRange *= tErrRange * tErrRange * (3 - 2 * tErrRange);
            const maxWarpErr = 0.62 + 0.53 * _mcLungeReachSm;
            if (errLen > maxWarpErr) _vMcWarpErr.multiplyScalar(maxWarpErr / errLen);
          } else {
            _vMcWarpErr.set(0, 0, 0);
          }

          const wRaw = Math.max(wBell, wPhys) * kRange;
          _mcIkWSm = THREE.MathUtils.damp(_mcIkWSm, wRaw, wRaw >= _mcIkWSm ? 26 : 14, cDt);
          if (_mcIkWSm < 0.008) return;

          const smScale = wRaw > 1e-4 ? Math.min(1, _mcIkWSm / wRaw) : 1;
          const wBellEff = wBell * kRange * smScale;
          const wLockRaw = Math.min(1, Math.max(wPin, wPhys) * kRange);
          _mcLockSm = THREE.MathUtils.damp(_mcLockSm, wLockRaw, wLockRaw >= _mcLockSm ? 38 : 14, cDt);
          const wLockEff = Math.min(_mcIkWSm, _mcLockSm);

          if (wBellEff >= 0.01 && actMetaR) {
            _vMcSpineTmp.copy(_vMcClipBladeW).addScaledVector(_vMcWarpErr, wBellEff);
            if (wLockEff > 0.005) _vMcSpineTmp.lerp(_vMcTargetSmW, wLockEff);
          } else {
            _vMcSpineTmp.copy(_vMcClipBladeW).lerp(_vMcTargetSmW, Math.max(_mcIkWSm, wLockEff));
          }
          wFace = Math.min(1, Math.max(wLockEff, _mcIkWSm * wPhys));
        }
      }

      // Inclinación atlética (bisagra pelvis + Spine 25% + Spine1 35% + Spine2 40%) en bolas cortas/largas
      const mcSpine0 = bones['mixamorig:Spine'];
      const mcSpine1 = bones['mixamorig:Spine1'];
      const mcSpine2 = bones['mixamorig:Spine2'];
      _vMcReachDelta.subVectors(_vMcSpineTmp, _vMcClipBladeW);
      _vMcReachWd.copy(_vMcReachW).add(_vMcReachDelta);
      let shToWd = _vMcReachWd.distanceTo(_vMcReachS);
      const maxArmLen = lensDom.upper + lensDom.fore;
      if (_mcLungeReachSm > 0.02 && _mcHips && _mcHips.parent && !actIsServe) {
        const pushM = 0.18 * _mcLungeReachSm * Math.max(0.35, _mcIkWSm);
        if (pushM > 1e-4) {
          _vMcFwdTmp.set(0, 0, 1).applyQuaternion(_qRootW);
          _vDirW.subVectors(_vMcReachWd, _vMcReachS);
          _vDirW.y = 0;
          if (_vDirW.dot(_vMcFwdTmp) > 0.02 && _vDirW.lengthSq() > 1e-6) {
            _vDirW.normalize();
            _mcHips.getWorldPosition(_vTmp1);
            _vTmp1.addScaledVector(_vDirW, pushM);
            _vTmp1.y -= pushM * 0.22;
            _mcHips.parent.worldToLocal(_vTmp1);
            _mcHips.position.copy(_vTmp1);
            updateBoneChain(_chainTorsoToArms);
            updateBoneChain(_chainLegs);
            dom.arm.getWorldPosition(_vMcReachS);
            dom.hand.getWorldPosition(_vMcReachW);
            _vMcClipBladeW.set(bOffX, bOffY, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);
            _vMcReachDelta.subVectors(_vMcSpineTmp, _vMcClipBladeW);
            _vMcReachWd.copy(_vMcReachW).add(_vMcReachDelta);
            shToWd = _vMcReachWd.distanceTo(_vMcReachS);
          }
        }
      }
      if (shToWd > 0.88 * maxArmLen && (mcSpine0 || mcSpine1 || mcSpine2)) {
        const maxLean = 0.32 + 0.46 * _mcLungeReachSm;
        const angLean = THREE.MathUtils.clamp(
          (shToWd - 0.88 * maxArmLen) * (1.25 + 0.35 * _mcLungeReachSm),
          0, maxLean) * _mcIkWSm;
        _vDirW.set(_vMcReachWd.x - _vMcReachS.x, 0, _vMcReachWd.z - _vMcReachS.z);
        _vMcFwdTmp.set(0, 0, 1).applyQuaternion(_qRootW);
        const dotFwd = _vDirW.dot(_vMcFwdTmp);
        if (dotFwd < 0) _vDirW.addScaledVector(_vMcFwdTmp, -dotFwd);
        if (angLean > 1e-4 && _vDirW.lengthSq() > 1e-6) {
          _vDirW.normalize();
          _vMcAxisTmp.set(0, 1, 0);
          _vTmp1.set(0, Math.cos(angLean), 0).addScaledVector(_vDirW, Math.sin(angLean)).normalize();
          _qDeltaW.setFromUnitVectors(_vMcAxisTmp, _vTmp1);
          _mcLeanSpineBone(mcSpine0, 0.25);
          _mcLeanSpineBone(mcSpine1, 0.35);
          _mcLeanSpineBone(mcSpine2, 0.40);
          updateBoneChain(_chainTorsoToArms);
        }
      }

      const wFaceSq = wFace * wFace;
      const isLowCpu = _lowCpuMode || Boolean(ctx && ctx.lowCpu);
      const maxPasses = (wFace > 0.15 || strikeContactFrame || wPhys > 0.25)
        ? (isLowCpu ? 3 : 5)
        : (isLowCpu ? 1 : 2);
      for (let pass = 0; pass < maxPasses; pass++) {
        if (pass > 0) updateBoneChain(_chainDomArm);
        dom.arm.getWorldPosition(_vMcReachS);
        dom.foreArm.getWorldPosition(_vMcReachE);
        dom.hand.getWorldPosition(_vMcReachW);
        _vMcReachB.set(bOffX, bOffY, bOffZ);
        _vMcReachB.applyMatrix4(palaClonVisual.matrixWorld);

        const distSq = _vMcReachDelta.subVectors(_vMcSpineTmp, _vMcReachB).lengthSq();
        if (distSq < 9e-6 && (pass > 1 || wFace <= 0.02)) break;
        const dist = Math.sqrt(distSq);
        if (dist > 0.95) _vMcReachDelta.multiplyScalar(0.95 / dist);

        _vMcReachWd.copy(_vMcReachW).addScaledVector(_vMcReachDelta, 0.62);
        if (Math.abs(_vMcReachWd.x) < halfW + 0.08 && Math.abs(_vMcReachWd.z - cZ) < halfL + 0.06) {
          _vMcReachWd.y = Math.max(_vMcReachWd.y, tTopY + 0.05);
        }

        _vDirW.subVectors(_vMcReachWd, _vMcReachS);
        if (_vDirW.lengthSq() > 1e-6) _vDirW.normalize();
        else _vDirW.set(0, 0, 1);

        if (pass === 0) {
          _vMcPoleAnat.set(domSideX * 0.22, -0.62, -0.75).applyQuaternion(_qRootW).normalize();
          _vMcFwdTmp.subVectors(_vMcReachE, _vMcReachS);
          if (_vMcFwdTmp.lengthSq() > 1e-6) _vMcFwdTmp.normalize();
          else _vMcFwdTmp.copy(_vMcPoleAnat);
          _vTmp1.copy(_vMcFwdTmp).addScaledVector(_vDirW, -_vMcFwdTmp.dot(_vDirW));
          const perpLen = _vTmp1.length();
          if (perpLen > 1e-4) {
            _vTmp1.multiplyScalar(1 / perpLen);
            _vMcFwdTmp.copy(_vTmp1);
            if (perpLen < 0.35) {
              _vMcFwdTmp.lerp(_vMcPoleAnat, 1 - perpLen / 0.35);
              if (_vMcFwdTmp.lengthSq() > 1e-6) _vMcFwdTmp.normalize();
              else _vMcFwdTmp.copy(_vMcPoleAnat);
            }
          } else {
            _vMcFwdTmp.copy(_vMcPoleAnat);
          }
          if (_vMcFwdTmp.dot(_vMcPoleAnat) < -0.15) {
            _vMcFwdTmp.lerp(_vMcPoleAnat, 0.75);
            if (_vMcFwdTmp.lengthSq() > 1e-6) _vMcFwdTmp.normalize();
            else _vMcFwdTmp.copy(_vMcPoleAnat);
          }
          if (_mcPoleIni && _vMcFwdTmp.dot(_vMcPoleSm) < 0.15) {
            _vMcFwdTmp.copy(_vMcPoleSm);
          }
          if (!_mcPoleIni) {
            _vMcPoleSm.copy(_vMcFwdTmp);
            _mcPoleIni = true;
          } else {
            _vMcPoleSm.lerp(_vMcFwdTmp, 1 - Math.exp(-cDt / 0.035));
            if (_vMcPoleSm.lengthSq() > 1e-6) _vMcPoleSm.normalize();
            else _vMcPoleSm.copy(_vMcPoleAnat);
          }
        }

        _vMcFwdTmp.copy(_vMcPoleSm);
        const absPoleDot = Math.abs(_vMcFwdTmp.dot(_vDirW));
        if (absPoleDot > 0.72) {
          const kPoleSafe = THREE.MathUtils.clamp((absPoleDot - 0.72) / 0.22, 0, 1);
          _vMcFwdTmp.lerp(_vMcPoleAnat, kPoleSafe);
          if (_vMcFwdTmp.lengthSq() > 1e-6) _vMcFwdTmp.normalize();
          else _vMcFwdTmp.copy(_vMcPoleAnat);
        }

        solveTwoBoneWorld(
          _vMcReachS, _vMcReachWd, _vMcFwdTmp,
          lensDom.upper, lensDom.fore,
          _vMcReachEik, _vMcReachWik
        );

        _vDirW.subVectors(_vMcReachE, _vMcReachS);
        _vTmp1.subVectors(_vMcReachEik, _vMcReachS);
        if (_vDirW.lengthSq() > 1e-8 && _vTmp1.lengthSq() > 1e-8) {
          _vDirW.normalize();
          _vTmp1.normalize();
          _qDeltaW.setFromUnitVectors(_vDirW, _vTmp1);
          dom.arm.getWorldQuaternion(_qDesiredWorldW);
          _qDesiredWorldW.premultiply(_qDeltaW);
          dom.arm.parent.getWorldQuaternion(_qParentW);
          _qParentInvW.copy(_qParentW).invert();
          dom.arm.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
          updateBoneChain(_chainDomArm);
        }

        dom.foreArm.getWorldPosition(_vMcReachE);
        dom.hand.getWorldPosition(_vMcReachW);
        _vDirW.subVectors(_vMcReachW, _vMcReachE);
        _vTmp1.subVectors(_vMcReachWik, _vMcReachE);
        if (_vDirW.lengthSq() > 1e-8 && _vTmp1.lengthSq() > 1e-8) {
          _vDirW.normalize();
          _vTmp1.normalize();
          _qDeltaW.setFromUnitVectors(_vDirW, _vTmp1);
          dom.foreArm.getWorldQuaternion(_qDesiredWorldW);
          _qDesiredWorldW.premultiply(_qDeltaW);
          dom.foreArm.parent.getWorldQuaternion(_qParentW);
          _qParentInvW.copy(_qParentW).invert();
          dom.foreArm.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
          updateBoneChain(_chainDomArm);
        }

        // Orientación suave continua de la cara de la pala sobre RightHand (jamás toca dedos):
        // 1) Giro (twist) alrededor del eje del mango (+Y local) para eliminar golpeo de canto
        //    sin acortar el alcance hacia delante (bOff está sobre +Y).
        // 2) Ajuste de inclinación (pitch) reforzado sólo cuando hay holgura de brazo (reachSlack),
        //    evitando plegar la pala en bolas extremas al límite del alcance (side_net).
        if (pass === 1 && wFace > 0.02 && ctx.paddleForehandNormalW &&
            ctx.paddleForehandNormalW.lengthSq() > 0.5 && dom.hand.parent) {
          _qMcHandPre.copy(dom.hand.quaternion);
          updateBoneChain(_chainDomHand);
          palaClonVisual.getWorldQuaternion(_qClonW);
          _vDirW.set(0, 0, 1).applyQuaternion(_qClonW).normalize();
          _vMcFwdTmp.set(1, 0, 0).applyQuaternion(_qClonW).normalize();
          _vMcAxisTmp.set(0, 1, 0).applyQuaternion(_qClonW).normalize();
          _vTmp1.copy(ctx.paddleForehandNormalW).normalize();
          const wantFaceSign = (actMetaR && actMetaR.impactFaceSign)
            ? actMetaR.impactFaceSign
            : (_vDirW.dot(_vTmp1) < 0 ? -1 : 1);
          if (wantFaceSign < 0) _vTmp1.negate();
          const cF = _vDirW.dot(_vTmp1);
          const cE = _vMcFwdTmp.dot(_vTmp1);
          const absEdge = Math.abs(cE);
          if (absEdge > 0.12 && wFace > 0.08) {
            const edgeK = THREE.MathUtils.clamp((absEdge - 0.12) / 0.34, 0, 1);
            const rawTwist = Math.atan2(cE, cF);
            const maxTwist = THREE.MathUtils.lerp(0.38, 0.85, edgeK);
            const gainTwist = THREE.MathUtils.lerp(0.45, 0.96, edgeK) * wFaceSq;
            const twistStep = THREE.MathUtils.clamp(rawTwist, -maxTwist, maxTwist) * gainTwist;
            if (Math.abs(twistStep) > 0.015) {
              _qMcIkTmp.setFromAxisAngle(_vMcAxisTmp, twistStep);
              dom.hand.getWorldQuaternion(_qDesiredWorldW);
              _qDesiredWorldW.premultiply(_qMcIkTmp);
              dom.hand.parent.getWorldQuaternion(_qParentW);
              _qParentInvW.copy(_qParentW).invert();
              dom.hand.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
              updateBoneChain(_chainDomHand);
              palaClonVisual.getWorldQuaternion(_qClonW);
              _vDirW.set(0, 0, 1).applyQuaternion(_qClonW).normalize();
              _vTmp1.copy(ctx.paddleForehandNormalW).normalize();
              if (wantFaceSign < 0) _vTmp1.negate();
            }
          }
          const dotAfter = _vDirW.dot(_vTmp1);
          _qDeltaW.setFromUnitVectors(_vDirW, _vTmp1);
          if (_qDeltaW.w < 0) _qDeltaW.set(-_qDeltaW.x, -_qDeltaW.y, -_qDeltaW.z, -_qDeltaW.w);
          const angF = 2 * Math.acos(THREE.MathUtils.clamp(_qDeltaW.w, -1, 1));
          if (angF > 0.02) {
            const shTgtRatio = _vMcReachS.distanceTo(_vMcSpineTmp) / Math.max(0.01, maxArmLen);
            const reachSlack = THREE.MathUtils.clamp((1.22 - shTgtRatio) / 0.14, 0, 1);
            const pitchErr = reachSlack * THREE.MathUtils.clamp((0.95 - dotAfter) / 0.38, 0, 1);
            const maxAngF = THREE.MathUtils.lerp(0.35, 0.72, pitchErr);
            const gainF = THREE.MathUtils.lerp(0.40, 0.96, pitchErr) * wFaceSq;
            const fracF = (angF > maxAngF ? (maxAngF / angF) : 1.0) * gainF;
            _qMcIkTmp.set(0, 0, 0, 1).slerp(_qDeltaW, fracF);
            dom.hand.getWorldQuaternion(_qDesiredWorldW);
            _qDesiredWorldW.premultiply(_qMcIkTmp);
            dom.hand.parent.getWorldQuaternion(_qParentW);
            _qParentInvW.copy(_qParentW).invert();
            dom.hand.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
            updateBoneChain(_chainDomHand);
          }
          // RISA3 · Límite anatómico total de muñeca (<= 0.72 rad) y anti-plegado atrás
          const dotTot = Math.abs(THREE.MathUtils.clamp(dom.hand.quaternion.dot(_qMcHandPre), -1, 1));
          const angTot = 2 * Math.acos(dotTot);
          if (angTot > 0.72 && angTot > 1e-4) {
            _qMcIkTmp.copy(dom.hand.quaternion);
            dom.hand.quaternion.copy(_qMcHandPre).slerp(_qMcIkTmp, 0.72 / angTot).normalize();
            updateBoneChain(_chainDomHand);
          }
          dom.foreArm.getWorldPosition(_vGElbowW);
          dom.hand.getWorldPosition(_vGHandW);
          _vGForeDir.subVectors(_vGHandW, _vGElbowW);
          if (_vGForeDir.lengthSq() > 1e-6) {
            _vGForeDir.normalize();
            for (let fb = 0; fb < 2; fb++) {
              _vMcReachB.set(bOffX, bOffY, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);
              _vGBladeDir.subVectors(_vMcReachB, _vGHandW);
              if (_vGBladeDir.lengthSq() < 1e-6) break;
              _vGBladeDir.normalize();
              if (_vGForeDir.dot(_vGBladeDir) >= 0.30) break;
              _qMcIkTmp.copy(dom.hand.quaternion);
              dom.hand.quaternion.copy(_qMcHandPre).slerp(_qMcIkTmp, fb === 0 ? 0.5 : 0.0).normalize();
              updateBoneChain(_chainDomHand);
            }
          }
        }
      }

      if (hasLiveTarget) {
        updateBoneChain(_chainDomHand);
        _vMcReachB.set(bOffX, bOffY, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);
        _vMcPostOffW.subVectors(_vMcReachB, _vMcClipBladeW);
        _mcPostOffValid = true;
      }
    }

    /* RISA3 · GUARDIA ANTI-INTERPENETRACIÓN PALA↔CUERPO Y PALA↔MESA
     * (cero allocations por frame): corre justo antes de congelar/renderizar
     * para que el aviso de superpoder jamás congele un avatar atravesado. */
    function _guardPalaCuerpoYMesa(ctx) {
      const dom = getArmChain(true);
      if (!dom.arm || !dom.foreArm || !dom.hand || !dom.arm.parent || !dom.foreArm.parent) return;
      const sp0 = bones['mixamorig:Spine'];
      const sp1 = bones['mixamorig:Spine1'];
      const sp2 = bones['mixamorig:Spine2'];
      const head = bones['mixamorig:Head'];
      if (!sp0 && !sp1 && !sp2) return;

      let bOffX = 0, bOffY = 0.1165, bOffZ = 0;
      try {
        const Gc = (typeof window !== 'undefined') ? window.__PP_PADDLE_GEOM : null;
        if (Gc && Gc.calibrated) {
          bOffX = Gc.bladeOffX; bOffY = Gc.bladeOffY; bOffZ = Gc.bladeOffZ;
        }
      } catch (eGc) { /* headless */ }

      const halfW = ctx.tableHalfWidth ?? 0.7625;
      const halfL = ctx.tableHalfLength ?? 1.37;
      const cZ = ctx.tableCenterZ ?? -1.6;
      const tTopY = ctx.tableTopY ?? 0.76;

      if (sp0) sp0.getWorldPosition(_vGSpA);
      else sp1.getWorldPosition(_vGSpA);
      _vGSpA.y -= 0.08;
      if (head) {
        head.getWorldPosition(_vGSpB);
        _vGSpB.y += 0.05;
      } else {
        (sp2 || sp1 || sp0).getWorldPosition(_vGSpB);
        _vGSpB.y += 0.25;
      }
      _vGSeg.subVectors(_vGSpB, _vGSpA);
      const segLenSq = Math.max(1e-6, _vGSeg.lengthSq());

      root.getWorldQuaternion(_qRootW);
      _vGFwdW.set(0, 0, 1).applyQuaternion(_qRootW).normalize();
      _vGLatW.set(domSideX, 0, 0).applyQuaternion(_qRootW).normalize();

      const maxArmR = (lensDom.upper + lensDom.fore) * 0.97;

      for (let pass = 0; pass < 2; pass++) {
        if (pass > 0) updateBoneChain(_chainDomArm);
        dom.arm.getWorldPosition(_vGShW);
        dom.foreArm.getWorldPosition(_vGElbowW);
        dom.hand.getWorldPosition(_vGHandW);

        let pushTableY = 0;
        let maxBodyLenSq = 0;
        _vGPush.set(0, 0, 0);

        // Codo contra la mesa
        if (Math.abs(_vGElbowW.x) < halfW + 0.045 && Math.abs(_vGElbowW.z - cZ) < halfL + 0.045) {
          const eNeed = (tTopY + 0.040) - _vGElbowW.y;
          if (eNeed > pushTableY) pushTableY = eNeed;
        }

        // Codo contra cápsula torso-cabeza
        let elbowInTorso = false;
        {
          let tE = ((_vGElbowW.x - _vGSpA.x) * _vGSeg.x + (_vGElbowW.y - _vGSpA.y) * _vGSeg.y + (_vGElbowW.z - _vGSpA.z) * _vGSeg.z) / segLenSq;
          if (tE < 0) tE = 0; else if (tE > 1) tE = 1;
          _vGClose.copy(_vGSpA).addScaledVector(_vGSeg, tE);
          if (_vGElbowW.distanceTo(_vGClose) < 0.175) elbowInTorso = true;
        }

        // 5 puntos de control: muñeca, centro de goma, punta, borde izq, borde der
        for (let pi = 0; pi < 5; pi++) {
          let rBody, minTC;
          if (pi === 0) {
            _vGPt.copy(_vGHandW);
            rBody = 0.205; minTC = 0.028;
          } else if (pi === 1) {
            _vGPt.set(bOffX, bOffY, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);
            rBody = 0.240; minTC = 0.022;
          } else if (pi === 2) {
            _vGPt.set(bOffX, bOffY + 0.082, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);
            rBody = 0.230; minTC = 0.020;
          } else if (pi === 3) {
            _vGPt.set(bOffX - 0.078, bOffY, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);
            rBody = 0.225; minTC = 0.020;
          } else {
            _vGPt.set(bOffX + 0.078, bOffY, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);
            rBody = 0.225; minTC = 0.020;
          }

          // A) Mesa
          if (Math.abs(_vGPt.x) < halfW + 0.045 && Math.abs(_vGPt.z - cZ) < halfL + 0.045) {
            const needY = (tTopY + minTC) - _vGPt.y;
            if (needY > pushTableY) pushTableY = needY;
          }

          // B) Cápsula torso-cabeza
          let tP = ((_vGPt.x - _vGSpA.x) * _vGSeg.x + (_vGPt.y - _vGSpA.y) * _vGSeg.y + (_vGPt.z - _vGSpA.z) * _vGSeg.z) / segLenSq;
          if (tP < 0) tP = 0; else if (tP > 1) tP = 1;
          _vGClose.copy(_vGSpA).addScaledVector(_vGSeg, tP);
          _vGPushTmp.subVectors(_vGPt, _vGClose);
          const dP = _vGPushTmp.length();
          if (dP < rBody) {
            if (dP > 0.02) {
              _vGPushTmp.multiplyScalar(1 / dP);
            } else {
              _vGPushTmp.copy(_vGFwdW).multiplyScalar(0.78).addScaledVector(_vGLatW, 0.62).normalize();
            }
            if (_vGPushTmp.dot(_vGFwdW) < 0.35) {
              _vGPushTmp.lerp(_vGFwdW, 0.65).addScaledVector(_vGLatW, 0.38);
              if (_vGPushTmp.lengthSq() > 1e-6) _vGPushTmp.normalize();
              else _vGPushTmp.copy(_vGFwdW);
            }
            const mag = (rBody - dP) + 0.012;
            _vGPushTmp.multiplyScalar(mag);
            const lSq = _vGPushTmp.lengthSq();
            if (lSq > maxBodyLenSq) {
              maxBodyLenSq = lSq;
              _vGPush.copy(_vGPushTmp);
            }
          }
        }

        if (pushTableY <= 0.002 && maxBodyLenSq <= 4e-6 && !elbowInTorso) break;

        _vGHandW.add(_vGPush);
        _vGHandW.y += pushTableY;
        if (Math.abs(_vGHandW.x) < halfW + 0.045 && Math.abs(_vGHandW.z - cZ) < halfL + 0.045) {
          _vGHandW.y = Math.max(_vGHandW.y, tTopY + 0.045);
        }

        // Nunca detrás del torso en local de root
        _vLocalTmp.copy(_vGHandW);
        root.worldToLocal(_vLocalTmp);
        if (_vLocalTmp.z < 0.06) {
          _vLocalTmp.z = 0.06;
          _vGHandW.copy(_vLocalTmp);
          root.localToWorld(_vGHandW);
        }

        // Respetar alcance máximo del brazo
        _vGPushTmp.subVectors(_vGHandW, _vGShW);
        const dSh = _vGPushTmp.length();
        if (dSh > maxArmR && dSh > 1e-5) {
          _vGHandW.copy(_vGShW).addScaledVector(_vGPushTmp, maxArmR / dSh);
        }

        // Polo seguro del codo (afuera y abajo)
        _vGPole.set(domSideX * 0.68, -0.62, -0.20).applyQuaternion(_qRootW).normalize();
        if (!elbowInTorso) {
          _vGForeDir.subVectors(_vGElbowW, _vGShW);
          if (_vGForeDir.lengthSq() > 1e-6) {
            _vGForeDir.normalize();
            _vGPole.lerp(_vGForeDir, 0.45);
            if (_vGPole.lengthSq() > 1e-6) _vGPole.normalize();
          }
        }

        solveTwoBoneWorld(_vGShW, _vGHandW, _vGPole, lensDom.upper, lensDom.fore, _vGEik, _vGWik);

        _vDirW.subVectors(_vGElbowW, _vGShW);
        _vTmp1.subVectors(_vGEik, _vGShW);
        if (_vDirW.lengthSq() > 1e-8 && _vTmp1.lengthSq() > 1e-8) {
          _vDirW.normalize();
          _vTmp1.normalize();
          _qDeltaW.setFromUnitVectors(_vDirW, _vTmp1);
          dom.arm.getWorldQuaternion(_qDesiredWorldW);
          _qDesiredWorldW.premultiply(_qDeltaW);
          dom.arm.parent.getWorldQuaternion(_qParentW);
          _qParentInvW.copy(_qParentW).invert();
          dom.arm.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
          updateBoneChain(_chainDomArm);
        }

        dom.foreArm.getWorldPosition(_vGElbowW);
        dom.hand.getWorldPosition(_vGHandW);
        _vDirW.subVectors(_vGHandW, _vGElbowW);
        _vTmp1.subVectors(_vGWik, _vGElbowW);
        if (_vDirW.lengthSq() > 1e-8 && _vTmp1.lengthSq() > 1e-8) {
          _vDirW.normalize();
          _vTmp1.normalize();
          _qDeltaW.setFromUnitVectors(_vDirW, _vTmp1);
          dom.foreArm.getWorldQuaternion(_qDesiredWorldW);
          _qDesiredWorldW.premultiply(_qDeltaW);
          dom.foreArm.parent.getWorldQuaternion(_qParentW);
          _qParentInvW.copy(_qParentW).invert();
          dom.foreArm.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
          updateBoneChain(_chainDomArm);
        }
      }

      // D) Si la punta de la hoja sigue bajo la mesa, elevar muñeca ligeramente (<= 0.45 rad)
      updateBoneChain(_chainDomHand);
      _vGPt.set(bOffX, bOffY + 0.082, bOffZ).applyMatrix4(palaClonVisual.matrixWorld);
      if (Math.abs(_vGPt.x) < halfW + 0.045 && Math.abs(_vGPt.z - cZ) < halfL + 0.045 &&
          _vGPt.y < tTopY + 0.015 && dom.hand.parent) {
        dom.hand.getWorldPosition(_vGHandW);
        _vGBladeDir.subVectors(_vGPt, _vGHandW);
        const bladeLen = _vGBladeDir.length();
        if (bladeLen > 0.03) {
          _vGBladeDir.multiplyScalar(1 / bladeLen);
          const needSin = THREE.MathUtils.clamp((tTopY + 0.018 - _vGPt.y) / bladeLen, 0, 0.44);
          const angUp = Math.min(0.45, Math.asin(needSin));
          _vGPushTmp.set(_vGBladeDir.z, 0, -_vGBladeDir.x); // cross(bladeDir, (0,1,0))
          if (_vGPushTmp.lengthSq() > 1e-6 && angUp > 0.01) {
            _vGPushTmp.normalize();
            _qGHandUp.setFromAxisAngle(_vGPushTmp, angUp);
            dom.hand.getWorldQuaternion(_qDesiredWorldW);
            _qDesiredWorldW.premultiply(_qGHandUp);
            dom.hand.parent.getWorldQuaternion(_qParentW);
            _qParentInvW.copy(_qParentW).invert();
            dom.hand.quaternion.copy(_qParentInvW).multiply(_qDesiredWorldW).normalize();
            updateBoneChain(_chainDomHand);
          }
        }
      }
    }

    return {
      root,
      bones,
      paddleMount,
      headAccessoryMount,
      leftBallSocket,   // fase 204 · BLOQUE 2.3 · ancla de la bola en la palma izq
      leftPalmMocapSocket,
      // ORDEN 1/2 · el paddleSocket dominante ACTUAL (grupo THREE hijo de
      // la mano dominante) y el montaje del clon visual de la pala
      get paddleSocket() {
        return socketDomActual ? socketDomActual.grupo : null;
      },
      get socketNativo() {
        return Boolean(modoNativo && socketDomActual && socketDomActual.nativo);
      },
      montarPalaVisual,
      montarPalaNativa,   // fase 202 · montaje nativo en el PaddleSocket del GLB
      update,
      setSubjectHeightMeters,
      setHandedness,
      setJerseyTint,
      setVisible,
      getChains,
      getDebugState,
      getUltimaPose,
      // FASE 205 · clips mocap del dueño (BLOQUE 1/2 + APIs escalables)
      mocapAdjuntar,
      mocapGolpear,
      mocapSincronizar,
      mocapImpactoYa,
      mocapSaque,
      mocapRetargetVuelo,
      mocapAIdle,
      mocapEstado,
      mocapMeta,
      mocapLista,
      mocapElegirGolpe,
      mocapElegirSaque,
      mocapPuntoImpactoSaque,
      mocapConfigurarReglas,
      mocapReglas,
      mocapReproducirEvento,
      mocapConfigurarOrganico,
      mocapOrganico,
      ajustaFadeMundial,   // F333 · calibración del fundido inferior mundial
      setLowCpu: (on) => { _lowCpuMode = Boolean(on); },
    };
  }

  return {
    bindGlbAvatar,
    solveTwoBoneWorld,
    applyWorldDeltaFromRest,
    ajustaFadeMundial,     // F333 · calibración del fundido inferior mundial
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

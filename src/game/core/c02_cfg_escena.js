export const DIMS = {
  tableTopY: 0.76,
  tableHalfLength: 1.37,
  tableHalfWidth: 0.7625,
  tableThickness: 0.05,
  netTopY: 0.9125,
  netHalfWidth: 0.915,
  ballRadius: 0.02,
  tableCenterZ: -1.6,
  gravity: -9.81,
  // AERODINÁMICA REAL (bola reglamentaria de 40 mm y 2,7 g):
  // arrastre cuadrático a = k·|v|·v  con k = ½·ρ·Cd·A/m (ρ=1.225, Cd=0.445)
  // r90 · §12.1 del estudio: velocidad terminal 8,8 m/s ⇒ región de crisis
  // de arrastre (Cd≈0,445): k = g/v_t² = 9,81/8,80² = 0,1267 (antes Cd 0.5
  // ⇒ v_t 8,31). Verificado por el arnés ITTF (test_fisica_ittf.mjs).
  airDragK: 0.1267,
  // r90 · §12.1 del estudio: la ITTF mide el rebote EN AIRE — caída de
  // 300 mm con arrastre real ⇒ e_efectiva ≈ 0,935 para apex ~245 mm
  // (banda [230, 260] mm). Con 0,88 el apex caía a ~214 mm (arnés ITTF
  // test_fisica_ittf.mjs T1 lo calibra con la física real del motor).
  tableRestitution: 0.935,
  tableFriction: 0.94,
  paddleRestitution: 0.85,  // goma viva: los golpes salen con cuerpo
  bladeRadius: 0.0795,      // radio de la hoja (16 cm de diámetro)
  bladeCenterUp: 0.14,      // centro de la hoja sobre el punto de agarre
  hitAssistRadius: 0.05,    // CANTO1 · BASE normativa del margen: el jugador CALIBRADO en rally SIN poderes no lo usa (canto 1:1 con el perímetro visual, c05); un poder activo (Súper Pala/GIGANTE ×1,38 en caliente desde c12) re-enciende el halo legado completo; IA/legado: × assistK como siempre
  serveExtraReach: 0.09,    // margen EXTRA solo durante el saque (bola lanzada) — v2.18 más fácil
  minExitSpeed: 2.3,        // velocidad mínima de salida tras golpear (solidez)
  // v2.29: 0,08 s permitía el DOBLE GOLPE fantasma en golpeos rápidos: la
  // pala alcanzaba a la bola, la sobrepasaba y al frenar el brazo ésta
  // recruzaba el plano por DETRÁS cuando el cooldown ya había caducado ->
  // segundo "tok" y bola disparada hacia atrás. 0,24 s lo elimina (la
  // re-ida legítima de tu propio golpeo nunca baja de ~0,5 s).
  paddleHitCooldown: 0.24,
  // r113 · FÍSICA DEL GOLPE FUERTE (petición del dueño: «la velocidad de
  // los golpes fuertes no es real, tiene que dar velocidad real según la
  // fuerza»): el techo 12 recortaba los swings ENÉRGICOS de verdad (un
  // smash de brazo supera 12 m/s con facilidad) y la bola salía débil.
  // 16 mantiene la guarda anti-picos de tracking (picos de 30+ m/s de un
  // frame siguen recortándose) pero deja pasar el swing real.
  paddleVelClamp: 16,       // r113: antes 12 — el smash real ya no se recorta
  // --- r87 · §7.5-LITE · CUARENTENA POR GLITCH DE TRACKING (estudio técnico
  // §7.5: «salto de posición entre muestras = glitch → reiniciar el filtro y
  // desactivar los contactos ~100 ms, sin impulsos por teletransporte») —
  // el informe del dueño: «en algunos golpes puntuales la pelota adquiere
  // una fuerza anormal, con un pequeño gesto sale disparada». La causa era
  // un re-centrado/hitch del casco convertido en velocidad por diferencias
  // finitas y multiplicado por el modelo impulsivo. El techo 16 (r113) ya
  // acota la muestra; aquí se mata el BLOQUE entero (ventana + lerp).
  // Umbral por VELOCIDAD IMPLÍCITA (salto/dt), no distancia fija: con
  // dtFis hasta 1/12 s un smash REAL de 16 m/s cubre 1,33 m en un frame —
  // un umbral de metros lo cuarentenaría. 30 m/s = 2× el techo del swing
  // real: un gesto humano jamás lo alcanza; un re-centrado sí.
  paddleGlitchSpeed: 30,    // m/s implícitos que delatan un salto de tracking
  paddleGlitchT: 0.10,      // s de contactos en cuarentena tras el glitch
  // --- r100/r101 · CONTACTO DE REPOSO pala-bola (el estándar Eleven) ---
  // Petición del dueño: «si paramos la bola sobre la pala va a trompicones…
  // y si levanto la pala la bola la atraviesa». r100 lo implementó con
  // umbral dual 0,95/0,65 y el dueño lo devolvió: con 0,95 la pala
  // SECUESTRABA los botes legítimos (botar la bola sobre la pala moría
  // al tercer toque y las llegadas suaves quedaban pegadas). r101:
  // umbral ÚNICO 0,25 m/s — sólo se posa una bola REALMENTE quieta (el
  // redil de gravedad por frame a 72 Hz es ~0,14 m/s: la bola apoyada
  // re-captura en silencio cada frame, sin trompicones) y CUALQUIER
  // bote con vida (>0,25) BOTA con la física de golpe de siempre.
  paddleRestSpeed: 0.25,    // vRelN <= esto al llegar = APOYO (no golpe, sin rebote)
  paddleRestFric: 0.38,     // fricción tangencial por re-contacto (deslizar/rodar)
  paddleRestMuS: 0.18,      // r86 P0-4: baja de 0,35 → la bola rueda desde ~10° (antes 19°)
  paddleRestFricK: 0.12,    // r103 · §6 REAL: fricción CINÉTICA del apoyo en el mundo
                            // (Coulomb del deslizamiento continuo) — MENOR que la
                            // estática (0,18): una vez que resbala, resbala fácil
                            // (antes 0,38 de cap frenaba el slide por debajo de 21°)
  paddleRestDrop: 0.09,     // s de edad del apoyo sin re-confirmar antes de soltar
  paddleRestCarry: 0.30,    // r86 P0-4: baja de 0,5 → el swing suave ya arrastra y suelta
  // r86 · P0-4 · DESPEGUE ANALÓGICO por EMPUJE SOSTENIDO: con la bola apoyada,
  // avanzar la pala hacia ella acumula compresión (avance normal filtrado con
  // fuga exponencial); al superar paddleRestPushGap el apoyo se suelta con un
  // golpe SUAVE proporcional (paddleRestPushOut × la velocidad de empuje,
  // suelo paddleRestPushMin) — empujar desde parada lanza la bola en continuo,
  // sin necesidad del swing del carry (la queja del dueño: «no se puede
  // recuperar desde parada para empujarla y comenzar a botarla»).
  paddleRestPushGap: 0.010, // compresión acumulada (m) que dispara el despegue
  paddleRestPushOut: 0.6,   // fracción de la velocidad de empuje que sale como golpe
  paddleRestPushMin: 0.35,  // suelo de salida del despegue por empuje (m/s)
  // r113 · techo de bola sube con el techo de pala: un golpe fuerte AHORA
  // se siente fuerte (hasta 18 m/s ≈ 65 km/h, rango de un smash amateur
  // real). El validador del duelo online (c09b) no impone techo de
  // velocidad (sólo de giro MAX_SPIN) — cambio seguro para online.
  maxBallSpeed: 18,
  // --- efecto (spin) ---
  magnus: 0.0035,           // a = Cm·(ω × v)
  bounceSpinKick: 0.012,
  spinImpulse: 10,
  spinMax: 110,             // ≈ 1.050 rpm
  spinDecayAir: 0.3,
  paddleWristSpin: 0.16,    // contribución de la rotación de la muñeca
  // --- v3.0.5-FIS1 · FÍSICA VIVA ---------------------------------------
  // Interruptores maestros: 0 = comportamiento EXACTO de v2.x (legacy),
  // 1 = modelos de contacto reales (por defecto). Rollback instantáneo.
  physicsRealism: 1,        // P1 golpe vivo + P2 bote físico slip-coupled
  aimAssist: 0.12,          // FIS2 · asistencia direccional hacia el swing
                            // (0 = puro Eleven, 0.12 = sutil)
  paddlePerks: 1,           // PALAS CON CARÁCTER: las skins del entrenamiento
                            // modulan la goma del jugador (0 = todas neutras)
  // --- v3.0.7-PLAY1 · PRO CIRCUITO -------------------------------------
  // Gamificación del PRO TRAINING como CAPA de lectura (combos, estrellas,
  // precisión, logros, celebración): NUNCA toca juez, física ni feeds.
  // 0 = modo puro profesional (solo puntos y récords, como siempre).
  trainGamify: 1,
  // P1 · goma (contacto pala-bola) — impulso tangencial con I de cascarón:
  rubberGrip: 0.45,         // agarre de la goma (1 = frenaría el deslizamiento entero)
  // v3.6.36 · SÚPER EFECTO (poder de pala): amplificación del Magnus en
  // vuelo, del acople giro-mesa al botar y del tope de rotación — SOLO
  // para la bola MARCADA (ball.ppEfecto: sale del golpe del jugador con
  // el poder activo). Sin marca, multiplicador 1: física idéntica.
  // v3.6.43 (ronda 51 · el dueño: «no noto los efectos… es preciso
  // exagerarlo para que visualmente veamos el resultado»): TODO el bloque
  // del Súper Efecto sube un escalón — brush ×3 y curva ×2,2 en vuelo
  // (SIEMPRE solo en la bola marcada; sin poder: física igual).
  // v3.6.49 (ronda 57): efectoBoteMul (acople del bote ×2,4) RETIRADO —
  // el dueño: «la ventaja del efecto en los botes sólo es para el jugador,
  // el perjudicado siempre es el rival»: un bote amplificado dependía del
  // giro real y podía salir amable y favorecer AL RIVAL. La ventaja en
  // los botes es hoy SÓLO la firma tipificada (abajo), que siempre castiga.
  efectoSpinTope: 3,        // tope de rotación = 3 × spinMax (antes ×2)
  efectoMagnusMul: 2.2,     // Magnus ×2,2 en vuelo (antes ×1,5: curva VISIBLE)
  // r57 · AUDITORÍA R3: el ×2,2 sólo vuela en la bola MARCADA (ball.ppEfecto,
  // c05 stepPhysics). Los simuladores (IA predictStrike, solver de saque
  // simulateServePath/simulateBounceUntilTable) predicen SIEMPRE con Magnus
  // ×1 — a propósito: el rival no puede pre-leer la curva del Súper Efecto
  // (la sorpresa ES el poder). Ver docs/SUPERPODER-DE-PALA.md §6.
  // v3.6.46 (ronda 54 · el dueño redefine el SÚPER EFECTO: la estela se
  // retira y el efecto pasa a ser REAL según el movimiento de la pala al
  // golpear): el brush se CLASIFICA en tres spins y el BOTE traduce cada
  // uno con su firma exacta — topspin sale muy acelerado hacia delante y
  // bajo, backspin casi se PARA, sidespin exagera el desvío hacia el lado
  // del barrido. Constantes calibrables (una fuente de verdad por regla).
  efectoTipoUmbral: 0.55,    // barrido mínimo (m/s) para clasificar el tipo
  efectoBoteTopAvance: 1.55, // TOPSPIN: horizontal tras el bote ×1,55 (+0,4 m/s de piso)
  efectoBoteTopVy: 0.62,     // TOPSPIN: bote BAJO (vy tras el bote ×0,62)
  efectoBoteBackH: 0.16,     // BACKSPIN: horizontal ×0,16 (prácticamente se para)
  efectoBoteBackVy: 0.32,    // BACKSPIN: vy ×0,32 (saltito mínimo)
  efectoBoteBackFx: 0.35,    // BACKSPIN: también frena el componente lateral (x ×0,35)
  efectoBoteSideKick: 0.42,  // SIDESPIN: patada lateral = 0,42 × |vz| (piso 0,45 m/s)
  efectoBoteSideMax: 1.5,    // SIDESPIN: tope de la patada lateral (m/s)
  // v3.6.37 · SÚPER EFECTO NOTORIO (petición del dueño): el rival SUFRE la
  // bola marcada — «dificultar en un %» su éxito de impacto. Dos palancas
  // (solo con la bola marcada viniendo; sin poder: 1 = IA idéntica):
  efectoRivalErrMul: 2.0,   // error de puntería de la IA ×2 al sortear la bola
  efectoRivalVel: 0.85,     // piernas de la IA ×0,85 (−15 % de velocidad)
  // v3.6.41 · SÚPER PORTAL (4.º poder; penalización honesta al rival IA,
  // petición del dueño: «deberá penalizarlo para que le resulte más
  // complicado acertar el golpe»). Solo con la bola marcada viniendo
  // (ball.ppPortal, el portal del jugador); sin poder: IA idéntica.
  portalRivalErrMul: 1.6,   // error de puntería de la IA ×1,6 tras el portal
  portalRivalVel: 0.75,     // piernas de la IA ×0,75 mientras sufre el portal
  portalMissExtra: 0.10,    // +10 % de fallo decidido (golpe torpe extra)
  // v3.6.37 · SÚPER IMÁN (3.er poder; parámetros PROTOTIPO del dueño, a
  // calibrar con las velocidades reales — NO son física de imán real):
  // campo que atrae SUAVE la bola al punto dulce de la pala del jugador.
  // v3.6.43 (ronda 51 · el dueño: «ampliar un poco el radio de influencia…
  // si la bola entra dentro del mismo… indicando que está siendo atraída…
  // permite que una bola que se nos escapa la atraigamos hacia la pala»):
  // el campo crece (radio 0,45→0,75 m, plena 0,12→0,20), empuja MÁS fuerte
  // y gana el RESCATE (imanRescate*): bolas que NO se acercan a la pala
  // (se van largas/cruzadas) son atraídas de verdad hacia el punto dulce.
  // v3.6.44 (ronda 52 · el dueño: «el Super iman no hace nada, no se ve
  // efecto ni se nota nada sobre la pala»): el campo CRECE otra vez y empuja
  // MÁS FUERTE — radio 0,75→0,95 m (la bola entra en el campo mucho antes),
  // plena 0,26, acel 6,5 m/s² y Δv 0,80; el RESCATE de bolas escapadas sube
  // a 7,5 m/s² / 1,05 m/s (la bola cruzada CURVA hacia la pala a la vista).
  imanRadio: 0.95,          // radio de influencia del campo (m; antes 0,75)
  imanPlena: 0.26,          // distancia de máxima asistencia (plena dentro)
  imanAcelMax: 6.5,         // aceleración lateral máxima (m/s²; antes 5)
  imanDvMax: 0.80,          // incremento lateral máximo POR APROXIMACIÓN (m/s)
  imanTPred: 0.15,          // horizonte máximo de predicción del impacto (s)
  imanRescateAcel: 7.5,     // (heredado r52 — applyIman ya no lo usa; se
  imanRescateDv: 1.05,      //  conserva para rollback instantáneo)
  // v3.6.49 (ronda 57 · el dueño redefine OTRA VEZ el SÚPER IMÁN: «olvide-
  // mos el efecto anterior de atracción y ralentización»): GUÍA DE TIRO —
  // cada golpe del jugador con la ventana viva y dirección hacia la mitad
  // rival se CORRIGE para botar SIEMPRE en la mesa del rival (solver de
  // la casa, despeje de red garantizado) y sale reforzado: golpes muy
  // fuertes y a gran velocidad. El gancho/freno de r54-r56 (imanGancho*,
  // imanFreno*) queda RETIRADO — sin campo por subpaso.
  imanAimVzMin: -0.4,       // sólo tiros que YA van hacia la mitad rival (m/s)
  imanAimProfundidad: 0.62, // objetivo: 62 % de la media mesa rival (bote seguro)
  imanAimPisoVel: 9.5,      // piso de potencia del golpe guiado (m/s) — «muy fuertes»
  imanAimEmpuje: 1.2,       // empuje sobre la velocidad real del golpe (×)
  imanAimTopeFrac: 0.8,     // tope honesto: 0,8 × maxBallSpeed (m/s)
  rubberMu: 0.55,           // tope de Coulomb: |Δv tangencial| ≤ mu·(1+e)·|vRelN|
  edgeRestLoss: 0.35,       // PUNTO DULCE: el canto pega sordo, rest × (1 − loss·offC²)
  edgeSpinLoss: 0.45,       // el canto imprime menos efecto
  edgeJitter: 0.4,          // bamboleo disperso cerca del canto (m/s)
  // P2 · bote (contacto mesa-bola, compartido por física/IA/solver de saque):
  bounceGripMin: 0.22,      // agarre de la mesa con impacto suave
  bounceGripMax: 0.60,      // agarre con impacto fuerte (~4,5 m/s): patea más
  // --- saque (regla ITTF relajada v2.18: varios usuarios lo encuentran duro) ---
  // v2.44: lanzamiento libre aún más generoso (casi cualquier toss vale)
  tossMinRise: 0.035,       // lanzamiento mínimo ~3,5 cm
  serveEndLineTol: 0.45,    // margen tras la línea de fondo (muy indulgente)
  serveAssistVy: 3.1,       // vy mínimo del saque asistido (toss más alto = más tiempo para golpear)
  // --- SAQUE NATURAL r251 (3.º modo, petición del dueño: «la bola se deja
  // sobre la palma y no se suele agarrar… el movimiento natural del saque
  // es con el simple gesto de lanzar la bola hacia el aire con el impulso…
  // soltando la bola justo cuando detenemos el movimiento ascendente… en
  // el punto más alto la bola sigue su trayectoria de forma realista») ---
  // La bola sale con la velocidad del PICO del impulso (no la instantánea
  // del frenado, que es ~0): gesto lento y suave → sube poco; gesto largo
  // y amplio → sube más. Coexiste con gatillo (asistido) y grip+soltar:
  // el GRIP es el árbitro — agarrado = modo agarre, sin agarrar = natural.
  srvNatArranque: 0.9,      // vy (m/s) que ARRANCA el gesto ascendente (colocar/pasear la mano no llega)
  srvNatPicoMin: 1.35,      // impulso mínimo del pico para que el desprendimiento sea SAQUE (anti-accidente)
  srvNatDyMin: 0.12,        // ascenso neto mínimo del gesto (m) — un empuje real sube más de 12 cm
  srvNatFrenado: 0.45,      // vy < pico·0,45 ⇒ la mano frena el ascenso → SOLTAR (el punto más alto del empuje)
  srvNatVentPico: 150,      // ms desde el último pico sin frenado claro: soltar igual (empuje continuo)
  srvNatGracia: 600,        // ms de gracia tras la bola volver a la mano (nuevo punto/retry) sin rastrear
  // --- sala ---
  roomHalfX: 3.05,
  roomBackZ: 2.35,
  roomFrontZ: -5.55,
  roomHeight: 2.85,
};
/* DEPS-FASE2-INICIO (generado por scripts/mod_fase2_generar.mjs — no editar a mano) */
import * as THREE from 'three';
/* DEPS-FASE2-FIN */

/* =====================================================================
 *  MOD90 (v3.8.0) · XR_HZ — TASA XR 72/90/120 EN META QUEST 3
 *  =====================================================================
 *  Negociación NATIVA de frecuencia de refresco en la sesión WebXR y
 *  GOBERNADOR ADAPTATIVO anti-tirones (espec del dueño). DATO, sin magia:
 *  la preferencia del jugador vive en localStorage 'pp_xrhz'
 *  ('auto' | '120' | '72') y el selector en AJUSTES › RENDIMIENTO.
 *
 *  · preferred 90: objetivo por defecto en Quest 3 ('auto' respeta además
 *    el techo del perfil del casco del PerfManager — Quest 2 se queda en 72).
 *  · allow120: la opción '120' del selector (el jugador la elige; el
 *    gobernador térmico puede degradarla si el presupuesto no aguanta).
 *  · budget120Ms / budget90Ms: umbrales de frame (EMA, ms) que disparan el
 *    escalón de degradación 120→90 y 90→72 (7,7 ms ≈ 130 fps de cola; 10,4
 *    ms ≈ 96 fps de cola — por debajo de la tasa hay judder).
 *  · sampleWindow: frames consecutivos fuera de presupuesto antes de
 *    bajar (evita oscilar con un pico suelto).
 *  · cooldownMs: mínimo entre cambios de tasa XR (8 s — el runtime del
 *    casco tarda en estabilizar tras un cambio).
 *  La física queda DESACOPLADA por construcción: stepPhysics integra en
 *  tiempo real con subpasos de 1/480 s (PASO_TUNE.fisMax en c12 cap el dt
 *  del frame) — cambiar entre 72/90/120 no altera ni una décima la
 *  trayectoria (arnés test_mod90_bloque_b.mjs · invarianza multi-Hz).  */
export const XR_HZ = {
  preferred: 90,        // objetivo por defecto en Quest 3 (90 Hz)
  allow120: true,       // permite 120 Hz si el usuario lo elige en Ajustes
  budget90Ms: 10.4,     // umbral de degradación 90 → 72 Hz
  budget120Ms: 7.7,     // umbral de degradación 120 → 90 Hz
  sampleWindow: 90,     // frames de ventana móvil para evitar oscilar
  cooldownMs: 8000,     // mínimo 8 s entre cambios de tasa XR
  prefLS: 'pp_xrhz',    // clave localStorage de la preferencia del jugador
};

/* =====================================================================
 *  r60 · FASE 154 · CONFIG_DIFICULTAD — ÚNICA FUENTE DE VERDAD DE LA
 *  DIFICULTAD (directiva del dueño: «seguir extendiendo el patrón
 *  data-driven a otro subsistemas» — quinta parada tras ARCANO_CFG,
 *  física/bola, menú y audio).
 *  ---------------------------------------------------------------------
 *  · presets: las TRES CURVAS de la CPU (IA del rival): piernas
 *    (maxSpeed/accel), puntería (errStd), fallo decidido (missBase),
 *    reacción (predictInterval), tiempos de golpe (minT/maxT), potencia
 *    (maxShotSpeed) y selección (smash/short). ALIAS AI_PRESETS.
 *  · saque: asistencia del saque por dificultad (reach/vy/angleMul/
 *    assistMul — v3.0.9-HALL1/v3.1.0-SRV2). ALIAS SERVE_ASSIST_TIERS.
 *  · escala: los TOPE y EXPONENTES de scalePreset — el factor k con que
 *    adaptativo, supervivencia, escalera y matchmaking deforman un preset.
 *  · elo: anclas de la CPU (ALIAS ELO_CPU), factor K por modo, paso/piso/
 *    inicial del número, bandas del matchmaking y su jitter.
 *  · adaptativo: paso por punto de ventaja/desventaja y tope (c12).
 *  · supervivencia: aceleración por rallye completado y techo (c12).
 *  · esfuerzo: la fórmula r113 del fallo de la CPU INTELIGENTE (c06) —
 *    base tibia, penalidad por velocidad y por desplazamiento, tope y
 *    cadencia de golpeo. Cambiar la dificultad = editar esta tabla.
 *  ===================================================================== */
export const CONFIG_DIFICULTAD = {
  version: 1,
  presets: {
    easy:   { maxSpeed: 2.0, accel: 6,  errStd: 0.09,  missBase: 0.15, minT: 0.62, maxT: 0.88, maxShotSpeed: 4.8, predictInterval: 0.16, smash: 0.04, short: 0.03 },
    medium: { maxSpeed: 2.7, accel: 9,  errStd: 0.05,  missBase: 0.08, minT: 0.52, maxT: 0.78, maxShotSpeed: 6.2, predictInterval: 0.10, smash: 0.15, short: 0.05 },
    hard:   { maxSpeed: 3.8, accel: 14, errStd: 0.024, missBase: 0.03, minT: 0.42, maxT: 0.62, maxShotSpeed: 10,  predictInterval: 0.06, smash: 0.30, short: 0.06 },
  },
  saque: {
    easy:   { reach: 0.060, vy: 3.5,  angleMul: 1.4,  assistMul: 1.35 },
    medium: { reach: 0.045, vy: 3.10, angleMul: 1.0,  assistMul: 1.0  },
    hard:   { reach: 0.028, vy: 2.70, angleMul: 0.7,  assistMul: 0.6  },
  },
  escala: {
    kMin: 0.7, kMax: 2.2,        // rango legal del factor k (invariante del arnés)
    speedMin: 0.55, speedMax: 1.9,
    accelTope: 30, accelExp: 1.4,
    errPiso: 0.6, errExp: 0.8,
    predPiso: 0.6, predExp: 0.8,
    missInverso: 2, missPiso: 0.25, missMin: 0.005, missMax: 0.45,
    tPiso: 0.6, tExp: 0.5, minTMin: 0.24, minTMax: 1.0, maxTMin: 0.4, maxTMax: 1.3,
    shotMin: 0.5, shotMax: 1.8,
    smashPiso: 0.5, smashMin: 0.01, smashMax: 0.75,
  },
  elo: {
    cpu: { easy: 900, medium: 1050, hard: 1200 },
    kModo: { ia: 24, carrera: 20, p2p: 32 },   // los duelos humanos valen más
    paso: 400, piso: 100, inicial: 1000, historialMax: 40,
    rivalPorDefecto: 1000,
    objetivoMin: 400, objetivoMax: 2000, jitterMax: 120,
    bandaEasyHasta: 975, bandaMediumHasta: 1125,
    kMin: 0.7, kMax: 1.6,   // el matchmaking nunca propone un muro
  },
  adaptativo: { pasoSube: 0.055, pasoBaja: 0.05, topeDif: 6 },
  // r181 · la rampa ya NO cuenta RALLYES completados sino GOLPES DEL
  // INTERCAMBIO EN CURSO (dueño: «a medida que incrementamos el número
  // de golpes el rival juega un poco más duro»): +2 % por golpeo, techo
  // 2,1 (a los 55 golpeos deja de crecer) — progresivo y equilibrado.
  // El bloque esfuerzo es la variante MAESTRO del fallo (solo
  // Supervivencia, la lee c06): base casi nula y umbrales más exigentes
  // — el rival no falla salvo golpes realmente duros (velocidad) o
  // buenos (esquinados que obligan a desplazarse).
  supervivencia: { porGolpe: 0.02, techo: 2.1,
    esfuerzo: { baseFrac: 0.10, velUmbral: 8.5, velPaso: 0.05,
      viajeUmbral: 1.0, viajePaso: 0.50, tope: 0.85, cooldownS: 0.5 } },
  esfuerzo: {                  // r113 · CPU INTELIGENTE (c06 lee la tabla)
    baseFrac: 0.25,            // base tibia: la torpeza del nivel, suavizada
    velUmbral: 7, velPaso: 0.06,          // +0,06 por m/s por encima de 7
    viajeUmbral: 0.85, viajePaso: 0.60,   // +0,60 por m de desplazamiento extra
    tope: 0.85,                // techo honesto del fallo decidido
    cooldownS: 0.55,           // cadencia mínima entre golpes IA
  },
};

// r60 · ALIAS del contrato (patrón FASE 149): los lectores de siempre
// (c12/c13/tests/__PP_ELO) importan el nombre histórico — el DATO vive
// en la tabla de arriba.
export const AI_PRESETS = CONFIG_DIFICULTAD.presets;

/* v3.0.9-HALL1 · ASISTENCIA DEL SAQUE POR DIFICULTAD — el pilar «sentirse
 * dueño del juego» escala con la CPU elegida: en FÁCIL el saque perdona
 * (más ayuda), en DIFÍCIL casi no endereza (el saque es TUYO). Palancas
 * (v3.1.0-SRV2): reach = margen extra de contacto mientras la bola del
 * lanzamiento vuela (REBAJADO: la tolerancia no puede crear golpes a
 * distancia — la CCD fina es la que garantiza el contacto real), vy =
 * subida mínima del saque asistido SOLO con el gatillo (soltar el grip es
 * SIEMPRE el gesto real), angleMul/assistMul = margen angular e intensidad
 * de la asistencia progresiva (v3.1.0-SRV2). La legalidad NO cambia:
 * tossMinRise y línea de fondo son reglas, no asistencia. */
export const SERVE_ASSIST_TIERS = CONFIG_DIFICULTAD.saque;   // r60: dato

/* =====================================================================
 *  v3.1.0-SRV2 · SAQUE VR REALISTA CON ASISTENCIA LIMITADA — parámetros
 *  del requisito del dueño (F: todo configurable). Filosofía:
 *    · El IMPULSO sale SIEMPRE del modelo de contacto real (collidePaddle:
 *      orientación real de la cara, velocidad lineal+angular, restitución,
 *      fricción, punto dulce). NUNCA se sustituye por una velocidad ideal.
 *    · La tolerancia de contacto es PEQUEÑA (compensa el tracking, no
 *      inventa golpes a distancia) y la CCD fina (TOI en 2 pasadas con el
 *      plano interpolado) hace que el contacto REAL no se pierda nunca.
 *    · La asistencia es PROGRESIVA y ACOTADA: mezcla hacia una referencia
 *      legal sólo si la salida real queda dentro de un margen angular
 *      pequeño, con peso que decae linealmente hasta 0 en el margen. Un
 *      saque claramente mal orientado NO se convierte en válido jamás.
 *    · La VALIDACIÓN es del árbitro (rules): bote propio → bote rival →
 *      LET/falta con la trayectoria REAL post-impacto.
 *  window.__ppDebug.serveTune expone este objeto VIVO: se puede ajustar
 *  desde la consola sin reconstruir (QA y puesta a punto en casco).
 * ===================================================================== */
export const SERVE_TUNE = {
  // --- B · tolerancias de contacto (CCD bola-pala) ---
  skin: 0.02,             // margen normal del plano de la hoja (antes 0.03 fijo)
  skinServe: 0.022,       // margen normal EXTRA durante el vuelo del saque (antes +0.045)
  assistInPlane: 0.05,    // radio de asistencia en el plano de la hoja (rally, = hitAssistRadius)
  serveFlightAssist: 0.032, // radio en el plano durante el vuelo del saque (antes heredaba 0.05)
  serveMinExit: 0.65,     // suelo de salida tras un roce en saque (m/s); el rally mantiene minExitSpeed
  // --- C/D · asistencia progresiva acotada ---
  assistAngle: 0.30,      // margen angular a plena asistencia en MEDIUM (rad ≈ 17°) × tier.angleMul
  assistMax: 0.35,        // mezcla máxima hacia la referencia legal con error → 0 (medium) × tier.assistMul
  assistMinSpeed: 1.2,    // por debajo de esta salida (m/s) no hay asistencia: un roce es un roce
  // --- A · filtrado de velocidad de la mano (updatePaddleSim) ---
  // r113 · FÍSICA DEL GOLPE FUERTE: ventana y lerp más rápidos — el pico
  // REAL del swing llega al contacto en lugar de promediarse (la ventana
  // 0,045 + lerp 0,85 retrasaban y achataban los golpes fuertes: la bola
  // salía con la velocidad de hace 45 ms, no con la de ahora). El filtro
  // sigue amortiguando el jitter (3 muestras a 72 Hz ≈ 42 ms → 2-3 muestras).
  velWindow: 0.032,       // r113: antes 0,045 — menos lag del filtro
  velLerp: 0.90,          // r113: antes 0,85 — respuesta más ágil
  // --- E · límites post-impacto del saque ---
  serveMaxSpeed: 8.8,     // techo del saque (antes fijo)
  serveMinSpeed: 0,       // suelo del saque: 0 = DESACTIVADO (antes 3.2 forzados: disfrazaba roces)
  // --- v3.1.1-FEEL1 · game-feel (requisito del dueño) ------------------
  // Ajuste 1 · GRACE del saque: un cruce «muy justo» que se va por el borde
  // de la hoja no se pierde — durante unos ms (SOLO en el vuelo del saque)
  // la detección sigue viva por si la hoja, que sigue barriendo, alcanza a
  // la bola. Ventana corta y acotada: no inventa golpes a distancia.
  lateMs: 14,             // ventana de gracia (ms): «unos milisegundos» más de detección
  lateInPlane: 0.02,      // margen extra EN EL PLANO durante la gracia (m)
  lateSkin: 0.012,        // margen normal extra durante la gracia (m)
  // Ajuste 2 · el suelo de salida es de los GOLPES, no del rebote: con la
  // pala quieta NO hay suelo (los botes decaen con su restitución natural
  // hasta pararse); con swing real el suelo pleno de 2,3 m/s sigue íntegro.
  exitFloorFrom: 0.15,    // velocidad de pala donde el suelo empieza a aplicar (m/s)
  exitFloorTo: 1.0,       // velocidad de pala con suelo completo (m/s)
  restPadSpeed: 0.45,     // pala «quieta»: el contacto de reposo ignora el cooldown
  restEventMin: 0.35,     // bajo este |vRelN| el contacto NO emite evento (ni audio ni árbitro)
  debug: 1,               // 1 = registra el último saque en window.__ppDebug.lastServe
};

/** Escala un preset de IA por un factor de habilidad k (0,7…2,2):
 *  k > 1 → más rápida, precisa y agresiva; k < 1 → más lenta y falona.
 *  Se usa para la IA ADAPTATIVA (según el marcador) y el modo SUPERVIVENCIA
 *  (la CPU acelera rallye a rallye). Devuelve un preset NUEVO. */
export function scalePreset(cfg, k) {
  const E = CONFIG_DIFICULTAD.escala;   // r60: topes y exponentes como datos
  const kk = THREE.MathUtils.clamp(k, E.kMin, E.kMax);
  return {
    maxSpeed: cfg.maxSpeed * THREE.MathUtils.clamp(kk, E.speedMin, E.speedMax),
    accel: Math.min(E.accelTope, cfg.accel * Math.pow(kk, E.accelExp)),
    errStd: cfg.errStd / Math.max(E.errPiso, Math.pow(kk, E.errExp)),
    missBase: THREE.MathUtils.clamp(cfg.missBase * Math.max(E.missPiso, E.missInverso - kk), E.missMin, E.missMax),
    minT: THREE.MathUtils.clamp(cfg.minT / Math.max(E.tPiso, Math.pow(kk, E.tExp)), E.minTMin, E.minTMax),
    maxT: THREE.MathUtils.clamp(cfg.maxT / Math.max(E.tPiso, Math.pow(kk, E.tExp)), E.maxTMin, E.maxTMax),
    maxShotSpeed: cfg.maxShotSpeed * THREE.MathUtils.clamp(kk, E.shotMin, E.shotMax),
    predictInterval: cfg.predictInterval / Math.max(E.predPiso, Math.pow(kk, E.predExp)),
    smash: THREE.MathUtils.clamp(cfg.smash * Math.max(E.smashPiso, kk), E.smashMin, E.smashMax),
    short: cfg.short,
  };
}

/* =====================================================================
 *  M4 (r118) · ELO — el número ÚNICO de habilidad (roadmap MEJORAS.md M4)
 *  ELO_CPU: el valor de referencia de cada preset de la CPU — ancla la
 *  matemática GANAR/PERDER (recordMatch) y el MATCHMAKING (propuesta de
 *  rival cerca de tu nivel). r109 (PWA) ya reservaba la página 'rank';
 *  esto es la base numérica local, sin servidor nuevo.
 * ===================================================================== */
export const ELO_CPU = CONFIG_DIFICULTAD.elo.cpu;   // r60: dato

/** M4 · MATCHMAKING LOCAL POR ELO — rival propuesto cerca de tu nivel con
 *  variedad. Dado tu ELO y un jitter en ±120 (la VARIEDAD: cada propuesta
 *  es distinta), elige el preset por bandas y afina con scalePreset:
 *    bandas   <975 easy · <1125 medium · resto hard (los saltos de preset
 *             ya son grandes; k sólo afina dentro de la banda)
 *    k        10^((objetivo − base del preset)/400) acotado a [0.7, 1.6]
 *             (1.6 y no 2.2: el matchmaking nunca propone un muro)
 *  Devuelve {preset, k, elo} — elo = objetivo REAL tras el clamp de k.
 *  FUNCIÓN PURA (testable sin instancia de juego: qa_r118_dirigida). */
export function rivalPorElo(elo, jitter) {
  const M = CONFIG_DIFICULTAD.elo;   // r60: bandas, jitter y paso como datos
  const j = THREE.MathUtils.clamp(Number(jitter) || 0, -M.jitterMax, M.jitterMax);
  const objetivo = THREE.MathUtils.clamp(Math.round(elo + j), M.objetivoMin, M.objetivoMax);
  const preset = objetivo < M.bandaEasyHasta ? 'easy' : objetivo < M.bandaMediumHasta ? 'medium' : 'hard';
  const base = ELO_CPU[preset];
  const k = THREE.MathUtils.clamp(Math.pow(10, (objetivo - base) / M.paso), M.kMin, M.kMax);
  return { preset, k, elo: Math.round(base + M.paso * Math.log10(k)) };
}

// M4 · gancho de tests (patrón __PP_WORLD/__PP_WRL_BADGE: visible para QA)
try { if (typeof window !== 'undefined') window.__PP_ELO = { rivalPorElo, ELO_CPU, AI_PRESETS }; } catch { }

/* =====================================================================
 *  M5a (r112) · IA CON ESTILOS — 12 PERSONALIDADES sobre la MISMA física.
 *  Cada estilo = multiplicadores ACOTADOS sobre la cfg ya escalada
 *  (dificultad × adaptativo × supervivencia) + colocación (zIdle/bias,
 *  el mismo canal que la personalidad de campeonato desde r95) + celebración.
 *  SIN TRAMPAS: la velocidad final sigue clamped por el solver legal, el
 *  error vive en ±55 % como mucho, minT/maxT y smash nunca salen de rango
 *  y las palas IA siguen ancladas a su mitad (invariante I3 del arnés).
 *  'clasico' = null en mul → comportamiento EXACTO de siempre (los arneses
 *  deterministas no tocan pp_estilo_v1: sus hashes quedan intactos).
 *  ===================================================================== */
export const OPPONENT_STYLES = [
  { id: 'clasico', es: 'Clásico', en: 'Classic',
    esSub: 'El rival de siempre', enSub: 'The usual rival',
    mul: null, zIdle: 0, bias: 0, celeb: 0.6 },
  { id: 'looper', es: 'Looper', en: 'Looper',
    esSub: 'Lifta desde lejos', enSub: 'Topspin from deep',
    mul: { speed: 0.95, err: 1.18, miss: 1.1, pred: 1.1, accel: 0.9, smash: 0.55, tLo: 1.08, tHi: 1.12 },
    zIdle: 0.34, bias: 0.02, celeb: 0.8 },
  { id: 'chopero', es: 'Chopero', en: 'Chopper',
    esSub: 'Cortada profunda y paciencia', enSub: 'Deep chop and patience',
    mul: { speed: 0.88, err: 0.92, miss: 0.88, pred: 1.15, accel: 0.85, smash: 0.4, tLo: 1.15, tHi: 1.2 },
    zIdle: 0.26, bias: 0.04, celeb: 0.45 },
  { id: 'bloqueador', es: 'Bloqueador', en: 'Blocker',
    esSub: 'Pegado a la mesa, reflejos', enSub: 'Glued to the table, reflexes',
    mul: { speed: 0.85, err: 0.85, miss: 0.8, pred: 0.85, accel: 1.3, smash: 0.9, tLo: 0.95, tHi: 0.9 },
    zIdle: -0.30, bias: 0.03, celeb: 0.5 },
  { id: 'atacante', es: 'Atacante', en: 'Attacker',
    esSub: 'Smash a la primera', enSub: 'Smash on sight',
    mul: { speed: 1.15, err: 1.28, miss: 1.22, pred: 1.0, accel: 1.12, smash: 2.1, tLo: 0.85, tHi: 0.8 },
    zIdle: -0.22, bias: 0.06, celeb: 1 },
  { id: 'defensivo', es: 'Defensivo', en: 'Defender',
    esSub: 'Bolas altas desde el fondo', enSub: 'High balls from the back',
    mul: { speed: 0.92, err: 1.08, miss: 1.05, pred: 1.05, accel: 0.95, smash: 0.35, tLo: 1.25, tHi: 1.3 },
    zIdle: 0.36, bias: 0.0, celeb: 0.35 },
  { id: 'dejadas', es: 'Dejadas', en: 'Drop-shot',
    esSub: 'Juego corto y maña', enSub: 'Short game and guile',
    mul: { speed: 0.9, err: 1.12, miss: 1.08, pred: 1.0, accel: 1.05, smash: 0.5, tLo: 0.72, tHi: 0.75 },
    zIdle: -0.06, bias: -0.10, celeb: 0.7 },
  { id: 'allround', es: 'All-round', en: 'All-round',
    esSub: 'Equilibrio total', enSub: 'Total balance',
    mul: { speed: 1.0, err: 0.95, miss: 0.95, pred: 1.0, accel: 1.0, smash: 1.0, tLo: 1.0, tHi: 1.0 },
    zIdle: 0.05, bias: 0.0, celeb: 0.6 },
  { id: 'nervioso', es: 'Joven nervioso', en: 'Nervous youth',
    esSub: 'Rápido pero desordenado', enSub: 'Fast but scatterbrained',
    mul: { speed: 1.1, err: 1.55, miss: 1.4, pred: 1.2, accel: 1.45, smash: 1.2, tLo: 1.0, tHi: 1.05 },
    zIdle: 0.0, bias: 0.02, celeb: 0.9 },
  { id: 'veterano', es: 'Veterano frío', en: 'Cold veteran',
    esSub: 'Nunca falla dos veces', enSub: 'Never misses twice',
    mul: { speed: 0.98, err: 0.68, miss: 0.7, pred: 1.15, accel: 0.85, smash: 0.8, tLo: 1.0, tHi: 1.0 },
    zIdle: 0.08, bias: 0.03, celeb: 0.25 },
  { id: 'gigante', es: 'Gigante', en: 'Giant',
    esSub: 'Alcance descomunal', enSub: 'Huge reach',
    mul: { speed: 0.9, err: 0.88, miss: 0.9, pred: 1.05, accel: 0.88, smash: 0.9, tLo: 1.0, tHi: 1.0 },
    zIdle: 0.10, bias: 0.16, celeb: 0.55 },
  { id: 'relampago', es: 'Relámpago', en: 'Lightning',
    esSub: 'Pequeño y velocísimo', enSub: 'Small and blazing fast',
    mul: { speed: 1.05, err: 1.22, miss: 1.18, pred: 0.78, accel: 1.6, smash: 1.1, tLo: 0.9, tHi: 0.85 },
    zIdle: -0.10, bias: 0.0, celeb: 1 },
];

/* =====================================================================
 *  SON2 · fase 290 · SFX_BOTES — los presets del SONIDO DEL BOTE que
 *  cicla Ajustes › Sonido › Sonido del bote (SON4, fase 293: el dueño
 *  la mudó de Ajustes › Juego — «tiene más sentido ahí»).
 *  SON10 · fase 299 · NOMBRES POR MATERIAL/CARÁCTER (el dueño: «renombra
 *  en ajustes los sonidos por algo mejor... podremos usar estos
 *  diferentes sonidos más adelante según la mesa o la bola») + la QUINTA
 *  variante «Original» CALCADA a su grabación (m4a), que pasa a ser el
 *  DEFAULT del juego.
 *  SON11 · fase 300 · un PAR de variantes MUY distintas (el dueño) + PALA
 *  REAL: CEMENTO (derivada fiel ×0.62 del m4a) y CRISTAL (síntesis
 *  runtime, 0 KB).
 *  · m4a     · extracción FIEL de sonido_bola.m4a (rebote interno + cola
 *              completa, tono fijo) — el audio del dueño tal cual.
 *  · torneo  · síntesis modal (carácter de MADERA).
 *  · real    · los anillos de su vídeo (salón a distancia).
 *  · son1    · modelo físico v2 (carácter METÁLICO).
 *  · clasico · la muestra r62 original (MDF clásico).
 *  El motor los resuelve en audio_engine._bufVariante leyendo
 *  pp_sfxbote_v1 (m4a por defecto); los ids son EXACTOS del despacho.
 *  ===================================================================== */
export const SFX_BOTES = [
  { id: 'm4a', es: 'Original (tu grabación)', en: 'Original (your recording)' },
  { id: 'cemento', es: 'Cemento (mesa exterior)', en: 'Outdoor concrete' },
  { id: 'cristal', es: 'Cristal (bola de vidrio)', en: 'Glass (crystal ball)' },
  { id: 'torneo', es: 'Madera de torneo', en: 'Tournament wood' },
  { id: 'real', es: 'Salón real (vídeo)', en: 'Real hall (video)' },
  { id: 'son1', es: 'Metálico (modelo físico)', en: 'Metallic (physical model)' },
  { id: 'clasico', es: 'MDF clásico', en: 'Classic MDF' },
];

/** M5a (r112) · aplica los multiplicadores de un estilo a una cfg YA
 *  escalada (dificultad × adaptativo × supervivencia). Devuelve una cfg
 *  NUEVA; con estilo nulo (o 'clasico') devuelve la cfg INTACTA. Todos los
 *  campos quedan clamped a los rangos legales de scalePreset/AI_PRESETS. */
export function estiloAplicar(cfg, estilo) {
  if (!estilo || !estilo.mul) return cfg;
  const m = estilo.mul;
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));
  return {
    maxSpeed: cfg.maxSpeed * (m.speed || 1),
    accel: Math.min(30, cfg.accel * (m.accel || 1)),
    errStd: cl(cfg.errStd * (m.err || 1), 0.008, 0.16),
    missBase: cl(cfg.missBase * (m.miss || 1), 0.004, 0.45),
    minT: cl(cfg.minT * (m.tLo || 1), 0.24, 1.0),
    maxT: cl(cfg.maxT * (m.tHi || 1), 0.4, 1.3),
    maxShotSpeed: cfg.maxShotSpeed * (m.speed || 1),
    predictInterval: cl(cfg.predictInterval * (m.pred || 1), 0.03, 0.30),
    smash: cl(cfg.smash * (m.smash || 1), 0.01, 0.75),
    short: cfg.short,
  };
}

/* =====================================================================
 *  M5b (r115) · HERENCIA DE ESTILOS A CAMPEONATOS — la personalidad del
 *  manifest (agresividad/precision/constancia/caracter/cerebro) se
 *  traduce a UNO de los 12 estilos de OPPONENT_STYLES. Determinista,
 *  sin señales claras → null (el rival queda EXACTO como siempre).
 *  El toggle «Rivales con estilo visible» (pp_rivstyle_v1) sigue mandando:
 *  en NO la herencia se apaga y los campeonatos quedan byte-idénticos.
 *  ===================================================================== */
export function estiloDePersonalidad(pers) {
  if (!pers) return null;
  const ag = pers.agresividad || 3;
  const pr = pers.precision || 3;
  const co = pers.constancia || 3;
  const car = String(pers.caracter || '').toLowerCase();
  if (car === 'frio' || co >= 4) return 'veterano';   // paciente, no falla dos veces
  if (ag >= 4) return 'atacante';                     // viviendo del smash
  if (ag <= 2 && pr >= 4) return 'bloqueador';        // pegado y de reflejos
  if (ag <= 2) return 'defensivo';                    // bolas altas desde el fondo
  if (pr >= 4) return 'bloqueador';
  if (co <= 2) return 'nervioso';                     // rápido pero desordenado
  return null;                                        // sin señal: comportamiento clásico
}

/* =====================================================================
 *  M5b (r115) · LA ESCALERA DE CARRERA — divisiones de BRONCE a LEYENDA
 *  con rivales CONCRETOS (nombre propio + estilo de M5a + preset base y
 *  factor k). La cfg del desafío = scalePreset(AI_PRESETS[preset], k) +
 *  estiloAplicar(estilo) — SIEMPRE dentro de los topes legales (sin
 *  trampas: mismos clamps que el resto del juego). El progreso vive en
 *  localStorage pp_carrera_v1 (div, done, rec, crowned) — ver c12.
 *  ===================================================================== */
export const CARRERA_DIVISIONES = [
  { id: 'bronce', nameKey: 'carrera_d_bronce', col: '#c9935a',
    rivales: [
      { id: 'roko', es: 'ROKO EL ATREVIDO', en: 'ROKO THE BOLD', estilo: 'nervioso', preset: 'easy', k: 0.88 },
      { id: 'marta', es: 'MARTA MESITA', en: 'MARTY TABLETOP', estilo: 'allround', preset: 'easy', k: 1.0 },
      { id: 'paco', es: 'PACO CORTADA', en: 'CHOP CHOP CHARLIE', estilo: 'chopero', preset: 'easy', k: 1.08 },
    ] },
  { id: 'plata', nameKey: 'carrera_d_plata', col: '#c9ccd4',
    rivales: [
      { id: 'lulu', es: 'LULU LOOPER', en: 'LULU LOOPER', estilo: 'looper', preset: 'easy', k: 1.2 },
      { id: 'paola', es: 'PAOLA LA PARED', en: 'WALL-WALL PAULA', estilo: 'bloqueador', preset: 'easy', k: 1.25 },
      { id: 'fede', es: 'FEDE FONDO', en: 'DEEP-DAVE', estilo: 'defensivo', preset: 'medium', k: 0.9 },
    ] },
  { id: 'oro', nameKey: 'carrera_d_oro', col: '#ffd257',
    rivales: [
      { id: 'carla', es: 'CARLA CUCHILLA', en: 'CARLA THE BLADE', estilo: 'dejadas', preset: 'medium', k: 1.0 },
      { id: 'oscar', es: 'ÓSCAR OFENSIVA', en: 'OSCAR ONSLAUGHT', estilo: 'atacante', preset: 'medium', k: 1.05 },
      { id: 'tomas', es: 'TOMÁS TODO TERRENO', en: 'TOM ALL-TERRAIN', estilo: 'allround', preset: 'medium', k: 1.15 },
    ] },
  { id: 'diamante', nameKey: 'carrera_d_diamante', col: '#7de3ff',
    rivales: [
      { id: 'vera', es: 'VERA LA VETERANA', en: 'VERA THE VETERAN', estilo: 'veterano', preset: 'medium', k: 1.25 },
      { id: 'gus', es: 'GUS EL GIGANTE', en: 'GIANT GUS', estilo: 'gigante', preset: 'hard', k: 0.95 },
      { id: 'nina', es: 'NINA NÉBULA', en: 'NINA NEBULA', estilo: 'relampago', preset: 'hard', k: 1.02 },
    ] },
  { id: 'leyenda', nameKey: 'carrera_d_leyenda', col: '#b07cff',
    rivales: [
      { id: 'rayo', es: 'RAYO ROMERO', en: 'LIGHTNING RAY', estilo: 'relampago', preset: 'hard', k: 1.15 },
      { id: 'muro', es: 'EL MURO DE HIERRO', en: 'THE IRON WALL', estilo: 'bloqueador', preset: 'hard', k: 1.2 },
      { id: 'leyenda', es: 'LA LEYENDA', en: 'THE LEGEND', estilo: 'veterano', preset: 'hard', k: 1.3 },
    ] },
];

export const COLORS = {
  tableBlue: 0x17539e, tableEdge: 0x0e3a73, frame: 0x22262b,
  floor: 0x37302b, wall: 0x1a1e23,
  ball: 0xfff8ef, accentAmber: 0xe8b45a, accentGreen: 0x7fb069,
};

/* =====================================================================
 *  r95 · MESA (AJUSTES › SALA Y ESCENA › MESA) — altura y aspecto.
 *  La altura MUTA DIMS.tableTopY/netTopY (una sola fuente de verdad:
 *  física, IA, saque y escena la leen EN VIVO) y la mesa viva se
 *  reacomoda con relayoutMesa() (c07). El aspecto tiñe ppTableTop y el
 *  marco (ppTableApron/ppTableLeg comparten material). 3 opciones por
 *  defecto + 2 bloqueadas que se liberan con RECOMPENSAS (victorias y
 *  racha del Hall — ver _mesaLibre en el juego).
 * ===================================================================== */
export const MESA_ALTOS = [
  { id: 'baja', y: 0.70, nameKey: 'mesa_alto_baja' },
  { id: 'normal', y: 0.76, nameKey: 'mesa_alto_normal' },
  { id: 'alta', y: 0.84, nameKey: 'mesa_alto_alta' },
];
/* r96 · RANGO CONTINUO del DESLIZADOR de altura (AJUSTES › SALA Y ESCENA ›
 * MESA): la mesa ya no elige entre 3 presets — un raíl ajusta el tablero
 * entre Baja (0,70) y Alta (0,84) con PASO FINO de 1 cm y feedback en vivo
 * (la mesa de la sala de partidos sube y baja al mover el deslizador).
 * MESA_ALTOS se conserva como extremos/zonas de referencia y para la
 * compatibilidad (QA y migración del ajuste antiguo pp_mesaalto). */
export const MESA_ALTO_MIN = 0.70;
export const MESA_ALTO_MAX = 0.84;
export const MESA_ASPECTOS = [
  { id: 'azul', top: 0x17539e, edge: 0x0e3a73, lock: null, nameKey: 'mesa_asp_azul' },
  { id: 'verde', top: 0x1c6b47, edge: 0x125033, lock: null, nameKey: 'mesa_asp_verde' },
  { id: 'neon', top: 0x8a2be2, edge: 0x5b1c9e, lock: null, nameKey: 'mesa_asp_neon' },
  { id: 'oro', top: 0xc9932f, edge: 0x8f6a1e, lock: 'wins10', coste: 400, nameKey: 'mesa_asp_oro' },
  { id: 'carbon', top: 0x171a20, edge: 0x0d0f13, lock: 'streak5', coste: 600, nameKey: 'mesa_asp_carbon' },
];
/** Altura de red REGLAMENTARIA sobre la mesa (15,25 cm — ITTF). */
export const MESA_NET_H = 0.1525;

/* =====================================================================
 *  r21 (v3.6.117) · ASPECTOS DE LA BOLA — skins 100 % COSMÉTICAS.
 *  Reglas de casa (idénticas a MESA_ASPECTOS, r96):
 *   · NUNCA tocan la física: radio, masa, rebote y Magnus son intocables —
 *     el material cambia color/mapa/roughness/metalness/emisivo, nada más.
 *   · CANDADOS igual que las mesas: lock 'wins10' (10 victorias o 6★ de
 *     retos) y 'streak5' (racha de 5 o 3★) — reutiliza _mesaLibre().
 *   · r85 · ECONOMÍA CRAZY: `coste` en monedas — el aspecto también se
 *     COMPRA (TIENDA CRAZY en AJUSTES › SALA/BOLA); el hito sigue siendo
 *     la vía GRATIS (candado superado ⇒ seleccionable sin comprar).
 *   · REGLA DEL DUEÑO en campeonato: la bola cae a la OFICIAL (blanca).
 *   · ONLINE: la bola viste la skin del HOST — viaja en el HELLO v2 (campo
 *     sk) y el invitado la adopta; builds viejos ignoran el campo (JSON
 *     tolerante, PROTO/PHYS intactos).
 *  Texturas: PROCEDURALES (canvas 2D en runtime, c07) — cero bytes nuevos
 *  en el bundle, cero descargas nuevas en el casco.
 *  Campos: id · lock · nameKey · tex (null = material plano) · color ·
 *  rough · metal · emis · emisInt · trail [r,g,b] del reposo de estela ·
 *  ring (Saturno: aro hijo decorativo).
 *  ===================================================================== */
export const BOLA_ASPECTOS = [
  /* — clásicas (3) — r24 · las 3 planas llevan costura + marca CRAZY
   * (bolaTex): color liso = giro invisible (queja del dueño en r24). */
  { id: 'blanca', lock: null, nameKey: 'bola_asp_blanca', tex: 'blanca',
    color: 0xfff8ef, rough: 0.35, metal: 0.0, emis: 0x555044, emisInt: 0.35,
    trail: [0.75, 0.75, 0.75], ring: false },
  { id: 'naranja', lock: null, nameKey: 'bola_asp_naranja', tex: 'naranja',
    color: 0xff8a3d, rough: 0.35, metal: 0.0, emis: 0x553418, emisInt: 0.35,
    trail: [1.0, 0.54, 0.24], ring: false },
  { id: 'menta', lock: null, nameKey: 'bola_asp_menta', tex: 'menta',
    color: 0x8fe3c8, rough: 0.35, metal: 0.0, emis: 0x2e5548, emisInt: 0.35,
    trail: [0.56, 0.89, 0.78], ring: false },
  /* — locura (5) — */
  { id: 'estrellas', lock: 'streak5', coste: 250, nameKey: 'bola_asp_estrellas', tex: 'estrellas',
    color: 0xffffff, rough: 0.35, metal: 0.0, emis: 0x555034, emisInt: 0.35,
    trail: [1.0, 0.82, 0.35], ring: false },
  { id: 'playa', lock: null, nameKey: 'bola_asp_playa', tex: 'playa',
    color: 0xffffff, rough: 0.4, metal: 0.0, emis: 0x555555, emisInt: 0.3,
    trail: [0.9, 0.9, 0.9], ring: false },
  { id: 'futbol', lock: 'wins10', coste: 350, nameKey: 'bola_asp_futbol', tex: 'futbol',
    color: 0xffffff, rough: 0.5, metal: 0.0, emis: 0x444444, emisInt: 0.3,
    trail: [0.9, 0.9, 0.95], ring: false },
  { id: 'ocho', lock: 'wins10', coste: 350, nameKey: 'bola_asp_ocho', tex: 'ocho',
    color: 0xffffff, rough: 0.22, metal: 0.0, emis: 0x2a2a33, emisInt: 0.4,
    trail: [0.2, 0.2, 0.25], ring: false },
  { id: 'ojo', lock: null, coste: 300, nameKey: 'bola_asp_ojo', tex: 'ojo',
    color: 0xffffff, rough: 0.3, metal: 0.0, emis: 0x555055, emisInt: 0.35,
    trail: [0.85, 0.75, 0.9], ring: false },
  /* — neón / arcade (3) — */
  { id: 'neon', lock: null, coste: 200, nameKey: 'bola_asp_neon', tex: 'neon',
    color: 0xff3fa4, rough: 0.25, metal: 0.0, emis: 0xff2f96, emisInt: 0.85,
    trail: [1.0, 0.25, 0.64], ring: false },
  { id: 'holo', lock: 'wins10', coste: 450, nameKey: 'bola_asp_holo', tex: 'holo',
    color: 0xffffff, rough: 0.3, metal: 0.1, emis: 0x446688, emisInt: 0.45,
    trail: [0.4, 0.8, 1.0], ring: false },
  { id: 'disco', lock: 'streak5', coste: 400, nameKey: 'bola_asp_disco', tex: 'disco',
    color: 0xcfd6de, rough: 0.12, metal: 0.9, emis: 0x333840, emisInt: 0.5,
    trail: [0.8, 0.84, 0.9], ring: false },
  /* — planetas (4) — */
  { id: 'marte', lock: null, coste: 250, nameKey: 'bola_asp_marte', tex: 'marte',
    color: 0xffffff, rough: 0.55, metal: 0.0, emis: 0x54301c, emisInt: 0.3,
    trail: [0.85, 0.4, 0.25], ring: false },
  { id: 'luna', lock: null, coste: 250, nameKey: 'bola_asp_luna', tex: 'luna',
    color: 0xffffff, rough: 0.6, metal: 0.0, emis: 0x555a60, emisInt: 0.3,
    trail: [0.8, 0.82, 0.86], ring: false },
  { id: 'tierra', lock: null, coste: 300, nameKey: 'bola_asp_tierra', tex: 'tierra',
    color: 0xffffff, rough: 0.4, metal: 0.0, emis: 0x1c3a55, emisInt: 0.35,
    trail: [0.3, 0.55, 0.9], ring: false },
  { id: 'lava', lock: 'streak5', coste: 400, nameKey: 'bola_asp_lava', tex: 'lava',
    color: 0xffffff, rough: 0.5, metal: 0.0, emis: 0xff5a1e, emisInt: 0.6,
    trail: [1.0, 0.35, 0.12], ring: false },
  { id: 'saturno', lock: 'wins10', coste: 500, nameKey: 'bola_asp_saturno', tex: 'saturno',
    color: 0xffffff, rough: 0.45, metal: 0.0, emis: 0x554a30, emisInt: 0.3,
    trail: [0.9, 0.78, 0.5], ring: true },
];
/* =====================================================================
 *  r24 (v3.6.119) · VARIANTES DEL HALL DEL ANFITRIÓN — el arte de la
 *  estancia que PRESUME. El hall es una caja de 6 planos con JPGs
 *  externos (assets/hall/ · patrón v3.6.28); cada variante apunta a SU
 *  carpeta de arte (mismos nombres de ficha y mismas proporciones exactas
 *  de los planos). 'cabana' viste el refugio de montaña del dueño
 *  (chimenea de piedra, barra, ventana nevada) y se libera con 10
 *  victorias ('wins10' — el mismo candado de las skins de gala, ver
 *  _mesaLibre). Online, el invitado ve la del ANFITRIÓN: hp lleva hv
 *  (id saneado contra este catálogo, patrón sk/hp de las r22/r23).
 *  ===================================================================== */
export const HALL_VARIANTES = [
  { id: 'anfitrion', lock: null, nameKey: 'hall_var_anfitrion',
    base: 'assets/hall/' },
  { id: 'cabana', lock: 'wins10', nameKey: 'hall_var_cabana',
    base: 'assets/hall/cabana/',        // REFUGIO DE MONTAÑA · 10 victorias
    musica: 'assets/hall/cabana/cabana.mp3' },
  // r26b (v3.6.122) · 3 HALL NUEVOS del dueño («otros 3 diseños de Hall
  // nuevos bien cuidados para mapear… desbloqueos por hitos conseguidos»):
  // arte 100 % procedural con las MISMAS fichas y proporciones exactas
  // de los planos (frente/fondo 1849×864 · laterales 2395×864 ·
  // suelo/techo 1296×1678), candados por HITOS de ppxr_stats_v1.
  // r32 (v3.6.128) · MÚSICA AMBIENTAL DEL SALÓN: cada uno de estos salones
  // lleva SU pista (JPGs del dueño + MP3 del dueño — r32 sustituye
  // el arte IA de r30 por el arte PREPARADO por el dueño, mismas fichas y
  // medidas exactas). La pista suena en bucle mientras el salón está
  // ABIERTO (enterHall→exitHall) y manda sobre cualquier otra música en
  // la estancia (invariante UNA MELODÍA, canal hall en c03); el icono de
  // la pared frontal la silencia (c08/c12). anfitrion: sin música.
  // r48 (v3.6.141) · LA CABAÑA SUENA: el dueño entrega «cabana.mp3» —
  // «incorpora en el Hall de la cabaña la melodia que te indico 'cabana.mp3',
  // puesto que no teníamos aún ninguna asignada a ese escenario». La cabaña
  // abandona el grupo «sin música» y suena como el resto de salones (canal
  // hall, bucle enterHall→exitHall, manda sobre cualquier otra melodía).
  // r38 (v3.6.134) · EL SALÓN DE LA PARTIDA: la cancha de los PARTIDOS
  // (libre, supervivencia, duelos y online) se viste y suena como el hall
  // configurado por el ANFITRIÓN (local = el tuyo; online = el del
  // anfitrión, viajado en hp.hv y en el evento fiable hallv). Los
  // campeonatos conservan SU decorado (champTex gana en la cadena).
  { id: 'neon', lock: 'hito_rally20', nameKey: 'hall_var_neon',
    base: 'assets/hall/neon/',          // SALÓN NEÓN ARCADE · rally 20
    musica: 'assets/hall/neon/arcade.mp3' },
  { id: 'observatorio', lock: 'hito_elo1100', nameKey: 'hall_var_observatorio',
    base: 'assets/hall/observatorio/',  // OBSERVATORIO ESTELAR · ELO 1100
    musica: 'assets/hall/observatorio/observatorio.mp3' },
  { id: 'dojo', lock: 'hito_aces5', nameKey: 'hall_var_dojo',
    base: 'assets/hall/dojo/',          // DOJO ZEN · 5 saques directos
    musica: 'assets/hall/dojo/dojo.mp3' },
  // r38 (v3.6.134) · 4.º SALÓN DEL DUEÑO («te doy material para un nuevo
  // hall, "Rascacielos" rascacielos.zip y su melodía "rascacielos.mp3".
  // Mismo comportamiento que el resto de halls») — arte EXACTO a la spec
  // (1849×864 · 2395×864 · 1296×1678, verificado al instalar) y SU pista.
  // Hito: 25 victorias («un rascacielos se construye victoria a victoria»).
  { id: 'rascacielos', lock: 'hito_won25', nameKey: 'hall_var_rascacielos',
    base: 'assets/hall/rascacielos/',   // RASCACIELOS · 25 victorias
    musica: 'assets/hall/rascacielos/rascacielos.mp3' },
];
/** r24 · variante por id SIN chequeo de candado (el id ya viaja saneado;
 *  el candado sólo gobierna ELEGIRLA, no verla en casa del anfitrión). */
export function hallVariantePorId(id) {
  return HALL_VARIANTES.find((v) => v.id === id) || HALL_VARIANTES[0];
}
/** r21 · id de la skin OFICIAL (campeonato y respaldo de red). */
export const BOLA_ID_OFICIAL = BOLA_ASPECTOS[0].id;
/** r21 · skin por id SIN chequeo de candado (para la skin del RIVAL: el
 *  anfitrión ya la tenía desbloqueada — el invitado confía el id si existe). */
export function bolaAspectoPorId(id) {
  return BOLA_ASPECTOS.find((s) => s.id === id) || BOLA_ASPECTOS[0];
}

/* =====================================================================
 *  TEMAS DE SALA (v2.14): ambientes visuales intercambiables al vuelo.
 *  Cada tema redefine suelo/paredes/techo/paneles de luz/tira LED/rejilla,
 *  las tres luces de la escena, el fondo y la niebla. La mesa, las vallas
 *  LED y la bola NO cambian (legibilidad del juego).
 *  Ciclo en VR: flick LATERAL del stick (los ejes están libres; el click
 *  de stick ya es dificultad, B modo, A/X mano de la pala — v2.78: la tecla
 *  Y queda ANULADA, ya no lanza el entrenamiento).
 * ===================================================================== */
export const ROOM_THEMES = [
  {
    key: 'pabellon', name: 'Pabellón', nameKey: 'theme_pabellon', emoji: '🏓',
    floor: 0x37302b, gridC: 0x4a4038, gridG: 0x2c2622,
    wall: 0x1a1e23, ceil: 0x14171b, panel: 0xf5efe2,
    strip: 0xe8b45a, ring: 0xe8b45a,
    bg: 0x0b0e11, fogNear: 9, fogFar: 18,
    hemiSky: 0xffe6c4, hemiGround: 0x35271b, hemiInt: 0.95,
    dirCol: 0xfff1dc, dirInt: 2.4, spotCol: 0xffe2b8, spotInt: 0.5,
    envInt: 0.75,
  },
  {
    key: 'neon', name: 'Neón', nameKey: 'theme_neon', emoji: '💜',
    floor: 0x10121f, gridC: 0x2b3f8f, gridG: 0x181d3a,
    wall: 0x0a0c16, ceil: 0x05060d, panel: 0xbfe3ff,
    strip: 0x35f0ff, ring: 0xff3fa4,
    bg: 0x04050b, fogNear: 10, fogFar: 20,
    hemiSky: 0x8ab5ff, hemiGround: 0x0a0e1a, hemiInt: 0.7,
    dirCol: 0xbfd4ff, dirInt: 1.7, spotCol: 0x57c7ff, spotInt: 0.75,
    envInt: 0.45,
  },
  {
    key: 'atardecer', name: 'Atardecer', nameKey: 'theme_atardecer', emoji: '🌅',
    floor: 0x4a3527, gridC: 0x7a5136, gridG: 0x402c1e,
    wall: 0x3a2430, ceil: 0x241a22, panel: 0xffd9a8,
    strip: 0xff8a5c, ring: 0xffb070,
    bg: 0x1a0f14, fogNear: 9, fogFar: 18,
    hemiSky: 0xffc08a, hemiGround: 0x4a2330, hemiInt: 1.0,
    dirCol: 0xffb070, dirInt: 2.1, spotCol: 0xff9a6a, spotInt: 0.6,
    envInt: 0.8,
  },
  {
    key: 'artico', name: 'Ártico', nameKey: 'theme_artico', emoji: '❄️',
    floor: 0x2e3a42, gridC: 0x55707f, gridG: 0x2c3a44,
    wall: 0x1c2830, ceil: 0x111a20, panel: 0xffffff,
    strip: 0x8fd3e8, ring: 0xbfe3ff,
    bg: 0x0d1418, fogNear: 9, fogFar: 19,
    hemiSky: 0xeaf4ff, hemiGround: 0x2a3a44, hemiInt: 1.0,
    dirCol: 0xffffff, dirInt: 2.3, spotCol: 0xdff0ff, spotInt: 0.55,
    envInt: 0.85,
  },
  /* r97 · TEMA NOCTURNA — sala DESBLOQUEABLE con las estrellas de los
   * RETOS SEMANALES (lock stars4): la recompensa visual que los retos
   * «alimentan». Azul medianoche, luz de luna fría y niebla corta. */
  {
    key: 'nocturna', name: 'Nocturna', nameKey: 'theme_nocturna', emoji: '🌙',
    floor: 0x141a24, gridC: 0x26334a, gridG: 0x11161f,
    wall: 0x0d1119, ceil: 0x090c12, panel: 0xd9e8ff,
    strip: 0x6f9fe8, ring: 0x9fc4ff,
    bg: 0x04060a, fogNear: 8, fogFar: 16,
    hemiSky: 0xbcd4ff, hemiGround: 0x0e1622, hemiInt: 0.72,
    dirCol: 0xd6e5ff, dirInt: 2.0, spotCol: 0xa8c8ff, spotInt: 0.5,
    envInt: 0.62,
    lock: 'stars4',
  },
];

// Montura de la pala sobre el mando (espacio "grip" de WebXR):
//  · -Z_grip sale por la parte alta del mando siguiendo el mango -> la HOJA
//    continúa la línea del mango: el AGARRE DEL MANDO COINCIDE con el AGARRE
//    DE LA PALA (punto de agarre en el origen del grip, sin desplazamientos).
//  · La cara queda casi vertical (roll ≈83° desde la cara del pulgar), la
//    postura natural de preparación; espejo para la mano izquierda.
const PALA_MOUNT_ROLL = Math.PI / 2 - 0.12;
function makeMountQuat(roll) {
  const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const rollQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll);
  return new THREE.Quaternion().multiplyQuaternions(rollQ, pitch);
}
export const MOUNT_QUAT_RIGHT = makeMountQuat(PALA_MOUNT_ROLL);
const MOUNT_QUAT_LEFT = makeMountQuat(-PALA_MOUNT_ROLL);
export const mountQuatFor = (hand) => (hand === 'left' ? MOUNT_QUAT_LEFT : MOUNT_QUAT_RIGHT);
const UP = new THREE.Vector3(0, 1, 0);

/* =====================================================================
 *  AUDIO · sintetizado con Web Audio (sin assets externos)
 * ===================================================================== */

/* ----- v2.20/2.27 · PLAN DE VOZ del megáfono --------------------------
 * Cada anuncio del juego se traduce a una secuencia de fragmentos del
 * banco de voz (VOICE_B64 castellano / VOICE_B64_EN inglés — MISMAS
 * claves, distinto audio). Los patrones de texto dependen del idioma
 * activo (TLang()): VOICE_FULL/VOICE_ACH por idioma. Claves NORMALIZADAS
 * (minúsculas, sin acentos ni signos).
 * -------------------------------------------------------------------- */

/* =====================================================================
 *  r55 · FASE 149 · ARCANO_CFG — ÚNICA FUENTE DE VERDAD DEL ARCANO
 *  ---------------------------------------------------------------------
 *  El Arcano es DATA-DRIVEN: las duraciones de ventana, las reglas por
 *  modalidad y la posición del búho del Hall viven AQUÍ (datos, junto a
 *  DIMS), NO en el código. c12 (poderes) y c08 (búho) LEEN esta tabla.
 *  · Tocar una ventana = editar UN número de esta tabla.
 *  · Un poder nuevo = SU fila aquí + SU fila en el registro PODERES_PALA
 *    de c12 (id/nombre/voz/png/dur). Sin lógica nueva dispersa.
 *  · Modelo del dueño (r54): en CAMPEONATOS los poderes NUNCA están
 *    bloqueados (surgen al azar con la regla de los 20 toques, cargas
 *    del registro COMPLETO sin mirar candados); los candados sólo rigen
 *    en los DUELOS con poderes (surtido = base + desbloqueados del
 *    jugador, que viajan con su cuenta como la skin de pala).
 *  ===================================================================== */
export const ARCANO_CFG = {
  // Ventana (s) por poder. La MESA: misma en campeonato y en duelos —
  // DL_DUR de c12 se construye de aquí; dlGigante/dlFuego/dlLoca son los
  // 3 NETCODE-SAFE exclusivos de Duelos Locos.
  ventanas: {
    mega: 15,       // MEGA PALA por carga (apilable: +15 s cada una)
    efecto: 10,     // SÚPER EFECTO (regla del dueño, r56)
    iman: 10,       // campo magnético por activación (r56)
    portal: 8,      // ventana del portal
    clon: 10,       // SÚPER CLONACIÓN
    red: 10,        // red alta (el doble de la altura actual)
    elec: 10,       // tormenta sobre el campo del rival
    fenix: 10,      // bola de fuego (regla de la casa: ~10 s)
    crono: 10,      // tiempo lento (bola al 62 %)
    oscuridad: 20,  // niebla en el golpeo del rival (spec literal del dueño)
    prisma: 10,     // prismas
    prismaGuia: 3.0, // guía de trayectoria tras cada golpeo (prisma)
    onda: 10,       // ondas de choque
    salva: 10,      // ventana del salvavidas
    ancla: 10,      // cadenas del ancla
    bolaloca: 10,   // FASE 160 · BOLA LOCA (la original del Wizard de magia:
                    // crece ×1,65, ciclo arcoíris y deriva aleatoria — nace
                    // SIEMPRE desbloqueada, primer puesto del Arcano)
    cripto: 12,     // r108 · SUPER CRIPTONITA (12 s — spec del dueño)
    dlGigante: 12,  // DUELOS LOCOS · GIGANTE (r84)
    dlFuego: 10,    // DUELOS LOCOS · FUEGO
    dlLoca: 10,     // DUELOS LOCOS · LOCA (retirada del surto en FASE 160:
                    // la sustituye bolaloca — queda para builds viejos)
  },
  // Reglas por modalidad (la puerta ÚNICA pwViva de c12 las aplica).
  reglas: {
    golpesPorCarga: 20,  // regla de los 20 toques: cada 20 toques = +1 carga (r56)
    campeonato: { origen: 'registro_completo', candados: false },
    duelos: { origen: 'surtido_base_mas_desbloqueados', candados: true },
  },
  // UI · búho del Arcano en el Hall: esquina superior derecha, lo más
  // ajustado a los bordes (r54): ~6 cm a pared (x pared 3,05) y techo
  // (2,85); margen justo para el hover ×1,14. Moverlo = editar aquí.
  ui: { buho: { x: 2.70, y: 2.60, zOff: 0.016 } },
};

/* =====================================================================
 *  r58 · FASE 152 · CONFIG_MENU — ÚNICA FUENTE DE VERDAD DE LA SALIDA
 *  ---------------------------------------------------------------------
 *  El Menú Principal entra en el patrón data-driven (mismo contrato que
 *  ARCANO_CFG): la tarjeta SALIR A LA WEB del HUB vive AQUÍ como DATOS —
 *  etiquetas (claves i18n), gradiente, icono, confirmación, telemetría,
 *  destino y guardia de la sesión XR. c12 LEE esta tabla: cambiar el
 *  texto, los colores, el destino o desactivar la tarjeta es editar
 *  AQUÍ, sin tocar una línea de lógica.
 *  · urlDestino 'AUTO_ORIGIN' se resuelve en runtime: la «web principal»
 *    es la carpeta que sirve este game.html (location.origin + la ruta
 *    sin game.html) — cero dominios hardcodeados: vale en Pages, en el
 *    espejo local y en cualquier dominio.
 *  ===================================================================== */
export const CONFIG_MENU = {
  version: 1,
  salir: {
    habilitada: true,                    // la tarjeta vive al pie del HUB
    id: 'salirweb',                      // id del rect y del caso del despachador
    etiquetaKey: 'hub_salirweb',
    subKey: 'hub_salirweb_sub',
    gradientes: ['#5f7183', '#3a4754'],  // gris acero: es una salida, no un modo
    icono: 'salir',                      // resuelto por nombre en c12 (_iconoDeMenu)
    urlDestino: 'AUTO_ORIGIN',
    confirmacion: {
      activa: true,                      // prompt «¿SALIR A LA WEB?» antes de navegar
      tituloKey: 'salirask_title',
      subKey: 'salirask_sub',
      siKey: 'salirask_yes_btn',
      noKey: 'salirask_no_btn',
      hintKey: 'salirask_hint',
    },
    cerrarSesionXR: true,                // session.end() antes de navegar (Quest → navegador 2D)
    tiempoMaxEsperaXRms: 2000,           // guardia: si end() no responde, se navega igualmente
    eventoTelemetria: 'salir_web',       // __PP_TELE.ev + flush(true) antes de navegar
  },
};

/* =====================================================================
 *  r68 · FASE 162 · ICONOS_MENUS v2 — REGISTRO DE ICONOS (24)
 *  ---------------------------------------------------------------------
 *  «CRAZY ICONOS v1» ampliado con los 7 iconos de las secciones (audio,
 *  ojo, usuario, gauge, consola, plus, entrar). MISMO CONTRATO: cambiar
 *  un icono = sustituir su data-URI aquí — cero lógica. (v1: 17 iconos
 *  del Vestíbulo, r67.)
 *  ===================================================================== */
export const ICONOS_MENUS = {
  version: 2,
  resolucion: 256,
  iconos: {
    partido: { src: 'assets/externos/icono_partido.png', escala: 1.0 },
    carrera: { src: 'assets/externos/icono_carrera.png', escala: 1.0 },
    academia: { src: 'assets/externos/icono_academia.png', escala: 1.0 },
    entrenar: { src: 'assets/externos/icono_entrenar.png', escala: 1.0 },
    supervivencia: { src: 'assets/externos/icono_supervivencia.png', escala: 1.0 },
    multijugador: { src: 'assets/externos/icono_multijugador.png', escala: 1.0 },
    campeonatos: { src: 'assets/externos/icono_campeonatos.png', escala: 1.0 },
    ranking: { src: 'assets/externos/icono_ranking.png', escala: 1.0 },
    ajustes: { src: 'assets/externos/icono_ajustes.png', escala: 1.0 },
    arcano: { src: 'assets/externos/icono_arcano.png', escala: 1.0 },
    vestibulo: { src: 'assets/externos/icono_vestibulo.png', escala: 1.0 },
    salir: { src: 'assets/externos/icono_salir.png', escala: 1.0 },
    tv: { src: 'assets/externos/icono_tv.png', escala: 1.0 },
    intro: { src: 'assets/externos/icono_intro.png', escala: 1.0 },
    instalar: { src: 'assets/externos/icono_instalar.png', escala: 1.0 },
    apoyar: { src: 'assets/externos/icono_apoyar.png', escala: 1.0 },
    atras: { src: 'assets/externos/icono_atras.png', escala: 1.0 },
    audio: { src: 'assets/externos/icono_audio.png', escala: 1.0 },
    ojo: { src: 'assets/externos/icono_ojo.png', escala: 1.0 },
    usuario: { src: 'assets/externos/icono_usuario.png', escala: 1.0 },
    gauge: { src: 'assets/externos/icono_gauge.png', escala: 1.0 },
    consola: { src: 'assets/externos/icono_consola.png', escala: 1.0 },
    plus: { src: 'assets/externos/icono_plus.png', escala: 1.0 },
    entrar: { src: 'assets/externos/icono_entrar.png', escala: 1.0 },
    // r194 · FASE 194 · el medallón del RETO DEL DÍA (rejilla JUGAR)
    desafio: { src: 'assets/externos/icono_desafio.png', escala: 1.0 },
    // fase 275 · CONCHA DE ECONOMÍA (el dueño sube moneda.png: el icono de
    // moneda oficial — también sprite del FX de compra de la tienda)
    monedas: { src: 'assets/ui/moneda.png', escala: 1.0 },
  },
};

/* =====================================================================
 *  r68 · FASE 162 · CONFIG_MENUS v2 — EL ARCO (pantalla casi completa)
 *  ---------------------------------------------------------------------
 *  Petición del dueño: «el menú debe ocupar prácticamente toda la
 *  pantalla… los 3 bloques equidistantes como si de una pantalla curva
 *  se tratase… el dock desaparece completo (solo reubicar Salir a la
 *  WEB)… el bloque central más protagonismo para el botón verde de
 *  Jugar y la escalera al nivel del resto».
 *  · LIENZO VIRTUAL 3696×1400 troceado en TRES panelas físicas en arco:
 *    centro 0,98 m a 1,15 m · lados 0,74 m a 1,25 m · yaw ±36° — las
 *    tres centros equidistantes del jugador (pantalla curva real).
 *  · Las páginas legadas 1024×1536 se pintan centradas (escala 0,911).
 *  · dock: ELIMINADO (v1 r67) — «salir a la web» vive como tarjeta
 *    fina al pie de TU CASA.
 *  ===================================================================== */
export const CONFIG_MENUS = {
  version: 3,
  lienzo: { ancho: 3696, alto: 1400 },
  arco: {
    // r70 · EL YAW YA NO ES UN LITERAL: buildMenu lo CALCULA con la fórmula
    // r69 (yaw = γC + γL + ranura · γ = atan(w/2/d)) desde las anchuras
    // reales, y el ANCHO FÍSICO se deriva del aspecto de la rodaja:
    // anchoM = (w / altoLienzo) · altoM. Cada panela muestra su rodaja SIN
    // deformar — los medallones pintados como círculos en el lienzo son
    // círculos en el mundo (informe del dueño: «los bloques están
    // achicados… se nota que los círculos de los iconos no son circulares
    // por estar el panel escalado»). r69 estrechó los anchos físicos
    // (0,98→0,88 · 0,74→0,66) para tangar sin retocar el lienzo: la textura
    // se estiraba y los círculos salían ELIPSES. Con el aspecto exacto el
    // central vuelve a ~1,00 m y los lados a ~0,75 m (tamaño original), y
    // las TRES siguen tangentes y seguidas a 1,15 m con ranura uniforme.
    ranuraM: 0.017,         // ranura física uniforme entre panelas (r69)
    radioEsquinaM: 0.036,   // r70 · SILUETA REDONDEADA: las 4 esquinas de
                            // cada panela en curva — los cortes del troceo
                            // también redondeados, sin bordes vivos
    yCentro: -0.05,
    panelas: [
      // r84 · F180 · dist 1,15 → 1,00 m (informe del dueño: «se sigue
      // leyendo mal»): el texto del arco gana +15 % angular sin tocar el
      // lienzo; la fórmula r69 recalcula tangencias y yaws sola.
      // r159 · petición del dueño («1 metro más alejado y algo más
      // grande»): dist 1,00 → 2,00 m y altoM 0,95 → 1,20 m (+26 %). La
      // fórmula r69 recalcula tangencias y yaws sola; el hit-test vive en
      // el lienzo (uv) y no depende de la distancia.
      { id: 'L', x: 0, w: 948, altoM: 1.20, dist: 2.00 },
      // AVT4d · fase 218 · T2 (dueño: «vamos a hacerla en general un poco
      // más grande… la ampliación puede ser de un 33 % aproximadamente»):
      // altoM 1,20 → 1,60 en la panela CENTRAL — la fórmula r69 recalcula
      // tangencias y yaws sola; el contenido en canvas NO cambia (la rodaja
      // se estampa entera) → la cartela del centro (MI PERFIL y la concha
      // compartida) crece ×1,33 en físico, y sus iconos/textos con ella.
      { id: 'C', x: 948, w: 1800, altoM: 1.60, dist: 2.00 },
      { id: 'R', x: 2748, w: 948, altoM: 1.20, dist: 2.00 },
    ],
  },
  // r179 · idiomas y sello A FALSE (dueño: «no quiero los iconos de las
  // palas con las banderas ni el número de versión dentro de las cartelas,
  // eliminarlas, fuera de todas»): la cabecera/portada deja de pintar
  // palas y «V3.6.x»; las banderitas SOBREVIVEN en la def Main.
  cabecera: { logo: true, idiomas: false, cierre: true, sello: false },
  paneles: [
    { id: 'compite', tituloKey: 'vest_compite', x: 40, y: 250, w: 848, h: 1100,
      tarjetas: [
        { id: 'tab:multi', icono: 'multijugador', etiquetaKey: 'hub_multi',
          gradiente: ['#ba58ff', '#7a1fd0'] },
        { id: 'page:champs', icono: 'campeonatos', etiquetaKey: 'sec_crazy',
          gradiente: ['#ffca1e', '#d88c00'] },
        // r156 · MI PERFIL sustituye a RANKING (el ranking mundial vive
        // DENTRO de la ficha: el rango del jugador sale de su ELO)
        { id: 'page:perfil', icono: 'usuario', etiquetaKey: 'perfil_title',
          gradiente: ['#1ed8cc', '#0a8892'] },
      ] },
    { id: 'jugar', tituloKey: 'vest_jugar', x: 1008, y: 250, w: 1680, h: 1100,
      tarjetas: [
        // r156 · HUB DE 6 SECCIONES (mock del dueño): JUGAR es la sección
        // héroe naranja y abre la SUBPÁGINA con TODAS las modalidades
        // (partido · carrera · entrenamiento · supervivencia · tutorial —
        // rejilla DATO «jugar»). Las demás secciones viven en sus paneles.
        { id: 'page:jugar', icono: 'partido', etiquetaKey: 'hub_jugar',
          gradiente: ['#ff7a18', '#c74a08'], heroe: true },
      ] },
    { id: 'casa', tituloKey: 'vest_casa', x: 2788, y: 250, w: 848, h: 1100,
      tarjetas: [
        { id: 'page:hallpick', icono: 'vestibulo', etiquetaKey: 'hall_pick_btn',
          gradiente: ['#7c94c4', '#3c5280'] },
        { id: 'page:opts', icono: 'ajustes', etiquetaKey: 'opts_title',
          gradiente: ['#96a8c2', '#586884'] },
        { id: 'salirweb', icono: 'salir', etiquetaKey: 'dock_salir',
          gradiente: ['#5f7183', '#3a4754'], fino: true },
      ] },
  ],
};

/* =====================================================================
 *  r161 · CONFIG_UI_TEMAS — ARTE DE LOS MENÚS DATA-DRIVEN
 *  ---------------------------------------------------------------------
 *  «…todo el arte dentro de una carpeta UI_Default, por si los menús se
 *  pueden tematizar por temporadas (Halloween, Navidad, San Valentín…),
 *  misma estructura y nomenclatura, todo data-driven» (dueño). Cada tema
 *  vive en assets/ui/<tema>/ y declara SUS cartelas: fondo, capas (arte
 *  pre-compuesto a lienzo 1376×768) y botones (imagen base + su variante
 *  _on por nomenclatura + id de acción EXACTO del despachador). Las
 *  coordenadas son RELATIVAS a la rodaja de la panela indicada (C:
 *  1472×1400 del lienzo panorámico 3696×1400) — un tema nuevo copia la
 *  estructura, cambia el arte y el manifiesto apunta a su carpeta. El
 *  cargador prueba <img>_<idioma>.png antes que la base (pp_lang) y si
 *  falta UNA sola pieza la cartela no se pinta: el vestíbulo legado
 *  sigue tal cual (fallback progresivo, cero riesgo).
 *  ===================================================================== */
export const CONFIG_UI_TEMAS = {
  version: 1,
  activo: 'UI_Default',        // pp_uitema puede sustituirlo en vivo
  temas: {
    UI_Default: {
      base: 'assets/ui/UI_Default/',
      cartelas: {
        // r161 · CARTELA MAIN (menú inicial del dueño): UNA panela (la C,
        // mismo tamaño y distancia del arco) con el logo, las palas y los
        // 6 botones del mock (Jugar resalta en dorado al apuntar — _on).
        Main: {
          panela: 'C',
          lados: ['C'],
          fondo: 'Main/fondo.png',
          // r163 · BANDERAS es/en en la ESQUINA SUPERIOR DERECHA (petición
          // del dueño) — pintadas a canvas, ids lang:xx del despachador.
          banderas: { x: 1240, y: 34, w: 86, h: 58 },
          capas: [
            { img: 'Main/Logo.png', x: 210, y: 53, w: 862, h: 481 },
            // r163 · las palas SUBEN al centro de su hueco (informe del
            // dueño: «muy abajo») y respiran con un VAIVÉN ligero; la
            // cartela permanece estática por comodidad.
            { img: 'Main/Palas.png', x: 0, y: 630, w: 1100, h: 615,
              vaiven: 16 },
          ],
          // r161c · ROTULADO: el arte trae barra+icono SIN texto — la
          // etiqueta la pinta el juego con T() (claves EXISTENTES del
          // vestíbulo → continuidad visual y es/en sin claves nuevas).
          // tx = x del texto dentro del botón · f = tamaño de fuente.
          // r174 · ALINEA 'izda' (encargo del dueño): todos los rótulos
          // a la IZQUIERDA en una misma x — la del rótulo más largo
          // centrado (≈ donde empieza ahora «Campeonatos»).
          alinea: 'izda',
          botones: [
            { id: 'page:jugar', img: 'Main/btn_Play', x: 898, y: 490, w: 520, h: 130,
              etiquetaKey: 'hub_jugar', tx: 150, f: 40 },   // r163 rótulo menor
            { id: 'tab:multi', img: 'Main/btn_multijugador', x: 898, y: 638, w: 520, h: 130,
              etiquetaKey: 'hub_multi', tx: 118, f: 40 },   // r163 rótulo menor
            { id: 'page:champs', img: 'Main/btn_campeonatos', x: 898, y: 786, w: 520, h: 130,
              etiquetaKey: 'sec_crazy', tx: 118, f: 40 },   // r163 rótulo menor
            { id: 'page:perfil', img: 'Main/btn_Perfil', x: 898, y: 934, w: 520, h: 130,
              etiquetaKey: 'perfil_title', tx: 118, f: 40 },   // r163 rótulo menor
            { id: 'page:opts', img: 'Main/btn_Ajustes', x: 898, y: 1082, w: 520, h: 130,
              etiquetaKey: 'opts_title', tx: 118, f: 40 },   // r163 rótulo menor
            { id: 'salirweb', img: 'Main/btn_Salir', x: 898, y: 1230, w: 520, h: 130,
              etiquetaKey: 'dock_salir', tx: 118, f: 40 },   // r163 rótulo menor
          ],
        },
        // r163 · CARTELA JUGAR (encargo del dueño): cartela COMÚN (la
        // misma base de cristal de Main) sobre la que se superponen el
        // título de sección, el RECURSO del modo seleccionado (fade ágil)
        // y los 5 botones del zip. Botones en la MISMA colocación que
        // Main (columna derecha 898·520·130, misma línea de arranque).
        // El arte no hornea texto: título y rótulos los pinta T().
        Jugar: {
          panela: 'C',
          lados: ['C'],
          fondo: 'Main/fondo.png',
          tituloKey: 'hub_jugar',
          // r177 · rótulos de los botones ALINEADOS A LA IZQUIERDA como en
          // el Main (misma pasada r174) — y alineaMin 240 para que la x
          // común quede MÁS ALLÁ de los iconos del arte (a 190 los pisaba).
          alinea: 'izda',
          alineaMin: 240,
          // r165 · ATRÁS con el ARTE DEL DUEÑO (btn_volver.png + _on;
          // gemelas _en idénticas por la convención r161): sustituye al
          // medallón pintado, que queda como fallback si el arte no llega.
          // r178 · el banner sube a h 84 (el tamaño de la concha).
          // r205 · y ahora a h 128 (tamaño NATIVO del arte 300×128 —
          // informe del dueño: «muy pequeño y casi no se lee»): +52 % de
          // alto, el rótulo «Volver» gana de 25 a 38 px de fuente.
          // r179 · SIN PALAS DE IDIOMA aquí (dueño: «fuera de todas —
          // sólo quedan las dos banderitas en la cartela principal»).
          atras: { x: 44, y: 28, d: 128, img: 'Jugar/btn_volver' },
          recurso: {
            // r165 · EL RECURSO MANDA (petición del dueño: «debe ocupar
            // bastante más espacio, al menos el doble»): 830×415 →
            // 1240×620 (×2,23 de área, aspecto 2:1 del arte intacto) a
            // lo ancho de la panela bajo el título; los botones pasan a
            // rejilla 2+2+1 debajo.
            x: 116, y: 170, w: 1240, h: 620, vaiven: 14,
            // claves = ids de acción del despachador (el hover resuelve
            // rects[hi].id y mira AQUÍ): start=máquina · traingo=
            // entrenamiento · survgo=supervivencia · escalera:soon ·
            // tut:go=tutorial
            defecto: 'start',
            imgs: {
              // r166 · claves = ids EXACTOS del despachador (el hover y
              // la preselección resuelven rects[.].id aquí): entrenamiento
              // y escalera ABREN sus cartelas nuevas (page:entrena /
              // page:escalera) en lugar de lanzar el modo.
              start: 'Jugar/jugar.png',
              'page:entrena': 'Jugar/entrenamiento.png',
              survgo: 'Jugar/supervivencia.png',
              'page:escalera': 'Jugar/escalera.png',
              'tut:go': 'Jugar/tutorial.png',
              // r194 · el RETO DEL DÍA muestra SU recurso al apuntar
              'page:desafio': 'Jugar/desafio.png',
            },
          },
          botones: [
            // r166 · BOTONES 4:1 nativo del arte (512×128). MJ1b (fase 195,
            // integrada sobre AVT1) · RE-MAQUETADO (dueño: «bien maquetados
            // y distribuidos, no como ahora que se están pisando» — al
            // añadirse ESCALERA la rejilla quedó a 16 px entre columnas y
            // filas): 620×155 — 52 px entre columnas, 30 px entre filas,
            // márgenes 90 laterales y 45 al pie; tx y techo de fuente
            // escalan con el ancho (painter). La sexta casilla r194 (RETO
            // DEL DÍA) ocupa la fila inferior junto al tutorial:
            // rejilla 2+2+2 — x 90/762, filas 830/1015/1200. «El botón
            // Escalera de Campeonato y el de entrenamiento nos llevan a
            // sus respectivas nuevas cartelas» (dueño) —
            // page:escalera / page:entrena.
            { id: 'start', img: 'Jugar/btn_maquina', x: 90, y: 830, w: 620, h: 155,
              // r178 · rótulos ACORTADOS (dueño: «los nombres largos vamos
              // a acortarlos por Jugar, y Escalera» — el largo se salía del
              // botón con la alineación a la izquierda).
              // v3.11.1-AVT4 · fase 225 · T1-bis: era TEXTO DURO «Jugar» —
              // en inglés salaba el idioma (detectado al verificar T1);
              // misma cura que su hermana Escalera.
              etiquetaKey: 'jug_btn', tx: 150, f: 40 },
            { id: 'page:entrena', img: 'Jugar/btn_entrenamiento', x: 762, y: 830, w: 620, h: 155,
              etiquetaKey: 'jug_entrena', tx: 150, f: 40 },
            { id: 'survgo', img: 'Jugar/btn_supervivencia', x: 90, y: 1015, w: 620, h: 155,
              etiquetaKey: 'sec_surv', tx: 150, f: 40 },
            { id: 'page:escalera', img: 'Jugar/btn_escalera', x: 762, y: 1015, w: 620, h: 155,
              // v3.11.1-AVT4 · fase 225 · T1 (dueño: «el texto del botón
              // Escalera no está traducido al inglés») — la etiqueta era
              // TEXTO DURO y salaba el idioma; pasa a clave i18n como sus
              // hermanas (ES «ESCALERA» / EN «LADDER» — corta, r178).
              etiquetaKey: 'jug_escalera_btn', tx: 150, f: 40 },
            { id: 'tut:go', img: 'Jugar/btn_tutorial', x: 90, y: 1200, w: 620, h: 155,
              etiquetaKey: 'tut_hub', tx: 150, f: 40 },
            // r194 · FASE 194 · EL RETO DEL DÍA: sexto botón (2+2+2) en la
            // última fila, junto al tutorial — abre su página propia.
            { id: 'page:desafio', img: 'Jugar/btn_desafio', x: 762, y: 1200, w: 620, h: 155,
              etiquetaKey: 'des_lbl', tx: 150, f: 40 },
          ],
        },
        // r166 · CARTELAS NUEVAS (encargo del dueño): ESCALERA DE
        // CAMPEONATO y ENTRENAMIENTO — vacías por ahora, sólo título con
        // diseño + botón de volver (que regresa a la cartela de Jugar,
        // de donde se viene). El contenido de cada una llega en las
        // siguientes rondas.
        Escalera: {
          panela: 'C',
          // r172 · UNA SOLA PIEZA (encargo del dueño: «no puedes partirlo
          // en 3 carteles — debe ser 1 sola pero más grande y bien
          // maquetada»): el span L+C+R se mantiene para la geometría de
          // los bloques (2129×266, arte 8:1) pero el montaje deja de
          // trocear el lienzo en las tres rodajas (ranuras y bordes de
          // corte visibles): una PANELA DEDICADA única (c12) muestra el
          // lienzo 3696×1400 COMPLETO sin costuras — los textos de los
          // rivales, además, salen tras el escudo del arte (x≥300, r172).
          lados: ['L', 'C', 'R'],
          unaPieza: true,
          fondo: 'Main/fondo.png',
          tituloKey: 'jug_escalera',
          // r178 · banner a h 84 como la concha. r205 · h 128 NATIVO del
          // arte (dueño: «muy pequeño y casi no se lee»). r179 · sin palas
          // de idioma (sólo la cartela principal las conserva).
          atras: { x: 44, y: 28, d: 128, img: 'Jugar/btn_volver',
            id: 'page:jugar' },
          // r170 · LOS 5 BLOQUES DE LA ESCALERA (arte del dueño en
          // Escalera/: Carrera_<id>_open/_close 2048×256, btn_play(+_on)
          // 300×128 e iconos 128×128). El pintador (_uiEscaleraBloques)
          // los encaja a lo ancho de la panela SIN deformar (aspecto
          // 8:1 intacto) con el estado vivo del pp_carrera_v1. Geometría
          // MEDIDA del arte: huecos de avatar en x 1025/1197/1370 ·
          // y 105 (r interior ≈57 — círculo en bronce/plata, hexágono en
          // el resto) y candado en (1873,160); la tapa del rival vencido
          // y el rosetón de victoria se dibujan EXACTOS sobre ellos.
          escalera: { bloques: ['bronce', 'plata', 'oro', 'diamante', 'Leyenda'] },
        },
        Entrena: {
          panela: 'C',
          lados: ['C'],
          fondo: 'Main/fondo.png',
          tituloKey: 'jug_entrena',
          // r167 · RECURSO PROPIO del apartado (el arte de entrenamiento
          // que ya vivía en la cartela Jugar) + DEBAJO los 6 BOTONES del
          // entrenamiento.zip del dueño, con los NOMBRES DE LOS
          // ORIGINALES y los IDS ORIGINALES del hub (trv3:area:* navegan
          // a su área; trv3:semana lanza el reto — módulo __PP_TRAIN).
          // Rejilla 2×3 de 600×150 (mismas filas que la cartela Jugar:
          // y 830/996/1162, x 128/744).
          recurso: { x: 116, y: 170, w: 1240, h: 620,
            imgs: { defecto: 'Jugar/entrenamiento.png' },
            defecto: 'defecto', vaiven: 14 },
          botones: [
            { id: 'trv3:area:dir', img: 'Entrena/btn_direccion', x: 128, y: 830, w: 600, h: 150,
              etiquetaKey: 'a_dir', tx: 150, f: 40 },
            { id: 'trv3:area:alt', img: 'Entrena/btn_altura', x: 744, y: 830, w: 600, h: 150,
              etiquetaKey: 'a_alt', tx: 150, f: 40 },
            { id: 'trv3:area:spin', img: 'Entrena/btn_efecto', x: 128, y: 996, w: 600, h: 150,
              etiquetaKey: 'a_spin', tx: 150, f: 40 },
            { id: 'trv3:area:saque', img: 'Entrena/btn_saque', x: 744, y: 996, w: 600, h: 150,
              etiquetaKey: 'a_saq', tx: 150, f: 40 },
            { id: 'trv3:area:rit', img: 'Entrena/btn_ritmo', x: 128, y: 1162, w: 600, h: 150,
              etiquetaKey: 'a_rit', tx: 150, f: 40 },
            { id: 'trv3:semana', img: 'Entrena/btn_reto_semanal', x: 744, y: 1162, w: 600, h: 150,
              etiquetaKey: 'semana_t', tx: 150, f: 40 },
            // SON3 · PERFIL Y EXTRAS del entrenamiento: con el HUB viejo
            // jubilado, su tarjeta vive aquí — botón CUADRADO icono (128,
            // espejo del «volver») en la esquina superior derecha, sin
            // rótulo (icono usuario, el arte lo habla). page:trainext está
            // en la lista blanca del despachador y su volver cae AQUÍ.
            { id: 'page:trainext', img: 'Entrena/btn_perfil',
              x: 1216, y: 28, w: 128, h: 128 },
          ],
          // r178 · banner a h 84 como la concha. r205 · h 128 NATIVO del
          // arte (dueño: «muy pequeño y casi no se lee»). r179 · sin palas
          // de idioma (sólo la cartela principal las conserva).
          atras: { x: 44, y: 28, d: 128, img: 'Jugar/btn_volver',
            id: 'page:jugar' },
        },
        // r214 · fase 214 · CARTELA AJUSTES (petición del dueño tras la
        // fase 213: «la cartela de ajustes no es esa que has puesto, coge
        // la misma que la del apartado jugar, con el mismo botón de volver
        // y su tamaño, y sobre esa colocas el arte de los botones»):
        // EXACTAMENTE el mismo MONTAJE que la cartela Jugar — misma base
        // de cristal (Main/fondo.png), mismo Volver (btn_volver/_on, d 128
        // a 44/28) y encima el ARTE DE LOS BOTONES de ajustes.zip: sprite
        // fondo.png (1234×942, 6 barras con su icono circular a la
        // izquierda) troceado en 6 botones (Ajustes/btn_*, horneados por
        // scripts/hornea_ajus_botones.py). Las barras llegan VACÍAS: el
        // rótulo lo pinta T() (claves cat_* de la rejilla legada, es/en).
        // El estado SELECCIONADO es la MÁSCARA DORADA del dueño
        // (mascara.png sobre el disco del icono, hornada en el _on) — el
        // hover/_on del pintador la muestra sólo en la fila apuntada.
        // Geometría sobre la rodaja 1472 (el pintador la centra en la C
        // ensanchada): barras 1240×150 a x 116, filas 170/380/590/800/
        // 1010/1220 (período 210, la última cierra en 1370). Los ids son
        // EXACTOS del despachador — cada categoría abre SU página legada.
        Ajustes: {
          panela: 'C',
          lados: ['C'],
          fondo: 'Main/fondo.png',
          tituloKey: 'opts_title',
          botones: [
            { id: 'page:optsJuego', img: 'Ajustes/btn_juego',
              x: 116, y: 170, w: 1240, h: 150,
              etiquetaKey: 'cat_juego', tx: 73, fFija: 50 },
            { id: 'page:optsSala', img: 'Ajustes/btn_sala',
              x: 116, y: 380, w: 1240, h: 150,
              etiquetaKey: 'cat_sala', tx: 73, fFija: 50 },
            { id: 'page:optsSonido', img: 'Ajustes/btn_sonido',
              x: 116, y: 590, w: 1240, h: 150,
              etiquetaKey: 'cat_sonido', tx: 73, fFija: 50 },
            { id: 'page:optsVisual', img: 'Ajustes/btn_visual',
              x: 116, y: 800, w: 1240, h: 150,
              etiquetaKey: 'cat_visual', tx: 73, fFija: 50 },
            { id: 'page:optsRendi', img: 'Ajustes/btn_rendi',
              x: 116, y: 1010, w: 1240, h: 150,
              etiquetaKey: 'cat_rendi', tx: 73, fFija: 50 },
            { id: 'page:optsPala', img: 'Ajustes/btn_pala',
              x: 116, y: 1220, w: 1240, h: 150,
              etiquetaKey: 'cat_pala', tx: 73, fFija: 50 },
          ],
          // mismo Volver de SIEMPRE, mismo tamaño que Jugar (r205: d 128,
          // nativo del arte 300×128) → la Cartela Principal (page:main).
          atras: { x: 44, y: 28, d: 128, img: 'Jugar/btn_volver' },
        },
        // fase 218 · CARTELA TIENDA (encargo del dueño): el MISMO MONTAJE
        // que la cartela Jugar/Ajustes — misma base de cristal
        // (Main/fondo.png) y mismo Volver de SIEMPRE (btn_volver/_on,
        // d 128 a 44/28) — pero VACÍA de contenidos POR AHORA: «en este
        // momento será una cartela vacía solo con el botón de volver en su
        // esquina superior izquierda»; los contenidos de la tienda se
        // diseñan en una fase posterior. Se abre desde la cartela SHOP
        // flotante (panela L, page:tienda) y al abrirse TODAS las cartelas
        // presentes desaparecen (main + shop + promos: la shop sólo se
        // pinta en la página main y las mallas promo viven sólo en la
        // cartela Main — _shopTick las apaga). El Volver (page:main) borra
        // la cartela de tienda y restaura la Main con shop y su promo.
        Tienda: {
          panela: 'C',
          lados: ['C'],
          fondo: 'Main/fondo.png',
          atras: { x: 44, y: 28, d: 128, img: 'Jugar/btn_volver' },
        },
      },
    },
  },
};

/* =====================================================================
 *  r68 · FASE 162 · CONFIG_SECCIONES — CONCHA DE LOS SUBAPARTADOS
 *  ---------------------------------------------------------------------
 *  «Rediseño de todos los apartados y submenús interiores… reorganizados
 *  de forma coherente y muy clara… evita exceso de texto, preferir
 *  iconos gráficos» (dueño). La concha pinta en las TRES panelas: fondo
 *  de cristal continuo + botón ATRÁS con icono (panela L) + título con
 *  medallón (panela C) + palas de idioma (panela R) + sello. Las rejillas
 *  convierten páginas en tarjetas-icono data-driven (AJUSTES: 8 tarjetas
 *  en dos columnas sobre las panelas C y R). Las páginas complejas
 *  (teclados, sliders, tablas) conservan su mecánica íntegra y visten la
 *  concha nueva.
 *  ===================================================================== */
export const CONFIG_SECCIONES = {
  version: 2,
  /* r70 · BLOQUES CONDICIONALES (petición del dueño: «no tiene sentido
   * mantener siempre los tres bloques, si no hay contenido no se coloca
   * el bloque… no coloques bloques si quedan vacíos o con poco contenido»):
   * cada página DECLARA qué lados del arco tienen contenido — buildMenu
   * monta SÓLO esas panelas (1 centrada, 2 tangentes, 3 como ahora) y la
   * concha pinta el cristal sólo donde hay pantalla. La panela C existe
   * siempre (título + navegación común viven en ella). */
  lados: {
    main: ['L', 'C', 'R'],
    // rejillas y estados de MULTIJUGADOR: todo el contenido vive en la C
    multi: ['C'], join: ['C'], name: ['C'], gripname: ['C'],
    // RANKING: landing (2 tarjetas) y tabla profunda en la C
    rankini: ['C'], rank: ['C'], rankme: ['C'],
    // CAMPEONATOS: landing con rejilla C+R · detalle e historial en la C
    champs: ['C', 'R'], champuno: ['C'], champhist: ['C'],
    // ENTRENAR: landing C+R · área y perfil/extras
    train: ['C', 'R'], trainarea: ['C'], trainext: ['C', 'R'],
    // CARRERA: landing (divisiones) y división abierta en la C
    carrera: ['C'], carreradiv: ['C'],
    // r194 · RETO DEL DÍA: página propia (todo en la C)
    desafio: ['C'],
    // fase 218 · TIENDA: cartela vacía con el Volver de SIEMPRE (la C)
    tienda: ['C'],
    // r158 · JUGAR: su rejilla declara columnas ['C','R'] — sin esta entrada
    // la página montaba SÓLO la panela C y las tarjetas de la columna R
    // (SUPERVIVENCIA «survgo» y el tutorial «tut:go») pintaban fuera del
    // panel montado: invisibles e inclicables en el visor («¿eliminaste
    // Supervivencia?» — estaba ahí, en una panela que no se montaba).
    jugar: ['C', 'R'],
    // AJUSTES: rejilla en C+R (como r68) · cada categoría en su C
    opts: ['C', 'R'],
    optsJuego: ['C'], optsSala: ['C'], optsSonido: ['C'], optsVisual: ['C'],
    optsRendi: ['C'], optsPala: ['C'],
    optsSalaRoom: ['C'], optsSalaMesa: ['C'],
    // r250 · MESAS1 · optsSalaBola retirado del arco (su página se jubila)
    optsSalaHall: ['C'],
    salirask: ['C'], hallask: ['C'], tutask: ['C'],
    // v3.7.5-FIN1 · PANTALLA DE FIN DE PARTIDA: el diseño (arte 1024² con
    // bandas cocidas) vive en la C y los 3 botones ocupan TODA la zona
    // baja del arco — uno por panela L·C·R (ajuste del dueño: casi ×2)
    finpartido: ['L', 'C', 'R'],
  },
  defaultLados: ['C'],
  shell: {
    multi: { tituloKey: 'tab_multi', icono: 'multijugador', volver: 'page:main' },
    // r187 · páginas del multijugador r185 EN LA CONCHA: antes caían al
    // fallback {tituloKey:'', icono:'vestibulo', volver:'page:main'} —
    // placa fantasma sin título en la cabecera y un volver que SALTABA al
    // menú principal (el de la página, de texto, quedaba duplicado y mal
    // colocado). Con título + icono + volver a la pantalla del landing.
    mjbusca: { tituloKey: 'mj_buscar_t', icono: 'multijugador', volver: 'page:multi' },
    mjamigos: { tituloKey: 'mj_amigos_t', icono: 'multijugador', volver: 'page:multi' },
    join: { tituloKey: 'join_title', icono: 'entrar', volver: 'page:multi' },
    name: { tituloKey: 'name_title', icono: 'usuario', volver: 'page:perfil_edit' },
    // r156 · MI PERFIL + JUGAR: páginas del hub de 6 secciones
    jugar: { tituloKey: 'hub_jugar', icono: 'partido', volver: 'page:main' },
    perfil: { tituloKey: 'perfil_title', icono: 'usuario', volver: 'page:main' },
    perfil_edit: { tituloKey: 'perfil_edit_t', icono: 'usuario', volver: 'page:perfil' },
    gripname: { tituloKey: 'pala_gname_title', icono: 'partido', volver: 'page:optsPala' },
    rankini: { tituloKey: 'sec_rank', icono: 'ranking', volver: 'page:main' },
    rank: { tituloKey: 'sec_rank', icono: 'ranking', volver: 'page:rankini' },
    rankme: { tituloKey: 'rankme_t', icono: 'usuario', volver: 'page:rankini' },
    champs: { tituloKey: 'sec_crazy', icono: 'campeonatos', volver: 'page:main' },
    // r70 · DETALLE DE CAMPEONATO: título DINÁMICO (el nombre vivo del
    // campeonato elegido — la concha lo resuelve con _champSel)
    champuno: { tituloKey: '', icono: 'campeonatos', volver: 'page:champs',
      dinamico: 'champ' },
    champhist: { tituloKey: 'hist_title', icono: 'campeonatos', volver: 'page:champs' },
    // r74 · FASE 168 · ESCOGER HALL (MI CASA): las 6 variantes + candados
    hallpick: { tituloKey: 'hall_pick_t', icono: 'vestibulo',
      volver: 'page:main' },
    opts: { tituloKey: 'opts_title', icono: 'ajustes', volver: 'page:main',
      rejilla: 'ajustes' },
    optsJuego: { tituloKey: 'cat_juego', icono: 'consola', volver: 'page:opts' },
    optsSala: { tituloKey: 'cat_sala', icono: 'vestibulo', volver: 'page:opts' },
    optsSonido: { tituloKey: 'cat_sonido', icono: 'audio', volver: 'page:opts' },
    optsVisual: { tituloKey: 'cat_visual', icono: 'ojo', volver: 'page:opts' },
    // r157 · optsPerfil RETIRADO de la concha: «PERFIL Y DATOS» se mudó a
    // MI PERFIL › EDITAR › DATOS (petición del dueño).
    optsRendi: { tituloKey: 'cat_rendi', icono: 'gauge', volver: 'page:opts' },
    optsPala: { tituloKey: 'cat_pala', icono: 'partido', volver: 'page:opts' },
    // r80 · NIVEL 3: VOLVER al menú ANTERIOR (antes caían al principal por
    // el fallback page:main) + TÍTULO propio (la concha salía sin título)
    optsSalaRoom: { tituloKey: 'cat_salaroom', icono: 'sala',
      volver: 'page:optsSala' },
    optsSalaMesa: { tituloKey: 'cat_salamesa', icono: 'mesa',
      volver: 'page:optsSala' },
    // r250 · MESAS1 · optsSalaBola fuera de la concha: la BOLA se gestiona
    // en TIENDA › BOLAS (dueño) — sin fila, sin página, sin volver huérfano
    optsSalaHall: { tituloKey: 'cat_salahall', icono: 'sala',
      volver: 'page:optsSala' },
    salirask: { tituloKey: 'salirask_title', icono: 'salir', volver: 'page:main' },
    // r74 · FASE 170 · la confirmación del DUELO PENDIENTE
    dueloask: { tituloKey: 'dueloask_t', icono: 'multijugador',
      volver: 'page:main' },
    hallask: { tituloKey: 'hallask_title', icono: 'vestibulo', volver: 'page:main' },
    tutask: { tituloKey: 'tut_hub', icono: 'academia', volver: 'page:main' },
    train: { tituloKey: 'sec_train', icono: 'entrenar', volver: 'page:main' },
    trainarea: { tituloKey: '', icono: 'entrenar', volver: 'trv3:back',
      dinamico: 'trainarea' },
    // r178 · el volver de PERFIL Y EXTRAS era 'traingo' (¡ARRANCABA el
    // entrenamiento en vez de regresar!): ahora pasa por el módulo de
    // entrenamiento, que devuelve al HUB viejo (las cartelas de donde
    // se viene) — reporte del dueño.
    trainext: { tituloKey: 'trainext_t', icono: 'usuario', volver: 'trv3:back' },
    carrera: { tituloKey: 'carrera_lbl', icono: 'carrera', volver: 'page:main' },
    // r194 · concha del RETO DEL DÍA (vuelve a la cartela de JUGAR)
    desafio: { tituloKey: 'des_lbl', icono: 'desafio', volver: 'page:jugar' },
    carreradiv: { tituloKey: '', icono: 'carrera', volver: 'carrera:abre',
      dinamico: 'carreradiv' },
    // fase 275 · CONCHA PROPIA para Economía y Perfiles del Dispositivo
    // (informe del dueño: «aparece debajo de nuestro botón volver un botón
    // para ir atrás que debe desaparecer… sólo debe aparecer nuestro botón
    // Volver, que siempre vuelve a la cartela previa, en este caso Mi
    // Perfil»). Antes caían al fallback (sin título, volver page:main) y
    // cada pintor añadía su propio botón ‹ — el duplicado que se jubila.
    eco: { tituloKey: 'eco_t', icono: 'monedas', volver: 'page:perfil' },
    perfiles: { tituloKey: 'perf_sel', icono: 'usuario', volver: 'page:perfil' },
  },
  rejillas: {
    ajustes: { columnas: ['C', 'R'], y: 300, h: 220, gap: 24,
      tarjetas: [
        { id: 'page:optsJuego', icono: 'consola', etiquetaKey: 'cat_juego',
          gradiente: ['#4caf50', '#2e7d32'] },
        { id: 'page:optsSala', icono: 'vestibulo', etiquetaKey: 'cat_sala',
          gradiente: ['#42a5f5', '#1565c0'] },
        { id: 'page:optsSonido', icono: 'audio', etiquetaKey: 'cat_sonido',
          gradiente: ['#7e57c2', '#4527a0'] },
        { id: 'page:optsVisual', icono: 'ojo', etiquetaKey: 'cat_visual',
          gradiente: ['#26a69a', '#00695c'] },
        // r157 · «PERFIL Y DATOS» SALE DE AJUSTES (petición del dueño):
        // la categoría vive ahora dentro de MI PERFIL › EDITAR › DATOS
        // (telemetría, borrado de registros y lecturas del perfil).
        { id: 'page:optsRendi', icono: 'gauge', etiquetaKey: 'cat_rendi',
          gradiente: ['#ffa726', '#e65100'] },
        { id: 'page:optsPala', icono: 'partido', etiquetaKey: 'cat_pala',
          gradiente: ['#ec407a', '#ad1457'] },
        // r72 · FUERA «Apoyar el proyecto (Ko-fi)» de AJUSTES (petición del
        // dueño): la tarjeta se retira de la rejilla; el canal kofi de la
        // portada web (dock/footlink) no se toca.
      ] },
    /* r156 · JUGAR — subpágina del HUB de 6 secciones (petición del
     * dueño): TODAS las modalidades de juego viven aquí (partido vs CPU,
     * carrera, entrenamiento, supervivencia, tutorial). Formato rejilla
     * como Ajustes/Multi. */
    jugar: { columnas: ['C', 'R'], y: 300, h: 220, gap: 24,
      tarjetas: [
        { id: 'start', icono: 'partido', etiquetaKey: 'hub_play',
          gradiente: ['#ff7a18', '#c74a08'] },
        { id: 'carrera:abre', icono: 'carrera', etiquetaKey: 'carrera_lbl',
          gradiente: ['#ba58ff', '#7a1fd0'] },
        { id: 'traingo', icono: 'entrenar', etiquetaKey: 'sec_train',
          gradiente: ['#1c7ed6', '#145c9e'] },
        { id: 'survgo', icono: 'supervivencia', etiquetaKey: 'sec_surv',
          gradiente: ['#e8590c', '#b23c00'] },
        { id: 'tut:go', icono: 'intro', etiquetaKey: 'tut_hub',
          gradiente: ['#2f9e44', '#1e7c33'] },
        // r194 · FASE 194 · EL RETO DEL DÍA: sexta tarjeta de la rejilla
        // (columna R) — página propia con el duelo del día y la racha.
        { id: 'page:desafio', icono: 'desafio', etiquetaKey: 'des_lbl',
          gradiente: ['#f7b731', '#c77d00'] },
      ] },
    /* r70 · MULTIJUGADOR — landing del apartado con el formato Ajustes
     * (petición del dueño): dos modos + unirse con código. Los estados de
     * sala (creando/código/conectado/error) visten la concha y pintan SU
     * panel en la panela C. Fuera la pantalla legada. */
    multi: { columnas: ['C'], y: 300, h: 250, gap: 30,
      tarjetas: [
        { id: 'mjnorm', icono: 'multijugador', etiquetaKey: 'mj_norm_t',
          gradiente: ['#2f9e44', '#1e7c33'] },
        { id: 'mjduel', icono: 'arcano', etiquetaKey: 'mj_duel_t',
          gradiente: ['#ba58ff', '#7a1fd0'] },
        { id: 'net:join', icono: 'entrar', etiquetaKey: 'join_title',
          gradiente: ['#1ed8cc', '#0a8892'] },
      ] },
    /* r70 · RANKING MUNDIAL — landing: tabla global + mi posición. */
    rank: { columnas: ['C'], y: 300, h: 250, gap: 30,
      tarjetas: [
        { id: 'wrl:tab', icono: 'ranking', etiquetaKey: 'rank_tab_t',
          gradiente: ['#1ed8cc', '#0a8892'] },
        { id: 'page:rankme', icono: 'usuario', etiquetaKey: 'rankme_t',
          gradiente: ['#ff7043', '#bf360c'] },
      ] },
    /* r70 · CAMPEONATOS — landing C+R (marco): las tarjetas son VIVAS del
     * índice (música global + un campeonato por tarjeta + historial) y las
     * genera drawMenuChamps en cada pintado. */
    champs: { columnas: ['C', 'R'], y: 300, h: 220, gap: 24 },
    /* r70 · CARRERA — landing C: una tarjeta viva por división
     * (BRONCE → LEYENDA) con su estado; abre la división con rivales. */
    carrera: { columnas: ['C'], y: 300, h: 185, gap: 24 },
    /* r70 · ENTRENAR — landing: las 5 áreas + reto semanal + perfil y
     * extras. FUERA «Volver al Hall» (petición del dueño: no tiene
     * sentido dentro de Entrenar). */
    // SON3 · la rejilla 'train' (HUB VIEJO del entrenamiento) se RETIRA:
    // su pintador drawMenuTrain y su ruta ya no existen — la CARTELA
    // ENTRENA (r167 + botón PERFIL SON3) es la única interface de
    // entrenamiento (petición del dueño: «la antigua ya no debe existir»).
  },
};

/* =====================================================================
 *  r59 · FASE 153 · CONFIG_AUDIO — ÚNICA FUENTE DE VERDAD DE LA MEZCLA
 *  ---------------------------------------------------------------------
 *  El audio entra en el patrón data-driven (mismo contrato que
 *  ARCANO_CFG / CONFIG_MENU): la MEZCLA vive AQUÍ como DATOS y c03 la
 *  LEE — cambiar un volumen, un fundido o el tono de un golpe es editar
 *  esta tabla, sin tocar una línea de lógica.
 *  · buses: ganancias de fábrica del grafo de salida (master → techo
 *    suave → destino) y el bus del ambiente + el filtro de PRESENCIA del
 *    visor (SON6); reajusteFxS = el fundido EN VIVO del canal efectos
 *    (barras −/+ de AJUSTES › SONIDOS).
 *  · canales: valores de FÁBRICA de los canales PERSISTENTES del usuario
 *    (pp_musicvol / pp_fxvol / pp_arcade_vol) — el estado del usuario
 *    vive aparte (localStorage), la fábrica AQUÍ.
 *  · musica / bso / salon: base y fundidos de los tres canales de
 *    melodía (INVARIANTE UNA MELODÍA). Los timeouts de parada se DERIVAN
 *    (salidaS·1000 + 100) para que jamás queden cortos frente a su rampa.
 *  · sfx: nivel, piso de fuerza y rango de tono por IMPACTO de las cinco
 *    muestras reales (r62) + clamps absolutos + jitter anti-ametralladora.
 *  · FUERA DE ÁMBITO (fila futura): los TIMBRES sintéticos de respaldo
 *    (playOsc/playNoise, blips de UI y del Arcano) — otra tabla, otra ronda.
 *  ===================================================================== */
export const CONFIG_AUDIO = {
  version: 1,
  buses: {
    master: 0.9,
    ambiente: 1,
    reajusteFxS: 0.1,
    // SON5 · fase 294 · TECHO SUAVE (WaveShaper en _wire) sustituye al
    // compresor (umbral −16/ratio 5): la detección de Chrome aplastaba el
    // click del bote −13 dB con cualquier configuración. rodilla: el techo
    // es IDENTIDAD por debajo de 0.75; tau: constante del techo exponencial
    // (0.923 del bote sale a 0.918 — −0.05 dB, inaudible; sumas extremas
    // (slider 2.5×) se saturen suaves en 0.995 sin clipear el destino).
    techo: { rodilla: 0.75, techo: 0.995, tau: 0.15 },
    // SON7 · fase 296 · PRESENCIA «MODO VISOR» DESACTIVADA (orden del
    // dueño: «elimina el BiquadFilterNode peaking de SON6 si está
    // coloreando o enlatando las muestras reales — una buena muestra real
    // debe reproducirse limpia y seca, sin ecualizaciones agresivas»).
    // SON6 la puso a +3 dB @ 3.2 kHz en el BUS de efectos; con Real como
    // preset principal coloreaba la muestra. El código queda en el motor,
    // apagable por este dato: basta activo:true para volver.
    presencia: { activo: false, frec: 3200, gananciaDb: 3.0, q: 0.9 },
    murmullo: { base: 0.05, entradaS: 1.5, salidaS: 0.8 },   // el pabellón de fondo
  },
  canales: { musica: 1, efectos: 1, locutor: 0.18 },
  musica: { base: 0.26, entradaS: 0.9, salidaS: 0.7, reajusteS: 0.15 },
  bso: { entradaS: 0.8, salidaS: 0.6, reajusteMs: 150, duckMs: 250, restauraMs: 500,
         // SON6 · fase 295 · DUCK MUSICAL DEL RALLY (SON6-5): con la bola
         // viva la BSO baja rallyDuckDb con las rampas de ARRIBA (duckMs/
         // restauraMs — reaprovechadas) y al caer el punto vuelve EXACTA.
         rallyDuckDb: -3.5 },
  salon: { base: 0.30, entradaS: 1.2, salidaS: 1.0 },
  sfx: {
    tonoMinAbs: 0.5, tonoMaxAbs: 2.2, gananciaMaxAbs: 3.0,
    // SON7 · fase 296 · MICRO-JITTER ±2% (orden del dueño: «solo ±2%,
    // 0.98 a 1.02, para no deformar el timbre real»): rango total del
    // jitter 0.98-1.02 (antes 0.985-1.015, ±1.5%).
    jitterBase: 0.98, jitterAmplitud: 0.04,
    // SON8 · fase 297 · PANEO DE MESA POR DATOS (orden del dueño: «no
    // atenuar el sonido en la zona del rival — prácticamente igual de
    // volumen que en nuestro lado de la mesa»): TODO el pan de mesa sale
    // de aquí (último divisor y techo del clamp). Fábrica 1.2 / ±0.65:
    // equal-power mantiene la ENERGÍA constante en toda la mesa (0 dB de
    // diferencia entre lados) y la profundidad Z no toca jamás ganancia
    // ni pan. Ajuste fino sin tocar el motor: techo más bajo (p.ej. 0.45)
    // = aún más uniformidad; más alto = más localización lateral.
    pan: { divisor: 1.2, techo: 0.65 },
    // SON6 · fase 295 · maderaUmbral/maderaNivel: el transitorio de madera
    // del golpeo (_woodCrack) entra desde 4.8 m/s (golpes medios) con
    // ganancia proporcional hasta maderaNivel en el remate — el contraste
    // esponja cálida ↔ madera seca es inmediato sin tocar la jerarquía
    // «el bote manda» (es un ACCENTO de 18 ms, no subida de canal).
    // SON11 · fase 300 · TONO DE PALA ESTRECHO (0.96-1.06): con las muestras
    // REALES de golpeos.mp3, el tono variable por velocidad deformaba el
    // timbre (el dueño: «no es para nada creíble») — un golpe de pala real
    // apenas cambia de tono; la fuerza la lleva el volumen.
    pala:  { nivel: 0.72, piso: 0.15, tonoMin: 0.96, tonoMax: 1.06,
             maderaUmbral: 4.8, maderaNivel: 0.12 },
    // SON4/SON5 · el BOTE MANDA + CALIBRACIÓN DEL DUEÑO: mesa.nivel 0.72
    // (bote general) y nivelReal=1.08 para los presets calibrados (real y
    // torneo — el nombre histórico se conserva); pp_botevol (slider 0.3-2.5
    // de Ajustes › Sonido) multiplica EN VIVO el bote de mesa: el dueño
    // calibra el volumen al gusto («igual se puede añadir... un ajuste de
    // calibración de volumen»). SON6 · se aplica a los CUATRO presets y
    // su FÁBRICA es 1.4 (el techo suave del master aguanta 2.5× sin
    // clipping duro — el dueño pidió sonoridad en el visor por defecto).
    mesa:  { nivel: 0.72, nivelReal: 1.08, piso: 0.1,
             tonoMin: 0.86, tonoMax: 1.30 },
    canto: { nivel: 0.42, piso: 0.2,  tonoMin: 0.90, tonoMax: 1.18 },
    red:   { nivel: 0.5,  piso: 0.25, tonoMin: 0.88, tonoMax: 1.22 },
    suelo: { nivel: 0.42, piso: 0.05, tonoMin: 0.86, tonoMax: 1.18 },
  },
};

/* =====================================================================
 *  r61 · FASE 155 · CONFIG_TORNEOS — ÚNICA FUENTE DE VERDAD DE LOS
 *  TORNEOS (directiva del dueño: «seguir extendiendo el patrón
 *  data-driven» — sexta parada tras ARCANO_CFG, física/bola, menú,
 *  audio y dificultad).
 *  ---------------------------------------------------------------------
 *  · partido: el FORMATO que aplica el ÁRBITRO (c06 Rules) a cualquier
 *    enfrentamiento — puntos para ganar, ventaja mínima, umbral de
 *    iguala, cadencia del saque (normal y en iguala), pausas de punto,
 *    best-of de fábrica y del PARTIDO libre (c12) y el factor que decide
 *    una serie (victorias × serieFactor > N).
 *  · caminos: etapas de TU CAMINO por campeonato (antes la tabla
 *    CHAMP_STAGE_TOTAL de c11) + respaldo etapasPorDefecto.
 *  · portada: campeonato de respaldo para BSO/rankings cuando el índice
 *    no trae ninguno eager (antes el literal 'locura' de c11).
 *  · candados: ids en PRÓXIMAMENTE (antes ChampLoader.LOCKED, r72).
 *  · circuito: el PRO TRAINING (c13) — niveles de puntos, escalones del
 *    combo (×2/×3) y estrellas por ronda sin fallos.
 *  · FUERA DE ÁMBITO (filas futuras): la ola de c13 está COMPLETA —
 *    las pieles son CONFIG_PIELES (r62), las metas/bonos de rally son
 *    CONFIG_RALLY (r63) y las medallas son CONFIG_MEDALLAS (r64), las
 *    tres al pie del fichero.
 *  ===================================================================== */
export const CONFIG_TORNEOS = {
  version: 1,
  partido: {
    puntosGanar: 11,          // partido a 11 (ITTF simplificadas)
    ventajaMinima: 2,         // y con ventaja de 2
    igualaEn: 10,             // 10-10 = iguala (deuce)
    saqueCada: 2,             // saque alternado cada 2 puntos
    saqueIguala: 1,           // en iguala: alterna CADA punto
    pausaPuntoS: 2.2,         // pausa tras un punto de PARTIDO
    pausaSupervivenciaS: 1.7, // pausa tras un rallye de SUPERVIVENCIA
    bestOfLibre: 3,           // el PARTIDO libre (CPU/P2P): mejor de 3
    bestOfFabrica: 1,         // fábrica del árbitro: juego único (campeonatos)
    serieFactor: 2,           // serie acabada cuando victorias × factor > N
  },
  caminos: { locura: 5, magia: 5, oeste: 5, estacion_orbital: 5, halloween: 5 },
  etapasPorDefecto: 5,
  portada: 'locura',
  // fase 210: «Mi amigo Zombi» nace BLOQUEADO (petición del dueño)
  candados: ['estacion_orbital', 'halloween'],
  circuito: {
    niveles: [
      { min: 0, k: 'lvl0' }, { min: 150, k: 'lvl1' }, { min: 400, k: 'lvl2' },
      { min: 800, k: 'lvl3' }, { min: 1500, k: 'lvl4' },
    ],
    combo: { x2Desde: 4, x3Desde: 8 },
    estrellas: { tresSinFallo: 3, dosHastaFallos: 2, dosEstrellas: 2 },
  },
};

/* =====================================================================
 *  r194 · FASE 194 · CONFIG_DESAFIO — ÚNICA FUENTE DE VERDAD DEL
 *  RETO DEL DÍA (séptima parada del patrón data-driven). Un MODO DE
 *  JUEGO diario determinista: la misma semilla (la FECHA) produce el
 *  mismo duelo para todos los jugadores del mundo — tres piezas rotan:
 *  ---------------------------------------------------------------------
 *  · formatos: el FORMATO del partido que aplica el árbitro vía
 *    rules.formato (c06: null = ITTF de CONFIG_TORNEOS.partido) —
 *    puntos para ganar, ventaja mínima, umbral de iguala y cadencia
 *    del saque. El reto es SIEMPRE un juego único (bestOf 1).
 *  · rivales: el RIVAL del día — preset + factor k + estilo de la
 *    tabla OPPONENT_STYLES, canalizados por el mismo lector de
 *    carrera/mm (applyAISkill/_aiKAplica/_estiloActivo, c12).
 *  · situaciones: el MARCADOR DE ENTRADA (0-0 limpio, remontada 0-2,
 *    abismo 0-3…) — scoreAi/totalPoints al aplicar el plan.
 *  · recompensa: la PRIMERA victoria del día paga monedas (escalan
 *    con la racha de días completados, con techo) + XP. Repetir el
 *    día no paga dos veces (guardia pp_desafio_v1 en c12).
 *  · seleccion: los saltos del hash de fecha (reparto determinista).
 *  Cambiar el pool, los premios o la rotación = editar AQUÍ, sin
 *  tocar una línea de lógica.
 *  ===================================================================== */
export const CONFIG_DESAFIO = {
  version: 1,
  formatos: [
    { id: 'clasico', puntos: 11, ventaja: 2, iguala: 10, saqueCada: 2,
      k: 'des_f_clasico', d: 'des_fd_clasico' },
    { id: 'sprint', puntos: 5, ventaja: 2, iguala: 10, saqueCada: 2,
      k: 'des_f_sprint', d: 'des_fd_sprint' },
    { id: 'maraton', puntos: 21, ventaja: 2, iguala: 20, saqueCada: 5,
      k: 'des_f_maraton', d: 'des_fd_maraton' },
    { id: 'deuce3', puntos: 11, ventaja: 3, iguala: 10, saqueCada: 2,
      k: 'des_f_deuce3', d: 'des_fd_deuce3' },
    { id: 'turno1', puntos: 11, ventaja: 2, iguala: 10, saqueCada: 1,
      k: 'des_f_turno1', d: 'des_fd_turno1' },
    { id: 'muerte', puntos: 7, ventaja: 2, iguala: 10, saqueCada: 2,
      k: 'des_f_muerte', d: 'des_fd_muerte' },
  ],
  rivales: [
    { id: 'r_piedra',  nombre: 'PIEDRA',   en: 'ROCKY',    estilo: 'gigante',     preset: 'easy',   k: 0.92 },
    { id: 'r_marta',   nombre: 'MARTA',    en: 'MARTA',    estilo: 'looper',      preset: 'easy',   k: 1.0 },
    { id: 'r_ken',     nombre: 'KEN',      en: 'KEN',      estilo: 'bloqueador',  preset: 'medium', k: 0.9 },
    { id: 'r_sol',     nombre: 'SOL',      en: 'SOL',      estilo: 'dejadas',     preset: 'medium', k: 0.95 },
    { id: 'r_tigre',   nombre: 'TIGRE',    en: 'TIGER',    estilo: 'atacante',    preset: 'medium', k: 1.0 },
    { id: 'r_nube',    nombre: 'NUBE',     en: 'CLOUD',    estilo: 'defensivo',   preset: 'medium', k: 1.05 },
    { id: 'r_rayo',    nombre: 'RAYO',     en: 'BOLT',     estilo: 'nervioso',    preset: 'medium', k: 1.15 },
    { id: 'r_sombra',  nombre: 'SOMBRA',   en: 'SHADOW',   estilo: 'chopero',     preset: 'hard',   k: 0.9 },
    { id: 'r_hielo',   nombre: 'HIELO',    en: 'ICE',      estilo: 'veterano',    preset: 'hard',   k: 0.95 },
    { id: 'r_zeus',    nombre: 'ZEUS',     en: 'ZEUS',     estilo: 'allround',    preset: 'hard',   k: 1.0 },
    { id: 'r_fenix',   nombre: 'FENIX',    en: 'PHOENIX',  estilo: 'atacante',    preset: 'hard',   k: 1.08 },
    { id: 'r_oraculo', nombre: 'ORACULO',  en: 'ORACLE',   estilo: 'looper',      preset: 'hard',   k: 1.15 },
  ],
  situaciones: [
    { id: 's_limpio',    ini: 0, k: 'des_s_limpio',    d: 'des_sd_limpio' },
    { id: 's_guante',    ini: 1, k: 'des_s_guante',    d: 'des_sd_guante' },
    { id: 's_remontada', ini: 2, k: 'des_s_remontada', d: 'des_sd_remontada' },
    { id: 's_abismo',    ini: 3, k: 'des_s_abismo',    d: 'des_sd_abismo' },
  ],
  recompensa: { base: 30, porRacha: 5, techo: 70, xp: 45 },
  seleccion: { saltoRival: 2, saltoFormato: 3, saltoSituacion: 5 },
};

/* =====================================================================
 *  r61 · FASE 155 · CONFIG_LOGROS — ÚNICA FUENTE DE VERDAD DE LOS
 *  LOGROS (mismo contrato). DOS familias:
 *  ---------------------------------------------------------------------
 *  · core: los SEIS medallones CRAZY del Hall — ACHIEVEMENTS (c06) se
 *    DERIVA de esta lista (orden, emoji y claves i18n intactos; c08/c12
 *    los pintan igual) y AQUÍ viven también sus CONDICIONES, hoy
 *    dispersas en GameStats: primera victoria, racha de victorias,
 *    victoria en dificultad, rallye maratón, mejor supervivencia y aces.
 *  · train: los DIEZ honores del PRO TRAINING (c13 — antes el array ACHS
 *    con umbrales repartidos por el módulo): rachas de sesión, estrellas
 *    por prueba, circuito completo, hitos del metrónomo, combo, medallas
 *    de oro y puntos del circuito.
 *  Cambiar un umbral, un emoji o añadir un logro = editar AQUÍ, sin
 *  tocar una línea de lógica. El disparo del evento sigue siendo ÚNICO
 *  (unlock → celebrate, r46: un logro = un evento).
 *  · FUERA DE ÁMBITO (fila futura): los textos ach_* de c00 (ya son
 *    claves i18n) y las medallas por ejercicio r120 (bronce/plata/oro).
 *  ===================================================================== */
export const CONFIG_LOGROS = {
  version: 1,
  core: [
    { key: 'primera',  emoji: '🥇', nameKey: 'ach_first',    descKey: 'ach_first_d',    cond: { tipo: 'primeraVictoria' } },
    { key: 'racha3',   emoji: '🔥', nameKey: 'ach_streak',   descKey: 'ach_streak_d',   cond: { tipo: 'rachaVictorias', valor: 3 } },
    { key: 'gigante',  emoji: '💪', nameKey: 'ach_giant',    descKey: 'ach_giant_d',    cond: { tipo: 'victoriaEn', dificultad: 'hard' } },
    { key: 'maraton',  emoji: '🏃', nameKey: 'ach_marathon', descKey: 'ach_marathon_d', cond: { tipo: 'rallye', valor: 20 } },
    { key: 'superviv', emoji: '⏱️', nameKey: 'ach_survivor', descKey: 'ach_survivor_d', cond: { tipo: 'mejorSupervivencia', valor: 25 } },
    { key: 'aces10',   emoji: '🎯', nameKey: 'ach_aces',     descKey: 'ach_aces_d',     cond: { tipo: 'aces', valor: 10 } },
  ],
  train: {
    r10:  { cond: { tipo: 'rachaSesion', valor: 10 } },
    r20:  { cond: { tipo: 'rachaSesion', valor: 20 } },
    p1:   { cond: { tipo: 'estrellasPrueba', valor: 3 } },
    p5:   { cond: { tipo: 'pruebasConEstrellas', estrellas: 3, cuenta: 5 } },
    all9: { cond: { tipo: 'circuitoConEstrellas', estrellas: 1 } },
    m50:  { cond: { tipo: 'rallyMetronomo', valor: 50 } },
    m100: { cond: { tipo: 'rallyMetronomo', valor: 100 } },
    x3:   { cond: { tipo: 'combo', valor: 3 } },
    leg:  { cond: { tipo: 'puntosCircuito', valor: 1500 } },
    or5:  { cond: { tipo: 'medallasOro', cuenta: 5 } },
  },
};

/* =====================================================================
 *  r62 · FASE 156 · CONFIG_PIELES — ÚNICA FUENTE DE VERDAD DE LAS
 *  PIELES DE PALA (directiva del dueño: «seguir extendiendo el patrón
 *  data-driven» — séptima parada tras ARCANO_CFG, física/bola, menú,
 *  audio, dificultad y torneos+logros). ANTES la tabla SKINS vivía
 *  autocontenida en c13 (v3.0.3); AHORA cada fila es UNA PIEL completa
 *  y c13 se limita a consumirla. Campos de cada fila:
 *  ---------------------------------------------------------------------
 *  · id        clave única (save S.skin/S.unlocked · perks · HUD · red).
 *  · name      etiqueta ES/EN de la tarjeta y del aviso «¡nueva piel!».
 *  · min       coste en PUNTOS de entrenamiento (Infinity = jamás por
 *              puntos — el addPts de c13 la salta por comparación).
 *  · via/days  vía de desbloqueo alternativa: 'racha' + hito de DÍAS del
 *              Reto del Día (EL PULSO, r76 — fila propia de asistencia;
 *              la tienda las oculta y el diario las libera).
 *  · tex       clave de la fábrica de texturas TEX_BUILDERS (c13).
 *  · edge      color del CANTO real de la hoja (mesh «trim» del GLB).
 *  · grip      color de la cinta de agarre sobre el mango real.
 *  · anim      matiz animado (arcoíris) sobre la textura.
 *  · modelUrl  GLB externo que reemplaza el modelo entero (respaldo: tex).
 *  LECTOR: c13 (SKINS = CONFIG_PIELES.pieles · RACHA_SKINS por filtro —
 *  orden intacto, claves de save intactas, pintura/tienda/avisos intactos).
 *  Añadir o retocar una piel = editar AQUÍ, sin tocar una línea de lógica.
 *  · FUERA DE ÁMBITO (filas futuras): el CARÁCTER de juego de cada piel
 *    (PADDLE_PERKS de c04 — comportamiento, no metadato) y las paletas
 *    estáticas del Hall (HALL_SKIN_* de c08, duplicadas a propósito:
 *    el tono 'clasica' del Hall #8a6a4a ≠ grip #6b4a2f).
 *  ===================================================================== */
export const CONFIG_PIELES = {
  version: 1,
  pieles: [
    { id: 'clasica', name: { es: 'Clásica', en: 'Classic' }, min: 0, grip: 0x6b4a2f },
    { id: 'fuego', name: { es: 'Fuego', en: 'Fire' }, min: 150, tex: 'fuego', edge: 0xff5a2a, grip: 0xc22a12 },
    { id: 'hielo', name: { es: 'Hielo', en: 'Ice' }, min: 400, tex: 'hielo', edge: 0x35c4e8, grip: 0x1479a3 },
    { id: 'oro', name: { es: 'Oro', en: 'Gold' }, min: 800, tex: 'oro', edge: 0xf2c14e, grip: 0x3a2c10 },
    { id: 'arcoiris', name: { es: 'Arcoíris', en: 'Rainbow' }, min: 1500, tex: 'holo', edge: 0xb07aff, grip: 0x8e44ad, anim: true },
    { id: 'carbon', name: { es: 'Pro Carbon', en: 'Pro Carbon' }, min: 2500, tex: 'carbon', edge: 0xff2d2d, grip: 0x17181c, modelUrl: 'assets/pala/pala_pro.glb' },
    { id: 'neon', name: { es: 'Neón', en: 'Neon' }, min: Infinity, days: 7, via: 'racha', tex: 'neon', edge: 0x39ff88, grip: 0x0f3d2e },
    { id: 'fantasma', name: { es: 'Fantasma', en: 'Ghost' }, min: Infinity, days: 14, via: 'racha', tex: 'fantasma', edge: 0xbfe9ff, grip: 0x43545e },
    { id: 'campeon', name: { es: 'Campeón', en: 'Champion' }, min: Infinity, days: 30, via: 'racha', tex: 'oro', edge: 0xffd700, grip: 0x4a3808, anim: true },
  ],
};

/* =====================================================================
 *  CONFIG_RALLY (r63 · FASE 157) — OCTAVA PARADA data-driven tras
 *  ARCANO_CFG/física/menú/audio/dificultad/torneos+logros/pieles.
 *  Los HITOS y BONOS del rally por modo. ANTES las tablas RALLY_MILL
 *  y RALLY_BONUS vivían locales en c13 (M7d, r120); AHORA cada modo
 *  rally lleva su fila y c13 se limita a consumirla. Campos:
 *  ---------------------------------------------------------------------
 *  · metas  [meta1, meta2, meta3] por modo: el hito del rally que
 *           dispara bonus, estrella y medalla (t5a RALLY 30/50/100 ·
 *           t5b LOCO 20/40/80 — la máquina traiciona cada bola).
 *  · bonos  PUNTOS del hito i-ésimo, paralelo a metas (t5a 15/25/50 ·
 *           t5b 15/25/50 — los dos modos comparten escala).
 *  LECTORES: c13 (RALLY_MILL = CONFIG_RALLY.metas · RALLY_BONUS =
 *  CONFIG_RALLY.bonos — juez del rally, okHit de t5a, estrellas,
 *  medallas medallaDe). Cambiar una meta o un bonus = editar AQUÍ,
 *  sin tocar una línea de lógica.
 *  · FUERA DE ÁMBITO (filas futuras): el texto i18n que cita números
 *    (m_t5b_d «hitos a 20·40·80» ES/EN) sigue siendo cadena de
 *    traducción; BEAT_INT y el latido del LOCO son lógica de c13.
 *  ===================================================================== */
export const CONFIG_RALLY = {
  version: 1,
  metas: { t5a: [30, 50, 100], t5b: [20, 40, 80] },
  bonos: { t5a: [15, 25, 50], t5b: [15, 25, 50] },
};

/* =====================================================================
 *  CONFIG_MEDALLAS (r64 · FASE 158) — NOVENA PARADA data-driven tras
 *  ARCANO_CFG/física/menú/audio/dificultad/torneos+logros/pieles/rally.
 *  Las MEDALLAS POR EJERCICIO del PRO TRAINING (M7d, r120). ANTES la
 *  escalera era literal en medallaDe de c13; AHORA vive aquí y c13 se
 *  limita a consumirla. Campos:
 *  ---------------------------------------------------------------------
 *  · estrellas  umbral de S.stars para cada nivel de medalla en los
 *               modos de HABILIDAD (t1/t2/t3/t4): bronce 1 (meta
 *               completada alguna vez) · plata 2 · oro 3.
 *  · precision  % mínimo de S.acc que exige cada nivel en esos modos:
 *               plata 70 · oro 85 (el bronce no exige precisión).
 *  · Los modos RALLY (t5a/t5b) NO usan esta tabla: su medalla es la
 *    MARCA (best ≥ meta_i) y ya lee CONFIG_RALLY.metas desde r63.
 *  LECTORES: c13 (medallaDe — medalla del HUD/tienda, recuento del
 *  MEDALLERO y logro or5). Cambiar un umbral = editar AQUÍ, sin tocar
 *  una línea de lógica.
 *  · FUERA DE ÁMBITO (filas futuras): la escala de ESTRELLAS dibujada
 *    en el HUD (repeat(3 - stN)) es presentación; el texto i18n que
 *    cita números sigue siendo cadena de traducción.
 *  ===================================================================== */
export const CONFIG_MEDALLAS = {
  version: 1,
  estrellas: { bronce: 1, plata: 2, oro: 3 },
  precision: { plata: 70, oro: 85 },
};

/* =====================================================================
 *  r156 · MI PERFIL — DATOS del apartado nuevo (petición del dueño,
 *  diseño PLAN-MI-PERFIL.md): escala de RANGOS por ELO (la del dueño,
 *  tal cual), curva de XP calibrada a su mock (L27 ≈ 5.000), economía
 *  v2 por modalidad y catálogos de PAÍSES (banderas simplificadas),
 *  AVATARES y MARCOS para la tienda. Todo DATO: la lógica sólo lee.
 *  ===================================================================== */

/* Escala de rangos — 21 rangos en 7 familias (dueño). El ELO inicial del
 * juego (1000, CONFIG_DIFICULTAD.elo.inicial) cae en Amateur III, la
 * banda que el dueño define como «punto de partida estándar». */
export const RANGOS_ELO = [
  { es: 'Novato III', en: 'Rookie III', min: 0, max: 799, fam: 'novato', col: '#9aa7b5' },
  { es: 'Novato II', en: 'Rookie II', min: 800, max: 899, fam: 'novato', col: '#9aa7b5' },
  { es: 'Novato I', en: 'Rookie I', min: 900, max: 999, fam: 'novato', col: '#9aa7b5' },
  { es: 'Amateur III', en: 'Amateur III', min: 1000, max: 1099, fam: 'amateur', col: '#6fbf73' },
  { es: 'Amateur II', en: 'Amateur II', min: 1100, max: 1199, fam: 'amateur', col: '#6fbf73' },
  { es: 'Amateur I', en: 'Amateur I', min: 1200, max: 1299, fam: 'amateur', col: '#6fbf73' },
  { es: 'Club III', en: 'Club III', min: 1300, max: 1399, fam: 'club', col: '#4d9de0' },
  { es: 'Club II', en: 'Club II', min: 1400, max: 1499, fam: 'club', col: '#4d9de0' },
  { es: 'Club I', en: 'Club I', min: 1500, max: 1599, fam: 'club', col: '#4d9de0' },
  { es: 'Competidor III', en: 'Contender III', min: 1600, max: 1699, fam: 'competidor', col: '#ff9b43' },
  { es: 'Competidor II', en: 'Contender II', min: 1700, max: 1799, fam: 'competidor', col: '#ff9b43' },
  { es: 'Competidor I', en: 'Contender I', min: 1800, max: 1899, fam: 'competidor', col: '#ff9b43' },
  { es: 'Semiprofesional III', en: 'Semipro III', min: 1900, max: 1999, fam: 'semipro', col: '#b07aff' },
  { es: 'Semiprofesional II', en: 'Semipro II', min: 2000, max: 2099, fam: 'semipro', col: '#b07aff' },
  { es: 'Semiprofesional I', en: 'Semipro I', min: 2100, max: 2199, fam: 'semipro', col: '#b07aff' },
  { es: 'Profesional III', en: 'Professional III', min: 2200, max: 2299, fam: 'profesional', col: '#f2c14e' },
  { es: 'Profesional II', en: 'Professional II', min: 2300, max: 2399, fam: 'profesional', col: '#f2c14e' },
  { es: 'Profesional I', en: 'Professional I', min: 2400, max: 2499, fam: 'profesional', col: '#f2c14e' },
  { es: 'Maestro', en: 'Master', min: 2500, max: 2699, fam: 'maestro', col: '#ff5a2a' },
  { es: 'Gran Maestro', en: 'Grand Master', min: 2700, max: 2899, fam: 'maestro', col: '#ff5a2a' },
  { es: 'Leyenda Olímpica', en: 'Olympic Legend', min: 2900, max: Infinity, fam: 'maestro', col: '#ffd257' },
];

/** Rango de un ELO — búsqueda lineal (21 pasos) sobre la tabla DATO. */
export function rangoDeElo(elo) {
  const e = (typeof elo === 'number' && isFinite(elo) && elo >= 0) ? elo : 1000;
  for (const r of RANGOS_ELO) if (e >= r.min && e <= r.max) return r;
  return RANGOS_ELO[RANGOS_ELO.length - 1];
}

/* Curva de XP — xpPara(n) = base + pend·(n-1)^exp, calibrada al mock del
 * dueño (Nivel 27 pide ≈5.000 XP para subir; verificado: 5.192). */
export const XP_CURVA = { base: 150, pend: 62, exp: 1.35 };
export function xpPara(n) {
  const c = XP_CURVA;
  const nivel = (typeof n === 'number' && n >= 1) ? Math.floor(n) : 1;
  return Math.round(c.base + c.pend * Math.pow(nivel - 1, c.exp));
}
export function xpAcum(n) {   // XP acumulados para LLEGAR al nivel n
  let t = 0;
  for (let i = 1; i < n; i++) t += xpPara(i);
  return t;
}
export function nivelDe(xp) {   // el nivel SIEMPRE se deriva del XP: cero desincronización
  const x = (typeof xp === 'number' && xp > 0) ? xp : 0;
  let n = 1, t = 0;
  while (n < 200 && t + xpPara(n) <= x) { t += xpPara(n); n++; }
  return n;
}

/* v3.7.3-FIN1 · PANTALLA DE FIN DE PARTIDA — LOS NÚMEROS DEL DISEÑO
 * ---------------------------------------------------------------------
 * Arte del dueño (panel.zip → public/assets/ui/FinPartida/): fondo
 * 1024×1024 con copa+cartelón+bandas COCIDAS (idénticas en los 4 PNG) y
 * botones 512×128 con icono horneado (el rótulo lo pinta _mjArtBtn).
 * v3.7.11-FIN2 · REDESIGN según los MOCKUPS del dueño (fase 199):
 *  · MOCKUP_PANEL_PARTIDA.png (1024×1024): el diseño es un CUADRADO que
 *    ocupa la panela C entera — arte + textos sobre las bandas cocidas
 *    ([bandera] nombre | MARCADOR | nombre [bandera] · +N │ +N XP) y los
 *    3 botones AGRUPADOS dentro del cuadrado (antes en las panelas L·R,
 *    fuera del campo de visión del visor: «solo se veía la copa»).
 *  · mockup estadisticas.png (1686×2400): la cartela es una TARJETA
 *    VERTICAL centrada — proporciones medidas píxel a píxel.
 * Todo en fracciones del arte/la tarjeta para que el diseño escale. */
export const FIN1_TUNE = {
  fondoDir: 'assets/ui/FinPartida/',          // base de los 12 PNG
  // Banda grande (cocida): caja REAL con bordes y 666..797 · x 26..1004
  // en el arte 1024 (mide scripts/mide_bandas_fin1.py) — fracciones
  bandaFx: [0.0293, 0.9775],
  bandaFy: [0.6504, 0.7793],
  // Maquetación del mockup del dueño: [bandera] nombre | MARCADOR |
  // nombre [bandera] — SIN avatares en la banda (el mockup los quita)
  scoreF: 0.495,              // fuente del marcador — RENDERIZA ×1,16 (r104
                              // escala el font del menú): 86 px → 100 visibles
  nombreF: 0.287,             // fuente de los nombres (50 → 58 visibles)
  banderaWF: 0.72,            // ancho de bandera / alto de banda
  banderaHF: 0.45,            // alto de bandera / alto de banda
  banderaLF: 0.0615,          // margen izq de la bandera propia / ancho banda
  banderaRF: 0.072,           // margen dcho de la bandera rival / ancho banda
  bandaDyF: 0.02,             // nudge óptico fino (texto centrado en banda)
  scoreTinta: '#ffffff',      // marcador BLANCO (mockup del dueño)
  // Banda pequeña (cocida, iconos moneda/XP y divisor horneados)
  miniFx: [0.2334, 0.8232],
  miniFy: [0.7764, 0.8896],   // caja REAL con bordes (ídem)
  monedaFinFx: 0.3555,        // borde dcho del icono moneda → texto +N
  xpFinFx: 0.6191,            // borde dcho de la insignia XP → texto +N XP
  miniDyF: 0.0,               // mockup: cantidades centradas en su banda
  premioF: 0.30,              // fuente de +N / +N XP (46 → 53 visibles)
  artMargen: 26,              // margen del CUADRADO dentro de la panela C
  // Fila de 3 BOTONES AGRUPADOS dentro del cuadrado (mockup: y 920..1010,
  // x 25..1000 de 1024; Siguiente Juego naranja — arte derivado del azul)
  btnFx: [0.024, 0.977],      // tramo horizontal de la fila / lado del cuadrado
  btnJuntaF: 0.016,           // hueco entre botones / lado del cuadrado
  btnHF: 0.085,               // alto de botón / lado del cuadrado
  btnYF: 0.898,               // top de la fila / lado del cuadrado
  // Cartela de ESTADÍSTICAS — TARJETA VERTICAL del mockup (1686×2400):
  // pala volver + título, 5 franjas horneadas, píldora «Zonas de impacto»
  // y fichas RIVAL (mitad lejana) / TÚ (mitad propia) junto a la mesa
  // v3.10.18-BTN1 fase 219 · RE-MAQUETACIÓN medida del mockup con PIL
  // (informe del dueño: «muy apelotonada · el diseño está montando sobre
  // el botón volver»): la pala volver deja de comerse la 1.ª fila (antes
  // filaY0 0,0553 → icono EN el volver), las 5 filas dejan de solaparse
  // entre sí (paso 0,1376 < icono 0,1495) y mesa/fichas vuelven a la caja
  // del mockup (icono 0,122·paso 0,133·ficha Ø0,112·centros x 0,183).
  cartAF: 0.7025,             // aspecto ancho/alto de la tarjeta (1686/2400)
  cartR: 34,                  // radio de esquina
  filaAF: 0.130,              // diámetro del icono circular / ancho tarjeta
                              // (mockup 205 px / 1686 = 0,1216 + aire de lectura)
  filaXF: 0.0492,             // margen izq del icono / ancho tarjeta
  filaWF: 0.8285,             // ancho del cuerpo de fila / ancho tarjeta
  filaPasoF: 0.1395,          // paso vertical entre filas / ancho tarjeta
                              // (paso > icono: las filas RESPIRAN, antes se
                              // solapaban 11 px)
  filaY0F: 0.0945,            // top de la 1.ª fila / alto tarjeta — DEBAJO de
                              // la pala volver (0,014..0,082 del alto): fin de
                              // «el diseño está montando sobre el volver»
  fTit: 0.0355,               // fuente del título (34.5 → 40 visibles)
  titYF: 0.0459,              // centro vertical del título / alto tarjeta —
                              // ALINEADO con la pala volver (63.5/1384 del
                              // mockup; antes 0,0398 flotaba sobre ella)
  fLab: 25,                   // fuente de la etiqueta (25 → 29 visibles)
  fVal: 30,                   // fuente del valor (30 → 34.8 visibles)
  zonasYF: 0.595,             // top de la píldora «Zonas» / alto tarjeta
  zonasHF: 0.0477,            // alto de la píldora / alto tarjeta
  zonasXF: 0.0688,            // margen izq de la píldora / ancho tarjeta
  zonasWF: 0.8244,            // ancho de la píldora / ancho tarjeta
  mesaXF: 0.5183,             // margen izq de la mesa / ancho tarjeta
  mesaWF: 0.296,              // ancho de la mesa / ancho tarjeta
  mesaAF: 0.612,              // aspecto ancho/alto de la mesa (540/880)
  fichaRF: 0.0558,            // radio del anillo de la ficha / ancho tarjeta
                              // (mockup: anillo Ø 188 px = 0,1116 del ancho)
  fichaXF: 0.1827,            // centro del anillo / ancho tarjeta (mockup 308)
  fichaNombreXF: 0.269,       // arranque del nombre / ancho tarjeta
  fichaNombreF: 0.0247,       // fuente del nombre (24 → 28 visibles)
  heatRad: 30,                // radio del grano de calor (px) — LEGADO (fanfarria)
  heatMax: 600,               // tope de impactos almacenados por partido
  // FASE 221 · MAPA1 (petición del dueño): «en el panel de estadísticas el
  // mapa de calor los puntitos deberían ser más pequeños y cuando unos
  // coinciden encima de otros deberían ir "calentándose", es decir pasado
  // de un tono azulado a un tono cálido llegando al rojo».
  heatRadP: 16,               // radio del grano PEQUEÑO (era 30: «más pequeños»)
  heatCeldasX: 64,            // rejilla de densidad LOCAL de la mini-mesa
  heatCeldasZ: 32,
  heatVecinos: 1.9,           // saturación: n impactos apilados → 1-exp(-n/k)
                              // (1 bote azul-cian · 2-3 verde/amarillo · 5+ rojo)
  // GRADIENTE TÉRMICO continuo (sin escalones): azul oscuro → azul/cian →
  // verde → amarillo → naranja → rojo — «la transición entre colores debe
  // ser progresiva» (spec del mapa de calor del dueño). Compartido por la
  // mini-mesa de la cartela y por el mapa REAL createHeatmapMesa (c08).
  heatTermico: [
    [0.00, [26, 52, 165]],      // azul oscuro (densidad muy baja)
    [0.25, [40, 168, 235]],     // azul / cian (baja)
    [0.50, [58, 200, 92]],      // verde (moderada)
    [0.72, [248, 218, 62]],     // amarillo (alta)
    [0.87, [255, 140, 40]],     // naranja (muy alta)
    [1.00, [235, 44, 34]],      // rojo (máxima)
  ],
  // colores de la cartela (misma voz que las placas del Vestíbulo)
  cartFondo: 'rgba(6,16,38,0.965)',
  cartBorde: 'rgba(73,144,232,0.85)',
  cartTinta: '#e8eaf0',
  cartApag: '#9aa3b2',
  heatCalor: [255, 105, 165], // grano ROSA del mockup (antes naranja)
};

/* XP y MONEDAS por acción (economía CRAZY v2 — PLAN §6-§7, números
 * verificados en scripts/calc_economia_perfil.py). Topes anti-farm. */
export const XP_ACCION = {
  partidoV: 40, partidoD: 12, hardBonus: 10,
  p2pV: 60, p2pD: 18,
  carreraEtapa: 70, champEtapa: 50, champTitulo: 250,
  survBase: 20, survOleada: 3, tut: 100, trainMeta: 15,
};
export const MONEDAS_ACCION = {
  iaV: 25, iaD: 8, hardBonus: 5,
  p2pV: 40, p2pD: 12, p2pTopeDia: 10,
  carreraNueva: 60, carreraRep: 10,
  champEtapa: 40, champTitulo: 300,
  oro: 80, plata: 50, bronce: 30,
  survOleada: 2, survTope: 30, survRecord: 50,
  trainMeta: 20, tut: 50,
  logro: 50,
  /* r241 · ECON1 · TOPES DIARIOS por modo (política anti-farm VISIBLE:
   * el jugador ve «hoy X/N» en cada tile del hub y en MI PERFIL › ECONOMÍA;
   * al llegar al tope se sigue jugando SIN monedas y el tile lo dice).
   * Unidades = ACCIONES pagadas al día (partidos, oleadas, premios), no
   * monedas — el tope GLOBAL de monedas del día vive en ECONOMIA.topeDia.
   * Los logros (lista finita de ACHIEVEMENTS) no llevan tope propio: su
   * auto-tope es la propia lista, pero SÍ suman al global. Balance: la
   * doctrina de scripts/calc_economia_perfil.py (sesión casual ≈ 196)
   * deja el global en ~2 sesiones buenas; los topes por modo lo reparten. */
  iaTopeDia: 12,          // partidos IA puntuados al día (V/D)
  survOleadasDia: 60,     // oleadas pagadas al día (2 monedas/oleada)
  champEtapasDia: 8,      // premios de etapa/campeonato al día
  champTituloDia: 1,      // coronaciones pagadas al día (anti re-juego fácil)
  carreraEtapasDia: 3,    // etapas de carrera pagadas al día (nueva o rep)
  trainMetasDia: 5,       // metas de entrenamiento pagadas al día
  /* fase 279 · REPARTO (dueño: «evitar que todas se sumen en alguna de
   * las pruebas que resulte más fácil»): cada PRUEBA distinta paga como
   * máximo su sub-tope diario de metas — la cuota del modo (5) sólo se
   * agota entera jugando pruebas distintas; repetir la más fácil deja de
   * pagar al llegar a su cuota (se sigue entrenando SIN monedas). */
  trainMetasPruebaDia: 1, // metas pagadas al día por CADA prueba (sub-tope)
  retoTopeDia: 1,         // el reto del día ya pagaba 1 vez (ahora es dato)
};

/* r241 · ECON1 · POLÍTICA GLOBAL de la economía del juego (una fila, un
 * número, visible en MI PERFIL › ECONOMÍA y en el aviso de tope). Al
 * alcanzarlo TODOS los modos dejan de dar monedas ese día natural (la
 * fecha local manda, mismo patrón que p2pDia) sin bloquear el juego. */
export const ECONOMIA = { topeDia: 400 };

/* r241 · ECON1 · LAS FILAS DEL PANEL y de los tiles: cada modo/prueba del
 * hub con su acción de cobro, su tope diario y sus textos. El panel MI
 * PERFIL › ECONOMÍA pinta esta lista (data-driven: añadir un modo aquí lo
 * añade al panel y a los subtítulos del hub sin tocar pintores). `tile` =
 * id del rect de la rejilla JUGAR/MULTI cuya subtítulo lleva «hoy X/N»
 * (null = solo panel: premios sin tile propio). `cap` = clave del tope en
 * MONEDAS_ACCION (null = sin tope diario). */
export const ECONOMIA_MODOS = [
  { id: 'ia',      tile: 'start',        ek: 'eco_m_ia',      cap: 'iaTopeDia',        acc: 'ia' },
  { id: 'p2p1',    tile: 'mjnorm',       ek: 'eco_m_p2p',     cap: 'p2pTopeDia',       acc: 'p2p' },
  { id: 'p2p2',    tile: 'mjduel',       ek: 'eco_m_p2p',     cap: 'p2pTopeDia',       acc: 'p2p' },
  { id: 'carrera', tile: 'carrera:abre', ek: 'eco_m_carrera', cap: 'carreraEtapasDia', acc: 'carrera' },
  { id: 'champ',   tile: null,           ek: 'eco_m_champ',   cap: 'champEtapasDia',   acc: 'champ' },
  { id: 'champT',  tile: null,           ek: 'eco_m_champT',  cap: 'champTituloDia',   acc: 'champT' },
  { id: 'surv',    tile: 'survgo',       ek: 'eco_m_surv',    cap: 'survOleadasDia',   acc: 'surv' },
  { id: 'train',   tile: 'traingo',      ek: 'eco_m_train',   cap: 'trainMetasDia',    acc: 'train',
    subCap: 'trainMetasPruebaDia' },
  { id: 'reto',    tile: 'page:desafio', ek: 'eco_m_reto',    cap: 'retoTopeDia',      acc: 'reto' },
  { id: 'tut',     tile: 'tut:go',       ek: 'eco_m_tut',     cap: null,               acc: 'tut' },
  { id: 'logro',   tile: null,           ek: 'eco_m_logro',   cap: null,               acc: 'logro' },
];

/* PAÍSES — 64 prioritarios + nombres es/en. La BANDERA se dibuja
 * proceduralmente (f: franjas 'h'/'v' + un extra x) — cero descargas y
 * estilo coherente con el juego (los emoji de bandera NO renderizan en
 * Quest 3). id = ISO-2 (pp_perfil.pais valida contra esta tabla). */
export const PAISES = [
  { id: 'ES', es: 'España', en: 'Spain', f: { t: 'h', c: ['#AA1519', '#F1BF00', '#AA1519'] } },
  { id: 'MX', es: 'México', en: 'Mexico', f: { t: 'v', c: ['#006847', '#FFFFFF', '#CE1126'], x: { k: 'circ', col: '#8C6F3D' } } },
  { id: 'GT', es: 'Guatemala', en: 'Guatemala', f: { t: 'v', c: ['#4997D0', '#FFFFFF', '#4997D0'] } },
  { id: 'HN', es: 'Honduras', en: 'Honduras', f: { t: 'h', c: ['#0073CF', '#FFFFFF', '#0073CF'] } },
  { id: 'SV', es: 'El Salvador', en: 'El Salvador', f: { t: 'h', c: ['#0F47AF', '#FFFFFF', '#0F47AF'] } },
  { id: 'NI', es: 'Nicaragua', en: 'Nicaragua', f: { t: 'h', c: ['#0067C6', '#FFFFFF', '#0067C6'], x: { k: 'circ', col: '#B8860B' } } },
  { id: 'CR', es: 'Costa Rica', en: 'Costa Rica', f: { t: 'h', c: ['#002B7F', '#FFFFFF', '#CE1126', '#FFFFFF', '#002B7F'] } },
  { id: 'PA', es: 'Panamá', en: 'Panama', f: { t: 'h', c: ['#FFFFFF', '#005293'], x: { k: 'sq', col: '#CE1126' } } },
  { id: 'CU', es: 'Cuba', en: 'Cuba', f: { t: 'h', c: ['#002A8F', '#FFFFFF', '#002A8F', '#FFFFFF', '#002A8F'], x: { k: 'sq', col: '#CE1126' } } },
  { id: 'DO', es: 'Rep. Dominicana', en: 'Dominican Republic', f: { t: 'h', c: ['#002D62', '#FFFFFF', '#002D62'], x: { k: 'cruz', col: '#CE1126' } } },
  { id: 'PR', es: 'Puerto Rico', en: 'Puerto Rico', f: { t: 'h', c: ['#ED0000', '#FFFFFF', '#ED0000', '#FFFFFF', '#ED0000'], x: { k: 'sq', col: '#0050F0' } } },
  { id: 'CO', es: 'Colombia', en: 'Colombia', f: { t: 'h', c: ['#FCD116', '#003893', '#CE1126'] } },
  { id: 'VE', es: 'Venezuela', en: 'Venezuela', f: { t: 'h', c: ['#FFCC00', '#00247D', '#CF142B'], x: { k: 'circ', col: '#FFCC00' } } },
  { id: 'EC', es: 'Ecuador', en: 'Ecuador', f: { t: 'h', c: ['#FFDD00', '#034EA0', '#ED1C24'] } },
  { id: 'PE', es: 'Perú', en: 'Peru', f: { t: 'v', c: ['#D91023', '#FFFFFF', '#D91023'] } },
  { id: 'BO', es: 'Bolivia', en: 'Bolivia', f: { t: 'h', c: ['#D52B1E', '#F9E300', '#007934'] } },
  { id: 'BR', es: 'Brasil', en: 'Brazil', f: { t: 'h', c: ['#009739'], x: { k: 'circ', col: '#FFDF00' } } },
  { id: 'PY', es: 'Paraguay', en: 'Paraguay', f: { t: 'h', c: ['#D81E05', '#FFFFFF', '#0038A8'], x: { k: 'circ', col: '#B8860B' } } },
  { id: 'UY', es: 'Uruguay', en: 'Uruguay', f: { t: 'h', c: ['#FFFFFF', '#0038A8', '#FFFFFF', '#0038A8'], x: { k: 'sq', col: '#FFFFFF' } } },
  { id: 'AR', es: 'Argentina', en: 'Argentina', f: { t: 'h', c: ['#74ACDF', '#FFFFFF', '#74ACDF'], x: { k: 'circ', col: '#F6B40E' } } },
  { id: 'CL', es: 'Chile', en: 'Chile', f: { t: 'h', c: ['#FFFFFF', '#D52B1E'], x: { k: 'sq', col: '#0039A6' } } },
  { id: 'US', es: 'Estados Unidos', en: 'United States', f: { t: 'h', c: ['#B31942', '#FFFFFF', '#B31942', '#FFFFFF', '#B31942', '#FFFFFF', '#B31942'], x: { k: 'sq', col: '#0A3161' } } },
  { id: 'CA', es: 'Canadá', en: 'Canada', f: { t: 'v', c: ['#D80621', '#FFFFFF', '#D80621'] } },
  { id: 'GB', es: 'Reino Unido', en: 'United Kingdom', f: { t: 'h', c: ['#00247D'], x: { k: 'cruz', col: '#CF142B' } } },
  { id: 'IE', es: 'Irlanda', en: 'Ireland', f: { t: 'v', c: ['#169B62', '#FFFFFF', '#FF883E'] } },
  { id: 'FR', es: 'Francia', en: 'France', f: { t: 'v', c: ['#002395', '#FFFFFF', '#ED2939'] } },
  { id: 'DE', es: 'Alemania', en: 'Germany', f: { t: 'h', c: ['#000000', '#DD0000', '#FFCE00'] } },
  { id: 'IT', es: 'Italia', en: 'Italy', f: { t: 'v', c: ['#008C45', '#F4F5F0', '#CD212A'] } },
  { id: 'PT', es: 'Portugal', en: 'Portugal', f: { t: 'v', c: ['#046A38', '#DA291C'], x: { k: 'circ', col: '#FFE900' } } },
  { id: 'NL', es: 'Países Bajos', en: 'Netherlands', f: { t: 'h', c: ['#AE1C28', '#FFFFFF', '#21468B'] } },
  { id: 'BE', es: 'Bélgica', en: 'Belgium', f: { t: 'v', c: ['#000000', '#FDDA24', '#EF3340'] } },
  { id: 'CH', es: 'Suiza', en: 'Switzerland', f: { t: 'h', c: ['#FF0000'], x: { k: 'cruz', col: '#FFFFFF' } } },
  { id: 'AT', es: 'Austria', en: 'Austria', f: { t: 'h', c: ['#ED2939', '#FFFFFF', '#ED2939'] } },
  { id: 'PL', es: 'Polonia', en: 'Poland', f: { t: 'h', c: ['#FFFFFF', '#DC143C'] } },
  { id: 'CZ', es: 'Chequia', en: 'Czechia', f: { t: 'h', c: ['#FFFFFF', '#D7141A'] } },
  { id: 'SE', es: 'Suecia', en: 'Sweden', f: { t: 'h', c: ['#006AA7'], x: { k: 'cruz', col: '#FECC00' } } },
  { id: 'NO', es: 'Noruega', en: 'Norway', f: { t: 'h', c: ['#BA0C2F'], x: { k: 'cruz', col: '#FFFFFF' } } },
  { id: 'DK', es: 'Dinamarca', en: 'Denmark', f: { t: 'h', c: ['#C8102E'], x: { k: 'cruz', col: '#FFFFFF' } } },
  { id: 'FI', es: 'Finlandia', en: 'Finland', f: { t: 'h', c: ['#FFFFFF'], x: { k: 'cruz', col: '#002F6C' } } },
  { id: 'GR', es: 'Grecia', en: 'Greece', f: { t: 'h', c: ['#0D5EAF', '#FFFFFF', '#0D5EAF', '#FFFFFF', '#0D5EAF'], x: { k: 'sq', col: '#0D5EAF' } } },
  { id: 'RU', es: 'Rusia', en: 'Russia', f: { t: 'h', c: ['#FFFFFF', '#0039A6', '#D52B1E'] } },
  { id: 'UA', es: 'Ucrania', en: 'Ukraine', f: { t: 'h', c: ['#005BBB', '#FFD500'] } },
  { id: 'TR', es: 'Turquía', en: 'Turkey', f: { t: 'h', c: ['#FF0000'], x: { k: 'circ', col: '#FFFFFF' } } },
  { id: 'IL', es: 'Israel', en: 'Israel', f: { t: 'h', c: ['#0038B8', '#FFFFFF', '#0038B8'] } },
  { id: 'SA', es: 'Arabia Saudita', en: 'Saudi Arabia', f: { t: 'h', c: ['#006C35'] } },
  { id: 'AE', es: 'Emiratos Árabes', en: 'United Arab Emirates', f: { t: 'v', c: ['#CE1126', '#00732F', '#FFFFFF', '#000000'] } },
  { id: 'EG', es: 'Egipto', en: 'Egypt', f: { t: 'h', c: ['#CE1126', '#FFFFFF', '#000000'] } },
  { id: 'MA', es: 'Marruecos', en: 'Morocco', f: { t: 'h', c: ['#C1272D'], x: { k: 'circ', col: '#006233' } } },
  { id: 'NG', es: 'Nigeria', en: 'Nigeria', f: { t: 'v', c: ['#008751', '#FFFFFF', '#008751'] } },
  { id: 'ZA', es: 'Sudáfrica', en: 'South Africa', f: { t: 'h', c: ['#007A4D', '#FFB612', '#DE3831', '#002395'] } },
  { id: 'IN', es: 'India', en: 'India', f: { t: 'h', c: ['#FF9933', '#FFFFFF', '#138808'], x: { k: 'circ', col: '#000080' } } },
  { id: 'PK', es: 'Pakistán', en: 'Pakistan', f: { t: 'h', c: ['#01411C'], x: { k: 'circ', col: '#FFFFFF' } } },
  { id: 'JP', es: 'Japón', en: 'Japan', f: { t: 'h', c: ['#FFFFFF'], x: { k: 'circ', col: '#BC002D' } } },
  { id: 'KR', es: 'Corea del Sur', en: 'South Korea', f: { t: 'h', c: ['#FFFFFF'], x: { k: 'circ', col: '#CD2E3A' } } },
  { id: 'CN', es: 'China', en: 'China', f: { t: 'h', c: ['#DE2910'], x: { k: 'circ', col: '#FFDE00' } } },
  { id: 'TW', es: 'Taiwán', en: 'Taiwan', f: { t: 'h', c: ['#FE0000'], x: { k: 'sq', col: '#000095' } } },
  { id: 'TH', es: 'Tailandia', en: 'Thailand', f: { t: 'h', c: ['#A51931', '#F4F5F0', '#2D2A4A', '#F4F5F0', '#A51931'] } },
  { id: 'VN', es: 'Vietnam', en: 'Vietnam', f: { t: 'h', c: ['#DA251D'], x: { k: 'circ', col: '#FFFF00' } } },
  { id: 'PH', es: 'Filipinas', en: 'Philippines', f: { t: 'h', c: ['#0038A8', '#CE1126'], x: { k: 'sq', col: '#FFFFFF' } } },
  { id: 'ID', es: 'Indonesia', en: 'Indonesia', f: { t: 'h', c: ['#CE1126', '#FFFFFF'] } },
  { id: 'MY', es: 'Malasia', en: 'Malaysia', f: { t: 'h', c: ['#CC0001', '#FFFFFF', '#CC0001', '#FFFFFF'], x: { k: 'sq', col: '#010066' } } },
  { id: 'SG', es: 'Singapur', en: 'Singapore', f: { t: 'h', c: ['#EF3340', '#FFFFFF'] } },
  { id: 'AU', es: 'Australia', en: 'Australia', f: { t: 'h', c: ['#012169'], x: { k: 'circ', col: '#FFFFFF' } } },
  { id: 'NZ', es: 'Nueva Zelanda', en: 'New Zealand', f: { t: 'h', c: ['#012169'], x: { k: 'circ', col: '#CC142B' } } },
];
export function paisDe(id) {
  return PAISES.find((p) => p.id === id) || null;
}

/* AVATARES — 20 bustos PROCEDURALES (canvas): 10 formas base + variantes
 * de color. coste=null → por defecto o desbloqueo; lock: 'logro:<key>'
 * (CONFIG_LOGROS) o 'elo:<min>'. El default SIEMPRE existe. */
/* r174 · AVATARES — ARTE DEL DUEÑO (am.zip): 24 bustos de jugadores
 * (public/assets/ui/Avatares/b0-b23.png) que SUSTITUYEN a los bustos
 * procedurales. img = fichero del arte; el pintador (c08) lo dibuja
 * dentro del anillo y el busto geométrico queda como respaldo mientras
 * carga. El catálogo CRECE: nuevas entregas del dueño se añaden aquí.
 * El default (coste null y sin candado) es el robot b0. */
export const AVATARES = [
  { id: 'robot', es: 'Robot', en: 'Robot', coste: null, lock: null, img: 'b0.png' },
  { id: 'as', es: 'El As', en: 'The Ace', coste: 250, lock: null, img: 'b1.png' },
  { id: 'promesa', es: 'La Promesa', en: 'The Prospect', coste: 250, lock: null, img: 'b2.png' },
  { id: 'gafas', es: 'Gafas', en: 'Shades', coste: 250, lock: null, img: 'b3.png' },
  { id: 'visera', es: 'La Visera', en: 'The Visor', coste: 250, lock: null, img: 'b4.png' },
  { id: 'veterano', es: 'El Veterano', en: 'The Veteran', coste: 300, lock: null, img: 'b5.png' },
  { id: 'sonrisas', es: 'El Sonrisas', en: 'Smiley', coste: 300, lock: null, img: 'b6.png' },
  { id: 'hielo', es: 'Hielo', en: 'Frost', coste: 300, lock: null, img: 'b7.png' },
  { id: 'rosa', es: 'Rosa', en: 'Pink', coste: 350, lock: null, img: 'b8.png' },
  { id: 'clasico', es: 'Clásico', en: 'Classic', coste: 350, lock: null, img: 'b9.png' },
  { id: 'veloz', es: 'La Veloz', en: 'Swift', coste: 350, lock: 'logro:gigante', img: 'b10.png' },
  { id: 'tranquilo', es: 'El Tranquilo', en: 'Chill', coste: 550, lock: null, img: 'b11.png' },
  { id: 'jefa', es: 'La Jefa', en: 'The Boss', coste: 550, lock: null, img: 'b12.png' },
  { id: 'rayo', es: 'El Rayo', en: 'Lightning', coste: 550, lock: 'logro:racha3', img: 'b13.png' },
  { id: 'foco', es: 'Foco', en: 'Focus', coste: 800, lock: null, img: 'b14.png' },
  { id: 'barba', es: 'Barba Verde', en: 'Green Beard', coste: 800, lock: null, img: 'b15.png' },
  { id: 'picara', es: 'Pícara', en: 'Sly', coste: 800, lock: 'logro:maraton', img: 'b16.png' },
  { id: 'intocable', es: 'El Intocable', en: 'Untouchable', coste: 1000, lock: null, img: 'b17.png' },
  { id: 'profe', es: 'El Profe', en: 'The Geek', coste: 1000, lock: null, img: 'b18.png' },
  { id: 'sol', es: 'Sol', en: 'Sunny', coste: 1000, lock: null, img: 'b19.png' },
  { id: 'maestro', es: 'El Maestro', en: 'The Master', coste: 1200, lock: null, img: 'b20.png' },
  { id: 'novata', es: 'Novata', en: 'Rookie', coste: 1400, lock: null, img: 'b21.png' },
  { id: 'zen', es: 'Zen', en: 'Zen', coste: 1600, lock: 'elo:1500', img: 'b22.png' },
  { id: 'nordico', es: 'Nórdico', en: 'Norse', coste: 2000, lock: null, img: 'b23.png' },
];
export function avatarDe(id) {
  return AVATARES.find((a) => a.id === id) || AVATARES[0];
}

/* r174 · MARCOS — ARTE DEL DUEÑO (am.zip): 20 anillos
 * (public/assets/ui/Marcos/m1-m20.png) que sustituyen a los anillos
 * procedurales. esp se conserva: es lo que usa fitR (c08) para encajar
 * el anillo dentro del círculo del arte del marcador. */
export const MARCOS = [
  { id: 'bronce', es: 'Bronce', en: 'Bronze', coste: null, lock: null, esp: 5, img: 'm1.png' },
  { id: 'magenta', es: 'Magenta', en: 'Magenta', coste: 150, lock: null, esp: 5, img: 'm2.png' },
  { id: 'acero', es: 'Acero', en: 'Steel', coste: 150, lock: null, esp: 5, img: 'm3.png' },
  { id: 'jade', es: 'Jade', en: 'Jade', coste: 300, lock: null, esp: 5, img: 'm4.png' },
  { id: 'coral', es: 'Coral', en: 'Coral', coste: 300, lock: null, esp: 5, img: 'm5.png' },
  { id: 'titanio', es: 'Titanio', en: 'Titanium', coste: 400, lock: null, esp: 6, img: 'm6.png' },
  { id: 'oro', es: 'Oro', en: 'Gold', coste: 400, lock: null, esp: 6, img: 'm7.png' },
  { id: 'deportivo', es: 'Deportivo', en: 'Sport', coste: 500, lock: null, esp: 6, img: 'm8.png' },
  { id: 'cenit', es: 'Cenit', en: 'Zenith', coste: 700, lock: null, esp: 6, img: 'm9.png' },
  { id: 'neon', es: 'Neón', en: 'Neon', coste: 700, lock: 'logro:aces10', esp: 6, img: 'm10.png' },
  { id: 'ambar', es: 'Ámbar', en: 'Amber', coste: 800, lock: null, esp: 7, img: 'm11.png' },
  { id: 'artico', es: 'Ártico', en: 'Arctic', coste: 800, lock: null, esp: 7, img: 'm12.png' },
  { id: 'plasma', es: 'Plasma', en: 'Plasma', coste: 1000, lock: null, esp: 7, img: 'm13.png' },
  { id: 'estelar', es: 'Estelar', en: 'Starlight', coste: 1000, lock: 'logro:gigante', esp: 7, img: 'm14.png' },
  { id: 'campeon', es: 'Campeón', en: 'Champion', coste: 1400, lock: 'logro:racha3', esp: 8, img: 'm15.png' },
  { id: 'fuego', es: 'Fuego', en: 'Fire', coste: 1400, lock: 'logro:maraton', esp: 8, img: 'm16.png' },
  { id: 'gema', es: 'Gema', en: 'Gem', coste: 1600, lock: 'elo:1900', esp: 8, img: 'm17.png' },
  { id: 'laurel', es: 'Laurel', en: 'Laurel', coste: 2000, lock: 'logro:or5', esp: 9, img: 'm18.png' },
  { id: 'sigilo', es: 'Sigilo', en: 'Stealth', coste: 2000, lock: 'elo:1500', esp: 9, img: 'm19.png' },
  { id: 'imperial', es: 'Imperial', en: 'Imperial', coste: 2400, lock: 'elo:2500', esp: 9, img: 'm20.png' },
];
export function marcoDe(id) {
  return MARCOS.find((m) => m.id === id) || MARCOS[0];
}

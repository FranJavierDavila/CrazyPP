/* ============================================================================
 *  POC6 · fase 353 (módulo v41) · RONDA 6 DEL CASCO — «LA PÓCIMA» + DUELO DE
 *  MAGIA
 *  ----------------------------------------------------------------------------
 *  Encargo del dueño tras probar 3.19.27-POC5 — 8 bloques:
 *   1. SUBIDA DEL CONJUNTO wizard + recetario + temporizador (RECETA.wizLiftY
 *      0.90 m, la base del wizard cae en la línea roja de la captura); el rect
 *      de impacto de la barita y el anclaje del pergamino suben con él.
 *   2. FRASCOS DE CRISTAL + INGREDIENTES SIEMPRE DE FRENTE: billboard por
 *      frame (guiñada hacia la cámara) — visión frontal desde cualquier
 *      postura.
 *   3. NÚMEROS x/N ENCIMA de cada cuadrado (fuera del marco, plaquita propia)
 *      — el número ya no tapa nunca el ingrediente.
 *   4. INGREDIENTE CAZADO vuela a SU HUECO del recetario (no al caldero) y al
 *      llegar DESAPARECE con DESTELLO + campanilla.
 *   5. INGREDIENTE COMPLETADO queda TAPADO en el recetario (tapa de madera
 *      con sello verde) y desde su hueco salen TANTAS COPIAS como unidades
 *      conseguidas, en parábola hacia el caldero con ESTELA DE COLOR; cada
 *      llegada SACUDE el caldero (visible).
 *   6. PERGAMINO: el icono del anunciado SIEMPRE por delante (renderOrder
 *      explícito — nunca vuelve a quedar detrás del arte del wizard).
 *   7. RITMO: las bolas salen del caldero con MÁS VELOCIDAD (vuelo 1.25 →
 *      0.85 s) y MÁS CADENCIA (burbuja 0.5 → 0.3 s · reciclaje 0.35 → 0.08 s);
 *      al golpear una bola la siguiente YA está saliendo (pre-burbuja en la
 *      boca mientras la bola volada viaja) y la bola es GOLPEABLE EN TODO
 *      MOMENTO — el vuelo burbuja→mesa se barrido contra la pala (ya no la
 *      atraviesa).
 *   8. DUELO DE MAGIA (el sumun de la etapa): disparar al wizard lo enfada el
 *      66 % de las veces (duelProb) — su pergamino muestra maldicion.png, su
 *      imagen se desvanece con VELO MORADO y aparece amenaza.png lanzando el
 *      VÓRTICE energia.png desde la piedra de su báculo: crece acercándose
 *      LENTO a la cabeza, gira rápido SIEMPRE de cara y sólo se frena a
 *      disparos de barita (5 impactos = explosión morada con fragmentos en
 *      todas direcciones; cada impacto lo empuja atrás, lo desvía lateral y
 *      lo achica). Si llega a la cara: PANTALLA VIOLETA un instante y NOS
 *      ROBA un ingrediente (sale del caldero, levita grande 2 s, vuela a su
 *      hueco y pone su contador a 0 — vuelve a frascos y pergamino). El 33 %
 *      restante se comporta como hasta ahora (cambia el pergamino). Al
 *      terminar, wizard vuelve a wizard_receta.png. Sonido y VFX por capas.
 *  ============================================================================
 *  POC5 · fase 352 (módulo v40) · RONDA 5 DEL CASCO — «LA PÓCIMA» pulida
 *  ----------------------------------------------------------------------------
 *  Informe del dueño tras probar 3.19.26-POC4 — 8 curas, punto por punto:
 *   1. DISPARO DE LA BARITA EN LA PUNTA REAL · CAUSA RAÍZ MEDIBLE: el EJE
 *      LARGO del GLB es el X LOCAL del root (1.586 vs 0.20/0.25 — medido con
 *      los 19.625 vértices del mallado); el −Z del root es el eje CRUZADO.
 *      El antiguo rayo `(0,0,-1)·quaternion del root` disparaba
 *      PERPENDICULAR a la garra (~90°) — el cometa se veía DE LADO, «a algo
 *      más de 1 metro hacia nuestra derecha». Ahora el rayo nace en la GARRA
 *      real (extremo del eje largo + 4 cm) y va por el eje punta−cola; todo
 *      (rayo, cometa, fogonazo, poofs) pasa a ESPACIO RIG — g.rig es el
 *      espacio del juego (wizard/plano z −7.42 incluido), así el disparo
 *      cuadra aunque el rig lleve transform (hall→campeonato). Lo mismo en
 *      la etapa 4 (línea guía realineada al eje real).
 *   2. GOLPEO RECTO Y CONTROLABLE (como el asedio del Oeste): fuera el
 *      asistente de puntería que CURVABA la trayectoria hacia el frasco
 *      (atracción 1.8/38° — «trayectorias curvas muy raras») y fuera la
 *      reescritura por componentes (vz forzado −4.2..−8.8, vy recalculado).
 *      El impulso del núcleo manda DIRECCIÓN y FUERZA completas; sólo se
 *      acota el MÓDULO de forma UNIFORME (misma dirección exacta: hitVMin
 *      4.3 / hitVMax 9.5). El jugador controla el envío en todo momento.
 *   3. NÚMEROS x/N PERFECTAMENTE CENTRADOS SOBRE CADA CUADRADO: medición PIL
 *      real de receta.png — los 9 marcos viven en x 48+104k..140+104k
 *      (centros 94/197.5/301.5/410/514/618/721/825/929.5; POC4 los pintaba
 *      en 137+105k = ~44 px A LA DERECHA, el desplazamiento del dueño). El
 *      contador se dibuja DENTRO del marco, centrado (y 222), sobre una
 *      plaquita oscura para leerse sobre cualquier arte.
 *   4. FRASCOS MÁS ELEVADOS: nacían hundidos ~7 cm en el tablero dibujado
 *      de la mesita (baseY top+0.23 con el cristal llegando a top−0.24).
 *      Ahora jarYOff 0.30 — el cristal APOYA sobre la tapa dibujada.
 *   5. HUMILLO BLANCO REALISTA: fuera el puff de sprite único — humo de
 *      VERDADERAS volutas (textura de nubes fractal nueva _texPuf, 10
 *      puffs con turbulencia, rotación y campana de opacidad) en el frasco
 *      roto y en la boca del caldero cuando entra el ingrediente.
 *   6. FALLO = NIEBLA VERDOSA PROGRESIVA (no cortina negra): velo pegado A
 *      LA CARA (sigue la pose de la cámara cada frame) que nace apenas
 *      visible, se espesa hasta casi no dejar ver (~5 s) y se disipa; 16
 *      volutas grandes con la misma textura de nubes, paleta verdosa de
 *      pócima, render encima de todo.
 *   7. LÓGICA LIMPIA: los frascos SOLO traen ingredientes PENDIENTES de la
 *      receta (45 % el anunciado, 55 % otro pendiente) — fuera el 25 %
 *      «cualquiera de los 9» que metía ingredientes fuera de receta o YA
 *      COMPLETOS (romperlos daba fallo «sin sentido»). Acierto = bote del
 *      ingrediente del pergamino → cuenta en el marcador (receta_ok x/N).
 *   8. INGREDIENTE COMPLETADO DESAPARECE PARA SIEMPRE: al llegar x/N, sus
 *      frascos vivos se desvanecen al instante y NUNCA vuelve a aparecer
 *      ni en el pergamino del wizard (ya era así) ni dentro de los frascos.
 *  ============================================================================
 *  POC4 · fase 351 (módulo v39) · RONDA 4 DEL CASCO — «LA PÓCIMA» DEFINITIVA
 *  ----------------------------------------------------------------------------
 *  Informe del dueño tras probar 3.19.25-POC3 — 9 curas, punto por punto:
 *   1. WIZARD SOBRE LA PARED DEL FONDO (mockup): el sprite deja de flotar
 *      entre las mesitas (z −4.78) y se monta EN el mural fondo.png (z −7.42),
 *      centrado, grande (1.73×1.9 m); el recetario sube a y 2.42 para no
 *      taparle la cabeza; el icono del ingrediente anunciado vive en SU
 *      pergamino; el impacto de la barita se juzga contra el plano del muro.
 *   2. SIN CRONO DUPLICADO: fuera la píldora dedicada de POC3 — el reloj
 *      único es el del RECETARIO (encima de la receta, como el mockup),
 *      agrandado a píldora 320 px/dígitos 54 px con pulso rojo en los 20 s.
 *   3. NÚMEROS x/N BAJADOS Y CENTRADOS: los contadores quedaban sobre el
 *      borde rasgado del pergamino (se veían cortados) y desplazados a la
 *      izquierda de cada marco (medidos con PIL: centros 137+105k, banda
 *      limpia y 147..176 del canvas) → y 132→160, font 30→28, cx centrado.
 *   4. VARITA SIEMPRE EN LA MANO LIBRE (y dispara): el montaje era de UNA
 *      sola vez al empezar; al CAMBIAR LA PALA DE MANO la barita se quedaba
 *      en la mano vieja (¡junto a la pala!) y la otra mano vacía. Ahora
 *      _wandSync() por frame: si la pala cambia de mano, la barita se
 *      recoloca a la otra AL INSTANTE; reintento espaciado si el GLB o la
 *      sesión XR llegan tarde; gatillo por DOS espacios (targetRay + grip)
 *      además de serveTrigger.
 *   5. LÓGICA DE ACIERTO del pergamino: el mago SIEMPRE marca un ingrediente
 *      con unidades pendientes (fuera la «confusión» de mostrar uno completo,
 *      que hacía que romper el bote del pergamino diera FALLO). Romper el
 *      bote del ingrediente marcado = ACIERTO (humillo blanco pequeño en el
 *      frasco + el ingrediente vuela al caldero y entra con puff blanco);
 *      cualquier otro bote = FALLO (cortina negra que tapa la visión 5 s).
 *   6. GOLPEO COMO EL ASEDIO DEL OESTE: el lanzamiento FIJO (vz −5.0, vy
 *      +2.8) manda la bola siempre igual y mataba el swing. Ahora el impulso
 *      del núcleo (la velocidad real de la pala) MANDA dirección y fuerza,
 *      acotada a un arco que llega a los frascos (vz −4.2..−8.8, lift
 *      acompañado 2.2..4.3, tope de smash 9.5) + ASISTENTE DE PUNTERÍA
 *      fuerte hacia el frasco anunciado (como las dianas del Oeste:
 *      atracción 0.5→1.8, ángulo 20→38°).
 *   7. PALA Y BARITA EN MANOS DISTINTAS SIEMPRE (cubierto por 4).
 *   8. PARDES INVISIBLES FUERA — FRASCOS LATERALES ALCANZABLES: el core
 *      rebota la bola en las paredes de sala (roomHalfX ±3.05 — el mismo
 *      bug que el asedio del Oeste curó con ball.ignoreWalls) y los frascos
 *      viven en x ±3.5. Ahora la prueba juega SIN muros de sala (se restaura
 *      al salir), sin los topes propios ±5.5/z −9, |x|>4.6→5.2 al perder y
 *      SIN rebote invisible del tapa de las mesitas en la columna del frasco
 *      (el hueco deja que la bola se/meta a bucear) + radio de frasco
 *      0.36→0.42.
 *   9. La etapa 2 queda CERRADA de una vez por todas (ronda 4).
 *  ============================================================================
/* ============================================================================
 *  MAGIA3 · fase 348 (módulo v37 · MAGIA3b) · ETAPA 2 REDISEÑADA — «LA PÓCIMA»
 *  ----------------------------------------------------------------------------
 *  Encargo del dueño (elementos.zip con mockup.jpg): rediseño COMPLETO de la
 *  etapa 2 del campeonato de la Magia con SUS artefactos nuevos (GLB + PNG en
 *  championships/magia/assets/pocima/). Mecánicas del dueño, punto por punto:
 *   · RELOJ de 4 minutos (240 s) — se gana al completar la pócima antes de
 *     que acabe; ALERTA SONORA en los 20 s finales (pitido por segundo).
 *   · RECETA de SIEMPRE 12 unidades repartidas al azar entre los 9
 *     ingredientes (i1..i9); los que no tocan quedan en 0. El banner
 *     (receta.png) muestra sobre cada marco «x/N» (x = conseguidos de ese
 *     ingrediente) + el TEMPORIZADOR encima (mockup).
 *   · GRAN CALDERO (caldero_magico.glb) delante del jugador: las bolas de
 *     ping-pong salen de él como BURBUJAS y quedan BOTANDO en la mesa de
 *     madera (mesa_madera.glb) que el jugador tiene justo delante, pendientes
 *     de ser golpeadas con la raqueta; tras cada golpeo sale otra burbuja.
 *   · 5 MESITAS (mesita.png) repartidas al frente (~4 m). Los FRASCOS
 *     (frasco.png) aparecen aleatorios sobre ellas, SIEMPRE emparejados con
 *     1 ingrediente aleatorio (i1..i9 recortado DETRÁS del frasco, como si
 *     estuviera dentro); MÁXIMO 2 frascos visibles, presentes ~5 s, luego
 *     desaparecen y salen en otra mesa.
 *   · WIZARD (wizard_receta.png) detrás de las mesas, al centro, con su
 *     pergamino marcando el ingrediente que toca coger del siguiente frasco;
 *     SOLO muestra ingredientes necesarios de la receta, pero puede mostrar
 *     uno YA COMPLETO (x=N) — el disparo mágico de la BARITA (barita_magica.
 *     glb, mano libre, gatillo) le obliga a escoger otro válido. Al recibir
 *     el impacto muestra wizard_alcanzado.png durante 2 s.
 *   · Acierto con la bola: el frasco SE ROMPE, el ingrediente sale volando
 *     hasta el caldero, cortina de humo claro que se disipa rápido y el
 *     contador x/N sube; el mago SE ENFADA (enfado.mp3). Fallo: el frasco
 *     también se rompe, pero la cortina de humo OSCURA dificulta la visión
 *     5 s (penalización) y el mago SE RÍE BURLONAMENTE (risas.mp3, cauce
 *     RISA1). El efecto del romper es el MISMO para acierto y fallo.
 *   · ESCENARIO envolvente OSCURO con partículas de polvo flotando en el
 *     frente, suelo con textura tileable suelo.png y fondo.png; los límites
 *     del suelo y del fondo funden hacia el negro (transición suave, sin
 *     cortes). Mesa de ping-pong, red, marcador y sala ocultos durante la
 *     prueba (se restauran al salir, como en las demás pruebas).
 *   · PRESUPUESTO QUEST: los 3 GLB optimizados (barita 417k→25k tris ·
 *     caldero/mesa con texturas JPEG 1024) — todos ≤ 1 MB; pools pre-creados
 *     (2 frascos, estelas, humos), cero asignaciones por frame, dispose()
 *     completo; física de prueba propia vía testStep/testActive — el núcleo,
 *     c04/c05 y la física de bola del core NO se tocan (SHA 2cefe047).
 *   · La ETAPA 4 («LA BOLA LOCA SE ESCAPA») queda INTACTA.
 *  ============================================================================
/* ============================================================================
 *  MAGIA3b · fase 349 · LOS 12 DETALLES DEL CASCO (informe del dueño tras
 *  probar 3.19.23-MAGIA3 en la Quest): punto por punto —
 *   1. ESCENARIO INFINITO: sin techo ni paredes; suelo 20×16 m con fundido
 *      a negro ANTES del borde (el vacío negro lo continúa, sin cortes).
 *   2. FONDO.PNG visible en el frontal: mural 13×4,875 m a z −7.5 (ocultaba
 *      el mapa frontal de la sala previa, ya retirado).
 *   3. MESITAS en FILA única lado a lado SIN solaparse (paso 1.75 > ancho
 *      1.6, hueco de 15 cm) y a la misma profundidad (z −3.5).
 *   4. SALA PREVIA OCULTA durante la prueba: mapa del camino, mago MC con
 *      su esfera/vórtice, ranking, cartel y trofeo (restaurados en stop()).
 *   5. SIN CARTEL SUPERIOR: el HUD de la prueba desaparece; la información
 *      vive en el recetario (pergamino receta.png con contadores x/N).
 *   6. TEMPORIZADOR GRANDE y visible en el recetario (píldora oscura, rojo
 *      en los 20 s finales).
 *   7. SIN MESA DE PING-PONG FANTASMA: la bola bota sobre la MESITA DE
 *      MADERA (mesa_madera.glb, top 0.80 > plano real 0.76 del motor —
 *      la colisión de la mesa oculta ya no alcanza a la bola) y la que
 *      cae en la huella de la mesa real se pierde AL INSTANTE.
 *   8. MESITA DE MADERA más pequeña (ancho ≤1.08 m), alineada al suelo y
 *      algo más alejada (z −1.15); CALDERO más pequeño (0.92 m) y más
 *      alejado (z −2.15); ambos con la base PEGADA al suelo.
 *   9. BARITA que DISPARA: cauce directo 'selectstart' del mando libre
 *      (además de serveTrigger) + proyectil grande con estela, fogonazo,
 *      háptica y sonido en capas.
 *  10. FRASCOS de CRISTAL: al impactar revientan en TROZOS (pool de 14
 *      cristales con giro y gravedad) y SUENAN a cristal roto (pings de
 *      1.5-4 kHz + ruido bandpass alto).
 *  11. HUMOS REALISTAS: humo CLARO de acierto que se disipa rápido y
 *      cortina OSCURA de fallo con 12 volutas que crecen, giran y turban
 *      (bloquea la visión los 5 s completos, con rugido grave).
 *  12. DINAMISMO: bola perdida = desaparece AL INSTANTE (zona muerta de la
 *      mesa real, suelo, tras las mesitas, bordes, 2.2 s máx) y nueva
 *      burbuja del caldero en 0.35 s — siempre hay bola lista para golpear.
 *  ============================================================================
/* ============================================================================
 *  MAGIA2 · fase 337 (módulo v33) · «PRUEBAS MÁGICAS» — REDISEÑO de las dos
 *  pruebas de habilidad (aprobado por el dueño, opción A):
 *   · ETAPA 2 · «LA RECETA DEL GRIMORIO»: atril con la receta de 3
 *     ingredientes EN ORDEN (ojo de sapo · seta · polvo de estrella), 3
 *     frascos-diana con HALO en el activo y caldero receptor. Frasco
 *     equivocado = apagado 3 s con vapor negro SIN perder progreso.
 *     Estrellas: 3 sin fallos · 2 ≤2 fallos · 1 completar.
 *   · ETAPA 4 · «LA BOLA LOCA SE ESCAPA»: la pócima salió MAL y la bola loca
 *     (poder nº 15, nacida en este salón) escapa del laboratorio. Rally de
 *     captura con estados anunciados 0,8 s antes por pictograma (grande ·
 *     diminuta · fantasma · deriva); los botes limpios del jugador llenan 3
 *     jaulas de luz (5/10/15, ajustable); la racha cortada EN SECO dos veces
 *     seguidas ROMPE la jaula en curso; cierre: la bola se encoge en el
 *     sombrero del mago, jaula DORADA y risa.
 *   · EL MAGO SE QUEDA (MAESTRO DE CEREMONIAS en pruebas — re-especificación
 *     del guard v2.63): visible en su hueco del salón, poses por progreso y
 *     eventos (mcUpdate), voz por los cauces AUD334 (risa/enfado por archivo
 *     con respaldo sintético). SIN motor de emociones de duelo ni taunts;
 *     _rivalOn sigue en false (cero superpoderes en pruebas).
 *   · EL ORBE SALE DE MAGIA (posible renacimiento como reto rejugable o en
 *     la Academia): OrbeMagico, su cfg LEVEL/ORBE_COMPLEJO, la pistola, el
 *     bloque-reloj y la bola negra-bomba se retiran del módulo.
 *   · ARTE con FALLBACK PINTADO (frascos, caldero, jaulas, pictogramas,
 *     receta del atril) y overrides por manifest (bloques receta/escape).
 *     PRESUPUESTO QUEST: instancias perezosas (máx. 2 pruebas), pools
 *     pre-creados, cero asignaciones por frame, dispose() completo. La
 *     física de bola del núcleo NO se toca (SHA 2cefe047) — las pruebas
 *     usan testStep/testActive como el orbe de siempre.
 *  ============================================================================
/* ============================================================================
 *  NUEVO TRUCO DE MAGIA · rival WIZARD  (championships/magia/index.js)
 * ----------------------------------------------------------------------------
 *  v2.137 (módulo v28) · MAPA NUEVO del dueño (mapa.png 1380×752, mismo
 *  lienzo): nodos NUMERADOS con espiral azul — 1/3/5 magos, 2/4 orbes, el 5
 *  en burbuja sin anillo — y centros algo movidos → nodesPx RE-MEDIDOS
 *  (Hough + bbox dorado + perfil radial; r = 120×banda/107,5 para que el
 *  anillo dorado abrace el borde del arte) y TAPAS con centro/escala
 *  propios (tx/ty/ts) para cubrir anillo + espiral numeradas ENTERAS.
 *  Cero cambios de gameplay.
 *  v2.120 (módulo v23) · AUDITORÍA + DOS SUPERPODERES NUEVOS DEL WIZARD:
 *  BOLA DE FUEGO (tinta brasa + estela aditiva de 16 sprites, 8 s) y NOCHE
 *  ARCANA (el salón se apaga por exposición — nunca a ciegas — y la bola
 *  se vuelve luna arcana con halo que la persigue, 7 s) — bolsa del
 *  Wizard = 4 (bola loca · portales · fuego · sombras) y el cartel enseña
 *  el ICONO (arte nueva). Auditoría: guard anti-NaN en la atracción del
 *  orbe, aviso de prórroga por cruce de umbral, listener pp-lang con
 *  nombre, conteo de bolas sin filter por frame. TODO lo demás intacto.
 *  v2.121 (módulo v24) · MINIATURAS PARA LOS PODERES CLÁSICOS: bola loca y
 *  portales estrenan powerloca.png y powerportal.png — los CUATRO poderes
 *  lucen SU icono propio en el cartel. Cero cambios de gameplay.
 *  v2.73 · AJUSTES DEL ARTISTA (mapa + regalo + estrellas + portales):
 *  (1) MAPA actualizado — el artista rehace el arte oficial (mapa.webp):
 *      los nodos de las PRUEBAS (2 y 4) muestran ahora los ORBES (antes
 *      salían retratos del mago). Círculos en las MISMAS posiciones →
 *      nodesPx / marcadores de progreso intactos.
 *  (2) ESFERA del mago (regalo.webp) ARREGLADA: ya no gira de canto (lo
 *      hacía sobre el eje Y vertical y se le veía de perfil) — ahora gira
 *      SOBRE SÍ MISMA (en su propio plano, rotation.z) y queda SIEMPRE
 *      PERPENDICULAR a la cámara (billboard de guiñada): tapa la parte
 *      baja del mago desde cualquier ángulo. El WIZARD sube ~15 cm en los
 *      duelos (dy −0,38→−0,23) y la esfera lo acompaña (y 0,68→0,83).
 *  (3) ESTRELLAS de la mesa y del corredor ARREGLADAS: el polígono de 5
 *      puntas saltaba cada 144° y zigzagueaba sobre sí mismo (manchas, no
 *      estrellas) — ahora puntas cada 72° + valles a +36° (estrella real)
 *      y halo suave para que titilen como magia. Mismo fix en la textura
 *      del anillo de derrota del WIZARD (starTexture).
 *  (4) portals.webp NUEVO del artista (anillo más grueso, interior brumoso)
 *      en TODOS sus usos: portal del fondo, mini-portales del orbe y los
 *      DOS portales de mesa del superpoder.
 *  (5) PORTALES MÁGICOS (superpoder) MÁS GRANDES y en la PARTE CENTRAL de
 *      la mesa: agujero 0,14→0,19 m · anillo 0,46→0,62 m · offX 0,34→0,18
 *      · offZ 0,52→0,34 (los dos flanqueando la red, casi en el eje). El
 *      glow acompaña la escala nueva.
 *  ----------------------------------------------------------------------------
 *  v2.71 · REGLA FIJA + ESFERA + SUPERPODERES + ORBE FÁCIL + LIMPIEZA:
 *  (1) REGLA FIJA de duelos (cualquier campeonato, siempre): el rival en
 *      persona se coloca ~0,50 m a la DERECHA del borde derecho de la mesa
 *      (DUEL_X = tableHalfWidth + 0,5 ≈ 1,26) — nunca centrado tras ella;
 *      el CLOWN (La Locura) recibe la misma norma desde su manifest.
 *  (2) La ESFERA del mago (regalo.webp) VUELVE en los duelos: tapa su mitad
 *      inferior y GIRA sobre su centro (el «portal pequeño» de la v2.60 con
 *      papel nuevo, como el regalo del CLOWN pero con giro propio).
 *  (3) SUPERPODERES PROPIOS del WIZARD en duelos (v2.72: LOS ORIGINALES,
 *      no los del CLOWN — el mismo motor de dos fases: aviso «SUPERPODER
 *      DE WIZARD!» 2 s con la partida congelada → efecto en pleno rallye):
 *      · BOLA LOCA — la bola se hace MÁS GRANDE, CAMBIA DE COLOR sin
 *        parar (ciclo arcoíris arcano) y navega con movimiento ALGO
 *        ERRÁTICO (vaivén lateral + ráfagas aleatorias).
 *      · PORTALES MÁGICOS — se abren DOS agujeros SOBRE la mesa, uno a
 *        cada lado de la red (anillo portals.webp del artista girando
 *        sobre cada agujero): la bola que bota dentro de un agujero
 *        SALE DISPARADA por el otro. Cooldown 13 s, máx 1 por rallye,
 *        sólo con la bola viniendo hacia el jugador.
 *  (4) Orbe NORMAL de la etapa 2 más SENCILLO: ladrillos 0,125 m y radios
 *      4,6/3,0/1,5 → mismo tamaño y posición pero LA MITAD de ladrillos
 *      (925 → 437, −52,8%) y dianas un 25% más grandes. La variante COMPLEJA
 *      conserva su rejilla histórica (0,088/7/4/2 ≈ 1419, radios fijados).
 *      El centro del orbe se DERIVA del cfg: repone la celda inferior sobre
 *      la mesa con cualquier rejilla (la bola rastrera no pasa por debajo).
 *  (5) SALVAGUARDA de finalización: _playStep termina el nivel en cuanto
 *      aliveBricks llega a 0 (las capas 2 y 3, las interiores, incluidas),
 *      y LIMPIEZA TOTAL entre etapas: stop() oculta ladrillos/núcleo (viven
 *      en el rig), fxGroup (escombros/glow) y retira los haces del láser
 *      del padre CORRECTO (rig desde v2.62 — antes quedaban flotando).
 * ----------------------------------------------------------------------------
 *  v2.65 · BOLA NEGRA-BOMBA + CERO BOTES EN EL SITIO: (1) aleatoriamente un
 *  recambio nace BOLA NEGRA (bombChance, y si llevan bombEvery s sin salir
 *  una sale obligatoria): vuela como una bola más y su PRIMER contacto con
 *  el orbe DETONA una explosión que arranca los ladrillos vivos más próximos
 *  al impacto (hasta blastMax dentro de blastRadius) con lluvia de cubitos,
 *  doble flash, booms y háptica fuerte; la bola se consume y el vórtice trae
 *  otra. (2) NINGUNA bola se queda lejos del jugador para siempre: los botes
 *  casi verticales (mesa y corredor) reciben una patada de deriva hacia el
 *  jugador, y una guardia definitiva (6 s sin alcanzar la zona del jugador)
 *  relanza la bola hacia él. (3) FIX: los
 *  flashes de impacto de v2.63 se llamaban con 4 argumentos y quedaban en
 *  NaN (invisibles) — _flash ahora acepta (x,y,z,escala).
 * ----------------------------------------------------------------------------
 *  v2.64 · ARCO MÍNIMO + MARCADOR ALTO: (1) la bola que VUELVE del orbe ya
 *  NUNCA llega rastrera — la mesa del core (fricción 0.94, restitución 0.88)
 *  encogía los botes hasta dejarla arrastrarse y sin poder golpearla; ahora
 *  CADA bote en mesa o corredor relanza un ARCO mínimo de minBounceHeight
 *  (0.45 m, casi el arco del vórtice) y re-asegura minReturnSpeed; (2) el
 *  marcador de puntos/tiempo se SUBE a y=2.48 para no tapar la cima del orbe
 *  (2.02) — visión completa del orbe.
 * ----------------------------------------------------------------------------
 *  v2.63 · FRENESÍ + POLISH: (1) el WIZARD no aparece en la fase del orbe
 *  (MAGIA.wizardOn=false: sin sprite, sin voces, sin reacciones); (2) FÍSICA
 *  FRENÉTICA — la bola NO pierde velocidad al taladrar (energyLoss 1.0) ni al
 *  rebotar (restitution 1.0), y sale de CUALQUIER impacto con mínimo
 *  minReturnSpeed m/s hacia el jugador: cero paradas, cero bolas muertas;
 *  (3) DOS bolas a la vez, cada una nace de SU vórtice (izq/der); (4) el
 *  cartel SUPERPODER ya no sale (no hay poder especial en esta fase); (5)
 *  FIX de reintento: _startLevel restaura el árbitro/escena/pistola EXACTO
 *  igual que un arranque fresco y el gatillo se autocura si el nivel se
 *  desincroniza — la pistola dispara SIEMPRE tras perder; (6) ladrillos con
 *  BISEL y marco (textura en escala de grises × color de instancia, el
 *  estilo del ARKANOID de La Locura) y destrucción en CUBITOS con gravedad
 *  real y color del ladrillo roto.
 * ----------------------------------------------------------------------------
 *  v2.62 · FIX ESPACIAL: TODOS los objetos del nivel viven en el RIG (los
 *  ladrillos del orbe y las estelas iban a la ESCENA y con el recentrado de
 *  la Quest el orbe aparecía fuera de la mesa, junto al Wizard). El láser
 *  sale ahora de la BOCA del cañón de pistol.glb (offset _gunMuzzle) y el
 *  disparo rompe SOLO ladrillos ROJOS (capa exterior); las capas internas
 *  absorben el disparo — la bola sigue rompiendo cualquier ladrillo. Bote en
 *  espera ×3 (H 0.52 m).
 * ----------------------------------------------------------------------------
 *  v2.60 · MAPA NUEVO (diseño definitivo del artista) — el campeonato ya no
 *  es un clon de La Locura con partidas: es UN NIVEL, el ORBE MÁGICO.
 *
 *  ESCENA
 *    · La mesa pierde la red y se alarga como un CORREDOR hasta la pared del
 *      fondo de la sala; allí GIRA el portal mágico (arte portals.webp) y
 *      delante de él flota el ORBE: una esfera de LADRILLOS de 3 capas
 *      (núcleo amarillo r≤3, medio marrón r≤6, exterior rojo r≤9, ladrillo
 *      de 6 cm) montada en un InstancedMesh (sólo se dibujan los ladrillos
 *      «expuestos», ~1.000 de los ~3.000).
 *    · WIZARD flota junto a su creación con sus 12 pinturas y reacciona
 *      (focused → hungry → panic → crazy según el orbe se desmorona).
 *
 *  MÁQUINA DE ESTADOS
 *    CARGA (cartel + mago) → MONTAJE (los ladrillos vuelan del portal a su
 *    sitio capa a capa, 5–8 s, sin reloj y sin bolas, SALTABLE con el
 *    gatillo) → JUEGO (el reloj corre; las bolas nacen de MINI-PORTALES en
 *    tu mitad, máx. 3, cada una con estela de color; la ATRACCIÓN curva la
 *    bola hacia el orbe SIN cambiar su velocidad) → ALERTA FINAL (t ≤ 30 s:
 *    alarma + bloque RELOJ flotante de 4 s; DISPARO con la pistola de la
 *    mano libre = +60 s, máx. 2 prórrogas) → VICTORIA (orbe a cero) o
 *    DERROTA (tiempo a cero) → RESULTADOS (puntos, 1–3 estrellas por tiempo
 *    restante, ranking y reporte con validación de sanidad) → reintento.
 *
 *  COLISIÓN POR REJILLA (sin física de ladrillos)
 *    · Barrido por SUBPASO (extra() de stepPhysics corre a 480 Hz): muestra
 *      cada medio ladrillo → imposible atravesar el orbe incluso a smash.
 *    · Impacto: si la bola llega RÁPIDA (≥ minChainSpeed) taladra una
 *      CADENA de hasta maxChain ladrillos en la dirección de vuelo (cada
 *      ladrillo cuesta energyLossPerHit de velocidad); si llega LENTA rebota
 *      (restitution). La normal sale del eje que cambió entre celdas.
 *    · ATRACCIÓN (ayuda de dificultad): sólo bolas que se ACERCAN al orbe y
 *      a menos de attractionRange; gira la dirección hacia el ideal
 *      min(ángulo, attractionMaxAngle)·attractionStrength·dt — la VELOCIDAD
 *      no cambia. Último 5% de ladrillos: atracción ×1.5 apuntando al
 *      ladrillo vivo más cercano.
 *
 *  REGLA DE ORO: el núcleo, La Locura y el multijugador NO se tocan. El
 *  módulo recibe window.__PP_CORE (DIMS, stepPhysics, T) y usa los mismos
 *  ganchos de ChampLoader (init/start/leave/update/onPoint/onMatchOver/
 *  aiMul/serveTrigger/reenter/testStep/testActive). Los 19 parámetros del
 *  nivel viven en manifest.json (bloque «level») y se fusionan en caliente.
 *  ============================================================================ */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
// v3.6.2-SDK2 · FASE 4 de la modularización P0: kernel compartido de los 5
// campeonatos (championships/sdk/champ_sdk.js) — la risa del mago y el
// congelado del aviso delegan en él (el fix «forma promesa» v2.125 llegó a
// estar copiado 2 veces aquí). Desde el SDK v1.2.0 también la BSO en bucle
// vive en el SDK (createMusic).
import { createSfx, createMusic, createPowerSign, congela, esGolpeoRivalAhora, getCore } from '../sdk/champ_sdk.js';

/* Primitivas del NÚCLEO vía window.__PP_CORE (v2.53). ChampLoader importa
 * este módulo SOLO tras cargar el juego, así que el puente ya está puesto. */
// v3.6.2-SDK2: el puente al núcleo vive en el SDK (getCore) — una sola fuente.
const __CORE = getCore() || {};
const DIMS = __CORE.DIMS;
const stepPhysics = __CORE.stepPhysics;
const T = __CORE.T;

/* v2.108 · MODO DEPURACIÓN («foro3d»): el núcleo publica window.__PP_DEBUG
 * cuando el nombre del jugador es foro3d. Con él, el mapa del camino
 * muestra las 5 ETAPAS y el gatillo salta a cualquiera SIN requisitos de
 * progreso (revisión directa del creador). El núcleo, además, no persiste
 * registros ni publica rankings ni telemetría de este jugador. */
function ppDbg() {
  try { return typeof window !== 'undefined' && !!window.__PP_DEBUG; } catch { return false; }
}

/* ----------------------------- mini-i18n propia ---------------------------- */
let TL = 'es';
const TXT = {
  es: {
    champ: 'NUEVO TRUCO DE MAGIA',
    announce: 'Bienvenido al Nuevo truco de Magia. Vence a WIZARD y supera sus pruebas mágicas.',
    // MAGIA3 · fase 348 · cartel explicativo de «LA PÓCIMA» (etapa 2)
    instr_t2_t: 'PRUEBA · LA PÓCIMA',
    instr_t2: [
      '4 min · 12 uds. Golpea el frasco del pergamino; rachas cargan el caldero y Frascos Dorados dan ×2 o +15 s.',
      'Frasco erróneo o atajo con VARITA sobre frascos: WIZARD se enfurece y dispara 1–3 hechizos rápidos.',
      'Destruye hechizos con la VARITA o devuélvelos con la PALA (parry) para aturdir a WIZARD.',
      'Al avanzar los frascos levitan y en la recta final salen hasta 3 a la vez.',
    ],
    instr_t4_t: 'PRUEBA · EL MURO DE CRISTAL',
    instr_t4: [
      '4 min para romper los 9 bloques de cristal (3×3) frente a WIZARD (5 golpes del mismo color cada uno).',
      'VARITA (mano libre): dispara a los COMETAS para tintar tu bola. Repetir color la CARGA ×2 (doble daño).',
      'BOLA BLANCA: 3 toques invocan/ralentizan cometa · SMASH fuerte absorbe color · Bloque DORADO da +15 s.',
      'Por los huecos WIZARD te devuelve la bola. Si la pierdes vuelve blanca. ¡Con ≤3 bloques sale la BOMBA!',
    ],
    msg_enter: '¡NUEVO TRUCO DE MAGIA! Supera las pruebas del mago',
    cartel_new: '¡PRUEBA MÁGICA!',
    cartel_vs: 'Intento {n} · supera la prueba',
    // v2.70 · DUELOS del camino (etapas 1/3/5)
    duel_new: '¡DUELO MÁGICO!',
    duel_vs: 'VS WIZARD · Ronda {n}',
    msg_duel: '¡DUELO vs WIZARD Nv. 1! Partida a 11 puntos',
    wiz2_up: '¡WIZARD Nv. 2 · más difícil!',
    wiz3_up: '¡WIZARD Nv. 3 · JEFE FINAL!',
    rank_title: 'RANKING',
    rank_empty1: 'Aún no hay intentos.',
    rank_empty2: '¡Supera las pruebas para abrir tu palmarés!',
    rank_win: '¡Destruído!',
    rank_lose: 'Resistió',
    rank_tot: 'Victorias: {n} · Mejor: {b}',
    rec_rally: 'Mejor rallye: {n}', rec_streak: 'Mejor racha: {n}', rec_surv: 'Supervivencia: {n}',
    trophy_rank: 'CAMPEÓN DEL TRUCO DE MAGIA',
    trophy_get: '¡¡TROFEO: VARITA DORADA!!',
    montaje_hint: 'Gatillo: saltar el montaje',
    montaje_sub: 'El vórtice está forjando su orbe…',
    play_hint: '¡Rompe el orbe antes de que acabe el tiempo!',
    gun_hint: 'PISTOLA MÁGICA · el gatillo rompe SOLO los ladrillos ROJOS',
    alert_msg: '¡DISPARA AL RELOJ! +{n} s',
    alert_gone: 'El reloj ha desaparecido…',
    no_more_ext: 'No quedan prórrogas',
    ext_get: '¡PRÓRROGA +{n} s!',
    ext_left: 'Prórrogas: {n}',
    last_bricks: '¡El orbe resiste! Atracción MÁGICA al máximo',
    chain_n: 'CADENA ×{n}',
    time_warn: '¡ÚLTIMOS {n} SEGUNDOS!',
    win_title: '¡PRUEBA SUPERADA!',
    win_score: '{n} puntos',
    lose_title: 'LA PRUEBA RESISTIÓ',
    lose_time: '¡Se acabó el tiempo!',
    lose_sub: 'La magia se renueva… ¡otro intento!',
    orb_retry: 'La prueba se repite: ¡otra oportunidad, vuelve a intentarlo!',   // v3.6.13 (ronda 16)
    win_sub: 'El trofeo te espera en la sala',
    retry_sub: 'La prueba se reinicia…',
    bricks_left: 'Ladrillos: {n}',
    score_lbl: '{n} pts',
    bomb_spawn: '¡BOLA NEGRA! Lánzala al orbe',
    bomb_boom: '¡BOOM! {n} ladrillos',
    // v2.72 · SUPERPODERES PROPIOS del WIZARD (los originales de antes de
    // las etapas de habilidad — NO los del CLOWN): BOLA LOCA y PORTALES.
    pw_warn: '¡SUPERPODER DE WIZARD!',
    pw_ball: '¡BOLA LOCA! Grande, multicolor y errática',
    pw_portal: '¡PORTALES MÁGICOS! La bola salta entre ellos',
    pw_fuego: '¡BOLA DE FUEGO! La bola arde y deja estela · no te quemes',
    pw_sombras: '¡NOCHE ARCANA! Todo se apaga · la bola BRILLA',
    // MAGIA3 · fase 348 · «LA PÓCIMA» (etapa 2)
    receta_title: 'LA PÓCIMA',
    receta_hud: 'ALQUIMIA · {n}/12 · FALLOS: {f}',
    receta_start: '¡La burbuja trae la bola! Golpea el frasco del ingrediente del pergamino',
    receta_ok: '¡{s} al recetario!',
    receta_listo: '¡{s} COMPLETADO! ¡Copias al caldero!',
    duel_furia: '¡EL MAGO ESTÁ FURIOSO! ¡DUELO DE MAGIA!',
    duel_vortice_1: '¡HECHIZO MALDITO! ¡Destrúyelo con la varita!',
    duel_vortice: '¡{n} HECHIZOS MALDITOS! ¡Destrúyelos con la varita!',
    duel_golpe: '¡HECHIZO DESTRUIDO! {n}/{m}',
    duel_roto: '¡HECHIZOS DESTRUIDOS!',
    duel_parry: '¡PARRY MÁGICO! ¡Devuelto a WIZARD!',
    duel_parry_hit: '¡WIZARD ATURDIDO! +150 pts',
    duel_wand_jar: '¡ATAJO DE VARITA! ¡WIZARD CONTRAATACA!',
    jar_gold_on: '¡FRASCO DORADO! Rómpelo con la BOLA (×2 o +15 s)',
    jar_gold_x2: '¡FRASCO DORADO ×2! ¡Doble ingrediente!',
    jar_gold_time: '¡FRASCO DORADO! +15 s de tiempo',
    receta_streak: '¡EBULLICIÓN ×{n}! Bola cargada',
    receta_climax: '¡RECTA FINAL! ¡3 frascos a la vez!',
    duel_robo: '¡La maldición te roba {s}!',
    receta_reset: '¡{s} de vuelta al frasco! ¡A recolectar otra vez!',
    receta_fail: '¡Frasco equivocado! Humo oscuro…',
    receta_done: '¡LA PÓCIMA ESTÁ LISTA!',
    receta_win: '¡PÓCIMA COMPLETADA!',
    receta_lose: 'LA PÓCIMA SE ENFRIÓ',
    wand_hint: 'VARITA MÁGICA · el gatillo golpea al mago y cambia el ingrediente',
    wiz_cambio: '¡El mago cambia su pergamino!',
    alert20: '¡ÚLTIMOS 20 SEGUNDOS!',
    // MAGIA2 · fase 337 · «LA BOLA LOCA SE ESCAPA» (etapa 4)
    // MAGIA4 · «EL MURO DE CRISTAL» (etapa 4)
    cristal_start: '¡Dispara a los cometas mágicos para tintar tu bola!',
    cristal_win: '¡MURO DE CRISTAL DESTRUIDO!',
    cristal_lose: 'EL MURO RESISTIÓ',
    cristal_ball_white: 'BOLA BLANCA (NEUTRA)',
    cristal_ball_blue: '¡BOLA AZUL!',
    cristal_ball_green: '¡BOLA VERDE!',
    cristal_ball_red: '¡BOLA ROJA!',
    cristal_bomb_on: '¡BLOQUE BOMBA! ¡Golpéalo con cualquier bola!',
    cristal_bomb_boom: '¡¡REACCIÓN EN CADENA!!',
    cristal_wrong: '¡Color incorrecto!',
    cristal_shatter: '¡Bloque destruido!',
    cristal_res_spawn: '¡RESONANCIA! Cometa invocado',
    cristal_res_slow: '¡COMETA RALENTIZADO!',
    cristal_time_on: '¡BLOQUE DORADO +15 s! (bola blanca)',
    cristal_time_get: '¡+15 s DE TIEMPO!',
    cristal_smash_abs: '¡SMASH ABSORBIDO!',
    cristal_charged: '¡BOLA CARGADA ×2!',
    cristal_hit_x2: '¡IMPACTO ×2!',
    escape_hud: 'CRISTALES: {n}/3 · CARGA: {r}/{m}',
    escape_start: '¡Cruza el PORTAL ×2 o golpea el escudo!',
    escape_portal_x2: '¡PORTAL ×2! Carga crítica',
    escape_state_grande: '¡GRANDE! Bola enorme y lenta',
    escape_state_diminuta: '¡DIMINUTA! Chiquita y rápida',
    escape_state_fantasma: '¡FANTASMA! Casi invisible',
    escape_state_deriva: '¡DERIVA! Se va de lado',
    escape_cage: '¡CRISTAL {n} SELLADO!',
    escape_break: '¡Se descargó el cristal en curso!',
    escape_done: '¡Al sombrero, bola loca!',
    escape_win: '¡BOLA LOCA CAPTURADA!',
    escape_lose: 'LA BOLA SIGUE SUELTA',
  },
  en: {
    champ: 'NEW MAGIC TRICK',
    announce: 'Welcome to the New Magic Trick. Beat WIZARD and pass his magic tests.',
    // MAGIA3 · fase 348 · poster for «THE POTION» (stage 2)
    instr_t2_t: 'TEST · THE POTION',
    instr_t2: [
      '4 min · 12 units. Hit the scroll jar; streaks charge the cauldron and Golden Jars grant ×2 or +15s.',
      'Wrong jar or WAND shortcut on jars: WIZARD gets furious and casts 1–3 fast spells.',
      'Destroy spells with the WAND or reflect them with your PADDLE (parry) to stun WIZARD.',
      'Later jars float sideways and in the final stretch up to 3 appear at once.',
    ],
    instr_t4_t: 'TEST · THE CRYSTAL WALL',
    instr_t4: [
      '4 min to shatter all 9 crystal blocks (3×3) vs WIZARD (5 matching-color hits each).',
      'WAND (free hand): shoot COMETS to dye your ball. Matching your current color CHARGES it ×2 (double damage).',
      'WHITE BALL: 3 hits summon/slow a comet · strong SMASH absorbs color · GOLDEN block grants +15s.',
      'Through open gaps WIZARD returns shots. Lost balls reset white. With ≤3 blocks left, a BOMB appears!',
    ],
    msg_enter: 'NEW MAGIC TRICK! Pass the wizard tests',
    cartel_new: 'MAGIC TEST!',
    cartel_vs: 'Attempt {n} · pass the test',
    // v2.70 · DUELOS del camino (etapas 1/3/5)
    duel_new: 'MAGIC DUEL!',
    duel_vs: 'VS WIZARD · Round {n}',
    msg_duel: 'DUEL vs WIZARD Lv. 1! Match to 11 points',
    wiz2_up: 'WIZARD Lv. 2 · harder!',
    wiz3_up: 'WIZARD Lv. 3 · FINAL BOSS!',
    rank_title: 'RANKING',
    rank_empty1: 'No attempts yet.',
    rank_empty2: 'Pass the tests to open your record!',
    rank_win: 'Destroyed!',
    rank_lose: 'It held',
    rank_tot: 'Wins: {n} · Best: {b}',
    rec_rally: 'Best rally: {n}', rec_streak: 'Best streak: {n}', rec_surv: 'Survival: {n}',
    trophy_rank: 'MAGIC TRICK CHAMPION',
    trophy_get: '!!TROPHY: GOLDEN WAND!!',
    montaje_hint: 'Trigger: skip assembly',
    montaje_sub: 'The vortex is forging the orb…',
    play_hint: 'Break the orb before time runs out!',
    gun_hint: 'MAGIC PISTOL · trigger breaks RED bricks only',
    alert_msg: 'SHOOT THE CLOCK! +{n} s',
    alert_gone: 'The clock is gone…',
    no_more_ext: 'No extensions left',
    ext_get: 'OVERTIME +{n} s!',
    ext_left: 'Extensions: {n}',
    last_bricks: 'The orb resists! Magic attraction MAXED OUT',
    chain_n: 'CHAIN ×{n}',
    time_warn: 'LAST {n} SECONDS!',
    win_title: 'TEST PASSED!',
    win_score: '{n} points',
    lose_title: 'THE TEST HELD ON',
    lose_time: "Time's up!",
    lose_sub: 'The magic renews itself… try again!',
    orb_retry: 'The trial repeats: one more chance, try again!',   // v3.6.13 (ronda 16)
    win_sub: 'The trophy awaits in the room',
    retry_sub: 'The test restarts…',
    bricks_left: 'Bricks: {n}',
    score_lbl: '{n} pts',
    bomb_spawn: 'BLACK BALL! Throw it at the orb',
    bomb_boom: 'BOOM! {n} bricks',
    // v2.72 · WIZARD's OWN superpowers (the originals — not the CLOWN's):
    // CRAZY BALL and MAGIC PORTALS. Same two-phase system (2 s warning).
    pw_warn: "WIZARD'S SUPERPOWER!",
    pw_ball: 'CRAZY BALL! Big, multicolor and erratic',
    pw_portal: 'MAGIC PORTALS! The ball jumps between them',
    pw_fuego: 'FIREBALL! The ball burns with a trail · do not get burned',
    pw_sombras: 'ARCANE NIGHT! Everything goes dark · the ball GLOWS',
    // MAGIA3 · fase 348 · THE POTION (stage 2)
    receta_title: 'THE POTION',
    receta_hud: 'ALCHEMY · {n}/12 · MISTAKES: {f}',
    receta_start: 'The bubble brings the ball! Hit the jar of the scroll ingredient',
    receta_ok: '{s} onto the scroll!',
    receta_listo: '{s} COMPLETED! Copies fly to the cauldron!',
    duel_furia: 'THE WIZARD IS FURIOUS! MAGIC DUEL!',
    duel_vortice_1: 'CURSED SPELL! Shoot it with your wand!',
    duel_vortice: '{n} CURSED SPELLS! Destroy them with your wand!',
    duel_golpe: 'SPELL DESTROYED! {n}/{m}',
    duel_roto: 'ALL SPELLS DESTROYED!',
    duel_parry: 'MAGIC PARRY! Reflected at WIZARD!',
    duel_parry_hit: 'WIZARD STUNNED! +150 pts',
    duel_wand_jar: 'WAND SHORTCUT! WIZARD STRIKES BACK!',
    jar_gold_on: 'GOLDEN JAR! Hit it with the BALL (×2 or +15s)',
    jar_gold_x2: 'GOLDEN JAR ×2! Double ingredient!',
    jar_gold_time: 'GOLDEN JAR! +15s bonus time',
    receta_streak: 'CAULDRON SURGE ×{n}! Charged ball',
    receta_climax: 'FINAL STRETCH! 3 jars at once!',
    duel_robo: 'The curse steals your {s}!',
    receta_reset: '{s} is back in the jar! Collect it again!',
    receta_fail: 'Wrong jar! Dark smoke…',
    receta_done: 'THE POTION IS READY!',
    receta_win: 'POTION COMPLETED!',
    receta_lose: 'THE POTION WENT COLD',
    wand_hint: 'MAGIC WAND · trigger strikes the wizard and changes the ingredient',
    wiz_cambio: 'The wizard changes his scroll!',
    alert20: 'LAST 20 SECONDS!',
    // MAGIA2 · fase 337 · THE CRAZY BALL ESCAPES (stage 4)
    // MAGIA4 · «THE CRYSTAL WALL» (stage 4)
    cristal_start: 'Shoot the magic comets to dye your ball!',
    cristal_win: 'CRYSTAL WALL SHATTERED!',
    cristal_lose: 'THE WALL HELD ON',
    cristal_ball_white: 'WHITE BALL (NEUTRAL)',
    cristal_ball_blue: 'BLUE BALL!',
    cristal_ball_green: 'GREEN BALL!',
    cristal_ball_red: 'RED BALL!',
    cristal_bomb_on: 'BOMB BLOCK! Hit it with ANY ball!',
    cristal_bomb_boom: 'CHAIN REACTION!!',
    cristal_wrong: 'Wrong color!',
    cristal_shatter: 'Block shattered!',
    cristal_res_spawn: 'RESONANCE! Comet summoned',
    cristal_res_slow: 'COMET SLOWED!',
    cristal_time_on: 'GOLDEN BLOCK +15s! (white ball)',
    cristal_time_get: '+15s BONUS TIME!',
    cristal_smash_abs: 'SMASH ABSORBED!',
    cristal_charged: 'CHARGED BALL ×2!',
    cristal_hit_x2: 'DOUBLE HIT ×2!',
    escape_hud: 'CRYSTALS: {n}/3 · CHARGE: {r}/{m}',
    escape_start: 'Pass through the ×2 PORTAL or hit the shield!',
    escape_portal_x2: '×2 PORTAL! Critical charge',
    escape_state_grande: 'HUGE! Big and slow ball',
    escape_state_diminuta: 'TINY! Small and fast ball',
    escape_state_fantasma: 'GHOST! Almost invisible',
    escape_state_deriva: 'DRIFT! It slides sideways',
    escape_cage: 'CRYSTAL {n} SEALED!',
    escape_break: 'Active crystal lost charge!',
    escape_done: 'Into the hat, crazy ball!',
    escape_win: 'CRAZY BALL CAPTURED!',
    escape_lose: 'THE BALL IS STILL OUT',
  },
};
function tx(key, params) {
  const pack = TXT[TL] || TXT.es;
  let s = (pack[key] !== undefined) ? pack[key] : (TXT.es[key] !== undefined ? TXT.es[key] : key);
  if (params) for (const k of Object.keys(params)) s = s.split('{' + k + '}').join(String(params[k]));
  return s;
}

/* ------------------------------ configuración ------------------------------ */
/* MAGIA3 · fase 348 · cfg de «LA PÓCIMA» (etapa 2 rediseñada con los assets
 * del dueño). Los valores de manifest.json (bloque «receta») se fusionan en
 * caliente en init() — el artista ajusta SIN tocar código. */
const RECETA = {
  timeStart: 240,          // s de reloj (4 minutos, encargo del dueño)
  totalIng: 12,            // unidades SIEMPRE totales de la receta
  nIng: 9,                 // tipos de ingrediente (i1..i9)
  recetaMin: 5,            // nº mínimo de ingredientes que forman la receta
  recetaMax: 7,            // nº máximo (el resto quedan a 0)
  jarR: 0.42,              // POC4: radio del frasco (antes 0.36 — los laterales no alcanzaban)
  jarYOff: 0.30,           // POC5: altura del frasco SOBRE la tapa dibujada (antes 0.23: el cristal se hundía ~7 cm en la mesita)
  jarLife: 5.0,            // s visible cada frasco (encargo del dueño: ~5 s)
  maxJars: 2,              // frascos SIMULTÁNEOS (encargo del dueño)
  spawnEvery: 1.15,        // s entre apariciones de frasco
  targetBias: 0.45,        // prob. de que un frasco traiga el anunciado
  neededBias: 0.30,        // prob. de traer otro ingrediente NECESARIO
  holdHeight: 0.52,        // arco del bote en espera (mesa de madera)
  // POC3 · ronda 3 del casco (laboratorio del dueño)
  benchTopY: 0.80,         // top de mesa_madera (sobre el plano 0.76 de la mesa real oculta: la bola SIEMPRE bota en ella)
  benchZ: -0.52,           // POC3: mesita de madera a ~30 cm del jugador (borde frontal ~26 cm)
  benchWidth: 1.08,        // ancho objetivo de mesa_madera (más pequeña)
  calderoAlto: 0.92,       // caldero más pequeño
  calderoZ: -1.45,         // POC3: caldero pegado a la mesa, TODO más cerca del jugador
  mesaTopY: 0.48,          // tapa DIBUJADA de las mesitas (art mesita.png y≈76/384)
  mesitaZ: -3.5,           // fila ÚNICA de mesitas, lado a lado sin solaparse
  minBounceHeight: 0.45,   // arco mínimo de cada bote en el suelo
  minReturnSpeed: 3.6,     // POC3: la bola VUELVE con vida (sin cámara lenta)
  attractStrength: 0,      // POC5: FUERA el asistente de curvas (el dueño: «trayectorias curvas muy raras» — el swing manda, recto)
  attractMaxAngle: 38,     // (sin uso en la receta con attractStrength 0)
  attractRange: 8,
  hitVMin: 4.3,            // POC5: módulo mínimo del golpeo (escala UNIFORME, misma dirección)
  hitVMax: 9.5,            // POC5: tope de smash (escala UNIFORME, misma dirección)
  flightT: 0.85,           // POC6: vuelo burbuja→mesa MÁS RÁPIDO (encargo: «las bolas deben salir con más velocidad»; antes 1.25)
  flightArc: 1.35,         // POC3: control bezier +1,35 m — parábola grande
  bubbleT: 0.3,            // POC6: burbuja MÁS ÁGIL (encargo: «más cadencia»; antes 0.5)
  wandCd: 0.45,            // s entre disparos de la barita
  alcanzadoT: 2.0,         // s de wizard_alcanzado.png (encargo del dueño)
  humoMalT: 5.0,           // s de niebla verdosa del fallo (encargo del dueño)
  alertAt: 20,             // s finales con alerta sonora (encargo del dueño)
  ballFlyMax: 2.2,         // MAGIA3b: la bola perdida DESAPARECE al instante (dinamismo del dueño)
  baritaFlip: 0,           // 0 = garra hacia -Z (verificado en render) · 1 = voltear
  spawnDelay: 0.08,        // POC6: nueva burbuja YA (antes 0.35 — encargo: «al golpear una bola ya está saliendo la siguiente»)
  pointsHit: 100,          // puntos por ingrediente correcto
  pointsPerfect: 250,      // bono SIN fallos
  pointsTime: 50,          // puntos por cada 10 s restantes
  starGood: 2,             // fallos máximos para 2 estrellas (3★ = 0 fallos)
  motesN: 220,             // partículas de polvo del frente
  // POC6 · RONDA 6 (subida del conjunto + ritmo + DUELO DE MAGIA)
  wizLiftY: 0.90,          // subida del conjunto wizard+recetario+reloj (la base del wizard cae en la línea roja de la captura del dueño)
  duelProb: 0.66,          // prob. de DUELO al disparar al wizard (encargo: 66 % enfado · 33 % sólo cambia receta)
  duelN: 5,                // legado
  duelMinSpells: 1,        // nº mínimo de hechizos simultáneos por duelo
  duelMaxSpells: 3,        // nº máximo de hechizos simultáneos por duelo
  duelSpeed: 2.55,         // m/s de avance de cada hechizo hacia la cabeza (3× más rápido)
  duelPush: 1.15,          // legado
  duelLateral: 0.85,       // deriva lateral aleatoria máxima por impacto (±m)
  duelHitR: 0.55,          // radio generoso de impacto del cometa contra el vórtice
  duelCd: 0.30,            // s de pausa de avance tras cada impacto (impulsado)
  duelReach: 0.62,         // distancia a la cara en la que el vórtice NOS ALCANZA
  goldJarEvery: 25,        // s entre Frascos Dorados
  goldJarLife: 3.5,        // s de vida del Frasco Dorado
  goldTimeBonus: 15,       // s de bono si no puede sumar ×2
  climaxRemain: 3,         // últimos 3 ingredientes (o ≤45 s) activan Clímax Final
  floatFrom: 6,            // a partir de 6 entregados aparecen frascos levitantes
  parryStunT: 3.0,         // s de aturdimiento de Wizard tras parry con la pala
  parryR: 0.42,            // radio de parry de la pala contra hechizos
};

/* MAGIA2 · fase 337 · «LA BOLA LOCA SE ESCAPA» (etapa 4): jaulas 5/10/15
 * (AJUSTABLE por manifest), estados anunciados stateWarn s antes y vivos
 * stateDur s, deriva lateral, skin arcoíris de la bola loca. */
const ESCAPE = {
  timeStart: 120,
  cageHits: [4, 9, 15],    // cargas acumuladas que sellan cada cristal 3D
  stateEveryMin: 6,        // s mínimo entre estados de la bola loca
  stateEveryMax: 10,       // s máximo entre estados
  stateWarn: 0.8,          // s de pictograma ANTES de aplicar el estado
  stateDur: 5.0,           // s de duración del estado
  grandeScale: 1.6,        // bola GRANDE (x1,6 visual, como el poder nº 15)
  miniScale: 0.55,         // bola DIMINUTA
  ghostAlpha: 0.28,        // opacidad FANTASMA
  drift: 2.6,              // deriva lateral (m/s²) del estado DERIVA
  spawnDelay: 0.8,
  holdHeight: 0.52,
  minBounceHeight: 0.5,
  minReturnSpeed: 2.8,
};

/* MAGIA4 · «EL MURO DE CRISTAL» (etapa 4): 3×3 bloques de cristal de 3 colores
 * con 5 estados de grietas, cometas mágicos para tintar la bola con la barita,
 * Wizard 3D devolviendo golpes por huecos abiertos y BOMBA en cadena con ≤3. */
const CRISTAL_CFG = {
  timeStart: 240,          // 4 minutos máximo
  cols: 3,
  rows: 3,
  blockW: 0.52,
  blockH: 0.40,
  blockD: 0.14,
  blockGap: 0.025,
  blockStates: 5,          // cristal1..cristal5
  cometEvery: 3.8,         // ~3.8 s entre cometas
  cometDur: 4.2,           // ~4.2 s atravesando el escenario
  cometHitR: 0.38,         // radio generoso de impacto de la barita
  wandCd: 0.35,
  whiteResonanceHits: 3,   // 3 rebotes bola blanca -> invoca/ralentiza cometa
  whiteSmashSpeed: 7.2,    // m/s mínimos remate bola blanca -> absorbe color y agrieta
  timeBonusSec: 15,        // +15 s bloque dorado (solo bola blanca)
  timeBlockEvery: 18.0,    // s entre apariciones bloque dorado
  timeBlockDur: 6.5,       // s activo halo dorado
  timeBonusMax: 4,         // máximo de bonos por intento
  bombMaxAlive: 3,         // SOLO aparece cuando quedan <= 3 bloques
  bombDur: 10.0,           // permanece ~10 s sobre un bloque
  bombFirstDelay: 3.5,     // primer aviso rápido al llegar a <= 3 bloques
  bombRetryDelay: 9.0,     // reaparece si no se acierta (mín. 2 veces)
  holdHeight: 0.52,
  alertAt: 20,
  spawnDelay: 0.45,
  pointsCrack: 60,
  pointsShatter: 180,
  pointsBomb: 500,
  motesN: 220,
};

/* v2.71 · REGLA FIJA DE DUELOS (cualquier campeonato, siempre): el rival en
 * persona se coloca a ~0,50 m a la DERECHA del borde derecho de la mesa y su
 * esfera/regalo ~0,50 m por detrás del borde lejano. DUEL_X se calcula en
 * init() con el DIMS real: tableHalfWidth + 0,50 ≈ 1,26 m. */
let DUEL_X = 1.2625;

/* v2.75 · AJUSTE DEL ARTISTA: en los duelos el WIZARD se coloca 25 cm más a
 * la DERECHA y 25 cm más ARRIBA de la REGLA FIJA (v2.71). La esfera y el aro
 * de chispas lo acompañan: la composición aprobada no cambia, solo se
 * recoloca entera. El hueco del ORBE (fuera de duelos) queda como siempre. */
const WIZ_DUEL_OFF = { x: 0.25, y: 0.25 };
/* AVT5 · fase 326 · el mago del duelo se RETIRA del borde: z −3.82 →
 * −4.50 (1.53 m tras el borde lejano) — a 0.85 m el sprite flotante leía
 * «de pie sobre la mesa» desde varias cámaras del salón (orden del dueño:
 * «Wizard se sigue metiendo todo el cuerpo encima de la mesa»). La esfera
 * queda en su sitio (z −3.5, delante) y la composición sigue intacta. */
const WIZ_DUEL_Z = -4.50;

/* v2.72 · SUPERPODERES PROPIOS del WIZARD en duelos (LOS ORIGINALES de
 * antes de las etapas de habilidad — NO los del CLOWN). Mismo motor de dos
 * fases (aviso «SUPERPODER» de 2 s con la partida congelada → efecto en
 * pleno rallye), pero los efectos son los SUYOS:
 *  · BOLA LOCA — la bola se hace MÁS GRANDE, CAMBIA DE COLOR sin parar
 *    (ciclo arcoíris arcano) y navega con movimiento ALGO ERRÁTICO
 *    (vaivén lateral sinusoidal + ráfagas aleatorias cortas).
 *  · PORTALES MÁGICOS — se abren DOS agujeros SOBRE la mesa (uno a cada
 *    lado de la red, anillo portals.webp del artista girando encima):
 *    la bola que bota dentro de un agujero SALE DISPARADA por el otro. */
const WIZ_POWER = {
  chance: 0.32,        // probabilidad por bola que viene hacia ti
  cooldown: 13.0,      // s entre superpoderes
  minRallyHits: 1,     // mínimo de golpes del rallye
  warn: 2.0,           // s de aviso con el cartel SUPERPODER
  duration: 8.0,       // s de duración de la BOLA LOCA
};
const LOCA_BALL = {
  scale: 1.65,         // la bola crece (x1,65 — radio físico acompaña)
  hueSpeed: 0.30,      // vueltas de rueda de color por segundo
  swayAmp: 4.0,        // vaivén lateral sinusoidal (m/s²)
  swayFreq: 8.5,       // frecuencia del vaivén (rad/s ≈ 1,35 Hz)
  jitter: 2.5,         // ráfaga aleatoria extra (m/s², signo alternante)
  jitterEvery: 0.22,   // s entre ráfagas aleatorias
};
const WIZ_PORTALS = {
  duration: 9.0,       // s con los portales abiertos
  // v2.73 (petición del artista): MÁS GRANDES y en la PARTE CENTRAL de la
  // mesa — agujero 0,14→0,19 m, anillo 0,46→0,62 m, offX 0,34→0,18 y
  // offZ 0,52→0,34 (los dos flanqueando la red, casi en el eje).
  holeR: 0.19,         // radio del AGUJERO sobre la mesa (m, diana)
  ring: 0.62,          // tamaño del anillo portals.webp (m)
  offX: 0.18,          // separación lateral desde el eje central (m)
  offZ: 0.34,          // distancia de cada agujero a la red (m)
  pop: 1.15,           // impulso vertical mínimo al salir (m/s)
  centerNudge: 0.9,    // empujón suave hacia el centro de la mesa (m/s)
  cd: 0.45,            // s mínimo entre teletransportes (anti-bucle)
};

/* Escena del nivel (posiciones en el RIG del juego). La mesa vive en
 * tableCenterZ=-1.6 con halfLength 1.37; el corredor llega hasta la pared
 * del fondo de la sala (roomFrontZ=-5.55) y el portal cuelga en ella. */
function sceneConfig() {
  const cz = (DIMS && DIMS.tableCenterZ) || -1.6;
  const hl = (DIMS && DIMS.tableHalfLength) || 1.37;
  const hw = (DIMS && DIMS.tableHalfWidth) || 0.7625;
  const top = (DIMS && DIMS.tableTopY) || 0.76;
  return {
    tableNearZ: cz + hl,          // -0.23 borde del jugador
    corridorZ0: cz - hl,          // -2.97 borde lejano de la mesa original
    corridorZ1: -5.40,            // extremo del corredor (pared en -5.55)
    halfW: hw,
    topY: top,
    wallH: 0.9,                   // altura de los cristales mágicos
    // v2.61: el ORBE flota sobre el CENTRO del corredor (zona de ampliación
    // de la mesa), sin tapar al mago; el portal apenas despega de la pared.
    // v2.71: la Y real del centro se DERIVA en build() del cfg activo
    // (topY + floor(radiusOuter)·brickSize + brickSize/2) para que el orbe
    // repose SIEMPRE sobre la mesa con cualquier rejilla (normal/compleja).
    // y referencial histórica: 1.42 (normal v2.69 y compleja).
    orb: { y: 1.42, z: -4.19 },   // centro del ORBE (y real = derivada en build)
    portal: { x: 0, y: 1.18, z: -5.44, size: 1.7, rotSpeed: 0.9 },
    wizard: { x: 1.62, z: -4.5, baseY: 1.0, width: 1.7 },
    // v2.64: marcador SUBIDO (y 2.06→2.48) — con y=2.06 su borde inferior
    // (1.86) cortaba la parte alta del orbe (cima 2.02) y tapaba la visión;
    // ahora flota 0.26 m por encima de la cima, sin tocarla nunca.
    hud: { y: 2.48, z: -3.6 },
    // v2.70: cartel de entrada MUY POR ENCIMA de todo — el orbe llega a 2,09
    // (variante compleja), el HUD flota en 2,28–2,68 y el marcador del núcleo
    // llega a 2,375; el cartel a 2,95 nunca interfiere con personajes ni
    // elementos del diseño (petición del artista: nada en la línea de visión).
    // v2.130 · FIX: el techo de la sala está en 2,85 m (roomHeight) y el
    // cartel a 2,95 metía su borde superior (3,18) DENTRO del techo. Baja a
    // 2,55: borde superior 2,78 (0,07 de aire) y sigue por encima del
    // marcador (2,375) y de la cabeza del mago.
    cartel: { y: 2.55, z: -2.9 },
    ban: { y: 1.52, z: -3.3 },
    ballColors: [0x7fe3ff, 0xffd257, 0xd98cff],
  };
}
let SC = null;   // se rellena en init() (DIMS ya disponible)

/* MAGIA: parámetros heredados de la temática (mesa de estrellas, audio…) */
const MAGIA = {
  wizardOn: false,          // MAGIA2: el mago SÍ está en las pruebas (maestro de ceremonias) — _rivalOn sigue en false
  spriteWidth: 1.7, baseY: 1.0, z: -4.5,          // WIZARD (junto al orbe)
  portal: { size: 1.7, y: 1.18, z: -5.44, x: 0, rotSpeed: 0.9 },
  thresholds: { picandoRallyHits: 7, loosingDiff: 6, comboRally: 6, surprisedRally: 3 },
  apexMin: 0.38, wallRest: 0.82,
  musicVol: 0.15,   // BSO real del campeonato, bajita como la de La Locura
};

/* ------------------------------- utilidades -------------------------------- */
function magiaCanvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }

function mistTexture() {
  const cv = magiaCanvas(128, 128);
  const c = cv.getContext('2d');
  const gr = c.createLinearGradient(0, 0, 128, 0);
  gr.addColorStop(0, 'rgba(220,205,255,0.0)');
  gr.addColorStop(0.5, 'rgba(220,205,255,0.55)');
  gr.addColorStop(1, 'rgba(220,205,255,0.0)');
  c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  return t;
}

function starTexture() {
  const cv = magiaCanvas(64, 64);
  const c = cv.getContext('2d');
  c.translate(32, 32);
  c.fillStyle = '#fff';
  c.beginPath();
  // v2.73 FIX: puntas cada 72° + valles a +36° — la versión anterior
  // saltaba cada 144° y zigzagueaba sobre sí misma (no parecía estrella)
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const a2 = a + Math.PI / 5;
    c.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
    c.lineTo(Math.cos(a2) * 11, Math.sin(a2) * 11);
  }
  c.closePath(); c.fill();
  return new THREE.CanvasTexture(cv);
}

/** Disco suave (glow/estelas) — radial gradient con alfa real. */
function softTexture() {
  const cv = magiaCanvas(64, 64);
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

function starTextureMagia() {
  const cv = magiaCanvas(64, 64);
  const c = cv.getContext('2d');
  c.translate(32, 32);
  // v2.73: halo suave alrededor — se lee como estrella titilante mágica
  const halo = c.createRadialGradient(0, 0, 2, 0, 0, 30);
  halo.addColorStop(0, 'rgba(191,227,255,0.5)');
  halo.addColorStop(1, 'rgba(191,227,255,0)');
  c.fillStyle = halo;
  c.beginPath(); c.arc(0, 0, 30, 0, Math.PI * 2); c.fill();
  // v2.73 FIX: ESTRELLA de 5 puntas bien construida (puntas cada 72°,
  // valles a +36°) — antes el trazo zigzagueaba y salía una mancha
  c.strokeStyle = '#bfe3ff'; c.fillStyle = 'rgba(191,227,255,0.9)';
  c.lineWidth = 2.5;
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const a2 = a + Math.PI / 5;
    c.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
    c.lineTo(Math.cos(a2) * 10.5, Math.sin(a2) * 10.5);
  }
  c.closePath(); c.fill(); c.stroke();
  return new THREE.CanvasTexture(cv);
}

/** Cara del BLOQUE RELOJ (prórroga): esfera negra, índice dorado, manecillas. */
function clockTexture() {
  const cv = magiaCanvas(256, 256);
  const c = cv.getContext('2d');
  c.fillStyle = '#0d0d12'; c.fillRect(0, 0, 256, 256);
  c.strokeStyle = '#f6d34c'; c.lineWidth = 10;
  c.beginPath(); c.arc(128, 128, 104, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    c.beginPath();
    c.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
    c.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
    c.stroke();
  }
  c.strokeStyle = '#fff'; c.lineWidth = 8; c.lineCap = 'round';
  c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 66); c.stroke();
  c.beginPath(); c.moveTo(128, 128); c.lineTo(172, 148); c.stroke();
  c.fillStyle = '#f6d34c';
  c.beginPath(); c.arc(128, 128, 9, 0, Math.PI * 2); c.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* v2.63 · BISEL de los ladrillos del orbe (el estilo del ARKANOID de La
 * Locura): textura en ESCALA DE GRISES con luz arriba, sombra abajo, marco
 * oscuro exterior y bisel claro interior. El material la multiplica por el
 * color de instancia (rojo/marrón) → ladrillo tallado en las 6 caras. */
function brickBevelTexture() {
  const cv = magiaCanvas(128, 128);
  const c = cv.getContext('2d');
  const grd = c.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, '#d2d2d2');
  grd.addColorStop(0.14, '#ffffff');      // bisel superior iluminado
  grd.addColorStop(0.55, '#a8a8a8');
  grd.addColorStop(0.86, '#717171');      // sombra inferior
  grd.addColorStop(1, '#5a5a5a');
  c.fillStyle = grd;
  c.fillRect(0, 0, 128, 128);
  // junta oscura entre ladrillos (marco exterior)
  c.strokeStyle = 'rgba(0,0,0,0.62)';
  c.lineWidth = 7;
  c.strokeRect(0, 0, 128, 128);
  // bisel interior claro tallado
  c.strokeStyle = 'rgba(255,255,255,0.4)';
  c.lineWidth = 3;
  c.strokeRect(5, 5, 118, 118);
  // destello especular diagonal suave
  const sh = c.createLinearGradient(0, 128, 128, 0);
  sh.addColorStop(0.32, 'rgba(255,255,255,0)');
  sh.addColorStop(0.5, 'rgba(255,255,255,0.17)');
  sh.addColorStop(0.68, 'rgba(255,255,255,0)');
  c.fillStyle = sh;
  c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ============================================================================
 *  WizardRival — el mago con las 12 pinturas del artista (mismo pipeline
 *  asíncrono que siempre). v2.60: flota JUNTO AL ORBE (posición nueva del
 *  mapa) y sin portal-regalo delante (el portal grande es el del fondo).
 *  v2.71 · DUELOS: el mago en persona se coloca según la REGLA FIJA
 *  (~0,50 m a la derecha del borde derecho de la mesa) y recupera su
 *  ESFERA (regalo.webp): el elemento gráfico que tapa su mitad inferior y
 *  GIRA sobre su centro (como el regalo del CLOWN, con giro propio).
 *  ============================================================================ */
/* Esfera del mago en duelos: tamaño/altura calibrados para cubrir SU MITAD
 * INFERIOR sin tocar la cara (sprite 1,7×0,85 flotando con dy duelDy).
 * v2.73 (petición del artista): el WIZARD sube ~15 cm en los duelos
 * (duelDy −0,38 → −0,23) y la esfera lo acompaña (y 0,68 → 0,83) para
 * seguir tapando exactamente la misma parte baja. Además YA NO gira de
 * canto: gira SOBRE SÍ MISMA (en su propio plano) y queda SIEMPRE
 * PERPENDICULAR a la cámara (billboard de guiñada en update()).
 * v2.78: la esfera «un 33% más grande» NO SE VIO — el dibujo de regalo.webp
 * sólo ocupa el 75% de su lienzo (el resto es brillo transparente), así que
 * agrandar el PLANO 0,85 → 1,13 dejó el círculo VISIBLE en ~0,85 m.
 * v2.80 (petición del artista): regalo.webp RECORTADO a su círculo real
 * (772×781 px, sin margen transparente — misma regla que los troqueles) y
 * esfera de 1,34 m VISIBLES con la base en el suelo (centro a size/2).
 * Con R=0,67 el círculo cubre por completo el corte inferior del sprite
 * (borde a 1,02 m y ±0,45 m de ancho incluso en la pose focused, la más
 * ancha) aunque el jugador se incline, y su parte alta (1,34 m) queda por
 * debajo de la cara del mago (~1,5–1,85 m): tapa la parte de abajo, deja
 * ver al personaje. Por anclar la base al suelo NO sube/baja con duelDy. */
const WIZ_GIFT = { size: 1.34, y: 0.67, z: -3.5, spin: 0.9, duelDy: -0.23 };
class WizardRival {
  constructor(ctrl) {
    this.ctrl = ctrl;
    this.game = ctrl.game;
    this.data = ctrl.manifest;
    this.inited = false;
    this.state = '';
    this.applied = false;
    this.texs = {};
    this.spriteBaseY = MAGIA.baseY + 0.525;
    this._starBaseY = MAGIA.baseY + 0.855 + 0.055;  // v2.70: base real de las estrellas
    this._duel = false;                             // v2.70: modo DUELO (centrado)
  }

  build() {
    if (this.inited) return;
    this.inited = true;
    const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.sprite = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.75), mat);
    this.sprite.position.set(MAGIA.portal.x + SC.wizard.x, this.spriteBaseY, SC.wizard.z);
    this.sprite.renderOrder = 6;
    this.sprite.visible = false;
    this.game.rig.add(this.sprite);

    // anillo de GOTAS (victoria de WIZARD = derrota del jugador)
    this.stars = new THREE.Group();
    const dropTex = starTexture();
    const starGeo = new THREE.PlaneGeometry(0.1, 0.1);
    for (let i = 0; i < 6; i++) {
      const sm = new THREE.MeshBasicMaterial({ map: dropTex, transparent: true, depthWrite: false });
      const st = new THREE.Mesh(starGeo, sm);
      const a = (Math.PI * 2 / 6) * i;
      st.position.set(Math.cos(a) * 0.26, Math.sin(a) * 0.12, 0.02);
      st.userData.phase = i;
      this.stars.add(st);
    }
    // v2.75 · «el círculo circular girador» — el aro de chispas que gira sobre
    // la cabeza del mago: 1,5 VECES más grande (petición del artista). El
    // scale del grupo agranda JUNTO el radio de la órbita y las chispas.
    this.stars.scale.setScalar(1.5);
    this.stars.position.set(MAGIA.portal.x + SC.wizard.x, MAGIA.baseY + 1.05, SC.wizard.z);
    this.stars.visible = false;
    this.game.rig.add(this.stars);
    this.applySpriteAspect(1024 / 512);

    // ESFERA del mago (regalo.webp) — v2.71 RECUPERADA para los DUELOS:
    // el elemento gráfico que tapa su mitad inferior y GIRA sobre su centro
    // (el «portal pequeño» retirado del mapa v2.60 vuelve con otro papel).
    // Se crea oculta y se muestra SOLO con el mago en persona (setDuel). 
    const GS = WIZ_GIFT;
    this.gift = new THREE.Group();
    this.giftMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.giftPlane = new THREE.Mesh(new THREE.PlaneGeometry(GS.size, GS.size), this.giftMat);
    this.giftPlane.renderOrder = 7;   // SIEMPRE por encima del sprite del mago
    this.gift.add(this.giftPlane);
    this.gift.position.set(DUEL_X, GS.y, GS.z);
    this.gift.visible = false;
    this.game.rig.add(this.gift);
    const bimg = new Image();
    bimg.onload = () => {
      const t = new THREE.Texture();
      t.colorSpace = THREE.SRGBColorSpace;
      t.image = bimg; t.needsUpdate = true;
      this.giftMat.map = t; this.giftMat.needsUpdate = true;
    };
    bimg.src = this.data.giftUrl;
    this.loadTextures();
  }

  loadTextures() {
    const urls = (this.data && this.data.stateUrls) || {};
    for (const st of Object.keys(urls)) {
      const tex = new THREE.Texture();
      tex.colorSpace = THREE.SRGBColorSpace;
      const img = new Image();
      img.onload = () => {
        tex.image = img;
        tex.needsUpdate = true;
        if (!this._aspectHooked) {
          this._aspectHooked = true;
          this.applySpriteAspect(img.width / img.height);
        }
        this.texs[st] = tex;
        if (this.state === st && !this.applied) this.applyStateTexture();
      };
      img.onerror = () => { /* sin arte para ese estado: sigue el anterior */ };
      img.src = urls[st];
    }
  }

  applySpriteAspect(ar) {
    if (!this.inited || !ar || !isFinite(ar)) return;
    let w = 1.4, h = 1.75;
    if (ar > 1.2) { w = MAGIA.spriteWidth; h = w / ar; }
    this.sprite.geometry.dispose();
    this.sprite.geometry = new THREE.PlaneGeometry(w, h);
    this.spriteBaseY = MAGIA.baseY + h / 2;
    this.sprite.position.y = this.spriteBaseY;
    this._starBaseY = MAGIA.baseY + h + 0.055;
    this.stars.position.y = this._starBaseY;
  }

  /** v2.71 · Modo DUELO: el mago se coloca según la REGLA FIJA de duelos
   *  (~0,50 m a la derecha del borde derecho de la mesa, detrás del borde
   *  lejano) — igual que el CLOWN en La Locura desde v2.71. En su hueco del
   *  orbe sigue flotando donde siempre. La esfera acompaña la x del duelo. */
  setDuel(on) {
    this._duel = !!on;
    if (!this.inited || !this.sprite) return;
    const cx = this._duel ? (DUEL_X + WIZ_DUEL_OFF.x) : (MAGIA.portal.x + SC.wizard.x);   // v2.75: +25 cm derecha
    const cz = this._duel ? WIZ_DUEL_Z : SC.wizard.z;
    const dy = this._duel ? (WIZ_GIFT.duelDy + WIZ_DUEL_OFF.y) : 0;   // v2.73: +15 cm · v2.75: +25 cm más
    this.sprite.position.set(cx, this.spriteBaseY + dy, cz);
    this.stars.position.set(cx, this._starBaseY + dy, cz);
    if (this.gift) {   // la esfera sigue al mago (x) — v2.78: base SIEMPRE en el suelo
      this.gift.position.x = cx;
      this.gift.position.y = WIZ_GIFT.y;   // size/2: la parte baja toca el suelo
    }
  }

  setState(name) {
    if (this.state === name) return;
    this.state = name;
    this.applied = false;
    this.applyStateTexture();
  }

  applyStateTexture() {
    const tex = this.texs[this.state];
    if (tex) {
      this.sprite.material.map = tex;
      this.sprite.material.needsUpdate = true;
      this.applied = true;
    }
  }

  update(dt, t) {
    void dt;
    if (!this.inited || !this.sprite.visible) return;
    // v2.71: posición según modo (duelo REGLA FIJA vs hueco del orbe)
    // v2.75: en duelo, +25 cm a la derecha y +25 cm arriba (WIZ_DUEL_OFF)
    const cx = this._duel ? (DUEL_X + WIZ_DUEL_OFF.x) : (MAGIA.portal.x + SC.wizard.x);
    const cz = this._duel ? WIZ_DUEL_Z : SC.wizard.z;
    const dy = this._duel ? (WIZ_GIFT.duelDy + WIZ_DUEL_OFF.y) : 0;
    this.sprite.position.set(cx, this.spriteBaseY + dy, cz);
    this.stars.position.set(cx, this._starBaseY + dy, cz);
    // v2.73: la ESFERA queda SIEMPRE PERPENDICULAR a la cámara (billboard
    // de guiñada) y gira SOBRE SÍ MISMA (en su propio plano) — tapa la
    // parte baja del mago desde cualquier ángulo; nunca más de canto.
    if (this.gift && this.gift.visible && this.giftPlane) {
      if (this.game.camera) {
        if (!this._wp) this._wp = new THREE.Vector3();
        this.game.camera.getWorldPosition(this._wp);
        this.gift.rotation.y = Math.atan2(
          this._wp.x - this.gift.position.x,
          this._wp.z - this.gift.position.z,
        );
      }
      this.giftPlane.rotation.z = -t * WIZ_GIFT.spin;
    }
    if (this.stars.visible) {
      this.stars.rotation.y = t * 1.6;
      for (const st of this.stars.children) {
        st.position.y = Math.sin(t * 3 + st.userData.phase) * 0.045;
        st.rotation.z = t * 2.2 + st.userData.phase;
      }
    }
  }

  hide() {
    if (!this.inited) return;
    this.sprite.visible = false;
    this.stars.visible = false;
    if (this.gift) this.gift.visible = false;
  }
}

/* ============================================================================
 *  WizardCartel — cartel de entrada «¡EL ORBE MÁGICO! · Intento N»
 *  ============================================================================ */
class WizardCartel {
  constructor(ctrl) { this.game = ctrl.game; this.t = -1; }
  build() {
    this.cv = magiaCanvas(1024, 280);
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false });
    this.group = new THREE.Group();
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7 * 280 / 1024), mat);
    this.group.add(this.plane);
    // v2.70: MUY por encima de todo (SC.cartel) — nunca en la línea de visión
    // del mago, del orbe ni del marcador (petición del artista).
    this.group.position.set(0, (SC.cartel || { y: 2.95 }).y, (SC.cartel || { z: -2.9 }).z);
    this.group.visible = false;
    this.game.rig.add(this.group);
  }
  show(round, kind) {
    const duel = kind === 'duel';   // v2.70: 'duel' = VS WIZARD · 'orb' = orbe
    const g = this.cv.getContext('2d');
    g.clearRect(0, 0, 1024, 280);
    g.fillStyle = 'rgba(18,12,38,0.92)';
    g.strokeStyle = '#c9a6ff';
    g.lineWidth = 10;
    const r = 40;
    g.beginPath();
    g.moveTo(r, 10); g.arcTo(1014, 10, 1014, 270, r); g.arcTo(1014, 270, 10, 270, r);
    g.arcTo(10, 270, 10, 10, r); g.arcTo(10, 10, 1014, 10, r);
    g.closePath(); g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#e2d6f6';
    g.font = '800 92px system-ui, sans-serif';
    g.fillText(tx(duel ? 'duel_new' : 'cartel_new'), 512, 105);
    g.fillStyle = '#eef2f6';
    g.font = '700 58px system-ui, sans-serif';
    g.fillText(tx(duel ? 'duel_vs' : 'cartel_vs', { n: round }), 512, 205);
    this.tex.needsUpdate = true;
    this.t = 0;
    this.group.visible = true;
  }
  update(dt) {
    if (this.t < 0 || !this.group.visible) return;
    this.t += dt;
    const sIn = Math.min(1, this.t / 0.45);
    const ease = 1 - Math.pow(1 - sIn, 3);
    const pulse = 1 + Math.sin(Math.max(0, this.t) * 6) * 0.05 * Math.max(0, 1 - this.t / 2.5);
    this.group.scale.setScalar(0.25 + 0.75 * ease * pulse);
    this.plane.material.opacity = this.t > 2.6 ? Math.max(0, 1 - (this.t - 2.6) / 0.5) : 1;
    if (this.t > 3.1) { this.group.visible = false; this.t = -1; }
  }
  hide() { if (this.group) { this.group.visible = false; this.t = -1; } }
}

/* ============================================================================
 *  WizardRanking — panel lateral. v2.60: filas del ORBE MÁGICO
 *  (R{n} · estrellas · puntos) y mejor puntuación persistente.
 *  ============================================================================ */
class WizardRanking {
  constructor(ctrl) { this.ctrl = ctrl; this.game = ctrl.game; }
  build() {
    this.cv = magiaCanvas(512, 720);
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false });
    this.group = new THREE.Group();
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62 * 720 / 512), mat);
    this.group.add(this.plane);
    this.group.position.set(1.46, 1.12, -1.7);
    this.group.rotation.y = -0.42;
    this.group.visible = false;
    this.game.rig.add(this.group);
    // v2.75 · INSIGNIA del campeonato (arte del artista): el LOGRO que se
    // gana al completar el camino. Carga perezosa; al llegar repinta el
    // panel y preside el palmarés (flanquea el título) si hay trofeo.
    try {
      const im = new Image();
      im.onload = () => { this._insignia = im; this.refresh(); };
      im.src = new URL('./assets/insignia.png', import.meta.url).href;
    } catch (e) { /* sin insignia: el panel queda como siempre */ }
    this.refresh();
  }
  refresh() {
    if (!this.cv) return;
    const c = this.ctrl;
    const g = this.cv.getContext('2d');
    g.clearRect(0, 0, 512, 720);
    g.fillStyle = 'rgba(18,12,38,0.9)';
    g.strokeStyle = 'rgba(201,166,255,0.85)';
    g.lineWidth = 8;
    g.beginPath();
    const r = 30;
    g.moveTo(r, 6); g.arcTo(506, 6, 506, 714, r); g.arcTo(506, 714, 6, 714, r);
    g.arcTo(6, 714, 6, 6, r); g.arcTo(6, 6, 506, 6, r);
    g.closePath(); g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#e2d6f6';
    g.font = '800 46px system-ui, sans-serif';
    g.fillText(tx('rank_title'), 256, 66);
    // v2.75: la INSIGNIA preside el ranking (sólo con el trofeo ganado):
    // dos copias flanqueando el título, como medallas del palmarés.
    if (c.trophy && this._insignia) {
      const _iw = this._insignia.naturalWidth || 512;
      const _ih = this._insignia.naturalHeight || 512;
      const _s = 68 / Math.max(_iw, _ih);
      const _w = _iw * _s, _h = _ih * _s;
      g.drawImage(this._insignia, 112 - _w / 2, 56 - _h / 2, _w, _h);
      g.drawImage(this._insignia, 400 - _w / 2, 56 - _h / 2, _w, _h);
    }
    g.fillStyle = '#9aa7b4';
    g.font = '600 27px system-ui, sans-serif';
    // v2.66: el nombre del jugador preside SU ranking (si lo escribió)
    let _pn = '';
    try { _pn = String(localStorage.getItem('pp_player_name') || '').trim().slice(0, 12); } catch (e) { /* */ }
    g.fillText(_pn ? '★ ' + _pn + ' ★' : tx('champ'), 256, 110);
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(40, 136); g.lineTo(472, 136); g.stroke();
    const rank = c.rank || [];
    const rows = rank.slice(-4).reverse();
    g.textBaseline = 'middle';
    if (c.trophy) {
      g.fillStyle = '#f6d34c';
      g.font = '800 30px system-ui, sans-serif';
      g.fillText('★ ' + tx('trophy_rank') + ' ★', 256, 168);
    }
    if (!rows.length) {
      g.fillStyle = '#75828f';
      g.font = '500 28px system-ui, sans-serif';
      g.fillText(tx('rank_empty1'), 256, c.trophy ? 250 : 236);
      g.fillText(tx('rank_empty2'), 256, c.trophy ? 290 : 276);
    }
    rows.forEach((row, i) => {
      const y = (c.trophy ? 222 : 186) + i * 64;
      g.textAlign = 'left';
      g.fillStyle = '#8b949c';
      g.font = '700 30px system-ui, sans-serif';
      g.fillText(`R${rank.length - i}`, 44, y);
      g.textAlign = 'center';
      g.fillStyle = row.w ? '#f6d34c' : '#75828f';
      g.font = '800 32px system-ui, sans-serif';
      const st3 = row.stars | 0;
      g.fillText(st3 > 0 ? '★'.repeat(st3) : (row.w ? '★' : '—'), 256, y);
      g.textAlign = 'right';
      g.fillStyle = row.w ? '#7fb069' : '#c8ced4';
      g.font = '700 30px system-ui, sans-serif';
      g.fillText(String(row.score | 0), 468, y);
    });
    // bloque de RÉCORDS (datos reales del juego — mismo bloque que La Locura)
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.beginPath(); g.moveTo(40, 446); g.lineTo(472, 446); g.stroke();
    {
      const st = (this.game.stats && this.game.stats.data) || null;
      const surv = this.game.survivalBest || 0;
      const recs = [
        st && st.bestRally > 0 ? tx('rec_rally', { n: st.bestRally }) : '',
        st && st.bestStreak > 0 ? tx('rec_streak', { n: st.bestStreak }) : '',
        surv > 0 ? tx('rec_surv', { n: surv }) : '',
      ].filter(Boolean);
      g.textAlign = 'left';
      g.font = '600 27px system-ui, sans-serif';
      recs.forEach((t2, i) => {
        const y = 484 + i * 44;
        g.fillStyle = i === 0 ? '#f6b73c' : '#c8ced4';
        g.fillText(t2, 48, y);
      });
    }
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.beginPath(); g.moveTo(40, 648); g.lineTo(472, 648); g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#e2d6f6';
    g.font = '700 30px system-ui, sans-serif';
    g.fillText(tx('rank_tot', { n: c.wins || 0, b: c.best || 0 }), 256, 688);
    this.tex.needsUpdate = true;
  }
  hide() { if (this.group) this.group.visible = false; }
}

/* Letrero procedural de reserva para el cartel de superpoder (sin arte). */
function paintPowerBanner() {
  const W = 1024, H = 557;
  const cv = magiaCanvas(W, H);
  const c = cv.getContext('2d');
  c.clearRect(0, 0, W, H);
  const r = 54;
  c.beginPath();
  c.moveTo(r, 14); c.arcTo(W - 14, 14, W - 14, H - 14, r); c.arcTo(W - 14, H - 14, 14, H - 14, r);
  c.arcTo(14, H - 14, 14, 14, r); c.arcTo(14, 14, W - 14, 14, r);
  c.closePath();
  c.fillStyle = 'rgba(20,12,40,0.94)'; c.fill();
  c.strokeStyle = '#c9a6ff'; c.lineWidth = 12; c.stroke();
  c.fillStyle = '#f6d34c';
  for (const [x, y, s] of [[170, 430, 1.0], [860, 140, 0.9], [880, 420, 0.7], [150, 150, 0.7]]) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath();
    c.moveTo(0, -34); c.quadraticCurveTo(7, -7, 34, 0);
    c.quadraticCurveTo(7, 7, 0, 34);
    c.quadraticCurveTo(-7, 7, -34, 0);
    c.quadraticCurveTo(-7, -7, 0, -34);
    c.fill(); c.restore();
  }
  c.fillStyle = '#ffffff';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '900 118px system-ui, sans-serif';
  c.fillText('SUPERPODER', W / 2, 218);
  c.fillStyle = '#c9a6ff';
  c.font = '900 96px system-ui, sans-serif';
  c.fillText('DE WIZARD!!', W / 2, 350);
  return cv.toDataURL('image/png');
}

/* ============================================================================
 *  WizardPowerSign — cartel anclado a la cabeza (mecánica v2.40 intacta).
 *  v2.60: anuncia la PISTOLA MÁGICA al empezar el JUEGO (el arte real del
 *  artista superpoder.webp, mismo mecanismo de recorte transparente v2.59).
 *  ============================================================================ */
class WizardPowerSign {
  constructor(ctrl) {
    this.ctrl = ctrl;
    this.game = ctrl.game;
    // v3.6.4-SDK4 · FASE 6: la fábrica del SDK (createPowerSign) sustituye
    // la copia — UNA sola fuente para el tablón de superpoder (WizardPowerSign).
    this._impl = createPowerSign(THREE, () => this.game, {
      coreo: 'clasica',
      arte: 'canvas1024',
      url: () => this.ctrl.manifest && this.ctrl.manifest.powerUrl,
      fallbackURL: () => paintPowerBanner(),
      dims: () => (window.__PP_CORE && window.__PP_CORE.DIMS) || null,
    });
    this.T_IN = this._impl.T_IN;
    this.T_HOLD = this._impl.T_HOLD;
    this.T_OUT = this._impl.T_OUT;
  }
  build() { this._impl.build(); }
  show(iconUrl) { this._impl.show(iconUrl); }
  hide() { this._impl.hide(); }
  update(dt) { this._impl.update(dt); }
  dispose() { this._impl.dispose(); }
  get group() { return this._impl.group; }   // acceso QA/interno (solo lectura)
}
/* ============================================================================
 *  WizardMap (v2.60) — el MISMO póster del artista anclado a la PARED
 *  IZQUIERDA, ahora con la ruta NUEVA de 2 paradas: ORBE MÁGICO → TROFEO.
 *  Mientras no haya trofeo, el anillo señala el ORBE y la casilla del
 *  TROFEO va tapada con el tapa.png de siempre. PERFECTAMENTE ESTÁTICO.
 *  ============================================================================ */
class WizardMap {
  constructor(ctrl) {
    this.ctrl = ctrl;
    this.game = ctrl.game;
    this.t = 0;
    // nodos del camino EN PÍXELES DEL ARTE oficial (medidos sobre mapa.webp):
    // v2.137: ARTE NUEVO del dueño (mapa.png 1380×752, MISMO lienzo) — nodos
    // NUMERADOS con espiral azul (1/3/5 magos · 2/4 orbes; el 5 va en BURBUJA,
    // sin anillo) → centros re-medidos con Hough + bbox dorado + perfil radial
    // (r = 120 × banda/107,5 para que el anillo abrace el borde dorado) y las
    // tapas usan tx/ty/ts PROPIOS (centro y escala) para cubrir anillo +
    // espiral numerada ENTERAS (un dígito cortado por el medallón se lee roto).
    // 0 WIZARD Nv. 1 · 1 PRUEBA: ORBE · 2 WIZARD Nv. 2 ·
    // 3 PRUEBA: ORBE COMPLEJO · 4 WIZARD Nv. 3 (JEFE FINAL). Al final del
    // camino espera el TROFEO (Varita Dorada, nodo 4 vencido).
    this.nodesPx = [
      { x: 229,  y: 258, r: 126, kind: 'wizard', lvl: 1, tapa: false },  // WIZARD Nv. 1
      { x: 456,  y: 508, r: 131, kind: 'orbe', lvl: 1, tapa: true,      // PRUEBA: ORBE
        tx: 456, ty: 490, ts: 1.18 },
      { x: 701,  y: 253, r: 122, kind: 'wizard', lvl: 2, tapa: true,    // WIZARD Nv. 2
        tx: 701, ty: 220, ts: 1.20 },
      { x: 966,  y: 506, r: 132, kind: 'orbe', lvl: 2, tapa: true,      // PRUEBA: ORBE COMPLEJO
        tx: 966, ty: 477, ts: 1.25 },
      { x: 1232, y: 162, r: 126, kind: 'wizard', lvl: 3, tapa: true,    // WIZARD Nv. 3 (final)
        tx: 1205, ty: 150, ts: 1.22 },
    ];
    this.currentIdx = 0;
    this.IMG_W = 1380;
    this.IMG_H = 752;
    this.PW = 1.68;
    this.PH = 1.68 * 752 / 1380;
    this.TAPA_W = 290 / 1380 * this.PW;
    this.TAPA_H = 300 / 752 * this.PH;
  }

  build() {
    if (this.inited) return;
    this.inited = true;
    this.group = new THREE.Group();
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(this.PW + 0.06, this.PH + 0.06, 0.022),
      new THREE.MeshStandardMaterial({ color: 0x1a1424, roughness: 0.85, metalness: 0.1 }),
    );
    back.position.z = -0.013;
    this.group.add(back);
    this.plane = new THREE.Mesh(
      new THREE.PlaneGeometry(this.PW, this.PH),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0 }),
    );
    this.group.add(this.plane);
    const murl = (this.ctrl.manifest && this.ctrl.manifest.mapUrl) || '';
    if (murl) {
      new THREE.TextureLoader().load(murl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        if (this.plane) {
          this.plane.material.map = tex;
          this.plane.material.opacity = 1;
          this.plane.material.needsUpdate = true;
        }
      });
    }
    this.tapas = [];
    this.tapasReady = false;
    const turl = (this.ctrl.manifest && this.ctrl.manifest.tapaUrl) || '';
    if (turl) {
      new THREE.TextureLoader().load(turl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        this.nodesPx.forEach((n, i) => {
          if (!n.tapa) return;
          // v2.137: la tapa puede llevar CENTRO y ESCALA propios (tx/ty/ts) —
          // en el arte nuevo la espiral numerada sube el punto de cobertura.
          const s = n.ts || n.tapaScale || 1;
          const m = new THREE.Mesh(
            new THREE.PlaneGeometry(this.TAPA_W * s, this.TAPA_H * s),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
          );
          const p = this._pxToLocal(
            (n.tx !== undefined) ? n.tx : n.x,
            (n.ty !== undefined) ? n.ty : n.y,
          );
          m.position.set(p[0], p[1], 0.003);
          m.renderOrder = 2;
          this.group.add(m);
          this.tapas.push({ idx: i, mesh: m });
        });
        this.tapasReady = true;
        this.refresh();
      });
    }
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.118, 0.144, 48),
      new THREE.MeshBasicMaterial({
        color: 0xf6d34c, transparent: true, depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.marker.material.opacity = 0.9;
    this.marker.position.z = 0.006;
    this.marker.renderOrder = 3;
    this.group.add(this.marker);
    this.group.position.set(-2.98, 1.5, -0.9);
    this.group.rotation.y = Math.PI / 2;
    this.group.visible = false;
    this.game.rig.add(this.group);
    this.refresh();
  }

  _pxToLocal(px, py) {
    return [(px / this.IMG_W - 0.5) * this.PW, (0.5 - py / this.IMG_H) * this.PH];
  }

  /** Nodo actual: campeón = ruta completa sin anillo; si no, la etapa del
   *  camino (0–4) señala el reto actual (v2.70: ruta de 5 etapas). */
  _computeCurrent() {
    if (this.ctrl && this.ctrl.trophy) return -1;
    return Math.min(Math.max((this.ctrl && this.ctrl.stage) | 0, 0), 4);
  }

  refresh() {
    if (!this.group) return;
    this.currentIdx = this._computeCurrent();
    const st = this.ctrl ? (this.ctrl.stage | 0) : 0;
    const realSt = (this.ctrl && this.ctrl._replay) ? (this.ctrl._replay.stage | 0) : st;
    const maxSt = Math.max(realSt, st);
    const maxIdx = Math.min(maxSt, this.nodesPx.length - 1);
    const champion = this.currentIdx < 0 || maxSt >= 5;
    if (this.tapas && this.tapas.length) {
      for (const t of this.tapas) {
        // Las casillas descubiertas NUNCA vuelven a taparse aunque se rejuegue una etapa anterior.
        t.mesh.visible = !champion && !ppDbg() && maxIdx < t.idx;
      }
    }
    if (this.marker) {
      this.marker.material.color.setHex(0xf6d34c);   // v2.96: dorado de nuevo
      this.marker.visible = !champion;
      if (!champion) {
        const n = this.nodesPx[this.currentIdx];
        const p = this._pxToLocal(n.x, n.y);
        this.marker.position.x = p[0];
        this.marker.position.y = p[1];
        this.marker.scale.setScalar(n.r / 120);
      }
    }
  }

  /** v2.96 · REJUGAR: resalta el nodo apuntado con la pala (azul y algo
   *  mayor); -1 devuelve el anillo dorado al nodo actual. */
  hover(idx) {
    if (!this.marker) return;
    if (idx < 0 || idx >= this.nodesPx.length) { this.refresh(); return; }
    const n = this.nodesPx[idx];
    const p = this._pxToLocal(n.x, n.y);
    this.marker.visible = true;
    this.marker.material.color.setHex(0x7ec8ff);
    this.marker.position.x = p[0];
    this.marker.position.y = p[1];
    this.marker.scale.setScalar((n.r / 120) * 1.22);
  }

  update() {
    /* estático a propósito (v2.37) */
  }

  hide() { if (this.group) this.group.visible = false; }
}

/* ============================================================================
 *  MAGIA2 · fase 337 · LAS DOS PRUEBAS NUEVAS DEL CAMPEONATO DE LA MAGIA
 * ----------------------------------------------------------------------------
 *  «LA RECETA DEL GRIMORIO» (etapa 2 · stage 1) y «LA BOLA LOCA SE ESCAPA»
 *  (etapa 4 · stage 3) sustituyen a las dos pruebas del ORBE MÁGICO (que
 *  sale de Magia: posible renacimiento como reto rejugable o en la Academia).
 *
 *  CONTRATO (idéntico al del orbe — ChampLoader no cambia):
 *    start / stop / dispose / reenter / step(dt) / trigger() / active /
 *    buildCfg() / L — testStep y testActive del export siguen llamando a
 *    CTRL.level.step y CTRL.level.active.
 *
 *  MAGO MAESTRO DE CEREMONIAS (re-especificación del guard v2.63): el mago
 *  SE QUEDA en escena durante las pruebas (su hueco del salón, no la
 *  posición de duelo) y conduce las poses por progreso + eventos con
 *  transitorio (mcUpdate). SIN motor de emociones de duelo ni taunts:
 *  _rivalOn sigue en false dentro de las pruebas (cero superpoderes).
 *
 *  PRESUPUESTO QUEST (r60): pools pre-creados en build(), cero asignaciones
 *  por frame (sólo vectores temporales reutilizados), dispose() completo.
 *  Física de prueba propia vía testStep/testActive — el núcleo, c04/c05 y
 *  la física de bola del core NO se tocan (SHA 2cefe047).
 *  ============================================================================ */

/* MAGIA2 · fallas y dianas compartidas — MAGIA3: los 9 ingredientes del
 * dueño (i1..i9.png en assets/pocima/): hongos, cristal, hojas, rubí,
 * burbuja, pluma, flor, baya y salamandra. */
const RECETA_ING = [
  { key: 'ing0', nombre: 'HONGOS', nombreEn: 'MUSHROOMS' },
  { key: 'ing1', nombre: 'CRISTAL', nombreEn: 'CRYSTAL' },
  { key: 'ing2', nombre: 'HOJAS', nombreEn: 'LEAVES' },
  { key: 'ing3', nombre: 'RUBÍ', nombreEn: 'RUBY' },
  { key: 'ing4', nombre: 'BURBUJA', nombreEn: 'BUBBLE' },
  { key: 'ing5', nombre: 'PLUMA', nombreEn: 'FEATHER' },
  { key: 'ing6', nombre: 'FLOR', nombreEn: 'FLOWER' },
  { key: 'ing7', nombre: 'BAYA', nombreEn: 'BERRY' },
  { key: 'ing8', nombre: 'SALAMANDRA', nombreEn: 'SALAMANDER' },
];

/* POC6 · color de ESTELA por ingrediente (las copias que vuelan al caldero
 * cuando un ingrediente se completa dejan rastro de su propio color). */
const ING_COLORES = [0x7c4dcf, 0x38b6ff, 0x3fae4c, 0xe04040, 0x3fd4e0,
  0x8e5ae0, 0xf2c531, 0x9a35b5, 0x8a6b3a];

/* MAGIA3 · fase 348 · almacén de los artefactos NUEVOS del dueño
 * (assets/pocima/): 3 GLB + los PNG del montaje. La precarga es asíncrona en
 * init(); si algo falla, la prueba degrada con respaldo pintado (el patrón
 * FALLBACK PINTADO de la casa). */
const POCIMA = {
  n: 0, fails: 0, total: 0,
  caldero: null, mesa: null, barita: null,
  tex: {},                 // nombre → THREE.Texture
  ingTex: [],              // 9 texturas de ingredientes (i1..i9)
  ready() { return this.n + this.fails >= this.total && this.total > 0; },
  glbOk() { return !!(this.caldero && this.mesa && this.barita); },
};

/* MAGIA4 · almacén de los 10 PNG + avatar 3D wizard.glb de la etapa 4. */
const CRISTAL = {
  n: 0, fails: 0, total: 0,
  estados: [],             // cristal1..cristal5
  magia: [],               // [azul, verde, roja]
  bomba: null,
  vortice: null,
  ready() { return this.n + this.fails >= this.total && this.total > 0; },
};

/* Vórtice de salida (bote en espera) — reutiliza el anillo del artista
 * (portals.webp vía manifest.portalsUrl) con respaldo pintado. */
class PruebaMagia {
  constructor(ctrl, kind) {
    this.ctrl = ctrl;
    this.game = ctrl.game;
    this.kind = kind;                    // 'receta' | 'escape'
    this.stage = kind === 'escape' ? 3 : 1;
    this.active = false;
    this.inited = false;
    this.phase = 'idle';
    this.phaseT = 0;
    this.L = this.buildCfg();
    // reloj / marcador
    this.time = 0;
    this.score = 0;
    this.fallos = 0;          // RECETA: frascos equivocados · ESCAPE: roturas
    this.racha = 0;           // ESCAPE: golpes limpios acumulados
    this.hitsSinceSpawn = 0;
    this.dryStreak = 0;
    // HUD / carteles
    this._msg = '';
    this._msgT = 0;
    this._hudDirty = true;
    this._lastSec = -1;
    // maestro de ceremonias (transitorio por evento)
    this._mcSt = '';
    this._mcT = 0;
    // bola (pool de 1 — la bola principal del core)
    this.spawnCd = 0;
    this._ballSaved = null;
    this._netParts = null;
    this._trail = [];
    this._trailT = 0;
    this._tokLast = 0;
    // fx pools (pre-creados)
    this._poofs = [];
    this._vapors = [];
    this._arc = null;
    // temps (sin GC en el bucle)
    this._tA = new THREE.Vector3();
    this._tB = new THREE.Vector3();
    this._tC = new THREE.Vector3();
    this._prevBallPos = new THREE.Vector3();
    this._hasPrevBall = false;
    this._extra = (ball) => this._collide(ball);
  }

  buildCfg() {
    return Object.assign({}, this.kind === 'escape' ? ESCAPE : RECETA);
  }

  /* ------------------------------- texturas -------------------------------- */
  /** Frasco pintado (fallback del arte del artista): cristal + ingrediente. */
  _texJar(idx) {
    const cv = magiaCanvas(256, 256);
    const c = cv.getContext('2d');
    const ING = RECETA_ING[idx];
    // cuerpo del frasco
    c.fillStyle = 'rgba(210,225,255,0.20)';
    c.strokeStyle = '#cfe3ff';
    c.lineWidth = 10;
    this._jarPath(c);
    c.fill(); c.stroke();
    // brillo de cristal
    c.fillStyle = 'rgba(255,255,255,0.30)';
    c.fillRect(70, 88, 24, 108);
    // contenido por ingrediente
    c.save();
    this._jarPath(c);
    c.clip();
    if (idx === 0) {          // OJO DE SAPO: baba verde + ojo
      c.fillStyle = '#4d7c2b'; c.fillRect(58, 150, 140, 80);
      c.fillStyle = '#f2efe4'; c.beginPath(); c.arc(128, 158, 34, 0, 7); c.fill();
      c.fillStyle = '#7c9a2f'; c.beginPath(); c.arc(128, 158, 19, 0, 7); c.fill();
      c.fillStyle = '#111'; c.beginPath(); c.arc(128, 158, 9, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(121, 150, 4, 0, 7); c.fill();
    } else if (idx === 1) {   // SETA: sombrero rojo de lunares
      c.fillStyle = '#e8dcc6'; c.fillRect(58, 196, 140, 34);
      c.fillStyle = '#d23a2a'; c.beginPath();
      c.arc(128, 196, 52, Math.PI, 0); c.closePath(); c.fill();
      c.fillStyle = '#fff';
      for (const [x, y, r] of [[104, 178, 9], [138, 168, 11], [162, 184, 8]]) {
        c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      }
    } else {                  // POLVO DE ESTRELLA: polvo violeta + estrellitas
      c.fillStyle = '#5b2a86'; c.fillRect(58, 160, 140, 70);
      const star = (x, y, r, col) => {
        c.fillStyle = col; c.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (Math.PI / 5) * i;
          const rr = i % 2 ? r * 0.45 : r;
          const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath(); c.fill();
      };
      star(118, 186, 16, '#f6d34c');
      star(152, 200, 11, '#ffe9a8');
      star(100, 206, 8, '#fff');
    }
    c.restore();
    // tapa
    c.fillStyle = '#8a5a2b';
    c.fillRect(76, 52, 104, 26);
    c.fillStyle = '#6e4520';
    c.fillRect(70, 74, 116, 12);
    c.fillStyle = 'rgba(228,215,245,0.95)';
    c.font = '700 30px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(TL === 'en' ? ING.nombreEn : ING.nombre, 128, 244);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _jarPath(c) {
    c.beginPath();
    c.moveTo(78, 80);
    c.lineTo(178, 80);
    c.lineTo(190, 116);
    c.lineTo(190, 222);
    c.quadraticCurveTo(190, 240, 172, 240);
    c.lineTo(84, 240);
    c.quadraticCurveTo(66, 240, 66, 222);
    c.lineTo(66, 116);
    c.closePath();
  }

  /** POC5 · TEXTURA DE NUBES (fractal de blobs suaves) para los humos —
   *  mucho más creíble que el halo radial liso de softTexture(): 34 blobs
   *  solapados con radios y alfas aleatorios + núcleo denso. Se genera UNA
   *  vez y la comparten el humillo blanco y la niebla verdosa. */
  _texPuf() {
    if (this._pufTex) return this._pufTex;
    const cv = magiaCanvas(256, 256);
    const c = cv.getContext('2d');
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * 6.28;
      const rr = Math.random() * 74;
      const x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr * 0.8;
      const r = 22 + Math.random() * 52;
      const g2 = c.createRadialGradient(x, y, 0, x, y, r);
      const al = 0.16 + Math.random() * 0.3;
      g2.addColorStop(0, 'rgba(255,255,255,' + al.toFixed(3) + ')');
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g2;
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
    const gn = c.createRadialGradient(128, 128, 0, 128, 128, 96);
    gn.addColorStop(0, 'rgba(255,255,255,0.42)');
    gn.addColorStop(0.7, 'rgba(255,255,255,0.16)');
    gn.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gn;
    c.beginPath(); c.arc(128, 128, 96, 0, 7); c.fill();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    this._pufTex = t;
    return t;
  }

  /** Caldero pintado (fallback). */
  _texCaldero() {
    const cv = magiaCanvas(256, 224);
    const c = cv.getContext('2d');
    c.fillStyle = '#2a2438';
    c.beginPath();
    c.moveTo(38, 84);
    c.quadraticCurveTo(128, 118, 218, 84);
    c.quadraticCurveTo(206, 196, 128, 204);
    c.quadraticCurveTo(50, 196, 38, 84);
    c.closePath();
    c.fill();
    c.strokeStyle = '#4a3f63'; c.lineWidth = 8;
    c.stroke();
    // boca + pócima burbujeante
    c.fillStyle = '#171226';
    c.beginPath(); c.ellipse(128, 88, 88, 22, 0, 0, 7); c.fill();
    c.fillStyle = '#7ee08a';
    c.beginPath(); c.ellipse(128, 90, 78, 16, 0, 0, 7); c.fill();
    c.fillStyle = '#aef0b6';
    for (const [x, y, r] of [[102, 86, 5], [132, 92, 7], [156, 85, 4]]) {
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
    // patas
    c.strokeStyle = '#2a2438'; c.lineWidth = 12;
    c.beginPath(); c.moveTo(78, 196); c.lineTo(62, 218); c.moveTo(178, 196); c.lineTo(194, 218); c.stroke();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** Rejilla de barras de luz (tira para el cilindro de la jaula). */
  _texJaula() {
    const cv = magiaCanvas(128, 256);
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 256);
    c.fillStyle = 'rgba(126,224,255,0.16)';
    c.fillRect(0, 0, 128, 256);
    c.fillStyle = '#9fe8ff';
    for (const x of [10, 44, 78, 112]) {
      c.fillRect(x - 4, 0, 8, 256);
      c.fillStyle = 'rgba(159,232,255,0.45)';
      c.fillRect(x - 7, 0, 14, 256);
      c.fillStyle = '#9fe8ff';
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** Pictograma de estado de la bola loca (grande/diminuta/fantasma/deriva). */
  _texPicto(st) {
    const cv = magiaCanvas(256, 256);
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(18,12,38,0.88)';
    c.strokeStyle = '#c9a6ff'; c.lineWidth = 8;
    this._roundRect(c, 12, 12, 232, 232, 30); c.fill(); c.stroke();
    const B = (x, y, r, hue, alpha) => {
      c.globalAlpha = alpha === undefined ? 1 : alpha;
      c.fillStyle = `hsl(${hue},85%,60%)`;
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.globalAlpha = 1;
    };
    const flecha = (x, y, dx, dy) => {
      c.strokeStyle = '#ffe9a8'; c.lineWidth = 10; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + dy); c.stroke();
      // punta triangular
      const ang = Math.atan2(dy, dx);
      const hx = x + dx, hy = y + dy;
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(hx - Math.cos(ang - 0.5) * 16, hy - Math.sin(ang - 0.5) * 16);
      c.lineTo(hx - Math.cos(ang + 0.5) * 16, hy - Math.sin(ang + 0.5) * 16);
      c.closePath();
      c.fillStyle = '#ffe9a8';
      c.fill();
    };
    if (st === 'grande') {
      B(128, 128, 58, 120);
      flecha(58, 128, -22, 0); flecha(198, 128, 22, 0);
      flecha(128, 58, 0, -22); flecha(128, 198, 0, 22);
    } else if (st === 'diminuta') {
      B(128, 128, 22, 200);
      flecha(70, 128, 26, 0); flecha(186, 128, -26, 0);
      flecha(128, 70, 0, 26); flecha(128, 186, 0, -26);
    } else if (st === 'fantasma') {
      B(128, 132, 52, 280, 0.32);
      c.globalAlpha = 0.75;
      c.strokeStyle = '#d98cff'; c.lineWidth = 7;
      c.beginPath(); c.arc(128, 132, 52, 0, 7); c.stroke();
      c.globalAlpha = 1;
      c.fillStyle = '#d98cff'; c.font = '700 44px system-ui'; c.textAlign = 'center';
      c.fillText('¿?', 128, 92);
    } else {                    // deriva
      B(110, 140, 44, 40);
      c.strokeStyle = '#ffb45e'; c.lineWidth = 10; c.lineCap = 'round';
      for (const y of [92, 128, 164]) {
        c.beginPath();
        c.moveTo(52, y - 14);
        c.bezierCurveTo(86, y - 30, 118, y + 2, 152, y - 14);
        c.stroke();
      }
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  /* --------------------------------- escena -------------------------------- */
  build() {
    if (this.inited) return;
    this.inited = true;
    const g = this.game;
    SC = sceneConfig();
    // HUD + cartel de resultado (grupos del rig)
    this.hudGroup = new THREE.Group();
    this.banGroup = new THREE.Group();
    this.hudCv = magiaCanvas(1024, 150);
    this.hudTex = new THREE.CanvasTexture(this.hudCv);
    this.hudTex.colorSpace = THREE.SRGBColorSpace;
    const hudM = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 0.34),
      new THREE.MeshBasicMaterial({ map: this.hudTex, transparent: true, depthWrite: false }),
    );
    hudM.position.set(0, SC.hud.y, SC.hud.z);
    this.hudGroup.add(hudM);
    this.banCv = magiaCanvas(1024, 512);
    this.banTex = new THREE.CanvasTexture(this.banCv);
    this.banTex.colorSpace = THREE.SRGBColorSpace;
    const banM = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 1.25),
      new THREE.MeshBasicMaterial({ map: this.banTex, transparent: true, depthWrite: false }),
    );
    banM.position.set(0, SC.ban.y, SC.ban.z);
    banM.visible = false;
    this.banGroup.add(banM);
    this._banM = banM;
    g.rig.add(this.hudGroup);
    g.rig.add(this.banGroup);
    this.hudGroup.visible = false;
    this.banGroup.visible = false;
    // vórtice de salida (anillo del artista con respaldo pintado)
    this._buildVortex();
    // estela (pool)
    const soft = softTexture();
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: this._trailColor(), transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._trail.push({ life: 0, sp });
    }
    // pools de fx
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0xffffff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._poofs.push({ life: 0, sp });
    }
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0x241a30, transparent: true,
        depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._vapors.push({ life: 0, sp });
    }
    this._arc = { life: 0, sp: null };
    const asp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: soft, color: 0xaef0b6, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    asp.visible = false;
    g.rig.add(asp);
    this._arc.sp = asp;
    // escena propia de la prueba
    this._buildScene();
  }

  _buildVortex() {
    const g = this.game;
    const grp = new THREE.Group();
    // Vórtice 3D real: toro rúnico exterior + aro interior + núcleo aditivo
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.022, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xc9a6ff, transparent: true, depthWrite: false, opacity: 0,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    grp.add(ring);
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.015, 8, 24),
      new THREE.MeshBasicMaterial({
        color: 0x7fe3ff, transparent: true, depthWrite: false, opacity: 0,
      }),
    );
    inner.rotation.x = Math.PI / 2;
    inner.position.y = 0.02;
    grp.add(inner);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softTexture(), color: 0xc9a6ff, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    glow.scale.setScalar(0.56);
    grp.add(glow);
    grp.visible = false;
    g.rig.add(grp);
    this._vortex = { grp, ring, inner, glow, t: -1, delay: 0 };
  }

  _segDistSqToPoint(a, b, p) {
    const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
    const apx = p.x - a.x, apy = p.y - a.y, apz = p.z - a.z;
    const abLenSq = abx * abx + aby * aby + abz * abz;
    let t = abLenSq > 1e-8 ? (apx * abx + apy * aby + apz * abz) / abLenSq : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = a.x + abx * t - p.x;
    const cy = a.y + aby * t - p.y;
    const cz = a.z + abz * t - p.z;
    return cx * cx + cy * cy + cz * cz;
  }

  _segHitPlaneZ(a, b, zPlane, out) {
    const dz0 = a.z - zPlane;
    const dz1 = b.z - zPlane;
    if ((dz0 > 0 && dz1 > 0) || (dz0 < 0 && dz1 < 0)) return false;
    const denom = dz0 - dz1;
    const t = Math.abs(denom) > 1e-6 ? dz0 / denom : 0.5;
    out.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, zPlane);
    return true;
  }

  /* --------------------------- ciclo de vida ------------------------------- */
  start() {
    const g = this.game;
    this.build();
    this.active = true;
    this.phase = 'intro';
    this.phaseT = 0.6;
    // escena: red fuera, marcador y rival IA fuera, mesa visible
    if (!this._netParts) this._netParts = this._findNetParts();
    for (const m of this._netParts) m.visible = false;
    g.tableGroup.visible = true;
    if (!(g.inAR && g.pstOn) && g.roomGroup) g.roomGroup.visible = true;
    g.scoreboardGroup.visible = false;
    g.aiPaddleMesh.visible = false;
    if (g.fanfareBanner && g.fanfareBanner.group) g.fanfareBanner.group.visible = false;
    g.confettiBurst = 0;
    g.rules.message = tx('msg_enter');
    g.rules.state = this.ctrl.stateName;   // el ÁRBITRO queda en pausa
    g.ball.ignoreNet = true;
    this._parkMainBall();
    this.hudGroup.visible = true;          // MAGIA2: HUD de la prueba (oculto en build/stop)
    // color de la bola principal (respaldo + tinte de la prueba)
    const m = g.ballMesh;
    if (m && m.material && !this._ballSaved) {
      this._ballSaved = {
        col: m.material.color.getHex(),
        em: m.material.emissive ? m.material.emissive.getHex() : null,
        ei: m.material.emissiveIntensity,
        sc: m.scale.x,
        op: m.material.opacity,
      };
      m.material.color.setHex(this._ballColor());
      if (m.material.emissive) m.material.emissive.setHex(this._ballEmissive());
    }
    this._resetStats();
    this._hudDirty = true;
    this._mcFlash('present', 2.0);
  }

  reenter() {
    if (!this.active) return;
    const g = this.game;
    g.rules.state = this.ctrl.stateName;
    g.tableGroup.visible = true;
    if (!(g.inAR && g.pstOn) && g.roomGroup) g.roomGroup.visible = true;
    g.scoreboardGroup.visible = false;
    g.aiPaddleMesh.visible = false;
    for (const m of this._netParts || []) m.visible = false;
    this._parkMainBall();
    this._hudDirty = true;
  }

  stop() {
    this.active = false;
    this.phase = 'idle';
    if (!this.inited) return;
    const g = this.game;
    this.hudGroup.visible = false;
    this.banGroup.visible = false;
    if (this._banM) this._banM.visible = false;
    this._hideScene();
    if (this._vortex) {
      this._vortex.grp.visible = false;
      this._vortex.t = -1;
      this._vortex.ring.material.opacity = 0;
      if (this._vortex.inner) this._vortex.inner.material.opacity = 0;
      this._vortex.glow.material.opacity = 0;
    }
    for (const t of this._trail) { t.life = 0; t.sp.visible = false; }
    for (const p of this._poofs) { p.life = 0; p.sp.visible = false; }
    for (const v of this._vapors) { v.life = 0; v.sp.visible = false; }
    if (this._arc && this._arc.sp) { this._arc.life = 0; this._arc.sp.visible = false; }
    // red y mesa de vuelta
    for (const m2 of this._netParts || []) m2.visible = true;
    g.tableGroup.visible = true;
    g.scoreboardGroup.visible = true;
    g.aiPaddleMesh.visible = true;
    g.ball.ignoreNet = false;
    g.ball.vel.set(0, 0, 0);
    g.ball.spin.set(0, 0, 0);
    g.ball.pos.set(0, DIMS.tableTopY + DIMS.ballRadius, DIMS.tableCenterZ + 0.25);
    g.ballMesh.visible = true;
    g.ballMesh.scale.setScalar(1);
    if (g.ballMesh && g.ballMesh.material && this._ballSaved) {
      g.ballMesh.material.color.setHex(this._ballSaved.col);
      if (g.ballMesh.material.emissive && this._ballSaved.em !== null) {
        g.ballMesh.material.emissive.setHex(this._ballSaved.em);
      }
      if (g.ballMesh.material.emissiveIntensity !== undefined && this._ballSaved.ei !== undefined) {
        g.ballMesh.material.emissiveIntensity = this._ballSaved.ei;
      }
      if (g.ballMesh.material.opacity !== undefined && this._ballSaved.op !== undefined) {
        g.ballMesh.material.opacity = this._ballSaved.op;
      }
      this._ballSaved = null;
    }
  }

  /** Liberación COMPLETA de GPU (regla de la casa en Quest). */
  dispose() {
    const g = this.game;
    this.stop();
    const kill = (root) => {
      if (!root) return;
      g.rig.remove(root);
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map && o.material.map.dispose) o.material.map.dispose();
          o.material.dispose();
        }
      });
    };
    kill(this.hudGroup);
    kill(this.banGroup);
    this._disposeScene();
    for (const t of this._trail) { g.rig.remove(t.sp); if (t.sp.material) t.sp.material.dispose(); }
    this._trail.length = 0;
    for (const p of this._poofs) { g.rig.remove(p.sp); if (p.sp.material) p.sp.material.dispose(); }
    this._poofs.length = 0;
    for (const v of this._vapors) { g.rig.remove(v.sp); if (v.sp.material) v.sp.material.dispose(); }
    this._vapors.length = 0;
    if (this._arc && this._arc.sp) { g.rig.remove(this._arc.sp); if (this._arc.sp.material) this._arc.sp.material.dispose(); }
    if (this._vortex) { kill(this._vortex.grp); this._vortex = null; }
    this.hudCv = this.hudTex = this.banCv = this.banTex = null;
    this.hudGroup = this.banGroup = this._banM = null;
    this.inited = false;
  }

  /* ------------------------------ step / fases ----------------------------- */
  step(dt) {
    if (!this.active || !this.inited) return;
    const g = this.game;
    if (this.phase === 'intro') {
      this.phaseT -= dt;
      this._parkMainBall();
      if (this.phaseT <= 0) this._startPlay();
    } else if (this.phase === 'play') {
      this._playStep(dt);
    } else if (this.phase === 'cierre') {
      this._parkMainBall();
      this._cierreStep(dt);
    } else if (this.phase === 'result') {
      this.phaseT -= dt;
      this._parkMainBall();
      if (this.phaseT <= 0) this._afterResult();
    }
    this._fxStep(dt);
    if (this._msgT > 0) {
      this._msgT -= dt;
      if (this._msgT <= 0) { this._msg = ''; this._hudDirty = true; }
    }
    if (this._hudDirty) this._paintHud();
  }

  /** GATILLO (serveTrigger): salta la intro / acelera el cierre. */
  trigger() {
    if (this.phase === 'intro') this.phaseT = 0;
    else if (this.phase === 'cierre' && this.phaseT > 0.6) this.phaseT = 0.6;
  }

  _startPlay() {
    this.phase = 'play';
    this._resetStats();
    this._startPlayExtra();
    this.spawnCd = 0.35;
    this._hudDirty = true;
  }

  /* ------------------------------ bola (pool 1) ---------------------------- */
  _parkMainBall() {
    const g = this.game;
    if (g.ball.pos.y > -5) {
      g.ball.pos.set(0, -10, 0);
      g.ball.vel.set(0, 0, 0);
      g.ball.spin.set(0, 0, 0);
      g.ballMesh.visible = false;
    }
  }

  _spawnBall() {
    const g = this.game;
    const px = (Math.random() - 0.5) * 0.1;
    const pz = SC.tableNearZ - 0.38;
    const py = SC.topY + 0.12;
    this._spawnPos = this._spawnPos || new THREE.Vector3();
    this._spawnPos.set(px, py, pz);
    this._vortex.grp.position.set(px, SC.topY + 0.06, pz);
    this._vortex.t = 0;
    this._vortex.delay = 0.22;
    this._vortex.grp.visible = true;
    g.ball.vel.set(0, 0, 0);
    g.ball.spin.set(0, 0, 0);
    g.ball.pos.copy(this._spawnPos);
    if (g.ball.__exPrev) g.ball.__exPrev.copy(g.ball.pos);
    g.ballMesh.visible = false;     // aparece al abrirse el vórtice
    this._waiting = true;
    this.spawnCd = 1e9;
    this._hasPrevBall = false;
    this.hitsSinceSpawn = 0;
  }

  _ballOut() {
    const g = this.game;
    g.ball.vel.set(0, 0, 0);
    g.ball.spin.set(0, 0, 0);
    g.ball.pos.set(0, -10, 0);
    g.ballMesh.visible = false;
    for (const t of this._trail) { t.life = 0; t.sp.visible = false; }
    this._waiting = true;
    this._hasPrevBall = false;
    this.spawnCd = this.L.spawnDelay || 0.8;
    this.hitsSinceSpawn = 0;
  }

  _vortexStep(dt) {
    const g = this.game;
    const mp = this._vortex;
    if (mp.t < 0) return;
    mp.t += dt;
    const k = Math.min(1, mp.t / 0.22);
    mp.ring.rotation.z += dt * 5.2;
    mp.ring.material.opacity = k;
    if (mp.inner) {
      mp.inner.rotation.z -= dt * 7.5;
      mp.inner.material.opacity = 0.9 * k;
    }
    mp.glow.material.opacity = 0.75 * k;
    if (mp.delay > 0) {
      mp.delay -= dt;
      if (mp.delay <= 0) {
        // ¡sale la bola! queda BOTANDO en el vórtice hasta el primer golpe
        g.ball.pos.set(this._spawnPos.x, SC.topY + DIMS.ballRadius, this._spawnPos.z);
        g.ball.vel.set(0, 0, 0);
        this._hold = true;
        this._holdT = 0;
        this._hasPrevBall = false;
        g.ballMesh.visible = true;
        if (g.ballMesh) g.ballMesh.position.copy(g.ball.pos);
        mp.delay = -1;
        this._waiting = false;
        this._applyStateSkin();
        g.audio.playOsc(660, 1320, 0.12, 'sine', 0.12, 0);
        if (g.renderer.xr.isPresenting) g.haptic(g.ballHand, 0.25, 60);
      }
    }
    if (mp.t > 0.55) {
      const fade = Math.max(0, 1 - (mp.t - 0.55) / 0.25);
      mp.ring.material.opacity = fade;
      if (mp.inner) mp.inner.material.opacity = 0.9 * fade;
      mp.glow.material.opacity = 0.75 * fade;
      if (mp.t > 0.8) { mp.grp.visible = false; mp.t = -1; }
    }
  }

  /** Bote en espera (mismo patrón v2.62 del orbe): arco determinista. */
  _holdStep(dt, pads, evs) {
    const g = this.game;
    let hit = false;
    for (const e of evs) { if (e.type === 'paddle') { hit = true; break; } }
    if (hit) {
      this._hold = false;
      if (g.ball.vel.z > -1.4) g.ball.vel.z = -3.4;
      if (g.ball.vel.y < 0.7) g.ball.vel.y = 1.05;
      try { g.audio.paddle(0, 0.85); } catch (e) { /* */ }
      if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.42, 75);
      this._onPlayerHit();
      return;
    }
    this._holdT += dt;
    const T2 = 0.95, H = this.L.holdHeight || 0.52;
    const p = (this._holdT % T2) / T2;
    g.ball.pos.set(this._spawnPos.x, SC.topY + DIMS.ballRadius + 4 * H * p * (1 - p), this._spawnPos.z);
    g.ball.vel.set(0, (4 * H * (1 - 2 * p)) / T2, 0);
    g.ball.spin.multiplyScalar(Math.max(0, 1 - dt * 2));
  }

  /* ------------------------ física + corredor (v2.64) ---------------------- */
  _collide(ball) {
    const p = ball.pos, v = ball.vel;
    const r = DIMS.ballRadius;
    let vyMin = 0;
    if (!ball.hold && !this._hold) {
      const gAbs = DIMS.gravity < 0 ? -DIMS.gravity : DIMS.gravity;
      vyMin = Math.sqrt(2 * gAbs * (this.L.minBounceHeight || 0.45));
    }
    if (p.z < SC.tableNearZ) {
      const lim = SC.halfW - r;
      if (p.x < -lim) { p.x = -lim; if (v.x < 0) { v.x = -v.x * MAGIA.wallRest; this._tok(p.x); } }
      else if (p.x > lim) { p.x = lim; if (v.x > 0) { v.x = -v.x * MAGIA.wallRest; this._tok(p.x); } }
      const topR = DIMS.tableTopY + r;
      if (vyMin > 0 && v.y > 0.15 && p.y <= topR + 0.004 &&
          Math.abs(p.x) <= DIMS.tableHalfWidth + r * 0.5 &&
          Math.abs(p.z - DIMS.tableCenterZ) <= DIMS.tableHalfLength) {
        if (v.y < vyMin) v.y = vyMin;
        const minRet = this.L.minReturnSpeed || 2.8;
        if (v.lengthSq() > 1e-6 && v.length() < minRet) v.setLength(minRet);
        if (Math.hypot(v.x, v.z) < 0.9 && v.z < minRet * 0.85) v.z = minRet * 0.85;
      }
      if (p.z < SC.corridorZ0) {
        const fl = SC.topY + r;
        if (p.y < fl && v.y < 0) {
          p.y = fl;
          v.y = -v.y * DIMS.tableRestitution;
          if (v.y < vyMin) v.y = vyMin;
          const minFloor = (this.L.minReturnSpeed || 2.8) * 0.8;
          if (v.lengthSq() > 1e-6 && v.length() < minFloor) v.setLength(minFloor);
          if (Math.hypot(v.x, v.z) < 0.9 && v.z < minFloor) v.z = minFloor;
          this._onFloorBounce();
        }
        if (p.z < SC.corridorZ1 + r && v.z < 0) {
          p.z = SC.corridorZ1 + r;
          v.z = -v.z * MAGIA.wallRest;
          this._tok(0);
        }
      }
    }
    this._extraCollide(ball);
  }

  _tok(x) {
    const g = this.game;
    const now = performance.now();
    if (now - this._tokLast < 60) return;
    this._tokLast = now;
    g.audio.playOsc(480 + Math.abs(x) * 90, 300, 0.05, 'square', 0.07, 0);
  }

  _trailStep(dt) {
    const g = this.game;
    const b = g.ball;
    this._trailT -= dt;
    if (this._trailT <= 0 && b.vel.lengthSq() > 0.5 && g.ballMesh.visible) {
      this._trailT = 0.03;
      for (const t of this._trail) {
        if (t.life > 0) continue;
        t.life = 0.32;
        t.sp.visible = true;
        t.sp.position.copy(b.pos);
        t.sp.material.opacity = 0.7;
        t.sp.material.color.setHex(this._trailColor());
        t.sp.scale.setScalar(0.085);
        break;
      }
    }
    for (const t of this._trail) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) { t.sp.visible = false; continue; }
      t.sp.material.opacity = t.life * 2.1;
      t.sp.scale.multiplyScalar(1 - dt * 1.6);
    }
  }

  _checkLost(dt) {
    const g = this.game;
    const p = g.ball.pos, v = g.ball.vel;
    if (this._hold || this._waiting) return false;
    let lost = false;
    if (p.z > 0.7) lost = true;                                  // tras el jugador
    else if (p.y < 0.2) lost = true;                             // bajo el corredor
    else if (Math.abs(p.x) > DIMS.roomHalfX - 0.05) lost = true; // escapó lateral
    else if (p.z < SC.corridorZ1 - 0.1) lost = true;             // tras la pared
    else if (v.lengthSq() < 0.0225) {
      this._stuckT = (this._stuckT || 0) + dt;
      if (this._stuckT > 4) lost = true;
    } else this._stuckT = 0;
    if (lost) {
      this._onLost();
      this._ballOut();
    }
    return lost;
  }

  /* ------------------- atracción hacia el objetivo activo ------------------ */
  _attractTo(target, dt) {
    const g = this.game;
    const L = this.L;
    if (!L.attractStrength || this._hold || this._waiting) return;
    const b = g.ball;
    const toC = this._tA.subVectors(target, b.pos);
    const dist = toC.length();
    if (dist > (L.attractRange || 6) || dist < 1e-4) return;
    if (b.vel.dot(toC) <= 0) return;
    const speed = b.vel.length();
    if (speed < 0.2) return;
    const vhat = this._tB.copy(b.vel).divideScalar(speed);
    const ang = vhat.angleTo(toC);
    if (ang < 1e-4) return;
    const maxAng = ((L.attractMaxAngle || 15) * Math.PI) / 180;
    const turn = Math.min(ang, maxAng) * L.attractStrength * dt;
    const axis = this._tC.crossVectors(vhat, toC);
    if (axis.lengthSq() < 1e-8) return;
    axis.normalize();
    vhat.applyAxisAngle(axis, turn).normalize();
    b.vel.copy(vhat).multiplyScalar(speed);
  }

  /* --------------------------------- fx ------------------------------------ */
  _poof(pos, col, scale) {
    for (const p of this._poofs) {
      if (p.life > 0) continue;
      p.life = 0.4;
      p.sp.visible = true;
      p.sp.position.copy(pos);
      p.sp.material.color.setHex(col);
      p.sp.material.opacity = 0.85;
      p.sp.scale.setScalar(scale || 0.3);
      return;
    }
  }

  _vapor(pos) {
    for (const v of this._vapors) {
      if (v.life > 0) continue;
      v.life = 1.4;
      v.sp.visible = true;
      v.sp.position.copy(pos);
      v.sp.material.opacity = 0.75;
      v.sp.scale.setScalar(0.22);
      return;
    }
  }

  _fxStep(dt) {
    for (const p of this._poofs) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.sp.scale.multiplyScalar(1 + dt * 2.2);
      p.sp.position.y += dt * 0.25;
      p.sp.material.opacity = Math.max(0, p.life * 2.1);
      if (p.life <= 0) p.sp.visible = false;
    }
    for (const v of this._vapors) {
      if (v.life <= 0) continue;
      v.life -= dt;
      v.sp.position.y += dt * 0.55;
      v.sp.scale.multiplyScalar(1 + dt * 0.9);
      v.sp.material.opacity = Math.max(0, v.life * 0.5);
      if (v.life <= 0) v.sp.visible = false;
    }
    if (this._arc && this._arc.life > 0) {
      this._arc.life -= dt;
      const k = 1 - Math.max(0, this._arc.life) / 0.8;
      const a = this._arc.from, b2 = this._arc.to;
      const x = a.x + (b2.x - a.x) * k;
      const y = a.y + (b2.y - a.y) * k + Math.sin(k * Math.PI) * 0.5;
      const z = a.z + (b2.z - a.z) * k;
      this._arc.sp.position.set(x, y, z);
      this._arc.sp.material.opacity = 0.95;
      this._arc.sp.scale.setScalar(0.16);
      if (this._arc.life <= 0) {
        this._arc.sp.visible = false;
        this._poof(b2, 0xaef0b6, 0.34);
        this._onArcArrive();
      }
    }
    this._fxStepExtra(dt);
  }

  /* ---------------------------- maestro de ceremonias ---------------------- */
  _mcFlash(st, dur) {
    this._mcSt = st;
    this._mcT = dur || 1.6;
    const rv = this.ctrl.rival;
    if (rv && rv.sprite && rv.sprite.visible) rv.setState(st);
  }

  /** El controlador llama a mcUpdate cada frame (update del campeonato). */
  mcUpdate(dt) {
    const rv = this.ctrl.rival;
    if (!rv || !rv.sprite || !rv.sprite.visible) return;
    if (this._mcT > 0) {
      this._mcT -= dt;
      if (this._mcSt && rv.state !== this._mcSt) rv.setState(this._mcSt);
      return;
    }
    const want = this._mcPose();
    if (want && rv.state !== want) rv.setState(want);
  }

  /* ------------------------------ resultados ------------------------------- */
  _finish(win) {
    const g = this.game;
    this._lastWin = !!win;          // lo lee _afterResult() (ronda 16)
    this.phase = 'result';
    this.phaseT = win ? 7.0 : 5.5;
    const res = this._resultRes(win);
    this._lastStars = res.stars;
    this._paintBanner(res);
    if (this._banM) this._banM.visible = true;
    this.banGroup.visible = true;
    if (win) {
      g.confettiBurst = Math.max(g.confettiBurst, 3 + res.stars);
      g.audio.fanfare(true);
      if (res.stars >= 3) g.audio.announce(res.title, true);
      if (g.renderer.xr.isPresenting) {
        g.haptic(g.paddleHand, 0.8, 140);
        window.setTimeout(() => g.haptic(g.paddleHand, 0.5, 130), 220);
      }
      this.ctrl.onLevelWon(res.firstTrophy);
    } else {
      g.audio.fanfare(false);
      g.audio.announce(tx('lose_time'), true);
      this.ctrl.onLevelLost();
    }
    this._recordResult(win, res.stars, res.firstTrophy);
    this._reportRank(win, res.stars);
  }

  _paintBanner(res) {
    const c = this.banCv.getContext('2d');
    c.clearRect(0, 0, 1024, 512);
    c.fillStyle = 'rgba(18,12,38,0.92)';
    c.strokeStyle = res.col; c.lineWidth = 12;
    this._roundRect(c, 22, 22, 980, 468, 48); c.fill(); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = res.col;
    c.font = '800 64px system-ui, sans-serif';
    c.fillText(res.title, 512, 96);
    c.fillStyle = '#eef2f6';
    c.font = '600 42px system-ui, sans-serif';
    c.fillText(res.sub, 512, 168);
    if (res.stars > 0) {
      for (let i = 0; i < 3; i++) {
        const x = 512 + (i - 1) * 130, y = 285;
        this._starPath(c, x, y, 52);
        if (i < res.stars) {
          c.fillStyle = '#f6d34c'; c.fill();
          c.strokeStyle = '#ffe9a8'; c.lineWidth = 5; c.stroke();
        } else {
          c.strokeStyle = 'rgba(246,211,76,0.35)'; c.lineWidth = 4; c.stroke();
        }
      }
    }
    c.fillStyle = '#c8ced4';
    c.font = '600 34px system-ui, sans-serif';
    c.fillText(res.foot || '', 512, res.stars > 0 ? 368 : 300);
    this.banTex.needsUpdate = true;
  }

  _starPath(c, x, y, rOut) {
    const rIn = rOut * 0.45;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (Math.PI / 5) * i;
      const r = i % 2 === 0 ? rOut : rIn;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  }

  _recordResult(win, stars, firstTrophy) {
    const a = this.ctrl;
    a.rank.push({ w: !!win, score: this.score | 0, stars: stars | 0, prueba: this.kind });
    if (a.rank.length > 10) a.rank = a.rank.slice(-10);
    if (win) { a.wins++; a.streak++; }
    else a.streak = 0;
    if (win && this.score > (a.best | 0)) a.best = this.score | 0;
    if (win && firstTrophy) { try { __PP_TELE.ev('champion', { id: 'magia' }); } catch (e) { /* */ } }
    try {
      localStorage.setItem(a.storageKey('rank'), JSON.stringify(a.rank));
      localStorage.setItem(a.storageKey('wins'), String(a.wins));
      localStorage.setItem(a.storageKey('streak'), String(a.streak));
      localStorage.setItem(a.storageKey('best'), String(a.best | 0));
    } catch (e) { /* */ }
    if (a.inited && a.rankPanel) a.rankPanel.refresh();
  }

  _reportRank(win, stars) {
    const clamp = (v, a2, b2) => Math.max(a2, Math.min(b2, v | 0));
    try {
      __PP_TELE.ev('champ_rank', Object.assign({
        champ: 'magia',
        prueba: this.kind,
        win: !!win,
        score: clamp(this.score, 0, 999999),
        stars: clamp(stars, 0, 3),
        left: Math.max(0, Math.min(this.L.timeStart * 3, Math.round(this.time * 10) / 10)),
      }, this._rankExtra(win)));
    } catch (e) { /* el reporte nunca rompe */ }
  }

  _afterResult() {
    this.stop();
    if (this.ctrl && this.ctrl.map && this.ctrl.map.refresh) this.ctrl.map.refresh();
    const g = this.game;
    if (g && g.champs && typeof g.champs.returnToMapSelect === 'function') {
      g.champs.returnToMapSelect();
      return;
    }
    if (this._lastWin === false) { this.ctrl.startPrueba(this.stage); return; }
    this.ctrl._startDuel();
  }

  /* ------------------------------ utilidades ------------------------------- */
  _findNetParts() {
    const g = this.game;
    try {
      return g.tableGroup.children.filter((m) =>
        Math.abs(m.position.z - DIMS.tableCenterZ) < 0.02 &&
        m.position.y > DIMS.tableTopY + 0.01);
    } catch (e) { return []; }
  }

  _clockStep(dt) {
    const g = this.game;
    this.time -= dt;
    if (this.time <= 0) {
      this.time = 0;
      this._hudDirty = true;
      this._finish(false);
      return true;
    }
    const sec = Math.ceil(this.time);
    if (sec !== this._lastSec) {
      const prevSec = this._lastSec;
      this._lastSec = sec;
      this._hudDirty = true;
      if (sec <= 10 && sec >= 1) {
        g.audio.playOsc(980, 620, 0.14, 'sawtooth', 0.16, 0);
        if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.25, 60);
      } else if (prevSec !== null && prevSec !== undefined &&
                 prevSec > 30 && sec <= 30) {
        this._msg = tx('time_warn', { n: 30 });
        this._msgT = 2.6;
        this._hudDirty = true;
      }
    }
    return false;
  }

  /* hooks que implementan las dos pruebas */
  _buildScene() { /* por prueba */ }
  _hideScene() { /* por prueba */ }
  _disposeScene() { /* por prueba */ }
  _startPlayExtra() { /* por prueba */ }
  _playStep(dt) { /* por prueba */ }
  _cierreStep(dt) { /* por prueba */ }
  _fxStepExtra(dt) { /* por prueba */ }
  _extraCollide(ball) { /* por prueba */ }
  _onFloorBounce() { /* por prueba */ }
  _onPlayerHit() { /* por prueba */ }
  _onLost() { /* por prueba */ }
  _onArcArrive() { /* por prueba */ }
  _resetStats() { /* por prueba */ }
  _mcPose() { return 'idle'; }
  _paintHud() { /* por prueba */ }
  _applyStateSkin() { /* por prueba */ }
  _ballColor() { return 0x7fe3ff; }
  _ballEmissive() { return 0x0a2a33; }
  _trailColor() { return 0x7fe3ff; }
  _rankExtra(win) { return {}; }
}

/* ============================================================================
 *  PÓCIMA — «LA PÓCIMA» (etapa 2 · stage 1 · MAGIA3 fase 348)
 * ----------------------------------------------------------------------------
 *  Rediseño COMPLETO con los artefactos del dueño (assets/pocima/):
 *  caldero_magico.glb · mesa_madera.glb · barita_magica.glb · mesita.png ·
 *  receta.png · frasco.png · i1..i9.png · wizard_receta.png ·
 *  wizard_alcanzado.png · fondo.png · suelo.png (montaje según mockup.jpg).
 *  Ver cabecera MAGIA3 del módulo para las mecánicas punto por punto.
 *  Estrellas: 3 = sin fallos · 2 = ≤2 fallos · 1 = completar.
 *  ============================================================================ */

class PocimaMagia extends PruebaMagia {
  constructor(ctrl) {
    super(ctrl, 'receta');
    this.entregados = 0;          // 0..12 unidades dentro del caldero
    this.cnt = [0, 0, 0, 0, 0, 0, 0, 0, 0];    // receta: necesarias por ingrediente
    this.done = [0, 0, 0, 0, 0, 0, 0, 0, 0];   // conseguidas por ingrediente
    this._announce = 0;           // ingrediente marcado por el pergamino del mago
    this._bannerDirty = true;
    this._eruptT = 0;
    this._haloT = 0;              // reloj de animación (frascos, motas, brillo)
    // bola: burbuja → vuelo → bote en espera → libre
    this._bubbling = false;
    this._bubT = 0;
    this._flying = false;
    this._flyT = 0;
    this._flyTime = 0;            // tiempo en vuelo libre (reciclaje anti-atasco)
    this._flyP0 = new THREE.Vector3();
    this._flyP1 = new THREE.Vector3();
    this._flyP2 = new THREE.Vector3();
    // frascos / mesitas / wizard
    this.jars = null;
    this.mesas = null;
    this._spawnT = 0.4;
    this._wizHitT = 0;
    // barita
    this._wandInHand = null;
    this._wandCd = 0;
    this._bolt = null;
    this._niebla = null;                     // POC5: niebla verdosa del fallo
    this._nieblaGrp = null;
    this._pufTex = null;
    this._ingArcs = null;
    // MAGIA3b · laboratorio propio: sin sala previa (mapa/rival/vórtice) ·
    // geometría de la mesita de madera medida del GLB en _buildPocima
    this.sinSalaPrevia = true;
    this._muerta = false;
    this.benchTopY = 0.8;
    this.benchHalfX = 0.55;
    this.benchHalfZ = 0.28;
    this._qTmp = new THREE.Quaternion();
    this._vTmp = new THREE.Vector3();
    this._vTmp2 = new THREE.Vector3();
    this._vTmp3 = new THREE.Vector3();
    this._tD = new THREE.Vector3();          // POC3: temporal del rayo de la barita
    this._tE = new THREE.Vector3();          // POC6: temporal de los huecos del recetario
    // POC6 · DUELO DE MAGIA + RITMO + CELEBRACIONES
    this._duel = 0;            // 0 sin duelo · 1 furia · 2 velo/swap · 3 vórtice · 4 resolución · 5 retorno
    this._duelT = 0;
    this._duelHits = 0;
    this._duelTotal = 0;
    this._duelAlive = 0;
    this._duelRobo = false;    // el duelo terminó con ROBO (no repetir el mensaje)
    this._orbs = [];
    this._orbStun = 0;         // legado
    this._orbTrailT = 0;
    this._orbSndT = 0;
    this._orbDist0 = 7.5;
    this._violetaT = 0;
    this._violetaT0 = 0.55;
    this._shakeT = 0;
    this._shakeF = 1;
    this._preBub = false;      // pre-burbuja de la SIGUIENTE bola (ritmo POC6)
    this._preBubT = 0;
    this._preBubDone = false;
    this._flyHitCd = 0;        // enfriamiento del golpeo durante el vuelo
    this._wizY = 1.97;         // centro Y del wizard (1.07 + wizLiftY)
    // Estado AAA de «La Pócima»: rachas, dorado, clímax, aturdimiento, color caldero
    this._streak = 0;
    this._chargedBall = false;
    this._goldCd = 18;
    this._climaxAnnounced = false;
    this._wizStunT = 0;
    this._calderoCol = 0x7ee08a;
    this._calderoColT = 0;
    this._nieblaLight = false;
  }

  /* ------------------------------ receta ----------------------------------- */
  /** Reparte SIEMPRE 12 unidades entre 5-7 ingredientes (el resto a 0). */
  _generaReceta() {
    const n = this.L.nIng | 0;
    const kMin = Math.min(this.L.recetaMin | 0, n);
    const kMax = Math.min(this.L.recetaMax | 0, n);
    const k = kMin + Math.floor(Math.random() * (kMax - kMin + 1));
    const idxs = [];
    for (let i = 0; i < n; i++) idxs.push(i);
    for (let i = idxs.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const t = idxs[i]; idxs[i] = idxs[j]; idxs[j] = t;
    }
    const chosen = idxs.slice(0, k);
    this.cnt = new Array(n).fill(0);
    for (const i of chosen) this.cnt[i] = 1;
    let rest = (this.L.totalIng | 0) - k;
    while (rest > 0) { this.cnt[chosen[(Math.random() * k) | 0]]++; rest--; }
    this.done = new Array(n).fill(0);
  }

  /** El mago marca el ingrediente del pergamino: SIEMPRE uno con unidades
   *  pendientes (POC4 — encargo del dueño: «si rompemos un bote con el
   *  ingrediente que indica wizard en su pergamino, es correcto»; la
   *  «confusión» de mostrar uno YA COMPLETO hacía que romper el bote del
   *  pergamino diera FALLO — fuera). Nunca muestra ingredientes que no estén
   *  en la receta. Si el mago recibe un golpe de barita, re-anuncia otro
   *  ingrediente pendiente distinto (si lo hay). */
  _anuncia() {
    const n = this.L.nIng | 0;
    const pool = [];
    for (let i = 0; i < n; i++) {
      if (this.cnt[i] <= 0) continue;
      if (this.done[i] >= this.cnt[i]) continue;
      pool.push(i);
    }
    if (!pool.length) return;               // pócima completa: nada que anunciar
    let pick = pool[(Math.random() * pool.length) | 0];
    if (pool.length > 1 && pick === this._announce) {
      pick = pool[(Math.random() * pool.length) | 0];
    }
    this._announce = pick;
    if (this._scrollMat) {
      const t = POCIMA.ingTex[pick];
      if (t) this._scrollMat.map = t;
    }
    this._bannerDirty = true;
  }

  /* ------------------------------ escena ----------------------------------- */
  /** MAGIA3b · Ajusta un modelo GLB a un alto objetivo con la base PEGADA al
   *  suelo (y 4 mm sobre el plano) y el CENTRO XZ en (x, z) — el dueño: los
   *  artefactos «deben parecer que están colocados perfectamente sobre el
   *  suelo». Devuelve el Group contenedor ya escalado. */
  _encajaGLB(model, alto, x, z) {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const s = alto / Math.max(0.001, size.y);
    const grp = new THREE.Group();
    model.position.set(-center.x, -box.min.y, -center.z);
    grp.add(model);
    grp.scale.setScalar(s);
    grp.position.set(x, 0.004, z);
    grp.userData.size = size.clone().multiplyScalar(s);
    return grp;
  }

  _buildPocima() {
    const g = this.game;
    SC = sceneConfig();
    // POC6 · SUBIDA DEL CONJUNTO wizard + recetario + temporizador (encargo
    // del dueño: «la parte baja de wizard debe coincidir con la línea roja de
    // la captura» — ≈ medio cuerpo más arriba). Todo el set sube JUNTO la
    // misma distancia; el valor vive en RECETA (tunerable por manifest).
    const LIFT = this.L.wizLiftY || 0;
    this._wizY = 1.07 + LIFT;
    // MAGIA3b: SIN cartel superior — el HUD de la prueba no se muestra; la
    // información vive en el RECETARIO (banner del mockup) con su reloj.
    this._hudOculto = true;
    // ---------- ENTORNO OSCURO INFINITO (fondo.png + suelo.png) ----------
    this.envGroup = new THREE.Group();
    // SUELO 20×16 m: suelo.png tileable con fundido a negro ANTES del borde
    // (MAGIA3b: escenario infinito — el vacío negro continúa el suelo sin
    // cortes; sin techo ni paredes, informe del dueño).
    this._floorCv = magiaCanvas(1024, 1024);
    const fc = this._floorCv.getContext('2d');
    const sueloT = POCIMA.tex.suelo;
    fc.fillStyle = '#050508';
    fc.fillRect(0, 0, 1024, 1024);
    if (sueloT && sueloT.image) {
      const tile = 224;                       // losas del arte del dueño
      for (let ty = 0; ty < 1024; ty += tile) {
        for (let tx = 0; tx < 1024; tx += tile) {
          fc.drawImage(sueloT.image, tx, ty, tile, tile);
        }
      }
      const vg = fc.createRadialGradient(512, 512, 290, 512, 512, 430);
      vg.addColorStop(0, 'rgba(5,5,8,0)');
      vg.addColorStop(0.55, 'rgba(5,5,8,0.5)');
      vg.addColorStop(1, 'rgba(5,5,8,1)');
      fc.fillStyle = vg;
      fc.fillRect(0, 0, 1024, 1024);
    }
    const floorTex = new THREE.CanvasTexture(this._floorCv);
    floorTex.colorSpace = THREE.SRGBColorSpace;
    this._floorTex = floorTex;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 16),
      new THREE.MeshBasicMaterial({ map: floorTex }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -3.5);
    this.envGroup.add(floor);
    // FONDO: mural del dueño (ocultaba el mapa de la sala previa — ya fuera)
    // 13×4,875 m a z −7.5, fundido a negro en los 4 bordes (canvas)
    this._fondoCv = magiaCanvas(1024, 384);
    const bc = this._fondoCv.getContext('2d');
    bc.fillStyle = '#040407';
    bc.fillRect(0, 0, 1024, 384);
    const fondoT = POCIMA.tex.fondo;
    if (fondoT && fondoT.image) {
      bc.drawImage(fondoT.image, 0, 0, 1024, 384);
      /* POC3 · BUG ENCONTRADO (el dueño lo llevaba 2 rondas sin ver el mural):
       * cada «funde» hacía fillRect sobre el CANVAS ENTERO con un gradiente
       * lineal — fuera de su banda el gradiente se CLAMPEA al color final
       * (rgba(4,4,7,1)) y la 2ª-4ª pasadas acababan pintando el mural COMPLETO
       * de negro sólido → fondo.png invisible (negro sobre negro). Ahora cada
       * banda pinta SÓLO su franja, transparente en el borde y oscura hacia
       * dentro. */
      const banda = (bx, by, bw, bh, x0, y0, x1, y1) => {
        const gr = bc.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, 'rgba(4,4,7,0)');
        gr.addColorStop(1, 'rgba(4,4,7,1)');
        bc.fillStyle = gr;
        bc.fillRect(bx, by, bw, bh);            // SÓLO la franja de la banda
      };
      banda(0, 0, 190, 384, 0, 0, 190, 0);        // izquierda: 0→190
      banda(834, 0, 190, 384, 1024, 0, 834, 0);   // derecha: 1024→834
      banda(0, 0, 1024, 130, 0, 0, 0, 130);       // arriba: 0→130
      banda(0, 285, 1024, 99, 0, 384, 0, 285);    // abajo: 384→285
    }
    const fondoTex = new THREE.CanvasTexture(this._fondoCv);
    fondoTex.colorSpace = THREE.SRGBColorSpace;
    this._fondoTex = fondoTex;
    const fondo = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 4.875),
      new THREE.MeshBasicMaterial({ map: fondoTex }),
    );
    fondo.position.set(0, 2.1, -7.5);
    this.envGroup.add(fondo);
    // MAGIA3b: SIN techo ni laterales — el negro es el vacío del escenario.
    // POLVO flotando en el frente (AAA-3: PointsMaterial SIEMPRE con map)
    const motesN = this.L.motesN || 220;
    const mPos = new Float32Array(motesN * 3);
    this._motePh = new Float32Array(motesN);
    for (let i = 0; i < motesN; i++) {
      mPos[i * 3] = (Math.random() - 0.5) * 7.2;
      mPos[i * 3 + 1] = 0.25 + Math.random() * 2.25;
      mPos[i * 3 + 2] = 0.2 - Math.random() * 5.5;
      this._motePh[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    const moteMat = new THREE.PointsMaterial({
      map: softTexture(), size: 0.055, transparent: true, opacity: 0.5,
      color: 0x9a8fc4, blending: THREE.AdditiveBlending,
      depthWrite: false, sizeAttenuation: true,
    });
    this.motes = new THREE.Points(moteGeo, moteMat);
    this.envGroup.add(this.motes);
    g.rig.add(this.envGroup);
    this.envGroup.visible = false;
    // ---------- 5 MESITAS en fila (~4 m, mockup) · MAGIA3b: MISMA
    // profundidad, lado a lado SIN solaparse (paso 1.75 > ancho 1.6) ------
    this.mesas = [];
    const MESX = [-3.5, -1.75, 0, 1.75, 3.5];
    for (let i = 0; i < 5; i++) {
      const mx = MESX[i];
      const mz = this.L.mesitaZ || -3.5;
      const grp = new THREE.Group();
      const mesT = POCIMA.tex.mesita;
      if (!mesT) {                            // respaldo pintado (tablero + pata)
        const tapa = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.07, 0.6),
          new THREE.MeshLambertMaterial({ color: 0x8a5a2b }),
        );
        tapa.position.y = (this.L.mesaTopY || 0.48) - 0.035;
        grp.add(tapa);
        const pata = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, (this.L.mesaTopY || 0.48) - 0.07, 0.5),
          new THREE.MeshLambertMaterial({ color: 0x5e3c1c }),
        );
        pata.position.y = ((this.L.mesaTopY || 0.48) - 0.07) / 2;
        grp.add(pata);
      }
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 0.6),
        new THREE.MeshBasicMaterial({
          map: mesT || null, transparent: true, depthWrite: false,
          color: mesT ? 0xffffff : 0x000000, opacity: mesT ? 1 : 0,
        }),
      );
      plane.position.y = 0.3;
      grp.add(plane);
      grp.position.set(mx, 0.004, mz);
      grp.visible = false;
      g.rig.add(grp);
      this.mesas.push({ grp, x: mx, z: mz, top: this.L.mesaTopY, hx: 0.75, hz: 0.26, occupied: false });
    }
    // ---------- CALDERO + MESA DE MADERA del jugador ----------
    // MAGIA3b: caldero más pequeño y más alejado; mesita de madera con el
    // top a 0.80 (por ENCIMA del plano de la mesa real oculta del motor,
    // 0.76 — la bola SIEMPRE bota en la madera, nunca en la mesa fantasma);
    // ambos con la base pegada al suelo.
    if (POCIMA.caldero) {
      this.caldero = this._encajaGLB(POCIMA.caldero.clone(true), this.L.calderoAlto, 0, this.L.calderoZ);
    } else {                                 // respaldo pintado (textura de la base)
      this.caldero = new THREE.Group();
      const cal = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this._texCaldero(), transparent: true, depthWrite: false,
      }));
      cal.scale.set(0.85, 0.74, 1);
      cal.position.y = (this.L.calderoAlto || 0.92) * 0.55;
      this.caldero.add(cal);
      this.caldero.position.set(0, 0.004, this.L.calderoZ);
    }
    g.rig.add(this.caldero);
    this.caldero.visible = false;
    this._calderaMouth = new THREE.Vector3(0, (this.L.calderoAlto || 0.92) * 0.86, this.L.calderoZ);
    if (POCIMA.mesa) {
      // MAGIA3b: la madera se mide del GLB — alto objetivo 0.80 y, si el
      // ancho resultante se pasa, se estrecha SIN bajar el top (escala
      // no uniforme): la física y el arte quedan SIEMPRE de acuerdo.
      const mdl = POCIMA.mesa.clone(true);
      const box = new THREE.Box3().setFromObject(mdl);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const alto = this.L.benchTopY || 0.8;
      const sY = alto / Math.max(0.001, size.y);
      const ancho = size.x * sY;
      const sXZ = ancho > (this.L.benchWidth || 1.08)
        ? ((this.L.benchWidth || 1.08) / Math.max(0.001, size.x)) : sY;
      mdl.position.set(-center.x, -box.min.y, -center.z);
      const grp = new THREE.Group();
      grp.add(mdl);
      grp.scale.set(sXZ, sY, sXZ);
      grp.position.set(0, 0.004, this.L.benchZ);
      this.bench = grp;
      this.benchTopY = alto;
      this.benchHalfX = size.x * sXZ * 0.5;
      this.benchHalfZ = size.z * sXZ * 0.5;
    } else {
      this.bench = new THREE.Group();
      const tapa = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.06, 0.5),
        new THREE.MeshLambertMaterial({ color: 0x7d5326 }),
      );
      tapa.position.y = (this.L.benchTopY || 0.8) - 0.03;
      this.bench.add(tapa);
      for (const px of [-0.42, 0.42]) {
        const pata = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, (this.L.benchTopY || 0.8) - 0.06, 0.4),
          new THREE.MeshLambertMaterial({ color: 0x54371a }),
        );
        pata.position.set(px, ((this.L.benchTopY || 0.8) - 0.06) / 2, 0);
        this.bench.add(pata);
      }
      this.bench.position.set(0, 0.004, this.L.benchZ);
      this.benchTopY = this.L.benchTopY || 0.8;
      this.benchHalfX = 0.55;
      this.benchHalfZ = 0.28;
    }
    g.rig.add(this.bench);
    this.bench.visible = false;
    // brillo verde del caldero (vida + erupción)
    this._calderoGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softTexture(), color: 0x7ee08a, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    this._calderoGlow.scale.setScalar(0.9);
    this._calderoGlow.position.set(0, this._calderaMouth.y + 0.26, this.L.calderoZ);
    g.rig.add(this._calderoGlow);
    // burbujas decorativas del caldero (siempre burbujeando)
    this._bubDeco = [];
    for (let b = 0; b < 4; b++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: softTexture(), color: 0xaef0b6, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.scale.setScalar(0.07);
      g.rig.add(sp);
      this._bubDeco.push({ sp, ph: b * 1.57 });
    }
    // burbuja GRANDE de salida de la bola (spawn)
    this._bubble = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softTexture(), color: 0xbfeee0, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    this._bubble.visible = false;
    g.rig.add(this._bubble);
    // ---------- WIZARD + pergamino + banner de la receta ----------
    // POC4 · «wizard debe estar situado sobre la pared del fondo como en el
    // mockup»: el sprite se monta EN el mural (z −7.42, delante del fondo a
    // −7.5), centrado y grande; el recetario sube a y 2.42 para que su arte
    // (borde inferior 1.91) no le tape la cabeza desde ninguna altura de ojo.
    const wizT = POCIMA.tex.wizRec;
    this.wizMat = new THREE.MeshBasicMaterial({
      map: wizT || null, transparent: true, depthWrite: false,
      color: wizT ? 0xffffff : 0xb9a6e2,
    });
    this.wizPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.733, 1.9), this.wizMat);
    this.wizPlane.position.set(0, this._wizY, -7.42);
    // POC6 · orden de pintado EXPLÍCITO: el wizard bajo su icono de pergamino
    // — el icono del anunciado jamás vuelve a quedar DETRÁS del arte.
    this.wizPlane.renderOrder = 2;
    g.rig.add(this.wizPlane);
    this.wizPlane.visible = false;
    // icono del ingrediente ANUNCIADO sobre el pergamino del wizard (el arte
    // Wizard_receta centra su pergamino en ≈(0.51, 0.22) del plano)
    this._scrollMat = new THREE.MeshBasicMaterial({
      map: null, transparent: true, depthWrite: false,
    });
    this._scrollIcon = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.44), this._scrollMat);
    this._scrollIcon.position.set(0.015, 1.60 + LIFT, -7.40);
    this._scrollIcon.renderOrder = 3;
    this._scrollIcon.visible = false;
    g.rig.add(this._scrollIcon);
    // BANNER = EL RECETARIO (receta.png + contadores x/N + reloj GRANDE).
    // MAGIA3b: el cartel superior del HUD desaparece — el recetario manda;
    // POC4: sube a y 2.42 (única forma de no proyectarse sobre el wizard del
    // muro) — el reloj de la píldora es el ÚNICO contador de tiempo.
    this.bannerCv = magiaCanvas(1024, 336);
    this.bannerTex = new THREE.CanvasTexture(this.bannerCv);
    this.bannerTex.colorSpace = THREE.SRGBColorSpace;
    this.bannerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 1.017),
      new THREE.MeshBasicMaterial({ map: this.bannerTex, transparent: true, depthWrite: false }),
    );
    this.bannerMesh.position.set(0, 2.42 + LIFT, -5.05);
    this.bannerMesh.renderOrder = 4;
    g.rig.add(this.bannerMesh);
    this.bannerMesh.visible = false;
    this._recetaArt = null;
    const ra = POCIMA.tex.receta;
    if (ra && ra.image) this._recetaArt = ra.image;
    // ---------- FRASCOS (pool de 3 · 2 base · 3 en Clímax Final) ----------
    this.jars = [];
    const jarT = POCIMA.tex.frasco;
    const jarSoft = softTexture();
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: jarSoft, color: 0xffd700, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      glow.scale.setScalar(0.72);
      glow.position.set(0, 0, -0.02);
      glow.visible = false;
      grp.add(glow);
      const ingMat = new THREE.MeshBasicMaterial({ map: null, transparent: true, depthWrite: false });
      const ingPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), ingMat);
      ingPlane.position.set(0, -0.075, -0.012);
      grp.add(ingPlane);
      const jarPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.34, 0.51),
        new THREE.MeshBasicMaterial({
          map: jarT || this._texJar(0), transparent: true, depthWrite: false,
          color: 0xffffff,
        }),
      );
      grp.add(jarPlane);
      grp.visible = false;
      g.rig.add(grp);
      this.jars.push({
        grp, ingPlane, jarPlane, glow, pos: new THREE.Vector3(), ing: 0, mesa: null,
        state: 'dead', t: 0, fade: 0, cd: 0, baseY: 0, baseX: 0,
        gold: false, floating: false, floatAmp: 0, floatSpd: 0,
        ph: Math.random() * 6.28,
      });
    }
    // ---------- HUMOS: NIEBLA VERDOSA del fallo + arcos de ingrediente ------
    // POC5 · «debe aparecer un velo al principio poco visible sobre nuestra
    // cara y se va haciendo más espeso hasta que casi no nos deja ver… debe
    // parecer una niebla, aunque podemos ponerla verdosa»: 16 volutas GRANDES
    // con la textura de nubes fractal, PEGADAS A LA CARA (el grupo copia la
    // pose de la cámara cada frame), paleta verde pócima y render encima de
    // todo (renderOrder 60, sin depthTest). Sustituye a la cortina negra.
    this._niebla = [];
    this._nieblaGrp = new THREE.Group();
    this._nieblaGrp.visible = false;
    g.rig.add(this._nieblaGrp);
    const VERDES = [0x2c4630, 0x36523a, 0x27402b, 0x4a6a44];
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this._texPuf(), color: VERDES[i % VERDES.length], transparent: true,
        depthTest: false, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      sp.renderOrder = 60;
      const ang = (i / 16) * 6.28 + Math.random() * 0.4;
      const rad = i < 10 ? 0.34 + Math.random() * 0.3 : 0.6 + Math.random() * 0.32;
      this._nieblaGrp.add(sp);
      this._niebla.push({
        life: 0, sp,
        ox: Math.cos(ang) * rad,
        oy: Math.sin(ang) * rad * 0.62 + (Math.random() - 0.5) * 0.3,
        oz: -(0.42 + Math.random() * 0.4),
        ph: Math.random() * 6.28,
        w: (Math.random() - 0.5) * 1.1,
        s0: 0.72 + Math.random() * 0.55,
      });
    }
    this._shards = [];                       // MAGIA3b: trozos de cristal
    const shardT = this._texCristal();
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: shardT, color: 0xdceaff, transparent: true,
        depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._shards.push({ life: 0, sp, vel: new THREE.Vector3(), spin: 0 });
    }
    this._humoOk = [];                       // POC5: humillo blanco REALISTA (10 volutas _texPuf)
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this._texPuf(), color: 0xf3f1ea, transparent: true,
        depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._humoOk.push({ life: 0, T: 1, s0: 0.2, gr: 1, ph: 0, w: 0, sp, vel: new THREE.Vector3() });
    }
    this._ingArcs = [];
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: null, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0,
      }));
      sp.scale.setScalar(0.16);
      sp.visible = false;
      g.rig.add(sp);
      this._ingArcs.push({ life: 0, sp, from: new THREE.Vector3(), to: new THREE.Vector3(), mal: false });
    }
    /* POC3 · VFX DEL DISPARO MÁGICO (encargo ronda 3: «el efecto es muy
     * pobre»). Sistema AAA completo, todo aditivo y reutilizado (0 allocs en
     * el bucle): COMETA viajero (núcleo blanco + halo interior + halo
     * violeta), ESTELA de 12 fantasmas que se apagan, FOGONAZO en la boca de
     * la barita, ANILLO de impacto que se expande y 12 CHISPAS con gravedad. */
    const soft = softTexture();
    const boltGrp = new THREE.Group();
    const boltCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }),
    );
    boltGrp.add(boltCore);
    const boltGlowIn = new THREE.Sprite(new THREE.SpriteMaterial({
      map: soft, color: 0xe9ddff, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    boltGlowIn.scale.setScalar(0.13);
    boltGrp.add(boltGlowIn);
    const boltGlowOut = new THREE.Sprite(new THREE.SpriteMaterial({
      map: soft, color: 0x8b5cf6, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    boltGlowOut.scale.setScalar(0.32);
    boltGrp.add(boltGlowOut);
    boltGrp.visible = false;
    g.rig.add(boltGrp);
    this._boltGrp = boltGrp;
    this._boltCore = boltCore;
    this._boltGlowIn = boltGlowIn;
    this._boltGlowOut = boltGlowOut;
    // estela del cometa (12 fantasmas)
    this._wandTrail = [];
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0xb493f8, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._wandTrail.push({ life: 0, T: 0.3, sp, s0: 0.12 });
    }
    // fogonazo (2 capas) + anillo de impacto
    this._wandFlash = [];
    for (let i = 0; i < 2; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: i === 0 ? 0xffffff : 0xa78bfa, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._wandFlash.push({ life: 0, sp, s0: i === 0 ? 0.34 : 0.52 });
    }
    const ring = new THREE.Sprite(new THREE.SpriteMaterial({
      map: soft, color: 0xc4b5fd, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    ring.visible = false;
    g.rig.add(ring);
    this._wandRing = { life: 0, sp: ring };
    // chispas del impacto (12, con gravedad)
    this._wandSparks = [];
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0xd8c7ff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._wandSparks.push({ life: 0, sp, vel: new THREE.Vector3() });
    }
    // estado del proyectil: mode 0=off · 1=vuelo · 2=impacto en curso
    this._bolt = {
      mode: 0, t: 0, hit: false, dist: 0, speed: 20.0,
      pos: new THREE.Vector3(), dir: new THREE.Vector3(),
      target: new THREE.Vector3(),
    };
    // ---------- POC6 · DUELO DE MAGIA + CELEBRACIONES ----------
    // Pool Zero-GC de 3 hechizos (energia.png): Sprites SIEMPRE de cara a la
    // cámara con giro rápido en su propio plano.
    this._orbs = [];
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: null, color: 0xffffff, transparent: true, depthWrite: false,
      }));
      sp.visible = false;
      sp.scale.setScalar(0.34);
      sp.renderOrder = 20;
      g.rig.add(sp);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0xa855f7, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      glow.visible = false;
      glow.renderOrder = 19;
      g.rig.add(glow);
      this._orbs.push({
        active: false, delay: 0, reflected: false,
        pos: new THREE.Vector3(), vel: new THREE.Vector3(),
        dist0: 7.5, trailT: 0, sp, glow,
      });
    }
    this._orbPos = this._orbs[0].pos;
    this._orb = this._orbs[0].sp;
    this._orbGlow = this._orbs[0].glow;
    this._orbTrail = [];
    for (let i = 0; i < 18; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0xa855f7, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      sp.renderOrder = 18;
      g.rig.add(sp);
      this._orbTrail.push({ life: 0, T: 0.45, sp });
    }
    // EXPLOSIÓN morada del vórtice destruido: 12 fragmentos + anillo grande
    this._duelFrag = [];
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this._texCristal(), color: 0xd8b4fe, transparent: true,
        depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._duelFrag.push({ life: 0, sp, vel: new THREE.Vector3(), spin: 0 });
    }
    const ringDuel = new THREE.Sprite(new THREE.SpriteMaterial({
      map: soft, color: 0xc084fc, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    ringDuel.visible = false;
    g.rig.add(ringDuel);
    this._duelRing = { life: 0, sp: ringDuel };
    // PANTALLA VIOLETA (el vórtice alcanza la cara): grupo pegado a la cámara
    this._violetaGrp = new THREE.Group();
    this._violetaGrp.visible = false;
    g.rig.add(this._violetaGrp);
    this._violetaB = new THREE.Sprite(new THREE.SpriteMaterial({
      map: soft, color: 0x6d28d9, transparent: true, depthTest: false,
      depthWrite: false, opacity: 0,
    }));
    this._violetaB.scale.setScalar(4.6);
    this._violetaB.position.set(0, 0, -0.55);
    this._violetaB.renderOrder = 70;
    this._violetaGrp.add(this._violetaB);
    this._violetaA = new THREE.Sprite(new THREE.SpriteMaterial({
      map: soft, color: 0xa855f7, transparent: true, depthTest: false,
      depthWrite: false, opacity: 0,
    }));
    this._violetaA.scale.setScalar(3.4);
    this._violetaA.position.set(0, 0, -0.45);
    this._violetaA.renderOrder = 71;
    this._violetaGrp.add(this._violetaA);
    // ARCO del ROBO (ingrediente reseteado): caldero → LEVITA 2 s grande →
    // hueco del recetario (contador a 0)
    const roboSp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: null, color: 0xffd2d2, transparent: true, depthWrite: false, opacity: 1,
    }));
    roboSp.visible = false;
    roboSp.scale.setScalar(0.5);
    g.rig.add(roboSp);
    this._resetArc = {
      phase: '', t: 0, ing: 0, sp: roboSp,
      from: new THREE.Vector3(), to: new THREE.Vector3(),
    };
    // DESTELLOS de llegada al recetario (pool pequeño)
    this._flashes = [];
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0xfff3c4, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._flashes.push({ life: 0, sp });
    }
    // CELEBRACIÓN de ingrediente completado: copias del hueco → caldero con
    // ESTELA del color del ingrediente
    this._celebra = [];
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: null, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0,
      }));
      sp.scale.setScalar(0.17);
      sp.visible = false;
      g.rig.add(sp);
      this._celebra.push({ life: 0, T: 0.95, delay: 0, trT: 0, col: 0xc9a6ff,
        from: new THREE.Vector3(), to: new THREE.Vector3(), sp });
    }
    this._celebraTrail = [];
    for (let i = 0; i < 24; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0xc9a6ff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._celebraTrail.push({ life: 0, T: 0.5, sp });
    }
    // SACUDIDA del caldero (los ingredientes llegan al caldero)
    this._shakeT = 0;
    this._shakeF = 1;
  }

  /** MAGIA3b · textura de TROZO de cristal (2 esquirlas blancas, se tintan). */
  _texCristal() {
    if (this._shardTex) return this._shardTex;
    const cv = magiaCanvas(64, 64);
    const c = cv.getContext('2d');
    c.fillStyle = 'rgba(235,244,255,0.92)';
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(30, 4); c.lineTo(52, 34); c.lineTo(24, 46); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(10, 30); c.lineTo(30, 40); c.lineTo(12, 56); c.closePath(); c.fill(); c.stroke();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    this._shardTex = t;
    return t;
  }

  _hideScene() {
    if (this.envGroup) this.envGroup.visible = false;
    if (this.mesas) for (const m of this.mesas) m.grp.visible = false;
    if (this.caldero) this.caldero.visible = false;
    if (this.bench) this.bench.visible = false;
    if (this._calderoGlow) this._calderoGlow.visible = false;
    if (this._bubDeco) for (const b of this._bubDeco) { b.sp.visible = false; }
    if (this._bubble) this._bubble.visible = false;
    if (this.wizPlane) this.wizPlane.visible = false;
    if (this._scrollIcon) this._scrollIcon.visible = false;
    if (this.bannerMesh) this.bannerMesh.visible = false;
    if (this.jars) for (const j of this.jars) {
      j.grp.visible = false; j.gold = false; j.floating = false;
      if (j.glow) j.glow.visible = false;
      if (j.jarPlane) { j.jarPlane.material.color.setHex(0xffffff); j.jarPlane.material.opacity = 1; }
    }
    if (this._niebla) for (const n of this._niebla) { n.life = 0; n.sp.visible = false; n.sp.material.opacity = 0; }
    if (this._nieblaGrp) this._nieblaGrp.visible = false;
    if (this._shards) for (const s of this._shards) { s.life = 0; s.sp.visible = false; }
    if (this._humoOk) for (const h of this._humoOk) { h.life = 0; h.sp.visible = false; }
    if (this._ingArcs) for (const a of this._ingArcs) { a.life = 0; a.sp.visible = false; }
    if (this._boltGrp) {
      this._boltGrp.visible = false;
      if (this._bolt) this._bolt.mode = 0;
      for (const t of this._wandTrail || []) { t.life = 0; t.sp.visible = false; }
      for (const f of this._wandFlash || []) { f.life = 0; f.sp.visible = false; }
      if (this._wandRing) { this._wandRing.life = 0; this._wandRing.sp.visible = false; }
      for (const s of this._wandSparks || []) { s.life = 0; s.sp.visible = false; }
    }
    // POC6 · duelo + celebraciones + robo fuera de escena
    if (this._orbs) for (const o of this._orbs) { o.active = false; o.delay = 0; o.sp.visible = false; o.glow.visible = false; }
    if (this._orbTrail) for (const t of this._orbTrail) { t.life = 0; t.sp.visible = false; }
    if (this._duelFrag) for (const s of this._duelFrag) { s.life = 0; s.sp.visible = false; }
    if (this._duelRing) { this._duelRing.life = 0; this._duelRing.sp.visible = false; }
    if (this._violetaGrp) this._violetaGrp.visible = false;
    if (this._violetaA) this._violetaA.material.opacity = 0;
    if (this._violetaB) this._violetaB.material.opacity = 0;
    if (this._resetArc) { this._resetArc.phase = ''; this._resetArc.sp.visible = false; }
    if (this._flashes) for (const f of this._flashes) { f.life = 0; f.sp.visible = false; }
    if (this._celebra) for (const a of this._celebra) { a.life = 0; a.delay = 0; a.sp.visible = false; }
    if (this._celebraTrail) for (const t of this._celebraTrail) { t.life = 0; t.sp.visible = false; }
    if (this.wizMat) this.wizMat.opacity = 1;
    if (this.wizPlane) this.wizPlane.position.x = 0;
  }

  _disposeScene() {
    const g = this.game;
    const kill = (o) => {
      if (!o) return;
      g.rig.remove(o);
      o.traverse((m2) => {
        if (m2.geometry) m2.geometry.dispose();
        if (m2.material) {
          if (m2.material.map && m2.material.map.dispose) m2.material.map.dispose();
          m2.material.dispose();
        }
      });
    };
    if (this.jars) { for (const j of this.jars) kill(j.grp); this.jars = null; }
    if (this.mesas) { for (const m of this.mesas) kill(m.grp); this.mesas = null; }
    kill(this.envGroup); this.envGroup = null;
    if (this._floorTex) { this._floorTex.dispose(); this._floorTex = null; }
    if (this._fondoTex) { this._fondoTex.dispose(); this._fondoTex = null; }
    kill(this.caldero); this.caldero = null;
    kill(this.bench); this.bench = null;
    if (this._calderoGlow) { g.rig.remove(this._calderoGlow); this._calderoGlow.material.dispose(); }
    this._calderoGlow = null;
    if (this._bubDeco) { for (const b of this._bubDeco) { g.rig.remove(b.sp); b.sp.material.dispose(); } this._bubDeco = null; }
    if (this._bubble) { g.rig.remove(this._bubble); this._bubble.material.dispose(); this._bubble = null; }
    kill(this.wizPlane); this.wizPlane = null;
    kill(this._scrollIcon); this._scrollIcon = null; this._scrollMat = null;
    kill(this.bannerMesh); this.bannerMesh = null;
    if (this.bannerTex) { this.bannerTex.dispose(); this.bannerTex = null; }
    if (this._pufTex) { this._pufTex.dispose(); this._pufTex = null; }
    if (this._nieblaGrp) { kill(this._nieblaGrp); this._nieblaGrp = null; this._niebla = null; }
    if (this._shards) { for (const s of this._shards) { g.rig.remove(s.sp); s.sp.material.dispose(); } this._shards = null; }
    if (this._shardTex) { this._shardTex.dispose(); this._shardTex = null; }
    if (this._humoOk) { for (const h of this._humoOk) { g.rig.remove(h.sp); h.sp.material.dispose(); } this._humoOk = null; }
    if (this._ingArcs) { for (const a of this._ingArcs) { g.rig.remove(a.sp); a.sp.material.dispose(); } this._ingArcs = null; }
    if (this._boltGrp) {
      kill(this._boltGrp); this._boltGrp = null;
      this._boltCore = null; this._boltGlowIn = null; this._boltGlowOut = null;
    }
    // POC6 · pools del duelo y las celebraciones
    if (this._orbs) {
      for (const o of this._orbs) {
        g.rig.remove(o.sp); o.sp.material.dispose();
        g.rig.remove(o.glow); o.glow.material.dispose();
      }
      this._orbs = [];
    }
    this._orb = null;
    this._orbGlow = null;
    if (this._orbTrail) { for (const t of this._orbTrail) { g.rig.remove(t.sp); t.sp.material.dispose(); } this._orbTrail = null; }
    if (this._duelFrag) { for (const s of this._duelFrag) { g.rig.remove(s.sp); s.sp.material.dispose(); } this._duelFrag = null; }
    if (this._duelRing) { g.rig.remove(this._duelRing.sp); this._duelRing.sp.material.dispose(); this._duelRing = null; }
    if (this._violetaGrp) { kill(this._violetaGrp); this._violetaGrp = null; this._violetaA = null; this._violetaB = null; }
    if (this._resetArc) { g.rig.remove(this._resetArc.sp); this._resetArc.sp.material.dispose(); this._resetArc = null; }
    if (this._flashes) { for (const f of this._flashes) { g.rig.remove(f.sp); f.sp.material.dispose(); } this._flashes = null; }
    if (this._celebra) { for (const a of this._celebra) { g.rig.remove(a.sp); a.sp.material.dispose(); } this._celebra = null; }
    if (this._celebraTrail) { for (const t of this._celebraTrail) { g.rig.remove(t.sp); t.sp.material.dispose(); } this._celebraTrail = null; }
    this._orbPos = null;
    if (this._wandTrail) { for (const t of this._wandTrail) { g.rig.remove(t.sp); t.sp.material.dispose(); } this._wandTrail = null; }
    if (this._wandFlash) { for (const f of this._wandFlash) { g.rig.remove(f.sp); f.sp.material.dispose(); } this._wandFlash = null; }
    if (this._wandRing) { g.rig.remove(this._wandRing.sp); this._wandRing.sp.material.dispose(); this._wandRing = null; }
    if (this._wandSparks) { for (const s of this._wandSparks) { g.rig.remove(s.sp); s.sp.material.dispose(); } this._wandSparks = null; }
    this._bolt = null;
    this._recetaArt = null;
  }

  /* --------------------------- montaje de la barita ------------------------ */
  /** Barita en la MANO LIBRE (patrón _freeGunApply del Oeste): gunMounts[fh],
   *  gatillo vía serveTrigger (el árbitro duerme en 'champtest'). */
  _wandMount(on) {
    const g = this.game;
    if (!g.gunMounts) return;
    const fh = 1 - g.paddleHand;
    const gm = g.gunMounts[fh];
    if (on) {
      if (!POCIMA.barita || !gm) return;       // GLB aún cargando / sin montura
      if (this._wandInHand) return;
      if (!this._gunCoreHidden) this._gunCoreHidden = [];
      for (const ch of gm.children) {
        if (ch.visible) { ch.visible = false; this._gunCoreHidden.push(ch); }
      }
      const root = new THREE.Group();
      const model = POCIMA.barita.clone(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      model.position.set(-center.x, -center.y, -center.z);
      root.add(model);
      // la GARRA (punta) apunta hacia -Z del grip (cauce de la casa v2.93)
      const axes = [size.x, size.y, size.z];
      let ai = 0;
      for (let k = 1; k < 3; k++) if (axes[k] > axes[ai]) ai = k;
      const flip = (this.L.baritaFlip | 0) === 1 ? -1 : 1;
      if (ai === 0) root.rotation.y = flip * Math.PI / 2;      // garra en +X (medido)
      else if (ai === 1) root.rotation.x = flip * -Math.PI / 2;
      else root.rotation.y = flip * Math.PI;
      root.scale.setScalar(0.36 / Math.max(0.001, axes[ai]));
      gm.add(root);
      gm.visible = true;
      // POC5 · GEOMETRÍA REAL de la varita: el EJE LARGO del GLB vive en el
      // eje `ai` del espacio LOCAL del root (X para barita_magica: 1.586 vs
      // 0.20/0.25 — verificado con los 19.625 vértices del mallado). El encaje
      // rota el ROOT para llevar ese eje al −Z del MANDO (garra visual hacia
      // adelante), así que el rayo DEBE salir por el eje `ai` LOCAL — el −Z
      // del root es OTRO eje (⊥): el antiguo rayo `(0,0,-1)·quaternion del
      // root` disparaba PERPENDICULAR a la garra (~90°) y el cometa se veía
      // DE LADO — el desfase «~1 m a la derecha» del dueño. Guardo eje,
      // signo y distancias punta/cola reales (m).
      const sFit = 0.36 / Math.max(0.001, axes[ai]);
      const boxMin = box.min.getComponent(ai), boxMax = box.max.getComponent(ai);
      const tipRaw = flip === 1 ? boxMax : boxMin;
      const tailRaw = flip === 1 ? boxMin : boxMax;
      // POC5 · tipL/tailL en UNIDADES LOCALES del root (CRUDAS, sin escala):
      // localToWorld ya aplica el scale del root — en metros daba punta×0.227
      const dTip = Math.abs(tipRaw - center.getComponent(ai));
      const dTail = Math.max(Math.abs(center.getComponent(ai) - tailRaw), 0.09);
      this._wandInHand = { mount: gm, root, len2: 0.18,
        axis: ai, sign: flip, tipL: dTip, tailL: dTail };
      // MAGIA3b · cauce DIRECTO del gatillo (además de serveTrigger): el
      // dueño pulsaba y «no dispara nada» — el 'selectstart' del propio
      // mando libre dispara la barita aunque el núcleo no lo pase.
      if (!this._wandFire && g.renderer && g.renderer.xr) {
        this._wandFire = () => this._wandShot();
        try {
          this._wandSrc = g.renderer.xr.getController(fh);
          this._wandSrc.addEventListener('selectstart', this._wandFire);
        } catch (e) { this._wandSrc = null; }
        // POC4 · segundo espacio (grip): three.js despacha el evento de sesión
        // a TODOS los espacios del mando, pero por robustez (firmware/driver
        // del casco) se escucha TAMBIÉN en el grip — el gatillo jamás se pierde.
        try {
          this._wandSrc2 = g.renderer.xr.getControllerGrip(fh);
          if (this._wandSrc2 && this._wandSrc2 !== this._wandSrc) {
            this._wandSrc2.addEventListener('selectstart', this._wandFire);
          } else this._wandSrc2 = null;
        } catch (e) { this._wandSrc2 = null; }
      }
    } else {
      for (const key of ['_wandSrc', '_wandSrc2']) {
        if (this[key] && this._wandFire) {
          try { this[key].removeEventListener('selectstart', this._wandFire); } catch (e) { /* */ }
        }
        this[key] = null;
      }
      this._wandFire = null;
      if (this._wandInHand) {
        this._wandInHand.mount.remove(this._wandInHand.root);
        this._wandInHand = null;
      }
      if (gm) gm.visible = false;
      if (this._gunCoreHidden) {
        for (const ch of this._gunCoreHidden) ch.visible = true;
        this._gunCoreHidden = null;
      }
    }
  }

  /** POC4 · SINCRONIZACIÓN por frame de la barita con la mano libre (encargo
   *  del dueño: «si cambiamos la pala de mano la varita debe cambiar también
   *  y no aparecer varita y pala en la misma mano»). El montaje de MAGIA3b
   *  era de UNA sola vez: al cambiar la pala de mano la barita se quedaba en
   *  la mano vieja (junto a la pala) y la otra quedaba vacía. Ahora:
   *   · pala cambia de mano → la barita se recoloca AL INSTANTE (unmount +
   *     mount en la nueva mano libre, con el arma del core oculta/restaurada);
   *   · GLB o sesión XR tardíos → reintento espaciado (350 ms) hasta montar.
   *  Coste por frame: dos comparaciones (cero allocs). */
  _wandSync() {
    const g = this.game;
    if (!g.gunMounts || !g.gunMounts.length) return;
    const fh = 1 - g.paddleHand;
    const gm = g.gunMounts[fh];
    if (this._wandInHand) {
      if (this._wandInHand.mount === gm) return;      // al día: nada que hacer
      if (this._wandInHand.mount) {
        this._wandMount(false);                        // la pala cambió de mano
      } else {
        this._wandInHand = null;                       // raíz sin montura (pruebas)
      }
    } else if (this._wandRetryT && performance.now() < this._wandRetryT) {
      return;                                          // reintento espaciado
    }
    const antes = !!this._wandInHand;
    this._wandMount(true);
    if (!this._wandInHand && !antes) {
      this._wandRetryT = performance.now() + 350;      // aún sin GLB/XR: luego
    }
  }

  /** POC5 · RAYO DE LA BARITA DESDE SU PUNTA REAL (encargo ronda 5: «el
   *  disparo está desfasado de la punta de la varita mágica, como a algo más
   *  de 1 metro hacia nuestra derecha»). CAUSA RAÍZ medible: el EJE LARGO del
   *  GLB es el X local del root (1.586 vs 0.20/0.25 — medido con los
   *  vértices) — el −Z del root es el eje CRUZADO; el antiguo rayo
   *  `(0,0,-1)·quaternion del root` disparaba PERPENDICULAR a la garra
   *  (~90°) y el cometa se veía DE LADO. Ahora el rayo sale POR EL EJE REAL
   *  del modelo:
   *   · punta/cola en coords LOCALES del root sobre el eje guardado (axis +
   *     signo del flip) → origen = la GARRA que se ve (+4 cm fuera) y
   *     dirección = punta−cola en MUNDO (idéntica a la garra visual);
   *   · el resultado se convierte a ESPACIO RIG — todo el juego (wizard,
   *     plano z −7.42, cometa, FX) vive en rig-local, así el disparo cuadra
   *     1:1 con lo visto aunque g.rig lleve transform (hall→campeonato). */
  _wandRay() {
    const w = this._wandInHand;
    if (!w || !w.root) return null;
    const root = w.root;
    root.updateMatrixWorld(true);
    const ax = w.axis === undefined ? 2 : w.axis;         // eje largo REAL (0=X·1=Y·2=Z)
    const sg = w.sign === undefined ? -1 : w.sign;        // raíz pelada = casa: garra en −Z local
    const tipL = new THREE.Vector3(
      ax === 0 ? sg * (w.tipL || 0.18) : 0,
      ax === 1 ? sg * (w.tipL || 0.18) : 0,
      ax === 2 ? sg * (w.tipL || 0.18) : 0);
    const tailL = new THREE.Vector3(
      ax === 0 ? -sg * (w.tailL || 0.18) : 0,
      ax === 1 ? -sg * (w.tailL || 0.18) : 0,
      ax === 2 ? -sg * (w.tailL || 0.18) : 0);
    const tipW = root.localToWorld(tipL);
    const tailW = root.localToWorld(tailL);
    const dirW = tipW.clone().sub(tailW);
    if (dirW.lengthSq() < 1e-8) return null;
    dirW.normalize();
    const posW = tipW.addScaledVector(dirW, 0.04);   // justo fuera de la garra
    return this._toRigSpace(posW, dirW);
  }

  /** POC5 · mundo → espacio rig (punto + dirección). Los FX y el wizard
   *  viven en rig-local: sin esta conversión, cualquier transform del rig
   *  desplazaría el disparo respecto a lo que ve el jugador. */
  _toRigSpace(posW, dirW) {
    const g = this.game;
    const rig = g && g.rig;
    if (!rig) return { pos: posW.clone(), dir: dirW.clone() };
    rig.updateMatrixWorld(true);
    const pos = rig.worldToLocal(posW.clone());
    rig.getWorldQuaternion(this._qTmp).invert();
    const dir = dirW.clone().applyQuaternion(this._qTmp).normalize();
    return { pos, dir };
  }

  /** Respaldo SIN GLB montado: -Z de la montura del mando libre (la garra
   *  del arma del Oeste vive en ese eje — misma convención de la casa).
   *  POC5: también convertido a ESPACIO RIG. */
  _mountRay() {
    const g = this.game;
    if (!g.gunMounts) return null;
    const gm = g.gunMounts[1 - g.paddleHand];
    if (!gm) return null;
    gm.updateMatrixWorld(true);
    gm.getWorldQuaternion(this._qTmp);
    const dirW = this._vTmp2.set(0, 0, -1).applyQuaternion(this._qTmp).normalize();
    const posW = this._tD.setFromMatrixPosition(gm.matrixWorld)
      .addScaledVector(dirW, 0.18).clone();
    return this._toRigSpace(posW, dirW);
  }

  _cameraRay() {
    const g = this.game;
    try {
      const cam = g.camera;
      if (!cam) return null;
      cam.updateMatrixWorld(true);
      const posW = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
      const dirW = cam.getWorldDirection(new THREE.Vector3()).normalize();
      return this._toRigSpace(posW, dirW);
    } catch (e) { return null; }
  }

  /* --------------------------- ciclo de vida ------------------------------- */
  /** MAGIA3: los pools de la base + la escena del laboratorio del dueño. */
  build() {
    if (this.inited) return;
    super.build();           // pools de la base (HUD, estelas, humos, vórtice)
    this._buildPocima();     // escena MAGIA3 (caldero, mesitas, wizard, banner)
  }

  /** MAGIA3: la prueba ARRANCA cuando la precarga de assets/pocima/ termina
   *  (plazo de cortesía de 10 s; si algo no llega por plazo, entra el respaldo
   *  pintado). Mientras espera, active sigue en false y la base NO se toca. */
  start() {
    if (!this._pocimaPlazo && !POCIMA.ready()) {
      this._pocimaGen = (this._pocimaGen || 0) + 1;
      const gen = this._pocimaGen;
      const t0 = performance.now();
      const reintenta = () => {
        if (gen !== this._pocimaGen) return;     // stop()/dispose() canceló la espera
        if (POCIMA.ready() || performance.now() - t0 > 10000) {
          this._pocimaPlazo = !POCIMA.ready();   // llegó por PLAZO → no re-esperar
          this.start();
        } else setTimeout(reintenta, 120);
      };
      reintenta();
      return;
    }
    this._pocimaPlazo = false;
    super.start();
  }

  reenter() {
    if (!this.active) return;
    super.reenter();
    const g = this.game;
    g.tableGroup.visible = false;              // el laboratorio oscuro sigue
    if (g.roomGroup) {
      g.roomGroup.visible = false;
      for (const k of g.roomGroup.children) if (k.visible) k.visible = false;
    }
    if (this.sinSalaPrevia) this._ocultaSala();   // MAGIA3b
  }

  /** MAGIA3b · la SALA PREVIA (mapa del camino, mago MC con su esfera/vórtice,
   *  ranking, cartel y trofeo) NO se ve durante el laboratorio — encargo del
   *  dueño. La voz del mago sigue (rivalEmocion → voice) y todo vuelve en
   *  stop(). La autocuración del núcleo re-muestra grupos → se oculta POR
   *  FRAME desde step(). */
  _ocultaSala() {
    const c = this.ctrl;
    if (!c) return;
    if (c.map && c.map.group && c.map.group.visible) c.map.group.visible = false;
    const rv = c.rival;
    if (rv) {
      if (rv.sprite && rv.sprite.visible) rv.sprite.visible = false;
      if (rv.gift && rv.gift.visible) rv.gift.visible = false;
      if (rv.stars && rv.stars.visible) rv.stars.visible = false;
    }
    if (c.rankPanel && c.rankPanel.group && c.rankPanel.group.visible) {
      c.rankPanel.group.visible = false;
    }
    if (c.cartel && c.cartel.group && c.cartel.group.visible) c.cartel.group.visible = false;
    if (c.powerSign && c.powerSign.group && c.powerSign.group.visible) c.powerSign.group.visible = false;
    if (c.trophyGroup && c.trophyGroup.visible) c.trophyGroup.visible = false;
  }

  /** MAGIA3b · step con ocultación continua de la sala previa (todas las
   *  fases: intro, play, cierre, resultado). */
  step(dt) {
    if (this.active && this.inited && this.sinSalaPrevia) this._ocultaSala();
    super.step(dt);
    if (this.active && this.inited && this.sinSalaPrevia) this._ocultaSala();
  }

  _startPlayExtra() {
    this.entregados = 0;
    this.fallos = 0;
    this._generaReceta();
    this._anuncia();
    this._spawnT = 0.45;
    this._wizHitT = 0;
    this._wandCd = 0;
    this._wandRetryT = 0;
    this._eruptT = 0;
    this._flyTime = 0;
    this._muerta = false;
    // POC6 · reset del duelo / ritmo / celebraciones
    this._duel = 0; this._duelT = 0; this._duelHits = 0; this._duelTotal = 0; this._duelAlive = 0; this._duelRobo = false;
    this._orbStun = 0; this._violetaT = 0; this._shakeT = 0;
    this._preBub = false; this._preBubT = 0; this._preBubDone = false;
    this._flyHitCd = 0;
    this._streak = 0; this._chargedBall = false; this._goldCd = 18;
    this._climaxAnnounced = false; this._wizStunT = 0;
    this._calderoCol = 0x7ee08a; this._calderoColT = 0; this._nieblaLight = false;
    if (this._orbs) for (const o of this._orbs) {
      o.active = false; o.delay = 0; o.reflected = false;
      o.sp.visible = false; o.sp.material.color.setHex(0xffffff);
      o.glow.visible = false; o.glow.material.color.setHex(0xa855f7);
    }
    if (this._resetArc) { this._resetArc.phase = ''; this._resetArc.sp.visible = false; }
    if (this._celebra) for (const a of this._celebra) { a.life = 0; a.delay = 0; a.sp.visible = false; }
    if (this._celebraTrail) for (const t of this._celebraTrail) { t.life = 0; t.sp.visible = false; }
    if (this.wizMat) this.wizMat.opacity = 1;
    if (this.wizPlane) this.wizPlane.position.x = 0;
    this._waiting = true;
    this._bubbling = false;
    this._flying = false;
    this._hold = false;
    this._hasPrevBall = false;
    this.spawnCd = 0.5;
    this.time = this.L.timeStart;
    this._lastSec = -1;
    // escena
    if (this.envGroup) this.envGroup.visible = true;
    if (this.mesas) for (const m of this.mesas) { m.grp.visible = true; m.occupied = false; }
    if (this.caldero) this.caldero.visible = true;
    if (this.bench) this.bench.visible = true;
    if (this._calderoGlow) { this._calderoGlow.visible = true; this._calderoGlow.scale.setScalar(0.9); }
    if (this.wizPlane) {
      this.wizPlane.visible = true;
      const wt = POCIMA.tex.wizRec;
      if (wt) this.wizMat.map = wt;
    }
    if (this._scrollIcon) this._scrollIcon.visible = true;
    if (this.bannerMesh) this.bannerMesh.visible = true;
    for (const j of this.jars) {
      j.state = 'dead'; j.grp.visible = false;
      j.gold = false; j.floating = false;
      if (j.glow) j.glow.visible = false;
      if (j.jarPlane) { j.jarPlane.material.color.setHex(0xffffff); j.jarPlane.material.opacity = 1; }
      if (j.mesa) { j.mesa.occupied = false; j.mesa = null; }
    }
    this._bannerDirty = true;
    // entorno: mesa de ping-pong + red + marcador + sala FUERA (laboratorio oscuro)
    // AAA-7F: la autocuración del núcleo re-muestra roomGroup.visible cada
    // frame → se ocultan los HIJOS (el grupo da igual), restaurados en stop().
    const g = this.game;
    g.tableGroup.visible = false;
    // POC4 · LABORATORIO AIRE LIBRE: sin los MUROS INVISIBLES de la sala del
    // core (roomHalfX ±3.05 — los frascos viven en x ±3.5 y la bola rebotaba
    // ANTES de llegar; el mismo bug que el asedio del Oeste curó con
    // ball.ignoreWalls). Se restaura al salir (stop).
    g.ball.ignoreWalls = true;
    if (g.roomGroup) {
      if (!this._roomOn) {
        // snapshot de la sala al entrar (para restaurar EXACTO en stop)
        this._roomOn = [];
        this._roomOff = [];
        for (const k of g.roomGroup.children) {
          (k.visible ? this._roomOn : this._roomOff).push(k);
        }
      }
      g.roomGroup.visible = false;
    }
    g.champDecorHidden = true;                 // v2.95: sin troqueles en la prueba
    // MAGIA3b · SIN CARTEL SUPERIOR (HUD de la prueba oculto) + sala previa
    // fuera (mapa/rival/vórtice/ranking/cartel/trofeo) — el recetario manda.
    if (this.hudGroup) this.hudGroup.visible = false;
    if (this._vortex) this._vortex.grp.visible = false;
    if (this.sinSalaPrevia) this._ocultaSala();
    this._wandSync();          // POC4: montaje + reintento + mano libre correcta
    this._msg = tx('receta_start');
    this._msgT = 2.8;
  }

  stop() {
    this._pocimaGen = (this._pocimaGen || 0) + 1;   // cancela la espera de build()
    this._wandMount(false);
    this._wandRetryT = 0;
    super.stop();
    const g = this.game;
    g.ball.ignoreWalls = false;    // POC4: los muros de sala vuelven (duelos/etapa 4)
    // el laboratorio oscuro se retira: sala y troqueles de Magia de vuelta
    if (g.roomGroup) {
      g.roomGroup.visible = true;
      if (this._roomOn) {
        for (const k of this._roomOn) k.visible = true;
        for (const k of g.roomGroup.children) if (!this._roomOff.includes(k)) k.visible = true;
        this._roomOn = null; this._roomOff = null;
      }
    }
    g.champDecorHidden = false;
    if (this.wizMat && POCIMA.tex.wizRec) this.wizMat.map = POCIMA.tex.wizRec;
    if (this.wizMat) this.wizMat.opacity = 1;
    if (this.wizPlane) this.wizPlane.position.x = 0;
    this._wizHitT = 0;
    this._wizStunT = 0;
    this._streak = 0; this._chargedBall = false; this._climaxAnnounced = false;
    this._duel = 0; this._duelTotal = 0; this._duelAlive = 0;
    this._preBub = false;
    this._preBubDone = false;
    this._violetaT = 0;
    this._shakeT = 0;
    if (this._orbs) for (const o of this._orbs) {
      o.active = false; o.delay = 0; o.reflected = false;
      o.sp.visible = false; o.sp.material.color.setHex(0xffffff);
      o.glow.visible = false; o.glow.material.color.setHex(0xa855f7);
    }
    if (this._resetArc) { this._resetArc.phase = ''; this._resetArc.sp.visible = false; }
    // MAGIA3b · la sala previa VUELVE al salir del laboratorio
    const c = this.ctrl;
    if (c) {
      if (c.rival && c.rival.sprite) c.rival.sprite.visible = true;
      if (c.rankPanel && c.rankPanel.group) c.rankPanel.group.visible = true;
      if (c.map && c.map.group) {
        c.map.group.visible = true;
        if (c.map.refresh) c.map.refresh();
      }
    }
  }

  trigger() {
    if (this.phase === 'intro') this.phaseT = 0;
    else if (this.phase === 'cierre') this.phaseT = Math.min(this.phaseT, 0.6);
    else if (this.phase === 'play') this._wandShot();
  }

  /* ------------------------------ bola ------------------------------------- */
  /** Bola NUEVA: BURBUJA en la boca del caldero → vuelo en arco → bote en
   *  espera sobre la mesa de madera (encargo del dueño). POC6 · si la
   *  pre-burbuja del RITMO ya terminó (el jugador golpeó y la siguiente ya
   *  salió), la bola entra en vuelo DIRECTO — cero tiempo muerto. */
  _spawnBall() {
    const g = this.game;
    this._waiting = false;
    this._muerta = false;
    this.spawnCd = 1e9;
    this._preBub = false;
    const pre = this._preBubDone === true;
    this._preBubDone = false;
    g.ball.vel.set(0, 0, 0);
    g.ball.spin.set(0, 0, 0);
    g.ball.pos.set(0, -10, 0);
    g.ballMesh.visible = false;
    this._hasPrevBall = false;
    if (pre) {
      this._flying = true;
      this._flyT = 0;
      this._flyP0.copy(this._calderaMouth);
      this._flyP2.set(0, this.L.benchTopY + DIMS.ballRadius + 0.02, this.L.benchZ);
      this._flyP1.set(
        (this._flyP0.x + this._flyP2.x) / 2,
        Math.max(this._flyP0.y, this._flyP2.y) + (this.L.flightArc || 1.35),
        (this._flyP0.z + this._flyP2.z) / 2,
      );
      g.ball.pos.copy(this._flyP0);
      if (g.ball.__exPrev) g.ball.__exPrev.copy(g.ball.pos);
      g.ballMesh.visible = true;
      if (g.ballMesh) g.ballMesh.position.copy(g.ball.pos);
      this._applyStateSkin();
      g.audio.playOsc(520, 940, 0.1, 'sine', 0.1, 0);
      return;
    }
    this._bubbling = true;
    this._bubT = 0;
    if (this._bubble) {
      this._bubble.visible = true;
      this._bubble.position.copy(this._calderaMouth);
      this._bubble.scale.setScalar(0.04);
      this._bubble.material.opacity = 0;
    }
    g.audio.playOsc(660, 1320, 0.12, 'sine', 0.12, 0);
  }

  /** Vuelo en arco burbuja → punto de bote (bezier cuadrática, sin física).
   *  POC6 · el vuelo se BARRIDO contra la pala activa: la bola es golpeable
   *  EN TODO MOMENTO (el dueño la veía atravesada por la pala en los primeros
   *  momentos del vuelo caldero→mesa). */
  _flyStep(dt) {
    const g = this.game;
    const prevX = g.ball.pos.x, prevY = g.ball.pos.y, prevZ = g.ball.pos.z;
    this._flyT += dt;
    const u = Math.min(1, this._flyT / (this.L.flightT || 0.8));
    const a = this._flyP0, b = this._flyP1, c = this._flyP2;
    const iu = 1 - u;
    g.ball.pos.set(
      iu * iu * a.x + 2 * iu * u * b.x + u * u * c.x,
      iu * iu * a.y + 2 * iu * u * b.y + u * u * c.y,
      iu * iu * a.z + 2 * iu * u * b.z + u * u * c.z,
    );
    if (g.ball.__exPrev) g.ball.__exPrev.copy(g.ball.pos);
    if (g.ballMesh) g.ballMesh.position.copy(g.ball.pos);
    if (this._flyHitCd > 0) this._flyHitCd -= dt;
    const ps = g.controllerPaddles && g.controllerPaddles[g.paddleHand];
    if (ps && ps.active && this._flyHitCd <= 0) {
      const rr = 0.15 + DIMS.ballRadius;
      if (this._segDistSqToPoint(this._tB.set(prevX, prevY, prevZ), g.ball.pos, ps.pos) < rr * rr) {
        // CONTACTO durante el vuelo → física libre YA con el impulso del núcleo
        this._flying = false;
        this._hold = false;
        this._flyHitCd = 0.25;
        const v = g.ball.vel;
        const sp = ps.vel.length();
        if (sp > 0.8) v.copy(ps.vel);
        else v.set(g.ball.pos.x - ps.pos.x, g.ball.pos.y - ps.pos.y + 0.2, g.ball.pos.z - ps.pos.z);
        if (v.lengthSq() < 1e-6) v.set(0, 0.2, -1);
        const s0 = v.length();
        const sTgt = Math.max(this.L.hitVMin || 4.3, Math.min(this.L.hitVMax || 9.5, s0));
        v.multiplyScalar(sTgt / Math.max(1e-5, s0));
        try { g.audio.paddle(0, 0.85); } catch (e) { /* */ }
        if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.42, 75);
        // el jugador golpeó → la SIGUIENTE bola ya está saliendo (POC6)
        this._preBub = true;
        this._preBubT = 0;
        this._onPlayerHit();
        return;
      }
    }
    if (u >= 1) {
      this._flying = false;
      this._hold = true;
      this._holdT = 0;
      g.ball.vel.set(0, 0, 0);
      g.ball.spin.set(0, 0, 0);
    }
  }

  /** Bote en espera sobre la mesa de madera (patrón v2.62 del orbe). */
  _holdStep(dt, pads, evs) {
    const g = this.game;
    let hit = false;
    for (const e of evs) { if (e.type === 'paddle') { hit = true; break; } }
    if (hit) {
      this._hold = false;
      // POC5 · EL SWING MANDA EL 100% (encargo del dueño: «los golpeos se
      // sienten raros y no permiten dirigirlos de forma realista, describen
      // trayectorias curvas muy raras — debe sentirse que en todo momento
      // controlamos la dirección del envío»). Dos curvas había:
      //  1) la reescritura por componentes (vz forzado −4.2..−8.8, vy
      //     recalculado desde |vz|) — deformaba la dirección del swing;
      //  2) el asistente de puntería (_attractTo) que CURVABA la trayectoria
      //     cada frame hacia el frasco anunciado.
      // Ahora, como el asedio del Oeste: el impulso del núcleo (velocidad
      // real de la pala) manda DIRECCIÓN y FUERZA completas; sólo se acota
      // el MÓDULO con escala UNIFORME (misma dirección exacta) para que un
      // toque suave llegue a los frascos y el smash no atraviese el plano:
      const v = g.ball.vel;
      const sp0 = v.length();
      if (sp0 > 1e-4) {
        const sp = Math.max(this.L.hitVMin || 4.3, Math.min(this.L.hitVMax || 9.5, sp0));
        v.multiplyScalar(sp / sp0);
      }
      try { g.audio.paddle(0, 0.85); } catch (e) { /* */ }
      if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.42, 75);
      // POC6 · RITMO: al golpear una bola la SIGUIENTE ya está saliendo
      this._preBub = true;
      this._preBubT = 0;
      this._onPlayerHit();
      return;
    }
    this._holdT += dt;
    // POC3 · bote a GRAVEDAD REAL (el dueño lo veía en cámara lenta: antes el
    // periodo era 0,95 s FIJO; el bote natural de un arco H con g=9,81 dura
    // T = 2·√(2H/g) → 0,65 s con H=0,52). La fórmula 4H·p·(1-p) ya ES la
    // parábola exacta del vuelo libre con ese periodo.
    const H = this.L.holdHeight || 0.52;
    const gAbs = DIMS.gravity < 0 ? -DIMS.gravity : DIMS.gravity;
    const T2 = 2 * Math.sqrt(2 * H / Math.max(0.5, gAbs));
    const p = (this._holdT % T2) / T2;
    g.ball.pos.set(0, this.L.benchTopY + DIMS.ballRadius + 4 * H * p * (1 - p), this.L.benchZ);
    g.ball.vel.set(0, (4 * H * (1 - 2 * p)) / T2, 0);
    g.ball.spin.multiplyScalar(Math.max(0, 1 - dt * 2));
  }

  /* ------------------------- física del laboratorio ------------------------ */
  /** MAGIA3b · Suelo ABIERTO del laboratorio (y=0) + tapas de las 5 mesitas
   *  y de la mesa de madera como plataformas + ZONA MUERTA (la huella de la
   *  mesa REAL oculta del motor ya no bota nada: la bola que cae ahí se
   *  pierde al instante) + límites del entorno oscuro. Sin corredor. */
  _collide(ball) {
    const p = ball.pos, v = ball.vel;
    const r = DIMS.ballRadius;
    if (ball.hold || this._hold) { this._extraCollide(ball); return; }
    const gAbs = DIMS.gravity < 0 ? -DIMS.gravity : DIMS.gravity;
    const vyMin = Math.sqrt(2 * gAbs * (this.L.minBounceHeight || 0.45));
    let bounced = false;
    const fl = r;
    if (p.y < fl && v.y < 0) { p.y = fl; v.y = -v.y * DIMS.tableRestitution; bounced = true; }
    // tapa de las mesitas (plataformas delante de los frascos) — POC4: SIN
    // rebote invisible en la COLUMNA del frasco (la bola debe poder bucear
    // hasta él; ese rebote se leía como «pared invisible» en los extremos)
    const mTop = this.L.mesaTopY + r;
    if (p.y < mTop && v.y < 0 && this._mesaUnder(p.x, p.z) && !this._jarZone(p.x, p.z)) {
      p.y = mTop; v.y = -v.y * DIMS.tableRestitution; bounced = true;
    }
    // MAGIA3b · tapa de la MESA DE MADERA (top 0.80 > plano real 0.76: la
    // colisión de la mesa oculta jamás alcanza a la bola sobre la madera)
    const bTop = (this.benchTopY || this.L.benchTopY) + r;
    const bZ = this.L.benchZ;
    const bhx = (this.benchHalfX || 0.55) + r;
    const bhz = (this.benchHalfZ || 0.28) + r;
    let bouncedSuelo = bounced;
    if (p.y < bTop && v.y < 0 && Math.abs(p.x) < bhx && Math.abs(p.z - bZ) < bhz) {
      p.y = bTop; v.y = -v.y * DIMS.tableRestitution; bounced = true;
    }
    // MAGIA3b · ZONA MUERTA = huella de la mesa REAL oculta (DIMS): caer ahí
    // es perder la bola — desaparece al instante (mecánica del dueño).
    if (!this._muerta && p.y < (DIMS.tableTopY + DIMS.ballRadius + 0.012) &&
        Math.abs(p.x) <= DIMS.tableHalfWidth + DIMS.ballRadius &&
        Math.abs(p.z - DIMS.tableCenterZ) <= DIMS.tableHalfLength &&
        !this._mesaUnder(p.x, p.z) &&
        !(Math.abs(p.x) < bhx && Math.abs(p.z - bZ) < bhz)) {
      this._muerta = true;
    }
    if (bounced) {
      // POC4: el relanzamiento (vyMin + retorno mínimo) SOLO en el SUELO — en
      // las tapas de las mesitas convertía el bote en un muelle invisible.
      if (bouncedSuelo) {
        if (v.y < vyMin) v.y = vyMin;
        const minR = (this.L.minReturnSpeed || 2.6) * 0.72;
        if (v.lengthSq() > 1e-6 && v.length() < minR && Math.abs(v.z) > 0.35) {
          v.z = Math.sign(v.z || -1) * minR * 0.85;
        }
      }
      this._onFloorBounce();
    }
    // POC4 · SIN PARDES PROPIAS (encargo del dueño: «la bola choca en paredes
    // invisibles»): fuera los topes ±5.5 y el z −9 — la bola muere por
    // _checkLost (|x|>5.2, z<−4.15) sin NUNCA rebotar en el vacío.
    this._extraCollide(ball);
  }

  /** POC4 · columna del frasco de una mesita: la bola puede bucear ahí sin
   *  que la tapa invisible de la mesita la rebote antes de tiempo. */
  _jarZone(x, z) {
    const jz = (this.L.mesitaZ || -3.5) - 0.13;
    for (const m of this.mesas) {
      if (Math.abs(x - m.x) < 0.52 && Math.abs(z - jz) < 0.45) return true;
    }
    return false;
  }

  _mesaUnder(x, z) {
    for (const m of this.mesas) {
      if (Math.abs(x - m.x) < (m.hx || 0.75) && Math.abs(z - m.z) < (m.hz || 0.26)) return true;
    }
    return false;
  }

  _checkLost(dt) {
    const g = this.game;
    const p = g.ball.pos;
    if (this._hold || this._waiting || this._bubbling || this._flying) return false;
    this._flyTime += dt;
    let lost = false;
    if (p.z > 0.75) lost = true;                    // detrás del jugador
    else if (p.y < 0.035) lost = true;              // tocó el SUELO: perdida
    else if (Math.abs(p.x) > 5.2) lost = true;      // POC4: margen para los laterales (antes 4.6)
    else if (p.z < -4.15) lost = true;              // tras las mesitas: perdida
    else if (this._muerta) lost = true;             // MAGIA3b: mesa real oculta
    else if (this._flyTime > (this.L.ballFlyMax || 2.2)) lost = true;   // MAGIA3b: al instante
    else if (g.ball.vel.lengthSq() < 0.0225) {
      this._stuckT = (this._stuckT || 0) + dt;
      if (this._stuckT > 2) lost = true;
    } else this._stuckT = 0;
    if (lost) {
      this._onLost();
      this._ballOut();
    }
    return lost;
  }

  _ballOut() {
    const g = this.game;
    g.ball.vel.set(0, 0, 0);
    g.ball.spin.set(0, 0, 0);
    g.ball.pos.set(0, -10, 0);
    g.ballMesh.visible = false;
    for (const t of this._trail) { t.life = 0; t.sp.visible = false; }
    this._waiting = true;
    this._bubbling = false;
    this._flying = false;
    this._hold = false;
    this._hasPrevBall = false;
    this._flyTime = 0;
    this._muerta = false;
    this.spawnCd = this.L.spawnDelay || 0.35;
    if (this._bubble) this._bubble.visible = false;
  }

  /* ------------------------------ frascos ---------------------------------- */
  _isClimax() {
    return ((this.L.totalIng | 0) - this.entregados) <= (this.L.climaxRemain || 3) || this.time <= 45;
  }

  _jarsLive() {
    let n = 0;
    for (const j of this.jars) if (j.state === 'live' || j.state === 'in') n++;
    return n;
  }

  _spawnJar() {
    const climax = this._isClimax();
    if (climax && !this._climaxAnnounced && this.entregados < (this.L.totalIng | 0)) {
      this._climaxAnnounced = true;
      this._msg = tx('receta_climax');
      this._msgT = 2.6;
      this._bannerDirty = true;
      try {
        this.game.audio.playOsc(220, 440, 0.45, 'sawtooth', 0.14, 0);
        this.game.audio.playOsc(330, 660, 0.45, 'triangle', 0.11, 0.06);
      } catch (e) { /* */ }
    }
    const maxLive = climax ? 3 : (this.L.maxJars | 0);
    if (!this.mesas || this._jarsLive() >= maxLive) return false;
    const libres = this.mesas.filter((m) => !m.occupied);
    if (!libres.length) return false;
    const m = libres[(Math.random() * libres.length) | 0];
    let j = null;
    for (const cand of this.jars) { if (cand.state === 'dead') { j = cand; break; } }
    if (!j) return false;
    const pend = [];
    for (let i = 0; i < (this.L.nIng | 0); i++) {
      if (this.cnt[i] > 0 && this.done[i] < this.cnt[i]) pend.push(i);
    }
    if (!pend.length) return false;            // pócima completa: no hay frascos
    // Frasco Dorado de oportunidad (cada ~goldJarEvery s): siempre del anunciado
    let anyGold = false;
    for (const cand of this.jars) {
      if ((cand.state === 'live' || cand.state === 'in') && cand.gold) { anyGold = true; break; }
    }
    const wantGold = !anyGold && this._goldCd <= 0 &&
      this._announce !== undefined &&
      this.cnt[this._announce] > 0 && this.done[this._announce] < this.cnt[this._announce];
    let ing;
    if (wantGold) {
      ing = this._announce;
      j.gold = true;
      this._goldCd = this.L.goldJarEvery || 25;
      this._msg = tx('jar_gold_on');
      this._msgT = 2.4;
      this._bannerDirty = true;
      try {
        this.game.audio.playOsc(784, 1568, 0.24, 'sine', 0.14, 0);
        this.game.audio.playOsc(1046, 2093, 0.2, 'triangle', 0.1, 0.06);
      } catch (e) { /* */ }
    } else {
      j.gold = false;
      const r = Math.random();
      if (this._announce !== undefined && r < (this.L.targetBias || 0.45) &&
          this.cnt[this._announce] > 0 && this.done[this._announce] < this.cnt[this._announce]) {
        ing = this._announce;
      } else if (pend.length > 1) {
        ing = pend[(Math.random() * pend.length) | 0];
        if (ing === this._announce && pend.length > 1) {
          ing = pend[(Math.random() * pend.length) | 0];
        }
      } else {
        ing = pend[0];
      }
    }
    // Fase 2: frascos levitantes a partir de floatFrom entregados
    if (!j.gold && this.entregados >= (this.L.floatFrom || 6) && Math.random() < 0.55) {
      j.floating = true;
      j.baseX = m.x;
      j.floatAmp = 0.42;
      j.floatSpd = 1.6 + Math.random() * 0.6;
    } else {
      j.floating = false;
      j.baseX = m.x;
    }
    j.ing = ing;
    j.mesa = m;
    m.occupied = true;
    j.baseY = m.top + (this.L.jarYOff || 0.30);
    j.pos.set(m.x, j.baseY, m.z - 0.13);
    j.grp.position.set(m.x, j.baseY, m.z - 0.13);
    j.t = j.gold ? (this.L.goldJarLife || 3.5) : (climax ? 4.0 : (this.L.jarLife || 5));
    j.state = 'in';
    j.fade = 0;
    j.cd = 0;
    j.grp.scale.setScalar(0.01);
    j.grp.visible = true;
    if (j.jarPlane) {
      j.jarPlane.material.color.setHex(j.gold ? 0xfff0a0 : 0xffffff);
      j.jarPlane.material.opacity = 1;
    }
    if (j.glow) {
      j.glow.visible = j.gold || j.floating;
      j.glow.material.color.setHex(j.gold ? 0xffd700 : 0xa855f7);
      j.glow.material.opacity = j.gold ? 0.72 : 0.35;
    }
    const it = POCIMA.ingTex[ing];
    j.ingPlane.material.map = it || this._fallbackIngTex(ing);
    return true;
  }

  /** Textura pintada de respaldo por ingrediente (sin arte cargado). */
  _fallbackIngTex(i) {
    if (!this._fbIng) {
      this._fbIng = [];
      for (let k = 0; k < 9; k++) {
        const cv = magiaCanvas(64, 64);
        const c = cv.getContext('2d');
        c.fillStyle = ['#7c4dcf', '#38b6ff', '#3fae4c', '#e04040', '#3fd4e0',
          '#8e5ae0', '#f2c531', '#9a35b5', '#8a6b3a'][k];
        c.beginPath(); c.arc(32, 32, 22, 0, 7); c.fill();
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace;
        this._fbIng.push(t);
      }
    }
    return this._fbIng[i];
  }

  _spawnStep(dt) {
    if (this._goldCd > 0) this._goldCd = Math.max(0, this._goldCd - dt);
    const mz = (this.L.mesitaZ || -3.5) - 0.13;
    for (const j of this.jars) {
      if (j.cd > 0) j.cd -= dt;
      if (j.state === 'in' || j.state === 'live') {
        let sc = 1;
        if (j.state === 'in') {
          j.fade = Math.min(1, j.fade + dt / 0.28);
          sc = 0.4 + 0.6 * j.fade;
          if (j.fade >= 1) { sc = 1; j.state = 'live'; }
        } else {
          j.t -= dt;
        }
        // Fase 2: levitación lateral suave
        let jx = j.baseX;
        let jy = j.baseY + Math.sin(this._haloT * 2.1 + j.ph) * 0.012;
        if (j.floating) {
          jx = j.baseX + Math.sin(this._haloT * j.floatSpd + j.ph) * j.floatAmp;
          jy = j.baseY + 0.16 + Math.sin(this._haloT * 2.8 + j.ph) * 0.08;
        }
        // Aviso de despedida (< 1.2 s): vibración y parpadeo antes de desaparecer
        if (j.state === 'live' && j.t < 1.2) {
          jx += Math.sin(this._haloT * 46 + j.ph) * 0.018;
          jy += Math.cos(this._haloT * 38 + j.ph) * 0.014;
          sc *= 0.90 + 0.14 * Math.sin(this._haloT * 22);
          if (j.jarPlane) j.jarPlane.material.opacity = 0.62 + 0.38 * Math.abs(Math.sin(this._haloT * 14));
        } else if (j.jarPlane && j.jarPlane.material.opacity !== 1) {
          j.jarPlane.material.opacity = 1;
        }
        j.grp.scale.setScalar(sc);
        j.grp.position.set(jx, jy, mz);
        j.pos.copy(j.grp.position);
        // Aura visual: dorado > objetivo con bola cargada > levitante violeta
        if (j.glow) {
          if (j.gold) {
            j.glow.visible = true;
            j.glow.material.color.setHex(0xffd700);
            j.glow.material.opacity = 0.65 + Math.sin(this._haloT * 10) * 0.25;
            j.glow.scale.setScalar(0.80 + Math.sin(this._haloT * 8) * 0.08);
          } else if (this._chargedBall && j.ing === this._announce) {
            j.glow.visible = true;
            j.glow.material.color.setHex(0x4ade80);
            j.glow.material.opacity = 0.45 + Math.sin(this._haloT * 7) * 0.2;
            j.glow.scale.setScalar(0.76);
          } else if (j.floating) {
            j.glow.visible = true;
            j.glow.material.color.setHex(0xa855f7);
            j.glow.material.opacity = 0.38;
            j.glow.scale.setScalar(0.68);
          } else {
            j.glow.visible = false;
          }
        }
        this._billboardJar(j);
        if (j.state === 'live' && j.t <= 0) { j.state = 'out'; j.fade = 1; }
      } else if (j.state === 'out') {
        j.fade = Math.max(0, j.fade - dt / 0.3);
        j.grp.scale.setScalar(Math.max(0.01, j.fade));
        if (j.glow) j.glow.visible = false;
        if (j.fade <= 0.01) {
          j.state = 'dead';
          j.gold = false;
          j.floating = false;
          j.grp.visible = false;
          if (j.jarPlane) { j.jarPlane.material.color.setHex(0xffffff); j.jarPlane.material.opacity = 1; }
          if (j.mesa) { j.mesa.occupied = false; j.mesa = null; }
        }
      }
    }
    this._spawnT -= dt;
    if (this._spawnT <= 0) {
      this._spawnT = this._isClimax() ? 0.85 : (this.L.spawnEvery || 1.15);
      this._spawnJar();
    }
  }

  /** Segmento-bola contra los frascos VIVOS (detección continua). */
  _jarChecks() {
    const g = this.game;
    const p = g.ball.pos;
    const a = this._hasPrevBall ? this._prevBallPos : p;
    const rHit = this.L.jarR || 0.36;
    const rSq = rHit * rHit;
    for (const j of this.jars) {
      if (j.state !== 'live' && j.state !== 'in') continue;
      if (j.cd > 0) continue;
      if (this._segDistSqToPoint(a, p, j.pos) > rSq) continue;
      j.cd = 0.35;
      // POC4 · REGLA DEL PERGAMINO (encargo del dueño): el bote del ingrediente
      // MARCADO es acierto; cualquier otro es fallo. El pergamino SIEMPRE
      // muestra uno pendiente → la regla es exacta y sin trampas.
      if (j.ing === this._announce && this.done[j.ing] < this.cnt[j.ing]) this._hitJar(j);
      else this._missJar(j);
      return;
    }
  }

  /** El frasco SE ROMPE (mismo efecto en acierto y fallo, encargo del dueño):
   *  MAGIA3b — revienta en TROZOS DE CRISTAL con sonido de cristal roto; el
   *  humo viene después: CLARO y rápido (acierto) u OSCURO en cortina (fallo).
   *  POC5: el humo claro estrena volutas realistas (_texPuf). */
  _rompeFrasco(j, mal) {
    this._cristales(j.pos);
    this._poof(j.pos, mal ? 0x554466 : 0xdfe8ff, 0.4);
    if (mal) this._vapor(j.pos);      // la NIEBLA VERDOSA la enciende _missJar
    else this._humoClaro(j.pos, 1);   // POC5: humillo blanco REALISTA (10 volutas)
    j.state = 'dead';
    j.gold = false;
    j.floating = false;
    if (j.glow) j.glow.visible = false;
    if (j.jarPlane) { j.jarPlane.material.color.setHex(0xffffff); j.jarPlane.material.opacity = 1; }
    j.grp.visible = false;
    if (j.mesa) { j.mesa.occupied = false; j.mesa = null; }
  }

  /** MAGIA3b · CRISTALES: 14 esquirlas con gravedad, giro y desvanecido +
   *  SONIDO de cristal roto (pings agudos 1.5-4 kHz escalonados + ruido
   *  bandpass alto + golpe seco grave de botella vacía). */
  _cristales(pos) {
    const g = this.game;
    for (const s of this._shards) {
      if (s.life > 0) continue;
      s.life = 0.55 + Math.random() * 0.25;
      s.sp.visible = true;
      s.sp.position.set(
        pos.x + (Math.random() - 0.5) * 0.16,
        pos.y + (Math.random() - 0.5) * 0.3,
        pos.z + (Math.random() - 0.5) * 0.1,
      );
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.5 + Math.random() * 1.1;
      s.vel.set(Math.cos(ang) * rad, 1.1 + Math.random() * 1.3, Math.sin(ang) * rad * 0.6);
      s.spin = (Math.random() - 0.5) * 14;
      s.sp.material.rotation = Math.random() * 6.28;
      s.sp.material.opacity = 0.95;
      s.sp.scale.setScalar(0.05 + Math.random() * 0.05);
    }
    this._sndCristal();
  }

  /** MAGIA3b · sonido de CRISTAL ROTO (sintetizado, sin ficheros nuevos). */
  _sndCristal() {
    const g = this.game;
    try {
      for (let k = 0; k < 5; k++) {
        g.audio.playOsc(1500 + Math.random() * 2600, 850 + Math.random() * 1300,
          0.05 + Math.random() * 0.05, 'sine', 0.11, k * 0.017);
      }
      g.audio.playOsc(330, 210, 0.09, 'triangle', 0.13, 0);
      g.audio.playNoise(0.16, 3600, 1.1, 0.15, 0);
      g.audio.playNoise(0.1, 5200, 1.4, 0.1, 0.05);
    } catch (e) { /* el audio nunca rompe la prueba */ }
  }

  /** MAGIA3b · HUMO CLARO de acierto — POC5 «humillo blanco REALISTA» del
   *  dueño: 10 volutas con la textura de nubes fractal (_texPuf), turbulencia
   *  lateral, giro propio, crecimiento y campana de opacidad. escala 1 =
   *  frasco roto · 0.7 = puff pequeño en la boca del caldero. */
  _humoClaro(pos, escala) {
    const e = escala || 1;
    for (const h of this._humoOk) {
      if (h.life > 0) continue;
      h.T = 0.85 + Math.random() * 0.5;
      h.life = h.T;
      h.s0 = (0.10 + Math.random() * 0.09) * e;
      h.gr = 0.9 + Math.random() * 0.7;          // crecimiento propio (relativo)
      h.ph = Math.random() * 6.28;
      h.w = (Math.random() - 0.5) * 2.4;         // giro de la voluta (rad/s)
      h.sp.visible = true;
      h.sp.position.set(
        pos.x + (Math.random() - 0.5) * 0.16,
        pos.y + Math.random() * 0.10 * e,
        pos.z + (Math.random() - 0.5) * 0.12,
      );
      h.vel.set((Math.random() - 0.5) * 0.34, 0.5 + Math.random() * 0.42,
        (Math.random() - 0.5) * 0.2);
      h.sp.material.opacity = 0;
      h.sp.scale.setScalar(h.s0);
      h.sp.material.rotation = Math.random() * 6.28;
    }
  }

  /** El ingrediente sale VOLANDO (sprite con SU arte). POC6 · el ingrediente
   *  CORRECTO va a SU HUECO del recetario (destello + campanilla al llegar);
   *  el equivocado sigue hasta el caldero. */
  _vuelaIngrediente(j, mal) {
    let a = null;
    for (const cand of this._ingArcs) { if (cand.life <= 0) { a = cand; break; } }
    if (!a) return;
    a.life = 0.75;
    a.mal = !!mal;
    a.recetario = !mal;
    a.ing = j.ing;
    a.from.copy(j.pos);
    if (mal) a.to.copy(this._calderaMouth);
    else a.to.copy(this._slotPos(j.ing));
    const t = POCIMA.ingTex[j.ing] || this._fallbackIngTex(j.ing);
    a.sp.material.map = t;
    a.sp.material.color.setHex(mal ? 0x776688 : 0xffffff);
    a.sp.visible = true;
  }

  _hitJar(j, fromWand) {
    const g = this.game;
    const wasGold = !!j.gold;
    this.entregados++;
    this.done[j.ing]++;
    this._streak++;
    const mult = Math.min(3, 1 + Math.floor(this._streak / 2));
    this.score += (this.L.pointsHit || 100) * mult;
    let goldMsg = '';
    if (wasGold && !fromWand) {
      if ((this.done[j.ing] + 1) <= this.cnt[j.ing] && this.entregados < (this.L.totalIng | 0)) {
        this.entregados++;
        this.done[j.ing]++;
        this.score += 200;
        goldMsg = tx('jar_gold_x2');
      } else {
        this.time += (this.L.goldTimeBonus || 15);
        this.score += 150;
        goldMsg = tx('jar_gold_time');
      }
      this._poof(j.pos, 0xffd700, 0.72);
      this._poof(j.pos, 0xffffff, 0.48);
      try {
        g.audio.playOsc(523, 1046, 0.22, 'triangle', 0.16, 0);
        g.audio.playOsc(784, 1568, 0.26, 'sine', 0.15, 0.08);
      } catch (e) { /* */ }
    }
    if (this._chargedBall && !fromWand) {
      this.score += 75;
      this._poof(j.pos, 0xfde047, 0.55);
      this._chargedBall = false;
    }
    // Caldero reactivo al color del ingrediente
    this._calderoCol = ING_COLORES[j.ing] || 0x7ee08a;
    this._calderoColT = 2.2;
    this._poof(this._calderaMouth, this._calderoCol, 0.42);
    const completo = this.done[j.ing] >= this.cnt[j.ing];
    if (completo) {
      for (const o of this.jars) {
        if (o !== j && (o.state === 'live' || o.state === 'in') && o.ing === j.ing) {
          o.state = 'out'; o.fade = 1;
        }
      }
    }
    this._rompeFrasco(j, false);
    g.audio.playOsc(620 + this.entregados * 55, 1380 + this.entregados * 70, 0.16, 'sine', 0.15, 0);
    g.audio.playOsc(1240, 1980, 0.12, 'triangle', 0.09, 0.06);
    if (g.renderer.xr.isPresenting) g.haptic(fromWand ? (1 - g.paddleHand) : g.paddleHand, 0.48, 90);
    this._mcFlash('hungry', 1.6);
    try { this.ctrl._playEnfado(); } catch (e) { /* */ }
    this._vuelaIngrediente(j, false);
    const ING = RECETA_ING[j.ing];
    if (goldMsg) {
      this._msg = goldMsg;
    } else if (this._streak >= 3 && this._streak % 3 === 0) {
      this._chargedBall = true;
      this._msg = tx('receta_streak', { n: mult });
      try { g.audio.playOsc(660, 1320, 0.25, 'sine', 0.14, 0.04); } catch (e) { /* */ }
    } else if (completo) {
      this._celebraIng(j.ing);
      this._msg = tx('receta_listo', { s: (TL === 'en' ? ING.nombreEn : ING.nombre) });
    } else {
      this._msg = tx('receta_ok', { s: (TL === 'en' ? ING.nombreEn : ING.nombre) });
    }
    if (completo && (goldMsg || (this._streak >= 3 && this._streak % 3 === 0))) this._celebraIng(j.ing);
    this._msgT = 1.8;
    this._bannerDirty = true;
    this._hudDirty = true;
    if (this.entregados < (this.L.totalIng | 0)) {
      this._anuncia();
      // Atajo de varita: Wizard se enfurece y contraataca con andanada de hechizos
      if (fromWand && !this._duel) this._duelStart('wand_jar');
    }
    if (!fromWand) this._ballOut();
  }

  _missJar(j, fromWand) {
    const g = this.game;
    this.fallos++;
    this._streak = 0;
    this._chargedBall = false;
    this._rompeFrasco(j, true);
    g.audio.playOsc(180, 95, 0.30, 'sawtooth', 0.15, 0);
    this._mcFlash('laughing', 2.2);
    try { this.ctrl._playLaugh(); } catch (e) { /* */ }
    this._vuelaIngrediente(j, true);
    // Bruma verde ligera para poder ver y defender la andanada de hechizos
    this._nieblaOn(true);
    this._msg = tx('receta_fail');
    this._msgT = 1.8;
    this._hudDirty = true;
    if (!fromWand) this._ballOut();
    if (!this._duel) this._duelStart('fail');
  }

  /* --------------------------- niebla verdosa (fallo) ---------------------- */
  /** POC5 · NIEBLA VERDOSA REALISTA (sustituye a la cortina negra MAGIA3b —
   *  encargo del dueño: «debe aparecer un velo al principio poco visible
   *  sobre nuestra cara y se va haciendo más espeso hasta que casi no nos
   *  deja ver… debe parecer una niebla, aunque podemos ponerla verdosa»).
   *  El grupo vive PEGADO A LA CARA: cada frame copia la pose mundial de la
   *  cámara — el velo entra por donde mires. Envoluta de densidad: velo
   *  apenas visible (~1.3 s) → se espesa hasta 0.97 (casi ciego) → aguanta
   *  hasta humoMalT → se disipa en ~1.4 s. */
  _nieblaOn(light) {
    const g = this.game;
    this._nieblaLight = !!light;
    try {
      g.audio.playNoise(0.5, 240, 0.8, light ? 0.12 : 0.18, 0);
      g.audio.playOsc(130, 65, 0.5, 'sawtooth', 0.12, 0);
      g.audio.playNoise(light ? 0.9 : 1.8, 520, 0.9, 0.09, 0.15);
    } catch (e) { /* */ }
    const T = light ? 1.8 : ((this.L.humoMalT || 5) + 1.4);
    for (const n of this._niebla) {
      n.life = T;
      n.ph = Math.random() * 6.28;
      n.sp.visible = true;
      n.sp.material.rotation = Math.random() * 6.28;
      n.sp.material.opacity = 0;
      n.sp.scale.setScalar(n.s0 * 0.8);
    }
    this._nieblaGrp.visible = true;
  }

  _nieblaStep(dt) {
    if (!this._nieblaGrp || !this._nieblaGrp.visible) return;
    const g = this.game;
    try {
      g.camera.getWorldPosition(this._nieblaGrp.position);
      g.camera.getWorldQuaternion(this._nieblaGrp.quaternion);
    } catch (e) { /* */ }
    const T = this._nieblaLight ? 1.8 : ((this.L.humoMalT || 5) + 1.4);
    const maxEnv = this._nieblaLight ? 0.34 : 0.97;
    for (const n of this._niebla) {
      if (n.life <= 0) continue;
      n.life -= dt;
      const k = 1 - Math.max(0, n.life) / T;
      n.ph += dt * (0.9 + Math.abs(n.w));
      n.sp.material.rotation += n.w * dt;
      n.sp.position.set(
        n.ox + Math.sin(n.ph) * 0.07,
        n.oy + Math.cos(n.ph * 0.8) * 0.05,
        n.oz + Math.sin(n.ph * 0.5) * 0.04,
      );
      n.sp.scale.setScalar(n.s0 * (0.8 + Math.min(1, k * 1.6) * 0.5));
      let env;
      if (k < 0.2) env = (maxEnv * 0.32) * (k / 0.2);
      else if (k < 0.62) env = (maxEnv * 0.32) + (maxEnv * 0.68) * ((k - 0.2) / 0.42);
      else if (k < 0.78) env = maxEnv;
      else env = Math.max(0, maxEnv * (1 - (k - 0.78) / 0.22));
      const ol = 0.85 + 0.15 * Math.sin(n.ph * 1.7 + n.ox * 5);
      n.sp.material.opacity = Math.min(1, env * ol);
      if (n.life <= 0) { n.sp.visible = false; n.sp.material.opacity = 0; }
    }
  }

  /* ------------------------------ barita ----------------------------------- */
  /** POC3 · DISPARO MÁGICO AAA contra el wizard (gatillo de la mano libre —
   *  serveTrigger Y 'selectstart' directo del mando). El rayo sale POR EL EJE
   *  DE LA GARRA y viaja como COMETA (núcleo + doble halo + estela de 12
   *  fantasmas), con FOGONAZO en la boca y ANILLO + 12 CHISPAS al impactar.
   *  Se oye en capas (osc + ruido + campana). Fuerza a escoger otro
   *  ingrediente VÁLIDO (con unidades pendientes). */
  _wandShot() {
    const g = this.game;
    if (!this.active || this.phase !== 'play') return false;
    if (this._wandCd > 0) return false;
    const ray = (this._wandInHand && this._wandRay())
      || this._mountRay()
      || this._cameraRay();
    if (!ray) return false;
    this._wandCd = this._duel === 3 ? 0.20 : (this.L.wandCd || 0.45);
    g.audio.playOsc(1500, 320, 0.16, 'sawtooth', 0.2, 0);
    g.audio.playOsc(2300, 950, 0.1, 'sine', 0.15, 0.02);
    try { g.audio.playNoise(0.12, 1900, 1.2, 0.12, 0); } catch (e) { /* */ }
    try { g.audio.playOsc(1800, 3600, 0.28, 'sine', 0.1, 0.04); } catch (e) { /* */ }
    // FOGONAZO en la boca de la barita (2 capas: blanca + violeta)
    for (const f of this._wandFlash) {
      f.life = 0.18;
      f.sp.visible = true;
      f.sp.position.copy(ray.pos);
      f.sp.material.opacity = 0.95;
      f.sp.scale.setScalar(f.s0 * 0.5);
    }
    this._poof(ray.pos, 0xa78bfa, 0.2);
    if (g.renderer.xr.isPresenting) g.haptic(1 - g.paddleHand, 0.32, 55);
    // ¿impacta al wizard? — POC4: el wizard está EN LA PARED DEL FONDO
    // (plano z −7.42 · rect x±0.80 · y 0.10..2.00)
    let hit = false;
    const to = new THREE.Vector3().copy(ray.pos).addScaledVector(ray.dir, 3.0);
    if (Math.abs(ray.dir.z) > 1e-4) {
      const t = (-7.42 - ray.pos.z) / ray.dir.z;
      if (t > 0.05) {
        const hx = ray.pos.x + ray.dir.x * t;
        const hy = ray.pos.y + ray.dir.y * t;
        if (Math.abs(hx) < 0.80 && hy > (this._wizY - 0.99) && hy < (this._wizY + 0.95)) {
          hit = true;
          to.set(hx, Math.min(Math.max(hy, this._wizY - 0.72), this._wizY + 0.63), -7.40);
        }
      }
    }
    // COMETA viajero: parte de la boca y recorre el rayo a 13,5 m/s
    this._bolt.mode = 1;
    this._bolt.t = 0;
    this._bolt.dist = 0;
    this._bolt.hit = hit;
    this._bolt.pos.copy(ray.pos);
    this._bolt.dir.copy(ray.dir).normalize();
    this._bolt.target.copy(to);
    if (this._boltGrp) {
      this._boltGrp.visible = true;
      this._boltGrp.position.copy(ray.pos);
    }
    this._boltT = 0;
    return true;
  }

  _boltStep(dt) {
    const b = this._bolt;
    if (!b || b.mode === 0) return;
    b.t += dt;
    /* FX SIEMPRE activos: estela, fogonazo, anillo y chispas avanzan tanto en
     * vuelo como durante el impacto (0 allocs, todo recirculado). */
    for (const tr of this._wandTrail) {
      if (tr.life <= 0) continue;
      tr.life -= dt;
      tr.sp.scale.multiplyScalar(1 - dt * 1.6);
      tr.sp.material.opacity = Math.max(0, tr.life / tr.T) * 0.8;
      if (tr.life <= 0) tr.sp.visible = false;
    }
    for (const f of this._wandFlash) {
      if (f.life <= 0) continue;
      f.life -= dt;
      f.sp.scale.multiplyScalar(1 + dt * 9);
      f.sp.material.opacity = Math.max(0, f.life / 0.18) * 0.95;
      if (f.life <= 0) f.sp.visible = false;
    }
    if (this._wandRing.life > 0) {
      const R = this._wandRing;
      R.life -= dt;
      R.sp.scale.multiplyScalar(1 + dt * (R.big || 1) * 7.5);
      R.sp.material.opacity = Math.max(0, R.life / 0.36) * 0.95;
      if (R.life <= 0) R.sp.visible = false;
    }
    for (const s of this._wandSparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vel.y -= 6.5 * dt;
      s.sp.position.addScaledVector(s.vel, dt);
      s.sp.scale.multiplyScalar(1 - dt * 0.8);
      s.sp.material.opacity = Math.max(0, s.life / 0.5);
      if (s.life <= 0) s.sp.visible = false;
    }
    if (b.mode === 1) {
      /* ---------- vuelo del cometa ---------- */
      const step = Math.min(b.speed * dt, 1.2);
      b.pos.addScaledVector(b.dir, step);
      b.dist += step;
      if (this._boltGrp) this._boltGrp.position.copy(b.pos);
      // POC6 · DUELO: el cometa puede DESTRUIR cualquiera de los 1–3 hechizos activos
      if (this._duel === 3 && this._orbs) {
        const prev = this._tB.copy(b.pos).addScaledVector(b.dir, -step);
        const rr = this.L.duelHitR || 0.55;
        const rr2 = rr * rr;
        for (let i = 0; i < this._orbs.length; i++) {
          const o = this._orbs[i];
          if (!o.active || o.delay > 0 || !o.sp.visible) continue;
          if (this._segDistSqToPoint(prev, b.pos, o.pos) < rr2) {
            b.mode = 2;
            b.t = 0;
            b.hit = false;
            if (this._boltGrp) this._boltGrp.visible = false;
            if (this._boltGlowIn) this._boltGlowIn.material.opacity = 0;
            if (this._boltGlowOut) this._boltGlowOut.material.opacity = 0;
            const P = this._tA.copy(o.pos);
            this._wandRing.life = 0.36;
            this._wandRing.big = 1.2;
            this._wandRing.sp.visible = true;
            this._wandRing.sp.position.copy(P);
            this._wandRing.sp.material.opacity = 0.95;
            this._wandRing.sp.scale.setScalar(0.18);
            for (const s of this._wandSparks) {
              s.life = 0.34 + Math.random() * 0.2;
              s.sp.visible = true;
              s.sp.position.copy(P);
              s.sp.scale.setScalar(0.05 + Math.random() * 0.05);
              s.sp.material.opacity = 1;
              const a = Math.random() * 6.28, up = 0.8 + Math.random() * 1.6;
              s.vel.set(Math.cos(a) * (0.6 + Math.random() * 1.4) * 1.2,
                up * 1.2, Math.sin(a) * (0.6 + Math.random() * 1.4) * 1.2 * 0.7);
            }
            this._poof(P, 0xc4b5fd, 0.5);
            this._vorticeImpacto(o);
            return;
          }
        }
      }
      // Atajo mágico: disparar la varita contra un FRASCO vivo (provoca contraataque de Wizard)
      if (!this._duel && this.jars) {
        const prev = this._tB.copy(b.pos).addScaledVector(b.dir, -step);
        const jr = (this.L.jarR || 0.42) * 1.05;
        const jr2 = jr * jr;
        for (let i = 0; i < this.jars.length; i++) {
          const j = this.jars[i];
          if ((j.state !== 'live' && j.state !== 'in') || j.cd > 0) continue;
          if (this._segDistSqToPoint(prev, b.pos, j.pos) < jr2) {
            b.mode = 2;
            b.t = 0;
            b.hit = false;
            if (this._boltGrp) this._boltGrp.visible = false;
            if (this._boltGlowIn) this._boltGlowIn.material.opacity = 0;
            if (this._boltGlowOut) this._boltGlowOut.material.opacity = 0;
            const P = this._tA.copy(j.pos);
            this._wandRing.life = 0.36;
            this._wandRing.big = 1.1;
            this._wandRing.sp.visible = true;
            this._wandRing.sp.position.copy(P);
            this._wandRing.sp.material.opacity = 0.95;
            this._wandRing.sp.scale.setScalar(0.18);
            this._poof(P, 0xc4b5fd, 0.48);
            if (j.ing === this._announce && this.done[j.ing] < this.cnt[j.ing]) this._hitJar(j, true);
            else this._missJar(j, true);
            return;
          }
        }
      }
      const puls = 0.85 + Math.sin(b.t * 40) * 0.15;
      if (this._boltGlowIn) {
        this._boltGlowIn.material.opacity = 0.95 * puls;
        this._boltGlowIn.scale.setScalar(0.13 + b.t * 0.35);
      }
      if (this._boltGlowOut) {
        this._boltGlowOut.material.opacity = 0.7 * puls;
        this._boltGlowOut.scale.setScalar(0.32 + b.t * 0.8);
      }
      // ESTELA: un fantasma cada 0.016 s (12 recirculando)
      this._boltT = (this._boltT || 0) + dt;
      if (this._boltT > 0.016) {
        this._boltT = 0;
        for (const tr of this._wandTrail) {
          if (tr.life > 0) continue;
          tr.life = tr.T;
          tr.sp.visible = true;
          tr.sp.position.copy(b.pos);
          tr.sp.scale.setScalar(0.10 + Math.random() * 0.05);
          tr.sp.material.opacity = 0.8;
          tr.sp.material.rotation = Math.random() * 6.28;
          break;
        }
      }
      // llegada: al punto de impacto, al plano del wizard o al agotarse
      const toTarget = this._tA.subVectors(b.target, b.pos);
      const arrived = (b.hit && toTarget.lengthSq() < step * step)
        || (!b.hit && b.pos.z <= -7.55)
        || b.dist > 10.5;
      if (arrived) {
        b.mode = 2;
        b.t = 0;
        if (this._boltGrp) this._boltGrp.visible = false;
        if (this._boltGlowIn) this._boltGlowIn.material.opacity = 0;
        if (this._boltGlowOut) this._boltGlowOut.material.opacity = 0;
        // IMPACTO: anillo expandiéndose + chispas con gravedad
        const P = b.hit ? b.target : b.pos;
        const big = b.hit ? 1.35 : 0.8;
        this._wandRing.life = 0.36;
        this._wandRing.big = big;
        this._wandRing.sp.visible = true;
        this._wandRing.sp.position.copy(P);
        this._wandRing.sp.material.opacity = 0.95;
        this._wandRing.sp.scale.setScalar(0.18);
        let ns = 0;
        for (const s of this._wandSparks) {
          s.life = 0.34 + Math.random() * 0.2;
          s.sp.visible = true;
          s.sp.position.copy(P);
          s.sp.scale.setScalar(0.05 + Math.random() * 0.05);
          s.sp.material.opacity = 1;
          const a = Math.random() * 6.28, up = 0.8 + Math.random() * 1.6;
          s.vel.set(Math.cos(a) * (0.6 + Math.random() * 1.4) * big,
            up * (b.hit ? 1.2 : 0.8),
            Math.sin(a) * (0.6 + Math.random() * 1.4) * big * 0.7);
          if (++ns >= (b.hit ? 12 : 7)) break;
        }
        this._poof(P, 0xe9ddff, big * 0.5);
        this._poof(P, 0x8b5cf6, big * 0.62);
        if (b.hit) {
          this._poof(P, 0xffffff, big * 0.44);
          this._wizAlcanzado();
        }
      }
      return;
    }
    if (b.t > 0.55) b.mode = 0;
  }

  /** IMPACTO en el wizard: wizard_alcanzado.png durante 2 s + re-anuncio
   *  VÁLIDO (solo ingredientes con unidades pendientes). */
  _wizAlcanzado() {
    const g = this.game;
    if (this._duel) return;             // ya hay un duelo en curso
    // POC6 · DUELO DE MAGIA: 2 de cada 3 disparos ENFADAN al mago (se lanza
    // el duelo); 1 de cada 3 sólo le obliga a cambiar el pergamino (como
    // se comportaba hasta ahora).
    const prob = this.L.duelProb === undefined ? 0.66 : this.L.duelProb;
    if (Math.random() < prob) {
      this._duelStart();
      return;
    }
    this._wizHitT = this.L.alcanzadoT || 2;
    if (POCIMA.tex.wizHit) this.wizMat.map = POCIMA.tex.wizHit;
    this._poof(this._tA.set(0, this._wizY + 0.33, -7.3), 0xa78bfa, 0.4);
    this._mcFlash('surprised', this._wizHitT);
    this._anuncia();
    this._msg = tx('wiz_cambio');
    this._msgT = 1.8;
    this._bannerDirty = true;
    if (g.renderer.xr.isPresenting) g.haptic(1 - g.paddleHand, 0.4, 70);
  }

  _wizStep(dt) {
    if (this._wandCd > 0) this._wandCd -= dt;
    if (this._wizStunT > 0) {
      this._wizStunT -= dt;
      if (this._wizStunT <= 0 && !this._duel && POCIMA.tex.wizRec) this.wizMat.map = POCIMA.tex.wizRec;
    }
    if (this._duel) return;             // el duelo gobierna el sprite del mago
    if (this._wizHitT > 0) {
      this._wizHitT -= dt;
      if (this._wizHitT <= 0 && this._wizStunT <= 0 && POCIMA.tex.wizRec) this.wizMat.map = POCIMA.tex.wizRec;
    }
  }

  /* --------------------------- POC6 · DUELO DE MAGIA ----------------------- */
  /** Posición de la CABEZA del jugador en ESPACIO RIG (destino del vórtice). */
  _camPosRig(out) {
    const g = this.game;
    try {
      g.camera.getWorldPosition(out);
      const rig = g.rig;
      if (rig) { rig.updateMatrixWorld(true); rig.worldToLocal(out); }
    } catch (e) { out.set(0, 1.6, 0); }
    return out;
  }

  /** POC6 · FRASCOS E INGREDIENTES SIEMPRE DE FRENTE (encargo del dueño):
   *  guiñada del frasco hacia la cámara — visión frontal desde cualquier
   *  postura del jugador. El ingrediente vive DETRÁS del cristal dentro del
   *  grupo, así que gira con él y siempre se ve a través del frasco. */
  _billboardJar(j) {
    if (!j || !j.grp || !j.grp.visible) return;
    this._camPosRig(this._tE);
    j.grp.rotation.y = Math.atan2(this._tE.x - j.grp.position.x,
      this._tE.z - j.grp.position.z);
  }

  /** POC6 · centro 3D del HUECO k del recetario (banner 3.1×1.017 con los 9
   *  cuadrados en centros 94+104.44k / y 176..270 del canvas). */
  _slotPos(k) {
    const CX9 = [94, 197.5, 301.5, 410, 514, 618, 721, 825, 929.5];
    const cx = CX9[k] !== undefined ? CX9[k] : 94 + 104.44 * k;
    const bm = this.bannerMesh;
    const y = (bm ? bm.position.y : 3.32) + 0.5085 - (223 / 336) * 1.017;
    const z = (bm ? bm.position.z : -5.05) + 0.02;
    return this._tE.set((cx / 1024 - 0.5) * 3.1, y, z);
  }

  /** POC6 · destello breve de llegada al hueco (pool propio). */
  _destello(pos) {
    for (const f of this._flashes) {
      if (f.life > 0) continue;
      f.life = 0.24;
      f.sp.visible = true;
      f.sp.position.copy(pos);
      f.sp.scale.setScalar(0.14);
      f.sp.material.opacity = 0.95;
      return;
    }
  }

  /** POC6 · SACUDIDA visible del caldero (los ingredientes entran). */
  _sacudida(f) {
    this._shakeT = 0.6;
    this._shakeF = f || 1;
    try { this.game.audio.playOsc(140, 70, 0.18, 'triangle', 0.14, 0); } catch (e) { /* */ }
  }

  /** POC6 · CELEBRACIÓN: el ingrediente k queda TAPADO en el recetario y
   *  desde su hueco salen TANTAS COPIAS como unidades conseguidas hacia el
   *  caldero (parábola + estela del color del ingrediente). */
  _celebraIng(k) {
    const n = Math.max(1, Math.min(6, this.cnt[k] | 0));
    const col = ING_COLORES[k] || 0xc9a6ff;
    let usados = 0;
    for (const a of this._celebra) {
      if (a.life > 0 || a.delay > 0) continue;
      a.T = 0.95;
      a.life = a.T;
      a.delay = 0.16 * usados;
      a.trT = 0;
      a.col = col;
      a.from.copy(this._slotPos(k));
      a.to.copy(this._calderaMouth);
      const t = POCIMA.ingTex[k] || this._fallbackIngTex(k);
      a.sp.material.map = t;
      a.sp.material.color.setHex(0xffffff);
      a.sp.visible = false;            // aparece al vencer su retraso
      if (++usados >= n) break;
    }
  }

  /** POC6 · el mago se ENFADA: calavera maldicion.png en su pergamino → velo
   *  morado rápido → amenaza.png → VÓRTICE de energía. */
  _duelStart(reason) {
    const g = this.game;
    if (this._wizStunT > 0) return;     // Wizard aturdido por un parry reciente
    this._duel = 1;
    this._duelT = 0;
    this._duelRobo = false;
    if (POCIMA.tex.maldicion) this._scrollMat.map = POCIMA.tex.maldicion;
    this._msg = reason === 'wand_jar' ? tx('duel_wand_jar') : tx('duel_furia');
    this._msgT = 1.9;
    this._bannerDirty = true;
    this._mcFlash('panic', 2.2);
    try {
      g.audio.playOsc(98, 42, 0.55, 'sawtooth', 0.2, 0);
      g.audio.playOsc(147, 62, 0.5, 'square', 0.12, 0.05);
      g.audio.playNoise(0.5, 260, 0.7, 0.16, 0);
    } catch (e) { /* */ }
    try { this.ctrl._playEnfado(); } catch (e) { /* */ }
    if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.5, 110);
  }

  /** POC6 · máquina de estados del duelo (llamada desde _playStep):
   *  1 furia · 2 velo/swap a amenaza · 3 vórtice activo · 4 resolución
   *  (explosión o robo) · 5 retorno a wizard_receta. */
  _duelStep(dt) {
    const g = this.game;
    this._duelT += dt;
    if (this._duel === 1) {
      // FURIA: la CALAVERA en el pergamino y wizard tiembla de rabia
      this.wizPlane.position.x = Math.sin(this._duelT * 42) * 0.028;
      if (this._duelT >= 0.9) {
        this.wizPlane.position.x = 0;
        this._duel = 2;
        this._duelT = 0;
        // VELO MÁGICO MORADO rápido sobre el mago
        for (let i = 0; i < 6; i++) {
          this._poof(this._tA.set((Math.random() - 0.5) * 1.2,
            this._wizY + (Math.random() - 0.5) * 1.4, -7.35),
            i % 2 ? 0x8b5cf6 : 0xc4b5fd, 0.5);
        }
        try { g.audio.playOsc(600, 1900, 0.5, 'sine', 0.12, 0); } catch (e) { /* */ }
      }
    } else if (this._duel === 2) {
      // su imagen SE DESVANECE con el velo y aparece AMENAZA (el swap se
      // garantiza aunque el frame venga con dt grande — sin saltarlo jamás)
      const t = this._duelT;
      const objetivo = POCIMA.tex.amenaza || POCIMA.tex.wizRec;
      if (t < 0.3) {
        this.wizMat.opacity = Math.max(0, 1 - t / 0.3);
      } else {
        if (objetivo && this.wizMat.map !== objetivo) this.wizMat.map = objetivo;
        this.wizMat.opacity = Math.min(1, (t - 0.3) / 0.4);
        if (t >= 0.85) {
          this._duel = 3;
          this._duelT = 0;
          this._duelHits = 0;
          this._orbStun = 0;
          this._vorticeOn();
        }
      }
    } else if (this._duel === 3) {
      this._vorticeStep(dt);
    } else if (this._duel === 4) {
      if (this._duelT >= 0.9) {
        this._duel = 5;
        this._duelT = 0;
        this._poof(this._tA.set(0, this._wizY, -7.35), 0xc4b5fd, 0.55);
      }
    } else if (this._duel === 5) {
      // velo de vuelta: AMENAZA → wizard_receta (swap garantizado) · el
      // pergamino vuelve a su ingrediente al final
      const t = this._duelT;
      if (t < 0.25) {
        this.wizMat.opacity = Math.max(0, 1 - t / 0.25);
      } else {
        if (POCIMA.tex.wizRec && this.wizMat.map !== POCIMA.tex.wizRec) {
          this.wizMat.map = POCIMA.tex.wizRec;
        }
        this.wizMat.opacity = Math.min(1, (t - 0.25) / 0.35);
        if (t >= 0.7) {
          this.wizMat.opacity = 1;
          this._anuncia();             // el pergamino vuelve a su ingrediente
          this._duel = 0;
          this._duelT = 0;
          if (!this._duelRobo) { this._msg = tx('wiz_cambio'); this._msgT = 1.4; }
        }
      }
    }
  }

  /** Lanza entre duelMinSpells (1) y duelMaxSpells (3) hechizos simultáneos
   *  desde distintas posiciones del escenario, avanzando ~3× más rápido. */
  _vorticeOn() {
    const g = this.game;
    const minS = Math.max(1, Math.min(3, this.L.duelMinSpells | 0 || 1));
    const maxS = Math.max(minS, Math.min(3, this.L.duelMaxSpells | 0 || 3));
    const count = minS + Math.floor(Math.random() * (maxS - minS + 1));
    const spawns = [
      [-2.55, 2.70, -6.80],
      [2.55, 2.70, -6.80],
      [0.32, this._wizY + 0.50, -7.35],
      [-2.90, 1.55, -6.20],
      [2.90, 1.55, -6.20],
      [0.0, 3.15, -7.00],
    ];
    for (let i = spawns.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = spawns[i]; spawns[i] = spawns[j]; spawns[j] = tmp;
    }
    const head = this._camPosRig(this._tC);
    for (let i = 0; i < this._orbs.length; i++) {
      const o = this._orbs[i];
      if (i < count) {
        const pt = spawns[i];
        o.active = true;
        o.delay = i * 0.28;
        o.reflected = false;
        o.vel.set(0, 0, 0);
        o.trailT = 0;
        o.pos.set(pt[0], pt[1], pt[2]);
        o.dist0 = Math.max(1.5, head.distanceTo(o.pos));
        o.sp.material.map = POCIMA.tex.energia || null;
        o.sp.material.color.setHex(0xffffff);
        o.sp.material.rotation = Math.random() * 6.28;
        o.sp.material.opacity = 1;
        o.sp.position.copy(o.pos);
        o.sp.scale.setScalar(0.34);
        o.glow.position.copy(o.pos);
        o.glow.scale.setScalar(0.7);
        o.glow.material.color.setHex(0xa855f7);
        o.glow.material.opacity = 0.55;
        const vis = o.delay === 0;
        o.sp.visible = vis;
        o.glow.visible = vis;
        if (vis) this._poof(o.pos, 0xa855f7, 0.35);
      } else {
        o.active = false;
        o.delay = 0;
        o.sp.visible = false;
        o.glow.visible = false;
      }
    }
    this._duelTotal = count;
    this._duelAlive = count;
    this._duelHits = 0;
    this._orbSndT = 0;
    this._msg = count === 1 ? tx('duel_vortice_1') : tx('duel_vortice', { n: count });
    this._msgT = 2.4;
    this._bannerDirty = true;
    this._mcFlash('panic', 2.4);
    try {
      g.audio.playOsc(110, 880, 0.75, 'sawtooth', 0.16, 0);
      g.audio.playOsc(220, 1760, 0.75, 'sine', 0.1, 0.05);
      g.audio.playNoise(0.55, 900, 0.7, 0.12, 0.08);
    } catch (e) { /* */ }
    if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.35, 90);
  }

  _vorticeStep(dt) {
    const g = this.game;
    const head = this._camPosRig(this._tC);
    const spd = this.L.duelSpeed || 2.55;
    const reach = this.L.duelReach || 0.62;
    const ps = g.controllerPaddles && g.controllerPaddles[g.paddleHand];
    const parryR = this.L.parryR || 0.42;
    const parryR2 = parryR * parryR;
    let anyActive = false;
    for (let i = 0; i < this._orbs.length; i++) {
      const o = this._orbs[i];
      if (!o.active) continue;
      anyActive = true;
      if (o.delay > 0) {
        o.delay -= dt;
        if (o.delay <= 0) {
          o.delay = 0;
          o.sp.visible = true;
          o.glow.visible = true;
          this._poof(o.pos, 0xa855f7, 0.38);
          try { g.audio.playOsc(180, 980, 0.25, 'sawtooth', 0.11, 0); } catch (e) { /* */ }
        }
        continue;
      }
      if (o.reflected) {
        // Hechizo devuelto con la pala (PARRY) volando dorado hacia Wizard
        o.pos.addScaledVector(o.vel, dt);
        o.sp.position.copy(o.pos);
        o.glow.position.copy(o.pos);
        o.sp.material.rotation += dt * 18.0;
        o.trailT += dt;
        if (o.trailT > 0.03) {
          o.trailT = 0;
          for (const tr of this._orbTrail) {
            if (tr.life > 0) continue;
            tr.life = tr.T;
            tr.sp.visible = true;
            tr.sp.position.copy(o.pos);
            tr.sp.material.color.setHex(0xffd700);
            tr.sp.scale.setScalar(0.22);
            tr.sp.material.opacity = 0.78;
            break;
          }
        }
        if (o.pos.z <= -7.15) {
          // ¡Impacto dorado en Wizard! Aturdido parryStunT s + 150 pts
          for (const cand of this._orbs) {
            cand.active = false; cand.delay = 0; cand.reflected = false;
            cand.sp.visible = false; cand.sp.material.color.setHex(0xffffff);
            cand.glow.visible = false; cand.glow.material.color.setHex(0xa855f7);
          }
          for (const tr of this._orbTrail) { tr.life = 0; tr.sp.visible = false; tr.sp.material.color.setHex(0xa855f7); }
          const P = this._tA.set(0, this._wizY, -7.35);
          this._duelRing.life = 0.45;
          this._duelRing.sp.visible = true;
          this._duelRing.sp.position.copy(P);
          this._duelRing.sp.material.opacity = 0.95;
          this._duelRing.sp.scale.setScalar(0.28);
          for (const s of this._duelFrag) {
            s.life = 0.7 + Math.random() * 0.3;
            s.sp.visible = true;
            s.sp.position.copy(P);
            const ang = Math.random() * 6.28, up = 0.5 + Math.random() * 2.2;
            s.vel.set(Math.cos(ang) * (0.9 + Math.random() * 2.2), up, Math.sin(ang) * 1.4);
            s.spin = (Math.random() - 0.5) * 16;
            s.sp.material.opacity = 1;
            s.sp.scale.setScalar(0.08);
          }
          this._poof(P, 0xffd700, 0.72);
          this._poof(P, 0xffffff, 0.5);
          try {
            g.audio.playOsc(523, 1568, 0.28, 'triangle', 0.2, 0);
            g.audio.playOsc(1046, 2093, 0.32, 'sine', 0.16, 0.06);
            g.audio.playNoise(0.3, 1800, 1.0, 0.18, 0);
          } catch (e) { /* */ }
          if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.85, 160);
          this.score += 150;
          this._wizStunT = this.L.parryStunT || 3.0;
          if (POCIMA.tex.wizHit) this.wizMat.map = POCIMA.tex.wizHit;
          this._duel = 4;
          this._duelT = 0;
          this._msg = tx('duel_parry_hit');
          this._msgT = 2.4;
          this._bannerDirty = true;
          this._mcFlash('surprised', 2.6);
          return;
        }
        continue;
      }
      o.sp.material.rotation += dt * 11.0;        // giro rápido, misma cara
      const dist = o.pos.distanceTo(head);
      const prog = 1 - Math.min(1, dist / Math.max(0.6, o.dist0));
      const sc = 0.34 + prog * 0.54;              // crece al acercarse
      const dir = this._tD.subVectors(head, o.pos).normalize();
      o.pos.addScaledVector(dir, spd * dt);
      o.sp.position.copy(o.pos);
      o.trailT += dt;
      if (o.trailT > 0.045) {
        o.trailT = 0;
        for (const tr of this._orbTrail) {
          if (tr.life > 0) continue;
          tr.life = tr.T;
          tr.sp.visible = true;
          tr.sp.position.copy(o.pos);
          tr.sp.material.color.setHex(0xa855f7);
          tr.sp.scale.setScalar(sc * 0.32);
          tr.sp.material.opacity = 0.55;
          break;
        }
      }
      o.sp.scale.setScalar(sc);
      o.glow.position.copy(o.pos);
      o.glow.scale.setScalar(sc * 1.85);
      o.glow.material.opacity = 0.48 + Math.sin(this._haloT * 11 + i * 2.1) * 0.2;
      // PARRY MÁGICO con la pala: devolver el hechizo directo a Wizard
      if (ps && ps.active && o.pos.distanceToSquared(ps.pos) < parryR2 && (ps.vel.lengthSq() > 0.25 || o.pos.z > -1.3)) {
        o.reflected = true;
        o.sp.material.color.setHex(0xffe066);
        o.glow.material.color.setHex(0xffd700);
        o.glow.material.opacity = 0.85;
        o.vel.set(-o.pos.x, this._wizY - o.pos.y, -7.40 - o.pos.z).normalize().multiplyScalar(14.0);
        this._poof(o.pos, 0xffd700, 0.55);
        try {
          g.audio.playOsc(700, 1800, 0.16, 'triangle', 0.2, 0);
          g.audio.playOsc(1400, 2600, 0.14, 'sine', 0.14, 0.03);
        } catch (e) { /* */ }
        if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.72, 110);
        this._msg = tx('duel_parry');
        this._msgT = 1.6;
        this._bannerDirty = true;
        continue;
      }
      if (dist < reach) { this._duelLlega(); return; }
    }
    if (!anyActive) return;
    this._orbSndT += dt;
    if (this._orbSndT > 0.38) {
      this._orbSndT = 0;
      try { g.audio.playOsc(82, 58, 0.22, 'sawtooth', 0.09, 0); } catch (e) { /* */ }
    }
  }

  /** IMPACTO de barita: destruye el hechizo en 1 disparo preciso. */
  _vorticeImpacto(o) {
    const g = this.game;
    const target = o || this._orbs[0];
    if (!target || !target.active) return;
    target.active = false;
    target.sp.visible = false;
    target.glow.visible = false;
    this._duelHits++;
    this._duelAlive = Math.max(0, this._duelAlive - 1);
    try {
      g.audio.playOsc(2400, 300, 0.14, 'square', 0.19, 0);
      g.audio.playNoise(0.16, 2200, 1.0, 0.18, 0);
      g.audio.playOsc(1800, 3600, 0.22, 'sine', 0.11, 0.03);
    } catch (e) { /* */ }
    if (g.renderer.xr.isPresenting) g.haptic(1 - g.paddleHand, 0.48, 85);
    if (this._duelAlive <= 0) {
      this._duelExplosion(target.pos);
    } else {
      // ráfaga morada intermedia en la posición del hechizo destruido
      let n = 0;
      for (const s of this._duelFrag) {
        if (s.life > 0) continue;
        s.life = 0.52 + Math.random() * 0.22;
        s.sp.visible = true;
        s.sp.position.copy(target.pos);
        const ang = Math.random() * 6.28, up = 0.5 + Math.random() * 1.8;
        s.vel.set(Math.cos(ang) * (0.8 + Math.random() * 2.0), up,
          Math.sin(ang) * (0.8 + Math.random() * 2.0) * 0.7);
        s.spin = (Math.random() - 0.5) * 16;
        s.sp.material.opacity = 1;
        s.sp.scale.setScalar(0.06 + Math.random() * 0.08);
        s.sp.material.rotation = Math.random() * 6.28;
        if (++n >= 4) break;
      }
      this._duelRing.life = 0.34;
      this._duelRing.sp.visible = true;
      this._duelRing.sp.position.copy(target.pos);
      this._duelRing.sp.material.opacity = 0.9;
      this._duelRing.sp.scale.setScalar(0.18);
      this._poof(target.pos, 0xa855f7, 0.45);
      this._poof(target.pos, 0xffffff, 0.32);
      this._msg = tx('duel_golpe', { n: this._duelHits, m: this._duelTotal });
      this._msgT = 1.2;
      this._bannerDirty = true;
    }
  }

  /** Todos los hechizos destruidos: EXPLOSIÓN MORADA con trozos. */
  _duelExplosion(pos) {
    const g = this.game;
    const P = pos || this._orbPos;
    this._duel = 4;
    this._duelT = 0;
    for (const o of this._orbs) { o.active = false; o.delay = 0; o.sp.visible = false; o.glow.visible = false; }
    for (const tr of this._orbTrail) { tr.life = 0; tr.sp.visible = false; }
    for (const s of this._duelFrag) {
      s.life = 0.7 + Math.random() * 0.35;
      s.sp.visible = true;
      s.sp.position.copy(P);
      const ang = Math.random() * 6.28, up = 0.5 + Math.random() * 2.2;
      s.vel.set(Math.cos(ang) * (0.8 + Math.random() * 2.4), up,
        Math.sin(ang) * (0.8 + Math.random() * 2.4) * 0.7);
      s.spin = (Math.random() - 0.5) * 16;
      s.sp.material.opacity = 1;
      s.sp.scale.setScalar(0.06 + Math.random() * 0.09);
      s.sp.material.rotation = Math.random() * 6.28;
    }
    this._duelRing.life = 0.45;
    this._duelRing.sp.visible = true;
    this._duelRing.sp.position.copy(P);
    this._duelRing.sp.material.opacity = 0.95;
    this._duelRing.sp.scale.setScalar(0.2);
    this._poof(P, 0xa855f7, 0.6);
    this._poof(P, 0x7c3aed, 0.75);
    this._poof(P, 0xffffff, 0.45);
    try {
      g.audio.playOsc(300, 40, 0.7, 'sawtooth', 0.28, 0);
      g.audio.playOsc(1000, 120, 0.4, 'square', 0.2, 0.02);
      g.audio.playNoise(0.8, 400, 0.7, 0.3, 0);
      g.audio.playNoise(0.5, 2400, 1.0, 0.2, 0.05);
    } catch (e) { /* */ }
    if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.8, 160);
    this._msg = tx('duel_roto');
    this._msgT = 2.0;
    this._mcFlash('crazy', 2.2);
    this._bannerDirty = true;
  }

  /** Cualquier hechizo ALCANZA la cara: PANTALLA VIOLETA + ROBO. */
  _duelLlega() {
    const g = this.game;
    this._duel = 4;
    this._duelT = 0;
    for (const o of this._orbs) { o.active = false; o.delay = 0; o.sp.visible = false; o.glow.visible = false; }
    for (const tr of this._orbTrail) { tr.life = 0; tr.sp.visible = false; }
    this._violetaT = 0.55;
    this._violetaT0 = 0.55;
    try {
      g.audio.playOsc(220, 110, 0.7, 'sawtooth', 0.2, 0);
      g.audio.playOsc(233, 116, 0.7, 'sawtooth', 0.16, 0.02);
      g.audio.playNoise(0.6, 500, 0.7, 0.2, 0);
      g.audio.playOsc(98, 49, 0.9, 'triangle', 0.16, 0.05);
    } catch (e) { /* */ }
    if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.7, 140);
    this._mcFlash('laughing', 2.2);
    this._duelRobo = true;
    this._robaIngrediente();
  }

  /** ROBO: un ingrediente CONSEGUIDO vuelve al frasco — sale de la cacerola
   *  mágica, LEVITA grande 2 s y vuela a su hueco del recetario (contador a
   *  0). Vuelve a aparecer en frascos y pergamino (_spawnJar/_anuncia). */
  _robaIngrediente() {
    const g = this.game;
    const n = this.L.nIng | 0;
    const robbables = [];
    for (let i = 0; i < n; i++) {
      if (this.cnt[i] > 0 && this.done[i] > 0) robbables.push(i);
    }
    if (!robbables.length) return;      // nada conseguido aún: sólo el destello
    const k = robbables[(Math.random() * robbables.length) | 0];
    const t = POCIMA.ingTex[k] || this._fallbackIngTex(k);
    const r = this._resetArc;
    r.sp.material.map = t;
    r.sp.material.color.setHex(0xffd2d2);
    r.sp.visible = true;
    r.sp.position.copy(this._calderaMouth);
    r.phase = 'levita';
    r.t = 0;
    r.ing = k;
    this._msg = tx('duel_robo', { s: (TL === 'en' ? RECETA_ING[k].nombreEn : RECETA_ING[k].nombre) });
    this._msgT = 2.4;
    this._bannerDirty = true;
    this._hudDirty = true;
    try {
      g.audio.playOsc(392, 196, 0.5, 'sawtooth', 0.14, 0);
      g.audio.playNoise(0.8, 300, 0.8, 0.14, 0.1);
    } catch (e) { /* */ }
  }

  /** POC6 · velo violeta de PANTALLA COMPLETA (un instante, pegado a la
   *  cámara como la niebla del fallo). */
  _violetaStep(dt) {
    if (!this._violetaGrp) return;
    if (this._violetaT > 0) {
      this._violetaT -= dt;
      const g = this.game;
      try {
        g.camera.getWorldPosition(this._violetaGrp.position);
        g.camera.getWorldQuaternion(this._violetaGrp.quaternion);
      } catch (e) { /* */ }
      const k = 1 - Math.max(0, this._violetaT) / this._violetaT0;
      const env = Math.sin(Math.min(1, k) * Math.PI);
      this._violetaA.material.opacity = 0.95 * env;
      this._violetaB.material.opacity = 0.9 * env;
      this._violetaGrp.visible = this._violetaT > 0;
    } else if (this._violetaGrp.visible) {
      this._violetaGrp.visible = false;
      this._violetaA.material.opacity = 0;
      this._violetaB.material.opacity = 0;
    }
  }

  /** POC6 · SACUDIDA del caldero por frame (decae en 0.6 s). */
  _shakeStep(dt) {
    if (this._shakeT <= 0 || !this.caldero) return;
    this._shakeT -= dt;
    if (this._shakeT <= 0) {
      this.caldero.position.set(0, 0.004, this.L.calderoZ || -1.45);
      return;
    }
    const k = this._shakeT / 0.6;
    const f = this._shakeF || 1;
    this.caldero.position.set(
      Math.sin(this._shakeT * 55) * 0.045 * k * f,
      0.004,
      (this.L.calderoZ || -1.45) + Math.cos(this._shakeT * 47) * 0.03 * k * f);
  }

  /* ------------------------------- reloj ----------------------------------- */
  _clockStep(dt) {
    const g = this.game;
    this.time -= dt;
    if (this.time <= 0) {
      this.time = 0;
      this._hudDirty = true;
      this._bannerDirty = true;
      this._finish(false);
      return true;
    }
    const sec = Math.ceil(this.time);
    if (sec !== this._lastSec) {
      const prevSec = this._lastSec;
      this._lastSec = sec;
      this._hudDirty = true;
      this._bannerDirty = true;
      const A = this.L.alertAt || 20;
      if (sec <= A && sec >= 1) {
        // ALERTA SONORA en los 20 s finales (encargo del dueño)
        g.audio.playOsc(980, 620, 0.14, 'sawtooth', 0.16, 0);
        if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.22, 55);
        if (sec === A) { this._msg = tx('alert20'); this._msgT = 2.4; }
      } else if (prevSec !== null && prevSec !== undefined &&
                 prevSec > 30 && sec <= 30) {
        this._msg = tx('time_warn', { n: 30 });
        this._msgT = 2.6;
        this._hudDirty = true;
      }
    }
    return false;
  }

  /* ------------------------------- step ------------------------------------ */
  _playStep(dt) {
    const g = this.game;
    if (this._clockStep(dt)) return;
    this._haloT += dt;
    this._wandSync();        // POC4: barita siempre en la mano libre (cambio de pala)
    if (this._msgT > 0) { this._msgT -= dt; this._bannerDirty = true; }
    if (this._duel) this._duelStep(dt);
    this._violetaStep(dt);
    this._shakeStep(dt);
    // POC6 · durante el DUELO la recolección queda EN PAUSA (el momento
    // sumun de la etapa): no nacen frascos nuevos ni romper botes puntúa
    if (!this._duel) this._spawnStep(dt);
    this._wizStep(dt);
    this._nieblaStep(dt);
    this._boltStep(dt);
    this._envStep(dt);
    if (this._bannerDirty) this._paintBanner();
    // POC3: en los 20 s finales el crono palpita → repinta CADA frame
    else if (this.time > 0 && this.time <= (this.L.alertAt || 20)) this._paintBanner();
    // POC6 · RITMO: la SIGUIENTE burbuja ya sube mientras la bola volada viaja
    if (this._preBub && !this._bubbling) {
      this._preBubT += dt;
      const u = Math.min(1, this._preBubT / (this.L.bubbleT || 0.3));
      if (this._bubble) {
        this._bubble.visible = true;
        this._bubble.position.copy(this._calderaMouth);
        this._bubble.scale.setScalar(0.04 + 0.16 * Math.sin(u * Math.PI));
        this._bubble.material.opacity = Math.sin(u * Math.PI) * 0.85;
      }
      if (u >= 1) {
        this._preBub = false;
        this._preBubDone = true;
        if (this._bubble) this._bubble.visible = false;
      }
    }
    // bola: espera → burbuja → vuelo → bote → libre
    if (this._waiting) {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0 && !this._duel) this._spawnBall();
    } else if (this._bubbling) {
      this._bubT += dt;
      const u = Math.min(1, this._bubT / (this.L.bubbleT || 0.5));
      if (this._bubble) {
        this._bubble.position.copy(this._calderaMouth);
        this._bubble.scale.setScalar(0.04 + 0.16 * Math.sin(u * Math.PI));
        this._bubble.material.opacity = Math.sin(u * Math.PI) * 0.85;
      }
      if (u >= 1) {
        this._bubbling = false;
        this._flying = true;
        this._flyT = 0;
        this._flyP0.copy(this._calderaMouth);
        this._flyP2.set(0, this.L.benchTopY + DIMS.ballRadius + 0.02, this.L.benchZ);
        // POC3 · PARÁBOLA GRANDE (encargo del dueño): el control sube +1,35 m
        // sobre el punto más alto de los extremos → pico real ~1,5 m sobre la
        // mesa. Antes +0,42: la burbuja casi pasaba en línea recta.
        this._flyP1.set(
          (this._flyP0.x + this._flyP2.x) / 2,
          Math.max(this._flyP0.y, this._flyP2.y) + (this.L.flightArc || 1.35),
          (this._flyP0.z + this._flyP2.z) / 2,
        );
        g.ball.pos.copy(this._flyP0);
        if (g.ball.__exPrev) g.ball.__exPrev.copy(g.ball.pos);
        g.ballMesh.visible = true;
        if (g.ballMesh) g.ballMesh.position.copy(g.ball.pos);
        this._applyStateSkin();
        g.audio.playOsc(520, 940, 0.1, 'sine', 0.1, 0);
      }
    } else if (this._flying) {
      this._flyStep(dt);
    } else {
      const ps = g.controllerPaddles && g.controllerPaddles[g.paddleHand];
      const pads = (g.renderer.xr.isPresenting && ps && ps.active) ? [ps] : [];
      const evs = g.events;
      evs.length = 0;
      if (!this._hold) {
        this._prevBallPos.copy(g.ball.pos);
        this._hasPrevBall = true;
      }
      stepPhysics(dt, g.ball, pads, evs, this._extra);
      if (this._hold) {
        this._holdStep(dt, pads, evs);
      } else {
        for (const e of evs) {
          if (e.type === 'paddle') {
            g.audio.paddle(0, e.speed || 1);
            if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.4, 70);
          } else if (e.type === 'table') {
            g.audio.tableBounce(0, Math.min(1, (e.speed || 1) / 5));
          }
        }
        if (!this._duel) this._jarChecks();
        if (!this._waiting) this._checkLost(dt);
      }
      this._trailStep(dt);
    }
  }

  /** Atracción: hacia el frasco del ingrediente ANUNCIADO si está visible. */
  _targetPos() {
    for (const j of this.jars) {
      if ((j.state === 'live' || j.state === 'in') && j.ing === this._announce) {
        return j.pos;
      }
    }
    return null;
  }

  _attractTo(target, dt) {
    if (!target) return;
    const g = this.game;
    const L = this.L;
    if (!L.attractStrength || this._hold || this._waiting) return;
    const b = g.ball;
    const toC = this._tA.subVectors(target, b.pos);
    const dist = toC.length();
    if (dist > (L.attractRange || 8) || dist < 1e-4) return;
    if (b.vel.dot(toC) <= 0) return;
    const speed = b.vel.length();
    if (speed < 0.2) return;
    const vhat = this._tB.copy(b.vel).divideScalar(speed);
    const ang = vhat.angleTo(toC);
    if (ang < 1e-4) return;
    const maxAng = ((L.attractMaxAngle || 20) * Math.PI) / 180;
    const turn = Math.min(ang, maxAng) * L.attractStrength * dt;
    const axis = this._tC.crossVectors(vhat, toC);
    if (axis.lengthSq() < 1e-8) return;
    axis.normalize();
    vhat.applyAxisAngle(axis, turn).normalize();
    b.vel.copy(vhat).multiplyScalar(speed);
  }

  /* ------------------------- ambiente vivo (polvo) ------------------------- */
  _envStep(dt) {
    // AAA-7F: la autocuración del núcleo re-muestra roomGroup (y champRoom
    // re-activa hijos tarde) → ocultación CONTINUA del laboratorio por frame
    const gR = this.game.roomGroup;
    if (gR) {
      gR.visible = false;
      for (const k of gR.children) if (k.visible) k.visible = false;
    }
    if (!this.motes || !this.envGroup.visible) return;
    const arr = this.motes.geometry.attributes.position.array;
    const n = this._motePh.length;
    const climax = this._isClimax();
    const rate = (this._streak >= 3 ? 1.6 : 1.0) * (climax ? 1.4 : 1.0);
    for (let i = 0; i < n; i++) {
      const j = i * 3;
      arr[j] += Math.sin(this._haloT * 0.5 + this._motePh[i]) * dt * 0.045 * rate;
      arr[j + 1] += Math.cos(this._haloT * 0.38 + this._motePh[i] * 1.7) * dt * 0.032 * rate;
      if (arr[j + 1] > 2.6) arr[j + 1] = 0.25;
      if (arr[j + 1] < 0.2) arr[j + 1] = 2.55;
      if (arr[j] > 8) arr[j] = -8;
      if (arr[j] < -8) arr[j] = 8;
    }
    this.motes.geometry.attributes.position.needsUpdate = true;
    // Color reactivo del caldero: ingrediente reciente > racha (verde/cian/dorado) > clímax
    let col = 0x7ee08a;
    if (this._calderoColT > 0) {
      this._calderoColT -= dt;
      col = this._calderoCol;
    } else if (this._streak >= 3) col = 0xfacc15;
    else if (this._streak === 2) col = 0x38bdf8;
    else if (climax) col = 0xc084fc;
    const mY = this._calderaMouth ? this._calderaMouth.y : 0.8;
    const mZ = this.L.calderoZ || -2.15;
    for (const b of this._bubDeco) {
      b.ph += dt * 0.7 * rate;
      const u = b.ph % 1;
      b.sp.visible = true;
      b.sp.material.color.setHex(col);
      b.sp.position.set(((b.ph * 7) % 1 - 0.5) * 0.24, mY - 0.05 + u * 0.5, mZ + Math.sin(b.ph * 9) * 0.1);
      b.sp.scale.setScalar(0.035 + Math.sin(u * Math.PI) * 0.05);
      b.sp.material.opacity = Math.sin(u * Math.PI) * 0.7;
    }
    if (this._calderoGlow) {
      this._calderoGlow.material.color.setHex(col);
      this._calderoGlow.material.opacity = (climax ? 0.34 : 0.22) + Math.sin(this._haloT * (climax ? 6.0 : 3.4)) * 0.1;
    }
  }

  /* ------------------------------- cierre ---------------------------------- */
  /** POC6 · la pócima se completa cuando la ÚLTIMA unidad llega — ahora al
   *  RECETARIO (antes la última volaba al caldero): erupción + cierre. */
  _cierraPocima() {
    if (this.entregados < (this.L.totalIng | 0)) return;
    if (this.phase !== 'play') return;
    this.phase = 'cierre';
    this._eruptT = 0;
    const g = this.game;
    g.confettiBurst = Math.max(g.confettiBurst || 0, 4);
    g.audio.playOsc(320, 1080, 0.55, 'sine', 0.2, 0);
    g.audio.playOsc(160, 60, 0.6, 'triangle', 0.14, 0.05);
    this._poof(this._calderaMouth, 0xfacc15, 0.85);
    this._poof(this._calderaMouth, 0x38bdf8, 0.72);
    this._poof(this._calderaMouth, 0xc084fc, 0.9);
    this._mcFlash('crazy', 2.6);
    this._msg = tx('receta_done');
    this._msgT = 2.6;
    this._hudDirty = true;
    this._bannerDirty = true;
  }

  _onArcArrive() {
    // llega un ingrediente (o copia) al caldero — POC5: «el ingrediente se
    // mete en el caldero con un pequeño humillo blanco» → humillo REALISTA
    this._humoClaro(this._calderaMouth, 0.7);
    if (this._calderoGlow) this._calderoGlow.material.opacity = 0.55;
    this._cierraPocima();
  }

  /** Llega un arco de ingrediente → _onArcArrive (pool propio con SU arte). */
  _fxStepExtra(dt) {
    const g = this.game;
    // MAGIA3b · cristales del frasco roto (gravedad + giro + desvanecido)
    for (const s of this._shards) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vel.y -= 5.5 * dt;
      s.sp.position.addScaledVector(s.vel, dt);
      s.sp.material.rotation += s.spin * dt;
      s.sp.material.opacity = Math.min(0.95, s.life * 2.4);
      if (s.life <= 0) s.sp.visible = false;
    }
    // MAGIA3b · humo claro de acierto — POC5 REALISTA (turbulencia + giro +
    // campana de opacidad con la textura de nubes)
    for (const h of this._humoOk) {
      if (h.life <= 0) continue;
      h.life -= dt;
      h.ph += dt * (1.3 + Math.abs(h.w));
      h.sp.position.addScaledVector(h.vel, dt);
      h.vel.x += Math.sin(h.ph) * dt * 0.22;       // turbulencia lateral
      h.vel.z += Math.cos(h.ph * 0.8) * dt * 0.14;
      h.vel.y += dt * 0.1;                          // el humo acelera al subir
      h.vel.multiplyScalar(1 - dt * 0.35);          // rozamiento del aire
      h.sp.material.rotation += h.w * dt;
      const k = 1 - Math.max(0, h.life) / h.T;
      h.sp.scale.setScalar(h.s0 * (1 + k * h.gr));
      h.sp.material.opacity = 0.72 * Math.sin(Math.min(1, k) * Math.PI);
      if (h.life <= 0) { h.sp.visible = false; h.sp.material.opacity = 0; }
    }
    for (const a of this._ingArcs) {
      if (a.life <= 0) continue;
      a.life -= dt;
      const k = 1 - Math.max(0, a.life) / 0.75;
      const x = a.from.x + (a.to.x - a.from.x) * k;
      const y = a.from.y + (a.to.y - a.from.y) * k + Math.sin(k * Math.PI) * 0.55;
      const z = a.from.z + (a.to.z - a.from.z) * k;
      a.sp.position.set(x, y, z);
      a.sp.material.opacity = 0.95;
      a.sp.scale.setScalar(0.15);
      if (a.life <= 0) {
        a.sp.visible = false;
        if (a.recetario) {
          // POC6 · llega a SU HUECO del recetario: DESAPARECE con destello y
          // campanilla (el dueño: «cuando llegan al mismo desaparecen con un
          // efecto sonoro y un destello»)
          this._destello(a.to);
          try {
            g.audio.playOsc(880, 1760, 0.14, 'sine', 0.12, 0);
            g.audio.playOsc(1320, 2640, 0.10, 'triangle', 0.08, 0.05);
          } catch (e) { /* */ }
          this._cierraPocima();
        } else {
          this._onArcArrive();
        }
      }
    }
    // POC6 · destellos de llegada (expansión rápida + desvanecido)
    for (const f of this._flashes) {
      if (f.life <= 0) continue;
      f.life -= dt;
      f.sp.scale.multiplyScalar(1 + dt * 6.5);
      f.sp.material.opacity = Math.max(0, f.life / 0.24) * 0.95;
      if (f.life <= 0) f.sp.visible = false;
    }
    // POC6 · CELEBRACIÓN de ingrediente completado: copias del hueco al
    // caldero en PARÁBOLA con ESTELA del color del ingrediente + SACUDIDA
    for (const a of this._celebra) {
      if (a.delay > 0) {
        a.delay -= dt;
        if (a.delay > 0) continue;
        a.sp.visible = true;
      }
      if (a.life <= 0) continue;
      a.life -= dt;
      const k = 1 - Math.max(0, a.life) / a.T;
      const x = a.from.x + (a.to.x - a.from.x) * k;
      const y = a.from.y + (a.to.y - a.from.y) * k + Math.sin(k * Math.PI) * 0.85;
      const z = a.from.z + (a.to.z - a.from.z) * k;
      a.sp.position.set(x, y, z);
      a.sp.material.opacity = 0.95;
      a.trT += dt;
      if (a.trT > 0.05) {
        a.trT = 0;
        for (const tr of this._celebraTrail) {
          if (tr.life > 0) continue;
          tr.life = tr.T;
          tr.sp.visible = true;
          tr.sp.position.set(x, y, z);
          tr.sp.material.color.setHex(a.col);
          tr.sp.material.opacity = 0.8;
          tr.sp.scale.setScalar(0.075 + Math.random() * 0.04);
          tr.sp.material.rotation = Math.random() * 6.28;
          break;
        }
      }
      if (a.life <= 0) {
        a.sp.visible = false;
        // AL LLEGAR A LA CAZUELA: sacudida BIEN VISIBLE + humillo + brillo
        this._sacudida(0.55 + Math.random() * 0.2);
        this._humoClaro(this._calderaMouth, 0.7);
        if (this._calderoGlow) this._calderoGlow.material.opacity = 0.55;
        try { g.audio.playOsc(220, 90, 0.22, 'triangle', 0.16, 0); } catch (e) { /* */ }
      }
    }
    for (const tr of this._celebraTrail) {
      if (tr.life <= 0) continue;
      tr.life -= dt;
      tr.sp.material.opacity = Math.max(0, tr.life / tr.T) * 0.8;
      tr.sp.scale.multiplyScalar(1 - dt * 0.9);
      if (tr.life <= 0) tr.sp.visible = false;
    }
    // POC6 · ARCO del ROBO: levita grande 2 s en la boca del caldero y vuela
    // a su hueco del recetario (contador A CERO al llegar)
    const r = this._resetArc;
    if (r && r.phase === 'levita') {
      r.t += dt;
      r.sp.position.set(this._calderaMouth.x + Math.sin(r.t * 3.1) * 0.05,
        this._calderaMouth.y + 0.42 + Math.sin(r.t * 2.3) * 0.06,
        this._calderaMouth.z);
      r.sp.scale.setScalar(0.5);
      r.sp.material.rotation += dt * 1.2;
      if (r.t >= 2) {
        r.phase = 'vuela';
        r.t = 0;
        r.from.copy(r.sp.position);
        r.to.copy(this._slotPos(r.ing));
      }
    } else if (r && r.phase === 'vuela') {
      r.t += dt;
      const u = Math.min(1, r.t / 1.1);
      const iu = 1 - u;
      r.sp.position.set(
        iu * iu * r.from.x + 2 * iu * u * ((r.from.x + r.to.x) / 2) + u * u * r.to.x,
        iu * iu * r.from.y + 2 * iu * u * (Math.max(r.from.y, r.to.y) + 0.6) + u * u * r.to.y,
        iu * iu * r.from.z + 2 * iu * u * ((r.from.z + r.to.z) / 2) + u * u * r.to.z);
      if (u >= 1) {
        r.phase = '';
        r.sp.visible = false;
        this.done[r.ing] = 0;              // contador A CERO (encargo del dueño)
        this._bannerDirty = true;
        this._hudDirty = true;
        this._destello(r.to);
        try { g.audio.playOsc(660, 220, 0.3, 'sawtooth', 0.13, 0); } catch (e) { /* */ }
        this._anuncia();                   // vuelve a frascos y pergamino
      }
    }
    // POC6 · FX del DUELO: estela del vórtice, fragmentos de la explosión y
    // anillo morado
    for (const tr of this._orbTrail) {
      if (tr.life <= 0) continue;
      tr.life -= dt;
      tr.sp.material.opacity = Math.max(0, tr.life / tr.T) * 0.5;
      tr.sp.scale.multiplyScalar(1 - dt * 1.1);
      if (tr.life <= 0) tr.sp.visible = false;
    }
    for (const s of this._duelFrag) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vel.y -= 4.5 * dt;
      s.sp.position.addScaledVector(s.vel, dt);
      s.sp.material.rotation += s.spin * dt;
      s.sp.material.opacity = Math.min(1, s.life * 1.8);
      if (s.life <= 0) s.sp.visible = false;
    }
    if (this._duelRing.life > 0) {
      const R = this._duelRing;
      R.life -= dt;
      R.sp.scale.multiplyScalar(1 + dt * 8.5);
      R.sp.material.opacity = Math.max(0, R.life / 0.45) * 0.95;
      if (R.life <= 0) R.sp.visible = false;
    }
  }

  _cierreStep(dt) {
    this._eruptT += dt;
    this._envStep(dt);
    const pulse = 0.65 + Math.sin(this._eruptT * 10) * 0.3;
    if (this._calderoGlow) {
      this._calderoGlow.material.opacity = Math.min(1, pulse + 0.3);
      this._calderoGlow.scale.setScalar(0.9 + this._eruptT * 0.55);
    }
    if (Math.random() < dt * 16) {
      this._poof(this._tA.set((Math.random() - 0.5) * 0.5, 1.0 + Math.random() * 0.85,
        this.L.calderoZ + (Math.random() - 0.5) * 0.3),
        Math.random() < 0.5 ? 0x7ee08a : 0xf6d34c, 0.26);
    }
    if (this._eruptT >= 2.2) this._finish(true);
  }

  /* --------------------------- HUD y banner -------------------------------- */
  _paintHud() {
    const c = this.hudCv.getContext('2d');
    c.clearRect(0, 0, 1024, 150);
    c.fillStyle = 'rgba(18,12,38,0.88)';
    this._roundRect(c, 8, 8, 1008, 134, 26); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#c9a6ff';
    c.font = '800 42px system-ui, sans-serif';
    c.fillText(tx('receta_hud', { n: this.entregados, f: this.fallos }), 512, 52);
    if (this._msg) {
      c.fillStyle = '#ffe9a8';
      c.font = '700 34px system-ui, sans-serif';
      c.fillText(this._msg.length > 42 ? this._msg.slice(0, 41) + '…' : this._msg, 512, 104);
    }
    this.hudTex.needsUpdate = true;
    this._hudDirty = false;
  }

  /** Banner = RECETARIO del mockup: reloj GRANDE en píldora + receta.png con
   *  los contadores x/N en su banda superior. POC4 · es el ÚNICO reloj (el
   *  dueño: «no dupliques el contador de tiempo, ya tenemos uno sobre la
   *  receta») → píldora 320 px/dígitos 54 px con pulso rojo en los 20 s.
   *  Contadores BAJADOS al banda limpia del pergamino (PIL: y 147..176 del
   *  canvas, centros de marco 137+105k — antes quedaban sobre el borde
   *  rasgado, «cortados por la propia receta»). */
  _paintBanner() {
    const c = this.bannerCv.getContext('2d');
    c.clearRect(0, 0, 1024, 336);
    // TEMPORIZADOR ÚNICO (encargo del dueño ronda 4)
    const t = Math.max(0, this.time);
    const mm = (t / 60) | 0;
    const ss = Math.floor(t % 60);
    const alerta = t <= (this.L.alertAt || 20);
    const pulso = alerta ? 0.72 + Math.sin(performance.now() * 0.012) * 0.28 : 1;
    c.fillStyle = alerta ? 'rgba(64,10,8,0.82)' : 'rgba(14,10,26,0.78)';
    this._roundRect(c, 352, 4, 320, 74, 20); c.fill();
    c.strokeStyle = alerta
      ? 'rgba(255,90,77,' + (0.85 * pulso).toFixed(3) + ')'
      : 'rgba(201,166,255,0.5)';
    c.lineWidth = 4;
    this._roundRect(c, 352, 4, 320, 74, 20); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = alerta ? '#ff5a4d' : '#f3ead2';
    c.font = '800 54px system-ui, sans-serif';
    c.fillText(mm + ':' + String(ss).padStart(2, '0'), 512, 42);
    // arte de la receta del dueño (9 marcos con los ingredientes)
    if (this._recetaArt) c.drawImage(this._recetaArt, 0, 84, 1024, 252);
    // contadores x/N — POC6 · ENCIMA de cada cuadrado (fuera del marco, en
    // su propia plaquita): «los números mejor tal como están ahora pero
    // colocados encima de cada cuadrado con su ingrediente para que los
    // ingredientes no se oculten». Los cuadrados viven en canvas y 176..270
    // (arte y 92..186) → la plaquita se pinta en y 136..172 (centro 154),
    // 4 px por encima del borde superior de cada cuadrado, con los mismos
    // centros PIL 94+104.44k de POC5.
    c.font = '800 26px system-ui, sans-serif';
    const CX9 = [94, 197.5, 301.5, 410, 514, 618, 721, 825, 929.5];
    for (let k = 0; k < (this.L.nIng | 0); k++) {
      const cx = CX9[k] !== undefined ? CX9[k] : 94 + 104.44 * k;
      const need = this.cnt[k] | 0;
      const done = this.done[k] | 0;
      c.fillStyle = 'rgba(16,10,22,0.72)';
      this._roundRect(c, cx - 31, 136, 62, 34, 10); c.fill();
      c.strokeStyle = 'rgba(243,234,210,0.6)'; c.lineWidth = 2;
      this._roundRect(c, cx - 31, 136, 62, 34, 10); c.stroke();
      c.fillStyle = need === 0 ? 'rgba(233,226,206,0.5)'
        : (done >= need ? '#7ee08a' : '#f3ead2');
      c.fillText(need === 0 ? '0' : (done + '/' + need), cx, 154);
      // POC6 · COMPLETADO = TAPADO: tapa de madera con sello verde sobre el
      // cuadrado — «queda tapado indicando que ya está conseguido
      // completamente»
      if (need > 0 && done >= need) {
        const sy = 223;
        c.save();
        c.beginPath(); c.arc(cx, sy, 40, 0, 7);
        const lg = c.createRadialGradient(cx - 10, sy - 12, 6, cx, sy, 42);
        lg.addColorStop(0, '#caa26b');
        lg.addColorStop(1, '#8a5f33');
        c.fillStyle = lg; c.fill();
        c.lineWidth = 5; c.strokeStyle = 'rgba(63,43,22,0.9)'; c.stroke();
        c.lineWidth = 3; c.strokeStyle = 'rgba(243,234,210,0.5)';
        c.beginPath(); c.arc(cx, sy, 31, 0, 7); c.stroke();
        c.lineWidth = 7; c.lineCap = 'round'; c.strokeStyle = '#3fae4c';
        c.beginPath();
        c.moveTo(cx - 14, sy + 2);
        c.lineTo(cx - 3, sy + 13);
        c.lineTo(cx + 16, sy - 12);
        c.stroke();
        c.restore();
      }
    }
    // POC6 · aviso del recetario (furia, vórtice, impactos, robo…): píldora
    // ámbar bajo el reloj — el HUD de la prueba está oculto desde MAGIA3b,
    // así que los mensajes viven EN el recetario
    if (this._msgT > 0 && this._msg) {
      const txt = this._msg.length > 44 ? this._msg.slice(0, 43) + '…' : this._msg;
      c.font = '700 30px system-ui, sans-serif';
      const w = Math.min(860, 60 + c.measureText(txt).width);
      c.fillStyle = 'rgba(20,10,30,0.85)';
      this._roundRect(c, 512 - w / 2, 92, w, 40, 14); c.fill();
      c.strokeStyle = 'rgba(255,222,140,0.55)'; c.lineWidth = 2;
      this._roundRect(c, 512 - w / 2, 92, w, 40, 14); c.stroke();
      c.fillStyle = '#ffe9a8';
      c.fillText(txt, 512, 113);
    }
    this.bannerTex.needsUpdate = true;
    this._bannerDirty = false;
  }

  /* --------------------------- maestro de ceremonias ----------------------- */
  _mcPose() {
    const frac = this.entregados / (this.L.totalIng | 0);
    return frac >= 1 ? 'crazy' : frac >= 0.6 ? 'hungry' : frac >= 0.25 ? 'focused' : 'idle';
  }

  /* ------------------------------ resultados ------------------------------- */
  _resetStats() {
    this.entregados = 0;
    this.fallos = 0;
    this._generaReceta();
    this._anuncia();
    this._duel = 0; this._duelTotal = 0; this._duelAlive = 0;
    this._streak = 0; this._chargedBall = false; this._goldCd = 18;
    this._climaxAnnounced = false; this._wizStunT = 0;
    this._calderoCol = 0x7ee08a; this._calderoColT = 0; this._nieblaLight = false;
    this._preBub = false;
    this._preBubDone = false;
    this._lastSec = -1;
    this._hold = false;
    this._waiting = true;
    this._bubbling = false;
    this._flying = false;
    this._hasPrevBall = false;
    this._flyTime = 0;
    this.spawnCd = 0.5;
    for (const j of this.jars) {
      j.state = 'dead'; j.grp.visible = false;
      j.gold = false; j.floating = false;
      if (j.glow) j.glow.visible = false;
      if (j.jarPlane) { j.jarPlane.material.color.setHex(0xffffff); j.jarPlane.material.opacity = 1; }
      if (j.mesa) { j.mesa.occupied = false; j.mesa = null; }
    }
    this._spawnT = 0.45;
  }

  _resultRes(win) {
    const firstTrophy = win && !this.ctrl.trophy;
    if (win) {
      const stars = this.fallos === 0 ? 3 : (this.fallos <= this.L.starGood ? 2 : 1);
      this.score += (this.fallos === 0 ? (this.L.pointsPerfect || 250) : 0)
        + Math.floor(Math.max(0, this.time) / 10) * (this.L.pointsTime || 50);
      return {
        title: tx('receta_win'),
        sub: tx('win_score', { n: this.score }),
        foot: firstTrophy ? tx('win_sub') : tx('retry_sub'),
        stars,
        col: '#7fb069',
        firstTrophy,
      };
    }
    return {
      title: tx('receta_lose'),
      sub: tx('orb_retry'),
      foot: tx('lose_sub'),
      stars: 0,
      col: '#e06c5a',
      firstTrophy: false,
    };
  }

  _rankExtra() {
    return { ing: this.entregados | 0, fallos: this.fallos | 0 };
  }

  /* ------------------------------ skin de bola ----------------------------- */
  _ballColor() { return 0xd9b0ff; }
  _ballEmissive() { return 0x2a1a3a; }
  _trailColor() { return 0xc9a6ff; }
  _applyStateSkin() { /* la bola mágica no cambia de estado */ }
  _onPlayerHit() { this._hudDirty = true; }
  _onFloorBounce() { /* bote libre en el laboratorio */ }
  _onLost() { /* reciclaje silencioso: la bola vuelve al caldero */ }
}


/* ============================================================================
 *  BOLA LOCA ESCAPE — «LA BOLA LOCA SE ESCAPA» (etapa 4 · stage 3)
 * ----------------------------------------------------------------------------
 *  LORE ENCADENADO: la pócima de la receta salió MAL y la BOLA LOCA escapa
 *  del laboratorio. Rally de CAPTURA: la bola vuela por el corredor con
 *  ESTADOS anunciados 0,8 s antes por pictograma (grande · diminuta ·
 *  fantasma · deriva). Cada golpe limpio del jugador llena la JAULA DE LUZ
 *  en curso (5/10/15 golpes, ajustable). La racha cortada EN SECO dos veces
 *  seguidas ROMPE la jaula en curso. Tres jaulas → la bola se encoge en el
 *  SOMBRERO del mago, jaula DORADA y risa.
 *  Estrellas: 3 = sin jaulas rotas · 2 = ≤1 rotura · 1 = completar.
 *  ============================================================================ */
const LOCA_STATES = ['grande', 'diminuta', 'fantasma', 'deriva'];

class BolaLocaEscape extends PruebaMagia {
  constructor(ctrl) {
    super(ctrl, 'escape');
    this.state = '';              // estado activo de la bola loca
    this._stT = 0;                // vida restante del estado
    this._stNext = 6;             // s hasta anunciar el próximo estado
    this._stPending = '';         // estado anunciado (0,8 s de pictograma)
    this._stWarnT = 0;
    this._cages = null;
    this._pictoT = 0;
    this._hue = 0;
    this._golden = null;
    this._portalGrp = null;
    this._portalDisc = null;
    this._portalRing = null;
    this._portalCd = 0;
    this._portalT = 0;
    this._shield = null;
    this._shieldFlash = null;
    this._shieldFlashT = 0;
    this.roturas = 0;
    this.cagesLocked = 0;
  }

  _buildScene() {
    const g = this.game;
    // Pictograma de estados (canvas redibujado por cambio)
    this.pictoCv = magiaCanvas(256, 256);
    this.pictoTex = new THREE.CanvasTexture(this.pictoCv);
    this.pictoTex.colorSpace = THREE.SRGBColorSpace;
    this.picto = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.68),
      new THREE.MeshBasicMaterial({ map: this.pictoTex, transparent: true, depthWrite: false }),
    );
    this.picto.position.set(0, 2.08, -3.3);
    this.picto.visible = false;
    g.rig.add(this.picto);

    // ESCUDO RÚNICO 3D de rebote al fondo (mantiene el rally vivo y rápido)
    const shieldGrp = new THREE.Group();
    const shBg = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.45),
      new THREE.MeshBasicMaterial({
        color: 0x6f42c1, transparent: true, opacity: 0.20, side: THREE.DoubleSide, depthWrite: false,
      }),
    );
    shieldGrp.add(shBg);
    const frameMat = new THREE.MeshBasicMaterial({ color: 0xb197fc });
    const fH = new THREE.BoxGeometry(2.46, 0.05, 0.05);
    const fV = new THREE.BoxGeometry(0.05, 1.50, 0.05);
    const topB = new THREE.Mesh(fH, frameMat); topB.position.y = 0.725; shieldGrp.add(topB);
    const botB = new THREE.Mesh(fH, frameMat); botB.position.y = -0.725; shieldGrp.add(botB);
    const lftB = new THREE.Mesh(fV, frameMat); lftB.position.x = -1.20; shieldGrp.add(lftB);
    const rgtB = new THREE.Mesh(fV, frameMat); rgtB.position.x = 1.20; shieldGrp.add(rgtB);
    shieldGrp.position.set(0, SC.topY + 0.72, -4.65);
    shieldGrp.visible = false;
    g.rig.add(shieldGrp);
    this._shield = shieldGrp;

    this._shieldFlash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softTexture(), color: 0x7fe3ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    this._shieldFlash.scale.setScalar(0.85);
    this._shieldFlash.visible = false;
    g.rig.add(this._shieldFlash);

    // ANILLO PORTAL 3D MÓVIL (diana bonus ×2 en el corredor)
    const portalGrp = new THREE.Group();
    this._portalRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.045, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd257 }),
    );
    portalGrp.add(this._portalRing);
    this._portalDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.39, 28),
      new THREE.MeshBasicMaterial({
        color: 0x38d9ff, transparent: true, opacity: 0.24, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    portalGrp.add(this._portalDisc);
    portalGrp.position.set(0, SC.topY + 0.78, -3.35);
    portalGrp.visible = false;
    g.rig.add(portalGrp);
    this._portalGrp = portalGrp;

    // 3 PRISIONES CRISTALINAS 3D (octaedro + 2 anillos giroscópicos cruzados)
    this._cages = [];
    const cryGeo = new THREE.OctahedronGeometry(0.20, 0);
    const r1Geo = new THREE.TorusGeometry(0.29, 0.022, 8, 28);
    const r2Geo = new THREE.TorusGeometry(0.35, 0.015, 8, 28);
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const crystal = new THREE.Mesh(
        cryGeo,
        new THREE.MeshBasicMaterial({ color: 0x38d9ff, transparent: true, opacity: 0.35, wireframe: false }),
      );
      grp.add(crystal);
      const r1 = new THREE.Mesh(r1Geo, new THREE.MeshBasicMaterial({ color: 0x9fe8ff }));
      grp.add(r1);
      const r2 = new THREE.Mesh(r2Geo, new THREE.MeshBasicMaterial({ color: 0xc9a6ff }));
      r2.rotation.x = Math.PI / 2;
      grp.add(r2);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: softTexture(), color: 0x7ee0ff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      glow.scale.setScalar(0.88);
      grp.add(glow);
      const px = [-0.90, 0, 0.90][i];
      grp.position.set(px, SC.topY + 1.32, -4.35);
      grp.visible = false;
      g.rig.add(grp);
      this._cages.push({ grp, crystal, r1, r2, glow, locked: false, x: px, z: -4.35 });
    }

    // JAULA GIROSCÓPICA DORADA 3D del cierre (alrededor del sombrero del mago)
    const goldGrp = new THREE.Group();
    const gA = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.028, 10, 32), new THREE.MeshBasicMaterial({ color: 0xffd257 }));
    const gB = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.028, 10, 32), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
    gB.rotation.y = Math.PI / 2;
    const gC = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.022, 10, 32), new THREE.MeshBasicMaterial({ color: 0xf6d34c }));
    gC.rotation.x = Math.PI / 2;
    goldGrp.add(gA, gB, gC);
    goldGrp.position.set(MAGIA.portal.x + SC.wizard.x, MAGIA.baseY + 0.78, SC.wizard.z);
    goldGrp.visible = false;
    g.rig.add(goldGrp);
    this._golden = goldGrp;

    this._goldenGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softTexture(), color: 0xf6d34c, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    this._goldenGlow.scale.setScalar(1.05);
    this._goldenGlow.position.copy(this._golden.position);
    g.rig.add(this._goldenGlow);
    this._shrink = 0;
  }

  _hideScene() {
    if (this.picto) this.picto.visible = false;
    if (this._shield) this._shield.visible = false;
    if (this._shieldFlash) this._shieldFlash.visible = false;
    if (this._portalGrp) this._portalGrp.visible = false;
    if (this._cages) for (const c of this._cages) c.grp.visible = false;
    if (this._golden) this._golden.visible = false;
    if (this._goldenGlow) this._goldenGlow.visible = false;
  }

  _disposeScene() {
    const g = this.game;
    const kill = (o) => {
      if (!o) return;
      g.rig.remove(o);
      o.traverse((m2) => {
        if (m2.geometry) m2.geometry.dispose();
        if (m2.material) {
          if (m2.material.map && m2.material.map.dispose) m2.material.map.dispose();
          m2.material.dispose();
        }
      });
    };
    kill(this.picto); this.picto = null;
    if (this.pictoTex) { this.pictoTex.dispose(); this.pictoTex = null; }
    kill(this._shield); this._shield = null;
    if (this._shieldFlash) { g.rig.remove(this._shieldFlash); if (this._shieldFlash.material) this._shieldFlash.material.dispose(); this._shieldFlash = null; }
    kill(this._portalGrp); this._portalGrp = null;
    if (this._cages) { for (const c of this._cages) kill(c.grp); this._cages = null; }
    kill(this._golden); this._golden = null;
    if (this._goldenGlow) { g.rig.remove(this._goldenGlow); if (this._goldenGlow.material) this._goldenGlow.material.dispose(); }
    this._goldenGlow = null;
  }

  _startPlayExtra() {
    this.racha = 0;
    this.roturas = 0;
    this.cagesLocked = 0;
    this.dryStreak = 0;
    this.hitsSinceSpawn = 0;
    this.state = '';
    this._stPending = '';
    this._stT = 0;
    this._portalCd = 0;
    this._portalT = 0;
    this._shieldFlashT = 0;
    this._stNext = (this.L.stateEveryMin + Math.random() *
      (this.L.stateEveryMax - this.L.stateEveryMin)) || 7;
    this.time = this.L.timeStart;
    for (const c of this._cages) {
      c.grp.visible = true;
      c.locked = false;
      c.crystal.scale.setScalar(0.55);
      c.crystal.material.color.setHex(0x38d9ff);
      c.crystal.material.opacity = 0.35;
      c.r1.material.color.setHex(0x9fe8ff);
      c.r2.material.color.setHex(0xc9a6ff);
      c.glow.material.color.setHex(0x7ee0ff);
      c.glow.material.opacity = 0.16;
    }
    this._shield.visible = true;
    this._portalGrp.visible = true;
    this.picto.visible = false;
    this._golden.visible = false;
    this._goldenGlow.visible = false;
    this._msg = tx('escape_start');
    this._msgT = 2.8;
    this._hudDirty = true;
  }

  _ballColor() { return 0xd98cff; }
  _ballEmissive() { return 0x3a1060; }
  _trailColor() { return 0xd98cff; }

  _mcPose() {
    const frac = this.racha / Math.max(1, this.L.cageHits[2]);
    return frac >= 1 ? 'crazy' : frac >= 0.66 ? 'hungry' : frac >= 0.33 ? 'focused' : 'idle';
  }

  _paintHud() {
    const c = this.hudCv.getContext('2d');
    c.clearRect(0, 0, 1024, 150);
    c.fillStyle = 'rgba(18,12,38,0.86)';
    this._roundRect(c, 8, 8, 1008, 134, 26); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#c9a6ff';
    c.font = '800 44px system-ui, sans-serif';
    const idx = cagesIdx(this.cagesLocked);
    const need = this.L.cageHits[idx] || 5;
    const prev = idx > 0 ? this.L.cageHits[idx - 1] : 0;
    const inCage = Math.max(0, this.racha - prev);
    c.fillText(tx('escape_hud', { n: this.cagesLocked, r: inCage, m: need }), 512, 52);
    const mm = Math.floor(Math.max(0, this.time) / 60);
    const ss = Math.floor(Math.max(0, this.time) % 60);
    c.textAlign = 'left';
    c.fillStyle = this.time <= 30 ? '#ffb45e' : '#eef2f6';
    c.font = '700 40px system-ui, sans-serif';
    c.fillText(mm + ':' + String(ss).padStart(2, '0'), 40, 104);
    if (this._msg) {
      c.textAlign = 'right';
      c.fillStyle = '#ffe9a8';
      c.font = '700 36px system-ui, sans-serif';
      c.fillText(this._msg, 984, 104);
    }
    this.hudTex.needsUpdate = true;
    this._hudDirty = false;
  }

  /* --- MOTOR DE ESTADOS de la bola loca (anuncio 0,8 s antes) --- */
  _stateStep(dt) {
    const g = this.game;
    // estado activo en curso
    if (this._stT > 0) {
      this._stT -= dt;
      if (this._stT <= 0) {
        this.state = '';
        this._applyStateSkin();
        this._hudDirty = true;
      }
    }
    // anuncio pendiente (pictograma 0,8 s antes)
    if (this._stPending) {
      this._stWarnT -= dt;
      this._pictoT = (this._pictoT || 0) + dt;
      const pulse = 0.72 + Math.sin(this._pictoT * 8) * 0.28;
      this.picto.material.opacity = pulse;
      if (this._stWarnT <= 0) {
        this.state = this._stPending;
        this._stPending = '';
        this._stT = this.L.stateDur;
        this._applyStateSkin();
        g.audio.playOsc(520, 260, 0.22, 'square', 0.12, 0);
        this._hudDirty = true;
        // el pictograma se queda 1,2 s más apagándose
        this._pictoFade = 1.2;
      }
      return;
    }
    if (this._pictoFade > 0) {
      this._pictoFade -= dt;
      this.picto.material.opacity = Math.max(0, this._pictoFade / 1.2);
      if (this._pictoFade <= 0) this.picto.visible = false;
    }
    // ¿toca anunciar el próximo?
    if (this._stT <= 0) {
      this._stNext -= dt;
      if (this._stNext <= 0) {
        const st = LOCA_STATES[(Math.random() * LOCA_STATES.length) | 0];
        this._stPending = st;
        this._stWarnT = this.L.stateWarn;
        this._pictoT = 0;
        this.picto.material.map = this._pictoCache(st);
        this.pictoTex.needsUpdate = true;
        this.picto.visible = true;
        this.picto.material.opacity = 0.95;
        this._msg = tx('escape_state_' + st);
        this._msgT = 1.8;
        this._hudDirty = true;
        g.audio.playOsc(880, 1320, 0.18, 'sine', 0.12, 0);
        this._mcFlash('surprised', 1.4);
        this._stNext = (this.L.stateEveryMin + Math.random() *
          (this.L.stateEveryMax - this.L.stateEveryMin)) || 7;
      }
    }
  }

  _pictoCache(st) {
    if (!this._pictos) this._pictos = {};
    if (!this._pictos[st]) {
      const t = this._texPicto(st);
      this._pictos[st] = t;
    }
    return this._pictos[st];
  }

  _applyStateSkin() {
    const g = this.game;
    const m = g.ballMesh;
    if (!m || !m.material || !this._ballSaved) return;
    if (this.state === 'grande') m.scale.setScalar(this.L.grandeScale);
    else if (this.state === 'diminuta') m.scale.setScalar(this.L.miniScale);
    else m.scale.setScalar(1);
    if (this.state === 'fantasma') {
      m.material.transparent = true;
      m.material.opacity = this.L.ghostAlpha;
    } else {
      m.material.opacity = 1;
    }
  }

  _statePhysics(dt) {
    const g = this.game;
    const b = g.ball;
    if (this._hold || this._waiting) return;
    if (this.state === 'deriva') {
      b.vel.x += Math.sin((this._driftPh = (this._driftPh || 0) + dt * 3.1)) * this.L.drift * dt;
    }
    const cap = this.state === 'diminuta' ? DIMS.maxBallSpeed * 1.02
      : (this.state === 'grande' ? DIMS.maxBallSpeed * 0.92 : DIMS.maxBallSpeed);
    if (b.vel.lengthSq() > cap * cap) b.vel.setLength(cap);
    // la bola loca CAMBIA DE COLOR sin parar (ciclo arcoíris arcano)
    this._hue = (this._hue + dt * 0.30) % 1;
    const m = g.ballMesh;
    if (m && m.material) {
      m.material.color.setHSL(this._hue, 0.9, 0.58);
      if (m.material.emissive) m.material.emissive.setHSL(this._hue, 0.9, 0.22);
    }
  }

  _playStep(dt) {
    const g = this.game;
    if (this._clockStep(dt)) return;
    if (this._waiting && this._vortex && this._vortex.t < 0) {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0) this._spawnBall();
    }
    this._vortexStep(dt);
    this._stateStep(dt);
    this._portalT += dt;
    if (this._portalCd > 0) this._portalCd -= dt;
    if (this._portalGrp) {
      this._portalGrp.position.x = Math.sin(this._portalT * 0.95) * 0.78;
      this._portalGrp.position.y = SC.topY + 0.78 + Math.sin(this._portalT * 1.8) * 0.12;
      this._portalRing.rotation.z += dt * 1.6;
    }
    if (this._shieldFlashT > 0 && this._shieldFlash) {
      this._shieldFlashT -= dt;
      this._shieldFlash.material.opacity = Math.max(0, this._shieldFlashT * 2.5);
      if (this._shieldFlashT <= 0) this._shieldFlash.visible = false;
    }
    // Prisiones cristalinas giroscópicas 3D
    const activeIdx = cagesIdx(this.cagesLocked);
    for (let i = 0; i < this._cages.length; i++) {
      const c = this._cages[i];
      const spd = c.locked ? 1.8 : (i === activeIdx ? 2.6 : 0.9);
      c.crystal.rotation.y += dt * spd;
      c.r1.rotation.z += dt * spd * 1.1;
      c.r1.rotation.x += dt * spd * 0.6;
      c.r2.rotation.y -= dt * spd * 1.3;
      if (!c.locked && i === activeIdx) {
        c.glow.material.opacity = 0.28 + Math.sin(this._portalT * 4.5) * 0.14;
      }
    }
    if (!this._waiting) {
      const ps = g.controllerPaddles && g.controllerPaddles[g.paddleHand];
      const pads = (g.renderer.xr.isPresenting && ps && ps.active) ? [ps] : [];
      const evs = g.events;
      evs.length = 0;
      if (!this._hold) {
        this._prevBallPos.copy(g.ball.pos);
        this._hasPrevBall = true;
      }
      stepPhysics(dt, g.ball, pads, evs, this._extra);
      if (this._hold) {
        this._holdStep(dt, pads, evs);
      } else {
        let paddleHit = false;
        for (const e of evs) {
          if (e.type === 'paddle') paddleHit = true;
          else if (e.type === 'table') g.audio.tableBounce(0, Math.min(1, (e.speed || 1) / 5));
        }
        if (paddleHit) this._onPlayerHit();
        // Comprobación continua del Anillo Portal 3D móvil (Carga crítica ×2)
        if (this._hasPrevBall && this._portalCd <= 0 && this._portalGrp &&
            this._segHitPlaneZ(this._prevBallPos, g.ball.pos, this._portalGrp.position.z, this._tA)) {
          const dx = this._tA.x - this._portalGrp.position.x;
          const dy = this._tA.y - this._portalGrp.position.y;
          if (dx * dx + dy * dy <= 0.48 * 0.48) {
            this._portalCd = 0.65;
            this._poof(this._tA, 0xffd257, 0.45);
            g.audio.playOsc(780, 1560, 0.18, 'triangle', 0.16, 0);
            if (g.renderer.xr.isPresenting) {
              g.haptic(g.paddleHand, 0.6, 80);
              window.setTimeout(() => g.haptic(g.paddleHand, 0.45, 70), 110);
            }
            this._msg = tx('escape_portal_x2');
            this._msgT = 1.6;
            this._addCharge(2);
          }
        }
        this._statePhysics(dt);
        this._checkLost(dt);
      }
      this._trailStep(dt);
    }
    if (!this._waiting && !this._hold && g.ball.pos.z < -0.45) {
      this._farT = (this._farT || 0) + dt;
      if (this._farT > 4.5) {
        const sp = Math.max(g.ball.vel.length(), this.L.minReturnSpeed || 2.8);
        g.ball.vel.set((Math.random() - 0.5) * 0.6,
          Math.max(0.9, Math.abs(g.ball.vel.y) * 0.4), sp * 0.94).setLength(sp);
        this._farT = 0;
      }
    } else this._farT = 0;
  }

  _addCharge(amount) {
    const g = this.game;
    if (this.phase !== 'play') return;
    this.racha += amount;
    this.score += amount * 15;
    const idx = cagesIdx(this.cagesLocked);
    const pend = this._cages[idx];
    if (!pend || pend.locked) { this._hudDirty = true; return; }
    const need = this.L.cageHits[idx];
    if (need !== undefined && this.racha >= need) {
      pend.locked = true;
      pend.crystal.scale.setScalar(1.12);
      pend.crystal.material.color.setHex(0xffd257);
      pend.crystal.material.opacity = 0.96;
      pend.r1.material.color.setHex(0xffd257);
      pend.r2.material.color.setHex(0xffe9a8);
      pend.glow.material.color.setHex(0xf6d34c);
      pend.glow.material.opacity = 0.92;
      this.cagesLocked++;
      g.audio.playOsc(660, 1980, 0.32, 'sine', 0.16, 0);
      g.audio.playOsc(990, 1320, 0.22, 'sine', 0.11, 0.1);
      this._poof(this._tA.set(pend.x, pend.grp.position.y, pend.z), 0xf6d34c, 0.46);
      this._msg = tx('escape_cage', { n: this.cagesLocked });
      this._msgT = 2.2;
      this._mcFlash('laughing', 1.8);
      if (this.cagesLocked >= 3) {
        this._startCierre();
        return;
      }
      this.dryStreak = 0;
      this._hudDirty = true;
      return;
    }
    const prev = this.cagesLocked > 0 ? this.L.cageHits[this.cagesLocked - 1] : 0;
    const frac = Math.min(1, (this.racha - prev) / Math.max(1, need - prev));
    pend.crystal.scale.setScalar(0.55 + frac * 0.50);
    pend.crystal.material.opacity = 0.35 + frac * 0.55;
    this._hudDirty = true;
  }

  _onPlayerHit() {
    const g = this.game;
    if (this.phase !== 'play') return;
    this.hitsSinceSpawn++;
    g.audio.playOsc(300 + Math.min(8, this.racha) * 60, 900, 0.1, 'sine', 0.12, 0);
    if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.35, 60);
    this._addCharge(1);
  }

  _onLost() {
    if (this.hitsSinceSpawn === 0 && !this._hold) {
      this.dryStreak++;
      if (this.dryStreak >= 2) this._breakCage();
    } else {
      this.dryStreak = 0;
    }
    this.hitsSinceSpawn = 0;
  }

  _breakCage() {
    const g = this.game;
    this.dryStreak = 0;
    const idx = cagesIdx(this.cagesLocked);
    const prev = this.cagesLocked > 0 ? this.L.cageHits[this.cagesLocked - 1] : 0;
    this.racha = Math.max(prev, this.racha - 2);
    this.roturas++;
    const cur = this._cages[idx];
    if (cur) {
      const frac = Math.min(1, (this.racha - prev) / Math.max(1, (this.L.cageHits[idx] || 4) - prev));
      cur.crystal.scale.setScalar(0.55 + frac * 0.50);
      cur.crystal.material.opacity = 0.35 + frac * 0.55;
      for (let k = 0; k < 3; k++) {
        this._poof(this._tA.set(cur.x + (Math.random() - 0.5) * 0.3,
          cur.grp.position.y + (Math.random() - 0.5) * 0.3, cur.z), 0x9fe8ff, 0.28);
      }
    }
    g.audio.playOsc(140, 52, 0.45, 'sawtooth', 0.18, 0);
    this._mcFlash('panic', 1.8);
    this._msg = tx('escape_break');
    this._msgT = 2.0;
    this._hudDirty = true;
  }

  /** CIERRE: la bola se encoge en el SOMBRERO del mago + jaula giroscópica dorada 3D. */
  _startCierre() {
    const g = this.game;
    this.phase = 'cierre';
    this._shrink = 0;
    this._hold = false;
    this.picto.visible = false;
    if (this._portalGrp) this._portalGrp.visible = false;
    this.state = '';
    this._applyStateSkin();
    g.confettiBurst = Math.max(g.confettiBurst || 0, 5);
    this._golden.visible = true;
    this._goldenGlow.visible = true;
    this._golden.scale.setScalar(0.2);
    this._msg = tx('escape_done');
    this._msgT = 3.0;
    this._hudDirty = true;
  }

  _cierreStep(dt) {
    const g = this.game;
    this._shrink += dt;
    const k = Math.min(1, this._shrink / 2.4);
    const hat = this._tA.set(MAGIA.portal.x + SC.wizard.x, MAGIA.baseY + 0.78, SC.wizard.z);
    const b = g.ball;
    b.pos.lerp(hat, Math.min(1, dt * 3.2));
    const sc = Math.max(0.05, 1 - k);
    g.ballMesh.scale.setScalar(sc * (this.L.grandeScale * 0.5));
    if (g.ballMesh.position) g.ballMesh.position.copy(b.pos);
    this._golden.scale.setScalar(0.2 + k * 0.85);
    this._golden.rotation.y += dt * 2.4;
    this._golden.rotation.x += dt * 1.4;
    this._goldenGlow.material.opacity = Math.min(0.85, k);
    if (this._shrink > 1.0 && !this._laughed) {
      this._laughed = true;
      this.ctrl._playLaugh();
    }
    if (Math.random() < dt * 10) {
      this._poof(this._tB.copy(hat).add(this._tC.set(
        (Math.random() - 0.5) * 0.4, Math.random() * 0.4, (Math.random() - 0.5) * 0.3)),
        0xf6d34c, 0.22);
    }
    if (this._shrink >= 3.2) this._finish(true);
  }

  _extraCollide(ball) {
    // Escudo Rúnico 3D al fondo: devuelve la bola siempre con destello hacia tu mesa
    if (ball.pos.z <= -4.58 && ball.vel.z < 0) {
      ball.pos.z = -4.56;
      ball.vel.z = Math.max(2.9, -ball.vel.z * 0.92);
      ball.vel.y = Math.max(1.25, ball.vel.y);
      ball.vel.x *= 0.88;
      if (this._shieldFlash) {
        this._shieldFlash.position.set(ball.pos.x, ball.pos.y, -4.60);
        this._shieldFlash.visible = true;
        this._shieldFlashT = 0.35;
      }
      this._tok(ball.pos.x);
    }
  }
  _onFloorBounce() { /* el bote limpio lo cuenta _onPlayerHit (pala) */ }
  _onArcArrive() { /* sin arcos en esta prueba */ }

  _resetStats() {
    this.racha = 0;
    this.roturas = 0;
    this.cagesLocked = 0;
    this.dryStreak = 0;
    this.hitsSinceSpawn = 0;
    this.state = '';
    this._stPending = '';
    this._stT = 0;
    this._lastSec = -1;
    this._hold = false;
    this._waiting = true;
    this.spawnCd = 0.35;
    this._laughed = false;
  }

  _resultRes(win) {
    const firstTrophy = win && !this.ctrl.trophy;
    if (win) {
      const stars = this.roturas === 0 ? 3 : (this.roturas <= 1 ? 2 : 1);
      this.score += this.cagesLocked * 100;
      return {
        title: tx('escape_win'),
        sub: tx('win_score', { n: this.score }),
        foot: firstTrophy ? tx('win_sub') : tx('retry_sub'),
        stars,
        col: '#7fb069',
        firstTrophy,
      };
    }
    return {
      title: tx('escape_lose'),
      sub: tx('orb_retry'),
      foot: tx('lose_sub'),
      stars: 0,
      col: '#e06c5a',
      firstTrophy: false,
    };
  }

  _rankExtra() {
    return { racha: this.racha | 0, cages: this.cagesLocked | 0, roturas: this.roturas | 0 };
  }
}

/** Índice de la jaula en curso (0-2). */
function cagesIdx(locked) {
  return Math.min(2, locked | 0);
}

/* ============================================================================
 *  MAGIA4 — «EL MURO DE CRISTAL» (etapa 4 · stage 3)
 * ----------------------------------------------------------------------------
 *  Mismo escenario oscuro que «La Pócima» (suelo + fondo + polvo flotando),
 *  sin caldero, sin recetas y sin frascos. Mesa de ping-pong con red visible,
 *  WIZARD en formato avatar 3D detrás de la mesa y muro de 3×3 bloques de
 *  cristal de 3 colores (5 estados: cristal1..cristal5) sobre la red.
 *  Mano libre: barita mágica que dispara a cometas fugaces (magia_azul/verde/
 *  roja) para tintar la bola. Huecos abiertos: la bola cruza y Wizard 3D la
 *  devuelve por un hueco. Con <=3 bloques restantes aparece la BOMBA (mín. 2
 *  oportunidades de 10 s): cualquier bola la detona en reacción en cadena.
 *  ============================================================================ */
const CRISTAL_COLORS = [
  { id: 'blue',  hex: 0x38a8ff, em: 0x0d3b66, css: '#38a8ff', msg: 'cristal_ball_blue',  es: 'AZUL',  en: 'BLUE' },
  { id: 'green', hex: 0x2ee88a, em: 0x0b4a2a, css: '#2ee88a', msg: 'cristal_ball_green', es: 'VERDE', en: 'GREEN' },
  { id: 'red',   hex: 0xff4458, em: 0x5c1119, css: '#ff4458', msg: 'cristal_ball_red',   es: 'ROJA',  en: 'RED' },
];

class MuroCristalMagia extends PruebaMagia {
  constructor(ctrl) {
    super(ctrl, 'escape');
    this.sinSalaPrevia = true;
    this.useRealRival = true;     // Usa el rival REAL del partido (g._avatGlb + g.ai + g.aiPaddleMesh)
    this._hudOculto = true;
    this.ballColorIdx = -1;       // -1 = blanca neutra · 0=azul · 1=verde · 2=roja
    this._whiteCharge = 0;        // 0..2 resonancia prismática con bola blanca
    this._ballCharged = false;    // combo ×2 al encadenar cometa del mismo color
    this._timeBlock = null;       // bloque dorado +15 s (solo bola blanca)
    this._timeBlockT = 0;
    this._timeBlockCd = 14.0;
    this._timeBonuses = 0;
    this._goldBadge = null;
    this._goldRing = null;
    this._goldTex = null;
    this.blocks = [];
    this.aliveCount = 9;
    this.shatteredCount = 0;
    this.wallZ = DIMS.tableCenterZ;
    this.wizZ = DIMS.tableCenterZ - DIMS.tableHalfLength - 0.58;
    // bomba (solo <= 3 bloques)
    this.bombBlock = null;
    this._bombT = 0;
    this._bombCd = 0;
    this._bombShows = 0;
    this._bombChainQueue = [];
    this._bombChainT = 0;
    // cometas
    this._comet = null;
    this._cometCd = 1.8;
    this._cometLastCol = -1;
    this._cometTrail = [];
    this._cometTrailT = 0;
    // arco de tinte (cometa -> bola)
    this._dyeArc = null;
    // varita + VFX AAA (alineada longitudinalmente con -Z de gunMount)
    this._wandInHand = null;
    this._wandCd = 0;
    this._wandFire = null;
    this._wandSrc = null;
    this._wandSrc2 = null;
    this._wandRetryT = 0;
    this._trigHeld = false;
    this._gunCoreHidden = null;
    this._aimLine = null;
    this._aimMat = null;
    this._tipSp = null;
    this._bolt = {
      mode: 0, t: 0, dist: 0, speed: 20.0, hit: false,
      pos: new THREE.Vector3(), prev: new THREE.Vector3(), dir: new THREE.Vector3(),
      target: new THREE.Vector3(),
    };
    this._boltGrp = null;
    this._boltCore = null;
    this._boltGlowIn = null;
    this._boltGlowOut = null;
    this._boltTrailT = 0;
    this._beamGrp = null;
    this._beamCoreMat = null;
    this._beamAuraMat = null;
    this._beamState = { life: 0, maxLife: 0.24, len: 6 };
    this._wandTrail = [];
    this._wandFlash = [];
    this._wandRing = null;
    this._wandSparks = [];
    this._wizReturned = false;
    this._wizPassT = 0;
    this._passedGap = false;
    this._shieldPulse = 0;
    this._wallFrameMats = [];
    // Pools FX (Zero-GC)
    this._shards = [];
    this._shardTex = null;
    this._shockRings = [];
    this._haloT = 0;
    this._bannerDirty = true;
    this._bannerFlash = '';
    this._bannerFlashCol = '#ffd257';
    this._bannerFlashT = 0;
    this._lostCd = 0;
    this._customVortex = null;
    this._qTmp = new THREE.Quaternion();
    this._wandQ = new THREE.Quaternion();
    this._wandPos = new THREE.Vector3();
    this._wandTail = new THREE.Vector3();
    this._wandDir = new THREE.Vector3();
    this._wandEnd = new THREE.Vector3();
    this._wandMid = new THREE.Vector3();
    this._wandUp = new THREE.Vector3(0, 1, 0);
    this._vA = new THREE.Vector3();
    this._vB = new THREE.Vector3();
    this._vC = new THREE.Vector3();
    this._cPlazo = false;
    this._cGen = 0;
    this._roomOn = null;
    this._roomOff = null;
    this._floorTex = null;
    this._fondoTex = null;
    this._envGroup = null;
    this._motes = null;
    this._motePh = null;
    this._bannerCv = null;
    this._bannerTex = null;
    this._bannerMesh = null;
    this._wallGroup = null;
    this._blockGeo = null;
    this._edgeGeo = null;
    this._bombGeo = null;
    this._bombRingGeo = null;
  }

  buildCfg() {
    return Object.assign({}, CRISTAL_CFG);
  }

  _texCristalShard() {
    if (this._shardTex) return this._shardTex;
    const cv = magiaCanvas(64, 64);
    const c = cv.getContext('2d');
    c.fillStyle = 'rgba(240,248,255,0.95)';
    c.strokeStyle = 'rgba(255,255,255,1)';
    c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(30, 4); c.lineTo(54, 30); c.lineTo(26, 52); c.lineTo(12, 24); c.closePath();
    c.fill(); c.stroke();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    this._shardTex = t;
    return t;
  }

  _fallbackCristalTex(state) {
    const cv = magiaCanvas(128, 128);
    const c = cv.getContext('2d');
    c.fillStyle = 'rgba(215,232,245,0.75)';
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 6;
    c.strokeRect(4, 4, 120, 120);
    c.lineWidth = 2.5;
    for (let k = 1; k < state; k++) {
      c.beginPath();
      c.moveTo(20 + k * 20, 10);
      c.lineTo(64, 64);
      c.lineTo(15 + k * 22, 118);
      c.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _fallbackRuneTex(colCss) {
    const cv = magiaCanvas(128, 128);
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 128);
    c.strokeStyle = colCss;
    c.lineWidth = 8;
    c.beginPath(); c.arc(64, 64, 52, 0, Math.PI * 2); c.stroke();
    c.fillStyle = colCss;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 40 : 16;
      const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath(); c.fill();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _texRuneFloor() {
    const cv = magiaCanvas(256, 256);
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(138,98,255,0.85)';
    c.lineWidth = 5;
    c.beginPath(); c.arc(128, 128, 112, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(92,216,255,0.7)';
    c.lineWidth = 3;
    c.beginPath(); c.arc(128, 128, 86, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const x = 128 + Math.cos(a) * 96, y = 128 + Math.sin(a) * 96;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath(); c.stroke();
    const gr = c.createRadialGradient(128, 128, 8, 128, 128, 116);
    gr.addColorStop(0, 'rgba(120,76,255,0.38)');
    gr.addColorStop(0.65, 'rgba(72,46,168,0.12)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr;
    c.beginPath(); c.arc(128, 128, 116, 0, Math.PI * 2); c.fill();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _buildScene() {
    const g = this.game;
    SC = sceneConfig();
    this.wallZ = DIMS.tableCenterZ;
    this.wizZ = DIMS.tableCenterZ - DIMS.tableHalfLength - 0.58;

    // 1) MISMO ENTORNO OSCURO QUE LA ETAPA 2 (suelo.png + fondo.webp + polvo)
    this._envGroup = new THREE.Group();
    const floorCv = magiaCanvas(1024, 1024);
    const fc = floorCv.getContext('2d');
    fc.fillStyle = '#050508';
    fc.fillRect(0, 0, 1024, 1024);
    const sueloT = POCIMA.tex.suelo;
    if (sueloT && sueloT.image) {
      const tile = 224;
      for (let ty = 0; ty < 1024; ty += tile) {
        for (let tx = 0; tx < 1024; tx += tile) {
          fc.drawImage(sueloT.image, tx, ty, tile, tile);
        }
      }
      const vg = fc.createRadialGradient(512, 512, 290, 512, 512, 430);
      vg.addColorStop(0, 'rgba(5,5,8,0)');
      vg.addColorStop(0.55, 'rgba(5,5,8,0.5)');
      vg.addColorStop(1, 'rgba(5,5,8,1)');
      fc.fillStyle = vg;
      fc.fillRect(0, 0, 1024, 1024);
    }
    this._floorTex = new THREE.CanvasTexture(floorCv);
    this._floorTex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 16),
      new THREE.MeshBasicMaterial({ map: this._floorTex }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -3.5);
    this._envGroup.add(floor);

    const fondoCv = magiaCanvas(1024, 384);
    const bc = fondoCv.getContext('2d');
    bc.fillStyle = '#040407';
    bc.fillRect(0, 0, 1024, 384);
    const fondoT = POCIMA.tex.fondo;
    if (fondoT && fondoT.image) {
      bc.drawImage(fondoT.image, 0, 0, 1024, 384);
      const banda = (bx, by, bw, bh, x0, y0, x1, y1) => {
        const gr = bc.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, 'rgba(4,4,7,1)');
        gr.addColorStop(1, 'rgba(4,4,7,0)');
        bc.fillStyle = gr;
        bc.fillRect(bx, by, bw, bh);
      };
      banda(0, 0, 190, 384, 0, 0, 190, 0);
      banda(834, 0, 190, 384, 1024, 0, 834, 0);
      banda(0, 0, 1024, 130, 0, 0, 0, 130);
      banda(0, 285, 1024, 99, 0, 384, 0, 285);
    }
    this._fondoTex = new THREE.CanvasTexture(fondoCv);
    this._fondoTex.colorSpace = THREE.SRGBColorSpace;
    const fondo = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 4.875),
      new THREE.MeshBasicMaterial({ map: this._fondoTex }),
    );
    fondo.position.set(0, 2.1, -7.5);
    this._envGroup.add(fondo);

    // Polvo arcano flotante (AAA-3: map obligatorio)
    const motesN = this.L.motesN || 220;
    const mPos = new Float32Array(motesN * 3);
    this._motePh = new Float32Array(motesN);
    for (let i = 0; i < motesN; i++) {
      mPos[i * 3] = (Math.random() - 0.5) * 7.2;
      mPos[i * 3 + 1] = 0.25 + Math.random() * 2.65;
      mPos[i * 3 + 2] = 0.2 - Math.random() * 5.8;
      this._motePh[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    const moteMat = new THREE.PointsMaterial({
      map: softTexture(), size: 0.055, transparent: true, opacity: 0.52,
      color: 0xa296ff, blending: THREE.AdditiveBlending,
      depthWrite: false, sizeAttenuation: true,
    });
    this._motes = new THREE.Points(moteGeo, moteMat);
    this._envGroup.add(this._motes);
    this._envGroup.visible = false;
    g.rig.add(this._envGroup);

    // 2) El rival WIZARD 3D es el avatar real del partido (g._avatGlb + g.ai)

    // 3) MURO DE CRISTAL 3×3 sobre la red
    this._wallGroup = new THREE.Group();
    const bW = this.L.blockW || 0.52;
    const bH = this.L.blockH || 0.40;
    const bD = this.L.blockD || 0.14;
    const gap = this.L.blockGap || 0.025;
    this._blockGeo = new THREE.BoxGeometry(bW, bH, bD);
    this._edgeGeo = new THREE.EdgesGeometry(this._blockGeo);
    this._bombGeo = new THREE.PlaneGeometry(bH * 0.78, bH * 0.78);
    this._bombRingGeo = new THREE.RingGeometry(bH * 0.37, bH * 0.44, 28);
    const yBase = DIMS.tableTopY + (DIMS.netHeight || 0.1525) + 0.04 + bH * 0.5;
    this.blocks = [];
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 3; col++) {
        const bx = (col - 1) * (bW + gap);
        const by = yBase + r * (bH + gap);
        const grp = new THREE.Group();
        grp.position.set(bx, by, this.wallZ);
        const mat = new THREE.MeshLambertMaterial({
          map: CRISTAL.estados[0] || this._fallbackCristalTex(1),
          color: 0xffffff,
          emissive: 0x112233,
          emissiveIntensity: 0.42,
          transparent: true,
          opacity: 1.0,
          depthWrite: true,
        });
        const mesh = new THREE.Mesh(this._blockGeo, mat);
        grp.add(mesh);
        const edgeMat = new THREE.LineBasicMaterial({
          color: 0xffffff, transparent: true, opacity: 0.78,
        });
        const edges = new THREE.LineSegments(this._edgeGeo, edgeMat);
        edges.scale.setScalar(1.008);
        grp.add(edges);
        const bombMat = new THREE.MeshBasicMaterial({
          map: CRISTAL.bomba || this._fallbackRuneTex('#ff7b24'),
          transparent: true, depthWrite: false, side: THREE.DoubleSide,
        });
        const bombPlane = new THREE.Mesh(this._bombGeo, bombMat);
        bombPlane.position.set(0, 0, bD * 0.5 + 0.012);
        bombPlane.visible = false;
        grp.add(bombPlane);
        const bombRingMat = new THREE.MeshBasicMaterial({
          color: 0xffd257, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false,
        });
        const bombRing = new THREE.Mesh(this._bombRingGeo, bombRingMat);
        bombRing.position.set(0, 0, bD * 0.5 + 0.008);
        bombRing.visible = false;
        grp.add(bombRing);
        this._wallGroup.add(grp);
        this.blocks.push({
          grp, mesh, mat, edgeMat, bombPlane, bombRing,
          row: r, col,
          pos: new THREE.Vector3(bx, by, this.wallZ),
          w: bW, h: bH, d: bD,
          colorIdx: 0, state: 1, alive: true,
          hitFlash: 0, recoilZ: 0, cd: 0, isBomb: false,
        });
      }
    }
    // Marco perimetral arcano sutil que delimita la barrera impenetrable 3×3
    this._wallFrameMats = [];
    const wallW = 3 * bW + 2 * gap;
    const wallH = 3 * bH + 2 * gap;
    const wallCenterY = yBase + (bH + gap);
    const barT = 0.028;
    const hGeo = new THREE.BoxGeometry(wallW + barT * 2, barT, barT);
    const vGeo = new THREE.BoxGeometry(barT, wallH + barT * 2, barT);
    const frameSpecs = [
      { geo: hGeo, x: 0, y: wallCenterY + wallH * 0.5 + barT * 0.5 },
      { geo: hGeo, x: 0, y: wallCenterY - wallH * 0.5 - barT * 0.5 },
      { geo: vGeo, x: -wallW * 0.5 - barT * 0.5, y: wallCenterY },
      { geo: vGeo, x: wallW * 0.5 + barT * 0.5, y: wallCenterY },
    ];
    for (const fs of frameSpecs) {
      const fm = new THREE.MeshBasicMaterial({
        color: 0x9b7bff, transparent: true, opacity: 0.38,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const fMesh = new THREE.Mesh(fs.geo, fm);
      fMesh.position.set(fs.x, fs.y, this.wallZ);
      this._wallGroup.add(fMesh);
      this._wallFrameMats.push(fm);
    }
    this._wallGroup.visible = false;
    g.rig.add(this._wallGroup);

    // 4) BANNER LATERAL SIN OCLUSIÓN: a la derecha del muro 3×3 y girado al jugador
    this._bannerCv = magiaCanvas(768, 468);
    this._bannerTex = new THREE.CanvasTexture(this._bannerCv);
    this._bannerTex.colorSpace = THREE.SRGBColorSpace;
    this._bannerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.72),
      new THREE.MeshBasicMaterial({ map: this._bannerTex, transparent: true, depthWrite: false }),
    );
    this._bannerMesh.position.set(1.52, 1.72, this.wallZ + 0.22);
    this._bannerMesh.rotation.set(0, -0.32, 0);
    this._bannerMesh.visible = false;
    g.rig.add(this._bannerMesh);

    // 4b) Overlay compartido del BLOQUE DORADO (+15 s solo con bola blanca)
    this._goldTex = this._texGoldClock();
    this._goldBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(bH * 0.72, bH * 0.72),
      new THREE.MeshBasicMaterial({
        map: this._goldTex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    this._goldBadge.visible = false;
    g.rig.add(this._goldBadge);
    this._goldRing = new THREE.Mesh(
      new THREE.RingGeometry(bH * 0.38, bH * 0.46, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd257, transparent: true, opacity: 0.92,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    this._goldRing.visible = false;
    g.rig.add(this._goldRing);

    // 5) COMETA MÁGICO (diana fugaz en la parte alta detrás del muro)
    const cometGrp = new THREE.Group();
    const cometMat = new THREE.MeshBasicMaterial({
      map: CRISTAL.magia[0] || this._fallbackRuneTex('#38a8ff'),
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const cometMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.48), cometMat);
    cometGrp.add(cometMesh);
    const cometGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softTexture(), color: 0x38a8ff, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72,
    }));
    cometGlow.scale.setScalar(0.95);
    cometGrp.add(cometGlow);
    cometGrp.visible = false;
    g.rig.add(cometGrp);
    this._comet = {
      grp: cometGrp, mesh: cometMesh, mat: cometMat, glow: cometGlow,
      active: false, colorIdx: 0, t: 0, dur: 4.2, slowT: 0, dir: 1, baseY: 2.8, amp: 0.14, z: this.wallZ - 1.35,
      pos: new THREE.Vector3(),
    };

    // Estela de estrellitas del cometa (28 sprites aditivos Zero-GC)
    const stTex = starTexture();
    this._cometTrail = [];
    for (let i = 0; i < 28; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: stTex, color: 0x38a8ff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._cometTrail.push({ life: 0, maxLife: 0.55, sp, vx: 0, vy: 0 });
    }

    // Arco de energía (cometa -> bola al tintar)
    const dyeSp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: stTex, color: 0x38a8ff, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    dyeSp.scale.setScalar(0.28);
    dyeSp.visible = false;
    g.rig.add(dyeSp);
    this._dyeArc = { life: 0, sp: dyeSp, from: new THREE.Vector3(), to: new THREE.Vector3(), colorIdx: 0 };

    // 6) VÓRTICE DE REAPARICIÓN (vortice.png limpio sin damero)
    const vGrp = new THREE.Group();
    const vDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.62),
      new THREE.MeshBasicMaterial({
        map: CRISTAL.vortice || this._fallbackRuneTex('#ffd257'),
        transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0,
      }),
    );
    vDisc.rotation.x = -Math.PI / 2;
    vGrp.add(vDisc);
    const vGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softTexture(), color: 0xffc84a, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    vGlow.scale.setScalar(0.75);
    vGrp.add(vGlow);
    vGrp.visible = false;
    g.rig.add(vGrp);
    this._customVortex = { grp: vGrp, disc: vDisc, glow: vGlow, t: -1, delay: 0 };

    // 7) VFX AAA DEL DISPARO MÁGICO (haz instantáneo + cometa + estela estelar + fogonazo + anillo + chispas)
    const wSoft = softTexture();
    const beamGrp = new THREE.Group();
    this._beamCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.016, 1, 8, 1, true), this._beamCoreMat);
    beamCore.frustumCulled = false;
    beamGrp.add(beamCore);
    this._beamAuraMat = new THREE.MeshBasicMaterial({
      color: 0x9b5cff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const beamAura = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.056, 1, 8, 1, true), this._beamAuraMat);
    beamAura.frustumCulled = false;
    beamGrp.add(beamAura);
    beamGrp.visible = false;
    g.rig.add(beamGrp);
    this._beamGrp = beamGrp;
    this._beamState = { life: 0, maxLife: 0.24, len: 6 };

    const boltGrp = new THREE.Group();
    const boltCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98, depthWrite: false }),
    );
    boltGrp.add(boltCore);
    const boltGlowIn = new THREE.Sprite(new THREE.SpriteMaterial({
      map: wSoft, color: 0xe9ddff, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    boltGlowIn.scale.setScalar(0.24);
    boltGrp.add(boltGlowIn);
    const boltGlowOut = new THREE.Sprite(new THREE.SpriteMaterial({
      map: wSoft, color: 0x8b5cf6, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    boltGlowOut.scale.setScalar(0.58);
    boltGrp.add(boltGlowOut);
    boltGrp.visible = false;
    g.rig.add(boltGrp);
    this._boltGrp = boltGrp;
    this._boltCore = boltCore;
    this._boltGlowIn = boltGlowIn;
    this._boltGlowOut = boltGlowOut;

    const trailColors = [0xd8b4fe, 0x67e8f9, 0xfde047, 0xc084fc];
    this._wandTrail = [];
    for (let i = 0; i < 22; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: stTex, color: trailColors[i % trailColors.length], transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._wandTrail.push({ life: 0, T: 0.36, sp });
    }
    this._wandFlash = [];
    for (let i = 0; i < 2; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: wSoft, color: i === 0 ? 0xffffff : 0x8b5cf6, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._wandFlash.push({ life: 0, sp, s0: i === 0 ? 0.46 : 0.78 });
    }
    const wRing = new THREE.Sprite(new THREE.SpriteMaterial({
      map: wSoft, color: 0xc4b5fd, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    wRing.visible = false;
    g.rig.add(wRing);
    this._wandRing = { life: 0, big: 1, sp: wRing };
    this._wandSparks = [];
    for (let i = 0; i < 22; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: stTex, color: i % 2 === 0 ? 0xe9d5ff : 0x67e8f9, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._wandSparks.push({ life: 0, sp, vel: new THREE.Vector3() });
    }

    // 8) POOLS DE ESQUIRLAS DE CRISTAL + ONDAS DE CHOQUE
    const shTex = this._texCristalShard();
    this._shards = [];
    for (let i = 0; i < 42; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: shTex, color: 0xffffff, transparent: true,
        depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._shards.push({ life: 0, maxLife: 0.7, sp, vel: new THREE.Vector3(), spin: 0 });
    }
    this._shockRings = [];
    const srGeo = new THREE.RingGeometry(0.10, 0.16, 28);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(
        srGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        }),
      );
      m.visible = false;
      g.rig.add(m);
      this._shockRings.push({ life: 0, maxLife: 0.45, mesh: m });
    }
  }

  _hideScene() {
    if (this._envGroup) this._envGroup.visible = false;
    if (this._wallGroup) this._wallGroup.visible = false;
    if (this._bannerMesh) this._bannerMesh.visible = false;
    if (this._goldBadge) this._goldBadge.visible = false;
    if (this._goldRing) this._goldRing.visible = false;
    if (this._comet) this._comet.grp.visible = false;
    if (this._cometTrail) for (const s of this._cometTrail) { s.life = 0; s.sp.visible = false; }
    if (this._dyeArc) { this._dyeArc.life = 0; this._dyeArc.sp.visible = false; }
    if (this._customVortex) { this._customVortex.grp.visible = false; this._customVortex.t = -1; }
    if (this._beamGrp) { this._beamGrp.visible = false; this._beamState.life = 0; }
    if (this._boltGrp) {
      this._boltGrp.visible = false;
      if (this._bolt) this._bolt.mode = 0;
    }
    for (const t of this._wandTrail || []) { t.life = 0; t.sp.visible = false; }
    for (const f of this._wandFlash || []) { f.life = 0; f.sp.visible = false; }
    if (this._wandRing) { this._wandRing.life = 0; this._wandRing.sp.visible = false; }
    for (const s of this._wandSparks || []) { s.life = 0; s.sp.visible = false; }
    if (this._shards) for (const s of this._shards) { s.life = 0; s.sp.visible = false; }
    if (this._shockRings) for (const r of this._shockRings) { r.life = 0; r.mesh.visible = false; }
  }

  _disposeScene() {
    const g = this.game;
    const kill = (o) => {
      if (!o) return;
      g.rig.remove(o);
      o.traverse((m2) => {
        if (m2.geometry) m2.geometry.dispose();
        if (m2.material) {
          if (m2.material.map && m2.material.map.dispose) m2.material.map.dispose();
          m2.material.dispose();
        }
      });
    };
    kill(this._envGroup); this._envGroup = null;
    if (this._floorTex) { this._floorTex.dispose(); this._floorTex = null; }
    if (this._fondoTex) { this._fondoTex.dispose(); this._fondoTex = null; }
    if (this._wallGroup) { kill(this._wallGroup); this._wallGroup = null; }
    this._wallFrameMats = [];
    if (this._blockGeo) { this._blockGeo.dispose(); this._blockGeo = null; }
    if (this._edgeGeo) { this._edgeGeo.dispose(); this._edgeGeo = null; }
    if (this._bombGeo) { this._bombGeo.dispose(); this._bombGeo = null; }
    if (this._bombRingGeo) { this._bombRingGeo.dispose(); this._bombRingGeo = null; }
    for (const b of this.blocks) {
      b.mat.dispose(); b.edgeMat.dispose(); b.bombPlane.material.dispose(); b.bombRing.material.dispose();
    }
    this.blocks = [];
    kill(this._bannerMesh); this._bannerMesh = null;
    if (this._bannerTex) { this._bannerTex.dispose(); this._bannerTex = null; }
    kill(this._goldBadge); this._goldBadge = null;
    kill(this._goldRing); this._goldRing = null;
    if (this._goldTex) { this._goldTex.dispose(); this._goldTex = null; }
    if (this._comet) { kill(this._comet.grp); this._comet = null; }
    if (this._cometTrail) { for (const s of this._cometTrail) { g.rig.remove(s.sp); s.sp.material.dispose(); } this._cometTrail = []; }
    if (this._dyeArc) { g.rig.remove(this._dyeArc.sp); this._dyeArc.sp.material.dispose(); this._dyeArc = null; }
    if (this._customVortex) { kill(this._customVortex.grp); this._customVortex = null; }
    if (this._beamGrp) { kill(this._beamGrp); this._beamGrp = null; this._beamCoreMat = null; this._beamAuraMat = null; }
    if (this._boltGrp) {
      kill(this._boltGrp); this._boltGrp = null;
      this._boltCore = null; this._boltGlowIn = null; this._boltGlowOut = null;
    }
    if (this._wandTrail) { for (const t of this._wandTrail) { g.rig.remove(t.sp); t.sp.material.dispose(); } this._wandTrail = []; }
    if (this._wandFlash) { for (const f of this._wandFlash) { g.rig.remove(f.sp); f.sp.material.dispose(); } this._wandFlash = []; }
    if (this._wandRing) { g.rig.remove(this._wandRing.sp); this._wandRing.sp.material.dispose(); this._wandRing = null; }
    if (this._wandSparks) { for (const s of this._wandSparks) { g.rig.remove(s.sp); s.sp.material.dispose(); } this._wandSparks = []; }
    if (this._shards) { for (const s of this._shards) { g.rig.remove(s.sp); s.sp.material.dispose(); } this._shards = []; }
    if (this._shardTex) { this._shardTex.dispose(); this._shardTex = null; }
    if (this._shockRings) {
      for (const r of this._shockRings) { g.rig.remove(r.mesh); r.mesh.material.dispose(); }
      if (this._shockRings[0]) this._shockRings[0].mesh.geometry.dispose();
      this._shockRings = [];
    }
  }

  _wandMount(on) {
    const g = this.game;
    if (!g.gunMounts) return;
    const fh = 1 - g.paddleHand;
    const gm = g.gunMounts[fh];
    if (on) {
      if (!POCIMA.barita || !gm) return;
      if (this._wandInHand) return;
      if (!this._gunCoreHidden) this._gunCoreHidden = [];
      for (const ch of gm.children) {
        if (ch.visible) { ch.visible = false; this._gunCoreHidden.push(ch); }
      }
      const root = new THREE.Group();
      const model = POCIMA.barita.clone(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      model.position.set(-center.x, -center.y, -center.z);
      root.add(model);
      const axes = [size.x, size.y, size.z];
      let ai = 0;
      for (let k = 1; k < 3; k++) if (axes[k] > axes[ai]) ai = k;
      const flip = (RECETA.baritaFlip | 0) === 1 ? -1 : 1;
      if (ai === 0) root.rotation.y = flip * Math.PI / 2;
      else if (ai === 1) root.rotation.x = flip * -Math.PI / 2;
      else root.rotation.y = flip * Math.PI;
      root.scale.setScalar(0.36 / Math.max(0.001, axes[ai]));
      gm.add(root);

      // Guía longitudinal + gema en la punta montadas DIRECTAMENTE en gm (cuyo -Z ES la prolongación exacta de la varita)
      const aimGrp = new THREE.Group();
      const aimGeo = new THREE.CylinderGeometry(0.0028, 0.0052, 5.2, 6, 1, true);
      aimGeo.rotateX(Math.PI / 2);
      aimGeo.translate(0, 0, -0.18 - 2.6);
      this._aimMat = new THREE.MeshBasicMaterial({
        color: 0xb89cff, transparent: true, opacity: 0.34,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      this._aimLine = new THREE.Mesh(aimGeo, this._aimMat);
      this._aimLine.frustumCulled = false;
      aimGrp.add(this._aimLine);
      const tipSp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: softTexture(), color: 0xd8b4fe, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.92,
      }));
      tipSp.position.set(0, 0, -0.18);
      tipSp.scale.setScalar(0.085);
      aimGrp.add(tipSp);
      this._tipSp = tipSp;
      gm.add(aimGrp);

      gm.visible = true;
      this._wandInHand = { mount: gm, root, aimGrp, tipSp, fh, len2: 0.18 };
      if (!this._wandFire && g.renderer && g.renderer.xr) {
        this._wandFire = () => this._wandShot();
        try {
          this._wandSrc = g.renderer.xr.getController(fh);
          this._wandSrc.addEventListener('selectstart', this._wandFire);
        } catch (e) { this._wandSrc = null; }
        try {
          this._wandSrc2 = g.renderer.xr.getControllerGrip(fh);
          if (this._wandSrc2 && this._wandSrc2 !== this._wandSrc) {
            this._wandSrc2.addEventListener('selectstart', this._wandFire);
          } else this._wandSrc2 = null;
        } catch (e) { this._wandSrc2 = null; }
      }
    } else {
      for (const key of ['_wandSrc', '_wandSrc2']) {
        if (this[key] && this._wandFire) {
          try { this[key].removeEventListener('selectstart', this._wandFire); } catch (e) { /* */ }
        }
        this[key] = null;
      }
      this._wandFire = null;
      this._trigHeld = false;
      const oldMount = this._wandInHand ? this._wandInHand.mount : gm;
      if (this._aimLine) {
        this._aimLine.geometry.dispose();
        this._aimMat?.dispose();
        this._aimLine = null; this._aimMat = null;
      }
      if (this._tipSp) {
        this._tipSp.material?.dispose();
        this._tipSp = null;
      }
      if (this._wandInHand) {
        if (this._wandInHand.mount) {
          this._wandInHand.mount.remove(this._wandInHand.root);
          if (this._wandInHand.aimGrp) this._wandInHand.mount.remove(this._wandInHand.aimGrp);
        }
        this._wandInHand = null;
      }
      if (oldMount) oldMount.visible = false;
      if (this._gunCoreHidden) {
        for (const ch of this._gunCoreHidden) ch.visible = true;
        this._gunCoreHidden = null;
      }
    }
  }

  _wandSync() {
    const g = this.game;
    if (!g.gunMounts || !g.gunMounts.length) return;
    const fh = 1 - g.paddleHand;
    const gm = g.gunMounts[fh];
    if (this._wandInHand) {
      if (this._wandInHand.mount !== gm) {
        this._wandMount(false);
        this._wandMount(true);
      }
    } else if (!this._wandRetryT || performance.now() >= this._wandRetryT) {
      this._wandMount(true);
      if (!this._wandInHand) this._wandRetryT = performance.now() + 350;
    }

    // Respaldo 3.ª vía: polling directo del botón gatillo en el gamepad XR de la mano libre
    let pressed = false;
    const src = g.sources && g.sources[fh];
    const btn = src && src.gamepad && src.gamepad.buttons && src.gamepad.buttons[0];
    if (btn && (btn.pressed || btn.value > 0.55)) {
      pressed = true;
    } else if (g.renderer && g.renderer.xr && typeof g.renderer.xr.getSession === 'function') {
      try {
        const sess = g.renderer.xr.getSession();
        const inputs = sess && sess.inputSources;
        if (inputs) {
          const padHandSide = g.handOf && g.handOf[g.paddleHand];
          const freeHandSide = g.handOf && g.handOf[fh];
          for (const inp of inputs) {
            if (freeHandSide) {
              if (inp.handedness !== freeHandSide) continue;
            } else if (padHandSide && inp.handedness === padHandSide) {
              continue;
            }
            const ib = inp.gamepad && inp.gamepad.buttons && inp.gamepad.buttons[0];
            if (ib && (ib.pressed || ib.value > 0.55)) { pressed = true; break; }
          }
        }
      } catch (eXR) { /* */ }
    }
    if (pressed && !this._trigHeld && this.phase === 'play') {
      this._wandShot();
    }
    this._trigHeld = pressed;

    // Pulso visual suave de la gema en la punta de la varita
    if (this._tipSp) {
      this._tipSp.scale.setScalar(0.08 + Math.sin(this._haloT * 8) * 0.014);
    }
  }

  _toRigSpace(posW, dirW) {
    const g = this.game;
    const rig = g && g.rig;
    if (!rig) return { pos: posW, dir: dirW };
    rig.updateMatrixWorld(true);
    rig.worldToLocal(posW);
    rig.getWorldQuaternion(this._qTmp).invert();
    dirW.applyQuaternion(this._qTmp).normalize();
    return { pos: posW, dir: dirW };
  }

  _wandRay() {
    const g = this.game;
    const w = this._wandInHand;
    if (!w || !w.mount) return null;
    w.mount.updateMatrixWorld(true);
    const len = w.len2 || 0.18;
    this._wandPos.set(0, 0, -len);
    this._wandTail.set(0, 0, len);
    w.mount.localToWorld(this._wandPos);
    w.mount.localToWorld(this._wandTail);
    if (g && g.rig) {
      g.rig.updateMatrixWorld(true);
      g.rig.worldToLocal(this._wandPos);
      g.rig.worldToLocal(this._wandTail);
    }
    this._wandDir.subVectors(this._wandPos, this._wandTail);
    if (this._wandDir.lengthSq() < 1e-8) return null;
    this._wandDir.normalize();
    return { pos: this._wandPos, dir: this._wandDir };
  }

  _mountRay() {
    const g = this.game;
    if (!g.gunMounts) return null;
    const gm = g.gunMounts[1 - g.paddleHand];
    if (!gm) return null;
    gm.updateMatrixWorld(true);
    this._wandPos.set(0, 0, -0.18);
    this._wandTail.set(0, 0, 0.18);
    gm.localToWorld(this._wandPos);
    gm.localToWorld(this._wandTail);
    if (g.rig) {
      g.rig.updateMatrixWorld(true);
      g.rig.worldToLocal(this._wandPos);
      g.rig.worldToLocal(this._wandTail);
    }
    this._wandDir.subVectors(this._wandPos, this._wandTail);
    if (this._wandDir.lengthSq() < 1e-8) return null;
    this._wandDir.normalize();
    return { pos: this._wandPos, dir: this._wandDir };
  }

  _cameraRay() {
    const g = this.game;
    try {
      const cam = g.camera;
      if (!cam) return null;
      this._wandPos.setFromMatrixPosition(cam.matrixWorld);
      cam.getWorldDirection(this._wandDir).normalize();
      return this._toRigSpace(this._wandPos, this._wandDir);
    } catch (e) { return null; }
  }

  _ocultaSala() {
    const g = this.game;
    if (g && g.roomGroup) {
      g.roomGroup.visible = false;
      for (const k of g.roomGroup.children) if (k.visible) k.visible = false;
    }
    const c = this.ctrl;
    if (!c) return;
    if (c.map && c.map.group && c.map.group.visible) c.map.group.visible = false;
    const rv = c.rival;
    if (rv) {
      if (rv.sprite && rv.sprite.visible) rv.sprite.visible = false;
      if (rv.gift && rv.gift.visible) rv.gift.visible = false;
      if (rv.stars && rv.stars.visible) rv.stars.visible = false;
    }
    if (c.rankPanel && c.rankPanel.group && c.rankPanel.group.visible) c.rankPanel.group.visible = false;
    if (c.cartel && c.cartel.group && c.cartel.group.visible) c.cartel.group.visible = false;
    if (c.powerSign && c.powerSign.group && c.powerSign.group.visible) c.powerSign.group.visible = false;
    if (c.trophyGroup && c.trophyGroup.visible) c.trophyGroup.visible = false;
  }

  start() {
    if (!this._cPlazo && (!CRISTAL.ready() || !POCIMA.ready())) {
      this._cGen = (this._cGen || 0) + 1;
      const gen = this._cGen;
      const t0 = performance.now();
      const waitFn = () => {
        if (gen !== this._cGen) return;
        if ((CRISTAL.ready() && POCIMA.ready()) || performance.now() - t0 > 10000) {
          this._cPlazo = !(CRISTAL.ready() && POCIMA.ready());
          this.start();
        } else setTimeout(waitFn, 120);
      };
      waitFn();
      return;
    }
    this._cPlazo = false;
    super.start();
    // Evitar flash de la sala de 6 paredes durante la intro de 0.6 s
    const g = this.game;
    if (g.aiPaddleMesh) g.aiPaddleMesh.visible = true;
    if (this._envGroup) this._envGroup.visible = true;
    if (g.roomGroup) {
      if (!this._roomOn) {
        this._roomOn = [];
        this._roomOff = [];
        for (const k of g.roomGroup.children) (k.visible ? this._roomOn : this._roomOff).push(k);
      }
      g.roomGroup.visible = false;
      for (const k of g.roomGroup.children) k.visible = false;
    }
    this._ocultaSala();
  }

  reenter() {
    if (!this.active) return;
    super.reenter();
    const g = this.game;
    if (g.aiPaddleMesh) g.aiPaddleMesh.visible = true;
    g.tableGroup.visible = true;
    for (const m of this._netParts || []) m.visible = true;
    if (g.roomGroup) {
      g.roomGroup.visible = false;
      for (const k of g.roomGroup.children) if (k.visible) k.visible = false;
    }
    this._ocultaSala();
  }

  _startPlayExtra() {
    const g = this.game;
    this.time = this.L.timeStart || 180;
    this.score = 0;
    this.fallos = 0;
    this.ballColorIdx = -1;
    this._whiteCharge = 0;
    this._ballCharged = false;
    this._clearTimeBlock();
    this._timeBlockCd = 14.0;
    this._timeBonuses = 0;
    this.aliveCount = 9;
    this.shatteredCount = 0;
    this.bombBlock = null;
    this._bombT = 0;
    this._bombCd = 0;
    this._bombShows = 0;
    this._bombChainQueue = [];
    this._bombChainT = 0;
    this._cometCd = 1.8;
    this._cometLastCol = -1;
    this._wizCastT = 0;
    this._wizPose = 'idle';
    this._wizPoseT = 0;
    this._wizReturned = false;
    this._wizPassT = 0;
    this._passedGap = false;
    this._shieldPulse = 0;
    this._wandCd = 0;
    this._lostCd = 0;
    this._hold = false;
    this._waiting = true;
    this.spawnCd = 0.4;
    this._hasPrevBall = false;

    // Barajar 3 azules + 3 verdes + 3 rojas para los 9 bloques
    const bag = [0, 0, 0, 1, 1, 1, 2, 2, 2];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const t = bag[i]; bag[i] = bag[j]; bag[j] = t;
    }
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      b.colorIdx = bag[i];
      b.state = 1;
      b.alive = true;
      b.isBomb = false;
      b.hitFlash = 0;
      b.recoilZ = 0;
      b.cd = 0;
      const colInfo = CRISTAL_COLORS[b.colorIdx];
      b.mat.map = CRISTAL.estados[0] || this._fallbackCristalTex(1);
      b.mat.color.setHex(colInfo.hex);
      b.mat.emissive.setHex(colInfo.em);
      b.mat.emissiveIntensity = 0.42;
      b.mat.needsUpdate = true;
      b.edgeMat.color.setHex(colInfo.hex);
      b.edgeMat.opacity = 0.78;
      b.bombPlane.visible = false;
      b.bombRing.visible = false;
      b.grp.visible = true;
      b.grp.position.copy(b.pos);
    }

    // Activar el rival WIZARD 3D REAL del partido (g._avatGlb + g.ai)
    g.rules.oppLabel = 'wizard';
    g.rules.validBounce = false;
    g.rules.lastHitter = null;
    if (g.aiPaddleMesh) g.aiPaddleMesh.visible = true;
    try { if (typeof g.applyAISkill === 'function') g.applyAISkill(); } catch (eAI) { /* */ }
    try { if (g.ai && typeof g.ai.reset === 'function') g.ai.reset(); } catch (eAR) { /* */ }

    // Mostrar escena oscura + mesa + red + muro + banner (SIN la sala de 6 paredes)
    if (this._envGroup) this._envGroup.visible = true;
    if (this._wallGroup) this._wallGroup.visible = true;
    if (this._bannerMesh) this._bannerMesh.visible = true;
    if (this.hudGroup) this.hudGroup.visible = false;
    if (this._vortex) this._vortex.grp.visible = false;

    g.tableGroup.visible = true;
    for (const m of this._netParts || []) m.visible = true;
    g.ball.ignoreNet = false;
    if (g.roomGroup) {
      if (!this._roomOn) {
        this._roomOn = [];
        this._roomOff = [];
        for (const k of g.roomGroup.children) (k.visible ? this._roomOn : this._roomOff).push(k);
      }
      g.roomGroup.visible = false;
      for (const k of g.roomGroup.children) k.visible = false;
    }
    g.champDecorHidden = true;
    this._ocultaSala();
    this._wandMount(true);
    this._applyBallColor();
    this._flashBanner(tx('cristal_start'), '#ffd257', 2.8);
    this._bannerDirty = true;
  }

  stop() {
    this._cGen = (this._cGen || 0) + 1;
    this._wandMount(false);
    super.stop();
    const g = this.game;
    if (g.rules) g.rules.validBounce = false;
    if (g.roomGroup) {
      g.roomGroup.visible = true;
      if (this._roomOn) {
        for (const k of this._roomOn) k.visible = true;
        for (const k of g.roomGroup.children) if (!this._roomOff.includes(k)) k.visible = true;
        this._roomOn = null; this._roomOff = null;
      }
    }
    g.champDecorHidden = false;
    const c = this.ctrl;
    if (c) {
      if (c.rival && c.rival.sprite) c.rival.sprite.visible = true;
      if (c.rankPanel && c.rankPanel.group) c.rankPanel.group.visible = true;
      if (c.map && c.map.group) { c.map.group.visible = true; if (c.map.refresh) c.map.refresh(); }
    }
  }

  step(dt) {
    if (this.active && this.inited && this.sinSalaPrevia) this._ocultaSala();
    super.step(dt);
    if (this.active && this.inited && this.sinSalaPrevia) this._ocultaSala();
  }

  trigger() {
    if (this.phase === 'intro') this.phaseT = 0;
    else if (this.phase === 'cierre') this.phaseT = Math.min(this.phaseT, 0.5);
    else if (this.phase === 'play') this._wandShot();
  }

  _ballColor() { return this.ballColorIdx >= 0 ? CRISTAL_COLORS[this.ballColorIdx].hex : 0xffffff; }
  _ballEmissive() { return this.ballColorIdx >= 0 ? CRISTAL_COLORS[this.ballColorIdx].em : 0x222230; }
  _trailColor() { return this._ballColor(); }

  _applyBallColor() {
    const g = this.game;
    const m = g.ballMesh;
    if (m && m.material) {
      m.material.color.setHex(this._ballColor());
      if (m.material.emissive) {
        m.material.emissive.setHex(this._ballCharged ? 0xffd257 : this._ballEmissive());
        m.material.emissiveIntensity = this._ballCharged ? 1.15 : (this.ballColorIdx >= 0 ? 0.55 : 0.14);
      }
    }
    this._bannerDirty = true;
  }

  _spawnBall() {
    const g = this.game;
    this.ballColorIdx = -1; // Al perderse/empezar, vuelve a blanco neutro
    this._whiteCharge = 0;
    this._ballCharged = false;
    this._applyBallColor();
    this._wizReturned = false;
    this._wizPassT = 0;
    this._passedGap = false;
    if (g.rules) g.rules.validBounce = false;
    const px = 0;
    const pz = SC.tableNearZ - 0.38;
    const py = SC.topY + 0.14;
    this._spawnPos = this._spawnPos || new THREE.Vector3();
    this._spawnPos.set(px, py, pz);
    const v = this._customVortex;
    if (v) {
      v.grp.position.set(px, SC.topY + 0.04, pz);
      v.t = 0;
      v.delay = 0.24;
      v.grp.visible = true;
    }
    g.ball.vel.set(0, 0, 0);
    g.ball.spin.set(0, 0, 0);
    g.ball.pos.copy(this._spawnPos);
    if (g.ball.__exPrev) g.ball.__exPrev.copy(g.ball.pos);
    g.ballMesh.visible = false;
    this._waiting = true;
    this.spawnCd = 1e9;
    this._hasPrevBall = false;
  }

  _vortexStep(dt) {
    const v = this._customVortex;
    if (!v || v.t < 0) return;
    const g = this.game;
    v.t += dt;
    v.disc.rotation.z += dt * 4.2;
    const k = Math.min(1, v.t / 0.24);
    v.disc.material.opacity = k * 0.96;
    v.glow.material.opacity = k * 0.72;
    if (v.delay > 0) {
      v.delay -= dt;
      if (v.delay <= 0) {
        g.ball.pos.set(this._spawnPos.x, SC.topY + DIMS.ballRadius, this._spawnPos.z);
        g.ball.vel.set(0, 0, 0);
        this._hold = true;
        this._holdT = 0;
        this._hasPrevBall = false;
        g.ballMesh.visible = true;
        g.ballMesh.position.copy(g.ball.pos);
        v.delay = -1;
        this._waiting = false;
        this._applyBallColor();
        g.audio.playOsc(520, 1180, 0.14, 'sine', 0.14, 0);
        if (g.renderer.xr.isPresenting) g.haptic(g.ballHand, 0.25, 60);
      }
    }
    if (v.t > 0.65) {
      const fade = Math.max(0, 1 - (v.t - 0.65) / 0.3);
      v.disc.material.opacity = fade * 0.96;
      v.glow.material.opacity = fade * 0.72;
      if (v.t > 0.95) { v.grp.visible = false; v.t = -1; }
    }
  }

  _sndGlassHit(match, shatter, hitX = 0) {
    const g = this.game;
    const pan = Math.max(-0.85, Math.min(0.85, (hitX || 0) * 0.65));
    try {
      const au = g.audio;
      if (!au) return;
      if (typeof au.kick === 'function') au.kick();
      const ctx = au.ctx;
      const destFn = (p) => (typeof au.panNode === 'function' ? au.panNode(p) : au.master);
      if (ctx && au.master) {
        const t0 = ctx.currentTime;
        const playTone = (f0, f1, delay, dur, type, vol, p) => {
          const dest = destFn(p);
          if (!dest) return;
          const osc = ctx.createOscillator();
          const gn = ctx.createGain();
          const ts = t0 + delay;
          osc.type = type;
          osc.frequency.setValueAtTime(Math.max(40, f0), ts);
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), ts + dur);
          gn.gain.setValueAtTime(0.0001, ts);
          gn.gain.linearRampToValueAtTime(Math.max(0.001, vol), ts + 0.002);
          gn.gain.exponentialRampToValueAtTime(0.0001, ts + dur);
          osc.connect(gn); gn.connect(dest);
          osc.start(ts); osc.stop(ts + dur + 0.02);
          osc.onended = () => { try { gn.disconnect(); osc.disconnect(); } catch { /* */ } };
        };
        const playBurst = (delay, dur, fFreq, q, fType, vol, p) => {
          if (!au.noiseBuffer) return;
          const dest = destFn(p);
          if (!dest) return;
          const src = ctx.createBufferSource();
          src.buffer = au.noiseBuffer;
          const flt = ctx.createBiquadFilter();
          flt.type = fType;
          flt.frequency.value = fFreq;
          flt.Q.value = q;
          const gn = ctx.createGain();
          const ts = t0 + delay;
          gn.gain.setValueAtTime(Math.max(0.001, vol), ts);
          gn.gain.exponentialRampToValueAtTime(0.0001, ts + dur);
          src.connect(flt); flt.connect(gn); gn.connect(dest);
          src.start(ts); src.stop(ts + dur + 0.02);
          src.onended = () => { try { flt.disconnect(); gn.disconnect(); src.disconnect(); } catch { /* */ } };
        };

        if (shatter) {
          // Estallido cristalino principal
          playBurst(0, 0.24, 3400, 1.1, 'bandpass', 0.55, pan);
          playBurst(0, 0.18, 5800, 0.8, 'highpass', 0.45, pan);
          playTone(1750, 920, 0, 0.12, 'triangle', 0.36, pan);
          // 11 tintineos reales de esquirlas cayendo en estéreo
          for (let k = 0; k < 11; k++) {
            const dly = 0.025 + k * 0.032 + Math.random() * 0.024;
            const f0 = 2200 + Math.random() * 4700;
            const f1 = f0 * (0.78 + Math.random() * 0.14);
            const dur = 0.055 + Math.random() * 0.095;
            const vol = Math.max(0.10, 0.30 - k * 0.018);
            const pk = Math.max(-0.9, Math.min(0.9, pan + (Math.random() - 0.5) * 0.9));
            playTone(f0, f1, dly, dur, k % 3 === 0 ? 'triangle' : 'sine', vol, pk);
          }
        } else if (match) {
          // Impacto + agrietado cristalino
          playTone(2120, 1980, 0, 0.15, 'sine', 0.42, pan);
          playTone(3410, 3190, 0, 0.11, 'sine', 0.30, pan);
          playTone(5150, 4880, 0, 0.075, 'triangle', 0.22, pan);
          playBurst(0.015, 0.045, 5400, 3.2, 'bandpass', 0.36, pan);
          playBurst(0.048, 0.045, 6500, 3.2, 'bandpass', 0.34, pan);
          playBurst(0.085, 0.050, 7400, 3.0, 'bandpass', 0.28, pan);
          playTone(4300, 3100, 0.02, 0.06, 'sine', 0.22, pan);
        } else {
          // Toque limpio sobre bloque de cristal (sin romper)
          playTone(2380, 2290, 0, 0.14, 'sine', 0.38, pan);
          playTone(3690, 3550, 0, 0.10, 'sine', 0.28, pan);
          playTone(5420, 5200, 0, 0.075, 'triangle', 0.18, pan);
          playBurst(0, 0.032, 4600, 1.0, 'highpass', 0.34, pan);
        }
        return;
      }
      // Respaldo si no hubiera AudioContext directo
      if (shatter) {
        au.playNoise(0.24, 3400, 1.1, 0.50, pan);
        au.playOsc(3200, 1400, 0.14, 'sine', 0.34, pan);
      } else if (match) {
        au.playOsc(2120, 1800, 0.12, 'sine', 0.36, pan);
        au.playNoise(0.08, 5600, 2.5, 0.32, pan);
      } else {
        au.playOsc(2380, 2200, 0.10, 'sine', 0.32, pan);
      }
    } catch (e) { /* audio nunca rompe la prueba */ }
  }

  _spawnShards(pos, colorHex, count = 16) {
    let left = count;
    for (const s of this._shards) {
      if (s.life > 0 || left <= 0) continue;
      left--;
      s.maxLife = 0.55 + Math.random() * 0.35;
      s.life = s.maxLife;
      s.sp.visible = true;
      s.sp.material.color.setHex(colorHex);
      s.sp.material.opacity = 1;
      s.sp.material.rotation = Math.random() * 6.28;
      s.sp.position.set(
        pos.x + (Math.random() - 0.5) * 0.36,
        pos.y + (Math.random() - 0.5) * 0.28,
        pos.z + (Math.random() - 0.5) * 0.12,
      );
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 1.9;
      s.vel.set(Math.cos(ang) * spd, 1.0 + Math.random() * 1.8, (Math.random() - 0.3) * 2.2);
      s.spin = (Math.random() - 0.5) * 16;
      s.sp.scale.setScalar(0.065 + Math.random() * 0.055);
    }
  }

  _spawnShock(pos, colorHex, scale = 1.0) {
    for (const r of this._shockRings) {
      if (r.life > 0) continue;
      r.maxLife = 0.42;
      r.life = r.maxLife;
      r.mesh.visible = true;
      r.mesh.position.set(pos.x, pos.y, pos.z + 0.08);
      r.mesh.material.color.setHex(colorHex);
      r.mesh.material.opacity = 0.92;
      r.mesh.scale.setScalar(0.45 * scale);
      return;
    }
  }

  _flashBanner(msg, col, dur) {
    this._bannerFlash = msg;
    this._bannerFlashCol = col || '#ffd257';
    this._bannerFlashT = dur || 1.8;
    this._bannerDirty = true;
  }

  _texGoldClock() {
    const cv = magiaCanvas(256, 256);
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(28, 18, 4, 0.86)';
    c.beginPath(); c.arc(128, 128, 108, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ffd257';
    c.lineWidth = 14;
    c.stroke();
    c.strokeStyle = '#fff3b0';
    c.lineWidth = 4;
    c.beginPath(); c.arc(128, 128, 92, 0, Math.PI * 2); c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffe066';
    c.font = '900 72px system-ui, sans-serif';
    c.fillText('+15', 128, 118);
    c.fillStyle = '#fff8dc';
    c.font = '800 32px system-ui, sans-serif';
    c.fillText('SEG', 128, 174);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _clearTimeBlock() {
    this._timeBlock = null;
    this._timeBlockT = 0;
    if (this._goldBadge) this._goldBadge.visible = false;
    if (this._goldRing) this._goldRing.visible = false;
  }

  _timeBlockStep(dt) {
    const maxBonuses = this.L.timeBonusMax || 4;
    if (this.aliveCount <= 0 || this.ballColorIdx !== -1 || this._timeBonuses >= maxBonuses) {
      if (this._timeBlock) this._clearTimeBlock();
      return;
    }
    if (this._timeBlock) {
      const b = this._timeBlock;
      if (!b.alive || b.isBomb) { this._clearTimeBlock(); return; }
      this._timeBlockT -= dt;
      if (this._goldBadge) {
        this._goldBadge.visible = true;
        this._goldBadge.position.set(b.pos.x, b.pos.y, b.pos.z + b.d * 0.5 + 0.016);
        this._goldBadge.scale.setScalar(0.95 + Math.sin(this._haloT * 8) * 0.06);
      }
      if (this._goldRing) {
        this._goldRing.visible = true;
        this._goldRing.position.set(b.pos.x, b.pos.y, b.pos.z + b.d * 0.5 + 0.012);
        this._goldRing.scale.setScalar(1.0 + Math.sin(this._haloT * 10) * 0.12);
      }
      if (this._timeBlockT <= 0) {
        this._clearTimeBlock();
        this._timeBlockCd = this.L.timeBlockEvery || 18.0;
      }
      return;
    }
    if (this._timeBlockCd > 0) {
      this._timeBlockCd -= dt;
      if (this._timeBlockCd <= 0) {
        const cands = this.blocks.filter((bl) => bl.alive && !bl.isBomb);
        if (cands.length > 0) {
          this._timeBlock = cands[(Math.random() * cands.length) | 0];
          this._timeBlockT = this.L.timeBlockDur || 6.5;
          this._flashBanner(tx('cristal_time_on'), '#ffd257', 2.4);
          try {
            this.game.audio.playOsc(880, 1320, 0.16, 'sine', 0.15, 0);
            this.game.audio.playOsc(1320, 1760, 0.14, 'triangle', 0.11, 0.08);
          } catch (eTB) { /* */ }
        }
      }
    }
  }

  _paintBanner() {
    const c = this._bannerCv.getContext('2d');
    const W = 768, H = 468;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(12,10,28,0.92)';
    const urgent = this.time <= (this.L.alertAt || 20);
    c.strokeStyle = urgent ? '#ff6b6b' : 'rgba(148,118,255,0.82)';
    c.lineWidth = 8;
    this._roundRect(c, 10, 10, W - 20, H - 20, 34);
    c.fill(); c.stroke();

    // Cabecera: reloj grande + bloques restantes
    const mm = Math.floor(Math.max(0, this.time) / 60);
    const ss = Math.floor(Math.max(0, this.time) % 60);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = urgent ? '#ff7b7b' : '#ffffff';
    c.font = '900 98px system-ui, sans-serif';
    c.fillText(`${mm}:${String(ss).padStart(2, '0')}`, 48, 92);

    c.textAlign = 'right';
    c.fillStyle = '#cbd5e1';
    c.font = '800 54px system-ui, sans-serif';
    c.fillText(`${this.aliveCount}/9`, W - 48, 92);

    // Separador sutil
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.fillRect(42, 152, W - 84, 3);

    // Fila 2: bloques vivos por color
    const counts = [0, 0, 0];
    for (const b of this.blocks) if (b.alive) counts[b.colorIdx]++;
    c.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const px = 174 + i * 210;
      c.fillStyle = CRISTAL_COLORS[i].css;
      c.beginPath(); c.arc(px, 212, 34, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 3; c.stroke();
      c.fillStyle = '#ffffff';
      c.font = '900 42px system-ui, sans-serif';
      c.fillText(String(counts[i]), px, 214);
    }

    // Fila 3: estado de la bola + ×2 (cargada) o 3 puntos de resonancia (blanca)
    const bCol = this.ballColorIdx >= 0 ? CRISTAL_COLORS[this.ballColorIdx] : null;
    c.fillStyle = bCol ? bCol.css : '#ffffff';
    c.beginPath(); c.arc(96, 314, 30, 0, Math.PI * 2); c.fill();
    c.strokeStyle = this._ballCharged ? '#ffd257' : 'rgba(255,255,255,0.9)';
    c.lineWidth = this._ballCharged ? 7 : 3;
    c.stroke();
    c.textAlign = 'left';
    c.fillStyle = bCol ? bCol.css : '#f1f5f9';
    c.font = '900 42px system-ui, sans-serif';
    const bLabel = bCol ? (TL === 'en' ? bCol.en : bCol.es) : (TL === 'en' ? 'WHITE' : 'BLANCA');
    c.fillText(bLabel, 148, 316);

    if (this._ballCharged) {
      c.fillStyle = '#ffd257';
      this._roundRect(c, W - 208, 282, 160, 64, 18);
      c.fill();
      c.textAlign = 'center';
      c.fillStyle = '#1f1200';
      c.font = '900 42px system-ui, sans-serif';
      c.fillText('×2', W - 128, 315);
    } else if (this.ballColorIdx === -1) {
      const need = this.L.whiteResonanceHits || 3;
      for (let i = 0; i < need; i++) {
        const dx = W - 64 - (need - 1 - i) * 52;
        c.beginPath(); c.arc(dx, 314, 16, 0, Math.PI * 2);
        c.fillStyle = i < this._whiteCharge ? '#d8b4fe' : 'rgba(255,255,255,0.18)';
        c.fill();
        c.strokeStyle = '#d8b4fe'; c.lineWidth = 3; c.stroke();
      }
    }

    // Pie: aviso dinámico legible
    c.fillStyle = 'rgba(255,255,255,0.08)';
    this._roundRect(c, 32, 374, W - 64, 64, 16);
    c.fill();
    if (this._bannerFlashT > 0 && this._bannerFlash) {
      c.textAlign = 'center';
      c.fillStyle = this._bannerFlashCol;
      c.font = '800 28px system-ui, sans-serif';
      c.fillText(this._bannerFlash.slice(0, 42), W * 0.5, 407);
    }
    this._bannerTex.needsUpdate = true;
    this._bannerDirty = false;
  }

  /** Reflexión elástica física real contra el muro/barrera (cero trayectorias dirigidas). */
  _reflectWall(hitPos, restitution = 0.80) {
    const g = this.game;
    g.ball.pos.z = hitPos.z + 0.005;
    g.ball.vel.z = Math.abs(g.ball.vel.z) * restitution;
    g.ball.vel.x *= 0.94;
    g.ball.vel.y *= 0.94;
    g.ball.spin.multiplyScalar(0.68);
    this._wizReturned = false;
    this._passedGap = false;
    if (g.rules) g.rules.validBounce = false;
  }

  _hitBlock(b, hitPos) {
    const g = this.game;
    if (!b.alive || b.cd > 0) return;
    const impactSpeed = g.ball.vel.length();
    b.cd = 0.22;
    b.recoilZ = -0.06;
    b.hitFlash = 0.26;

    // 1) BLOQUE BOMBA: ¡CUALQUIER bola detona la reacción en cadena!
    if (b.isBomb) {
      this._triggerBombChain(b);
      return;
    }

    // 2) BOLA BLANCA sobre BLOQUE DORADO (+15 s)
    if (this.ballColorIdx === -1 && this._timeBlock === b) {
      this.time += (this.L.timeBonusSec || 15);
      this._timeBonuses++;
      this.score += 120;
      this._clearTimeBlock();
      this._timeBlockCd = this.L.timeBlockEvery || 18.0;
      this._spawnShards(hitPos, 0xffd257, 14);
      this._spawnShock(hitPos, 0xffd257, 1.1);
      try {
        g.audio.playOsc(784, 1568, 0.16, 'sine', 0.18, 0);
        g.audio.playOsc(1046, 2092, 0.18, 'triangle', 0.14, 0.06);
      } catch (eT) { /* */ }
      try { if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.55, 85); } catch (eH) { /* */ }
      this._flashBanner(tx('cristal_time_get'), '#ffd257', 2.2);
      this._bannerDirty = true;
      this._reflectWall(hitPos, 0.80);
      return;
    }

    // 3) ABSORCIÓN POR SMASH con BOLA BLANCA: roba el color del bloque y lo agrieta
    if (this.ballColorIdx === -1 && impactSpeed >= (this.L.whiteSmashSpeed || 7.2)) {
      const colInfo = CRISTAL_COLORS[b.colorIdx];
      this.ballColorIdx = b.colorIdx;
      this._whiteCharge = 0;
      this._ballCharged = false;
      this._applyBallColor();
      if (b.state < (this.L.blockStates || 5)) {
        b.state++;
        b.mat.map = CRISTAL.estados[b.state - 1] || this._fallbackCristalTex(b.state);
        b.mat.needsUpdate = true;
        this.score += this.L.pointsCrack || 60;
      }
      this._sndGlassHit(true, false, hitPos ? hitPos.x : b.pos.x);
      this._spawnShards(hitPos, colInfo.hex, 12);
      this._spawnShock(hitPos, colInfo.hex, 0.95);
      try { if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.65, 95); } catch (eH) { /* */ }
      this._flashBanner(tx('cristal_smash_abs'), colInfo.css, 2.0);
      this._bannerDirty = true;
      this._reflectWall(hitPos, 0.80);
      return;
    }

    // 4) COLOR CORRECTO (con daño ×2 si la bola está cargada por cometa repetido)
    if (this.ballColorIdx === b.colorIdx) {
      const colInfo = CRISTAL_COLORS[b.colorIdx];
      const dmg = this._ballCharged ? 2 : 1;
      if (this._ballCharged) {
        this._ballCharged = false;
        this._applyBallColor();
      }
      const maxSt = this.L.blockStates || 5;
      if (b.state + dmg <= maxSt) {
        b.state += dmg;
        b.mat.map = CRISTAL.estados[b.state - 1] || this._fallbackCristalTex(b.state);
        b.mat.needsUpdate = true;
        this.score += dmg * (this.L.pointsCrack || 60);
        this._sndGlassHit(true, false, hitPos ? hitPos.x : b.pos.x);
        this._spawnShards(hitPos, dmg === 2 ? 0xffd257 : colInfo.hex, dmg === 2 ? 12 : 7);
        this._spawnShock(hitPos, dmg === 2 ? 0xffd257 : colInfo.hex, dmg === 2 ? 1.05 : 0.72);
        if (dmg === 2) this._flashBanner(tx('cristal_hit_x2'), '#ffd257', 1.4);
        if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, dmg === 2 ? 0.65 : 0.45, dmg === 2 ? 95 : 70);
        this._reflectWall(hitPos, 0.80);
        this._bannerDirty = true;
      } else {
        // Estado 5 superado -> ¡AÑICOS! La bola puede atravesar el hueco hacia Wizard
        b.alive = false;
        b.grp.visible = false;
        this._passedGap = true;
        this.aliveCount--;
        this.shatteredCount++;
        this.score += this.L.pointsShatter || 180;
        this._sndGlassHit(true, true, b.pos.x);
        this._spawnShards(b.pos, colInfo.hex, 18);
        this._spawnShock(b.pos, colInfo.hex, 1.25);
        if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.72, 120);
        this._wizPose = 'angry';
        this._wizPoseT = 1.4;
        try { this.ctrl._playEnfado(); } catch (e) { /* */ }
        this._flashBanner(tx('cristal_shatter'), colInfo.css, 1.5);
        if (this.aliveCount <= 0) {
          this._finish(true);
          return;
        }
        // Si bajamos a <= 3 bloques y aún no había bomba programada, armarla
        if (this.aliveCount <= (this.L.bombMaxAlive || 3) && !this.bombBlock && this._bombCd <= 0) {
          this._bombCd = this.L.bombFirstDelay || 3.5;
        }
      }
      return;
    }

    // 5) RESONANCIA DE BOLA BLANCA: 3 toques invocan o ralentizan un cometa
    if (this.ballColorIdx === -1) {
      const need = this.L.whiteResonanceHits || 3;
      this._whiteCharge++;
      try { g.audio.playOsc(580 + this._whiteCharge * 190, 920 + this._whiteCharge * 190, 0.10, 'sine', 0.14, 0); } catch (eR) { /* */ }
      this._spawnShards(hitPos, 0xd8b4fe, 5);
      if (this._whiteCharge >= need) {
        this._whiteCharge = 0;
        if (this._comet && this._comet.active) {
          this._comet.slowT = 2.6;
          this._flashBanner(tx('cristal_res_slow'), '#38e8ff', 2.0);
          try { g.audio.playOsc(980, 460, 0.24, 'triangle', 0.16, 0); } catch (eS) { /* */ }
        } else {
          this._spawnComet();
          this._cometCd = this.L.cometEvery || 3.8;
          this._flashBanner(tx('cristal_res_spawn'), '#d8b4fe', 2.0);
        }
      }
      this._bannerDirty = true;
    }

    // 6) COLOR NEUTRO (BLANCA) O INCORRECTO: rebota con sonido reconocible de cristal sin dañar
    this._sndGlassHit(false, false, hitPos ? hitPos.x : b.pos.x);
    this._spawnShock(hitPos, this.ballColorIdx === -1 ? 0xd8b4fe : 0xffffff, 0.45);
    if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.25, 45);
    this._reflectWall(hitPos, 0.80);
  }

  _triggerBombChain(hitBlock) {
    const g = this.game;
    this.phase = 'cierre';
    this.phaseT = 2.6;
    this._clearBombOverlay();
    this.score += this.L.pointsBomb || 500;
    this._flashBanner(tx('cristal_bomb_boom'), '#ff922b', 2.4);
    this._wizPose = 'angry';
    this._wizPoseT = 2.5;
    try {
      g.audio.playNoise(0.55, 220, 0.7, 0.26, 0);
      g.audio.playOsc(140, 42, 0.45, 'sawtooth', 0.24, 0);
    } catch (e) { /* */ }
    if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.95, 220);

    // Detonar bloque bomba inmediatamente + encolar todos los demás bloques vivos
    this._shatterBlockSilent(hitBlock, 0xffaa33);
    this._bombChainQueue = this.blocks.filter((bl) => bl.alive);
    this._bombChainT = 0.16;
  }

  _shatterBlockSilent(b, overrideHex) {
    b.alive = false;
    b.grp.visible = false;
    this.aliveCount = Math.max(0, this.aliveCount - 1);
    this.shatteredCount++;
    const colHex = overrideHex || CRISTAL_COLORS[b.colorIdx].hex;
    this._spawnShards(b.pos, colHex, 16);
    this._spawnShock(b.pos, colHex, 1.4);
    this._sndGlassHit(true, true, b.pos.x);
  }

  _cierreStep(dt) {
    if (this._bombChainQueue.length > 0) {
      this._bombChainT -= dt;
      if (this._bombChainT <= 0) {
        this._bombChainT = 0.20;
        const next = this._bombChainQueue.shift();
        if (next && next.alive) {
          this._shatterBlockSilent(next);
          this._bannerDirty = true;
        }
      }
      return;
    }
    this.phaseT -= dt;
    if (this.phaseT <= 0) {
      this._finish(true);
    }
  }

  _clearBombOverlay() {
    if (this.bombBlock) {
      this.bombBlock.isBomb = false;
      this.bombBlock.bombPlane.visible = false;
      this.bombBlock.bombRing.visible = false;
      this.bombBlock = null;
    }
    this._bombT = 0;
  }

  _bombStep(dt) {
    const maxAlive = this.L.bombMaxAlive || 3;
    if (this.aliveCount <= 0 || this.aliveCount > maxAlive) {
      if (this.bombBlock) this._clearBombOverlay();
      return;
    }
    if (this.bombBlock) {
      if (!this.bombBlock.alive) { this._clearBombOverlay(); return; }
      this._bombT -= dt;
      const pulse = 1.0 + Math.sin(this._haloT * 10) * 0.10;
      this.bombBlock.bombRing.scale.setScalar(pulse);
      this.bombBlock.bombPlane.scale.setScalar(0.96 + Math.sin(this._haloT * 8) * 0.05);
      if (this._bombT <= 0) {
        this._clearBombOverlay();
        this._bombCd = this.L.bombRetryDelay || 9.0;
      }
      return;
    }
    if (this._bombCd > 0) {
      this._bombCd -= dt;
      if (this._bombCd <= 0) {
        const alive = this.blocks.filter((bl) => bl.alive);
        if (alive.length > 0 && alive.length <= maxAlive) {
          const pick = alive[(Math.random() * alive.length) | 0];
          pick.isBomb = true;
          pick.bombPlane.visible = true;
          pick.bombRing.visible = true;
          this.bombBlock = pick;
          this._bombT = this.L.bombDur || 10.0;
          this._bombShows++;
          this._flashBanner(tx('cristal_bomb_on'), '#ff922b', 3.0);
          this.game.audio.playOsc(760, 1140, 0.18, 'triangle', 0.16, 0);
        }
      }
    }
  }

  _spawnComet() {
    if (!this._comet) return;
    const aliveCols = [];
    for (let i = 0; i < 3; i++) {
      if (this.blocks.some((b) => b.alive && b.colorIdx === i)) aliveCols.push(i);
    }
    if (aliveCols.length === 0) return;
    let pool = aliveCols;
    if (pool.length > 1) pool = pool.filter((c) => c !== this._cometLastCol);
    const colIdx = pool[(Math.random() * pool.length) | 0];
    this._cometLastCol = colIdx;
    const cInfo = CRISTAL_COLORS[colIdx];
    const cm = this._comet;
    cm.colorIdx = colIdx;
    cm.active = true;
    cm.t = 0;
    cm.dur = this.L.cometDur || 4.2;
    cm.slowT = 0;
    cm.dir = Math.random() < 0.5 ? 1 : -1;
    cm.baseY = 2.68 + Math.random() * 0.36;
    cm.amp = 0.12 + Math.random() * 0.08;
    cm.z = this.wallZ - 1.35;
    cm.mat.map = CRISTAL.magia[colIdx] || this._fallbackRuneTex(cInfo.css);
    cm.mat.needsUpdate = true;
    cm.glow.material.color.setHex(cInfo.hex);
    cm.grp.visible = true;
    this.game.audio.playOsc(880 + colIdx * 180, 1320 + colIdx * 180, 0.12, 'sine', 0.08, 0);
  }

  _cometStep(dt) {
    const cm = this._comet;
    if (!cm) return;
    if (!cm.active) {
      this._cometCd -= dt;
      if (this._cometCd <= 0) {
        this._cometCd = (this.L.cometEvery || 3.8) + (Math.random() - 0.5) * 0.8;
        this._spawnComet();
      }
      return;
    }
    if (cm.slowT > 0) {
      cm.slowT = Math.max(0, cm.slowT - dt);
      cm.t += dt * 0.45;
      cm.glow.material.color.setHex(0x67e8f9);
    } else {
      cm.t += dt;
      cm.glow.material.color.setHex(CRISTAL_COLORS[cm.colorIdx].hex);
    }
    const u = cm.t / cm.dur;
    if (u >= 1) {
      cm.active = false;
      cm.grp.visible = false;
      return;
    }
    const x = cm.dir * (-2.95 + u * 5.90);
    const y = cm.baseY + Math.sin(u * Math.PI * 2.0) * cm.amp;
    cm.pos.set(x, y, cm.z);
    cm.grp.position.copy(cm.pos);
    cm.mesh.rotation.z += dt * 2.6 * cm.dir;
    cm.glow.scale.setScalar(0.92 + Math.sin(this._haloT * 9) * 0.08);

    // Estela de estrellitas tipo cometa
    this._cometTrailT -= dt;
    if (this._cometTrailT <= 0) {
      this._cometTrailT = 0.045;
      const cInfo = CRISTAL_COLORS[cm.colorIdx];
      for (const s of this._cometTrail) {
        if (s.life > 0) continue;
        s.maxLife = 0.45 + Math.random() * 0.25;
        s.life = s.maxLife;
        s.sp.visible = true;
        s.sp.material.color.setHex(cInfo.hex);
        s.sp.material.opacity = 0.95;
        s.sp.material.rotation = Math.random() * 6.28;
        s.sp.position.set(
          x + (Math.random() - 0.5) * 0.16,
          y + (Math.random() - 0.5) * 0.16,
          cm.z - 0.02,
        );
        s.vx = -cm.dir * (0.2 + Math.random() * 0.35);
        s.vy = (Math.random() - 0.5) * 0.3;
        s.sp.scale.setScalar(0.11 + Math.random() * 0.08);
        break;
      }
    }
  }

  _holdStep(dt, pads, evs) {
    const g = this.game;
    let hit = false;
    for (const e of evs) { if (e.type === 'paddle') { hit = true; break; } }
    if (hit) {
      this._hold = false;
      this._passedGap = false;
      if (g.rules) { g.rules.validBounce = false; g.rules.lastHitter = 'player'; }
      try { g.audio.paddle(0, 0.85); } catch (e) { /* */ }
      if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.42, 75);
      return;
    }
    this._holdT += dt;
    const H = this.L.holdHeight || 0.52;
    const gAbs = DIMS.gravity < 0 ? -DIMS.gravity : DIMS.gravity;
    const T2 = 2 * Math.sqrt(2 * H / Math.max(0.5, gAbs));
    const p = (this._holdT % T2) / T2;
    g.ball.pos.set(this._spawnPos.x, SC.topY + DIMS.ballRadius + 4 * H * p * (1 - p), this._spawnPos.z);
    g.ball.vel.set(0, (4 * H * (1 - 2 * p)) / T2, 0);
    g.ball.spin.multiplyScalar(Math.max(0, 1 - dt * 2));
  }

  _wandShot() {
    const g = this.game;
    if (!this.active || this.phase !== 'play' || this._wandCd > 0) return false;
    const ray = (this._wandInHand && this._wandRay()) || this._mountRay() || this._cameraRay();
    if (!ray) return false;
    this._wandCd = 0.32;
    try {
      g.audio.playOsc(1580, 320, 0.20, 'sawtooth', 0.22, 0);
      g.audio.playOsc(2480, 1020, 0.14, 'sine', 0.17, 0.02);
      g.audio.playOsc(1320, 1980, 0.12, 'triangle', 0.12, 0.04);
      g.audio.playNoise(0.14, 2100, 1.1, 0.14, 0);
    } catch (e) { /* audio nunca bloquea el disparo */ }

    // Determinar color del haz (color del cometa si la mira pasa cerca)
    let beamColor = 0x9b5cff;
    let beamLen = 7.8;
    if (this._comet && this._comet.active) {
      const toC = this._vA.subVectors(this._comet.pos, ray.pos);
      const pr = toC.dot(ray.dir);
      if (pr > 0.1 && pr < 9.0) {
        const cl = this._vB.copy(ray.pos).addScaledVector(ray.dir, pr);
        const rLock = (this.L.cometHitR || 0.38) + 0.16;
        if (cl.distanceToSquared(this._comet.pos) <= rLock * rLock) {
          beamColor = CRISTAL_COLORS[this._comet.colorIdx].hex;
          beamLen = pr;
        }
      }
    }

    // HAZ/RAYO MÁGICO INSTANTÁNEO desde la punta de la varita
    if (this._beamGrp && this._beamCoreMat && this._beamAuraMat) {
      this._wandEnd.copy(ray.pos).addScaledVector(ray.dir, beamLen);
      this._wandMid.addVectors(ray.pos, this._wandEnd).multiplyScalar(0.5);
      this._wandQ.setFromUnitVectors(this._wandUp, ray.dir);
      this._beamGrp.position.copy(this._wandMid);
      this._beamGrp.quaternion.copy(this._wandQ);
      this._beamGrp.scale.set(1, beamLen, 1);
      this._beamAuraMat.color.setHex(beamColor);
      this._beamCoreMat.opacity = 0.98;
      this._beamAuraMat.opacity = 0.78;
      this._beamGrp.visible = true;
      this._beamState.life = this._beamState.maxLife;
      this._beamState.len = beamLen;
    }

    // FOGONAZO grande en la punta de la varita (2 capas: blanca + violeta/cometa)
    for (let i = 0; i < this._wandFlash.length; i++) {
      const f = this._wandFlash[i];
      f.life = 0.22;
      f.sp.visible = true;
      f.sp.position.copy(ray.pos);
      if (i === 1) f.sp.material.color.setHex(beamColor);
      f.sp.material.opacity = 1.0;
      f.sp.scale.setScalar(f.s0 * 0.58);
    }
    // Anillo expansivo en la boca de la varita
    if (this._wandRing) {
      this._wandRing.life = 0.28;
      this._wandRing.big = 0.95;
      this._wandRing.sp.visible = true;
      this._wandRing.sp.position.copy(ray.pos);
      this._wandRing.sp.material.color.setHex(beamColor);
      this._wandRing.sp.material.opacity = 0.95;
      this._wandRing.sp.scale.setScalar(0.14);
    }
    // 6 chispas disparadas hacia delante desde la punta
    let burst = 6;
    for (const s of this._wandSparks) {
      if (s.life > 0 || burst <= 0) continue;
      burst--;
      s.life = 0.26 + Math.random() * 0.16;
      s.sp.visible = true;
      s.sp.position.copy(ray.pos);
      s.sp.material.color.setHex(burst % 2 === 0 ? 0xffffff : beamColor);
      s.sp.material.opacity = 0.98;
      s.sp.scale.setScalar(0.07 + Math.random() * 0.04);
      s.vel.copy(ray.dir).multiplyScalar(2.4 + Math.random() * 2.2);
      s.vel.x += (Math.random() - 0.5) * 1.4;
      s.vel.y += (Math.random() - 0.5) * 1.4;
      s.vel.z += (Math.random() - 0.5) * 1.4;
    }
    try { if (g.renderer.xr.isPresenting) g.haptic(1 - g.paddleHand, 0.45, 70); } catch (eH) { /* */ }

    // Proyectil cometa viajero de alta velocidad
    this._bolt.mode = 1;
    this._bolt.t = 0;
    this._bolt.dist = 0;
    this._bolt.hit = false;
    this._bolt.pos.copy(ray.pos);
    this._bolt.prev.copy(ray.pos);
    this._bolt.dir.copy(ray.dir).normalize();
    if (this._boltGlowOut) this._boltGlowOut.material.color.setHex(beamColor);
    if (this._boltGrp) {
      this._boltGrp.visible = true;
      this._boltGrp.position.copy(ray.pos);
    }
    this._boltTrailT = 0;
    return true;
  }

  _boltStep(dt) {
    const b = this._bolt;
    if (!b) return;
    // Haz mágico instantáneo decae suave con flash de ancho
    if (this._beamState && this._beamState.life > 0 && this._beamGrp) {
      this._beamState.life -= dt;
      const u = Math.max(0, this._beamState.life / this._beamState.maxLife);
      if (this._beamCoreMat) this._beamCoreMat.opacity = u * 0.98;
      if (this._beamAuraMat) this._beamAuraMat.opacity = u * 0.78;
      const wScale = 0.4 + u * 1.1;
      this._beamGrp.scale.set(wScale, this._beamState.len, wScale);
      if (this._beamState.life <= 0) this._beamGrp.visible = false;
    }
    // Estela, fogonazo, anillo y chispas avanzan siempre
    for (const tr of this._wandTrail) {
      if (tr.life <= 0) continue;
      tr.life -= dt;
      tr.sp.scale.multiplyScalar(1 - dt * 1.5);
      tr.sp.material.opacity = Math.max(0, tr.life / tr.T) * 0.92;
      if (tr.life <= 0) tr.sp.visible = false;
    }
    for (const f of this._wandFlash) {
      if (f.life <= 0) continue;
      f.life -= dt;
      f.sp.scale.multiplyScalar(1 + dt * 8.5);
      f.sp.material.opacity = Math.max(0, f.life / 0.22) * 0.98;
      if (f.life <= 0) f.sp.visible = false;
    }
    if (this._wandRing && this._wandRing.life > 0) {
      const R = this._wandRing;
      R.life -= dt;
      R.sp.scale.multiplyScalar(1 + dt * (R.big || 1) * 7.5);
      R.sp.material.opacity = Math.max(0, R.life / 0.36) * 0.95;
      if (R.life <= 0) R.sp.visible = false;
    }
    for (const s of this._wandSparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vel.y -= 5.8 * dt;
      s.sp.position.addScaledVector(s.vel, dt);
      s.sp.scale.multiplyScalar(1 - dt * 0.75);
      s.sp.material.opacity = Math.max(0, s.life / 0.48);
      if (s.life <= 0) s.sp.visible = false;
    }
    if (b.mode !== 1) return;

    b.t += dt;
    b.prev.copy(b.pos);
    const step = Math.min(b.speed * dt, 1.4);
    b.pos.addScaledVector(b.dir, step);
    b.dist += step;
    if (this._boltGrp) this._boltGrp.position.copy(b.pos);
    const puls = 0.85 + Math.sin(b.t * 48) * 0.15;
    if (this._boltGlowIn) {
      this._boltGlowIn.material.opacity = 0.98 * puls;
      this._boltGlowIn.scale.setScalar(0.24 + Math.min(0.26, b.t * 0.45));
    }
    if (this._boltGlowOut) {
      this._boltGlowOut.material.opacity = 0.84 * puls;
      this._boltGlowOut.scale.setScalar(0.58 + Math.min(0.55, b.t * 0.95));
    }
    this._boltTrailT += dt;
    if (this._boltTrailT > 0.010) {
      this._boltTrailT = 0;
      for (const tr of this._wandTrail) {
        if (tr.life > 0) continue;
        tr.life = tr.T;
        tr.sp.visible = true;
        tr.sp.position.set(
          b.pos.x + (Math.random() - 0.5) * 0.05,
          b.pos.y + (Math.random() - 0.5) * 0.05,
          b.pos.z + (Math.random() - 0.5) * 0.05,
        );
        tr.sp.scale.setScalar(0.14 + Math.random() * 0.07);
        tr.sp.material.opacity = 0.95;
        tr.sp.material.rotation = Math.random() * 6.28;
        break;
      }
    }

    // Impacto continuo segmento-esfera contra el cometa activo
    let hitComet = false;
    if (this._comet && this._comet.active) {
      const rHit = (this.L.cometHitR || 0.38) + 0.10;
      if (this._segDistSqToPoint(b.prev, b.pos, this._comet.pos) <= rHit * rHit) {
        hitComet = true;
      }
    }
    if (hitComet || b.dist > 9.5) {
      const P = hitComet ? this._comet.pos : b.pos;
      const colHex = hitComet ? CRISTAL_COLORS[this._comet.colorIdx].hex : 0xc4b5fd;
      b.mode = 0;
      if (this._boltGrp) this._boltGrp.visible = false;
      if (this._wandRing) {
        this._wandRing.life = 0.36;
        this._wandRing.big = hitComet ? 1.9 : 0.85;
        this._wandRing.sp.visible = true;
        this._wandRing.sp.position.copy(P);
        this._wandRing.sp.material.color.setHex(colHex);
        this._wandRing.sp.material.opacity = 0.98;
        this._wandRing.sp.scale.setScalar(0.24);
      }
      let spawned = 0;
      const targetSparks = hitComet ? 16 : 8;
      for (const s of this._wandSparks) {
        if (spawned >= targetSparks) break;
        spawned++;
        s.life = 0.34 + Math.random() * 0.22;
        s.sp.visible = true;
        s.sp.position.copy(P);
        s.sp.material.color.setHex(spawned % 4 === 0 ? 0xffffff : colHex);
        s.sp.material.opacity = 0.98;
        s.sp.scale.setScalar(0.08 + Math.random() * 0.05);
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 2.6;
        s.vel.set(Math.cos(ang) * spd, 0.9 + Math.random() * 2.0, (Math.random() - 0.5) * 2.0);
      }
      if (hitComet) this._hitComet();
    }
  }

  _hitComet() {
    const cm = this._comet;
    if (!cm || !cm.active) return;
    const colIdx = cm.colorIdx;
    const cInfo = CRISTAL_COLORS[colIdx];
    const g = this.game;
    cm.active = false;
    cm.grp.visible = false;
    this._spawnShards(cm.pos, cInfo.hex, 12);
    this._spawnShock(cm.pos, cInfo.hex, 1.0);
    g.audio.playOsc(660, 1480, 0.18, 'sine', 0.18, 0);
    g.audio.playOsc(990, 1960, 0.16, 'triangle', 0.14, 0.04);
    if (g.renderer.xr.isPresenting) g.haptic(1 - g.paddleHand, 0.45, 75);

    const sameCol = (this.ballColorIdx === colIdx);
    this.ballColorIdx = colIdx;
    this._whiteCharge = 0;
    if (sameCol) {
      this._ballCharged = true;
      try { g.audio.playOsc(1320, 2240, 0.18, 'sine', 0.17, 0.06); } catch (eC) { /* */ }
      this._flashBanner(tx('cristal_charged'), '#ffd257', 2.2);
    } else {
      this._ballCharged = false;
      this._flashBanner(tx(cInfo.msg), cInfo.css, 2.0);
    }
    this._applyBallColor();
    if (this._dyeArc) {
      this._dyeArc.life = 0.24;
      this._dyeArc.from.copy(cm.pos);
      this._dyeArc.to.copy(g.ballMesh.visible ? g.ball.pos : this._spawnPos || g.ball.pos);
      this._dyeArc.colorIdx = colIdx;
      this._dyeArc.sp.material.color.setHex(cInfo.hex);
      this._dyeArc.sp.visible = true;
    }
  }

  /** Llamado desde el núcleo cuando el WIZARD 3D REAL (OpponentAI) golpea la bola.
   *  Conserva la física real del golpeo (velocidad, arco y spin). Solo corrige x/y
   *  manteniendo vel.z si la parábola impactaría un bloque cerrado desde atrás. */
  onRivalHit(ball) {
    const g = this.game;
    if (g.rules) { g.rules.validBounce = false; g.rules.lastHitter = 'ai'; }
    this._wizReturned = true;
    this._wizPassT = 0;

    const openGaps = this.blocks.filter((b) => !b.alive);
    if (openGaps.length === 0) return;

    const gAbs = Math.abs(DIMS.gravity || -9.81);
    const vz = Math.max(0.5, ball.vel.z);
    const tWall = (this.wallZ - ball.pos.z) / vz;
    if (tWall > 0.02) {
      const xWall = ball.pos.x + ball.vel.x * tWall;
      const yWall = ball.pos.y + ball.vel.y * tWall - 0.5 * gAbs * tWall * tWall;
      const rPad = DIMS.ballRadius * 0.25;
      let throughOpen = false;
      for (const b of openGaps) {
        if (Math.abs(xWall - b.pos.x) <= b.w * 0.5 - rPad &&
            Math.abs(yWall - b.pos.y) <= b.h * 0.5 - rPad) {
          throughOpen = true;
          break;
        }
      }
      if (!throughOpen) {
        // Hueco abierto más cercano al punto real por donde pasaría la bola
        let gap = openGaps[0];
        let bestD = (gap.pos.x - xWall) ** 2 + (gap.pos.y - yWall) ** 2;
        for (let i = 1; i < openGaps.length; i++) {
          const d = (openGaps[i].pos.x - xWall) ** 2 + (openGaps[i].pos.y - yWall) ** 2;
          if (d < bestD) { bestD = d; gap = openGaps[i]; }
        }
        ball.vel.x = (gap.pos.x - ball.pos.x) / tWall;
        ball.vel.y = (gap.pos.y - ball.pos.y + 0.5 * gAbs * tWall * tWall) / tWall;
      }
    }
    g.audio.playOsc(520, 280, 0.12, 'triangle', 0.14, 0);
  }

  _playStep(dt) {
    const g = this.game;
    this._haloT += dt;
    this._wandSync();
    if (this._wandCd > 0) this._wandCd -= dt;
    if (this._bannerFlashT > 0) {
      this._bannerFlashT -= dt;
      if (this._bannerFlashT <= 0) this._bannerDirty = true;
    }

    const prevSec = this._lastSec;
    if (this._clockStep(dt)) return;
    if (this._lastSec !== prevSec) this._bannerDirty = true;

    if (this._motes && this._motePh) {
      const attr = this._motes.geometry.getAttribute('position');
      for (let i = 0; i < this._motePh.length; i++) {
        attr.array[i * 3 + 1] += Math.sin(this._haloT * 0.7 + this._motePh[i]) * dt * 0.06;
      }
      attr.needsUpdate = true;
    }

    this._cometStep(dt);
    this._timeBlockStep(dt);
    this._bombStep(dt);
    this._boltStep(dt);

    // Resaltar línea guía de la barita si apunta cerca del cometa
    if (this._aimMat && this._comet) {
      let lock = false;
      if (this._comet.active && this._wandInHand) {
        const ray = this._wandRay();
        if (ray) {
          const toC = this._vA.subVectors(this._comet.pos, ray.pos);
          const pr = toC.dot(ray.dir);
          if (pr > 0.1) {
            const cl = this._vB.copy(ray.pos).addScaledVector(ray.dir, pr);
            if (cl.distanceToSquared(this._comet.pos) < 0.45 * 0.45) lock = true;
          }
        }
      }
      this._aimMat.opacity = lock ? 0.82 : 0.30;
      const aimHex = lock && this._comet.active ? CRISTAL_COLORS[this._comet.colorIdx].hex : 0xb89cff;
      this._aimMat.color.setHex(aimHex);
      if (this._tipSp) this._tipSp.material.color.setHex(lock ? aimHex : 0xd8b4fe);
    }

    // Pulso del marco perimetral de la barrera arcana al rebotar
    if (this._shieldPulse > 0) {
      this._shieldPulse = Math.max(0, this._shieldPulse - dt);
      const op = 0.38 + (this._shieldPulse / 0.28) * 0.56;
      for (const fm of this._wallFrameMats) fm.opacity = op;
    }

    // Cooldowns y retroceso visual de los bloques
    for (const b of this.blocks) {
      if (b.cd > 0) b.cd -= dt;
      if (b.recoilZ < 0) {
        b.recoilZ = Math.min(0, b.recoilZ + dt * 0.35);
        b.grp.position.z = b.pos.z + b.recoilZ;
      }
      if (b.hitFlash > 0) {
        b.hitFlash -= dt;
        const cInfo = CRISTAL_COLORS[b.colorIdx];
        b.edgeMat.color.setHex(b.hitFlash > 0 ? 0xffffff : cInfo.hex);
        b.mat.emissiveIntensity = b.hitFlash > 0 ? 1.15 : 0.42;
      }
    }

    this._vortexStep(dt);

    if (this._waiting) {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0) this._spawnBall();
    } else {
      const ps = g.controllerPaddles && g.controllerPaddles[g.paddleHand];
      const pads = (g.renderer.xr.isPresenting && ps && ps.active) ? [ps] : [];
      const evs = g.events;
      evs.length = 0;
      if (!this._hold) {
        this._prevBallPos.copy(g.ball.pos);
        this._hasPrevBall = true;
      }
      stepPhysics(dt, g.ball, pads, evs, null);
      // Mantener el barrido anti-túnel de OpponentAI sincronizado durante la prueba
      const pbAI = g._prevBallForAI || (g._prevBallForAI = new THREE.Vector3());
      pbAI.copy(this._prevBallPos);
      if (this._hold) {
        this._holdStep(dt, pads, evs);
      } else {
        for (const e of evs) {
          if (e.type === 'paddle') {
            this._wizReturned = false;
            this._wizPassT = 0;
            this._passedGap = false;
            if (g.rules) { g.rules.validBounce = false; g.rules.lastHitter = 'player'; }
            try { g.audio.paddle(0, e.speed || 1); } catch (er) { /* */ }
            if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.42, 65);
          } else if (e.type === 'table') {
            try { g.audio.tableBounce(0, Math.min(1, (e.speed || 1) / 5)); } catch (er) { /* */ }
            // Bote real en el campo de Wizard tras cruzar un hueco → habilita devolución de OpponentAI
            if (g.ball.pos.z < DIMS.tableCenterZ && g.rules) {
              g.rules.validBounce = true;
            }
          }
        }
        // Si cruzó un hueco y llega alta/larga hacia la zona de golpeo de Wizard sin botar, permitirle devolverla
        if (this._passedGap && g.ball.vel.z < 0 && g.ball.pos.z < DIMS.tableCenterZ - DIMS.tableHalfLength * 0.55) {
          if (g.rules) g.rules.validBounce = true;
        }

        // Barrera arcana impenetrable: solo cruza por el hueco de un bloque destruido (!b.alive)
        if (g.ball.vel.z < 0 && this._hasPrevBall) {
          const halfD = (this.L.blockD || 0.14) * 0.5 + DIMS.ballRadius;
          const zFace = this.wallZ + halfD;
          const gap = this.L.blockGap || 0.025;
          const hitPt = this._vA;
          let crossed = this._segHitPlaneZ(this._prevBallPos, g.ball.pos, zFace, hitPt);
          if (!crossed && !this._passedGap && g.ball.pos.z < zFace) {
            hitPt.set(g.ball.pos.x, g.ball.pos.y, zFace);
            crossed = true;
          }
          if (crossed && !this._passedGap) {
            let hitAlive = false;
            for (const b of this.blocks) {
              if (!b.alive) continue;
              const dx = Math.abs(hitPt.x - b.pos.x);
              const dy = Math.abs(hitPt.y - b.pos.y);
              if (dx <= (b.w + gap) * 0.5 + 0.004 && dy <= (b.h + gap) * 0.5 + 0.004) {
                this._hitBlock(b, hitPt);
                hitAlive = true;
                break;
              }
            }
            if (!hitAlive) {
              let throughOpenGap = false;
              for (const b of this.blocks) {
                if (b.alive) continue;
                const dx = Math.abs(hitPt.x - b.pos.x);
                const dy = Math.abs(hitPt.y - b.pos.y);
                if (dx <= b.w * 0.5 - DIMS.ballRadius * 0.15 &&
                    dy <= b.h * 0.5 - DIMS.ballRadius * 0.15) {
                  throughOpenGap = true;
                  break;
                }
              }
              if (throughOpenGap) {
                this._passedGap = true;
              } else {
                // Rebote físico elástico en barrera arcana exterior / junta intacta
                try {
                  g.audio.playOsc(980, 560, 0.08, 'sine', 0.13, 0);
                  g.audio.playOsc(1520, 1180, 0.05, 'triangle', 0.08, 0.01);
                } catch (eBar) { /* */ }
                this._spawnShock(hitPt, 0xa78bfa, 0.7);
                this._spawnShards(hitPt, 0xc4b5fd, 6);
                this._shieldPulse = 0.28;
                if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.22, 40);
                this._reflectWall(hitPt, 0.76);
              }
            }
          }
        }

        // Guardia anti-túnel solo si la bola NO cruzó un hueco real (sin teletransporte trasero artificial)
        if (g.ball.vel.z < 0 && !this._passedGap && g.ball.pos.z < this.wallZ) {
          this._vA.set(g.ball.pos.x, g.ball.pos.y, this.wallZ + (this.L.blockD || 0.14) * 0.5 + DIMS.ballRadius);
          this._reflectWall(this._vA, 0.76);
        }

        if (this._lostCd > 0) this._lostCd -= dt;
        const wasWizReturn = this._wizReturned;
        if (this._checkLost(dt) && wasWizReturn) {
          try { this.ctrl._playLaugh(); } catch (e) { /* */ }
        }
      }
      g.ballMesh.position.copy(g.ball.pos);
    }

    this._trailStep(dt);
    if (this._bannerDirty) this._paintBanner();
  }

  _fxStepExtra(dt) {
    // Estela de estrellitas del cometa
    for (const s of this._cometTrail) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.sp.visible = false; continue; }
      const f = s.life / s.maxLife;
      s.sp.position.x += s.vx * dt;
      s.sp.position.y += s.vy * dt;
      s.sp.material.opacity = f;
      s.sp.scale.multiplyScalar(1 - dt * 1.1);
    }
    // Arco de tinte hacia la bola
    if (this._dyeArc && this._dyeArc.life > 0) {
      this._dyeArc.life -= dt;
      const k = 1 - Math.max(0, this._dyeArc.life) / 0.24;
      this._dyeArc.sp.position.lerpVectors(this._dyeArc.from, this._dyeArc.to, k);
      this._dyeArc.sp.position.y += Math.sin(k * Math.PI) * 0.35;
      this._dyeArc.sp.material.opacity = 1 - k * 0.3;
      if (this._dyeArc.life <= 0) this._dyeArc.sp.visible = false;
    }
    // Esquirlas de cristal 3D
    for (const s of this._shards) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.sp.visible = false; continue; }
      s.vel.y -= 6.5 * dt;
      s.sp.position.addScaledVector(s.vel, dt);
      s.sp.material.rotation += s.spin * dt;
      s.sp.material.opacity = s.life / s.maxLife;
    }
    // Ondas de choque
    for (const r of this._shockRings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) { r.mesh.visible = false; continue; }
      const k = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(0.5 + k * 2.8);
      r.mesh.material.opacity = (1 - k) * 0.85;
    }
  }

  _resetStats() {
    this.score = 0;
    this.fallos = 0;
  }

  _onLost() {
    this.fallos++;
    this._wizReturned = false;
  }

  _collide() { /* física 100 % pura de partido — sin bote mínimo ni corredor heredado de PruebaMagia */ }
  _extraCollide() { /* colisión principal resuelta por segmento continuo en _playStep */ }

  _resultRes(win) {
    if (win) {
      const stars = this.time >= 60 ? 3 : this.time >= 20 ? 2 : 1;
      return {
        title: tx('cristal_win'),
        sub: tx('win_score', { n: this.score | 0 }),
        foot: tx('win_sub'),
        stars,
        col: '#38d9ff',
        firstTrophy: false,
      };
    }
    return {
      title: tx('cristal_lose'),
      sub: tx('orb_retry'),
      foot: tx('lose_sub'),
      stars: 0,
      col: '#ff6b6b',
      firstTrophy: false,
    };
  }

  _rankExtra() {
    return { shattered: this.shatteredCount | 0, bombShows: this._bombShows | 0, left: Math.round(this.time) };
  }
}

/* ============================================================================
 *  WizardController — orquestador del campeonato (v2.60): entrada, salida,
 *  ranking persistente, estados del mago, TROFEO, mesa temática y la cola
 *  hacia el nivel. SIN itinerario de partidas: el campeonato ES el nivel.
 *  ============================================================================ */
const WIZARD_SFX_KIND = {
  present: 'present', laughing: 'laugh', crazy: 'crazy', hungry: 'angry',
  surprised: 'surprised', defeated: 'sad', loosing: 'sad', picando: 'taunt',
  victory: 'victory', panic: 'panic',
};

class WizardController {
  constructor(mod, game, manifest) {
    this.mod = mod;
    this.game = game;
    this.manifest = manifest;
    this.active = false;
    this.inited = false;
    this.t = 0;
    this.state = 'idle';
    this._transient = 0;
    this.round = 1;
    // v2.70 · CAMINO DE 6 PASOS (arquitectura de 5 etapas + trofeo, idéntica
    // a La Locura): 0 duelo WIZARD Nv.1 · 1 PRUEBA «LA RECETA DEL GRIMORIO»
    // · 2 duelo WIZARD Nv.2 (×1,22) · 3 PRUEBA «LA BOLA LOCA SE ESCAPA»
    // · 4 duelo WIZARD Nv.3 JEFE (×1,5) · 5 campeón (Varita Dorada).
    this.pruebaQueued = false;   // MAGIA2: victoria de duelo pendiente de derivar a la PRUEBA
    this._replay = null;         // v2.96: rejugada en curso ({stage, round, play})
    this._pruebaDelay = 0;
    this.streakP = 0;
    this.streakAi = 0;
    this._lastTotal = 0;
    this._rivalOn = false;       // el WIZARD en persona (sólo DUELOS)
    this.duelWins = 0;           // victorias de DUELO (mérito del ranking mundial)
    // v2.71 · SUPERPODERES del WIZARD en duelos (motor de dos fases del
    // CLOWN: aviso «SUPERPODER» + efecto). Estado en el constructor.
    this._powerT = 0;            // s restantes del efecto activo
    this._powerCd = 8;           // s de cooldown al entrar en el duelo
    this._powerKind = '';        // 'crazyball' | 'portals'
    this._lastPower = '';
    this._pendingPower = null;   // cfg del poder armado (fase de aviso)
    this._pendT = 0;
    this._rallyFired = false;    // máximo 1 poder por rallye
    this._toward = false;        // flanco: la bola acaba de venir hacia ti
    this._ballFx = null;         // respaldo de DIMS/malla de la BOLA LOCA
    this._locaPh = 0;            // v2.72: fase del vaivén errático
    this._locaJx = 0;            // ráfaga aleatoria vigente…
    this._locaJt = 0;            // …y su contador
    this._tpCd = 0;              // v2.72: anti-bucle del teletransporte
    this._tablePortals = null;   // los DOS portales de mesa (build())
    // ranking persistente (NAMESPACE PROPIO — nunca pisa pp_arcade_*)
    let rank = [], wins = 0, streak = 0, best = 0;
    try {
      rank = JSON.parse(localStorage.getItem(this.storageKey('rank')) || '[]');
      if (!Array.isArray(rank)) rank = [];
      wins = parseInt(localStorage.getItem(this.storageKey('wins')) || '0', 10) || 0;
      streak = parseInt(localStorage.getItem(this.storageKey('streak')) || '0', 10) || 0;
      best = parseInt(localStorage.getItem(this.storageKey('best')) || '0', 10) || 0;
    } catch (e) { /* */ }
    this.rank = rank; this.wins = wins; this.streak = streak; this.best = best;
    let duelWins = 0;
    try { duelWins = parseInt(localStorage.getItem(this.storageKey('duelwins')) || '0', 10) || 0; } catch (e) { /* */ }
    this.duelWins = duelWins;
    let stage = 0;
    try { stage = parseInt(localStorage.getItem(this.storageKey('stage')) || '0', 10) || 0; } catch (e) { /* */ }
    this.stage = stage;
    let trophy = false;
    try { trophy = localStorage.getItem(this.storageKey('trophy')) === '1'; } catch (e) { /* */ }
    this.trophy = trophy;
    // MAGIA2 · fase 337: las DOS pruebas sustituyen al orbe (sale de Magia).
    // Instancias PEREZOSAS: se crean al entrar la primera vez y se conservan
    // (máximo 2 — pools pre-creados, presupuesto Quest), dispose() al salir.
    this._pruebas = { receta: null, escape: null };
    this.level = null;           // la PRUEBA activa (interfaz común PruebaMagia)
    this.loadLaugh();
  }

  storageKey(k) { return 'pp_champ_magia_' + k; }

  /** v2.70 · Nivel del WIZARD según la etapa del camino (como el CLOWN):
   *  etapa 0 → Nv.1 · etapas 2–3 → Nv.2 · etapas 4+ → Nv.3 (JEFE). */
  wizardLevel() {
    if (this.stage >= 4) return 2;
    if (this.stage >= 2) return 1;
    return 0;
  }

  /** v2.66: REINICIO de registros del campeonato (pedido desde Opciones
   *  del menú). Borra rank/wins/streak/best/stage/trophy de localStorage y
   *  resetea el estado VIVO (la próxima ronda ya cuenta desde cero). */
  resetRecords() {
    for (const k of ['rank', 'wins', 'streak', 'best', 'stage', 'trophy', 'duelwins']) {
      try { localStorage.removeItem(this.storageKey(k)); } catch (e) { /* */ }
    }
    this.rank = []; this.wins = 0; this.streak = 0; this.best = 0;
    this.stage = 0; this.trophy = false; this.duelWins = 0;
    this._replay = null;   // v2.96: fuera rejugadas colgadas
    try { if (this.rankPanel) this.rankPanel.refresh(); } catch (e) { /* */ }
    try { if (this.map) this.map.refresh(); } catch (e2) { /* */ }   // v2.96
  }

  /* ----------------------------- voz del mago ------------------------------ */
  voice(state) {
    const g = this.game;
    if (!g.audio || !g.audio.ctx) return;
    const kind = WIZARD_SFX_KIND[state] || state;
    if ((kind === 'laugh' || kind === 'crazy') && this._playLaugh()) return;
    if (kind === 'angry' && this._playEnfado()) return;   // AUD334: enfado por ARCHIVO
    if (!g.audio.playOsc) return;
    const O = (f1, f2, d, vol, dl, type) => {
      try { g.audio.playOsc(f1, f2, d, type || 'sine', vol, dl); } catch (e) { /* */ }
    };
    switch (kind) {
      case 'present': O(523, 523, 0.14, 0.12, 0); O(659, 659, 0.14, 0.12, 0.15); O(784, 988, 0.3, 0.12, 0.3); break;
      case 'crazy': for (let i = 0; i < 6; i++) O(500 + (i % 2) * 300, 1200, 0.07, 0.1, i * 0.08, 'triangle'); break;
      case 'angry': O(180, 120, 0.4, 0.16, 0, 'sawtooth'); O(150, 110, 0.3, 0.12, 0.3, 'sawtooth'); break;
      case 'surprised': O(660, 1180, 0.22, 0.14, 0); break;
      case 'sad': O(520, 260, 0.5, 0.12, 0, 'triangle'); break;
      case 'taunt': for (let i = 0; i < 3; i++) O(740, 980, 0.08, 0.1, i * 0.12); break;
      case 'victory': O(523, 523, 0.12, 0.12, 0); O(659, 659, 0.12, 0.12, 0.13); O(784, 784, 0.12, 0.12, 0.26); O(1046, 1046, 0.3, 0.12, 0.39); break;
      case 'panic': O(880, 620, 0.14, 0.15, 0, 'square'); O(880, 620, 0.14, 0.15, 0.22, 'square'); break;
      case 'powerup': O(240, 980, 0.55, 0.16, 0, 'triangle'); O(980, 1400, 0.3, 0.1, 0.5); break;
    }
  }

  /* v3.6.2-SDK2 · motor SFX del SDK de campeonatos (una instancia por
   * controlador, cache propia; assets relativos a ESTE módulo). */
  __sfxSDK() {
    if (!this.__sdkSfx) this.__sdkSfx = createSfx(import.meta.url, () => this.game);
    return this.__sdkSfx;
  }

  /* v3.6.2-SDK2 (FASE 4): la risa del mago la reproduce el SDK de
   * campeonatos (cache + lección v2.125 + silencio del arcade respetado,
   * como el orbital y La Locura). El anti-spam de 3,2 s se conserva aquí;
   * el panNode(0) del núcleo era paneo centrado (sin efecto audible) y el
   * motor canónico añade la regla de silencio de la familia. */
  loadLaugh() {
    try { this.__sfxSDK().precarga('risas.mp3'); } catch (e) { /* */ }
  }

  /** v3.16.0-AUD18 · REPASO 2/N — la risa del mago por el SDK con el
   *  mecanismo PEND (v1.5.2) BIEN usado: los guards que había aquí
   *  (ctx.state !== 'running' → return y sin buffer → return) ANULABAN el
   *  pend del SDK — una risa pedida con el contexto dormido o en frío
   *  (decode en vuelo) se PERDÍA para siempre; el SDK ya sabía guardarla
   *  (pend + statechange + pend-consumido-por-decode). Ahora se llama
   *  eng.play SIEMPRE: él encola si toca y dispara solo al respirar el
   *  contexto. Anti-spam 3,2 s intacto (sólo avanza con disparo REAL). */
  _playLaugh() {
    try {
      const g = this.game;
      if (!g.audio || !g.audio.ctx) return false;
      const now = Date.now();
      if (now - (this._lastLaugh || 0) < 1600) return true;
      const eng = this.__sfxSDK();
      eng.precarga('risas.mp3');                 // pide si falta (play también pide)
      const ok = eng.play('risas.mp3', 1.0, { ignoraMute: true });     // ctx dormido → pend (v1.5.2) · AUD334: la voz del rival SIEMPRE suena
      if (ok) this._lastLaugh = now;
      return ok;
    } catch (e) { return false; }
  }

  /** AUD334 · ENFADO del mago por ARCHIVO (enfado.mp3 — voz sintetizada
   *  temática de la fase 334; antes el 'angry' era sólo playOsc). Mismo
   *  cauce SDK, ignoraMute (la voz del rival suena SIEMPRE) y anti-spam
   *  propio de 3,6 s; la síntesis de voice('angry') queda de respaldo. */
  _playEnfado() {
    try {
      const g = this.game;
      if (!g.audio || !g.audio.ctx) return false;
      const now = Date.now();
      if (now - (this._lastEnfado || 0) < 3600) return true;
      const eng = this.__sfxSDK();
      eng.precarga('enfado.mp3');                // pide si falta
      const ok = eng.play('enfado.mp3', 0.95, { ignoraMute: true });
      if (ok) this._lastEnfado = now;
      return ok;
    } catch (e) { return false; }
  }

  /* ------------------------------- BSO -------------------------------------
   * v3.6.3-SDK3: el motor vive en el SDK (createMusic v1.2.0) — fundido de
   * entrada 0,8 s, resurrección v2.124, UNA MELODÍA con arcPlaying, sync
   * en vivo con rampa 0,15 s y decode v2.125, UNA sola fuente. */
  musicOn() {
    this._musSDK.on();
  }
  /* Motor de la BSO: instancia perezosa del SDK (createMusic). Los knobs
   * son los del motor v2.78+v2.124 que sustituye y van POR DEFECTO en el
   * SDK (sin el gate del tren del Oeste: aquí no hay vagón). */
  get _musSDK() {
    if (!this.__musSDK) {
      this.__musSDK = createMusic(() => this.game, {
        url: () => this.manifest && this.manifest.musicUrl,
        vol: () => this._musicEffVol(),
      });
    }
    return this.__musSDK;
  }
  /** v2.78: volumen EFECTIVO de la BSO según el ajuste global del núcleo
   *  (silencio del usuario + duck del menú + volumen pp_arcade_vol). Si el
   *  núcleo no está disponible, cae al volumen clásico del mago (0.15). */
  _musicEffVol() {
    try {
      const A = this.game && this.game.audio;
      if (!A) return MAGIA.musicVol;
      return (A.arcMute || A._arcDucked) ? 0.0001 : Math.max(0.0001, A.arcVol);
    } catch (e) { return MAGIA.musicVol; }
  }
  _syncMusicGain() {
    // sincronía en vivo + resurrección v2.124: delegadas en el SDK
    this._musSDK.sync();
  }
  musicOff() {
    // parada instantánea, como siempre: delega en el SDK
    this._musSDK.off();
  }

  build() {
    if (this.inited) return;
    this.inited = true;
    this.rival = new WizardRival(this);
    this.rival.build();
    this.cartel = new WizardCartel(this);
    this.cartel.build();
    this.rankPanel = new WizardRanking(this);
    this.rankPanel.build();
    this.powerSign = new WizardPowerSign(this);
    this.powerSign.build();
    this.map = new WizardMap(this);
    this.map.build();
    this._buildTrophy();
    this._buildTablePortals();   // v2.72: los DOS portales del superpoder
  }

  /** v2.72 · PORTALES DE MESA del superpoder «PORTALES MÁGICOS» (el
   *  ORIGINAL del WIZARD): dos AGUJEROS sobre la superficie de la mesa —
   *  uno a cada lado de la red — con el anillo portals.webp del artista
   *  girando sobre cada agujero. La bola que bota dentro de uno SALE por
   *  el otro. Construidos UNA vez (regla Quest: nada por partida), ocultos
   *  hasta que el poder los abre; _closeTablePortals los retira. */
  _buildTablePortals() {
    if (this._tablePortals) return;
    const g = this.game;
    const cz = (DIMS && DIMS.tableCenterZ != null) ? DIMS.tableCenterZ : -1.6;
    const topY = (DIMS && DIMS.tableTopY != null) ? DIMS.tableTopY : 0.76;
    const soft = softTexture();
    this._portalSoft = soft;
    const list = [];
    for (let i = 0; i < 2; i++) {
      const grp = new THREE.Group();
      // el AGUJERO: disco casi negro pegado a la superficie de la mesa
      const hole = new THREE.Mesh(
        new THREE.CircleGeometry(WIZ_PORTALS.holeR, 28),
        new THREE.MeshBasicMaterial({
          color: 0x08040f, transparent: true, opacity: 0,
          depthWrite: false,
        }),
      );
      hole.rotation.x = -Math.PI / 2;
      hole.renderOrder = 2;
      grp.add(hole);
      // el ANILLO mágico — MISMO arte del artista (portals.webp) que el
      // portal del fondo y los mini-portales del orbe, girando encima
      const ring = new THREE.Mesh(
        new THREE.PlaneGeometry(WIZ_PORTALS.ring, WIZ_PORTALS.ring),
        new THREE.MeshBasicMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide,
          opacity: 0,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 3;
      const rimg = new Image();
      rimg.onload = () => {
        const t = new THREE.Texture();
        t.colorSpace = THREE.SRGBColorSpace;
        t.image = rimg; t.needsUpdate = true;
        ring.material.map = t;
        ring.material.needsUpdate = true;
      };
      rimg.src = this.manifest.portalsUrl || '';
      grp.add(ring);
      // resplandor (pulso) + flash del teletransporte — v2.73: escala
      // ligada al anillo (los portales son MÁS GRANDES)
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0xffb45e, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      glow.scale.setScalar(WIZ_PORTALS.ring * 1.1);
      grp.add(glow);
      // posición: PARTE CENTRAL de la mesa — uno a cada lado de la red,
      // casi en el eje (v2.73: más grandes y más al centro, petición del
      // artista; antes diagonal hacia los lados)
      const sx = i === 0 ? 1 : -1;
      const sz = i === 0 ? 1 : -1;
      grp.position.set(
        WIZ_PORTALS.offX * sx,
        topY + 0.008,
        cz + WIZ_PORTALS.offZ * sz,
      );
      grp.visible = false;
      grp.scale.setScalar(0.001);
      g.rig.add(grp);
      list.push({ grp, hole, ring, glow, x: grp.position.x, z: grp.position.z, appear: 0, flash: 0, phase: i * Math.PI });
    }
    // FASE P2 · haz telégrafo arcano que conecta ambos portales (0.18 s antes de salir)
    const beamPos = new Float32Array(10 * 3);
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPos, 3));
    const beam = new THREE.Line(beamGeo, new THREE.LineBasicMaterial({
      color: 0xffc86b, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    beam.renderOrder = 5;
    beam.visible = false;
    beam.frustumCulled = false;
    g.rig.add(beam);
    this._portalBeam = beam;
    this._tpTransit = null;
    this._tablePortals = list;
  }

  /** Abre los DOS portales (entrada del superpoder). */
  _openTablePortals() {
    if (!this._tablePortals) this._buildTablePortals();
    this._tpTransit = null;
    if (this._portalBeam) { this._portalBeam.visible = false; this._portalBeam.material.opacity = 0; }
    for (const p of this._tablePortals) {
      p.appear = 0;
      p.flash = 0;
      p.grp.visible = true;
    }
  }

  /** Cierra los portales (fin del poder, nueva partida o salida). */
  _closeTablePortals() {
    if (this._tpTransit) {
      this._tpTransit = null;
      try { if (this.game && this.game.ballMesh) this.game.ballMesh.visible = true; } catch (eV) { /* */ }
    }
    if (this._portalBeam) { this._portalBeam.visible = false; this._portalBeam.material.opacity = 0; }
    if (!this._tablePortals) return;
    for (const p of this._tablePortals) {
      p.grp.visible = false;
      p.appear = 0;
      p.flash = 0;
    }
  }

  /** TROFEO «Varita Dorada» — el mismo del diseño (pedestal + varita con
   *  orbe arcánico); se revela al DESTRUIR el orbe por primera vez. */
  _buildTrophy() {
    const g = this.game;
    if (this.trophyGroup) return;
    const G = new THREE.Group();
    G.position.set(-1.25, 0, -0.95);
    G.rotation.y = 0.62;
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1626, roughness: 0.85, metalness: 0.08 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe8b45a, roughness: 0.35, metalness: 0.5, emissive: 0x3d2c08 });
    const orbMat = new THREE.MeshStandardMaterial({ color: 0xb48ce8, roughness: 0.25, metalness: 0.1, emissive: 0x4a2a80 });
    const peana = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 24), darkMat);
    peana.position.y = 0.03;
    G.add(peana);
    const fuste = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.36, 12), goldMat);
    fuste.position.set(0.02, 0.26, 0);
    fuste.rotation.z = -0.42;
    G.add(fuste);
    const tipX = 0.02 + Math.sin(-0.42) * 0.18 * -1;
    const tipY = 0.26 + Math.cos(0.42) * 0.18;
    const orbe = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), orbMat);
    orbe.position.set(tipX, tipY, 0);
    G.add(orbe);
    this._trophyHalo = new THREE.PointLight(0xc9a6ff, 0, 2.2);
    this._trophyHalo.position.set(0, 0.6, 0);
    G.add(this._trophyHalo);
    G.visible = !!this.trophy;   // v2.70: campeón previo — la varita ya vive en la sala
    g.rig.add(G);
    this.trophyGroup = G;
  }

  _revealTrophy() {
    if (this.trophyGroup) {
      this.trophyGroup.visible = true;
      if (this._trophyHalo) this._trophyHalo.intensity = 1.4;
      this._trophyPop = 1.2;
    }
  }

  /* =================== MESA TEMÁTICA (gris + estrellas) ==================== */
  _tableMagicOn() {
    const g = this.game;
    if (!this._tableSaved) {
      const top = g.tableGroup && g.tableGroup.getObjectByName('ppTableTop');
      this._tableSaved = (top && top.material)
        ? { mat: top.material, col: top.material.color.getHex() }
        : { mat: null, col: 0 };
      if (this._tableSaved.mat) {
        this._tableSaved.mat.color.setHex(0x2f3138);
      }
    }
    if (!this._stars) {
      const tex = starTextureMagia();
      this._starTex = tex;
      const grp = new THREE.Group();
      const stars = [];
      const hw = Math.max(0.2, (DIMS.tableHalfWidth || 0.76) - 0.10);
      const hl = Math.max(0.3, (DIMS.tableHalfLength || 1.37) - 0.12);
      for (let i = 0; i < 10; i++) {
        const mat = new THREE.MeshBasicMaterial({
          map: tex, transparent: true, depthWrite: false,
          blending: THREE.AdditiveBlending, opacity: 0, color: 0xbfe3ff,
        });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        m.rotation.x = -Math.PI / 2;
        m.renderOrder = 3;
        m.position.set(
          (Math.random() * 2 - 1) * hw,
          DIMS.tableTopY + 0.006 + Math.random() * 0.005,
          DIMS.tableCenterZ + (Math.random() * 2 - 1) * hl,
        );
        m.scale.setScalar(0.10 + Math.random() * 0.14);
        grp.add(m);
        stars.push({
          mesh: m, mat,
          phase: Math.random() * Math.PI * 2,
          speed: 0.45 + Math.random() * 0.5,
          base: 0.28 + Math.random() * 0.20,
          spin: (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.4),
        });
      }
      g.rig.add(grp);
      this._stars = { grp, stars, t: Math.random() * 10 };
    }
  }

  _starsUpdate(dt) {
    if (!this._stars) return;
    const S = this._stars;
    S.t += dt;
    for (const s of S.stars) {
      const cyc = Math.sin(S.t * s.speed + s.phase);
      s.mat.opacity = s.base * Math.max(0, cyc) * Math.max(0, cyc);
      s.mesh.rotation.z += dt * s.spin;
    }
  }

  _tableMagicOff() {
    const g = this.game;
    if (this._tableSaved) {
      if (this._tableSaved.mat) {
        this._tableSaved.mat.color.setHex(this._tableSaved.col);
      }
      this._tableSaved = null;
    }
    if (this._stars) {
      g.rig.remove(this._stars.grp);
      for (const s of this._stars.stars) {
        s.mat.dispose();
        if (s.mesh.geometry) s.mesh.geometry.dispose();
      }
      this._stars = null;
    }
    if (this._starTex) { this._starTex.dispose(); this._starTex = null; }
  }

  /** ENTRAR en el campeonato (botón del menú CRAZY → ChampLoader). */
  /* ============ v2.96 · REJUGAR etapas superadas (mapa + gatillo) ============
   *  El núcleo apunta con la pala (replayMap/replayHover) y el gatillo
   *  sobre un nodo SUPERADO relanza esa etapa con el progreso congelado:
   *  al acabar el intento (victoria O derrota) el camino real vuelve. */
  replayMap() {
    if (!this.active || !this.map || !this.map.group || !this.map.group.visible) return null;
    if (this.level && this.level.active) return null;   // en PRUEBA no
    const realSt = this._replay ? (this._replay.stage | 0) : (this.stage | 0);
    const maxSt = Math.max(realSt, this.stage | 0);
    const busy = !!(this.game && this.game.champs && this.game.champs.isDuelInProgress && this.game.champs.isDuelInProgress());
    return {
      mover: this.map.group,
      plane: this.map.plane,
      nodesPx: this.map.nodesPx,
      imgW: this.map.IMG_W, imgH: this.map.IMG_H,
      // v2.108: MODO DEPURACIÓN — las 5 etapas seleccionables sin requisitos
      maxIdx: ppDbg() ? 4 : (this.trophy || maxSt >= 5 ? 4 : Math.min(maxSt, 4)),
      busy,
    };
  }
  refreshMap() { if (this.map && this.map.refresh) this.map.refresh(); }
  setStageSelectMode(on) {
    if (!this.inited) return;
    if (on) {
      if (this.rival) this.rival.hide();
      if (this.rankPanel) this.rankPanel.hide();
      if (this.cartel) this.cartel.hide();
      if (this.powerSign) this.powerSign.hide();
      if (this.trophyGroup) this.trophyGroup.visible = false;
    } else if (this.trophy && this.trophyGroup) {
      this.trophyGroup.visible = true;
    }
  }
  replayHover(idx) { if (this.map) this.map.hover(idx | 0); }
  replayLaunch(idx) {
    const g = this.game;
    const fromMap = !!(g && g.champs && g.champs._launchingFromMap);
    if (this.level && this.level.active) { g.rules.message = T('replay_busy'); return; }
    if (!fromMap && g.champs && g.champs.isDuelInProgress && g.champs.isDuelInProgress()) {
      g.rules.message = T('replay_busy');
      return;
    }
    if (g.net.online) { g.rules.message = T('msg_guest_mode'); return; }
    const i = idx | 0;
    const realStage = this._replay ? (this._replay.stage | 0) : (this.stage | 0);
    const realRound = this._replay ? (this._replay.round | 0) : (this.round | 0);
    if (i > realStage && !ppDbg() && !this.trophy) return;
    if (i === realStage && !this.trophy) {
      this._replay = null;
      this.stage = realStage;
      return this.startChamp();
    }
    this._replay = { stage: realStage, round: realRound, play: i + 1 };
    this.stage = i;
    g.rules.message = ppDbg()
      ? ('DEPURACIÓN · ETAPA ' + String(i + 1))
      : T('replay_up', { n: String(i + 1) });
    try { g.audio.announce(g.rules.message, true); } catch (e) { /* */ }
    this.startChamp();
  }

  startChamp() {
    const g = this.game;
    if (g.net.online) { g.rules.message = T('msg_guest_mode'); return; }
    this.build();
    if (this.level) this.level.stop();   // MAGIA2: puede no haber prueba aún
    this.active = true;
    this._tableMagicOn();
    g.pendingMode = 'match';
    g.mode = 'arcade';
    g.rules.oppLabel = 'wizard';
    // CHAMP-MAP1: al entrar desde el menú, solo mostramos el escenario y el mapa frontal.
    if (!(g.champs && g.champs._launchingFromMap)) {
      g.rules.state = 'champtest';
      g.closeMenu();
      if (this.map) { this.map.group.visible = true; this.map.refresh(); }
      this.setStageSelectMode(true);
      this.musicOn();
      return;
    }
    g.rules.startMatch('match');
    g.applyAISkill();
    g.closeMenu();
    g.resetToss();
    g.aiToss = null;
    g.demoToss = null;
    g.ai.reset();
    g.setupAIServe();
    this.round = this._replay ? this._replay.play : ((this.rank ? this.rank.length : 0) + 1);
    this.streakP = 0;
    this.streakAi = 0;
    g.freezeT = 0;
    // MAGIA2 · fase 337 · CAMINO: si la etapa actual es una PRUEBA (1 «LA
    // RECETA DEL GRIMORIO» · 3 «LA BOLA LOCA SE ESCAPA») se entra
    // DIRECTAMENTE en ella (sin duelo del WIZARD); en las etapas de lucha
    // (0/2/4) toca el DUELO contra el mago.
    if (this.stage === 1 || this.stage === 3) {
      this.startPrueba(this.stage);
      return;
    }
    this._startDuel();
  }

  /** v2.70 · DUELO del camino (etapas 0/2/4): WIZARD EN PERSONA, partida de
   *  ping pong a 11 como La Locura (aiMul ×1/×1,22/×1,5 según el nivel). */
  _startDuel() {
    const g = this.game;
    if (this.level) this.level.stop();   // por si venimos de una prueba (restaura escena)
    this.active = true;
    this._tableMagicOn();
    g.mode = 'arcade';
    g.rules.oppLabel = 'wizard';
    g.rules.startMatch('match');
    g.applyAISkill();
    g.resetToss();
    g.aiToss = null;
    g.demoToss = null;
    g.ai.reset();
    g.setupAIServe();
    this.round = (this.rank ? this.rank.length : 0) + 1;
    this.streakP = 0;
    this.streakAi = 0;
    this._lastTotal = 0;
    g.freezeT = 0;
    // el WIZARD EN PERSONA según la REGLA FIJA (v2.71: ~50 cm a la derecha
    // del borde derecho de la mesa) y SU ESFERA delante, girando
    this._rivalOn = true;
    if (this.rival) {
      this.rival.setDuel(true);
      this.rival.sprite.visible = true;
      this.rival.stars.visible = false;
      if (this.rival.gift) this.rival.gift.visible = true;   // v2.71: esfera recuperada
      this.rival.setState('present');
    }
    // v2.71: duelo limpio de poderes previos (bola restaurada incluida)
    this._endPower();
    // FASE P4 · precalentar pools ocultos + shaders al entrar al duelo (1 sola vez)
    try { this._buildTablePortals(); } catch (e) { /* */ }
    try { this._buildFuegoPool(); } catch (e) { /* */ }
    try { this._buildSombras(); } catch (e) { /* */ }
    if (!this._fxCompiled && g._precompileNow) {
      this._fxCompiled = true;
      try { g._precompileNow(); } catch (ePc) { /* */ }
    }
    this._powerCd = 8;           // el primer superpoder tarda en llegar
    this._pendingPower = null;
    this._rallyFired = false;
    this.rankPanel.group.visible = true;
    this.rankPanel.refresh();
    if (this.map) { this.map.group.visible = true; this.map.refresh(); }
    const lvl = this.wizardLevel();
    g.rules.message = lvl >= 2 ? tx('wiz3_up') : (lvl >= 1 ? tx('wiz2_up') : tx('msg_duel'));
    this.cartel.show(this.round, 'duel');
    g.audio.announce(tx('announce'), true);
    try {
      const eng = this.__sfxSDK();
      eng.precarga('risas.mp3');
      eng.precarga('enfado.mp3');
    } catch (eP) { /* */ }
    this.voice('present');
    this.musicOn();
  }

  /** MAGIA2 · fase 337 · PRUEBA del camino (etapas 1/3): «LA RECETA DEL
   *  GRIMORIO» en la 1 y «LA BOLA LOCA SE ESCAPA» en la 3 (el orbe sale de
   *  Magia). Re-especificación del guard v2.63: el mago SE QUEDA en la
   *  prueba como MAESTRO DE CEREMONIAS (poses por progreso/eventos + voz
   *  por los cauces AUD334) pero SIN superpoderes de duelo (_rivalOn en
   *  false). v2.106: cartel explicativo propio de cada prueba. */
  startPrueba(stage) {
    const g = this.game;
    const kind = stage === 3 ? 'escape' : 'receta';
    if (this._instrK !== kind) {
      if (g && g.showInstrucciones) {
        this._instrK = kind;
        g.showInstrucciones(tx(kind === 'escape' ? 'instr_t4_t' : 'instr_t2_t'),
          tx(kind === 'escape' ? 'instr_t4' : 'instr_t2'), 7.5,
          () => { try { this.startPrueba(stage); } catch (e) { /* */ } },
          'magia',   // v2.107: pergamino arcano de MAGIA
          { empezar: true });   // v2.130: espera al botón EMPEZAR (común)
        return;
      }
    }
    this._instrK = null;
    this.pruebaQueued = false;
    this._pruebaDelay = 0;
    this._rivalOn = false;      // sin superpoderes de DUELO en las pruebas (v2.63)
    this._endPower();
    // MAGIA2 · MAESTRO DE CEREMONIAS: el mago VISIBLE en su hueco del salón
    if (this.rival) {
      this.rival.setDuel(false);
      this.rival.sprite.visible = true;
      this.rival.stars.visible = false;
      if (this.rival.gift) this.rival.gift.visible = true;
      this.rival.setState('present');
    }
    // prueba perezosa (máx. 2 instancias, pools pre-creados — regla Quest)
    if (!this._pruebas[kind]) {
      this._pruebas[kind] = kind === 'escape'
        ? new MuroCristalMagia(this)   // MAGIA4: «EL MURO DE CRISTAL»
        : new PocimaMagia(this);       // MAGIA3: «LA PÓCIMA» con los assets del dueño
    }
    this.level = this._pruebas[kind];
    this.level.start();
    this.state = 'present';
    this._transient = 2.2;
    // MAGIA3b · «LA PÓCIMA» juega en su LABORATORIO OSCURO: la sala previa
    // (mapa del camino, mago MC con su esfera/vórtice, ranking, cartel) NO
    // se muestra — informe del dueño tras el casco. La voz del mago sigue
    // (rivalEmocion → voice) y el nivel la restaura en su stop().
    if (this.level && this.level.sinSalaPrevia) {
      if (this.rival) {
        if (this.rival.sprite) this.rival.sprite.visible = false;
        if (this.rival.stars) this.rival.stars.visible = false;
        if (this.rival.gift) this.rival.gift.visible = false;
      }
      if (this.rankPanel && this.rankPanel.hide) this.rankPanel.hide();
      if (this.map) this.map.group.visible = false;
    } else {
      this.rankPanel.group.visible = true;
      this.rankPanel.refresh();
      if (this.map) { this.map.group.visible = true; this.map.refresh(); }
      this.cartel.show(this.round, 'prueba');
    }
    g.audio.announce(tx('announce'), true);
    this.voice('present');
    this.musicOn();
  }

  /** Compatibilidad: nombre histórico del arranque de la prueba del orbe.
   *  MAGIA2 lo desvía a startPrueba (complex → etapa 3). */
  startOrb(complex) {
    this.startPrueba(complex ? 3 : 1);
  }

  /** SALIR del campeonato (se juega otro modo). Todo se restaura. */
  leave() {
    if (!this.active && !this.inited) return;
    this.active = false;
    // v2.96: REJUGADA en curso — el progreso real vuelve
    if (this._replay) {
      this.stage = this._replay.stage;
      this._replay = null;
      try { localStorage.setItem(this.storageKey('stage'), String(this.stage)); } catch (e0) { /* */ }
      if (this.map) this.map.refresh();
    }
    this._rivalOn = false;
    this._endPower();            // v2.71: bola/restos de superpoder a cero
    this.pruebaQueued = false; this._pruebaDelay = 0;   // MAGIA2: sin derivas pendientes
    if (this.rival) this.rival.setDuel(false);
    const g = this.game;
    this.musicOff();
    g.freezeT = 0;
    if (this.level) this.level.dispose();   // libera TODO (regla Quest)
    if (g.rules.state === this.stateName) {
      g.rules.startMatch(g.mode === 'survival' ? 'survival' : 'match');
    }
    if (this.inited) {
      if (this.rival) this.rival.hide();
      if (this.rankPanel) this.rankPanel.hide();
      if (this.cartel) this.cartel.hide();
      if (this.powerSign) this.powerSign.hide();
      if (this.map) this.map.hide();
    }
    if (g.gunMounts) for (const gm of g.gunMounts) if (gm) gm.visible = false;
    this._tableMagicOff();
    if (g.rules.oppLabel === 'wizard') g.rules.oppLabel = 'cpu';
  }

  setState(state, dur) {
    this.state = state;
    this._transient = dur || 0;
    if (this.inited && this._rivalOn) this.rival.setState(state);   // v2.70: duelos
    if (this._rivalOn) this.voice(state);
  }
  _setStateSilent(state, dur) {
    this.state = state;
    this._transient = dur || 0;
    if (this.inited && this._rivalOn) this.rival.setState(state);
  }

  /** v3.16.0-AUD18 · UNIFICACIÓN r57 — NORMA DE EMOCIONES DEL RIVAL
   *  (repaso 2/N): hasta hoy el reparto del núcleo moría en el champloader
   *  en silencio (el módulo no implementaba el hook) y el mago respondía
   *  con SU criterio local en onPoint. Ahora el NÚCLEO es la única fuente
   *  de verdad (hitos del rallye 5/10/15/20 toques · punto del rival →
   *  laughing→victory · punto propio → angry · espera del saque → idle ·
   *  fin → victory/defeated) y el Wizard la viste con SU arte
   *  (angry→hungry: su abanico no tiene «angry») y SU voz por la ruta de
   *  siempre (setState → voice — risas.mp3 por el SDK, síntesis con
   *  osciladores como respaldo). Sin doble disparo con onPoint. */
  rivalEmocion(st, info) {
    void info;
    if (!this.active) return;   // AUD334: la VOZ del mago vive en TODO el campeonato
    const MAP = { angry: 'hungry' };
    const DUR = {
      idle: 0, crazy: 3.2, angry: 2.2, laughing: 2.2, focused: 2.2,
      picando: 2.2, surprised: 2.0, panic: 2.2, loosing: 2.2,
      victory: 5, defeated: 5,   // el fin del partido PERSISTE (así era)
    };
    /* RISA1 · fase 347 (informe del dueño: «en los campeonatos de magia
     * y Oeste no escuchamos las risas del rival cuando perdemos un
     * punto»): la risa del PUNTO manda — el anti-spam de _playLaugh
     * (3,2 s compartido con la risa de la prueba/cierre) se tragaba la
     * risa del punto perdido si algo ya había reído dentro de la ventana.
     * Limpiar el sello aquí garantiza que el punto del rival SIEMPRE
     * suene; los demás usos (cierre de prueba) conservan su anti-spam. */
    if (st === 'laughing') this._lastLaugh = 0;
    // AUD334 · fuera del DUELO el mago no está en escena (startOrb lo
    // esconde: «el mago no participa en la prueba») — pero el dueño quiere
    // oír AL RIVAL: la reacción sigue siendo AUDIBLE (risa al fallar el
    // punto, queja al ganarlo) SIN pose — no hay arte que cambiar.
    if (this._rivalOn) this.setState(MAP[st] || st, DUR[st] != null ? DUR[st] : 2.0);
    else this.voice(st);
  }

  /* ========== v2.71 · SUPERPODERES DEL WIZARD (motor del CLOWN) =========== */

  /** ¿Toca lanzar superpoder? SOLO con la bola en juego y viniendo hacia el
   *  jugador (para ESTORBAR el golpeo, no cuando el punto está muerto).
   *  Puertas: duelo activo, rally vivo, cooldown, máximo 1 por rallye,
   *  azar y que no haya ya un aviso colgando — idéntico al CLOWN. */
  maybeTriggerPower() {
    if (!this.active || !this._rivalOn || this._pendingPower) return;
    if (this._powerT > 0 || this._powerCd > 0) return;
    if (this.level && this.level.active) return;   // sin mago en la prueba
    const g = this.game;
    const r = g.rules;
    const ball = g.ball;
    if (!ball || !ball.vel) return;
    if (r.state !== 'rally' || this._rallyFired) { this._toward = false; return; }
    const minHits = WIZ_POWER.minRallyHits;
    if ((r.rallyHits || 0) < minHits) { this._toward = false; return; }
    // Regla estricta: el superpoder SOLO nace en el golpeo exacto del rival.
    if (!esGolpeoRivalAhora(g)) return;
    if (Math.random() < WIZ_POWER.chance) this.firePower();
  }

  /** Lista de poderes del WIZARD — LOS SUYOS (v2.72): BOLA LOCA y
   *  PORTALES MÁGICOS (no los del CLOWN).
   *  v2.121: TODOS llevan MINIATURA propia en el cartel — los clásicos
   *  bola loca/portales estrenan powerloca.png y powerportal.png. */
  _powerList() {
    // v2.120: BOLA DE FUEGO y NOCHE ARCANA entran en la rotación — 4 en total
    return [
      Object.assign({ kind: 'crazyball', duration: WIZ_POWER.duration, icon: 'powerloca.png' }, LOCA_BALL),
      Object.assign({ kind: 'portals', duration: WIZ_PORTALS.duration, icon: 'powerportal.png' }, WIZ_PORTALS),
      { kind: 'fuego', duration: 8, icon: 'powerfuego.png' },
      { kind: 'sombras', duration: 7, icon: 'powersombras.png' },
    ];
  }

  /** FASE 1 — AVISO: elige el poder, muestra el cartel «SUPERPODER DE
   *  WIZARD!» (anclado a la cabeza, arte superpoder.webp) con su voz y
   *  congela la partida el tiempo del aviso (el CLOWN lo hace igual). */
  firePower(forceKind) {
    const g = this.game;
    let list = this._powerList().filter((p) => p && p.kind);
    if (!list.length) return;
    if (forceKind) {
      const hit = list.filter((p) => p.kind === forceKind);
      if (hit.length) list = hit;
    } else if (list.length > 1) {
      const alt = list.filter((p) => p.kind !== this._lastPower);
      if (alt.length) list = alt;
    }
    const cfg = list[(Math.random() * list.length) | 0];
    const warn = WIZ_POWER.warn;
    this._pendingPower = cfg;
    this._pendT = warn;
    this._rallyFired = true;
    // el WIZARD ENLOQUECE al anunciar su poder (sólo arte + voz del aviso)
    this._setStateSilent('crazy', Math.min(3.4, Math.max(2.2, warn * 1.3)));
    // v2.120: el cartel muestra el ICONO del poder anunciado si lo tiene
    this.powerSign.show(cfg.icon ? this._A(cfg.icon) : null);
    // v3.6.2-SDK2: congela() del SDK (patrón locura v2.40, una sola fuente)
    congela(g, Math.max(this.powerSign.T_OUT, warn) + 0.1);
    this.voice('powerup');
    g.rules.message = tx('pw_warn');
    if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.6, 200);
  }

  /** FASE 2: el aviso terminó — el poder ENTRA en juego (si el punto
   *  sigue vivo; si no, se guarda para el siguiente rallye). */
  _launchPending() {
    const cfg = this._pendingPower;
    this._pendingPower = null;
    this._pendT = 0;
    if (!cfg) return;
    const g = this.game;
    // FASE P2 · SÚPER ANCLA: bloquea también los poderes del WIZARD
    if (g.anclaBloqueo && g.anclaBloqueo()) {
      this._powerCd = 4;
      this._rallyFired = false;
      return;
    }
    if (g.rules.state !== 'rally') {
      // el punto murió durante el aviso: sin efecto, reintentará pronto
      this._powerCd = 3;
      this._rallyFired = false;
      return;
    }
    const dur = (cfg && cfg.duration) || WIZ_POWER.duration;
    this._powerKind = cfg.kind;
    this._lastPower = cfg.kind;
    this._powerT = dur;
    this._powerRewarded = false;
    this._powerCd = WIZ_POWER.cooldown + dur;
    if (cfg.kind === 'crazyball') this._applyBallFx(cfg);
    else if (cfg.kind === 'portals') {
      // PORTALES MÁGICOS: dos agujeros sobre la mesa durante «dur» s
      this._openTablePortals();
      this._tpCd = 0;
    } else if (cfg.kind === 'fuego') {
      // v2.120 · BOLA DE FUEGO: la bola ARDE (tinta brasa + estela de fuego
      // aditiva) mientras dure el poder.
      this._startFuego();
    } else if (cfg.kind === 'sombras') {
      // v2.120 · NOCHE ARCANA: el salón se APAGA y sólo la bola brilla.
      this._startSombras();
    }
    g.rules.message = cfg.kind === 'crazyball' ? tx('pw_ball')
      : cfg.kind === 'portals' ? tx('pw_portal')
      : cfg.kind === 'fuego' ? tx('pw_fuego') : tx('pw_sombras');
  }

  /** BOLA LOCA (v2.72 — el ORIGINAL del WIZARD): la bola se hace MÁS
   *  GRANDE (x1,65, el radio físico DIMS.ballRadius acompaña para que
   *  botes/golpes sigan siendo fieles), CAMBIA DE COLOR sin parar (el
   *  ciclo arcoíris lo anima update()) y el movimiento errático llega
   *  con el vaivén lateral del update. La IA y las predicciones leen
   *  DIMS en vivo y se adaptan. */
  _applyBallFx(cfg) {
    if (this._ballFx) return;
    const g = this.game;
    const m = g.ballMesh;
    if (!m || !m.material) return;
    const scale = THREE.MathUtils.clamp(cfg.scale || LOCA_BALL.scale, 1.2, 2.2);
    this._ballFx = {
      r: DIMS.ballRadius,
      col: m.material.color.getHex(),
      em: m.material.emissive ? m.material.emissive.getHex() : 0x555044,
      ei: m.material.emissiveIntensity !== undefined ? m.material.emissiveIntensity : undefined,
    };
    DIMS.ballRadius = this._ballFx.r * scale;
    m.scale.setScalar(scale);
    // arranca MORADO arcano; el ciclo de color lo lleva update()
    m.material.color.setHex(0x8a4fff);
    if (m.material.emissive) m.material.emissive.setHex(0x3c1a80);
    this._locaPh = 0;
    this._locaJx = 0;
    this._locaJt = 0;
  }

  /** Restaura la bola (tamaño y color originales) tras el poder. */
  _restoreBall() {
    if (!this._ballFx) return;
    const f = this._ballFx;
    this._ballFx = null;
    DIMS.ballRadius = f.r;
    const m = this.game.ballMesh;
    if (m && m.material) {
      m.scale.setScalar(1);
      m.material.color.setHex(f.col);
      if (m.material.emissive) m.material.emissive.setHex(f.em);
      if (m.material.emissiveIntensity !== undefined && f.ei !== undefined) {
        m.material.emissiveIntensity = f.ei;
      }
    }
  }

  /** Fin del superpoder (timer agotado, salida del duelo o partida nueva). */
  _endPower() {
    this._powerT = 0;
    this._powerKind = '';
    this._restoreBall();
    this._closeTablePortals();   // v2.72: los portales se cierran también
    this._tpCd = 0;
    this._endFuego();            // v2.120: bola vuelve a su tinta + sin estela
    this._endSombras();          // v2.120: el salón vuelve a la luz
  }

  /* ======== v2.120 · TERCER Y CUARTO SUPERPODER DEL WIZARD ================
   *  BOLA DE FUEGO: la bola ARDE — tinta brasa + emisor alto + ESTELA de
   *  fuego (pool de 16 sprites aditivos que nacen en la bola, suben,
   *  encogen y se apagan). Física intacta: sólo arte + atención.
   *  NOCHE ARCANA: el salón se APAGA (toneMappingExposure animado) y la
   *  bola se vuelve una LUNA ARCANAI — emisor cian fuerte + halo aditivo
   *  que la persigue. VR comfort: sin flashes duros, envolvente suave.
   *  ======================================================================== */
  _A(p) {
    try { return new URL('./assets/' + p, import.meta.url).href; }
    catch (e) { return ''; }
  }
  _texFuego() {
    if (this._fuegoTex) return this._fuegoTex;
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,242,180,1)');
    g.addColorStop(0.4, 'rgba(255,160,50,0.9)');
    g.addColorStop(0.75, 'rgba(230,70,20,0.4)');
    g.addColorStop(1, 'rgba(160,20,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    this._fuegoTex = t;
    return t;
  }
  _buildFuegoPool() {
    const g = this.game;
    if (this._fuegoPool) return;
    const grp = new THREE.Group();
    const tex = this._texFuego();
    const parts = [];
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity: 0,
      }));
      s.renderOrder = 33;
      s.visible = false;
      grp.add(s);
      parts.push({ s, life: 0, t: 0, vx: 0, vy: 0, vz: 0, r0: 0.09 });
    }
    // FASE P2 · pool Zero-GC de 6 marcas incandescentes de bote sobre la mesa
    const scGeo = new THREE.CircleGeometry(0.085, 18);
    const scorches = [];
    for (let i = 0; i < 6; i++) {
      const sm = new THREE.Mesh(scGeo, new THREE.MeshBasicMaterial({
        map: tex, color: 0xff7020, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      sm.rotation.x = -Math.PI / 2;
      sm.renderOrder = 5;
      sm.visible = false;
      grp.add(sm);
      scorches.push({ m: sm, life: 0, t: 0 });
    }
    grp.visible = false;
    g.rig.add(grp);
    this._fuegoPool = { grp, parts, scorches };
    this._fuegoScorchCd = 0;
  }
  _startFuego() {
    const g = this.game;
    const m = g.ballMesh;
    if (m && m.material && !this._fuegoFx) {
      this._fuegoFx = {
        col: m.material.color.getHex(),
        em: m.material.emissive ? m.material.emissive.getHex() : null,
        ei: m.material.emissiveIntensity,
      };
      m.material.color.setHex(0xff5a12);
      if (m.material.emissive) m.material.emissive.setHex(0xff3608);
      if (m.material.emissiveIntensity !== undefined) m.material.emissiveIntensity = 0.95;
    }
    this._buildFuegoPool();
    this._fuegoPool.grp.visible = true;
    this._fuegoT = 0;
    try { g.audio.playNoise(0.5, 300, 0.7, 0.07, 0); } catch (e) { /* */ }
  }
  _updateFuego(dt) {
    const g = this.game;
    if (!this._fuegoPool) return;
    const ball = g.ball;
    this._fuegoT = (this._fuegoT || 0) - dt;
    if (ball && ball.pos && this._fuegoT <= 0) {
      const isQ2 = !!(g.perf && g.perf.tier === 'quest2');
      this._fuegoT = isQ2 ? 0.052 : 0.028;                       // ~19 Q2 / ~35 Q3 bocanadas/s
      for (const p of this._fuegoPool.parts) {
        if (p.life > 0) continue;
        p.life = 0.34 + Math.random() * 0.20;
        p.t = 0;
        p.s.position.copy(ball.pos);
        p.vx = (Math.random() - 0.5) * 0.35;
        p.vy = 0.45 + Math.random() * 0.55;
        p.vz = (Math.random() - 0.5) * 0.35;
        p.r0 = 0.055 + Math.random() * 0.06;
        p.s.material.rotation = Math.random() * Math.PI;
        p.s.visible = true;
        break;
      }
    }
    for (const p of this._fuegoPool.parts) {
      if (p.life <= 0) continue;
      p.t += dt;
      const f = 1 - p.t / p.life;
      if (f <= 0) { p.life = 0; p.s.visible = false; p.s.material.opacity = 0; continue; }
      p.s.position.x += p.vx * dt;
      p.s.position.y += p.vy * dt;
      p.s.position.z += p.vz * dt;
      const sc = p.r0 * (0.5 + 0.9 * f);
      p.s.scale.set(sc, sc, 1);
      p.s.material.opacity = 0.85 * f;
    }
    // FASE P2 · marca incandescente + chisporroteo espacializado al botar
    this._fuegoScorchCd = Math.max(0, (this._fuegoScorchCd || 0) - dt);
    const scorches = this._fuegoPool.scorches;
    if (scorches) {
      const isQ2Sc = !!(g.perf && g.perf.tier === 'quest2');
      const maxSc = isQ2Sc ? 3 : scorches.length;
      if (ball && ball.pos && ball.vel && this._fuegoScorchCd <= 0 &&
          ball.vel.y > 0.25 &&
          ball.pos.y - (DIMS.ballRadius || 0.02) <= DIMS.tableTopY + 0.05 &&
          Math.abs(ball.pos.x) <= DIMS.tableHalfWidth + 0.05 &&
          Math.abs(ball.pos.z - DIMS.tableCenterZ) <= DIMS.tableHalfLength + 0.05) {
        let scItem = null;
        for (let si = 0; si < maxSc; si++) {
          if (scorches[si].life <= 0) { scItem = scorches[si]; break; }
        }
        if (!scItem) scItem = scorches[0];
        scItem.life = 2.2;
        scItem.t = 0;
        scItem.m.position.set(ball.pos.x, DIMS.tableTopY + 0.007, ball.pos.z);
        scItem.m.scale.setScalar(0.8);
        scItem.m.material.opacity = 0.85;
        scItem.m.visible = true;
        this._fuegoScorchCd = 0.26;
        try {
          const pan = Math.max(-1, Math.min(1, ball.pos.x / 1.2));
          g.audio.playNoise(0.20, 2400, 1.1, 0.12, pan);
          g.audio.playOsc(220, 110, 0.12, 'sawtooth', 0.07, 0);
        } catch (eSz) { /* */ }
      }
      for (let i = 0; i < scorches.length; i++) {
        const scItem = scorches[i];
        if (scItem.life <= 0) continue;
        scItem.t += dt;
        const k = 1 - scItem.t / scItem.life;
        if (k <= 0) { scItem.life = 0; scItem.m.visible = false; scItem.m.material.opacity = 0; continue; }
        scItem.m.material.opacity = 0.78 * k;
        scItem.m.scale.setScalar(0.8 + (1 - k) * 0.55);
      }
    }
  }
  _endFuego() {
    if (!this._fuegoFx) return;
    const g = this.game;
    const m = g.ballMesh;
    const f = this._fuegoFx;
    this._fuegoFx = null;
    if (m && m.material) {
      m.material.color.setHex(f.col);
      if (m.material.emissive && f.em !== null) m.material.emissive.setHex(f.em);
      if (m.material.emissiveIntensity !== undefined && f.ei !== undefined) {
        m.material.emissiveIntensity = f.ei;
      }
    }
    if (this._fuegoPool) {
      this._fuegoPool.grp.visible = false;
      for (const p of this._fuegoPool.parts) {
        p.life = 0; p.s.visible = false; p.s.material.opacity = 0;
      }
      if (this._fuegoPool.scorches) {
        for (const scItem of this._fuegoPool.scorches) {
          scItem.life = 0; scItem.m.visible = false; scItem.m.material.opacity = 0;
        }
      }
    }
  }
  _buildSombras() {
    const g = this.game;
    if (this._sombraGrp) return;
    const grp = new THREE.Group();
    // halo que persigue a la bola (renderOrder alto: encima de todo)
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const c = cv.getContext('2d');
    const rg = c.createRadialGradient(64, 64, 2, 64, 64, 62);
    rg.addColorStop(0, 'rgba(210,240,255,0.95)');
    rg.addColorStop(0.35, 'rgba(120,200,255,0.5)');
    rg.addColorStop(1, 'rgba(40,120,255,0)');
    c.fillStyle = rg; c.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.AdditiveBlending, opacity: 0,
    }));
    halo.renderOrder = 61;
    halo.visible = false;
    grp.add(halo);
    // FASE P2 · contorno neón arcano de la mesa y la red (visibilidad LCD Quest 2)
    const hw = DIMS.tableHalfWidth || 0.76;
    const hl = DIMS.tableHalfLength || 1.37;
    const cz = DIMS.tableCenterZ != null ? DIMS.tableCenterZ : -1.6;
    const ty = (DIMS.tableTopY || 0.76) + 0.010;
    const netY = (DIMS.netTopY || 0.9125) + 0.008;
    const rimGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-hw, ty, cz - hl),
      new THREE.Vector3(hw, ty, cz - hl),
      new THREE.Vector3(hw, ty, cz + hl),
      new THREE.Vector3(-hw, ty, cz + hl),
    ]);
    const rimMat = new THREE.LineBasicMaterial({
      color: 0x46e0ff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const tableRim = new THREE.LineLoop(rimGeo, rimMat);
    tableRim.renderOrder = 12;
    grp.add(tableRim);
    const netGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-hw, netY, cz),
      new THREE.Vector3(hw, netY, cz),
    ]);
    const netMat = new THREE.LineBasicMaterial({
      color: 0x9b6bff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const netRim = new THREE.Line(netGeo, netMat);
    netRim.renderOrder = 12;
    grp.add(netRim);
    grp.visible = false;
    g.rig.add(grp);
    this._sombraGrp = grp;
    this._sombraHalo = halo;
    this._sombraTableRim = tableRim;
    this._sombraNetRim = netRim;
  }
  _startSombras() {
    const g = this.game;
    this._buildSombras();
    this._sombraGrp.visible = true;
    this._sombraT = 0;
    // tinta de la bola (se restaura en _endSombras)
    const m = g.ballMesh;
    if (m && m.material && !this._sombraBall) {
      this._sombraBall = {
        col: m.material.color.getHex(),
        em: m.material.emissive ? m.material.emissive.getHex() : null,
      };
    }
    // guardamos la exposición UNA vez (el núcleo la fija a 1,05 y no la toca)
    if (this._expoWas === undefined) {
      this._expoWas = (g.renderer && g.renderer.toneMappingExposure !== undefined)
        ? g.renderer.toneMappingExposure : 1.05;
    }
    try { g.audio.playOsc(220, 55, 0.9, 'sine', 0.12, 0); } catch (e) { /* */ }
  }
  _updateSombras(dt) {
    const g = this.game;
    if (this._sombraGrp === undefined || !this._sombraGrp) return;
    this._sombraT += dt;
    const dur = 7;
    const env = Math.pow(Math.sin(Math.min(1, this._sombraT / dur) * Math.PI), 0.7);
    // FASE P2 · suelo de exposición diferenciado (LCD Quest 2 100 % jugable)
    const minExpo = (g.perf && g.perf.tier === 'quest2') ? 0.44 : 0.36;
    if (g.renderer && g.renderer.toneMappingExposure !== undefined) {
      g.renderer.toneMappingExposure = Math.max(minExpo,
        (this._expoWas !== undefined ? this._expoWas : 1.05) * (1 - 0.65 * env));
    }
    const rimPul = 0.85 + 0.15 * Math.sin(this._sombraT * 4.2);
    if (this._sombraTableRim) this._sombraTableRim.material.opacity = 0.78 * env * rimPul;
    if (this._sombraNetRim) this._sombraNetRim.material.opacity = 0.85 * env * rimPul;
    // la bola se vuelve LUNA ARCANA + halo que la persigue
    const m = g.ballMesh;
    if (m && m.material) {
      m.material.color.setHex(0xbfe6ff);
      if (m.material.emissive) m.material.emissive.setHex(0x2f8fe0);
      if (m.material.emissiveIntensity !== undefined) m.material.emissiveIntensity = 1.5;
    }
    const ball = g.ball;
    const halo = this._sombraHalo;
    if (halo) {
      halo.visible = true;
      if (ball && ball.pos) halo.position.copy(ball.pos);
      const pul = 0.30 + Math.sin(this._sombraT * 3.1) * 0.05;
      halo.scale.setScalar(pul + (DIMS.ballRadius || 0.02) * 5);
      halo.material.opacity = 0.95 * Math.max(0.35, env);
    }
  }
  _endSombras() {
    if (this._sombraGrp === undefined || !this._sombraGrp) return;
    const g = this.game;
    // la exposición VUELVE EXACTA a su valor de fábrica
    if (g.renderer && g.renderer.toneMappingExposure !== undefined &&
        this._expoWas !== undefined) {
      g.renderer.toneMappingExposure = this._expoWas;
    }
    // la bola recupera SU tinta (la luna arcana no se queda pegada)
    const m = g.ballMesh;
    if (m && m.material && this._sombraBall) {
      m.material.color.setHex(this._sombraBall.col);
      if (m.material.emissive && this._sombraBall.em !== null) {
        m.material.emissive.setHex(this._sombraBall.em);
      }
      this._sombraBall = null;
    }
    this._sombraGrp.visible = false;
    if (this._sombraHalo) { this._sombraHalo.visible = false; this._sombraHalo.material.opacity = 0; }
    if (this._sombraTableRim) this._sombraTableRim.material.opacity = 0;
    if (this._sombraNetRim) this._sombraNetRim.material.opacity = 0;
    this._sombraT = 0;
  }

  /* --- ganchos de partidas del núcleo (v2.70: DUELOS contra el mago) ----- */
  /** Un punto acaba de puntuarse. v3.16.0-AUD18 · UNIFICACIÓN r57: el ARTE
   *  y la VOZ del punto los manda la NORMA del núcleo vía rivalEmocion —
   *  aquí queda SOLO el gameplay (contadores de racha). Sin doble disparo. */
  onPoint(it) {
    if (!this.active || !this._rivalOn || !it || it.survival) return;
    if (it.winner === 'player') {
      // FASE P2 · Ganar el punto con un poder rival activo da +25 % de carga
      if (this._powerT > 0 && !this._powerRewarded) {
        this._powerRewarded = true;
        try { if (this.game.grantPowerChargeBonus) this.game.grantPowerChargeBonus(0.25, 'survive'); } catch (eR) { /* */ }
      }
      this.streakP++;
      this.streakAi = 0;
    } else {
      this.streakAi++;
      this.streakP = 0;
    }
  }

  /** Fin del DUELO: ranking persistente + camino (v2.70, igual que La
   *  Locura): ganar un WIZARD par (etapas 0/2) deriva a la PRUEBA del orbe;
   *  ganar el Nv. 3 (etapa 4) = ¡CAMPEÓN! + LOGRO «Varita Dorada» al
   *  palmarés. Perder = repites el paso actual. */
  onMatchOver(winner) {
    if (!this.active || !this._rivalOn) return;
    const g = this.game;
    const w = winner === 'player';
    const p = g.rules.scorePlayer;
    const a = g.rules.scoreAi;
    this.rank.push({ w, score: p | 0, stars: w ? 1 : 0, duel: true });
    if (this.rank.length > 10) this.rank = this.rank.slice(-10);
    if (w) {
      this.wins++;
      this.streak++;
      this.duelWins++;
      try { localStorage.setItem(this.storageKey('duelwins'), String(this.duelWins)); } catch (e) { /* */ }
      if (this._replay) {
        // v2.96: REJUGADA — victoria real, pero el camino NO avanza
      } else if (this.stage >= 5) {
        // ya campeón: auto-revancha libre (sin camino que recorrer)
      } else if (this.stage === 4) {
        // ¡¡CAMPEÓN!! — LOGRO «Varita Dorada» registrado en el palmarés
        this.trophy = true;
        try { localStorage.setItem(this.storageKey('trophy'), '1'); } catch (e) { /* */ }
        this._setStage(5);
        g.rules.stateTimer = 1e9;   // sin auto-revancha: brilla la varita
        g.rules.message = tx('trophy_get');
        g.confettiBurst = Math.max(g.confettiBurst, 6);
        g.audio.announce(tx('trophy_get'), true);
        // v2.128: INSIGNIA «¡CONSEGUIDO!» en grande (panel del núcleo)
        try { const C = window.__PP_CORE; if (C && C.showChampConseguido) C.showChampConseguido('magia', { campeon: true, coronacion: true }); } catch (e) { /* */ }
        if (g.renderer.xr.isPresenting) {
          g.haptic(g.paddleHand, 1.0, 300);
          window.setTimeout(() => g.haptic(g.paddleHand, 0.8, 240), 400);
        }
        this._revealTrophy();
        if (this.rankPanel) this.rankPanel.refresh();
        if (this.map) this.map.refresh();
      } else if (this.stage % 2 === 0) {
        // CHAMP-MAP1: desbloquea la prueba siguiente; el mapa frontal la ofrece al jugador.
        this._setStage(this.stage + 1);
        g.rules.stateTimer = 1e9;
      } else {
        this._setStage(this.stage + 1);
      }
    } else {
      this.streak = 0;
      // perder REPITE el paso actual (misma etapa)
    }
    try {
      localStorage.setItem(this.storageKey('rank'), JSON.stringify(this.rank));
      localStorage.setItem(this.storageKey('wins'), String(this.wins));
      localStorage.setItem(this.storageKey('streak'), String(this.streak));
    } catch (e) { /* */ }
    // v2.70 · RANKING MUNDIAL: cada VICTORIA de duelo se publica (victorias
    // de duelo acumuladas = mérito; 🏆 si esa victoria dio el logro).
    // Silencioso: si no hay red, no pasa nada y la partida sigue igual.
    try {
      const W = (typeof window !== 'undefined' && window.__PP_WORLD);
      if (w && W && typeof W.submit === 'function') {
        let nm = '';
        try { nm = String(localStorage.getItem('pp_player_name') || '').trim().slice(0, 12); } catch (e2) { /* */ }
        Promise.resolve(W.submit('magia', {
          n: nm || 'Anónimo',
          p: this.duelWins | 0,
          a: this.trophy ? '🏆' : '✔',
        })).catch(() => { /* nunca rompe */ });
      }
    } catch (e3) { /* */ }
    this.round = this._replay ? this._replay.play : this.rank.length + 1;
    // v2.96: REJUGADA terminada (ganada o perdida) — el progreso REAL vuelve
    if (this._replay) {
      this.stage = this._replay.stage;
      this.round = this._replay.round;
      try { localStorage.setItem(this.storageKey('stage'), String(this.stage)); } catch (e8) { /* */ }
      if (w) {
        g.rules.message = T('replay_done');
        try { g.audio.announce(T('replay_done'), true); } catch (e9) { /* */ }
      }
      this._replay = null;
    }
    if (this.rankPanel) this.rankPanel.refresh();
    if (this.map) this.map.refresh();   // progreso del mapa
    this.musicOff();            // la partida terminó — se detiene la BSO
    if (w) {
      this.setState('defeated', 5);
    } else {
      this.setState('victory', 5);
      if (this.inited && this.rival) this.rival.stars.visible = true;
    }
  }

  aiMul() {
    const g = GAME;
    if (!CTRL || !CTRL.active || !CTRL._rivalOn || !g ||
        g.rules.oppLabel !== 'wizard') return 1;
    return [1, 1.22, 1.5][CTRL.wizardLevel()] || 1;
  }

  /** El JUGADOR destruyó el orbe. v2.70: la prueba NO da el trofeo — avanza
   *  el camino (etapa +1); tras el cartel de resultado, el nivel devuelve
   *  el control al DUELO siguiente (patrón ARKANOID de La Locura). */
  onLevelWon() {
    // MAGIA2: el mago CELEBRA la prueba superada (maestro de ceremonias)
    try { if (this.level && this.level._mcFlash) this.level._mcFlash('crazy', 3.0); } catch (e0) { /* */ }
    this._playLaugh();
    if (this.active && (this.stage === 1 || this.stage === 3)) {
      if (this._replay) {   // v2.96: REJUGADA — el camino se queda como estaba
        const g2 = this.game;
        g2.rules.message = T('replay_done');
        try { g2.audio.announce(T('replay_done'), true); } catch (e9) { /* */ }
        this.stage = this._replay.stage; this.round = this._replay.round;
        try { localStorage.setItem(this.storageKey('stage'), String(this.stage)); } catch (e8) { /* */ }
        this._replay = null;
      } else {
        this._setStage(this.stage + 1);
      }
      if (this.map) this.map.refresh();
    }
  }

  /** El tiempo venció con orbe entero: v3.6.13 (ronda 16 · SEGUNDA
   *  OPORTUNIDAD) — perder la prueba YA NO retrocede el camino (la v2.70
   *  devolvía al DUELO previo): la etapa no cambia y _afterResult() relanza
   *  esta misma prueba del orbe. Misma política v2.44 de los DUELOS («perder
   *  REPITE el paso actual») y misma que La Locura desde la ronda 15; la
   *  rejugada (v2.96) restaura su paso de origen. */
  onLevelLost() {
    // MAGIA2: ¡alarma en el laboratorio! (maestro de ceremonias)
    try { if (this.level && this.level._mcFlash) this.level._mcFlash('panic', 3.0); } catch (e0) { /* */ }
    if (this.active && (this.stage === 1 || this.stage === 3)) {
      if (this._replay) {   // v2.96: REJUGADA — el camino real vuelve
        this.stage = this._replay.stage; this.round = this._replay.round;
        try { localStorage.setItem(this.storageKey('stage'), String(this.stage)); } catch (e8) { /* */ }
        this._replay = null;
      }   // ronda 16: sin retroceso — la etapa se queda y la prueba se repite
      if (this.map) this.map.refresh();
    }
  }

  _setStage(s) {
    this.stage = s | 0;
    try { localStorage.setItem(this.storageKey('stage'), String(this.stage)); } catch (e) { /* */ }
    // v2.77: avance del campeonato (telemetría anónima, igual que la Locura)
    try { __PP_TELE.ev('stage', { n: this.stage, id: 'magia' }); } catch (e) { /* */ }
    // v2.85 · MOOD POR ETAPA del decorado de sala (room): en la etapa 4
    // (DUELO FINAL contra WIZARD Nv. 3 JEFE) el laboratorio se baña en
    // luz arcana violeta; en el resto vuelve el ámbar de las velas. Guard.
    try { if (GAME && GAME.champRoom) GAME.champRoom.useVariant(s === 4 ? 'final' : null); } catch (e) { /* */ }
  }

  update(dt) {
    if (!this.active || !this.inited) return;
    const g = this.game;
    const r = g.rules;
    this.t += dt;
    if (this.rival) this.rival.update(dt, this.t);   // v2.70: también en duelos
    this.cartel.update(dt);
    this.powerSign.update(dt);
    this.map.update(dt);
    this._syncMusicGain();   // v2.78: la BSO sigue en vivo el ajuste global
    // v2.72 · SUPERPODERES PROPIOS DEL WIZARD EN PLENO DUELO (sólo con el
    // mago en persona; la prueba del orbe sigue sin mago ni poderes).
    // Misma secuencia de siempre: aviso pendiente → efecto → cooldown.
    if (this._rivalOn) {
      if (this._pendingPower) {
        this._pendT -= dt;
        if (this._pendT <= 0) this._launchPending();
      }
      if (this._powerT > 0) {
        this._powerT -= dt;
        const ball = g.ball;
        const rally = r.state === 'rally';
        // v2.120: los dos poderes nuevos viven en SU update (mismo cerrojo)
        if (this._powerKind === 'fuego') this._updateFuego(dt);
        if (this._powerKind === 'sombras') this._updateSombras(dt);
        if (this._powerKind === 'crazyball') {
          /* --- BOLA LOCA: cambia de color + movimiento errático -------- */
          const m = g.ballMesh;
          if (m && m.material) {
            const hue = (this.t * LOCA_BALL.hueSpeed) % 1;
            m.material.color.setHSL(hue, 0.9, 0.58);
            if (m.material.emissive) m.material.emissive.setHSL(hue, 0.9, 0.22);
          }
          if (ball && ball.vel && rally) {
            // vaivén lateral sinusoidal + ráfagas aleatorias cortas
            this._locaPh += dt;
            this._locaJt -= dt;
            if (this._locaJt <= 0) {
              this._locaJt = LOCA_BALL.jitterEvery;
              this._locaJx = (Math.random() - 0.5) * 2 * LOCA_BALL.jitter;
            }
            const ax = Math.sin(this._locaPh * LOCA_BALL.swayFreq) *
              LOCA_BALL.swayAmp + this._locaJx;
            ball.vel.x += ax * dt;
            const cap = DIMS.maxBallSpeed;
            if (ball.vel.lengthSq() > cap * cap) ball.vel.setLength(cap);
          }
        } else if (this._powerKind === 'portals') {
          /* --- PORTALES MÁGICOS: anillos girando + teletransporte ------ */
          const TP = this._tablePortals;
          if (TP) {
            const topY = DIMS.tableTopY;
            const rB = DIMS.ballRadius;
            for (const p of TP) {
              // aparición (escala) + giro del anillo + pulso del glow
              if (p.appear < 1) p.appear = Math.min(1, p.appear + dt / 0.35);
              const k = 1 - Math.pow(1 - p.appear, 3);
              p.grp.scale.setScalar(0.25 + 0.75 * k);
              p.hole.material.opacity = 0.92 * k;
              p.ring.material.opacity = k;
              p.ring.rotation.z += dt * 2.6;
              p.glow.material.opacity = 0.30 + Math.sin(this.t * 5 + p.phase) * 0.10;
              if (p.flash > 0) {
                p.flash = Math.max(0, p.flash - dt * 2.4);
                p.glow.material.opacity += p.flash * 0.65;
              }
            }
            // TELETRANSPORTE: la bola que bota dentro de un agujero SALE
            // por el otro (post-física: el bote del núcleo ya ocurrió y
            // la bola asciende — la movemos al agujero hermano)
            // FASE P2 · tránsito telégrafo 0.18 s + vector de salida limpio
            if (this._tpTransit) {
              const tr = this._tpTransit;
              if (!rally || !ball || !ball.vel) {
                this._tpTransit = null;
                if (g.ballMesh) g.ballMesh.visible = true;
                if (this._portalBeam) { this._portalBeam.visible = false; this._portalBeam.material.opacity = 0; }
              } else {
                tr.t -= dt;
                ball.pos.set(tr.to.x, topY + 0.32, tr.to.z);
                ball.vel.set(0, 0, 0);
                tr.to.flash = 1.0;
                tr.from.flash = Math.max(tr.from.flash, 0.65);
                if (this._portalBeam) {
                  this._portalBeam.visible = true;
                  this._portalBeam.material.opacity = Math.min(1, 0.45 + (1 - Math.max(0, tr.t) / 0.18) * 0.55);
                }
                if (tr.t <= 0) {
                  this._tpTransit = null;
                  if (g.ballMesh) g.ballMesh.visible = true;
                  if (this._portalBeam) { this._portalBeam.visible = false; this._portalBeam.material.opacity = 0; }
                  ball.pos.set(tr.to.x, topY + rB + 0.04, tr.to.z);
                  ball.vel.set(tr.vx, tr.vy, tr.vz);
                  tr.to.flash = 1.0;
                  try {
                    g.audio.playOsc(560, 1820, 0.14, 'sine', 0.16, 0);
                    g.audio.playOsc(220, 90, 0.20, 'triangle', 0.09, 0.02);
                  } catch (e) { /* */ }
                  if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.42, 95);
                }
              }
            } else {
              if (this._tpCd > 0) this._tpCd -= dt;
              if (ball && ball.vel && rally && TP.length === 2 && this._tpCd <= 0 &&
                  ball.vel.y > 0.15 && ball.pos.y - rB <= topY + 0.06) {
                for (let i = 0; i < 2; i++) {
                  const p = TP[i];
                  const dx = ball.pos.x - p.x;
                  const dz = ball.pos.z - p.z;
                  if (dx * dx + dz * dz > WIZ_PORTALS.holeR * WIZ_PORTALS.holeR) continue;
                  const q = TP[1 - i];   // el OTRO portal
                  const cz = DIMS.tableCenterZ;
                  // Vector de salida limpio: siempre cruza hacia el receptor sin pegarse a la red
                  const towardsPlayer = ball.vel.z >= 0;
                  const spdZ = Math.max(2.6, Math.min(5.2, Math.abs(ball.vel.z) * 0.92));
                  const vz = towardsPlayer ? spdZ : -spdZ;
                  const crossesNet = (towardsPlayer && q.z < cz) || (!towardsPlayer && q.z > cz);
                  const vy = crossesNet
                    ? Math.max(2.6, Math.min(3.5, Math.abs(ball.vel.y) + 0.8))
                    : Math.max(2.1, Math.min(3.1, Math.abs(ball.vel.y)));
                  const vx = THREE.MathUtils.clamp((0 - q.x) * 1.15 + ball.vel.x * 0.35, -1.6, 1.6);
                  // Haz telégrafo arqueado entre ambos portales
                  if (this._portalBeam) {
                    const arr = this._portalBeam.geometry.attributes.position.array;
                    for (let bi = 0; bi < 10; bi++) {
                      const u = bi / 9;
                      arr[bi * 3] = p.x + (q.x - p.x) * u;
                      arr[bi * 3 + 1] = topY + 0.04 + Math.sin(u * Math.PI) * 0.24;
                      arr[bi * 3 + 2] = p.z + (q.z - p.z) * u;
                    }
                    this._portalBeam.geometry.attributes.position.needsUpdate = true;
                    this._portalBeam.visible = true;
                    this._portalBeam.material.opacity = 0.6;
                  }
                  this._tpTransit = { t: 0.18, from: p, to: q, vx, vy, vz };
                  this._tpCd = WIZ_PORTALS.cd + 0.18;
                  if (g.ballMesh) g.ballMesh.visible = false;
                  ball.vel.set(0, 0, 0);
                  ball.pos.set(q.x, topY + 0.32, q.z);
                  p.flash = 0.7;
                  q.flash = 1.0;
                  try { g.audio.playOsc(360, 1480, 0.18, 'sine', 0.14, 0); } catch (e) { /* */ }
                  break;
                }
              }
            }
          }
        }
        if (this._powerT <= 0) {
          if (!this._powerRewarded && r.state === 'rally') {
            this._powerRewarded = true;
            try { if (g.grantPowerChargeBonus) g.grantPowerChargeBonus(0.25, 'survive'); } catch (eR2) { /* */ }
          }
          this._endPower();   // vuelta a la normalidad
        }
      } else if (this._powerCd > 0) {
        this._powerCd -= dt;
      }
      if (r.state !== 'rally') this._rallyFired = false;
      this.maybeTriggerPower();
    }
    this._starsUpdate(dt);
    if (this._trophyPop > 0) {
      this._trophyPop -= dt;
      const s = 1 + Math.sin(Math.max(0, this._trophyPop) * 6) * 0.08;
      if (this.trophyGroup) this.trophyGroup.scale.setScalar(s);
    }

    // MAGIA2 · COLA A LA PRUEBA: tras vencer a un WIZARD par el camino
    // avanza SOLO (si el jugador no relanza un partido antes).
    if (this.pruebaQueued) {
      if (r.state !== 'over') {
        this.pruebaQueued = false;   // hubo revancha manual: se cancela
      } else {
        this._pruebaDelay -= dt;
        if (this._pruebaDelay <= 0) {
          this.pruebaQueued = false;
          this.startPrueba(this.stage);
        }
      }
    }
    // PARTIDA NUEVA (auto-revancha del árbitro tras el cartel de fin):
    // el total de puntos vuelve a 0 -> cartel + presentación de nuevo.
    // Sólo con el WIZARD en persona (duelos).
    if (this._rivalOn && this._lastTotal > 0 && r.totalPoints === 0) {
      this.round = (this.rank ? this.rank.length : 0) + 1;
      this.streakP = 0;
      this.streakAi = 0;
      if (this.rival) this.rival.stars.visible = false;
      this._setStateSilent('present', 2.2);
      this.cartel.show(this.round, 'duel');
      if (this.map) this.map.refresh();   // progreso al nuevo round
      this.voice('present');
      this.musicOn();
    }
    if (this._rivalOn) this._lastTotal = r.totalPoints;

    // MAGIA2 · fase 337 · EL MAGO EN LAS PRUEBAS (maestro de ceremonias):
    // la prueba activa conduce sus poses (progreso + eventos con transitorio)
    // directamente sobre el rival visible. Sin motor de emociones de duelo
    // ni taunts (guard v2.63 re-especificado: _rivalOn sigue en false).
    if (this.level && this.level.active && this.level.mcUpdate) {
      this.level.mcUpdate(dt);
    }
  }
}

/* ============================================================================
 *  EXPORT — la interfaz que ChampLoader entiende (mismos ganchos que
 *  La Locura: start/leave/update/onPoint/onMatchOver + la toma de control
 *  del gatillo y la física durante el nivel).
 *  ============================================================================ */
let CTRL = null;
let _ppLangFnM = null;   // v2.120: handler con nombre (no apilar listeners)
let GAME = null;
let STATE_NAME = 'champtest';

export default {
  id: 'magia',
  /** v2.128: ¿campeonato superado? (cinta ★ SUPERADO del menú) */
  isChampion() { return !!(CTRL && CTRL.trophy); },
  /** v2.130 · INTRO de campeonato: silencia la BSO privada mientras suena
   *  el vídeo de la historia del rival (hook opcional del núcleo). */
  champIntroPause(on) {
    if (!CTRL) return;
    try { on ? CTRL.musicOff() : CTRL.musicOn(); } catch (e) { /* */ }
  },
  /* v2.81 · TROQUELES DE CARTÓN de ESTE campeonato (el Wizard). El núcleo
   * lee «decor» del módulo ACTIVO y monta las piezas ancladas a la mesa,
   * orientadas al jugador y con la base EXACTAMENTE en el suelo. Los PNG
   * del artista van recortados a su propia transparencia (0 px de margen,
   * mismo pipeline validado en v2.80) en championships/magia/assets/decor/.
   * Cada campeonato tiene los SUYOS: al activar Magia se retira el set de
   * La Locura (dispose de GPU) y se monta ÉSTE; y viceversa. POSICIONES
   * medidas contra la sala de Magia — ningún troquel tapa el panel
   * RANKING (1,46/-1,7), el rival (duelos x≈1,5 z≈-3,5 · sala 1,62/-4,5),
   * el ORBE (0/-4,19), el PORTAL (0/-5,44), el MAPA de etapas (pared izq.)
   * ni el TROFEO Varita Dorada (-1,25/-0,95). */
  decor: {
    pieces: [
      // file: ruta relativa a ESTA carpeta · h: alto del arte en metros
      // (el ancho lo deduce el núcleo del aspecto real del PNG) ·
      // x/z: coordenadas del RIG (mesa centrada en z=-1.6) · sway: vaivén.
      { file: 'assets/decor/castillo.png', h: 1.30, x: -2.55, z: -2.50, sway: 0.6 },
      { file: 'assets/decor/mesita.png',   h: 0.75, x: -2.15, z: -0.68, sway: 0.5 },
      { file: 'assets/decor/mundo.png',    h: 1.25, x:  1.95, z: -0.75, sway: 0.9 },
      { file: 'assets/decor/atril.png',    h: 1.05, x:  2.45, z: -2.35, sway: 0.8 },
    ],
  },

  /* v2.85 · DECORADO DE SALA («room») — EL LABORATORIO DEL ALQUIMISTA.
   * El núcleo (createChampRoom) viste los 6 PLANOS de la sala con el
   * arte de assets/room/ SOLO mientras este campeonato está activo:
   * losas de piedra con círculo mágico, bóveda de vigas con sigilo,
   * estanterías de pociones, chimenea con caldero y pizarrón de
   * fórmulas. Al salir, la sala vuelve a su tema clásico (dispose GPU).
   * variants.final: en la etapa 4 (DUELO FINAL vs. WIZARD JEFE) el
   * _setStage pide el mood «final» y el laboratorio se baña en luz
   * arcana violeta. Medidas reales: suelo/techo 6,10 × 7,90 m ·
   * frontal/trasera 6,10 × 2,85 m · laterales 7,90 × 2,85 m. */
  room: {
    floor: 'assets/room/suelo.jpg',
    ceil:  'assets/room/techo.jpg',
    back:  'assets/room/fondo.jpg',      // trasera: estanterías + luna
    front: 'assets/room/frente.jpg',     // pared del WIZARD: chimenea
    left:  'assets/room/izquierda.jpg',  // arco + espejo arcano
    right: 'assets/room/derecha.jpg',    // mesas de alquimia
    variants: {
      final: { tint: 0x9a7fd8 },         // ritual arcana del duelo JEFE
    },
  },

  get controller() { return CTRL; },

  /** ctx = { game, id, stateName } — lo entrega ChampLoader. */
  init(ctx) {
    if (!DIMS || !stepPhysics || !T) {
      throw new Error('magia: window.__PP_CORE no disponible (¿se cargó fuera del juego?)');
    }
    GAME = ctx.game;
    STATE_NAME = ctx.stateName || STATE_NAME;
    SC = sceneConfig();
    // v2.71 · REGLA FIJA de duelos con el DIMS real: ~0,50 m a la derecha
    // del borde derecho de la mesa (halfWidth 0,7625 → DUEL_X ≈ 1,26).
    DUEL_X = ((DIMS && DIMS.tableHalfWidth) || 0.7625) + 0.5;
    TL = (window.__PP_CORE && window.__PP_CORE.lang && window.__PP_CORE.lang() === 'en') ? 'en' : 'es';
    // LAS 12 POSES REALES del mago + portal, mapa, risa y BSO (assets de su
    // propia carpeta; import.meta.url resuelve la ruta sea cual sea el host).
    const A = (p) => new URL('./assets/' + p, import.meta.url).href;
    const stateUrls = {};
    for (const st of ['present', 'idle', 'focused', 'surprised', 'hungry', 'panic',
      'laughing', 'defeated', 'victory', 'crazy', 'picando', 'loosing']) {
      stateUrls[st] = A(st + '.webp');
    }
    const manifest = {
      stateUrls,
      giftUrl: A('regalo.webp'),
      powerUrl: new URL('../../assets/championships/superpoder.webp', import.meta.url).href,
      mapUrl: A('mapa.webp?v=42'),
      tapaUrl: A('tapa.webp'),
      portalsUrl: A('portals.webp'),
      laughUrl: A('risas.mp3'),
      musicUrl: A('bso.mp3'),
    };
    CTRL = new WizardController(this, ctx.game, manifest);
    CTRL.stateName = STATE_NAME;
    CTRL.id = ctx.id;
    // sincroniza idioma con el del núcleo en caliente
    // (v2.120: handler con nombre — cada init() apilaba un listener nuevo)
    if (_ppLangFnM) {
      document.removeEventListener('pp-lang', _ppLangFnM);
    }
    _ppLangFnM = () => {
      try {
        TL = (window.__PP_CORE && window.__PP_CORE.lang && window.__PP_CORE.lang() === 'en') ? 'en' : 'es';
      } catch (e) { /* */ }
    };
    document.addEventListener('pp-lang', _ppLangFnM);
    // FUSIÓN EN CALIENTE de los parámetros del nivel (manifest.json, bloque
    // «level»): el artista ajusta SIN tocar código. Si el nivel ya está
    // construido, los nuevos valores valen para el próximo arranque.
    try {
      fetch(new URL('./manifest.json', import.meta.url))
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('sin manifest'))))
        .then((man) => {
          // MAGIA2 · fase 337: DOS bloques de cfg (receta/escape) en el
          // manifest — el artista ajusta SIN tocar código (números y arrays).
          const merge = (cfg, block) => {
            if (!man || !man[block]) return;
            for (const k of Object.keys(cfg)) {
              const v = man[block][k];
              if (v === undefined) continue;
              if (Array.isArray(cfg[k]) && Array.isArray(v)) cfg[k] = v.slice();
              else if (typeof cfg[k] === 'number' && typeof v === 'number' && isFinite(v)) cfg[k] = v;
            }
          };
          merge(RECETA, 'receta');
          merge(ESCAPE, 'escape');
          merge(CRISTAL_CFG, 'cristal');
          if (CTRL && CTRL._pruebas) {
            for (const p of [CTRL._pruebas.receta, CTRL._pruebas.escape]) {
              if (p) p.L = p.buildCfg();
            }
          }
        })
        .catch(() => { /* valores por defecto del módulo */ });
    } catch (e) { /* */ }
    // MAGIA3 · fase 348 · PRECARGA de los artefactos del dueño (assets/pocima/):
    // 3 GLB + los PNG del montaje. Asíncrona — si algo falla, la etapa 2 degrada
    // con el respaldo pintado (patrón FALLBACK PINTADO de la casa).
    try {
      const AP = (q) => new URL('./assets/pocima/' + q, import.meta.url).href;
      const ldGLB = new GLTFLoader();
      POCIMA.total = 3 + 7 + 9 + 3;          // glb + png montaje + ingredientes + POC6 duelo
      ldGLB.load(AP('caldero_magico.glb'), (gltf) => { POCIMA.caldero = gltf.scene; POCIMA.n++; }, undefined, () => { POCIMA.fails++; });
      ldGLB.load(AP('mesa_madera.glb'), (gltf) => { POCIMA.mesa = gltf.scene; POCIMA.n++; }, undefined, () => { POCIMA.fails++; });
      ldGLB.load(AP('barita_magica.glb'), (gltf) => { POCIMA.barita = gltf.scene; POCIMA.n++; }, undefined, () => { POCIMA.fails++; });
      const ldTex = new THREE.TextureLoader();
      const toma = (q, nombre) => ldTex.load(AP(q), (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        POCIMA.tex[nombre] = t; POCIMA.n++;
      }, undefined, () => { POCIMA.fails++; });
      toma('fondo.webp', 'fondo');
      toma('suelo.png', 'suelo');
      toma('mesita.png', 'mesita');
      toma('receta.png', 'receta');
      toma('frasco.png', 'frasco');
      toma('wizard_receta.webp', 'wizRec');
      toma('wizard_alcanzado.webp', 'wizHit');
      // POC6 · DUELO DE MAGIA: calavera del pergamino (enfado), imagen
      // amenazante del mago y el VÓRTICE de energía que lanza desde su báculo.
      toma('maldicion.png', 'maldicion');
      toma('amenaza.png', 'amenaza');
      toma('energia.png', 'energia');
      for (let k = 1; k <= 9; k++) {
        ldTex.load(AP('i' + k + '.png'), (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          POCIMA.ingTex[k - 1] = t; POCIMA.n++;
        }, undefined, () => { POCIMA.fails++; });
      }
      // MAGIA4 · PRECARGA de «EL MURO DE CRISTAL» (etapa 4): 10 PNG (Wizard 3D es el rival real del partido)
      const AC = (q) => new URL('./assets/cristal/' + q, import.meta.url).href;
      CRISTAL.total = 5 + 3 + 2;
      for (let k = 1; k <= 5; k++) {
        ldTex.load(AC('cristal' + k + '.png'), (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          CRISTAL.estados[k - 1] = t; CRISTAL.n++;
        }, undefined, () => { CRISTAL.fails++; });
      }
      const mFiles = ['magia_azul.png', 'magia_verde.png', 'magia_roja.png'];
      for (let k = 0; k < 3; k++) {
        ldTex.load(AC(mFiles[k]), (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          CRISTAL.magia[k] = t; CRISTAL.n++;
        }, undefined, () => { CRISTAL.fails++; });
      }
      ldTex.load(AC('bomba.png'), (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        CRISTAL.bomba = t; CRISTAL.n++;
      }, undefined, () => { CRISTAL.fails++; });
      ldTex.load(AC('vortice.png'), (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        CRISTAL.vortice = t; CRISTAL.n++;
      }, undefined, () => { CRISTAL.fails++; });
    } catch (eP) { /* la precarga nunca rompe el arranque */ }
    // puente de PRUEBAS headless (el CTRL vive en clausura)
    try { window.__PP_MAGIA = { ctrl: () => CTRL, cfg: { receta: RECETA, escape: ESCAPE, cristal: CRISTAL_CFG }, level: () => CTRL && CTRL.level, assets: POCIMA, cristalAssets: CRISTAL, colores: ING_COLORES }; } catch (e) { /* */ }
  },

  start() { if (CTRL) CTRL.startChamp(); },
  leave() { if (CTRL) CTRL.leave(); },
  /** v2.66: borrado de registros del campeonato (Opciones → Reiniciar). */
  resetRecords() { if (CTRL) CTRL.resetRecords(); },
  update(dt) { if (CTRL) CTRL.update(dt); },
  /** v2.70 · DUELOS contra el mago: ganchos activos (antes el árbitro
   *  dormía todo el campeonato). */
  onPoint(it) { if (CTRL) CTRL.onPoint(it); },
  onMatchOver(w) { if (CTRL) CTRL.onMatchOver(w); },
  // v3.16.0-AUD18 · NORMA DE EMOCIONES del núcleo (contrato opcional r57 —
  // repaso 2/N: hasta hoy el hook no existía y la norma moría en silencio)
  rivalEmocion(st, info) { if (CTRL) CTRL.rivalEmocion(st, info); },
  aiMul() {
    const g = GAME;
    if (!CTRL || !CTRL.active || !CTRL._rivalOn || !g ||
        g.rules.oppLabel !== 'wizard') return 1;
    return [1, 1.22, 1.5][CTRL.wizardLevel()] || 1;
  },
  /** GATILLO: salta la INTRO o acelera el CIERRE de la prueba (MAGIA2). */
  serveTrigger() { if (CTRL && CTRL.level) CTRL.level.trigger(); },
  reenter() { if (CTRL && CTRL.level && CTRL.level.active) CTRL.level.reenter(); },
  testStep(dt) { if (CTRL && CTRL.level) CTRL.level.step(dt); },
  testActive() { return !!(CTRL && CTRL.level && CTRL.level.active); },
  testHasRival() { return !!(CTRL && CTRL.level && CTRL.level.active && CTRL.level.useRealRival); },
  onTestRivalHit(ball) { if (CTRL && CTRL.level && typeof CTRL.level.onRivalHit === 'function') CTRL.level.onRivalHit(ball); },

  /* v2.96 · REJUGAR etapas superadas (mapa + gatillo, vía núcleo) */
  replayMap() { return CTRL ? CTRL.replayMap() : null; },
  replayHover(idx) { if (CTRL) CTRL.replayHover(idx); },
  replayLaunch(idx) { if (CTRL) CTRL.replayLaunch(idx); },
  refreshMap() { if (CTRL) CTRL.refreshMap(); },
  setStageSelectMode(on) { if (CTRL) CTRL.setStageSelectMode(on); },
};

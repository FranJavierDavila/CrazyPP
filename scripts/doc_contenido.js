// Contenido del documento CrazyPP · Mejoras de uso, calidad y comercialización.
// DSL: h1/h2 (niveles de encabezado), p (párrafo justificado), b (viñeta),
// num (lista numerada con referencia única), table (tabla con cabecera),
// ficha (ficha de fase: encabezado H2 + tabla etiqueta/valor), note (nota gris).
// Todo el texto en castellano; comillas latinas «» dentro de cadenas dobles.

const META = {
  titulo: "CrazyPP · Mejoras de uso, calidad y comercialización",
  subtitulo: "Verificaciones de código · Plan de fases 255-265 · Diseño del modo demo CRAZY RALLY",
  label: "PRODUCT IMPROVEMENT PLAN",
  metaLines: [
    "Proyecto: CrazyPP — tenis/pádel VR con superpoderes (Three.js)",
    "Documento interno de trabajo para el dueño",
    "Fecha: 10 de diciembre de 2026",
    "Estado del código: v3.11.30-FLUID2 construida · despliegue pendiente de GIT_TOKEN",
  ],
  footerLeft: "CrazyPP · repositorio FranJavierDavila/CrazyPP",
  footerRight: "10/12/2026",
  cabecera: "CRAZYPP · PLAN DE MEJORAS · FASE 255 CRAZY RALLY",
};

const CAP1 = [
  { t: "h1", x: "1 · Resumen ejecutivo" },
  { t: "p", x: "Este documento responde a la pregunta del dueño: qué es mejorable en CrazyPP desde el punto de vista de uso, calidad y comercialización. Reúne tres piezas de trabajo que estaban pendientes de dejar por escrito: las verificaciones de código que quedaron abiertas en la revisión anterior (ejecutadas hoy contra el árbol real del proyecto), el plan de fases numeradas de la 255 a la 265 con su ficha de impacto, esfuerzo, éxito y dependencias, y el diseño completo del modo demo CRAZY RALLY, que abre la fase 255 y nace como gancho de captación para visitantes que todavía no tienen visor de realidad virtual." },
  { t: "p", x: "Las conclusiones principales son cuatro. Primera: la calidad técnica del juego está madura — dieciséis superpoderes operativos, red en línea estable, vigilante anti-bloqueo y dos fases de fluidez recién terminadas—, de modo que el esfuerzo debe desplazarse hacia el uso y la comercialización. Segunda: los tres frentes comerciales sin cubrir son la ausencia total de vía de pago, la progresión guardada solo en el navegador (sin sincronización) y la falta de un gancho de captación para quien no juega en VR. Tercera: CRAZY RALLY ataca el tercer frente con esfuerzo medio-bajo y sin tocar ni una línea del juego VR, gracias al protocolo de rama aislada que se describe en el capítulo 6. Cuarta: el despliegue de la versión FLUID2 ya terminada sigue bloqueado por un único dato: el token de GitHub, que el dueño debe pegar en el chat para que el despliegue pueda salir." },
  { t: "p", x: "El orden recomendado de trabajo es 255 → 257 → 259 → 261 → 263, con las fases 256 y 262 intercalables por su coste reducido, y la fase STORE1 (monetización real) marcada como condicional: hasta que no exista una decisión sobre la vía de pago, cualquier trabajo de cobros es papel mojado. Todo el plan es ajustable por el dueño antes de arrancar la rama de la fase 255." },
];

const CAP2 = [
  { t: "h1", x: "2 · Estado actual: versiones, despliegue y bloqueo" },
  { t: "h2", x: "2.1 · Cadena de versiones" },
  { t: "p", x: "El proyecto vive en producción en GitHub Pages (franjavierdavila.github.io/CrazyPP), servido desde la rama pages. La cadena de versiones reciente queda así:" },
  { t: "table", title: "Tabla 1 — Cadena de versiones y dónde vive cada una", widths: [16, 30, 27, 27],
    header: ["Versión", "Contenido", "Estado", "Dónde vive"],
    rows: [
      ["v3.11.28-BLINDAJE1", "Blindaje de producción (fases 251-252)", "Desplegada", "Producción: la que ve el dueño al abrir la web"],
      ["v3.11.29-FLUID1", "Gobernador de fluidez (fase 253, r253): reloj real de vuelo, épocas de rendimiento, escalera de frames con menú protegido", "Construida, QA verde, sin publicar", "Repositorio local (worklog §148)"],
      ["v3.11.30-FLUID2", "El gobernador recupera el remedio por-frame (fase 254, r254): adiós a las sobrecargas ocultas en el rally", "Construida, QA verde, sin publicar", "Commit d517780 de main en este repositorio"],
    ] },
  { t: "p", x: "FLUID2 está cerrada y verificada: golden del build 6e5112b4 (2.985.154 bytes, byte-exacto), sello del service worker crazypp-v3.11.30-FLUID2 y los cuatro ZIPs de release generados con test de integridad (COMPLETO, ligera, CLOUDFLARE y SOLO). La batería de regresión quedó verde por completo: sincronización 33/33, mesas 34/0, blind1 verde, saque r251 PASS, rendimiento 16/0 y versión 29/0, con cero pageerrors en el arranque en vivo. Es, sencillamente, la mejor versión del juego construida hasta hoy." },
  { t: "h2", x: "2.2 · Por qué el dueño solo ve BLINDAJE1" },
  { t: "p", x: "El diagnóstico hecho en la sesión anterior se mantiene: las versiones FLUID1 y FLUID2 se construyeron y validaron, pero nunca llegaron a GitHub, porque el push exige el token GIT_TOKEN y el token era efímero: el sandbox lo purga al reciclarse y, por seguridad de la casa, jamás se guarda en ficheros del proyecto. Resultado: producción (rama pages en GitHub) sigue sirviendo v3.11.28-BLINDAJE1, que es exactamente lo que el dueño ve al abrir la web." },
  { t: "p", x: "El estado verificado hoy en el repositorio es mejor de lo que parecía: el contenido FLUID2 completo está guardado en el commit d517780 de la rama main, que está un único commit por delante de origin/main. Verificaciones de hoy: el game.html del árbol tiene golden 6e5112b4 byte-exacto, el sw.js lleva el sello crazypp-v3.11.30-FLUID2 y el árbol de trabajo está limpio. Publicar FLUID2 equivale, por tanto, a un único push de main seguido del pipeline de despliegue." },
  { t: "h2", x: "2.3 · Despliegue ensayado en local y pasos restantes" },
  { t: "p", x: "El pipeline oficial de despliegue (deploy_pages.py) se ejecutó completo en local durante la sesión anterior: ensambló las casi mil ficheros del sitio, creó el commit de la rama pages y pasó el smoke de Playwright con 221 peticiones, cero fallos y cero pageerrors. Ese ensayo demostró que el pipeline está listo; el commit ensayado no persiste entre reciclajes del sandbox y se reconstruye al reejecutar. Los pasos restantes son mecánicos:" },
  { t: "num", ref: "pasos-despliegue", items: [
    "El dueño pega el GIT_TOKEN en el chat (solo por el chat; el pipeline solo lo acepta por entorno y se niega a leerlo de ficheros).",
    "Push de main a GitHub (un único commit: d517780 con el contenido FLUID2 completo).",
    "Reejecutar deploy_pages.py con --push para reconstruir y publicar la rama pages.",
    "Publicar el Release con los cuatro ZIPs de la v3.11.30.",
    "Ejecutar verify_pages_live.py para confirmar en vivo que producción sirve FLUID2 (golden y sello).",
    "Avisar al dueño: al recargar la página, el service worker (con skipWaiting y claim) activa FLUID2 sola y desaparece BLINDAJE1.",
  ] },
  { t: "note", x: "Mientras tanto, el dueño puede jugar ya a FLUID2 en local: los ZIP ligera (58 MB) y COMPLETO (186 MB) de la v31130-fluid2 están en la carpeta de descargas entregadas." },
];

const CAP3 = [
  { t: "h1", x: "3 · Verificaciones de código" },
  { t: "p", x: "Las siete verificaciones que quedaron señaladas en la revisión de mejoras se han ejecutado hoy contra el árbol real (game.html de FLUID2, 58.377 líneas). El método ha sido búsqueda exhaustiva en el código más lectura de los bloques implicados; cada ficha indica qué existe, qué falta y qué fase del plan lo cubre. La tabla resume; las fichas detallan." },
  { t: "table", title: "Tabla 2 — Resultado de las siete verificaciones", widths: [26, 22, 52],
    header: ["Verificación", "Resultado de hoy", "Acción propuesta"],
    rows: [
      ["Tutorial / onboarding", "Existe (La Academia Crazy)", "Fase 256 TUTOR1: telemetría de abandono, versión EN completa y micro-lecciones"],
      ["Modo plano sin visor", "No existe en el VR", "Fase 255 CRAZY RALLY lo cubre por la vía comercial correcta"],
      ["Modo zurdo", "Existe y mayoritariamente cubierto", "Pasada residual de textos y panelas sin espejar dentro de 261 FEEL1"],
      ["Sistema de pagos", "No existe (0 coincidencias reales)", "STORE1 condicional: exige decidir antes la vía de pago"],
      ["Subtítulos del árbitro / recordatorio de descanso", "No existe (0 coincidencias)", "Material de 262 AUDIO1: subtítulos ES/EN y aviso suave de descanso"],
      ["Progresión local vs sincronizada", "100 % local (localStorage pp_*)", "Backup exportable o cuenta ligera antes de STORE1"],
      ["Catálogo real de poderes del VR", "Resuelto: 16 poderes verificados", "Base directa del port a CRAZY RALLY (tabla completa en el capítulo 5)"],
    ] },
  { t: "h2", x: "3.1 · Tutorial y onboarding: La Academia Crazy" },
  { t: "p", x: "Existe desde la v3.6.51 (r59): un tutorial interactivo de tres minutos con práctica real, con la pregunta «¿PRIMERA VEZ?» al arrancar y entrada propia en el menú de jugar («Partido · Carrera · Entrenamiento · Supervivencia · Tutorial»). Es una base sólida y poco común en proyectos de este tamaño. Los huecos detectados: el texto base está en castellano con claves en inglés parciales, no hay telemetría que mida cuántos jugadores lo abandonan y en qué paso, y no enseña los contenidos avanzados (saque con efecto y el universo de DUELOS LOCOS). La fase 256 TUTOR1 cubre los tres huecos; medir el abandono es la clave, porque un tutorial que no se termina es publicidad perdida." },
  { t: "h2", x: "3.2 · Modo plano sin visor" },
  { t: "p", x: "El núcleo del juego es una sesión XR: no existe ningún modo jugable fuera del visor dentro de game.html. Es una carencia solo desde el punto de vista comercial —para probar el juego sin visor—, y la respuesta no es simular el VR en pantalla (el dueño descartó esa vía con razón: «está muy lejos de la experiencia en VR»). La respuesta correcta es la fase 255: CRAZY RALLY, una demo 2D independiente en rutas propias que enseña el ADN del juego (poderes, tono, locura) y empuja al visitante hacia el visor." },
  { t: "h2", x: "3.3 · Modo zurdo" },
  { t: "p", x: "Existe y está mayoritariamente resuelto en el código: el cambio de pala de mano con A/X funciona también en el PRO TRAINING (anotado expresamente para zurdos), los campeonatos permiten cambiar la raqueta de mano, el rival zurdo del catálogo pelea con el brazo izquierdo y la postura de preparación se describe espejada en el entrenamiento. La verificación residual es de acabado, no de arquitectura: recorrer menús, avisos y animaciones en busca de textos o panelas que aún no se espejan. Esa pasada residual encaja dentro de la fase 261 FEEL1, que ya es el pulido general de la sensación de juego." },
  { t: "h2", x: "3.4 · Sistema de pagos" },
  { t: "p", x: "Confirmado: no existe ningún sistema de pagos. La búsqueda exhaustiva de stripe, paypal, checkout, pasarela y payment sobre el código produce una única coincidencia, que es un falso positivo (el método onSelfcheckOutdated, que contiene la secuencia «checkOut» por azar). La tienda actual funciona con moneda del juego guardada en el propio navegador (pp_compras) y un precio único por superpoder (500 unidades, constante TIENDA_PODER_COSTE). La implicación comercial es directa: la fase STORE1 de monetización real exige antes dos decisiones del dueño —el procesador de pagos externo y la política de cuentas—, porque hoy ni siquiera existe la infraestructura mínima de cobro ni una progresión que merezca la pena sincronizar." },
  { t: "h2", x: "3.5 · Subtítulos del árbitro y recordatorio de descanso" },
  { t: "p", x: "No existe ninguno de los dos: cero coincidencias para subtítulos y llamadas del árbitro en texto, y cero para recordatorio de descanso (las pausas que sí existen son las mecánicas del juego entre sets, no un aviso de bienestar). El coste de añadirlos es bajo y el valor, alto: el juego ya tiene el banco de voces sintéticas ES/EN de la casa (el mismo que nombra los superpoderes), así que los subtítulos son una traducción de lo que ya suena, con beneficio directo de accesibilidad y de comprensión inmediata para quien juega sin audio. El aviso suave de descanso (un recordatorio cada cierto tiempo de sesión en el visor) es bienestar puro y refuerza la imagen de calidad. Ambas piezas están asignadas como material de la fase 262 AUDIO1." },
  { t: "h2", x: "3.6 · Progresión local frente a sincronizada" },
  { t: "p", x: "Toda la progresión vive en el navegador, sin sincronización con la nube. El inventario real de claves lo confirma: carrera (pp_carrera_v1), compras (pp_compras), estilo (pp_estilo_v1), arcade (pp_arcade_powers, pp_arcade_rank, pp_arcade_stage, pp_arcade_streak, pp_arcade_trophy, pp_arcade_wins), campeonatos (pp_champ_*), amigos (pp_amigos_v1), desafíos (pp_desafio_v1) y una larga familia de preferencias. El riesgo es evidente: cambiar de dispositivo, limpiar el navegador o perder el perfil borra cientos de horas de progresión. Antes de cualquier monetización real (STORE1) hace falta un seguro: o un backup exportable/importable en un fichero, o una cuenta ligera con guardado en la nube. Es la decisión previa más barata y más rentable del plan." },
  { t: "h2", x: "3.7 · Catálogo real de poderes del VR" },
  { t: "p", x: "Resuelto hoy, y es la pieza que desbloquea el diseño de la demo. El registro PODERES_PALA del VR contiene dieciséis superpoderes operativos, cada uno con su duración exacta (ARCANO_CFG.ventanas), su tipo y color para la Galería del Arcano (ARCONO_TIPOS: ataque en naranja, defensa en verde, distracción en lila), su voz ES/EN del banco Piper y su icono — varios con arte del propio dueño, como Oscuridad y Criptonita. El desbloqueo se consigue ganando campeonatos, la BOLA LOCA nace desbloqueada de serie, el coste único en tienda es de 500 y en los DUELOS LOCOS online el surto parte del trío netcode-safe (gigante, fuego, loca). La tabla completa con el efecto adaptado a 2D está en la sección 5.5; ese port es el corazón de CRAZY RALLY y su mayor ventaja frente a una demo genérica: el visitante prueba poderes que luego experimentará de verdad en el visor." },
];

const CAP4_INTRO = [
  { t: "h1", x: "4 · Plan de fases 255-265" },
  { t: "p", x: "Las once fases siguientes más una fase condicional se numeran en el orden en que se recomienda arrancarlas, no en orden alfabético ni por capricho: primero lo que trae jugadores y no bloquea nada, después lo que retiene, y al final lo condicionado a decisiones externas. Cada fase lleva su ficha con impacto, esfuerzo, criterio de éxito medible y dependencias. Las valoraciones de impacto y esfuerzo son estimaciones de trabajo hechas para poder comparar fases entre sí, no compromisos: el dueño las ajusta y el plan se recalcula. La tabla maestra resume; las fichas desarrollan." },
  { t: "table", title: "Tabla 3 — Plan maestro de fases", widths: [10, 30, 14, 16, 30],
    header: ["Fase", "Título", "Impacto", "Esfuerzo", "Dependencia clave"],
    rows: [
      ["255", "CRAZY RALLY — demo 2D de embudo", "ALTO", "MEDIO-BAJO", "Ninguna del VR (rama aislada)"],
      ["256", "TUTOR1 — telemetría del tutorial + EN", "MEDIO", "MEDIO", "Ideal tras 255 (comparar visitantes)"],
      ["257", "MARCA1 — marca visible en partida", "MEDIO", "BAJO", "Ninguna"],
      ["258", "CLIPS1 — clips compartibles", "ALTO", "MEDIO-ALTO", "257 (marca ya visible)"],
      ["259", "TIENDA2 — ampliación del catálogo", "MEDIO", "MEDIO", "Conviene antes de STORE1"],
      ["260", "TEMPORADA1 — retos y recompensas", "ALTO", "ALTO", "259 (economía saneada)"],
      ["261", "FEEL1 — pulido de game feel", "MEDIO", "MEDIO", "Ninguna"],
      ["262", "AUDIO1 — subtítulos y descanso", "BAJO-MEDIO", "BAJO-MEDIO", "Ninguna"],
      ["263", "DOBLES1 — modo dobles 2×2", "ALTO", "ALTO", "Red estable (ya verde r75-r77)"],
      ["264", "IDIOMAS1 — ampliación de idiomas", "MEDIO", "MEDIO", "256 (EN del tutorial)"],
      ["265", "ROBUSTA1 — robustez general", "MEDIO", "MEDIO", "Todas las anteriores"],
      ["C", "STORE1 — monetización real (CONDICIONAL)", "ALTO (si llega)", "ALTO", "Vía de pago (no existe hoy) + 259 + 260"],
    ] },
  { t: "p", x: "Orden recomendado: 255 → 257 → 259 → 261 → 263. La lógica detrás del orden: la 255 trae jugadores nuevos sin tocar el VR; la 257 es la más barata de todas y multiplica el recuerdo de marca justo cuando la demo empieza a traer visitas; la 259 prepara la economía para que la 260 (temporada, la gran palanca de retención) tenga material que recompensar; la 261 pule la sensación de golpeo, que es la carta de calidad del juego; y la 263 (dobles) convierte el juego en social, la mejor palanca de boca a boca. Las fases 256 y 262 se intercalan en cualquier hueco por su coste reducido. STORE1 permanece congelada hasta que exista decisión de pagos y cuenta." },
];

const CAP4_FICHAS = [
  { t: "ficha", title: "Fase 255 · CRAZY RALLY — demo 2D de embudo (el gancho)", rows: [
    ["Impacto", "ALTO en adquisición: convierte visitantes anónimos de la web en jugadores que ya han probado el ADN del juego (poderes y locura) sin necesitar visor."],
    ["Esfuerzo", "MEDIO-BAJO: canvas 2D propio, física minúscula, port del catálogo de poderes ya construido; nada del VR se toca."],
    ["Éxito", "Porcentaje de visitantes de la demo que juega al menos una partida, y porcentaje que pulsa el CTA hacia la página del juego o el ZIP de descarga."],
    ["Dependencias", "Ninguna del VR: se construye en la rama aislada embudo1 y se valida antes de numerarse (capítulo 6)."],
  ] },
  { t: "ficha", title: "Fase 256 · TUTOR1 — tutorial medido y en inglés", rows: [
    ["Impacto", "MEDIO: un tutorial que se termina convierte curiosos en jugadores; hoy se manda a la Academia sin saber si sale viva."],
    ["Esfuerzo", "MEDIO: telemetría de pasos, traducción EN completa del guion y dos micro-lecciones nuevas (saque con efecto, DUELOS LOCOS)."],
    ["Éxito", "Caída medible del abandono por paso; aumento del porcentaje de nuevos jugadores que terminan la Academia."],
    ["Dependencias", "Ninguna dura; conviene arrancarla cuando la 255 ya traiga visitantes, para comparar antes y después."],
  ] },
  { t: "ficha", title: "Fase 257 · MARCA1 — la marca en los momentos cimeros", rows: [
    ["Impacto", "MEDIO y barato: sellos de marca, splash y nombre en marcador, fin de partida y clips; el juego deja de ser anónimo en una captura de pantalla."],
    ["Esfuerzo", "BAJO: es la fase más barata del plan; arte propio ya existe (insignias, sellos y fondos del dueño)."],
    ["Éxito", "Recuerdo de marca en preguntas de visita corta (¿qué juego era?) y marca legible en cada captura compartida."],
    ["Dependencias", "Ninguna; y desbloquea el valor de la 258 (clips con marca)."],
  ] },
  { t: "ficha", title: "Fase 258 · CLIPS1 — los mejores puntos, compartibles", rows: [
    ["Impacto", "ALTO en viralidad: un smash con BOLA LOCA grabado y compartido vale más que cualquier anuncio; los puntos de CrazyPP son de por sí materia prima de clips."],
    ["Esfuerzo", "MEDIO-ALTO: captura de los últimos segundos con marca de agua, exportación directa a fichero y carta de compartir."],
    ["Éxito", "Número de clips exportados por partida; tráfico entrante desde enlaces compartidos."],
    ["Dependencias", "257 (para que el clip salga marcado); la telemetría respeta pp_tele como siempre."],
  ] },
  { t: "ficha", title: "Fase 259 · TIENDA2 — economía con más catálogo", rows: [
    ["Impacto", "MEDIO: más skins de bola, palas y objetos sobre la tienda TIENDA1 existente (pp_compras); da sentido a acumular moneda."],
    ["Esfuerzo", "MEDIO: rejilla de catálogo y precios sobre las constantes existentes (el coste único 500 ya tiene su sitio)."],
    ["Éxito", "Moneda gastada por jugador activo y porcentaje de jugadores con al menos una compra en moneda del juego."],
    ["Dependencias", "Ninguna dura; es el prerequisite natural de TEMPORADA1 y STORE1."],
  ] },
  { t: "ficha", title: "Fase 260 · TEMPORADA1 — retos semanales y recompensas", rows: [
    ["Impacto", "ALTO en retención: una temporada con retos semanales da razón para volver cada semana, que es la métrica que más importa a partir de aquí."],
    ["Esfuerzo", "ALTO: calendario, progreso, recompensas escalonadas y cambios de temporada sin romper la progresión local."],
    ["Éxito", "Jugadores activos semanales y porcentaje de retos completados por temporada."],
    ["Dependencias", "259 (economía con catálogo que recompensar)."],
  ] },
  { t: "ficha", title: "Fase 261 · FEEL1 — el golpeo perfecto", rows: [
    ["Impacto", "MEDIO: es la carta de calidad del juego; cada mejora de haptics, partículas y cámara se nota en la primera mano."],
    ["Esfuerzo", "MEDIO: barrido de game feel (haptics por tipo de golpe, partículas de impacto, encuadre de cámara) más la pasada residual del modo zurdo (3.3)."],
    ["Éxito", "Encuesta corta de sensación de golpeo y caída de quejas de «pala lejana» o impactos confusos."],
    ["Dependencias", "Ninguna."],
  ] },
  { t: "ficha", title: "Fase 262 · AUDIO1 — subtítulos del árbitro y descanso", rows: [
    ["Impacto", "BAJO-MEDIO en horas jugadas, ALTO en accesibilidad y en imagen de calidad; barato porque el banco de voces ES/EN ya existe."],
    ["Esfuerzo", "BAJO-MEDIO: subtítulos de las llamadas existentes (árbitro, poderes, avisos) y el recordatorio suave de descanso."],
    ["Éxito", "Subtítulos activados por defecto y ningúna llamada audible sin su texto; avisos de descanso con tasa de aceptación."],
    ["Dependencias", "Ninguna."],
  ] },
  { t: "ficha", title: "Fase 263 · DOBLES1 — 2×2, el modo social", rows: [
    ["Impacto", "ALTO en social: dobles multiplica las sesiones compartidas (dos jugadores por visor o pareja online) y es el modo más pedido en juegos de raqueta."],
    ["Esfuerzo", "ALTO: roles de pareja, cobertura de pista, marcador de cuatro y reglas ITTF de dobles adaptadas a las locuras de la casa."],
    ["Éxito", "Porcentaje de partidas jugadas en dobles y sesiones creadas por invitación."],
    ["Dependencias", "La red ya está estable (garantía r75-r77 con TURN y cadencia 72); la complejidad es de diseño de juego, no de red."],
  ] },
  { t: "ficha", title: "Fase 264 · IDIOMAS1 — más mercados", rows: [
    ["Impacto", "MEDIO: los textos ya tienen arquitectura bilingüe ES/EN; ampliar idiomas abre mercados sin tocar mecánica."],
    ["Esfuerzo", "MEDIO: internacionalizar las cadenas base restantes y decidir idiomas por tamaño de mercado (francés, alemán, portugués, italiano)."],
    ["Éxito", "Sesiones por idioma nuevo y retención de los jugadores que entran por ese idioma."],
    ["Dependencias", "256 (tutorial ya en EN, el texto más crítico)."],
  ] },
  { t: "ficha", title: "Fase 265 · ROBUSTA1 — blindaje general de fin de ciclo", rows: [
    ["Impacto", "MEDIO: consolidación de todos los frentes abiertos del ciclo (edge cases, visores nuevos, red adversa, batería de casco)."],
    ["Esfuerzo", "MEDIO: barrido guiado por los informes del vigilante r96 y las telemetrías del ciclo."],
    ["Éxito", "Caída de informes de bloqueo y errores por sesión respecto al arranque del ciclo."],
    ["Dependencias", "Todas las anteriores (es el cierre del ciclo 255-265)."],
  ] },
  { t: "ficha", title: "Fase C · STORE1 — monetización real (CONDICIONAL)", rows: [
    ["Impacto", "ALTO si llega: es la única fase que convierte jugadores en ingresos directos."],
    ["Esfuerzo", "ALTO: procesador de pagos externo, política de cuentas, impuestos regionales y legitimidad legal del cobro."],
    ["Éxito", "Conversión de visitantes a pagadores e ingreso medio por usuario activo."],
    ["Dependencias", "Duro: la vía de pago decidida por el dueño (hoy no existe ninguna, verificación 3.4) más 259 y 260 para que haya algo que merezca comprar."],
  ] },
];

const CAP5 = [
  { t: "h1", x: "5 · Diseño del modo demo CRAZY RALLY (fase 255)" },
  { t: "h2", x: "5.1 · Objetivo y decisión de diseño" },
  { t: "p", x: "CRAZY RALLY es el gancho de captación de CrazyPP: una partida rápida 2D con superpoderes que cualquier visitante de la web juega en el navegador, sin visor y sin instalación, y que le enseña el ADN del juego en dos minutos. La decisión de diseño la tomó el dueño después de descartar con razón la primera idea (simular el ping pong clásico en el ordenador con mapa ratón-pala y ventanas de timing): «está muy lejos de la experiencia en VR». En su lugar, la demo aprovecha lo que ya funciona y es exclusivo de esta casa: la partida rápida con superpoderes de los modos arcade del VR. La demo no compite con el visor; es el escaparate que manda al visor." },
  { t: "p", x: "La consecuencia práctica de esa decisión es que el control es deliberadamente simple y honesto: la habilidad está en mover el ratón, no en pulsar en el momento justo. Nada de ventanas de timing ni Quick Time Events. El visitante aprende el mapa de control en cinco segundos y el resto de la partida lo enseña el catálogo de poderes." },
  { t: "h2", x: "5.2 · Alcance estricto" },
  { t: "p", x: "La demo es una web independiente dentro del mismo repositorio, en rutas propias bajo public/demo/, con canvas 2D propio, HTML, CSS y JavaScript propios. Prohibido tocar game.html, los módulos del VR (modules/), el sw.js del juego ni cualquiera de sus assets compartidos; los únicos ficheros reutilizados del VR son los iconos PNG de poderes (poder_XX.png) y las voces de concesión ES/EN, copiados a la carpeta de la demo para no crear dependencias de ruta con el juego. El build, el QA y los sellos son propios de la demo. Si el dueño no aprueba el resultado, la rama se archiva y el coste de la decisión es cero." },
  { t: "h2", x: "5.3 · Control: el ratón es la pala (1:1)" },
  { t: "p", x: "El mapa exacto ratón-pala, sin aceleración ni suavizado: la pala sigue al cursor en todo momento dentro de la mitad de pista propia. Velocidad del gesto en el instante del impacto es la potencia del golpe: un gesto suave deja la bola corta y un gesto rápido la lanza profunda. La curvatura del gesto (girar la muñeca al final del movimiento, es decir, el arco que traza el cursor) imprime efecto a la bola: el mismo gesto con arco curva la trayectoria tras el bote. En móvil, el dedo manda con el mapa idéntico: tocar y arrastrar es mover la pala, y la velocidad y curvatura del arrastre pintan lo mismo que el ratón." },
  { t: "h2", x: "5.4 · Física 2D propia" },
  { t: "p", x: "Vista cenital de la mesa completa con ambos jugadores. La bola vive con tres variables: velocidad, efecto y altura simulada. El vuelo se lee con pseudo-3D ligero: la bola dibuja una sombra en el suelo que se separa de la bola según la altura, y el tamaño de la bola crece y decrece con la altura, de modo que el jugador lee el globo del saque y el bote sin necesidad de perspectiva real. La red está en el centro como línea de bote alto; la bola solo pasa si su altura simulada supera la red en el cruce. Arrastre suave del aire y rebotes en bordes. Nada de la física c04/c05 del VR entra aquí: el motor 2D propio tiene un objetivo de menos de quinientas líneas, con pruebas propias de trayectoria y bote." },
  { t: "h2", x: "5.5 · Poderes: el port del catálogo real del VR" },
  { t: "p", x: "El corazón de la demo. La barra de poder se llena jugando (por cada bote propio en la mesa rival y por cada punto ganado); al llenarse, sale un poder AL AZAR de los disponibles en la demo y se activa con un clic o tecla. Regla de la casa FASE 160 respetada: un solo superpoder activo a la vez («Ya hay un superpoder activo · espera a que termine»), y los poderes nuevos entran siempre al final del registro (patrón r25, r33, FASE 160 y r108 de la casa). La tabla siguiente es el catálogo real verificado hoy en el VR (sección 3.7) con su efecto adaptado al plano 2D; las duraciones y tipos son las del juego original, no inventadas." },
  { t: "table", title: "Tabla 4 — Catálogo real de 16 poderes del VR y su adaptación a CRAZY RALLY", widths: [24, 9, 15, 52], small: true,
    header: ["Poder (nombre real)", "Dur.", "Tipo", "Efecto adaptado a la demo 2D"],
    rows: [
      ["POTENCIADOR DE PALA GIGANTE", "15 s", "Defensa", "Tu pala crece ×1,6 durante la ventana; apilable sumando 15 s por carga, como en el VR."],
      ["POTENCIADOR DE SÚPER EFECTO", "10 s", "Ataque", "El arco de tu gesto imprime el triple de curvatura (spin ×3): botes que muerden los lados."],
      ["POTENCIADOR DE SÚPER IMÁN", "10 s", "Defensa", "Impacto asistido: tus golpes entran siempre (la pala atrae la bola si pasa cerca, más fuerte y rápida)."],
      ["PORTAL DIMENSIONAL", "8 s / 3 golpes", "Distracción", "Un vórtice en el centro: durante la ventana, tus 3 primeros golpes teletransportan la trayectoria al cruzarlo."],
      ["POTENCIADOR DE CLONACIÓN", "10 s", "Defensa", "Dos palas fantasma cubren tus laterales y cazan el 90 % de las bolas escapadas, igual que en el VR."],
      ["POTENCIADOR DE SÚPER RED", "10 s", "Defensa", "La red crece al doble de su altura: las bolas altas del rival se estrellan durante la ventana."],
      ["POTENCIADOR DE SÚPER ELECTRICIDAD", "10 s", "Ataque", "Nubes con rayos sobre el lado rival; si un rayo intercepta la bola del rival, se rompe en pedacitos negros y pierde el punto (como la spec literal del dueño)."],
      ["SUPERPODER DE FÉNIX", "10 s", "Ataque", "Bola de fuego con la probabilidad de salida reforzada del VR (FENIX_OUT_P 0,15); ascuas al golpear pala y mesa."],
      ["SUPERPODER DE CRONO", "10 s", "Distracción", "Tiempo lento: la bola vuela al 62 % de su velocidad, con anillos de reloj; se restaura exacta al acabar."],
      ["SUPERPODER DE OSCURIDAD", "20 s", "Distracción", "Niebla densa sobre el lado rival: su visibilidad de la bola cae y la IA manda fuera el 35 % de sus devoluciones."],
      ["SUPERPODER PRISMA", "10 s", "Distracción", "Estela arcoíris de tu bola y guía de trayectoria de 3 segundos tras cada golpeo (prismaGuia)."],
      ["SUPERPODER ONDA DE CHOQUE", "10 s", "Ataque", "Tus smashes aturden al rival: la IA queda lenta 1-2 segundos tras cada golpe ganador."],
      ["SUPERPODER SALVAVIDAS", "10 s", "Defensa", "Una bola escapada se devuelve sola al 80 % de potencia, igual que la concesión del VR."],
      ["SUPERPODER ANCLA", "10 s", "Defensa", "Inmunidad: las cadenas del ancla bloquean los poderes del rival mientras dure la ventana."],
      ["BOLA LOCA", "10 s", "Distracción", "La bola crece ×1,65 con ciclo arcoíris y deriva aleatoria; es el poder de serie de la demo (nace desbloqueado, como en el VR)."],
      ["SUPER CRIPTONITA", "12 s", "Ataque", "Bola verde fosforito con estela verde; cada bote en la mesa rival siembra 1-5 cristales que frenan a un tercio y desvían al azar."],
    ] },
  { t: "p", x: "Para la demo se recomienda arrancar con el surto completo de los diez poderes más legibles en 2D (mega, efecto, iman, clon, red, elec, crono, oscuridad, bolaloca y cripto) y dejar los seis restantes como segunda oleada cuando el dueño valide. Las voces de concesión del banco Piper ES/EN ya construidas se usan tal cual: el visitante oye «¡BOLA LOCA!» con la misma voz que oirá en el visor." },
  { t: "h2", x: "5.6 · IA rival" },
  { t: "p", x: "Tres niveles con nombres de la casa: Novato, Rival y Bestia. La IA lee la física 2D propia (nada de la del VR) y su dificultad se modela con dos palancas honestas: precisión (probabilidad de devolver según la distancia de su pala a la bola) y velocidad máxima de desplazamiento. Cada nivel añade además una tasa de error propia y creciente con la presión: el Novato falla el doble que el Rival y la Bestia casi no falla pero pierde el 35 % de sus devoluciones bajo la niebla de OSCURIDAD, exactamente como su hermana del VR. La partida a 11 puntos con saque cada 2, según las reglas de la casa." },
  { t: "h2", x: "5.7 · HUD y presentación" },
  { t: "p", x: "Marcador grande arriba al estilo del juego, barra de poder lateral que se llena en vivo, icono del poder activo (los PNG del dueño reutilizados) con su nombre en mayúsculas y los segundos restantes de ventana, y aviso del bloqueo de un segundo poder con el texto de la casa («Ya hay un superpoder activo · espera a que termine»). La paleta y la tipografía son las de CrazyPP: el visitante debe reconocer la marca en la demo y en el visor como el mismo universo." },
  { t: "h2", x: "5.8 · CTA y embudo" },
  { t: "p", x: "Al terminar la partida (y también accesible desde el menú de la demo), la tarjeta final invita al paso siguiente: «Esto es solo la mitad de la locura — juega en realidad virtual», con un botón y un código QR que llevan a la página del juego y a los ZIP de descarga. El QR lleva un parámetro de origen en la URL (?origen=demo) para poder medir cuántas visitas llegan desde la demo. La tarjeta muestra también el marcador final y el poder más usado de la partida, que es el dato que el visitante comparte." },
  { t: "h2", x: "5.9 · Telemetría de la demo" },
  { t: "p", x: "Un único lote por partida, enviado al terminar, respetando el opt-out del dueño: si pp_tele está desactivado, no sale nada (protocolo de la casa). El lote lleva: partidas jugadas, duración, poderes usados, resultado, nivel de IA y clic del CTA con su origen. Nada de beacons por frame ni de eventos por golpe: la demo es ligera también en telemetría." },
  { t: "h2", x: "5.10 · QA propio y métricas de éxito" },
  { t: "p", x: "La demo lleva su propio arnés, separado del del VR: cero pageerrors en sesión completa, arranque por debajo de 3 segundos en conexión 4G simulada, 60 FPS sostenidos en el canvas 2D, pruebas de entrada con ratón y con táctil, y regresión visual del HUD tras cada cambio. Las métricas de éxito de la fase, como objetivos de referencia propuestos y ajustables por el dueño: al menos el 40 % de los visitantes de la demo juega una partida completa, al menos el 10 % pulsa el CTA, la primera carga no supera los 3 segundos y la sesión termina sin un solo error de página." },
];

const CAP6 = [
  { t: "h1", x: "6 · Protocolo de rama aislada embudo1" },
  { t: "p", x: "El dueño fijó la condición de partida: la demo se construye sin interferir en la rama principal ni en lo desplegado, y se incorpora solo cuando el gancho esté validado. El protocolo que lo garantiza tiene seis pasos y una garantía matemática: en todo momento, las rutas del VR en la rama embudo1 son idénticas byte a byte a las de main." },
  { t: "num", ref: "pasos-embudo1", items: [
    "Crear la rama embudo1 desde el estado FLUID2 (commit d517780 de main). Main y pages quedan matemáticamente intactas: cero diferencias en sus rutas.",
    "Todo el trabajo vive en rutas nuevas bajo public/demo/ (HTML, JS, CSS y assets propios de la demo). Prohibido tocar game.html, modules/, sw.js del VR o cualquier asset compartido.",
    "La demo se valida en local (URL del servidor de desarrollo y ZIP de prueba para el móvil) por el dueño ANTES de numerarse como fase.",
    "Si el dueño aprueba: la fase se numera como 255 con el procedimiento completo de la casa (sellos propios de la rama, worklog, golden de la demo, arnés verde y bump).",
    "Fusión a main y despliegue en el siguiente ciclo de release, junto al push de FLUID2 o justo después.",
    "Si el dueño no aprueba: la rama se archiva con todo su historial y main y pages siguen intactas. El coste de la decisión es cero.",
  ] },
  { t: "p", x: "Este protocolo convierte la fase 255 en la fase más segura del plan: el peor escenario posible es archivar una rama. Y si el gancho funciona, la incorporación a la rama principal hereda un QA ya cerrado en lugar de abrir un frente dentro del juego VR." },
];

const CAP7 = [
  { t: "h1", x: "7 · Checklist de validación del dueño" },
  { t: "p", x: "Cuando la demo esté construida en la rama embudo1, la validación del dueño sigue esta lista, en este orden. Cada criterio es una pregunta de sí/no que se responde jugando; si alguno falla, se corrige antes de numerar la fase." },
  { t: "table", title: "Tabla 5 — Checklist de validación de CRAZY RALLY", widths: [30, 70],
    header: ["Criterio", "Cómo lo comprueba el dueño"],
    rows: [
      ["El ratón es la pala", "Mueve el cursor por su mitad y confirma que la pala lo sigue exacto, sin retraso apreciable ni saltos."],
      ["El gesto manda", "Golpes suaves que van cortos, golpes rápidos que van profundos, y un gesto curvado que desvía la bola tras el bote."],
      ["Los poderes se sienten", "Llena la barra y activa al menos seis poderes distintos; cada uno cambia la partida y suena su voz de la casa."],
      ["Regla de un poder", "Con un poder en marcha, intenta activar otro: debe bloquearse con el aviso «Ya hay un superpoder activo · espera a que termine»."],
      ["IA justa", "Gana cómodo con Novato, sufre con Bestia; y comprueba que la niebla de OSCURIDAD la hace fallar."],
      ["CTA claro", "Al terminar la partida ve el QR y el botón; escanea el QR y llega a la página del juego con el parámetro de origen."],
      ["Arranque rápido", "Primera carga por debajo de 3 segundos y recarga con caché instantánea."],
      ["Móvil", "Juega una partida completa con el dedo en el teléfono, sin que la pala se pierda del dedo."],
      ["VR intacto", "Abre el juego VR y confirma que nada ha cambiado (golden 6e5112b4 igual y las rutas de la demo aparte)."],
      ["Telemetría opt-out", "Desactiva pp_tele, juega una partida y confirma que no sale ningún lote de datos."],
    ] },
];

const CAP8 = [
  { t: "h1", x: "8 · Próximos pasos" },
  { t: "p", x: "Tres movimientos, en este orden. Primero, el despliegue de FLUID2, bloqueado únicamente por el token: el dueño pega el GIT_TOKEN en el chat y se ejecuta la cadena de los seis pasos de la sección 2.3 (push de main, pipeline de pages, Release con los cuatro ZIPs, verificación en vivo y aviso). Es lo que hace que el dueño deje de ver BLINDAJE1 y juegue a la mejor versión construida hasta hoy. Segundo, la luz verde del dueño sobre este documento: cualquier ajuste del orden de fases o de la ficha de la 255 se aplica antes de arrancar. Tercero, con la luz verde puesta, se crea la rama embudo1 desde d517780 y se construye CRAZY RALLY según el capítulo 5, con validación del dueño antes de numerar la fase." },
  { t: "p", x: "La recomendación final del asistente es no demorar el despliegue de FLUID2: cada día en producción con BLINDAJE1 es un día en el que el dueño juega una versión más lenta que la que ya está construida y verificada, y el resto del plan (empezando por la demo que traerá visitantes) brilla más sobre la versión fluida. Con el token en el chat, el despliegue completo queda en una sola sesión." },
];

module.exports = { META, CAP1, CAP2, CAP3, CAP4_INTRO, CAP4_FICHAS, CAP5, CAP6, CAP7, CAP8 };

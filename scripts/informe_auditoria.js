// informe_auditoria.js — documento principal (usa informe_lib.js)
const {
  Document, Packer, Paragraph, TextRun, Header, Footer, PageNumber,
  NumberFormat, AlignmentType, HeadingLevel, PageBreak, SectionType,
  TableOfContents, LevelFormat,
} = require("docx");
const fs = require("fs");
const {
  P, FONT, body, bodyRuns, h1, h2, caption, figCaption, table, fig, buildCoverR1,
} = require("/home/z/my-project/scripts/informe_lib.js");

const CHARTS = "/tmp/charts_auditoria";
const SALIDA = "/home/z/my-project/download/auditoria_crazy_ping_pong_2026-12-14.docx";

const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };

function footerNum() {
  return new Footer({ children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080", font: FONT })],
  })] });
}
function headerTitulo() {
  return new Header({ children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Auditoría del proyecto Crazy Ping Pong · 14 de diciembre de 2026",
      size: 18, color: "808080", font: FONT })],
  })] });
}

// ════════ CUERPO ════════
const cuerpo = [];

// 1. Resumen ejecutivo
cuerpo.push(h1("1. Resumen ejecutivo"));
cuerpo.push(body("Esta auditoría revisa el estado del proyecto Crazy Ping Pong con fecha 14 de diciembre de 2026, tomando como referencia la punta de la rama principal en GitHub (commit a50929c8, fase 287, versión 3.11.76-AV3). Se han contrastado tres planos de despliegue: el repositorio remoto, el sitio publicado en GitHub Pages y el release publicado en la sección Releases, además del sistema propio de telemetría (Telémetro) y del proceso de construcción y control de calidad. El período de mejoras analizado abarca las fases 281 a 287, ejecutadas entre el 12 y el 14 de diciembre de 2026, un ritmo sostenido de siete fases con versiones etiquetadas en tres días."));
cuerpo.push(body("La conclusión general es positiva: el proyecto está activo, el sitio en producción sirve exactamente la misma versión que la punta de la rama principal (3.11.76-AV3, commit a50929c8) y la batería de verificación del Telémetro resultó en verde durante esta auditoría. La mejora más reciente y de mayor calado es la fase 287 (Avatares 3D completos), con 26.874 líneas añadidas en 40 ficheros: captura de movimiento con 15 clips y retargeting, un módulo de cinemática inversa de aproximadamente 400 KB, un constructor de avatares con tienda nativa, seguimiento VR de tres puntos y red de avatares."));
cuerpo.push(body("Se registran seis hallazgos, ninguno bloqueante pero dos de severidad media que conviene cerrar pronto: el release publicado más reciente sigue siendo el v3.11.75-TEL2 (la versión AV3 aún no tiene release ni paquetes descargables) y el sello de integridad (golden SHA256) quedó desfasado en la fase 287, lo que pone tres comprobaciones de la batería qa_version en rojo. La evidencia demuestra que la construcción es determinista y reproduce byte a byte el artefacto publicado, por lo que el desfase está en el registro del golden y no en el artefacto. Las recomendaciones priorizadas se detallan en el capítulo 7."));

// 2. Alcance y método
cuerpo.push(h1("2. Alcance y método de la auditoría"));
cuerpo.push(body("La auditoría cubre cuatro áreas: coherencia entre repositorio, sitio publicado y releases; inventario y valoración de las últimas mejoras introducidas (fases 281 a 287); salud del sistema de telemetría propio; y procesos de construcción, empaquetado y control de calidad. Los datos se recogieron el 14 de diciembre de 2026 mediante lectura del historial real de GitHub (el git local del entorno de trabajo estaba desfasado por un reciclado del sandbox y se realineó durante la propia auditoría), consultas a la API REST de GitHub para releases, comprobaciones HTTP contra el sitio publicado, y ejecución en vivo de las baterías de verificación del proyecto (qa_version y tel_probe) junto con medidas de peso (du) y de integridad (sha256)."));
cuerpo.push(body("Quedan fuera del alcance la auditoría de seguridad de dependencias de terceros, la medición de rendimiento en dispositivos físicos reales y la revisión de contenido de juego, que requieren entornos y sesiones específicos. Cuando un dato procede de un registro histórico del proyecto (por ejemplo, los tamaños aproximados del release GA2) se indica como tal; el resto de cifras del informe fueron medidas o verificadas directamente durante esta auditoría y son reproducibles con los scripts dejados en scripts/ del repositorio."));

// 3. Estado global
cuerpo.push(h1("3. Estado global del proyecto"));
cuerpo.push(body("El primer plano examinado es la coherencia entre los distintos lugares donde vive el proyecto. La tabla 1 resume el resultado: la punta de la rama principal y el sitio en producción coinciden exactamente, mientras que el release publicado más reciente corresponde a la fase anterior. El repositorio local del entorno de trabajo quedó alineado con la punta remota durante esta auditoría (antes apuntaba a una base antigua de la era r113, con 279 commits de distancia)."));
cuerpo.push(caption("Tabla 1: Coherencia entre los planos del proyecto (verificada el 14-dic-2026)"));
cuerpo.push(table(
  ["Plano", "Referencia", "Versión / estado"],
  [24, 38, 38],
  [
    ["GitHub · rama main", "commit a50929c8 (fase 287)", "3.11.76-AV3 · sincronizado"],
    ["Sitio en producción (Pages)", "PAGES-VERSION: fuente_commit a50929c8", "3.11.76-AV3 · en vivo, HTTP 200"],
    ["Releases · etiqueta Latest", "v3.11.75-TEL2 (14-dic, 17:16)", "un paso por detrás de main"],
    ["Repositorio local (sandbox)", "HEAD = a50929c8 tras alinear", "árbol limpio, 0 pendientes"],
    ["Colector del Telémetro (local)", "bun index.ts · :3007", "con claves · sonda en verde"],
  ]));
cuerpo.push(body("El segundo plano es el peso. El sitio desplegable suma 287,3 MB, un 29 por ciento del límite de 1.000 MB de GitHub Pages, y el contenido se concentra en dos carpetas: assets (135 MB, con audio, avatares, ficheros externos e interfaz) y championships (133 MB, los cuatro mundos de campeonato). El resto del sitio (el propio juego, las bibliotecas vendor y las páginas) ocupa solo 19,3 MB, como muestra la figura 1. El paquete Git del repositorio alcanza 961,75 MiB, valor que conviene vigilar porque ralentiza clonados y puede acercarse a límites operativos si sigue creciendo al ritmo actual."));
cuerpo.push(fig(`${CHARTS}/peso_public.png`, [1941, 1046]));
cuerpo.push(figCaption("Figura 1: Peso del contenido desplegable de public/ medido con du el 14-dic-2026"));
cuerpo.push(body("En Releases existen tres publicaciones: CRAZY PING PONG 3.11.52-GA2 (11 de diciembre), 3.11.50-INT6 (10 de diciembre) y 3.11.75-TEL2 (14 de diciembre, etiqueta Latest actual). El paquete COMPLETO creció de aproximadamente 186 MB en el release GA2 a 480 MB en el TEL2, un aumento del 158 por ciento en tres días, motivado principalmente por el contenido de assets y championships que se empaqueta desde public/."));

// 4. Últimas mejoras
cuerpo.push(h1("4. Las últimas mejoras introducidas (fases 281 a 287)"));
cuerpo.push(body("La tabla 2 enumera las siete fases del período auditado con su versión, fecha y volumen de código; la figura 2 representa las líneas añadidas por fase. El patrón es claro: tres fases de optimización y experiencia de arranque (FX7 a FX9), dos fases de construcción del Telémetro (TEL1 y TEL2), una fase de hardening del release (286b a 286d) y la fase 287, que multiplica por seis el volumen de las anteriores al incorporar los avatares 3D."));
cuerpo.push(caption("Tabla 2: Fases del período auditado (fechas y líneas de git show --shortstat)"));
cuerpo.push(table(
  ["Fase", "Versión", "Fecha", "Líneas (±)", "Mejora central"],
  [10, 16, 12, 18, 44],
  [
    ["281", "3.11.71-FX7", "12-dic", "+451 / 165", "Barrido de optimización con 4 agentes"],
    ["282", "3.11.72-FX8", "12-dic", "+477 / 25", "Presets de calidad Baja/Media/Alta"],
    ["283", "3.11.73-FX9", "13-dic", "+447 / 27", "Arranque caliente de VR bajo velo"],
    ["284", "3.11.74-TEL1", "13-dic", "+1.096 / 17", "Telémetro propio v1 (colector + puente)"],
    ["285", "3.11.75-TEL2", "13-dic", "+910 / 32", "Telémetro v2: perfiles y consola del dueño"],
    ["286", "3.11.75-TEL2", "13-dic", "+599 / 197", "Consola del dueño rediseñada"],
    ["287", "3.11.76-AV3", "14-dic", "+26.874 / 1.013", "Avatares 3D completos"],
  ]));
cuerpo.push(fig(`${CHARTS}/lineas_fase.png`, [1738, 1117]));
cuerpo.push(figCaption("Figura 2: Líneas añadidas por fase (insertions de los commits 6ca1dc54 a a50929c8)"));

cuerpo.push(h2("4.1 Fase 281 · FX7 · barrido de optimización"));
cuerpo.push(body("Un barrido con cuatro agentes de revisión cerró una lista de problemas de memoria y estabilidad. Se verificó la economía de monedas con delta de tiempo y pool de objetos (corrigiendo el bug del estallido de monedas al alcanzar el máximo y un overlay sin geometrías), se autorizó el ajuste P4 de resolución de render en nueve páginas y se introdujo arrastre con zona delimitada, reduciendo el consumo de ese mecanismo de 20,7 MB a entre 5 y 10 MB. Además se desactivaron los mipmaps en 17 texturas calientes, se neutralizó el churn de la red social en el marcador de partida y se redujo el coste de iteradores en el bucle caliente. La partida arrancó en 2.365 ms en la sonda de la propia fase."));

cuerpo.push(h2("4.2 Fase 282 · FX8 · presets de calidad y velo re-anclado"));
cuerpo.push(body("Ajustes incorpora tres presets de calidad gráfica (Baja, Media y Alta) que gobiernan sombras, tasa de render y escala en vivo, con el antialiasing multisample reservado a ALTA y aplicado al arrancar. El velo de carga se re-ancló al momento del revelado (matchT0), de modo que el contador de tiempo ya no nace bajo la pantalla negra, y el renderer.compile se limita a la primera ejecución. Se añadió la sonda probe_fx8_carga para medir el arranque. La fase quedó con QA 31/0, sonda 60/60 y la prueba del velo en PASS."));

cuerpo.push(h2("4.3 Fase 283 · FX9 · arranque caliente de VR"));
cuerpo.push(body("La primera entrada a modo VR prepara ahora todo lo pesado bajo el velo de Entrando: arsenal, voces, arco y compilación de shaders, con drenaje del trabajo a un presupuesto de unos 8 ms por fotograma seguro para XR y un techo de 6 segundos, y cierre armado al terminar. La fase añadió además telemetría para los dos fallos que hasta entonces eran mudos: voz_fallo (fallo de decodificación de la selección de voz) y xr_error en las dos capturas de portada, con una taxonomía en el módulo de arranque. La partida midió 2.606 ms con el velo en PASS."));

cuerpo.push(h2("4.4 Fase 284 · TEL1 · Telémetro propio v1"));
cuerpo.push(body("El proyecto estrenó sistema de telemetría propio bajo licencia MIT, independiente de cualquier servicio externo. El colector es un único fichero Bun con SQLite sin dependencias (mini-services/telemetria), con recepción de lotes de hasta 100 eventos, endpoint de salud, diez consultas REST, limitación de peticiones y clave de escritura. El puente en el juego (telEncola dentro de gaSend y gaEco) duerme por defecto y produce cero tráfico de red sin endpoint configurado; se alimenta cada 10 segundos y usa sendBeacon al cerrar la página, con sobreescritura por localStorage sin reconstruir. La fase dejó la sonda E2E del puente en verde y la batería tel_probe 14/14."));

cuerpo.push(h2("4.5 Fase 285 y 285b · TEL2 · perfiles completos y consola del dueño"));
cuerpo.push(body("El Telémetro v2 añadió dos tablas (jugadores y sesiones) alimentadas con cada lote: identidad mínima formada por pid pseudónimo persistente, nombre elegido por el jugador de hasta 12 caracteres, país derivado del idioma del sistema y red truncada (prefijo /24 en IPv4 y /48 en IPv6, sin almacenar nunca la IP completa). Incorporó el latido de 60 segundos solo para el Telémetro con fps vivo, y los endpoints de consulta: /api/en_linea, /api/jugadores, /api/jugador (con eco agregado de monedas y champ_rank), /api/sesiones y /api/sql restringida a sentencias SELECT con límite automático de 500 filas. La consola del dueño (metrics.html) se desplegó en Pages tras añadir la página a la lista blanca del ensamblador (fase 285b), con asistente de conexión donde la clave de lectura queda únicamente en el navegador del dueño. La privacidad se documenta en el worklog: sin geoip ni rastreadores, y borrado total de un jugador mediante un DELETE SQL."));

cuerpo.push(h2("4.6 Fase 286 · consola del dueño rediseñada"));
cuerpo.push(body("Metrics.html se reescribió íntegramente con tema vidrio oscuro, degradados indigo a cian y la fuente de marca Outfit cargada desde public/fonts. La consola muestra seis KPIs con iconos SVG y valores en degradado, cinco gráficas ECharts (servidas desde vendor local), modal de perfil de jugador con avatar y pid copiable, retención de cohortes a 1, 7 y 30 días, y auto-refresco cada 30 segundos con estado de conexión (vivo, en espera o fallo). La revisión de la fase registró cero desbordes a 375 px y cero errores de página, y la batería tel_probe se mantuvo en 33/33."));

cuerpo.push(h2("4.7 Fases 286b a 286d · hardening del release"));
cuerpo.push(body("Tres commits de mantenimiento cerraron fisuras de proceso detectadas en la propia operación de release. La sonda del puente quedó agnóstica de versión (esperaba el sello de la fase 284 y dejaba de funcionar con cada versión nueva). Las bases de datos SQLite del colector salieron del repositorio mediante .gitignore, separando datos de ejecución de código fuente. El release v3.11.75-TEL2 se publicó con sus cuatro paquetes (COMPLETO 480 MB, ligera sin campeonatos 146 MB, CLOUDFLARE 281 MB y SOLO del servicio live 1,9 MB) tras corregir un defecto real del empaquetado: los ZIP llevaban dos ficheros index.html (el redirect de la raíz y el juego renombrado), cuyo ganador al descomprimir es indefinido; desde la corrección cada paquete lleva el índice único del juego, verificado por tamaño. El completador de assets quedó parametrizado por VERSION.json en lugar de un glob fijo por release."));

cuerpo.push(h2("4.8 Fase 287 · AV3 · avatares 3D completos (la más reciente)"));
cuerpo.push(body("La fase 287 es la de mayor volumen del período: 40 ficheros modificados con 26.874 líneas añadidas y 1.013 eliminadas. Incorpora avatares 3D completos al juego: captura de movimiento con 15 clips (flujo Cascadeur a 30 FPS) y retargeting sobre el esqueleto b_female; un módulo de cinemática inversa (avatar_ik.js, aproximadamente 402 KB) presente en public/modules y en la fuente del juego; un constructor de avatares independiente (constructor_avatares.html, unos 174 KB) con kit de pruebas GLB en public/lab y un script de sincronización portable para Windows (sync_constructor_portable.ps1); tienda de avatares 3D nativa con catálogo dinámico; seguimiento VR de tres puntos con avatar visible en red; la red av3 sobre net_engine.js; la sincronización del saque de la IA y el gate del Nuevo Set."));
cuerpo.push(body("La fase incluye cinco suites de prueba nuevas con alrededor de 5.100 líneas en total (arnés del avatar skinned GLB/Mixamo, arnés de clips mocap reales, arnés de fluidez y timing de transiciones, arnés de la tienda con catálogo dinámico y arnés de tracking VR con avatar en red). La versión ya está desplegada en producción (Pages sirve la 3.11.76-AV3 desde el commit a50929c8). Esta es la única fase del período sin cifras de QA anotadas en el mensaje de commit ni entrada en el worklog, y es también la que dejó el sello golden desfasado; ambos puntos se desarrollan en los hallazgos H2 y H3."));

// 5. Evidencia
cuerpo.push(h1("5. Evidencia verificada durante la auditoría"));
cuerpo.push(body("Todas las comprobaciones siguientes se ejecutaron el 14 de diciembre de 2026 sobre la punta auditada. Las baterías del proyecto se lanzaron en un entorno limpio: el colector se reinició con claves de escritura y lectura (la instancia que el sandbox dejaba corriendo carecía de ellas y operaba en modo abierto, circunstancia corregida durante la auditoría)."));
cuerpo.push(caption("Tabla 3: Comprobaciones ejecutadas y resultado"));
cuerpo.push(table(
  ["Comprobación", "Método", "Resultado"],
  [34, 33, 33],
  [
    ["Batería del Telémetro (tel_probe)", "python3 scripts/tel_probe.py", "Verde (incluye SQL, 404 y claves)"],
    ["Control de versiones (qa_version)", "python3 scripts/qa_version.py", "28 OK · 3 fallos (todas de golden)"],
    ["Reproducibilidad del build", "build_game.py + sha256", "Byte-exacto: 01229d0db6d05fd8"],
    ["Salud del colector", "GET /api/health con clave", "abierto:false · 1.197 eventos · 6 jugadores"],
    ["Sitio en producción", "curl a PAGES-VERSION.txt y páginas", "3.11.76-AV3 · game y metrics HTTP 200"],
    ["Release Latest (API GitHub)", "GET /releases/latest", "v3.11.75-TEL2 con 4 assets verificados"],
    ["Sincronía local con GitHub", "git fetch + rev-list", "0 por subir · 0 por traer (a50929c8)"],
  ]));

// 6. Hallazgos
cuerpo.push(h1("6. Hallazgos y riesgos"));
cuerpo.push(body("Se registran seis hallazgos. Ninguno compromete el servicio en producción, pero tres de severidad media deberían cerrarse en el próximo ciclo de trabajo porque afectan a la trazabilidad de versiones y a la visibilidad pública del proyecto."));
cuerpo.push(caption("Tabla 4: Hallazgos de la auditoría"));
cuerpo.push(table(
  ["ID", "Severidad", "Hallazgo"],
  [8, 14, 78],
  [
    ["H1", "Media", "El release Latest (v3.11.75-TEL2) está un paso por detrás de main y de Pages (AV3 sin release ni paquetes)"],
    ["H2", "Media", "Sello golden desfasado en fase 287: qa_version en rojo por tres comprobaciones de hash"],
    ["H3", "Baja", "Registro de fase 287 incompleto: sin cifras de QA en el commit ni entrada en el worklog (termina en 286)"],
    ["H4", "Media", "Crecimiento de peso acelerado: COMPLETO de ~186 a 480 MB; pack Git en 961,75 MiB"],
    ["H5", "Media", "Telémetro sin producción real: puente dormido hasta fijar PP_TEL y colector en host con HTTPS"],
    ["H6", "Baja", "Entorno de trabajo inestable: reciclados del sandbox restauran una base Git antigua (mitigado)"],
  ]));
cuerpo.push(bodyRuns([
  { text: "H2, causa raíz probada. ", bold: true },
  { text: "El game.html commiteado en fase 287 tiene hash 01229d0db6d05fd8 mientras que VERSION.json y GOLDEN_SHA256.txt registran 1d1abc4381089b2b. Al reconstruir con scripts/build_game.py el resultado vuelve a ser 01229d0db6d05fd8, byte idéntico al artefacto publicado: la construcción es determinista y el artefacto coincide con las fuentes. El desfase está, por tanto, en el registro del golden, que no se regeneró al cerrar la fase. Las tres comprobaciones fallidas de qa_version (dos de golden y el guard de byte-exacto) derivan de este único origen." }]));
cuerpo.push(bodyRuns([
  { text: "H1 e H5, efecto combinado. ", bold: true },
  { text: "La versión más avanzada (AV3) no tiene paquetes descargables ni notas de release, y el sistema de telemetría, aunque verificado en verde en local, todavía no recibe datos de jugadores reales: el puente permanece dormido en producción hasta fijar el endpoint en la fuente (src/game/04_boot.html) y publicar el colector en un host con HTTPS, porque un navegador no envía a un servidor sin TLS desde una página servida por HTTPS (contenido mixto). Cerrar H5 activaría el flujo completo de métricas cuyo soporte ya está construido y probado en las fases 284 a 286." }]));

// 7. Recomendaciones
cuerpo.push(h1("7. Recomendaciones priorizadas"));
cuerpo.push(body("Las recomendaciones están ordenadas por relación beneficio-esfuerzo y cada una indica el criterio objetivo de cierre, de modo que puedan verificarse en la siguiente auditoría."));
const recs = [
  "Publicar el release v3.11.76-AV3 con los cuatro paquetes y notas (los scripts quedaron parametrizados por VERSION.json en la fase 286d, de modo que la operación es directa). Criterio de cierre: GET /releases/latest devuelve v3.11.76-AV3.",
  "Regenerar el sello de integridad: ejecutar build_game.py, actualizar el golden en VERSION.json y GOLDEN_SHA256.txt con el hash vigente, y relanzar qa_version. Criterio de cierre: qa_version en 31/0.",
  "Completar el registro de la fase 287: añadir la entrada del worklog (sección 183) con las cifras de QA de sus cinco suites y del qa_version corregido. Criterio de cierre: worklog con entrada AV3 y cifras anotadas.",
  "Activar la telemetría de producción: publicar el colector en un host público con TLS, fijar PP_TEL en src/game/04_boot.html, reconstruir y desplegar. Criterio de cierre: /api/health crece con tráfico real de jugadores y la consola del dueño conecta desde Pages.",
  "Controlar el peso: decidir política para championships y assets (Git LFS, archivado o empaquetado separado) antes de la siguiente fase de contenido. Criterio de cierre: paquete Git estable tras dos releases y sitio por debajo del límite de 1.000 MB de Pages con margen holgado.",
];
recs.forEach(t => cuerpo.push(new Paragraph({
  numbering: { reference: "rec-list", level: 0 },
  spacing: { line: 312, after: 120 },
  children: [new TextRun({ text: t, size: 24, color: P.body, font: FONT })],
})));
cuerpo.push(body("Con las recomendaciones 1, 2 y 4 ejecutadas, el proyecto quedaría alineado en sus tres planos (repositorio, release y producción) y con el sistema de métricas aportando datos reales; el resto son medidas de higiene que evitan que los desajustes detectados reaparezcan en el siguiente ciclo de fases.", { spacing: { before: 120 } }));

// ════════ DOCUMENTO ════════
const doc = new Document({
  styles: { default: {
    document: {
      run: { font: FONT, size: 24, color: P.body },
      paragraph: { spacing: { line: 312 } },
    },
    heading1: { run: { font: FONT, size: 32, bold: true, color: P.primary },
      paragraph: { spacing: { before: 360, after: 160, line: 312 }, outlineLevel: 0 } },
    heading2: { run: { font: FONT, size: 28, bold: true, color: P.primary },
      paragraph: { spacing: { before: 240, after: 120, line: 312 }, outlineLevel: 1 } },
  } },
  numbering: { config: [{
    reference: "rec-list",
    levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.",
      alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } } }],
  }] },
  sections: [
    { properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1({
        title: "Auditoría del proyecto Crazy Ping Pong",
        titleLines: ["Auditoría del proyecto", "Crazy Ping Pong"],
        titlePt: 38,
        subtitle: "Estado global, últimas mejoras (fases 281 a 287) y hallazgos",
        englishLabel: "AUDITORÍA TÉCNICA",
        metaLines: [
          "Punta auditada: a50929c8 · fase 287 · 3.11.76-AV3",
          "Período de mejoras: 12 a 14 de diciembre de 2026",
          "Despliegue: GitHub Pages · franjavierdavila.github.io/CrazyPP",
        ],
        footerLeft: "CRAZY PING PONG",
        footerRight: "14 de diciembre de 2026",
      }) },
    { properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin,
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } } },
      footers: { default: footerNum() },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER, spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "Índice", bold: true, size: 32, font: FONT, color: P.primary })],
        }),
        new TableOfContents("Índice", { hyperlink: true, headingStyleRange: "1-2" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Nota: este índice se genera mediante códigos de campo. Para actualizar los números de página tras editar el documento, haga clic derecho sobre el índice y elija Actualizar campos.",
            italics: true, size: 18, color: "888888", font: FONT })],
        }),
      ] },
    { properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin,
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } } },
      headers: { default: headerTitulo() },
      footers: { default: footerNum() },
      children: cuerpo },
  ],
});

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync(SALIDA, buf);
  console.log("OK", SALIDA, buf.length, "bytes");
});

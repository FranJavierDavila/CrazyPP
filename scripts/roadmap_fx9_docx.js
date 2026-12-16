/* roadmap_fx9_docx.js — Hoja de ruta de mejoras de CrazyPP (fase 282 · 3.11.72-FX8).
 * Genera download/hoja_de_ruta_mejoras_fase282_FX8.docx
 * Portada: receta R1 (Pure Paragraph Left) + paleta GO-1 (Graphite Orange, propuestas/PRD).
 * Arquitectura de 3 secciones: portada (sin folio) → Índice (romanos) → cuerpo (arábigos desde 1).
 * Escena: report/proposal (perfil A) — cuerpo TNR negro puro justificado, sin sangría latina. */
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, PageNumber, NumberFormat, AlignmentType, HeadingLevel,
  WidthType, BorderStyle, ShadingType, SectionType, TableOfContents,
  TableLayoutType,
} = require("docx");
const fs = require("fs");

/* ---------- paleta GO-1 (design-system) ---------- */
const P = {
  bg: "1A2330", accent: "D4875A",
  titleColor: "FFFFFF", subtitleColor: "B0B8C0", metaColor: "90989F",
  footerColor: "687078",
  headingColor: "1A2330",
  tbl: { headerBg: "D4875A", headerText: "FFFFFF", innerLine: "DDD0C8", surface: "F8F0EB" },
};
const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB,
  insideHorizontal: NB, insideVertical: NB };

/* ---------- utilidades de portada (design-system, variante latina) ---------- */
function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title];
  const breakAfter = new Set([...",.;:!?", ..."-_/", " ", "\t"]);
  const lines = [];
  let remaining = title;
  while (remaining.length > charsPerLine) {
    let breakAt = -1;
    for (let i = charsPerLine; i >= Math.floor(charsPerLine * 0.6); i--) {
      if (i < remaining.length && breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
    }
    if (breakAt === -1) {
      const limit = Math.min(remaining.length, Math.ceil(charsPerLine * 1.3));
      for (let i = charsPerLine + 1; i < limit; i++) {
        if (breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
      }
    }
    if (breakAt === -1) breakAt = charsPerLine;
    lines.push(remaining.slice(0, breakAt).trim());
    remaining = remaining.slice(breakAt).trim();
  }
  if (remaining) lines.push(remaining);
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += last;
  }
  return lines;
}
/* Título latino (carácter ≈ pt*11.5 twips frente a pt*20 CJK) */
function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / (pt * 11.5));
  let titlePt = preferredPt, lines;
  while (titlePt >= minPt) {
    const cpl = charsPerLine(titlePt);
    if (cpl < 2) { titlePt -= 2; continue; }
    lines = splitTitleLines(title, cpl);
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) { lines = splitTitleLines(title, charsPerLine(minPt)); titlePt = minPt; }
  return { titlePt, titleLines: lines };
}
function calcCoverSpacing(params) {
  const { titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false,
    metaLineCount = 0, fixedHeight = 800, pageHeight = 16838,
    marginTop = 0, marginBottom = 0 } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight +
    metaHeight + fixedHeight + implicitParaHeight;
  const safeRemaining = Math.max(usableHeight - contentHeight, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}

/* ---------- receta R1 (design-system, sin tablas anidadas) ---------- */
function buildCoverR1(config) {
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 38, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length, fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
      children: [new TextRun({ text: config.englishLabel.split("").join("  "),
        size: 18, color: P.accent, font: { ascii: "Calibri", eastAsia: "SimHei" },
        characterSpacing: 40 })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300,
        line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true,
        color: P.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" } })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: P.subtitleColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: P.metaColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: P.footerColor, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: P.footerColor, font: { ascii: "Arial" } }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg }, borders: noBorders,
        children,
      })],
    })],
  })];
}

/* ---------- helpers de cuerpo (perfil A, español) ---------- */
const FONT = { ascii: "Times New Roman", eastAsia: "SimSun" };
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 32, color: P.headingColor, font: FONT })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 28, color: P.headingColor, font: FONT })],
  });
}
function r(text, opts) { return new TextRun(Object.assign({ text, size: 24, color: "000000", font: FONT }, opts || {})); }
function b(text) { return r(text, { bold: true }); }
function p(runs) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 120 },
    children: Array.isArray(runs) ? runs : [r(runs)],
  });
}
function bullet(runs) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    bullet: { level: 0 },
    spacing: { line: 312, after: 80 },
    children: Array.isArray(runs) ? runs : [r(runs)],
  });
}
function caption(text) {
  return new Paragraph({
    keepNext: true,
    spacing: { before: 160, after: 80, line: 312 },
    children: [new TextRun({ text, bold: true, size: 21, color: "000000", font: FONT })],
  });
}
function tbl(headers, rows, widths) {
  const mk = (text, head) => new TableCell({
    width: undefined,
    children: [new Paragraph({
      alignment: AlignmentType.LEFT, spacing: { line: 276 },
      children: [new TextRun({ text, bold: !!head, size: 21,
        color: head ? P.tbl.headerText : "000000", font: FONT })],
    })],
    shading: head ? { type: ShadingType.CLEAR, fill: P.tbl.headerBg } : undefined,
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
  });
  const headerRow = new TableRow({
    tableHeader: true, cantSplit: true,
    children: headers.map((t, i) => {
      const c = mk(t, true);
      c.options && (c.options.width = { size: widths[i], type: WidthType.PERCENTAGE });
      return new TableCell({
        width: { size: widths[i], type: WidthType.PERCENTAGE },
        children: [new Paragraph({
          alignment: AlignmentType.LEFT, spacing: { line: 276 },
          children: [new TextRun({ text: t, bold: true, size: 21, color: P.tbl.headerText, font: FONT })],
        })],
        shading: { type: ShadingType.CLEAR, fill: P.tbl.headerBg },
        margins: { top: 60, bottom: 60, left: 120, right: 120 },
      });
    }),
  });
  const dataRows = rows.map((cells) => new TableRow({
    cantSplit: true,
    children: cells.map((t, i) => new TableCell({
      width: { size: widths[i], type: WidthType.PERCENTAGE },
      children: [new Paragraph({
        alignment: AlignmentType.LEFT, spacing: { line: 276 },
        children: [new TextRun({ text: t, size: 21, color: "000000", font: FONT })],
      })],
      margins: { top: 60, bottom: 60, left: 120, right: 120 },
    })),
  }));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 2, color: P.accent },
      bottom: { style: BorderStyle.SINGLE, size: 2, color: P.accent },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: P.tbl.innerLine },
      insideVertical: NB,
    },
    rows: [headerRow, ...dataRows],
  });
}

/* ---------- cuerpo del documento ---------- */
const cuerpo = [];

cuerpo.push(h1("1. Resumen ejecutivo"));
cuerpo.push(p([r("El juego llega a esta hoja de ruta en el mejor estado medido hasta la fecha. La fase 282 (3.11.72-FX8) dejó en producción los preajustes de calidad Baja/Media/Alta en Ajustes › Rendimiento, un velo de carga que ya no roba segundos al cronómetro de partida y una batería de calidad completamente verde: "), b("qa_version 31/0, sonda de regresión 60/60, sonda FX8 21/21 y velo PASS"), r(". Todo eso está desplegado y verificado en producción (Pages sirviendo FX8, comprobado con cache-buster).")]));
cuerpo.push(p([r("Este documento responde a la pregunta de qué más se puede mejorar con una propuesta priorizada y verificada sobre el código real, no con ideas genéricas. Tras barrer el árbol de trabajo con evidencia de archivo y línea, y medir la infraestructura de producción, la conclusión es clara: el margen ya no está en ajustes finos del render —ese capítulo está cerrado por decisiones del dueño y por regresiones medidas—, sino en tres frentes. Primero, la "), b("primera partida entra fría"), r(": la compilación de shaders y la construcción del arsenal solo se preparan al cambiar de modo, no al entrar en VR. Segundo, la "), b("observabilidad"), r(": existen dos fallos reales que hoy se silencian sin dejar rastro, un sonido que no descarga y una entrada a VR que falla. Tercero, una "), b("décima de limpieza"), r(": un asset de tienda ausente y dos piezas muertas de código.")]));
cuerpo.push(p("La propuesta concreta es una fase FX9 de bajo riesgo con tres entregas (preparación completa bajo el velo de arranque, dos eventos de telemetría y las limpiezas), y una única pieza grande condicionada a datos: partir el monolito de 3,2 MB en ficheros cacheables por módulo, que solo merecerá la pena si la telemetría muestra abandono en la descarga. El capítulo 4 recoge además la lista cerrada de lo que no conviene tocar, con las razones que ya validaron esas decisiones, y el capítulo 6 enumera las cinco decisiones que se piden al dueño, con recomendación por defecto para cada una."));

cuerpo.push(h1("2. Punto de partida: estado verificado tras la fase 282"));
cuerpo.push(h2("2.1 Lo que ya funciona y cómo se verificó"));
cuerpo.push(p([r("Los tres frentes de FX8 quedaron cerrados con sonda. Los preajustes de calidad aplican en vivo las palancas ya ejercitadas por el gobernador (mapa de sombras, resolución 512², tasa XR, escala de framebuffer para la próxima sesión) y el nivel Alta restaura el antialias al arrancar, verificado en navegador real: con la clave en alta el renderer nace con antialias activo y en media nace sin él. El cronómetro de partida quedó re-anclado al revelado del velo: la sonda mide que matchT0 coincide con el instante de revelado con un margen inferior a 100 milisegundos, cuando antes nacía con la edad completa del velo encima. La compilación de shaders quedó gateada a la primera ejecución y el suelo del velo bajó de 700 a 500 milisegundos.")]));
cuerpo.push(p("La batería de calidad completa pasó en limpio sobre el árbol bajo prueba: qa_version con 31 comprobaciones en verde, la sonda de regresión de fase con 60 comprobaciones, la sonda nueva de FX8 con 21 (que cubre presets en vivo, antialias por arranque, re-ancla del cronómetro y reutilización de la compilación), y el velo en verde con partida a 2.590 milisegundos, academia a 803 y huecos de frames entre 447 y 583 milisegundos. Estas pruebas corren con Playwright sobre Chromium con SwiftShader contra el árbol construido, y son la red que permite proponer la siguiente fase sin miedo."));
cuerpo.push(h2("2.2 Método del barrido de mejoras"));
cuerpo.push(p("El barrido siguió una regla: ningún candidato entra en esta hoja de ruta sin evidencia de código (archivo y línea), veredicto de riesgo y forma de verificación. Se recorrieron tres direcciones. La primera, déficits concretos: referencias a assets frente al disco real, deuda marcada en el código, errores silenciados con capturas vacías y canales de telemetría existentes. La segunda, margen de rendimiento y arranque: peso de la primera carga, cadena de precarga, comportamiento del audio y palancas restantes. La tercera, verificación de hipótesis de infraestructura contra producción: se midieron las cabeceras de compresión del host el 12 de diciembre de 2026 y se confirmó que GitHub Pages sirve el HTML comprimido con gzip (3.186.723 bytes en disco, 1.020.867 bytes en tránsito), lo que descarta la candidatura de compresión propia. Los candidatos descartados con pruebas no se callan: se documentan en el capítulo 4 para que la decisión quede escrita."));

cuerpo.push(h1("3. Mejoras priorizadas: propuestas y justificación"));
cuerpo.push(h2("3.1 P0-A · La primera partida fría: preparación completa bajo el velo de arranque"));
cuerpo.push(p([r("Hoy, entrar en VR no prepara nada. La entrada muestra el velo «Entrando…» (c12_pingponggame.js:2711), resuelve la sesión (2743-2749), la asigna (2751), re-vincula el audio (2757-2760) y arma el cierre automático a 650 milisegundos (2762). La cadena de precarga completa —arsenal, voces, arco, drenaje de la cola y compilación de shaders de toda la escena— vive únicamente en el cambio de modo (c12:1856-1883), y la entrada de sesión (c12:18246-18255) no precalienta nada. Resultado medido: "), b("la primera partida de cada sesión arranca fría"), r("; los programas de shader compilan durante el primer intercambio de golpes y el arsenal se construye en partida, una pieza por frame solo cuando el sistema de poderes está activo (c12:24749-24752). Es exactamente la familia de síntomas que el dueño notó en la prueba de supervivencia, y FX8 la curó para el segundo cambio de modo pero no para el primero.")]));
cuerpo.push(p([r("La propuesta es mover esa preparación al velo de arranque con dos condiciones de seguridad. La primera, "), b("drenaje a presupuesto"), r(": extraer un ayudante que consuma la cola de precarga con un límite de unos 8 milisegundos por frame (las piezas ya son autocontenidas y están blindadas con try/catch) mientras el velo esté visible, en lugar de drenarla entera en un solo frame como hace hoy el cambio de modo (c12:1866-1869); así los frames siguen cortos y la puerta de estabilidad no se reinicia. La segunda, "), b("armar el cierre al terminar"), r(": hoy el cierre se arma a los 650 milisegundos sin importar el trabajo; con la preparación debajo, el arma del cierre pasa al final del drenaje y de la compilación, que sigue respetando el gate de FX8 (solo una vez por contexto). Las voces se enganchan justo tras el re-vinculado de audio, en paralelo y sin bloquear. Las protecciones existentes siguen valiendo: suelo de 500 milisegundos más seis frames estables, techo de seis segundos y failsafe de quince (c14:358-375); el presupuesto por frame evita además disparar la sonda de silencios largos freeze_report (c12:33409). La sonda __PP_TELON ya mide telón arriba y telón abajo, así que verificar la mejora no cuesta trabajo extra.")]));
cuerpo.push(p("Evaluación: esfuerzo medio, riesgo bajo-medio, impacto alto — toca la primera impresión de cada sesión, que es lo que el dueño viene reportando fase a fase. Verificación: la sonda FX8 se amplía con tres comprobaciones nuevas (el velo de arranque aguanta hasta terminar el drenaje; tras arrancar, el primer cambio de modo ya no compila porque la bandera de prewarm nace activa; los eventos de telemetría se emiten cuando se simulan los fallos)."));
cuerpo.push(h2("3.2 P0-B · Observabilidad: los dos fallos hoy invisibles"));
cuerpo.push(p([r("El juego ya telemetriza lo importante: errores de página y promesas rotas van a GameAnalytics como js_error y js_rejection, la pérdida de contexto GL emite gl_lost con su cadena de recuperación, y existen freeze_report, boot_timeout y storage_lleno. Quedan exactamente dos agujeros reales. El primero es el "), b("decode de voces"), r(": si un fichero de audio de poder no existe o llega corrupto, el catch silencioso de c12:23096 marca la entrada como fallida y el sonido deja de sonar para siempre sin que nadie lo sepa; propongo emitir un evento voz_fallo con la clave del sonido. El segundo es la "), b("entrada a VR"), r(": si requestSession falla, el catch mudo de game.html:37503 cierra el velo y las portadas muestran un mensaje, pero ningún evento llega al panel; propongo el evento xr_error con el motivo del rechazo, que hoy no existe en la taxonomía (c00:4433-4446).")]));
cuerpo.push(p("Con esos dos eventos, el canal queda completo: el dueño vería en el dashboard, con la jerarquía habitual, cuántos jugadores fallan al entrar y qué sonidos se quedaron mudos, sin depender de que alguien lo reporte a mano. Es una entrega pequeña (dos emisiones con sus try/catch de casa), de riesgo bajo, y multiplica el valor de todo lo demás porque mide si los fallos ocurren de verdad en el casco, no solo en el laboratorio."));
cuerpo.push(h2("3.3 P1-A · Arte de la tienda en inglés: shop_en.png"));
cuerpo.push(p([r("El pintor de la tienda pide "), b("shop_en.png"), r(" cuando el idioma es inglés (c12:7706-7707) y ese fichero no existe en el árbol: la carpeta tiene el arte neutro shop.png y las variantes webp, pero no esa imagen. El fallback introducido en v3.11.15 reintenta una vez con el arte neutro y funciona, así que el impacto es doble pero moderado: un 404 en el registro de cada sesión en inglés y una tienda inglesa que muestra el arte español. El barrido de literales de assets frente al disco confirma que es el único referenciado y ausente; todas las demás variantes de idioma existen.")]));
cuerpo.push(p("Hay dos caminos y conviene dejarlos escritos. El directo: subir el arte inglés a la carpeta de la tienda, coste cero de código y cierra el 404. El alternativo: gatear el primer intento tras un manifiesto de assets para no lanzar la petición sabiendo que fallará; útil si el arte inglés va a tardar, aunque deja la tienda sin su arte igualmente. Recomendación: subir el asset, y si se aprueba FX9, aplicar el gateo como cinturón de seguridad."));
cuerpo.push(h2("3.4 P1-B · Partir el monolito en ficheros cacheables (condicionada)"));
cuerpo.push(p([r("El HTML del juego pesa "), b("3.186.723 bytes"), r(" y cada nueva versión lo re-descarga entero, porque el monolito vive dentro del HTML y su URL no cambia de nombre. En tránsito el impacto se reduce a un tercio gracias al gzip del host (1.020.867 bytes medidos en producción), y el vídeo de introducción no pesa en el arranque porque se precarga solo con metadatos. La mejora de fondo sería trocear el juego en ficheros cacheables por módulo, de modo que una actualización descargue solo lo cambiado; pero es la única pieza grande del mapa: exige un cargador con orden de inicialización garantizado, la auditoría de red r130 y la shell sin conexión del service worker asumen el monolito presente, y el comentario del propio SW sobre el peso ya está caducado (sw.js:31).")]));
cuerpo.push(p("Por eso va marcada como condicionada: primero se observa con la telemetría que ya existe (y con la de la propuesta 3.2) si la descarga genera abandono o quejas reales en el casco. Si no hay señal, no se toca; si la hay, la fase FX10 la ejecuta con su propia sonda de carga sin conexión antes de fusionar nada. Esfuerzo grande, riesgo alto, beneficio alto solo si el dato lo pide."));
cuerpo.push(h2("3.5 P2 · Limpiezas menores y decisiones de producto"));
cuerpo.push(p("En el fondo del mapa quedan las piezas pequeñas, que no cambian la experiencia pero sí la higiene del código. Una es el caché de insignias muerto que jubiló la v3.6.28 (c08_hall_hud.js:960) y que solo estorba; otra, el comentario caducado del service worker sobre un HTML de diez megas que hoy pesa tres. En el plano de producto hay dos decisiones abiertas que no son de código: el modo dobles, cuyo cauce sigue vivo y ejercitado por la QA desde que la fase 275 retiró su botón de Ajustes —hay que decidir si vuelve como modo oficial o se retira el cauce—, y la economía de monedas, cuyos cauces de compra están verificados por código y por sonda desde el barrido cuatro, pero falta la validación jugada del dueño antes de tocar precios o costes con datos reales."));

cuerpo.push(h1("4. Lo que no conviene tocar: decisiones cerradas con razones"));
cuerpo.push(p("El barrido revisó también los candidatos que aparentan margen y no lo tienen. Dejarlos por escrito evita re-abrir en fases futuras discusiones ya cerradas por medición o por decisión del dueño."));
cuerpo.push(bullet([b("Foveación manual: "), r("jubilada en r252 por decisión del dueño (los anillos se percibían al girar la cabeza). Hoy nace a cero y solo el gobernador la sube, con techo 0,30, cuando el casco no sostiene la tasa.")]));
cuerpo.push(bullet([b("Mipmaps en las texturas del HUD: "), r("la receta vigente (sin mipmaps, filtro lineal) existe porque con mips el texto del menú se leía borroso en el casco (regresión del dueño en r82). Revertirlo volvería a romper la legibilidad.")]));
cuerpo.push(bullet([b("Carga perezosa de los motores de red y audio: "), r("la auditoría r130 y la shell sin conexión del service worker asumen esos módulos presentes desde el arranque; diferirlos rompe el contrato de offline por una ganancia dudosa.")]));
cuerpo.push(bullet([b("Compresión del host: "), r("ya resuelta. El servidor de Pages sirve gzip verificado en producción el 12/12/2026; cualquier trabajo aquí sería redundante.")]));
cuerpo.push(bullet([b("Promos sin caché e intro con metadatos: "), r("ambos son deliberados (frescura de promos con 771 bytes; arranque sin pagar el vídeo de 5,8 MB). Son ejemplos de que el arranque ya está bien podado.")]));
cuerpo.push(bullet([b("Lienzo del menú a menor resolución: "), r("bajarlo de 3696×1400 borra el texto VR (lección F179 con la densidad de texelos por metro); es el error clásico que ya se cometió y se corrigió.")]));

cuerpo.push(h1("5. Plan de ejecución y verificación"));
cuerpo.push(p("La ejecución propuesta es una fase FX9 compacta con las tres entregas de riesgo bajo-medio (P0-A, P0-B y las limpiezas, más el gateo de la tienda si no llega el asset), seguida de la misma cadena de calidad que ha demostrado funcionar fase a fase: construcción, incremento de versión, batería de qa_version, sonda de regresión de 60, sonda FX8 ampliada con las tres comprobaciones nuevas, velo, despliegue y verificación en producción con cache-buster. La pieza grande queda para FX10 y solo si la señal de datos la pide. Las tablas 1 y 2 resumen el mapa y el plan."));
cuerpo.push(caption("Tabla 1: resumen de prioridades de la hoja de ruta"));
cuerpo.push(tbl(
  ["Mejora", "Impacto", "Esfuerzo", "Riesgo", "Fase"],
  [
    ["P0-A · Preparación completa bajo el velo de arranque", "Alto", "Medio", "Bajo-medio", "FX9"],
    ["P0-B · Telemetría xr_error y voz_fallo", "Medio", "Pequeño", "Bajo", "FX9"],
    ["P1-A · shop_en.png (asset o gateo)", "Bajo-medio", "Pequeño", "Bajo", "FX9"],
    ["P2 · Limpiezas (insigniaCache, comentario SW)", "Bajo", "Pequeño", "Bajo", "FX9"],
    ["P1-B · Monolito en ficheros cacheables", "Alto (cond.)", "Grande", "Alto", "FX10 cond."],
  ],
  [34, 14, 14, 15, 23]
));
cuerpo.push(caption("Tabla 2: plan de la fase FX9 y su verificación"));
cuerpo.push(tbl(
  ["Paso", "Contenido", "Verificación"],
  [
    ["1", "Drenaje a presupuesto (8 ms/frame) de la cola de prewarm desde el bucle de animate mientras el velo está visible", "Sonda __PP_CARGA: frames estables no se reinician durante el drenaje"],
    ["2", "Velo de arranque «Entrando…»: armar el cierre al terminar drain + compile (gate FX8); voces tras el re-vinculado de audio", "Probe FX8 nuevo: el primer cambio de modo nace con _prewarmFullHecho activo"],
    ["3", "Eventos GA voz_fallo (c12:23096) y xr_error (game.html:37503)", "Probe FX8: fallos simulados emiten evento y no rompen el flujo"],
    ["4", "Limpiezas: insigniaCache fuera, comentario del SW actualizado, gateo de shop_en.png si procede", "qa_version 31/0 y sonda 60/60 en verde"],
    ["5", "Bump 3.11.73-FX9, deploy y verificación en vivo", "PAGES-VERSION en FX9 + game.html con los sellos nuevos"],
  ],
  [10, 52, 38]
));

cuerpo.push(h1("6. Decisiones que necesita el dueño"));
cuerpo.push(p("Cinco decisiones quedan a la espera de respuesta, ninguna bloquea el arranque de FX9 salvo la última. Primera: jugar con el preajuste Alta en el casco y confirmar si sostiene los 90 Hz; eso define si el antialias queda disponible por defecto en mesas potentes o se queda como opción explícita. Segunda: subir el arte inglés de la tienda (shop_en.png) o autorizar el gateo del intento. Tercera: jugar las compras de la tienda en el casco para validar la economía con una sesión real; los cauces están verificados por sonda, pero falta la prueba jugada que el dueño tenía pendiente desde el barrido de las monedas. Cuarta: decidir el destino definitivo del modo dobles, revivirlo o retirar el cauce. Quinta: dar luz verde a FX9 (preparación bajo el velo de arranque), que es la recomendación por defecto de esta hoja de ruta y puede ejecutarse en la siguiente sesión sin esperar a las otras cuatro."));

/* ---------- ensamblado: 3 secciones ---------- */
const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };
const cabecera = () => new Header({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Hoja de ruta de mejoras · CrazyPP", size: 18, color: "808080", font: FONT })],
  })],
});
const pie = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080", font: FONT })],
  })],
});

const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: FONT, size: 24, color: "000000" },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: FONT, size: 32, bold: true, color: P.headingColor },
        paragraph: { spacing: { before: 360, after: 160, line: 312 } },
      },
      heading2: {
        run: { font: FONT, size: 28, bold: true, color: P.headingColor },
        paragraph: { spacing: { before: 240, after: 120, line: 312 } },
      },
    },
  },
  sections: [
    { /* S1 · portada — margen 0, sin folio */
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1({
        title: "Hoja de ruta de mejoras",
        subtitle: "CrazyPP · Meta Quest 3 · después de la fase 282 (3.11.72-FX8)",
        englishLabel: "IMPROVEMENT ROADMAP",
        metaLines: [
          "Estado de partida: 3.11.72-FX8 en producción",
          "Base: barrido de código con evidencia y sonda en vivo",
          "Fecha: 12 de diciembre de 2026",
        ],
        footerLeft: "CrazyPP",
        footerRight: "fase 282 · 3.11.72-FX8",
      }),
    },
    { /* S2 · índice — romanos */
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin,
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      headers: { default: cabecera() },
      footers: { default: pie() },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "Índice", bold: true, size: 32, font: FONT, color: P.headingColor })],
        }),
        new TableOfContents("Tabla de contenido", { hyperlink: true, headingStyleRange: "1-2" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Nota: este índice se genera mediante códigos de campo. Para asegurar la exactitud de los números de página tras editar el documento, haga clic derecho sobre el índice y elija «Actualizar campos».",
            italics: true, size: 18, color: "888888", font: FONT })],
        }),
      ],
    },
    { /* S3 · cuerpo — arábigos desde 1 */
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin,
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: cabecera() },
      footers: { default: pie() },
      children: cuerpo,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  const out = "/home/z/my-project/download/hoja_de_ruta_mejoras_fase282_FX8.docx";
  fs.writeFileSync(out, buf);
  console.log("OK", out, buf.length, "bytes");
});

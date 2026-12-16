/* gen_informe_perf.js — Informe de auditoría de rendimiento CRAZY PING PONG
 * Árbol 3.11.61-AUDIT8 (41affc90). Salida:
 * /home/z/my-project/download/Informe-rendimiento-CrazyPP-AUDIT8.docx
 */
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableLayoutType, SectionType, TableOfContents, LevelFormat,
} = require("docx");
const fs = require("fs");

/* ---------- paleta tech (Dawn Mist, design-system) ---------- */
const P = {
  primary: "0A1628", body: "1A2B40", secondary: "6878A0",
  accent: "5B8DB8", surface: "F4F8FC",
  cover: {
    bg: "0A1628", titleColor: "F4F8FC", subtitleColor: "A8B8CC",
    metaColor: "C8D4E4", accent: "5B8DB8", footerColor: "8898AC",
  },
};
const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB,
  insideHorizontal: NB, insideVertical: NB };

/* ---------- helpers de portada (design-system R1) ---------- */
function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title];
  const breakAfter = new Set([..."，。、；：！？", ..."的与和及之在于为",
    ..."-_—–·/", ..." \t"]);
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
function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  // texto latino: ancho medio de carácter ≈ pt*10 twips (mitad del CJK)
  const charWidth = (pt) => pt * 11;
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / charWidth(pt));
  let titlePt = preferredPt;
  let lines;
  while (titlePt >= minPt) {
    const cpl = charsPerLine(titlePt);
    if (cpl < 2) { titlePt -= 2; continue; }
    lines = splitTitleLines(title, cpl);
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) {
    lines = splitTitleLines(title, charsPerLine(minPt));
    titlePt = minPt;
  }
  return { titlePt, titleLines: lines };
}
function calcCoverSpacing(params) {
  const { titleLineCount = 1, titlePt = 36, hasSubtitle = false,
    hasEnglishLabel = false, metaLineCount = 0, fixedHeight = 800,
    pageHeight = 16838, marginTop = 0, marginBottom = 0 } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight +
    metaHeight + fixedHeight + implicitParaHeight;
  const remainingSpace = usableHeight - contentHeight;
  const safeRemaining = Math.max(remainingSpace, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}
function buildCoverR1(config) {
  const PC = config.palette;
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length, fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: PC.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: PC.accent, space: 8 } },
      children: [new TextRun({ text: config.englishLabel.split("").join("  "),
        size: 18, color: PC.accent, font: { ascii: "Calibri", eastAsia: "SimHei" },
        characterSpacing: 40 })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300,
        line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true,
        color: PC.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" } })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24,
        color: PC.subtitleColor, font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: PC.metaColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: PC.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: PC.footerColor,
        font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: PC.footerColor,
        font: { ascii: "Arial" } }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: PC.bg }, borders: noBorders,
        children,
      })],
    })],
  })];
}

/* ---------- helpers de cuerpo ---------- */
function h1(num, text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text: num + "  " + text, bold: true, size: 32,
      color: P.primary, font: { ascii: "Calibri", eastAsia: "SimHei" } })],
  });
}
function h2(num, text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 260, after: 120, line: 312 },
    children: [new TextRun({ text: num + "  " + text, bold: true, size: 28,
      color: P.primary, font: { ascii: "Calibri", eastAsia: "SimHei" } })],
  });
}
function body(text, opts) {
  opts = opts || {};
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: opts.after !== undefined ? opts.after : 140 },
    children: [new TextRun({ text, size: 24, color: P.body })],
  });
}
function bodyRuns(runs, opts) {
  opts = opts || {};
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: opts.after !== undefined ? opts.after : 140 },
    children: runs,
  });
}
function r(text, opts) {
  opts = opts || {};
  return new TextRun({ text, size: opts.size || 24, bold: !!opts.bold,
    color: opts.color || P.body, italics: !!opts.italics });
}
function code(text) {
  return new TextRun({ text, size: 20, color: P.primary,
    font: { ascii: "Courier New", eastAsia: "Microsoft YaHei" } });
}
function caption(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 120, after: 200, line: 312 },
    children: [new TextRun({ text, size: 20, italics: true, color: P.secondary })],
  });
}
function tableTitle(text) {
  return new Paragraph({
    keepNext: true, spacing: { before: 160, after: 100, line: 312 },
    children: [new TextRun({ text, bold: true, size: 21, color: P.primary })],
  });
}
function mkTable(headers, rows, widths, cellSize) {
  cellSize = cellSize || 20;
  const head = new TableRow({
    tableHeader: true, cantSplit: true,
    children: headers.map((t, i) => new TableCell({
      shading: { type: ShadingType.CLEAR, fill: "E8F0F7" },
      margins: { top: 70, bottom: 70, left: 110, right: 110 },
      width: { size: widths[i], type: WidthType.PERCENTAGE },
      children: [new Paragraph({ spacing: { line: 276 },
        children: [new TextRun({ text: t, bold: true, size: cellSize, color: P.primary })] })],
    })),
  });
  const data = rows.map((cells) => new TableRow({
    cantSplit: true,
    children: cells.map((t, i) => new TableCell({
      margins: { top: 60, bottom: 60, left: 110, right: 110 },
      width: { size: widths[i], type: WidthType.PERCENTAGE },
      children: [new Paragraph({ spacing: { line: 276 },
        children: [new TextRun({ text: String(t), size: cellSize, color: P.body })] })],
    })),
  }));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 2, color: "9AA6B2" },
      bottom: { style: BorderStyle.SINGLE, size: 2, color: "9AA6B2" },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: "D0D8E0" },
      insideVertical: NB,
    },
    rows: [head, ...data],
  });
}

/* ---------- figura ---------- */
const chartBuf = fs.readFileSync("/home/z/my-project/scripts/chart_repintados.png");
const fig = new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { before: 120, after: 40 },
  children: [new ImageRun({ data: chartBuf, type: "png",
    transformation: { width: 560, height: Math.round(560 * 840 / 1500) } })],
});

/* ---------- contenido ---------- */
const cuerpo = [];

/* 1 · Resumen ejecutivo */
cuerpo.push(h1("1", "Resumen ejecutivo"));
cuerpo.push(body("Este informe responde al doble encargo del dueño: confirmar el paso de la rama fase270-audito8 a main (ya completado y verificado en vivo: main en 41affc90, pages en f6d70f9f6 y producción sirviendo 3.11.61-AUDIT8) y analizar a fondo el juego para maximizar fluidez y FPS sin merma de calidad. La auditoría se realizó sobre el árbol exacto de producción 3.11.61-AUDIT8, con sondas headless de líneas base, una sesión WebXR emulada y un censo estructural completo de la escena."));
cuerpo.push(bodyRuns([
  r("La conclusión principal es doble. Primero, la línea base del juego es sana: en pleno rallye el render mantiene 60 fps (techo de vsync del entorno de medida) con solo 74 draw calls y 48.780 triángulos de media, el heap no crece (0,0 MiB en 8 segundos, cero caídas de recolección de basura) y la física ya corre sin asignaciones con subpasos a 480 Hz. El trabajo de las fases FLUID1-4, SOMBR5 y AUDIT7/8 ha dejado el camino caliente del rallye limpio. Segundo, el margen de mejora relevante ya no está en el rallye sino en el "),
  r("menú 3D", { bold: true }),
  r(": cada repintado completo del arco cuesta 17,2 ms de CPU y 19,7 MiB de subida a la GPU — una sola llamada excede el presupuesto de un frame a 90 Hz (11,1 ms) — y se dispara por el hover de los mandos (medido en repintados naturales del barrido XR), por el medallón social cada 0,5 s en las páginas principal y multijugador, y por el flash de pulsación a 60 ms."),
]));
cuerpo.push(body("La recomendación de mayor impacto (P1) aplica al menú el mismo patrón que ya curó el marcador en AUDIT7/8: panelas estáticas que solo se re-suben al cambiar de página o de estado, más un canvas overlay pequeño para hover, flash y medallón. Con eso, cada hover pasa de 19,7 MiB a menos de 0,5 MiB (−97 %) y el coste de CPU por repintado cae de 17,2 ms a menos de 2 ms. Las recomendaciones secundarias (congelar matrices de objetos estáticos, higiene de materiales y texturas, orden de render estable de los efectos) completan un plan de tres fases con criterios de aceptación medibles y sin tocar ninguna palanca de calidad del dueño."));

/* 2 · Contexto */
cuerpo.push(h1("2", "Contexto, objetivos y alcance"));
cuerpo.push(h2("2.1", "El encargo y su estado"));
cuerpo.push(body("El dueño pidió dos cosas. La primera, «pasar a main esta rama»: ya estaba ejecutada y verificada en el mismo ciclo de despliegue del sello AUDIT8 — el fast-forward de main de 1e771e09 a 41affc90, el commit huérfano de pages en f6d70f9f6 (909 ficheros, 286 MB), la construcción de GitHub Pages terminada y la verificación en vivo (PAGES-VERSION con versión y commit fuente correctos, sello del juego OK y sonda live con 223 peticiones OK y cero errores de página). La segunda, «analizar a fondo si existen partes del juego que podamos optimizar para ejecutar al máximo de fluidez y FPS posibles sin merma de calidad», es el objeto de este informe."));
cuerpo.push(h2("2.2", "Alcance y límites"));
cuerpo.push(body("El análisis cubre el árbol de producción 3.11.61-AUDIT8 (fase 270, commit 41affc90): el núcleo del juego en src/game/core (c00 a c14) y los módulos de física, audio, red e IK de avatar, tanto en su ruta 2D (portada y salón, con la cámara orbital) como en sesión XR emulada (menú abierto con barrido de mandos). El rallye se midió en partida real contra la CPU activada por la ventana de pruebas headless (__pp2DPlay), que ejercita física, IA, árbitro y efectos vivos. Quedan fuera del alcance el arte y el gameplay (la premisa del dueño es que no haya merma de calidad), los shaders nuevos y la red online, que ya tiene su propia batería."));
cuerpo.push(h2("2.3", "Lo que ya está optimizado (no se repite aquí)"));
cuerpo.push(body("Cualquier propuesta de esta auditoría debe partir del inventario de trabajo ya hecho, para no recomendar dos veces lo mismo. Estas son las palancas ya aplicadas y verificadas antes de esta auditoría: la escala dinámica con piso 0,80 y la foveación como palanca del gobernador con techo 0,30 (FLUID1/FLUID2); el modo MÁXIMA FLUIDEZ con muestreo nativo 1,00, tasa 72 y gobernador congelado (FLUID3); la palanca de sombra 512² y la sombra de bola por defecto en máxima fluidez (FLUID4 y SOMBR5/AUDIT5); el ping redondeado a decenas para no repintar el marcador por jitter (AUDIT4); el argumento del marcador reutilizado campo a campo y la closure del cruce de red nacida una vez (FLUID2, r254); el panel FIN a 30 Hz (de ~290 MB/s a la mitad, FLUID2 en c08:3702); el marcador con reloj y mensaje en canvas dedicados, sin subidas de 1 Hz ni por aviso (AUDIT7/8, verificadas por probe_marcador_audit8 18/0); el clamp de dt y el escudo del bucle (REC1); y la física sin asignaciones con subpasos de 1/480 s (MAX_SUBSTEP_DT en physics_engine.js:36)."));

/* 3 · Metodología */
cuerpo.push(h1("3", "Metodología y herramientas de medición"));
cuerpo.push(h2("3.1", "Entorno"));
cuerpo.push(body("Las medidas se tomaron en un clon aislado del árbol 41affc90 servido por HTTP local, con Chromium headless y rasterizador SwiftShader. Para ejercitar la ruta XR sin casco se usó el arnés de sesión WebXR falsa del proyecto (xr_fake_session.js, el mismo que introduce probe_xr_fake desde r170): calza la sesión al contrato exacto de three r170, presenta dos mandos con poses animadas que barren un cono frente al jugador y permite disparar select y squeeze. La partida real contra la CPU se activó con la ventana de pruebas headless del propio juego."));
cuerpo.push(h2("3.2", "Sondas nuevas de esta auditoría"));
cuerpo.push(body("probe_perf1 (scripts/probe_perf1.py) muestrea cada 120 ms el contador de frames, draw calls, triángulos, texturas, geometrías y heap del renderer en tres fases: portada 2D (salón), sesión XR con menú abierto y rallye 2D. De cada fase agrega fps (desde el contador de frames), media y máximo de draw calls, triángulos medios, crecimiento de heap y un proxy de recolección de basura (caídas del heap por encima de 2 MiB). probe_perf2_menu (scripts/probe_perf2_menu.py) mide la economía del repintado del menú con el árbol ya caliente: una ráfaga de cinco repintados cada 150 ms (hover) y seis repintados cada 500 ms (el patrón del medallón social), registrando el coste de cada drawMenu y de cada _menuTexSube por separado. Ambas sondas quedan en el árbol para usarlas como presupuesto de regresión."));
cuerpo.push(h2("3.3", "Límites del entorno de medida"));
cuerpo.push(body("SwiftShader rasteriza por CPU, así que los FPS absolutos del entorno headless no son representativos de un casco real (Quest 3 apunta a 72-90 Hz con Adreno); lo que sí es válido son los contadores del renderer (draw calls, triángulos, texturas), los tiempos de trabajo del canvas 2D (rasterización por software tanto en headless como en la mayoría de escritorios) y las tasas de eventos medidas. Ninguna recomendación se apoya solo en un fps headless: cada hallazgo se ancla además en el código (fichero y línea) y en una medida determinista. El veredicto final de cada cambio corresponderá siempre a la batería del proyecto: qa_version 31/0, probe_marcador_audit8 18/0, r124_velo y el smoke del despliegue (223 peticiones OK)."));

/* 4 · Línea base */
cuerpo.push(h1("4", "Estado actual medido (línea base)"));
cuerpo.push(body("La tabla 1 resume las tres fases de probe_perf1 sobre el árbol AUDIT8. La fase de portada arranca en frío: sus 1,7 fps son la compilación de shaders y las primeras subidas de las 246 texturas-canvas bajo rasterizador por software, no un estado estable (en GPU real ese arranque dura segundos y ya existe la cortina de carga para cubrirlo). Las fases de menú XR y de rallye sí representan estados estables."));
cuerpo.push(tableTitle("Tabla 1 · probe_perf1 — tres fases sobre el árbol 3.11.61-AUDIT8"));
cuerpo.push(mkTable(
  ["Fase", "FPS", "Draw calls", "Triángulos", "Heap Δ (8 s)", "GC", "Repintados de menú"],
  [
    ["A · Portada 2D (arranque frío)", "1,7", "10", "20", "0,0 MiB", "0", "1 (196,9 ms en frío)"],
    ["B · XR falso + menú abierto", "60,0", "43 (máx 44)", "366", "0,0 MiB", "0", "0 en su ventana"],
    ["C · Rallye 2D contra CPU", "59,9", "74 (máx 74)", "48.780", "0,0 MiB", "0", "0 (menú cerrado)"],
  ],
  [26, 8, 14, 14, 14, 7, 17], 19));
cuerpo.push(body("La lectura de la tabla 1 es positiva: el rallye, que es el estado donde el dueño exige «una partida no puede bajar NUNCA de los 60 FPS», se mantiene en el techo de vsync con 74 draw calls y una geometría de 48.780 triángulos triviales para cualquier GPU de casco; el heap no crece y no hay recolecciones observadas en 8 segundos, señal de que el churn de GC del rallye ya quedó resuelto en FLUID2. El censo estructural de la tabla 2 completa la foto del grafo de escena."));
cuerpo.push(tableTitle("Tabla 2 · Censo estructural de la escena (traverse completo)"));
cuerpo.push(mkTable(
  ["Métrica", "Valor", "Métrica", "Valor"],
  [
    ["Objetos totales", "711", "Materiales únicos", "420"],
    ["Mallas", "269", "Texturas de canvas", "246"],
    ["Sprites", "199", "Geometrías únicas", "211"],
    ["Líneas", "21", "Materiales transparentes", "396"],
    ["Sistemas de puntos", "11", "Triángulos totales", "64.844"],
    ["Luces", "6", "Draw calls en rallye", "74"],
  ],
  [30, 20, 30, 20], 19));
cuerpo.push(body("Dos cifras del censo destacan: 420 materiales únicos para 269 mallas (poca compartición, más cambios de estado GL y más permutations de shader de las necesarias) y 246 texturas de canvas (mucha superficie subida a la GPU a lo largo de la sesión, de la que el menú es la mayor contributora por repintado, como veremos). Los 199 sprites y los 396 materiales transparentes son principalmente efectos vivos: aura y halo de palas, estela de poder, chispas, nube de prismas, onda esférica y confeti."));

/* 5 · Diagnóstico */
cuerpo.push(h1("5", "Diagnóstico: dónde se va el presupuesto de frame"));
cuerpo.push(h2("5.1", "El repintado del menú (hallazgo principal)"));
cuerpo.push(bodyRuns([
  r("El arco del menú se pinta en un lienzo único de "),
  code("3696×1400"),
  r(" (CONFIG_MENUS.lienzo, c02_cfg_escena.js:1040) que se trocea a tres panelas físicas. Cada llamada a "),
  code("drawMenu()"),
  r(" (c12_pingponggame.js:4683) repinta el lienzo completo y termina llamando a "),
  code("_menuTexSube()"),
  r(" (c12_pingponggame.js:10815), que vuelve a copiar la rodaja entera de cada panela y marca "),
  code("needsUpdate"),
  r(" en las tres texturas: una subida completa de 3696×1400×4 bytes ≈ 19,7 MiB por repintado, se haya cambiado un botón o un píxel."),
]));
cuerpo.push(bodyRuns([
  r("Con el menú abierto, ese coste se dispara por tres caminos. El "),
  r("hover de los mandos", { bold: true }),
  r(" (el rayo de cada mando prueba las tres panelas cada frame, c12:11259, y el cambio de índice provoca repintado): con el barrido XR del arnés se observaron 4 repintados naturales en unos 10 segundos. El "),
  r("medallón social vivo", { bold: true }),
  r(" (r87, c12:11441): mientras la capa social pulsa y la página es principal o multijugador, el menú se repinta COMPLETO cada 0,5 segundos — 2 repintados por segundo ≈ 39,4 MiB/s sostenidos. Y el "),
  r("flash de pulsación", { bold: true }),
  r(" (FASE 177), que re-pinta a intervalos de 60 ms mientras el flash decae. La medida determinista (probe_perf2, árbol caliente) fijó el coste por repintado en "),
  r("17,2 ms de CPU de media, de los cuales 15,6 ms (91 %) son el troceo y el marcado de subida", { bold: true }),
  r(", más los 19,7 MiB que la GPU recibe en el frame siguiente."),
]));
cuerpo.push(body("En un visor a 90 Hz (11,1 ms por frame) un solo repintado del menú roba el equivalente a un frame y medio de CPU en un único tick y empuja 19,7 MiB de textura en ese frame: es exactamente la clase de micro-parón que el dueño percibe como tirón al apuntar a los botones o al abrir el menú con la capa social encendida. El gráfico 1 sitúa este coste frente a los eventos de repintado que el proyecto ya optimizó."));
cuerpo.push(fig);
cuerpo.push(caption("Figura 1 · Ancho de banda de subida a la GPU por evento de repintado. El menú (barra roja) cuesta cinco veces el panel del marcador entero y veinticinco veces su aviso."));
cuerpo.push(h2("5.2", "Matrices recalculadas para objetos estáticos"));
cuerpo.push(body("El censo de código muestra cero usos de matrixAutoUpdate=false en todo el árbol del juego. Con 711 objetos en la escena, three.js recomputa la matriz de mundo de cada uno en cada render, cuando la gran mayoría son estáticos o se mueven por eventos raros: la sala y sus variantes, el salón con sus placas, la mesa, el marcador con sus planos dedicados, el propio arco del menú y el decorado de campeonatos. Congelar esas matrices (y actualizarlas a mano en los re-layouts existentes) recorta trabajo de CPU por frame proporcional al número de nodos, sin efecto visual alguno."));
cuerpo.push(h2("5.3", "Diversidad de materiales y texturas de canvas"));
cuerpo.push(body("420 materiales únicos y 246 texturas de canvas para 269 mallas indican poca compartición: cada familia de sprites y paneles trae su material y su canvas. Como los draw calls del rallye son sanos (74), el beneficio de una higiene de materiales no está en los calls sino en menos cambios de estado GL, menos permutations de shader y decenas de MiB menos de memoria GPU — relevante en el presupuesto de memoria del casco y en la duración de los arranques fríos (fase A)."));
cuerpo.push(h2("5.4", "Orden de las transparencias"));
cuerpo.push(body("Los 396 materiales transparentes se ordenan por distancia en cada frame. El coste del sort es trivial a este tamaño, pero sin un renderOrder estable por capas el orden puede oscilar entre frames vecinos y producir parpadeos de mezcla en efectos superpuestos (aura + halo, estela + chispas). Es una mejora de estabilidad más que de fps."));
cuerpo.push(h2("5.5", "Escritorio: densidad de píxel y antialias"));
cuerpo.push(bodyRuns([
  r("En la ruta de escritorio el renderer nace con "),
  code("antialias: true"),
  r(" y "),
  code("setPixelRatio(min(devicePixelRatio, 2))"),
  r(" (c12:9 y c12:20). En un monitor 4K con dpr 2 eso son ~8,3 megapíxeles con MSAA por frame, un coste de fragmento notable. Bajar ese techo es la palanca de mayor impacto bruto en FPS de escritorio, pero toca directamente la nitidez percibida: por la premisa del dueño (cero merma) se lista como palanca condicional en el capítulo 6 (P5), no como recomendación firme, y de aplicarse sería opcional y etiquetada como modo rendimiento."),
]));
cuerpo.push(h2("5.6", "Higiene de las herramientas de presupuesto"));
cuerpo.push(body("La batería histórica de presupuesto (qa_rendimiento.py, 16 comprobaciones: bench de física, tamaños, arranque en vivo e import de campeonatos) sigue anclada a la ruta fósil upload/ de la era r33, por lo que hoy no es ejecutable contra el árbol vivo. Las fases FLUID de los r250s se verificaron con otras sondas, pero el presupuesto como regresión automática quedó desconectado: recuperar ese anclaje (P6) es barato y devuelve al proyecto la capacidad de detectar regresiones de rendimiento por sello."));

/* 6 · Recomendaciones */
cuerpo.push(h1("6", "Recomendaciones priorizadas"));
cuerpo.push(body("La tabla 3 ordena las recomendaciones por relación ganancia/esfuerzo. Todas respetan la premisa de cero merma de calidad: ninguna toca resolución, foveación, tasa, sombras ni antialias; las dos primeras eliminan trabajo redundante (subidas de textura que no cambian nada visible) y las siguientes hacen trabajo ya imprescindible de forma más barata."));
cuerpo.push(tableTitle("Tabla 3 · Recomendaciones priorizadas"));
cuerpo.push(mkTable(
  ["Nº", "Recomendación", "Dónde (código)", "Ganancia esperada", "Esfuerzo", "Riesgo"],
  [
    ["P1", "Panela estática + overlay dedicado para hover/flash/medallón (patrón marcador AUDIT7/8)", "c12:4683 · c12:10815 · c02:1040", "hover: 19,7→<0,5 MiB (−97 %) y 17,2→<2 ms; medallón sin tocar el lienzo grande", "Medio-alto", "Medio"],
    ["P1b", "Versión mínima: overlay solo del medallón + throttle de hover ≥100 ms + flash a 100 ms", "c12:11441 · c12:11259", "−39,4 MiB/s sostenidos del medallón; picos de hover limitados", "Bajo (~100 líneas)", "Bajo"],
    ["P2", "matrixAutoUpdate=false + updateMatrix() en estáticos; re-anclar en los re-layouts existentes", "sala/hall/mesa/marcador/arco", "Menos CPU por frame proporcional a 711 nodos", "Medio", "Bajo"],
    ["P3", "Compartir materiales por familia y atlas de iconos", "sprites FX · insignias · poderes", "420→~150 materiales; 246→~60 canvasTex; menos permutations", "Medio", "Medio"],
    ["P4", "renderOrder estable por capas de efectos transparentes", "estela/chispas/nube/onda/aura", "Sort determinista; sin parpadeo de mezcla", "Bajo", "Bajo"],
    ["P5", "Desktop: techo de pixelRatio como OPCIÓN de ajustes etiquetada rendimiento", "c12:20", "Mayor FPS en 4K solo si el dueño acepta el A/B visual", "Bajo", "Ver A/B"],
    ["P6", "Re-anclar qa_rendimiento.py a CPP_RAIZ y sumar las sondas nuevas a la batería", "scripts/qa_rendimiento.py", "Presupuesto de regresión por sello", "Bajo", "Bajo"],
  ],
  [6, 26, 18, 28, 11, 11], 18));
cuerpo.push(h2("6.1", "P1 y P1b — el menú, en detalle"));
cuerpo.push(body("El patrón a aplicar es exactamente el del marcador AUDIT7/8: las tres panelas pasan a ser texturas estáticas que solo se re-suben cuando cambia la página o el estado del partido (la puerta ya existe: el repintado por cambio de estado en c12:11222 y el coalescing _menuDrawPend), y un canvas overlay pequeño por panela (por ejemplo 512×192, ~0,4 MiB) recibe el hover, el flash y el medallón en su posición exacta del lienzo, con el mismo color, fuente y orden de pintado (renderOrder por encima de la panela, como los planos dedicados del marcador sobre el panel 2048×512). El rayo no cambia: sigue leyendo las panelas y sus rects en coordenadas de lienzo. P1b es la mitad de barata: un overlay solo para el medallón (zona fija en las panelas), throttle de hover a 100 ms con el coalescing existente y flash a 100 ms; deja los repintados de hover en el lienzo grande pero los limita en frecuencia y elimina los 39,4 MiB/s sostenidos."));
cuerpo.push(h2("6.2", "P2 — matrices congeladas, en detalle"));
cuerpo.push(body("Congelar una matriz es tres líneas por objeto: matrixAutoUpdate=false, updateMatrix() inicial y llamar updateMatrix() (o updateMatrixWorld(true) en el ancestro) cuando un re-layout mueve el objeto. El árbol ya tiene los puntos exactos donde eso debe engancharse: relayoutMesa, applyHallVariant, el montaje del arco y los re-anclas del menú. Conviene aplicar por familias y verificar con capturas, porque un estático mal congelado no se mueve nunca (fallo visible de inmediato, no un fallo silencioso)."));
cuerpo.push(h2("6.3", "P3 y P4 — estado GL y transparencias"));
cuerpo.push(body("Compartir material significa que las familias de sprites de efectos usen un material común con textura atlas (o un material por variante con uniform de color) en lugar de un material por sprite; los iconos de poderes y marcos, que hoy son texturas individuales, se agrupan en atlas de 1024². El beneficio combinado esperado es moderado en fps y claro en memoria y arranque. El renderOrder por capas (por ejemplo: geometría de sala 0, mesa 2, FX de bola 6-8, FX de poderes 9, HUD 10-11 como ya hace el marcador) estabiliza la mezcla sin cambiar el aspecto."));

/* 7 · Guardas */
cuerpo.push(h1("7", "Guardas de calidad: qué no se toca"));
cuerpo.push(body("La premisa del dueño es explícita: máxima fluidez sin merma de calidad. Estas palancas están fuera de discusión y ninguna recomendación de este informe las modifica: el techo de foveación 0,30 con fábrica 0 (FLUID2, «imperceptible»); el piso de escala 0,80 (FLUID1/MESAS1, «la nitidez tiene piso»); el piso de tasa 72 con la escalera 90→72→60 como garantía de fluidez; las sombras según las palancas del dueño (SOMBR5: sombra de mapa fuera por defecto, blob de contacto y 512² en máxima fluidez); el antialias y el pixelRatio de la ruta XR que gestiona el PerfManager; y el modo MÁXIMA FLUIDEZ (FLUID3) intacto como interruptor del dueño."));
cuerpo.push(tableTitle("Tabla 4 · Palancas de calidad y su regla vigente"));
cuerpo.push(mkTable(
  ["Palanca", "Estado actual", "Regla"],
  [
    ["Foveación (fixed foveation)", "Fábrica 0 · gobernador hasta 0,30", "No subir por encima de 0,30 ni por defecto"],
    ["Escala de framebuffer XR", "Piso 0,80 · perfil por casco", "Nunca nacer por debajo del piso"],
    ["Tasa objetivo", "Piso 72 · escalera 90→72→60", "El gobernador regala imagen, no tasa"],
    ["Sombras", "SOMBR5/AUDIT5: blob + 512² opcional", "Solo por palanca del dueño"],
    ["Antialias / pixelRatio XR", "PerfManager por perfil", "Intacto"],
    ["Modo MÁXIMA FLUIDEZ", "FLUID3 · interruptor del dueño", "Intacto"],
  ],
  [30, 38, 32], 18));
cuerpo.push(body("Cada cambio que salga de este plan debe pasar, además, la batería completa del proyecto antes de sello: qa_version 31/0 (golden y ensamblador byte-exacto), probe_marcador_audit8 18/0 (marcador estable), r124_velo exit 0 (velo de carga), las sondas visuales del menú si se toca el arco, y el smoke del despliegue con verificación live. El «sin merma» se valida con capturas A/B del dueño en el visor (menú abierto, hover sobre botones, medallón pulsando y una partida) antes de cada bump."));

/* 8 · Plan */
cuerpo.push(h1("8", "Plan de implementación y verificación"));
cuerpo.push(body("Se propone el mismo ciclo que ya funcionó en AUDIT5-8: fase numerada, cambios acotados, QA completa, bump de sello, despliegue y verificación live. Tres fases, en este orden por relación ganancia/riesgo:"));
cuerpo.push(bodyRuns([
  r("Fase 271 · P1b (menú: medallón + throttles). ", { bold: true }),
  r("Overlay dedicado del medallón, throttle de hover a 100 ms y flash a 100 ms. Criterio de aceptación medible con probe_perf2: cero repintados del lienzo grande atribuibles al medallón en 5 segundos con la página principal y la capa social encendidas, y coste por repintado de hover sin superar los picos actuales (el throttle limita la frecuencia, no el coste unitario)."),
]));
cuerpo.push(bodyRuns([
  r("Fase 272 · P1 completo (overlay de hover y flash). ", { bold: true }),
  r("Panelas estáticas + overlay por panela para hover/flash. Criterio: cada hover sube ≤0,5 MiB y el coste de CPU por repintado de hover cae a ≤3 ms; la sonda de ráfaga (5 hover en 150 ms) no supera 2 MiB agregados. Verificación visual con capturas del arco en las páginas principal, jugar, tienda y ajustes."),
]));
cuerpo.push(bodyRuns([
  r("Fase 273 · P2+P3+P4 (matrices, materiales, renderOrder). ", { bold: true }),
  r("Congelación de matrices por familias con re-anclaje en los re-layouts; atlas de iconos y compartición de materiales; renderOrder por capas de efectos. Criterio: censo post-cambio con materiales ≤200 y canvasTex ≤80, mismas capturas visuales, y la batería completa en verde (qa_version, marcador, velo, smoke, live)."),
]));
cuerpo.push(body("Las dos sondas nuevas pasan a formar parte del arnés permanente: probe_perf1 como línea base por sello y probe_perf2_menu como presupuesto de la economía del menú (con P6, integradas en la batería automática). Así, cualquier regresión futura de ancho de banda o de repintados se detecta en el ciclo de QA y no en el visor."));

/* 9 · Apéndice */
cuerpo.push(h1("9", "Apéndice A · Datos crudos de las sondas"));
cuerpo.push(body("Se transcriben los agregados de las dos sondas sobre el árbol 41affc90. Los ficheros completos (scripts y JSON) acompañan a este informe en la carpeta sondas-perf para reproducibilidad."));
cuerpo.push(tableTitle("Tabla 5 · probe_perf2_menu — economía del repintado (árbol caliente)"));
cuerpo.push(mkTable(
  ["Magnitud", "Valor medido"],
  [
    ["Repintados medidos", "11 forzados (5 hover cada 150 ms + 6 medallón cada 500 ms)"],
    ["Repintados espontáneos del barrido XR", "4 en ~10 s con el menú abierto"],
    ["Coste por drawMenu (media caliente)", "17,2 ms"],
    ["Coste por _menuTexSube (media)", "15,6 ms (91 % del drawMenu)"],
    ["Ancho de banda por repintado", "19,7 MiB (3696×1400×4 B, 3 panelas enteras)"],
    ["Consecuencia a 90 Hz", "1 repintado ≈ 1,5 frames de CPU en un tick"],
  ],
  [42, 58], 19));
cuerpo.push(body("Rutas de código citadas en este informe: c02_cfg_escena.js:1040 (lienzo del menú); c12_pingponggame.js:9, 20, 22-23 (renderer, pixelRatio y sombras), 990 (bucle), 4683 (drawMenu), 10815 (_menuTexSube), 11198 (updateMenu), 11222 (repintado por estado), 11259 (gate del rayo de panelas), 11441 (medallón cada 0,5 s), 27429 (animate), 29472 (render único por frame); c08_hall_hud.js:3702 (updatePanelFx a 30 Hz); physics_engine.js:36 (MAX_SUBSTEP_DT 1/480). El censo y las tres fases de la línea base provienen de scripts/probe_perf1.py y scripts/probe_perf2_menu.py ejecutados sobre el clon del árbol 41affc90."));

/* ---------- documento ---------- */
const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };
function pageFooter() {
  return new Footer({ children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080" })],
  })] });
}
function pageHeader() {
  return new Header({ children: [new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { after: 0 },
    children: [new TextRun({ text: "Auditoría de rendimiento · CRAZY PING PONG · 3.11.61-AUDIT8",
      size: 18, color: "808080" })],
  })] });
}

const doc = new Document({
  styles: { default: { document: {
    run: { font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" }, size: 24, color: P.body },
    paragraph: { spacing: { line: 312 } },
  } } },
  features: { updateFields: true },
  sections: [
    { /* portada */
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1({
        title: "Auditoría de rendimiento y plan de optimización",
        subtitle: "CRAZY PING PONG · árbol de producción 3.11.61-AUDIT8 (41affc90)",
        englishLabel: "PERFORMANCE AUDIT",
        metaLines: [
          "Objetivo: máxima fluidez y FPS sin merma de calidad",
          "Método: sondas headless · sesión WebXR emulada · censo de escena",
          "Entregas: probe_perf1 · probe_perf2_menu · JSON de medidas",
          "Fecha: 12 de diciembre de 2026",
        ],
        footerLeft: "CRAZY PING PONG · GitHub Pages",
        footerRight: "12/12/2026",
        palette: P.cover,
      }),
    },
    { /* índice — números romanos */
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin,
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      footers: { default: pageFooter() },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER, spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "Índice", bold: true, size: 32,
            font: { ascii: "Calibri", eastAsia: "SimHei" }, color: P.primary })],
        }),
        new TableOfContents("Índice", { hyperlink: true, headingStyleRange: "1-1" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Nota: este índice se genera con campos de Word. Tras editar el documento, haga clic derecho sobre el índice y elija «Actualizar campos» para refrescar la paginación.",
            italics: true, size: 18, color: "888888" })],
        }),
        new Paragraph({ children: [new PageBreak()] }),
      ],
    },
    { /* cuerpo — arábigos desde 1 */
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin,
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter() },
      children: cuerpo,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync("/home/z/my-project/download/Informe-rendimiento-CrazyPP-AUDIT8.docx", buf);
  console.log("docx OK");
});

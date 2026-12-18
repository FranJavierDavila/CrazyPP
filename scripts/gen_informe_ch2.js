/* =====================================================================
 * INFORME CH2 · auditoría de bordes finos + benchmark (post-CH1)
 * ---------------------------------------------------------------------
 * Genera download/informe_ch2_auditoria_bordes_benchmark.docx con la
 * skill docx: portada R1 (paleta DM-1), 3 secciones (portada / romano /
 * arábigo), TOC con placeholders, tablas de datos reales del encargo y
 * 1 figura matplotlib. Español.
 * ===================================================================== */
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableLayoutType, SectionType, TableOfContents,
} = require("docx");
const fs = require("fs");
const path = require("path");

/* — paleta DM-1 (Deep Cyan tech) del design-system ———————————— */
const PAL = {
  bg: "162235", accent: "37DCF2",
  cover: { titleColor: "FFFFFF", subtitleColor: "B0B8C0", metaColor: "90989F", footerColor: "687078" },
  table: { headerBg: "1B6B7A", headerText: "FFFFFF", accentLine: "1B6B7A", innerLine: "C8DDE2", surface: "EDF3F5" },
  primary: "162235", body: "000000", secondary: "5B6B7D",
};

const allNoBorders = {
  top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
  insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE },
};
const noBorders = {
  top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
};

/* — título: layout dinámico con ancho LATINO (pt*10 twips por carácter,
 * el estimador del design-system asume CJK pt*20; adaptamos el factor,
 * misma estructura: tamaño dinámico ≤ 40pt, ≤ 3 líneas, sin huérfanos) — */
function calcTitleLayoutLatin(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  const charW = (pt) => pt * 10;                    // latino ≈ mitad del CJK
  const cpl = (pt) => Math.floor(maxWidthTwips / charW(pt));
  const split = (t, n) => {
    if (t.length <= n) return [t];
    const words = t.split(" ");
    const lines = [];
    let cur = "";
    for (const w of words) {
      if ((cur + " " + w).trim().length > n && cur) { lines.push(cur); cur = w; }
      else cur = (cur + " " + w).trim();
    }
    if (cur) lines.push(cur);
    if (lines.length > 1 && lines[lines.length - 1].length <= 12) {   // sin huérfanos
      const last = lines.pop();
      lines[lines.length - 1] += " " + last;
    }
    return lines;
  };
  let pt = preferredPt, lines;
  while (pt >= minPt) {
    lines = split(title, cpl(pt));
    if (lines.length <= 3) break;
    pt -= 2;
  }
  if (!lines || lines.length > 3) { lines = split(title, cpl(minPt)); pt = minPt; }
  return { titlePt: pt, titleLines: lines };
}

function calcCoverSpacing(params) {
  const { titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false,
    metaLineCount = 0, fixedHeight = 800, pageHeight = 16838, marginTop = 0, marginBottom = 0 } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight;
  const remainingSpace = usableHeight - contentHeight;
  const safeRemaining = Math.max(remainingSpace, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  return { topSpacing, bottomSpacing };
}

/* — Receta R1 (Pure Paragraph Left) — verbatim del design-system ——— */
function buildCoverR1(config) {
  const P = config.palette;
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayoutLatin(config.title, availableWidth, 40, 24);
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
      children: [new TextRun({ text: config.englishLabel.split("").join("  "), size: 18, color: P.accent, font: { ascii: "Calibri", eastAsia: "SimHei" }, characterSpacing: 40 })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true, color: P.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" } })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: P.subtitleColor, font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: P.metaColor, font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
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
      children: [new TableCell({ shading: { type: ShadingType.CLEAR, fill: P.bg }, borders: noBorders, children })],
    })],
  })];
}

/* — componentes del cuerpo ——————————————————————————————————————— */
const F_BODY = { ascii: "Times New Roman", eastAsia: "SimSun" };
const F_HEAD = { ascii: "Arial", eastAsia: "SimHei" };

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1, spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 30, color: PAL.primary, font: F_HEAD })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 26, color: PAL.primary, font: F_HEAD })],
  });
}
function body(runs, opts = {}) {
  const rr = (typeof runs === "string")
    ? [new TextRun({ text: runs, size: 22, color: PAL.body, font: F_BODY })]
    : runs;
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: opts.after ?? 120 },
    keepNext: opts.keepNext || undefined,
    children: rr,
  });
}
function t(text, extra = {}) { return new TextRun({ text, size: 22, color: PAL.body, font: F_BODY, ...extra }); }
function bold(text) { return t(text, { bold: true }); }
function mono(text) { return new TextRun({ text, size: 20, color: PAL.primary, font: { ascii: "Courier New", eastAsia: "SimSun" } }); }

function tabla(headers, filas, widths, opts = {}) {
  const mk = (text, isHead, i, isZebra) => new TableCell({
    children: [new Paragraph({
      alignment: opts.center && !isHead ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { line: 312 },
      children: [new TextRun({ text: String(text), size: 20, bold: isHead, color: isHead ? PAL.table.headerText : PAL.body, font: isHead ? F_HEAD : F_BODY })],
    })],
    shading: { type: ShadingType.CLEAR, fill: isHead ? PAL.table.headerBg : (isZebra ? PAL.table.surface : "FFFFFF") },
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    width: { size: widths[i], type: WidthType.PERCENTAGE },
  });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: PAL.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: PAL.table.accentLine },
      left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: PAL.table.innerLine },
      insideVertical: { style: BorderStyle.NONE },
    },
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: headers.map((x, i) => mk(x, true, i, false)) }),
      ...filas.map((f, fi) => new TableRow({ cantSplit: true, children: f.map((x, i) => mk(x, false, i, fi % 2 === 1)) })),
    ],
  });
}
function caption(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 80, after: 200, line: 312 },
    children: [new TextRun({ text, size: 18, italics: true, color: PAL.secondary, font: F_BODY })],
  });
}
function pieTabla(text) {
  return new Paragraph({
    alignment: AlignmentType.LEFT, spacing: { before: 60, after: 200, line: 312 },
    children: [new TextRun({ text, size: 18, italics: true, color: PAL.secondary, font: F_BODY })],
  });
}

/* — figura ———————————————————————————————————————————————————————— */
const img = fs.readFileSync("/home/z/my-project/scripts/ch2_report_assets/ab_camino.png");
// dimensiones reales: 8.6x4.4 pulgadas a 170 dpi → 1462x748 px
const IMG_W = 560, IMG_H = Math.round(560 * 748 / 1462);

/* =====================================================================
 * CONTENIDO
 * ===================================================================== */
const resumen = [
  h1("Resumen ejecutivo"),
  body([t("El encargo de auditoría sobre el motor "), bold("3.15.0-CH1"), t(" queda cerrado con veredicto positivo en sus tres entregables. Primero: los bordes físicos finos están sanos en lo que importa — el acoplo "), bold("softNet"), t(" de la cinta es estrictamente disipativo (la energía jamás crece en 144 roces medidos), la transición a "), mono("apoyoMesa"), t(" tras un roce de red es estable y sin NaN, y el solver "), mono("computeShotVelocityReal"), t(" sigue siendo determinista y byte-exacto tras un flanco de red. Se documentan dos huecos reales (la esquina lateral de la red y la ventana de la bola colgada) y una discontinuidad de diseño, sin que ninguno afecte al régimen normal del rallye.")]),
  body([t("Segundo: el prototipo "), bold("CH2"), t(", construido en "), mono("scripts/ch2_proto/"), t(" sin tocar el árbol real, introduce una cota conservadora de proximidad antes del CCD de pala y micro-optimizaciones byte-exacto tras la palanca "), mono("CH2_TUNE"), t(" (default 0 = camino legado). Con la palanca encendida, el coste del rallye con dos palas lejos cae de "), bold("1221.8 a 260.4 ns/subpaso (−78.7%)"), t(" y con pala cercana −49.3%; los bloques sin palas quedan dentro del ruido. Tercero: "), bold("se mantienen 0 re-anclajes de goldens"), t(" — el prototipo con palanca ON reproduce los hashes de los arneses del árbol byte a byte.")]),
  body([t("Todo se validó con la batería completa en tres configuraciones (árbol real, prototipo con palanca OFF y con palanca ON): c04 12/0, c05 22/0 (incluye el escenario red y los sellos FIS7), rest_fisica 8/0, ITTF 8/8, probe_fis7 OK, probe_ch1 29/0, netaaa 20/0, qa_version 13/0, qa_rendimiento 18/0 y una equivalencia adversarial de 10 escenarios idéntica bit a bit.")]),
];

const alcance = [
  h1("1 · Alcance y método"),
  h2("1.1 Motor y reglas del encargo"),
  body([t("La auditoría se ejecutó sobre el motor vivo "), mono("src/game/modules/physics_engine.js"), t(" (sello 3.15.0-CH1: RK4 a 1/480 s, "), mono("bounceOnTable"), t(" slip-coupled, invariante ITTF "), mono("spin = 0"), t(", CINTA_TUNE/MAT_TUNE de FIS7, FEEL2/cintaGrazeMu y la capa CH1 de estilos tácticos). Las tres reglas obligatorias del repo se respetaron íntegras: "), bold("(1)"), t(" el módulo real no se editó a mano — el prototipo vive en una copia separada y la sincronía "), mono("src ↔ public ↔ CrazyPP"), t(" se verificó con "), mono("cmp"), t(" byte a byte al cierre (verde); "), bold("(2)"), t(" los fragmentos 00_head.html…07_tail.html no se tocaron; "), bold("(3)"), t(" todo cambio de camino caliente va tras palanca reversible y con cero asignaciones por frame.")]),
  h2("1.2 Arneses nuevos de esta fase"),
  body([mono("scripts/audita_bordes_ch2.mjs"), t(" (20 comprobaciones de bordes, solo lectura del motor), "), mono("scripts/bench_camino_caliente.mjs"), t(" (benchmark standalone con mediana de 9 reps y gc forzado), "), mono("scripts/ch2_proto/bench_ab_ch2.mjs"), t(" (A/B pareado intercalado en un solo proceso) y "), mono("scripts/ch2_proto/equivalencia_ch2.mjs"), t(" (10 escenarios adversariales comparados bit a bit entre palanca ON y OFF). Los gemelos de los goldens (c04_ch2/c05_ch2 y las copias de los arneses) corren contra el prototipo comparando contra "), bold("los mismos JSON de golden del árbol"), t(", de modo que el veredicto byte-exacto se emite sin mover el árbol.")]),
  h2("1.3 Metodología de medición"),
  body([t("La medición de referencia es "), bold("pareada e intercalada"), t(": un único proceso importa los dos motores como instancias ESM separadas y mide A→B→A→B… con gc forzado entre repeticiones, tomando la mediana de 11 repeticiones. Así la deriva térmica y de frecuencia afecta a los dos motores por igual y el Δ% es comparable. El arnés standalone (un motor por proceso) aportó el baseline absoluto inicial y reveló que los bloques pequeños (≈150-250 ns) fluctúan hasta ±30% entre procesos — por eso el veredicto numérico se apoya exclusivamente en el A/B pareado.")]),
];

const bordes = [
  h1("2 · Diagnóstico de bordes finos (entregable 1)"),
  body([t("El arnés de bordes ejecuta 20 comprobaciones sobre el motor real sin modificarlo: "), bold("20 OK, 0 fallos"), t(". Los cinco bloques y sus conclusiones:")]),

  h2("2.1 B1 — Esquina lateral de la red (tela)"),
  body([t("La puerta de entrada de "), mono("collideNet"), t(" es "), mono("|xC| ≤ netHalfWidth"), t(" medida con el "), bold("centro"), t(" de la bola, sin el radio. El barrido fino confirma el hueco: centros de bola con "), bold("0.915 < |xC| ≤ 0.934 m"), t(" cruzan el plano de la red sin evento aunque su superficie solapa el canto lateral hasta 19 mm (radio de bola 20 mm). Es decir, hay una ventana de "), bold("20 mm a cada lado"), t(" donde la bola atraviesa físicamente la tela sin roce, sin sonido y sin evento para el árbitro. Además el roce es "), bold("ciego a X"), t(": la respuesta en el borde es bit a bit la del centro (Δspeed = 0) — la esquina no atenúa nada, hallazgo de diseño y no de bug.")]),

  h2("2.2 B2 — Discontinuidad tela↔cinta y sidespin"),
  body([t("El barrido de la altura de cruce alrededor de "), mono("netTopY"), t(" muestra la frontera exacta: con lanzamiento a "), mono("netTopY+0.002"), t(" la tela aún devuelve la bola (vz → −1.78 m/s, ×−0.18); al escalón siguiente la cinta la deja pasar (vz → +3.39 m/s, ×+0.35 más la patada FIS7). Dos destinos opuestos separados por 2 mm de altura de cruce dentro de una ventana de cinta de solo 20 mm: físicamente correcto (tela vs banda rígida) pero sin transición suave. Con sidespin (ωz = 80 rad/s) la patada lateral FIS7 es "), bold("idéntica en el centro y en el borde"), t(" (Δvx = 0): al rozar la cinta cerca del canto, la bola recibe el mismo empujón lateral con menos mesa de aterrizaje del lado empujado — riesgo real de salida lateral sin que la geometría module nada.")]),

  h2("2.3 B3 — Transición a apoyoMesa tras el roce de red"),
  body([t("Con topspin tras la cinta, la bola patina y "), bold("sale del tablero lejano"), t(": el apoyo muelle la suelta al rodar fuera del borde (despegue correcto) y muere en el suelo con asentamiento silencioso (floorRest). Con backspin, la bola muere "), bold("en la mesa"), t(" con apoyo activo (__ppMesa ≈ 1.16 s) y reposo a 0.15 m/s. Empujada lateralmente contra la red mientras rueda, la tela la devuelve en cada contacto — "), bold("jamás atraviesa el plano"), t(" — y el reposo es estable (0.35 m/s con empuje continuo). Sin NaN en ningún caso de 4 segundos.")]),

  h2("2.4 B4 — Solver tras flanco net"),
  body([t("Tres invariantes se confirman: margen "), bold("ausente ≡ 0 byte-exacto"), t(" (Δ = 0, claves LRU idénticas — CH1 intacto), determinismo puro en repetición, y el clamp de "), mono("margenExtra"), t(" acota 0.5 → +0.08. En el régimen real de rallye (bola ya botada, dz ≥ 0.20 m del plano de red) el solver devuelve tiros legales para T ≥ 0.4 s. El hallazgo es la "), bold("ventana de la bola colgada"), t(": desde la posición exacta post-tela (dz = 0.024 m, y = 0.822, por debajo de la cinta), con T ≤ 0.7 s el tiro muere en la red — el loft de seguridad (4 iteraciones × 1.6 del déficit) no converge cuando el cruce del plano ocurre en ~10 ms, porque su ganancia está calibrada para vuelos largos. T mínimo legal medido: 0.80 s. La ventana desaparece a dz ≥ 0.20 m; en juego solo alcanza a bolas colgadas de la red con petición de golpe temprano, donde hoy se comporta como fallo humano creíble de la IA.")]),

  h2("2.5 B5 — Estabilidad energética del acoplo softNet"),
  body([t("Sobre 144 roces medidos (64 de cinta con la patada FIS7 y 80 de tela) barriendo impactos 2-12 m/s, caídas 0.25-4 m/s y giros ±100 rad/s de topspin/backspin/sidespin, la energía total (traslación + rotación del cascarón 2/5·m) "), bold("nunca crece"), t(": peor ratio cinta E1/E0 = "), bold("0.1708"), t(" y tela = 0.5138. La construcción es disipativa por diseño: el presupuesto de fricción sale del impulso normal que la cinta ya aplica (Jn = 0.6·|vyPre|) y el tope "), mono("slip/(1+cascaronAcoplo)"), t(" jamás invierte el deslizamiento. El encargo de verificar la estabilidad energética del acoplo queda satisfecho sin tocar nada.")]),

  body([bold("Tabla 1. Hallazgos del diagnóstico y su estado."), ], { keepNext: true, after: 60 }),
  tabla(
    ["ID", "Hallazgo", "Impacto en juego", "Estado"],
    [
      ["B1", "Esquina: puerta de centro, sin radio (ventana 20 mm por lado)", "La bola roza el canto y atraviesa sin roce ni evento", "Documentado · candidato de mejora con palanca propia"],
      ["B2", "Discontinuidad tela↔cinta en 2 mm; patada lateral ciega a X", "Salto de destino en la banda de cinta; patada sin módulo por posición", "De diseño · coherente con tela vs banda rígida"],
      ["B3", "apoyoMesa tras roce: despegue y reposo estables", "Ninguno (comportamiento correcto)", "Verificado sin cambios"],
      ["B4", "Ventana de bola colgada: dz < 0.15 m y T < 0.8 s muere en red", "Fallo creíble de la IA en bolas colgadas", "Documentado · candidato de mejora con palanca propia"],
      ["B5", "Acoplo softNet estrictamente disipativo", "Ninguno (sin creación de energía)", "Verificado sin cambios"],
    ],
    [7, 34, 32, 27]
  ),
];

const bench = [
  h1("3 · Benchmark A/B del camino caliente (entregable 2)"),
  h2("3.1 Baseline absoluto (arnés standalone)"),
  body([t("El arnés standalone midió el motor real en 13 bloques. Valores de referencia (mediana de 9 reps, proceso dedicado): vuelo puro "), bold("172.3 ns/subpaso"), t("; rally con 2 palas lejos "), bold("1236.8"), t("; rally con pala cerca "), bold("1078.7"), t("; bote en mesa "), bold("252.0"), t("; roce de cinta "), bold("187.7"), t("; roce de tela "), bold("148.2"), t("; "), mono("bounceOnTable"), t(" 35.2 ns/llamada; barrido SDF hit 102.9 / cerca 120.0 / lejos 87.4 ns/llamada; solver con caché HIT 532.7 ns/llamada y MISS ≈ 94.7 µs (16 simulaciones RK4 + 4 de seguridad). End-to-end, cada evento de bote cuesta ≈ 50.4 µs de frame y cada roce de cinta ≈ 6.0 µs. El dato estructural: "), bold("los barridos CCD fallidos dominan el coste del rallye"), t(" (≈ 532 ns por pala y subpaso, con el montaje de poses lerp/normalize por delante del propio SDF).")]),
  h2("3.2 A/B pareado intercalado"),
  body([t("Con el prototipo y la palanca ON, el A/B pareado da el siguiente cuadro (dos corridas independientes; la segunda confirma la primera):")], { keepNext: true }),
  body([bold("Tabla 2. ns por subpaso / llamada, ANTES vs DESPUÉS (mediana pareada de 11 reps).")], { keepNext: true, after: 60 }),
  tabla(
    ["Bloque", "ANTES", "DESPUÉS", "Δ (c1)", "Δ (c2)"],
    [
      ["stepPhysics vuelo puro (sin palas)", "166.8", "167.0", "+0.1%", "+4.2%"],
      ["stepPhysics rally 2 palas lejos", "1221.8", "260.4", "−78.7%", "−78.8%"],
      ["stepPhysics rally pala cerca", "668.4", "338.6", "−49.3%", "−43.8%"],
      ["stepPhysics bote en mesa", "181.2", "180.6", "−0.3%", "−5.8%"],
      ["stepPhysics roce CINTA (FIS7)", "183.2", "181.1", "−1.1%", "+1.4%"],
      ["stepPhysics roce TELA (softNet)", "139.7", "151.7", "+8.6%", "+6.9%"],
      ["bounceOnTable (con giro), ns/llam", "49.7", "46.6", "−6.3%", "−6.9%"],
      ["sweepBallVsBlade hit, ns/llam", "103.6", "102.3", "−1.3%", "−1.2%"],
      ["sweepBallVsBlade lejos, ns/llam", "84.2", "83.3", "−1.1%", "−1.4%"],
      ["computeShotVelocityReal HIT, ns/llam", "536.2", "540.0", "+0.7%", "−2.3%"],
    ],
    [40, 14, 15, 15, 16]
  ),
  pieTabla("Unidades: stepPhysics en ns/subpaso de 1/480 s; micro-benchmarks en ns/llamada. c1/c2 = dos corridas independientes del A/B. Los bloques sin palas ejecutan código idéntico en ambos motores; sus ±7% son varianza de layout de V8, no algoritmo."),
  new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 120, after: 40 },
    children: [new ImageRun({ data: img, transformation: { width: IMG_W, height: IMG_H }, type: "png" })],
  }),
  caption("Figura 1. ns/substep por bloque: la ganancia se concentra donde hay barridos CCD que la cota puede saltar."),
  body([t("Lectura: la ganancia se concentra exactamente donde debe — el rallye con palas lejos (−78.7%) y con pala cerca (−49.3%) — que es el caso dominante de una partida (480 subpasos/s × 2 palas). Los bloques sin palas (vuelo, cinta, tela, bote) ejecutan el mismo código y quedan en el ruido. En presupuesto de Quest: a 90 fps el rallye típico pasa de ≈ 65.9 µs a ≈ 14.0 µs de física por frame en el caso de 2 palas lejos — un 0.7% del frame de 11.1 ms que ahora es margen para la capa de estilos CH1.")]),
  body([t("El encargo pedía explícitamente las suites "), bold("ITTF 8/8, c04, c05, test_fis7_fisica, red_nucleo y probe_ch1"), t(" dentro del benchmark: todas se ejecutaron en las tres configuraciones del motor (árbol real, prototipo OFF, prototipo ON) y figuran en la matriz de verificación de la sección 5. El escenario "), mono("red"), t(" de c05 es el red_nucleo del encargo y los sellos cintaPatada/matadora de c05 son el equivalente del test_fis7_fisica de este árbol — ambos byte-exacto en las tres configuraciones.")]),
];

const proto = [
  h1("4 · Prototipo CH2: palanca, cota y micro-optimizaciones"),
  h2("4.1 Palanca y arquitectura"),
  body([t("El prototipo es una copia literal del motor en "), mono("scripts/ch2_proto/physics_engine_ch2.js"), t(" con la palanca exportada "), mono("CH2_TUNE = { enabled: 0, cotaCDD: 0.52 }"), t(" (viva en "), mono("window.__ppCH2TUNE"), t(" para el visor). Con "), mono("enabled = 0"), t(" el camino es el legado byte a byte — verificado con los goldens. Los wrappers gemelos c04_ch2/c05_ch2 enchufan la c02 real y aceptan la variable de entorno "), mono("CH2_ON=1"), t(" (solo arneses) para las corridas con palanca encendida. El árbol real no lee ninguna de las dos cosas.")]),
  h2("4.2 OPT-A — Cota conservadora de proximidad antes del CCD"),
  body([t("Antes de cada "), mono("collidePaddleSweep"), t(" en "), mono("stepPhysics"), t(", una distancia "), bold("segmento-segmento"), t(" entre el segmento de la bola (tmpPrev → pos, escalares puros, Ericson §5.1.9, cero asignaciones y cero sqrt) y el segmento de la pala (pad.prev → pad.pos) decide si el barrido es "), bold("imposible"), t(": si la distancia² supera "), mono("cotaCDD²"), t(" (0.52 m) se salta el barrido entero. La cota deriva del peor caso sumado: extensión vertical del sólido desde el agarre 0.2195 m, extensión radial con asistencia máxima 0.2095 m, radio de bola 0.02 m, holgura de giro entre poses 0.03 m y margen de seguridad 0.04 m. La cota cubre también el armado de la gracia FEEL1 del saque (alcance máximo ≈ 0.4675 m desde el agarre) — por eso la equivalencia la ejercita y no pierde ni contactos ni gracia.")]),
  h2("4.3 OPT-B — Micro byte-exacto"),
  body([t("Tres cambios demostrablemente bit-idénticos: bucles de palas indexados en lugar de "), mono("for…of"), t(" (mismo orden, mismas operaciones, sin protocolo de iterador), "), mono("actSpeed"), t(" vía "), mono("sqrt(max(a², b²))"), t(" (la raíz IEEE es monótona y correctamente redondeada, así que "), mono("sqrt(max(a²,b²)) ≡ max(√a²,√b²)"), t(" al bit — probado además en 200 000 valores aleatorios) y clamp inline con semántica NaN idéntica a "), mono("THREE.MathUtils.clamp"), t(".")]),
  h2("4.4 Candidatos rechazados"),
  body([t("Se evaluó y descartó sustituir "), mono("Math.hypot"), t(" por raíces manuales en el camino caliente (SDF, cinta, bote, apoyo): "), mono("hypot"), t(" es lento en V8 pero "), bold("no es bit-exacto"), t(" frente a "), mono("sqrt(x²+y²)"), t(" en el último ulp, y esos valores alimentan el deslizamiento del cascarón y el instante t del barrido — un re-anclaje de goldens garantizado por una ganancia marginal (≈ 10-20 ns en llamadas aisladas). También se descartó el "), mono("hypot"), t(" de "), mono("tangNet"), t(": no está hachado por los goldens pero es visible para el audio y la ganancia es despreciable.")]),
  body([bold("Tabla 3. Candidatos evaluados y decisión.")], { keepNext: true, after: 60 }),
  tabla(
    ["Candidato", "Veredicto", "Motivo"],
    [
      ["Cota conservadora pre-CCD (OPT-A)", "Aceptado", "Byte-exacto por construcción; −78.7% en rally; validado bit a bit en 10 escenarios"],
      ["Bucles indexados + sqrt monótona + clamp inline (OPT-B)", "Aceptado", "Idéntico al bit; ganancia menor sobre vuelo puro"],
      ["hypot → sqrt en SDF/cinta/bote/apoyo", "Rechazado", "No bit-exacto: rompería goldens por ~10-20 ns"],
      ["hypot → sqrt en tangNet (audio)", "Rechazado", "Sin ganancia real; cambia el último ulp audible"],
    ],
    [34, 14, 52]
  ),
  h2("4.5 Lección de la equivalencia"),
  body([t("La primera corrida de la equivalencia divergó en los escenarios con golpe de canto. La causa no fue la cota sino el "), mono("edgeJitter"), t(" del motor (líneas de "), mono("Math.random()"), t(" en el golpeo FIS2): sin sembrar el PRNG, las dos corridas consumían azar distinto. Con semilla común antes de cada corrida, el consumo de randoms pasa a formar parte del contrato y la equivalencia detectaría también un contacto saltado (sus draws se desplazarían). Resultado final: "), bold("10/10 escenarios idénticos bit a bit"), t(", incluyendo smash cruzando el camino, microbotes con physLockT, gracia de saque y dobles con dos palas a la vez.")]),
];

const verificacion = [
  h1("5 · Verificación completa"),
  body([t("La batería completa se ejecutó en tres configuraciones. En el árbol real todo está verde al cierre; el prototipo reproduce los resultados en las dos posiciones de la palanca.")], { keepNext: true }),
  body([bold("Tabla 4. Matriz de verificación.")], { keepNext: true, after: 60 }),
  tabla(
    ["Suite", "Árbol real", "Proto palanca OFF", "Proto palanca ON"],
    [
      ["c04 test_fisica (goldens byte-exacto)", "12/0", "12/0", "12/0"],
      ["c05 test_fisica_c05 (incluye red_nucleo y sellos FIS7)", "22/0", "22/0", "22/0"],
      ["REST_FISICA (reposo/sensación)", "8/0", "8/0", "8/0"],
      ["MOD90 bloque B (ITTF)", "8/8", "8/8", "8/8"],
      ["probe_fis7 (CINTA_TUNE/MAT_TUNE)", "TODO OK", "TODO OK", "TODO OK"],
      ["probe_ch1 (estilos tácticos IA)", "29/0", "29/0", "29/0"],
      ["netaaa red_nucleo complementario (--expose-gc)", "20/0", "—", "—"],
      ["Equivalencia adversarial CH2 (bit a bit)", "—", "referencia", "10/10"],
      ["qa_version (linaje CH1)", "13/0", "—", "—"],
      ["qa_rendimiento (presupuestos Quest)", "18/0", "—", "—"],
      ["cmp src ↔ public ↔ CrazyPP (byte a byte)", "OK", "sin tocar", "sin tocar"],
    ],
    [46, 18, 18, 18]
  ),
  pieTabla("Las celdas con guion corresponden a suites que no aplican a esa configuración (QA del árbol servido, o la referencia de la propia equivalencia)."),
];

const goldens = [
  h1("6 · Decisión de goldens (entregable 3)"),
  body([bold("Se mantienen 0 re-anclajes."), t(" El prototipo con la palanca ON produce los mismos hashes que el árbol real en c04 (12 escenarios), c05 (22), rest_fisica (8), ITTF (8) y probe_ch1 (29): las optimizaciones aceptadas son byte-exacto por construcción y por medición. El baseline del encargo queda sellado: c04 12/0, c05 22/0, rest_fisica 8/0, ITTF 8/8, probe_fis7 OK, probe_ch1 29/0.")]),
  body([t("Si en el futuro el dueño acepta alguno de los dos cambios de comportamiento documentados (el gate de esquina de B1 con "), mono("netHalfWidth + r"), t(", o el suelo de T por geometría de B4), el re-anclaje sería "), bold("explícito y de escenarios nuevos"), t(" (un caso de esquina y un caso de bola colgada añadidos al arnés), nunca de los 42 escenarios existentes, que seguirían byte-exacto detrás de su palanca propia.")]),
];

const pasos = [
  h1("7 · Recomendaciones y próximos pasos"),
  body([bold("1 · Activar la palanca en producción"), t(" tras la revisión del dueño: "), mono("CH2_TUNE.enabled = 1"), t(" en el módulo servido (o vivo desde "), mono("window.__ppCH2TUNE"), t("). Ambas posiciones están verificadas contra toda la batería; el default del prototipo sigue siendo 0 hasta que se ordene el giro.")]),
  body([bold("2 · Candidatos futuros con palanca propia"), t(": (a) gate de esquina en "), mono("collideNet"), t(" usando "), mono("netHalfWidth + ballRadius"), t(" para la superficie (cierra el hueco B1; añade roces nuevos — requiere escenarios de golden nuevos); (b) suelo de T por geometría en "), mono("computeShotVelocityReal"), t(" (cierra la ventana B4 de la bola colgada). Ninguno procede sin la orden del dueño porque cambian comportamiento observable.")]),
  body([bold("3 · Larga distancia"), t(": re-medir el A/B en Quest 3 real (el coste por subpaso en el visor incluye la capa XR y la caché de instrucciones puede mover los ratios), y reconsiderar el "), mono("hypot"), t(" del camino caliente solo si algún día se acepta un re-anclaje con respaldo numérico.")]),
];

/* =====================================================================
 * DOCUMENTO
 * ===================================================================== */
const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };

const footerNum = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: PAL.secondary, font: F_BODY })],
  })],
});
const headerDoc = () => new Header({
  children: [new Paragraph({
    alignment: AlignmentType.RIGHT,
    border: { bottom: { style: BorderStyle.SINGLE, size: 2, color: PAL.table.innerLine, space: 4 } },
    children: [new TextRun({ text: "CrazyPP · auditoría post-CH1 · 3.15.0-CH1", size: 16, color: PAL.secondary, font: F_BODY })],
  })],
});

const doc = new Document({
  creator: "CrazyPP QA",
  title: "Auditoría de bordes finos y benchmark del camino caliente (post-CH1)",
  styles: {
    default: {
      document: {
        run: { font: F_BODY, size: 22, color: PAL.body },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: F_HEAD, size: 30, bold: true, color: PAL.primary },
        paragraph: { spacing: { before: 360, after: 160, line: 312 }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: F_HEAD, size: 26, bold: true, color: PAL.primary },
        paragraph: { spacing: { before: 240, after: 120, line: 312 }, outlineLevel: 1 },
      },
    },
  },
  sections: [
    { /* Portada */
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1({
        title: "Auditoría de bordes finos y benchmark del camino caliente",
        subtitle: "Diagnóstico físico, prototipo CH2 con palanca y decisión de goldens",
        englishLabel: "CRAZYPP ENGINE AUDIT",
        metaLines: [
          "Motor: 3.15.0-CH1 · RK4 1/480 · ITTF spin = 0",
          "Encargo: post-CH1 · bordes finos + algoritmos de bajo riesgo",
          "Fecha: 18 de diciembre de 2026",
          "Veredicto: 0 re-anclajes · rally −78.7% con palanca ON",
        ],
        footerLeft: "CrazyPP · QA física",
        footerRight: "informe CH2",
        palette: { bg: PAL.bg, accent: PAL.accent, ...PAL.cover },
      }),
    },
    { /* Resumen + índice (romano) */
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      headers: { default: headerDoc() },
      footers: { default: footerNum() },
      children: [
        ...resumen,
        new Paragraph({
          alignment: AlignmentType.CENTER, spacing: { before: 480, after: 360 },
          pageBreakBefore: true,
          children: [new TextRun({ text: "Índice", bold: true, size: 32, font: F_HEAD, color: PAL.primary })],
        }),
        new TableOfContents("Tabla de contenidos", { hyperlink: true, headingStyleRange: "1-2" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({ text: "Nota: este índice se genera mediante códigos de campo. Para actualizar la numeración de páginas tras editar, haga clic derecho sobre el índice y elice \u201cActualizar campos\u201d.", italics: true, size: 18, color: "888888", font: F_BODY })],
        }),
      ],
    },
    { /* Cuerpo (arábigo desde 1) */
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: headerDoc() },
      footers: { default: footerNum() },
      children: [...alcance, ...bordes, ...bench, ...proto, ...verificacion, ...goldens, ...pasos],
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  const out = "/home/z/my-project/download/informe_ch2_auditoria_bordes_benchmark.docx";
  fs.writeFileSync(out, buf);
  console.log("OK", out, buf.length, "bytes");
});

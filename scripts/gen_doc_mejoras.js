// Generador del documento Word CrazyPP · Mejoras (receta R1, paleta GO-1).
// Arquitectura de 3 secciones: portada (margen 0) / índice (romanos) / cuerpo (arábigos desde 1).
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, PageNumber, NumberFormat, AlignmentType, HeadingLevel,
  WidthType, BorderStyle, ShadingType, SectionType, TableOfContents,
  PageBreak, LevelFormat, TableLayoutType,
} = require("docx");
const fs = require("fs");
const C = require("./doc_contenido.js");

// ── Paleta GO-1 (Graphite Orange · propuestas/PRD) ──
const P = {
  bg: "1A2330", accent: "D4875A",
  cover: { titleColor: "FFFFFF", subtitleColor: "B0B8C0", metaColor: "90989F", footerColor: "687078" },
  table: { headerBg: "D4875A", headerText: "FFFFFF", accentLine: "D4875A", innerLine: "DDD0C8", surface: "F8F0EB" },
  heading: "1A2330", body: "1A1A1A", secondary: "555555",
};
const FONT = { ascii: "Calibri", hAnsi: "Calibri", eastAsia: "Microsoft YaHei" };
const allNoBorders = {
  top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
  insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE },
};
const noBorders = {
  top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
};

// ── calcTitleLayout (variante latina: ancho de carácter ≈ pt × 11,5) ──
function splitTitleLines(title, cpl) {
  if (title.length <= cpl) return [title];
  const breakAfter = new Set([..."-_—–·/", ..." \t", ...",;:"]);
  const lines = []; let rem = title;
  while (rem.length > cpl) {
    let at = -1;
    for (let i = cpl; i >= Math.floor(cpl * 0.6); i--) if (i < rem.length && breakAfter.has(rem[i - 1])) { at = i; break; }
    if (at === -1) { const lim = Math.min(rem.length, Math.ceil(cpl * 1.3)); for (let i = cpl + 1; i < lim; i++) if (breakAfter.has(rem[i - 1])) { at = i; break; } }
    if (at === -1) at = cpl;
    lines.push(rem.slice(0, at).trim()); rem = rem.slice(at).trim();
  }
  if (rem) lines.push(rem);
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) { const last = lines.pop(); lines[lines.length - 1] += last; }
  return lines;
}
function calcTitleLayout(title, maxW, prefPt = 36, minPt = 24) {
  const cw = (pt) => pt * 11.5;
  let pt = prefPt, lines;
  while (pt >= minPt) {
    const cpl = Math.floor(maxW / cw(pt));
    if (cpl < 2) { pt -= 2; continue; }
    lines = splitTitleLines(title, cpl);
    if (lines.length <= 3) break;
    pt -= 2;
  }
  if (!lines || lines.length > 3) { lines = splitTitleLines(title, Math.floor(maxW / cw(minPt))); pt = minPt; }
  return { titlePt: pt, titleLines: lines };
}
function calcCoverSpacing(prm) {
  const { titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false,
    metaLineCount = 0, fixedHeight = 800, pageHeight = 16838, marginTop = 0, marginBottom = 0 } = prm;
  const SAFETY = 1200;
  const usable = pageHeight - marginTop - marginBottom - SAFETY;
  const titleH = titleLineCount * (titlePt * 23 + 200);
  const subH = hasSubtitle ? (12 * 23 + 600) + 360 : 0; // +360: subtítulo puede partir en 2 líneas
  const engH = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaH = metaLineCount * (10 * 23 + 100);
  const content = titleH + subH + engH + metaH + fixedHeight + 3 * 300;
  const rest = Math.max(usable - content, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(rest * 0.45), rawBottom = Math.floor(rest * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(rest - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}

// ── Receta R1: portada de párrafos puros, alineada a la izquierda ──
function buildCoverR1(cfg) {
  const padL = 1200, padR = 800;
  const availW = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(cfg.title, availW, 36, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!cfg.subtitle, hasEnglishLabel: !!cfg.label,
    metaLineCount: (cfg.metaLines || []).length, fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 };
  const ch = [];
  ch.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (cfg.label) ch.push(new Paragraph({
    indent: { left: padL, right: padR }, spacing: { after: 500 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
    children: [new TextRun({ text: cfg.label.split("").join("  "), size: 18, color: P.accent, font: FONT, characterSpacing: 40 })],
  }));
  for (let i = 0; i < titleLines.length; i++) ch.push(new Paragraph({
    indent: { left: padL },
    spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
    children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true, color: P.cover.titleColor, font: FONT })],
  }));
  if (cfg.subtitle) ch.push(new Paragraph({
    indent: { left: padL, right: padR }, spacing: { after: 800 },
    children: [new TextRun({ text: cfg.subtitle, size: 24, color: P.cover.subtitleColor, font: FONT })],
  }));
  for (const line of (cfg.metaLines || [])) ch.push(new Paragraph({
    indent: { left: padL + 200 }, spacing: { after: 80 },
    border: { left: accentLeft },
    children: [new TextRun({ text: line, size: 22, color: P.cover.metaColor, font: FONT })],
  }));
  ch.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  ch.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: cfg.footerLeft || "", size: 16, color: P.cover.footerColor, font: FONT }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: cfg.footerRight || "", size: 16, color: P.cover.footerColor, font: FONT }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg }, borders: noBorders, children: ch,
      })],
    })],
  })];
}

// ── Componentes del cuerpo ──
function h1(x) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 400, after: 180, line: 400, lineRule: "atLeast" },
    children: [new TextRun({ text: x, bold: true, size: 32, color: P.heading, font: FONT })],
  });
}
function h2(x) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 130, line: 340, lineRule: "atLeast" },
    children: [new TextRun({ text: x, bold: true, size: 26, color: P.heading, font: FONT })],
  });
}
function p(x, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 140 },
    children: [new TextRun({ text: x, size: 22, color: P.body, font: FONT })],
    ...opts,
  });
}
function note(x) {
  return new Paragraph({
    alignment: AlignmentType.LEFT, spacing: { line: 312, after: 160 },
    children: [new TextRun({ text: x, italics: true, size: 20, color: P.secondary, font: FONT })],
  });
}
function tablaTitle(x) {
  return new Paragraph({
    keepNext: true, spacing: { before: 220, after: 90 },
    children: [new TextRun({ text: x, bold: true, size: 21, color: P.heading, font: FONT })],
  });
}
const cellMargins = { top: 60, bottom: 60, left: 120, right: 120 };
function headCell(x, w) {
  return new TableCell({
    shading: { type: ShadingType.CLEAR, fill: P.table.headerBg },
    margins: cellMargins, width: { size: w, type: WidthType.PERCENTAGE },
    children: [new Paragraph({ spacing: { line: 276 }, children: [new TextRun({ text: x, bold: true, size: 20, color: P.table.headerText, font: FONT })] })],
  });
}
function bodyCell(x, w, size, fill) {
  return new TableCell({
    margins: cellMargins, width: { size: w, type: WidthType.PERCENTAGE },
    ...(fill ? { shading: { type: ShadingType.CLEAR, fill } } : {}),
    children: [new Paragraph({ spacing: { line: 276 }, children: [new TextRun({ text: x, size, color: P.body, font: FONT })] })],
  });
}
const tablaBorders = {
  top: { style: BorderStyle.SINGLE, size: 4, color: P.table.accentLine },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: P.table.accentLine },
  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: P.table.innerLine },
  insideVertical: { style: BorderStyle.NONE },
};
function buildTable(el) {
  const size = el.small ? 18 : 20;
  const rows = [new TableRow({
    tableHeader: true, cantSplit: true,
    children: el.header.map((t, i) => headCell(t, el.widths[i])),
  })];
  el.rows.forEach((r) => rows.push(new TableRow({
    cantSplit: true,
    children: r.map((t, i) => bodyCell(t, el.widths[i], size)),
  })));
  return [tablaTitle(el.title), new Table({
    width: { size: 100, type: WidthType.PERCENTAGE }, borders: tablaBorders, rows,
  })];
}
function buildFicha(el) {
  const rows = el.rows.map(([lab, val]) => new TableRow({
    cantSplit: true,
    children: [
      new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.table.surface },
        margins: cellMargins, width: { size: 20, type: WidthType.PERCENTAGE },
        children: [new Paragraph({ spacing: { line: 276 }, children: [new TextRun({ text: lab, bold: true, size: 20, color: P.heading, font: FONT })] })],
      }),
      new TableCell({
        margins: cellMargins, width: { size: 80, type: WidthType.PERCENTAGE },
        children: [new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { line: 276 }, children: [new TextRun({ text: val, size: 20, color: P.body, font: FONT })] })],
      }),
    ],
  }));
  return [
    h2(el.title),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: tablaBorders, rows,
    }),
  ];
}
function numItem(x, ref) {
  return new Paragraph({
    numbering: { reference: ref, level: 0 },
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 100 },
    children: [new TextRun({ text: x, size: 22, color: P.body, font: FONT })],
  });
}
function render(elements) {
  const out = [];
  for (const el of elements) {
    if (el.t === "h1") out.push(h1(el.x));
    else if (el.t === "h2") out.push(h2(el.x));
    else if (el.t === "p") out.push(p(el.x));
    else if (el.t === "note") out.push(note(el.x));
    else if (el.t === "table") out.push(...buildTable(el));
    else if (el.t === "ficha") out.push(...buildFicha(el));
    else if (el.t === "num") for (const it of el.items) out.push(numItem(it, el.ref));
  }
  return out;
}

// ── Cabecera y pie del cuerpo ──
const SimpleField = (typeof require("docx").SimpleField === "function") ? require("docx").SimpleField : null;
function pageFooter(fmt) {
  const children = SimpleField
    ? [new SimpleField("PAGE \\* " + fmt + " \\* MERGEFORMAT")]
    : [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "888888" })];
  return new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children })] });
}
const bodyHeader = new Header({
  children: [new Paragraph({
    border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: P.accent, space: 4 } },
    spacing: { after: 60 },
    children: [new TextRun({ text: C.META.cabecera, size: 16, color: "8A8A8A", font: FONT, characterSpacing: 20 })],
  })],
});

// ── Índice (sección propia, romanos) ──
const tocChildren = [
  new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 480, after: 360, line: 400, lineRule: "atLeast" },
    children: [new TextRun({ text: "Índice", bold: true, size: 32, color: P.heading, font: FONT })],
  }),
  new TableOfContents("Tabla de contenido", { hyperlink: true, headingStyleRange: "1-2" }),
  new Paragraph({
    spacing: { before: 200 },
    children: [new TextRun({
      text: "Nota: este índice se genera mediante campos de Word. Tras editar el documento, haz clic derecho sobre el índice y elige «Actualizar campos» para refrescar los números de página.",
      italics: true, size: 18, color: "888888", font: FONT,
    })],
  }),
  // Sin PageBreak: la sección del cuerpo es NEXT_PAGE y el doble salto crearía una página en blanco
];

// ── Cuerpo completo ──
const body = [
  ...render(C.CAP1), ...render(C.CAP2), ...render(C.CAP3),
  ...render(C.CAP4_INTRO), ...render(C.CAP4_FICHAS),
  ...render(C.CAP5), ...render(C.CAP6), ...render(C.CAP7), ...render(C.CAP8),
];

const doc = new Document({
  creator: "CrazyPP",
  title: C.META.titulo,
  styles: {
    default: {
      document: {
        run: { font: FONT, size: 22, color: P.body },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: FONT, size: 32, bold: true, color: P.heading },
        paragraph: { spacing: { before: 400, after: 180, line: 400, lineRule: "atLeast" }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: FONT, size: 26, bold: true, color: P.heading },
        paragraph: { spacing: { before: 280, after: 130, line: 340, lineRule: "atLeast" }, outlineLevel: 1 },
      },
    },
  },
  numbering: {
    config: [
      { reference: "pasos-despliegue", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: "pasos-embudo1", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    ],
  },
  sections: [
    { // Sección 1: portada — margen 0, sin pie
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1({
        title: C.META.titulo, subtitle: C.META.subtitulo, label: C.META.label,
        metaLines: C.META.metaLines, footerLeft: C.META.footerLeft, footerRight: C.META.footerRight,
      }),
    },
    { // Sección 2: índice — romanos
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN },
        },
      },
      footers: { default: pageFooter("ROMAN") },
      children: tocChildren,
    },
    { // Sección 3: cuerpo — arábigos desde 1
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: { default: bodyHeader },
      footers: { default: pageFooter("arabic") },
      children: body,
    },
  ],
});

const OUT = "/home/z/my-project/download/CrazyPP_Mejoras_y_CRAZY_RALLY.docx";
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  console.log("OK", OUT, buf.length, "bytes");
});

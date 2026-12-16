// informe_auditoria.js — Auditoría del proyecto Crazy Ping Pong (14-dic-2026)
// Skill docx: ruta Create · escena Report (plantilla A) · portada R1 · paleta DM-1
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableOfContents, SectionType, TableLayoutType, LevelFormat,
} = require("docx");
const fs = require("fs");

// ── paleta (DM-1 portada · Dawn Mist Tech cuerpo) ──
const P = {
  coverBg: "162235", coverTitle: "FFFFFF", coverSubtitle: "B0B8C0",
  coverMeta: "90989F", coverFooter: "687078", coverAccent: "37DCF2",
  primary: "0A1628", body: "000000", secondary: "6878A0",
  tHeaderBg: "1B6B7A", tHeaderText: "FFFFFF", tInner: "C8DDE2",
  tAccent: "1B6B7A", tSurface: "EDF3F5",
};
const FONT = { ascii: "Times New Roman", eastAsia: "SimSun" };
const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { ...noBorders, insideHorizontal: NB, insideVertical: NB };

// ── helpers ──
function body(text, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { line: 312, after: 140, ...(opts.spacing || {}) },
    children: [new TextRun({ text, size: 24, color: P.body, font: FONT, ...(opts.run || {}) })],
  });
}
function bodyRuns(runs, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { line: 312, after: 140, ...(opts.spacing || {}) },
    children: runs.map(r => new TextRun({ size: 24, color: P.body, font: FONT, ...r })),
  });
}
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 32, color: P.primary, font: FONT })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 28, color: P.primary, font: FONT })],
  });
}
function caption(text) {
  return new Paragraph({
    keepNext: true, spacing: { before: 160, after: 80, line: 312 },
    children: [new TextRun({ text, bold: true, size: 21, color: P.primary, font: FONT })],
  });
}
function figCaption(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 80, after: 160, line: 312 },
    children: [new TextRun({ text, size: 21, color: P.secondary, font: FONT })],
  });
}
function cell(text, { header = false, w = 25, zebra = false } = {}) {
  return new TableCell({
    width: { size: w, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, fill: header ? P.tHeaderBg : (zebra ? P.tSurface : "FFFFFF") },
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    children: [new Paragraph({
      spacing: { line: 312 },
      children: [new TextRun({
        text, size: 21, bold: header,
        color: header ? P.tHeaderText : P.body, font: FONT,
      })],
    })],
  });
}
function table(headers, widths, rows) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: P.tAccent },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: P.tAccent },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: P.tInner },
      insideVertical: NB,
    },
    rows: [
      new TableRow({
        tableHeader: true, cantSplit: true,
        children: headers.map((t, i) => cell(t, { header: true, w: widths[i] })),
      }),
      ...rows.map((r, ri) => new TableRow({
        cantSplit: true,
        children: r.map((t, i) => cell(t, { w: widths[i], zebra: ri % 2 === 0 })),
      })),
    ],
  });
}
function fig(path, dims) {
  const W = 520, H = Math.round(W * dims[1] / dims[0]);
  return new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 120 },
    children: [new ImageRun({ data: fs.readFileSync(path), type: "png",
      transformation: { width: W, height: H } })],
  });
}

// ── portada R1 (calcTitleLayout latino: ancho Latin ≈ pt*11 twips/char) ──
function calcTitleLayoutLatin(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  const lines = (pt, parts) => {
    const out = []; let cur = "";
    for (const w of parts) {
      const cand = cur ? cur + " " + w : w;
      if (cand.length * pt * 11 <= maxWidthTwips) cur = cand;
      else { if (cur) out.push(cur); cur = w; }
    }
    if (cur) out.push(cur);
    if (out.length > 1 && out[out.length - 1].length <= 2)
      out[out.length - 2] += " " + out.pop();
    return out;
  };
  let pt = preferredPt, L;
  while (pt >= minPt) {
    L = lines(pt, title.split(" "));
    if (L.length <= 3) break;
    pt -= 2;
  }
  return { titlePt: pt, titleLines: L };
}
function calcCoverSpacing(p) {
  const SAFETY = 1200;
  const usable = 16838 - SAFETY;
  const content = p.titleLineCount * (p.titlePt * 23 + 200)
    + (p.hasSubtitle ? (12 * 23 + 600) : 0)
    + (p.hasEnglishLabel ? (9 * 23 + 600) : 0)
    + p.metaLineCount * (10 * 23 + 100) + p.fixedHeight + 900;
  const rem = Math.max(usable - content, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(rem * 0.45), rawBottom = Math.floor(rem * 0.45);
  const bottom = Math.max(rawBottom, FOOTER_MIN);
  const top = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  return { topSpacing: top, bottomSpacing: bottom };
}
function buildCoverR1(cfg) {
  const padL = 1200, padR = 800;
  // líneas semánticas opcionales (evitan cortes feos en títulos con nombres propios)
  const { titlePt, titleLines } = cfg.titleLines
    ? { titlePt: cfg.titlePt || 38, titleLines: cfg.titleLines }
    : calcTitleLayoutLatin(cfg.title, 11906 - padL - padR - 300);
  const sp = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt, hasSubtitle: !!cfg.subtitle,
    hasEnglishLabel: !!cfg.englishLabel, metaLineCount: (cfg.metaLines || []).length,
    fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: P.coverAccent, space: 12 };
  const ch = [];
  ch.push(new Paragraph({ spacing: { before: sp.topSpacing } }));
  ch.push(new Paragraph({
    indent: { left: padL, right: padR }, spacing: { after: 500 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.coverAccent, space: 8 } },
    children: [new TextRun({ text: cfg.englishLabel.split("").join("  "), size: 18,
      color: P.coverAccent, font: { ascii: "Calibri", eastAsia: "SimHei" }, characterSpacing: 40 })],
  }));
  titleLines.forEach((line, i) => ch.push(new Paragraph({
    indent: { left: padL },
    spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
    children: [new TextRun({ text: line, size: titlePt * 2, bold: true,
      color: P.coverTitle, font: { eastAsia: "SimHei", ascii: "Arial" } })],
  })));
  ch.push(new Paragraph({
    indent: { left: padL }, spacing: { after: 800 },
    children: [new TextRun({ text: cfg.subtitle, size: 24, color: P.coverSubtitle,
      font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
  }));
  for (const line of cfg.metaLines) ch.push(new Paragraph({
    indent: { left: padL + 200 }, spacing: { after: 80 },
    border: { left: accentLeft },
    children: [new TextRun({ text: line, size: 24, color: P.coverMeta,
      font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
  }));
  ch.push(new Paragraph({ spacing: { before: sp.bottomSpacing } }));
  ch.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.coverAccent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: cfg.footerLeft, size: 16, color: P.coverFooter, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: cfg.footerRight, size: 16, color: P.coverFooter, font: { ascii: "Arial" } }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED, borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.coverBg }, borders: noBorders,
        verticalAlign: "top", children: ch,
      })],
    })],
  })];
}

module.exports = { P, FONT, body, bodyRuns, h1, h2, caption, figCaption, cell, table, fig, buildCoverR1 };

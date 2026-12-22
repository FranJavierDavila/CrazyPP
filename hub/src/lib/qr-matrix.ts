import QRCode from "qrcode";

export interface QrMatrix {
  size: number;
  rows: string[];
}

/**
 * Genera una matriz QR estándar ISO/IEC 18004 compacta (`size × size` de '0'/'1')
 * para que CrazyPP VR dibuje códigos QR escaneables directamente en su Canvas 3D
 * sin añadir dependencias externas a `public/`.
 */
export function buildQrMatrix(text: string): QrMatrix {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const rows: string[] = [];
  for (let y = 0; y < size; y += 1) {
    let row = "";
    for (let x = 0; x < size; x += 1) {
      row += qr.modules.get(x, y) ? "1" : "0";
    }
    rows.push(row);
  }
  return { size, rows };
}

export const HALL = {
  cz: -18.5,        // centro de la estancia (pared frontal de la cancha: z -5,55)
  hx: 3.05,         // semiancho · v3.6.28: MISMO ancho que las salas (6,10 m)
  depth: 7.9,       // fondo · v3.6.28: MISMO fondo que las salas (7,90 m)
  h: 2.85,          // misma altura que las salas (2,85 m)
};
/* DEPS-FASE2-INICIO (generado por scripts/mod_fase2_generar.mjs — no editar a mano) */
import { T, TLang } from './c00_pre_three.js';
import { ARCANO_CFG, DIMS, FIN1_TUNE, avatarDe, marcoDe, paisDe } from './c02_cfg_escena.js';
import * as THREE from 'three';
/* DEPS-FASE2-FIN */
/* paleta de pieles en el orden de SKINS (la lista vive en el módulo de
 * entrenamiento: colores repetidos aquí a propósito, son estáticos) */
export const HALL_SKIN_IDS = ['clasica', 'fuego', 'hielo', 'oro', 'arcoiris', 'carbon'];
export const HALL_SKIN_COLS = ['#8a6a4a', '#ff5a2a', '#35c4e8', '#f2c14e', '#b07aff', '#ff2d2d'];
/* v3.6.27 · HALL OF FAME: nombres de las pieles para las placas de las
 * vitrinas (duplicado a propósito, igual que los colores — la lista
 * canónica vive en el módulo de entrenamiento y estas son estáticas) */
export const HALL_SKIN_NAMES = [
  { es: 'Clásica', en: 'Classic' },
  { es: 'Fuego', en: 'Fire' },
  { es: 'Hielo', en: 'Ice' },
  { es: 'Oro', en: 'Gold' },
  { es: 'Arcoíris', en: 'Rainbow' },
  { es: 'Pro Carbon', en: 'Pro Carbon' },
];

export function hallCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/* v3.6.27 · HALL OF FAME — cartel de la pared de la gloria: panel de
 * museo con doble filo dorado, título en degradado de oro y subtítulo
 * entre dos líneas finas. El título SIEMPRE cabe (se encoge). */
export function drawHallSign(cv, title, sub) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#241c15'); g.addColorStop(1, '#120c08');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.strokeStyle = '#c9932f'; x.lineWidth = 5;
  x.strokeRect(7, 7, W - 14, H - 14);
  x.strokeStyle = 'rgba(201,147,47,0.35)'; x.lineWidth = 2;
  x.strokeRect(17, 17, W - 34, H - 34);
  // título en degradado de oro (de claro a profundo), sombra suave
  const grad = x.createLinearGradient(0, H * 0.18, 0, H * 0.62);
  grad.addColorStop(0, '#ffe08a'); grad.addColorStop(1, '#c9932f');
  let size = Math.round(H * 0.42);
  x.font = '900 ' + size + 'px Outfit, system-ui, sans-serif';
  while (x.measureText(title).width > W - 90 && size > 30) {
    size -= 4;
    x.font = '900 ' + size + 'px Outfit, system-ui, sans-serif';
  }
  x.textAlign = 'center';
  x.fillStyle = grad;
  x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = 12;
  x.fillText(title, W / 2, H * 0.46);
  x.shadowBlur = 0;
  // subtítulo entre dos líneas doradas (SIEMPRE cabe: se encoge)
  if (sub) {
    x.fillStyle = '#b9a77f';
    let s2 = Math.round(H * 0.155);
    x.font = '600 ' + s2 + 'px Outfit, system-ui, sans-serif';
    while (x.measureText(sub).width > W - 90 && s2 > 18) {
      s2 -= 2;
      x.font = '600 ' + s2 + 'px Outfit, system-ui, sans-serif';
    }
    x.fillText(sub, W / 2, H * 0.78);
    x.strokeStyle = 'rgba(201,147,47,0.55)'; x.lineWidth = 2;
    const wSub = x.measureText(sub).width;
    const yL = H * 0.78 - s2 * 0.34;
    x.beginPath();
    x.moveTo(W / 2 - wSub / 2 - 66, yL); x.lineTo(W / 2 - wSub / 2 - 18, yL);
    x.moveTo(W / 2 + wSub / 2 + 18, yL); x.lineTo(W / 2 + wSub / 2 + 66, yL);
    x.stroke();
  }
}

/* r32 (v3.6.128) · PINTOR DEL ICONO DE LA MÚSICA DEL SALÓN — placa
 * redonda 256×256 100 % vectorial (misma técnica del museo: cero bytes
 * nuevos en el bundle). Estados:
 *   · SONANDO    → altavoz dorado con DOS ondas de sonido.
 *   · SILENCIADO → el mismo altavoz apagado (gris) con BARRA ROJA en
 *                  diagonal (censura universal de «mute»).
 * El aro exterior respira en oro para leerse como mando, no como arte. */
export function drawHallMusica(cv, mute) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const C = W / 2, R = W / 2 - 6;
  x.clearRect(0, 0, W, H);
  // placa: disco oscuro con aro dorado doble (familia de las placas)
  x.beginPath(); x.arc(C, C, R, 0, Math.PI * 2);
  const g = x.createRadialGradient(C, C - R * 0.35, R * 0.1, C, C, R);
  g.addColorStop(0, 'rgba(38,30,20,0.94)'); g.addColorStop(1, 'rgba(14,10,6,0.94)');
  x.fillStyle = g; x.fill();
  x.lineWidth = 6; x.strokeStyle = '#c9932f'; x.stroke();
  x.beginPath(); x.arc(C, C, R - 9, 0, Math.PI * 2);
  x.lineWidth = 2; x.strokeStyle = 'rgba(201,147,47,0.4)'; x.stroke();
  // ALTAVOZ vectorial (caja + cono) centrado, ligeramente a la izquierda
  // para dejar aire a las ondas de la derecha
  const s = W / 256;                       // escala de diseño (256 base)
  const cx = C - 14 * s, cy = C;
  const oro = mute ? '#8d8676' : '#ffd257';
  const oro2 = mute ? '#6b665a' : '#c9932f';
  x.save();
  x.translate(cx, cy);
  x.beginPath();                            // caja del altavoz
  x.rect(-30 * s, -16 * s, 22 * s, 32 * s);
  x.moveTo(-8 * s, -16 * s);                // cono
  x.lineTo(14 * s, -32 * s);
  x.lineTo(14 * s, 32 * s);
  x.lineTo(-8 * s, 16 * s);
  x.closePath();
  const gA = x.createLinearGradient(0, -32 * s, 0, 32 * s);
  gA.addColorStop(0, oro); gA.addColorStop(1, oro2);
  x.fillStyle = gA; x.fill();
  x.restore();
  if (!mute) {
    // ondas de sonido (dos arcos dorados a la derecha del cono)
    x.strokeStyle = '#ffd257'; x.lineWidth = 7 * s; x.lineCap = 'round';
    x.beginPath(); x.arc(cx + 18 * s, cy, 20 * s, -0.9, 0.9); x.stroke();
    x.beginPath(); x.arc(cx + 18 * s, cy, 34 * s, -0.8, 0.8); x.stroke();
  } else {
    // barra roja de SILENCIO en diagonal (con halo oscuro para leerse
    // sobre cualquier arte del salón)
    x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 22 * s; x.lineCap = 'round';
    x.beginPath(); x.moveTo(C - 62 * s, C - 62 * s); x.lineTo(C + 62 * s, C + 62 * s); x.stroke();
    x.strokeStyle = '#ff4444'; x.lineWidth = 11 * s;
    x.beginPath(); x.moveTo(C - 62 * s, C - 62 * s); x.lineTo(C + 62 * s, C + 62 * s); x.stroke();
  }
}

/* r23 (v3.6.118) · PARED DE INSIGNIAS DEL HALL (F2 · Hall del Anfitrión):
 * placa de museo 1024×640 que c12.drawHall() repinta con el perfil ACTIVO
 * (el del dueño… o EL DEL ANFITRIÓN cuando el invitado visita su hall
 * online). 100 % procedural — misma técnica que los carteles y las
 * texturas de bola: cero bytes nuevos en el bundle, cero descargas.
 *  · logros: 6 medallones (emoji + nombre) — oro si está conseguido, gris
 *    apagado si no: la vitrina que ANIMA a por él.
 *  · bolas: chips circulares con el color de CADA skin (16) — apagadas las
 *    que el anfitrión no tiene abiertas.
 *  · mesas: paletas de color (5) con la misma regla.
 * Todo lo que pinta llega ya traducido/saneado desde drawHall (c12). */
export function drawHallGloria(cv, d) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#241c15'); g.addColorStop(1, '#120c08');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.strokeStyle = '#c9932f'; x.lineWidth = 6;
  x.strokeRect(8, 8, W - 16, H - 16);
  x.strokeStyle = 'rgba(201,147,47,0.35)'; x.lineWidth = 2;
  x.strokeRect(20, 20, W - 40, H - 40);
  // título en oro con sombra (SIEMPRE cabe: se encoge)
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const grad = x.createLinearGradient(0, 24, 0, 104);
  grad.addColorStop(0, '#ffe08a'); grad.addColorStop(1, '#c9932f');
  let ts = 62;
  x.font = '900 ' + ts + 'px Outfit, system-ui, sans-serif';
  while (x.measureText(d.titulo).width > W - 120 && ts > 30) {
    ts -= 4;
    x.font = '900 ' + ts + 'px Outfit, system-ui, sans-serif';
  }
  x.fillStyle = grad;
  x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = 10;
  x.fillText(d.titulo, W / 2, 88);
  x.shadowBlur = 0;
  // subtítulo: las CIFRAS del anfitrión (victorias · racha · ★ · ELO)
  if (d.sub) {
    x.fillStyle = '#b9a77f';
    let s2 = 30;
    x.font = '600 ' + s2 + 'px Outfit, system-ui, sans-serif';
    while (x.measureText(d.sub).width > W - 120 && s2 > 16) {
      s2 -= 2;
      x.font = '600 ' + s2 + 'px Outfit, system-ui, sans-serif';
    }
    x.fillText(d.sub, W / 2, 128);
  }
  // — medallones de LOGROS (6): 2 filas × 3 —
  const LG = d.logros || [];
  const mR = 58, mCY = [216, 352], mCX = [222, 512, 802];
  for (let i = 0; i < Math.min(LG.length, 6); i++) {
    const L = LG[i];
    const cx = mCX[i % 3], cy = mCY[Math.floor(i / 3)];
    x.beginPath(); x.arc(cx, cy, mR, 0, Math.PI * 2);
    x.fillStyle = L.on ? '#3a2a14' : '#171a20';
    x.fill();
    x.lineWidth = 6;
    x.strokeStyle = L.on ? '#e9b83c' : '#3a4048';
    x.stroke();
    if (L.on) {
      x.beginPath(); x.arc(cx, cy, mR + 8, 0, Math.PI * 2);
      x.strokeStyle = 'rgba(233,184,60,0.30)'; x.lineWidth = 3;
      x.stroke();
    }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.globalAlpha = L.on ? 1 : 0.30;
    x.font = '44px Outfit, system-ui, sans-serif';
    x.fillText(L.e || '★', cx, cy - 13);
    x.globalAlpha = 1;
    x.font = '700 20px Outfit, system-ui, sans-serif';
    x.fillStyle = L.on ? '#ffe9a8' : '#5d6570';
    const nm = String(L.n || '').toUpperCase();
    x.fillText(nm.length > 15 ? nm.slice(0, 14) + '…' : nm, cx, cy + 33);
  }
  // — fila de BOLAS (16 skins): chip circular con el color de la skin —
  const BY = 486;
  x.textAlign = 'left'; x.textBaseline = 'middle';
  x.fillStyle = '#b9a77f';
  x.font = '700 21px Outfit, system-ui, sans-serif';
  x.fillText(T('gloria_bola'), 52, BY);   // v3.6.143: el chip sigue al idioma
  x.textAlign = 'center';
  const BL = d.bolas || [];
  for (let i = 0; i < Math.min(BL.length, 16); i++) {
    const B = BL[i];
    const cx = 210 + i * 47;
    x.globalAlpha = B.on ? 1 : 0.22;
    x.beginPath(); x.arc(cx, BY, 20, 0, Math.PI * 2);
    x.fillStyle = B.col || '#ffffff';
    x.fill();
    x.lineWidth = 3;
    x.strokeStyle = B.on ? 'rgba(233,184,60,0.85)' : '#3a4048';
    x.stroke();
    if (B.on) {   // brillo de goma: arco alto-izquierdo
      x.beginPath(); x.arc(cx - 6, BY - 7, 7, Math.PI * 0.9, Math.PI * 1.55);
      x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 3;
      x.stroke();
    }
    x.globalAlpha = 1;
  }
  // — fila de MESAS (5 aspectos): paleta rectangular redondeada —
  const MY = 560;
  x.textAlign = 'left';
  x.fillStyle = '#b9a77f';
  x.font = '700 21px Outfit, system-ui, sans-serif';
  x.fillText(T('gloria_mesa'), 52, MY);   // v3.6.143: el chip sigue al idioma
  x.textAlign = 'center';
  const MS = d.mesas || [];
  for (let i = 0; i < Math.min(MS.length, 8); i++) {
    const M = MS[i];
    const cx = 236 + i * 120;
    x.globalAlpha = M.on ? 1 : 0.22;
    if (x.roundRect) {
      x.beginPath(); x.roundRect(cx - 45, MY - 17, 90, 34, 10);
      x.fillStyle = M.col || '#17539e';
      x.fill();
      x.lineWidth = 3;
      x.strokeStyle = M.on ? 'rgba(233,184,60,0.85)' : '#3a4048';
      x.stroke();
    } else {
      x.fillStyle = M.col || '#17539e';
      x.fillRect(cx - 45, MY - 17, 90, 34);
    }
    x.globalAlpha = 1;
  }
}

export function drawHallDoor(cv, label) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  x.fillStyle = 'rgba(10,8,6,0.88)';
  x.fillRect(0, 0, W, H);
  x.strokeStyle = '#c9932f'; x.lineWidth = 4;
  x.strokeRect(6, 6, W - 12, H - 12);
  x.strokeStyle = 'rgba(201,147,47,0.3)'; x.lineWidth = 1.5;
  x.strokeRect(13, 13, W - 26, H - 26);
  x.fillStyle = '#e9c877';
  x.font = '700 72px Outfit, system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(label, W / 2, H / 2 + 2);
}

/* v3.6.27 · HALL OF FAME — cabecera de pared (LOGROS CRAZY, PIEL DE PALA):
 * texto dorado con filo inferior y rombo central, estilo placa de museo. */
export function drawHallHeader(cv, title) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = Math.round(H * 0.42);
  x.font = '800 ' + size + 'px Outfit, system-ui, sans-serif';
  while (x.measureText(title).width > W - 70 && size > 28) {
    size -= 4;
    x.font = '800 ' + size + 'px Outfit, system-ui, sans-serif';
  }
  const grad = x.createLinearGradient(0, H * 0.2, 0, H * 0.8);
  grad.addColorStop(0, '#ffe08a'); grad.addColorStop(1, '#c9932f');
  x.fillStyle = grad;
  x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 8;
  x.fillText(title, W / 2, H * 0.44);
  x.shadowBlur = 0;
  // filo con rombo central
  const yL = H * 0.78;
  x.strokeStyle = 'rgba(201,147,47,0.7)'; x.lineWidth = 3;
  x.beginPath();
  x.moveTo(W * 0.2, yL); x.lineTo(W / 2 - 16, yL);
  x.moveTo(W / 2 + 16, yL); x.lineTo(W * 0.8, yL);
  x.stroke();
  x.fillStyle = '#c9932f';
  x.save();
  x.translate(W / 2, yL); x.rotate(Math.PI / 4);
  x.fillRect(-7, -7, 14, 14);
  x.restore();
}

/* v3.6.27 · Medallón de LOGRO CRAZY (256²): aro dorado + emoji + nombre en
 * dos líneas. Conseguido: oro cálido; pendiente: gris apagado que invita. */
export function drawHallMedal(cv, emoji, name, on) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  const cx = W / 2, cy = H * 0.46, R = W * 0.36;
  x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2);
  x.fillStyle = on ? '#3a2a14' : '#171a20';
  x.fill();
  x.lineWidth = 9;
  x.strokeStyle = on ? '#e9b83c' : '#3a4048';
  x.stroke();
  if (on) {
    x.beginPath(); x.arc(cx, cy, R + 10, 0, Math.PI * 2);
    x.strokeStyle = 'rgba(233,184,60,0.32)'; x.lineWidth = 4;
    x.stroke();
  }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.globalAlpha = on ? 1 : 0.32;
  x.font = '64px Outfit, system-ui, sans-serif';
  x.fillText(emoji || '★', cx, cy - 18);
  x.globalAlpha = 1;
  x.font = '700 27px Outfit, system-ui, sans-serif';
  x.fillStyle = on ? '#ffe9a8' : '#5d6570';
  const words = String(name || '').toUpperCase().split(' ');
  const l1 = words.slice(0, Math.ceil(words.length / 2)).join(' ');
  const l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
  x.fillText(l1, cx, cy + 58);
  if (l2) x.fillText(l2, cx, cy + 88);
}

/* v3.6.27 · Placa de RÉCORD Y RANKING (2048×460): bronce grabado del museo
 * con el historial de carrera del anfitrión: 4 columnas de cifras grandes
 * + fila inferior con el PRO CIRCUITO y las victorias por dificultad. */
export function drawHallRanking(cv, d) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2c2418'); bg.addColorStop(1, '#1a150d');
  x.fillStyle = bg;
  x.fillRect(6, 6, W - 12, H - 12);
  x.strokeStyle = '#c9932f'; x.lineWidth = 5;
  x.strokeRect(8, 8, W - 16, H - 16);
  x.strokeStyle = 'rgba(201,147,47,0.3)'; x.lineWidth = 2;
  x.strokeRect(18, 18, W - 36, H - 36);
  x.textAlign = 'center';
  x.fillStyle = '#e9c877';
  x.font = '800 52px Outfit, system-ui, sans-serif';
  x.textBaseline = 'alphabetic';
  x.fillText(d.title, W / 2, 74);
  x.strokeStyle = 'rgba(201,147,47,0.45)'; x.lineWidth = 2;
  x.beginPath();
  x.moveTo(W * 0.3, 96); x.lineTo(W * 0.7, 96);
  x.stroke();
  const cols = d.cols || [];
  const cw = W / Math.max(cols.length, 1);
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    const cx = cw * i + cw / 2;
    x.fillStyle = '#ffd257';
    x.font = '900 100px Outfit, system-ui, sans-serif';
    x.fillText(String(c.v), cx, 218);
    x.fillStyle = '#b9a77f';
    x.font = '700 30px Outfit, system-ui, sans-serif';
    x.fillText(String(c.l), cx, 268);
    if (i < cols.length - 1) {
      x.strokeStyle = 'rgba(201,147,47,0.22)'; x.lineWidth = 2;
      x.beginPath();
      x.moveTo(cw * (i + 1), 130); x.lineTo(cw * (i + 1), 262);
      x.stroke();
    }
  }
  x.fillStyle = '#c9932f';
  x.font = '700 36px Outfit, system-ui, sans-serif';
  x.fillText(d.foot, W / 2, 352);
  x.fillStyle = '#8a7a58';
  x.font = '600 26px Outfit, system-ui, sans-serif';
  x.fillText(d.foot2, W / 2, 408);
}

/* v3.6.27 · Placa de latón de las vitrinas (256×72): nombre de la piel
 * grabado; bloqueada → placa oscura con texto apagado. */
export function drawHallNameplate(cv, text, on) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 0, 0, H);
  if (on) { g.addColorStop(0, '#d9a441'); g.addColorStop(1, '#8a6420'); }
  else { g.addColorStop(0, '#23262d'); g.addColorStop(1, '#16181d'); }
  x.fillStyle = g;
  x.fillRect(4, 4, W - 8, H - 8);
  x.strokeStyle = on ? 'rgba(60,40,8,0.8)' : 'rgba(120,130,145,0.35)';
  x.lineWidth = 3;
  x.strokeRect(5, 5, W - 10, H - 10);
  x.fillStyle = on ? '#2c1d06' : '#5d6570';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const t = String(text || '').toUpperCase();
  // SIEMPRE entera: se encoge el tipo hasta caber (nada de cortes feos)
  let fs = 38;
  x.font = '800 ' + fs + 'px Outfit, system-ui, sans-serif';
  while (x.measureText(t).width > W - 26 && fs > 16) {
    fs -= 2;
    x.font = '800 ' + fs + 'px Outfit, system-ui, sans-serif';
  }
  x.fillText(t, W / 2, H / 2 + 1);
}

/* v3.6.27 · NEÓN de bienvenida (1024×256, fondo transparente): «CRAZY» en
 * rosa y «PING PONG» en cian, con triple pasada de brillo (halo → cuerpo
 * → alma blanca). Marca del juego: SIN traducción a propósito. */
export function drawHallNeon(cv, text) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  const words = String(text || '').split(' ');
  const i1 = Math.max(1, Math.ceil(words.length / 2));
  const w1 = words.slice(0, i1).join(' ');
  const w2 = words.slice(i1).join(' ');
  x.textBaseline = 'middle';
  x.font = '900 92px Outfit, system-ui, sans-serif';   // margen para el halo del tubo
  const gap = 30;
  const tw = x.measureText(w1).width + (w2 ? gap + x.measureText(w2).width : 0);
  let sx = W / 2 - tw / 2;
  x.textAlign = 'left';
  const cy = H / 2 + 4;
  const tube = (t, col) => {
    const w = x.measureText(t).width;
    x.shadowColor = col; x.shadowBlur = 36;
    x.fillStyle = col; x.globalAlpha = 0.85;
    x.fillText(t, sx, cy);
    x.shadowBlur = 16; x.globalAlpha = 1;
    x.fillText(t, sx, cy);
    x.shadowBlur = 0;
    x.fillStyle = '#ffffff';
    x.globalAlpha = 0.75;
    x.fillText(t, sx, cy);
    x.globalAlpha = 1;
    sx += w + gap;
  };
  tube(w1, '#ff6a9a');
  if (w2) tube(w2, '#4fd8ff');
}

/* v3.6.27 · Cita de museo bajo los medallones (1024×160, transparente). */
export function drawHallQuote(cv, text) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(233,215,170,0.85)';
  x.font = 'italic 600 52px Georgia, serif';
  x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 8;
  x.fillText(String(text || ''), W / 2, H / 2);
  x.shadowBlur = 0;
}

/* (v3.6.50 · r58: el pintor de la PLACA DEL TROFEO se retira con él —
 *  petición del dueño: la copa y su haz salen del Hall y el espacio
 *  central queda libre. La placa no tiene ya dónde colgarse.) */

export function createHall(base) {
  /* r24 (v3.6.119) · VARIANTE DE ARTE: 'assets/hall/' (museo, siempre) o
   * 'assets/hall/cabana/' (LA CABAÑA — HALL_VARIANTES en c02). Los seis
   * JPG comparten nombres y proporciones exactas de los planos, así que
   * la caja es LA MISMA: sólo cambia la carpeta que viste los materiales.
   * applyHallVariant() re-viste en vivo sin reconstruir el grupo (la red
   * guarda referencias — igual que applyBallSkin con la bola). */
  const vbase = (typeof base === 'string' && base) ? base : 'assets/hall/';
  const g = new THREE.Group();
  const W = HALL.hx * 2;
  const z0 = HALL.cz - HALL.depth / 2;   // pared FRENTE: la primera que mira el anfitrión
  const z1 = HALL.cz + HALL.depth / 2;   // pared FONDO: la puerta pintada, tras el spawn

  /* v3.6.28 · FASE 30 — EL SALÓN DEL ARTISTA: la estancia adopta las
   * DIMENSIONES EXACTAS de las salas de campeonato (6,10 × 7,90 × 2,85 m,
   * las de createRoom) y se viste con el ARTE DEL ARTISTA mapeado CARA A
   * CARA, como las salas de los campeonatos (patrón createChampRoom v2.85):
   * seis JPG con TextureLoader (SRGBColorSpace + anisotropía 4), carga
   * perezosa y a prueba de fallos — si una imagen no llega, ese plano
   * conserva su color de respaldo y el juego SIGUE. El trofeo de campeón,
   * sus 7 bolas doradas y las 3 luces siguen VIVOS como mobiliario 3D. */
  const loader = new THREE.TextureLoader();
  const texs = {};
  const texPaths = {
    front: vbase + 'frente.jpg',     // 1849×864 → plano 6,10×2,85
    back: vbase + 'fondo.jpg',       // 1849×864 → plano 6,10×2,85 (la puerta)
    left: vbase + 'izquierda.jpg',   // 2395×864 → plano 7,90×2,85 (ventanal)
    right: vbase + 'derecha.jpg',    // 2395×864 → plano 7,90×2,85 (insignias)
    floor: vbase + 'suelo.jpg',      // 1296×1678 → plano 6,10×7,90 (emblema)
    ceil: vbase + 'techo.jpg',       // 1296×1678 → plano 6,10×7,90 (círculo)
  };
  const texMats = {};   // r24 · material por clave — vestir() re-viste en vivo
  const applyTex = (key, mat) => {
    loader.load(texPaths[key], (tex) => {
      try {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        // r24 · re-vestido: el arte anterior se libera (cambio de variante)
        if (texs[key] && texs[key] !== tex && texs[key].dispose) {
          try { texs[key].dispose(); } catch (eDis) { /* */ }
        }
        texs[key] = tex;
        mat.map = tex;
        mat.color.set(0xffffff);
        mat.needsUpdate = true;
      } catch { /* el arte NUNCA rompe el juego */ }
    }, undefined, () => { /* sin arte (file://): plano con su color */ });
  };
  /* r24 · vestir(base): la MISMA estancia con OTRO arte (cambia la
   * carpeta y recarga las 6 claves sobre los materiales registrados).
   * Falla suave: si un JPG no llega, el plano conserva su color. */
  const vestir = (b) => {
    if (typeof b !== 'string' || !b) return;
    texPaths.front = b + 'frente.jpg';
    texPaths.back = b + 'fondo.jpg';
    texPaths.left = b + 'izquierda.jpg';
    texPaths.right = b + 'derecha.jpg';
    texPaths.floor = b + 'suelo.jpg';
    texPaths.ceil = b + 'techo.jpg';
    for (const k in texMats) applyTex(k, texMats[k]);
    // r28 · el mobiliario 3D ES PARTE del vestido: cada salón monta el suyo
    try { if (typeof montarProps === 'function') montarProps(b); } catch (eMP) { /* */ }
  };

  /* ---- paleta del mobiliario 3D (luces, bolas) ----
   *  v3.6.50 (r58): goldMat/silverMat/marbleMat/brassMat RETIRADOS con el
   *  trofeo — nada queda que los use. */
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x3a2716, roughness: 0.9 });

  /* ---- SUELO: el arte trae el emblema elíptico de la casa al centro ---- */
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x2e3238, roughness: 0.9 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, HALL.depth), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.001, HALL.cz);
  g.add(floor);
  texMats.floor = floorMat;   // r24 · registro para re-vestido en vivo
  applyTex('floor', floorMat);

  /* ---- TECHO: el arte trae el círculo luminoso sobre el trofeo ---- */
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 1 });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, HALL.depth), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, HALL.h, HALL.cz);
  g.add(ceil);
  texMats.ceil = ceilMat;   // r24 · registro para re-vestido en vivo
  applyTex('ceil', ceilMat);

  /* ---- PAREDES: rotaciones EXACTAS de createRoom (las cuatro leen sin
   * espejo, igual que en los 5 campeonatos). Cada cara, SU material. ---- */
  const wallFrontMat = new THREE.MeshStandardMaterial({ color: 0x272b33, roughness: 0.96 });
  const wallBackMat  = new THREE.MeshStandardMaterial({ color: 0x272b33, roughness: 0.96 });
  const wallLeftMat  = new THREE.MeshStandardMaterial({ color: 0x272b33, roughness: 0.96 });
  const wallRightMat = new THREE.MeshStandardMaterial({ color: 0x272b33, roughness: 0.96 });
  const mkWall = (mat, w, h, x, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, HALL.h / 2, z);
    m.rotation.y = ry;
    g.add(m);
    return m;
  };
  const wallLeft  = mkWall(wallLeftMat, HALL.depth, HALL.h, -HALL.hx, HALL.cz, Math.PI / 2);
  const wallRight = mkWall(wallRightMat, HALL.depth, HALL.h, HALL.hx, HALL.cz, -Math.PI / 2);
  const wallFront = mkWall(wallFrontMat, W, HALL.h, 0, z0, 0);
  const wallBack  = mkWall(wallBackMat, W, HALL.h, 0, z1, Math.PI);
  texMats.left = wallLeftMat;    // r24 · registro para re-vestido en vivo
  texMats.right = wallRightMat;
  texMats.front = wallFrontMat;
  texMats.back = wallBackMat;
  applyTex('left', wallLeftMat);
  applyTex('right', wallRightMat);
  applyTex('front', wallFrontMat);
  applyTex('back', wallBackMat);

  /* (v3.6.28: zócalos, cornisa, artesonado y paneles RETIRADOS — el arte
   * del artista los pinta ya en las texturas de techo y paredes) */

  /* ---- LUCES: dos lavados cálidos (v3.6.50: el foco del trofeo se
   *  retira con él — 2 en total) ---- */
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff2cf, emissive: 0xffd9a0, emissiveIntensity: 1.7, roughness: 0.4 });
  const lights = [];
  for (const lx of [-1.7, 1.7]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), lampMat);
    lamp.position.set(lx, HALL.h - 0.34, HALL.cz + 2.2);
    g.add(lamp);
    const pl = new THREE.PointLight(0xffd9a0, 1.0, 11, 1.4);
    pl.position.set(lx, HALL.h - 0.5, HALL.cz + 2.0);
    g.add(pl);
    lights.push(pl);
  }
  /* (v3.6.50 · r58 — TROFEO RETIRADO, petición del dueño: «eliminar del
   *  escenario Hall la copa central y el haz de luz que cae sobre ella
   *  para dejar ese espacio libre». Fuera la peana de mármol, la COPA
   *  LATHE, sus asas y bola, el HAZ volumétrico, el anillo dorado del
   *  techo, la placa plateada/oro y su foco: el CENTRO de la estancia
   *  queda LIBRE sobre el emblema del suelo. El arte de las seis caras
   *  conserva la memoria del museo; las 7 bolas doradas siguen vivas.) */

  /* (v3.6.28: peana y planta RETIRADAS — el arte pinta sofás, plantas y
   * mesas en las cuatro paredes; nada 3D que las duplique) */

  /* (v3.6.28: los PINTORES DE PARED del museo — cartel, fila de
   * campeonatos, placa de ranking, medallones, cita, cabeceras, vitrinas
   * de pieles, neón y cartel de puerta — RETIRADOS: el artista pinta
   * gloria, logros, insignias y vitrinas en las texturas de las caras) */

  /* (v3.10.22-AVT4 · fase 223 · T3, petición del dueño: «en el Hall aparece
   *  la pelota de ping pong con sombra flotando en medio de la nada, eso
   *  nunca puede aparecer en el hall» — FUERA las 7 bolas doradas de la
   *  «sorpresa de museo»: flotando en el aire a y 1.25..1.97 el dueño las
   *  leía como la bola del juego perdida con su sombra. La lista `balls`
   *  sigue existiendo (el animador fx la recorre) pero VACÍA — el vaivén
   *  de museo queda disponible para el arte que venga.) */
  const balls = [];

  /* r84 · EL PULSO CRAZY EN LA PUERTA: dos placas de museo (drawHallSign)
   * a los flancos de la pared de la puerta (z1) — «EL PULSO CRAZY · reto
   * de hoy» y «TU RACHA». Los lienzos viajan en userData.hall y c12.drawHall
   * los repinta con i18n viva al entrar (el reto cambia cada medianoche). */
  const pulsoCvL = hallCanvas(1024, 600);
  const pulsoCvR = hallCanvas(1024, 600);
  drawHallSign(pulsoCvL, 'EL PULSO CRAZY', '· · ·');
  drawHallSign(pulsoCvR, 'TU RACHA', '· · ·');
  const pulsoTexL = new THREE.CanvasTexture(pulsoCvL);
  const pulsoTexR = new THREE.CanvasTexture(pulsoCvR);
  try { pulsoTexL.colorSpace = THREE.SRGBColorSpace; pulsoTexL.anisotropy = 4; } catch (eTP1) { /* */ }
  try { pulsoTexR.colorSpace = THREE.SRGBColorSpace; pulsoTexR.anisotropy = 4; } catch (eTP2) { /* */ }
  const pulsoZ = (HALL.cz + HALL.depth / 2) - 0.012;   // un pelín delante del arte
  const pulsoMeshL = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.50),
    new THREE.MeshBasicMaterial({ map: pulsoTexL, transparent: true }));
  pulsoMeshL.position.set(-2.55, 1.7, pulsoZ);
  pulsoMeshL.rotation.y = Math.PI;                     // mira hacia dentro (−Z)
  g.add(pulsoMeshL);
  const pulsoMeshR = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.50),
    new THREE.MeshBasicMaterial({ map: pulsoTexR, transparent: true }));
  pulsoMeshR.position.set(2.55, 1.7, pulsoZ);
  pulsoMeshR.rotation.y = Math.PI;
  g.add(pulsoMeshR);

  /* r23 (v3.6.118) · PARED DE INSIGNIAS (F2): placa de museo en la pared
   * FRONTAL (la primera que mira el anfitrión al entrar — z0). drawHall()
   * (c12) la repinta con el perfil ACTIVO: el propio, o EL DEL ANFITRIÓN
   * cuando el invitado visita su hall online (hello2 `hp`). */
  const gloriaCv = hallCanvas(1024, 640);
  drawHallGloria(gloriaCv, { titulo: '· · ·', sub: '' });
  const gloriaTex = new THREE.CanvasTexture(gloriaCv);
  try { gloriaTex.colorSpace = THREE.SRGBColorSpace; gloriaTex.anisotropy = 4; } catch (eTG1) { /* */ }
  const gloriaMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.00, 1.25),
    new THREE.MeshBasicMaterial({ map: gloriaTex, transparent: true }));
  gloriaMesh.position.set(0, 1.60, z0 + 0.012);   // un pelín delante del arte
  g.add(gloriaMesh);

  /* =====================================================================
   *  r32 (v3.6.128) · ICONO DE LA MÚSICA DEL SALÓN — placa redonda en la
   *  pared FRONTAL, sobre la placa de insignias (el «equipo de sonido» de
   *  la estancia: la música ambiental del dueño suena mientras el salón
   *  está abierto — canal hall en c03 — y este icono la silencia).
   *  El gatillo VR apuntando al icono lo conmuta (raycast en c12,
   *  onSelectStart); el hover lo agrupa con suavizado (updateHallFx).
   *  Dibujo 100 % vectorial en canvas (256×256): altavoz con ondas
   *  doradas = SONANDO · barra roja en diagonal = SILENCIADO. Sólo se
   *  ve en salones CON música (neón/observatorio/dojo): repinta() decide
   *  visibilidad y estado — drawHall (c12) la llama en cada entrada.
   *  v3.11.11-ICO2 (fase 234, petición del dueño: «no veo los iconos
   *  cambiados» — este icono del SALÓN se quedó con el dibujo vectorial
   *  cuando la 233 vistió las placas de la pared de atrás): DOS lienzos/
   *  texturas (normal + muteado) y la MISMA FOTO del dueño de la 233
   *  (assets/externos/ico_musica.png · ico_musica_mute.png) pintada
   *  ENCIMA del respaldo vectorial (patrón búho r39: la foto cae en
   *  cuanto llega; si la red la pierde, el dibujo dorado de la casa
   *  sigue en pie). repinta() ya no redibuja: CAMBIA el material.map
   *  entre las dos texturas (mismo patrón de las placas r233 — ninguna
   *  re-subida al conmutar, cero coste).
   *  ===================================================================== */
  const musCvOn = hallCanvas(256, 256);
  const musCvOff = hallCanvas(256, 256);
  drawHallMusica(musCvOn, false);
  drawHallMusica(musCvOff, true);
  const musTexOn = new THREE.CanvasTexture(musCvOn);
  const musTexOff = new THREE.CanvasTexture(musCvOff);
  try { musTexOn.colorSpace = THREE.SRGBColorSpace; musTexOn.anisotropy = 4;
        musTexOff.colorSpace = THREE.SRGBColorSpace; musTexOff.anisotropy = 4; } catch (eTM1) { /* */ }
  const musMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36),
    new THREE.MeshBasicMaterial({ map: musTexOn, transparent: true }));
  musMesh.position.set(0, 2.42, z0 + 0.016);   // sobre la placa de insignias
  g.add(musMesh);
  const musica = {
    mesh: musMesh, cv: musCvOn, tex: musTexOn,   // compatibilidad r32 (texOn)
    texOn: musTexOn, texOff: musTexOff,           // ICO2 · los dos estados
    hover: false,          // el rayo de algún mando encima (c12, ray loop)
    /** Estado + visibilidad: sólo salones CON música enseñan el icono.
     *  ICO2 · el estado CAMBIA el material.map entre las dos texturas
     *  (swap sólo en el cambio — como las placas r233). */
    repinta(mute, visible) {
      try {
        musMesh.visible = !!visible;
        if (!visible) return;
        const quiero = mute ? musTexOff : musTexOn;
        if (musMesh.material.map !== quiero) {
          musMesh.material.map = quiero;
          musMesh.material.needsUpdate = true;
        }
      } catch { /* el icono nunca rompe el hall */ }
    },
  };
  // ICO2 · la FOTO del dueño pinta los dos lienzos encima del respaldo
  // vectorial (mismo patrón de las placas r233: setTransform suelta
  // escalas, clearRect, drawImage, needsUpdate re-sube la misma textura).
  const musFoto = (cv, tex, url) => {
    try {
      const im = new Image();
      im.onload = () => {
        try {
          const c = cv.getContext('2d');
          c.setTransform(1, 0, 0, 1, 0, 0);
          c.clearRect(0, 0, cv.width, cv.height);
          c.drawImage(im, 0, 0, cv.width, cv.height);
          tex.needsUpdate = true;
        } catch { /* el respaldo vectorial sigue en pie */ }
      };
      im.src = url;
    } catch { /* el respaldo vectorial sigue en pie */ }
  };
  musFoto(musCvOn, musTexOn, 'assets/externos/ico_musica.png');
  musFoto(musCvOff, musTexOff, 'assets/externos/ico_musica_mute.png');

  /* =====================================================================
   *  r39 (v3.6.135) · EL BÚHO DEL ARCANO — placa con el arte del dueño
   *  (assets/hall/arcano.png, 1024×683 RGBA) en la esquina superior
   *  DERECHA de la pared que el anfitrión mira al entrar (z0, «pared del
   *  fondo» de la estancia). El búho emite un LIGERO DESTELLO a través
   *  de sus dos ojos: dos sprites aditivos sobre los centros de los ojos
   *  (medidos sobre el arte: 0.452/0.392 y 0.557/0.376 en fracción del
   *  lienzo) que laten con fases distintas en updateHallFx. El gatillo
   *  VR apuntando al búho abre EL ESPACIO ARCANO (raycast en c12,
   *  mismo patrón que el icono de la música). Mientras llega la textura
   *  (o si falla), un búho vectorial dibujado en canvas hace de fondo.
   *  ===================================================================== */
  // r40 (v3.6.136) · EL BÚHO, UN 25 % MÁS PEQUEÑO (petición del dueño:
  // «el búho, un poco más pequeño, como un 25 % más pequeño que ahora»):
  // 0,78×0,52 → 0,585×0,39 · misma proporción 1024×683 (1.5:1), misma
  // pared y mismos destellos (los ojos escalan con ARC_W/ARC_H).
  // r54 (v3.6.145) · ALINEADO CON LA ESQUINA SUPERIOR DERECHA (petición
  // del dueño: «que se vea bien pero esté lo más ajustado a los bordes»):
  // (2,28 · 2,26) → (2,70 · 2,60) — sube 0,34 m y va a la derecha 0,42 m;
  // con el tamaño 0,585×0,39 quedan ~6 cm libres a pared (3,05) y techo
  // (2,85) — margen justo para el hover ×1,14 sin morder la esquina.
  const ARC_W = 0.585, ARC_H = 0.39;         // proporción 1024×683 (1.5:1)
  const arcCv = hallCanvas(512, 342);
  drawArcanoBuho(arcCv);                      // fallback vectorial (glow azul)
  const arcTex = new THREE.CanvasTexture(arcCv);
  try { arcTex.colorSpace = THREE.SRGBColorSpace; arcTex.anisotropy = 4; } catch (eTA0) { /* */ }
  const arcMesh = new THREE.Mesh(new THREE.PlaneGeometry(ARC_W, ARC_H),
    new THREE.MeshBasicMaterial({ map: arcTex, transparent: true }));
  // r55 · DATA-DRIVEN: la posición vive en ARCANO_CFG.ui.buho (c02) —
  // mover el búho = editar UN dato, sin tocar código del Hall.
  arcMesh.position.set(ARCANO_CFG.ui.buho.x, ARCANO_CFG.ui.buho.y,
                       z0 + ARCANO_CFG.ui.buho.zOff);
  g.add(arcMesh);
  try {   // el arte REAL del dueño sustituye al fallback en cuanto llega
    const urlArcano = 'assets/hall/arcano.png';   // fijo del hall (no arte de variante)
    new THREE.TextureLoader().load(urlArcano, (t) => {
      try {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        arcMesh.material.map = t;
        arcMesh.material.needsUpdate = true;
        arcTex.dispose();
      } catch { /* seguimos con el fallback */ }
    }, undefined, () => { /* sin arte: el búho vectorial manda */ });
  } catch (eTL0) { /* */ }
  // — los DOS OJOS: sprites de destello en los centros medidos del arte —
  const glintCv = hallCanvas(64, 64);
  {
    const xg = glintCv.getContext('2d');
    const gg = xg.createRadialGradient(32, 32, 2, 32, 32, 30);
    gg.addColorStop(0, 'rgba(235,250,255,0.95)');
    gg.addColorStop(0.35, 'rgba(120,210,255,0.55)');
    gg.addColorStop(1, 'rgba(60,140,255,0)');
    xg.fillStyle = gg;
    xg.fillRect(0, 0, 64, 64);
  }
  const glintTex = new THREE.CanvasTexture(glintCv);
  try { glintTex.colorSpace = THREE.SRGBColorSpace; } catch (eTG0) { /* */ }
  const glints = [];
  for (const rel of [[0.452, 0.392], [0.557, 0.376]]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glintTex, transparent: true, opacity: 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sp.scale.setScalar(0.075);
    sp.position.set((rel[0] - 0.5) * ARC_W, (0.5 - rel[1]) * ARC_H, 0.012);
    arcMesh.add(sp);
    glints.push(sp);
  }
  const arcono = { mesh: arcMesh, glints, hover: false };

  /* =====================================================================
   *  r28 (v3.6.124) · MOBILIARIO 3D POR SALÓN — la lección de los
   *  decorados de La Locura y Wizard (dueño: «los diseñaste tú con
   *  muchísimo más detalle… la diferencia es abismal») es que el lujo
   *  vive en la GEOMETRÍA, no sólo en las texturas. Cada variante monta
   *  SU props 3D (vestir() los reconstruye en vivo; dispose del anterior):
   *    · NEÓN      → dos RECREATIVAS reales flanqueando la mesa (marquesina
   *                  y pantalla EMISIVAS con flicker, panel de mandos)
   *    · OBSERVATORIO → GLOBO TERRÁQUEO flotante con anillo orbital (gira
   *                  y flota en updateHallFx)
   *    · DOJO      → farolillo TŌRŌ de piedra encendido + trío de bambúes
   *  Materiales EMISIVOS — CERO PointLights nuevos (lección v2.92) — y
   *  pegados a las paredes: jamás estorban la mesa ni el juego (el hall
   *  no juega: «el museo no juega», v3.6.30).
   *  ===================================================================== */
  const props = new THREE.Group();
  g.add(props);
  const _propAnim = [];      // meshes con userData de animación (updateHallFx)
  const _propTodo = [];      // todo lo creado (dispose al re-montar)
  const _limpiaProps = () => {
    for (const m of _propTodo) {
      try { if (m.geometry) m.geometry.dispose(); } catch (eG) { /* */ }
      try { if (m.material && m.material.dispose) m.material.dispose(); } catch (eM) { /* */ }
    }
    _propTodo.length = 0;
    _propAnim.length = 0;
    while (props.children.length) props.remove(props.children[0]);
  };
  const _malla = (geo, mat, x, y, z, ry) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (ry) m.rotation.y = ry;
    props.add(m);
    _propTodo.push(m);
    return m;
  };
  const montarProps = (b) => {
    _limpiaProps();
    const zf = z0 + 0.62;    // pegados a la pared FRONTAL, flancos libres
    if (b === 'assets/hall/neon/') {
      for (const [px, colPant] of [[-2.42, 0x66e2ff], [2.42, 0xff5cb0]]) {
        const cuerpo = new THREE.MeshStandardMaterial({ color: 0x241f3c, roughness: 0.7 });
        _malla(new THREE.BoxGeometry(0.66, 1.58, 0.58), cuerpo, px, 0.79, zf);
        const marq = new THREE.MeshStandardMaterial({
          color: colPant, emissive: colPant, emissiveIntensity: 1.35, roughness: 0.5 });
        _malla(new THREE.BoxGeometry(0.70, 0.16, 0.62), marq, px, 1.67, zf - 0.02);
        const pantMat = new THREE.MeshStandardMaterial({
          color: 0x0a1428, emissive: colPant, emissiveIntensity: 0.85, roughness: 0.25 });
        const pantalla = _malla(new THREE.PlaneGeometry(0.46, 0.36), pantMat, px, 1.18, zf + 0.30);
        pantalla.userData.flicker = pantMat;       // CRT vivo (updateHallFx)
        _propAnim.push(pantalla);
        const mando = new THREE.MeshStandardMaterial({ color: 0x1a1730, roughness: 0.6 });
        _malla(new THREE.BoxGeometry(0.60, 0.10, 0.30), mando, px, 0.92, zf + 0.36);
      }
    } else if (b === 'assets/hall/observatorio/') {
      // GLOBO TERRÁQUEO: textura canvas procedural (océano + continentes)
      const cvG = hallCanvas(256, 128);
      const cx2 = cvG.getContext('2d');
      cx2.fillStyle = '#1a5cb0'; cx2.fillRect(0, 0, 256, 128);
      const rndG = [[36, 34, 44, 20], [120, 26, 40, 16], [190, 60, 34, 18], [80, 84, 30, 13],
        [220, 96, 24, 11], [16, 92, 26, 12], [150, 100, 28, 10], [58, 20, 18, 9]];
      cx2.fillStyle = '#3f8a48';
      for (const [bx2, by2, br2] of rndG) {
        cx2.beginPath();
        cx2.ellipse(bx2 * 2.56, by2 * 1.28, br2 * 2.2, br2 * 1.5, 0.6, 0, Math.PI * 2);
        cx2.fill();
      }
      const texG = new THREE.CanvasTexture(cvG);
      try { texG.colorSpace = THREE.SRGBColorSpace; } catch (eTG2) { /* */ }
      const globoMat = new THREE.MeshStandardMaterial({
        map: texG, emissive: 0x11335f, emissiveIntensity: 0.4, roughness: 0.55 });
      const globo = _malla(new THREE.SphereGeometry(0.30, 24, 18), globoMat,
        -2.35, 1.52, zf + 0.25);
      globo.userData.giro = 0.35;
      globo.userData.flote = 0.05;
      globo.userData.y0 = 1.52;
      globo.userData.fase = 1.3;
      _propAnim.push(globo);
      const anilloMat = new THREE.MeshStandardMaterial({
        color: 0x50c8ff, emissive: 0x50c8ff, emissiveIntensity: 1.1, roughness: 0.4 });
      const anillo = _malla(new THREE.TorusGeometry(0.46, 0.012, 8, 48), anilloMat,
        -2.35, 1.52, zf + 0.25);
      anillo.rotation.x = 1.25;
      anillo.userData.giro = -0.22;
      _propAnim.push(anillo);
    } else if (b === 'assets/hall/dojo/') {
      // TŌRŌ (farolillo de piedra) con luz cálida + trío de bambúes
      const piedra = new THREE.MeshStandardMaterial({ color: 0x8d8d86, roughness: 0.95 });
      const luzMat = new THREE.MeshStandardMaterial({
        color: 0xffd9a0, emissive: 0xffc06a, emissiveIntensity: 1.5, roughness: 0.4 });
      const lx = -2.45, lz = zf + 0.1;
      _malla(new THREE.CylinderGeometry(0.16, 0.20, 0.10, 10), piedra, lx, 0.05, lz);
      _malla(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 8), piedra, lx, 0.40, lz);
      _malla(new THREE.BoxGeometry(0.30, 0.26, 0.30), luzMat, lx, 0.82, lz);
      _malla(new THREE.CylinderGeometry(0.24, 0.06, 0.18, 10), piedra, lx, 1.03, lz);
      // bambúes (varillas con nudos)
      const bambu = new THREE.MeshStandardMaterial({ color: 0x5e8c46, roughness: 0.7 });
      for (const [bx3, alt, tilt] of [[2.42, 1.55, 0.05], [2.58, 1.30, -0.07], [2.30, 1.15, 0.10]]) {
        const bmb = _malla(new THREE.CylinderGeometry(0.030, 0.038, alt, 7), bambu,
          bx3, alt / 2, zf + 0.15);
        bmb.rotation.z = tilt;
      }
    } else if (b === 'assets/hall/rascacielos/') {
      // r38 (v3.6.134) · MAQUETA DEL RASCACIELOS: dos torres con ventanas
      // encendidas (emisivo cálido) + BALIZA ROJA parpadeante en la antena
      // (flicker de updateHallFx — el mobiliario vive como el resto).
      const cvTo = hallCanvas(64, 128);
      const xTo = cvTo.getContext('2d');
      xTo.fillStyle = '#1c2430'; xTo.fillRect(0, 0, 64, 128);
      xTo.fillStyle = '#ffd98a';
      for (let wy = 6; wy < 124; wy += 8) {
        for (let wx = 6; wx < 58; wx += 10) {
          if (Math.random() < 0.62) xTo.fillRect(wx, wy, 5, 4);
        }
      }
      const texTo = new THREE.CanvasTexture(cvTo);
      try { texTo.colorSpace = THREE.SRGBColorSpace; } catch (eTT) { /* */ }
      const torreMat = new THREE.MeshStandardMaterial({
        map: texTo, emissive: 0xffd98a, emissiveMap: texTo,
        emissiveIntensity: 0.55, roughness: 0.6 });
      // torre ALTA (izquierda) + torre BAJA (derecha), pegadas a la pared
      const tAlta = _malla(new THREE.BoxGeometry(0.44, 1.72, 0.40), torreMat,
        -2.40, 0.86, zf + 0.18);
      tAlta.rotation.y = 0.22;
      const tBaja = _malla(new THREE.BoxGeometry(0.38, 1.10, 0.36), torreMat,
        -2.02, 0.55, zf + 0.34);
      tBaja.rotation.y = -0.15;
      // corona de la torre alta + antena + baliza (flicker)
      const coronaMat = new THREE.MeshStandardMaterial({ color: 0x39424e, roughness: 0.5 });
      _malla(new THREE.BoxGeometry(0.48, 0.07, 0.44), coronaMat, -2.40, 1.76, zf + 0.18);
      _malla(new THREE.CylinderGeometry(0.010, 0.014, 0.34, 6), coronaMat,
        -2.40, 1.96, zf + 0.18);
      const balizaMat = new THREE.MeshStandardMaterial({
        color: 0xff3b30, emissive: 0xff2418, emissiveIntensity: 1.8, roughness: 0.3 });
      const baliza = _malla(new THREE.SphereGeometry(0.035, 10, 8), balizaMat,
        -2.40, 2.14, zf + 0.18);
      baliza.userData.flicker = balizaMat;   // parpadeo vivo (updateHallFx)
      _propAnim.push(baliza);
    }
  };
  montarProps(vbase);

  g.userData.hall = {
    /* v3.6.50 (r58): las SEIS CARAS visten el arte del artista (texs llega
     * async; texWant = contrato de las 6 claves). Del museo sobrevive lo
     * VIVO: las 7 bolas doradas y las 2 luces — el trofeo y su haz ya no
     * existen (espacio central libre, petición del dueño). */
    texs, texWant: Object.keys(texPaths),
    base: vbase, vestir,   // r24 · variante de arte activa + re-vestido
    floor, walls: [wallLeft, wallRight, wallFront, wallBack], ceil,
    insigniaCache: {},   // (retirado v3.6.28: las paredes visten arte fijo)
    lights,
    fx: { balls, props: _propAnim },   // r28 · props animables por salón
    pulsoL: { cv: pulsoCvL, tex: pulsoTexL },   // r84 · placas EL PULSO
    pulsoR: { cv: pulsoCvR, tex: pulsoTexR },
    gloria: { cv: gloriaCv, tex: gloriaTex },   // r23 · pared de insignias
    musica,   // r32 · icono de la música del salón (silencio por gatillo)
    arcono,   // r39 · el búho del Arcano (destello en los ojos; entra c12)
  };

  /* =====================================================================
   * CLUB1 · fase 337 · EL CLUB REAL DEL DUEÑO COMO ESCENARIO SOCIAL
   * Encargo: «materiales realistas y un mayor realismo en general para que
   * parezca un entorno ultrarrealista, respetando lo que ya está creado».
   * Kill-switch: window.__PP_CLUB_TUNE.enabled = 0 → hall actual byte a
   * byte. Fallback suave: si el GLB no llega (offline, casco viejo), NADA
   * cambia (patrón createHall). Pipeline AAA-7: createOptimizedGLTFLoader
   * (meshopt + KTX2/Basis) + prepareBakedArenaScene (0 luces GLB, sin
   * sombras, aniso ≤ 4). El GLB llega optimizado (47,9 MB → 2,84 MB,
   * texturas ETC1S/UASTC 2048, geometría meshopt) a escala real
   * (14,0×4,49×12,0 m, suelo en y=0): se centra en la estancia (0,0,HALL.cz).
   * ===================================================================== */
  // CLUB2: el Club 3D vivirá en su sede social dedicada; createHall conserva los Halls clásicos (override con __PP_CLUB_TUNE.enabled=1)
  if (typeof window !== 'undefined') window.__PP_CLUB_TUNE = window.__PP_CLUB_TUNE || { enabled: 0, screens: 1, ocultarSala: 1, placas: 1 };
  const CLUB_TUNE = (typeof window !== 'undefined' && window.__PP_CLUB_TUNE) || null;
  if (CLUB_TUNE && CLUB_TUNE.enabled !== 0) {
    try {
      const clubLoader = createOptimizedGLTFLoader(
        (typeof window !== 'undefined' && window.__PP_GAME && window.__PP_GAME.renderer) ? window.__PP_GAME.renderer : null);
      clubLoader.load(
        'assets/club/CLUB.glb',
        (gltf) => {
          try {
            const clubAniso = (typeof hallAniso === 'number') ? hallAniso : 4;
            const prep = prepareBakedArenaScene(gltf.scene, { maxAniso: clubAniso });
            const club = prep && prep.root;
            if (!club) return;
            /* Disciplina AAA-4: el decorado NUNCA PBR — el GLB del dueño
             * trae metallic=1/roughness=1 (sin envMap renderiza NEGRO).
             * Downcast a Lambert conservando el albedo KTX2 y el alfa MASK
             * de LOGO/Player/HallOfFame (alphaTest 0.5). */
            const MASKAS = { 'LOGO': 1, 'Player': 1, 'HallOfFame': 1 };
            const clubPanels = [];
            club.traverse((o) => {
              if (o.isMesh && o.material && o.material.type === 'MeshStandardMaterial') {
                const old = o.material;
                if (old.name === 'Pantalla') {
                  o.material = new THREE.MeshBasicMaterial({ color: 0x0d1118, side: THREE.DoubleSide });
                  clubPanels.push(o);
                } else {
                  const mask = (old.alphaTest || 0) > 0 || MASKAS[old.name] !== undefined;
                  o.material = new THREE.MeshLambertMaterial({
                    map: old.map || null, color: 0xffffff,
                    alphaTest: mask ? 0.5 : 0,
                    side: (old.side !== undefined && old.side !== null) ? old.side : THREE.FrontSide,
                  });
                }
                o.castShadow = false; o.receiveShadow = false;
              }
            });
            /* Pantallas encendidas con contenido de la casa (canvas 100 %
             * vectorial, 0 KB en disco) — ESTRATEGIAS y RELAX. */
            if (CLUB_TUNE.screens !== 0) {
              const pantallasTxt = {
                Pantalla_Estrategias: ['ESTRATEGIAS DEL CLUB', 'SAQUE · GOLPE · EFECTO'],
                PantallaRelax: ['ZONA DE RELAX', 'DESCANSA · JUEGA · COMPITE'],
              };
              for (const pn of clubPanels) {
                try {
                  const nombre = (pn.parent && pn.parent.name) || pn.name || '';
                  const txt = pantallasTxt[nombre] || ['CLUB CRAZY PP', '· · ·'];
                  const cvP = hallCanvas(640, 840);
                  drawHallSign(cvP, txt[0], txt[1]);
                  const texP = new THREE.CanvasTexture(cvP);
                  try { texP.colorSpace = THREE.SRGBColorSpace; texP.anisotropy = 2; } catch (eTP0) { /* */ }
                  pn.material = new THREE.MeshBasicMaterial({ map: texP });
                  pn.material.needsUpdate = true;
                  /* Orientación honesta: si el frente del panel mira hacia
                   * FUERA del club, el texto se vería espejado desde dentro
                   * (hallado en PantallaRelax) → espejo horizontal del canvas. */
                  try {
                    pn.geometry.computeBoundingBox();
                    const bbP = pn.geometry.boundingBox;
                    const ejesP = [Math.abs(bbP.max.x - bbP.min.x), Math.abs(bbP.max.y - bbP.min.y), Math.abs(bbP.max.z - bbP.min.z)];
                    const ejeMin = ejesP.indexOf(Math.min(ejesP[0], ejesP[1], ejesP[2]));
                    pn.updateWorldMatrix(true, false);
                    const nMat = new THREE.Matrix3().getNormalMatrix(pn.matrixWorld);
                    /* la normal GLTF del exportador de Babylon apunta
                     * CONTRARIA al frente visible (verificado en PantallaRelax) */
                    const nW = new THREE.Vector3(ejeMin === 0 ? -1 : 0, ejeMin === 1 ? -1 : 0, ejeMin === 2 ? -1 : 0).applyMatrix3(nMat).normalize();
                    const cP = new THREE.Vector3().addVectors(bbP.min, bbP.max).multiplyScalar(0.5).applyMatrix4(pn.matrixWorld);
                    const cC = new THREE.Vector3(0, 2.2, HALL.cz);
                    if (nW.dot(cC.sub(cP)) < 0) {
                      texP.center.set(0.5, 0.5);
                      texP.repeat.x = -1;
                      texP.needsUpdate = true;
                    }
                  } catch (eP2) { /* sin flip */ }
                } catch (eP1) { /* la pantalla sigue apagada */ }
              }
            }
            club.position.set(0, 0, HALL.cz);
            club.updateMatrixWorld(true);
            g.add(club);
            /* Oculta la caja de 6 caras y las 2 lamparitas del hall (el
             * club trae su propio ambiente pintado en las texturas). */
            if (CLUB_TUNE.ocultarSala !== 0) {
              floor.visible = false; ceil.visible = false;
              for (const w of [wallLeft, wallRight, wallFront, wallBack]) w.visible = false;
              g.traverse((o) => {
                if (o.isMesh && o.geometry && o.geometry.type === 'SphereGeometry'
                  && o.geometry.parameters && Math.abs((o.geometry.parameters.radius || 0) - 0.06) < 0.002) {
                  o.visible = false;
                }
              });
            }
            /* Las placas interactivas del salón se apoyan en el CLUB:
             * gloria+búho en la pared del LOGO (frontal), icono de música
             * encima de la gloria y EL PULSO CRAZY / TU RACHA flanqueando
             * la pared del fondo. Referencias intactas: el raycast de c12
             * y applyHallVariant siguen funcionando sin cambios. */
            if (CLUB_TUNE.placas !== 0) {
              const zF = HALL.cz - 4.98, zT = HALL.cz + 6.98;
              gloriaMesh.position.set(-2.60, 1.60, zF);
              arcMesh.position.set(2.60, 1.70, zF);
              arcMesh.rotation.y = 0;
              musMesh.position.set(-2.60, 2.42, zF + 0.004);
              pulsoMeshL.position.set(-2.55, 1.70, zT);
              pulsoMeshL.rotation.y = Math.PI;
              pulsoMeshR.position.set(2.55, 1.70, zT);
              pulsoMeshR.rotation.y = Math.PI;
            }
            g.userData.clubCargado = true;
            try {
              const gg = (typeof window !== 'undefined' && window.__PP_GAME) || null;
              if (gg && typeof gg.setArenaEnvironment === 'function') gg.setArenaEnvironment('club');
            } catch (eCL1) { /* */ }
          } catch (eClub) { /* el hall de siempre NUNCA muere por el club */ }
        },
        undefined,
        () => { /* CLUB.glb ausente: el hall de siempre queda intacto */ },
      );
    } catch (eClubL) { /* fallback silencioso */ }
  }
  return g;
}

/** r24 (v3.6.119) · RE-VESTIR EL HALL con otra variante de arte (en vivo,
 *  sin reconstruir el grupo — la red y el rig guardan referencias). Devuelve
 *  true si cambió algo. Cadenas ajenas o iguales: no-op. */
export function applyHallVariant(g, base) {
  try {
    const ud = g && g.userData && g.userData.hall;
    if (!ud || typeof ud.vestir !== 'function') return false;
    if (typeof base !== 'string' || !base || ud.base === base) return false;
    ud.vestir(base);
    ud.base = base;
    return true;
  } catch { return false; }
}

/* v3.6.50 (r58) · las sorpresas del museo respiran: las 7 bolas doradas
 * navegan en vaivén. El trofeo, su haz y su anillo se RETIRARON (espacio
 * central libre). SÓLO se llama con el hall visible (desde animate, si
 * inHall): coste cero en la cancha. */
export function updateHallFx(g, dt, now) {
  const ud = g.userData && g.userData.hall;
  if (!ud || !ud.fx) return;
  const fx = ud.fx;
  for (const b of fx.balls) {
    const p = b.userData.fx;
    b.position.y = p.y0 + Math.sin(now * p.s + p.ph) * p.a;
    b.position.x = p.x0 + Math.sin(now * p.s * 0.6 + p.ph * 1.7) * 0.09;
  }
  // r28 · mobiliario 3D del salón VIVO: giro/flote/flicker según userData
  const pr = fx.props;
  if (pr && pr.length) {
    for (const m of pr) {
      const u = m.userData;
      if (u.giro) m.rotation.y += dt * u.giro;
      if (u.flote) m.position.y = u.y0 + Math.sin(now * 0.8 + (u.fase || 0)) * u.flote;
      if (u.flicker) {
        u.flicker.emissiveIntensity = 0.78 + Math.sin(now * 7.3) * 0.16 +
          Math.sin(now * 23.7) * 0.08;
      }
    }
  }
  // r32 · ICONO DE LA MÚSICA: el hover del rayo (c12) lo agranda con
  // suavizado — feedback de «esto es un mando», no un adorno.
  const mu = ud.musica;
  if (mu && mu.mesh && mu.mesh.visible) {
    const tgt = mu.hover ? 1.16 : 1.0;
    const cur = mu.mesh.scale.x || 1;
    mu.mesh.scale.setScalar(cur + (tgt - cur) * Math.min(1, dt * 12));
  }
  // r39 · EL BÚHO DEL ARCANO: el hover lo agranda (mismo lenguaje que el
  // icono de la música) y los DOS OJOS emiten su ligero destello — dos
  // fases distintas, un latido suave que nunca duerme del todo.
  const ar = ud.arcono;
  if (ar && ar.mesh && ar.mesh.visible) {
    const tgtA = ar.hover ? 1.14 : 1.0;
    const curA = ar.mesh.scale.x || 1;
    ar.mesh.scale.setScalar(curA + (tgtA - curA) * Math.min(1, dt * 12));
    if (ar.glints && ar.glints.length === 2) {
      ar.glints[0].material.opacity = 0.30 + Math.sin(now * 2.1) * 0.17 +
        Math.sin(now * 0.7) * 0.08;
      ar.glints[1].material.opacity = 0.30 + Math.sin(now * 2.1 + 1.9) * 0.17 +
        Math.sin(now * 0.7 + 2.6) * 0.08;
    }
  }
}

/* =======================================================================
 *  r39 (v3.6.135) · EL ESPACIO ARCANO — la estancia infinita del búho.
 *  Todo PROCEDURAL (cero assets nuevos): bóveda celeste oscura con la
 *  VÍA LÁCTEA pintada en canvas sobre una esfera invertida, MOTAS AZULES
 *  brillantes que serpentean en el aire (THREE.Points con fase propia),
 *  COMETAS ocasionales que cruzan a lo lejos dejando un halo azul, el
 *  BÚHO presente (el arte del dueño, grande, flotando) y LA GALERÍA:
 *  panel con el icono del poder materializado, su nombre, su tipo
 *  (ataque/defensa/distracción), su descripción y sus métricas, con
 *  flechas ‹ › azules con glow y candado azul translúcido en los
 *  bloqueados. c12 monta el grupo una vez, lo enciende al entrar y
 *  anima con updateArcanoFx.
 *  ======================================================================= */

/** Fallback vectorial del búho (mientras llega el arte del dueño — o si
 *  falla la carga): silueta con ojos encendidos, glow azul del Arcano. */
export function drawArcanoBuho(cv) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  x.fillStyle = 'rgba(4,10,22,0.92)';
  x.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H * 0.52;
  // alas
  x.strokeStyle = '#5fd4ff';
  x.lineWidth = W * 0.02;
  x.shadowColor = 'rgba(70,170,255,0.9)';
  x.shadowBlur = W * 0.05;
  for (const s of [-1, 1]) {
    x.beginPath();
    x.moveTo(cx, cy - H * 0.12);
    x.quadraticCurveTo(cx + s * W * 0.30, cy - H * 0.30, cx + s * W * 0.44, cy + H * 0.05);
    x.quadraticCurveTo(cx + s * W * 0.26, cy + H * 0.02, cx + s * W * 0.13, cy + H * 0.16);
    x.stroke();
  }
  // cuerpo y cabeza
  x.fillStyle = 'rgba(70,170,255,0.85)';
  x.beginPath();
  x.ellipse(cx, cy + H * 0.16, W * 0.09, H * 0.20, 0, 0, Math.PI * 2);
  x.fill();
  x.beginPath();
  x.arc(cx, cy - H * 0.06, W * 0.105, 0, Math.PI * 2);
  x.fill();
  // orejas
  for (const s of [-1, 1]) {
    x.beginPath();
    x.moveTo(cx + s * W * 0.075, cy - H * 0.14);
    x.lineTo(cx + s * W * 0.13, cy - H * 0.30);
    x.lineTo(cx + s * W * 0.015, cy - H * 0.17);
    x.closePath();
    x.fill();
  }
  // ojos encendidos
  x.shadowBlur = W * 0.04;
  x.shadowColor = 'rgba(200,240,255,1)';
  x.fillStyle = '#eafaff';
  for (const s of [-1, 1]) {
    x.beginPath();
    x.arc(cx + s * W * 0.045, cy - H * 0.055, W * 0.026, 0, Math.PI * 2);
    x.fill();
  }
  x.shadowBlur = 0;
}

/** Lienzo de la BÓVEDA — r40 (v3.6.136), petición del dueño: «el fondo
 *  completamente azul oscuro SIN IMAGEN, simulando una noche oscura».
 *  Se retira la Vía Láctea y el campo de estrellas de la r39: la vida del
 *  cielo la ponen las 240 motas y los cometas que serpentean por
 *  DELANTE. Sólo un degradado vertical muy sutil (cenit más profundo,
 *  horizonte un pelo más claro) para dar profundidad sin dejar de ser
 *  «solo color». 1024×512 equirectangular sobre la esfera invertida. */
function pintaBoveda(cv) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#03061a');     // cenit: azul noche profundo
  bg.addColorStop(0.55, '#071129');  // medio del cielo
  bg.addColorStop(1, '#0a1a36');     // horizonte: el color con el que el
                                     // suelo se funde (CIELO del suelo)
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);
}

/** MOTAS AZULES: nube de puntos con base + fase propios (serpenteo en
 *  updateArcanoFx). Brillo azul como el búho, aditivas. r40: fog:false —
 *  los destellos flotan a cualquier distancia SIN la niebla de la cancha. */
function montaMotas(N) {
  const base = new Float32Array(N * 3);
  const fase = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = 2.2 + Math.random() * 7.5;
    const a = Math.random() * Math.PI * 2;
    base[i * 3] = Math.cos(a) * r;
    base[i * 3 + 1] = 0.4 + Math.random() * 4.4;
    base[i * 3 + 2] = Math.sin(a) * r;
    fase[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
  // r41 · MOTAS DE POLVO (petición del dueño: «partículas flotantes más
  // pequeñas y circulares, como motas de polvo»): textura radial — punto
  // REDONDO y suave, jamás el cuadrado pelado del PointsMaterial — y la
  // MITAD de tamaño que en la r40.
  const dot = spriteRadial(3, 'rgba(240,250,255,1)', 'rgba(150,215,255,0.72)', 'rgba(90,160,255,0)');
  const mat = new THREE.PointsMaterial({
    color: 0x49b6ff, size: 0.026, map: dot, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.userData = { base, fase, n: N };
  return pts;
}

/* r41 (v3.6.137) · EL SUELO NEGRO DE LOSETAS — refinamiento del dueño
 * sobre el suelo de la r40: «el patrón de losetas más pequeñas y mejor
 * definidas… vamos a hacer que el suelo sea NEGRO y se descubran las
 * losetas en posiciones aleatorias: en el suelo se verán las LÍNEAS de
 * la matriz de losetas pero su RELLENO azul será aleatorio — unas
 * aparecen, otras se apagan, de forma completamente aleatoria».
 * Tres planos (fog:false en los tres — la niebla de la cancha jamás
 * toca la estancia):
 *  · BASE NEGRA con gradiente radial: negro azulado bajo los pies →
 *    color del horizonte (#0a1a36, el de la bóveda) en el borde — la
 *    costura con el cielo sigue siendo IMPOSIBLE de ver (lección r40);
 *  · r43 · EL TRAZADO DE DESTELLOS (petición del dueño: «eliminar del
 *    suelo el tramado de líneas… que de forma completamente aleatoria se
 *    vean líneas que dibujan algunas partes, que den la sensación de que
 *    en un lado y en otro se dibujan las líneas partiendo de un fondo y
 *    llegando al otro, como destellos que dejan una estela que es la
 *    propia línea, que se ve durante unos 5 segundos y desaparece… varias
 *    líneas que se cruzan tanto en un sentido como en el opuesto,
 *    cruzadas 90 grados, descubriendo la trama fina que existe por debajo
 *    pero que sólo se ve al pasar esta estela de líneas»): FUERA la
 *    matriz estática de la r41 — ahora UN lienzo vivo repinta cada frame
 *    DESTELLOS-corredores que recorren líneas de la retícula fina
 *    (48×48 losetas de 1,5 m) en AMBOS ejes (cruces de 90°) y en AMBOS
 *    sentidos, naciendo en un borde y muriendo en el opuesto; tras la
 *    cabeza viaja la ESTELA = la propia línea (mucho más delgada que la
 *    r41: 0,8 px ≈ 5 cm reales), que aguanta ~5 s y se desvanece. La
 *    trama fina SÓLO existe donde un destello la ha dibujado;
 *  · RELLENOS VIVOS (r41, ahora en el MISMO lienzo): cada celda que un
 *    destello atraviesa puede encender su relleno azul (banda del dueño
 *    #10284e → #1a3868) con envolvente nacer→aguantar→morir — «los
 *    rellenos igual, en esas cuadrículas sutiles y bien definidas». */
function montaSueloArcano() {
  const N = 48;                      // 48×48 losetas de 1,5 m → 72 m (trama fina)
  const LADO = N * 1.5;
  const CIELO = [10, 26, 54];        // #0a1a36 · color del horizonte (bóveda)
  const BANDA = [[16, 40, 78], [26, 56, 104]];   // el rango azul del dueño
  const VIDA = 5.0;                  // r43 · la línea dibujada aguanta ~5 s
  const g = new THREE.Group();
  // — CAPA 0 · la BASE NEGRA (radial al color del horizonte) —
  const bcv = hallCanvas(512, 512);
  const bx = bcv.getContext('2d');
  const bgR = bx.createRadialGradient(256, 256, 30, 256, 256, 256);
  bgR.addColorStop(0, '#03060d');    // negro azulado bajo los pies
  bgR.addColorStop(0.55, '#04070f');
  bgR.addColorStop(1, 'rgb(' + CIELO[0] + ',' + CIELO[1] + ',' + CIELO[2] + ')');
  bx.fillStyle = bgR;
  bx.fillRect(0, 0, 512, 512);
  const bTex = new THREE.CanvasTexture(bcv);
  try { bTex.colorSpace = THREE.SRGBColorSpace; } catch { /* */ }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(LADO, LADO),
    new THREE.MeshBasicMaterial({ map: bTex, fog: false }));
  mesh.rotation.x = -Math.PI / 2;    // tumbado, mirando arriba
  mesh.position.y = -0.01;
  g.add(mesh);
  // — CAPA 1 · EL TRAZADO VIVO (r43): destellos que DIBUJAN la trama —
  const tcv = hallCanvas(512, 512);
  const tex = new THREE.CanvasTexture(tcv);
  try { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; } catch { /* */ }
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(LADO, LADO),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false }));
  malla.rotation.x = -Math.PI / 2;
  malla.position.y = 0.002;
  g.add(malla);
  const mezcla = () => {
    const k = Math.random();
    return [0, 1, 2].map((i) => Math.round(BANDA[0][i] + (BANDA[1][i] - BANDA[0][i]) * k));
  };
  g.userData = {
    N, paso: 512 / N, tcv, tCtx: tcv.getContext('2d'), tex, mezcla, VIDA,
    trazos: [],     // destellos vivos {ax, ln, desde, hasta, head, vel, t, col, nac}
    lit: [],        // rellenos vivos de celdas atravesadas (envolvente r41)
    prox: 0.4,      // temporizador hasta el próximo destello
  };
  return g;
}

/* r41 · COLORES del halo de los OJOS del búho: azul búho ↔ rojo de
 * bloqueo — el dueño: «un efecto de halo en sus ojos animado que oscila
 * de azul a rojo». Constantes de módulo: cero basura por frame. */
const _ARCO_OJO_A = new THREE.Color(0x49b6ff);
const _ARCO_OJO_B = new THREE.Color(0xff3524);
const _arcoOjoT = new THREE.Color();

/* r41 · COMPOSICIÓN HOLOGRÁFICA del panel (k = 0..1) — la ficha se
 * FORMA sobre el lienzo vivo (petición del dueño: «un efecto de
 * holograma que se va formando, un efecto futurista y llamativo, con
 * disolución»): bandas horizontales que aún viajan y se asientan, una
 * DISOLUCIÓN de motas que se re-compone, el BARRIDO de condensación
 * que baja dejando la ficha fija, líneas de escaneo con parpadeo de
 * encendido y una ABERRACIÓN fantasma que se cierra. A k=1 el llamador
 * copia la base exacta y el efecto duerme (coste cero en reposo). */
function arconoHoloFrame(x, base, k, sem) {
  const W = base.width, H = base.height;
  x.clearRect(0, 0, W, H);
  const rev = Math.min(1.12, k * 1.3);        // frente de condensación
  const revY = rev * H;
  const ruido = (n) => {
    const s = Math.sin(n * 127.1 + sem * 311.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  // — aberración fantasma que se cierra (el holograma «encaja») —
  const ab = (1 - k) * 7;
  x.globalAlpha = 0.20 * (1 - k);
  x.drawImage(base, -ab, 0, W, H);
  x.drawImage(base, ab, 0, W, H);
  x.globalAlpha = 1;
  // — bandas horizontales: cada franja viaja en x y se asienta —
  const NB = 26, bh = H / NB;
  for (let i = 0; i < NB; i++) {
    const y = i * bh;
    if (y > revY) break;                       // aún no condensada
    const viaja = (1 - k) * (1 - y / H);
    x.drawImage(base, 0, y, W, bh, ruido(i + 0.5) * 95 * viaja, y, W, bh);
  }
  // — disolución: motas que aún faltan por condensar (densidad cae) —
  const dens = ((1 - k) * 240) | 0;
  x.globalCompositeOperation = 'destination-out';
  x.fillStyle = '#000';
  for (let i = 0; i < dens; i++) {
    const px = (ruido(i * 1.7 + 3) * 0.5 + 0.5) * W;
    const py = (ruido(i * 2.3 + 7) * 0.5 + 0.5) * revY;
    const r = 1.2 + (ruido(i * 3.1 + 11) * 0.5 + 0.5) * 4.2 * (1 - k);
    x.beginPath();
    x.arc(px, py, r, 0, Math.PI * 2);
    x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  // — barrido: el frente holográfico que baja FORMANDO la ficha —
  if (revY < H - 4) {
    const g = x.createLinearGradient(0, revY - 44, 0, revY + 8);
    g.addColorStop(0, 'rgba(120,200,255,0)');
    g.addColorStop(0.72, 'rgba(150,215,255,0.28)');
    g.addColorStop(1, 'rgba(215,240,255,0.55)');
    x.globalCompositeOperation = 'lighter';
    x.fillStyle = g;
    x.fillRect(0, revY - 44, W, 52);
    x.globalCompositeOperation = 'source-over';
  }
  // — líneas de escaneo + parpadeo de encendido (se calman al asentarse) —
  const flick = 1 - (1 - k) * (0.5 + 0.5 * Math.sin(sem * 1.7 + k * 55));
  x.globalAlpha = (1 - k) * 0.15 * flick;
  x.fillStyle = '#9fd4ff';
  for (let y = 2; y < revY; y += 4) x.fillRect(0, y, W, 1);
  x.globalAlpha = 1;
}

/** r41 · GLIFO DEL CANDADO en SU lienzo (128×128): el candado azul
 *  translúcido de siempre — ahora FLOTANDO DELANTE del medallón (borde
 *  inf-derecho, sin tapar jamás el icono) con su HALO ROJO pulsante
 *  (sprite hermano en montarArcano, animado en updateArcanoFx). */
export function drawArcanoCandado(cv) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  const lx = W / 2, ly = H * 0.56, ls = W * 0.5;
  // discoscape oscuro tras el glifo (legible sobre cualquier ficha)
  x.beginPath();
  x.arc(W / 2, H / 2, W * 0.44, 0, Math.PI * 2);
  x.fillStyle = 'rgba(6,14,30,0.72)';
  x.fill();
  x.lineWidth = 3;
  x.strokeStyle = 'rgba(255,70,50,0.6)';
  x.stroke();
  // cuerpo + arco + mira (la estética azul del búho)
  x.fillStyle = 'rgba(10,26,52,0.8)';
  x.beginPath();
  x.roundRect ? x.roundRect(lx - ls * 0.52, ly - ls * 0.18, ls * 1.04, ls * 0.86, 10)
    : x.rect(lx - ls * 0.52, ly - ls * 0.18, ls * 1.04, ls * 0.86);
  x.fill();
  x.lineWidth = 7;
  x.strokeStyle = 'rgba(120,205,255,0.95)';
  x.beginPath();
  x.arc(lx, ly - ls * 0.18, ls * 0.30, Math.PI, 0);
  x.stroke();
  x.beginPath();
  x.arc(lx, ly + ls * 0.16, ls * 0.075, 0, Math.PI * 2);
  x.fillStyle = 'rgba(120,205,255,0.95)';
  x.fill();
}

/** r43 · TEXTO DE SALIDA del espacio arcano («Cuando apuntamos al icono
 *  del búho encima debe aparecer un texto que diga "Salir" o "Exit",
 *  con letras azules con el halo azulón, también con la misma estética
 *  que el búho»): letras azules con TRIPLE pasada de halo (halo→cuerpo→
 *  alma, la técnica del neón del Hall) en el lienzo 256×96 que cuelga
 *  sobre el búho. c12 la llama con el idioma vivo (T('arcono_salir'));
 *  la visibilidad la conduce updateArcanoFx con el hover del búho. */
export function drawArcanoSalir(cv, txt) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  const t = String(txt || 'Salir');
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '800 40px Outfit, system-ui, sans-serif';
  const cx0 = W / 2, cy0 = H / 2 + 2;
  // — 1 · el HALO AZULÓN: tres pasadas de sombra azul creciente —
  x.shadowColor = 'rgba(73,182,255,0.95)';
  x.fillStyle = 'rgba(73,182,255,0.85)';
  for (const bl of [10, 18, 26]) {
    x.shadowBlur = bl;
    x.fillText(t, cx0, cy0);
  }
  x.shadowBlur = 0;
  // — 2 · el CUERPO azul claro del texto —
  x.fillStyle = '#8fd4ff';
  x.fillText(t, cx0, cy0);
  // — 3 · el ALMA interior casi blanca (la firma del búho) —
  x.fillStyle = 'rgba(235,250,255,0.5)';
  x.fillText(t, cx0, cy0);
}

/** Sprite radial genérico (cabeza de cometa, halo, destello del búho). */
function spriteRadial(r0, c0, c1, c2) {
  const cv = hallCanvas(64, 64);
  const x = cv.getContext('2d');
  const g = x.createRadialGradient(32, 32, r0, 32, 32, 31);
  g.addColorStop(0, c0);
  g.addColorStop(0.4, c1);
  g.addColorStop(1, c2);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  try { t.colorSpace = THREE.SRGBColorSpace; } catch { /* */ }
  return t;
}

/** CHEVRON ‹ › de la galería: flecha azul con glow del búho (el disco
 *  oscuro tras la flecha es el lenguaje de las flechas ‹ › del icono).
 *  r41 · LOS GLIFOS ESTABAN CRUZADOS (informe del dueño: «las flechas
 *  están al revés, intercambiar los iconos»): dir 'L' dibuja AHORA el
 *  chevron ‹ (apunta a la izquierda, va a la IZQUIERDA del panel y
 *  retrocede) y dir 'R' el › (derecha del panel, avanza) — el icono
 *  coincide SIEMPRE con el lado y con la acción. */
export function drawArcanoFlecha(cv, dir) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  // disco oscuro translúcido
  x.beginPath();
  x.arc(W / 2, H / 2, W * 0.44, 0, Math.PI * 2);
  x.fillStyle = 'rgba(6,14,30,0.72)';
  x.fill();
  x.lineWidth = W * 0.045;
  x.strokeStyle = 'rgba(80,180,255,0.85)';
  x.stroke();
  // chevron con glow
  x.strokeStyle = '#8fdcff';
  x.lineWidth = W * 0.075;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  x.shadowColor = 'rgba(80,180,255,0.95)';
  x.shadowBlur = W * 0.09;
  const s = dir === 'L' ? 1 : -1;   // r41 · ‹ a la IZQUIERDA · › a la DERECHA (glifos descruzados)
  x.beginPath();
  x.moveTo(W / 2 + s * W * 0.13, H * 0.27);
  x.lineTo(W / 2 - s * W * 0.13, H * 0.5);
  x.lineTo(W / 2 + s * W * 0.13, H * 0.73);
  x.stroke();
  x.shadowBlur = 0;
}

/** PINTA el panel de la galería. d = {
 *   titulo, sub, pie, idxTxt, nombre, tipoTexto, tipoCol, desc, metricas,
 *   estadoTxt, estadoCol, icono (Image|null), bloqueado } — NUNCA se
 *  corta: todo texto se mide y se encoge. */
export function drawArcanoPanel(cv, d) {
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  // — cristal azul oscuro con marco del búho —
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, 'rgba(10,24,48,0.94)');
  bg.addColorStop(0.6, 'rgba(6,14,32,0.96)');
  bg.addColorStop(1, 'rgba(3,8,20,0.97)');
  x.fillStyle = bg;
  if (x.roundRect) { x.beginPath(); x.roundRect(0, 0, W, H, 42); x.fill(); }
  else x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(80,180,255,0.9)';
  x.lineWidth = 5;
  if (x.roundRect) { x.beginPath(); x.roundRect(7, 7, W - 14, H - 14, 38); x.stroke(); }
  else x.strokeRect(7, 7, W - 14, H - 14);
  const envuelve = (txt, fs, col, y0, maxW, maxLn, bold) => {
    x.font = (bold ? '700 ' : '400 ') + fs + 'px Outfit, system-ui, sans-serif';
    const palabras = String(txt).split(' ');
    const lns = [];
    let cur = '';
    for (const p of palabras) {
      const pr = cur ? cur + ' ' + p : p;
      if (x.measureText(pr).width > maxW && cur) { lns.push(cur); cur = p; }
      else cur = pr;
    }
    if (cur) lns.push(cur);
    x.fillStyle = col;
    x.textAlign = 'left';
    let y = y0;
    for (let i = 0; i < Math.min(lns.length, maxLn); i++) {
      x.fillText(lns[i], 56, y);
      y += fs * 1.3;
    }
    return y;
  };
  // — cabecera: título del Arcano + índice —
  x.textAlign = 'left';
  x.fillStyle = '#8fdcff';
  x.font = '900 46px Outfit, system-ui, sans-serif';
  x.shadowColor = 'rgba(80,180,255,0.8)';
  x.shadowBlur = 18;
  x.fillText(d.titulo || '', 56, 78);
  x.shadowBlur = 0;
  x.font = '600 27px Outfit, system-ui, sans-serif';
  x.fillStyle = '#5f88b8';
  x.fillText(d.idxTxt || '', 56, 116);
  x.textAlign = 'right';
  x.font = '700 26px Outfit, system-ui, sans-serif';
  x.fillStyle = '#5f88b8';
  x.fillText(d.sub || '', W - 56, 78);
  // — icono del poder en su medallón —
  const icX = 56 + 96, icY = 236, icR = 96;
  x.beginPath();
  x.arc(icX, icY, icR, 0, Math.PI * 2);
  x.fillStyle = 'rgba(9,20,42,0.9)';
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = 'rgba(80,180,255,0.65)';
  x.stroke();
  if (d.icono) {
    const iw = d.icono.width || 64, ih = d.icono.height || 64;
    // r41 · SANGRE COMPLETA (petición del dueño: «deben ser más grande,
    // es la forma que tenemos de identificarlos, deben ocupar TODO el
    // espacio del círculo azul que los perimetra») — recortado al
    // propio círculo, sin letterbox ni margen. Bloqueado: atenuado.
    const k = (icR * 1.96) / Math.max(iw, ih);
    if (d.bloqueado) {
      x.globalAlpha = 0.42;          // el icono se apaga tras el candado
    }
    x.save();
    x.beginPath();
    x.arc(icX, icY, icR - 1, 0, Math.PI * 2);
    x.clip();
    x.drawImage(d.icono, icX - (iw * k) / 2, icY - (ih * k) / 2, iw * k, ih * k);
    x.restore();
    if (d.bloqueado) x.globalAlpha = 1;
  } else {
    x.fillStyle = '#3d5a80';
    x.font = '700 60px Outfit, system-ui, sans-serif';
    x.textAlign = 'center';
    x.fillText('?', icX, icY + 20);
  }
  // r41 · el candado YA NO se pinta sobre el icono (lo tapaba): ahora
  // es un GRUPO flotante DELANTE del medallón con HALO ROJO pulsante —
  // drawArcanoCandado dibuja el glifo, montarArcano lo cuelga delante
  // del círculo y c12 sincroniza su visibilidad con el estado REAL.
  // — nombre + tipo + estado —
  const txX = 56 + 96 + icR + 34;
  x.textAlign = 'left';
  let nombre = String(d.nombre || '').replace(/[¡!]/g, '').trim();
  x.font = '900 40px Outfit, system-ui, sans-serif';
  while (x.measureText(nombre).width > W - txX - 56 && nombre.length > 8) {
    nombre = nombre.slice(0, nombre.length - 2);
  }
  x.fillStyle = d.bloqueado ? '#7f9cc0' : '#eaf6ff';
  x.fillText(nombre, txX, 190);
  x.font = '800 27px Outfit, system-ui, sans-serif';
  x.fillStyle = d.tipoCol || '#8fdcff';
  x.fillText('◈ ' + (d.tipoTexto || ''), txX, 232);
  x.font = '600 24px Outfit, system-ui, sans-serif';
  x.fillStyle = d.estadoCol || '#7f9cc0';
  x.fillText(d.estadoTxt || '', txX, 270);
  // — descripción —
  let y = envuelve(d.desc || '', 27.5, d.bloqueado ? '#93a9c4' : '#c7d9ee', 390, W - 112, 5);
  // — métricas —
  y += 14;
  x.font = '700 25px Outfit, system-ui, sans-serif';
  x.fillStyle = '#8fdcff';
  x.fillText('◆ ' + (d.metricasLbl || 'Métricas'), 56, y);
  y += 38;
  y = envuelve(d.metricas || '', 26, '#a8c4e2', y, W - 112, 2);
  // — pie —
  x.font = '600 23px Outfit, system-ui, sans-serif';
  x.fillStyle = '#4f76a4';
  x.textAlign = 'center';
  x.fillText(d.pie || '', W / 2, H - 34);
  return y;
}

/* =====================================================================
 *  r45+r47 · TRAZOS DE LA CONSTELACIÓN DE PALAS — el contorno de
 *  palas.png (arte NUEVO del dueño: logo CRAZY PING PONG macizo) reducido
 *  a 34 polilíneas que traza un bolígrafo. Mismo EFECTO que la r45, otra
 *  imagen: el arte macizo pide CONTORNO (marching squares sobre el canal
 *  alfa suavizado + Douglas-Peucker 1,6 px — gen_trazo_palas_r47.py), no
 *  el esqueleto de la silueta lineal de la r45. Coordenadas normalizadas:
 *  x −0.5..0.5, y abajo→arriba positivo. La consume montaConstelacion()
 *  (mismo fichero) sin cambios: el estado del bolígrafo es idéntico.
 *  ===================================================================== */
const ARCANO_PALAS_TRAZO = [[[-0.4262,-0.4043],[-0.3838,-0.3917],[-0.3721,-0.3857],[-0.3619,-0.3740],[-0.3571,-0.3555],[-0.3545,-0.3533],[-0.3340,-0.3744],[-0.3252,-0.3774],[-0.3135,-0.3774],[-0.2207,-0.3527],[-0.2041,-0.3454],[-0.1875,-0.3463],[-0.1602,-0.3394],[-0.1406,-0.3283],[-0.1221,-0.3371],[-0.1084,-0.3397],[-0.0830,-0.3371],[-0.0547,-0.3237],[-0.0371,-0.3075],[-0.0192,-0.3262],[-0.0010,-0.3295],[0.0430,-0.3215],[0.0566,-0.3160],[0.0680,-0.3047],[0.0717,-0.2969],[0.0735,-0.2842],[0.0762,-0.2828],[0.1074,-0.3071],[0.1338,-0.3152],[0.1611,-0.3123],[0.1875,-0.2994],[0.2041,-0.3070],[0.2178,-0.3073],[0.2559,-0.3009],[0.2744,-0.2896],[0.2930,-0.2971],[0.3242,-0.2905],[0.3359,-0.2855],[0.3672,-0.2982],[0.4053,-0.2983],[0.4229,-0.2932],[0.4492,-0.2779],[0.4669,-0.2588],[0.4786,-0.2363],[0.4868,-0.2070],[0.4869,-0.1748],[0.4829,-0.1602],[0.4716,-0.1426],[0.4752,-0.1221],[0.4634,-0.0986],[0.4424,-0.0848],[0.4092,-0.0783],[0.3770,-0.0837],[0.3467,-0.0989],[0.3249,-0.0781],[0.3318,-0.0107],[0.3799,0.0654],[0.4089,0.1172],[0.4105,0.1289],[0.4076,0.1396],[0.4028,0.1475],[0.3936,0.1547],[0.3848,0.1577],[0.3721,0.1578],[0.2988,0.1486],[0.2869,0.1416],[0.2705,0.1152],[0.2666,0.1124],[0.2520,0.1336],[0.2393,0.1420],[0.2285,0.1433],[0.1895,0.1346],[0.1777,0.1394],[0.1641,0.1395],[0.0996,0.1252],[0.0156,0.0971],[0.0107,0.0976],[0.0000,0.1091],[-0.0107,0.1137],[-0.0234,0.1135],[-0.0703,0.1017],[-0.0869,0.0935],[-0.0996,0.0699],[-0.1250,0.0852],[-0.1562,0.0911],[-0.1748,0.0903],[-0.1992,0.0851],[-0.2197,0.0784],[-0.2529,0.0622],[-0.2734,0.0745],[-0.2741,0.0781],[-0.2705,0.0830],[-0.2479,0.1055],[-0.2314,0.1151],[-0.2168,0.1193],[-0.1973,0.1193],[-0.1523,0.1101],[-0.1152,0.1101],[-0.0752,0.1181],[-0.0312,0.1366],[0.0098,0.1634],[0.0483,0.1992],[0.0713,0.2290],[0.0910,0.2656],[0.0988,0.2891],[0.1030,0.3135],[0.1002,0.3506],[0.0909,0.3789],[0.0833,0.3926],[0.0723,0.4079],[0.0586,0.4214],[0.0420,0.4327],[0.0215,0.4416],[-0.0225,0.4496],[-0.0674,0.4456],[-0.1172,0.4311],[-0.1582,0.4112],[-0.2008,0.3828],[-0.2285,0.3583],[-0.2566,0.3271],[-0.2747,0.2998],[-0.2933,0.2588],[-0.3000,0.2275],[-0.2976,0.1895],[-0.3014,0.1729],[-0.3066,0.1624],[-0.3174,0.1483],[-0.3934,0.0723],[-0.4021,0.0547],[-0.4254,0.0352],[-0.4404,0.0187],[-0.4619,-0.0122],[-0.4760,-0.0420],[-0.4827,-0.0635],[-0.4867,-0.0898],[-0.4840,-0.1211],[-0.4708,-0.1572],[-0.4491,-0.1875],[-0.4678,-0.2072],[-0.4735,-0.2236],[-0.4672,-0.3711],[-0.4623,-0.3857],[-0.4531,-0.3970],[-0.4385,-0.4045],[-0.4268,-0.4046]],[[-0.4316,-0.4122],[-0.4463,-0.4099],[-0.4582,-0.4023],[-0.4686,-0.3896],[-0.4741,-0.3750],[-0.4806,-0.2188],[-0.4763,-0.2061],[-0.4595,-0.1865],[-0.4802,-0.1562],[-0.4922,-0.1172],[-0.4923,-0.0742],[-0.4881,-0.0547],[-0.4787,-0.0283],[-0.4635,0.0000],[-0.4455,0.0244],[-0.4297,0.0415],[-0.4092,0.0587],[-0.3984,0.0782],[-0.3389,0.1365],[-0.3125,0.1670],[-0.3055,0.1855],[-0.3068,0.2334],[-0.2975,0.2695],[-0.2790,0.3076],[-0.2500,0.3475],[-0.2070,0.3875],[-0.1529,0.4229],[-0.1094,0.4421],[-0.0547,0.4552],[-0.0156,0.4564],[0.0283,0.4471],[0.0596,0.4298],[0.0723,0.4189],[0.0886,0.3984],[0.1004,0.3750],[0.1072,0.3535],[0.1098,0.3379],[0.1099,0.3115],[0.1032,0.2773],[0.0886,0.2432],[0.0652,0.2080],[0.0381,0.1783],[0.0059,0.1515],[-0.0391,0.1243],[-0.0811,0.1086],[-0.1113,0.1033],[-0.1562,0.1033],[-0.2012,0.1122],[-0.2197,0.1109],[-0.2412,0.1012],[-0.2631,0.0781],[-0.2520,0.0713],[-0.2080,0.0905],[-0.1670,0.0986],[-0.1504,0.0986],[-0.1289,0.0944],[-0.1025,0.0810],[-0.0926,0.0977],[-0.0811,0.1062],[-0.0322,0.1193],[-0.0176,0.1218],[-0.0059,0.1203],[0.0049,0.1150],[0.0156,0.1053],[0.0918,0.1307],[0.1680,0.1478],[0.1904,0.1427],[0.2246,0.1504],[0.2373,0.1504],[0.2539,0.1426],[0.2666,0.1254],[0.2809,0.1465],[0.2940,0.1553],[0.3662,0.1646],[0.3867,0.1646],[0.3965,0.1619],[0.4072,0.1541],[0.4131,0.1453],[0.4173,0.1338],[0.4171,0.1182],[0.4092,0.0996],[0.3389,-0.0139],[0.3331,-0.0742],[0.3486,-0.0891],[0.3662,-0.0794],[0.3828,-0.0741],[0.4199,-0.0713],[0.4395,-0.0755],[0.4555,-0.0830],[0.4719,-0.0977],[0.4817,-0.1182],[0.4802,-0.1416],[0.4910,-0.1602],[0.4951,-0.1875],[0.4912,-0.2227],[0.4838,-0.2441],[0.4709,-0.2656],[0.4589,-0.2793],[0.4365,-0.2947],[0.4082,-0.3051],[0.3721,-0.3066],[0.3535,-0.3024],[0.3359,-0.2938],[0.3232,-0.2988],[0.2979,-0.3039],[0.2842,-0.3027],[0.2754,-0.2990],[0.2593,-0.3076],[0.2207,-0.3142],[0.2021,-0.3140],[0.1875,-0.3082],[0.1592,-0.3206],[0.1309,-0.3220],[0.1074,-0.3154],[0.0801,-0.2969],[0.0731,-0.3105],[0.0596,-0.3230],[0.0459,-0.3283],[0.0117,-0.3350],[-0.0107,-0.3364],[-0.0186,-0.3347],[-0.0283,-0.3291],[-0.0381,-0.3193],[-0.0539,-0.3320],[-0.0801,-0.3439],[-0.0938,-0.3468],[-0.1123,-0.3467],[-0.1396,-0.3379],[-0.1582,-0.3467],[-0.1914,-0.3545],[-0.2031,-0.3533],[-0.2217,-0.3608],[-0.3174,-0.3857],[-0.3369,-0.3815],[-0.3516,-0.3695],[-0.3592,-0.3838],[-0.3711,-0.3943],[-0.4186,-0.4102],[-0.4311,-0.4121]],[[-0.3770,-0.1729],[-0.4004,-0.1702],[-0.4170,-0.1648],[-0.4336,-0.1548],[-0.4448,-0.1436],[-0.4564,-0.1260],[-0.4636,-0.1064],[-0.4651,-0.0674],[-0.4597,-0.0439],[-0.4519,-0.0244],[-0.4288,0.0127],[-0.3926,0.0476],[-0.3604,0.0654],[-0.3281,0.0738],[-0.2979,0.0724],[-0.2765,0.0635],[-0.2578,0.0449],[-0.2217,0.0648],[-0.1875,0.0763],[-0.1729,0.0791],[-0.1455,0.0792],[-0.1240,0.0712],[-0.1131,0.0605],[-0.1071,0.0479],[-0.1053,0.0391],[-0.1070,0.0146],[-0.1129,-0.0029],[-0.1214,-0.0176],[-0.1494,-0.0479],[-0.1230,-0.0698],[-0.1176,-0.0566],[-0.0808,0.0781],[-0.0779,0.0859],[-0.0732,0.0890],[-0.0166,0.1036],[-0.0117,0.1019],[0.0391,-0.0338],[0.0921,0.0430],[0.0352,0.0243],[0.0303,0.0247],[0.0240,0.0732],[0.0241,0.0859],[0.0283,0.0900],[0.1064,0.1151],[0.1572,0.1270],[0.1719,0.1280],[0.1753,0.1211],[0.1787,0.1206],[0.2314,0.1318],[0.2354,0.1296],[0.2596,0.0732],[0.2627,0.0707],[0.2942,0.1270],[0.3027,0.1379],[0.3701,0.1466],[0.3809,0.1462],[0.3816,0.1406],[0.2947,0.0068],[0.2863,-0.0723],[0.2822,-0.0764],[0.2139,-0.0884],[0.2107,-0.0869],[0.2248,0.0039],[0.1758,0.1024],[0.1729,0.0605],[0.1186,-0.0205],[0.1865,-0.0043],[0.1851,-0.0586],[0.1836,-0.0713],[0.1807,-0.0741],[0.1221,-0.0848],[0.0635,-0.1001],[0.0575,-0.0996],[0.0566,-0.0908],[0.0537,-0.0901],[-0.0059,-0.1067],[-0.0098,-0.1036],[-0.0204,-0.0615],[-0.0254,-0.0613],[-0.0581,-0.0703],[-0.0667,-0.1084],[-0.0703,-0.1130],[-0.1094,-0.1175],[-0.1094,-0.1117],[-0.0994,-0.0967],[-0.1006,-0.0923],[-0.1543,-0.1378],[-0.2080,-0.0838],[-0.2104,-0.0908],[-0.2105,-0.1299],[-0.2129,-0.1336],[-0.2731,-0.1504],[-0.2756,-0.1475],[-0.2756,-0.1367],[-0.2741,-0.1289],[-0.2655,-0.1152],[-0.2676,-0.1088],[-0.2910,-0.1368],[-0.3193,-0.1570],[-0.3496,-0.1688],[-0.3762,-0.1729]],[[-0.0127,-0.2872],[-0.0166,-0.2867],[-0.0177,-0.2842],[-0.0176,-0.1328],[0.0186,-0.1181],[0.0518,-0.1143],[0.0654,-0.1171],[0.0771,-0.1230],[0.0876,-0.1338],[0.0947,-0.1515],[0.1085,-0.1299],[0.1230,-0.1182],[0.1416,-0.1118],[0.1582,-0.1117],[0.1689,-0.1145],[0.1811,-0.1221],[0.1924,-0.1348],[0.2012,-0.1525],[0.2023,-0.1133],[0.2412,-0.1040],[0.2458,-0.1074],[0.2705,-0.1511],[0.2726,-0.1016],[0.3174,-0.0935],[0.3223,-0.0946],[0.3238,-0.0986],[0.3200,-0.1514],[0.3213,-0.1626],[0.3303,-0.1387],[0.3407,-0.1230],[0.3584,-0.1067],[0.3750,-0.0973],[0.3975,-0.0908],[0.4150,-0.0908],[0.4340,-0.0967],[0.4489,-0.1084],[0.4491,-0.1123],[0.4238,-0.1474],[0.4199,-0.1478],[0.4033,-0.1407],[0.3926,-0.1422],[0.3770,-0.1535],[0.3682,-0.1709],[0.3669,-0.1816],[0.3721,-0.1970],[0.3809,-0.2034],[0.3916,-0.2036],[0.3994,-0.1993],[0.4007,-0.1953],[0.3828,-0.1975],[0.3782,-0.1943],[0.3818,-0.1602],[0.4463,-0.1493],[0.4530,-0.1504],[0.4548,-0.1816],[0.4469,-0.2119],[0.4365,-0.2276],[0.4170,-0.2440],[0.3867,-0.2533],[0.3672,-0.2520],[0.3545,-0.2478],[0.3428,-0.2402],[0.3325,-0.2295],[0.3226,-0.2109],[0.3193,-0.1984],[0.3176,-0.2080],[0.3186,-0.2412],[0.3162,-0.2451],[0.2793,-0.2517],[0.2500,-0.2072],[0.2496,-0.2549],[0.2031,-0.2638],[0.2004,-0.2598],[0.2031,-0.2002],[0.1940,-0.2285],[0.1823,-0.2471],[0.1738,-0.2553],[0.1514,-0.2676],[0.1270,-0.2687],[0.1046,-0.2588],[0.0967,-0.2509],[0.0878,-0.2363],[0.0824,-0.2148],[0.0910,-0.1973],[0.0947,-0.1747],[0.0877,-0.1934],[0.0752,-0.2109],[0.0586,-0.2241],[0.0312,-0.2357],[0.0312,-0.2762],[-0.0118,-0.2871]],[[-0.2734,-0.3206],[-0.2782,-0.3203],[-0.2796,-0.3174],[-0.2784,-0.2549],[-0.2806,-0.1816],[-0.2792,-0.1738],[-0.2725,-0.1701],[-0.2451,-0.1610],[-0.2393,-0.1612],[-0.2129,-0.2049],[-0.2116,-0.1553],[-0.1670,-0.1449],[-0.1638,-0.1514],[-0.1664,-0.1846],[-0.1650,-0.1968],[-0.1521,-0.1670],[-0.1328,-0.1453],[-0.1089,-0.1338],[-0.0830,-0.1325],[-0.0637,-0.1406],[-0.0570,-0.1475],[-0.0574,-0.1514],[-0.0781,-0.1863],[-0.0967,-0.1808],[-0.1113,-0.1879],[-0.1183,-0.1992],[-0.1222,-0.2119],[-0.1223,-0.2246],[-0.1195,-0.2344],[-0.1156,-0.2402],[-0.1084,-0.2438],[-0.0996,-0.2426],[-0.0929,-0.2354],[-0.0947,-0.2329],[-0.1094,-0.2365],[-0.1133,-0.2334],[-0.1135,-0.2051],[-0.1104,-0.2007],[-0.0576,-0.1871],[-0.0498,-0.1888],[-0.0471,-0.2197],[-0.0498,-0.2422],[-0.0588,-0.2646],[-0.0695,-0.2783],[-0.0889,-0.2907],[-0.1055,-0.2949],[-0.1162,-0.2950],[-0.1377,-0.2876],[-0.1485,-0.2793],[-0.1572,-0.2676],[-0.1670,-0.2444],[-0.1650,-0.2900],[-0.1670,-0.2940],[-0.2031,-0.3034],[-0.2334,-0.2605],[-0.2316,-0.3066],[-0.2402,-0.3113],[-0.2727,-0.3203]],[[-0.3650,-0.1641],[-0.3369,-0.1567],[-0.3117,-0.1436],[-0.2883,-0.1230],[-0.2753,-0.1055],[-0.3027,-0.0714],[-0.3154,-0.0859],[-0.3282,-0.0957],[-0.3535,-0.1055],[-0.3643,-0.1055],[-0.3750,-0.1020],[-0.3857,-0.0928],[-0.3896,-0.0857],[-0.3923,-0.0762],[-0.3908,-0.0518],[-0.3844,-0.0352],[-0.3721,-0.0158],[-0.3535,-0.0003],[-0.3320,0.0062],[-0.3174,0.0037],[-0.2998,-0.0073],[-0.2680,0.0420],[-0.2724,0.0508],[-0.2793,0.0562],[-0.3008,0.0656],[-0.3262,0.0670],[-0.3535,0.0601],[-0.3730,0.0510],[-0.3915,0.0391],[-0.4199,0.0119],[-0.4346,-0.0081],[-0.4448,-0.0273],[-0.4542,-0.0518],[-0.4582,-0.0703],[-0.4582,-0.0928],[-0.4554,-0.1074],[-0.4445,-0.1318],[-0.4353,-0.1436],[-0.4189,-0.1557],[-0.4033,-0.1619],[-0.3906,-0.1647],[-0.3652,-0.1641]],[[0.0682,-0.0908],[0.1768,-0.0663],[0.1797,-0.0132],[0.1074,-0.0341],[0.1033,-0.0322],[0.1663,0.0645],[0.1664,0.1191],[0.1533,0.1187],[0.0830,0.1006],[0.0312,0.0820],[0.0361,0.0330],[0.1015,0.0557],[0.1074,0.0568],[0.1093,0.0547],[0.0466,-0.0371],[0.0650,-0.0908],[0.0674,-0.0910]],[[-0.4414,-0.3624],[-0.4451,-0.3613],[-0.4467,-0.3574],[-0.4469,-0.2803],[-0.4500,-0.2129],[-0.4484,-0.2080],[-0.4092,-0.1885],[-0.3789,-0.1815],[-0.3623,-0.1832],[-0.3496,-0.1884],[-0.3428,-0.1934],[-0.3330,-0.2071],[-0.3312,-0.1836],[-0.2881,-0.1713],[-0.2830,-0.1758],[-0.2841,-0.3213],[-0.3281,-0.3347],[-0.3320,-0.3328],[-0.3327,-0.2754],[-0.3277,-0.2441],[-0.3291,-0.2341],[-0.3339,-0.2568],[-0.3468,-0.2783],[-0.3701,-0.2985],[-0.3965,-0.3096],[-0.3971,-0.3477],[-0.4405,-0.3623]],[[0.2279,-0.0781],[0.2793,-0.0684],[0.2874,0.0098],[0.3698,0.1377],[0.3060,0.1309],[0.2653,0.0576],[0.2617,0.0554],[0.2551,0.0645],[0.2295,0.1234],[0.1816,0.1136],[0.1910,0.0889],[0.2320,0.0059],[0.2190,-0.0742],[0.2197,-0.0787],[0.2275,-0.0783]],[[-0.2627,-0.1406],[-0.2178,-0.1272],[-0.2172,-0.0840],[-0.2148,-0.0706],[-0.2004,-0.0801],[-0.1543,-0.1284],[-0.1105,-0.0898],[-0.1553,-0.0536],[-0.1602,-0.0469],[-0.1347,-0.0225],[-0.1178,0.0049],[-0.1137,0.0176],[-0.1124,0.0342],[-0.1181,0.0547],[-0.1299,0.0659],[-0.1484,0.0721],[-0.1777,0.0708],[-0.2100,0.0617],[-0.2507,0.0400],[-0.2539,0.0244],[-0.2609,0.0107],[-0.2662,-0.0938],[-0.2587,-0.1055],[-0.2584,-0.1162],[-0.2674,-0.1338],[-0.2671,-0.1406],[-0.2637,-0.1410]],[[0.3824,-0.2461],[0.3984,-0.2436],[0.4111,-0.2387],[0.4316,-0.2215],[0.4453,-0.1943],[0.4480,-0.1631],[0.4466,-0.1582],[0.4424,-0.1574],[0.3887,-0.1666],[0.3863,-0.1729],[0.3863,-0.1885],[0.4092,-0.1869],[0.4119,-0.1885],[0.4119,-0.1924],[0.4051,-0.2041],[0.3983,-0.2090],[0.3844,-0.2119],[0.3721,-0.2070],[0.3652,-0.1999],[0.3600,-0.1836],[0.3613,-0.1680],[0.3685,-0.1523],[0.3781,-0.1416],[0.3955,-0.1337],[0.4072,-0.1337],[0.4209,-0.1383],[0.4401,-0.1113],[0.4307,-0.1030],[0.4121,-0.0979],[0.3936,-0.0991],[0.3799,-0.1032],[0.3595,-0.1152],[0.3414,-0.1348],[0.3279,-0.1680],[0.3265,-0.1934],[0.3310,-0.2109],[0.3438,-0.2314],[0.3643,-0.2435],[0.3818,-0.2463]],[[0.2150,-0.2549],[0.2428,-0.2480],[0.2432,-0.1850],[0.2497,-0.1904],[0.2822,-0.2439],[0.3100,-0.2393],[0.3105,-0.1914],[0.3169,-0.1035],[0.3105,-0.1018],[0.2791,-0.1074],[0.2798,-0.1709],[0.2773,-0.1751],[0.2707,-0.1689],[0.2393,-0.1123],[0.2109,-0.1177],[0.2086,-0.1201],[0.2085,-0.1475],[0.2121,-0.1895],[0.2073,-0.2529],[0.2090,-0.2555],[0.2148,-0.2549]],[[-0.0906,-0.1084],[-0.0740,-0.1055],[-0.0667,-0.0713],[-0.0625,-0.0634],[-0.0234,-0.0534],[-0.0176,-0.0526],[-0.0149,-0.0547],[-0.0029,-0.0972],[0.0488,-0.0830],[-0.0166,0.0947],[-0.0693,0.0823],[-0.0725,0.0791],[-0.1136,-0.0703],[-0.0940,-0.0869],[-0.0916,-0.0957],[-0.0962,-0.1074],[-0.0908,-0.1085]],[[-0.2700,-0.3115],[-0.2398,-0.3027],[-0.2393,-0.2392],[-0.2346,-0.2422],[-0.2012,-0.2943],[-0.1768,-0.2892],[-0.1733,-0.2861],[-0.1744,-0.2021],[-0.1724,-0.1543],[-0.2051,-0.1619],[-0.2039,-0.2246],[-0.2061,-0.2286],[-0.2118,-0.2236],[-0.2409,-0.1709],[-0.2461,-0.1692],[-0.2727,-0.1797],[-0.2728,-0.3086],[-0.2705,-0.3116]],[[-0.1080,-0.2871],[-0.0889,-0.2824],[-0.0716,-0.2695],[-0.0595,-0.2480],[-0.0553,-0.2314],[-0.0550,-0.2188],[-0.0552,-0.1982],[-0.0576,-0.1950],[-0.1025,-0.2056],[-0.1066,-0.2109],[-0.1064,-0.2272],[-0.0850,-0.2244],[-0.0835,-0.2305],[-0.0879,-0.2420],[-0.0947,-0.2485],[-0.1055,-0.2518],[-0.1162,-0.2490],[-0.1249,-0.2402],[-0.1290,-0.2285],[-0.1291,-0.2100],[-0.1210,-0.1885],[-0.1113,-0.1785],[-0.1016,-0.1741],[-0.0811,-0.1765],[-0.0653,-0.1494],[-0.0732,-0.1433],[-0.0859,-0.1393],[-0.1064,-0.1408],[-0.1246,-0.1484],[-0.1426,-0.1662],[-0.1557,-0.1924],[-0.1610,-0.2227],[-0.1570,-0.2500],[-0.1465,-0.2703],[-0.1318,-0.2824],[-0.1201,-0.2866],[-0.1084,-0.2872]],[[-0.2510,0.1132],[-0.2555,0.1143],[-0.2525,0.1201],[-0.2201,0.1533],[-0.2568,0.1826],[-0.3050,0.1387],[-0.3111,0.1387],[-0.2965,0.1611],[-0.2888,0.1807],[-0.2874,0.1924],[-0.2913,0.2217],[-0.2891,0.2380],[-0.2793,0.2332],[-0.1313,0.1211],[-0.1338,0.1178],[-0.1543,0.1189],[-0.2109,0.1278],[-0.2285,0.1237],[-0.2509,0.1133]],[[0.3154,0.2098],[0.2842,0.2110],[0.2627,0.2190],[0.2510,0.2268],[0.2391,0.2373],[0.2245,0.2578],[0.2159,0.2852],[0.2159,0.3105],[0.2200,0.3271],[0.2278,0.3438],[0.2351,0.3535],[0.2549,0.3719],[0.2832,0.3839],[0.3174,0.3851],[0.3457,0.3758],[0.3584,0.3673],[0.3767,0.3477],[0.3852,0.3320],[0.3899,0.3164],[0.3899,0.2793],[0.3771,0.2490],[0.3654,0.2344],[0.3506,0.2228],[0.3320,0.2139],[0.3162,0.2100]],[[0.3128,0.2168],[0.3391,0.2246],[0.3563,0.2363],[0.3696,0.2510],[0.3831,0.2822],[0.3845,0.3037],[0.3814,0.3193],[0.3755,0.3350],[0.3628,0.3535],[0.3379,0.3713],[0.3125,0.3784],[0.2930,0.3783],[0.2695,0.3715],[0.2461,0.3552],[0.2332,0.3379],[0.2255,0.3193],[0.2230,0.3066],[0.2243,0.2803],[0.2376,0.2510],[0.2572,0.2314],[0.2861,0.2183],[0.3125,0.2167]],[[-0.3544,-0.0977],[-0.3408,-0.0940],[-0.3252,-0.0846],[-0.3037,-0.0603],[-0.2734,-0.0936],[-0.2679,0.0127],[-0.2593,0.0322],[-0.2607,0.0380],[-0.2988,-0.0183],[-0.3027,-0.0182],[-0.3086,-0.0103],[-0.3193,-0.0035],[-0.3359,-0.0017],[-0.3564,-0.0117],[-0.3711,-0.0276],[-0.3829,-0.0508],[-0.3852,-0.0752],[-0.3803,-0.0879],[-0.3758,-0.0928],[-0.3672,-0.0971],[-0.3545,-0.0977]],[[-0.4379,-0.3535],[-0.4034,-0.3428],[-0.4034,-0.3047],[-0.3779,-0.2942],[-0.3596,-0.2812],[-0.3467,-0.2655],[-0.3394,-0.2500],[-0.3366,-0.2246],[-0.3450,-0.2021],[-0.3545,-0.1941],[-0.3643,-0.1900],[-0.3779,-0.1887],[-0.3926,-0.1912],[-0.4219,-0.2017],[-0.4426,-0.2139],[-0.4385,-0.3537]],[[-0.0071,-0.2783],[0.0246,-0.2705],[0.0245,-0.2295],[0.0469,-0.2219],[0.0668,-0.2090],[0.0794,-0.1924],[0.0874,-0.1689],[0.0874,-0.1582],[0.0832,-0.1416],[0.0783,-0.1338],[0.0693,-0.1267],[0.0576,-0.1225],[0.0439,-0.1212],[0.0049,-0.1304],[-0.0120,-0.1396],[-0.0106,-0.2764],[-0.0078,-0.2786]],[[-0.1520,0.1279],[-0.2825,0.2246],[-0.2806,0.1885],[-0.2836,0.1699],[-0.2615,0.1904],[-0.2568,0.1917],[-0.2100,0.1550],[-0.2106,0.1514],[-0.2285,0.1323],[-0.2002,0.1349],[-0.1631,0.1273],[-0.1523,0.1274]],[[0.1430,-0.2617],[0.1553,-0.2582],[0.1670,-0.2512],[0.1857,-0.2285],[0.1964,-0.1953],[0.1965,-0.1689],[0.1887,-0.1436],[0.1738,-0.1257],[0.1562,-0.1186],[0.1445,-0.1186],[0.1309,-0.1227],[0.1142,-0.1348],[0.1023,-0.1523],[0.1006,-0.1904],[0.0905,-0.2148],[0.0905,-0.2207],[0.1002,-0.2432],[0.1113,-0.2544],[0.1299,-0.2619],[0.1426,-0.2619]],[[-0.3227,-0.3252],[-0.2902,-0.3145],[-0.2901,-0.1826],[-0.2920,-0.1797],[-0.3242,-0.1888],[-0.3246,-0.2129],[-0.3208,-0.2354],[-0.3257,-0.2822],[-0.3258,-0.3232],[-0.3232,-0.3255]],[[-0.2129,-0.0381],[-0.2161,-0.0352],[-0.2145,0.0156],[-0.1865,0.0259],[-0.1748,0.0257],[-0.1669,0.0195],[-0.1650,0.0068],[-0.1680,-0.0029],[-0.1826,-0.0215],[-0.2123,-0.0381]],[[0.1455,-0.2220],[0.1309,-0.2200],[0.1240,-0.2128],[0.1200,-0.1992],[0.1212,-0.1826],[0.1242,-0.1748],[0.1298,-0.1660],[0.1387,-0.1598],[0.1465,-0.1582],[0.1553,-0.1621],[0.1612,-0.1709],[0.1642,-0.1836],[0.1631,-0.1992],[0.1589,-0.2109],[0.1522,-0.2188],[0.1464,-0.2217]],[[-0.0537,-0.0285],[-0.0578,-0.0283],[-0.0590,-0.0234],[-0.0439,0.0407],[-0.0410,0.0400],[-0.0383,0.0322],[-0.0250,-0.0195],[-0.0283,-0.0236],[-0.0532,-0.0283]],[[-0.3975,-0.2737],[-0.4037,-0.2725],[-0.4054,-0.2510],[-0.4054,-0.2334],[-0.4004,-0.2287],[-0.3809,-0.2261],[-0.3744,-0.2295],[-0.3699,-0.2393],[-0.3704,-0.2471],[-0.3776,-0.2607],[-0.3969,-0.2734]],[[-0.2043,-0.0264],[-0.1936,-0.0205],[-0.1788,-0.0068],[-0.1720,0.0098],[-0.1736,0.0166],[-0.1777,0.0189],[-0.2023,0.0137],[-0.2078,0.0088],[-0.2077,-0.0254],[-0.2051,-0.0267]],[[0.0273,-0.2003],[0.0240,-0.1973],[0.0240,-0.1602],[0.0254,-0.1574],[0.0332,-0.1558],[0.0449,-0.1559],[0.0508,-0.1591],[0.0540,-0.1641],[0.0547,-0.1719],[0.0531,-0.1807],[0.0469,-0.1899],[0.0283,-0.2002]],[[0.1439,-0.2148],[0.1542,-0.2031],[0.1573,-0.1865],[0.1519,-0.1689],[0.1475,-0.1665],[0.1406,-0.1668],[0.1342,-0.1719],[0.1297,-0.1807],[0.1282,-0.2021],[0.1338,-0.2133],[0.1436,-0.2150]],[[-0.0481,-0.0195],[-0.0332,-0.0156],[-0.0420,0.0157],[-0.0495,-0.0137],[-0.0488,-0.0197]],[[-0.3934,-0.2637],[-0.3850,-0.2578],[-0.3795,-0.2500],[-0.3783,-0.2373],[-0.3838,-0.2328],[-0.3965,-0.2351],[-0.3984,-0.2383],[-0.3971,-0.2627],[-0.3965,-0.2645],[-0.3936,-0.2638]],[[0.0325,-0.1904],[0.0420,-0.1844],[0.0473,-0.1738],[0.0449,-0.1643],[0.0342,-0.1630],[0.0308,-0.1660],[0.0322,-0.1905]]];

/** r45 · MONTA la constelación de palas: un plano tangente a la bóveda
 *  (15 × 11,25 m a 45 m del centro, SIEMPRE en el cielo) con su lienzo
 *  512×384 y el estado del bolígrafo de luz: espera → trazo (el contorno
 *  se dibuja poco a poco, naciendo en un punto) → sostén → fundido →
 *  espera (y vuelve a nacer en OTRO lugar al azar). El repintado del
 *  lienzo ocurre SÓLO durante el trazado; el sostén y el fundido son
 *  opacity del material (cero lienzo, cero subidas de textura). */
function montaConstelacion() {
  const cv = hallCanvas(512, 384);
  const tex = new THREE.CanvasTexture(cv);
  try { tex.colorSpace = THREE.SRGBColorSpace; } catch { /* */ }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 11.25),
    new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0, depthWrite: false,
      fog: false, blending: THREE.AdditiveBlending,
    }),
  );
  mesh.visible = false;
  mesh.renderOrder = 1;            // sobre la bóveda (opaca), bajo el resto
  // — los trazos a coordenadas DE LIENZO + longitudes acumuladas —
  const CX = 256, CY = 182, S = 330;      // centro y escala (px por unidad)
  const trazos = [];
  let total = 0;
  for (const s of ARCANO_PALAS_TRAZO) {
    const pts = [];
    const cum = [0];
    for (let i = 0; i < s.length; i++) {
      pts.push({ x: CX + s[i][0] * S, y: CY - s[i][1] * S });
      if (i) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    }
    trazos.push({ pts, cum, len: cum[cum.length - 1], ini: total });
    total += cum[cum.length - 1];
  }
  // — las TRES PASADAS de glow (la firma del búho: halo→cuerpo→alma) —
  mesh.userData.conste = {
    cv, tex, trazos, total,
    pasadas: [
      { lw: 3.4, col: 'rgba(56,140,255,0.32)', blur: 13 },
      { lw: 2.1, col: 'rgba(120,205,255,0.78)', blur: 5 },
      { lw: 1.0, col: 'rgba(226,246,255,0.5)', blur: 0 },
    ],
    estado: 'espera', t: 2.4, prog: 0, opMax: 0.62,
  };
  return mesh;
}

/** MONTA el espacio arcano. Devuelve el Group con userData.arcono = {
 *  motas, cometas, suelo, buho: {mesh, glints, hover}, panel: {mesh, cv,
 *  tex}, flechaL/R: {mesh, cv, tex}, pop (0..1 materialización) } — c12
 *  lo añade a la escena OCULTO y lo gobierna (r40: enterArcano lo PLANTA
 *  sobre los pies del anfitrión mirando hacia donde mira él — nunca más
 *  «la galería a la espalda»). Centro del grupo = los pies del jugador:
 *  el búho flota delante, la galería debajo, el cielo y el suelo
 *  infinito alrededor. TODA pieza con fog:false: la niebla de la cancha
 *  jamás alcanza la estancia infinita. */
export function montarArcano(base) {
  const g = new THREE.Group();
  const vbase = (typeof base === 'string' && base) ? base : 'assets/hall/';
  // — BÓVEDA CELESTE (esfera invertida; r40: azul oscuro LISO, sin imagen) —
  const bovCv = hallCanvas(1024, 512);
  pintaBoveda(bovCv);
  const bovTex = new THREE.CanvasTexture(bovCv);
  try { bovTex.colorSpace = THREE.SRGBColorSpace; } catch { /* */ }
  const boveda = new THREE.Mesh(
    new THREE.SphereGeometry(58, 40, 24),
    new THREE.MeshBasicMaterial({ map: bovTex, side: THREE.BackSide, fog: false }),
  );
  g.add(boveda);
  // — EL SUELO (r41): negro, con la matriz fina de losetas y rellenos
  //    azules que nacen y mueren completamente al azar —
  const suelo = montaSueloArcano();
  g.add(suelo);
  // — MOTAS azules que serpentean —
  const motas = montaMotas(240);
  g.add(motas);
  // — r45 · LA CONSTELACIÓN DE PALAS: el contorno del arte del dueño
  //    trazado a bolígrafo en el cielo (nace, se dibuja, se funde y
  //    reaparece en otro lugar al azar) —
  const conste = montaConstelacion();
  g.add(conste);
  // — COMETAS ocasionales (cabeza + halo alargado) —
  const headTex = spriteRadial(2, 'rgba(240,250,255,0.98)', 'rgba(130,210,255,0.6)', 'rgba(60,140,255,0)');
  const haloTex = spriteRadial(6, 'rgba(120,200,255,0.5)', 'rgba(70,150,255,0.22)', 'rgba(30,80,200,0)');
  const cometas = [];
  for (let i = 0; i < 3; i++) {
    const head = new THREE.Sprite(new THREE.SpriteMaterial({
      map: headTex, transparent: true, opacity: 0.95, fog: false,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTex, transparent: true, opacity: 0.5, fog: false,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    head.scale.setScalar(0.5);
    halo.scale.set(3.4, 1.1, 1);
    head.visible = halo.visible = false;
    g.add(head); g.add(halo);
    cometas.push({ head, halo, on: false, t: 0, dur: 0, p: new THREE.Vector3(), q: new THREE.Vector3(), prox: 2 + i * 4 });
  }
  // — EL BÚHO presente (grande, flotando delante del anfitrión) —
  const buhoCv = hallCanvas(512, 342);
  drawArcanoBuho(buhoCv);
  const buhoTex = new THREE.CanvasTexture(buhoCv);
  try { buhoTex.colorSpace = THREE.SRGBColorSpace; buhoTex.anisotropy = 4; } catch { /* */ }
  const buhoMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.88),
    new THREE.MeshBasicMaterial({ map: buhoTex, transparent: true, fog: false }));
  buhoMesh.position.set(0, 2.28, -2.55);
  g.add(buhoMesh);
  try {
    new THREE.TextureLoader().load(vbase + 'arcano.png', (t) => {
      try {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        buhoMesh.material.map = t;
        buhoMesh.material.needsUpdate = true;
        buhoTex.dispose();
      } catch { /* seguimos con el vectorial */ }
    }, undefined, () => { /* */ });
  } catch { /* */ }
  const glintTex = spriteRadial(2, 'rgba(235,250,255,0.95)', 'rgba(120,210,255,0.55)', 'rgba(60,140,255,0)');
  const buhoGlints = [];
  for (const rel of [[0.452, 0.392], [0.557, 0.376]]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glintTex, transparent: true, opacity: 0.35, fog: false,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sp.scale.setScalar(0.115);
    sp.position.set((rel[0] - 0.5) * 1.32, (0.5 - rel[1]) * 0.88, 0.02);
    buhoMesh.add(sp);
    buhoGlints.push(sp);
  }
  // — r43 · EL LETRERO DE SALIDA: «Salir/Exit» sobre el búho cuando el
  //  anfitrión lo APUNTA — letras azules con el halo azulón, la misma
  //  estética del búho. El texto lo rellena c12 con el idioma vivo
  //  (drawArcanoSalir + T('arcono_salir')); updateArcanoFx lo funde con
  //  el hover y le da un leve ascenso al aparecer. —
  const salCv = hallCanvas(256, 96);
  drawArcanoSalir(salCv, 'Salir');
  const salTex = new THREE.CanvasTexture(salCv);
  try { salTex.colorSpace = THREE.SRGBColorSpace; salTex.anisotropy = 4; } catch { /* */ }
  const salMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.1725),
    new THREE.MeshBasicMaterial({
      map: salTex, transparent: true, opacity: 0,
      depthWrite: false, fog: false,
    }));
  salMesh.position.set(0, 2.95, -2.55);       // justo ENCIMA del búho
  salMesh.visible = false;
  g.add(salMesh);
  const salHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: spriteRadial(6, 'rgba(120,200,255,0.5)', 'rgba(73,182,255,0.22)', 'rgba(30,80,200,0)'),
    transparent: true, opacity: 0, fog: false, color: 0x49b6ff,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  salHalo.scale.set(0.62, 0.30, 1);
  salHalo.position.set(0, 2.95, -2.56);
  salHalo.visible = false;
  g.add(salHalo);
  // — LA GALERÍA: panel + dos flechas con glow —
  // r41 · DOS lienzos: «cv» (la ficha COMPLETA que pinta c12) y «holo»
  // (el lienzo VIVO de la textura) — updateArcanoFx COMPONE el
  // holograma cv→holo mientras la ficha se materializa; condensada,
  // copia exacta y a dormir (el holograma es el nacimiento, no el aire).
  const panCv = hallCanvas(1024, 700);
  drawArcanoPanel(panCv, { titulo: '· · ·' });
  const panHolo = hallCanvas(1024, 700);
  panHolo.getContext('2d').drawImage(panCv, 0, 0);
  const panTex = new THREE.CanvasTexture(panHolo);
  try { panTex.colorSpace = THREE.SRGBColorSpace; panTex.anisotropy = 4; } catch { /* */ }
  const panMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 1.0),
    new THREE.MeshBasicMaterial({ map: panTex, transparent: true, fog: false }));
  panMesh.position.set(0, 1.32, -2.35);
  g.add(panMesh);
  const flechas = {};
  for (const k of ['L', 'R']) {
    const cv = hallCanvas(128, 128);
    drawArcanoFlecha(cv, k);
    const tex = new THREE.CanvasTexture(cv);
    try { tex.colorSpace = THREE.SRGBColorSpace; } catch { /* */ }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.20),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    // r41 · INTERCAMBIADOS (petición del dueño: «las flechas están al
    // revés, intercambiar los iconos»): los GLIFOS se descruzan en
    // drawArcanoFlecha — en la IZQUIERDA vive el ‹ (retrocede) y en la
    // DERECHA el › (avanza); antes la izquierda mostraba › y la derecha ‹.
    mesh.position.set(k === 'L' ? -0.93 : 0.93, 1.32, -2.35);
    g.add(mesh);
    flechas[k] = { mesh, cv, tex, hover: false };
  }
  // — r45 · EL CANDADO FLOTANTE de los bloqueados: GRUPO propio DELANTE
  // del medallón, ahora en la ZONA SUPERIOR IZQUIERDA del icono (petición
  // literal del dueño: «colocándolos en la zona superior izquierda del
  // icono de superpoder») con SU IMAGEN (candado.png, silueta negra del
  // artista sobre transparencia — la misma carga perezosa del búho, con
  // el glifo vectorial de respaldo) y el MISMO HALO ROJO pulsante
  // (sprite aditivo que updateArcanoFx respira): la silueta negra recorta
  // contra el resplandor rojo y el bloqueo se lee vivo y claro. —
  const candCv = hallCanvas(128, 128);
  drawArcanoCandado(candCv);
  const candTex = new THREE.CanvasTexture(candCv);
  try { candTex.colorSpace = THREE.SRGBColorSpace; candTex.anisotropy = 4; } catch { /* */ }
  const candMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16),
    new THREE.MeshBasicMaterial({ map: candTex, transparent: true, depthWrite: false, fog: false }));
  try {
    new THREE.TextureLoader().load(vbase + 'candado.png', (t) => {
      try {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        candMesh.material.map = t;      // la IMAGEN del dueño manda
        candMesh.material.needsUpdate = true;
        candTex.dispose();              // el vectorial era el respaldo
      } catch { /* seguimos con el vectorial */ }
    }, undefined, () => { /* sin imagen: glifo vectorial de la casa */ });
  } catch { /* */ }
  const candHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: spriteRadial(4, 'rgba(255,150,120,0.92)', 'rgba(255,45,30,0.4)', 'rgba(255,0,0,0)'),
    transparent: true, opacity: 0.5, fog: false, color: 0xff4530,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  candHalo.scale.setScalar(0.32);       // halo algo mayor: la silueta negra recorta contra él
  const candado = new THREE.Group();
  candado.add(candHalo);
  candado.add(candMesh);
  // r47 · EL CANDADO SE ADELANTA (petición del dueño: «debe estar un poco
  // por encima del plano del icono, pues a veces se ve y otras no»): el
  // grupo pasa de z −2,28 a −2,20 (15 cm delante del panel −2,35) y los
  // dos hijos llevan renderOrder FIJO (halo 6 · candado 7 — tras panel y
  // constelación): el sort de transparentes ya no puede tragárselo — se
  // ve SIEMPRE, en cualquier ángulo y re-entrada.
  candHalo.renderOrder = 6;
  candMesh.renderOrder = 7;
  // r45 · zona SUPERIOR IZQUIERDA del medallón del icono (centro del
  // icono en el lienzo 1024×700: x 152, y 236, r 96 → 3D x −0.512,
  // y 1.483, radio 0.137; el candado se apoya en el borde, a −45°)
  candado.position.set(-0.612, 1.585, -2.20);   // r47 · delante del panel, esquina sup-izq
  candado.visible = false;
  g.add(candado);
  g.userData.arcono = {
    motas, cometas, suelo, buho: { mesh: buhoMesh, glints: buhoGlints, hover: false },
    panel: { mesh: panMesh, cv: panCv, tex: panTex, holo: panHolo }, flechas,
    candado: { grupo: candado, halo: candHalo }, pop: 1, holoSem: 0,
    conste,   // r45 · la constelación de palas de la bóveda
    // r43 · el letrero de salida («Salir/Exit» sobre el búho al apuntarlo)
    salir: { mesh: salMesh, halo: salHalo, cv: salCv, tex: salTex, op: 0 },
  };
  return g;
}

/** ANIMA el espacio arcano (sólo se llama con la estancia encendida):
 *  motas que serpentean, cometas ocasionales con su halo, el búho que
 *  flota con sus ojos en HALO azul↔rojo (r41), las losetas del suelo
 *  naciendo y muriendo AL AZAR (r41), el candado flotante con su halo
 *  rojo pulsante (r41) y la MATERIALIZACIÓN HOLOGRÁFICA del panel (r41:
 *  bandas que viajan, disolución, barrido y parpadeo de encendido). */
export function updateArcanoFx(g, dt, now) {
  const A = g.userData && g.userData.arcono;
  if (!A) return;
  // — motas: serpenteo suave (posición base + dos senos por punto) —
  const pos = A.motas.geometry.attributes.position;
  const { base, fase, n } = A.motas.userData;
  for (let i = 0; i < n; i++) {
    const f = fase[i];
    pos.array[i * 3] = base[i * 3] + Math.sin(now * 0.35 + f) * 0.55;
    pos.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(now * 0.5 + f * 1.7) * 0.4;
    pos.array[i * 3 + 2] = base[i * 3 + 2] + Math.cos(now * 0.28 + f * 0.9) * 0.55;
  }
  pos.needsUpdate = true;
  // — r43 · SUELO: DESTELLOS que dibujan la trama fina — corredores que
  //  nacen en un borde del suelo, recorren UNA línea de la retícula
  //  (fila en X o columna en Z — cruces de 90°, ambos sentidos) y dejan
  //  tras de sí la ESTELA = la propia línea, que aguanta ~5 s y se
  //  desvanece. Las celdas que el destello atraviesa pueden encender su
  //  RELLENO azul (la misma envolvente nacer→aguantar→morir de la r41).
  //  Repintado: clear + los trazos y rellenos vivos (~100 ops máx en
  //  512²: el mismo orden de coste que la capa de rellenos de la r41).
  const S = A.suelo && A.suelo.userData;
  if (S) {
    // — 1 · nace un destello (temporizador propio, tope ~9 vivos) —
    // r257 · FLUID4 · SIN VIDA NO HAY LIENZO: el bloque de abajo sólo
    // redibuja y sube la textura 512² cuando hay trazos/rellenos vivos o
    // quedó sucio del último frame. El temporizador de nacimiento sigue
    // vivo: en cuanto nazca otro destello vuelve a repintarse.
    S.prox -= dt;
    if (S.prox <= 0 && S.trazos.length < 9) {
      S.prox = 0.30 + Math.random() * 0.70;
      const ax = Math.random() < 0.5 ? 'x' : 'z';      // 90°: filas y columnas
      const dir = Math.random() < 0.5 ? 1 : -1;        // ambos sentidos
      const ln = (Math.random() * (S.N + 1)) | 0;      // línea de la retícula (0..N)
      S.trazos.push({
        ax, ln, dir,
        head: dir > 0 ? 0 : S.N,          // parte de UN fondo («partiendo de
        desde: dir > 0 ? 0 : S.N,         //  un fondo y llegando al otro»)
        vel: 2.4 + Math.random() * 3.6,   // losetas/s (1,5 m por loseta)
        t: 0, col: S.mezcla(),
        ultima: -1,                       // última celda cruzada (rellenos)
      });
    }
    // — 2 · repintado del lienzo: clear + rellenos + trazos vivos —
    // r257 · FLUID4 · sólo con vida o si quedó sucio (un último redraw de
    // limpieza cuando muere el último destello, y luego NI CANVAS NI
    // SUBIDA DE TEXTURA hasta que nazca el siguiente).
    const vivoSuelo = S.trazos.length > 0 || S.lit.length > 0;
    if (vivoSuelo || S.sucio) {
    const fx = S.tCtx, pw = S.paso, L = S.N;
    fx.clearRect(0, 0, 512, 512);
    // — rellenos: celdas azules de la banda del dueño (nacen→aguantan→
    //   mueren; una celda ya encendida no se re-enciende) —
    for (let k = S.lit.length - 1; k >= 0; k--) {
      const q = S.lit[k];
      q.t += dt;
      const fin = q.tIn + q.hold + q.tOut;
      if (q.t >= fin) { S.lit.splice(k, 1); continue; }
      const aV = q.t < q.tIn ? q.t / q.tIn
        : q.t < q.tIn + q.hold ? 1
        : 1 - (q.t - q.tIn - q.hold) / q.tOut;
      const dx = (q.i + 0.5) / L * 2 - 1, dy = (q.j + 0.5) / L * 2 - 1;
      const rr = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 1.02);
      const al = q.alfa * aV * (1 - rr * rr);
      if (al <= 0.012) continue;
      fx.globalAlpha = al;
      fx.fillStyle = 'rgb(' + q.col[0] + ',' + q.col[1] + ',' + q.col[2] + ')';
      fx.fillRect(q.i * pw + 1.5, q.j * pw + 1.5, pw - 3, pw - 3);
    }
    fx.globalAlpha = 1;
    // — trazos: la ESTELA dibujada (origen → cabeza) + cabeza brillante —
    fx.lineCap = 'round';
    for (let k = S.trazos.length - 1; k >= 0; k--) {
      const q = S.trazos[k];
      q.t += dt;
      const corriendo = q.head !== (q.dir > 0 ? L : 0);
      if (corriendo) {
        q.head += q.vel * q.dir * dt;
        if (q.dir > 0) q.head = Math.min(L, q.head);
        else q.head = Math.max(0, q.head);
        // rellenos: la celda que acabo de cruzar puede encenderse
        const cel = Math.min(L - 1, Math.floor(q.head));
        if (cel !== q.ultima && S.lit.length < 70 && Math.random() < 0.20) {
          q.ultima = cel;
          S.lit.push({
            i: q.ax === 'x' ? cel : Math.max(0, q.ln - 1),
            j: q.ax === 'x' ? Math.max(0, q.ln - 1) : cel,
            t: 0, tIn: 0.3 + Math.random() * 0.5, hold: 1.2 + Math.random() * 2.4,
            tOut: 0.7 + Math.random() * 1.1,
            col: S.mezcla(), alfa: 0.38 + Math.random() * 0.34,
          });
        }
      }
      const vida = q.t;                          // desde el NACIMIENTO
      const dibujo = Math.abs(q.desde - q.head) / q.vel;   // s de trazado
      const resto = vida - dibujo;               // s desde que COMPLETÓ
      if (!corriendo && resto >= S.VIDA) { S.trazos.splice(k, 1); continue; }
      // viñeta del horizonte: hacia el borde del suelo se disuelve
      const cn = q.ln / L * 2 - 1;
      const fVi = 1 - Math.min(1, Math.abs(cn) / 1.02) ** 2;
      // alpha: 0,50 mientras corre y aguanta; fundido final de 0,9 s
      let al = 0.50 * fVi;
      if (!corriendo && resto > S.VIDA - 0.9) {
        al *= Math.max(0, (S.VIDA - resto) / 0.9);
      }
      if (al <= 0.012) continue;
      const hx = q.ax === 'x' ? q.head * pw : q.ln * pw;
      const hy = q.ax === 'x' ? q.ln * pw : q.head * pw;
      const ox = q.ax === 'x' ? q.desde * pw : q.ln * pw;
      const oy = q.ax === 'x' ? q.ln * pw : q.desde * pw;
      // la ESTELA = la línea fina de la trama (0,8 px ≈ 5 cm reales)
      fx.globalAlpha = al;
      fx.strokeStyle = 'rgba(' + q.col[0] + ',' + q.col[1] + ',' + q.col[2] + ',0.9)';
      fx.lineWidth = 0.8;
      fx.beginPath();
      fx.moveTo(ox, oy);
      fx.lineTo(hx, hy);
      fx.stroke();
      // la CABEZA: el destello que viaja (aditivo, blanco-azul)
      if (corriendo) {
        fx.globalCompositeOperation = 'lighter';
        fx.globalAlpha = Math.min(1, al * 2.1);
        fx.fillStyle = '#bfe0ff';
        fx.beginPath();
        fx.arc(hx, hy, 1.6, 0, Math.PI * 2);
        fx.fill();
        fx.globalCompositeOperation = 'source-over';
      }
    }
    fx.globalAlpha = 1;
    S.tex.needsUpdate = true;
    S.sucio = vivoSuelo;   // r257 · FLUID4 · el último que muere deja el
                           // lienzo limpio y luego el suelo no cuesta nada
    }
  }
  // — cometas: cruce lejano cada tanto; el halo azul queda tras la cabeza —
  for (const c of A.cometas) {
    if (!c.on) {
      c.prox -= dt;
      if (c.prox <= 0) {
        c.on = true;
        c.t = 0;
        c.dur = 5.5 + Math.random() * 3.5;
        const lado = Math.random() < 0.5 ? -1 : 1;
        c.p.set(lado * 30, 7 + Math.random() * 9, -22 - Math.random() * 16);
        c.q.set(-lado * 60, -1.5 - Math.random() * 2, (Math.random() - 0.5) * 6);
        c.head.visible = c.halo.visible = true;
      }
      continue;
    }
    c.t += dt;
    const k = c.t / c.dur;
    if (k >= 1) {
      c.on = false;
      c.prox = 4 + Math.random() * 8;
      c.head.visible = c.halo.visible = false;
      continue;
    }
    c.head.position.set(c.p.x + c.q.x * k, c.p.y + c.q.y * k, c.p.z + c.q.z * k);
    c.halo.position.copy(c.head.position);
    c.halo.position.x -= Math.sign(c.q.x) * 0.9;   // el halo, tras la cabeza
    const fade = Math.sin(Math.min(1, k) * Math.PI);
    c.head.material.opacity = 0.95 * fade;
    c.halo.material.opacity = 0.5 * fade;
  }
  // — r45 · LA CONSTELACIÓN DE PALAS: un bolígrafo de luz traza en el
  //  cielo el contorno de palas.png (34 polilíneas r47 del arte NUEVO
  //  del dueño — logo CRAZY PING PONG macizo trazado a contorno; la r45
  //  encadenadas como pluma humana): nace en un punto, va perfilando las
  //  líneas con el glow del búho hasta completarlo, aguanta, se funde y
  //  unos segundos más tarde nace en OTRO lugar al azar de la bóveda —
  //  como una constelación, muy sutil. Lienzo vivo SÓLO durante el
  //  trazado; sostén y fundido viven de la opacity del material. —
  const CN = A.conste && A.conste.userData.conste;
  if (CN) {
    CN.t -= dt;
    if (CN.estado === 'espera') {
      if (CN.t <= 0) {
        // nace en OTRO lugar: azimut amplio alrededor del frente, altura
        // 18°..47°, escala y giro en plano al azar (constelación viva)
        const az = (Math.random() - 0.5) * 3.1;
        const el = 0.32 + Math.random() * 0.52;
        const rr = 45;
        A.conste.position.set(
          Math.sin(az) * Math.cos(el) * rr,
          Math.sin(el) * rr,
          -Math.cos(az) * Math.cos(el) * rr);
        A.conste.lookAt(0, 1.55, 0);
        A.conste.rotateZ((Math.random() - 0.5) * 1.0);
        A.conste.scale.setScalar(0.85 + Math.random() * 0.5);
        CN.cv.getContext('2d').clearRect(0, 0, 512, 384);
        CN.tex.needsUpdate = true;
        CN.estado = 'trazo';
        CN.prog = 0;
        A.conste.visible = true;
        A.conste.material.opacity = CN.opMax;
      }
    } else if (CN.estado === 'trazo') {
      CN.prog += dt * (CN.total / 7.2);   // el dibujo completo en ~7,2 s
      const cx = CN.cv.getContext('2d');
      cx.clearRect(0, 0, 512, 384);
      cx.lineCap = 'round';
      cx.lineJoin = 'round';
      let punta = null;
      for (const tr of CN.trazos) {
        if (tr.ini >= CN.prog) break;
        const frac = Math.min(1, (CN.prog - tr.ini) / tr.len);
        if (frac <= 0) break;
        // — hasta dónde llega la pluma EN ESTE trazo —
        const objetivo = frac * tr.len;
        let k = 1;
        while (k < tr.cum.length && tr.cum[k] < objetivo) k++;
        if (k >= tr.pts.length) k = tr.pts.length - 1;
        const l0 = tr.cum[k - 1], l1 = tr.cum[k];
        const fSeg = l1 > l0 ? (objetivo - l0) / (l1 - l0) : 0;
        const px = tr.pts[k - 1].x + (tr.pts[k].x - tr.pts[k - 1].x) * fSeg;
        const py = tr.pts[k - 1].y + (tr.pts[k].y - tr.pts[k - 1].y) * fSeg;
        // — el trazo VISIBLE con las tres pasadas del búho —
        for (const pa of CN.pasadas) {
          cx.shadowColor = pa.col;
          cx.shadowBlur = pa.blur;
          cx.strokeStyle = pa.col;
          cx.lineWidth = pa.lw;
          cx.beginPath();
          cx.moveTo(tr.pts[0].x, tr.pts[0].y);
          for (let i = 1; i < k; i++) cx.lineTo(tr.pts[i].x, tr.pts[i].y);
          cx.lineTo(px, py);
          cx.stroke();
        }
        cx.shadowBlur = 0;
        punta = { x: px, y: py };   // la pluma se queda en el trazo vivo
        if (frac < 1) break;
      }
      // — la punta del bolígrafo: chispa aditiva blanco-azul —
      if (punta) {
        cx.globalCompositeOperation = 'lighter';
        cx.shadowColor = 'rgba(150,215,255,0.95)';
        cx.shadowBlur = 9;
        cx.fillStyle = '#eaf6ff';
        cx.beginPath();
        cx.arc(punta.x, punta.y, 2.6, 0, Math.PI * 2);
        cx.fill();
        cx.shadowBlur = 0;
        cx.globalCompositeOperation = 'source-over';
      }
      CN.tex.needsUpdate = true;
      if (CN.prog >= CN.total) { CN.estado = 'sosten'; CN.t = 2.4; }
    } else if (CN.estado === 'sosten') {
      if (CN.t <= 0) { CN.estado = 'fundido'; CN.t = 2.3; }
    } else if (CN.estado === 'fundido') {
      A.conste.material.opacity = CN.opMax * Math.max(0, CN.t / 2.3);
      if (CN.t <= 0) {
        A.conste.visible = false;
        CN.cv.getContext('2d').clearRect(0, 0, 512, 384);
        CN.tex.needsUpdate = true;
        CN.estado = 'espera';
        // «unos segundos más tarde… cada 10 segundos o algo más»
        CN.t = 3.5 + Math.random() * 4.5;
      }
    }
  }
  // — búho: flote + yaw vivo + ojos latiendo (más presente que en el hall) —
  const B = A.buho;
  B.mesh.position.y = 2.28 + Math.sin(now * 0.7) * 0.05;
  B.mesh.rotation.y = Math.sin(now * 0.4) * 0.06;
  if (B.glints.length === 2) {
    // r41 · HALO EN LOS OJOS que OSCILA de AZUL a ROJO (y de vuelta —
    // petición del dueño): el color del destello viaja la banda azul
    // búho ↔ rojo bloqueo con un seno lento y el halo RESPIRA con la
    // misma fase (escala del sprite).
    const tO = 0.5 + 0.5 * Math.sin(now * 1.5);
    _arcoOjoT.copy(_ARCO_OJO_A).lerp(_ARCO_OJO_B, tO);
    B.glints[0].material.color.copy(_arcoOjoT);
    _arcoOjoT.copy(_ARCO_OJO_A).lerp(_ARCO_OJO_B, Math.min(1, tO + 0.07));
    B.glints[1].material.color.copy(_arcoOjoT);
    B.glints[0].material.opacity = 0.5 + Math.sin(now * 2.4) * 0.22;
    B.glints[1].material.opacity = 0.5 + Math.sin(now * 2.4 + 2.1) * 0.22;
    const scO = 0.115 + tO * 0.05;
    B.glints[0].scale.setScalar(scO);
    B.glints[1].scale.setScalar(scO * 1.03);
  }
  const tgtB = B.hover ? 1.1 : 1.0;
  const curB = B.mesh.scale.x || 1;
  B.mesh.scale.setScalar(curB + (tgtB - curB) * Math.min(1, dt * 10));
  // — r43 · EL LETRERO «Salir/Exit»: se funde con el hover del búho
  //  (aparece al apuntarlo, se retira al apartar la mano) con un leve
  //  ascenso al entrar — la misma respuesta viva que las flechas. —
  const SA = A.salir;
  if (SA) {
    SA.op += ((B.hover ? 1 : 0) - SA.op) * Math.min(1, dt * 9);
    if (SA.op < 0.015) {
      if (SA.mesh.visible) { SA.mesh.visible = false; SA.halo.visible = false; }
      SA.op = 0;
    } else {
      SA.mesh.visible = true;
      SA.halo.visible = true;
      SA.mesh.material.opacity = SA.op;
      SA.halo.material.opacity = 0.62 * SA.op;
      const sc = 0.94 + SA.op * 0.06;
      SA.mesh.scale.setScalar(sc);
      SA.mesh.position.y = 2.95 + SA.op * 0.045;
      SA.halo.position.y = SA.mesh.position.y;
    }
  }
  // — r41 · galería: MATERIALIZACIÓN HOLOGRÁFICA — la ficha se FORMA
  //  (bandas que viajan, disolución de motas, barrido de condensación,
  //  parpadeo de encendido y aberración que se cierra); al terminar,
  //  copia exacta y la textura duerme (coste cero en reposo). —
  if (A.pop < 1) {
    A.pop = Math.min(1, A.pop + dt * 0.92);
    A.holoSem++;
    const P = A.panel;
    arconoHoloFrame(P.holo.getContext('2d'), P.cv, A.pop, A.holoSem);
    P.tex.needsUpdate = true;
    if (A.pop >= 1) {
      const c2 = P.holo.getContext('2d');
      c2.clearRect(0, 0, P.holo.width, P.holo.height);
      c2.drawImage(P.cv, 0, 0);
      P.tex.needsUpdate = true;
    }
    const e = 1 + Math.sin(A.pop * Math.PI) * 0.045;   // leve respiración
    P.mesh.scale.setScalar((0.945 + A.pop * 0.055) * e);
  }
  // — r41 · candado flotante: HALO ROJO pulsante (bloqueo vivo y claro) —
  const CD = A.candado;
  if (CD && CD.grupo.visible) {
    const pC = 0.5 + 0.5 * Math.sin(now * 3.2);
    CD.halo.scale.setScalar(0.24 + pC * 0.13);
    CD.halo.material.opacity = 0.34 + pC * 0.5;
  }
  // — flechas: hover agranda, y el glow late suave —
  for (const k of ['L', 'R']) {
    const F = A.flechas[k];
    const tgt = F.hover ? 1.22 : 1.0;
    const cur = F.mesh.scale.x || 1;
    F.mesh.scale.setScalar(cur + (tgt - cur) * Math.min(1, dt * 12));
  }
}

export function createChampRoom(game) {
  let builtFor = null;        // activeId del set construido ('' = sala limpia)
  let set = null;             // { cfg, texs, disposables }
  let variantTint = 0xffffff; // teñido multiplicativo de la variante activa
  const loader = new THREE.TextureLoader();
  let maxAniso = 4;
  try { maxAniso = game.renderer.capabilities.getMaxAnisotropy(); } catch { /* */ }
  const WALL_MAP = ['left', 'right', 'back', 'front'];   // = orden de wallMats
  const KEYS = ['floor', 'ceil', 'left', 'right', 'back', 'front'];

  /* v3.6.29 · ARTE POR DEFECTO DEL PARTIDO (ronda 37, FASE 31) — el
   * escenario del PARTIDO (Match) viste SIEMPRE las seis caras con el
   * arte del artista (assets/partido/, dimensiones canónicas de
   * createRoom: frente/fondo 6,10×2,85 · laterales 7,90×2,85 · suelo y
   * techo 6,10×7,90 — mapeo 1:1 sin distorsión). PETICIÓN EXPRÉS del
   * dueño: las paredes IZQUIERDA y DERECHA comparten imagen
   * (izquierda.jpg — UNA sola carga, DOS materiales). El campeonato
   * activo con «room» propio GANA clave a clave; las claves que falte
   * visten el arte del partido. Carga a prueba de fallos: sin imagen
   * (file://), ese plano conserva su color del tema y el juego SIGUE. */
  const defaultTexs = {};
  const applyDefaultTex = (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  };
  for (const k2 of ['floor', 'ceil', 'back', 'front']) {
    const f = { floor: 'suelo', ceil: 'techo', back: 'fondo', front: 'frente' }[k2];
    loader.load('assets/partido/' + f + '.jpg', (tex) => {
      try { defaultTexs[k2] = applyDefaultTex(tex); } catch { /* */ }
    }, undefined, () => { /* file:// o arte ausente: color del tema */ });
  }
  // izquierda.jpg UNA SOLA carga para las DOS paredes laterales
  loader.load('assets/partido/izquierda.jpg', (tex) => {
    try {
      applyDefaultTex(tex);
      defaultTexs.left = tex;
      defaultTexs.right = tex;   // MISMA imagen en ambas laterales
    } catch { /* */ }
  }, undefined, () => { /* */ });

  /* r38 (v3.6.134) · EL ARTE DEL SALÓN DE LA PARTIDA — tercera fuente de
   * la cadena: campeonato → SALÓN DEL ANFITRIÓN → arte por defecto.
   * Petición del dueño: «las partidas se realizan en el hall que tenga
   * configurado el anfitrión, tanto para las modalidades contra la IA como
   * en el modo multijugador». Las salas de campeonato (las 5 traen room)
   * conservan SU identidad (champTex gana); fuera de campeonato la cancha
   * viste las 6 fichas del salón (mismos nombres/proporciones: la caja es
   * LA MISMA — patrón createHall). game.hallBasePartido() resuelve QUÉ
   * salón manda (local = el tuyo; online invitado = el del anfitrión
   * viajado en hp.hv/hallv); carga perezosa + a prueba de fallos: si una
   * ficha no llega, ese plano cae a la fuente siguiente y el juego SIGUE. */
  let hallSet = null;        // { base, texs, disposables }
  let hallBuiltFor = null;   // base construida ('' = sin salón → nada)
  const HALL_FICHAS = {
    floor: 'suelo.jpg', ceil: 'techo.jpg', left: 'izquierda.jpg',
    right: 'derecha.jpg', back: 'fondo.jpg', front: 'frente.jpg',
  };
  /** Construye (carga perezosa) el vestido del salón «base» ('' = quita). */
  function buildHallFor(base) {
    if (hallSet) {
      for (const d of hallSet.disposables) { try { d.dispose(); } catch { /* */ } }
      hallSet = null;
    }
    hallBuiltFor = base;
    if (!base) return;                        // sin salón: cadena sin él
    const mine = { base, texs: {}, disposables: [] };
    hallSet = mine;
    for (const key of KEYS) {
      loader.load(base + HALL_FICHAS[key], (tex) => {
        if (hallSet !== mine) { try { tex.dispose(); } catch { /* */ } return; }
        try {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          mine.texs[key] = tex;
          mine.disposables.push(tex);
        } catch { /* el arte NUNCA rompe el juego */ }
      }, undefined, () => { /* file:// o arte ausente: fuente siguiente */ });
    }
  }

  const ud = () => (game.roomGroup ? game.roomGroup.userData : null);

  /** Quita mapas y colores forzados y re-aplica el tema del jugador. */
  function clearRoom() {
    const U = ud();
    if (U) {
      const mats = [];
      if (U.floorMat) mats.push(U.floorMat);
      if (U.ceilMat) mats.push(U.ceilMat);
      if (U.wallMats) mats.push(...U.wallMats);
      for (const m of mats) {
        if (m && m.map) { m.map = null; m.needsUpdate = true; }
      }
    }
    variantTint = 0xffffff;
    if (U) { try { game.applyTheme(game.theme); } catch { /* */ } }
  }

  function disposeSet() {
    clearRoom();
    if (set) for (const d of set.disposables) { try { d.dispose(); } catch { /* */ } }
    set = null;
  }

  /** Construye (con carga perezosa) el decorado del campeonato «id». */
  function buildFor(id) {
    disposeSet();
    builtFor = id;
    const mod = id ? game.champs.moduleIfLoaded(id) : null;
    const cfg = (mod && mod.room) ? mod.room : null;
    if (!cfg) return;                        // campeonato sin «room»: sala clásica
    const base = 'championships/' + id + '/';
    const mine = { cfg, texs: {}, disposables: [] };
    set = mine;
    for (const key of KEYS) {
      const file = cfg[key];
      if (!file) continue;
      loader.load(base + file, (tex) => {
        if (set !== mine) { try { tex.dispose(); } catch { /* */ } return; }  // set ya sustituido
        try {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          mine.texs[key] = tex;
          mine.disposables.push(tex);
        } catch { /* el decorado NUNCA rompe el juego */ }
      }, undefined, () => { /* file:// o arte ausente: ese plano queda con su color */ });
    }
  }

  /** Mood por etapa (módulo): teñido multiplicativo + arte alternativo. */
  function useVariant(key) {
    let tint = 0xffffff;
    try {
      const v = (set && set.cfg && set.cfg.variants && set.cfg.variants[key]) || null;
      if (v && v.tint) tint = v.tint;
    } catch { /* */ }
    variantTint = tint;
  }

  /** Refuerzo por frame (barato e idempotente): mapas + blanco/tinte + */
  /** complementos de la sala clásica ocultos mientras haya arte. v3.6.29:
   *  el arte EFECTIVO por cara es el del campeonato activo (si trae) o el
   *  arte por defecto del partido — la cancha nunca vuelve a estar desnuda.
   *  r38: y ENTRE el campeonato y el por defecto, el SALÓN DEL ANFITRIÓN
   *  (la partida se disputa en su hall — fuera de campeonato). */
  function update() {
    const activeId = (game.champs && game.champs.activeId) || '';
    if (activeId !== builtFor) buildFor(activeId);
    const U = ud();
    if (!U) return;
    // r38 · el salón de la partida SOLO fuera de campeonato (la mesa
    // ocupada por un torneo manda: su decorado no se mezcla con el hall).
    let enSalon = false;
    try { enSalon = !(game.mesaOcupada && game.mesaOcupada()); } catch { /* */ }
    let hb = '';
    try {
      hb = (enSalon && typeof game.hallBasePartido === 'function')
        ? (game.hallBasePartido() || '') : '';
    } catch { /* */ }
    if (hb !== hallBuiltFor) buildHallFor(hb);
    const champTex = (k) => (set && set.texs[k]) || null;
    const hallTex = (k) => (hallSet && hallSet.texs[k]) || null;
    const eff = (k) => champTex(k) || hallTex(k) || defaultTexs[k] || null;
    const anyArt = KEYS.some(eff);
    if (anyArt) {
      const tint = variantTint;
      if (U.floorMat) {
        const t2 = eff('floor');
        if (t2 && U.floorMat.map !== t2) {
          U.floorMat.map = t2; U.floorMat.needsUpdate = true;
        }
        if (t2) U.floorMat.color.set(champTex('floor') ? tint : 0xffffff);
      }
      if (U.ceilMat) {
        const t2 = eff('ceil');
        if (t2 && U.ceilMat.map !== t2) {
          U.ceilMat.map = t2; U.ceilMat.needsUpdate = true;
        }
        if (t2) U.ceilMat.color.set(champTex('ceil') ? tint : 0xffffff);
      }
      const wm = U.wallMats || [];
      for (let i = 0; i < wm.length && i < 4; i++) {
        const m = wm[i];
        if (!m) continue;
        const t2 = eff(WALL_MAP[i]);
        if (t2 && m.map !== t2) { m.map = t2; m.needsUpdate = true; }
        if (t2) m.color.set(champTex(WALL_MAP[i]) ? tint : 0xffffff);
      }
      // complementos del núcleo que chocarían con el arte:
      if (U.grid) U.grid.visible = !eff('floor');
      if (U.panels) for (const p of U.panels) p.visible = !eff('ceil');
      if (U.strips) for (const s of U.strips) s.visible = !(eff('left') || eff('right'));
    } else {
      // sin NINGÚN arte (file:// sin assets): la sala clásica de siempre
      if (U.grid) U.grid.visible = true;
      if (U.panels) for (const p of U.panels) p.visible = true;
      if (U.strips) for (const s of U.strips) s.visible = true;
    }
  }

  return {
    /** Campeonato del decorado construido ('' = sala sin arte). */
    get builtFor() { return builtFor || ''; },
    /** Claves de arte ya cargadas del set activo (lectura en tests). */
    get loadedKeys() { return set ? Object.keys(set.texs) : []; },
    /** v3.6.29: claves del arte POR DEFECTO del partido ya cargadas. */
    get defaultKeys() { return Object.keys(defaultTexs); },
    useVariant,
    update,
  };
}

export function createBounceMarkers() {
  const pool = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.02, 0.036, 20),
      new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.userData.t = 1;
    m.visible = false;
    m.renderOrder = 3;
    pool.push(m);
  }
  return pool;
}

/* ======================================================================
 *  r168 · MARCADOR NUEVO (encargo del dueño): el panel de TODAS las
 *  partidas se viste con el arte marcador.png (2048×512). Jugador a la
 *  IZQUIERDA (marco+avatar en el hueco del arte, nombre y bandera,
 *  puntos debajo), SETS y TEMPORIZADOR de partida en el centro, RIVAL a
 *  la derecha: contra la máquina marco básico+avatar ROBOT; en
 *  multijugador el marco, avatar, nombre y bandera del humano, que viajan
 *  como parámetros compartidos en el hello2 (hallProfile/onPeerHall,
 *  campos pv/av/mc/nm). La banda inferior muestra los mensajes del juego
 *  (rules.message). Los pintadores de bandera/avatar/marco viven aquí
 *  (única copia; los métodos del núcleo delegan).
 *  ====================================================================== */

/** BANDERA simplificada (franjas + un extra) — cero descargas: los emoji
 *  de bandera NO renderizan en el navegador de Quest 3 (auditado). */
export function sbDibujaBandera(c, x, y, w, h, paisId) {
  const p = paisDe(paisId);
  if (!p) return;   // sin país (Internacional) → sin miniatura
  const f = p.f || {};
  const cols = Array.isArray(f.c) && f.c.length ? f.c : ['#5f7183'];
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (f.t === 'v') {
    const bw = w / cols.length;
    cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(x + i * bw, y, bw + 0.5, h); });
  } else {
    const bh = h / cols.length;
    cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(x, y + i * bh, w, bh + 0.5); });
  }
  if (f.x && f.x.col) {
    c.fillStyle = f.x.col;
    if (f.x.k === 'circ') {
      c.beginPath(); c.arc(x + w / 2, y + h / 2, h * 0.24, 0, Math.PI * 2); c.fill();
    } else if (f.x.k === 'sq') {
      c.fillRect(x, y, w * 0.42, h * 0.54);
    } else if (f.x.k === 'cruz') {
      const ex = w * 0.17, ey = h * 0.26;
      c.fillRect(x + w / 2 - ex / 2, y, ex, h);
      c.fillRect(x, y + h / 2 - ey / 2, w, ey);
    }
  }
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.lineWidth = 1.5;
  c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

/** r174 · ARTE DEL DUEÑO (am.zip): caché de imágenes de avatares
 *  (Avatares/bN.png) y marcos (Marcos/mN.png). Carga PEREZOSA al primer
 *  uso; mientras llega, los pintadores usan el respaldo procedural y al
 *  cargar dan un toque de repintado al menú si está abierto. */
const ARTE_CACHE = {};
const ARTE_RUTA = {
  avatar: 'assets/ui/Avatares/',
  marco: 'assets/ui/Marcos/',
};
function arteImagen(tipo, id) {
  const clave = tipo + ':' + id;
  if (ARTE_CACHE[clave] !== undefined) return ARTE_CACHE[clave];
  ARTE_CACHE[clave] = null;   // pendiente de cargar
  const def = tipo === 'avatar' ? avatarDe(id) : marcoDe(id);
  if (!def || !def.img) return null;
  const im = new Image();
  im.onload = () => {
    ARTE_CACHE[clave] = im;
    if (tipo === 'marco') {   // r175 · hueco interior MEDIDO del anillo:
      try {                   // radio (de 8 rayos, mediana) / semilado —
        const lado = im.naturalWidth || 512;   // para encajar el busto
        const mc = document.createElement('canvas');
        mc.width = lado; mc.height = lado;
        const mx = mc.getContext('2d', { willReadFrequently: true });
        if (mx) {
          mx.drawImage(im, 0, 0, lado, lado);
          const dat = mx.getImageData(0, 0, lado, lado).data;
          const rads = [];
          for (const rayo of [[1, 0], [0, 1], [-1, 0], [0, -1],
            [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71]]) {
            for (let rr = 2; rr < lado / 2; rr++) {
              const x = ((lado / 2) + rayo[0] * rr) | 0;
              const y = ((lado / 2) + rayo[1] * rr) | 0;
              if (dat[(y * lado + x) * 4 + 3] > 40) { rads.push(rr); break; }
            }
          }
          rads.sort((a, b) => a - b);
          if (rads.length) im.__hueco = rads[rads.length >> 1] / (lado / 2);
          if (im.__hueco) {   // gancho QA (probe r175 · encaje avatar→marco)
            window.__PP_HUECOS = window.__PP_HUECOS || {};
            window.__PP_HUECOS[def.id] = im.__hueco;
          }
        }
      } catch (e) { /* el arte nunca rompe */ }
    } else if (tipo === 'avatar') {   // AVT4 · busto MEDIDO del arte (8
      try {                           // rayos, mediana) / semilado — junto
        const lado = im.naturalWidth || 512;   // al hueco del marco, ancla
        const mc = document.createElement('canvas');   // el encaje al
        mc.width = lado; mc.height = lado;             // círculo del arte
        const mx = mc.getContext('2d', { willReadFrequently: true });
        if (mx) {
          mx.drawImage(im, 0, 0, lado, lado);
          const dat = mx.getImageData(0, 0, lado, lado).data;
          const rads = [];   // AVT4b · la medalla del avatar es un DISCO
          for (const rayo of [[1, 0], [0, 1], [-1, 0],   // relleno (alfa
            [0, -1], [0.71, 0.71], [-0.71, 0.71],        // 255 en el centro):
            [0.71, -0.71], [-0.71, -0.71]]) {            // el radio útil es
            let ultimo = 0;   // la ÚLTIMA opacidad de cada rayo — la 1ª
            for (let rr = 2; rr < lado / 2; rr++) {   // siempre pega en el
              const x = ((lado / 2) + rayo[0] * rr) | 0;   // centro del disco
              const y = ((lado / 2) + rayo[1] * rr) | 0;   // y daba busto
              if (dat[(y * lado + x) * 4 + 3] > 40) ultimo = rr;   // ~0.008
            }   // → radio gigante → rectángulo tapándolo todo (AVT4b)
            if (ultimo) rads.push(ultimo);
          }
          rads.sort((a, b) => a - b);
          if (rads.length) im.__busto = rads[rads.length >> 1] / (lado / 2);
          if (im.__busto) {   // gancho QA (probe AVT4 · ancla al círculo)
            window.__PP_BUSTOS = window.__PP_BUSTOS || {};
            window.__PP_BUSTOS[def.id] = im.__busto;
          }
        }
      } catch (e) { /* el arte nunca rompe */ }
    }
    try {   // r174 · repintado inmediato del menú/perfil si está abierto
      const g = window.__PP_GAME;
      if (g && g.menuOpen && typeof g.drawMenu === 'function') g.drawMenu();
      if (g && typeof g._sbRepinta === 'function') g._sbRepinta();
    } catch (e) { /* el arte nunca rompe */ }
  };
  im.src = ARTE_RUTA[tipo] + def.img;
  return null;
}

/** r174 · AVATAR del dueño: el busto bN.png (circular, 512×512 con el
 *  contenido en ~52-460) encaja a la medida del anillo; el busto
 *  geométrico queda de respaldo para el instante en que la imagen
 *  todavía está llegando (y para ids sin arte). */
export function sbDibujaAvatar(c, cx, cy, r, avId) {
  const im = arteImagen('avatar', avId);
  if (im) {
    c.save();
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip();
    const s = r * 2.56;   // 512/400 · el busto llena el círculo de 2r
    c.drawImage(im, cx - s / 2, cy - s / 2, s, s);
    c.restore();
    return;
  }
  const a = avatarDe(avId);
  const f = (a && a.f) || {};
  const U = r / 30;
  c.save();
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip();
  c.fillStyle = f.bg || '#1c2733';
  c.fillRect(cx - r, cy - r, r * 2, r * 2);
  const c1 = f.c1 || '#0f1720', c2 = f.c2 || '#ffffff';
  const disco = (col, dx, dy, rr2) => {
    c.fillStyle = col; c.beginPath();
    c.arc(cx + dx * U, cy + dy * U, rr2 * U, 0, Math.PI * 2); c.fill();
  };
  const cuerpo = (col) => {   // hombros en la base del círculo
    c.fillStyle = col; c.beginPath();
    c.arc(cx, cy + r * 0.85, r * 0.66, Math.PI, 0); c.fill();
  };
  const ojo = (dx, dy, col, rr2) => disco(col || '#10131a', dx, dy, rr2 || 2.4);
  const tri = (col, pts) => {
    c.fillStyle = col; c.beginPath();
    c.moveTo(cx + pts[0][0] * U, cy + pts[0][1] * U);
    for (let i = 1; i < pts.length; i++) c.lineTo(cx + pts[i][0] * U, cy + pts[i][1] * U);
    c.closePath(); c.fill();
  };
  switch (f.tipo) {
    case 'gato':
      cuerpo(c1); disco(c1, 0, -10, 13);
      tri(c1, [[-11, -17], [-8, -30], [-3, -20]]); tri(c1, [[11, -17], [8, -30], [3, -20]]);
      ojo(-4, -13, c2, 2.2); ojo(4, -13, c2, 2.2);
      tri(c2, [[-2, -8], [2, -8], [0, -5]]);
      break;
    case 'panda':
      cuerpo(c2); disco(c2, 0, -10, 13);
      disco(c1, -9, -20, 5); disco(c1, 9, -20, 5);
      ojo(-4, -11, '#10131a', 3.2); ojo(4, -11, '#10131a', 3.2);
      ojo(0, -4, '#10131a', 2.2);
      break;
    case 'mono':
      cuerpo(c1); disco(c1, 0, -10, 13);
      disco(c1, -12, -20, 5.5); disco(c1, 12, -20, 5.5);
      disco(c2, 0, -9, 8);
      ojo(-3, -12, '#10131a', 2); ojo(3, -12, '#10131a', 2);
      break;
    case 'zorro':
      cuerpo(c1); disco(c1, 0, -10, 13);
      tri(c1, [[-12, -15], [-9, -30], [-2, -19]]); tri(c1, [[12, -15], [9, -30], [2, -19]]);
      tri(c2, [[0, -6], [-3.5, -11], [3.5, -11]]);
      ojo(-4.5, -14, '#10131a', 2); ojo(4.5, -14, '#10131a', 2);
      break;
    case 'robot':
      cuerpo(c1); c.fillStyle = c1;
      c.fillRect(cx - 11 * U, cy - 24 * U, 22 * U, 24 * U);
      c.fillStyle = c2; c.fillRect(cx - 7 * U, cy - 20 * U, 14 * U, 6 * U);
      ojo(-4, -12, c2, 2.6); ojo(4, -12, c2, 2.6);
      c.fillStyle = c2; c.fillRect(cx - 1.5 * U, cy - 33 * U, 3 * U, 6 * U);
      disco(c2, 0, -34, 2.6);
      break;
    case 'leon':
      cuerpo(c1);
      disco(c2, 0, -10, 16);           // melena
      disco(c1, 0, -10, 11);           // cara
      ojo(-4, -13, '#10131a', 2); ojo(4, -13, '#10131a', 2);
      tri(c1, [[0, -4], [-3, -8], [3, -8]]);
      break;
    case 'tigre':
      cuerpo(c1); disco(c1, 0, -10, 13);
      tri(c1, [[-11, -18], [-8, -27], [-4, -20]]); tri(c1, [[11, -18], [8, -27], [4, -20]]);
      c.fillStyle = c2;
      c.fillRect(cx - 9 * U, cy - 16 * U, 4 * U, 2 * U);
      c.fillRect(cx + 5 * U, cy - 16 * U, 4 * U, 2 * U);
      ojo(-4, -13, '#10131a', 2); ojo(4, -13, '#10131a', 2);
      break;
    case 'ninja':
      cuerpo(c1); disco(c1, 0, -10, 13);
      c.fillStyle = c2;                 // banda
      c.fillRect(cx - 13 * U, cy - 15 * U, 26 * U, 5 * U);
      ojo(-4, -10, '#e8ecf2', 2.2); ojo(4, -10, '#e8ecf2', 2.2);
      break;
    case 'astro':
      cuerpo(c2); disco(c2, 0, -10, 15);  // casco
      disco('#0e1a2e', 0, -10, 11);       // visor
      disco('#7fd0ff', -4, -12, 2.2); disco('#7fd0ff', 4, -12, 2.2);
      break;
    case 'fantasma':
      c.fillStyle = c1;
      c.beginPath();
      c.arc(cx, cy - 6 * U, 14 * U, Math.PI, 0);
      c.lineTo(cx + 14 * U, cy + 18 * U);
      for (let i = 0; i < 4; i++) c.arc(cx + (14 - 7 * i) * U, cy + 18 * U, 3.5 * U, 0, Math.PI, i % 2 === 1);
      c.lineTo(cx - 14 * U, cy - 6 * U);
      c.fill();
      ojo(-5, -10, '#10131a', 2.8); ojo(5, -10, '#10131a', 2.8);
      break;
    case 'dragon':
      cuerpo(c1); disco(c1, 0, -10, 13);
      tri(c1, [[-10, -16], [-14, -30], [-3, -21]]); tri(c1, [[10, -16], [14, -30], [3, -21]]);
      tri(c2, [[6, -2], [14, -8], [10, 2]]);   // hocico/llama
      ojo(-4, -14, c2, 2.4); ojo(4, -14, c2, 2.4);
      break;
    default:   // robot (default tras r174; saneado por avatarDe)
      cuerpo(c1); disco(c1, 0, -10, 13);
      disco(c2, 0, -4, 9);              // panza
      ojo(-4, -14, '#ffffff', 2.4); ojo(4, -14, '#ffffff', 2.4);
      tri('#ff9b43', [[-3, -9], [3, -9], [0, -4]]);
  }
  c.restore();
}

/** r175 · ENCAJE avatar→marco (encargo del dueño: el marco envuelve al
 *  avatar por FUERA — «deben encajar perfectamente», hoy solapaba de más
 *  y tapaba parte del busto): radio que debe tener el avatar para que su
 *  círculo termine EXACTAMENTE en el hueco interior del arte del marco.
 *  El anillo se dibuja a 2.06r (semilado 1.03r), así que el hueco medido
 *  (ratio sobre el semilado) vale hueco·1.03·r, con 1 % de resguardo para
 *  la bisela del borde. Sin arte (respaldo procedural) el anillo abraza
 *  justo r. */
export function sbRadioAvatarEnMarco(marcoId, r) {
  const im = arteImagen('marco', marcoId);
  if (im && im.__hueco) return r * im.__hueco * 1.03 * 0.99;
  return r;
}

/** AVT4 · LA REFERENCIA FIJA DEL DUEÑO: el círculo de neón DIBUJADO en el
 *  arte del marcador, medido con precisión de píxel. AVT4c · ARTE NUEVO
 *  (scripts/mide_marcador_nuevo.py): búsqueda fina del anillo — centros
 *  (193,172) y (1820,172), trazo medio r 122-127 → R 124 (antes, arte
 *  viejo: 113,5 en (314,184)/(1700,184)). Ambas piezas se escalan desde
 *  esa MISMA referencia: el marco para que su PERÍMETRO INTERIOR (hueco
 *  medido __hueco) caiga EXACTO en el círculo y el avatar para que su
 *  busto (medido __busto) lo llene — colocación idéntica siempre, con
 *  cualquier marco y cualquier avatar. */
export const R_CIRCULO_ARTE = 124;

/** AVT4 · radio `r` para sbDibujaMarco de modo que el hueco interior del
 *  anillo (1.03·r · __hueco) caiga sobre el círculo de referencia R. Sin
 *  arte, el anillo procedural abraza justo r (hueco ≈ r). */
export function sbRadioMarcoEnCirculo(marcoId, R) {
  const im = arteImagen('marco', marcoId);
  const r = im && im.__hueco ? R / (1.03 * im.__hueco) : R;
  // v3.11.1-AVT4 · fase 225 · T3 (dueño: «algunos marcos se siguen
  // recortando… algunos pueden no ser circulares según su diseño») —
  // la cota ALTA era 1.6·R: los marcos de hueco fino (gema 0.617,
  // campeon 0.652, imperial/sigilo/estelar…) salían con r hasta 204 px
  // y el recorte de la textura del marcador (region y 0..474 con los
  // centros a y 172 → máx ~172 px) LES CORTABA el remate superior y los
  // flancos. Medido en vivo (__PP_HUECOS, 20 marcos): el máximo que el
  // arte del marcador admite sin recorte es alcance 1.03·r ≤ 170 px
  // (top 172 · izq 173 · der 174) → cota 1.33·R. Con hueco fino el marco
  // queda algo más pequeño que el círculo pintado (el anillo del arte lo
  // abraza por detrás) — NUNCA recortado.
  return Math.min(Math.max(r, R * 0.7), R * 1.33);   // AVT4b · cota sana
}

/** AVT4 · radio `r` para sbDibujaAvatar de modo que el busto dibujado
 *  (1.28·r · __busto, recortado por el clip en r) termine EXACTO en el
 *  círculo de referencia R. Calibración base 400/512: 1.28·0.78125 = 1. */
export function sbRadioAvatarEnCirculo(avatarId, R) {
  const im = arteImagen('avatar', avatarId);
  const busto = (im && im.__busto) || 0.78125;
  const k = 1.28 * busto;          // busto dibujado = k·r (clip en r)
  const r = k <= 1 ? R / k : R;    // si el arte desborda, el clip manda
  return Math.min(Math.max(r, R * 0.7), R * 1.6);   // AVT4b · cota sana
}

/** r174 · MARCO del dueño: el anillo mN.png (512×512, interior
 *  transparente) dibujado a la medida del círculo; el anillo proceduraL
 *  queda de respaldo mientras carga (y para ids sin arte). */
export function sbDibujaMarco(c, cx, cy, r, marcoId) {
  const m = marcoDe(marcoId);
  const im = arteImagen('marco', marcoId);
  if (im) {
    const s = r * 2.06;   // 512/506 · el anillo abarca el círculo de 2r
    c.drawImage(im, cx - s / 2, cy - s / 2, s, s);
    return;
  }
  const lw = Math.max(3, (m.esp || 5) * r / 40);
  c.save();
  c.strokeStyle = m.col;
  c.lineWidth = lw;
  c.beginPath(); c.arc(cx, cy, r + lw * 0.55, 0, Math.PI * 2); c.stroke();
  if (m.id === 'campeon' || m.id === 'olimpico') {
    for (let i = 0; i < 12; i++) {
      const an = Math.PI * 2 * i / 12;
      c.fillStyle = m.col;
      c.beginPath();
      c.arc(cx + Math.cos(an) * (r + lw * 1.9), cy + Math.sin(an) * (r + lw * 1.9),
        Math.max(1.6, r / 24), 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}

/** r171/r173 · MARCADOR DE ENTRENAMIENTO (encargo del dueño): en los
 *  modos del PRO TRAINING no hay enfrentamiento — el marcador.png de
 *  partidas NO aparece y manda este panel con el arte
 *  marcador_entrenamiento.png (2048×1024). r173 ARTE NUEVO del dueño
 *  (placa PRO TRAINING, estrellas-hueco arriba a la derecha, panel
 *  limpio, moneda y «Total» horneados) + maquetación según SU
 *  referencia: modo bajo la placa · «racha / meta» GIGANTE centrado ·
 *  etiqueta RACHA·META · estado del tiro (FUERA rojo / ¡META! oro) ·
 *  Precisión bajo las estrellas · +sesión junto a la moneda y total
 *  junto al Total. Anclajes MEDIDOS del arte (r174_medidas.py):
 *  estrellas (1637/1721/1803 · y 200) · moneda centro (204,849) ·
 *  «Total» horneado x 1560-1744 con baseline 858 · banda azul oscura
 *  del panel y 780-800 (cruzaba el estado) · ruido cromático del borde
 *  del PNG en y<106, y>896 y x<118.
 *  r174 · CORRECCIONES DEL DUEÑO: el RECORTE deja fuera el ruido del
 *  perímetro ((118,104)-(1940,898) — «sigue con defectos en su
 *  perímetro»); «Junto a la línea» y Precisión MÁS BAJOS (360/342);
 *  los textos centrales MÁS SUBIDOS para que el estado quede POR
 *  ENCIMA de la banda azul (583/670/772); el total ALINEADO con el
 *  «Total» horneado (misma baseline 858 y mismo tamaño 50). */
function createScoreboardTraining() {
  const group = new THREE.Group();
  group.name = 'ppTrainMarcador';
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  // r173 · SIN PANEL NEGRO (r172) · la MITAD (4,60 → 2,30 m de ancho).
  // r174 · RECORTE AL PERÍMETRO LIMPIO (encargo del dueño: «sigue con
  // defectos en su perímetro» — el PNG trae ruido cromático fuera de los
  // biseles): caja (118,104)-(1940,898) = 1822×794, biseles dentro y
  // ruido fuera (medido en r174_medidas.py).
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.30135, 1.00259),   // recorte 1822×794 ×0,5
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  tex.repeat.set(1822 / 2048, 794 / 1024);
  tex.offset.set(118 / 2048, (1024 - 898) / 1024);
  group.add(panel);
  group.position.set(0, 1.73, DIMS.roomFrontZ + 0.9);
  group.visible = false;

  let last = '';
  let fondoOk = false;
  const fondo = new Image();
  fondo.onload = () => {
    fondoOk = true; last = '';
    // r180 · RECORTE POR EL ALFA REAL (dueño: «el marcador de
    // entrenamiento no está teniendo en cuenta el alfa para el
    // recorte»): el marco neón del PNG sobresale de la caja dura r174
    // (118,104)-(1940,898) y los 4 lados lo CORTABAN (medido: el
    // contenido alfa>8 llega a (76,76)-(2004,932)). Una sola pasada tras
    // la carga: bbox del alfa → repeat/offset de la textura y la
    // geometría del plano a la MISMA escala de píxeles de r174.
    try {
      const w2 = fondo.naturalWidth || 2048, h2 = fondo.naturalHeight || 1024;
      const cd = document.createElement('canvas');
      cd.width = w2; cd.height = h2;
      const cx2 = cd.getContext('2d');
      cx2.drawImage(fondo, 0, 0);
      const dd = cx2.getImageData(0, 0, w2, h2).data;
      let x0 = w2, y0 = h2, x1 = -1, y1 = -1;
      for (let yy = 0; yy < h2; yy++) {
        const fila = yy * w2 * 4;
        for (let xx = 0; xx < w2; xx++) {
          if (dd[fila + xx * 4 + 3] > 8) {
            if (xx < x0) x0 = xx;
            if (xx > x1) x1 = xx;
            if (yy < y0) y0 = yy;
            if (yy > y1) y1 = yy;
          }
        }
      }
      if (x1 < 0 || y1 < 0) return;
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      const K = 2.30135 / 1822;   // r174: metros por píxel del arte
      panel.geometry.dispose();
      panel.geometry = new THREE.PlaneGeometry(bw * K, bh * K);
      tex.repeat.set(bw / w2, bh / h2);
      tex.offset.set(x0 / w2, (h2 - y1 - 1) / h2);
      tex.needsUpdate = true;
      last = '';
    } catch (e) { /* canvas contaminado: queda el recorte r174 */ }
  };
  fondo.src = 'assets/ui/marcador_entrenamiento.png';
  let estOk = false;
  const estrella = new Image();
  estrella.onload = () => { estOk = true; last = ''; };
  estrella.src = 'assets/ui/estrella.png';

  const update = (d) => {
    const key = `t|${d.modo}|${d.racha}|${d.meta}|${d.prec}|${d.sesion}|` +
      `${d.total}|${d.stars}|${d.esRally ? 1 : 0}|${d.estado || ''}`;
    if (key === last) return;
    last = key;

    ctx.clearRect(0, 0, 2048, 1024);
    if (fondoOk) ctx.drawImage(fondo, 0, 0, 2048, 1024);
    else { ctx.fillStyle = '#101418'; ctx.fillRect(0, 0, 2048, 1024); }

    // r174 · los HUECOS de estrella del arte (contornos dorados, centros
    // medidos y 200) se RELLENAN con estrella.png según la precisión de
    // la ronda en curso (0-3)
    const n = Math.max(0, Math.min(3, d.stars | 0));
    for (let i = 0; i < n; i++) {
      if (!estOk) break;
      const cxS = [1637, 1721, 1803][i];
      ctx.drawImage(estrella, cxS - 43, 200 - 44, 86, 88);
    }

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    // prueba en curso: bajo la placa, alineada con su texto · r174 MÁS
    // BAJA (encargo del dueño: 323 → 360)
    ctx.fillStyle = '#cfe0f2';
    ctx.font = '700 42px Outfit, system-ui, sans-serif';
    let fs = 42;
    while (fs > 26 && ctx.measureText(d.modo || '').width > 900) {
      fs -= 2; ctx.font = '700 ' + fs + 'px Outfit, system-ui, sans-serif';
    }
    ctx.fillText(d.modo || '', 185, 360);

    // precisión: UNA LÍNEA bajo las estrellas · r174 MÁS BAJA (305 → 342)
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText((d.lPrec || '') + ' ' + (d.prec | 0) + '%', 1843, 342);
    ctx.textAlign = 'left';

    // r174 · MAQUETACIÓN SEGÚN LA REFERENCIA DEL DUEÑO: número GIGANTE
    // centrado («0 / 5»), etiqueta RACHA·META bajo él y estado del tiro —
    // el bloque SUBE (597/690/805 → 583/670/772) para que el estado quede
    // POR ENCIMA de la banda azul oscura del panel (y 780-800, que lo
    // atravesaba)
    const cxN = 1034;
    const big = (d.racha | 0) + ' / ' + (d.meta | 0);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 230px Outfit, system-ui, sans-serif';
    fs = 230;
    while (fs > 120 && ctx.measureText(big).width > 1050) {
      fs -= 10; ctx.font = '900 ' + fs + 'px Outfit, system-ui, sans-serif';
    }
    ctx.textAlign = 'center';
    ctx.fillText(big, cxN, 583);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '700 44px Outfit, system-ui, sans-serif';
    ctx.fillText((d.esRally ? d.lRally : d.lRacha) + ' · ' + (d.lMeta || ''),
      cxN, 670);
    // estado del tiro: FUERA (rojo) tras un fallo · ¡META! (oro) al lograrlo
    if (d.estado === 'fuera' || d.estado === 'logro') {
      ctx.fillStyle = d.estado === 'fuera' ? '#ff7a70' : '#ffd24f';
      ctx.font = '900 72px Outfit, system-ui, sans-serif';
      ctx.fillText(d.estado === 'fuera'
        ? (d.lFuera || 'FUERA') : (d.lLogro || '¡META!'), cxN, 772);
    }
    ctx.textAlign = 'left';

    // pie: «+sesión» junto a la moneda y total ALINEADO con el «Total»
    // horneado (misma baseline 858 y tamaño 50 — encargo del dueño)
    ctx.fillStyle = '#f2c14e';
    ctx.font = '800 52px Outfit, system-ui, sans-serif';
    ctx.fillText('+' + (d.sesion | 0), 268, 865);
    ctx.fillStyle = '#f2f4f6';
    ctx.font = '800 50px Outfit, system-ui, sans-serif';
    ctx.fillText(String(d.total | 0), 1770, 858);

    tex.needsUpdate = true;
  };

  return { group, update };
}

/* =====================================================================
 *  AVT1 · v3.9.0 · PANEL DE TELEMETRÍA PRO TRAINING
 *  ---------------------------------------------------------------------
 *  Espec del dueño (Bloque C · AVT1): un panel CLARO DENTRO de la escena
 *  (también visible en el casco, donde el DOM no llega) con los datos del
 *  último golpe del jugador: velocidad en km/h, RPM + eje/efecto del
 *  giro y margen sobre la red en cm. La textura del canvas se repinta
 *  SOLO cuando llega un evento nuevo (golpe / cruce de red) — la guarda
 *  «key === last» del marcador evita CUALQUIER redibujado por frame.
 *  El gating de visibilidad (auto/entrenamiento/partida) lo decide c12.
 *  Colocación: al pie de la red, lado derecho, girada hacia la zona del
 *  jugador — legible en escritorio y de un vistazo en XR.
 * ===================================================================== */
export function createTelemPanel() {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.3225),   // 512×192 → aspecto 8:3
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  group.add(panel);
  // pie de la red, lado derecho, mirando a la diagonal del jugador
  group.position.set(1.34, 1.06, DIMS.tableCenterZ + 0.18);
  group.rotation.y = -0.34;
  group.rotation.x = -0.05;
  group.visible = false;

  let last = '';

  /** repinta SOLO si la clave cambió (patrón marcador c08). d = datos del
   *  último golpe: { kmh, rpm, efecto, lado, margenCm, touched, has } */
  const update = (d) => {
    const key = `v1|${d.lang}|${d.kmh}|${d.rpm}|${d.efecto}|${d.lado}|` +
      `${d.margenCm === null ? 'x' : d.margenCm}|${d.touched ? 1 : 0}|${d.has ? 1 : 0}`;
    if (key === last) return;
    last = key;

    const c = ctx;
    c.clearRect(0, 0, 512, 192);
    // fondo translúcido redondeado
    c.fillStyle = 'rgba(7,11,19,0.74)';
    c.beginPath();
    if (c.roundRect) c.roundRect(6, 6, 500, 180, 16); else c.rect(6, 6, 500, 180);
    c.fill();
    c.strokeStyle = 'rgba(122,224,255,0.5)';
    c.lineWidth = 2;
    c.stroke();

    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    c.fillStyle = 'rgba(122,224,255,0.85)';
    c.font = '600 21px Outfit, system-ui, sans-serif';
    c.fillText('PRO TRAINING', 24, 40);
    c.textAlign = 'right';
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.font = '500 19px Outfit, system-ui, sans-serif';
    c.fillText(d.lang === 'en' ? 'LAST SHOT' : 'ÚLTIMO GOLPE', 488, 40);

    if (!d.has) {
      c.textAlign = 'center';
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.font = '500 26px Outfit, system-ui, sans-serif';
      c.fillText(d.lang === 'en' ? 'hit a shot to measure it'
        : 'golpea la bola para medir el tiro', 256, 112);
      tex.needsUpdate = true;
      return;
    }

    // fila 1: velocidad + RPM
    c.textAlign = 'left';
    c.fillStyle = '#ffffff';
    c.font = '700 44px Outfit, system-ui, sans-serif';
    c.fillText(String(d.kmh), 24, 96);
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.font = '600 20px Outfit, system-ui, sans-serif';
    c.fillText('km/h', 24 + (String(d.kmh).length * 26), 96);
    c.fillStyle = '#ffd257';
    c.font = '700 44px Outfit, system-ui, sans-serif';
    c.fillText(String(d.rpm), 190, 96);
    c.fillStyle = 'rgba(255,210,87,0.65)';
    c.font = '600 20px Outfit, system-ui, sans-serif';
    c.fillText('RPM', 190 + (String(d.rpm).length * 26), 96);

    // fila 1 derecha: EFECTO (etiqueta + lado del barrido)
    const efLab = d.efecto === 'top' ? (d.lang === 'en' ? 'TOPSPIN' : 'TOPSPIN')
      : d.efecto === 'back' ? 'BACKSPIN'
      : d.efecto === 'side' ? (d.lang === 'en' ? 'SIDESPIN' : 'LATERAL')
      : (d.lang === 'en' ? 'FLAT' : 'LISO');
    c.textAlign = 'right';
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.font = '600 24px Outfit, system-ui, sans-serif';
    c.fillText(efLab, 470, 92);
    if (d.efecto === 'side') {
      c.fillText(d.lado > 0 ? '\u2192' : '\u2190', 488, 92);
    } else if (d.efecto === 'top') {
      c.fillText('\u2193', 488, 92);   // se hunde (Magnus)
    } else if (d.efecto === 'back') {
      c.fillText('\u2191', 488, 92);   // flota
    }

    // fila 2: margen sobre la red (cm) + barra de color
    c.textAlign = 'left';
    c.font = '600 22px Outfit, system-ui, sans-serif';
    if (d.touched) {
      c.fillStyle = '#ff6a5f';
      c.fillText(d.lang === 'en' ? 'NET CORD' : 'TOCA LA RED', 24, 152);
    } else if (d.margenCm === null || d.margenCm === undefined) {
      c.fillStyle = 'rgba(255,255,255,0.4)';
      c.fillText(d.lang === 'en' ? 'NET: —' : 'RED: —', 24, 152);
    } else {
      const bueno = d.margenCm >= 0;
      c.fillStyle = bueno ? '#7ee787' : '#ff6a5f';
      c.fillText((d.lang === 'en' ? 'NET: +' : 'RED: +') + d.margenCm.toFixed(1) + ' cm', 24, 152);
    }
    // pista de margen: escala visual ±8 cm
    const mx = 210, mw = 240, my = 146;
    c.fillStyle = 'rgba(255,255,255,0.16)';
    c.fillRect(mx, my, mw, 8);
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.fillRect(mx + mw / 2 - 1, my - 4, 2, 16);
    if (!d.touched && d.margenCm !== null && d.margenCm !== undefined) {
      const f = Math.max(-1, Math.min(1, d.margenCm / 8));
      c.fillStyle = d.margenCm >= 0 ? '#7ee787' : '#ff6a5f';
      c.fillRect(mx + mw / 2 + (f >= 0 ? 0 : f * mw / 2), my - 2,
        Math.abs(f) * mw / 2 || 2, 12);
    }
    tex.needsUpdate = true;
  };

  return { group, update };
}

export function createScoreboard() {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  // r172 · SIN PANEL NEGRO y arte recortado al contenido real vía
  // offset/repeat de textura, sin re-muestrear el arte ni tocar el pintador.
  // r181 · ×1,42 sobre el original (2,99 m de ancho), centro y 2,08.
  // AVT4c · ARTE NUEVO del dueño («el marcador definitivamente debe ser
  // algo más grande»): marcador.png 2048×512 rediseñado — contenido
  // (59,41)-(1957,466) = 1898×425 con los CÍRCULOS DE NEÓN GRANDES en los
  // extremos exteriores de las placas. La región visible se EXPANDE a la
  // unión del contenido ∪ los discos de avatar+marco CON MARGEN — el dueño:
  // «los avatares y marcos no deben quedar recortados por el marcador,
  // estarán ligeramente superpuestos a este» — el marco dibujado llega a
  // 1.33·R (164 px) y sobresale ~35 px por encima del plato y ~30 px hacia
  // fuera (antes el crop r172 en x≥176/y≥41 los RECORTABA — captura del
  // dueño). Región (20,0)-(1994,474) = 1974×474 px → plano 3,541×0,850 m
  // (misma densidad px→m de r181: ×1,18 = «algo más grande»; tope a
  // 2,505 m contra techo 2,85: margen 0,345 — sube pero no llega).
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(3.54114, 0.85031),   // región 1974×474 px
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  tex.repeat.set(1974 / 2048, 474 / 512);
  tex.offset.set(20 / 2048, (512 - 474) / 512);
  group.add(panel);
  group.position.set(0, 2.08, DIMS.roomFrontZ + 0.9);

  // AUDIT8 · ORDEN DE PINTADO GARANTIZADO (informe del dueño: «el
  // temporizador en ocasiones DESAPARECE, no sé si será por coincidir con
  // el plano del diseño del marcador»): causa raíz hallada y es DOBLE —
  //  (1) three.js ordena los TRANSPARENTES por la profundidad de vista del
  //      ORIGEN de cada objeto: el plano del reloj está a sólo 3 mm del
  //      panel pero su origen cae 13,1 cm a la derecha del centro del
  //      panel (1080 vs 1007) — desde cualquier punto a la IZQUIERDA del
  //      tablero (el lado natural del jugador) el origen del reloj mide
  //      MÁS LEJOS que el del panel → el reloj se pinta PRIMERO y el arte
  //      del panel (placa del reloj, opaca) lo TAPA: desaparece. Del lado
  //      derecho vuelve a sortir delante: «en ocasiones desaparece».
  //  (2) El tick 1 Hz del reloj quedó DETRÁS de la puerta del panel
  //      (`if (key === last) return`) — AUDIT7 sacó d.timer de la clave,
  //      así que un segundo sin cambios de datos abortaba antes de
  //      redibujar el reloj: entre punto y mensaje se quedaba HELADO.
  //  CURA: renderOrder explícito (panel 10 · reloj/mensaje 11 — el orden
  //  deja de depender del ángulo) y los ticks de reloj/mensaje viven
  //  ANTES de la puerta del panel.
  panel.renderOrder = 10;

  // AUDIT7 · RELOJ DEDICADO (petición del dueño: «vamos con la optimización
  // del reloj»): el cronómetro deja el panel grande y vive en un canvas
  // propio 256×96 — su tick 1 Hz ya NO redibuja ni RE-SUBE el canvas entero
  // 2048×512 (≈4 MB → ≈0,09 MB por segundo de partida; era la única subida
  // de textura recurrente del rally). Mismo sitio del arte: el texto vivía
  // centrado en (1080,235) con ancho ≤172 — región 260×110 px convertida a
  // metros con la densidad del crop (1 px arte = 3,54114/1974 m; el centro
  // vertical del arte es y 237 = mitad de la región 474) y 3 mm al frente.
  const cvT = document.createElement('canvas');
  cvT.width = 256; cvT.height = 96;
  const ctxT = cvT.getContext('2d');
  const texT = new THREE.CanvasTexture(cvT);
  try { texT.colorSpace = THREE.SRGBColorSpace; } catch (eTT7) { /* */ }
  const mT = 3.54114 / 1974;   // densidad px→m del panel (la del crop r172)
  const planeT = new THREE.Mesh(
    new THREE.PlaneGeometry(260 * mT, 110 * mT),
    new THREE.MeshBasicMaterial({ map: texT, transparent: true, depthWrite: false }),
  );
  planeT.position.set((1080 - 20 - 1974 / 2) * mT, (237 - 235) * mT, 0.003);
  planeT.renderOrder = 11;      // AUDIT8 · SIEMPRE tras el panel (causa 1)
  group.add(planeT);
  let lastT = '';

  // AUDIT8 · MENSAJE DEDICADO (petición del dueño: «los mensajes que se
  // despliegan sobre el marcador… se pueden separar como hicimos con el
  // reloj… la imagen del marcador es grande y prefiero que no se esté
  // redibujando con cada nuevo mensaje»): la banda de MALLA deja el canvas
  // 2048×512 y vive en canvas propio 1504×128 — región del arte
  // (257..1761, 341..469) con centro (1009,405), la MISMA alineación exacta
  // del pintador (baseline 405 + 0,26·fs, autotenca 56→30 con límite 1450,
  // color #f2f4f6, truncado 72 chars). Cada aviso pasa de re-subir ~4 MB
  // del panel entero a ~0,73 MB de su canvas — y el panel grande deja de
  // repintar por mensaje (solo cambia ya con punto/saque/set/nombre/ping
  // de decena). 3 mm al frente, renderOrder 11 como el reloj.
  const cvM = document.createElement('canvas');
  cvM.width = 1504; cvM.height = 128;
  const ctxM = cvM.getContext('2d');
  const texM = new THREE.CanvasTexture(cvM);
  try { texM.colorSpace = THREE.SRGBColorSpace; } catch (eTM8) { /* */ }
  const planeM = new THREE.Mesh(
    new THREE.PlaneGeometry(1504 * mT, 128 * mT),
    new THREE.MeshBasicMaterial({ map: texM, transparent: true, depthWrite: false }),
  );
  planeM.position.set((1009 - 20 - 1974 / 2) * mT, (237 - 405) * mT, 0.003);
  planeM.renderOrder = 11;
  group.add(planeM);
  let lastM = null;

  // AUDIT8 · asa de QA (sonda del marcador): los canvas/planeos dedicados
  // son internos del closure — se exponen por userData del grupo (patrón
  // three estándar, cero impacto en juego) para que probe_marcador_audit8
  // pueda verificar el tick del reloj, el mensaje dedicado y el orden.
  group.userData.sbQA = { cv: canvas, cvT, cvM, panel, planeT, planeM };

  let last = '';
  // el arte del dueño (una sola descarga; hasta que llegue, panel oscuro)
  let fondoOk = false;
  const fondo = new Image();
  fondo.onload = () => { fondoOk = true; last = ''; };
  fondo.src = 'assets/ui/marcador.png';

  const update = (d) => {
    // AUDIT8 · TICKS DE LOS DEDICADOS — ANTES de la puerta del panel: el
    // early-return del panel grande (que ya no mira reloj ni mensaje) no
    // debe congelar el tick 1 Hz del reloj (causa 2 del «desaparece») ni
    // los avisos. El panel 2048×512 SOLO se redibuja cuando cambia un dato
    // real del panel (punto/saque/set/nombre/avatar/ping de decena).
    const seg = Math.max(0, d.timer | 0);
    const tTxt = Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0');
    if (tTxt !== lastT) {
      lastT = tTxt;
      ctxT.clearRect(0, 0, 256, 96);
      ctxT.textAlign = 'center';
      ctxT.textBaseline = 'alphabetic';
      ctxT.fillStyle = '#eaf2f8';
      let fT = 76;
      ctxT.font = '700 ' + fT + 'px Outfit, system-ui, sans-serif';
      while (fT > 40 && ctxT.measureText(tTxt).width > 172) {
        fT -= 2; ctxT.font = '700 ' + fT + 'px Outfit, system-ui, sans-serif';
      }
      ctxT.fillText(tTxt, 128, 48 + Math.round(fT * 0.35));
      texT.needsUpdate = true;
    }
    // mensaje dedicado: misma tipografía/tenca/color/baseline del pintador
    // (fs 56 → límite 1450 px; baseline = 405 + 0,26·fs → en el canvas
    // propio, cuyo top es el arte y 341: baseline = 64 + 0,26·fs)
    let msg = d.message || '';
    if (msg.length > 72) msg = msg.slice(0, 71) + '…';
    if (msg !== lastM) {
      lastM = msg;
      ctxM.clearRect(0, 0, 1504, 128);
      ctxM.textAlign = 'center';
      ctxM.textBaseline = 'alphabetic';
      let msgFs = 56;
      ctxM.font = `500 ${msgFs}px Outfit, system-ui, sans-serif`;
      while (msgFs > 30 && ctxM.measureText(msg).width > 1450) {
        msgFs -= 2;
        ctxM.font = `500 ${msgFs}px Outfit, system-ui, sans-serif`;
      }
      ctxM.fillStyle = '#f2f4f6';
      ctxM.fillText(msg, 752, 64 + Math.round(msgFs * 0.26));
      texM.needsUpdate = true;
    }

    // AUDIT8 · la clave del panel YA SIN timer (AUDIT7) NI mensaje (AUDIT8)
    const key = `v2|${d.mode}|${d.player}|${d.ai}|${d.server}|` +
      `${d.gamesPlayer}|${d.gamesAi}|${d.gameNo}|${d.bestOf}|` +
      `${d.rally}|${d.best}|${d.pName}|${d.pPais}|${d.pAvatar}|${d.pMarco}|` +
      `${d.rName}|${d.rPais}|${d.rAvatar}|${d.rMarco}|` +
      `${d.netPing ?? ''}|${d.netDeg ? 1 : 0}`;
    if (key === last) return;
    last = key;

    // fondo: el arte del dueño (mientras llega, panel oscuro de siempre)
    ctx.clearRect(0, 0, 2048, 512);
    if (fondoOk) ctx.drawImage(fondo, 0, 0, 2048, 512);
    else { ctx.fillStyle = '#101418'; ctx.fillRect(0, 0, 2048, 512); }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    const surv = d.mode === 'survival';

    /* r169 · MAQUETACIÓN FINA (revisión del dueño). AVT4c · ARTE NUEVO:
     * los círculos de neón GRANDES viven en los EXTREMOS exteriores de las
     * placas — medidos: azul (193,172) y rojo (1820,172), R 124. Regla del
     * dueño (referencia fija, AVT4): el hueco del marco cae EXACTO sobre el
     * círculo del arte y el busto lo LLENA; el anillo abraza el círculo por
     * fuera y SOBRESALE ligeramente del plato (sin recorte: el crop de la
     * textura se amplió a la unión contenido ∪ discos). Los puntos se
     * centran en el hueco libre anillo↔indicador de saque (510/1515) con
     * baseline 298; el nombre vive dentro de su placa SIN TOCAR el disco
     * del marco (izq: desde x 375 hasta 625, bandera a continuación; der:
     * bandera en 1340 y nombre alineado a la derecha en 1640) con baseline 138; el tiempo centra su
     * baseline con el icono completo del reloj del arte (cy 235) y el
     * mensaje centra su bloque en la banda de malla (345-466, centro 405).
     * Los circulitos del arte vuelven a su oficio: se rellenan de oro
     * cuando ese lado SACA. */
    const lado = (izq, nombre, pais, avatar, marco, puntos) => {
      const cxA = izq ? 193 : 1820;   // centros de los anillos del arte
      const cyA = 172;
      const cxN = izq ? 510 : 1515;   // hueco libre anillo↔indicador
      const rA = sbRadioMarcoEnCirculo(marco, R_CIRCULO_ARTE);
      if (avatar) {
        sbDibujaAvatar(ctx, cxA, cyA, sbRadioAvatarEnCirculo(avatar,
          R_CIRCULO_ARTE), avatar);
        sbDibujaMarco(ctx, cxA, cyA, rA, marco);
      }
      ctx.fillStyle = '#f2f4f6';
      ctx.font = '800 62px Outfit, system-ui, sans-serif';
      let fs = 62;
      // AVT4c · el nombre empieza tras el DISCO del marco (borde exterior
      // 1.33·R → izq 357.5 / der 1655.5) con 18 px de aire: franjas
      // 375..625 (izq) y 1408..1640 (der) — sin solape nombre↔marco
      const maxN = izq ? 250 : 232;   // franja del nombre sin rozar líneas
      // r174 · REGLA GENERAL DEL DUEÑO: un nombre largo que no cabe
      // cómodo en su franja («Roko el atrevido») se queda con el NOMBRE
      // PRINCIPAL («Roko») en vez de encogerse hasta desbordar o leerse
      // en diminuto: si el ajuste baja de fs 50 y hay varias palabras,
      // primera palabra y nueva medida (suelo 30).
      let muestra = String(nombre || '');
      while (fs > 36 && ctx.measureText(muestra).width > maxN) {
        fs -= 2; ctx.font = '800 ' + fs + 'px Outfit, system-ui, sans-serif';
      }
      if (fs < 50 && muestra.trim().includes(' ')) {
        muestra = muestra.trim().split(/\s+/)[0];
        fs = 62;
        ctx.font = '800 62px Outfit, system-ui, sans-serif';
        while (fs > 30 && ctx.measureText(muestra).width > maxN) {
          fs -= 2; ctx.font = '800 ' + fs + 'px Outfit, system-ui, sans-serif';
        }
      }
      const wn = ctx.measureText(muestra).width;
      if (izq) {
        ctx.textAlign = 'left';
        ctx.fillText(muestra, 375, 138);
        if (pais) sbDibujaBandera(ctx, Math.min(375 + wn + 12, 637), 96, 56, 38, pais);
      } else {
        if (pais) sbDibujaBandera(ctx, 1340, 96, 56, 38, pais);
        ctx.textAlign = 'right';
        ctx.fillText(muestra, 1640, 138);
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f2f4f6';
      ctx.font = '800 172px Outfit, system-ui, sans-serif';
      ctx.fillText(String(puntos | 0), cxN, 298);
    };

    if (surv) {
      // SUPERVIVENCIA: golpeos del rallye a la izquierda, récord a la derecha
      lado(true, d.pName, d.pPais, d.pAvatar, d.pMarco, d.rally);
      ctx.fillStyle = '#c8d2dc';
      ctx.font = '700 26px Outfit, system-ui, sans-serif';
      let fs2 = 26;
      while (fs2 > 18 && ctx.measureText(T('sb_rally_hits')).width > 330) {
        fs2 -= 2; ctx.font = '700 ' + fs2 + 'px Outfit, system-ui, sans-serif';
      }
      ctx.fillText(T('sb_rally_hits'), 566, 330);
      lado(false, T('sb_record'), '', '', '', d.best);
    } else {
      lado(true, d.pName, d.pPais, d.pAvatar, d.pMarco, d.player);
      lado(false, d.rName, d.rPais, d.rAvatar, d.rMarco, d.ai);
    }

    // saque: los circulitos del arte se rellenan de oro · fase 275 ·
    // REMEDIDA píxel a píxel sobre marcador.png (escaneo por filas/columnas
    // de cada anillo): los centros REALES son (723.5, 234.5) y (1295.5,
    // 234.5) con radio exterior ≈ 23.5 — la medida AVT4c (725,231)/
    // (1312,231) con r 17 quedaba descentrada (hasta ~16 px en el lado
    // derecho, informe del dueño: «debe estar centrado y tapando
    // perfectamente el mismo»). Disco r 24 centrado: cubre el anillo
    // entero con medio píxel de margen para el antialiasing.
    if (d.server === 'player' || d.server === 'ai') {
      const izqSaca = d.server === 'player';
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.arc(izqSaca ? 723.5 : 1295.5, 234.5, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    // ---------- CENTRO: sets (juegos) + TEMPORIZADOR de partida ----------
    ctx.fillStyle = '#ffffff';
    if (surv) {
      ctx.font = '800 46px Outfit, system-ui, sans-serif';
      let fS = 46;
      while (fS > 24 && ctx.measureText(T('sb_surv2')).width > 360) {
        fS -= 2; ctx.font = '800 ' + fS + 'px Outfit, system-ui, sans-serif';
      }
      ctx.fillText(T('sb_surv2'), 1023, 146);
    } else if ((d.bestOf | 0) > 1) {
      // mejor de N: «SET x / N» + pucks de juegos ganados (oro jugador,
      // rojo rival) — la serie vive en el centro como pidió el dueño
      ctx.font = '800 72px Outfit, system-ui, sans-serif';
      ctx.fillText(T('sb_setof', { n: d.gameNo | 0, m: d.bestOf | 0 }), 1023, 138);
      const puck = (x, on, col) => {
        ctx.beginPath(); ctx.arc(x, 164, 9, 0, Math.PI * 2);
        if (on) { ctx.fillStyle = col; ctx.fill(); }
        else { ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3; ctx.stroke(); }
      };
      for (let i = 0; i < (d.bestOf | 0); i++) {
        puck(993 - i * 30, i < (d.gamesPlayer | 0), '#f2c14e');
        puck(1053 + i * 30, i < (d.gamesAi | 0), '#ff6b57');
      }
    } else {
      ctx.font = '800 72px Outfit, system-ui, sans-serif';
      // r178 · SET centrado en el centro REAL de su banda del arte
      // AVT4c · arte nuevo: trapecio central medido 695..1355 (arriba) →
      // centro 1023 (antes 1009.5 con el arte viejo)
      ctx.fillText(T('sb_set1', { n: d.gameNo | 0 }), 1023, 146);
    }
    // temporizador + mensajes: AUDIT7/AUDIT8 · DEDICADOS — ya no se pintan
    // en el panel grande (sus canvas propios, ticks ANTES de esta puerta;
    // el icono de cronómetro y la banda de malla siguen viniendo del ARTE).

    // r79 · ICONO DE PING (calidad de conexión) — cabecera del panel central
    if (typeof d.netPing === 'number' && d.netPing >= 0) {
      const col = d.netPing < 80 ? '#7fb069' : d.netPing < 150 ? '#e8b45a' : '#ff6b57';
      ctx.textAlign = 'right';
      ctx.font = '700 30px Outfit, system-ui, sans-serif';
      ctx.fillStyle = col;
      ctx.fillText((d.netPing | 0) + ' ms' + (d.netDeg ? ' ·' : ''), 1172, 102);
      ctx.textAlign = 'center';
    }

    tex.needsUpdate = true;
  };

  update({ player: 0, ai: 0, server: 'player', message: '', mode: 'match',
    rally: 0, rallyes: 0, best: 0, timer: 0, bestOf: 0, gameNo: 0,
    gamesPlayer: 0, gamesAi: 0 });
  // r171 · el panel de entrenamiento viaja con el marcador (c12 alterna)
  return { group, update, train: createScoreboardTraining() };
}

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/* =====================================================================
 *  PANEL DE AJUSTE DE PALA (r83 · AJUSTES › PALA — modo propio en VR)
 *  Panel FRONTAL head-locked, un poco por encima de la línea de ojos y
 *  SIN tapar la pala que se ajusta (está en la mano, más abajo). Canvas
 *  768×512 con: cabecera + chip de estado (passthrough o réplica 3D),
 *  TABLA VIVA de los 6 grados de libertad (X/Y/Z × posición/giro) con
 *  barras centradas en cero y la celda del eje en uso iluminada, leyenda
 *  de controles y pie de salida. Solo se redibuja cuando cambian valores.
 *  La API es la de siempre: update({ name, off, act?, pst? }).
 * ===================================================================== */
export function createCalibPanel() {
  const W = 768, H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g2 = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false,
  });
  const group = new THREE.Group();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.4133), mat);
  plane.renderOrder = 30;
  group.add(plane);

  // barras centradas en cero (negativo a la izquierda, positivo a la derecha)
  const barra = (x, y, w, h, v, vMax, activa, col) => {
    g2.fillStyle = 'rgba(255,255,255,0.10)';
    roundRectPath(g2, x, y, w, h, 4);
    g2.fill();
    g2.fillStyle = 'rgba(255,255,255,0.30)';
    g2.fillRect(x + w / 2 - 1, y - 2, 2, h + 4);
    const f = Math.max(-1, Math.min(1, v / vMax));
    const bw = Math.max(2, Math.abs(f) * (w / 2 - 2));
    g2.fillStyle = activa ? col : 'rgba(158,177,196,0.85)';
    if (f >= 0) roundRectPath(g2, x + w / 2 + 1, y, bw, h, 3);
    else roundRectPath(g2, x + w / 2 - 1 - bw, y, bw, h, 3);
    g2.fill();
  };

  function update(d) {
    const o = d.off;
    const act = d.act || null;
    const deg = (r) => ((r * 180) / Math.PI).toFixed(1);
    const mm = (m) => Math.round(m * 1000);
    const COL = { x: '#ff8787', y: '#8ce99a', z: '#74c0fc' };
    const AX = [
      ['X', 'px', 'rx', COL.x],
      ['Y', 'py', 'ry', COL.y],
      ['Z', 'pz', 'rz', COL.z],
    ];

    g2.clearRect(0, 0, W, H);
    g2.fillStyle = 'rgba(11,15,22,0.94)';
    g2.strokeStyle = 'rgba(232,180,90,0.9)';
    g2.lineWidth = 4;
    roundRectPath(g2, 8, 8, W - 16, H - 16, 26);
    g2.fill();
    g2.stroke();

    // cabecera: título + chip del agarre con nombre
    g2.textAlign = 'left';
    g2.textBaseline = 'alphabetic';
    g2.fillStyle = '#e8b45a';
    g2.font = '900 44px Outfit, system-ui, sans-serif';
    g2.fillText(T('pala_aj_t'), 36, 62);
    g2.font = '700 22px Outfit, system-ui, sans-serif';
    const nomTxt = T('pala_agarre') + (d.name || 'Natural');
    const nomW = Math.min(360, g2.measureText(nomTxt).width + 34);
    g2.fillStyle = 'rgba(232,180,90,0.14)';
    roundRectPath(g2, W - 36 - nomW, 30, nomW, 40, 20);
    g2.fill();
    g2.strokeStyle = 'rgba(232,180,90,0.55)';
    g2.lineWidth = 2.5;
    roundRectPath(g2, W - 36 - nomW, 30, nomW, 40, 20);
    g2.stroke();
    g2.fillStyle = '#ffd257';
    g2.fillText(nomTxt, W - 36 - nomW + 17, 57);

    // chip de estado: passthrough real o réplica 3D de los mandos
    // (r187 · antes en crudo: ahora las claves existentes pala_pst/pala_replica)
    const pst = !!d.pst;
    const stTxt = pst ? '◉ ' + T('pala_pst') : '◇ ' + T('pala_replica');
    g2.fillStyle = pst ? 'rgba(103,223,140,0.16)' : 'rgba(116,192,252,0.16)';
    roundRectPath(g2, 36, 84, 470, 40, 20);
    g2.fill();
    g2.fillStyle = pst ? '#8ce99a' : '#a5d8ff';
    g2.font = '800 22px Outfit, system-ui, sans-serif';
    g2.fillText(stTxt, 54, 111);

    // tabla viva de los 6 grados de libertad
    const ty = 158, rh = 62, bx = 120, bw = 268;
    g2.font = '700 21px ui-monospace, monospace';
    g2.fillStyle = '#75828f';
    g2.fillText(T('pala_pos'), bx, ty - 14);
    g2.fillText(T('pala_giro'), bx + bw + 130, ty - 14);
    for (const [ax, pk, rk, col] of AX) {
      const y = ty + (ax === 'X' ? 0 : ax === 'Y' ? rh : rh * 2);
      const aP = !!(act && act[pk]);
      const aR = !!(act && act[rk]);
      // fila activa: banda suave del color del eje
      if (aP || aR) {
        g2.fillStyle = col.replace(')', ',0.10)').replace('rgb', 'rgba').replace('#', '');
        g2.fillStyle = 'rgba(255,255,255,0.05)';
        roundRectPath(g2, 28, y - 6, W - 56, 48, 12);
        g2.fill();
      }
      // insignia del eje
      g2.fillStyle = col;
      g2.beginPath();
      g2.arc(56, y + 16, 17, 0, Math.PI * 2);
      g2.fill();
      g2.fillStyle = '#10131a';
      g2.font = '900 21px Outfit, system-ui, sans-serif';
      g2.textAlign = 'center';
      g2.fillText(ax, 56, y + 23);
      g2.textAlign = 'left';
      // posición (mm) + barra · giro (grados) + barra
      g2.font = '700 21px ui-monospace, monospace';
      g2.fillStyle = aP ? '#ffffff' : '#cfd8e0';
      g2.fillText(`${mm(o[pk])} mm`, 350, y + 23);
      g2.fillStyle = aR ? '#ffffff' : '#cfd8e0';
      g2.fillText(`${deg(o[rk])}°`, 608, y + 23);
      barra(bx, y + 8, bw, 16, o[pk], 0.35, aP, col);
      barra(bx + bw + 130, y + 8, bw, 16, o[rk], 1.2, aR, col);
    }

    // leyenda de controles (dos columnas compactas)
    const lines = [
      ['STICK D', 'girar X / Y'],
      ['STICK D pulsado', 'rodar · eje Z'],
      ['STICK I', 'mover X / Y'],
      ['STICK I pulsado', 'acercar · eje Z'],
      ['A', 'guardar agarre'],
      ['B', 'menú · cargar · salir'],
      ['X', 'agarre natural'],
      ['GATILLO', 'bola de práctica'],
    ];
    let ly = 386;
    for (let i = 0; i < lines.length; i++) {
      const colX = i < 4 ? 36 : 400;
      const yy = ly + (i % 4) * 30;
      g2.fillStyle = '#e8b45a';
      g2.font = '800 19px Outfit, system-ui, sans-serif';
      g2.fillText(lines[i][0], colX, yy);
      g2.fillStyle = '#aeb9c5';
      g2.font = '600 19px Outfit, system-ui, sans-serif';
      g2.fillText(lines[i][1], colX + 188, yy);
    }

    // pie: la salida es SIEMPRE limpia (el dueño: nada arrastrado al Hall)
    g2.textAlign = 'center';
    g2.fillStyle = 'rgba(255,255,255,0.55)';
    g2.font = '700 20px Outfit, system-ui, sans-serif';
    g2.fillText(T('pala_pie'), W / 2, 496);
    g2.textAlign = 'left';
    tex.needsUpdate = true;
  }

  // r171 · el panel de entrenamiento viaja con el marcador (c12 alterna)
  return { group, update };
}


/* =====================================================================
 *  FANFARRIA DE FIN DE PARTIDO · cartel 3D flotante sobre la red con el
 *  ARTE OFICIAL del juego (v2.26: imágenes ¡HAS GANADO! / ¡HAS PERDIDO!;
 *  v2.27: versión por idioma — castellano e inglés incrustados en base64).
 *  Lluvia de confeti 3D cuando se gana. Se muestra en todo el estado
 *  'over'. Si la imagen aún no está decodificada (primer instante) se
 *  dibuja un panel de respaldo con el mismo texto; al cargar se repinta
 *  sola.
 *
 *  FASE 208 · FIN4 · EL BANNER ES EL PANEL (mockup del dueño sobre la
 *  captura de la partida real): existían DOS avisos de fin a la vez — el
 *  banner 3D (copa + chips de marcador/stats) y la página finpartido del
 *  arco (3 cartelas negras, la central con marcador/monedas/botones).
 *  El dueño manda UN SOLO sistema: fuera las 3 cartelas y fuera los chips
 *  («esa información ya la tenemos, y más ampliada, a través del botón de
 *  estadísticas»); los RECURSOS — monedas/XP y los 3 botones — viven SOBRE
 *  este lienzo TRANSPARENTE, en la banda libre del cartel (y 660..1024
 *  medida con alfa), acompañando al recorte. Tres modos:
 *    'fanf'  · fanfarria pura: sólo el arte (draw)
 *    'panel' · arte + píldoras de recompensa + 3 botones (drawPanel)
 *    'stats' · la cartela de estadísticas del dueño pintada por c12
 *              (_finCartela) SOBRE este lienzo (drawStats)
 *  Los rects del modo activo viven en `rects` (coordenadas del lienzo
 *  1024²) y el hover por mando en `hover` — el bucle de rayos de c12 los
 *  consume (uv de la MALLA del banner) y finBannerClick despacha.
 * ===================================================================== */
const POSTER_SRC = {
  es: { win: 'assets/externos/poster_es_win.webp', lose: 'assets/externos/poster_es_lose.webp' },
  en: { win: 'assets/externos/poster_en_win.webp', lose: 'assets/externos/poster_en_lose.webp' },
};
export function createFanfareBanner(g) {
  // v2.44: carteles CUADRADOS (1024x1024) — victoria/derrota (ES) y
  // victory/lost (EN), arte WebP con alfa incrustado por build
  const W = 1024, H = 1024;
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    // FrontSide: de detrás se ve transparente (en la órbita de la demo) en
    // lugar del arte en espejo; en VR el jugador siempre está de frente.
    new THREE.MeshBasicMaterial({
      map: tex, transparent: true, side: THREE.FrontSide, depthWrite: false,
    }),
  );
  group.add(mesh);
  group.position.set(0, 1.86, DIMS.tableCenterZ);
  group.visible = false;
  group.renderOrder = 5;

  // v2.27: carteles por IDIOMA (carga diferida; cadena vacía = sin arte:
  // se usa el panel de respaldo dibujado en el canvas).
  const posters = {};
  let lastArgs = null;
  const api = {
    group, mesh, canvas,
    mode: 'fanf',          // 'fanf' | 'panel' | 'stats'
    datos: null,           // _finDatos del partido en pantalla
    hover: [-1, -1],       // índice de rect apuntado POR MANDO
    rects: [],             // rects del modo activo (lienzo 1024²)
    draw, drawPanel, drawStats, repinta, langChanged,
    desintegra, updatePanelFx, desintLimpia,
    get fx() { return fx; },   // estado de la desintegración (sondas)
  };

  /* FASE 220 · DESINTEGRACIÓN DE LA COPA (petición del dueño: «con la
   * derrota suena un sonido de derrota y la imagen de la copa se
   * desintegra en trocitos que desaparecen y queda solo el cartel con
   * el texto DERROTA»): el cartel oficial del panel (poster_lose, copa
   * + banda) se ROMPE en una rejilla de piezas SOLO en la ZONA DE LA
   * COPA — la banda metálica ¡DERROTA! (webp y 400..663, medida con
   * PIL) permanece intacta — cada trocito sale volando con giro y se
   * funde a 0. La animación vive en ESTE lienzo (piezas 2D recortadas
   * del propio webp) y es determinista por t: cualquier repinta de
   * hover reconstruye el MISMO fotograma.
   * Región de la copa en el webp: x 314..727 · y 105..398 → en LIENZO
   * (poster subido 34 px: drawImage(img, 0, −34)): y 71..364. */
  const DESIN = {
    x0: 314, y0: 71, x1: 727, y1: 364,   // copa en coords del lienzo
    cols: 12, rows: 7,                   // rejilla de trocitos
    retraso: 0.55,                       // s espera tras abrir el panel
    dur: 1.9,                            // s de salida de piezas
    vida: 1.05,                          // s de vida de cada pieza
  };
  const fx = { activo: false, fin: false, t: 0, piezas: null };

  /** Arranca la desintegración (c12 la llama al abrir el panel de
   *  DERROTA). Determinista: piezas con retardo/velocidad/giro fijos.
   *  La rejilla corta con BORDES ENTEROS (bordes fraccionales → el
   *  fillRect del recubrimiento antialiasa y deja rezumar 1 px del
   *  trofeo brillante en cada frontera — cedido en fase 220). */
  function desintegra() {
    if (fx.activo || fx.fin) return;
    const ex = [], ey = [];
    for (let c = 0; c <= DESIN.cols; c++)
      ex.push(Math.round(DESIN.x0 + c * (DESIN.x1 - DESIN.x0) / DESIN.cols));
    for (let r = 0; r <= DESIN.rows; r++)
      ey.push(Math.round(DESIN.y0 + r * (DESIN.y1 - DESIN.y0) / DESIN.rows));
    const piezas = [];
    for (let r = 0; r < DESIN.rows; r++) {
      for (let c = 0; c < DESIN.cols; c++) {
        const j1 = (Math.sin(r * 12.9898 + c * 78.233) * 43758.5453) % 1;
        const j2 = (Math.sin(r * 39.3468 + c * 11.135) * 24634.6345) % 1;
        const j3 = (Math.sin(r * 7.135 + c * 27.238) * 15973.4452) % 1;
        piezas.push({
          sx: ex[c], sy: ey[r],                        // recorte fuente
          cw: ex[c + 1] - ex[c], ch: ey[r + 1] - ey[r],
          ret: Math.abs(j1) * 0.42 * DESIN.dur,           // retardo escalonado
          vx: (Math.abs(j2) * 2 - 1) * (30 + 130 * Math.abs(j3)),
          vy: 60 + 150 * Math.abs(j1),                    // caen (gravedad)
          vr: (Math.abs(j3) * 2 - 1) * (1.2 + 2.6 * Math.abs(j2)),
          grav: 240,
        });
      }
    }
    fx.activo = true; fx.fin = false; fx.t = 0; fx.piezas = piezas;
  }

  /** Limpia el estado (partido nuevo: _finResetAcum). */
  function desintLimpia() {
    fx.activo = false; fx.fin = false; fx.t = 0; fx.piezas = null;
  }

  /** Estado de UNA pieza a tiempo t local de su vida. Devuelve null si
   *  aún no ha salido o ya desapareció. */
  function piezaViva(p, tGlob) {
    const tl = tGlob - p.ret;
    if (tl <= 0) return null;
    const a = 1 - tl / DESIN.vida;       // 1 → 0 (alfa)
    if (a <= 0) return null;
    const dx = p.vx * tl;
    const dy = p.vy * tl + 0.5 * p.grav * tl * tl;
    return { dx, dy, rot: p.vr * tl, alfa: a };
  }

  /** SOBRE el panel YA PINTADO: las celdas que ya salieron se RECUBREN
   *  con el fondo de la cartela (la copa desaparece DEJANDO el azul de
   *  la cartela — la banda ¡DERROTA! jamás se toca) y los trocitos vivos
   *  vuelan recortados del propio cartel. Determinista por fx.t. */
  function pintaDesintegracion() {
    if (!fx.activo && !fx.fin) return;
    const img = cartelImagen(false);
    if (!img) return;                 // sin cartel cargado: nada que romper
    const tAnim = Math.max(0, fx.t - DESIN.retraso);
    ctx.save();
    // 1) celdas ya PARTIDAS: recubiertas con el azul de la cartela
    //    (sólido — el trocito vivo se pinta ENCIMA, nunca mezcla)
    ctx.fillStyle = 'rgb(0,6,46)';
    for (const p of fx.piezas) {
      const tl = tAnim - p.ret;
      if (tl <= 0) continue;          // aún no sale: intacta
      const xC = Math.max(DESIN.x0, p.sx);
      const yC = Math.max(DESIN.y0, p.sy);
      const wC = Math.min(DESIN.x1, p.sx + p.cw) - xC;
      const hC = Math.min(DESIN.y1, p.sy + p.ch) - yC;
      if (wC > 0 && hC > 0) ctx.fillRect(xC, yC, wC, hC);
    }
    // 2) los TROCITOS vivos, recortados del propio cartel: vuelan con
    //    giro y se funden (informe del dueño: «trocitos que desaparecen»)
    for (const p of fx.piezas) {
      const v = piezaViva(p, tAnim);
      if (!v) continue;
      ctx.save();
      ctx.globalAlpha = v.alfa;
      const cx = p.sx + p.cw / 2 + v.dx;
      const cy = p.sy + p.ch / 2 + v.dy;
      ctx.translate(cx, cy);
      ctx.rotate(v.rot);
      ctx.drawImage(img, p.sx, p.sy + 34, p.cw, p.ch,
        -p.cw / 2, -p.ch / 2, p.cw, p.ch);
      ctx.restore();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /** Tic por fotograma (c12 animate): avanza t y repinta el panel mientras
   *  la animación respira — el hover puede repintar sin romper nada
   *  (todo el fotograma es determinista por t). */
  function updatePanelFx(dt) {
    if (!fx.activo || !group.visible || api.mode !== 'panel') return;
    fx.t += dt;
    // r254 · FLUID2 · la animación de entrada respira a 30 Hz: el lienzo
    // 1024² se subía al GPU POR FRAME (~290 MB/s al acabar el partido — el
    // tirón que el dueño notaba al cerrar la cartela). La animación es
    // determinista por t: a 30 Hz se ve igual y cuesta la mitad; al
    // terminar (fx.activo false) no vuelve a repintar por frame.
    fx._acc = (fx._acc || 0) + dt;
    if (fx._acc < 1 / 30) return;
    fx._acc = 0;
    const tAnim = fx.t - DESIN.retraso;
    if (tAnim > DESIN.dur + DESIN.vida + 0.05) {
      // TODAS las piezas ya desaparecieron: copa fuera, banda intacta
      fx.activo = false; fx.fin = true;
    }
    if (api.datos) drawPanel(api.datos, (g && g._finHover) || api.hover);
  }
  const ensurePoster = (lang, key) => {
    if (posters[key + ':' + lang] !== undefined) return;
    const url = (POSTER_SRC[lang] || POSTER_SRC.es)[key] || '';
    posters[key + ':' + lang] = null;         // marcado: en curso/sin arte
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      posters[key + ':' + lang] = img;
      if (group.visible) repinta();           // repinta el modo activo
    };
    img.src = url;
  };
  // FASE 210 · FIN6 · PRECARGA de los 4 carteles (2 idiomas × victoria/
  // derrota — ~413 KB en total): el arte del resultado ya está decodificado
  // cuando el partido termina y el panel abre CON LA COPA desde el primer
  // fotograma. Informe del dueño: «tarda un poco en aparecer los botones y
  // el resultado pero esto debería ser inmediato y salir al mismo tiempo»
  // — antes el cartel iba por demanda y el PRIMER fin de la sesión pintaba
  // el respaldo hasta que el WebP llegaba.
  ensurePoster('es', 'win');
  ensurePoster('es', 'lose');
  ensurePoster('en', 'win');
  ensurePoster('en', 'lose');

  /** Cartel y rótulo comunes de los modos fin (fanf/panel): el arte o su
   *  respaldo. FASE 208: SIN chips de marcador/stats — esa información ya
   *  la tiene la cartela que abre ESTADÍSTICAS (petición del dueño). */
  function cartelImagen(win) {
    const lang = (typeof TLang === 'function') ? TLang() : 'es';
    const key = win ? 'win' : 'lose';
    ensurePoster(lang, key);
    return posters[key + ':' + lang] || null;
  }

  /** FASE 218 · FIN7 · fondo de la CARTELA ENMARCADA (mockup correcto.png
   *  del dueño): azul profundo #00062e + borde fino #55acff a TODO el
   *  lienzo 1024² — la misma voz de la cartela de estadísticas pero a
   *  sangre completa: «un fondo de cartela enmarcando tanto los diseños
   *  como los botones y el marcador». */
  function pintaFondoCartela() {
    ctx.clearRect(0, 0, W, H);
    roundRectPath(ctx, 5, 5, W - 10, H - 10, 26);
    ctx.fillStyle = 'rgba(0,6,46,0.975)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(85,172,255,0.95)';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  /** Autoajuste de texto (suelo 16): ancho medido, fuente decreciente. */
  function ajustaTexto(maxw, f0, txt) {
    let f = Math.round(f0);
    ctx.font = `800 ${f}px Outfit, system-ui, sans-serif`;
    while (f > 16 && ctx.measureText(txt).width > maxw) {
      f -= 1;
      ctx.font = `800 ${f}px Outfit, system-ui, sans-serif`;
    }
    return f;
  }

  function pintaCartel(win) {
    ctx.clearRect(0, 0, W, H);
    const img = cartelImagen(win);
    if (img) {
      // cartel oficial a sangre completa (mismo aspecto: sin deformar ni recortar)
      ctx.drawImage(img, 0, 0, W, H);
    } else {
      // respaldo (imagen aún decodificando o arte ausente): panel con el mismo mensaje
      ctx.fillStyle = win ? 'rgba(43,26,4,0.94)' : 'rgba(12,16,22,0.94)';
      ctx.strokeStyle = win ? '#ffd35c' : '#ff5b4d';
      ctx.lineWidth = 14;
      roundRectPath(ctx, 14, 14, W - 28, H - 28, 40);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.shadowColor = win ? 'rgba(255,196,40,0.9)' : 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 26;
      ctx.fillStyle = win ? '#ffd35c' : '#ff6a5b';
      ctx.font = '900 128px Outfit, system-ui, sans-serif';
      ctx.fillText(T(win ? 'fanf_win' : 'fanf_lose'), W / 2, H / 2 - 40);
      ctx.shadowBlur = 0;
    }
  }

  /** Botón de arte del dueño 512×128 (fEst/fMenu/fSig) + rótulo en la
   *  ventana libre medida r187 — la MISMA voz de _mjArtBtn (c12) pintada
   *  en el lienzo del banner. Devuelve el rect (o null si es plano). */
  function pintaBotonArte(rects, id, x, y, w, h, txt, art, plano) {
    const hovered = plano ? false : rects.length === api.hover[0] ||
      rects.length === api.hover[1];
    const A = (g && g._icoArt) || {};
    const im = A[hovered ? (art + 'On') : art] || A[art];
    ctx.save();
    if (im && im.complete && im.naturalWidth) {
      ctx.shadowColor = hovered ? 'rgba(255,170,60,0.45)'
        : 'rgba(47,158,255,0.35)';
      ctx.shadowBlur = hovered ? 24 : 12;
      ctx.drawImage(im, x, y, w, h);
    } else {
      roundRectPath(ctx, x, y, w, h, Math.min(24, h / 2));
      ctx.fillStyle = hovered ? 'rgba(255,150,40,0.85)'
        : 'rgba(23,78,130,0.85)';
      ctx.fill();
    }
    ctx.restore();
    if (txt) {
      // r187 · rótulo en la VENTANA LIBRE MEDIDA del arte 512×128 (icono
      // hasta x≈0.29 · barra interior hasta x≈0.89), mapeada por el
      // estirado real; autoajuste con suelo 15 y sangre a cada lado.
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const zI = 0.29, zF = 0.89;
      const xI = x + w * zI, xF = x + w * zF;
      const sangre = Math.max(8, (xF - xI) * 0.08);
      const maxw = (xF - xI) - 2 * sangre;
      let f = Math.round(h * 0.30);
      ctx.font = `800 ${f}px Outfit, system-ui, sans-serif`;
      while (f > 15 && ctx.measureText(txt).width > maxw) {
        f -= 2;
        ctx.font = `800 ${f}px Outfit, system-ui, sans-serif`;
      }
      if (hovered) { ctx.shadowColor = 'rgba(8,12,24,0.9)'; ctx.shadowBlur = 6; }
      ctx.fillStyle = '#ffffff';
      ctx.fillText(txt, (xI + xF) / 2, y + h / 2 + 1);
      ctx.shadowBlur = 0;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
    if (id && !plano) {
      rects.push({ x: x - 5, y: y - 3, w: w + 10, h: h + 6, id });
    }
  }

  /** FASE 208 · modo 'fanf': SOLO el arte (la fanfarria respira). */
  function draw(win, pScore, aScore, stats) {
    lastArgs = [win, pScore, aScore, stats];
    api.mode = 'fanf';
    api.datos = null;
    api.rects = [];
    mesh.scale.set(1, 1, 1);        // v3.10.18-BTN1: la cartela de stats es
    pintaCartel(win);               // la ÚNICA que se agranda (mesh ×1,3)
    tex.needsUpdate = true;
  }

  /** FASE 218 · FIN7 · modo 'panel': LA CARTELA ENMARCADA (mockup
   *  correcto.png del dueño — «así deberían aparecer esas cartelas con un
   *  fondo de cartela enmarcando tanto los diseños como los botones y el
   *  marcador … con el resumen y los nombres y banderas de los dos
   *  jugadores»): fondo azul profundo + borde fino a TODO el lienzo; el
   *  cartel oficial (copa + banda ¡VICTORIA!/¡DERROTA!) vive DENTRO
   *  (contenido 105..664 del webp, subido 34 px para respirar ante la
   *  barra); debajo la BARRA DEL MARCADOR ([bandera] nombre | MARCADOR |
   *  nombre [bandera] — país real del perfil y del peer P2P, la IA no se
   *  inventa), el RESUMEN (+monedas · +XP como texto plano, sin píldoras)
   *  y los 3 botones. El marcador de mesa se OCULTA (c12 _sbOcultaFin):
   *  el marcador ahora vive DENTRO de la cartela. */
  function drawPanel(datos, hover) {
    // v3.10.18-BTN1 · EL HOVER VIVE EN g._finHover: el bucle de rayos de c12
    // actualiza esa matriz POR MANDO, pero repinta() jamás la traía aquí —
    // api.hover moría en [-1,-1] y los 3 botones NO cambiaban de estado al
    // apuntarlos (informe del dueño, fase 219). Alias vivo + fallback.
    api.hover = hover || (g && g._finHover) || api.hover;
    api.mode = 'panel';
    api.datos = datos || null;
    api.rects = [];
    lastArgs = null;
    mesh.scale.set(1, 1, 1);        // BTN1: el panel vuelve a su tamaño
    const d = datos || {};
    pintaFondoCartela();
    const imgP = cartelImagen(!!d.win);
    if (imgP) {
      ctx.drawImage(imgP, 0, -34, W, H);
    } else {
      // respaldo (arte aún decodificando): rótulo dentro de la cartela
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 26;
      ctx.fillStyle = d.win ? '#ffd35c' : '#ff6a5b';
      ctx.font = '900 120px Outfit, system-ui, sans-serif';
      ctx.fillText(T(d.win ? 'fanf_win' : 'fanf_lose'), W / 2, 330);
      ctx.shadowBlur = 0;
      ctx.textAlign = 'left';
    }
    if (!datos) { tex.needsUpdate = true; return; }
    // ── BARRA DEL MARCADOR (mockup: barra y 682..785, borde fino claro):
    // [bandera] nombre | MARCADOR | nombre [bandera]
    const bx = 30, bw = W - 60, by = 682, bh = 103;
    roundRectPath(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = 'rgba(3,14,44,0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(85,172,255,0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    const cY = by + bh / 2;
    const marcador = d.esSerie ? `${d.gp} - ${d.ga}` : `${d.sp} - ${d.sa}`;
    ctx.font = '800 100px Outfit, system-ui, sans-serif';
    const halfSc = ctx.measureText(marcador).width / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8;
    ctx.fillText(marcador, W / 2, cY + 2);
    ctx.shadowBlur = 0;
    // banderas: país REAL del perfil propio y del peer P2P — la IA no
    // tiene país y no se inventa (mismo pacto del diseño cuadrado r199)
    const fW = 88, fH = 62;
    const fYL = cY - fH / 2;
    const fXL = bx + 58, fXR = bx + bw - 58 - fW;
    if (d.pPais && g && typeof g._banderaDibuja === 'function') {
      g._banderaDibuja(ctx, fXL, fYL, fW, fH, d.pPais);
    }
    if (d.rPais && g && typeof g._banderaDibuja === 'function') {
      g._banderaDibuja(ctx, fXR, fYL, fW, fH, d.rPais);
    }
    // nombres con autoajuste entre su bandera y la zona del marcador
    const xL = d.pPais ? fXL + fW + 22 : bx + 24;
    const xR = d.rPais ? fXR - 22 : bx + bw - 24;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${ajustaTexto((W / 2 - halfSc - 24) - xL, 44,
      d.pNombre || '')}px Outfit, system-ui, sans-serif`;
    ctx.fillText(d.pNombre || '', xL, cY + 1);
    ctx.textAlign = 'right';
    ctx.font = `800 ${ajustaTexto(xR - (W / 2 + halfSc + 24), 44,
      d.rNombre || '')}px Outfit, system-ui, sans-serif`;
    ctx.fillText(d.rNombre || '', xR, cY + 1);
    ctx.textAlign = 'left';
    // ── RESUMEN (mockup del dueño con ICONOS — fase 220: «Cometí un error
    // en el mockup anterior, me faltó poner los iconos de monedas y
    // experiencia que ahora sí están»): moneda +250 · insignia XP +75.
    // Medido del mockup (1021×1027 → lienzo 1024, escala ≈1:1):
    // moneda x 271-364 · y 830-904 (centro 318,866) — texto +250 centro
    // x 441 (0,432W); insignia x 552-634 (centro 593,866) — texto +75 XP
    // centro x 736 (0,719W). Los ICONOS son el arte del juego (ico_
    // monedas/ico_XP — el mismo del menú, vía _icoArt); el texto plano
    // blanco se queda (mockup: sin píldoras).
    const cYR = 866;                             // eje vertical de la fila
    const icoR = 78;                             // lado del icono cuadrado
    const A22 = (g && g._icoArt) || {};
    const pintaIco22 = (im, cx) => {
      if (im && im.complete && im.naturalWidth) {
        ctx.drawImage(im, Math.round(cx - icoR / 2), cYR - icoR / 2,
          icoR, icoR);
      }
    };
    pintaIco22(A22.monedas, 318);                // moneda (mockup 271-364)
    pintaIco22(A22.xp, 593);                     // insignia XP (552-634)
    ctx.font = '800 42px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`+${d.mon | 0}`, Math.round(W * 0.432), cYR + 3);
    ctx.fillText(`+${d.xp | 0} XP`, Math.round(W * 0.719), cYR + 3);
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // r241 · ECON1 · el estado del día junto a la ganancia: «hoy X/N mon»
    // y, si el tope global llegó, la franja naranja del aviso (el dueño
    // pidió saber SIEMPRE dónde rascar y dónde ya no dan más).
    try {
      if (g && g.stats && g.stats.ecoHoy) {
        const ecoB = g.stats.ecoHoy();
        ctx.font = '700 30px Outfit, system-ui, sans-serif';
        ctx.fillStyle = ecoB.globalTope ? '#ff9d5c' : '#9aa7b4';
        ctx.textAlign = 'center';
        ctx.fillText(
          ecoB.globalTope
            ? T('eco_tile_global')
            : T('eco_tile_hoy', { m: ecoB.total, t: ecoB.tope }),
          Math.round(W * 0.432), cYR + 58);
        ctx.textAlign = 'left';
      }
    } catch (eEcoB) { /* el aviso jamás rompe la cartela */ }
    // ── los 3 botones del dueño (fila única baja, mockup: y 930, x
    // 25..997): Estadísticas · Volver Menú · Siguiente Juego (naranja).
    // El invitado ve el suyo decorativo («esperando al anfitrión»).
    const yB = 930, hB = 86, wB = 312, junta = 18;
    const x0 = 25;
    const orden = [
      ['fin:est', T('fin_btn_est'), 'fEst'],
      ['fin:menu', T('fin_btn_menu'), 'fMenu'],
      ['fin:sig', T('fin_btn_sig'), 'fSig'],
    ];
    for (let i = 0; i < 3; i++) {
      const [id, txt, art] = orden[i];
      const xB = x0 + i * (wB + junta);
      if (id === 'fin:sig' && d.guest) {
        // autoridad del anfitrión (NETAAA T1): la revancha la dicta él —
        // SIN rect (decorativo) mientras se espera el mstart
        pintaBotonArte(api.rects, null, xB, yB, wB, hB, T('fin_espera'),
          art, true);
      } else {
        pintaBotonArte(api.rects, id, xB, yB, wB, hB, txt, art);
      }
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // FASE 220 · DERROTA: la desintegración de la copa vive SIEMPRE al
    // final del panel (también tras una repinta de hover — el fotograma
    // es determinista por fx.t: celdas borradas + trocitos en vuelo).
    pintaDesintegracion();
    tex.needsUpdate = true;
  }

  /** FASE 208 · modo 'stats': la CARTELA DE ESTADÍSTICAS del dueño
   *  (mockup estadisticas.png) pintada por c12 (_finCartela) SOBRE ESTE
   *  lienzo — mismo diseño que aprobó el dueño, sin arco ni cartelas
   *  negras: una tarjeta flotante que se cierra con la pala roja. */
  function drawStats(datos, hover) {
    // v3.10.18-BTN1 · hover SIEMPRE vivo (g._finHover — el rayo escribe ahí)
    // y la cartela se MUESTRA MÁS GRANDE: informe del dueño «hacer algo más
    // grande» — el plano 1,18 m pasa a ×1,3 (1,53 m) SOLO en este modo; la
    // tarjeta conserva sus proporciones del mockup y sube el clamp del
    // ancla en c12 (_finAncla) para no comerse el techo (2,85 m).
    api.hover = hover || (g && g._finHover) || api.hover;
    api.mode = 'stats';
    api.datos = datos || null;
    api.rects = [];
    lastArgs = null;
    mesh.scale.set(1.3, 1.3, 1);
    ctx.clearRect(0, 0, W, H);
    if (datos && g && typeof g._finCartela === 'function') {
      // el pintor del dueño vive en el juego: le presto ESTE contexto y le
      // presto el hover del banner (la pala volver responde al apuntado);
      // _menuMap null → rects en coordenadas de ESTE lienzo
      const mm0 = g._menuMap, mh0 = g.menuHover;
      g._menuMap = null;
      g.menuHover = api.hover;
      try {
        g._finCartela(ctx, api.rects, { x: 0, w: W }, H);
      } finally {
        g._menuMap = mm0;
        g.menuHover = mh0;
      }
    } else {
      // respaldo: título de la cartela mientras los datos llegan
      ctx.fillStyle = 'rgba(6,16,38,0.94)';
      roundRectPath(ctx, 160, 8, W - 320, H - 16, 34);
      ctx.fill();
      ctx.strokeStyle = 'rgba(73,144,232,0.85)';
      ctx.lineWidth = 3;
      roundRectPath(ctx, 160, 8, W - 320, H - 16, 34);
      ctx.stroke();
    }
    tex.needsUpdate = true;
  }

  /** Repinta el modo ACTIVO (llegada de arte, hover o idioma nuevo).
   *  v3.10.18-BTN1: el hover POR MANDO (g._finHover) viaja SIEMPRE — era la
   *  causa de que los 3 botones y la pala volver no cambiaran de estado. */
  function repinta() {
    if (!group.visible) return;
    const hv = (g && g._finHover) || api.hover;
    if (api.mode === 'panel') drawPanel(api.datos, hv);
    else if (api.mode === 'stats') drawStats(api.datos, hv);
    else if (lastArgs) draw(...lastArgs);
  }

  // v2.27: al cambiar el idioma con el cartel en pantalla se repinta en el idioma nuevo
  function langChanged() {
    if (group.visible) repinta();
  }

  // canvas expuesto SOLO lectura (diagnóstico/verificación headless)
  return api;
}

/* =====================================================================
 *  fase 274 · SET2 · TEXTO «NUEVO SET» / «NEW SET» (petición del dueño):
 *  «el panel de Nuevo set … lo vamos a eliminarlo completamente, en su
 *  lugar pondremos un texto con la tipografía corporativa que aparezca a
 *  1 metro sobre el centro de la mesa, simplemente con el texto "New SET"
 *  o "Nuevo SET". Aparece en 0,5 segundos, se mantiene 2 segundos y
 *  desaparece en 0,5 segundos. Ojo con la profundidad: este texto ha de
 *  verse por encima del marcador del fondo y de sus textos».
 *  · ADIÓS al cartel-IMAGEN de la fase 220 (nuevo_set.webp / new_set.webp)
 *    y a su deslizamiento lateral — el texto NO se mueve: funde a 1 en
 *    0,5 s, sostiene 2 s a opacidad plena y funde a 0 en 0,5 s.
 *  · TIPOGRAFÍA corporativa: Outfit 800 (la misma del lienzo del menú)
 *    en blanco con sombra suave oscura para leerse sobre el marcador.
 *  · POSICIÓN: centro de la MESA, 1 m SOBRE la superficie (tableTopY
 *    +1,0 = 1,76 m · z tableCenterZ — la misma de la fase 220).
 *  · PROFUNDIDAD (lección AUDIT8): renderOrder 12 — POR ENCIMA del panel
 *    del marcador (10) y del reloj/mensaje (11) que nacieron en AUDIT8,
 *    y del confeti (6) y la fanfarria (5); bajo el arco del menú (9998).
 *  · El canvas se repinta SOLO al disparar (idioma vivo) — cero coste por
 *    frame y sin carga asíncrona: el gate de la fase 221 jamás espera arte
 *    (el fallback sinArte de la 220 desaparece con la imagen).
 *  · El tic lo llama c12 (animate); el disparo lo da el vigilante de
 *    gameNo (_setBannerVigila — el juego N+1 de la serie acaba de abrir).
 *    La serie se reanuda 1,2 s antes: 3,0 s de cartel frente a 4,2 s.
 * ===================================================================== */
export function createNuevoSetBanner() {
  const ENTER_S = 0.5, HOLD_S = 2.0, EXIT_S = 0.5;
  const cv = document.createElement('canvas');
  cv.width = 1200; cv.height = 300;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;      // r83 · F179: texto nítido, sin mips
  tex.minFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: 0, depthWrite: false,
    side: THREE.FrontSide,
  });
  const W = 1.9, H = W * cv.height / cv.width;   // 1,9 × 0,475 m
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
  mesh.renderOrder = 12;             // fase 274 · SOBRE el marcador (10/11)
  mesh.visible = false;
  const group = new THREE.Group();
  group.add(mesh);
  group.position.set(0, DIMS.tableTopY + 1.0, DIMS.tableCenterZ);

  // estados: 'idle' → 'enter' → 'hold' → 'exit' → 'idle'
  let fase = 'idle';
  let t = 0;

  /** Repinta el texto con el idioma vivo (sólo al disparar — cero/frame). */
  const pinta = (lang) => {
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '800 150px Outfit, system-ui, sans-serif';
    c.shadowColor = 'rgba(2,6,16,0.62)';  // legible sobre el marcador
    c.shadowBlur = 26;
    c.fillStyle = '#ffffff';
    c.fillText(lang === 'en' ? 'New SET' : 'Nuevo SET', 600, 158);
    tex.needsUpdate = true;
  };

  const api = { group, mesh, update };

  /** Dispara la animación (idempotente: en marcha no la reinicia). */
  api.dispara = () => {
    if (fase !== 'idle') return;
    pinta((typeof TLang === 'function') ? TLang() : 'es');
    fase = 'enter';
    t = 0;
  };

  /** FASE 221 · GATE DEL SET (c12): true cuando el texto YA SALIÓ
   *  (idle tras la salida — o sin haber entrado nunca). El juego
   *  no se reanuda hasta fuera + 2 s (ver _setGateTic). */
  api.fuera = () => fase === 'idle';

  /** Tic por fotograma: opacidad pura (funde 0,5 · sostiene 2 · funde 0,5). */
  function update(dt) {
    if (fase === 'idle') {
      if (mesh.visible) { mesh.visible = false; mat.opacity = 0; }
      return;
    }
    if (!mesh.visible) mesh.visible = true;
    t += dt;
    if (fase === 'enter') {
      const k = Math.min(1, t / ENTER_S);
      mat.opacity = k;
      if (k >= 1) { fase = 'hold'; t = 0; }
    } else if (fase === 'hold') {
      mat.opacity = 1;
      if (t >= HOLD_S) { fase = 'exit'; t = 0; }
    } else if (fase === 'exit') {
      const k = Math.min(1, t / EXIT_S);
      mat.opacity = 1 - k;
      if (k >= 1) { fase = 'idle'; t = 0; mesh.visible = false; mat.opacity = 0; }
    }
  }

  return api;
}

/* =====================================================================
 *  FASE 221 · MAPA1 · MAPA DE CALOR REAL DE IMPACTOS SOBRE LA MESA
 *  -------------------------------------------------------------------
 *  Petición del dueño (spec completa): «al lado de la mesa podemos
 *  disponer de un botón que diga Detalle y que construya un verdadero
 *  mapa de calor». Sistema EXCLUSIVAMENTE de recopilación y
 *  visualización — NO toca la física CCD (sólo LEE los eventos 'table'
 *  que c12 le registra con el punto REAL de contacto).
 *
 *  · RECOGIDA    · c12._heatRegistra → registra(x, z, lado, tipo, t):
 *    anillo preasignado (TOPE impactos — cero asignaciones en el juego).
 *  · ACUMULACIÓN · rejilla 128×64 sobre las dimensiones reales de la
 *    mesa; cada impacto suma en su celda y decae a las vecinas
 *    (1 · 0,5 ortogonales · 0,25 diagonales) — nunca círculos sueltos:
 *    mapa de densidad CONTINUO.
 *  · SUAVIZADO   · gaussiano separable [1,4,6,4,1]/16 en dos pasadas —
 *    sin cuadrados ni discontinuidades.
 *  · GRADIENTE   · térmico del dueño (FIN1_TUNE.heatTermico): azul
 *    oscuro → azul/cian → verde → amarillo → naranja → rojo, con
 *    normalización 1-exp(-densidad/k) para que unos pocos puntos muy
 *    frecuentes no oculten el resto. Transición PROGRESIVA (lineal
 *    entre paradas, sin escalones).
 *  · REPRESENTACIÓN · CanvasTexture 512×256 (muestreo bilineal de la
 *    rejilla) sobre un PLANO de las dimensiones EXACTAS de la mesa
 *    (2·halfWidth × 2·halfLength) elevado 4,5 mm — anti Z-fighting,
 *    respeta red y líneas (dibujadas en la propia textura) y jamás
 *    sobresale de los límites de juego.
 *  · MODOS       · todos | tu | rival (| ambos = todos) — arquitectura
 *    lista para filtros nuevos · reset SIN recargar la partida.
 *  · RENDIMIENTO (Quest 3 / WebXR) · nada costoso en el bucle de
 *    render: la textura sólo se rehornea con el mapa VISIBLE y SUCIO,
 *    a ≤10 Hz (throttle 100 ms); recogida y actualización gráfica
 *    separadas; física y mapa totalmente independientes.
 * ===================================================================== */
export function createHeatmapMesa() {
  const NX = 128, NZ = 64;           // rejilla interna (spec del dueño)
  const CW = 512, CH = 256;          // textura (4×2 px por celda)
  const TOPE = 4096;                 // anillo de impactos por partido
  const ELEV = 0.0045;               // elevación anti Z-fighting (m)
  const HZ_MS = 100;                 // throttle de rehorneado (Quest 3)
  const HW = DIMS.tableHalfWidth, HL = DIMS.tableHalfLength,
    CZ = DIMS.tableCenterZ;
  const TERMICO = FIN1_TUNE.heatTermico;
  const K = FIN1_TUNE.heatVecinos;

  // —— datos PREASIGNADOS (cero asignaciones en el bucle)
  const dens = new Float32Array(NX * NZ);
  const tmpA = new Float32Array(NX * NZ);
  const tmpB = new Float32Array(NX * NZ);
  const rx = new Float32Array(TOPE);
  const rz = new Float32Array(TOPE);
  const rlad = new Uint8Array(TOPE);   // 0 = tu · 1 = rival
  const rtip = new Uint8Array(TOPE);   // 0 = bote · 1 = canto
  const rt = new Float64Array(TOPE);   // timestamp del impacto
  let nR = 0, pR = 0;                  // contador y puntero de escritura
  let modo = 'todos';
  let sucio = false;
  let ultPinta = 0;

  // —— lienzo + textura dinámica
  const canvas = document.createElement('canvas');
  canvas.width = CW;
  canvas.height = CH;
  const c2d = canvas.getContext('2d');
  const img = c2d ? c2d.createImageData(CW, CH) : null;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  // —— plano con las dimensiones EXACTAS de la superficie
  const geo = new THREE.PlaneGeometry(HW * 2, HL * 2);
  geo.rotateX(-Math.PI / 2);   // tumbado: u→x · canvas-top = mitad RIVAL (z −)
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, side: THREE.FrontSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ppHeatMesa';
  mesh.renderOrder = 1;        // sobre la mesa (0), bajo cartelas/confeti (5+)
  mesh.visible = false;
  mesh.position.set(0, DIMS.tableTopY + ELEV, CZ);
  mesh.userData.elev = ELEV;   // relayoutMesa (c07) reacomoda la elevación

  const pasaModo = (lad) => modo === 'todos' || modo === 'ambos' ||
    (modo === 'tu' && lad === 0) || (modo === 'rival' && lad === 1);

  /** suma UN impacto a la rejilla con reparto vecinal (sin círculos) */
  const acumula = (x, z) => {
    let ci = ((x + HW) / (HW * 2) * NX) | 0;
    let cj = ((z - CZ + HL) / (HL * 2) * NZ) | 0;
    if (ci < 0) ci = 0; else if (ci >= NX) ci = NX - 1;
    if (cj < 0) cj = 0; else if (cj >= NZ) cj = NZ - 1;
    dens[cj * NX + ci] += 1;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i2 = ci + di, j2 = cj + dj;
        if (i2 < 0 || i2 >= NX || j2 < 0 || j2 >= NZ) continue;
        dens[j2 * NX + i2] += (di && dj) ? 0.25 : 0.5;
      }
    }
  };

  /** reconstruye la rejilla DESDE EL ANILLO filtrando por modo */
  const reconstruye = () => {
    dens.fill(0);
    for (let i = 0; i < nR; i++) {
      if (!pasaModo(rlad[i])) continue;
      acumula(rx[i], rz[i]);
    }
  };

  /** gaussiano separable [1,4,6,4,1]/16 (dos pasadas, bordes sujetos) */
  const G = [1, 4, 6, 4, 1], GS = 16;
  const suaviza = () => {
    for (let j = 0; j < NZ; j++) {          // horizontal: dens → tmpA
      const fila = j * NX;
      for (let i = 0; i < NX; i++) {
        let s = 0;
        for (let k = -2; k <= 2; k++) {
          let ii = i + k;
          if (ii < 0) ii = 0; else if (ii >= NX) ii = NX - 1;
          s += dens[fila + ii] * G[k + 2];
        }
        tmpA[fila + i] = s / GS;
      }
    }
    for (let j = 0; j < NZ; j++) {          // vertical: tmpA → tmpB
      for (let i = 0; i < NX; i++) {
        let s = 0;
        for (let k = -2; k <= 2; k++) {
          let jj = j + k;
          if (jj < 0) jj = 0; else if (jj >= NZ) jj = NZ - 1;
          s += tmpA[jj * NX + i] * G[k + 2];
        }
        tmpB[j * NX + i] = s / GS;
      }
    }
  };

  /** color térmico CONTINUO por t (lineal entre paradas — sin escalones) */
  const termico = (t0) => {
    const t = t0 <= 0 ? 0 : t0 >= 1 ? 1 : t0;
    for (let s = 1; s < TERMICO.length; s++) {
      if (t <= TERMICO[s][0]) {
        const a = TERMICO[s - 1], b = TERMICO[s];
        const f = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
        return [a[1][0] + (b[1][0] - a[1][0]) * f,
          a[1][1] + (b[1][1] - a[1][1]) * f,
          a[1][2] + (b[1][2] - a[1][2]) * f];
      }
    }
    return TERMICO[TERMICO.length - 1][1];
  };

  /** pinta la textura: bilineal de la rejilla suavizada + líneas de mesa */
  const pinta = () => {
    if (!c2d || !img) return;
    const d = img.data;
    let p = 0;
    for (let py = 0; py < CH; py++) {
      let fy = (py / CH) * NZ - 0.5;
      if (fy < 0) fy = 0; else if (fy > NZ - 1) fy = NZ - 1;
      const j0 = fy | 0, j1 = Math.min(NZ - 1, j0 + 1), wj = fy - j0;
      for (let px = 0; px < CW; px++) {
        let fx = (px / CW) * NX - 0.5;
        if (fx < 0) fx = 0; else if (fx > NX - 1) fx = NX - 1;
        const i0 = fx | 0, i1 = Math.min(NX - 1, i0 + 1), wi = fx - i0;
        const v = (tmpB[j0 * NX + i0] * (1 - wi) + tmpB[j0 * NX + i1] * wi) *
          (1 - wj) +
          (tmpB[j1 * NX + i0] * (1 - wi) + tmpB[j1 * NX + i1] * wi) * wj;
        const n = v > 0 ? 1 - Math.exp(-v / K) : 0;
        const rgb = termico(n);
        const alfa = v > 0 ? Math.min(0.72, 0.10 + n * 0.65) : 0;
        d[p] = rgb[0]; d[p + 1] = rgb[1]; d[p + 2] = rgb[2];
        d[p + 3] = Math.round(alfa * 255);
        p += 4;
      }
    }
    c2d.clearRect(0, 0, CW, CH);
    c2d.putImageData(img, 0, 0);
    // red y líneas de la mesa respetadas (borde + central de dobles)
    c2d.strokeStyle = 'rgba(255,255,255,0.5)';
    c2d.lineWidth = 3;
    c2d.strokeRect(1.5, 1.5, CW - 3, CH - 3);
    c2d.lineWidth = 2;
    c2d.beginPath();
    c2d.moveTo(0, CH / 2); c2d.lineTo(CW, CH / 2);
    c2d.moveTo(CW / 2, 0); c2d.lineTo(CW / 2, CH);
    c2d.stroke();
  };

  /** tic por frame de c12 — rehornea SÓLO visible + sucio, ≤10 Hz */
  const update = () => {
    if (!mesh.visible || !sucio) return;
    const now = performance.now();
    if (now - ultPinta < HZ_MS) return;
    ultPinta = now;
    sucio = false;
    reconstruye();
    suaviza();
    pinta();
    tex.needsUpdate = true;
  };

  const api = {
    group: mesh, mesh, canvas, tex, update,
    /** registra un impacto (c12 _heatRegistra) — bote contado UNA vez */
    registra(x, z, lado, tipo, t) {
      const i = pR;
      rx[i] = x; rz[i] = z;
      rlad[i] = lado === 'rival' ? 1 : 0;
      rtip[i] = tipo === 'canto' ? 1 : 0;
      rt[i] = t || performance.now();
      nR = Math.min(nR + 1, TOPE);
      pR = (pR + 1) % TOPE;
      if (pasaModo(rlad[i])) {
        acumula(x, z);
        sucio = true;
      }
    },
    /** nueva recopilación SIN recargar la partida */
    reset() {
      nR = 0; pR = 0;
      dens.fill(0);
      sucio = true;
    },
    setModo(m) {
      if (m !== 'todos' && m !== 'tu' && m !== 'rival' && m !== 'ambos') return;
      modo = m;
      reconstruye();
      sucio = true;
    },
    getModo() { return modo === 'ambos' ? 'todos' : modo; },
    /** activa/desactiva la visualización sobre la mesa 3D */
    ver(v) {
      mesh.visible = !!v;
      if (v) { sucio = true; ultPinta = 0; }   // rehorneado INMEDIATO
    },
    /** lectura para sondas headless (sin tocar el bucle) */
    estado() {
      let max = 0, suma = 0;
      for (let i = 0; i < dens.length; i++) {
        if (dens[i] > max) max = dens[i];
        suma += dens[i];
      }
      return { modo: api.getModo(), total: nR, vis: mesh.visible,
        maxDens: max, sumaDens: suma, sucio };
    },
  };
  return api;
}

/** r115 · RETIRO DEL DUEÑO: el cartel de la REPETICIÓN del mejor
 *  intercambio (r61) se suprimió con todo el sistema de replay — el
 *  constructor propio del cartel ya no existe. */

export function createConfetti() {
  // v2.35: lluvia MUCHO más densa (120 -> 430) y repartida también sobre
  // tu campo, para que el confeti del Clown estorbe la visión y el golpeo.
  const N = 430;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const fall = new Float32Array(N);
  const sway = new Float32Array(N);
  const phase = new Float32Array(N);
  const palette = [
    [1.0, 0.83, 0.36], [1.0, 0.42, 0.34], [0.34, 0.78, 1.0],
    [0.48, 0.88, 0.48], [0.9, 0.48, 0.88], [1.0, 1.0, 1.0],
  ];
  const topY = 2.45;
  const floorY = 0.85;
  // v3.6.50 (r58) · CAZABLE por las palas CLON del SÚPER CLONACIÓN: las
  // partículas muertas por kill(i) dejan de caer y de RENACER hasta que
  // la ráfaga termina (reviven TODAS al apagarse — celebraciones limpias).
  // Contador de muertos = revive sin barrer con cierres (cero allocs).
  const dead = new Uint8Array(N);
  let nMuertos = 0;
  // banda z: media mesa rival + TODA tu zona (el jugador está en z>0)
  const zMin = DIMS.tableCenterZ - 1.0;
  const zSpan = 3.2;   // hasta z≈+0,6: delante de tu cara, estorba el golpeo
  const reset = (i, first) => {
    pos[i * 3] = (Math.random() * 2 - 1) * 1.05;
    pos[i * 3 + 1] = first ? floorY + Math.random() * (topY - floorY) : topY;
    pos[i * 3 + 2] = zMin + Math.random() * zSpan;
    fall[i] = 0.32 + Math.random() * 0.42;   // caída lenta: queda más tiempo
    sway[i] = 0.12 + Math.random() * 0.2;
    phase[i] = Math.random() * Math.PI * 2;
    const c = palette[(Math.random() * palette.length) | 0];
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  };
  for (let i = 0; i < N; i++) reset(i, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.036, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false,
  }));
  points.visible = false;
  points.renderOrder = 6;

  let t = 0;
  const update = (dt, active) => {
    if (!active) {
      points.visible = false;
      if (nMuertos) { for (let i = 0; i < N; i++) dead[i] = 0; nMuertos = 0; }
      return;
    }
    points.visible = true;
    t += dt;
    for (let i = 0; i < N; i++) {
      if (dead[i]) continue;   // cazado por un clon: fuera hasta la próxima ráfaga
      pos[i * 3 + 1] -= fall[i] * dt;
      pos[i * 3] += Math.sin(t * 2.4 + phase[i]) * sway[i] * dt;
      pos[i * 3 + 2] += Math.cos(t * 1.8 + phase[i]) * sway[i] * dt * 0.6;
      if (pos[i * 3 + 1] < floorY) reset(i, false);
    }
    geo.attributes.position.needsUpdate = true;
  };

  /* v3.6.50 · kill(i): el clon atrapó este confeto — muere sin renacer.
   * pos/N expuestos (solo lectura) para el barrido de los clones. */
  const kill = (i) => {
    if (i >= 0 && i < N && !dead[i]) { dead[i] = 1; nMuertos++; }
  };

  return { points, update, kill, pos, N };
}

/* =====================================================================
 *  MULTIJUGADOR ONLINE (v2.19) · P2P WebRTC vía PeerJS (sin servidor propio)
 *  - El anfitrión crea una sala con código de 5 caracteres (id ppxr3-CODE).
 *  - El invitado introduce el código con un teclado dibujado en el menú.
 *  - Canal de datos: poses de pala (20 Hz), estado de la bola (el dueño la
 *    simula y la emite), eventos de física y estado del partido.
 *  - VOZ: llamada de medios WebRTC entre ambos (micrófono del navegador).
 *    v2.25: la LLAMA el INVITADO al ID de la sala (el anfitrión responde).
 *    Antes llamaba el anfitrión a su PROPIO id: bucle hacia sí mismo y el
 *    rival sin voz. El micrófono se pide al crear/unirse (gesto 2D del menú,
 *    fuera de VR): el cambio de ruta de audio de Android ocurre ANTES de la
 *    sesión inmersiva y el WebAudio del juego no se queda mudo.
 *  Autoridad: el ANFITRIÓN lleva las reglas y el marcador; el invitado
 *  recibe el estado (reglas sombra). Marco de coordenadas:
 *  · EMISIÓN en CRUDO (posiciones locales tal cual) y RECEPCIÓN con UNA
 *    rotación de 180° en Y alrededor del centro de la mesa: (x,z)->(-x,-3.2-z).
 *    v2.25: ANTES se transformaba al emitir Y también al recibir — doble
 *    espejo: el rival aparecía en TU mismo lado y las bolas eran fantasmas.
 *    La involución aplicada UNA vez es el cambio de marco correcto (ambos
 *    mundos son copias idénticas que se miran de frente).
 *  · SINCRONÍA POR PUNTO DE VISTA: el anfitrión etiqueta los datos desde SU
 *    perspectiva ('player'=anfitrión). En el invitado 'player' soy YO, así
 *    que applySync intercambia marcador y sacador, remapea las causas de los
 *    puntos y genera megafonía local (antes el invitado callaba y veía el
 *    marcador invertido).
 * ===================================================================== */

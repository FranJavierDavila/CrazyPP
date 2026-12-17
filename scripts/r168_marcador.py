#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r168 · MARCADOR NUEVO en c12 + c06 + c00:
- c12: los cuerpos de _banderaDibuja/_avatarDibuja/_marcoDibuja se mudan
  a c08 como únicas copias (sbDibuja*) y los métodos delegan (sin morralla);
  hallProfile/onPeerHall comparten el NOMBRE (nm) junto a pv/av/mc —
  «datos pasados como parámetros compartidos» del dueño; scoreboardUpdate
  pasa identidad de ambos lados + temporizador + gameNo.
- c06: Rules.matchT0 sellado en startMatch (TODOS los modos, un punto).
- c00: claves nuevas sb_setof/sb_set1/sb_record/sb_surv2 (es/en)."""
import sys

F_C12 = '/home/z/my-project/src/game/core/c12_pingponggame.js'
F_C06 = '/home/z/my-project/src/game/core/c06_logros_stats_ia_rival.js'
F_C00 = '/home/z/my-project/src/game/core/c00_pre_three.js'

OLD_BANDERA = """  _banderaDibuja(c, x, y, w, h, paisId) {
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
  }"""

OLD_AVATAR = """  /** AVATAR procedural (busto geométrico escalable con U = r/30). */
  _avatarDibuja(c, cx, cy, r, avId) {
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
      default:   // pinguino
        cuerpo(c1); disco(c1, 0, -10, 13);
        disco(c2, 0, -4, 9);              // panza
        ojo(-4, -14, '#ffffff', 2.4); ojo(4, -14, '#ffffff', 2.4);
        tri('#ff9b43', [[-3, -9], [3, -9], [0, -4]]);
    }
    c.restore();
  }"""

OLD_MARCO = """  /** MARCO circular del avatar (anillo + laurel puntual en los altos). */
  _marcoDibuja(c, cx, cy, r, marcoId) {
    const m = marcoDe(marcoId);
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
  }"""

P_C12 = [
    # 1 · import de los pintadores únicos (c08)
    ("import { HALL, applyHallVariant, createBounceMarkers, createCalibPanel, createChampRoom, createConfetti, createFanfareBanner, createHall, createScoreboard, drawArcanoPanel, drawArcanoSalir, drawHallGloria, drawHallSign, montarArcano, updateArcanoFx, updateHallFx } from './c08_hall_hud.js';",
     "import { HALL, applyHallVariant, createBounceMarkers, createCalibPanel, createChampRoom, createConfetti, createFanfareBanner, createHall, createScoreboard, drawArcanoPanel, drawArcanoSalir, drawHallGloria, drawHallSign, montarArcano, sbDibujaAvatar, sbDibujaBandera, sbDibujaMarco, updateArcanoFx, updateHallFx } from './c08_hall_hud.js';", 1),
    # 2 · los tres pintadores: única copia en c08, el método delega
    (OLD_BANDERA,
     """  _banderaDibuja(c, x, y, w, h, paisId) {
    sbDibujaBandera(c, x, y, w, h, paisId);   // r168 · única copia (c08)
  }""", 1),
    (OLD_AVATAR,
     """  /** AVATAR procedural (busto geométrico escalable con U = r/30). */
  _avatarDibuja(c, cx, cy, r, avId) {
    sbDibujaAvatar(c, cx, cy, r, avId);   // r168 · única copia (c08)
  }""", 1),
    (OLD_MARCO,
     """  /** MARCO circular del avatar (anillo + laurel puntual en los altos). */
  _marcoDibuja(c, cx, cy, r, marcoId) {
    sbDibujaMarco(c, cx, cy, r, marcoId);   // r168 · única copia (c08)
  }""", 1),
    # 3 · el nombre propio viaja en la ficha (parámetro compartido)
    ("""      nv: nivelDe((this.stats && this.stats.data.xp) || 0),
    };""",
     """      nv: nivelDe((this.stats && this.stats.data.xp) || 0),
      // r168 · MARCADOR: el nombre viaja con la ficha (parámetro
      // compartido) — el rival humano aparece con SU nombre en el panel
      // rojo (el saneo vive en onPeerHall).
      nm: ppPlayerName() || '',
    };""", 1),
    # 4 · recepción saneada del nombre
    ("""        nv: Math.max(1, Math.min(99, num(hp.nv) || 1)),
      };""",
     """        nv: Math.max(1, Math.min(99, num(hp.nv) || 1)),
        // r168 · nombre del rival para el marcador (limpio y acotado)
        nm: (typeof hp.nm === 'string')
          ? hp.nm.replace(/[\\u0000-\\u001f<>]/g, '').trim().slice(0, 12)
          : '',
      };""", 1),
    # 5 · identidad + temporizador hacia el marcador
    ("""      // v3.6.29 · MEJOR DE 3: la serie vive en el marcador
      gamesPlayer: this.rules.gamesPlayer,
      gamesAi: this.rules.gamesAi,
      bestOf: this.rules.bestOf,""",
     """      // v3.6.29 · MEJOR DE 3: la serie vive en el marcador
      gameNo: this.rules.gameNo,
      gamesPlayer: this.rules.gamesPlayer,
      gamesAi: this.rules.gamesAi,
      bestOf: this.rules.bestOf,
      // r168 · MARCADOR NUEVO: identidad de los dos lados (marco+avatar,
      // nombre, bandera) y TEMPORIZADOR de partida (mm:ss desde el
      // startMatch). Contra la máquina, marco básico+avatar ROBOT; en
      // online, la ficha del humano (_hallPeer: pv/av/mc/nm por hello2).
      timer: this.rules.matchT0
        ? Math.max(0, Math.floor((Date.now() - this.rules.matchT0) / 1000))
        : 0,
      pName: ppPlayerName() || T('no_name'),
      pPais: (this._perfil && this._perfil.pais) || '',
      pAvatar: (this._perfil && this._perfil.avatar) || 'pinguino',
      pMarco: (this._perfil && this._perfil.marco) || 'bronce',
      rName: (this.rules.oppLabel === 'rival' && this.net && this.net.online)
        ? ((this._hallPeer && this._hallPeer.nm) || T('sb_rival'))
        : this.rules.opp(),
      rPais: (this.rules.oppLabel === 'rival' && this.net && this.net.online)
        ? ((this._hallPeer && this._hallPeer.pv) || '') : '',
      rAvatar: (this.rules.oppLabel === 'rival' && this.net && this.net.online)
        ? ((this._hallPeer && this._hallPeer.av) || 'pinguino') : 'robot',
      rMarco: (this.rules.oppLabel === 'rival' && this.net && this.net.online)
        ? ((this._hallPeer && this._hallPeer.mc) || 'bronce') : 'bronce',""", 1),
]

P_C06 = [
    ("""    this.onMatchStart = null;
  }""",
     """    this.onMatchStart = null;
    // r168 · TEMPORIZADOR DE PARTIDA: arranque del cronómetro (el
    // marcador nuevo lo pinta mm:ss en el centro). Los caminos de
    // arranque pasan por aquí: un solo punto, todos los modos.
    this.matchT0 = 0;
  }""", 1),
]

with open(F_C06, 'r', encoding='utf-8') as fh:
    src06 = fh.read()
i0 = src06.find('  startMatch(')
assert i0 > 0, 'startMatch no encontrado en c06'
frag = src06[i0:i0 + 400]
nl = frag.find('{')
assert nl > 0
P_C06.append((
    src06[i0:i0 + nl + 1],
    src06[i0:i0 + nl + 1] + '\n    this.matchT0 = Date.now();   // r168 · arranca el cronómetro del marcador',
    1,
))

P_C00 = [
    ("""    sb_bo: 'MEJOR DE {n}',""",
     """    sb_bo: 'MEJOR DE {n}',
    sb_setof: 'SET {n} / {m}',   // r168 · marcador nuevo (centro)
    sb_set1: 'SET {n}',   // r168 · partido a juego único
    sb_record: 'RÉCORD',   // r168 · panel derecho en supervivencia
    sb_surv2: 'SUPERVIVENCIA',   // r168 · título compacto del centro""", 1),
]

# la tabla en: «sb_bo: 'BEST OF {n}',» es única (la es dice MEJOR DE)
with open(F_C00, 'r', encoding='utf-8') as fh:
    src00 = fh.read()
iEn = src00.find("sb_bo: 'BEST OF {n}',")
assert iEn > 0, 'sb_bo en no encontrado'
P_C00.append((
    "sb_bo: 'BEST OF {n}',",
    """sb_bo: 'BEST OF {n}',
    sb_setof: 'SET {n} / {m}',   // r168 · marcador nuevo (centro)
    sb_set1: 'SET {n}',   // r168 · partido a juego único
    sb_record: 'BEST',   // r168 · panel derecho en supervivencia
    sb_surv2: 'SURVIVAL',   // r168 · título compacto del centro""",
    1,
))

mal = []
for ruta, parches in ((F_C12, P_C12), (F_C06, P_C06), (F_C00, P_C00)):
    with open(ruta, 'r', encoding='utf-8') as fh:
        S = fh.read()
    for i, (old, new, nn) in enumerate(parches):
        cc = S.count(old)
        if cc != nn:
            mal.append((ruta.split('/')[-1], i, old[:70], cc, nn))
            continue
        S = S.replace(old, new)
    with open(ruta, 'w', encoding='utf-8') as fh:
        fh.write(S)
if mal:
    for f, i, o, cc, nn in mal:
        print(f'✗ {f} parche {i} «{o}…»: {cc} (esperaba {nn})')
    sys.exit(1)
print('✓ c12 + c06 + c00 parcheados (r168)')

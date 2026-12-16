#!/usr/bin/env python3
"""MJ1c · PORTE del diseño MJ1b de tarjetas (perdido en la mezcla AVT1) +
ESCALADO al mockup del dueño sobre la C ensanchada (1472→1800).

Reemplaza en c12: _multiLanding · _mjmsFila · _multiBusca · _multiAmigos.
El diseño MJ1b (tarjeta navy+borde cian, marco+avatar r44→54, ELO/XP grandes,
acciones FUERA alineadas por fila) se re-deriva con las nuevas medidas:
filas 148 px, ELO a w-250, grupo XP centrado en w-150, acciones 200/132+56."""
import re
from pathlib import Path

C12 = Path('/home/z/my-project/src/game/core/c12_pingponggame.js')

FILA = '''  _mjmsFila(rects, x, y, w, h, f, modo) {
    if (!f) return;
    const c = this.menuCanvas.getContext('2d');
    const soc = this.social;
    const cy = y + h / 2;
    const hovered = this.menuHover.includes(rects.length) ||
      this.menuHover.includes(rects.length + 1) ||
      this.menuHover.includes(rects.length + 2);
    // MJ1 · LA TARJETA: región enmarcada (placa navy + borde cian), un
    // punto MÁS CLARA que el fondo para que se distinga como el mockup
    c.save();
    this._vestRR(c, x, y, w, h, 24);
    c.fillStyle = hovered ? 'rgba(38,62,98,0.92)' : 'rgba(28,48,80,0.85)';
    c.fill();
    if (hovered) {
      c.shadowColor = 'rgba(77,171,247,0.55)';
      c.shadowBlur = 18;
    }
    c.strokeStyle = hovered ? '#4dabf7' : 'rgba(77,171,247,0.85)';
    c.lineWidth = 3;
    c.stroke();
    c.restore();
    // MARCO + AVATAR grandes (identificación del dueño) + punto de conexión
    const avId = f.av || 'pinguino';
    const mcId = (typeof f.mc === 'string' && f.mc) ? f.mc : 'bronce';
    const rAv = 54;                      // MJ1c · mockup: iconos GRANDES
    const cxAv = x + 76;
    this._avatarDibuja(c, cxAv, cy, sbRadioAvatarEnMarco(mcId, rAv), avId);
    this._marcoDibuja(c, cxAv, cy, rAv, mcId);
    const yoSoy = soc && f.pid === soc.pid;
    const online = yoSoy || (modo === 'amigos' ? !!soc && soc.amigoOnline(f.pid)
      : (f.hace || 0) < 45);
    c.fillStyle = online ? '#51cf66' : '#e03131';
    c.strokeStyle = 'rgba(8,12,24,0.85)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(cxAv + 40, cy + 40, 10, 0, Math.PI * 2);
    c.fill(); c.stroke();
    // nombre grande (+ «(tú)»)
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#ffffff';
    c.font = '800 34px Outfit, system-ui, sans-serif';
    let nom = String(f.n || T('rs_jugador'));
    if (nom.length > 11) nom = nom.slice(0, 10) + '…';
    if (yoSoy) nom += ' ' + T('mj_tu');
    c.fillText(nom, x + 148, y + 54);
    // línea 2: bandera + nivel del XP real (o estado de sala si lo hay)
    if (f.pais) this._banderaDibuja(c, x + 150, y + 70, 44, 26, f.pais);
    c.font = '700 24px Outfit, system-ui, sans-serif';
    const esDuel = f.mj === 'duelos';
    if (modo !== 'amigos' && f.st === 'sala' && f.vis !== 'pub') {
      c.fillStyle = '#ffd45e';
      c.fillText(T('mj_sala_pri'), x + 206, y + 106);
    } else if (modo !== 'amigos' && f.st === 'juego') {
      c.fillStyle = '#8fa0b0';
      c.fillText(T('mj_enjuego'), x + 206, y + 106);
    } else if (modo !== 'amigos' && f.st === 'sala' && f.vis === 'pub') {
      c.fillStyle = esDuel ? '#d6bcfa' : '#8ce99a';
      c.fillText(T(esDuel ? 'mj_modo_duel' : 'mj_modo_norm'),
        x + 206, y + 106);
    } else {
      c.fillStyle = '#8ce99a';
      c.fillText(T('perfil_nivel') + ' ' + (nivelDe(f.xp || 0) | 0),
        x + 206, y + 106);
    }
    // ELO y EXP GRANDES con holgura (MJ1c · «que la información respire»):
    // el ELO alinea a dcha en w-250 y el grupo insignia+número se CENTRA
    // en w-150 — sin solapes; los BOTONES (Entrar/Invitar/★/Quitar) van
    // FUERA de la tarjeta, a su derecha, alineados por fila (petición del
    // dueño), así la placa enmarcada sólo lleva identificación + cifras
    const xEloR = x + w - 250;
    const cxXp = x + w - 150;
    const txtElo =
      String(modo === 'amigos' && f.elo == null ? '—' : (f.elo | 0));
    const txtXp =
      String(modo === 'amigos' && f.xp == null ? '—' : (f.xp | 0));
    if (modo !== 'lista') {
      c.fillStyle = '#8fa0b0';
      c.font = '800 18px Outfit, system-ui, sans-serif';
      c.textAlign = 'right';
      c.fillText(T('mj_col_elo'), xEloR, y + 40);
      c.textAlign = 'center';
      c.fillText(T('mj_col_xp'), cxXp, y + 40);
    }
    c.textAlign = 'right';
    c.fillStyle = '#eef3f8';
    c.font = '800 36px Outfit, system-ui, sans-serif';
    c.fillText(txtElo, xEloR, y + 88);
    // grupo insignia+número CENTRADO (insignia 38 + hueco 9 + número) —
    // la anchura se mide, así el número jamás pisa la insignia
    c.font = '800 32px Outfit, system-ui, sans-serif';
    const wXp = c.measureText(txtXp).width;
    const gL = cxXp - (47 + wXp) / 2;
    const xpArt = this._icoArt.xp;
    if (xpArt && xpArt.complete && xpArt.naturalWidth)
      c.drawImage(xpArt, gL, y + 52, 38, 38);
    c.textAlign = 'left';
    c.fillText(txtXp, gL + 47, y + 88);
    // ACCIONES — FUERA de la tarjeta (x+w+12), centradas en la fila y
    // SIEMPRE alineadas entre filas; nunca sobre mi propia tarjeta
    if (!yoSoy) {
      const xA = x + w + 12;
      const btn = this._menuBtn;
      if (modo === 'amigos') {
        // r185 · amigo CONECTADO: INVITAR + QUITAR · sin conexión: QUITAR
        const vivoAm = f.st !== 'off' && f.st !== undefined;
        if (vivoAm) {
          btn('mjinv:' + f.pid, xA, y + 44, 132, 60,
            T('rs_invitar'), false, undefined, undefined, 25);
        }
        btn('mjamigos:quit:' + f.pid, xA + (vivoAm ? 144 : 0), y + 44, 112,
          60, T('mj_amigos_quitar'), false, undefined, undefined, 21);
      } else if (f.st === 'sala' && f.vis === 'pub' && f.code) {
        // r140 · el id congela el CÓDIGO (la lista se re-polla cada 6 s)
        btn('mjsal:' + f.code, xA, y + 42, 200, 64,
          T('mj_entrar'), true, undefined, undefined, 28);
      } else if (f.st !== 'juego') {
        btn('mjinv:' + f.pid, xA, y + 44, 132, 60,
          T('rs_invitar'), false, undefined, undefined, 25);
        btn('mjamigos:add:' + f.pid, xA + 144, y + 44, 56, 60, '★',
          false, undefined, undefined, 28);
      }
    }
  }'''

LANDING = '''  _multiLanding(rects) {
    const c = this.menuCanvas.getContext('2d');
    const soc = this.social;
    const { x0, w0 } = this._multiEnC();
    const mm0 = this._menuMap;
    this._menuMap = null;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    // — CHIP «N en línea» bajo el cabezal (el título lo pinta el arco:
    //    r185 evita el duplicado que mostraba la primera captura) —
    let y = 104;
    const nOn = (soc && soc.on) ? (soc.nOnline + 1) : null;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    if (nOn != null) {
      c.font = '700 28px Outfit, system-ui, sans-serif';
      const et = T('mj_online_n', { n: nOn });
      const wEt = c.measureText(et).width;
      c.fillStyle = nOn > 1 ? '#51cf66' : '#8fa0b0';
      c.fillText(et, x0 + w0 - wEt - 22, y + 12);
      c.beginPath();
      c.arc(x0 + w0 - wEt - 38, y + 3, 9, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = '#8fa0b0';
      c.font = '600 22px Outfit, system-ui, sans-serif';
      c.textAlign = 'right';
      c.fillText(T('mj_sin_soc'), x0 + w0, y + 12);
      c.textAlign = 'left';
    }
    y = 170;
    if (this._dueloPend) {
      // r74 · FASE 170 · duelo EN ESPERA: aceptar también desde aquí
      const btn0 = this._menuBtn;
      btn0('page:dueloask', x0, y, w0, 78, T('dueloask_t'), false,
        undefined, undefined, 26);
      y += 94;
    }
    // r79 · SALA EN ESPERA: tarjeta viva sobre las columnas (GESTIONAR
    // vuelve al panel de espera; CANCELAR es cancelar) — idéntica a r79.
    if (this._salaEnEspera && this.net && this.net.status === 'waiting' &&
        !this.net.online) {
      this._vestRR(c, x0 - 12, y - 6, w0 + 24, 148, 22);
      c.fillStyle = 'rgba(44,28,4,0.88)';
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = '#ffb340';
      c.stroke();
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = '#ffd45e';
      c.font = '800 27px Outfit, system-ui, sans-serif';
      c.fillText(T('hub_multi_espera', { c: this.net.code }) + ' · ' +
        (this.net.visSala === 'pub' ? T('mj_pub_t') : T('mj_pri_t')),
        x0, y + 24);
      c.fillStyle = '#9aa7b4';
      c.font = '600 21px Outfit, system-ui, sans-serif';
      c.fillText(T('mj_waiting'), x0, y + 58);
      const btn1 = this._menuBtn;
      btn1('net:gestiona', x0, y + 78, (w0 - 24) / 2, 56,
        T('btn_gestiona'), true, undefined, undefined, 22);
      btn1('net:cancel', x0 + (w0 + 24) / 2, y + 78, (w0 - 24) / 2, 56,
        T('btn_cancel_room'), false, undefined, undefined, 22);
      y += 162;
    }
    // — DOS COLUMNAS (560 + 28 + 1092 = 1680 de la C ensanchada MJ1c) —
    const wI = 560;
    const wD = w0 - wI - 28;
    const xR = x0 + wI + 28;
    // IZQUIERDA · 4 accesos con el arte del dueño (barras 130 px MJ1c)
    this._mjArtBtn(rects, 'mjbusca', x0, y, wI, 130, T('mj_buscar_t'),
      'mBuscar');
    this._mjArtBtn(rects, 'mjcrear', x0, y + 146, wI, 130,
      T('mj_crear_btn'), 'mCrear');
    this._mjArtBtn(rects, 'net:join', x0, y + 292, wI, 130,
      T('mj_codigo_btn'), 'mCodigo');
    this._mjArtBtn(rects, 'mjamigos', x0, y + 438, wI, 130,
      T('mj_amigos_btn'), 'mAmigos');
    // DERECHA · panel de conectados con scroll (mecánica r178/r180)
    const yMax = 1160;
    this._vestRR(c, xR, y, wD, yMax - y, 22);
    c.fillStyle = 'rgba(8,12,24,0.62)';
    c.fill();
    c.strokeStyle = 'rgba(232,180,90,0.3)';
    c.lineWidth = 3;
    c.stroke();
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#e8b45a';
    c.font = '800 30px Outfit, system-ui, sans-serif';
    c.fillText(T('mj_enlinea_t'), xR + 24, y + 44);
    // cabeceras de columna ELO / EXP (alineadas con las columnas MJ1c de
    // las tarjetas: ELO termina en w-250 y el grupo XP centra en w-150)
    c.fillStyle = '#8fa0b0';
    c.font = '800 20px Outfit, system-ui, sans-serif';
    c.textAlign = 'right';
    const wFil = wD - 32;
    const cardW = wFil - 224;      // tarjeta + 12 + zona de acciones 212
    c.fillText(T('mj_col_elo'), xR + 16 + cardW - 250, y + 80);
    c.textAlign = 'center';
    c.fillText(T('mj_col_xp'), xR + 16 + cardW - 150, y + 80);
    const filas = this._mjmsFilas();
    const rowsY0 = y + 96;
    const rowH = 148, gap = 14, pitch = rowH + gap;
    const vis = Math.max(1, Math.floor((yMax - 16 - rowsY0) / pitch));
    this._mjmsScrollMax = Math.max(0, filas.length - vis);
    this._mjmsScroll = Math.min(Math.max(0, this._mjmsScroll || 0),
      this._mjmsScrollMax);
    c.save();
    c.beginPath();
    c.rect(xR + 2, rowsY0 - 6, wD - 26, yMax - rowsY0 - 6);
    c.clip();
    for (let i = this._mjmsScroll;
         i < Math.min(filas.length, this._mjmsScroll + vis); i++) {
      this._mjmsFila(rects, xR + 16, rowsY0 + (i - this._mjmsScroll) * pitch,
        cardW, rowH, filas[i], 'lista');
    }
    c.restore();
    // raíl de scroll arrastrable (r180: fracción vertical al punto)
    if (this._mjmsScrollMax > 0) {
      const railX = xR + wD - 22;
      this._mjmsRail(rects, 'mjms', railX, rowsY0, yMax - 16,
        this._mjmsScroll, this._mjmsScrollMax);
    }
    if (!filas.length) {
      c.fillStyle = '#9aa7b4';
      c.font = '600 24px Outfit, system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText(soc ? T('mj_sin_pub') : T('mj_sin_soc'),
        xR + 30, rowsY0 + 60);
    }
    c.restore();
    this._menuMap = mm0;
  }'''

BUSCA = '''  _multiBusca(rects) {
    const c = this.menuCanvas.getContext('2d');
    const btn = this._menuBtn;
    const soc = this.social;
    const { x0, w0 } = this._multiEnC();
    const mm0 = this._menuMap;
    this._menuMap = null;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    // r187 · SIN volver ni título propios: la concha los aporta ahora
    // (shell mjbusca: título + icono + volver-arte a page:multi) — antes
    // esta página duplicaba ambos y el botón de texto quedaba flotando
    // sobre los resultados. La caja de búsqueda sube al hueco (250).
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    // — CAJA DE BÚSQUEDA (texto + cursor + placeholder) —
    const q = (this._mjBuscaQ || '');
    this._vestRR(c, x0, 250, w0, 92, 20);
    c.fillStyle = 'rgba(8,12,24,0.72)';
    c.fill();
    c.strokeStyle = 'rgba(232,180,90,0.4)';
    c.lineWidth = 3;
    c.stroke();
    c.font = '700 34px Outfit, system-ui, sans-serif';
    c.fillStyle = q ? '#ffffff' : '#8fa0b0';
    const visQ = q.length > 16 ? '…' + q.slice(-15) : q;
    c.fillText(visQ + (q ? '_' : ''), x0 + 28, 308);
    if (!q) {
      c.font = '600 26px Outfit, system-ui, sans-serif';
      c.fillStyle = '#8fa0b0';
      c.fillText(T('mj_busca_hint'), x0 + 28, 308);
    }
    // — RESULTADOS (scroll r178/r180 con raíl propio mjbs) —
    // MJ1 · SIN caja contenedora (el dueño la retira en esta cartela):
    // las tarjetas enmarcadas flotan directamente sobre el fondo
    const rowsY0 = 384;
    const yMax = 962;
    const lista = soc ? (soc.lista || []) : [];
    const qN = q.trim().toLowerCase();
    const res = qN
      ? lista.filter((j) => String(j.n || '').toLowerCase().indexOf(qN) >= 0)
      : lista.slice();
    const rowH = 148, pitch = rowH + 14;
    const cardW = w0 - 32 - 224;   // MJ1c · tarjeta + zona de acciones 212
    const vis = Math.max(1, Math.floor((yMax - rowsY0) / pitch));
    this._mjbsScrollMax = Math.max(0, res.length - vis);
    this._mjbsScroll = Math.min(Math.max(0, this._mjbsScroll || 0),
      this._mjbsScrollMax);
    c.save();
    c.beginPath();
    c.rect(x0 + 2, rowsY0 - 6, w0 - 26, yMax - rowsY0 + 6);
    c.clip();
    for (let i = this._mjbsScroll;
         i < Math.min(res.length, this._mjbsScroll + vis); i++) {
      this._mjmsFila(rects, x0 + 16, rowsY0 + (i - this._mjbsScroll) * pitch,
        cardW, rowH, res[i], 'lista');
    }
    c.restore();
    if (this._mjbsScrollMax > 0) {
      this._mjmsRail(rects, 'mjbs', x0 + w0 - 22, rowsY0, yMax,
        this._mjbsScroll, this._mjbsScrollMax);
    }
    if (soc && !soc.onlineOk) {
      // primer poll en vuelo: el estado «Buscando rivales…» del mock
      const pal = this._icoArt.mBuscando;
      if (pal && pal.complete && pal.naturalWidth)
        c.drawImage(pal, x0 + 24, rowsY0 + 6, 52, 52);
      c.fillStyle = '#9aa7b4';
      c.font = '600 26px Outfit, system-ui, sans-serif';
      c.fillText(T('mj_buscando'), x0 + 92, rowsY0 + 40);
    } else if (qN && !res.length) {
      c.fillStyle = '#9aa7b4';
      c.font = '600 26px Outfit, system-ui, sans-serif';
      c.fillText(T('mj_sin_busca', { q: q.trim().slice(0, 12) }),
        x0 + 24, rowsY0 + 44);
    }
    // — TECLADO EN PANTALLA (ids bkey:*) —
    const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const ids = [];
    for (const ch of CHARS) ids.push('bkey:' + ch);
    ids.push('bkey:sp', 'bkey:del');
    this._menuBandas(rects, [
      { tipo: 'teclado', chars: CHARS + '␣⌫', ids, cols: 7, fs: 30 },
      // r187 · fuera la celda VOLVER del teclado: el volver de esta página
      // es el de la concha (shell mjbusca → page:multi, arte pala roja)
      { tipo: 'filaN', wFr: [0.35, 0.65], cells: [
        { id: 'bkey:del', et: '⌫' },
        { id: 'bkey:sp', et: T('mj_espacio') },
      ] },
    ], { y0: 1000, yMax: 1270, gap: 10 });
    c.restore();
    this._menuMap = mm0;
  }'''

AMIGOS = '''  _multiAmigos(rects) {
    const c = this.menuCanvas.getContext('2d');
    const soc = this.social;
    const { x0, w0 } = this._multiEnC();
    const mm0 = this._menuMap;
    this._menuMap = null;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    // r187 · SIN volver ni título propios: la concha los aporta (shell
    // mjamigos). El contador vivo queda como línea pequeña bajo la
    // cabecera; la lista sube al hueco (360 → 300).
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const amis = soc ? soc.amigos() : [];
    const vivos = amis.map((f) => {
      const vivo = (soc && (soc.lista || []).find((j) => j.pid === f.pid)) ||
        null;
      return vivo ? Object.assign({}, f, vivo)
        : Object.assign({}, f, { st: 'off', hace: 99999,
            code: '', mj: 'normal', vis: 'pri' });
    });
    vivos.sort((a, b) => (b.st !== 'off') - (a.st !== 'off') ||
      String(a.n || '').localeCompare(String(b.n || '')));
    const nOn = vivos.filter((f) => f.st !== 'off').length;
    c.fillStyle = '#e8b45a';
    c.font = '700 28px Outfit, system-ui, sans-serif';
    c.fillText(vivos.length + (vivos.length ? ' · ' + nOn + ' ✓' : ''),
      x0, 250);
    // MJ1 · SIN caja contenedora (ídem Buscar Rival): tarjetas flotando
    const rowsY0 = 320;
    const yMax = 1236;
    const rowH = 148, pitch = rowH + 14;
    const cardW = w0 - 32 - 280;   // MJ1c · tarjeta + INVITAR+QUITAR 256+12
    const vis = Math.max(1, Math.floor((yMax - rowsY0) / pitch));
    this._mjmaScrollMax = Math.max(0, vivos.length - vis);
    this._mjmaScroll = Math.min(Math.max(0, this._mjmaScroll || 0),
      this._mjmaScrollMax);
    c.save();
    c.beginPath();
    c.rect(x0 + 2, rowsY0 - 6, w0 - 26, yMax - rowsY0 + 6);
    c.clip();
    for (let i = this._mjmaScroll;
         i < Math.min(vivos.length, this._mjmaScroll + vis); i++) {
      this._mjmsFila(rects, x0 + 16, rowsY0 + (i - this._mjmaScroll) * pitch,
        cardW, rowH, vivos[i], 'amigos');
    }
    c.restore();
    if (this._mjmaScrollMax > 0) {
      this._mjmsRail(rects, 'mjma', x0 + w0 - 22, rowsY0, yMax,
        this._mjmaScroll, this._mjmaScrollMax);
    }
    if (!vivos.length) {
      c.fillStyle = '#9aa7b4';
      c.font = '600 26px Outfit, system-ui, sans-serif';
      c.fillText(T('mj_amigos_vacio'), x0 + 26, rowsY0 + 60);
    }
    c.restore();
    this._menuMap = mm0;
  }'''

NUEVOS = {'_multiLanding': LANDING, '_mjmsFila': FILA,
          '_multiBusca': BUSCA, '_multiAmigos': AMIGOS}

txt = C12.read_text(encoding='utf-8')
for nombre, nuevo in NUEVOS.items():
    pat = re.compile(r'(?ms)^  ' + re.escape(nombre) + r'\(.*?^  \}$')
    hallados = pat.findall(txt)
    if len(hallados) != 1:
        raise SystemExit(f'ABORTA: {nombre} hallado {len(hallados)} veces')
    txt = pat.sub(lambda _: nuevo, txt, count=1)
    print(f'✓ {nombre} porteado ({len(nuevo.splitlines())} líneas nuevas)')
C12.write_text(txt, encoding='utf-8')
print('c12 escrito')

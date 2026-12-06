#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FASE 205 · LA TIENDA — parte 2: código c12 (dispatch, handlers,
pintores, filtro del ARCANO) + bump de versión. Espeja en src/game/core/.
"""
import io
import shutil
import sys

RAIZ = '/home/z/my-project'
G = RAIZ + '/CrazyPP/public/game.html'
S12 = RAIZ + '/src/game/core/c12_pingponggame.js'
STATS = []


def lee(f):
    with io.open(f, 'r', encoding='utf-8') as fh:
        return fh.read()


def escribe(f, txt):
    shutil.copy(f, f + '.bak_f205')
    with io.open(f, 'w', encoding='utf-8') as fh:
        fh.write(txt)


def sustituye(nombre, ficheros, ancla, nuevo, marca, espera=1,
              obligatorio=True):
    for f in ficheros:
        txt = lee(f)
        tag = f.split('/')[-1]
        if marca in txt:
            STATS.append((nombre, tag, 'ya aplicada'))
            continue
        n = txt.count(ancla)
        if n != espera:
            STATS.append((nombre, tag,
                          'ANCLA x%d (esperaba %d)' % (n, espera)))
            if obligatorio and f == G:
                for nn, tt, ss in STATS:
                    print('  %-42s %-12s %s' % (nn, tt, ss))
                sys.exit(1)
            continue
        escribe(f, txt.replace(ancla, nuevo))
        STATS.append((nombre, tag, 'OK'))


# ── 3.1 · _uiNom + _uiArteLlego: la página 'tienda' usa la cartela Tienda
sustituye(
    '3.1 mapeo _uiNom/_uiArteLlego',
    [G, S12],
    "      : this.menuPage === 'entrena' ? 'Entrena' : null;",
    "      : this.menuPage === 'entrena' ? 'Entrena'\n"
    "      // FASE 205 · LA TIENDA: cartela del dueño (pieza dedicada)\n"
    "      : this.menuPage === 'tienda' ? 'Tienda' : null;",
    "FASE 205 · LA TIENDA: cartela del dueño (pieza dedicada)",
    espera=2,
)

# ── 3.2 · sinPlaca: las páginas de la tienda pintan a panel completa
sustituye(
    '3.2 sinPlaca tienda',
    [G, S12],
    "        'join', 'name', 'gripname', 'trainext', 'trainarea']",
    "        'join', 'name', 'gripname', 'trainext', 'trainarea',\n"
    "        // FASE 205 · LA TIENDA (cartela + categorías a panel completa)\n"
    "        'tienda', 'tiendav', 'tiendama', 'tiendabo', 'tiendapa',\n"
    "        'tiendaha', 'tiendame', 'tiendaav3', 'tiendapo', 'tiendarec']",
    "'tiendarec']",
)

# ── 3.3 · despacho en drawMenu (tras la página carreradiv)
BLOQUE_DISPATCH = """
    // FASE 205 · LA TIENDA: cartela principal del dueño + 8 categorías +
    // recarga. La cartela (arte compuesto) vive en la pieza dedicada; las
    // categorías son páginas legado en la concha (montaje MI PERFIL).
    if (this.menuPage === 'tienda' ||
        (this.menuPage && this.menuPage.indexOf('tienda') === 0)) {
      this.drawMenuTienda(rects);
      this.menuRects = rects;
      this._menuState = this.rules.state;
      this._menuTipDraw(c, rects);
      this._menuTexSube();
      return;
    }
"""
sustituye(
    '3.3 despacho drawMenu',
    [G, S12],
    ("    // r70 · DIVISIÓN ABIERTA (rivales candy + DESAFIAR)\n"
     "    if (this.menuPage === 'carreradiv') {\n"
     "      this.drawMenuCarreraDiv(rects);\n"
     "      this.menuRects = rects;\n"
     "      this._menuState = this.rules.state;\n"
     "      this._menuTipDraw(c, rects);\n"
     "      this._menuTexSube();\n"
     "      return;\n"
     "    }\n"),
    ("    // r70 · DIVISIÓN ABIERTA (rivales candy + DESAFIAR)\n"
     "    if (this.menuPage === 'carreradiv') {\n"
     "      this.drawMenuCarreraDiv(rects);\n"
     "      this.menuRects = rects;\n"
     "      this._menuState = this.rules.state;\n"
     "      this._menuTipDraw(c, rects);\n"
     "      this._menuTexSube();\n"
     "      return;\n"
     "    }\n" + BLOQUE_DISPATCH),
    "FASE 205 · LA TIENDA: cartela principal del dueño",
)

# ── 3.4 · allowlist de page: en menuClick
sustituye(
    '3.4 allowlist page:',
    [G, S12],
    ("            arg === 'hallpick') {   // r96 · submenús SALA/MESA · r21 · BOLA · r23 · HALL"),
    ("            arg === 'tienda' ||   // FASE 205 · LA TIENDA (dueño: shop.png en el menú)\n"
     "            arg === 'tiendav' || arg === 'tiendama' || arg === 'tiendabo' ||\n"
     "            arg === 'tiendapa' || arg === 'tiendaha' || arg === 'tiendame' ||\n"
     "            arg === 'tiendaav3' || arg === 'tiendapo' || arg === 'tiendarec' ||\n"
     "            arg === 'hallpick') {   // r96 · submenús SALA/MESA · r21 · BOLA · r23 · HALL"),
    "arg === 'tienda' ||   // FASE 205",
)

# ── 3.5 · subtítulo de la tarjeta TIENDA en el vestíbulo
sustituye(
    '3.5 _vestSubPorId tienda',
    [G, S12],
    "  _vestSubPorId(id, def) {",
    "  _vestSubPorId(id, def) {\n"
    "    // FASE 205 · LA TIENDA: subtítulo propio de la tarjeta del vestíbulo\n"
    "    if (id === 'page:tienda') return T('tienda_sub');",
    "if (id === 'page:tienda') return T('tienda_sub');",
)

# ── 3.6 · handlers nuevos en menuClick (antes de case 'hallv')
BLOQUE_CASOS = """      case 'tbest': {
        // FASE 205 · MÁS VENDIDOS de la cartela: arg «tipo:id» — cauce
        // común de compra de la TIENDA (arm de dos toques, economía r85).
        const ciT = arg.indexOf(':');
        if (ciT > 0) {
          this._tiendaCompraFluye(arg.slice(0, ciT), arg.slice(ciT + 1));
        }
        this.drawMenu();
        break;
      }
      case 'tbo':
        // FASE 205 · TIENDA › BOLAS: equipar o comprar (dos toques)
        this._tiendaCompraFluye('bola', arg);
        this.drawMenu();
        break;
      case 'tpo': {
        // FASE 205 · TIENDA › SUPERPODERES: la compra es DESBLOQUEO real
        // (entra en pp_poderes_v1; Duelos Locos y el Arcano lo reciben).
        const pP = PODERES_PALA.find((x) => x.id === arg);
        if (pP) {
          const desP = this.poderesDesbloqueados();
          if (desP.indexOf(pP.id) >= 0) {
            this.rules.message = T('arcono_desbloq') + ' · ' + pP.nombre();
            this.audio.playOsc(660, 990, 0.08, 'triangle', 0.12, 0);
          } else {
            const costeP = TIENDA_PODER_PRECIO[pP.id] || 0;
            const monP = ((this.stats && this.stats.data.monedas) || 0) | 0;
            const armP2 = this._compraArm;
            if (costeP > monP) {
              this.rules.message = T('shop_falta',
                { n: Math.max(1, costeP - monP) });
              this.audio.playOsc(330, 260, 0.12, 'sine', 0.14, 0);
            } else if (armP2 && armP2.tipo === 'poder' &&
                       armP2.id === pP.id) {
              if (this._comprar('poder', pP.id, costeP)) {
                const listaP = desP.slice();
                listaP.push(pP.id);
                try { localStorage.setItem('pp_poderes_v1',
                  JSON.stringify(listaP)); } catch (eP3) { /* */ }
                this.rules.message = T('shop_ok',
                  { v: pP.nombre(), n: costeP });
                this.audio.playOsc(720, 1180, 0.12, 'triangle', 0.16, 0);
              } else {
                this.rules.message = T('shop_falta', { n: costeP });
                this.audio.playOsc(330, 260, 0.12, 'sine', 0.14, 0);
              }
              this._compraArm = null;
            } else {
              this._compraArm = { tipo: 'poder', id: pP.id };
              this.rules.message = T('shop_ask',
                { v: pP.nombre(), n: costeP });
            }
          }
        }
        this.drawMenu();
        break;
      }
      case 'tpack':
        // FASE 205 · los packs de pago real llegan en una próxima fase
        this.rules.message = T('tienda_prox_t') + ' · ' + T('tienda_packs_t');
        this.drawMenu();
        break;
      case 'tkofi': {
        // FASE 205 · RECARGAR: apoyo al proyecto (mismo canal que la portada)
        try { window.open(window.PP_KOFI_URL || 'https://ko-fi.com/escala3d',
          '_blank', 'noopener'); } catch (eKF) { /* */ }
        this.rules.message = T('tienda_ganar');
        this.drawMenu();
        break;
      }
      case 'tescup':
      case 'tescdown': {
        // FASE 205 · scroll de las rejillas de la TIENDA (estado propio)
        const claveS = this.menuPage === 'tiendama' ? 'marco'
          : this.menuPage === 'tiendabo' ? 'bola'
          : this.menuPage === 'tiendapo' ? 'poder' : 'avatar';
        const nS = claveS === 'marco' ? MARCOS.length
          : claveS === 'bola' ? BOLA_ASPECTOS.length
          : claveS === 'poder' ? PODERES_PALA.length : AVATARES.length;
        const colS = claveS === 'poder' ? 4 : 3;
        const maxS = Math.max(0, Math.ceil(nS / colS) - 3);
        const sS = this._teScroll || (this._teScroll = {});
        sS[claveS] = Math.max(0, Math.min(maxS,
          (sS[claveS] || 0) + (ns === 'tescup' ? -1 : 1)));
        this.audio.playOsc(560, 720, 0.05, 'sine', 0.08, 0);
        this.drawMenu();
        break;
      }
"""
sustituye(
    '3.6 handlers menuClick',
    [G, S12],
    "      case 'hallv':\n        // r108 · EL PANEL 3D «PICK A HALL» VUELVE A LA VIDA",
    BLOQUE_CASOS + "      case 'hallv':\n        // r108 · EL PANEL 3D «PICK A HALL» VUELVE A LA VIDA",
    "case 'tbest': {",
)

print('PARTE 2a (cableado c12) aplicada:')
for n, t, s in STATS:
    print('  %-42s %-12s %s' % (n, t, s))

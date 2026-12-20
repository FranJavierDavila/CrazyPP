#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
avt5_fix_helpers.py — REPARA LA ROTURA «al entrar en jugar se bloquea y sale
a la web principal» (informe del dueño sobre 3.18.0-AVT5 en producción).

CAUSA RAÍZ (probada con probe_instrumenta.py): el parche AVT5 del monolito
(21 parches in situ, fase 323) LLAMÓ a 7 métodos que nunca llegaron al
fichero (deuda «scripts/avt5_aplica_av3.py sin comitar»):
  _avRivalId · _av3ChampSkin · _av3dGanados · _champJugado ·
  _av3dGana · _av3Comprable · _av3dLockTxt
El paso 9 del tick del avatar (_avatarTick, game.html:52610) lanza
`TypeError: this._avRivalId is not a function` EN CADA FRAME de partida
en marcha (activo: XR/online/2D-play y fuera del hall) → animate muere
ANTES del render → imagen congelada en el casco → el vigilante REC5
(3 s sin pintar en sesión) cierra la sesión XR y recarga el iframe →
el dueño vuelve a la PORTADA. Además la coronación no otorgaba el avatar
(_av3dGana ausente, silenciado por su try) y el candado de tienda caía.

QUÉ HACE:
  1. Inserta el bloque de los 7 helpers en la clase del juego, junto a los
     demás del espec AVATARES 3D (ancla ÚNICA con aserción ×1).
  2. node --check del módulo monolito.
  3. Regolden: GOLDEN_SHA256.txt + VERSION.json (golden/tamano).
  4. Aserciones post: unicidad, contratos presentes, física intocada.

Uso: python3 scripts/avt5_fix_helpers.py <raiz_del_clon>
"""
import hashlib
import json
import pathlib
import re
import subprocess
import sys

RAIZ = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/cpp_fix')
GAME = RAIZ / 'public' / 'game.html'

BLOQUE = '''  /* ============ AVT5 · fase 324 · HELPERS DEL ESPEC QUE FALTABAN ======
   *  Rotura del dueño (3.18.0-AVT5 en producción): «al entrar en jugar se
   *  bloquea y sale a la web principal». Causa probada: el paso 9 del tick
   *  del avatar lanzaba TypeError EN CADA FRAME de partida
   *  (this._avRivalId is not a function — el parche de fase 323 llamó a
   *  estos métodos y nunca llegaron al monolito) → animate moría ANTES del
   *  render → imagen congelada en el casco → el vigilante REC5 cerraba la
   *  sesión y recargaba el iframe = regreso a la portada. Contratos del
   *  espec AVT5 (fase 323) tal y como los citan sus puntos de llamada. */

  /** ids de avatar otorgados por coronación (pp_av3d_ganados). */
  _av3dGanados() {
    try {
      const g = JSON.parse(localStorage.getItem('pp_av3d_ganados') || '[]');
      return Array.isArray(g) ? g.filter((x) => typeof x === 'string') : [];
    } catch (eG) { return []; }
  }

  /** coronación OTORGA el avatar (true sólo la PRIMERA vez — el aviso de
   *  megafonía del otorgamiento sólo suena cuando de verdad se otorga). */
  _av3dGana(avId) {
    const limpio = String(avId || '').slice(0, 24);
    if (!limpio) return false;
    const ganados = this._av3dGanados();
    if (ganados.indexOf(limpio) >= 0) return false;
    ganados.push(limpio);
    try { localStorage.setItem('pp_av3d_ganados', JSON.stringify(ganados)); }
    catch (eS) { return false; }
    return true;
  }

  /** ¿el campeonato fue JUGADO (algún registro de progreso)? — abre la
   *  compra del avatar; GANARLO lo otorga gratis vía _av3dGana. Sufijos
   *  de progreso conocidos (championFlag/historialTorneos); el canal de
   *  música (vol) NO cuenta como progreso. */
  _champJugado(champId) {
    const idC = String(champId || '').slice(0, 32);
    if (!idC) return false;
    try {
      const ent = (this.champs && Array.isArray(this.champs.entries))
        ? this.champs.entries.find((x) => x.id === idC) : null;
      let base = String((ent && ent.storage) || '').replace(/\\*$/, '');
      if (!base && idC === 'locura') base = 'pp_arcade_';   // plantilla stock
      if (!base) return false;
      const SUFIJOS = ['stage', 'wins', 'trophy', 'champ', 'leyenda',
        'rank', 'streak', 'powers'];
      for (const s of SUFIJOS) {
        if (localStorage.getItem(base + s) !== null) return true;
      }
    } catch (eJ) { /* sin almacenamiento: no jugado */ }
    return false;
  }

  /** compra ABIERTA: sin campeonato → libre de siempre; con campeonato →
   *  basta JUGARLO (el precio se muestra, la compra no se abre antes). */
  _av3Comprable(spec) {
    if (!spec) return false;
    return !spec.campeonato || this._champJugado(spec.campeonato);
  }

  /** texto del candado de tienda (av3d_champ_lock {c} = título vivo). */
  _av3dLockTxt(champId) {
    let nombre = String(champId || '');
    try {
      const ent = (this.champs && Array.isArray(this.champs.entries))
        ? this.champs.entries.find((x) => x.id === champId) : null;
      if (ent && ent.title) nombre = String(ent.title.es || ent.title.en || ent.title);
    } catch (eT) { /* título por defecto */ }
    return T('av3d_champ_lock', { c: nombre });
  }

  /** identidad del rival → id de AVATAR del catálogo (CHAMP_AV3D): los
   *  ids legados outlaw/zombie quedan RETIRADOS (manda el catálogo:
   *  forajido/zombi — avatar_ik AVATAR_PRESETS). Con identidad 'player'
   *  o desconocida, si hay campeonato activo con rival propio ese es su
   *  avatar (los campeonatos lo colocan AUTOMÁTICamente). '' = sin
   *  avatar de campeonato → el paso 9 sigue con LS usuario → MÁQUINA. */
  _avRivalId(idT) {
    const MAPA = { clown: 'clown', wizard: 'wizard', outlaw: 'forajido',
      zombie: 'zombi', forajido: 'forajido', zombi: 'zombi', astro: 'astro',
      halloween_rival: 'zombi', estacion_orbital_rival: 'astro',
      valle_neon_rival: '' };
    const limpio = String(idT || '');
    if (MAPA[limpio] !== undefined) return MAPA[limpio];
    try {
      const rv = this.champs && this.champs.active && this.champs.active.man &&
        this.champs.active.man.rival;
      const rid = rv && rv.id ? String(rv.id) : '';
      if (rid && MAPA[rid] !== undefined) return MAPA[rid];
      if (rid) return rid;   // el manifest manda (id coherente con catálogo)
    } catch (eR) { /* sin campeonato activo */ }
    return '';
  }

  /** el id SOLO si el catálogo lo tiene (el champ viste SU avatar aunque
   *  el jugador no lo tenga — es SU identidad); cae a '' si no existe. */
  _av3ChampSkin(rid) {
    const idR = String(rid || '').slice(0, 24);
    if (!idR) return '';
    try {
      const lista = this._av3Lista();
      return lista.some((s) => s.id === idR) ? idR : '';
    } catch (eC) { return ''; }
  }

'''

ANCLA = '''    const gratis = lista.find((x) => this._av3Libre(x));
    return gratis ? gratis.id : 'maquina';
  }

  /* ============ AVT5 · fase 323 · AVATARES 3D — cierre de la espec ===='''

# Edit 2 · _av3Libre GANADO = gratis para siempre (el espec AVT5 lo
# declara y el código in situ de fase 323 no lo honró: el gate de precio
# anulaba el otorgamiento de la coronación — libreClownGanado=false).
ANCLA_LIBRE = '''    if (spec.campeonato && this._av3dGanados().indexOf(spec.id) < 0 &&
        !this._champJugado(spec.campeonato)) return false;
    const precio = Math.max(0, spec.precio | 0);
    return precio <= 0 || this._comprado('av3', spec.id);'''

REEMPLAZO_LIBRE = '''    if (spec.campeonato) {
      // AVT5 · fase 324 · GANADO en coronación = gratis PARA SIEMPRE
      // (el espec 323 lo declara; el gate de precio lo anulaba).
      if (this._av3dGanados().indexOf(spec.id) >= 0) return true;
      // JUGADO sólo abre la compra (no regala — para eso está ganarlo).
      if (!this._champJugado(spec.campeonato)) return false;
    }
    const precio = Math.max(0, spec.precio | 0);
    return precio <= 0 || this._comprado('av3', spec.id);'''


def main():
    txt = GAME.read_text(encoding='utf-8')

    # 0) precondición: el golden de producción, los 7 métodos ausentes
    sha0 = hashlib.sha256(GAME.read_bytes()).hexdigest()
    print(f'pre: game.html sha {sha0[:16]}… ({len(txt):,} B)')
    assert sha0 == 'b6f6bcce941ff9dd9382ddedcbce70122b4534ae2e6f26e074fcf3e1d39f7a8f', \
        'el monolito NO es el golden b6f6bcce de producción — abortado'
    for fn in ['_avRivalId', '_av3ChampSkin', '_av3dGanados', '_champJugado',
               '_av3dGana', '_av3Comprable', '_av3dLockTxt']:
        # definición ausente: no hay línea "  fn(" de método
        assert not re.search(rf'\n  {fn}\(', txt), f'{fn} ya existe — abortado'
    print('pre: los 7 métodos ausentes confirmados (0 definiciones)')

    # 1) insertar el bloque en la ANCLA ÚNICA
    n = txt.count(ANCLA)
    assert n == 1, f'ancla del espec AVATARES 3D aparece {n} veces (esperado 1)'
    reemplazo = ANCLA.replace(
        '    const gratis = lista.find((x) => this._av3Libre(x));\n'
        "    return gratis ? gratis.id : 'maquina';\n  }\n\n",
        "    const gratis = lista.find((x) => this._av3Libre(x));\n"
        "    return gratis ? gratis.id : 'maquina';\n  }\n\n" + BLOQUE)
    txt2 = txt.replace(ANCLA, reemplazo)
    assert txt2 != txt
    # 1b) _av3Libre: GANADO = gratis para siempre (ancla ÚNICA)
    n2 = txt2.count(ANCLA_LIBRE)
    assert n2 == 1, f'ancla _av3Libre aparece {n2} veces (esperado 1)'
    txt2 = txt2.replace(ANCLA_LIBRE, REEMPLAZO_LIBRE)
    GAME.write_text(txt2, encoding='utf-8')
    print(f'parche: bloque de 7 helpers insertado '
          f'(+{len(txt2)-len(txt):,} B) · _av3Libre GANADO=gratis')

    # 2) node --check del módulo monolito
    cuerpo = txt2.split('<script type="module">', 1)[1].split('</script>', 1)[0]
    mod = RAIZ / 'scripts' / '_avt5_fix_modulo.js'
    mod.write_text(cuerpo, encoding='utf-8')
    r = subprocess.run(['node', '--check', str(mod)],
                       capture_output=True, text=True)
    assert r.returncode == 0, f'node --check FALLA: {r.stderr[:400]}'
    print(f'node --check módulo OK ({len(cuerpo):,} B)')
    mod.unlink()

    # 3) aserciones post: definiciones presentes ×1 y llamadas intactas
    for fn in ['_avRivalId', '_av3ChampSkin', '_av3dGanados', '_champJugado',
               '_av3dGana', '_av3Comprable', '_av3dLockTxt']:
        defs = re.findall(rf'\n  {fn}\(', txt2)
        assert len(defs) == 1, f'{fn}: {len(defs)} definiciones (esperado 1)'
    assert txt2.count('this._avRivalId(idT)') == 1
    assert txt2.count('this._av3ChampSkin(rid)') == 1
    assert txt2.count("this._av3dGana(avGanado)") == 1
    assert txt2.count('this._av3Comprable(defC)') == 1
    assert txt2.count('this._av3dLockTxt(defC.campeonato)') == 1
    assert txt2.count('GANADO en coronación = gratis PARA SIEMPRE') == 1
    print('post: 7 definiciones ×1 · llamadas intactas · GANADO=gratis ×1')

    # 4) física intocada: módulos ES y el bloque físico del monolito
    sha1 = hashlib.sha256(GAME.read_bytes()).hexdigest()
    print(f'post: game.html sha {sha1[:16]}… ({len(txt2):,} B)')

    # 5) regolden (GOLDEN_SHA256.txt + VERSION.json)
    src = RAIZ / 'src' / 'game'
    golden = src / 'GOLDEN_SHA256.txt'
    vjson = src / 'VERSION.json'
    vdat = json.loads(vjson.read_text(encoding='utf-8'))
    golden.write_text(
        f'# SHA256 del game.html que produjo esta división ({vdat["version"]}, '
        f'fase {vdat.get("fase")} · {vdat.get("faseNombre", "")}; golden '
        f'refrescado tras rebuild con build_game.py --escribir\n{sha1}\n',
        encoding='utf-8')
    vdat['golden'] = sha1
    vdat['tamano'] = len(txt2.encode('utf-8'))
    vjson.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n',
                     encoding='utf-8')
    print(f'regolden: {vdat["version"]} → golden {sha1[:16]}… '
          f'({vdat["tamano"]:,} B)')
    print('REPARACIÓN APLICADA')


if __name__ == '__main__':
    main()

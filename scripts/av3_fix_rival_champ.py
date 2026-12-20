#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
av3_fix_rival_champ.py — REPARA «los campeonatos muestran al rival MÁQUINA
como avatar 3D» (informe del dueño 20-12 sobre 3.18.1-AVT5 en producción;
cada campeonato debe vestir a SU rival: Locura→Clown, Magia→Wizard,
Oeste→Forajido, Halloween→Zombi, Estación→Astro).

CAUSA RAÍZ (probada leyendo el monolito): el acceso «this.champs.active.man»
es INVÁLIDO — champs.active es el GETTER BOOLEANO (!!activeId, constructor
ChampLoader c12) y NO expone el campeonato: el manifest vive en
champLoader.entries (patrón r97 del propio núcleo:
entries.find(x => x.id === activeId).manifest). El espec AVT5 (fase 323) y
el fix 324 escribieron 5 lecturas con ese acceso muerto:
  · paso 8 del tick del avatar (idT)   → siempre 'player'
  · _avRivalId (fallback del mapa)     → siempre ''
  · _rivStyleCalc                      → personalidad del rival nunca llega
  · _champReglasLocas / _estiloFisicoActivo / _estiloActivo → ídem
Con idT='player' y rid='' el paso 9 cae a «LS usuario || MÁQUINA» → el
rival IA del campeonato sale SIEMPRE MÁQUINA (o el skin del usuario).
Los probes de fase 324 no lo vieron: _avRivalId se probó con el id EN MANO
(mapa directo ✓) y el probe de partido real no activaba campeonato.

QUÉ HACE:
  1. _champManActivo() NUEVO: manifest del champ activo (entries.find).
  2. Reescribe las 5 lecturas muertas al patrón r97 (6 parches).
  3. AVATAR_IDENTIDADES: alias EXACTOS del catálogo v2 (forajido≡outlaw,
     zombi≡zombie, halloween_rival≡ZOMBI) — colores ya medidos, nada nuevo.
  4. node --check + aserciones post (0 menciones del acceso muerto).
SIN regolden (lo hace el sello de parche 3.18.2 justo después).

Uso: python3 av3_fix_rival_champ.py <raiz_del_clon>
"""
import hashlib
import json
import pathlib
import re
import subprocess
import sys

RAIZ = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/cpp_fix')
GAME = RAIZ / 'public' / 'game.html'

GOLDEN_OK = '0f788a960d037e69f5e39f6650a1f2dab94149602e6c44dbf4a14f2959fbc345'

# ── Parche 1: helper _champManActivo + _avRivalId fallback corregido ──────
ANCLA_RIVAL = '''  /** identidad del rival → id de AVATAR del catálogo (CHAMP_AV3D): los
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
  }'''

REEMPLAZO_RIVAL = '''  /** manifest del CAMPEONATO ACTIVO (AVT5 · fase 324 · §196): el acceso
   *  «champs.active.man» era INVÁLIDO — champs.active es el getter
   *  BOOLEANO (!!activeId) y el manifest vive en champLoader.entries
   *  (patrón r97 del núcleo: entries.find(x => x.id === activeId)).
   *  Esta ruta única alimenta el avatar del rival y de paso la
   *  personalidad, el estilo físico, las reglas locas y la herencia de
   *  estilos del campeonato (5 lecturas muertas desde fase 323). */
  _champManActivo() {
    try {
      const C = this.champs;
      if (!C || !C.activeId || !Array.isArray(C.entries)) return null;
      const ent = C.entries.find((x) => x && x.id === C.activeId);
      return (ent && ent.manifest) || null;
    } catch (eM) { return null; }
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
      const man = this._champManActivo();
      const rv = man && man.rival;
      const rid = rv && rv.id ? String(rv.id) : '';
      if (rid && MAPA[rid] !== undefined) return MAPA[rid];
      if (rid) return rid;   // el manifest manda (id coherente con catálogo)
    } catch (eR) { /* sin campeonato activo */ }
    return '';
  }'''

# ── Parche 2: paso 8 del tick del avatar (identidad del badge + idT) ──────
ANCLA_PASO8 = '''    let idT = 'player';
    try {
      const rv = this.champs && this.champs.active &&
        this.champs.active.man && this.champs.active.man.rival;
      if (rv && rv.id && AVATAR_IDENTIDADES[rv.id]) idT = rv.id;
    } catch (eId) { /* sin campeonato: genérico */ }'''

REEMPLAZO_PASO8 = '''    let idT = 'player';
    try {
      const man8 = this._champManActivo();
      const rv8 = man8 && man8.rival;
      if (rv8 && rv8.id && AVATAR_IDENTIDADES[rv8.id]) idT = rv8.id;
    } catch (eId) { /* sin campeonato: genérico */ }'''

# ── Parche 3: AVATAR_IDENTIDADES — alias EXACTOS del catálogo v2 ──────────
ANCLA_IDENT = '''const AVATAR_IDENTIDADES = {
  clown: { a: 0xff8c14, b: 0xdc3c3c, jersey: 0x2b2b33, visor: 0x141317 },
  wizard: { a: 0x9c8cff, b: 0x3c3c64, jersey: 0x241f3c, visor: 0x0d1220 },
  outlaw: { a: 0xc98a3c, b: 0x8c3c14, jersey: 0x382a1c, visor: 0x161009 },
  zombie: { a: 0x9cb44a, b: 0x64643c, jersey: 0x2e3230, visor: 0x10140f },
  player: { a: 0x5ab9ff, b: 0xe84a3f, jersey: 0x232b38, visor: 0x0c1220 },
};'''

REEMPLAZO_IDENT = '''const AVATAR_IDENTIDADES = {
  clown: { a: 0xff8c14, b: 0xdc3c3c, jersey: 0x2b2b33, visor: 0x141317 },
  wizard: { a: 0x9c8cff, b: 0x3c3c64, jersey: 0x241f3c, visor: 0x0d1220 },
  outlaw: { a: 0xc98a3c, b: 0x8c3c14, jersey: 0x382a1c, visor: 0x161009 },
  zombie: { a: 0x9cb44a, b: 0x64643c, jersey: 0x2e3230, visor: 0x10140f },
  player: { a: 0x5ab9ff, b: 0xe84a3f, jersey: 0x232b38, visor: 0x0c1220 },
  /* AVT5 · fase 324 · §196 · alias del catálogo v2 (MISMO personaje
   * renombrado — colores ya medidos de los sprites, nada nuevo):
   * forajido≡outlaw · zombi≡zombie · halloween_rival≡ZOMBI. astro y
   * ZETA-7 no tienen medición → setIdentidad cae a player (seguro). */
  forajido: { a: 0xc98a3c, b: 0x8c3c14, jersey: 0x382a1c, visor: 0x161009 },
  zombi: { a: 0x9cb44a, b: 0x64643c, jersey: 0x2e3230, visor: 0x10140f },
  halloween_rival: { a: 0x9cb44a, b: 0x64643c, jersey: 0x2e3230,
    visor: 0x10140f },
};'''

# ── Parche 4: _rivStyleCalc (M5a · personalidad del rival del champ) ──────
ANCLA_RIVSTYLE = '''      const act = this.champs && this.champs.active;
      pers = act && act.man && act.man.rival && act.man.rival.personalidad;'''

REEMPLAZO_RIVSTYLE = '''      const manR = this._champManActivo();
      pers = manR && manR.rival && manR.rival.personalidad;'''

# ── Parche 5: _champReglasLocas (powers del manifest) ─────────────────────
ANCLA_REGLAS = '''      const man = this.champs && this.champs.active && this.champs.active.man;
      return !!(man && man.powers && man.powers.length);'''

REEMPLAZO_REGLAS = '''      const man = this._champManActivo();
      return !!(man && man.powers && man.powers.length);'''

# ── Parche 6: _estiloFisicoActivo (CH2 · estilo físico del rival) ────────
ANCLA_EFIS = '''      try { ef = this.champs.active.man && this.champs.active.man.rival &&
        this.champs.active.man.rival.estiloFisico; } catch { /* */ }'''

REEMPLAZO_EFIS = '''      try { const manE = this._champManActivo();
        ef = manE && manE.rival && manE.rival.estiloFisico; } catch { /* */ }'''

# ── Parche 7: _estiloActivo (M5a · herencia de estilos del champ) ─────────
ANCLA_ESTILO = '''      try { pers = this.champs.active.man && this.champs.active.man.rival
        && this.champs.active.man.rival.personalidad; } catch { /* */ }'''

REEMPLAZO_ESTILO = '''      try { const manS = this._champManActivo();
        pers = manS && manS.rival && manS.rival.personalidad; } catch { /* */ }'''

# ── Parche 8: CARRERA del paso 9 (instrumentado en vivo: _avCargarSkin se
# lanzaba CADA FRAME mientras skinId≠tgt — cada llamada hace ++_skinSeq y el
# bind del fetch anterior se DESCARTA (guard seq) → el skin NUNCA se monta,
# ni el del champ ni el del LS usuario. Guard de carga única _skinReq.
ANCLA_PASO9 = '''      const tgt = champTgt || lsSkin || 'maquina';
      if (avGlb.skinId !== tgt && avGlb.skins && avGlb.skins[tgt]) {
        this._avCargarSkin(avGlb, tgt);
      }'''

REEMPLAZO_PASO9 = '''      const tgt = champTgt || lsSkin || 'maquina';
      // guard de carga ÚNICA: mientras hay una carga en vuelo del MISMO skin,
      // no relanzar (cada _avCargarSkin invalida el bind anterior vía seq).
      if (avGlb.skinId !== tgt && avGlb.skins && avGlb.skins[tgt] &&
          avGlb._skinReq !== tgt) {
        avGlb._skinReq = tgt;
        this._avCargarSkin(avGlb, tgt);
      }'''

# ── Parche 9: el ctrl nace con el guard de carga única ────────────────────
ANCLA_CTRL = '''        _mcCache: {}, _skinBufs: {}, _skinSeq: 0,'''

REEMPLAZO_CTRL = '''        _mcCache: {}, _skinBufs: {}, _skinSeq: 0, _skinReq: null,'''

# ── Parche 10: _avCargarSkin LIMPIA el guard al terminar (éxito/fallo) ────
# así una carga fallida permite el reintento y una exitosa libra el objetivo.
ANCLA_BINDOK = '''          ctrl.skinId = spec.id;
          ctrl.root.visible = false;'''

REEMPLAZO_BINDOK = '''          ctrl.skinId = spec.id;
          ctrl._skinReq = null;
          ctrl.root.visible = false;'''

ANCLA_FETCHERR = '''        .catch(() => { ctrl.listo = false; });'''

REEMPLAZO_FETCHERR = '''        .catch(() => { ctrl._skinReq = null; ctrl.listo = false; });'''

ANCLA_PARSEERR = '''      }, () => { ctrl.listo = false; });'''

REEMPLAZO_PARSEERR = '''      }, () => { ctrl._skinReq = null; ctrl.listo = false; });'''

PARCHES = [
    ('helper _champManActivo + _avRivalId', ANCLA_RIVAL, REEMPLAZO_RIVAL),
    ('paso 8 del tick (idT)', ANCLA_PASO8, REEMPLAZO_PASO8),
    ('alias AVATAR_IDENTIDADES', ANCLA_IDENT, REEMPLAZO_IDENT),
    ('_rivStyleCalc', ANCLA_RIVSTYLE, REEMPLAZO_RIVSTYLE),
    ('_champReglasLocas', ANCLA_REGLAS, REEMPLAZO_REGLAS),
    ('_estiloFisicoActivo', ANCLA_EFIS, REEMPLAZO_EFIS),
    ('_estiloActivo', ANCLA_ESTILO, REEMPLAZO_ESTILO),
    ('paso 9 · guard de carga única (carrera)', ANCLA_PASO9, REEMPLAZO_PASO9),
    ('ctrl nace con _skinReq', ANCLA_CTRL, REEMPLAZO_CTRL),
    ('_avCargarSkin limpia _skinReq en bindOK', ANCLA_BINDOK, REEMPLAZO_BINDOK),
    ('_avCargarSkin limpia _skinReq en fetchErr', ANCLA_FETCHERR, REEMPLAZO_FETCHERR),
    ('_avCargarSkin limpia _skinReq en parseErr', ANCLA_PARSEERR, REEMPLAZO_PARSEERR),
]


def main():
    txt = GAME.read_text(encoding='utf-8')

    # 0) precondición: el golden de producción, el acceso muerto presente
    sha0 = hashlib.sha256(GAME.read_bytes()).hexdigest()
    print(f'pre: game.html sha {sha0[:16]}… ({len(txt):,} B)')
    assert sha0 == GOLDEN_OK, 'el monolito NO es el golden 0f788a96 — abortado'
    n_muerto = txt.count('this.champs.active.man')
    # 11 menciones repartidas en 5 sitios: _avRivalId (3) · paso 8 (1) ·
    # _champReglasLocas (1) · _estiloFisicoActivo (3) · _estiloActivo (3)
    assert n_muerto == 11, f'acceso muerto this.champs.active.man aparece {n_muerto} veces (esperado 11)'
    assert '\n  _champManActivo(' not in txt, '_champManActivo ya existe — abortado'
    assert txt.count('_skinReq') == 0, '_skinReq ya existe — abortado'
    assert txt.count(".catch(() => { ctrl.listo = false; });") == 1, 'ancla fetchErr no única'
    assert txt.count('}, () => { ctrl.listo = false; });') == 1, 'ancla parseErr no única'
    print('pre: 5 lecturas muertas confirmadas · helper y _skinReq ausentes')

    # 1) los 12 parches con ancla ÚNICA
    for nombre, ancla, reemplazo in PARCHES:
        n = txt.count(ancla)
        assert n == 1, f'{nombre}: ancla aparece {n} veces (esperado 1)'
        txt = txt.replace(ancla, reemplazo, 1)
        print(f'parche: {nombre} OK (+{len(reemplazo) - len(ancla):,} B)')
    GAME.write_text(txt, encoding='utf-8')

    # 2) node --check del módulo monolito
    cuerpo = txt.split('<script type="module">', 1)[1].split('</script>', 1)[0]
    mod = RAIZ / 'scripts' / '_av3fix_modulo.js'
    mod.write_text(cuerpo, encoding='utf-8')
    r = subprocess.run(['node', '--check', str(mod)],
                       capture_output=True, text=True)
    assert r.returncode == 0, f'node --check FALLA: {r.stderr[:400]}'
    print(f'node --check módulo OK ({len(cuerpo):,} B)')
    mod.unlink()

    # 3) aserciones post
    txt2 = GAME.read_text(encoding='utf-8')
    assert txt2.count('this.champs.active.man') == 0, \
        'quedan lecturas muertas this.champs.active.man'
    assert len(re.findall(r'\n  _champManActivo\(', txt2)) == 1
    assert len(re.findall(r'\n  _avRivalId\(', txt2)) == 1
    llamadas = txt2.count('this._champManActivo()')
    assert llamadas == 6, f'_champManActivo llamada {llamadas} veces (esperado 6)'
    assert txt2.count('forajido: { a: 0xc98a3c') == 1
    assert txt2.count('zombi: { a: 0x9cb44a') == 1
    assert txt2.count('halloween_rival: { a: 0x9cb44a') == 1
    # guard de carga única: _skinReq nace ×1 y se gestiona en los 4 puntos
    assert txt2.count('_skinReq') == 6, f'_skinReq aparece {txt2.count("_skinReq")} veces (esperado 6: nace 1 · paso 9 ×2 · bindOK 1 · fetchErr 1 · parseErr 1)'
    assert txt2.count('avGlb._skinReq !== tgt') == 1
    assert txt2.count('avGlb._skinReq = tgt;') == 1
    # física intocada: el bloque físico del monolito no se ha tocado
    assert 'this._avRivalId(idT)' in txt2 and 'this._av3ChampSkin(rid)' in txt2
    sha1 = hashlib.sha256(GAME.read_bytes()).hexdigest()
    print(f'post: 0 lecturas muertas · helper ×1 · 6 llamadas · alias ×3 · '
          f'guard de carga única ×6')
    print(f'post: game.html sha {sha1[:16]}… ({len(txt2):,} B)')
    print('REPARACIÓN APLICADA')


if __name__ == '__main__':
    main()

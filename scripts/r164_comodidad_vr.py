#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r164 · COMODIDAD VR (informe del dueño: «efecto de glitch muy molesto
con los menús, no se ven con suavidad y generan molestias en las gafas»).
Causa raíz —mi regresión r163—: el bucle _menuAnimCartela re-pintaba el
lienzo del menú a ~16 fps para el vaivén y el fade; cada repintado vuelca
la textura de la panela C (1472×1400 ≈ 8 MB) y mueve la capa a 16 fps
contra un mundo a 72/90 Hz → judder + desasosiego visual.
FIX (la lección ya escrita en el propio motor, r83 «MENÚS NÍTIDOS»:
anima POSICIÓN/OPACIDAD en la GPU, jamás re-muestres el lienzo):
1 · FUERA el bucle de repintado (_menuAnimCartela eliminado): el lienzo
    solo se pinta en cambios REALES (hover nuevo, navegación, arte
    llegando, flash de pulsación — todo puntual).
2 · VAIVÉN de la pala → malla hija de la panela C (patrón del barrido
    r83): textura Palas.png subida UNA vez, seno lento (~6 s, ~1,4 cm) +
    cabeceo mínimo, animado a fotograma lleno.
3 · CROSSFADE del recurso Jugar → dos mallas hijas con crossfade por
    opacity (240 ms) a fotograma lleno; la textura del modo sube una vez.
4 · La SELECCIÓN pasa a ser EVENTO (hover nuevo → _uiJugarResuelve, que
    llama el mismo handler del foco): cero polling, cero bucles."""
import sys

F_C12 = '/home/z/my-project/src/game/core/c12_pingponggame.js'

with open(F_C12, 'r', encoding='utf-8') as fh:
    S = fh.read()

P = [
    # 1 · constructor: estado de las mallas vivas (fuera el fade de lienzo)
    ("""    // r163 · congelado POR CARTELA (Main/Jugar) + vida de la cartela
    // JUGAR (selección de modo + crossfade del recurso).
    this._uiModoVals = {};
    this._uiJugarSel = null;      // null → el defecto del manifiesto
    this._uiJugarFade = null;     // { de, a, t0 } del crossfade""",
     """    // r163 · congelado POR CARTELA (Main/Jugar) · r164 · la vida de las
    // cartelas (vaivén + crossfade) vive en MALLAS 3D hijas de la panela
    // C (GPU pura — lección r83: el lienzo NO se re-pinta en bucle; el
    // bucle r163 volaba ~8 MB de textura por vuelco a 16 fps = el glitch
    // del informe del dueño).
    this._uiModoVals = {};
    this._uiJugarSel = null;      // null → el defecto del manifiesto
    this._uiMallaPalas = null;    // vaivén de la pala (cartela Main)
    this._uiMallaRecIn = null;    // recurso entrante (crossfade Jugar)
    this._uiMallaRecOut = null;   // recurso saliente (crossfade Jugar)
    this._uiVivaTexs = {};        // texturas de las capas vivas (1 vez)
    this._uiVivaRecT0 = 0;        // arranque del crossfade en curso""", 1),

    # 2 · painter: capas con vaiven NO se pintan en el lienzo
    ("""    // capas pre-compuestas (logo, palas — el arte del dueño a su rect);
    // r163 · VAIVÉN: una capa puede respirar (amplitud px) con la cartela
    // estática — la petición del dueño para las palas de Main.
    for (const L of def.capas || []) {
      const vx = L.vaiven ? Math.sin(performance.now() / 950) * L.vaiven : 0;
      c.drawImage(im(this._uiK(L.img)), ox + L.x + vx, L.y, L.w, L.h);
    }""",
     """    // capas pre-compuestas (logo, palas — el arte del dueño a su rect).
    // r164 · las capas con VAIVÉN no se pintan aquí: viven en su malla 3D
    // (_uiMallaPalas) que la GPU anima a fotograma lleno — re-pintar el
    // lienzo en bucle era el glitch del casco (informe del dueño).
    for (const L of def.capas || []) {
      if (L.vaiven) continue;
      c.drawImage(im(this._uiK(L.img)), ox + L.x, L.y, L.w, L.h);
    }""", 1),

    # 3 · painter: fuera el recurso de lienzo y el bucle de repintado
    ("""    // r163c · RECURSO DINÁMICO (cartela Jugar): el arte del modo SELECCIO-
    // NADO con crossfade ágil (240 ms). Selección POR ID del rect apuntado
    // (a prueba de rects extra: concha, atras, banderas…); sin apuntado
    // permanece el último («siempre esté en pantalla el recurso relativo
    // al botón seleccionado» — dueño). Al abrir: el defecto
    // (btn_maquina → jugar.png). Pinta al final: sin solape con botones.
    if (def.recurso) {
      const R = def.recurso;
      const hi = this.menuHover.find((h) => h >= 0);
      const rid = (hi !== undefined && hi >= 0 && hi < rects.length)
        ? rects[hi].id : null;
      if (rid && R.imgs[rid] && rid !== this._uiJugarSel) {
        this._uiJugarFade = { de: this._uiJugarSel || R.defecto,
          a: rid, t0: performance.now() };
        this._uiJugarSel = rid;
      }
      if (!this._uiJugarSel) this._uiJugarSel = R.defecto;
      const pro = this._uiJugarFade
        ? Math.min(1, (performance.now() - this._uiJugarFade.t0) / 240) : 1;
      const pintar = (clave, alfa) => {
        const uR = R.imgs[clave];
        const imR = uR && this._uiCv[base + this._uiK(uR)];
        if (!imR) return;
        c.save();
        c.globalAlpha = Math.max(0, Math.min(1, alfa));
        const vx = R.vaiven ? Math.sin(performance.now() / 900) * R.vaiven : 0;
        c.drawImage(imR, ox + R.x + vx, R.y, R.w, R.h);
        c.restore();
      };
      if (this._uiJugarFade && pro < 1 && this._uiJugarFade.de &&
          this._uiJugarFade.de !== this._uiJugarSel) {
        pintar(this._uiJugarFade.de, 1 - pro);
      }
      pintar(this._uiJugarSel, this._uiJugarFade ? pro : 1);
      if (this._uiJugarFade && pro >= 1) this._uiJugarFade = null;
    }
    // r163 · vida viva: vaivén/fade piden el siguiente repintado
    this._menuAnimCartela();
    return true;
  }""",
     """    // r164 · el RECURSO de la cartela Jugar vive en mallas 3D con
    // crossfade por opacity (_uiVivasTick): el lienzo queda ESTÁTICO y
    // solo se repinta en cambios reales (hover/navegación/arte/flash).
    return true;
  }""", 1),

    # 4 · fuera el bucle de repintado (la causa del glitch)
    ("""  /** r163 · repintado VIVO de las cartelas (vaivén de la pala + crossfade
   *  del recurso): encadena repintados a ~16 fps SOLO mientras la página
   *  abierta tenga vida en el tema activo — se autodetiene al cerrar o al
   *  cambiar de página (sin bucles huérfanos, como r79). */
  _menuAnimCartela(ms) {
    clearTimeout(this._menuAnimT);
    this._menuAnimT = setTimeout(() => {
      if (!this.menuOpen) return;
      const pag = this.menuPage === 'main' ? 'Main'
        : this.menuPage === 'jugar' ? 'Jugar' : null;
      if (!pag || !this._uiModoVals[pag]) return;
      const def = this._uiCartelaDef(pag);
      if (!def) return;
      const vida = (def.capas || []).some((l) => l.vaiven) || !!def.recurso ||
        !!this._uiJugarFade;
      if (!vida) return;
      this.drawMenu();
    }, ms || 62);
  }""",
     """  /* r164 · el bucle de repintado vivo de r163 se RETIRA: re-pintar el
   *  lienzo a 16 fps volaba la textura de la panela (~8 MB por vuelco) y
   *  el vaivén/fade a 16 fps contra el mundo a 72 Hz = judder (el glitch
   *  del informe del dueño). La vida ahora es mallas 3D (_uiVivasTick,
   *  abajo): GPU pura, texturas subidas una vez. */""", 1),

    # 5 · nuevas mallas vivas (tras _uiBandera, antes de drawMenuVestibulo)
    ("""    c.stroke();
    c.shadowBlur = 0;
  }

  drawMenuVestibulo(rects) {""",
     """    c.stroke();
    c.shadowBlur = 0;
  }

  /* ===== r164 · CAPAS VIVAS EN 3D (comodidad VR) ======================
   *  El vaivén de la pala y el crossfade del recurso Jugar NO re-pintan
   *  el lienzo: viven en mallas HIJAS de la panela C (heredan yaw y
   *  ancla — patrón del barrido de luz r83). Textura subida UNA vez por
   *  pieza; la GPU anima posición/opacidad a fotograma lleno. El lienzo
   *  solo se repinta en cambios REALES.
   *  ================================================================= */
  _uiVivaTex(clave) {
    const imT = clave && this._uiCv[clave];
    if (!imT) return null;
    if (this._uiVivaTexs[clave]) return this._uiVivaTexs[clave];
    const tex = new THREE.CanvasTexture(imT);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;   // r83 · misma receta de nitidez
    tex.minFilter = THREE.LinearFilter;
    tex.anisotropy = 1;
    this._uiVivaTexs[clave] = tex;
    return tex;
  }

  /** Malla hija de la panela (plano a sus px del lienzo — el texel es
   *  cuadrado por la fórmula r70 anchoM=(w/alto)·altoM). Sin raycast y
   *  delante del cristal: no estorba al apuntado ni pelea el z. */
  _uiVivaMalla(mC, xPx, yPx, wPx, hPx) {
    const pa = mC.userData.panela;
    const mX = pa.anchoM / pa.w;
    const mY = pa.altoM / CONFIG_MENUS.lienzo.alto;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(wPx * mX, hPx * mY),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false,
        depthTest: false, opacity: 0 }));
    mesh.position.z = 0.004;   // delante del cristal (patrón barrido r83)
    mesh.renderOrder = 9999;
    mesh.raycast = () => {};
    mesh.position.x = (xPx + wPx / 2 - pa.w / 2) * mX;
    mesh.position.y = (CONFIG_MENUS.lienzo.alto / 2 - (yPx + hPx / 2)) * mY;
    mesh.userData.x0 = mesh.position.x;
    mesh.userData.y0 = mesh.position.y;
    mC.add(mesh);
    return mesh;
  }

  /** El latido por fotograma de las capas vivas — llamado desde
   *  menuFxTick (corre a fotograma lleno). TODO es mutar transform/opacity
   *  de mallas: cero repintados de lienzo. */
  _uiVivasTick(ahora) {
    const mC = this._menuPanelaDe && this._menuPanelaDe.C;
    if (!mC || !mC.visible || !this.menuOpen) return;
    const pag = this.menuPage === 'main' ? 'Main'
      : this.menuPage === 'jugar' ? 'Jugar' : null;
    const def = (pag && this._uiModoVals[pag]) ? this._uiCartelaDef(pag)
      : null;
    if (!def) return;
    const tema = CONFIG_UI_TEMAS.temas[this._uiTema()];
    const base = (tema && tema.base) || 'assets/ui/UI_Default/';
    const mX = mC.userData.panela.anchoM / mC.userData.panela.w;
    const t = ahora / 1000;
    // VAIVÉN de la pala (capa con vaiven — cartela Main): seno lento
    // (~6 s) y corto (~1,4 cm) + cabeceo mínimo — vivo, jamás brusco.
    const capaV = (def.capas || []).find((l) => l.vaiven);
    if (capaV) {
      const tex = this._uiVivaTex(base + this._uiK(capaV.img));
      if (tex) {
        if (!this._uiMallaPalas) {
          this._uiMallaPalas = this._uiVivaMalla(mC, capaV.x, capaV.y,
            capaV.w, capaV.h);
        }
        const mp = this._uiMallaPalas;
        mp.material.map = tex;
        mp.material.opacity = 1;
        mp.visible = true;
        mp.position.x = mp.userData.x0 +
          Math.sin(t * 1.05) * (capaV.vaiven || 14) * mX;
        mp.rotation.z = Math.sin(t * 1.05 + 0.6) * 0.012;
      }
    } else if (this._uiMallaPalas) {
      this._uiMallaPalas.visible = false;
    }
    // CROSSFADE del recurso (cartela Jugar): la selección cambió → la
    // textura entrante se arma y ambas opacidades se funden en 240 ms a
    // fotograma lleno (ágil y SUAVE — nada de saltos de lienzo).
    const R = def.recurso;
    if (R) {
      if (!this._uiJugarSel) this._uiJugarSel = R.defecto;
      const texIn = this._uiVivaTex(base + this._uiK(R.imgs[this._uiJugarSel]));
      if (texIn) {
        if (!this._uiMallaRecIn) {
          this._uiMallaRecIn = this._uiVivaMalla(mC, R.x, R.y, R.w, R.h);
        }
        const mi = this._uiMallaRecIn;
        if (mi.material.map !== texIn) {
          if (!this._uiMallaRecOut) {
            this._uiMallaRecOut = this._uiVivaMalla(mC, R.x, R.y, R.w, R.h);
          }
          const mo = this._uiMallaRecOut;
          if (mi.material.map) {
            mo.material.map = mi.material.map;   // la anterior se funde fuera
            mo.material.opacity = 1;
            mo.visible = true;
          } else {
            mo.visible = false;   // 1.er recurso: entra sin salida
          }
          mi.material.map = texIn;
          mi.material.opacity = 0;
          mi.visible = true;
          this._uiVivaRecT0 = ahora;
        }
        const pro = Math.min(1, (ahora - this._uiVivaRecT0) / 240);
        mi.material.opacity = pro;
        mi.position.x = mi.userData.x0 +
          Math.sin(t * 1.05 + 0.9) * (R.vaiven || 0) * mX;
        if (this._uiMallaRecOut && this._uiMallaRecOut.visible) {
          this._uiMallaRecOut.material.opacity = 1 - pro;
          if (pro >= 1) this._uiMallaRecOut.visible = false;
        }
      }
    } else if (this._uiMallaRecIn) {
      this._uiMallaRecIn.visible = false;
      if (this._uiMallaRecOut) this._uiMallaRecOut.visible = false;
    }
  }

  /** r164 · la selección del recurso Jugar es EVENTO (no bucle): el hover
   *  cambió → el rect apuntado decide POR ID y el crossfade de las mallas
   *  lo arma _uiVivasTick. Sin apuntado permanece el último («siempre
   *  esté en pantalla el recurso del botón seleccionado» — dueño). El
   *  botón dorado _on lo repinta el drawMenu que el propio cambio de
   *  hover ya pide (1 repintado puntual, no un bucle). */
  _uiJugarResuelve() {
    if (!this.menuOpen || this.menuPage !== 'jugar' ||
        !this._uiModoVals.Jugar) return;
    const R = (this._uiCartelaDef('Jugar') || {}).recurso;
    if (!R) return;
    const hi = this.menuHover.find((h) => h >= 0);
    const rid = (hi !== undefined && hi >= 0 &&
        hi < (this.menuRects || []).length) ? this.menuRects[hi].id : null;
    if (rid && R.imgs[rid] && rid !== this._uiJugarSel) {
      this._uiJugarSel = rid;
    }
  }

  drawMenuVestibulo(rects) {""", 1),

    # 6 · el gancho por fotograma en menuFxTick
    ("""    this.menuFxSweep(ahora);   // r83 · el barrido vive también con el menú quieto
    this.menuFxVivo(ahora);    // r138 · flotación + halo de apuntado (GPU pura)
  }""",
     """    this.menuFxSweep(ahora);   // r83 · el barrido vive también con el menú quieto
    this.menuFxVivo(ahora);    // r138 · flotación + halo de apuntado (GPU pura)
    this._uiVivasTick(ahora);  // r164 · vaivén + crossfade en mallas (GPU pura)
  }""", 1),

    # 7 · el foco llama a la resolución (evento, no bucle)
    ("""      if (idx !== this.menuHover[h]) {
        this.menuHover[h] = idx; dirty = true;
        // r81 · FASE 177 · FOCO VIVO: tick sonoro + haptic al ganar el
        // foco una fila (la competencia navega «con vida»).
        if (idx >= 0) {""",
     """      if (idx !== this.menuHover[h]) {
        this.menuHover[h] = idx; dirty = true;
        this._uiJugarResuelve();   // r164 · selección por EVENTO de foco
        // r81 · FASE 177 · FOCO VIVO: tick sonoro + haptic al ganar el
        // foco una fila (la competencia navega «con vida»).
        if (idx >= 0) {""", 1),

    # 8 · entrada en Jugar: solo la selección se resetea (el fade es de mallas)
    ("""          // r163 · entrar en JUGAR: la selección vuelve al defecto
          // (btn_maquina — jugar.png en pantalla al abrir la cartela)
          if (arg === 'jugar') { this._uiJugarSel = null; this._uiJugarFade = null; }""",
     """          // r163 · entrar en JUGAR: la selección vuelve al defecto
          // (start — jugar.png en pantalla al abrir la cartela)
          // r164 · el fade vive en las mallas: aquí solo se resetea la
          // selección (el crossfade lo arma _uiVivasTick solo).
          if (arg === 'jugar') this._uiJugarSel = null;""", 1),
]

mal = []
for i, (old, new, nn) in enumerate(P):
    cc = S.count(old)
    if cc != nn:
        mal.append((i, old[:70], cc, nn))
        continue
    S = S.replace(old, new)
if mal:
    for i, o, cc, nn in mal:
        print(f'✗ parche {i} «{o}…»: {cc} coincidencias (esperaba {nn})')
    sys.exit(1)
with open(F_C12, 'w', encoding='utf-8') as fh:
    fh.write(S)
print(f'✓ c12_pingponggame.js: {len(S)} bytes')
print('✓ r164: vaivén y crossfade en mallas 3D (GPU pura) · fuera el bucle de repintado a 16 fps')

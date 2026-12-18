# -*- coding: utf-8 -*-
"""Plantilla HTML del Taller UGC 3.0 (parte 1: CSS + markup).
El generador kit_offline_ugc.py concatena PART1 + PART2 e inyecta EMBED/CATALOG/FECHA.
Placeholders: __FECHA__ (texto), y el <script> de datos va en PART2.
"""

PART1 = r"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Taller UGC 3.0 · Plantilla Guiada de Campeonatos · Crazy Ping Pong</title>
<style>
:root{
  --bg:#10141c; --panel:#1a2230; --panel2:#141b27; --line:#2a3550;
  --tx:#e8eef8; --tx2:#9fb0cc; --ac:#7ec8ff; --ok:#59d98c; --warn:#f6d34c; --err:#ff7a7a;
}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{background:var(--bg);color:var(--tx);font:15px/1.5 -apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;padding-bottom:60px}
button{font:inherit;cursor:pointer;border-radius:9px;border:1px solid var(--line);background:var(--panel);color:var(--tx);padding:8px 13px}
button:hover{border-color:var(--ac);color:#fff}
button:active{transform:translateY(1px)}
input,select,textarea{font:inherit;color:var(--tx);background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:7px 10px;width:100%}
input:focus,select:focus,textarea:focus{outline:none;border-color:var(--ac)}
hr{border:none;border-top:1px solid var(--line);margin:10px 0}

header{padding:26px 22px 8px;max-width:1060px;margin:0 auto}
header h1{margin:0;font-size:26px;letter-spacing:.3px}
header .sub{color:var(--tx2);margin-top:4px}
#estado-guardado{position:fixed;right:18px;bottom:18px;background:var(--panel);border:1px solid var(--ok);color:var(--ok);padding:8px 14px;border-radius:10px;opacity:0;transition:opacity .25s;z-index:900;pointer-events:none}
#estado-guardado.ver{opacity:1}

nav#barra{max-width:1060px;margin:14px auto 0;padding:0 22px;display:flex;flex-wrap:wrap;gap:9px;align-items:center;position:sticky;top:0;background:linear-gradient(var(--bg) 82%,transparent);z-index:600;padding-bottom:10px}
.menu-wrap{position:relative}
.menu{display:none;position:absolute;top:110%;left:0;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px;min-width:300px;box-shadow:0 12px 34px rgba(0,0,0,.5);z-index:700}
.menu.abierto{display:block}
.menu .menu-tit{font-size:12px;color:var(--tx2);text-transform:uppercase;letter-spacing:.6px;margin:2px 4px 8px}
.menu button{display:block;width:100%;text-align:left;margin:3px 0}
#btn-simulador{border-color:#3b6ea5;background:#16324d;font-weight:600}
#btn-validar{border-color:#3a7d55;background:#17301f;font-weight:600}
#btn-cero{border-color:#7d3a3a;background:#301717}

#pasos-nav{max-width:1060px;margin:10px auto 0;padding:0 22px;display:flex;flex-wrap:wrap;gap:6px}
#pasos-nav button{padding:5px 11px;border-radius:20px;font-size:13px;color:var(--tx2)}
#pasos-nav button.on{border-color:var(--ac);color:#fff}

main#asistente{max-width:1060px;margin:16px auto;padding:0 22px}
section.paso{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px 20px;margin:0 0 18px;scroll-margin-top:70px}
section.paso h2{margin:0 0 4px;font-size:19px}
section.paso .desc{color:var(--tx2);margin:0 0 14px}
.rejilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:9px}
.campo{margin:7px 0}
.campo label{display:block;font-size:12.5px;color:var(--tx2);margin-bottom:4px}
.caja{display:flex;gap:10px;align-items:flex-start;background:var(--panel2);border:1px solid var(--line);border-radius:12px;padding:11px 12px;cursor:pointer}
.caja:hover{border-color:#48618f}
.caja input{width:auto;margin-top:2px;accent-color:var(--ok)}
.caja .t{flex:1;min-width:0}
.caja b{display:block;font-family:ui-monospace,'Cascadia Code',Consolas,monospace;font-size:13.5px;color:#dfe9f9;word-break:break-all}
.caja .dim{font-size:11.5px;color:var(--ac)}
.caja .nota{display:block;font-size:12px;color:var(--tx2);margin-top:2px}
.caja.loTengo{border-color:#3a7d55;background:#152a1c}
.caja.loTengo b::after{content:" ✓";color:var(--ok)}
.chips{display:flex;flex-wrap:wrap;gap:7px}
.chip{padding:5px 11px;border-radius:20px;font-size:13px;color:var(--tx2)}
.chip.on{border-color:var(--ok);color:#c9f2dc;background:#152a1c}
.fila-edit{display:grid;grid-template-columns:1.4fr .6fr .5fr .5fr .5fr auto;gap:7px;align-items:end;margin:8px 0;background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:9px}
.fila-edit .mini{font-size:11.5px;color:var(--tx2)}
.btn-mini{padding:5px 9px;font-size:13px}
.acciones{display:flex;gap:9px;flex-wrap:wrap;margin-top:10px}
.resumen-vivo{margin-top:14px;background:var(--panel2);border:1px dashed var(--line);border-radius:12px;padding:12px 14px;color:var(--tx2);font-size:14px}
.resumen-vivo b{color:#fff}

footer{max-width:1060px;margin:8px auto 30px;padding:0 22px;color:var(--tx2);font-size:13px}

/* ============ VENTANA FLOTANTE: SIMULADOR ============ */
#sim{position:fixed;left:40px;top:70px;width:480px;height:400px;min-width:380px;min-height:300px;background:#0c1119;border:1px solid #3b6ea5;border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.6);display:flex;flex-direction:column;z-index:800;overflow:hidden}
#sim.oculta{display:none}
#sim-cab{display:flex;align-items:center;gap:10px;padding:9px 12px;background:#16324d;border-bottom:1px solid #3b6ea5;cursor:move;user-select:none;flex:0 0 auto}
#sim-cab b{font-size:14.5px}
#sim-contador{font-size:12px;color:var(--ac);background:#0c1b2c;border:1px solid #2a557d;border-radius:14px;padding:2px 9px}
#sim-cerrar{margin-left:auto;padding:2px 10px;background:transparent;border:none;font-size:16px;color:var(--tx2)}
#sim-cerrar:hover{color:#fff}
#sim-vistas{display:flex;gap:6px;padding:7px 12px 0;flex:0 0 auto}
#sim-vistas button{padding:4px 10px;font-size:12.5px;color:var(--tx2)}
#sim-vistas button.on{border-color:var(--ac);color:#fff}
#sim-cuerpo{flex:1;position:relative;overflow:hidden;touch-action:none}
#sim-escena{position:absolute;inset:0;perspective:950px;perspective-origin:50% 32%;cursor:grab}
#sim-escena:active{cursor:grabbing}
#sim-mundo{position:absolute;left:50%;top:52%;transform-style:preserve-3d;will-change:transform}
#sim-mundo *{transform-style:preserve-3d;pointer-events:none}
.muro{position:absolute;left:0;top:0;transform-origin:0 0;border:1px solid #34405e;background:linear-gradient(180deg,#151c29,#101724);backface-visibility:visible}
.muro.traslucido{opacity:.16}
.muro .etiq{position:absolute;left:6px;bottom:4px;font-size:9px;color:#5e7295;font-family:ui-monospace,Consolas,monospace;background:rgba(8,12,20,.55);padding:1px 5px;border-radius:6px}
.muro.vistida{border-color:#3f5a86}
.muro.vistida .etiq{color:#bfe3ff}
#sim-obj{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}
.sim-el{position:absolute;left:0;top:0;transform-origin:0 0;backface-visibility:visible}
.sim-cartel{display:flex;align-items:center;justify-content:center;text-align:center;font-size:10.5px;font-weight:700;color:#08101c;background:linear-gradient(180deg,#ffe9a8,#f6c445);border:2px solid #a8770a;border-radius:5px;padding:2px;overflow:hidden}
.sim-poster{background:linear-gradient(160deg,#274b77,#15304f);border:2px solid #6d9fd8;border-radius:4px;display:flex;align-items:flex-end;justify-content:center;color:#cfe6ff;font-size:8px;padding:2px}
.sim-pantalla{background:#05080d;border:2px solid #35506e;border-radius:4px;display:flex;align-items:center;justify-content:center;color:#7ec8ff;font-size:11px}
.sim-rival{background:linear-gradient(180deg,#3c5a86,#22344f);border:2px solid #7ea7dd;border-radius:8px 8px 3px 3px;display:flex;align-items:center;justify-content:center;color:#dff0ff;font-size:9px;text-align:center}
.sim-decor{border-radius:6px 6px 2px 2px;display:flex;align-items:flex-end;justify-content:center;color:#0b1626;font-size:9px;font-weight:700;animation:balanceo 3.2s ease-in-out infinite}
.sim-nota{color:#f6d34c;font-size:16px;animation:flotar 2.4s ease-in-out infinite}
.sim-chip-pow{width:15px;height:15px;border-radius:50%;border:1.5px solid #f6d34c;background:#3a2f07;display:inline-block;margin-right:3px}
.sim-chip-pow.listo{background:#f6d34c;box-shadow:0 0 8px #f6d34c88}
.sim-ped{background:linear-gradient(180deg,#39465e,#232c3d);border:1px solid #55688c;border-radius:3px 3px 0 0}
.sim-medalla{border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe08a,#c98f1b);border:1.5px solid #8a5c07;display:flex;align-items:center;justify-content:center;font-size:9px;animation:brillo 2.6s ease-in-out infinite}
.sim-mesa{background:linear-gradient(160deg,#1f6e4e,#124632);border:2px solid #0c3d5c;border-radius:3px}
.sim-red{background:rgba(210,230,255,.28);border-top:1.5px solid #dfeeff}
.sim-pala{border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff9d7a,#c23a1b);border:1.5px solid #7c2a12}
.sim-pistola{background:linear-gradient(180deg,#3a4354,#1c2230);border:1px solid #5a6a86;border-radius:2px}
@keyframes balanceo{0%,100%{transform:rotate(-1.6deg)}50%{transform:rotate(1.6deg)}}
@keyframes flotar{0%,100%{margin-top:0}50%{margin-top:-6px}}
@keyframes brillo{0%,100%{filter:brightness(.92)}50%{filter:brightness(1.25)}}
#sim-pie{flex:0 0 auto;padding:6px 12px;font-size:11px;color:var(--tx2);border-top:1px solid var(--line);background:#0c1119}
#sim-redim{position:absolute;right:0;bottom:0;width:22px;height:22px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 45%,#3b6ea5 45%,#3b6ea5 55%,transparent 55%,transparent 70%,#3b6ea5 70%,#3b6ea5 80%,transparent 80%)}

/* ============ MODAL ============ */
#modal{position:fixed;inset:0;background:rgba(5,8,14,.72);display:flex;align-items:center;justify-content:center;z-index:850}
#modal.oculta{display:none}
#modal-caja{background:var(--panel);border:1px solid var(--line);border-radius:16px;max-width:640px;width:calc(100% - 40px);max-height:82vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.6)}
#modal-cab{display:flex;align-items:center;padding:14px 18px;border-bottom:1px solid var(--line)}
#modal-tit{font-size:17px;font-weight:700}
#modal-cerrar{margin-left:auto;background:transparent;border:none;color:var(--tx2);font-size:18px}
#modal-cuerpo{padding:14px 18px;overflow:auto;font-size:14.5px}
.fila-val{display:flex;gap:10px;align-items:flex-start;padding:6px 2px;border-bottom:1px dashed #26314b}
.fila-val:last-child{border-bottom:none}
.fila-val .marca{flex:0 0 20px;text-align:center;font-weight:700}
.fila-val.ok .marca{color:var(--ok)}
.fila-val.ko .marca{color:var(--warn)}
.veredicto{margin-top:14px;padding:12px;border-radius:12px;text-align:center;font-weight:700}
.veredicto.si{background:#152a1c;border:1px solid #3a7d55;color:#c9f2dc}
.veredicto.no{background:#2c2413;border:1px solid #8a6d1c;color:#f6e9b6}
.guia-regs{color:var(--tx2);font-size:13px}
.guia-regs li{margin:4px 0}
</style>
</head>
<body>

<header>
  <h1>Taller UGC 3.0 · Plantilla Guiada de Campeonatos</h1>
  <div class="sub">Crazy Ping Pong · kit 100% offline (doble clic y funciona, sin conexión) · __FECHA__</div>
</header>

<nav id="barra">
  <div class="menu-wrap">
    <button id="btn-nueva">Nueva plantilla…</button>
    <div id="menu-nueva" class="menu">
      <div class="menu-tit">Cargar y editar · datos embebidos, sin conexión</div>
      <div id="menu-lista"></div>
      <hr>
      <button id="btn-subir-manifest">Cargar manifest.json…</button>
      <input type="file" id="input-manifest" accept=".json,application/json" hidden>
    </div>
  </div>
  <button id="btn-simulador">Simulador</button>
  <button id="btn-validar">Validar</button>
  <button id="btn-exportar">Exportar manifest.json</button>
  <button id="btn-guia">Guía de assets</button>
  <button id="btn-cero">Empezar de cero</button>
</nav>

<div id="pasos-nav"></div>

<main id="asistente"></main>

<footer>
  El taller guarda tu progreso en este navegador (aunque cierres la pestaña). Para instalar el campeonato
  en el juego real sigue la sección «INSTALAR EL CAMPEONATO EN EL JUEGO» del LEEME-PRIMERO.txt del kit.
</footer>

<div id="estado-guardado">Autoguardado ✓</div>

<div id="sim" class="oculta">
  <div id="sim-cab">
    <b>Simulador · maqueta de la estancia</b>
    <span id="sim-contador">decorado 0/0</span>
    <button id="sim-cerrar" title="Cerrar">✕</button>
  </div>
  <div id="sim-vistas">
    <button data-vista="jugador" class="on">Vista jugador</button>
    <button data-vista="cenital">Vista cenital</button>
    <button data-vista="esquina">Vista esquina</button>
    <span style="flex:1"></span>
    <span style="font-size:11.5px;color:var(--tx2);align-self:center">arrastra dentro de la escena para orbitar</span>
  </div>
  <div id="sim-cuerpo">
    <div id="sim-escena">
      <div id="sim-mundo"><div id="sim-obj"></div></div>
    </div>
    <div id="sim-redim" title="Redimensionar"></div>
  </div>
  <div id="sim-pie">Visualizador en tiempo real: cada «✓ lo tengo» y cada campo del asistente decora la maqueta al instante. Los colores son provisionales hasta que subas tu arte real.</div>
</div>

<div id="modal" class="oculta">
  <div id="modal-caja">
    <div id="modal-cab"><div id="modal-tit"></div><button id="modal-cerrar">✕</button></div>
    <div id="modal-cuerpo"></div>
  </div>
</div>
"""

# Parte 2 (script con toda la lógica) vive en kit_html_taller2.py
from kit_html_taller2 import PART2

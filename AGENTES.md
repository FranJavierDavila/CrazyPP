# AGENTES.md — Pizarra de coordinación

Registro vivo de qué agente está trabajando en qué. La norma completa está en
`NORMA-AGENTES.md`.

Todo agente DEBE:
1. Leer esta pizarra al arrancar.
2. Registrar su entrada (tema / rama / agente) ANTES de empezar a trabajar.
3. Actualizar el estado al abrir el PR y cuando termine.

| Tema | Rama | Agente | Estado | Actualizado |
|---|---|---|---|---|
| Integración AUD18 (audio + sello 3.16.0) | main | integrador | merged | 2026-12-18 |
| WebXR Quest fluidez+nitidez: kill-switch __PP_XR_TUNE (fase 321 · XR1) | w/webxr-tune | zcode-xr | merged | 2026-12-19 |
| Sello 3.17.0-XR1 (emisión integrador post-merge XR1) | w/xr1-sello | zcode-xr | merged | 2026-12-19 |
| Rayos VR persistentes tras la cartela de fin (fase 322 · RAY1) | w/rayos-cartela | zcode | merged | 2026-12-19 |
| Avatares 3D: tienda + perfil + campeonatos (fase 323 · AVT5) | w/avatares-3d | zcode | merged | 2026-12-20 |
| Fluidez VR ≥72 FPS (FLU1 · fase 2: P1 sonda de cadencia por prueba + §3.3) | w/fluidez-plan | zcode-flu | merged | 2026-12-21 |
| BUG grave del dueño: rivales lejos de la mesa + pala sin contacto visual + puntos «raros» (fix margen/guardia AVT5) | w/contacto-rival | zcode-fix | merged | 2026-12-21 |
| Caducidad de superpoderes: la norma del dueño en TODO el registro de poderes (SUPCAD1 · fase 329) | w/superpoderes-caducidad | zcode-sup | merged | 2026-12-22 |
| Escenario social: CLUB del dueño como arena del Hall (CLUB1 · fase 338) | w/club-social | zcode-club | merged | 2026-12-27 |
| Risas del rival en Magia/Oeste + «puntoperdido.mp3» al punto del jugador en todos los campeonatos (RISA1 · fase 347) | w/risas-puntoperdido | zcode-audio | merged | 2026-12-27 |
| Etapa 2 de Magia REDISEÑADA: «LA PÓCIMA» con los assets nuevos del dueño (MAGIA3 · fase 348) | w/magia-etapa2-pocima | zcode-magia3 | merged | 2026-12-29 |
| MAGIA3b: 12 detalles del casco — escenario infinito sin paredes, fondo.png frontal, mesitas sin solapar, sala previa oculta (mapa/rival/vórtice), sin cartel superior, reloj visible en el recetario, bote sobre la mesita de madera (sin mesa fantasma), caldero/mesita al suelo, barita que dispara, cristales+sonido al romper frascos, humos realistas, reciclaje instantáneo de bolas | w/magia3-detalles | zcode-magia3 | merged | 2026-12-29 |
| POC3 · ronda 3 del casco sobre «LA PÓCIMA»: mesa/caldero cerca del jugador (~30 cm), disparo por el EJE de la barita + VFX de magia AAA (cometa+estela+flash+anillo+chispas), frascos más atrás en las mesitas, fondo.pngVISIBLE (bug del fundido que pintaba el mural negro), CRONO grande y cerca (2,6 m), bote de la bola a gravedad real (sin cámara lenta) y parábola del caldero mucho mayor | w/pocima-ronda3 | zcode-magia3 | merged | 2026-12-29 |
| POC4 · ronda 4 del casco — LA PÓCIMA DEFINITIVA: wizard SOBRE LA PARED DEL FONDO (mockup), sin crono duplicado (reloj único sobre la receta), números x/N bajados y centrados, varita SIEMPRE en la mano libre (recolocación al cambiar la pala + gatillo por 2 espacios), lógica del pergamino exacta (acierto humillo blanco/ingrediente al caldero · fallo cortina negra 5 s), golpeo como el asedio del Oeste (impulso del núcleo manda + asistente de puntería 1.8/38°) y SIN muros invisibles (ball.ignoreWalls · frascos laterales x ±3.5 alcanzables · sin rebote de mesita en la columna del frasco · jarR 0.42) | w/pocima-ronda4 | zcode-magia3 | merged | 2026-12-29 |
| POC5 · ronda 5 del casco — LA PÓCIMA pulida: disparo de la barita EN LA PUNTA REAL (causa raíz medible: el eje largo del GLB es el X local del root — el −Z era el eje cruzado y el cometa salía PERPENDICULAR, «~1 m a la derecha») + rayo/cometa/FX en ESPACIO RIG (también la línea guía de la etapa 4), golpeo RECTO y controlable (fuera asistente de curvas y reescritura de componentes — sólo escala UNIFORME 4.3..9.5), números x/N PERFECTAMENTE centrados sobre cada marco (PIL: centros 94+104.44k — POC4 los pintaba ~44 px a la derecha) y DENTRO del marco, frascos más elevados (jarYOff 0.30), humillo blanco REALISTA (_texPuf, 10 volutas) también en la boca del caldero, fallo = NIEBLA VERDOSA progresiva pegada a la cara (velo → espeso 0.97 → disipa; fuera la cortina negra), frascos SOLO con ingredientes pendientes y ingrediente completado desaparece PARA SIEMPRE (pergamino y frascos) | w/pocima-ronda5 | zcode-magia3 | merged | 2026-12-29 |
| POC6 · ronda 6 del casco — LA PÓCIMA + DUELO DE MAGIA: subida del conjunto wizard+recetario+reloj a la línea roja del dueño (wizLiftY 0.90), frascos e ingredientes SIEMPRE de frente (billboard), números x/N ENCIMA de cada cuadrado, ingrediente cazado vuela a SU HUECO del recetario (destello+campanilla), completado = TAPADO + copias al caldero con estela de color + SACUDIDA, pergamino siempre por delante (renderOrder), ritmo (vuelo 0.85 s · burbuja 0.3 s · reciclaje 0.08 s · pre-burbuja al golpear · bola GOLPEABLE en vuelo caldero→mesa) y DUELO DE MAGIA 66/33 (maldicion.png → velo morado → amenaza.png → vórtice energia.png: 5 disparos de barita, retroceso+deriva+achique, explosión morada / pantalla violeta + robo de ingrediente con animación caldero→hueco) | w/pocima-ronda6 | zcode-poc6 | PR abierto (PR #31 a main · push f4331bef) | 2026-12-29 |


Estados válidos: `trabajando` → `PR abierto` → `merged` (o `abortado`).

POC3 (w/pocima-ronda3 · zcode-magia3 · 2026-12-29): registro previo al trabajo
(NORMA §2). Informe del dueño tras probar 3.19.24-MAGIA3B en el casco — 8
correcciones: 1) mesa y caldero MÁS CERCA (mesita de madera a ~30 cm) ·
2) VFX del disparo mágico muy pobre → cometa viajero con estela, fogonazo,
anillo y chispas · 3) el disparo NO sale por el eje de la barita (usaba el
quaternion del grip, no el de la garra) · 4) frascos más atrás en las mesitas ·
5) fondo.png SIGUE invisible → CAUSA ENCONTRADA: las 4 bandas de fundido
pintaban fillRect sobre el CANVAS ENTERO con gradiente clampeado → mural
sólido #040407 (negro sobre negro) · 6) crono sigue sin verse → el del
recetario queda a 5 m/14 cm de texto: CRONO dedicado a 2,6 m · 7) bola botando
en cámara lenta → periodo del bote 0,95 s fijo (real: 0,65 s a g=9,81) ·
8) parábola caldero→mesa mucho mayor (flightT 0,8→1,25, arco +1,35 m).
Física c04/c05 y árbitro c06 INTACTOS. Etapa 4 «LA BOLA LOCA» INTACTA.

POC5 (w/pocima-ronda5 · zcode-magia3 · 2026-12-29): registro previo al
trabajo (NORMA §2). Informe del dueño tras probar 3.19.26-POC4 en el casco —
8 curas: 1) «el disparo de la varita está desfasado de la punta de la varita
mágica, como a algo más de 1 metro hacia nuestra derecha» → CAUSA RAÍZ
MEDIBLE en la sonda: el eje largo del GLB barita_magica es el X LOCAL del
root (1.586 vs 0.20/0.25 — 19.625 vértices) y el −Z del root es el eje
CRUZADO; el antiguo rayo (0,0,-1)·quaternion del root disparaba
PERPENDICULAR a la garra · 2) «los golpeos se sienten raros... trayectorias
curvas muy raras — debe sentirse que en todo momento controlamos la
dirección» → fuera el asistente de curvas (atracción 1.8/38°) y fuera la
reescritura vz/vy; sólo escala UNIFORME del módulo · 3) «los números no
están bien centrados, parecen desplazados a su derecha» → PIL real: los
marcos viven en centros 94+104.44k (POC4 pintaba en 137+105k = +44 px) ·
4) «los frascos deben estar un poco más elevados, intersecan las mesas de
madera» → jarYOff 0.30 · 5) «el humillo blanco está muy poco conseguido» →
volutas _texPuf · 6) «el humo negro debe ser un velo al principio poco
visible sobre nuestra cara y se va haciendo más espeso hasta que casi no nos
deja ver... debe parecer una niebla, aunque podemos ponerla verdosa» →
niebla verde pegada a la cara · 7) «romper un bote con el mismo ingrediente
que muestra Wizard para ser válido y que cuente en el marcador» → frascos
SOLO con pendientes · 8) «si un ingrediente se completa, que no se vuelva a
mostrar nunca ni en el pergamino ni en los frascos» → despawn instantáneo +
exclusión en spawn. Física c04/c05 y árbitro c06 INTACTOS (2cefe047). Etapa
4 INTACTA salvo SU rayo de barita (mismo cauce arreglado) y su línea guía.

CONTACTO-RIVAL (w/contacto-rival · zcode-fix · 2026-12-21): registro previo al
trabajo (NORMA §2). Informe del dueño sobre 3.19.0-FLU1: «los rivales aparecen
más alejados de la mesa, parece que golpean la bola desde lejos y no existe un
contacto real entre pala y bola; el árbitro da puntos por buenos que no son
correctos». Diagnóstico (sólo lectura, evidencia en la rama): el margen DURO
0.85 de fase 325 + la guardia universal de fase 326 clavan la raíz del avatar
a ≥0.85 m del borde en TODOS los caminos (la persecución de alcance no puede
acercar la cadera), mientras la pala física (cadena r101 desde `this.pos`,
sin clamp) sigue jugando en la mesa → el cuerpo rendered queda 0.5-0.75 m
detrás de su pala y el golpe se ve «desde lejos». Física c04/c05 y árbitro
INTACTOS (los diffs 325/326/FLU1 no los tocan). Plan: revertir los suelos del
envelope a pre-325, clampar los PIES del mocap post-clip (sin IK de pierna),
eximir shoulder/clav de la guardia (son del brazo) y VR-track 0.85→0.34;
probe nueva de contacto (gap mano↔pala) + batería de invasión/guardia al día.

RAY1 (w/rayos-cartela): MERGED (PR #3 fusionado, commit 2e9e993e) · fix
7d09384f + integración del sello 3.17.0-XR1 (c1510c1c) · regolden 20746964 ·
física intacta 2cefe047 · EN PRODUCCIÓN: pages cda48525a (CDN al dígito, game_sha 20746964) · Release v3.17.0-XR1 con 4 ZIPs.

AVT5 (w/avatares-3d · fase 323): MERGED (PR #4, 48132891) + EN PRODUCCIÓN
(3.18.0-AVT5 emitido y desplegado 2026-12-20, worklog §193).
Código §191: 21 parches sobre el sistema AV3 vivo (Máquina de serie · champs
auto-placement · candados jugado/ganado · coronación · 7ª pestaña Mi Perfil ·
i18n ES/EN) + net_engine t:'av3'→onPeerAvatar3D + catálogo v2 con los 10
avatares de los manifest del dueño · golden 582a9b13 (3,346,451 B) · qa 28
OK·1 FALLO (src/ congelada, declarada). Recursos §192 (lote final del dueño
2026-12-20): elonmusk.glb 9,5 MB + trump.glb 5,1 MB (65 huesos mixamorig,
validados) + miniaturas avt_forajido/avt_zombi (512x512 RGB) → 10 GLB + 10
miniaturas en assets/avatares/. Precios: maquina 0 de serie · chico/chica
1000 · resto 3000 (candado de champ: clown/locura · wizard/magia ·
forajido/oeste · zombi/halloween · astro/estacion_orbital; elonmusk/trump
premium solo tienda) · el rival usa el propio del champ y Máquina fuera de
él · tu avatar sólo lo ven los demás. Sello §193: _avt5_sello.py → golden
b6f6bcce (3,346,453 B) · deploy pages dbf64bff0 (960 ficheros · 344,0 MB) ·
smoke 240 peticiones/0 red/0 pageerrors · CDN 6/6 al dígito (game.html
byte-exacto b6f6bcce · sw crazypp-v3.18.0-AVT5 · catálogo v2 · 10 GLB
byte-exactos · portada V3.18.0-AVT5) · Release v3.18.0-AVT5 + 4 ZIPs (COMPLETO
552,0 · ligera 204,6 · CLOUDFLARE 334,2 · SOLO 6 KB) · respaldo main→proyecto
FF · física intocada (2cefe047). Deuda menor: scripts/avt5_aplica_av3.py sin
comitar (diff del monolito = fuente). ZETA-7 (valle_neon) para más adelante
(decisión del dueño).
FIX §194 (fase 324 · «al entrar en jugar se bloquea y sale a la web
principal» sobre 3.18.0-AVT5): causa = los 7 helpers del espec ausentes del
monolito (deuda avt5_aplica_av3.py sin comitar, §193) → TypeError por frame
en _avatarTick paso 9 → animate muere antes del render → el vigilante REC5
cerraba la sesión y devolvía la portada. Fix avt5_fix_helpers.py: 7 helpers
+ _av3Libre GANADO=gratis para siempre · golden 380ed12b (3,351,505 B) ·
sin bump de sello (game.html redPrimero en el SW) · batería verde
(confirma_rotura 0 pageerrors · instrumenta err=None · contratos A-H PASS) ·
física intocada (2cefe047). PUSH main + DEPLOY pages PENDIENTES DEL
GIT_TOKEN del dueño (sandbox reciclado).
SEGUIMIENTO §195 (20-12 · «seguimos con el problema»): la build arreglada
pasó LIMPIA en toda la batería emulada (2D · VR fake · cartela real ·
CPU ×6) → el casco seguía sirviendo el game.html VIEJO de su caché SW
(red-primero 8 s no-store: con WiFi lenta cae SIEMPRE a la copia vieja y
el CACHE no cambió, así que nunca se renovaba; badge idéntico en ambas
builds). Sello de parche 3.18.1-AVT5 (_avt5_fix_sello_3181.py): CACHE
nuevo crazypp-v3.18.1-AVT5 borra la caché vieja en activate y PRECACHEA
el game.html arreglado (SHELL) — el fix llega al casco incluso sin red ·
golden 0f788a96 (3,351,505 B) · badge del visor pasa a V3.18.1-AVT5 en la
primera carga (= build arreglada; si no cambia, actualizar.html la
fuerza). Física intocada (2cefe047).

FIX §197 (fase 325 · «los avatares 3D no se meten en la mesa + palas con
distancia mínima», orden del dueño sobre 3.18.2-AVT5): medido con
probe_mide_invasion.py (huesos en rig-local vs huella de la mesa) — TODOS los
skins metían pies bajo la losa (peor wizard 0.545 m; cadera a 0.28 m del borde
con zancadas mocap de 0.66 m). Fix av3_fix_mesa_clara.py: avatar_ik.js
CUERPO_MARGEN_MESA_M=0.85 (suelos de profundidad + envolvente U + pasillo
lateral) · game.html piel del clamp de palas 0.004→0.02 (nunca atraviesa la
mesa) · bola del saque a 0.62 m y postura a 0.80 (el sacador la alcanza).
Batería verde: invasión 0.000 en los 10 skins · palas unidad 9/9 · saque
vuela y cruza la red con la bola montada en la palma · rivales de campeonato
intactos (§196). Sello de parche 3.18.3-AVT5 (avatar_ik.js está en el SHELL
del SW).

FIX §196 (fase 324 · «los campeonatos muestran al rival MÁQUINA como
avatar 3D» sobre 3.18.1-AVT5): causa doble — (1) champs.active es el
GETTER BOOLEANO (¡.man nunca existió!): 5 lecturas muertas (11 menciones)
reescritas al patrón r97 entries.find por activeId vía helper NUEVO
_champManActivo() · (2) CARRERA del paso 9: _avCargarSkin cada frame
invalidaba el bind anterior (guard seq) → el skin NUNCA se montaba (ni
champ ni LS) → guard de carga única _skinReq + limpieza en
bindOK/fetchErr/parseErr. Alias exactos en AVATAR_IDENTIDADES
(forajido≡outlaw · zombi≡zombie · halloween_rival≡ZOMBI). Sello de parche
3.18.2-AVT5 (_avt5_fix_sello_3182.py, lección §195): CACHE nuevo borra la
caché vieja y precachea el game.html arreglado — llega al casco incluso
sin red · golden 80cec278 (3,352,962 B) · probe_rival_champ.py NUEVO:
Locura→clown · Magia→wizard · Oeste→forajido MONTADOS en partido real ·
física intocada (2cefe047).

FLU1 (w/fluidez-plan · zcode-flu): fase 1 MERGED (PR #5, merge dff5d06d) —
docs/PLAN-FLU1.md (inventario de lo existente + diagnóstico magia/locura
con evidencia de código, H2 refutada, H3/H4 candidatas + palancas P1-P5
con kill-switch __PP_FLU1_TUNE + protocolo de medición en dos niveles).
La retoma quedó registrada: el trabajo perdido de w/fluidez-pruebas no
era recuperable (el tag v3.14.1-FLU1 es snapshot de la fase 309/311, no
FLU1). Física intocada (2cefe047).
FASE 2 (esta ronda, sobre main dff5d06d): P1 — sonda de cadencia por
prueba: c12 mide frames/gap máximo mientras this.champs.testActive y al
cerrarse la ventana suelta UN evento 'stage_fps' {id, n, fpsAvg, fpsMin,
ms, frames} por la casa (__PP_TELE → D1 eventos + GA) — kill-switch del
dueño window.__PP_FLU1_TUNE.enabled=0 (patrón XR1) · §3.3 del plan
(oeste/halloween/orbital) · sello de parche 3.19.0-FLU1 (fase 327): el
casco recibe la sonda con el CACHE nuevo (lección §195). El arnés
headless (flu1_arnes.py) queda para la ronda siguiente según el §7 del
plan, cuando el dueño juegue la sesión P1 en el casco.
FASE 2 MERGED (PR #6, merge b7ac4475 · 2026-12-21): P1 stage_fps en el
monolito + §3.3 completado + sello de parche 3.19.0-FLU1 (fase 327,
golden 3370472a, 3,362,436 B). COLISIÓN DE RONDA resuelta hacia
adelante: la ronda AVT5 «guardia universal» entró directa en main
(085757a7) con la fase 326 y el sello 3.18.4-AVT5 — merge de main en la
rama, su §198 intacto (esta ronda pasa a §199/fase 327), espejos de
sello c00/03_body/hub re-alineados primero a 3.18.4 (su ronda no los
sincronizó — cadena §193 restaurada) y sello re-emitido encima. QA
doble verde: qa_flu1_p1.py TODO OK ×3 (pre-sello · sellado · mergado
sellado) y probe_guardia_mesa.py PASS (10/10 skins penetra 0.000 ·
MIRROR wizard · fase C magia wizard montado · 0 pageerrors) sobre el
artefacto mergado y sellado. EN STAGING: pages b76561d5d (960 ficheros
· 344,1 MB · smoke 240 peticiones/0 red/0 pageerrors) · EN VIVO
verificado: version 3.19.0-FLU1 · fuente_commit b7ac4475 ·
game_sha256 3370472a · CACHE crazypp-v3.19.0-FLU1 · respaldo
main→proyecto al día. SIGUIENTE: sesión P1 del dueño en el casco (las
4 pruebas; stage_fps llega por intento a D1/GA) → palancas P2-P5 según
los datos · arnés flu1_arnes.py la próxima ronda.

Si tu tema ya aparece como `trabajando` de otro agente: NO lo dupliques;
elige otro tema o espera. Si vas a tocar `game.html` o `src/` (motor),
comprueba que nadie más los esté tocando: son zonas de exclusión mutua.

FIX §198 (fase 326 · «Wizard se sigue metiendo todo el cuerpo encima de la
mesa — sé más riguroso», orden del dueño sobre 3.18.3-AVT5): la fase 325
medía la huella XZ con y<TY — el cuerpo POR ENCIMA de la superficie nunca se
midió y VR-track seguía con margen mild 0.34; además el tick retornaba antes
del bloque 8/9 cuando el cuerpo está oculto (escritorio) → identidad y skin
del champ muertos en el flujo real (insignia «Máquina»). Fix:
avatar_ik.js GUARDIA UNIVERSAL (barrido de todos los huesos al final del
tick — penetración bajo el borde −2 cm o TORSO dentro de la huella a
cualquier altura → empuje de la raíz en el frame; brazos/manos por encima
siguen jugando) + margen DURO 0.85 también en VR-track · game.html: bloque
identidad+skin SIEMPRE (GLB vestido e insignia correctas con el cuerpo
oculto) + cara del rival en el marcador wired al champ (__PP_RIVAL_AVATARES,
busto 512×512 del arte del rival registrado en launch) + sello
3.18.4-AVT5 · magia: el mago del duelo a z −4.50. LECCIÓN: bump de versión
SIN PAGES-VERSION.txt alineado dispara el auto-actualizador r126
(location.reload a los 2.5 s) — alinea SIEMPRE el sello en los tres sitios
(VERSION.json · game.html · PAGES-VERSION.txt). Batería verde: guardia
CERTIFICADA con cuerpo visible (326B: 10 skins + espejo vis=80/80·64/64 —
penetra=0 · torso=0 · wizard 0/0) · saque vuela y cruza la red · invasión
0.000 · palas 9/9 · rivales por campeonato intactos (§196) · física
intocada (2cefe047).

CONTACTO-RIVAL · POST-MERGE (zcode-fix · 2026-12-21): PR #8 MERGEADO POR EL
DUEÑO (11:15Z, merge dc66209b) — el fix fase 328 está en main. Auditoría del
DOBLE merge del día (PR #7 podman/hub 09:44 + PR #8 11:15): avatar_ik.js en
main BYTE A BYTE el del fix (0d9c9e9b) · acople del rival intacto · node
--check monolito+avatar_ik OK · probe_contacto_329 sobre main MERGADO: PASS
(contacto wizard 0.384/0.557 vs 0.520/0.697 del build roto · raíz siguiendo
−3.25..−3.69 · pies=0 · penetra=0 · torso=0 · 0 pageerror). El monolito
mergado lleva el Hub de PR #7 → golden re-regoldenado 122ac1d2 → 094a212a
(tamano 3372763) en rama w/regolden-3191 (PR de contabilidad del sello).
PRODUCCIÓN (pages) sigue en 3.19.0-FLU1 (ROTA) hasta el deploy de
3.19.1-AVT5 — en marcha esta misma ronda (deploy_pages.py --push).

pizarra: AVT5 fase 328-bis → certificación cruzada del merge (PR #7+#8) con
prueba algebraica independiente de la inercia de la guardia f326 (720
muestras, fórmula_actual>0 en 0/720) · batería cruzada VERDE (guardia 10
skins+espejo penetra=0/torso=0 con contacto restaurado · saque recalibrado
PASS · invasión 10/10 · palas · rivales clown/wizard/forajido · contratos) ·
DEPLOY 3.19.1-AVT5 EN VIVO: pages c9c8581e1 · CDN 6/6 al dígito (golden
094a212a · ik 0d9c9e9b) · respaldo main→proyecto dc66209 · física intocada
(2cefe047) · siguiente: sesión P1 del dueño en el casco → palancas P2-P5
(PLAN-FLU1) · verificar en vivo el caso testigo del dueño (wizard) en el
salón real.

ARBITRAJE-BOLAS-ALTAS (zcode-fix · 2026-12-21): reporte del dueño tras el
deploy de 3.19.1-AVT5 — «bolas más altas + golpe frontal de devolución del
rival sin contacto visual + el árbitro concede SIEMPRE ese punto aunque
devuelva bien; si no hay solución, volver a acercar al rival como antes».
AUDITORÍA (sin tocar código): (1) el disparo del rival sale del INTERCEPTO
y la hoja física acopla al IK (paddleBladeCenterW) → con el margen 0.85
(f325, la build que el dueño jugaba) el disparo partía lejano hacia blanco
profundo 0.94 = arcos altos; (2) el salto alto/largo provocaba 2º bote o
floor antes de la devolución del dueño → Rules (ITTF-correcto: dbl_opp /
noret + corte de estado rally) concede el punto al rival y descarta el
golpe tardío; (3) «no llega visualmente» = el mismo bug de posición (ya
medido: hoja 0.18-0.20 · raíz siguiendo · contacto 0.384/0.557 en 3.19.1).
VEREDICTO: el árbitro está BIEN — la causa era la entrada (posición), que
el fix fase 328 (YA PUBLICADO en pages, verificado version=3.19.1-AVT5 en
vivo) restaura. Acción del dueño: recargar el casco (el SW crazypp-v3.19.1-
AVT5 borra la caché vieja) y re-probar. Si el punto injusto persistiera
con rivales cerca, se necesita el campeonato/golpe exacto para reproducir
con sonda (Rules no se toca sin repro).

SUPCAD1 (w/superpoderes-caducidad · zcode-sup · 2026-12-21): revisión de la
norma del dueño «los superpoderes se mueren cuando termina una partida y no
se pueden conservar para la siguiente». VEREDICTO: la FASE 41
(rules.onMatchStart → _megaNormReset) cumple para el ARSENAL y los 7
poderes de su era, pero los 9 posteriores (fenix/crono/oscuridad/prisma/
onda/salva/ancla/bolaloca/cripto) NO viven en _megaNormReset — una ventana
armada en el rally final CRUZABA viva a la partida siguiente (el contexto
«on» no muere con la partida: oscuridad son 20 s y el «Siguiente juego» del
FIN1 rearranca en el mismo tick; auto-revancha del 'over' a los 8 s).
CURA: UNA línea en el hook — _poderesCortina() (r258) tras _megaNormReset()
— apaga los 15+1 con sus _xxxFin; punto único (todos los startMatch: menú,
revanchas, cambio de modo, online anfitrión e invitado, calibración,
auto-revancha), idempotente. Batería Playwright (_supcad1_prueba.py) 25 OK ·
0 FALLO sobre el monolito sellado: PARTE A reproduce el bug (oscuridad 15 s
vivo tras _megaNormReset), PARTE B certifica la cura (los 15 relojes +
matriz + _megaActivaId a cero tras startMatch · 0.4 ms) · 0 pageerror ·
0 4xx del repo. Sello de parche 3.19.2-SUPCAD1 (fase 329, _sello_3192.py,
patrón §195: c00 + badge monolito + sw CACHE + hub + PAGES-VERSION + espejos)
· golden c80ce438 (3,373,624 B) · node --check OK. PUSH + PR PENDIENTES DEL
GIT_TOKEN del dueño (sandbox reciclado). Física c04/c05 y árbitro intocados
(2cefe047). Nota: la cura se aplicó por parche idéntico en ambos gemelos
(doctrina AUD18-A) — build_game ya no regenera el monolito al byte desde el
Hub de PR #7 (desync conocido §200-bis).

SUPCAD1 · POST-MERGE + DEPLOY (zcode-sup · 22-12): PR #11 MERGEADO POR
API (merge 4a48c40a) tras el merge de ronda 61821085 (integrado el anexo
arbitraje §200-ter — conflicto sólo de texto de pizarra/worklog, el
artefacto no cambió ni un byte: game.html c80ce438 sin re-sello) ·
DEPLOY 3.19.2-SUPCAD1 EN VIVO: pages e755b4052 (961 ficheros · 344,1 MB
· commit huérfano sobre main 4a48c40a · smoke 241 peticiones/0 red/
0 pageerrors) · CDN al dígito (5/5): PAGES-VERSION version=3.19.2-SUPCAD1
· fuente_commit 4a48c40aa · game_sha256 c80ce438 byte-exacto
(3,373,624 B) · sw CACHE crazypp-v3.19.2-SUPCAD1 · portada
V3.19.2-SUPCAD1 + actualizar.html 200 · respaldo anti-rollback
main→proyecto (4a48c40a) · física c04/c05 y árbitro intocados
(2cefe047) · SIGUIENTE: el dueño recarga el casco (el CACHE nuevo
borra el viejo) y valida la norma en juego — armar un poder en el
rally final → «Siguiente juego» → la partida nueva debe arrancar SIN
poderes; la sesión P1 de FLU1 sigue en pie (stage_fps → palancas
P2-P5).


FIS4 · FASE 330 (2026-12-22, sobre el árbol mergado SUPCAD1 — colisión de
ronda resuelta hacia adelante): PESO DE LA BOLA — calibración de la sensación
del golpeo (feedback de jugadores, informe del dueño: «se siente muy ligera,
a poco que le des la mandas fuera del campo»). DIAGNÓSTICO: transferencia
elástica contra superficie cinemática + topes r113 (pala 16 · bola 18) → un
gesto casual de 5-8 m/s salía a 36-47 km/h y se iba LARGA. FIX (todo en
game.html; physics_engine.js BYTE-EXACTO 2cefe047, el motor lee DIMS en
runtime): AJUSTES › JUEGO › PESO DE LA BOLA — trío Ligera (r113 exacto) /
Normal (DEFAULT, escala 0.78 · pala 13 · bola 15) / Pesada (0.62 · 10 ·
12.5), persistente pp_peso_bola_v1; escala de transferencia sobre ps.vel
SOLO en el bucle de palas del jugador (velInst/glitches crudos, no
acumulativa, IA y rival humano intactos); ONLINE SIEMPRE r113 exacto
(determinismo compartido). Arnés motor real: toque casual 41→34→29 km/h ·
techo de smash 65→54→45 km/h · monótono 9/9. Batería VERDE: peso 14/14 ·
contratos (quirk i18n §197 documentado) · rivales clown/wizard/forajido ·
guardia 10 skins+espejo penetra=0/torso=0 (wizard 0/0) · saque vuela y cruza
con preset normal · palas 9/9 · invasión 0 (salvo yema 4 mm clase manos) ·
golden dadc7b06 (3,380,253 B) · física intocada (2cefe047).


FIS4 · CIERRE (2026-12-22, fase 330-bis): DEPLOY 3.19.3-FIS4 COMPLETADO A
PAGES — sandbox reconstruido del bundle (golden dadc7b06 byte-exacto),
batería 6/6 re-ejecutada (PESO 14/14 · guardia 10 skins+espejo 0/0 wizard
incluido · rivales clown/wizard/forajido · saque cruza · palas 9/9 ·
contratos), colisión PR #13 (FTP, 1 línea workflows) resuelta hacia
adelante con merge a520102a sin solape, push main a520102a · pages 842a2f61
· proyecto a520102a · CDN 6/6 al dígito (game.html dadc7b06 · sw
crazypp-v3.19.3-FIS4 · portada V3.19.3-FIS4) · física intocada (2cefe047).


F331 · FASE 331 (2026-12-22): REALISTA ITTF — cuarto preset del PESO DE LA
BOLA (petición del dueño: «añadir un preset "realista ITTF" fino»).
Contacto con las pérdidas reales (~15 % → esc 0.85) + topes honestos ITTF
(pala 16 · bola 20 = 72 km/h — arrastre y gravedad del motor hacen el
resto). Escalera: pesada 0.62 < normal 0.78 (DEFAULT) < ittf 0.85 <
ligera 1.00. Arnés motor real TODO OK 12/12: toque 35 km/h · drive 59 ·
techo smash 72. Cuarteto en AJUSTES › JUEGO (i18n es/en), persistente
pp_peso_bola_v1, online siempre r113 exacto. Batería VERDE (peso 4
presets · contratos · rivales · guardia wizard 0/0 · saque cruza · palas ·
invasión · 0 pageerrors) · golden a82c0e2e (3,381,232 B) · física
intocada (2cefe047).


F331 · CIERRE (2026-12-22, fase 331-bis): DEPLOY 3.19.4-FIS4 COMPLETADO A
PAGES — push main 947810f · pages e845b80a (smoke 241/0/0) · proyecto
947810f · CDN 6/6 al dígito (game.html a82c0e2e byte-exacto · sw
crazypp-v3.19.4-FIS4 · portada V3.19.4-FIS4) · sin colisiones de ronda ·
física intocada (2cefe047).

F332 · FASE 332 (2026-12-22): SANIDAD DEL ÁRBITRO + ESTELA OPT-IN (informe
del dueño: «el rival Clown hace un estiramiento para una bola corta a la red
y siempre le da el punto... no pueden fallar las reglas del juego»).
CAUSA reproducida en vivo (probe_arbitro_estira, 10/12): la guardia de
contacto real del monolito cancela el toque de la IA DESPUÉS de que
_aplicaDisparo mutó la bola → bola desviada SIN registro registerPaddleHit
→ el rally se resolvía con lastHitter viejo y el punto caía SIEMPRE en el
rival ('back_you'/'noret_you'). FIX-ARB1 (monolito + c06/c12 donde la zona
existe): snapshot de revocación en _aplicaDisparo + restauración EXACTA del
vuelo del dueño en la guardia + limpieza si el toque se registra — el
estiramiento fallido queda A LA VISTA y el punto lo resuelve la física
(doble bote → punto del dueño). CURA EN VIVO 12/12 (dos pasadas): 0 puntos
al rival, todos los puntos 'dbl_opp' para el jugador, restauración exacta.
ESTELA de la bola OPT-IN (default OFF; '1' conserva; toggle íntegro;
probe 4/4). Batería: peso F331 · rivales · saque · palas · invasión ·
contratos-ES · guardia 10 skins 10 skins penetra=0.000 y torso=0 en TODOS (wizard 0/0, caso testigo) · espejo vis=64/64 · fase C flujo real rivalId=wizard · 0 pageerrors — PASS · golden 23a3739bb6011dc3738084b2e111025983f371cc0a2c62d2a6d5035340c1bbd9
(3,383,739 B) · física y árbitro intocados (2cefe047).

F332 · CIERRE (2026-12-22, fase 332-bis): DEPLOY 3.19.5-F332 COMPLETADO A
PAGES — push main a9530f0..ea97891 · pages 8f7bedf02 (smoke 241/0/0) ·
proyecto ea97891 · CDN 6/6 al dígito (game.html 23a3739b byte-exacto con el
FIX-ARB1 y la estela OPT-IN verificados EN EL HTML SERVIDO · sw
crazypp-v3.19.5-F332 · portada V3.19.5-F332) · colisión de ronda ENTRA1
resuelta hacia adelante (hub INTACTO) · física intocada (2cefe047).

F333 · FASE 333 (2026-12-23): ITTF POR DEFECTO + FUNDIDO INFERIOR DE LOS
AVATARES 3D (informe del dueño: «en ajustes por defecto debemos tener
activado el modo ITTF para la física» + «la parte inferior del modelo no se
corta de forma brusca... degradado de transparencia... en Máquina ya se
puede ver ese corte brusco»). TRES CURAS VERIFICADAS EN VIVO: (1) el preset
de peso de la bola nace en REALISTA ITTF (escala 0.85; la preferencia
guardada manda — patrón estela F332; probe 16/16). (2) AVFADE-v3: fundido
alfa en ALTURA MUNDIAL tras el skinning (avatar_ik.js public+src gemelos;
uniforms calibrables + ajustaFadeMundial exportado) — el fade de la fase
202 vivía en el BIND del GLB y en los Tripo delineaba donde no tocaba.
(3) F333b: la calibración del monolito consultaba av.ajustaFadeMundial
(rival PROCEDURAL, sin el método) — ahora avGlb.sys y AL PRIMER tick
visible. (4) F333c: el ancla pasa del MÍNIMO absoluto al PERCENTIL 5 del y
puesto — las manos animadas cuelgan 8-21 cm bajo el corte y arrastraban la
zona al vacío (test A/B: 0.2-1.5% → ~5% de píxeles disueltos) — zona
−6/+30 cm: borde a alpha ≈ 0.08, el tercio inferior del torso se disuelve
progresivamente (transición suave malla→vacío). VF333N + SELLO-FADE PASS
(3/3 skins maquina/clown/wizard por el cauce natural, 0 pageerrors).
Regresión PASS (contratos · rival · estela F332 · pala-mesa · guardia 10
skins penetra=0.000/torso=0). Golden 935c58ccf9dbc4ab64f496e91714b54f32b86a3701923765200d13ca97880c8d (3,391,774 B) · física y árbitro
intocados (2cefe047).



F333 · CIERRE-DEPLOY (23-12): pages a8ca8ce84 (smoke verde, 0 pageerrors)
· CDN TODO OK al dígito, 35 aserciones (game.html 935c58cc byte-exacto ·
ITTF default y AVFADE-v3 servidos · sw crazypp-v3.19.6-F333-hub2 ·
avatar_ik e3f05ce6 byte-exacto · 10 GLBs al byte · portada V3.19.6-F333)
· respaldo main→proyecto 7b9dd26d por fusión ours plumbing (árbol de main
byte-exacto, historia granular del REPO VIVO preservada: 516a2195 ·
ea978911 — fast-forward sin --force) · verificador CDN a F333 (goldens
nuevos + sufijo hub2). Física y árbitro intocados (2cefe047).

F334 · FASE 334 (2026-12-23): VOZ DEL RIVAL — RISAS Y ENFADOS EN LOS 3
CAMPEONATOS ACTIVOS (informe del dueño: «todos los rivales deben tener
sonidos de risas... añadir sonidos de enfados... sólo lo escucho en
Locura»). AUDITORÍA EN VIVO (AUD334): la risa por ARCHIVO existía en los
3 pero el SDK la silenciaba con el mute del arcade (gain 0.0001) mientras
Locura sonaba por el núcleo (gain 1.0 fijo); en Magia, además, el mago no
está en escena fuera de duelos y rivalEmocion salía sin sonar. CURAS:
(1) createSfx honra ignoraMute POR LLAMADA — la voz del rival suena
SIEMPRE (doctrina createRivalVoz), el resto de SFX sigue respetando el
mute; (2) magia: risa+enfado por archivo y rivalEmocion audible fuera del
duelo (voz sin pose); (3) oeste: burla del punto a 0.75 y queja del duelo
por ARCHIVO (respaldo sintético); (4) locura: sounds.angry → enfado.mp3
por el cauce del núcleo. ENFADOS NUEVOS sintetizados temáticos
(locura «grr-hmf-hmf» · magia «grrruu-mmmb» con chispa · oeste «grr-kh»
seco; loudness de la casa, media −15 a −17 dB). VEREDICTO AUD334-b 15/15
(risa+enfado por archivo, ganancia viva bajo arcMute=1) · regresión AUD18
locura 7/7 + oeste 9/9 · 0 pageerrors · golden 8daae918 (3,392,880 B) ·
física y árbitro intocados (2cefe047).

F335 · FASE 335 (2026-12-23): SALAS DE CAMPEONATO + VOZ COMPLETA DEL
RIVAL + ARRANQUE SIN CRASH (informe del dueño: «no escucho las risas ni
el enfado de algunos personajes... en los campeonatos no me puedes
colocar el Hall del jugador... se juega con los diseños propios de cada
campeonato»). CAUSA RAÍZ DEL HALL: el bloque AVFADE de _avatarTick
(F333b) reventaba CADA FRAME hasta el bind del GLB (avGlb.root null +
!atado) → frame sin render → watchdog REC5 en XR cerraba la sesión y
recargaba → el jugador caía del campeonato AL HALL. CURAS: FIX-BOOT1
(null-guards en las 2 ramas — 0 escudos en arranque, calibración F333
intacta) · FIX-HALL2 (start roto → enterHall honesto: la cancha ya no se
disfraza de campeonato con el arte del hall) · FIX-HALL3 (la Ola 3 del
repo olvidó texGen++ en el callback del room del campeonato: su
dirty-check NO re-aplicaba el ARTE PROPIO jamás — la queja exacta del
dueño, capturada por la sonda sobre el artefacto fusionado) · VOZ 6/6 por ARCHIVO:
orbital {ignoraMute} en la instancia SDK (el astro ya no calla bajo el
duck), halloween ESTRENA enfado (manifest+SONIDO+DUR_Z), valle_neon
ESTRENA voz (manifest sounds + rivalEmocion — ZETA-7 reía y se quejaba
por síntesis→archivo). ASSETS: halloween/enfado.mp3 (1.83 s),
valle_neon/risas.mp3 (2.14 s), valle_neon/enfado.mp3 (1.54 s) —
loudness de la casa. VEREDICTO probe_f335_regresion 17/17 (salas
propias en los 5 con room, risa+enfado por archivo en los 6, 0
pageerrors). Golden 4469f817 (3,394,732 B) · sw
crazypp-v3.19.8-F335-voz2 · física y árbitro intocados (2cefe047).

GANA1 · FASE 336 (2026-12-24): SECCIÓN GANANCIAS EN LA TIENDA + TOPE
DIARIO ACTIVO (encargo del dueño, dos variantes cerradas: desbloqueador
PERMANENTE y POTENCIADOR TEMPORAL por fechas; el de techo a futuro —
«todo convergiendo en ese único número», data-driven «una fila = un
producto»). NÚCLEO: tabla c02 DESBLOQUEADORES_GANANCIAS (gan_perma
+200/día · 1200 · gan_pot7 +300/día × 7 días · 600 · gan_techo a
VISTA) + GameStats.topeActivo() DERIVADO (base 400 + Σ permanentes +
Σ vigentes — nunca se guarda) con estado desbloqueos {perm, boosts
{fin}} y purga de caducados al iniciar sesión y en la rueda diaria de
cobra() — que recorta contra el tope ACTIVO y sigue siendo el ÚNICO
punto de cobro; ecoHoy() expone tope/base/extra y TODOS los contadores
(ECONOMÍA, tiles, aviso FIN, megáfono) lo ven al instante. Las monedas
ya ganadas JAMÁS se tocan al caducar. TIENDA: sub-cartela GANANCIAS
(cabecera del día + desglose + chip TOPE DIARIO pintado; tarjetas con
efecto real, tipo y caducidad honesta), entradas por RECARGAR MONEDAS
y por CTA nueva en MI PERFIL › ECONOMÍA; compra por el cauce r85
íntegro (modal + FX de vuelo) y _gananciaAplica (perm o boost;
re-compra = EXTENSIÓN desde hoy). VEREDICTO: arnés 23/0 (piezas reales
del monolito) · sonda en vivo 18/18 (compra real con FX, 400→600→900,
fin=HOY+7, 0 pageerrors) · ITTF 8/8 · economía perfiles 43/0 · física
byte a byte · node --check OK. Golden 6ffffea8cdba… (3,418,139 B) · sw
crazypp-v3.19.9-GANA1 · física y árbitro intocados (2cefe047).
REEJECUCIÓN + DESPLIEGUE 24-12: el sandbox del 23-dic se perdió antes
del push; fase re-corrida desde la rama publicada «proyecto» (d5cadbb)
con los scripts de fase y PAT nuevo del dueño → push main:proyecto +
deploy_pages + verificación CDN al cierre del acta.
DESPLEGADO 24-12: main:proyecto + Pages 3.19.9-GANA1 EN VIVO
(fuente_commit 070a2cdb · game byte-exacto 6ffffea8…) · verificador CDN
TODO OK (bloques 1-8, voz 6/6 + GANA1 10/10) · Release v3.19.9-GANA1
con los 4 ZIPs.

CLUB1 (w/club-social · zcode-club · 2026-12-27): registro previo al trabajo
(NORMA §2). Encargo del dueño: «te voy a pasar un modelo del club de ping
pong como escenario para una parte social... el modelo tenga materiales
realistas y un mayor realismo en general para que parezca un entorno
ultrarrealista, pero respetando lo que ya está creado, y mejorando su
apariencia general». Asset recibido: upload CLUB.glb (47,9 MB · 3ds Max 2026
vía Babylon · 17 mallas · 9 materiales · 6 texturas embebidas de hasta
26,5 MB · sin animaciones ni luces). Diagnóstico inicial (sólo lectura):
(1) materiales metálicos planos — Club1/Clib2 (carcasa y muebles, TODO el
interior) con metallic=1/roughness=1 se ven como metal mate gris; Terreno y
blanco con roughness=0 (espejo perfecto); (2) 2 texturas PNG sin comprimir
(16,5 MB + 26,5 MB) — inviable en el casco; (3) pantallas (Estrategias/
Relax) sin textura ni emissive (apagadas); (4) los 10 planos Player1..10
comparten posición EXACTA (z-fighting); el diseño es correcto en metros
(Y-up · carcasa 14,0×4,49×12,0 · muro de jugadores 5×2 y HallOfFame
verticales en la pared derecha · LOGO 2×2 en la pared frontal · Dummy_Mesa
ancla en (0,0,−1,5)). PLAN: optimizar con el pipeline AAA-7 (meshopt +
KTX2 embebido vía ktx2-encoder/sharp, texturas ≤2048) hasta
assets/club/CLUB.glb dentro del presupuesto de arena (≤3,5 MB · ≤25 draw
calls · ≤40k tris); carga como arena del HALL vía createOptimizedGLTFLoader
+ prepareBakedArenaScene (sin PointLight, castShadow=false, matrices
congeladas, aniso ≤4) con kill-switch __PP_CLUB_TUNE (off = hall actual
byte a byte, fallback suave si el GLB no llega); reubicar las 4 placas
interactivas del hall (gloria · pulso · racha · música) sobre las
superficies del club y apagar las 2 lamparitas del hall (el club trae su
propio ambiente); preset IBL «club» en ARENA_IBL_PRESETS y preset acústico
«club» en ARENA_ACOUSTICS (AAA-1). Física c04/c05 y árbitro INTACTOS
(2cefe047) — la ronda toca arte de escenario y carga, nada de motor.

CLUB1 · CIERRE DE RONDA (27-12, mismo día): OPTIMIZACIÓN AAA-7 (scripts/
club_opt/): gltf-transform weld + join del muro de jugadores (10→1 mesh) +
dedup + EXT_meshopt_compression medium; texturas KTX2 con ktx2-encoder/
sharp (ETC1S q180 albedos 2048² · UASTC+Zstd los 3 paneles con alfa ·
isYFlip=false — convención glTF; el flip horneado es del pipeline de
texturas SUELTAS) → assets/club/CLUB.glb 2,84 MB (desde 47,9 MB · −94% ·
dentro del presupuesto de arena 3,5 MB · 5,601 tris · ~18 draw calls) ·
LOGO/Player → MASK (cutoff 0.5). VERIFICADO visualmente en el stack del
repo (GLTFLoader+KTX2Loader+MeshoptDecoder, capturas) y EN EL JUEGO REAL.
INTEGRACIÓN (scripts/club_integra.py, parche idéntico en los DOS gemelos):
createHall monta el club (createOptimizedGLTFLoader + prepareBakedArenaScene),
lo centra en (0,0,HALL.cz), downcast Standard→Lambert (AAA-4 — el GLB traía
metallic=1/roughness=1 y sin envMap renderiza NEGRO), oculta la caja de 6
caras y las 2 lamparitas, reubica las placas interactivas sobre el club
(gloria/búho en la pared del LOGO · música encima · PULSO/RACHA en la pared
del fondo — raycast y applyHallVariant intactos), enciende las 2 pantallas
con canvas de la casa y ORIENTACIÓN HONESTA por normal (la normal GLTF de
Babylon apunta CONTRARIA al frente visible — hallado y corregido), y aplica
presets IBL «club» + acústica «club» (audio_engine público+fuente, paridad
byte a byte). Kill-switch __PP_CLUB_TUNE.enabled=0 → hall de siempre byte a
byte; fallback suave si el GLB no llega. SW: CLUB.glb en el SHELL. QA: PERF
INVARIANTS 651/651 · ARNÉS club_arnes.py 21/0 (PARTE A club ON · PARTE B
kill-switch OFF = hall intacto) · node --check OK. SELLO DE PARCHE
3.19.11-CLUB1 (fase 338, _sello_club1.py v2 tras el rebase sobre el tip MAGIA2 1775eff — conflicto de sello/fase resuelto por la norma: MAGIA2 conserva 3.19.10, CLUB1 toma el siguiente dígito): c00 +
badge monolito + sw CACHE crazypp-v3.19.11-CLUB1 + PAGES-VERSION + espejos +
VERSION.json fase 338 + regolden golden eeea3fe94da0a344a25d4598a1a31d121f77736cbfa23263796e591fa1dd2fdb (3,474,844 B) · verificador
CDN con aserciones CLUB1 (bloque 9). PREEXISTENTES del entorno local
documentados: pageerror isReady + 404 shop_en.png + CORS presencia externa
(presentes también con el kill-switch OFF — no introducidos por CLUB1).
Física c04/c05 y árbitro c06 INTACTOS (2cefe047). PUSH + PR PENDIENTES DEL
GIT_TOKEN del dueño (el PAT de la ronda anterior murió a mitad de sesión —
todo el trabajo quedó comitado en la rama local w/club-social).

CLUB1 · CIERRE DE RONDA Y DEPLOY (27-12): PAT fresco del dueño → PUSH
(71559fc + f5376c1) + PR #16 + REBASE sobre el tip vivo 1775eff (MAGIA2 ·
3.19.10-MAGIA2, ronda paralela de la ventana sin GIT_TOKEN — conflictos de
sello en 5 ficheros resueltos por la norma: MAGIA2 conserva posición y
dígito, CLUB1 toma 3.19.11/fase 338; worklog §211 intacto, sección propia
§203→§212; manifests fusionados — magia v33) + re-estampado _sello_club1.py
v2 + QA re-verde tras el rebase (arnés 21/0 · PERF 651/651 · node --check 8
bloques+c08+audio) + build_zip.py 4 ZIPs v31911-club1 (COMPLETO 424,5 MB ·
ligera 102,3 · CF 194,8 · SOLO) + hub re-anclado 3×sello+3×tag con tamaños
reales + Release v3.19.11-CLUB1 + DEPLOY staging pages 6c35f7abe (1100
ficheros · 204,3 MB · smoke 260 peticiones/0 fallos/0 pageerrors nuevos —
isReady preexistente AAA-7 tolerado con contabilidad, mecanismo
PREEXISTENTES espejo de club_arnes.py; deploy_pages.py 19ef670) + CDN TODO
OK 75/0 al dígito (game.html byte-exacto eeea3fe9 · sw
crazypp-v3.19.11-CLUB1 · avatar_ik 0f1d9976 al sha real — GOLDEN_IK
obsoleto de rondas anteriores corregido, ee390064 · bloque 9 CLUB1 verde)
— el deploy publica TAMBIÉN a MAGIA2 (su pendiente §211-CIERRE queda
cumplido: el CDN ya no sirve GANA1) · MERGE del PR #16 por API (6b01bc6) ·
respaldo main→proyecto al día (6b01bc6). Pendiente del dueño: validar el
club en el casco (recarga forzada por el CACHE crazypp-v3.19.11-CLUB1 ·
badge V3.19.11-CLUB1) + sesión P1 de FLU1 (stage_fps).

RISA1 (w/risas-puntoperdido · zcode-audio · 2026-12-27): MERGED (PR #18,
1f88eb4) · informe del dueño: «en los campeonatos de magia y Oeste no
escuchamos las risas del rival cuando perdemos un punto. Los archivos de
risas de cada uno de esos rivales estaban subidos, si los has perdido los
subimos otra vez. Para todos los campeonatos cuando el rival pierde un
punto debe soltar el sonido puntoperdido.mp3». Auditoría SIN inventar:
los archivos NUNCA se perdieron (risas.mp3 de magia 31,916 B y oeste
114,240 B en el árbol y el CDN byte a byte) — la cadena núcleo→norma→
módulo→SDK estaba viva headless (sonda 20/20) y el silencio era del
dispositivo: (a) el SDK createSfx NO re-decodificaba tras la reconstrucción
del AudioContext de la Quest (tryFreshRunning) → buffer de ctx muerto =
silencio PERMANENTE de ese archivo; cura: bufCtx por nombre + suelta-y-
re-decodifica (patrón _rivalBufs.ctx del núcleo); (b) el anti-spam de 3,2 s
de las risas se tragaba la risa del PUNTO tras la risa del aviso de
superpoder (Oeste) o del cierre de prueba (Magia) → la risa del punto
limpia el sello y SIEMPRE suena. Encargo 2: puntoPerdido() en el motor
(patrón _playRivalBuffer, caché por ctx, throttle 1,6 s) disparado por el
núcleo (gemelo c12+monolito) al cerrar un punto del campeonato activo a
favor del jugador · MP3 del dueño en assets/puntoperdido.mp3 (43,008 B ·
1,344 s). QA: node --check ×5 · sonda risas 20/20 · AUD18 regression TODO
PASS · puntoperdido global (locura) 4/4 · PERF 653/653 · SELLO
3.19.20-RISA1 (fase 347, _sello_risa1.py): golden
0f93f91d9c8156e481c834d910f07649cbc697951aef2612c2446aa104655500
(3,522,878 B) · deriva de gemelos CLUB2/CHAMP-MAP1 HECHA (c00+03_body
→RISA1) · hub INTACTO · física c04/c05 y árbitro c06 INTACTOS (2cefe047).
Pendiente del dueño: prueba en el casco (recarga forzada por el nuevo
CACHE crazypp-v3.19.20-RISA1) + revocar el PAT al fin de sesión.
CIERRE (27-12): DEPLOY staging pages 634bcf5d6 (1102 ficheros · 204,6 MB ·
smoke 258/0/0) · respaldo main→proyecto al día · verificador CDN TODO OK
al dígito con bloque 10 RISA1 (game.html byte-exacto 0f93f91d… ·
puntoperdido.mp3 43,008 B en CDN · sellos servidos en magia/oeste/sdk) ·
SONDA LIVE desde el CDN: TODO PASS (sello vivo 3.19.20-RISA1 ·
puntoperdido disparado de verdad 1,34 s en La Locura · 0 pageerrors
nuevos). Fix del verificador: bloque 10 con helpers reales (get binario)
+ CABLE oeste a la firma RISA1 + IBL club a valores vivos 0x1b1d21
(deriva preexistente de CLUB2.8/CHAMP-MAP1, documentada).
CIERRE-POC3 (29-12): PR #25 mergeado por API (79572e7). DEPLOY staging pages 6e5c9cd27 (1149 ficheros · 214,1 MB · smoke 262/0/0 bajo prefijo /CrazyPP/) + respaldo main→proyecto al día (79572e7, fast-forward por API). Verificador CDN TODO OK (3.19.25-POC3): PAGES-VERSION 3.19.25-POC3 · game.html byte-exacto vs golden 0e4a6725 (3,535,775 B — ARTEFACTO REAL del merge 79572e7: ebb9131 POC3 + 1bebd35 «hub QR/CORS + botón Mi Club» que entró EN PARALELO en main durante la sesión y resta 376 B al monolito; el golden a77fca17 de la rama sola quedó descartado y los 3 registros re-anclados al sha servido) · CACHE crazypp-v3.19.25-POC3 · bloque 12 MAGIA3B + bloque 13 POC3 al dígito (parche servido · VFX AAA · rayo por el eje de la garra · CRONO · fundido por bandas · manifest benchZ -0.52 / calderoZ -1.45 / flightArc 1.35). Fix menor del bloque 13: sw ya venía decodificado (sw.decode → sw). Pendiente del dueño: probar la ronda 3 en el casco (recarga forzada por el CACHE crazypp-v3.19.25-POC3, badge V3.19.25-POC3) + revocar el PAT al fin de sesión.

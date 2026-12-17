# CRAZY PING PONG · GRAFO DE DEPENDENCIAS DEL NÚCLEO (fase 2)

Generado por `scripts/mod_fase2_analizar.mjs` (acorn, scopes AST). Golden: `# SHA256 del gam…`

## Qué declara, exporta e importa cada subsistema

| Fichero | Líneas | Declara | Exporta | Importa desde | Biblioteca |
|---|---|---|---|---|---|
| c00_pre_three.js | 4009 | 15 | 13 | — | — |
| c01_modelos_3d.js | 635 | 16 | 9 | c02(1) · c04(1) | — |
| c02_cfg_escena.js | 2228 | 59 | 52 | — | * as THREE ← three |
| c03_audio_voz.js | 14 | 2 | 1 | c00(3) · c02(1) | — |
| c04_fisica_ccd.js | 11 | 67 | 29 | c02(2) | — |
| c05_colisiones_ia_golpeo.js | 16 | 67 | 29 | c02(2) · c00(1) | — |
| c06_logros_stats_ia_rival.js | 1974 | 37 | 4 | c02(6) · c04(5) | * as THREE ← three |
| c07_escena_sala.js | 1776 | 22 | 17 | c02(3) · c04(1) | * as THREE ← three |
| c08_hall_hud.js | 4389 | 57 | 23 | c00(2) · c02(6) | * as THREE ← three |
| c09_red_netlink.js | 15 | 3 | 2 | c04(1) · c02(2) · c00(1) · c01(3) | — |
| c09b_red_nucleo.js | 6 | 3 | 2 | — | — |
| c09c_red_social.js | 537 | 1 | 1 | c00(2) | — |
| c10_menu_saque.js | 111 | 42 | 36 | — | * as THREE ← three |
| c11_champloader.js | 1134 | 18 | 14 | c02(1) · c00(3) · c10(15) | * as THREE ← three |
| c12_pingponggame.js | 29597 | 219 | 7 | c03(1) · c06(4) · c00(9) · c02(43) · c04(20) · c09(2) · c07(17) · c08(23) · c01(4) · c11(14) · c09(1) · c10(22) · c13(1) | * as THREE ← three, GLTFLoader ← three/addons/loaders/GLTFLoader.js, RoomEnvironment ← three/addons/environments/RoomEnvironment.js |
| c13_ui_arranque.js | 7081 | 4 | 1 | c00(8) · c12(7) · c01(6) · c09(2) · c04(16) · c02(11) · c10(1) | * as THREE ← three, GLTFLoader ← three/addons/loaders/GLTFLoader.js |

## Detalle de imports entre ficheros


### c00_pre_three.js — exporta 13, importa 0
- **exporta:** PP_ICONS, T, TLang, VOICE_B64, VOICE_B64_EN, WORLDRANK, __PP_TELE, __ppLang, applyLangDOM, ppDebugMode, ppPlayerName, setLang, wrlBadgeImg
- globales del navegador que usa (top): c×467, y×168, x×168, st×83, Math×61, window×47, i×28, e×20

### c01_modelos_3d.js — exporta 9, importa 2
- **exporta:** PALA_BLADE_Y, PALA_GRIP_Y, PALA_SCALE, calibratePaddleGeom, fixInvertedMeshes, loadGunModel, loadPaddleModel, makeGunVisual, makePaddleVisual
- de `c02_cfg_escena.js`: DIMS
- de `c04_fisica_ccd.js`: PADDLE_GEOM
- globales del navegador que usa (top): s×63, i×55, THREE×36, G×36, Math×33, y×32, NS×28, m×27

### c02_cfg_escena.js — exporta 52, importa 0
- **exporta:** AI_PRESETS, ARCANO_CFG, AVATARES, BOLA_ASPECTOS, CARRERA_DIVISIONES, COLORS, CONFIG_AUDIO, CONFIG_DESAFIO, CONFIG_DIFICULTAD, CONFIG_LOGROS, CONFIG_MEDALLAS, CONFIG_MENU, CONFIG_MENUS, CONFIG_PIELES, CONFIG_RALLY, CONFIG_SECCIONES, CONFIG_TORNEOS, CONFIG_UI_TEMAS, DIMS, ELO_CPU, FIN1_TUNE, HALL_VARIANTES, ICONOS_MENUS, MARCOS, MESA_ALTOS, MESA_ALTO_MAX, MESA_ALTO_MIN, MESA_ASPECTOS, MESA_NET_H, MONEDAS_ACCION, MOUNT_QUAT_RIGHT, OPPONENT_STYLES, PAISES, ROOM_THEMES, SERVE_ASSIST_TIERS, SERVE_TUNE, XP_ACCION, XR_HZ, avatarDe, bolaAspectoPorId, estiloAplicar, estiloDePersonalidad, hallVariantePorId, marcoDe, mountQuatFor, nivelDe, paisDe, rangoDeElo, rivalPorElo, scalePreset, xpAcum, xpPara
- globales del navegador que usa (top): E×27, Math×24, cfg×21, THREE×16, M×10, m×10, kk×9, n×8

### c03_audio_voz.js — exporta 1, importa 4
- **exporta:** GameAudio
- de `c00_pre_three.js`: TLang, VOICE_B64, VOICE_B64_EN
- de `c02_cfg_escena.js`: CONFIG_AUDIO

### c04_fisica_ccd.js — exporta 29, importa 2
- **exporta:** CCD_TUNE, PADDLE_GEOM, RESP_TUNE, __ppServeTelemetry, applyAerodynamics, applyServeProgressiveAssist, bladeNormalLocal, collidePaddle, collidePaddleSweep, computeShotVelocity, computeShotVelocityReal, createPaddleSim, findServeVelocity, initPhysicsEngine, predictStrike, sdfBlade, setPaddleBasis, simulateServePath, stepPhysics, sweepBallVsBlade, sweepBallVsCapsuleY, testPaddleContact, tmpD, tmpMountQ, tmpPrev, tmpT, tmpTarget, tmpV, updatePaddleSim
- de `c02_cfg_escena.js`: DIMS, SERVE_TUNE

### c05_colisiones_ia_golpeo.js — exporta 29, importa 3
- **exporta:** CCD_TUNE, PADDLE_GEOM, RESP_TUNE, __ppServeTelemetry, applyAerodynamics, applyServeProgressiveAssist, bladeNormalLocal, collidePaddle, collidePaddleSweep, computeShotVelocity, computeShotVelocityReal, createPaddleSim, findServeVelocity, initPhysicsEngine, predictStrike, sdfBlade, setPaddleBasis, simulateServePath, stepPhysics, sweepBallVsBlade, sweepBallVsCapsuleY, testPaddleContact, tmpD, tmpMountQ, tmpPrev, tmpT, tmpTarget, tmpV, updatePaddleSim
- de `c02_cfg_escena.js`: DIMS, SERVE_TUNE
- de `c00_pre_three.js`: T

### c06_logros_stats_ia_rival.js — exporta 4, importa 11
- **exporta:** ACHIEVEMENTS, GameStats, OpponentAI, Rules
- de `c02_cfg_escena.js`: CONFIG_DIFICULTAD, CONFIG_LOGROS, CONFIG_TORNEOS, DIMS, MONEDAS_ACCION, XP_ACCION
- de `c04_fisica_ccd.js`: computeShotVelocityReal, predictStrike, tmpD, tmpT, tmpTarget
- ⚠ **reasigna (sin import — ámbito compartido en el ensamblado):** T (declarado en c00_pre_three.js)
- globales del navegador que usa (top): ch×153, Math×122, THREE×57, ball×52, vivo×38, e×26, v×22, intents×22

### c07_escena_sala.js — exporta 17, importa 4
- **exporta:** AVATAR_IDENTIDADES, AVAT_ANTEBRAZO, AVAT_BRAZO, applyBallSkin, createAvatarRival, createBall, createBlobShadow, createChampDecor, createChispas, createCristalesCripto, createEstelaPoder, createNubePrismas, createOndaEsfera, createRoom, createTable, ikDosHuesos, relayoutMesa
- de `c02_cfg_escena.js`: COLORS, DIMS, bolaAspectoPorId
- de `c04_fisica_ccd.js`: tmpV
- globales del navegador que usa (top): THREE×194, Math×155, c×153, i×129, s×97, g×59, L×59, p×58

### c08_hall_hud.js — exporta 23, importa 8
- **exporta:** HALL, applyHallVariant, createBounceMarkers, createCalibPanel, createChampRoom, createConfetti, createFanfareBanner, createHall, createHeatmapMesa, createNuevoSetBanner, createScoreboard, createTelemPanel, drawArcanoPanel, drawArcanoSalir, drawHallGloria, drawHallSign, montarArcano, sbDibujaAvatar, sbDibujaBandera, sbDibujaMarco, sbRadioAvatarEnMarco, updateArcanoFx, updateHallFx
- de `c00_pre_three.js`: T, TLang
- de `c02_cfg_escena.js`: ARCANO_CFG, DIMS, FIN1_TUNE, avatarDe, marcoDe, paisDe
- globales del navegador que usa (top): x×530, THREE×226, Math×217, ctx×216, d×187, c×180, W×144, i×135

### c09_red_netlink.js — exporta 2, importa 7
- **exporta:** NetLink, PPNET
- de `c04_fisica_ccd.js`: initPhysicsEngine
- de `c02_cfg_escena.js`: DIMS, mountQuatFor
- de `c00_pre_three.js`: T
- de `c01_modelos_3d.js`: PALA_BLADE_Y, PALA_GRIP_Y, PALA_SCALE
- globales del navegador que usa (top): undefined×1

### c09b_red_nucleo.js — exporta 2, importa 0
- **exporta:** NetLink, PPNET

### c09c_red_social.js — exporta 1, importa 2
- **exporta:** RedSocial
- de `c00_pre_three.js`: T, ppPlayerName
- globales del navegador que usa (top): r×25, e×14, g×14, p×13, net×13, j×13, ficha×10, base×8

### c10_menu_saque.js — exporta 36, importa 0
- **exporta:** AIM_BLADE, AIM_BX, AIM_BY, AIM_BZ, AIM_FACE, AIM_FWD, AIM_RIGHT, AIM_XA, AIM_Z, AI_TOSS_T, BALL_HAND_LIFT, CHAMPS_STATE, MENU_LOGO_SRC, SWING_POSE, _dbQ1, _dbQ2, _dbV1, _rbQ, _rbV1, _rbV2, _rbV3, _rbV4, _rpSize, _rpV1, aimM, aimPitchQ, aimRollQ, closAx, closQ, closX, poseQ, rpDir, rpOrigin, rpQuat, rpRaycaster, swingV
- globales del navegador que usa (top): THREE×37

### c11_champloader.js — exporta 14, importa 19
- **exporta:** ChampLoader, NORMAS_SKIN, muDir, muGrip, muHead, muQ, muRaycaster, netTmpP, netTmpQ, netTmpV, pcA, pcC, pcN, pcT
- de `c02_cfg_escena.js`: CONFIG_TORNEOS
- de `c00_pre_three.js`: T, __ppLang, ppDebugMode
- de `c10_menu_saque.js`: CHAMPS_STATE, _dbQ1, _dbQ2, _dbV1, _rbQ, _rbV1, _rbV2, _rbV3, _rbV4, _rpSize, _rpV1, rpDir, rpOrigin, rpQuat, rpRaycaster
- globales del navegador que usa (top): m×99, e×72, id×61, g×38, man×37, THREE×31, console×23, raw×18

### c12_pingponggame.js — exporta 7, importa 161
- **exporta:** PingPongGame, arBtn, overlay, playEn, playEs, statusEl, vrbtn
- de `c03_audio_voz.js`: GameAudio
- de `c06_logros_stats_ia_rival.js`: ACHIEVEMENTS, GameStats, OpponentAI, Rules
- de `c00_pre_three.js`: PP_ICONS, T, TLang, WORLDRANK, __PP_TELE, __ppLang, ppPlayerName, setLang, wrlBadgeImg
- de `c02_cfg_escena.js`: AI_PRESETS, ARCANO_CFG, AVATARES, BOLA_ASPECTOS, CARRERA_DIVISIONES, CONFIG_DESAFIO, CONFIG_DIFICULTAD, CONFIG_MENU, CONFIG_MENUS, CONFIG_SECCIONES, CONFIG_TORNEOS, CONFIG_UI_TEMAS, DIMS, ELO_CPU, FIN1_TUNE, HALL_VARIANTES, ICONOS_MENUS, MARCOS, MESA_ALTOS, MESA_ALTO_MAX, MESA_ALTO_MIN, MESA_ASPECTOS, MESA_NET_H, MOUNT_QUAT_RIGHT, OPPONENT_STYLES, PAISES, ROOM_THEMES, SERVE_ASSIST_TIERS, SERVE_TUNE, XR_HZ, avatarDe, bolaAspectoPorId, estiloAplicar, estiloDePersonalidad, hallVariantePorId, marcoDe, mountQuatFor, nivelDe, rangoDeElo, rivalPorElo, scalePreset, xpAcum, xpPara
- de `c04_fisica_ccd.js`: CCD_TUNE, __ppServeTelemetry, applyAerodynamics, applyServeProgressiveAssist, collidePaddle, collidePaddleSweep, computeShotVelocity, computeShotVelocityReal, createPaddleSim, findServeVelocity, predictStrike, simulateServePath, stepPhysics, sweepBallVsBlade, sweepBallVsCapsuleY, testPaddleContact, tmpMountQ, tmpTarget, tmpV, updatePaddleSim
- de `c09_red_netlink.js`: NetLink, PPNET
- de `c07_escena_sala.js`: AVATAR_IDENTIDADES, AVAT_ANTEBRAZO, AVAT_BRAZO, applyBallSkin, createAvatarRival, createBall, createBlobShadow, createChampDecor, createChispas, createCristalesCripto, createEstelaPoder, createNubePrismas, createOndaEsfera, createRoom, createTable, ikDosHuesos, relayoutMesa
- de `c08_hall_hud.js`: HALL, applyHallVariant, createBounceMarkers, createCalibPanel, createChampRoom, createConfetti, createFanfareBanner, createHall, createHeatmapMesa, createNuevoSetBanner, createScoreboard, createTelemPanel, drawArcanoPanel, drawArcanoSalir, drawHallGloria, drawHallSign, montarArcano, sbDibujaAvatar, sbDibujaBandera, sbDibujaMarco, sbRadioAvatarEnMarco, updateArcanoFx, updateHallFx
- de `c01_modelos_3d.js`: PALA_BLADE_Y, PALA_GRIP_Y, PALA_SCALE, makePaddleVisual
- de `c11_champloader.js`: ChampLoader, NORMAS_SKIN, muDir, muGrip, muHead, muQ, muRaycaster, netTmpP, netTmpQ, netTmpV, pcA, pcC, pcN, pcT
- de `c09c_red_social.js`: RedSocial
- de `c10_menu_saque.js`: AIM_BLADE, AIM_BX, AIM_BY, AIM_BZ, AIM_FACE, AIM_FWD, AIM_RIGHT, AIM_XA, AIM_Z, AI_TOSS_T, BALL_HAND_LIFT, CHAMPS_STATE, MENU_LOGO_SRC, SWING_POSE, aimM, aimPitchQ, aimRollQ, closAx, closQ, closX, poseQ, swingV
- de `c13_ui_arranque.js`: wrapText
- globales del navegador que usa (top): c×2387, Math×984, THREE×531, i×369, e×335, y×323, cc×298, m×296

### c13_ui_arranque.js — exporta 1, importa 51
- **exporta:** wrapText
- de `c00_pre_three.js`: PP_ICONS, T, TLang, WORLDRANK, __ppLang, applyLangDOM, ppPlayerName, setLang
- de `c12_pingponggame.js`: PingPongGame, arBtn, overlay, playEn, playEs, statusEl, vrbtn
- de `c01_modelos_3d.js`: calibratePaddleGeom, fixInvertedMeshes, loadGunModel, loadPaddleModel, makeGunVisual, makePaddleVisual
- de `c09_red_netlink.js`: NetLink, PPNET
- de `c04_fisica_ccd.js`: CCD_TUNE, RESP_TUNE, __ppServeTelemetry, applyServeProgressiveAssist, bladeNormalLocal, collidePaddleSweep, computeShotVelocityReal, createPaddleSim, findServeVelocity, sdfBlade, setPaddleBasis, simulateServePath, stepPhysics, sweepBallVsBlade, testPaddleContact, tmpPrev
- de `c02_cfg_escena.js`: AI_PRESETS, CONFIG_LOGROS, CONFIG_MEDALLAS, CONFIG_MENUS, CONFIG_PIELES, CONFIG_RALLY, CONFIG_TORNEOS, DIMS, SERVE_ASSIST_TIERS, SERVE_TUNE, scalePreset
- de `c10_menu_saque.js`: BALL_HAND_LIFT
- globales del navegador que usa (top): c×652, G×379, st×274, g×273, Math×239, S×191, THREE×181, b×173

## Candidatos a núcleo SDK (Fase 3)

Símbolos más importados entre subsistemas — la columna vertebral del núcleo compartido que la Fase 3 extraerá para los 5 campeonatos:

- `DIMS` — lo importan 9 ficheros
- `T` — lo importan 7 ficheros
- `TLang` — lo importan 4 ficheros
- `SERVE_TUNE` — lo importan 4 ficheros
- `CONFIG_TORNEOS` — lo importan 4 ficheros
- `computeShotVelocityReal` — lo importan 3 ficheros
- `ppPlayerName` — lo importan 3 ficheros
- `__ppLang` — lo importan 3 ficheros
- `CONFIG_LOGROS` — lo importan 2 ficheros
- `CONFIG_DIFICULTAD` — lo importan 2 ficheros
- `predictStrike` — lo importan 2 ficheros
- `tmpTarget` — lo importan 2 ficheros
- `bolaAspectoPorId` — lo importan 2 ficheros
- `tmpV` — lo importan 2 ficheros
- `ARCANO_CFG` — lo importan 2 ficheros
- `avatarDe` — lo importan 2 ficheros
- `marcoDe` — lo importan 2 ficheros
- `FIN1_TUNE` — lo importan 2 ficheros
- `mountQuatFor` — lo importan 2 ficheros
- `PALA_BLADE_Y` — lo importan 2 ficheros

Sin declaraciones duplicadas entre ficheros ✓

## Ciclos de importación (informativo — el ensamblado conserva el orden semántico)

- c12_pingponggame.js → c13_ui_arranque.js → c12_pingponggame.js

## Limitaciones conocidas

- Las referencias sombreadas por bindings locales anidados pueden generar un import sobrante (legal e inofensivo en ESM; el build de inserción lo elimina).
- Un símbolo REASIGNADO desde otro fichero no se importa (los imports de ESM no son reasignables); se lista como «reasigna» y sigue viviendo en el ámbito compartido del ensamblado.
- La ejecución REAL del juego sigue siendo el ensamblado en un solo ámbito (build de inserción, orden semántico preservado). Los módulos son la fuente con dependencias explícitas.

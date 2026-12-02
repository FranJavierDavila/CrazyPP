# CRAZY PING PONG · GRAFO DE DEPENDENCIAS DEL NÚCLEO (fase 2)

Generado por `scripts/mod_fase2_analizar.mjs` (acorn, scopes AST). Golden: `# SHA256 del gam…`

## Qué declara, exporta e importa cada subsistema

| Fichero | Líneas | Declara | Exporta | Importa desde | Biblioteca |
|---|---|---|---|---|---|
| c00_pre_three.js | 3915 | 15 | 13 | — | — |
| c01_modelos_3d.js | 635 | 16 | 9 | c02(1) · c04(1) | — |
| c02_cfg_escena.js | 2007 | 57 | 50 | — | * as THREE ← three |
| c03_audio_voz.js | 2152 | 6 | 1 | c02(1) · c00(3) | — |
| c04_fisica_ccd.js | 857 | 78 | 55 | c02(2) | * as THREE ← three |
| c05_colisiones_ia_golpeo.js | 1901 | 34 | 11 | c04(48) · c02(2) · c00(1) | * as THREE ← three |
| c06_logros_stats_ia_rival.js | 1966 | 37 | 4 | c02(6) · c05(2) · c04(3) | * as THREE ← three |
| c07_escena_sala.js | 1450 | 15 | 12 | c02(3) · c04(1) | * as THREE ← three |
| c08_hall_hud.js | 3454 | 51 | 20 | c00(2) · c02(5) | * as THREE ← three |
| c09_red_netlink.js | 3562 | 1 | 1 | c02(2) · c00(1) · c09(1) · c01(3) · c05(1) | * as THREE ← three |
| c09b_red_nucleo.js | 1006 | 1 | 1 | — | — |
| c09c_red_social.js | 527 | 1 | 1 | c00(2) | — |
| c10_menu_saque.js | 111 | 42 | 36 | — | * as THREE ← three |
| c11_champloader.js | 1134 | 18 | 14 | c02(1) · c00(3) · c10(15) | * as THREE ← three |
| c12_pingponggame.js | 25770 | 202 | 7 | c03(1) · c06(4) · c00(9) · c02(41) · c04(9) · c09(1) · c09(1) · c07(12) · c08(20) · c01(4) · c11(14) · c09(1) · c05(11) · c10(22) · c13(1) | * as THREE ← three, GLTFLoader ← three/addons/loaders/GLTFLoader.js, RoomEnvironment ← three/addons/environments/RoomEnvironment.js |
| c13_ui_arranque.js | 7080 | 4 | 1 | c00(8) · c12(7) · c01(6) · c09(1) · c09(1) · c04(7) · c05(8) · c02(11) · c10(1) | * as THREE ← three, GLTFLoader ← three/addons/loaders/GLTFLoader.js |

## Detalle de imports entre ficheros


### c00_pre_three.js — exporta 13, importa 0
- **exporta:** PP_ICONS, T, TLang, VOICE_B64, VOICE_B64_EN, WORLDRANK, __PP_TELE, __ppLang, applyLangDOM, ppDebugMode, ppPlayerName, setLang, wrlBadgeImg
- globales del navegador que usa (top): c×467, y×168, x×168, st×83, Math×61, window×47, i×28, e×20

### c01_modelos_3d.js — exporta 9, importa 2
- **exporta:** PALA_BLADE_Y, PALA_GRIP_Y, PALA_SCALE, calibratePaddleGeom, fixInvertedMeshes, loadGunModel, loadPaddleModel, makeGunVisual, makePaddleVisual
- de `c02_cfg_escena.js`: DIMS
- de `c04_fisica_ccd.js`: PADDLE_GEOM
- globales del navegador que usa (top): s×63, i×55, THREE×36, G×36, Math×33, y×32, NS×28, m×27

### c02_cfg_escena.js — exporta 50, importa 0
- **exporta:** AI_PRESETS, ARCANO_CFG, AVATARES, BOLA_ASPECTOS, CARRERA_DIVISIONES, COLORS, CONFIG_AUDIO, CONFIG_DESAFIO, CONFIG_DIFICULTAD, CONFIG_LOGROS, CONFIG_MEDALLAS, CONFIG_MENU, CONFIG_MENUS, CONFIG_PIELES, CONFIG_RALLY, CONFIG_SECCIONES, CONFIG_TORNEOS, CONFIG_UI_TEMAS, DIMS, ELO_CPU, HALL_VARIANTES, ICONOS_MENUS, MARCOS, MESA_ALTOS, MESA_ALTO_MAX, MESA_ALTO_MIN, MESA_ASPECTOS, MESA_NET_H, MONEDAS_ACCION, MOUNT_QUAT_RIGHT, OPPONENT_STYLES, PAISES, ROOM_THEMES, SERVE_ASSIST_TIERS, SERVE_TUNE, XP_ACCION, avatarDe, bolaAspectoPorId, estiloAplicar, estiloDePersonalidad, hallVariantePorId, marcoDe, mountQuatFor, nivelDe, paisDe, rangoDeElo, rivalPorElo, scalePreset, xpAcum, xpPara
- globales del navegador que usa (top): E×27, Math×24, cfg×21, THREE×16, M×10, m×10, kk×9, n×8

### c03_audio_voz.js — exporta 1, importa 4
- **exporta:** GameAudio
- de `c02_cfg_escena.js`: CONFIG_AUDIO
- de `c00_pre_three.js`: TLang, VOICE_B64, VOICE_B64_EN
- globales del navegador que usa (top): Math×107, t×97, g×93, src×58, ctx×53, now×53, window×37, i×35

### c04_fisica_ccd.js — exporta 55, importa 2
- **exporta:** BOTE_TUNE, CCD_TUNE, MAX_SUBSTEP_DT, PADDLE_GEOM, SOLVER_TUNE, _solidHit, _solidN2, applyAerodynamics, applyBounceSpin, bladeNormalEllipticLocal, bladeNormalLocal, bounceOnTable, capsuleABNormalLocal, capsuleNormalLocal, ccdC0, ccdC1, ccdNL, ccdNrmA, ccdNrmB, ccdP, ccdPosA, ccdPosB, ccdRgtA, ccdRgtB, ccdUpA, ccdUpB, createPaddleSim, crossPoint, integraVuelo, ipNormal, ipRight, ipUp, padPos, paddlePerkFor, relVel, sdfBlade, sdfBladeElliptic, sdfCapsuleAB, setPaddleBasis, sweepBallVsBlade, sweepBallVsBladeElliptic, sweepBallVsCapsuleY, sweepBallVsPaddleSolid, tmpD, tmpM, tmpMountQ, tmpN, tmpPrev, tmpR, tmpS, tmpSurf, tmpT, tmpTarget, tmpV, updatePaddleSim
- de `c02_cfg_escena.js`: DIMS, SERVE_TUNE
- globales del navegador que usa (top): THREE×55, ps×55, Math×52, y×30, t×30, ay×25, ax×22, az×22

### c05_colisiones_ia_golpeo.js — exporta 11, importa 51
- **exporta:** __ppServeTelemetry, applyServeProgressiveAssist, collidePaddle, collidePaddleSweep, computeShotVelocity, computeShotVelocityReal, findServeVelocity, predictStrike, simulateServePath, stepPhysics, testPaddleContact
- de `c04_fisica_ccd.js`: BOTE_TUNE, CCD_TUNE, MAX_SUBSTEP_DT, PADDLE_GEOM, SOLVER_TUNE, _solidHit, _solidN2, applyBounceSpin, bladeNormalEllipticLocal, bladeNormalLocal, bounceOnTable, capsuleABNormalLocal, capsuleNormalLocal, ccdC0, ccdC1, ccdNL, ccdNrmA, ccdNrmB, ccdP, ccdPosA, ccdPosB, ccdRgtA, ccdRgtB, ccdUpA, ccdUpB, crossPoint, integraVuelo, ipNormal, ipRight, ipUp, padPos, paddlePerkFor, relVel, sdfBlade, sdfBladeElliptic, sdfCapsuleAB, sweepBallVsBlade, sweepBallVsBladeElliptic, sweepBallVsCapsuleY, sweepBallVsPaddleSolid, tmpD, tmpM, tmpN, tmpPrev, tmpR, tmpS, tmpSurf, tmpT
- de `c02_cfg_escena.js`: DIMS, SERVE_TUNE
- de `c00_pre_three.js`: T
- globales del navegador que usa (top): ball×205, pos×117, Math×115, vel×78, pad×74, G×54, out×37, rp×36

### c06_logros_stats_ia_rival.js — exporta 4, importa 11
- **exporta:** ACHIEVEMENTS, GameStats, OpponentAI, Rules
- de `c02_cfg_escena.js`: CONFIG_DIFICULTAD, CONFIG_LOGROS, CONFIG_TORNEOS, DIMS, MONEDAS_ACCION, XP_ACCION
- de `c05_colisiones_ia_golpeo.js`: computeShotVelocityReal, predictStrike
- de `c04_fisica_ccd.js`: tmpD, tmpT, tmpTarget
- ⚠ **reasigna (sin import — ámbito compartido en el ensamblado):** T (declarado en c00_pre_three.js)
- globales del navegador que usa (top): ch×153, Math×122, THREE×57, ball×52, vivo×38, e×26, v×22, intents×21

### c07_escena_sala.js — exporta 12, importa 4
- **exporta:** applyBallSkin, createBall, createBlobShadow, createChampDecor, createChispas, createCristalesCripto, createEstelaPoder, createNubePrismas, createOndaEsfera, createRoom, createTable, relayoutMesa
- de `c02_cfg_escena.js`: COLORS, DIMS, bolaAspectoPorId
- de `c04_fisica_ccd.js`: tmpV
- globales del navegador que usa (top): Math×148, THREE×140, i×129, c×123, s×97, g×59, L×59, p×58

### c08_hall_hud.js — exporta 20, importa 7
- **exporta:** HALL, applyHallVariant, createBounceMarkers, createCalibPanel, createChampRoom, createConfetti, createFanfareBanner, createHall, createScoreboard, drawArcanoPanel, drawArcanoSalir, drawHallGloria, drawHallSign, montarArcano, sbDibujaAvatar, sbDibujaBandera, sbDibujaMarco, sbRadioAvatarEnMarco, updateArcanoFx, updateHallFx
- de `c00_pre_three.js`: T, TLang
- de `c02_cfg_escena.js`: ARCANO_CFG, DIMS, avatarDe, marcoDe, paisDe
- globales del navegador que usa (top): x×521, THREE×210, Math×182, ctx×162, W×131, d×123, i×122, c×114

### c09_red_netlink.js — exporta 1, importa 8
- **exporta:** NetLink
- de `c02_cfg_escena.js`: DIMS, mountQuatFor
- de `c00_pre_three.js`: T
- de `c09b_red_nucleo.js`: PPNET
- de `c01_modelos_3d.js`: PALA_BLADE_Y, PALA_GRIP_Y, PALA_SCALE
- de `c05_colisiones_ia_golpeo.js`: stepPhysics
- globales del navegador que usa (top): m×168, g×151, r×137, d×70, ev×59, performance×57, y×57, e×52

### c09b_red_nucleo.js — exporta 1, importa 0
- **exporta:** PPNET
- globales del navegador que usa (top): r×60, i×50, out×45, Math×44, VP×39, p×34, a×33, w×30

### c09c_red_social.js — exporta 1, importa 2
- **exporta:** RedSocial
- de `c00_pre_three.js`: T, ppPlayerName
- globales del navegador que usa (top): r×25, e×14, g×14, net×13, j×13, p×10, ficha×10, base×8

### c10_menu_saque.js — exporta 36, importa 0
- **exporta:** AIM_BLADE, AIM_BX, AIM_BY, AIM_BZ, AIM_FACE, AIM_FWD, AIM_RIGHT, AIM_XA, AIM_Z, AI_TOSS_T, BALL_HAND_LIFT, CHAMPS_STATE, MENU_LOGO_SRC, SWING_POSE, _dbQ1, _dbQ2, _dbV1, _rbQ, _rbV1, _rbV2, _rbV3, _rbV4, _rpSize, _rpV1, aimM, aimPitchQ, aimRollQ, closAx, closQ, closX, poseQ, rpDir, rpOrigin, rpQuat, rpRaycaster, swingV
- globales del navegador que usa (top): THREE×37

### c11_champloader.js — exporta 14, importa 19
- **exporta:** ChampLoader, NORMAS_SKIN, muDir, muGrip, muHead, muQ, muRaycaster, netTmpP, netTmpQ, netTmpV, pcA, pcC, pcN, pcT
- de `c02_cfg_escena.js`: CONFIG_TORNEOS
- de `c00_pre_three.js`: T, __ppLang, ppDebugMode
- de `c10_menu_saque.js`: CHAMPS_STATE, _dbQ1, _dbQ2, _dbV1, _rbQ, _rbV1, _rbV2, _rbV3, _rbV4, _rpSize, _rpV1, rpDir, rpOrigin, rpQuat, rpRaycaster
- globales del navegador que usa (top): m×99, e×72, id×61, g×38, man×37, THREE×31, console×23, raw×18

### c12_pingponggame.js — exporta 7, importa 151
- **exporta:** PingPongGame, arBtn, overlay, playEn, playEs, statusEl, vrbtn
- de `c03_audio_voz.js`: GameAudio
- de `c06_logros_stats_ia_rival.js`: ACHIEVEMENTS, GameStats, OpponentAI, Rules
- de `c00_pre_three.js`: PP_ICONS, T, TLang, WORLDRANK, __PP_TELE, __ppLang, ppPlayerName, setLang, wrlBadgeImg
- de `c02_cfg_escena.js`: AI_PRESETS, ARCANO_CFG, AVATARES, BOLA_ASPECTOS, CARRERA_DIVISIONES, CONFIG_DESAFIO, CONFIG_DIFICULTAD, CONFIG_MENU, CONFIG_MENUS, CONFIG_SECCIONES, CONFIG_TORNEOS, CONFIG_UI_TEMAS, DIMS, ELO_CPU, HALL_VARIANTES, ICONOS_MENUS, MARCOS, MESA_ALTOS, MESA_ALTO_MAX, MESA_ALTO_MIN, MESA_ASPECTOS, MESA_NET_H, MOUNT_QUAT_RIGHT, OPPONENT_STYLES, PAISES, ROOM_THEMES, SERVE_ASSIST_TIERS, SERVE_TUNE, avatarDe, bolaAspectoPorId, estiloAplicar, estiloDePersonalidad, hallVariantePorId, marcoDe, mountQuatFor, nivelDe, rangoDeElo, rivalPorElo, scalePreset, xpAcum, xpPara
- de `c04_fisica_ccd.js`: CCD_TUNE, applyAerodynamics, createPaddleSim, sweepBallVsBlade, sweepBallVsCapsuleY, tmpMountQ, tmpTarget, tmpV, updatePaddleSim
- de `c09_red_netlink.js`: NetLink
- de `c09b_red_nucleo.js`: PPNET
- de `c07_escena_sala.js`: applyBallSkin, createBall, createBlobShadow, createChampDecor, createChispas, createCristalesCripto, createEstelaPoder, createNubePrismas, createOndaEsfera, createRoom, createTable, relayoutMesa
- de `c08_hall_hud.js`: HALL, applyHallVariant, createBounceMarkers, createCalibPanel, createChampRoom, createConfetti, createFanfareBanner, createHall, createScoreboard, drawArcanoPanel, drawArcanoSalir, drawHallGloria, drawHallSign, montarArcano, sbDibujaAvatar, sbDibujaBandera, sbDibujaMarco, sbRadioAvatarEnMarco, updateArcanoFx, updateHallFx
- de `c01_modelos_3d.js`: PALA_BLADE_Y, PALA_GRIP_Y, PALA_SCALE, makePaddleVisual
- de `c11_champloader.js`: ChampLoader, NORMAS_SKIN, muDir, muGrip, muHead, muQ, muRaycaster, netTmpP, netTmpQ, netTmpV, pcA, pcC, pcN, pcT
- de `c09c_red_social.js`: RedSocial
- de `c05_colisiones_ia_golpeo.js`: __ppServeTelemetry, applyServeProgressiveAssist, collidePaddle, collidePaddleSweep, computeShotVelocity, computeShotVelocityReal, findServeVelocity, predictStrike, simulateServePath, stepPhysics, testPaddleContact
- de `c10_menu_saque.js`: AIM_BLADE, AIM_BX, AIM_BY, AIM_BZ, AIM_FACE, AIM_FWD, AIM_RIGHT, AIM_XA, AIM_Z, AI_TOSS_T, BALL_HAND_LIFT, CHAMPS_STATE, MENU_LOGO_SRC, SWING_POSE, aimM, aimPitchQ, aimRollQ, closAx, closQ, closX, poseQ, swingV
- de `c13_ui_arranque.js`: wrapText
- globales del navegador que usa (top): c×2097, Math×813, THREE×415, i×302, e×297, y×292, m×270, rects×227

### c13_ui_arranque.js — exporta 1, importa 50
- **exporta:** wrapText
- de `c00_pre_three.js`: PP_ICONS, T, TLang, WORLDRANK, __ppLang, applyLangDOM, ppPlayerName, setLang
- de `c12_pingponggame.js`: PingPongGame, arBtn, overlay, playEn, playEs, statusEl, vrbtn
- de `c01_modelos_3d.js`: calibratePaddleGeom, fixInvertedMeshes, loadGunModel, loadPaddleModel, makeGunVisual, makePaddleVisual
- de `c09_red_netlink.js`: NetLink
- de `c09b_red_nucleo.js`: PPNET
- de `c04_fisica_ccd.js`: CCD_TUNE, bladeNormalLocal, createPaddleSim, sdfBlade, setPaddleBasis, sweepBallVsBlade, tmpPrev
- de `c05_colisiones_ia_golpeo.js`: __ppServeTelemetry, applyServeProgressiveAssist, collidePaddleSweep, computeShotVelocityReal, findServeVelocity, simulateServePath, stepPhysics, testPaddleContact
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
- `CCD_TUNE` — lo importan 3 ficheros
- `sweepBallVsBlade` — lo importan 3 ficheros
- `computeShotVelocityReal` — lo importan 3 ficheros
- `PPNET` — lo importan 3 ficheros
- `stepPhysics` — lo importan 3 ficheros
- `ppPlayerName` — lo importan 3 ficheros
- `__ppLang` — lo importan 3 ficheros
- `PADDLE_GEOM` — lo importan 2 ficheros
- `tmpPrev` — lo importan 2 ficheros
- `sweepBallVsCapsuleY` — lo importan 2 ficheros
- `bladeNormalLocal` — lo importan 2 ficheros
- `tmpT` — lo importan 2 ficheros
- `tmpD` — lo importan 2 ficheros
- `sdfBlade` — lo importan 2 ficheros
- `CONFIG_LOGROS` — lo importan 2 ficheros

Sin declaraciones duplicadas entre ficheros ✓

## Ciclos de importación (informativo — el ensamblado conserva el orden semántico)

- c12_pingponggame.js → c13_ui_arranque.js → c12_pingponggame.js

## Limitaciones conocidas

- Las referencias sombreadas por bindings locales anidados pueden generar un import sobrante (legal e inofensivo en ESM; el build de inserción lo elimina).
- Un símbolo REASIGNADO desde otro fichero no se importa (los imports de ESM no son reasignables); se lista como «reasigna» y sigue viviendo en el ámbito compartido del ensamblado.
- La ejecución REAL del juego sigue siendo el ensamblado en un solo ámbito (build de inserción, orden semántico preservado). Los módulos son la fuente con dependencias explícitas.

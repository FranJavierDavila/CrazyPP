(() => {
  const g = window.__PP_GAME, A = g.audio, AM = window.__PP_AUDIO_MOD, rec = A.__amSpyRec;
  const shots = {};
  // AUD18 · pausas entre disparos: el linaje r-CH2 trae el cooldown SON7
  // de 15 ms en paddle() (SON20 anti-reloj incluido) — los tiros
  // sintéticos seguidos del arnés lo pisarían y el registro saldría
  // vacío. La secuencia LCG NO depende del tiempo: los Hz de §183 se
  // reproducen al dígito con las pausas.
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fire = async (name, fn) => { rec.length = 0; await sleep(26); fn(); shots[name] = rec.slice(); };
  const pmVivo = () => g._amMods();

  // Estado vivo y reuso de payload
  const reuse = (g._amMods() === g._amMods());

  // ---- PALA ----
  g.ball.spin.set(0, 0, 4);                      // giro bajo (4 < 20)
  await fire('palaPlano', () => A.paddle(0, 0.5, 0.2, 6, pmVivo()));
  g.ball.spin.set(0, 0, 45);                     // giro alto
  const pm45 = pmVivo();
  await fire('palaSpin45', () => A.paddle(0, 0.5, 0.2, 6, pm45));
  await fire('palaSpin45offC095', () => A.paddle(0, 0.5, 0.95, 6, pm45));
  await fire('palaSpin45FLUID', () => A.paddle(0, 0.5, 0.2, 6, { on: 1, spin: 45, vOut: 6, perfMax: 1, am: AM }));

  // ---- CANTO vs MESA ----
  await fire('edge', () => A.tableEdge(0, 0.6, 0.8, 0.8, pmVivo()));
  await fire('mesa', () => A.tableBounce(0, 0.5, 0.1, 0.1));

  // ---- RED ----
  await fire('netCinta', () => A.net(0, 0.5, 0.8, pmVivo()));
  await fire('netTela', () => A.net(0, 0.5, 0.2, pmVivo()));

  // ---- KILL-SWITCH enabled=0 → legado ----
  AM.enabled = 0;
  g.ball.spin.set(0, 0, 45);
  await fire('KS_palaSpin45', () => A.paddle(0, 0.5, 0.2, 6, pmVivo()));
  await fire('KS_edge', () => A.tableEdge(0, 0.6, 0.8, 0.8, pmVivo()));
  await fire('KS_netCinta', () => A.net(0, 0.5, 0.8, pmVivo()));
  await fire('KS_mesa', () => A.tableBounce(0, 0.5, 0.1, 0.1));
  const ksOn0 = (pmVivo().on === 0);
  AM.enabled = 1;
  const ksOn1 = (pmVivo().on === 1);

  // restauración producción (re-siembra el giro: la física corre durante
  // las pausas del arnés y decaería el spin de la bola viva)
  await fire('rest_palaSpin45', () => {
    g.ball.spin.set(0, 0, 45);
    A.paddle(0, 0.5, 0.2, 6, pmVivo());
  });

  return JSON.stringify({ reuse, ksOn0, ksOn1, shots }, null, 1);
})()

(() => {
  const g = window.__game, A = g.audio, AM = window.__PP_AUDIO_MOD, rec = A.__amSpyRec;
  const shots = {};
  const fire = (name, fn) => { rec.length = 0; fn(); shots[name] = rec.slice(); };
  const pmVivo = () => g._amMods();

  // Estado vivo y reuso de payload
  const reuse = (g._amMods() === g._amMods());

  // ---- PALA ----
  g.ball.spin.set(0, 0, 4);                      // giro bajo (4 < 20)
  fire('palaPlano', () => A.paddle(0, 0.5, 0.2, 6, pmVivo()));
  g.ball.spin.set(0, 0, 45);                     // giro alto
  const pm45 = pmVivo();
  fire('palaSpin45', () => A.paddle(0, 0.5, 0.2, 6, pm45));
  fire('palaSpin45offC095', () => A.paddle(0, 0.5, 0.95, 6, pm45));
  fire('palaSpin45FLUID', () => A.paddle(0, 0.5, 0.2, 6, { on: 1, spin: 45, vOut: 6, perfMax: 1, am: AM }));

  // ---- CANTO vs MESA ----
  fire('edge', () => A.tableEdge(0, 0.6, 0.8, 0.8, pmVivo()));
  fire('mesa', () => A.tableBounce(0, 0.5, 0.1, 0.1));

  // ---- RED ----
  fire('netCinta', () => A.net(0, 0.5, 0.8, pmVivo()));
  fire('netTela', () => A.net(0, 0.5, 0.2, pmVivo()));

  // ---- KILL-SWITCH enabled=0 → legado ----
  AM.enabled = 0;
  g.ball.spin.set(0, 0, 45);
  fire('KS_palaSpin45', () => A.paddle(0, 0.5, 0.2, 6, pmVivo()));
  fire('KS_edge', () => A.tableEdge(0, 0.6, 0.8, 0.8, pmVivo()));
  fire('KS_netCinta', () => A.net(0, 0.5, 0.8, pmVivo()));
  fire('KS_mesa', () => A.tableBounce(0, 0.5, 0.1, 0.1));
  const ksOn0 = (pmVivo().on === 0);
  AM.enabled = 1;
  const ksOn1 = (pmVivo().on === 1);

  // restauración producción
  fire('rest_palaSpin45', () => A.paddle(0, 0.5, 0.2, 6, pmVivo()));

  return JSON.stringify({ reuse, ksOn0, ksOn1, shots }, null, 1);
})()

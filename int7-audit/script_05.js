
(function () {
  var state = { audio: null, on: true, started: false };
  try { state.on = localStorage.getItem('pp_music') !== '0'; } catch (e) { /* */ }
  // v2.29: la MISMA pista la usa el juego dentro de VR (WebAudio)
  window.__PP_MUSIC_URL = 'assets/externos/musica.ogg';
  function el() {
    if (!state.audio) {
      // una sola copia incrustada: __PP_MUSIC_URL (también la usa el juego en VR)
      state.audio = new Audio(window.__PP_MUSIC_URL);
      state.audio.loop = true;
      state.audio.volume = 0.5;
    }
    return state.audio;
  }
  function start() {
    if (!state.on) return;
    var a = el();
    var p = a.play();
    if (p && p.catch) p.catch(function () { /* el gesto llega después */ });
  }
  document.addEventListener('pointerdown', function () {
    if (!state.started) { state.started = true; start(); }
  });
  var mb = document.getElementById('mutebtn');
  function paint() {
    // v2.29: relee la preferencia (el menú de VR puede haberla cambiado)
    try { state.on = localStorage.getItem('pp_music') !== '0'; } catch (e) { /* */ }
    if (!mb) return;
    mb.textContent = state.on ? '\uD83D\uDD0A' : '\uD83D\uDD07';
    mb.classList.toggle('off', !state.on);
  }
  if (mb) {
    paint();
    mb.addEventListener('click', function (e) {
      e.stopPropagation();
      state.on = !state.on;
      try { localStorage.setItem('pp_music', state.on ? '1' : '0'); } catch (err) { /* */ }
      if (state.on) { state.started = true; start(); }
      else if (state.audio) state.audio.pause();
      paint();
    });
    document.addEventListener('pp-lang', paint);
  }
  // la sesión VR pausa la música de portada (dentro suena la de WebAudio);
  // al volver a la portada se reanuda respetando la preferencia MÁS RECIENTE
  window.__ppMusic = {
    pause: function () { if (state.audio) state.audio.pause(); },
    resume: function () {
      try { state.on = localStorage.getItem('pp_music') !== '0'; } catch (e) { /* */ }
      paint();
      if (state.on && state.started) start();
    },
  };
})();

(() => {
  const A = window.__game.audio;
  if (A.__amSpy) return 'YA INSTALADO';
  const rec = [];
  const _pn = A.playNoise.bind(A);
  const _po = A.playOsc.bind(A);
  A.playNoise = (dur, f, q, gain, pan, type) => {
    rec.push('N ' + Number(dur).toFixed(3) + 's / ' + Math.round(f) + ' Hz ' +
      (type || 'bandpass') + ' g' + Number(gain).toFixed(3));
    return _pn(dur, f, q, gain, pan, type);
  };
  A.playOsc = (f0, f1, dur, type, gain, pan) => {
    rec.push('O ' + Math.round(f0) + '>' + Math.round(f1) + ' ' + type +
      ' ' + Number(dur).toFixed(3) + 's g' + Number(gain).toFixed(3));
    return _po(f0, f1, dur, type, gain, pan);
  };
  A.__amSpyRec = rec;
  A.__amSpy = true;
  return 'SPY OK';
})()

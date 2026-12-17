/* ==== CRAZY PING PONG · voz_worker.js (r122 · MOD90) =====================
 * EL BANCO DE VOZ FUERA DEL HILO PRINCIPAL — la cura del «bloqueo de las
 * partidas» (informe del dueño: «empezó cuando metimos los audios nuevos,
 * antes jamás se había bloqueado»). Hasta r122 el hilo principal hacía TODO:
 * fetch + JSON.parse de ~58 MB (c00), atob + charCodeAt de los ~77 MB de
 * base64 EN UNA SOLA TAREA (_loadVoice) y la pila de decodificaciones al
 * mismo tiempo — y el ctx de audio nace con el PRIMER GESTO («JUGAR»):
 * la partida arrancaba dentro de la tormenta y la imagen se congelaba.
 * Ahora este worker hace el fetch, el parse y la conversión base64 AQUÍ,
 * y entrega cada clip como ArrayBuffer TRANSFERIBLE (cero copia en el hilo):
 * al hilo principal sólo le queda decodeAudioData (fuera de hilo) y el
 * escaneo de picos/recorte por pieza (~1-3 ms).
 * Contrato:
 *   entrada  { url, lang }            · url ABSOLUTA del voz_<lang>.json
 *   salida   { claves, lang }         · lista de claves (planificación)
 *            { k, buf, lang }         · un clip (buf transferido, se dona)
 *            { fin, n, lang }         · banco completo (n clips)
 *            { error, lang }          · fallo de red/parseo (el juego sigue)
 * ========================================================================= */
self.onmessage = (eEv) => {
  const url = eEv.data && eEv.data.url;
  const lang = (eEv.data && eEv.data.lang) || 'es';
  if (!url) return;
  fetch(url)
    .then((rE) => (rE.ok ? rE.json() : Promise.reject(new Error('HTTP ' + rE.status))))
    .then((jE) => {
      const claves = Object.keys(jE);
      postMessage({ claves, lang });
      let iE = 0;
      const paso = () => {
        if (iE >= claves.length) {
          // r125 · HIGIENE DE MEMORIA: el banco ya viajó ENTERO al hilo
          // principal (transferido, cero copia) — el JSON de ~58 MB con las
          // ~77 MB de cadenas base64 queda MUERTO aquí dentro. El tab del
          // casco comparte presupuesto con el worker: soltarlo ya baja la
          // presión que tumba el contexto GL en plena partida.
          jE = null;
          postMessage({ fin: true, n: claves.length, lang });
          return;
        }
        const kE = claves[iE++];
        try {
          const bin = atob(jE[kE]);
          const ab = new Uint8Array(bin.length);
          for (let x = 0; x < bin.length; x++) ab[x] = bin.charCodeAt(x);
          postMessage({ k: kE, buf: ab.buffer, lang }, [ab.buffer]);
        } catch (eC) {
          postMessage({ k: kE, buf: null, lang });
        }
        setTimeout(paso, 0);            // escalonado también aquí: sin ráfagas
      };
      paso();
    })
    .catch((eF) => postMessage({ error: String(eF && eF.message || eF), lang }));
};

#!/bin/bash
# Transcribe los clips del tutorial (ES primero, luego EN) con pausas para
# respetar la cuota del servicio ASR. Salta lo ya transcrito.
set -u
cd /home/z/my-project/scripts/voz_clips_tutv
mkdir -p asr
pausa=${PAUSA:-12}
espera429=${ESPERA:-45}
ok=0; fallo=0
for f in $(ls *_es.ogg wav/*_es.wav 2>/dev/null | sed 's|^wav/||' | sort -u ; ls *_en.wav 2>/dev/null | sed 's|^wav/||' | sort -u); do
  base="${f%.ogg}"; base="${base%.wav}"
  if [ -s "asr/${base}.json" ]; then continue; fi
  intento=0
  while [ $intento -lt 3 ]; do
    if z-ai asr -f "wav/${base}.wav" -o "asr/${base}.json" > /dev/null 2>&1; then
      ok=$((ok+1)); break
    fi
    intento=$((intento+1))
    if grep -l "429\|Too many" "asr/${base}.json" > /dev/null 2>&1 || \
       [ $intento -lt 3 ]; then
      sleep "$espera429"
    fi
  done
  [ $intento -ge 3 ] && { fallo=$((fallo+1)); echo "FALLO definitivo: $base"; }
  sleep "$pausa"
done
echo "transcritos_nuevos=$ok fallos=$fallo total_listos=$(ls asr/*.json 2>/dev/null | wc -l)"

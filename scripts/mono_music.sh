#!/usr/bin/env bash
# r128 · MEM-1 · re-encodifica TODA la música a MONO.
# Los agentes midieron que las pistas son ESTÉREO: el presupuesto INT7
# subestimaba ×2 (salón 67,3 MB PCM, menú 34,4, BSO 27-47). El mono reduce
# TODO el PCM residente a la mitad (~-100 MB en el peor momento de partida).
# -b:a 112k / -q 4 mono: transparente para música de fondo en VR.
set -euo pipefail
cd /home/z/my-project/int7-wt

pistas=(
  "public/assets/hall/cabana/cabana.mp3"
  "public/assets/hall/dojo/dojo.mp3"
  "public/assets/hall/neon/arcade.mp3"
  "public/assets/hall/observatorio/observatorio.mp3"
  "public/assets/hall/rascacielos/rascacielos.mp3"
  "public/assets/hall/arcano.mp3"
  "public/assets/externos/musica.ogg"
  "public/championships/oeste/assets/bso.mp3"
  "public/championships/magia/assets/bso.mp3"
  "public/championships/locura/assets/bso.ogg"
)

for f in "${pistas[@]}"; do
  ext="${f##*.}"
  tmp="${f%.${ext}}.tmp.${ext}"   # extensión estándar para el muxer
  case "$ext" in
    mp3) ffmpeg -hide_banner -loglevel error -y -i "$f" -ac 1 -codec:a libmp3lame -b:a 112k "$tmp" ;;
    ogg) ffmpeg -hide_banner -loglevel error -y -i "$f" -ac 1 -codec:a libvorbis -q:a 4 "$tmp" ;;
  esac
  antes=$(stat -c%s "$f")
  mv "$tmp" "$f"
  despues=$(stat -c%s "$f")
  canales=$(ffprobe -v error -select_streams a:0 -show_entries stream=channels -of csv=p=0 "$f")
  echo "OK $f: ${antes} → ${despues} B · canales=${canales}"
done
echo "---PCM ESTIMADO (48kHz float32)---"
python3 - <<'EOF'
import subprocess, json
pistas = [
  ("hall/cabana", "public/assets/hall/cabana/cabana.mp3"),
  ("hall/dojo", "public/assets/hall/dojo/dojo.mp3"),
  ("hall/neon", "public/assets/hall/neon/arcade.mp3"),
  ("hall/observatorio", "public/assets/hall/observatorio/observatorio.mp3"),
  ("hall/rascacielos", "public/assets/hall/rascacielos/rascacielos.mp3"),
  ("hall/arcano", "public/assets/hall/arcano.mp3"),
  ("menu", "public/assets/externos/musica.ogg"),
  ("oeste", "public/championships/oeste/assets/bso.mp3"),
  ("magia", "public/championships/magia/assets/bso.mp3"),
  ("locura", "public/championships/locura/assets/bso.ogg"),
]
tot = 0
for nombre, f in pistas:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "json", f], capture_output=True, text=True)
    dur = float(json.loads(out.stdout)["format"]["duration"])
    mb = dur * 48000 * 4 / 1e6   # mono: 1 canal
    tot += mb
    print(f"  {nombre:20s} {dur:7.1f} s → {mb:6.1f} MB PCM (mono)")
print(f"  TOTAL si TODAS coexistieran: {tot:.1f} MB (antes: ×2)")
EOF

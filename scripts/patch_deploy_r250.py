#!/usr/bin/env python3
"""r250 · MESAS1 · parche ASCII-SEGURO para deploy_worker.py: el Edit tool
fallaba al reproducir los caracteres de caja dibujada (U+2500) y puntos
medios (U+00B7) del fichero original. Este script ancla SOLO en ASCII."""

import io
import re

RAIZ = "/home/z/my-project"
FICH = RAIZ + "/scripts/deploy_worker.py"

src = io.open(FICH, encoding="utf-8").read()
cambios = []

def reemplaza(ancla_ini, ancla_fin, nuevo, etiqueta):
    """Sustituye [ancla_ini..ancla_fin] (incluidos) por `nuevo`."""
    global src
    i = src.find(ancla_ini)
    j = src.find(ancla_fin, i + len(ancla_ini)) if i >= 0 else -1
    if i < 0 or j < 0:
        raise SystemExit("NO ENCONTRADO: " + etiqueta)
    j += len(ancla_fin)
    src = src[:i] + nuevo + src[j:]
    cambios.append(etiqueta)

# ── 1 · paso 5: MANTENER_CLAVE (anclas ASCII puras)
reemplaza(
    '    paso(5, "clave de lectura (CLAVE)")',
    '    ok("guardada en scripts/worker-tele/.clave-produccion (600, gitignored)")',
    '''    paso(5, "clave de lectura (CLAVE)")
    clave_nueva = False
    mantener = os.environ.get("MANTENER_CLAVE", "").strip() == "1"
    clave = ""
    if mantener:
        # r250 MESAS1: el sandbox NO conoce la clave del dueño y NO debe
        # tocarla — el binding secret_text existente se PRESERVA por
        # keep_bindings (ni se declara aquí ni se sobrescribe en el 7b).
        ok("MANTENER_CLAVE=1: la CLAVE de producción NO se toca (keep_bindings)")
    elif (clave := os.environ.get("TELE_CLAVE", "").strip()):
        ok("clave del dueño (TELE_CLAVE)")
    elif os.path.exists(FICHERO_CLAVE):
        with open(FICHERO_CLAVE, "r", encoding="utf-8") as f:
            clave = f.read().strip()
        ok("clave reutilizada de .clave-produccion")
    else:
        clave = "cpp-" + secrets.token_urlsafe(18)
        clave_nueva = True
        ok("clave nueva generada")
    if clave:
        guarda_clave(clave)
        ok("guardada en scripts/worker-tele/.clave-produccion (600, gitignored)")''',
    "paso 5 · MANTENER_CLAVE",
)

# ── 2 · paso 7b: skip cuando no hay clave (verificación por settings)
reemplaza(
    'paso("7b", "fijando CLAVE por el endpoint de secrets (sobrescribe la vieja)")',
    '    ok("CLAVE activa (valor nuevo, sobrescrito por API)")',
    '''if clave:
        paso("7b", "fijando CLAVE por el endpoint de secrets (sobrescribe la vieja)")
        st, j = req("PUT", f"/accounts/{cuenta_id}/workers/scripts/{NOMBRE_SCRIPT}/secrets",
                    token, cuerpo={"name": VAR_CLAVE, "text": clave, "type": "secret_text"})
        if st >= 400:
            fallo("fijando la CLAVE (endpoint de secrets)", f"HTTP {st} · {json.dumps(j)[:300]}")
        ok("CLAVE activa (valor nuevo, sobrescrito por API)")
    else:
        paso("7b", "CLAVE intacta (MANTENER_CLAVE=1) - verificación por settings")
        st, j = req("GET", f"/accounts/{cuenta_id}/workers/scripts/{NOMBRE_SCRIPT}/settings", token)
        binds = (j.get("result") or {}).get("bindings") or [] if st == 200 else []
        hay_clave = any(b.get("name") == VAR_CLAVE and b.get("type") == "secret_text"
                        for b in binds)
        if not hay_clave:
            fallo("la CLAVE NO sobrevivió al PUT (keep_bindings no la conservó)",
                  "bindings: " + json.dumps(binds)[:400])
        ok("CLAVE preservada en producción (secret_text presente tras el PUT)")''',
    "paso 7b · skip sin clave",
)

# ── 3 · E2E: el bloque con clave solo corre cuando se conoce la clave
reemplaza(
    '    sonda = "deploy-probe-" + secrets.token_hex(6)',
    'ok(f"latido restaurado (total={lat2.get(\'total\')})',
    '''if clave:
        sonda = "deploy-probe-" + secrets.token_hex(6)
        lote = json.dumps([
            {"e": "deploy_prueba", "t": int(time.time() * 1000), "v": "ronda8-deploy",
             "sid": sonda, "fps": 60},
            {"e": "deploy_prueba", "t": int(time.time() * 1000), "v": "ronda8-deploy",
             "sid": sonda},
        ]).encode()
        st, txt = probe("POST", "", cuerpo_b=lote, ctype_p="application/json")
        if st != 204:
            fallo("POST del lote de prueba", f"HTTP {st} · {txt[:200]}")
        ok("POST lote de prueba → 204")

        st, txt = probe("GET", f"?resumen=1&clave={clave}")
        res = json.loads(txt) if st == 200 and txt.startswith("{") else {}
        n = (res.get("porEvento") or {}).get("deploy_prueba", 0)
        if st != 200 or res.get("ok") is not True or n < 2:
            fallo("resumen con clave no ve los eventos de prueba",
                  f"HTTP {st} · {txt[:300]}")
        ok(f"resumen con clave → total={res.get('total')} · sesiones={res.get('sesionesUnicas')} "
           f"· porEvento.deploy_prueba={n} · almacen={res.get('almacen')}")

        st, txt = probe("DELETE", f"?sid={sonda}&clave={clave}")
        bor = json.loads(txt) if st == 200 and txt.startswith("{") else {}
        if st != 200 or (bor.get("borrados") or 0) < 2:
            fallo("purga por sid", f"HTTP {st} · {txt[:200]}")
        ok(f"DELETE por sid → borrados={bor.get('borrados')}")

        st, txt = probe("GET")
        lat2 = json.loads(txt) if st == 200 and txt.startswith("{") else {}
        if lat2.get("total") != total_antes:
            fallo("el total no se restauró tras la purga", f"{lat} → {lat2}")
        ok(f"latido restaurado (total={lat2.get('total')}) · producción limpia")
    else:
        ok("E2E con clave OMITIDO (MANTENER_CLAVE=1): latido + 403 verificados; "
           "el POST del juego real es la prueba en producción")

    # (ancla fin conservada) ok(f"latido restaurado (total={lat2.get('total')})''',
    "E2E · bloque con clave condicionado",
)

# ── 4 · print final: tercer estado (clave intocada)
reemplaza(
    "    if clave_nueva:",
    '        print("  .clave-produccion (gitignored). NO se imprime en la consola.")',
    '''    if clave_nueva:
        print("  CLAVE (léela UNA vez y guárdala en tu gestor de contraseñas):\\n")
        print(f"      {clave}\\n")
    elif clave:
        print("  CLAVE: conservada (la del dueño) — vive en scripts/worker-tele/")
        print("  .clave-produccion (gitignored). NO se imprime en la consola.")
    else:
        print("  CLAVE: INTOCADA (MANTENER_CLAVE=1) — la de producción sigue")
        print("  siendo la que el panel del dueño ya tiene en localStorage.")''',
    "print final · 3 estados",
)

io.open(FICH, "w", encoding="utf-8").write(src)
print("APLICADOS:", "; ".join(cambios))

# sanity: sintaxis python
import py_compile
py_compile.compile(FICH, doraise=True)
print("SINTAXIS OK")

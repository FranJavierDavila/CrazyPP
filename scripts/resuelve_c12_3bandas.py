#!/usr/bin/env python3
"""Resuelve los 2 conflictos del merge a 3 bandas del c12
(base SAQUE1 · lado FLUID4+r258 · lado DOBLES-1) combinando AMBAS piezas:

  · Conflicto 1 (condición de la IA): unión = Modo B sin IA (dobles)
    + frozen + menuFrozen (BLINDAJE1).
  · Conflicto 2 (palas dobles del animate): estructura completa del
    Modo A/B de la rama dobles con las guardias !menuFrozen de FLUID4
    añadidas en las cuatro ventanas (el congelador también congela las
    palas de IA del 2v2).

Deja el fichero listo para node --check.
"""
from pathlib import Path

SRC = Path('/tmp/c12merge/merged.js')
DST = Path('/tmp/c12merge/c12_resuelto.js')

txt = SRC.read_text(encoding='utf-8')

# ── Conflicto 1 ──────────────────────────────────────────────────────
c1 = """<<<<<<< /tmp/c12merge/actual.js
      frozen || menuFrozen)                  // r29: fuera el congelador · r252: menú
=======
      this.doblesNet === 'B' ||               // FASE 251: Modo B sin IA
      frozen)                                 // r29: fuera el congelador
>>>>>>> /tmp/c12merge/dobles.js
"""
r1 = """      this.doblesNet === 'B' ||               // FASE 251: Modo B sin IA
      frozen || menuFrozen)                   // r29: fuera el congelador · r252: menú que congela
"""
assert c1 in txt, 'conflicto 1 no encontrado'
txt = txt.replace(c1, r1, 1)

# ── Conflicto 2 ──────────────────────────────────────────────────────
c2 = """<<<<<<< /tmp/c12merge/actual.js
      if (_dbOn && !frozen && !menuFrozen) this.updateAIPaddlePose(this.partnerPaddleMesh, this.aiComp, 'partner', dt);
    }
    if (this.riv2PaddleMesh) {
      this.riv2PaddleMesh.visible = _dbOn;
      if (_dbOn && !frozen && !menuFrozen) this.updateAIPaddlePose(this.riv2PaddleMesh, this.aiRiv2, 'ai2', dt);
=======
      if (_dbOn && !frozen) {
        // FASE 251 · DOBLES ONLINE · Modo A: el COMPAÑERO humano vive en
        // aiPaddleMesh (puente AVT2 intacto en ambos extremos) y esta pala
        // es la IA 1 — LOCAL en el anfitrión (this.ai), REMOTA (AX) en el
        // invitado. Local M7c: aiComp como siempre (camino intacto).
        if (this.doblesNet === 'A') {
          if (this.net.role === 'host') {
            this.updateAIPaddlePose(this.partnerPaddleMesh, this.ai, 'partner', dt);
          } else {
            this._dbAIPinta(this.partnerPaddleMesh, 0, dt);
          }
        } else {
          this.updateAIPaddlePose(this.partnerPaddleMesh, this.aiComp, 'partner', dt);
        }
      }
    }
    if (this.riv2PaddleMesh) {
      this.riv2PaddleMesh.visible = _dbOn;
      if (_dbOn && !frozen) {
        if (this.doblesNet === 'A') {
          if (this.net.role === 'host') {
            this.updateAIPaddlePose(this.riv2PaddleMesh, this.aiRiv2, 'ai2', dt);
          } else {
            this._dbAIPinta(this.riv2PaddleMesh, 1, dt);
          }
        } else {
          this.updateAIPaddlePose(this.riv2PaddleMesh, this.aiRiv2, 'ai2', dt);
        }
      }
    }
    // FASE 251 · Modo A: muestra AX de las dos IA (anfitrión) y recuerdo
    // de la pala del compañero para el árbitro de alcance de la IA 1.
    if (this.doblesNet === 'A') {
      this._dbAISample();
      if (this.aiPaddleMesh) {
        if (!this._dbMatePad) this._dbMatePad = new THREE.Vector3();
        this._dbMatePad.copy(this.aiPaddleMesh.position);
      }
    }
    // FASE 251 · Modo B: tick de la malla (pose 60/30 Hz) + SNAP de la
    // bola autoritativa del anfitrión + render de los 3 humanos remotos.
    if (this.mesh && this.doblesNet === 'B') {
      this.mesh.tick(dt);
      if (this.net.role === 'host' && this.ball) this.mesh.emiteSnap(this.ball);
      this._dbPintaMesh(dt);
>>>>>>> /tmp/c12merge/dobles.js
"""
r2 = """      if (_dbOn && !frozen && !menuFrozen) {
        // FASE 251 · DOBLES ONLINE · Modo A: el COMPAÑERO humano vive en
        // aiPaddleMesh (puente AVT2 intacto en ambos extremos) y esta pala
        // es la IA 1 — LOCAL en el anfitrión (this.ai), REMOTA (AX) en el
        // invitado. Local M7c: aiComp como siempre (camino intacto).
        // r258 · el congelador de menú (r252) también congela estas palas.
        if (this.doblesNet === 'A') {
          if (this.net.role === 'host') {
            this.updateAIPaddlePose(this.partnerPaddleMesh, this.ai, 'partner', dt);
          } else {
            this._dbAIPinta(this.partnerPaddleMesh, 0, dt);
          }
        } else {
          this.updateAIPaddlePose(this.partnerPaddleMesh, this.aiComp, 'partner', dt);
        }
      }
    }
    if (this.riv2PaddleMesh) {
      this.riv2PaddleMesh.visible = _dbOn;
      if (_dbOn && !frozen && !menuFrozen) {
        if (this.doblesNet === 'A') {
          if (this.net.role === 'host') {
            this.updateAIPaddlePose(this.riv2PaddleMesh, this.aiRiv2, 'ai2', dt);
          } else {
            this._dbAIPinta(this.riv2PaddleMesh, 1, dt);
          }
        } else {
          this.updateAIPaddlePose(this.riv2PaddleMesh, this.aiRiv2, 'ai2', dt);
        }
      }
    }
    // FASE 251 · Modo A: muestra AX de las dos IA (anfitrión) y recuerdo
    // de la pala del compañero para el árbitro de alcance de la IA 1.
    if (this.doblesNet === 'A') {
      this._dbAISample();
      if (this.aiPaddleMesh) {
        if (!this._dbMatePad) this._dbMatePad = new THREE.Vector3();
        this._dbMatePad.copy(this.aiPaddleMesh.position);
      }
    }
    // FASE 251 · Modo B: tick de la malla (pose 60/30 Hz) + SNAP de la
    // bola autoritativa del anfitrión + render de los 3 humanos remotos.
    // r258 · congelador de menú respetado también en la malla del Modo B.
    if (this.mesh && this.doblesNet === 'B') {
      this.mesh.tick(dt);
      if (this.net.role === 'host' && this.ball) this.mesh.emiteSnap(this.ball);
      this._dbPintaMesh(dt);
"""
assert c2 in txt, 'conflicto 2 no encontrado'
txt = txt.replace(c2, r2, 1)

assert '<<<<<<<' not in txt and '>>>>>>>' not in txt, 'quedan marcadores'
DST.write_text(txt, encoding='utf-8')
print('OK · conflictos resueltos →', DST)

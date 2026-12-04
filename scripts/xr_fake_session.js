/*
 * xr_fake_session.js — Sesión WebXR FALTA fiel al contrato de three r170
 * (instalada ANTES de los scripts de la página vía Playwright addInitScript).
 *
 * Objetivo: reproducir en headless la ENTRADA EN VR del juego (r170
 * setSession → XRWebGLLayer → requestReferenceSpace → bucle por
 * requestAnimationFrame con poses de visor y DOS MANDOS con targetRay/
 * grip poses) para que TODO el código XR-only (bucle de rayos de c12,
 * hover del banner FIN4, CHMP, pst...) se ejecute de verdad y cualquier
 * excepción por fotograma salte como pageerror con su stack.
 *
 * Uso desde la página:
 *   const gl = window.__PP_GAME.renderer.getContext();
 *   if (!gl.makeXRCompatible) gl.makeXRCompatible = () => Promise.resolve();
 *   const ses = await window.__ppFakeXR.crear(gl, {blend:'alpha-blend'});
 *   await window.__PP_GAME.renderer.xr.setSession(ses);
 *
 * Después: window.__ppFakeXR.disparaSelect() / .estado() para probar gatillo
 * y leer el bloqueo de frames.
 */
(function () {
  'use strict';

  const W = 1024, H = 512;                 // framebuffer XR falso
  const NEAR = 0.05, FAR = 40, FOV = 88 * Math.PI / 180;

  // ---------- matemática mínima ----------
  // FASE 210 · FIX del arnés: la fórmula ANTIGUA intercambiaba x/y y no
  // era unitaria con pitch≠0 (el mando apuntaba deformado y el hover del
  // banner no se podía reproducir con precisión). Fórmula YXZ EXACTA de
  // three (Quaternion.setFromEuler 'YXZ', vendor r170): con roll=0,
  //   q = (sin(pitch)·cos(yaw), cos(pitch)·sin(yaw), −sin(pitch)·sin(yaw),
  //        cos(pitch)·cos(yaw)) — unitaria siempre.
  function quatEuler(yaw, pitch) {
    const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2);
    const cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
    return {
      x: sp * cy,
      y: cp * sy,
      z: -sp * sy,
      w: cp * cy,
    };
  }
  function quatToMat4(q) {                  // column-major (three fromArray)
    const { x, y, z, w } = q;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    return new Float32Array([
      (1 - (yy + zz)), (xy + wz), (xz - wy), 0,
      (xy - wz), (1 - (xx + zz)), (yz + wx), 0,
      (xz + wy), (yz - wx), (1 - (xx + yy)), 0,
      0, 0, 0, 1,
    ]);
  }
  function compose(px, py, pz, q) {
    const m = quatToMat4(q);
    m[12] = px; m[13] = py; m[14] = pz;
    return m;
  }
  function persp() {
    const f = 1 / Math.tan(FOV / 2), a = (W / 2) / H;
    return new Float32Array([
      f / a, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (FAR + NEAR) / (NEAR - FAR), -1,
      0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0,
    ]);
  }

  // ---------- espacios XR ----------
  function makeSpace(id) { return { _id: id }; }
  const REF_SPACE = { _id: 'local-floor', _type: 'local-floor' };

  // ---------- input sources (2 mandos) ----------
  function makeInputSource(hand) {
    const src = {
      handedness: hand,
      targetRaySpace: makeSpace('ray-' + hand),
      gripSpace: makeSpace('grip-' + hand),
      profiles: ['oculus-touch-v2', 'generic-trigger-squeeze-thumbstick'],
      gamepad: {
        id: hand + '-fake',
        buttons: [0, 1, 2, 3, 4, 5].map(() => ({ pressed: false, touched: false, value: 0 })),
        axes: [0, 0, 0, 0],
        hapticActuators: [{ pulse: function (i, d) { /* */ } }],
      },
    };
    return src;
  }

  // ---------- pose del visor (estática) ----------
  const HEAD_Q = quatEuler(0, 0, 0);
  const HEAD_M = compose(0, 1.6, 0, HEAD_Q);
  const PROJ = persp();
  const VIEW_L = {
    eye: 'left',
    projectionMatrix: PROJ,
    transform: { position: { x: -0.031, y: 1.6, z: 0 }, orientation: HEAD_Q, matrix: compose(-0.031, 1.6, 0, HEAD_Q) },
    _vp: { x: 0, y: 0, width: W / 2, height: H },
  };
  const VIEW_R = {
    eye: 'right',
    projectionMatrix: PROJ,
    transform: { position: { x: 0.031, y: 1.6, z: 0 }, orientation: HEAD_Q, matrix: compose(0.031, 1.6, 0, HEAD_Q) },
    _vp: { x: W / 2, y: 0, width: W / 2, height: H },
  };

  // ---------- estado de mandos (lo mueve el driver por frame) ----------
  const mando = [
    { yaw: -0.35, pitch: 0.30, animar: false },   // izq: quieto
    { yaw: 0.00, pitch: 0.30, animar: true },     // der: barre el cono
  ];
  const posesRay = [null, null], posesGrip = [null, null];

  function refrescaPoses(t) {
    for (let i = 0; i < 2; i++) {
      const m = mando[i];
      let yaw = m.yaw, pitch = m.pitch;
      if (m.animar) {
        yaw = Math.sin(t * 0.0007) * 0.55;
        pitch = 0.35 + Math.sin(t * 0.0011) * 0.30;
      }
      const q = quatEuler(yaw, pitch, 0);
      const px = (i === 0 ? -0.18 : 0.18);
      posesRay[i] = { transform: { position: { x: px, y: 1.35, z: -0.05 }, orientation: q, matrix: compose(px, 1.35, -0.05, q) }, emulatedPosition: false };
      posesGrip[i] = { transform: { position: { x: px, y: 1.30, z: 0.02 }, orientation: q, matrix: compose(px, 1.30, 0.02, q) }, emulatedPosition: false };
    }
  }

  // ---------- XRWebGLLayer falso (global, three lo llama con new) ----------
  // SIEMPRE se sobreescribe: el Chrome headless trae el constructor NATIVO
  // (WebXR compilado) y rechaza la sesión falsa con TypeError.
  window.XRWebGLLayer = class {
      constructor(session, gl, init) {
        this.__ppFake = true;
        this.framebuffer = gl.createFramebuffer();
        this.framebufferWidth = W;
        this.framebufferHeight = H;
        this.ignoreDepthValues = true;
        this.antialias = !!(init && init.antialias);
        this.depth = !!(init && init.depth);
        this.stencil = !!(init && init.stencil);
        this.alpha = true;
      }
      getViewport(view) { return view._vp; }
      getFramebuffer() { return this.framebuffer; }
  };

  // ---------- frame falso ----------
  function makeFrame(session) {
    return {
      session: session,
      getViewerPose(ref) {
        return {
          views: [VIEW_L, VIEW_R],
          emitted: true,
        };
      },
      getPose(space, ref) {
        if (!space) return null;
        for (let i = 0; i < 2; i++) {
          if (session._inputSources[i] && session._inputSources[i].targetRaySpace === space) return posesRay[i];
          if (session._inputSources[i] && session._inputSources[i].gripSpace === space) return posesGrip[i];
        }
        return null;
      },
    };
  }

  // ---------- sesión falsa ----------
  function crear(gl, opts) {
    opts = opts || {};
    const handlers = {};
    let renderState = {};
    let inputSources = [];
    let terminada = false;
    let introDucida = false;

    const session = {
      environmentBlendMode: opts.blend || 'alpha-blend',
      visibilityState: 'visible',
      get renderState() { return renderState; },
      get inputSources() { return inputSources; },
      _inputSources: inputSources,
      addEventListener(t, f) { (handlers[t] = handlers[t] || []).push(f); },
      removeEventListener(t, f) {
        const a = handlers[t]; if (!a) return;
        const i = a.indexOf(f); if (i >= 0) a.splice(i, 1);
      },
      dispatch(t, ev) {
        ev = ev || {}; ev.type = t; ev.session = session;
        (handlers[t] || []).slice().forEach((f) => f(ev));
      },
      updateRenderState(s) { Object.assign(renderState, s); },
      requestReferenceSpace(type) { return Promise.resolve(REF_SPACE); },
      requestAnimationFrame(cb) {
        return requestAnimationFrame((t) => {
          if (terminada) return;
          if (!introDucida) {
            introDucida = true;
            inputSources = [makeInputSource('left'), makeInputSource('right')];
            session._inputSources = inputSources;
            session.dispatch('inputsourceschange', { added: inputSources.slice(), removed: [] });
          }
          refrescaPoses(t);
          try { cb(t, makeFrame(session)); } catch (e) {
            console.error('PPXRFAKE frame exception:', e && (e.stack || e.message || e));
            throw e;   // sin re-programar: el bucle MUERE como en el casco
          }
        });
      },
      cancelAnimationFrame(id) { cancelAnimationFrame(id); },
      end() {
        terminada = true;
        session.dispatch('end', {});
        return Promise.resolve();
      },
      updateTargetFrameRate(f) { /* */ },
      isSessionSupported: undefined,
    };
    return session;
  }

  // ---------- API de la sonda ----------
  window.__ppFakeXR = {
    crear,
    /** dispara el gatillo derecho (la misma ruta que el dueño) */
    disparaSelect(n) {
      const ses = window.__ppXRSession;
      if (!ses) return 'sin sesión';
      const is = ses._inputSources[1];
      const fr = makeFrame(ses);   // r170: onSessionEvent usa event.frame
      ses.dispatch('selectstart', { inputSource: is, frame: fr });
      ses.dispatch('select', { inputSource: is, frame: fr });
      if (n) ses.dispatch('selectend', { inputSource: is, frame: fr });
      return 'ok';
    },
    /** dispara el agarre derecho (squeeze — mesa, CHMP, agarres) */
    disparaSqueeze(n) {
      const ses = window.__ppXRSession;
      if (!ses) return 'sin sesión';
      const is = ses._inputSources[1];
      const fr = makeFrame(ses);
      ses.dispatch('squeezestart', { inputSource: is, frame: fr });
      if (n) ses.dispatch('squeezeend', { inputSource: is, frame: fr });
      return 'ok';
    },
    /** mando izq/der: [yaw, pitch] fijos o animación */
    mando(i, yaw, pitch) {
      if (yaw === undefined) { mando[i].animar = false; return [mando[i].yaw, mando[i].pitch]; }
      mando[i].animar = false;
      mando[i].yaw = yaw; mando[i].pitch = pitch;
      return 'ok';
    },
    animarMando(i, on) { mando[i].animar = !!on; return 'ok'; },
  };
})();

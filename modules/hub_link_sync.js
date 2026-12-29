/* =====================================================================
 * CRAZY PING PONG VR · VINCULACIÓN POR QR + SINCRONIZACIÓN HUB
 * Módulo externo aislado (public/modules/hub_link_sync.js).
 *
 * - Cero dependencias externas, cero impacto en PAL1 / física / FPS VR.
 * - Aislamiento multi-perfil: utiliza localStorage prefijado por perfil
 *   activo (pp1..pp5). Bloquea el perfil Invitado (ppinv).
 * - Nunca envía claves LOCAL_ONLY_KEYS ni borra progreso local.
 * - Expone window.__PP_HUB_LINK.
 * ===================================================================== */

const LINK_KEY = 'pp_hub_link_v1';
const PENDING_KEY = 'pp_hub_pending_v1';
const DEVICE_FP_KEY = 'pp_hub_dev_fp';

function hubOrigin() {
  try {
    if (typeof window !== 'undefined') {
      if (typeof window.PP_HUB_URL === 'string' && window.PP_HUB_URL.trim()) {
        return window.PP_HUB_URL.trim().replace(/\/+$/, '');
      }
      const loc = window.location;
      const host = (loc && loc.hostname) || '';
      const orig = (loc && loc.origin) || '';
      if (
        orig &&
        orig.startsWith('http') &&
        (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(host) || /(^|\.)crazypp\.kendra\.es$/i.test(host))
      ) {
        return orig.replace(/\/+$/, '');
      }
    }
  } catch { /* */ }
  return 'https://crazypp.kendra.es';
}

function safeGet(k) {
  try { return localStorage.getItem(k); } catch { return null; }
}

function safeSet(k, v) {
  try { localStorage.setItem(k, v); } catch { /* */ }
}

function safeRemove(k) {
  try { localStorage.removeItem(k); } catch { /* */ }
}

function safeJsonGet(k, fallback) {
  try {
    const raw = safeGet(k);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function randomId(prefix) {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    }
  } catch { /* */ }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function getDeviceInfo() {
  let fp = safeGet(DEVICE_FP_KEY);
  if (!fp || fp.length < 8) {
    fp = randomId('dev');
    safeSet(DEVICE_FP_KEY, fp);
  }
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  let kind = 'unknown';
  let label = 'CrazyPP Device';
  if (/Quest 3/i.test(ua)) { kind = 'quest3'; label = 'Meta Quest 3'; }
  else if (/Quest 2/i.test(ua)) { kind = 'quest2'; label = 'Meta Quest 2'; }
  else if (/Quest|OculusBrowser/i.test(ua)) { kind = 'quest3'; label = 'Meta Quest'; }
  else if (/Mobile|Android|iPhone/i.test(ua)) { kind = 'mobile'; label = 'Móvil'; }
  else if (ua) { kind = 'desktop'; label = 'Navegador PC'; }
  return { fp, kind, label };
}

function getActiveProfile() {
  try {
    const api = typeof window !== 'undefined' ? window.__PP_PERFILES : null;
    if (api && typeof api.actual === 'function') {
      const a = api.actual();
      if (a && a.id) return a;
    }
  } catch { /* */ }
  return { id: 'pp1', nombre: 'Jugador 1', invitado: false };
}

function getLegacyPid() {
  let pid = safeGet('pp_pid') || '';
  if (!pid || pid.length < 4) {
    pid = randomId('pid');
    safeSet('pp_pid', pid);
  }
  return pid.slice(0, 40);
}

function parseArrayKey(key) {
  try {
    const raw = safeGet(key);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function readLocalSnapshot(game) {
  const d = (game && game.stats && game.stats.data) || {};
  const compras = parseArrayKey('pp_compras');
  const poderes = parseArrayKey('pp_poderes');
  const paddleSkins = parseArrayKey('pp_pala_skins');
  const ach = d.ach && typeof d.ach === 'object' ? d.ach : {};
  const cleanAch = {};
  for (const [k, v] of Object.entries(ach)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      cleanAch[k.slice(0, 60)] = Math.round(v);
    } else if (v === true) {
      cleanAch[k.slice(0, 60)] = 1;
    }
  }
  return {
    monedas: Math.max(0, Math.round(Number(d.monedas) || 0)),
    xp: Math.max(0, Math.round(Number(d.xp) || 0)),
    elo: Math.max(100, Math.min(5000, Math.round(Number(d.elo) || 1000))),
    won: Math.max(0, Math.round(Number(d.won) || 0)),
    lost: Math.max(0, Math.round(Number(d.lost) || 0)),
    bestStreak: Math.max(0, Math.round(Number(d.bestStreak) || 0)),
    bestRally: Math.max(0, Math.round(Number(d.bestRally) || 0)),
    survBest: Math.max(0, Math.round(Number(d.survBest) || 0)),
    comboBest: Math.max(0, Math.round(Number(d.comboBest) || 0)),
    stars: Math.max(0, Math.round(Number((game && game._retosEstrellas && game._retosEstrellas()) || 0))),
    compras: compras.slice(0, 200),
    poderes: poderes.slice(0, 60),
    paddleSkinsUnlocked: paddleSkins.slice(0, 60),
    achievements: cleanAch,
    trophies: Array.isArray(d.trophies) ? d.trophies.filter((x) => typeof x === 'string').slice(0, 100) : [],
    equipped: {
      ...(game && game.mesaSkin ? { table: { value: String(game.mesaSkin).slice(0, 60), updatedAt: new Date().toISOString() } } : {}),
      ...(game && game.bolaSkin ? { ball: { value: String(game.bolaSkin).slice(0, 60), updatedAt: new Date().toISOString() } } : {}),
      ...(game && game.palaSkin ? { paddleSkin: { value: String(game.palaSkin).slice(0, 60), updatedAt: new Date().toISOString() } } : {}),
    },
  };
}

function readLinkState() {
  const st = safeJsonGet(LINK_KEY, null);
  if (!st || !st.deviceSyncToken || !st.linkId) return null;
  return st;
}

function saveLinkState(st) {
  safeSet(LINK_KEY, JSON.stringify(st));
}

function readPending() {
  const p = safeJsonGet(PENDING_KEY, null);
  return {
    ledgerEvents: Array.isArray(p && p.ledgerEvents) ? p.ledgerEvents : [],
    matchDeltas: Array.isArray(p && p.matchDeltas) ? p.matchDeltas : [],
  };
}

function savePending(p) {
  safeSet(PENDING_KEY, JSON.stringify({
    ledgerEvents: (p.ledgerEvents || []).slice(-80),
    matchDeltas: (p.matchDeltas || []).slice(-80),
  }));
}

function isEn() {
  try {
    return typeof window !== 'undefined' && typeof window.__TLang === 'function' && window.__TLang() === 'en';
  } catch {
    return false;
  }
}

function createHubLinkController() {
  let gameRef = null;
  let activeQr = null; // { challengeId, code, qrUrl, expiresAt, qrMatrix }
  let pollTimer = null;
  let tickTimer = null;
  let syncDebounce = null;
  let busy = false;
  let unlinkArm = false;
  let statusMsg = '';
  let statusKind = 'info'; // info | ok | err

  function redraw(game) {
    const g = game || gameRef;
    try { if (g && typeof g.drawMenu === 'function') g.drawMenu(); } catch { /* */ }
  }

  function beep(game, f1, f2) {
    const g = game || gameRef;
    try { if (g && g.audio && g.audio.playOsc) g.audio.playOsc(f1, f2, 0.08, 'sine', 0.14, 0); } catch { /* */ }
  }

  function clearQrTimers() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
  }

  function applyServerState(game, state) {
    const g = game || gameRef;
    if (!g || !g.stats || !g.stats.data || !state) return;
    const d = g.stats.data;
    if (typeof state.won === 'number') d.won = Math.max(d.won | 0, state.won);
    if (typeof state.lost === 'number') d.lost = Math.max(d.lost | 0, state.lost);
    if (typeof state.xp === 'number') d.xp = Math.max(d.xp | 0, state.xp);
    if (typeof state.bestStreak === 'number') d.bestStreak = Math.max(d.bestStreak | 0, state.bestStreak);
    if (typeof state.bestRally === 'number') d.bestRally = Math.max(d.bestRally | 0, state.bestRally);
    if (typeof state.survBest === 'number') d.survBest = Math.max(d.survBest | 0, state.survBest);
    if (typeof state.comboBest === 'number') d.comboBest = Math.max(d.comboBest | 0, state.comboBest);
    if (typeof state.coinsBalance === 'number' && state.coinsBalance >= 0) {
      d.monedas = Math.max(d.monedas | 0, state.coinsBalance);
    }
    if (state.achievements && typeof state.achievements === 'object') {
      if (!d.ach || typeof d.ach !== 'object') d.ach = {};
      for (const [k, v] of Object.entries(state.achievements)) {
        if (v) d.ach[k] = Math.max(Number(d.ach[k]) || 0, Number(v) || 1);
      }
    }
    try { if (typeof g.stats.save === 'function') g.stats.save(); } catch { /* */ }

    if (Array.isArray(state.compras) && state.compras.length > 0) {
      const merged = Array.from(new Set([...parseArrayKey('pp_compras'), ...state.compras]));
      safeSet('pp_compras', JSON.stringify(merged));
    }
    if (Array.isArray(state.poderes) && state.poderes.length > 0) {
      const merged = Array.from(new Set([...parseArrayKey('pp_poderes'), ...state.poderes]));
      safeSet('pp_poderes', JSON.stringify(merged));
    }
    if (Array.isArray(state.paddleSkinsUnlocked) && state.paddleSkinsUnlocked.length > 0) {
      const merged = Array.from(new Set([...parseArrayKey('pp_pala_skins'), ...state.paddleSkinsUnlocked]));
      safeSet('pp_pala_skins', JSON.stringify(merged));
    }
  }

  async function startQr(game) {
    const g = game || gameRef;
    gameRef = g;
    unlinkArm = false;
    const prof = getActiveProfile();
    if (prof.invitado || !/^pp[1-9]\d*$/.test(prof.id || '')) {
      statusKind = 'err';
      statusMsg = isEn()
        ? 'Guest profile cannot be linked. Switch to a local profile first.'
        : 'El perfil Invitado no se puede vincular. Cambia a un perfil local.';
      redraw(g);
      return { ok: false, error: 'guest_profile' };
    }
    if (busy) return { ok: false, error: 'busy' };

    clearQrTimers();
    busy = true;
    statusKind = 'info';
    statusMsg = isEn() ? 'Generating temporary QR code…' : 'Generando código QR temporal…';
    redraw(g);

    try {
      const dev = getDeviceInfo();
      const snap = readLocalSnapshot(g);
      const body = {
        deviceFingerprint: dev.fp,
        deviceKind: dev.kind,
        deviceLabel: dev.label,
        localSlotId: prof.id,
        legacyPid: getLegacyPid(),
        displayName: String(prof.nombre || prof.id).slice(0, 24),
        snapshotSummary: {
          monedas: snap.monedas,
          xp: snap.xp,
          elo: snap.elo,
          won: snap.won,
          lost: snap.lost,
          bestStreak: snap.bestStreak,
          bestRally: snap.bestRally,
          compras: snap.compras,
          poderes: snap.poderes,
          paddleSkinsUnlocked: snap.paddleSkinsUnlocked,
        },
      };

      const res = await fetch(`${hubOrigin()}/api/link/qr/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        statusKind = 'err';
        statusMsg = data.error || (isEn() ? 'Could not generate QR.' : 'No se pudo generar el QR.');
        busy = false;
        redraw(g);
        return { ok: false, error: statusMsg };
      }

      activeQr = {
        challengeId: data.challengeId,
        code: data.code,
        qrUrl: data.qrUrl,
        expiresAt: data.expiresAt,
        qrMatrix: data.qrMatrix || null,
      };
      statusKind = 'info';
      statusMsg = isEn()
        ? 'Scan with your phone or open crazypp.kendra.es/link'
        : 'Escanea con tu móvil o abre crazypp.kendra.es/link';
      busy = false;
      beep(g, 660, 880);
      redraw(g);

      pollTimer = setInterval(() => { void pollQrStatus(g); }, 2500);
      tickTimer = setInterval(() => {
        if (!activeQr) { clearQrTimers(); return; }
        if (Date.parse(activeQr.expiresAt) <= Date.now()) {
          clearQrTimers();
          activeQr = null;
          statusKind = 'err';
          statusMsg = isEn() ? 'QR code expired. Generate a new one.' : 'Código QR caducado. Genera uno nuevo.';
          redraw(g);
          return;
        }
        if (g && g.menuPage === 'hublink') redraw(g);
      }, 1000);

      return { ok: true, qr: activeQr };
    } catch {
      busy = false;
      statusKind = 'err';
      statusMsg = isEn()
        ? 'No connection to CrazyPP Hub. Local play remains unaffected.'
        : 'Sin conexión con CrazyPP Hub. Puedes seguir jugando en local.';
      redraw(g);
      return { ok: false, error: 'network' };
    }
  }

  async function pollQrStatus(game) {
    if (!activeQr) { clearQrTimers(); return; }
    const g = game || gameRef;
    try {
      const res = await fetch(
        `${hubOrigin()}/api/link/qr/status?challengeId=${encodeURIComponent(activeQr.challengeId)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data.status === 'confirmed' && data.deviceSyncToken) {
        clearQrTimers();
        const prof = getActiveProfile();
        const linkState = {
          linkId: data.linkId || randomId('lnk'),
          deviceSyncToken: data.deviceSyncToken,
          slotId: prof.id,
          linkedAt: new Date().toISOString(),
          lastSyncAt: null,
          syncSeq: 0,
          migratedInitial: false,
        };
        saveLinkState(linkState);
        try { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pp-club-changed')); } catch { /* */ }
        activeQr = null;
        statusKind = 'ok';
        statusMsg = isEn()
          ? 'Linked! Syncing local progress…'
          : '¡Vinculado! Sincronizando tu progreso…';
        beep(g, 587, 1046);
        redraw(g);
        await syncNow(g, { isInitialMigration: true });
      } else if (data.status === 'expired' || data.status === 'cancelled') {
        clearQrTimers();
        activeQr = null;
        statusKind = 'err';
        statusMsg = data.status === 'expired'
          ? (isEn() ? 'QR expired.' : 'El código QR ha caducado.')
          : (isEn() ? 'Linking cancelled.' : 'Vinculación cancelada.');
        redraw(g);
      }
    } catch {
      /* mantener polling silencioso si hay microcorte */
    }
  }

  async function cancelQr(game) {
    const g = game || gameRef;
    const chId = activeQr && activeQr.challengeId;
    clearQrTimers();
    activeQr = null;
    statusKind = 'info';
    statusMsg = isEn() ? 'Linking cancelled.' : 'Proceso cancelado.';
    redraw(g);
    if (chId) {
      try {
        await fetch(`${hubOrigin()}/api/link/qr/cancel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ challengeId: chId }),
        });
      } catch { /* */ }
    }
  }

  async function syncNow(game, opts = {}) {
    const g = game || gameRef;
    if (g) gameRef = g;
    const link = readLinkState();
    if (!link) return { ok: false, error: 'not_linked' };
    if (busy) return { ok: false, error: 'busy' };

    busy = true;
    if (!opts.silent) {
      statusKind = 'info';
      statusMsg = isEn() ? 'Syncing with CrazyPP Hub…' : 'Sincronizando con CrazyPP Hub…';
      redraw(g);
    }

    try {
      const snap = readLocalSnapshot(g);
      const pending = readPending();
      const ledgerEvents = [...pending.ledgerEvents];

      // Migración inicial idempotente del saldo local una sola vez
      if ((!link.migratedInitial || opts.isInitialMigration) && snap.monedas > 0) {
        ledgerEvents.unshift({
          idempotencyKey: `mig_${link.linkId}`,
          delta: snap.monedas,
          reason: 'migration_initial',
          createdAt: link.linkedAt || new Date().toISOString(),
        });
      }

      const payload = {
        clientSyncSeq: link.syncSeq || 0,
        ledgerEvents: ledgerEvents.slice(0, 100),
        matchDeltas: pending.matchDeltas.slice(0, 100),
        maxRecords: {
          bestStreak: snap.bestStreak,
          bestRally: snap.bestRally,
          survBest: snap.survBest,
          comboBest: snap.comboBest,
          stars: snap.stars,
        },
        sets: {
          compras: snap.compras,
          poderes: snap.poderes,
          paddleSkinsUnlocked: snap.paddleSkinsUnlocked,
          achievements: snap.achievements,
          trophies: snap.trophies,
        },
        equipped: snap.equipped,
      };

      const res = await fetch(`${hubOrigin()}/api/sync/push`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-sync-token': link.deviceSyncToken,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        // Token revocado desde el Hub: limpiar vínculo sin tocar progreso local
        safeRemove(LINK_KEY);
        busy = false;
        statusKind = 'err';
        statusMsg = isEn()
          ? 'Link revoked from Hub. Your local progress is safe.'
          : 'Vínculo revocado desde el Hub. Tu progreso local sigue intacto.';
        redraw(g);
        return { ok: false, revoked: true };
      }

      const data = await res.json();
      if (!res.ok || !data.ok) {
        busy = false;
        if (!opts.silent) {
          statusKind = 'err';
          statusMsg = data.error || (isEn() ? 'Sync failed.' : 'Error al sincronizar.');
          redraw(g);
        }
        return { ok: false, error: data.error || 'sync_error' };
      }

      // Vaciar cola sincronizada y aplicar estado reconciliado del servidor
      savePending({ ledgerEvents: [], matchDeltas: [] });
      applyServerState(g, data.state);
      saveLinkState({
        ...link,
        syncSeq: data.syncSeq || (link.syncSeq + 1),
        lastSyncAt: new Date().toISOString(),
        migratedInitial: true,
        lastCoins: data.coinsBalance,
      });
      try { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pp-club-changed')); } catch { /* */ }

      busy = false;
      statusKind = 'ok';
      statusMsg = isEn()
        ? `Synced (seq #${data.syncSeq}) · ${data.coinsBalance} coins`
        : `Sincronizado (#${data.syncSeq}) · ${data.coinsBalance} monedas`;
      if (!opts.silent) beep(g, 740, 988);
      redraw(g);
      return { ok: true, syncSeq: data.syncSeq, coinsBalance: data.coinsBalance };
    } catch {
      busy = false;
      if (!opts.silent) {
        statusKind = 'err';
        statusMsg = isEn()
          ? 'Offline: changes queued for next connection.'
          : 'Sin conexión: cambios guardados en cola offline.';
        redraw(g);
      }
      return { ok: false, offline: true };
    }
  }

  function onMatchRecorded(win, _difficulty, _modo, mon, xp) {
    const link = readLinkState();
    if (!link) return;
    const matchUuid = randomId('m');
    const pending = readPending();
    pending.matchDeltas.push({
      matchUuid,
      wonDelta: win ? 1 : 0,
      lostDelta: win ? 0 : 1,
      xpDelta: Math.max(0, Math.min(5000, Math.round(Number(xp) || 0))),
    });
    const coins = Math.max(0, Math.min(50000, Math.round(Number(mon) || 0)));
    if (coins > 0) {
      pending.ledgerEvents.push({
        idempotencyKey: `mr_${matchUuid}`,
        delta: coins,
        reason: 'match_reward',
        createdAt: new Date().toISOString(),
      });
    }
    savePending(pending);

    if (syncDebounce) clearTimeout(syncDebounce);
    syncDebounce = setTimeout(() => {
      void syncNow(gameRef, { silent: true });
    }, 450);
  }

  function unlink(game) {
    const g = game || gameRef;
    if (!unlinkArm) {
      unlinkArm = true;
      statusKind = 'info';
      statusMsg = isEn()
        ? 'Tap UNLINK again to confirm (local progress stays safe).'
        : 'Pulsa DESVINCULAR otra vez para confirmar (tu progreso local no se borra).';
      redraw(g);
      return { ok: false, armed: true };
    }
    unlinkArm = false;
    clearQrTimers();
    activeQr = null;
    safeRemove(LINK_KEY);
    safeRemove(PENDING_KEY);
    try { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pp-club-changed')); } catch { /* */ }
    statusKind = 'ok';
    statusMsg = isEn()
      ? 'Profile unlinked. Local progress preserved.'
      : 'Perfil desvinculado. Tu progreso local se mantiene intacto.';
    beep(g, 520, 390);
    redraw(g);
    return { ok: true, unlinked: true };
  }

  function onGameBoot(game) {
    gameRef = game;
    if (readLinkState()) {
      setTimeout(() => { void syncNow(game, { silent: true }); }, 3000);
    }
  }

  function handleAction(game, arg) {
    gameRef = game;
    if (arg === 'start') { void startQr(game); return; }
    if (arg === 'cancel') { void cancelQr(game); return; }
    if (arg === 'sync') { unlinkArm = false; void syncNow(game, { silent: false }); return; }
    if (arg === 'unlink') { unlink(game); return; }
  }

  function drawQrOnCanvas(c, qrMatrix, x, y, boxSize) {
    c.save();
    c.fillStyle = '#ffffff';
    c.fillRect(x, y, boxSize, boxSize);
    if (!qrMatrix || !qrMatrix.size || !Array.isArray(qrMatrix.rows)) {
      c.fillStyle = '#0f172a';
      c.font = '700 22px Outfit, system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('QR', x + boxSize / 2, y + boxSize / 2 + 8);
      c.restore();
      return;
    }
    const quiet = 3;
    const totalMods = qrMatrix.size + quiet * 2;
    const cell = boxSize / totalMods;
    c.fillStyle = '#050810';
    for (let r = 0; r < qrMatrix.size; r += 1) {
      const rowStr = qrMatrix.rows[r] || '';
      for (let col = 0; col < qrMatrix.size; col += 1) {
        if (rowStr.charCodeAt(col) === 49) { // '1'
          c.fillRect(
            Math.floor(x + (col + quiet) * cell),
            Math.floor(y + (r + quiet) * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }
    c.restore();
  }

  function drawMenuHubLink(game, rects) {
    gameRef = game;
    const c = game.menuCanvas.getContext('2d');
    const btn = game._menuBtn;
    game.drawMenuHeader(rects);
    game._menuMap = null;

    // Panel central del arco (idéntico a drawMenuPerfiles)
    const x0 = 1192;
    const W = 1312;
    const en = isEn();
    const prof = getActiveProfile();
    const link = readLinkState();
    const pending = readPending();

    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const panel = (px, py, pw, ph, stroke) => {
      if (game._vestRR) game._vestRR(c, px, py, pw, ph, 20);
      else c.beginPath(), c.rect(px, py, pw, ph);
      c.fillStyle = 'rgba(10,18,38,0.68)';
      c.fill();
      c.strokeStyle = stroke || 'rgba(53,224,255,0.28)';
      c.lineWidth = 2.5;
      c.stroke();
    };

    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';

    if (prof.invitado) {
      panel(x0, 230, W, 340, 'rgba(251,191,36,0.45)');
      c.fillStyle = '#ffd257';
      c.font = '800 38px Outfit, system-ui, sans-serif';
      c.fillText(en ? 'GUEST PROFILE ACTIVE' : 'PERFIL INVITADO ACTIVO', x0 + 48, 310);
      c.fillStyle = '#cbd5e1';
      c.font = '600 26px Outfit, system-ui, sans-serif';
      c.fillText(
        en
          ? 'Guest sessions are temporary and cannot be linked to CrazyPP Hub.'
          : 'El perfil Invitado es temporal y no se puede vincular a CrazyPP Hub.',
        x0 + 48,
        372
      );
      c.fillText(
        en
          ? 'Switch to a local profile (Player 1-5) in PROFILES to link via QR.'
          : 'Cambia a un perfil local (Jugador 1–5) en PERFILES para vincularlo.',
        x0 + 48,
        416
      );
      btn('page:perfiles', x0 + 48, 462, 460, 82, en ? 'OPEN PROFILES' : 'IR A PERFILES', false, undefined, undefined, 28);
      c.restore();
      return;
    }

    if (activeQr) {
      // Estado B: QR activo listo para escanear en Meta Quest
      panel(x0, 210, W, 720, 'rgba(53,224,255,0.55)');
      drawQrOnCanvas(c, activeQr.qrMatrix, x0 + 54, 268, 456);

      const rx = x0 + 556;
      c.fillStyle = '#35e0ff';
      c.font = '800 30px Outfit, system-ui, sans-serif';
      c.fillText(en ? 'SCAN WITH YOUR PHONE' : 'ESCANEA CON TU MÓVIL', rx, 310);

      c.fillStyle = '#94a3b8';
      c.font = '600 24px Outfit, system-ui, sans-serif';
      c.fillText(en ? 'Or open on any browser:' : 'O abre en cualquier navegador:', rx, 356);

      c.fillStyle = '#ffffff';
      c.font = '800 32px Outfit, system-ui, sans-serif';
      c.fillText('crazypp.kendra.es/link', rx, 404);

      c.fillStyle = '#94a3b8';
      c.font = '600 22px Outfit, system-ui, sans-serif';
      c.fillText(en ? 'TEMPORARY CODE:' : 'CÓDIGO TEMPORAL:', rx, 468);

      const rawCode = String(activeQr.code || '');
      const prettyCode = rawCode.includes('-') ? rawCode : rawCode.replace(/^(.{3})(.+)$/, '$1-$2');
      c.fillStyle = '#ffd257';
      c.font = '900 62px Outfit, system-ui, sans-serif';
      c.fillText(prettyCode, rx, 550);

      const remSec = Math.max(0, Math.round((Date.parse(activeQr.expiresAt) - Date.now()) / 1000));
      const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
      const ss = String(remSec % 60).padStart(2, '0');
      c.fillStyle = remSec < 60 ? '#fb7185' : '#8ce99a';
      c.font = '700 26px Outfit, system-ui, sans-serif';
      c.fillText((en ? 'Expires in ' : 'Caduca en ') + mm + ':' + ss, rx, 608);

      c.fillStyle = '#cbd5e1';
      c.font = '600 22px Outfit, system-ui, sans-serif';
      c.fillText(
        (en ? 'Local profile: ' : 'Perfil local: ') + `${prof.nombre || prof.id} (${prof.id})`,
        rx,
        662
      );
      c.fillText(
        en ? 'Confirm on your phone — VR syncs automatically.' : 'Confirma en tu móvil — el visor se sincroniza solo.',
        rx,
        702
      );

      btn('hublink:cancel', rx, 770, 380, 86, en ? 'CANCEL QR' : 'CANCELAR QR', false, 'surv', undefined, 28);
    } else if (link) {
      // Estado C: Perfil ya vinculado
      panel(x0, 215, W, 640, 'rgba(52,211,153,0.55)');
      c.fillStyle = '#34d399';
      c.font = '900 40px Outfit, system-ui, sans-serif';
      c.fillText(en ? '✓ LINKED TO CRAZYPP HUB' : '✓ VINCULADO A CRAZYPP HUB', x0 + 52, 298);

      c.fillStyle = '#ffffff';
      c.font = '700 28px Outfit, system-ui, sans-serif';
      c.fillText(
        (en ? 'Active profile: ' : 'Perfil activo: ') + `${prof.nombre || prof.id} (${prof.id})`,
        x0 + 52,
        366
      );

      c.fillStyle = '#cbd5e1';
      c.font = '600 25px Outfit, system-ui, sans-serif';
      const lastTxt = link.lastSyncAt
        ? new Date(link.lastSyncAt).toLocaleString(en ? 'en-US' : 'es-ES')
        : (en ? 'Pending' : 'Pendiente');
      c.fillText((en ? 'Last sync: ' : 'Última sincronización: ') + lastTxt, x0 + 52, 422);
      c.fillText(
        `Sync #${link.syncSeq || 0}  ·  ` +
          (en ? 'Offline queue: ' : 'Cola offline: ') +
          `${pending.matchDeltas.length} ` +
          (en ? 'matches' : 'partidas'),
        x0 + 52,
        472
      );
      c.fillStyle = '#94a3b8';
      c.font = '600 22px Outfit, system-ui, sans-serif';
      c.fillText(
        en
          ? 'Comfort, Hz, grips and audio stay strictly local to this headset.'
          : 'Confort, Hz, agarre y audio siguen siendo exclusivamente locales de este casco.',
        x0 + 52,
        534
      );

      btn(
        'hublink:sync',
        x0 + 52,
        602,
        520,
        94,
        busy ? (en ? 'SYNCING…' : 'SINCRONIZANDO…') : (en ? 'SYNC NOW' : 'SINCRONIZAR AHORA'),
        false,
        'green',
        undefined,
        30
      );
      btn(
        'hublink:unlink',
        x0 + 610,
        602,
        520,
        94,
        unlinkArm
          ? (en ? 'CONFIRM UNLINK' : 'CONFIRMAR DESVINCULAR')
          : (en ? 'UNLINK PROFILE' : 'DESVINCULAR PERFIL'),
        false,
        unlinkArm ? 'surv' : undefined,
        undefined,
        28
      );
    } else {
      // Estado A: No vinculado
      panel(x0, 215, W, 600, 'rgba(53,224,255,0.4)');
      c.fillStyle = '#ffd257';
      c.font = '900 40px Outfit, system-ui, sans-serif';
      c.fillText(en ? 'LINK YOUR CRAZYPP ACCOUNT' : 'VINCULA TU CUENTA CRAZYPP', x0 + 52, 298);

      c.fillStyle = '#e2e8f0';
      c.font = '600 27px Outfit, system-ui, sans-serif';
      c.fillText(
        (en ? 'Local profile: ' : 'Perfil local: ') + `${prof.nombre || prof.id} (${prof.id})`,
        x0 + 52,
        366
      );

      c.fillStyle = '#cbd5e1';
      c.font = '600 24px Outfit, system-ui, sans-serif';
      const lines = en
        ? [
            '• Sync your coins, XP, achievements and unlocks with CrazyPP Hub.',
            '• Access clubs, shared VR/Web chat and persistent rankings.',
            '• No passwords typed in VR: scan a single-use QR on your phone.',
            '• Optional and reversible: your local progress is never lost.',
          ]
        : [
            '• Sincroniza tus monedas, XP, logros y desbloqueos con CrazyPP Hub.',
            '• Accede a clubes, chat compartido VR/Web y rankings persistentes.',
            '• Sin escribir contraseñas en el visor: escanea un QR de un solo uso.',
            '• Voluntario y reversible: nunca pierdes tu progreso local.',
          ];
      lines.forEach((ln, i) => c.fillText(ln, x0 + 52, 434 + i * 44));

      btn(
        'hublink:start',
        x0 + 52,
        646,
        580,
        98,
        busy ? (en ? 'GENERATING QR…' : 'GENERANDO QR…') : (en ? 'GENERATE QR CODE' : 'GENERAR CÓDIGO QR'),
        false,
        'green',
        undefined,
        30
      );
    }

    if (statusMsg) {
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.fillStyle = statusKind === 'ok' ? '#34d399' : statusKind === 'err' ? '#fb7185' : '#7dd7ff';
      c.font = '700 24px Outfit, system-ui, sans-serif';
      c.fillText(statusMsg.slice(0, 96), x0 + 52, 995);
    }

    c.restore();
  }

  return {
    isLinked: () => !!readLinkState(),
    getLinkState: readLinkState,
    getPending: readPending,
    getActiveQr: () => activeQr,
    startQr,
    pollQrStatus,
    cancelQr,
    syncNow,
    unlink,
    onMatchRecorded,
    onGameBoot,
    handleAction,
    drawMenuHubLink,
  };
}

const controller = createHubLinkController();
if (typeof window !== 'undefined') {
  window.__PP_HUB_LINK = controller;
}

export { createHubLinkController, controller as default };

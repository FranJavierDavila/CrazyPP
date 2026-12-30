import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { buildIceServers, type ServerConfig } from './config.js';
import type { Metrics } from './metrics.js';
import type { RoomManager } from './rooms/roomManager.js';
import type { SocialService } from './social/socialService.js';
import type { ServerStore } from './store/store.js';
import type { TournamentService } from './tournament/service.js';

async function readJsonBody(req: IncomingMessage, maxBytes: number = 16384): Promise<Record<string, unknown> | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (c: Buffer) => {
      total += c.length;
      if (total > maxBytes) {
        req.destroy();
        resolve(null);
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null);
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

function checkAdmin(req: IncomingMessage, cfg: ServerConfig): boolean {
  if (!cfg.adminToken) return false;
  const auth = req.headers.authorization || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const hdr = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
  return bearer === cfg.adminToken || hdr === cfg.adminToken;
}

export function createHttpServer(
  cfg: ServerConfig,
  metrics: Metrics,
  roomManager: RoomManager,
  isReady: () => boolean,
  store?: ServerStore,
  tournaments?: TournamentService,
  social?: SocialService,
): http.Server {
  const sendJson = (res: ServerResponse, status: number, body: unknown) => {
    const json = JSON.stringify(body);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
    });
    res.end(json);
  };

  const applyCors = (req: IncomingMessage, res: ServerResponse): boolean => {
    const origin = req.headers.origin;
    if (origin) {
      if (cfg.allowedOrigins.length === 0 || cfg.allowedOrigins.includes('*') || cfg.allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Token, X-Tok');
      }
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return true;
    }
    return false;
  };

  return http.createServer(async (req, res) => {
    if (applyCors(req, res)) return;
    const url = new URL(req.url || '/', 'http://localhost');

    if (req.method === 'GET' && url.pathname === '/healthz') {
      sendJson(res, 200, { ok: true, status: 'alive' });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/readyz') {
      const storeOk = store ? await store.ping() : true;
      const ready = isReady() && storeOk;
      sendJson(res, ready ? 200 : 503, { ok: ready, status: ready ? 'ready' : 'not_ready', store: storeOk });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/metrics') {
      if (url.searchParams.get('format') === 'prom') {
        res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' });
        res.end(metrics.toPrometheus());
        return;
      }
      sendJson(res, 200, metrics.snapshot());
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/ice') {
      sendJson(res, 200, { iceServers: buildIceServers(cfg) });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/rooms') {
      sendJson(res, 200, { rooms: roomManager.listPublicRooms() });
      return;
    }

    // Endpoints sociales (presencia + buzón de invitaciones)
    if (social) {
      if (url.pathname === '/api/presencia') {
        if (req.method === 'POST') {
          const body = await readJsonBody(req, 4096);
          const out = social.heartbeat(body);
          sendJson(res, out.status, out.body);
          return;
        }
        if (req.method === 'GET') {
          const out = social.getPresence(url.searchParams.get('lista') !== null);
          sendJson(res, out.status, out.body);
          return;
        }
        sendJson(res, 405, { ok: false, error: 'método no soportado en /api/presencia' });
        return;
      }
      if (url.pathname === '/api/invita') {
        if (req.method === 'POST') {
          const body = await readJsonBody(req, 4096);
          const out = social.createInvite(body);
          sendJson(res, out.status, out.body);
          return;
        }
        if (req.method === 'GET') {
          const out = social.getInvites(url.searchParams.get('pid') || '');
          sendJson(res, out.status, out.body);
          return;
        }
        if (req.method === 'DELETE') {
          const id = parseInt(url.searchParams.get('id') || '0', 10) || 0;
          const out = social.deleteInvites(url.searchParams.get('pid') || '', id);
          sendJson(res, out.status, out.body);
          return;
        }
        sendJson(res, 405, { ok: false, error: 'método no soportado en /api/invita' });
        return;
      }
    }

    // Endpoints de torneos
    if (tournaments) {
      if (req.method === 'GET' && url.pathname === '/api/tournaments') {
        sendJson(res, 200, { tournaments: await tournaments.listTournaments() });
        return;
      }
      if (req.method === 'POST' && url.pathname === '/api/tournaments') {
        if (!checkAdmin(req, cfg)) { sendJson(res, 401, { error: 'unauthorized' }); return; }
        const body = await readJsonBody(req);
        if (!body || typeof body.name !== 'string') { sendJson(res, 400, { error: 'bad_request' }); return; }
        const format = body.format === 'round_robin' ? 'round_robin' : 'single_elim';
        const created = await tournaments.createTournament(body.name, format);
        sendJson(res, 201, created);
        return;
      }
      const mId = url.pathname.match(/^\/api\/tournaments\/([a-zA-Z0-9_-]+)$/);
      if (req.method === 'GET' && mId) {
        const t = await tournaments.getTournament(mId[1]);
        if (!t) { sendJson(res, 404, { error: 'not_found' }); return; }
        sendJson(res, 200, t);
        return;
      }
      const mJoin = url.pathname.match(/^\/api\/tournaments\/([a-zA-Z0-9_-]+)\/join$/);
      if (req.method === 'POST' && mJoin) {
        const body = await readJsonBody(req);
        if (!body || typeof body.playerId !== 'string') { sendJson(res, 400, { error: 'bad_request' }); return; }
        const updated = await tournaments.registerParticipant(mJoin[1], body.playerId);
        if (!updated) { sendJson(res, 404, { error: 'not_found_or_closed' }); return; }
        sendJson(res, 200, updated);
        return;
      }
      const mStart = url.pathname.match(/^\/api\/tournaments\/([a-zA-Z0-9_-]+)\/start$/);
      if (req.method === 'POST' && mStart) {
        if (!checkAdmin(req, cfg)) { sendJson(res, 401, { error: 'unauthorized' }); return; }
        const updated = await tournaments.startTournament(mStart[1]);
        if (!updated) { sendJson(res, 400, { error: 'cannot_start' }); return; }
        sendJson(res, 200, updated);
        return;
      }
      const mRes = url.pathname.match(/^\/api\/tournaments\/([a-zA-Z0-9_-]+)\/matches\/([a-zA-Z0-9_-]+)\/result$/);
      if (req.method === 'POST' && mRes) {
        if (!checkAdmin(req, cfg)) { sendJson(res, 401, { error: 'unauthorized' }); return; }
        const body = await readJsonBody(req);
        if (!body || typeof body.winner !== 'string') { sendJson(res, 400, { error: 'bad_request' }); return; }
        const updated = await tournaments.reportMatchResult(
          mRes[1],
          mRes[2],
          body.winner,
          Number(body.scoreA || 0),
          Number(body.scoreB || 0),
        );
        if (!updated) { sendJson(res, 404, { error: 'not_found' }); return; }
        sendJson(res, 200, updated);
        return;
      }
    }

    sendJson(res, 404, { error: 'not_found' });
  });
}

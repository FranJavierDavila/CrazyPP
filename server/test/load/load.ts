import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLegacy } from '../../../shared/src/legacy.js';
import { LoadBot } from './bot.js';

function argVal(name: string, def: string): string {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1];
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (eq) return eq.split('=')[1];
  return def;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return Math.round(sorted[idx] * 1000) / 1000;
}

async function waitForReady(httpBase: string, timeoutMs: number = 45000): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(`${httpBase}/readyz`);
      if (r.ok) return;
    } catch { /* */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timeout esperando /readyz del servidor');
}

async function main() {
  const rooms4 = Number(argVal('rooms4', '25'));
  const rooms10 = Number(argVal('rooms10', '10'));
  const durationS = Number(argVal('duration', '30'));
  const hz = Number(argVal('hz', '60'));
  const maxRttP99 = Number(argVal('max-rtt-p99', '25'));
  const maxTickP99 = Number(argVal('max-tick-p99', '6'));
  const externalUrl = argVal('url', '');

  const here = path.dirname(fileURLToPath(import.meta.url));
  const serverDir = path.resolve(here, '..', '..');
  const repoRoot = path.resolve(serverDir, '..');

  let child: ChildProcess | null = null;
  let port = 2599;
  let wsUrl = externalUrl;
  let httpBase = '';

  if (!wsUrl) {
    const entryJs = path.join(serverDir, 'dist', 'server', 'src', 'index.js');
    child = spawn(process.execPath, ['--enable-source-maps', entryJs], {
      cwd: serverDir,
      env: {
        ...process.env,
        HOST: '127.0.0.1',
        PORT: String(port),
        LEGACY_ROOT: repoRoot,
        TICK_RATE: '120',
        NET_SEND_HZ: String(hz),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stderr?.on('data', (d) => process.stderr.write(d));
    httpBase = `http://127.0.0.1:${port}`;
    wsUrl = `ws://127.0.0.1:${port}/ws`;
    await waitForReady(httpBase);
  } else {
    const u = new URL(wsUrl);
    httpBase = `${u.protocol === 'wss:' ? 'https:' : 'http:'}//${u.host}`;
  }

  const legacy = await loadLegacy({ root: repoRoot });
  const bots: LoadBot[] = [];

  try {
    console.log(`Iniciando prueba de carga: ${rooms4} salas 2v2 (4 cli) + ${rooms10} salas equipo (10 cli) = ${rooms4 * 4 + rooms10 * 10} bots a ${hz} Hz durante ${durationS} s`);

    const spawnRoom = async (mode: '2v2' | 'team', size: number, idx: number) => {
      const creator = new LoadBot(wsUrl, `${mode}-${idx}-0`, legacy.PPNET, legacy.DIMS.tableTopY);
      bots.push(creator);
      await creator.connect();
      const code = await creator.createRoom(mode);

      const joiners: LoadBot[] = [];
      for (let j = 1; j < size; j++) {
        const b = new LoadBot(wsUrl, `${mode}-${idx}-${j}`, legacy.PPNET, legacy.DIMS.tableTopY);
        bots.push(b);
        joiners.push(b);
      }
      await Promise.all(joiners.map((b) => b.connect()));
      for (const b of joiners) b.joinRoom(code);
    };

    // Lanzamos en lotes para no saturar el handshake inicial
    for (let i = 0; i < rooms4; i++) {
      await spawnRoom('2v2', 4, i);
    }
    for (let i = 0; i < rooms10; i++) {
      await spawnRoom('team', 10, i);
    }

    await new Promise((r) => setTimeout(r, 800));
    for (const b of bots) {
      b.startTraffic(hz);
    }

    const metricSnapshots: any[] = [];
    for (let s = 0; s < durationS; s++) {
      await new Promise((r) => setTimeout(r, 1000));
      try {
        const r = await fetch(`${httpBase}/metrics`);
        if (r.ok) metricSnapshots.push(await r.json());
      } catch { /* */ }
    }

    for (const b of bots) b.close();

    const allRtts: number[] = [];
    let sent = 0;
    let recv = 0;
    let gaps = 0;
    for (const b of bots) {
      for (const v of b.stats.rttsMs) allRtts.push(v);
      sent += b.stats.packetsSent;
      recv += b.stats.packetsRecv;
      gaps += b.stats.seqGaps;
    }
    allRtts.sort((a, b) => a - b);

    const avgRtt = allRtts.length
      ? Math.round((allRtts.reduce((a, b) => a + b, 0) / allRtts.length) * 1000) / 1000
      : 0;
    const p50 = percentile(allRtts, 0.5);
    const p95 = percentile(allRtts, 0.95);
    const p99 = percentile(allRtts, 0.99);
    const maxRtt = allRtts.length ? Math.round(allRtts[allRtts.length - 1] * 1000) / 1000 : 0;

    const lastMet = metricSnapshots[metricSnapshots.length - 1] || {};
    const maxCpu = metricSnapshots.reduce((m, s) => Math.max(m, s.cpuPct || 0), 0);
    const maxRss = metricSnapshots.reduce((m, s) => Math.max(m, s.rssMb || 0), 0);
    const tickP99 = lastMet.tickMs?.p99 ?? 0;
    const eldP99 = lastMet.eventLoopLagP99Ms ?? 0;

    const report = {
      timestamp: new Date().toISOString(),
      config: { rooms4, rooms10, totalBots: bots.length, durationS, hz },
      network: { packetsSent: sent, packetsRecv: recv, seqGaps: gaps, rttSamples: allRtts.length, avgRttMs: avgRtt, p50Ms: p50, p95Ms: p95, p99Ms: p99, maxRttMs: maxRtt },
      server: { maxCpuPct: maxCpu, maxRssMb: maxRss, tickP99Ms: tickP99, eventLoopLagP99Ms: eldP99, bytesOutTotal: lastMet.bytesOut ?? 0 },
    };

    console.table({
      'Bots totales': bots.length,
      'Paquetes enviados': sent,
      'Paquetes recibidos': recv,
      'Huecos seq': gaps,
      'RTT medio (ms)': avgRtt,
      'RTT p50 (ms)': p50,
      'RTT p95 (ms)': p95,
      'RTT p99 (ms)': p99,
      'RTT máx (ms)': maxRtt,
      'CPU máx (%)': maxCpu,
      'RSS máx (MB)': maxRss,
      'Tick p99 (ms)': tickP99,
      'EventLoop p99 (ms)': eldP99,
    });

    const reportsDir = path.join(serverDir, 'test', 'reports');
    mkdirSync(reportsDir, { recursive: true });
    const reportPath = path.join(reportsDir, `load-${Date.now()}.json`);
    writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log('Reporte guardado en:', reportPath);

    if (p99 > maxRttP99 || tickP99 > maxTickP99) {
      console.error(`Umbral superado: RTT p99=${p99} (max ${maxRttP99}), Tick p99=${tickP99} (max ${maxTickP99})`);
      process.exitCode = 1;
    }
  } finally {
    for (const b of bots) b.close();
    if (child) {
      child.kill('SIGTERM');
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

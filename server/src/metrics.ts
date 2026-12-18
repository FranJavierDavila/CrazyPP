import { monitorEventLoopDelay, type IntervalHistogram } from 'node:perf_hooks';

export class Metrics {
  wsConnections = 0;
  rtcConnections = 0;
  roomsActive = 0;
  sessionsActive = 0;
  packetsIn = 0;
  packetsOut = 0;
  bytesIn = 0;
  bytesOut = 0;
  hitsAccepted = 0;
  hitsRejected = 0;
  resyncsSent = 0;

  private readonly tickSamples: number[] = [];
  private readonly maxSamples = 600;
  private readonly eld: IntervalHistogram;
  private lastCpu = process.cpuUsage();
  private lastCpuTs = performance.now();
  private lastCpuPct = 0;
  private startedAt = Date.now();

  constructor() {
    this.eld = monitorEventLoopDelay({ resolution: 10 });
    this.eld.enable();
  }

  recordTickMs(ms: number): void {
    this.tickSamples.push(ms);
    if (this.tickSamples.length > this.maxSamples) {
      this.tickSamples.shift();
    }
  }

  sampleCpuPct(): number {
    const now = performance.now();
    const dtMs = now - this.lastCpuTs;
    if (dtMs >= 500) {
      const usage = process.cpuUsage(this.lastCpu);
      const totalUs = usage.user + usage.system;
      this.lastCpuPct = Math.round(((totalUs / 1000) / dtMs) * 1000) / 10;
      this.lastCpu = process.cpuUsage();
      this.lastCpuTs = now;
    }
    return this.lastCpuPct;
  }

  private tickPercentiles(): { avg: number; p95: number; p99: number; max: number } {
    if (this.tickSamples.length === 0) {
      return { avg: 0, p95: 0, p99: 0, max: 0 };
    }
    const sorted = [...this.tickSamples].sort((a, b) => a - b);
    const sum = sorted.reduce((acc, v) => acc + v, 0);
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
    return {
      avg: Math.round((sum / sorted.length) * 1000) / 1000,
      p95: Math.round(p95 * 1000) / 1000,
      p99: Math.round(p99 * 1000) / 1000,
      max: Math.round(sorted[sorted.length - 1] * 1000) / 1000,
    };
  }

  snapshot() {
    const mem = process.memoryUsage();
    const tick = this.tickPercentiles();
    const eldP99Ms = Math.round((this.eld.percentile(99) / 1e6) * 1000) / 1000;
    return {
      uptimeS: Math.round((Date.now() - this.startedAt) / 1000),
      wsConnections: this.wsConnections,
      rtcConnections: this.rtcConnections,
      roomsActive: this.roomsActive,
      sessionsActive: this.sessionsActive,
      packetsIn: this.packetsIn,
      packetsOut: this.packetsOut,
      bytesIn: this.bytesIn,
      bytesOut: this.bytesOut,
      hitsAccepted: this.hitsAccepted,
      hitsRejected: this.hitsRejected,
      resyncsSent: this.resyncsSent,
      cpuPct: this.sampleCpuPct(),
      rssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
      heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
      tickMs: tick,
      eventLoopLagP99Ms: eldP99Ms,
    };
  }

  toPrometheus(): string {
    const s = this.snapshot();
    return [
      `crazypp_ws_connections ${s.wsConnections}`,
      `crazypp_rtc_connections ${s.rtcConnections}`,
      `crazypp_rooms_active ${s.roomsActive}`,
      `crazypp_sessions_active ${s.sessionsActive}`,
      `crazypp_packets_in_total ${s.packetsIn}`,
      `crazypp_packets_out_total ${s.packetsOut}`,
      `crazypp_bytes_in_total ${s.bytesIn}`,
      `crazypp_bytes_out_total ${s.bytesOut}`,
      `crazypp_hits_accepted_total ${s.hitsAccepted}`,
      `crazypp_hits_rejected_total ${s.hitsRejected}`,
      `crazypp_resyncs_sent_total ${s.resyncsSent}`,
      `crazypp_cpu_percent ${s.cpuPct}`,
      `crazypp_memory_rss_mb ${s.rssMb}`,
      `crazypp_memory_heap_used_mb ${s.heapUsedMb}`,
      `crazypp_tick_duration_avg_ms ${s.tickMs.avg}`,
      `crazypp_tick_duration_p99_ms ${s.tickMs.p99}`,
      `crazypp_event_loop_lag_p99_ms ${s.eventLoopLagP99Ms}`,
    ].join('\n') + '\n';
  }

  close(): void {
    this.eld.disable();
  }
}

export interface ServerMetricsSnapshot {
  reachable: boolean;
  sourceUrl: string;
  fetchedAt: string;
  error?: string;
  wsConnections: number;
  rtcConnections: number;
  roomsActive: number;
  sessionsActive: number;
  packetsIn: number;
  packetsOut: number;
  bytesIn: number;
  bytesOut: number;
  hitsAccepted: number;
  hitsRejected: number;
  resyncsSent: number;
  cpuPct: number;
  rssMb: number;
  heapUsedMb: number;
  tickAvgMs: number;
  tickP99Ms: number;
  eventLoopLagP99Ms: number;
}

const METRIC_MAP: Record<string, keyof Omit<ServerMetricsSnapshot, "reachable" | "sourceUrl" | "fetchedAt" | "error">> = {
  crazypp_ws_connections: "wsConnections",
  crazypp_rtc_connections: "rtcConnections",
  crazypp_rooms_active: "roomsActive",
  crazypp_sessions_active: "sessionsActive",
  crazypp_packets_in_total: "packetsIn",
  crazypp_packets_out_total: "packetsOut",
  crazypp_bytes_in_total: "bytesIn",
  crazypp_bytes_out_total: "bytesOut",
  crazypp_hits_accepted_total: "hitsAccepted",
  crazypp_hits_rejected_total: "hitsRejected",
  crazypp_resyncs_sent_total: "resyncsSent",
  crazypp_cpu_percent: "cpuPct",
  crazypp_memory_rss_mb: "rssMb",
  crazypp_memory_heap_used_mb: "heapUsedMb",
  crazypp_tick_duration_avg_ms: "tickAvgMs",
  crazypp_tick_duration_p99_ms: "tickP99Ms",
  crazypp_event_loop_lag_p99_ms: "eventLoopLagP99Ms",
};

function emptyMetrics(sourceUrl: string, error?: string): ServerMetricsSnapshot {
  return {
    reachable: false,
    sourceUrl,
    fetchedAt: new Date().toISOString(),
    error,
    wsConnections: 0,
    rtcConnections: 0,
    roomsActive: 0,
    sessionsActive: 0,
    packetsIn: 0,
    packetsOut: 0,
    bytesIn: 0,
    bytesOut: 0,
    hitsAccepted: 0,
    hitsRejected: 0,
    resyncsSent: 0,
    cpuPct: 0,
    rssMb: 0,
    heapUsedMb: 0,
    tickAvgMs: 0,
    tickP99Ms: 0,
    eventLoopLagP99Ms: 0,
  };
}

/**
 * Parsea la salida de texto plano Prometheus generada por `CrazyPP/server/src/metrics.ts`.
 */
export function parsePrometheusMetrics(text: string, sourceUrl = ""): ServerMetricsSnapshot {
  const snap: ServerMetricsSnapshot = {
    ...emptyMetrics(sourceUrl),
    reachable: true,
  };

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) continue;
    const key = METRIC_MAP[parts[0]];
    if (!key) continue;
    const val = Number(parts[1]);
    if (Number.isFinite(val)) {
      snap[key] = val;
    }
  }

  return snap;
}

async function tryFetchUrl(url: string, timeoutMs = 1500): Promise<ServerMetricsSnapshot> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) {
      return emptyMetrics(url, `HTTP ${res.status}`);
    }
    const text = await res.text();
    return parsePrometheusMetrics(text, url);
  } catch (err) {
    return emptyMetrics(url, err instanceof Error ? err.message : "unreachable");
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchServerMetrics(): Promise<ServerMetricsSnapshot> {
  const configured = process.env.GAME_SERVER_METRICS_URL?.trim();
  const candidates = configured
    ? [configured]
    : ["http://crazypp-server:2567/metrics", "http://127.0.0.1:2567/metrics"];

  let last = emptyMetrics(candidates[0], "unreachable");
  for (const url of candidates) {
    const res = await tryFetchUrl(url, 1500);
    if (res.reachable) return res;
    last = res;
  }
  return last;
}

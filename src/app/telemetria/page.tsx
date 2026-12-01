"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * CRAZY PING PONG · PANEL DE TELEMETRÍA (ronda 6 · roadmap P1 · ronda 8 doble fuente)
 * Vista en vivo del receptor LOCAL (/api/telemetria) y del WORKER DE PRODUCCIÓN
 * (D1 en Cloudflare, ronda 8) con la clave del dueño. Misma estética que el hub
 * de descargas. Anónima por diseño: sólo contadores, sids aleatorios y FPS —
 * sin IP, sin user-agent, sin contenido de partida.
 */

type Ev = Record<string, unknown> & { e?: string; sid?: string; t?: number; _rec?: number };

type Resumen = {
  ok: boolean;
  ts: number;
  total: number;
  sesionesUnicas: number;
  arranques24h: number;
  porEvento: Record<string, number>;
  sesiones: { sid: string; primero: number; ultimo: number; n: number }[];
  fps: { medio: number | null; muestras: number };
  erroresTop: [string, number][];
  champRank: Record<string, { partidas: number; victorias: number; mejor: number; estrellas: number }>;
  ultimos: Ev[];
  // ronda 9 (análisis de venta) — opcionales: tolera receptores anteriores
  duraciones?: { media: number | null; max: number | null; n: number };
  vrDuracion?: { media: number | null; max: number | null; n: number };
  porDia?: { dia: string; eventos: number; boots: number; sesiones: number }[];
  versiones?: { v: string; eventos: number; sesiones: number }[];
  // ronda 11 — embudo por campeonato (stage/champion con id desde 3.6.8-SDK6)
  porCampeonato?: Record<string, { stage?: number; champion?: number }>;
  // ronda 14 — sesiones VR: ciclos vr_start → vr_ping* → vr_end por sid
  sesionesVR?: Array<{
    sid: string; v: string; inicio: number; dur: number | null;
    durReal: boolean; estado: string; fps: number | null;
    fpsMin: number | null; fpsMax: number | null; pings: number;
    curva: Array<{ m: number; fps: number }>;
  }>;
  almacen: string;
};

const WORKER_DEF = "https://crazypp-tele.escala3dcorreoia.workers.dev/api/tele";

const hhmm = (t: number) =>
  t ? new Date(t).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";

const fmt = (n: number) => n.toLocaleString("es-ES");

/** segundos → texto humano: 4996 → «1h 23m» · 450 → «7m 30s» · 45 → «45s» */
const durTxt = (s: number | null | undefined) =>
  s == null
    ? "—"
    : s < 60
      ? `${s}s`
      : s < 3600
        ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`
        : `${Math.floor(s / 3600)}h ${Math.round((s % 3600) / 60)}m`;

/** ronda 14 · sparkline SVG de la curva de fps del vr_ping (eje 30-90 fps;
 *  la línea punteada marca los 72 de confort). Vacío → guion. */
const Spark = ({ c }: { c: Array<{ m: number; fps: number }> }) => {
  if (!c || c.length === 0) return <span className="text-xs text-slate-600">—</span>;
  const maxM = Math.max(...c.map((p) => p.m), 1);
  const y = (f: number) => 22 - Math.max(0, Math.min(1, (f - 30) / 60)) * 20;
  const pts = c.map((p) => `${((p.m / maxM) * 96 + 2).toFixed(1)},${y(p.fps).toFixed(1)}`).join(" ");
  const last = c[c.length - 1];
  return (
    <svg viewBox="0 0 100 24" className="h-6 w-24" aria-hidden>
      <line x1="2" y1={y(72).toFixed(1)} x2="98" y2={y(72).toFixed(1)} stroke="#334155" strokeWidth="0.5" strokeDasharray="2 2" />
      <polyline points={pts} fill="none" stroke="#38bdf8" strokeWidth="1.5" />
      <circle cx={((last.m / maxM) * 96 + 2).toFixed(1)} cy={y(last.fps).toFixed(1)} r="1.8" fill="#38bdf8" />
    </svg>
  );
};

/** ronda 14 · fold de SESIONES VR desde eventos crudos (misma lógica que el
 *  worker/route): cada vr_start abre ciclo; vr_end lo cierra; el último
 *  vr_ping lo fecha (interrumpida). Devuelve las últimas 12, reciente 1.ª. */
const foldVR = (evs: Ev[]): NonNullable<Resumen["sesionesVR"]> => {
  const out: NonNullable<Resumen["sesionesVR"]> = [];
  let act: NonNullable<Resumen["sesionesVR"]>[number] | null = null;
  for (const e of evs) {
    const k = String(e.e ?? "");
    const t = typeof e.t === "number" ? (e.t as number) : 0;
    if (k === "vr_start") {
      act = {
        sid: String(e.sid ?? "-"), v: String(e.v ?? "-"), inicio: t,
        dur: null, durReal: false, estado: "abierta",
        fps: null, fpsMin: null, fpsMax: null, pings: 0, curva: [],
      };
      out.push(act);
    } else if (!act) {
      continue; // vr_end/vr_ping huérfanos: fuera
    } else if (k === "vr_end") {
      act.estado = "cerrada";
      act.durReal = true;
      if (typeof e.dur === "number") act.dur = e.dur as number;
      if (typeof e.fps === "number") act.fps = e.fps as number;
      if (typeof e.fpsMin === "number") act.fpsMin = e.fpsMin as number;
      if (typeof e.fpsMax === "number") act.fpsMax = e.fpsMax as number;
    } else if (k === "vr_ping") {
      act.pings++;
      if (act.estado !== "cerrada") act.estado = "interrumpida";
      if (typeof e.dur === "number") act.dur = e.dur as number;
      if (typeof e.fps === "number" && act.curva.length < 24)
        act.curva.push({
          m: (e.t as number) > act.inicio ? Math.round(((e.t as number) - act.inicio) / 60000) : 0,
          fps: e.fps as number,
        });
    }
  }
  return out.slice(-12).reverse();
};

export default function Telemetria() {
  const [r, setR] = useState<Resumen | null>(null);
  const [err, setErr] = useState<string>("");
  const [pausa, setPausa] = useState(false);
  const [filtro, setFiltro] = useState("");
  const [fuente, setFuente] = useState<"local" | "prod">("local");
  const [prodUrl, setProdUrl] = useState(WORKER_DEF);
  const [prodClave, setProdClave] = useState("");
  // r128 · F1 (auditoría r120): el receptor LOCAL también protege sus
  // lecturas cuando el servidor de desarrollo tiene TELE_CLAVE en el entorno
  const [localClave, setLocalClave] = useState("");

  // preferencias persistidas (solo en el cliente: el SSR arranca en local)
  useEffect(() => {
    try {
      const f = localStorage.getItem("pp_tele_fuente");
      if (f === "prod" || f === "local") setFuente(f);
      else {
        // r184 · si el dueño ya guardó la clave del worker, el panel ARRANCA
        // EN PRODUCCIÓN: sus partidas reales (web/casco) llegan al worker (D1)
        // y el receptor local sólo ve los arranques contra localhost:3000 —
        // abrir en «Local» parecía «la telemetría no funciona».
        if (localStorage.getItem("pp_tele_prod_clave")) setFuente("prod");
      }
      const u = localStorage.getItem("pp_tele_prod_url");
      if (u) setProdUrl(u);
      const c = localStorage.getItem("pp_tele_prod_clave");
      if (c) setProdClave(c);
      const cl = localStorage.getItem("pp_tele_local_clave");
      if (cl) setLocalClave(cl);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("pp_tele_fuente", fuente);
      localStorage.setItem("pp_tele_prod_url", prodUrl);
      localStorage.setItem("pp_tele_prod_clave", prodClave);
      localStorage.setItem("pp_tele_local_clave", localClave);
    } catch {}
  }, [fuente, prodUrl, prodClave]);

  const carga = useCallback(async () => {
    try {
      const esProd = fuente === "prod";
      const base = esProd ? prodUrl.trim() : "/api/telemetria";
      if (esProd && !prodClave.trim()) {
        setR(null);
        setErr("Producción: escribe la CLAVE del worker para leer (se guarda solo en este navegador)");
        return;
      }
      const p = new URLSearchParams({ resumen: "1" });
      if (filtro.trim()) p.set("sid", filtro.trim());
      // r143 · la CLAVE viaja por CABECERA (X-Clave): en la query quedaba
      // en los logs de acceso de Cloudflare en CADA auto-refresco de 10 s
      const clavePanel = esProd ? prodClave.trim() : localClave.trim();
      if (clavePanel) p.set("k", "1");   // compat worker viejo (sin efecto)
      const res = await fetch(`${base}?${p}`, {
        cache: "no-store",
        headers: clavePanel ? { "X-Clave": clavePanel } : undefined,
      });
      const texto = await res.text();
      if (!res.ok) {
        throw new Error(
          res.status === 403
            ? "clave incorrecta o sin CLAVE en el worker (HTTP 403)"
            : `HTTP ${res.status}: ${texto.slice(0, 120)}`
        );
      }
      const j = JSON.parse(texto) as Resumen;
      if (!j.ok) throw new Error("ok=false");
      if (!j.sesionesVR) {
        // worker/receptor sin la ronda 14: fold local desde los crudos
        // (tolerante — cuando el worker se actualice, su sesionesVR manda)
        try {
          const p2 = new URLSearchParams({ eventos: "500" });
          if (filtro.trim()) p2.set("sid", filtro.trim());
          const claveFold = esProd ? prodClave.trim() : localClave.trim();
          const r2 = await fetch(`${esProd ? prodUrl.trim() : "/api/telemetria"}?${p2}`, {
            headers: claveFold ? { "X-Clave": claveFold } : undefined,   // r143
          });
          if (r2.ok) {
            const j2 = await r2.json();
            if (Array.isArray(j2.eventos)) j.sesionesVR = foldVR(j2.eventos as Ev[]);
          }
        } catch { /* tolerante: el panel sigue sin sesionesVR */ }
      }
      setR(j);
      setErr("");
    } catch (e) {
      setErr(String((e as Error).message || e));
    }
  }, [filtro, fuente, prodUrl, prodClave, localClave]);

  useEffect(() => {
    carga();
    if (pausa) return;
    const iv = setInterval(carga, 10000);
    return () => clearInterval(iv);
  }, [carga, pausa]);

  const purga = async () => {
    const esProd = fuente === "prod";
    if (!confirm(`¿Borrar TODOS los eventos de ${esProd ? "PRODUCCIÓN (D1 del worker)" : "el almacén local"}?`)) return;
    const p = new URLSearchParams();
    if (filtro.trim()) p.set("sid", filtro.trim());
    // r143 · la clave del DELETE también por cabecera (fuera de los logs)
    const clavePurga = esProd ? prodClave.trim() : "";
    await fetch(`${esProd ? prodUrl.trim() : "/api/telemetria"}?${p}`, {
      method: "DELETE",
      headers: clavePurga ? { "X-Clave": clavePurga } : undefined,
    });
    carga();
  };

  const eventos = r ? Object.entries(r.porEvento).sort((a, b) => b[1] - a[1]) : [];

  // ronda 9: embudo de campeonatos (del porEvento) y escala de barras por día
  const pe = r?.porEvento ?? {};
  const embudo: [string, number][] = [
    ["boot (arranques)", pe.boot ?? 0],
    ["vr_start (entran en VR)", pe.vr_start ?? 0],
    ["stage (avanzan etapa)", pe.stage ?? 0],
    ["champion (fin de campeonato)", pe.champion ?? 0],
    ["champ_rank (resultado registrado)", pe.champ_rank ?? 0],
  ];
  const maxBoots = r?.porDia?.length ? Math.max(...r.porDia.map((d) => d.boots), 1) : 1;

  // ronda 11: filas del embudo POR CAMPEONATO (stage/champion del resumen +
  // champ_rank ya agregado por champ). Tolerante: si la fuente no trae
  // porCampeonato (receptor viejo), la sección no se pinta.
  const filasChamp: {
    id: string; stage: number; champion: number; partidas: number;
    victorias: number; mejor: number; estrellas: number;
  }[] = [];
  if (r) {
    const ids = new Set([
      ...Object.keys(r.porCampeonato ?? {}),
      ...Object.keys(r.champRank ?? {}),
    ]);
    for (const id of ids) {
      const pc = r.porCampeonato?.[id] ?? {};
      const cr = r.champRank?.[id];
      if (!pc.stage && !pc.champion && !cr) continue;
      filasChamp.push({
        id,
        stage: pc.stage ?? 0,
        champion: pc.champion ?? 0,
        partidas: cr?.partidas ?? 0,
        victorias: cr?.victorias ?? 0,
        mejor: cr?.mejor ?? 0,
        estrellas: cr?.estrellas ?? 0,
      });
    }
    filasChamp.sort((a, b) => b.partidas - a.partidas || b.stage - a.stage);
  }

  return (
    <main className="min-h-screen bg-[#0B1526] text-slate-100">
      <div className="mx-auto max-w-6xl px-5 py-10">
        {/* Cabecera */}
        <header className="mb-8 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-orange-400">
            CRAZY PING PONG
          </p>
          <h1 className="mt-2 text-4xl font-black tracking-tight">📡 Telemetría anónima</h1>
          <p className="mt-2 text-sm text-slate-400">
            {fuente === "local" ? (
              <>
                Receptor local <code className="rounded bg-slate-800 px-1">/api/telemetria</code>
              </>
            ) : (
              <>
                Producción <code className="rounded bg-slate-800 px-1">worker /api/tele (D1)</code>
              </>
            )}{" "}
            · almacén <code className="rounded bg-slate-800 px-1">{r?.almacen ?? (fuente === "local" ? "telemetria/eventos.jsonl" : "d1:crazypp-tele")}</code> · sin IP · sin
            user-agent · opt-out desde Opciones del juego
          </p>
        </header>

        {/* Controles */}
        <div className="mb-6 flex flex-wrap items-center justify-center gap-3 text-sm">
          <div className="flex overflow-hidden rounded-md border border-slate-700">
            <button
              onClick={() => setFuente("local")}
              className={`px-4 py-1.5 ${fuente === "local" ? "bg-orange-500 font-bold text-slate-950" : "text-slate-300 hover:bg-slate-800"}`}
            >
              Local
            </button>
            <button
              onClick={() => setFuente("prod")}
              className={`px-4 py-1.5 ${fuente === "prod" ? "bg-orange-500 font-bold text-slate-950" : "text-slate-300 hover:bg-slate-800"}`}
            >
              Producción (D1)
            </button>
          </div>
          {fuente === "prod" && (
            <>
              <input
                value={prodUrl}
                onChange={(e) => setProdUrl(e.target.value)}
                placeholder="URL del worker…"
                className="w-72 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs outline-none focus:border-orange-400"
              />
              <input
                value={prodClave}
                onChange={(e) => setProdClave(e.target.value)}
                type="password"
                placeholder="CLAVE del worker…"
                className="w-40 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 outline-none focus:border-orange-400"
              />
            </>
          )}
          {fuente === "local" && (
            <input
              value={localClave}
              onChange={(e) => setLocalClave(e.target.value)}
              type="password"
              placeholder="TELE_CLAVE local (si el servidor la pide)…"
              className="w-56 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 outline-none focus:border-orange-400"
            />
          )}
          <input
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            placeholder="filtrar por sid…"
            className="w-56 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 outline-none focus:border-orange-400"
          />
          <button
            onClick={carga}
            className="rounded-md bg-orange-500 px-4 py-1.5 font-semibold text-slate-950 hover:bg-orange-400"
          >
            Refrescar
          </button>
          <button
            onClick={() => setPausa((p) => !p)}
            className="rounded-md border border-slate-700 px-4 py-1.5 hover:border-slate-500"
          >
            {pausa ? "▶ Reanudar auto" : "⏸ Pausar auto"}
          </button>
          <button
            onClick={purga}
            className="rounded-md border border-rose-800 px-4 py-1.5 text-rose-300 hover:bg-rose-950"
          >
            🗑 Purgar
          </button>
        </div>

        {err && (
          <p className="mb-6 rounded-md border border-rose-800 bg-rose-950/50 px-4 py-3 text-center text-rose-200">
            Receptor sin respuesta: {err}
          </p>
        )}

        {!r ? (
          <p className="py-16 text-center text-slate-500">Cargando resumen…</p>
        ) : (
          <>
            {/* KPIs */}
            <section className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { t: "Eventos", v: fmt(r.total), s: `últ. ${hhmm(r.ts)}` },
                { t: "Sesiones únicas", v: fmt(r.sesionesUnicas), s: "sid aleatorios" },
                { t: "Arranques 24 h", v: fmt(r.arranques24h), s: "eventos boot" },
                {
                  t: "FPS medio (VR)",
                  v: r.fps.medio === null ? "—" : fmt(r.fps.medio),
                  s: `${r.fps.muestras} sesiones vr_end`,
                },
              ].map((k) => (
                <div key={k.t} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-center">
                  <p className="text-xs uppercase tracking-wider text-slate-400">{k.t}</p>
                  <p className="mt-1 text-3xl font-black text-orange-300">{k.v}</p>
                  <p className="mt-1 text-xs text-slate-500">{k.s}</p>
                </div>
              ))}
            </section>

            {/* ANÁLISIS DE VENTA (ronda 9) */}
            <section className="mb-8 rounded-xl border border-orange-900/60 bg-slate-900/60 p-5">
              <h2 className="text-lg font-bold">📈 Análisis de venta</h2>
              <p className="mt-1 mb-4 text-xs text-slate-500">
                Datos explícitos de interés: permanencia, embudo de campeonatos, actividad por día y versiones — sin leer JSON crudo.
              </p>
              {!r.duraciones && !r.porDia ? (
                <p className="text-sm text-slate-500">
                  Esta fuente aún no sirve las agregaciones de análisis (receptor o worker anterior a la ronda 9).
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {[
                      { t: "Duración media sesión", v: durTxt(r.duraciones?.media), s: `${fmt(r.duraciones?.n ?? 0)} sesiones cerradas (page_close)` },
                      { t: "Sesión más larga", v: durTxt(r.duraciones?.max), s: "récord de permanencia" },
                      { t: "Duración media en VR", v: durTxt(r.vrDuracion?.media), s: `${fmt(r.vrDuracion?.n ?? 0)} sesiones (vr_end)` },
                      { t: "Sesiones que entran en VR", v: fmt(embudo[1][1]), s: `de ${fmt(embudo[0][1])} arranques · ${embudo[0][1] ? Math.round((embudo[1][1] / embudo[0][1]) * 100) : 0}%` },
                    ].map((k) => (
                      <div key={k.t} className="rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-center">
                        <p className="text-xs uppercase tracking-wider text-slate-400">{k.t}</p>
                        <p className="mt-1 text-2xl font-black text-emerald-300">{k.v}</p>
                        <p className="mt-1 text-[11px] text-slate-500">{k.s}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 grid gap-6 lg:grid-cols-2">
                    <div>
                      <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-400">Embudo de campeonatos</h3>
                      <ul className="space-y-1.5 text-sm">
                        {embudo.map(([label, n]) => (
                          <li key={label} className="flex items-center gap-3">
                            <span className="w-56 shrink-0 text-slate-300">{label}</span>
                            <div className="h-2.5 flex-1 overflow-hidden rounded bg-slate-800">
                              <div
                                className="h-full rounded bg-gradient-to-r from-emerald-600 to-emerald-400"
                                style={{ width: `${embudo[0][1] ? Math.max(3, Math.round((n / embudo[0][1]) * 100)) : 0}%` }}
                              />
                            </div>
                            <span className="w-12 text-right font-bold text-emerald-300">{fmt(n)}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-[11px] text-slate-500">Los % van relativos a los arranques: donde se cae la gente es donde mejorar.</p>
                    </div>

                    <div>
                      <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-400">Actividad por día (últimos 14)</h3>
                      {!r.porDia?.length ? (
                        <p className="text-sm text-slate-500">Sin actividad diaria aún.</p>
                      ) : (
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-xs uppercase text-slate-500">
                              <th className="pb-2">Día</th>
                              <th className="pb-2">Arranques</th>
                              <th className="pb-2 text-right">Sesiones</th>
                              <th className="pb-2 text-right">Eventos</th>
                            </tr>
                          </thead>
                          <tbody>
                            {r.porDia.slice(0, 14).map((d) => (
                              <tr key={d.dia} className="border-t border-slate-800">
                                <td className="py-1.5 font-mono text-slate-300">{d.dia.slice(5)}</td>
                                <td className="py-1.5">
                                  <div className="h-2.5 w-40 overflow-hidden rounded bg-slate-800">
                                    <div
                                      className="h-full rounded bg-gradient-to-r from-orange-600 to-orange-400"
                                      style={{ width: `${maxBoots ? Math.max(4, Math.round((d.boots / maxBoots) * 100)) : 0}%` }}
                                    />
                                  </div>
                                </td>
                                <td className="py-1.5 text-right text-emerald-300">{fmt(d.sesiones)}</td>
                                <td className="py-1.5 text-right text-slate-400">{fmt(d.eventos)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>

                  <div className="mt-5">
                    <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-400">Versiones del juego</h3>
                    <div className="flex flex-wrap gap-2">
                      {(r.versiones ?? []).map((v) => (
                        <span key={v.v} className="rounded-md border border-slate-700 bg-slate-950/40 px-3 py-1.5 text-xs">
                          <code className="font-mono text-orange-300">{v.v}</code> · {fmt(v.eventos)} eventos · {fmt(v.sesiones)} sesiones
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* ronda 11: embudo POR CAMPEONATO (requiere juego 3.6.8-SDK6) */}
                  {filasChamp.length > 0 && (
                    <div className="mt-5">
                      <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-400">Embudo por campeonato</h3>
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-xs uppercase text-slate-500">
                            <th className="pb-2">Campeonato</th>
                            <th className="pb-2 text-right">Etapas</th>
                            <th className="pb-2 text-right">Títulos</th>
                            <th className="pb-2 text-right">Partidas</th>
                            <th className="pb-2 text-right">Victorias</th>
                            <th className="pb-2 text-right">Mejor</th>
                            <th className="pb-2 text-right">Estrellas</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filasChamp.map((f) => (
                            <tr key={f.id} className="border-t border-slate-800">
                              <td className="py-1.5 font-mono text-orange-300">{f.id}</td>
                              <td className="py-1.5 text-right text-slate-300">{fmt(f.stage)}</td>
                              <td className="py-1.5 text-right text-slate-300">{fmt(f.champion)}</td>
                              <td className="py-1.5 text-right text-slate-300">{fmt(f.partidas)}</td>
                              <td className="py-1.5 text-right text-emerald-300">{fmt(f.victorias)}</td>
                              <td className="py-1.5 text-right text-orange-300">{f.mejor ? fmt(f.mejor) : "—"}</td>
                              <td className="py-1.5 text-right text-amber-300">{f.estrellas ? "★".repeat(Math.min(3, f.estrellas)) : "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-2 text-xs text-slate-500">
                        Etapas (stage) y títulos (champion) llegan con id desde la V3.6.8-SDK6; partidas/victorias/mejor/estrellas vienen de champ_rank.
                      </p>
                    </div>
                  )}
                </>
              )}
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Por evento */}
              <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <h2 className="mb-3 text-lg font-bold">Eventos por tipo</h2>
                {eventos.length === 0 ? (
                  <p className="text-sm text-slate-500">Sin eventos aún. Juega una sesión o espera el primer flush (5 s).</p>
                ) : (
                  <ul className="space-y-1.5 text-sm">
                    {eventos.map(([k, n]) => (
                      <li key={k} className="flex items-center gap-3">
                        <span className="w-36 shrink-0 font-mono text-slate-300">{k}</span>
                        <div className="h-2.5 flex-1 overflow-hidden rounded bg-slate-800">
                          <div
                            className="h-full rounded bg-gradient-to-r from-orange-600 to-orange-400"
                            style={{ width: `${Math.max(3, Math.round((n / eventos[0][1]) * 100))}%` }}
                          />
                        </div>
                        <span className="w-12 text-right font-bold text-orange-300">{fmt(n)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-500">
                  Catálogo y contrato: <code>scripts/telemetria_catalogo.json</code> · sondeo de producción:{" "}
                  <code>scripts/sondea_tele_worker.py</code>
                </p>
              </section>

              {/* champ_rank */}
              <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <h2 className="mb-3 text-lg font-bold">Resultados de campeonatos (champ_rank)</h2>
                {Object.keys(r.champRank).length === 0 ? (
                  <p className="text-sm text-slate-500">Sin reportes champ_rank aún (prueba del orbe de Magia).</p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs uppercase text-slate-500">
                        <th className="pb-2">Campeonato</th>
                        <th className="pb-2 text-right">Partidas</th>
                        <th className="pb-2 text-right">Victorias</th>
                        <th className="pb-2 text-right">Mejor</th>
                        <th className="pb-2 text-right">★</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(r.champRank).map(([c, d]) => (
                        <tr key={c} className="border-t border-slate-800">
                          <td className="py-1.5 font-mono text-slate-200">{c}</td>
                          <td className="py-1.5 text-right">{fmt(d.partidas)}</td>
                          <td className="py-1.5 text-right text-emerald-300">{fmt(d.victorias)}</td>
                          <td className="py-1.5 text-right">{fmt(d.mejor)}</td>
                          <td className="py-1.5 text-right text-amber-300">{fmt(d.estrellas)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              {/* Sesiones VR (ronda 14): permanencia real en el casco */}
              <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <h2 className="mb-1 text-lg font-bold">🥽 Sesiones VR (lentes)</h2>
                <p className="mb-3 text-xs text-slate-500">
                  Permanencia real: el vr_end cierra la sesión (duración y fps reales); el latido vr_ping (cada 5 min) fecha las que mueren sin él. Línea punteada = 72 fps de confort.
                </p>
                {(r.sesionesVR?.length ?? 0) === 0 ? (
                  <p className="text-sm text-slate-500">Sin sesiones VR registradas (o receptor sin la ronda 14).</p>
                ) : (
                  <div className="max-h-72 overflow-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase text-slate-500">
                          <th className="pb-2">Inicio</th>
                          <th className="pb-2">Versión</th>
                          <th className="pb-2">Duración</th>
                          <th className="pb-2">Estado</th>
                          <th className="pb-2 text-right">FPS media (min–max)</th>
                          <th className="pb-2">Curva</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.sesionesVR!.map((s, i) => (
                          <tr key={`${s.sid}-${s.inicio}-${i}`} className="border-t border-slate-800">
                            <td className="py-1.5 text-slate-400">{hhmm(s.inicio)}</td>
                            <td className="py-1.5 font-mono text-xs text-slate-300">{s.v}</td>
                            <td className="py-1.5 text-slate-300">
                              {s.dur != null ? (
                                <span>
                                  {!s.durReal && <span className="text-amber-400" title="estimada por el último vr_ping">≈ </span>}
                                  {durTxt(s.dur)}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-1.5">
                              <span className={
                                "rounded px-1.5 py-0.5 text-xs font-bold " +
                                (s.estado === "cerrada"
                                  ? "bg-emerald-900/60 text-emerald-300"
                                  : s.estado === "interrumpida"
                                    ? "bg-amber-900/60 text-amber-300"
                                    : "bg-sky-900/60 text-sky-300")
                              }>
                                {s.estado}
                              </span>
                            </td>
                            <td className="py-1.5 text-right text-slate-300">
                              {s.fps != null ? `${s.fps} (${s.fpsMin ?? "–"}–${s.fpsMax ?? "–"})` : "—"}
                            </td>
                            <td className="py-1.5"><Spark c={s.curva} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Sesiones */}
              <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <h2 className="mb-3 text-lg font-bold">Últimas sesiones</h2>
                {r.sesiones.length === 0 ? (
                  <p className="text-sm text-slate-500">Sin sesiones registradas.</p>
                ) : (
                  <div className="max-h-64 overflow-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase text-slate-500">
                          <th className="pb-2">sid</th>
                          <th className="pb-2">Inicio</th>
                          <th className="pb-2">Último</th>
                          <th className="pb-2 text-right">Eventos</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.sesiones.map((s) => (
                          <tr key={s.sid} className="border-t border-slate-800">
                            <td className="py-1.5 font-mono text-xs text-slate-300">{s.sid}</td>
                            <td className="py-1.5 text-slate-400">{hhmm(s.primero)}</td>
                            <td className="py-1.5 text-slate-400">{hhmm(s.ultimo)}</td>
                            <td className="py-1.5 text-right">{fmt(s.n)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Errores */}
              <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <h2 className="mb-3 text-lg font-bold">Errores de página (top)</h2>
                {r.erroresTop.length === 0 ? (
                  <p className="text-sm text-slate-500">Sin errores capturados. 🎉</p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {r.erroresTop.map(([m, n]) => (
                      <li key={m} className="flex gap-2 border-b border-slate-800/60 pb-1">
                        <span className="shrink-0 font-bold text-rose-300">×{n}</span>
                        <span className="break-all font-mono text-xs text-slate-300">{m}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Últimos crudos */}
            <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
              <h2 className="mb-3 text-lg font-bold">Últimos 20 eventos (crudos)</h2>
              <div className="max-h-72 overflow-auto font-mono text-xs">
                {r.ultimos.length === 0 ? (
                  <p className="text-slate-500">—</p>
                ) : (
                  r.ultimos
                    .slice()
                    .reverse()
                    .map((e, i) => (
                      <p key={i} className="whitespace-pre-wrap border-b border-slate-800/60 py-1 text-slate-400">
                        <span className="text-slate-600">{hhmm(e._rec ?? e.t ?? 0)}</span>{" "}
                        <span className="text-orange-300">{e.e}</span> {JSON.stringify(e)}
                      </p>
                    ))
                )}
              </div>
            </section>

            <footer className="mt-10 text-center text-xs text-slate-600">
              Ronda 14 · sesiones VR (vr_ping fecha lo que muere sin vr_end) · Ronda 11 · embudo por campeonato · Ronda 9 · análisis explícito · Local ⇄ Producción (D1) — el juego no cambia: receptor, worker y panel son herramientas del ecosistema.
            </footer>
          </>
        )}
      </div>
    </main>
  );
}

"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthModal } from "@/components/AuthModal";
import { QrCode, CheckCircle2, ShieldAlert, ArrowLeft, Glasses } from "lucide-react";

interface QrPreview {
  code: string;
  deviceKind: string;
  deviceLabel: string;
  localSlotId: string;
  displayName: string;
  snapshotSummary: {
    monedas: number;
    xp: number;
    elo: number;
    won: number;
    lost: number;
  };
  expiresAt: string;
}

function LinkPageInner() {
  const searchParams = useSearchParams();
  const initialCode = (searchParams.get("code") ?? "").toUpperCase();

  const [code, setCode] = useState(initialCode);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [handle, setHandle] = useState<string>("");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [preview, setPreview] = useState<QrPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const checkAuth = useCallback(async () => {
    const res = await fetch("/api/auth/me");
    const data = (await res.json()) as {
      authenticated?: boolean;
      profile?: { handle?: string };
    };
    setAuthenticated(Boolean(data.authenticated));
    setHandle(data.profile?.handle ?? "");
    return Boolean(data.authenticated);
  }, []);

  const inspectCode = useCallback(async (targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setPreview(null);
    try {
      const res = await fetch(`/api/link/qr/inspect?code=${encodeURIComponent(clean)}`);
      const data = (await res.json()) as { preview?: QrPreview; error?: string };
      if (!res.ok) {
        setError(data.error || "No se pudo validar el código.");
        return;
      }
      if (data.preview) setPreview(data.preview);
    } catch {
      setError("Error de red consultando el código QR.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth().then((isAuthed) => {
      if (isAuthed && initialCode) {
        inspectCode(initialCode);
      }
    });
  }, [checkAuth, inspectCode, initialCode]);

  function handleInspectSubmit(e: FormEvent) {
    e.preventDefault();
    inspectCode(code);
  }

  async function handleConfirm() {
    if (!preview) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/link/qr/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: preview.code, confirmed: true }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        coinsBalance?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "No se pudo confirmar la vinculación.");
        return;
      }
      setDoneMsg(
        `Perfil local ${preview.displayName} (${preview.localSlotId}) vinculado con @${handle}. Saldo reconciliado: ${data.coinsBalance ?? 0} monedas.`
      );
      setPreview(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleCancel() {
    if (!preview) return;
    await fetch("/api/link/qr/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: preview.code }),
    });
    setPreview(null);
    setError("Vinculación cancelada por el usuario.");
  }

  return (
    <main className="min-h-screen px-4 py-10 max-w-xl mx-auto space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Volver a CrazyPP Hub
      </Link>

      <div className="cpp-glass rounded-3xl p-6 sm:p-8 space-y-5 text-white">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-400/15 text-cyan-300">
            <QrCode className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold">Vincular perfil local VR por QR</h1>
            <p className="text-xs text-slate-300">
              Código temporal de un solo uso · Sin contraseñas en el visor
            </p>
          </div>
        </div>

        {doneMsg ? (
          <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/15 p-5 space-y-3 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-300" />
            <p className="text-sm font-bold text-emerald-100">{doneMsg}</p>
            <Link
              href="/"
              className="inline-flex rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              Ir al Hub
            </Link>
          </div>
        ) : authenticated === false ? (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-5 space-y-3">
            <p className="text-sm font-bold text-amber-100">
              Inicia sesión o crea tu cuenta CrazyPP para confirmar la vinculación
            </p>
            <p className="text-xs text-slate-300">
              Tu código <span className="font-mono text-cyan-300">{code || "QR"}</span> se
              mantendrá listo en cuanto accedas.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="cpp-focus-ring rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              Entrar o crear cuenta
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleInspectSubmit} className="space-y-3">
              <label className="block text-xs font-semibold text-slate-200">
                Código temporal mostrado en Meta Quest
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="CPP-XXXXXX"
                  className="cpp-focus-ring flex-1 rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-mono uppercase tracking-wider text-cyan-200"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="cpp-focus-ring rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-cyan-300 cursor-pointer"
                >
                  Verificar
                </button>
              </div>
            </form>

            {preview && (
              <div className="rounded-2xl border border-amber-400/35 bg-slate-900/80 p-5 space-y-4">
                <div className="flex items-start gap-2.5 text-xs text-amber-200">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Comprueba que este perfil local es tuyo antes de confirmar la vinculación
                    con <strong>@{handle}</strong>:
                  </span>
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-base font-extrabold text-white">
                      <Glasses className="h-4 w-4 text-cyan-300" />
                      {preview.displayName}
                    </span>
                    <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-xs font-mono text-cyan-200">
                      {preview.localSlotId}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Dispositivo: {preview.deviceLabel} ({preview.deviceKind})
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
                    <div className="rounded-lg bg-white/5 p-2">
                      <p className="text-slate-400">Monedas</p>
                      <p className="font-extrabold text-amber-300">
                        {preview.snapshotSummary.monedas}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/5 p-2">
                      <p className="text-slate-400">Victorias</p>
                      <p className="font-extrabold text-white">
                        {preview.snapshotSummary.won}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/5 p-2">
                      <p className="text-slate-400">XP</p>
                      <p className="font-extrabold text-cyan-300">
                        {preview.snapshotSummary.xp}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleConfirm}
                    className="cpp-focus-ring flex-1 rounded-xl bg-emerald-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-emerald-300 cursor-pointer"
                  >
                    Confirmar vinculación
                  </button>
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="cpp-focus-ring rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-rose-400 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </p>
            )}
          </>
        )}
      </div>

      <AuthModal
        open={authModalOpen}
        lang="es"
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={() => {
          checkAuth().then((ok) => {
            if (ok && code) inspectCode(code);
          });
        }}
      />
    </main>
  );
}

export default function LinkPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center text-slate-300 text-sm">
          Cargando vinculación QR…
        </main>
      }
    >
      <LinkPageInner />
    </Suspense>
  );
}

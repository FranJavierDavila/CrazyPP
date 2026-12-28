"use client";

import { useState, type FormEvent } from "react";
import type { HubLang } from "@/config/panels";
import { X, KeyRound, UserPlus, LogIn, CheckCircle2 } from "lucide-react";

type AuthTab = "login" | "register" | "recover";

interface AuthModalProps {
  open: boolean;
  lang: HubLang;
  onClose: () => void;
  onAuthenticated: () => void;
}

export function AuthModal({
  open,
  lang,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [consent, setConsent] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [recoverStep, setRecoverStep] = useState<"request" | "apply">("request");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (tab === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setError(data.error || "No se pudo iniciar sesión.");
          return;
        }
        onAuthenticated();
        onClose();
      } else if (tab === "register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password,
            handle,
            displayName,
            consentAccepted: consent,
          }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setError(data.error || "No se pudo crear la cuenta.");
          return;
        }
        onAuthenticated();
        onClose();
      } else if (tab === "recover") {
        if (recoverStep === "request") {
          const res = await fetch("/api/auth/recover", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
          });
          const data = (await res.json()) as {
            message?: string;
            devResetToken?: string;
            error?: string;
          };
          if (!res.ok) {
            setError(data.error || "Error solicitando recuperación.");
            return;
          }
          setInfo(
            data.devResetToken
              ? `${data.message} [DEV token: ${data.devResetToken}]`
              : data.message || "Código generado."
          );
          if (data.devResetToken) setResetToken(data.devResetToken);
          setRecoverStep("apply");
        } else {
          const res = await fetch("/api/auth/reset", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: resetToken, newPassword }),
          });
          const data = (await res.json()) as { message?: string; error?: string };
          if (!res.ok) {
            setError(data.error || "No se pudo restablecer la contraseña.");
            return;
          }
          setInfo(data.message || "Contraseña actualizada.");
          setTab("login");
          setRecoverStep("request");
        }
      }
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={lang === "es" ? "Cuenta CrazyPP" : "CrazyPP Account"}
    >
      <div className="cpp-glass relative w-full max-w-md rounded-2xl p-6 text-white">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="cpp-focus-ring absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex gap-1.5 rounded-xl bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold cursor-pointer ${
              tab === "login"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            {lang === "es" ? "Entrar" : "Sign In"}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError(null);
            }}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold cursor-pointer ${
              tab === "register"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            {lang === "es" ? "Crear cuenta" : "Register"}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("recover");
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer ${
              tab === "recover"
                ? "bg-cyan-400 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {tab !== "recover" || recoverStep === "request" ? (
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jugador@crazypp.es"
                className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          ) : null}

          {tab === "register" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  {lang === "es" ? "Usuario único (@handle)" : "Unique username (@handle)"}
                </label>
                <input
                  type="text"
                  required
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase())}
                  placeholder="topspin_pro"
                  className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
                />
                <p className="mt-1 text-[10px] leading-snug text-slate-400">
                  {lang === "es"
                    ? "Tu identificador único en rankings, clubes y perfil (/u/usuario)."
                    : "Your unique ID for rankings, clubs and profile (/u/handle)."}
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  {lang === "es" ? "Nombre visible" : "Display name"}
                </label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex"
                  className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
            </div>
          )}

          {tab !== "recover" && (
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                {lang === "es" ? "Contraseña" : "Password"}
              </label>
              <input
                type="password"
                required
                minLength={tab === "register" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          )}

          {tab === "register" && (
            <label className="flex items-start gap-2 rounded-xl border border-white/10 bg-slate-900/60 p-3 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-amber-400"
              />
              <span>
                {lang === "es"
                  ? "Acepto el tratamiento de mis datos de cuenta conforme al RGPD. Las cuentas son opcionales y podrás exportar o eliminar tus datos en cualquier momento."
                  : "I consent to account data processing under GDPR. Accounts are optional and you can export or delete your data at any time."}
              </span>
            </label>
          )}

          {tab === "recover" && recoverStep === "apply" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  {lang === "es" ? "Código de recuperación" : "Recovery token"}
                </label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-xs font-mono text-cyan-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  {lang === "es" ? "Nueva contraseña (mín. 8)" : "New password (min 8)"}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
            </>
          )}

          {info && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-3 text-xs text-emerald-100 break-all">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-300" />
              <span>{info}</span>
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="cpp-focus-ring w-full rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
          >
            {loading
              ? "Procesando…"
              : tab === "login"
                ? lang === "es"
                  ? "Iniciar sesión"
                  : "Sign in"
                : tab === "register"
                  ? lang === "es"
                    ? "Crear cuenta CrazyPP"
                    : "Create CrazyPP Account"
                  : recoverStep === "request"
                    ? lang === "es"
                      ? "Solicitar código de recuperación"
                      : "Request recovery code"
                    : lang === "es"
                      ? "Actualizar contraseña"
                      : "Update password"}
          </button>
        </form>
      </div>
    </div>
  );
}

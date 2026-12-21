"use client";

import { useState, type FormEvent } from "react";
import type { HubLang } from "@/config/panels";
import { X, CheckCircle2, Sparkles } from "lucide-react";

interface BetaModalProps {
  open: boolean;
  lang: HubLang;
  onClose: () => void;
}

export function BetaModal({ open, lang, onClose }: BetaModalProps) {
  const [email, setEmail] = useState("");
  const [alias, setAlias] = useState("");
  const [hasVrHeadset, setHasVrHeadset] = useState(true);
  const [deviceModel, setDeviceModel] = useState("Meta Quest 3");
  const [interest, setInterest] = useState<"play_vr" | "club_founder" | "web_community" | "creator">("play_vr");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/beta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          alias,
          hasVrHeadset,
          deviceModel: hasVrHeadset ? deviceModel : "PC / Móvil",
          interest,
          consentAccepted,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; id?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            (lang === "es" ? "No se pudo registrar tu solicitud." : "Could not submit application.")
        );
      } else {
        setSuccessId(data.id || "ok");
      }
    } catch {
      setErrorMsg(
        lang === "es"
          ? "Error de conexión con el servidor."
          : "Network error contacting server."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="beta-modal-title"
    >
      <div className="cpp-glass relative w-full max-w-lg rounded-2xl p-6 text-white">
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === "es" ? "Cerrar ventana" : "Close modal"}
          className="cpp-focus-ring absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {successId ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <h3 id="beta-modal-title" className="text-xl font-extrabold">
              {lang === "es" ? "¡Solicitud Beta registrada!" : "Beta application received!"}
            </h3>
            <p className="text-sm text-slate-300">
              {lang === "es"
                ? "Hemos guardado tu correo en el programa de betatesters de CrazyPP Hub. Te avisaremos en cuanto abramos tu oleada."
                : "Your email has been saved for the CrazyPP Hub beta program. We will reach out as soon as your wave opens."}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="cpp-focus-ring rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              {lang === "es" ? "Volver al Hub" : "Back to Hub"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1 pr-8">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                {lang === "es" ? "Programa Betatesters" : "Beta Testers Program"}
              </span>
              <h3 id="beta-modal-title" className="text-xl font-extrabold">
                {lang === "es" ? "Solicita acceso anticipado a CrazyPP" : "Request Early Access to CrazyPP"}
              </h3>
              <p className="text-xs text-slate-300">
                {lang === "es"
                  ? "Solo pedimos los datos mínimos necesarios para invitarte a las pruebas de VR, clubes y torneos. Atención directa: "
                  : "We only collect the minimum details needed to invite you to VR, clubs and tournament tests. Direct contact: "}
                <a
                  href="mailto:crazypp2026@gmail.com"
                  className="font-bold text-amber-300 underline underline-offset-2"
                >
                  crazypp2026@gmail.com
                </a>
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="beta-email" className="block text-xs font-semibold text-slate-200 mb-1">
                  {lang === "es" ? "Correo electrónico *" : "Email address *"}
                </label>
                <input
                  id="beta-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jugador@ejemplo.com"
                  className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="beta-alias" className="block text-xs font-semibold text-slate-200 mb-1">
                    {lang === "es" ? "Alias de jugador (opcional)" : "Player alias (optional)"}
                  </label>
                  <input
                    id="beta-alias"
                    type="text"
                    maxLength={24}
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="TopSpinPro"
                    className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label htmlFor="beta-interest" className="block text-xs font-semibold text-slate-200 mb-1">
                    {lang === "es" ? "¿Qué te interesa más?" : "Main interest"}
                  </label>
                  <select
                    id="beta-interest"
                    value={interest}
                    onChange={(e) => setInterest(e.target.value as typeof interest)}
                    className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2.5 text-sm text-white"
                  >
                    <option value="play_vr">
                      {lang === "es" ? "Jugar en VR (Meta Quest)" : "Play in VR (Meta Quest)"}
                    </option>
                    <option value="club_founder">
                      {lang === "es" ? "Fundar un club" : "Found a club"}
                    </option>
                    <option value="web_community">
                      {lang === "es" ? "Comunidad y minijuegos web" : "Web community & minigames"}
                    </option>
                    <option value="creator">
                      {lang === "es" ? "Creador / Torneos" : "Creator / Tournaments"}
                    </option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasVrHeadset}
                    onChange={(e) => setHasVrHeadset(e.target.checked)}
                    className="h-4 w-4 accent-amber-400"
                  />
                  {lang === "es" ? "Tengo visor Meta Quest / VR" : "I own a Meta Quest / VR headset"}
                </label>

                {hasVrHeadset && (
                  <select
                    aria-label={lang === "es" ? "Modelo de visor" : "Headset model"}
                    value={deviceModel}
                    onChange={(e) => setDeviceModel(e.target.value)}
                    className="cpp-focus-ring rounded-lg border border-white/15 bg-slate-900/90 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="Meta Quest 3">Meta Quest 3</option>
                    <option value="Meta Quest 3S">Meta Quest 3S</option>
                    <option value="Meta Quest 2">Meta Quest 2</option>
                    <option value="Meta Quest Pro">Meta Quest Pro</option>
                    <option value="Otro WebXR">Otro WebXR</option>
                  </select>
                )}
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-slate-900/60 p-3 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-amber-400"
                />
                <span>
                  {lang === "es"
                    ? "Acepto el tratamiento de mi correo únicamente para gestionar el acceso beta de CrazyPP conforme al RGPD. Podré solicitar su eliminación en cualquier momento."
                    : "I consent to storing my email solely to manage CrazyPP beta access under GDPR. I may request deletion at any time."}
                </span>
              </label>
            </div>

            {errorMsg && (
              <p className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="cpp-focus-ring w-full rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? lang === "es"
                  ? "Enviando…"
                  : "Submitting…"
                : lang === "es"
                  ? "Enviar solicitud Beta"
                  : "Submit Beta Application"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

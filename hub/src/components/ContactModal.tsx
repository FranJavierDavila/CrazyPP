"use client";

import { useState, type FormEvent } from "react";
import type { HubLang } from "@/config/panels";
import { CheckCircle2, Mail, Send, X } from "lucide-react";

interface ContactModalProps {
  open: boolean;
  lang: HubLang;
  onClose: () => void;
}

const OFFICIAL_EMAIL = "crazypp2026@gmail.com";

export function ContactModal({ open, lang, onClose }: ContactModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState<"general" | "beta" | "clubs" | "bug" | "press">(
    "general"
  );
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          category,
          subject,
          message,
          consentAccepted,
        }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            (lang === "es"
              ? "No se pudo enviar el mensaje."
              : "Could not send message.")
        );
      } else {
        setSentId(data.id || "ok");
      }
    } catch {
      setErrorMsg(
        lang === "es" ? "Error de conexión con el servidor." : "Network error."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function resetAndClose() {
    setSentId(null);
    setSubject("");
    setMessage("");
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div className="cpp-glass relative w-full max-w-lg rounded-2xl p-6 text-white max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={resetAndClose}
          aria-label={lang === "es" ? "Cerrar contacto" : "Close contact"}
          className="cpp-focus-ring absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {sentId ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <h3 id="contact-modal-title" className="text-xl font-extrabold">
              {lang === "es" ? "¡Comunicado enviado!" : "Message sent!"}
            </h3>
            <p className="text-sm text-slate-300">
              {lang === "es"
                ? `Hemos registrado tu mensaje para el equipo de CrazyPP (${OFFICIAL_EMAIL}). Te responderemos lo antes posible.`
                : `Your message has been delivered to the CrazyPP team (${OFFICIAL_EMAIL}). We will get back to you soon.`}
            </p>
            <button
              type="button"
              onClick={resetAndClose}
              className="cpp-focus-ring rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-extrabold text-slate-950 cursor-pointer"
            >
              {lang === "es" ? "Volver al Hub" : "Back to Hub"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1 pr-8">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                <Mail className="h-3.5 w-3.5" />
                {lang === "es" ? "Contacto y Comunicados" : "Contact & Inquiries"}
              </span>
              <h3 id="contact-modal-title" className="text-xl font-extrabold">
                {lang === "es" ? "Contacta con el equipo CrazyPP" : "Contact the CrazyPP Team"}
              </h3>
              <p className="text-xs text-slate-300">
                {lang === "es" ? "También puedes escribirnos directamente a " : "You can also write directly to "}
                <a
                  href={`mailto:${OFFICIAL_EMAIL}`}
                  className="font-bold text-amber-300 underline underline-offset-2"
                >
                  {OFFICIAL_EMAIL}
                </a>
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  {lang === "es" ? "Nombre o alias *" : "Name or alias *"}
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tu nombre"
                  className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  {lang === "es" ? "Tu correo *" : "Your email *"}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@email.com"
                  className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  {lang === "es" ? "Motivo" : "Category"}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as typeof category)}
                  className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2 text-sm text-white"
                >
                  <option value="general">{lang === "es" ? "Consulta general" : "General"}</option>
                  <option value="beta">{lang === "es" ? "Programa Beta" : "Beta Program"}</option>
                  <option value="clubs">{lang === "es" ? "Clubes y Torneos" : "Clubs & Tournaments"}</option>
                  <option value="bug">{lang === "es" ? "Reportar fallo" : "Bug report"}</option>
                  <option value="press">{lang === "es" ? "Prensa / Colaboración" : "Press / Partnership"}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  {lang === "es" ? "Asunto *" : "Subject *"}
                </label>
                <input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={lang === "es" ? "Resumen breve" : "Short summary"}
                  className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                {lang === "es" ? "Mensaje *" : "Message *"}
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  lang === "es"
                    ? "Cuéntanos en qué podemos ayudarte…"
                    : "Tell us how we can help…"
                }
                className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2 text-sm text-white"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-slate-900/60 p-3 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-cyan-400"
              />
              <span>
                {lang === "es"
                  ? "Acepto el tratamiento de mi correo únicamente para responder a esta consulta conforme al RGPD."
                  : "I consent to storing my email solely to reply to this inquiry under GDPR."}
              </span>
            </label>

            {errorMsg && (
              <p className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="cpp-focus-ring inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {submitting
                ? lang === "es"
                  ? "Enviando…"
                  : "Sending…"
                : lang === "es"
                  ? "Enviar comunicado"
                  : "Send message"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

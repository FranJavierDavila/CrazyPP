"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { HubLang } from "@/config/panels";
import { CheckCircle2, ExternalLink, Glasses, Smartphone, ShieldCheck } from "lucide-react";

interface EnterVrSectionProps {
  lang: HubLang;
  onOpenBeta: () => void;
  onLaunchDirectVr?: () => void;
}

type XrCheckStatus = "checking" | "supported" | "unsupported";

export function EnterVrSection({ lang, onOpenBeta, onLaunchDirectVr }: EnterVrSectionProps) {
  const vrUrl = process.env.NEXT_PUBLIC_VR_URL || "/play/game.html?vr=1";
  const publicVrAbsolute =
    process.env.NEXT_PUBLIC_VR_ABSOLUTE_URL || "https://crazypp.kendra.es/play/game.html?vr=1";

  const [xrStatus, setXrStatus] = useState<XrCheckStatus>("checking");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;

    async function checkWebXr() {
      const nav = navigator as Navigator & {
        xr?: { isSessionSupported?: (mode: string) => Promise<boolean> };
      };
      if (!nav.xr || typeof nav.xr.isSessionSupported !== "function") {
        if (active) setXrStatus("unsupported");
        return;
      }
      try {
        const ok = await nav.xr.isSessionSupported("immersive-vr");
        if (active) setXrStatus(ok ? "supported" : "unsupported");
      } catch {
        if (active) setXrStatus("unsupported");
      }
    }

    checkWebXr();

    QRCode.toDataURL(publicVrAbsolute, {
      width: 220,
      margin: 2,
      color: { dark: "#050810", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [publicVrAbsolute]);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] items-start">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <Glasses className="h-3.5 w-3.5" />
            {xrStatus === "checking"
              ? lang === "es"
                ? "Comprobando soporte WebXR…"
                : "Checking WebXR support…"
              : xrStatus === "supported"
                ? lang === "es"
                  ? "Dispositivo compatible con WebXR detectado"
                  : "WebXR-compatible headset detected"
                : lang === "es"
                  ? "Navegador sin visor WebXR activo"
                  : "Standard browser (no active WebXR headset)"}
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {xrStatus === "supported"
              ? lang === "es"
                ? "Listo para saltar a la pista en VR"
                : "Ready to enter the VR court"
              : lang === "es"
                ? "Cómo entrar en CrazyPP desde Meta Quest"
                : "How to launch CrazyPP on Meta Quest"}
          </h2>

          <p className="text-sm sm:text-base leading-relaxed text-slate-300">
            {lang === "es"
              ? "CrazyPP se ejecuta directamente en el navegador de Meta Quest sin descargas pesadas. Puedes jugar gratis contra la IA con perfiles locales guardados en tu visor y sin registro obligatorio."
              : "CrazyPP runs straight inside Meta Quest Browser with no heavy store downloads. Play locally against AI with local headset profiles and zero mandatory signup."}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            {onLaunchDirectVr ? (
              <button
                type="button"
                onClick={onLaunchDirectVr}
                className="cpp-focus-ring inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-amber-300 cursor-pointer"
              >
                <Glasses className="h-4 w-4" />
                {lang === "es" ? "Entrar directo en VR (1 clic)" : "Enter VR Directly (1 click)"}
              </button>
            ) : (
              <a
                href={vrUrl}
                className="cpp-focus-ring inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-amber-300"
              >
                <Glasses className="h-4 w-4" />
                {lang === "es" ? "Abrir CrazyPP VR directo" : "Open CrazyPP VR Direct"}
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
            <button
              type="button"
              onClick={onOpenBeta}
              className="cpp-focus-ring inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-sm font-semibold text-white hover:border-amber-400/60 cursor-pointer"
            >
              {lang === "es" ? "Unirme al programa Beta" : "Join Beta Program"}
            </button>
          </div>

          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-sm text-emerald-100 flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-300 mt-0.5" />
            <div>
              <p className="font-bold">
                {lang === "es"
                  ? "Perfiles locales respetados y modo sin conexión"
                  : "Local profiles preserved & offline ready"}
              </p>
              <p className="mt-0.5 text-xs sm:text-sm text-emerald-100/80">
                {lang === "es"
                  ? "Hasta 5 perfiles locales por visor con PIN opcional. Puedes vincular voluntariamente tu perfil local a una cuenta CrazyPP mediante QR desde tu perfil sin perder progreso."
                  : "Up to 5 local profiles per headset with optional PIN. You can voluntarily link your local profile to a CrazyPP account via QR from your profile without losing progress."}
              </p>
            </div>
          </div>
        </div>

        {/* Tarjeta QR y guía PWA */}
        <div className="rounded-2xl border border-white/15 bg-slate-950/75 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
            <Smartphone className="h-4 w-4" />
            {lang === "es" ? "Acceso rápido en tu Meta Quest" : "Quick Meta Quest Access"}
          </div>
          <div className="flex flex-col items-center gap-3 rounded-xl bg-white/5 p-4">
            {qrDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={qrDataUrl}
                alt="Código QR hacia CrazyPP VR"
                className="h-40 w-40 rounded-lg bg-white p-1.5"
              />
            ) : (
              <div className="h-40 w-40 rounded-lg bg-slate-800 animate-pulse" />
            )}
            <code className="rounded-md bg-slate-900 px-3 py-1 text-xs font-mono text-cyan-300">
              {publicVrAbsolute}
            </code>
          </div>
          <ol className="space-y-2 text-xs sm:text-sm text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                {lang === "es"
                  ? "1. Abre Meta Quest Browser y escribe crazypp.kendra.es/play."
                  : "1. Open Meta Quest Browser and navigate to crazypp.kendra.es/play."}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                {lang === "es"
                  ? "2. Pulsa el icono de instalar (PWA) en la barra para fijarlo en tu biblioteca."
                  : "2. Click the install (PWA) icon in the address bar to pin it to your library."}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                {lang === "es"
                  ? "3. Entra en modo local al instante o juega online mediante el servidor autoritativo."
                  : "3. Play locally right away or jump into online rooms on the authoritative server."}
              </span>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}

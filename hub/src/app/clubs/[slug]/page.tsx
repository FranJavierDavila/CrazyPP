"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ClubRoomView } from "@/components/sections/ClubRoomView";
import { AuthModal } from "@/components/AuthModal";
import { ArrowLeft, Lock, User } from "lucide-react";

function ClubPageInner() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const slug = params.slug;
  const invite = searchParams.get("invite") ?? undefined;

  const [authenticated, setAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const checkAuth = useCallback(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : { authenticated: false }))
      .then((d: { authenticated?: boolean }) => {
        setAuthenticated(Boolean(d.authenticated));
        setAuthChecked(true);
      })
      .catch(() => {
        setAuthenticated(false);
        setAuthChecked(true);
      });
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <main className="min-h-screen px-4 py-8 sm:px-8 max-w-6xl mx-auto space-y-5">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Volver a CrazyPP Hub
      </Link>

      <div className="cpp-glass rounded-3xl p-4 sm:p-6">
        {!authChecked ? (
          <p className="py-12 text-center text-sm text-slate-300">
            Verificando sesión de jugador…
          </p>
        ) : !authenticated ? (
          <div className="py-12 px-4 text-center space-y-4 max-w-md mx-auto">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-400/15 text-amber-300">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-extrabold text-white">
              Sección exclusiva para jugadores
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
              Mi Club forma parte del ecosistema social de Crazy Ping Pong VR.
              Inicia sesión con tu cuenta de jugador o vincúlala desde Meta Quest
              para acceder a las salas 3D de club.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="cpp-focus-ring inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                <User className="h-4 w-4" />
                Iniciar sesión / Crear cuenta
              </button>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-200 hover:border-cyan-400"
              >
                Volver al Hub
              </Link>
            </div>
          </div>
        ) : (
          <ClubRoomView
            slug={slug}
            inviteCode={invite}
            lang="es"
            authenticated={authenticated}
            onRequireAuth={() => setAuthOpen(true)}
          />
        )}
      </div>

      <AuthModal
        open={authOpen}
        lang="es"
        onClose={() => setAuthOpen(false)}
        onAuthenticated={checkAuth}
      />
    </main>
  );
}

export default function ClubPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center text-sm text-slate-300">
          Cargando sala del club…
        </main>
      }
    >
      <ClubPageInner />
    </Suspense>
  );
}

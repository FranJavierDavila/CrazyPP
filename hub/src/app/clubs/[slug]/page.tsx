"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ClubRoomView } from "@/components/sections/ClubRoomView";
import { AuthModal } from "@/components/AuthModal";
import { ArrowLeft } from "lucide-react";

function ClubPageInner() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const slug = params.slug;
  const invite = searchParams.get("invite") ?? undefined;

  const [authenticated, setAuthenticated] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const checkAuth = useCallback(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : { authenticated: false }))
      .then((d: { authenticated?: boolean }) => setAuthenticated(Boolean(d.authenticated)))
      .catch(() => setAuthenticated(false));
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
        <ClubRoomView
          slug={slug}
          inviteCode={invite}
          lang="es"
          authenticated={authenticated}
          onRequireAuth={() => setAuthOpen(true)}
        />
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

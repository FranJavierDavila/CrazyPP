import Link from "next/link";
import { notFound } from "next/navigation";
import { AVAILABLE_AVATARS, defaultAuthStore } from "@/lib/auth-store";
import { ArrowLeft, Lock, Trophy, Flame, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PublicPlayerPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const player = defaultAuthStore.getPublicProfile(handle);
  if (!player) {
    notFound();
  }

  const avatar = AVAILABLE_AVATARS.find((a) => a.id === player.avatarId);

  return (
    <main className="min-h-screen px-4 py-12 max-w-2xl mx-auto space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Volver a CrazyPP Hub
      </Link>

      <div className="cpp-glass rounded-3xl p-6 sm:p-8 text-white space-y-6">
        <div className="flex items-center gap-4">
          {avatar?.image ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={avatar.image}
              alt={player.displayName}
              className="h-20 w-20 rounded-full border-2 border-amber-400/50 object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/20 bg-slate-900 text-2xl font-extrabold text-cyan-300">
              {player.displayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-2xl font-extrabold">{player.displayName}</h1>
            <p className="text-sm text-cyan-300">
              @{player.handle}
              {player.countryIso2 ? ` · ${player.countryIso2}` : ""}
            </p>
          </div>
        </div>

        {player.isPrivate ? (
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-slate-900/70 p-4 text-sm text-slate-300">
            <Lock className="h-5 w-5 text-slate-400" />
            <span>Este jugador mantiene su perfil en modo privado.</span>
          </div>
        ) : player.stats ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 text-center">
              <Trophy className="mx-auto h-4 w-4 text-amber-300 mb-1" />
              <p className="text-[11px] text-slate-400">Victorias</p>
              <p className="text-xl font-extrabold">{player.stats.won}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 text-center">
              <Flame className="mx-auto h-4 w-4 text-cyan-300 mb-1" />
              <p className="text-[11px] text-slate-400">Mejor racha</p>
              <p className="text-xl font-extrabold">{player.stats.bestStreak}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 text-center">
              <Sparkles className="mx-auto h-4 w-4 text-emerald-300 mb-1" />
              <p className="text-[11px] text-slate-400">Mejor rally</p>
              <p className="text-xl font-extrabold">{player.stats.bestRally}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 text-center">
              <p className="text-[11px] text-slate-400 mt-5">XP Total</p>
              <p className="text-xl font-extrabold text-amber-200">{player.stats.xp}</p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            El jugador ha optado por ocultar sus estadísticas públicas.
          </p>
        )}
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { defaultReplayStore } from "@/lib/replay-store";
import { ReplayPlayer } from "@/components/ReplayPlayer";
import { ArrowLeft, Film, Glasses } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const { highlight } = defaultReplayStore.getHighlightWithReplay(slug);
    return {
      title: `${highlight.title} · Highlight 3D`,
      description: `Mira esta jugada destacada de CrazyPP: ${highlight.playerA} vs ${highlight.playerB} (sin instalar nada).`,
      openGraph: {
        title: `${highlight.title} · CrazyPP Hub`,
        description: `Jugada destacada 3D en CrazyPP (${highlight.category}).`,
        images: ["/assets/droide/droide_victory.jpg"],
      },
      twitter: {
        card: "summary_large_image",
        title: `${highlight.title} · CrazyPP Hub`,
        description: `Mira este punto en 3D sin instalar nada.`,
      },
    };
  } catch {
    return { title: "Highlight no encontrado · CrazyPP Hub" };
  }
}

export default async function HighlightPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let data;
  try {
    data = defaultReplayStore.getHighlightWithReplay(slug);
  } catch {
    notFound();
  }

  const { highlight, replay } = data;

  return (
    <main className="min-h-screen px-4 py-8 sm:px-8 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-semibold text-cyan-300 hover:text-cyan-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            CrazyPP Hub
          </Link>
          <Link
            href={`/replays/${highlight.replaySlug}`}
            className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200"
          >
            <Film className="h-3.5 w-3.5" />
            Ver repetición completa
          </Link>
        </div>

        <a
          href="/play"
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
        >
          <Glasses className="h-3.5 w-3.5" />
          Probar CrazyPP VR
        </a>
      </div>

      <div className="cpp-glass rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase text-rose-200">
              HIGHLIGHT · {highlight.category}
            </span>
            <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-white">
              {highlight.title}
            </h1>
            <p className="text-xs text-slate-400">
              Recortado por @{highlight.createdByHandle} · Clip de{" "}
              {((highlight.endMs - highlight.startMs) / 1000).toFixed(1)}s ·{" "}
              {highlight.views} reproducciones
            </p>
          </div>
        </div>

        <ReplayPlayer
          replay={replay}
          clipRange={{ startMs: highlight.startMs, endMs: highlight.endMs }}
          sharePath={`/highlights/${highlight.slug}`}
        />
      </div>
    </main>
  );
}

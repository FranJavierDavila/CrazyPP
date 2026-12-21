import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { defaultReplayStore } from "@/lib/replay-store";
import { ReplayPlayer } from "@/components/ReplayPlayer";
import { ArrowLeft, Glasses } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const replay = defaultReplayStore.getReplay(id);
    return {
      title: `${replay.metadata.title} · Repetición 3D`,
      description: `Mira esta repetición 3D en CrazyPP Hub: ${replay.metadata.playerA} ${replay.metadata.finalScore[0]}–${replay.metadata.finalScore[1]} ${replay.metadata.playerB}.`,
      openGraph: {
        title: `${replay.metadata.title} · CrazyPP Hub`,
        description: `Repetición 3D interactiva (${replay.metadata.playerA} vs ${replay.metadata.playerB}).`,
      },
    };
  } catch {
    return { title: "Repetición no encontrada · CrazyPP Hub" };
  }
}

export default async function ReplayDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let replay;
  try {
    replay = defaultReplayStore.getReplay(id);
  } catch {
    notFound();
  }

  return (
    <main className="min-h-screen px-4 py-8 sm:px-8 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver a CrazyPP Hub
        </Link>
        <a
          href="/play"
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
        >
          <Glasses className="h-3.5 w-3.5" />
          Jugar en VR (/play)
        </a>
      </div>

      <div className="cpp-glass rounded-3xl p-4 sm:p-6">
        <ReplayPlayer
          replay={replay}
          sharePath={`/replays/${replay.metadata.slug}`}
          allowCreateHighlight
        />
      </div>
    </main>
  );
}

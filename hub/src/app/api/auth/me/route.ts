import { NextResponse } from "next/server";
import { defaultAuthStore, extractSessionToken } from "@/lib/auth-store";

export async function GET(request: Request) {
  const token = extractSessionToken(request);
  const ctx = defaultAuthStore.getSessionContext(token);
  if (!ctx) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }

  return NextResponse.json({
    authenticated: true,
    account: {
      id: ctx.account.id,
      email: ctx.account.email,
      role: ctx.account.role,
      createdAt: ctx.account.createdAt,
    },
    profile: ctx.profile,
    activeSessionCount: ctx.activeSessionCount,
    links: ctx.links.map(({ syncTokenHash: _hidden, ...safe }) => safe),
    progress: {
      syncSeq: ctx.progress.syncSeq,
      coinsBalance: ctx.progress.coinsBalance,
      won: ctx.progress.won,
      lost: ctx.progress.lost,
      xp: ctx.progress.xp,
      bestStreak: ctx.progress.bestStreak,
      bestRally: ctx.progress.bestRally,
      aces: ctx.progress.aces,
      comprasCount: ctx.progress.compras.length,
      achievementsCount: Object.keys(ctx.progress.achievements).length,
      recentLedger: ctx.progress.ledger.slice(-10).reverse(),
      updatedAt: ctx.progress.updatedAt,
    },
  });
}

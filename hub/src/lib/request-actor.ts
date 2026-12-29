import { defaultAuthStore, extractSessionToken } from "./auth-store";
import type { ClientSource } from "./club-types";
import { levelFromXp } from "./player-level";

export interface ResolvedActor {
  accountId: string;
  handle: string;
  displayName: string;
  level: number;
  clientSource: ClientSource;
  blockedHandles: string[];
}

/**
 * Resuelve el actor autenticado desde la cookie web (`cpp_hub_session`)
 * o desde el token de dispositivo vinculado en Meta Quest (`x-device-sync-token`,
 * o query `?deviceToken=` en GET para EventSource/SSE que no permite cabeceras).
 */
export function resolveRequestActor(request: Request): ResolvedActor | null {
  let deviceToken = request.headers.get("x-device-sync-token")?.trim();
  if (!deviceToken && request.method === "GET") {
    try {
      deviceToken = new URL(request.url).searchParams.get("deviceToken")?.trim() || "";
    } catch {
      deviceToken = "";
    }
  }
  if (deviceToken) {
    const resolved = defaultAuthStore.resolveAccountFromSyncToken(deviceToken);
    if (!resolved) return null;
    const exported = defaultAuthStore.exportAccountData(resolved.accountId);
    const prof = exported.profile as
      | { handle?: string; displayName?: string; privacy?: { blockedHandles?: string[] } }
      | undefined;
    const prog = exported.progress as { xp?: number } | null | undefined;
    return {
      accountId: resolved.accountId,
      handle: prof?.handle || "vr_player",
      displayName: prof?.displayName || "Jugador VR",
      level: levelFromXp(Number(prog?.xp ?? 0)),
      clientSource: "vr",
      blockedHandles: prof?.privacy?.blockedHandles ?? [],
    };
  }

  const ctx = defaultAuthStore.getSessionContext(extractSessionToken(request));
  if (!ctx) return null;
  return {
    accountId: ctx.account.id,
    handle: ctx.profile.handle,
    displayName: ctx.profile.displayName,
    level: levelFromXp(ctx.progress.xp),
    clientSource: "web",
    blockedHandles: ctx.profile.privacy.blockedHandles,
  };
}

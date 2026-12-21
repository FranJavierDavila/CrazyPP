import { subscribeClubEvents } from "@/lib/club-realtime";
import { ClubError, defaultClubStore } from "@/lib/club-store";
import { resolveRequestActor } from "@/lib/request-actor";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return new Response(JSON.stringify({ error: "Sesión requerida." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { slug } = await context.params;
  let clubId: string;
  try {
    const detail = defaultClubStore.getClubDetail(slug, actor.accountId);
    if (!detail.viewerRole) {
      return new Response(JSON.stringify({ error: "Solo miembros del club." }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }
    clubId = detail.club.id;
  } catch (err) {
    const status = err instanceof ClubError ? err.statusCode : 400;
    return new Response(JSON.stringify({ error: "Acceso denegado." }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }

  const encoder = new TextEncoder();
  const blocked = new Set(actor.blockedHandles.map((h) => h.toLowerCase()));

  const stream = new ReadableStream({
    start(controller) {
      const send = (eventName: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // stream cerrado
        }
      };

      send("connected", { clubId, ts: new Date().toISOString() });

      const unsub = subscribeClubEvents(clubId, (ev) => {
        if (
          ev.type === "message" &&
          blocked.has(ev.payload.authorHandle.toLowerCase())
        ) {
          return;
        }
        send(ev.type, ev.payload);
      });

      const keepAlive = setInterval(() => {
        send("ping", { ts: Date.now() });
      }, 25000);

      const cleanup = () => {
        clearInterval(keepAlive);
        unsub();
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      request.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

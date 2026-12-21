import { defaultBroadcastHub } from "@/lib/broadcast-hub";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream cerrado
        }
      };

      // Hidratación inmediata para espectadores que entran a mitad de partido (late-join)
      const snapshot = defaultBroadcastHub.createOrGetSession(matchId);
      send("init", snapshot);

      const unsubscribe = defaultBroadcastHub.subscribe(matchId, (msg) => {
        send(msg.event, msg.data);
      });

      const hb = setInterval(() => {
        send("heartbeat", { ts: Date.now() });
      }, 15000);

      request.signal.addEventListener("abort", () => {
        clearInterval(hb);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Ya cerrado
        }
      });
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

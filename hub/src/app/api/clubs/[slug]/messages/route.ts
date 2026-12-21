import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ClubError, defaultClubStore } from "@/lib/club-store";
import type { ChatChannel } from "@/lib/club-types";
import { resolveRequestActor } from "@/lib/request-actor";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Autenticación requerida." }, { status: 401 });
  }
  const { slug } = await context.params;
  const url = new URL(request.url);
  const channel = (url.searchParams.get("channel") === "announcements"
    ? "announcements"
    : "general") as ChatChannel;
  const since = url.searchParams.get("since") ?? undefined;

  try {
    const messages = defaultClubStore.listMessages(slug, actor.accountId, {
      channel,
      since,
      blockedHandles: actor.blockedHandles,
    });
    return NextResponse.json({ ok: true, messages });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error cargando mensajes." }, { status: 400 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Autenticación requerida." }, { status: 401 });
  }
  const { slug } = await context.params;
  try {
    const body = (await request.json()) as {
      text?: string;
      channel?: ChatChannel;
      clientSource?: "web" | "vr";
    };
    const message = defaultClubStore.postMessage(slug, actor, {
      text: body.text ?? "",
      channel: body.channel ?? "general",
      clientSource: actor.clientSource === "vr" ? "vr" : body.clientSource ?? "web",
    });
    return NextResponse.json({ ok: true, message }, { status: 201 });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || "Mensaje inválido." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "No se pudo enviar el mensaje." }, { status: 400 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Autenticación requerida." }, { status: 401 });
  }
  const { slug } = await context.params;
  try {
    const body = (await request.json()) as { messageId?: string };
    if (!body.messageId) {
      return NextResponse.json({ error: "messageId obligatorio." }, { status: 400 });
    }
    defaultClubStore.deleteMessage(slug, actor.accountId, body.messageId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "No se pudo eliminar el mensaje." }, { status: 400 });
  }
}

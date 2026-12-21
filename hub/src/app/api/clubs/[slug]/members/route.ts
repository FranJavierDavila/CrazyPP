import { NextResponse } from "next/server";
import { ClubError, defaultClubStore } from "@/lib/club-store";
import type { ClubRole } from "@/lib/club-types";
import { resolveRequestActor } from "@/lib/request-actor";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }
  const { slug } = await context.params;

  try {
    const body = (await request.json()) as {
      action?: "set_role" | "transfer_owner" | "mute" | "kick" | "review_request";
      targetAccountId?: string;
      role?: Exclude<ClubRole, "owner">;
      minutes?: number;
      requestId?: string;
      approve?: boolean;
    };

    if (body.action === "set_role" && body.targetAccountId && body.role) {
      const updated = defaultClubStore.updateMemberRole(
        slug,
        actor.accountId,
        body.targetAccountId,
        body.role
      );
      return NextResponse.json({ ok: true, member: updated });
    }
    if (body.action === "transfer_owner" && body.targetAccountId) {
      defaultClubStore.transferOwnership(slug, actor.accountId, body.targetAccountId);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "mute" && body.targetAccountId) {
      defaultClubStore.muteMember(
        slug,
        actor.accountId,
        body.targetAccountId,
        Number(body.minutes ?? 15)
      );
      return NextResponse.json({ ok: true });
    }
    if (body.action === "kick" && body.targetAccountId) {
      defaultClubStore.kickMember(slug, actor.accountId, body.targetAccountId);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "review_request" && body.requestId) {
      defaultClubStore.reviewJoinRequest(
        slug,
        actor.accountId,
        body.requestId,
        Boolean(body.approve)
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Acción de miembros inválida." }, { status: 400 });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error gestionando miembros." }, { status: 400 });
  }
}

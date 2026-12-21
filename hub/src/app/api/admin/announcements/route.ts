import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isAdminAuthorized } from "@/lib/beta-store";
import {
  AnnouncementError,
  defaultAnnouncementStore,
} from "@/lib/announcement-store";

export async function GET(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, ...defaultAnnouncementStore.adminList() });
}

export async function POST(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const body = await request.json();
    const item = defaultAnnouncementStore.create(body);
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Datos de anuncio inválidos." },
        { status: 400 }
      );
    }
    if (err instanceof AnnouncementError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "No se pudo crear el anuncio." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      action?: "update_settings";
      settings?: unknown;
      id?: string;
      patch?: unknown;
    };

    if (body.action === "update_settings") {
      const settings = defaultAnnouncementStore.updateSettings(
        (body.settings ?? {}) as Parameters<
          typeof defaultAnnouncementStore.updateSettings
        >[0]
      );
      return NextResponse.json({ ok: true, settings });
    }

    if (!body.id) {
      return NextResponse.json({ error: "Falta el id del anuncio." }, { status: 400 });
    }
    const item = defaultAnnouncementStore.update(
      body.id,
      (body.patch ?? {}) as Parameters<typeof defaultAnnouncementStore.update>[1]
    );
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Parámetros inválidos." },
        { status: 400 }
      );
    }
    if (err instanceof AnnouncementError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error actualizando anuncio." }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const url = new URL(request.url);
    let id = url.searchParams.get("id");
    if (!id) {
      const body = (await request.json().catch(() => ({}))) as { id?: string };
      id = body.id ?? null;
    }
    if (!id) {
      return NextResponse.json({ error: "Falta el id del anuncio." }, { status: 400 });
    }
    defaultAnnouncementStore.delete(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AnnouncementError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error eliminando anuncio." }, { status: 400 });
  }
}

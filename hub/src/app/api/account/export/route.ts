import { NextResponse } from "next/server";
import { defaultAuthStore, extractSessionToken } from "@/lib/auth-store";

export async function GET(request: Request) {
  const ctx = defaultAuthStore.getSessionContext(extractSessionToken(request));
  if (!ctx) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }
  const exported = defaultAuthStore.exportAccountData(ctx.account.id);
  return new NextResponse(JSON.stringify(exported, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="crazypp-account-${ctx.profile.handle}.json"`,
    },
  });
}

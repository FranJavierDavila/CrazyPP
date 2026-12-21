import { NextResponse } from "next/server";
import {
  buildSessionCookieHeader,
  defaultAuthStore,
  extractSessionToken,
} from "@/lib/auth-store";

export async function POST(request: Request) {
  const token = extractSessionToken(request);
  defaultAuthStore.logout(token);
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", buildSessionCookieHeader("", true));
  return res;
}

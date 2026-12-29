import { NextResponse } from "next/server";

export function corsHeaders(
  request: Request,
  methods = "GET, POST, OPTIONS"
): Record<string, string> {
  const origin = request.headers.get("origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type, x-device-sync-token",
  };
  if (origin) {
    headers["Access-Control-Allow-Credentials"] = "true";
    headers["Vary"] = "Origin";
  }
  return headers;
}

export function corsPreflight(
  request: Request,
  methods = "GET, POST, OPTIONS"
): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(request, methods),
  });
}

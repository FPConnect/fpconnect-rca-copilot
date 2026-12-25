import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { REFRESH_COOKIE, SESSION_COOKIE } from "@/lib/server-session";

export function isSameOrigin(request: NextRequest): boolean {
  // Next may normalize nextUrl to an internal hostname behind a reverse proxy.
  // Compare the browser's Origin with the HTTP Host received for this request.
  try {
    const parsed = new URL(request.headers.get("origin") || "");
    return ["https:", "http:"].includes(parsed.protocol)
      && parsed.host === request.headers.get("host");
  } catch {
    return false; // Missing or malformed Origin is rejected.
  }
}

export function sessionResponse(
  body: object,
  status: number,
  tokens: { access: string; refresh?: string } | null,
) {
  const response = NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  } as const;
  response.cookies.set(SESSION_COOKIE, tokens?.access ?? "", { ...options, maxAge: tokens ? 900 : 0 });
  if (!tokens) {
    response.cookies.set(REFRESH_COOKIE, "", { ...options, maxAge: 0 });
  } else if (tokens.refresh) {
    response.cookies.set(REFRESH_COOKIE, tokens.refresh, options);
  }
  return response;
}

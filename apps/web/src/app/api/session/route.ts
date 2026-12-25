import { NextRequest, NextResponse } from "next/server";
import { isValidSession } from "@/lib/server-session";
import { isSameOrigin, sessionResponse } from "@/lib/session-response";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : undefined;
  const body = await request.json().catch(() => null);
  const refresh = typeof body?.refresh_token === "string" ? body.refresh_token : undefined;
  if (!token || !(await isValidSession(token))) {
    return sessionResponse({ authenticated: false }, 401, null);
  }
  return sessionResponse({ authenticated: true }, 200, { access: token, refresh });
}

export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  return sessionResponse({ authenticated: false }, 200, null);
}

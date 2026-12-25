import { NextRequest, NextResponse } from "next/server";
import { REFRESH_COOKIE, renewSession } from "@/lib/server-session";
import { isSameOrigin, sessionResponse } from "@/lib/session-response";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const session = await renewSession(request.cookies.get(REFRESH_COOKIE)?.value);
  if (session.state === "ended") return sessionResponse({ authenticated: false }, 401, null);
  if (session.state === "unavailable") {
    // Cookies stay untouched: the browser tries again shortly.
    return NextResponse.json({}, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return sessionResponse({ access_token: session.accessToken }, 200, {
    access: session.accessToken,
    refresh: session.refreshToken,
  });
}

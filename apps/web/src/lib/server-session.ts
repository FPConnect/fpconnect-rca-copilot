import "server-only";

export const SESSION_COOKIE = "opspecta_session_v1";
// Browser-session cookie: no expiry is set, so it ends when the browser closes.
export const REFRESH_COOKIE = "opspecta_refresh_v1";

function apiUrl(path: string): URL | null {
  const base = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL;
  if (!base) return null;
  const url = new URL(`${base.replace(/\/$/, "")}${path}`);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") return null;
  return url;
}

export type RenewedSession =
  | { state: "active"; accessToken: string; refreshToken: string }
  | { state: "ended" }
  | { state: "unavailable" };

// Only an explicit rejection by the API ends a session. An outage must not sign people out.
export async function renewSession(refreshToken: string | undefined): Promise<RenewedSession> {
  if (!refreshToken) return { state: "ended" };
  try {
    const url = apiUrl("/auth/refresh");
    if (!url) return { state: "unavailable" };
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 401) return { state: "ended" };
    if (!response.ok) return { state: "unavailable" };
    const tokens = await response.json();
    if (typeof tokens?.access_token !== "string" || typeof tokens?.refresh_token !== "string") {
      return { state: "unavailable" };
    }
    return { state: "active", accessToken: tokens.access_token, refreshToken: tokens.refresh_token };
  } catch {
    return { state: "unavailable" };
  }
}

// The API validates the token and expiry and looks up the user. Never trust cookie presence.
export async function isValidSession(token: string | undefined): Promise<boolean> {
  if (!token || token.startsWith("fpconnect-preview-token-")) return false;
  try {
    const url = apiUrl("/auth/me");
    if (!url) return false;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const user = await response.json();
    return Boolean(user && Number.isInteger(user.id) && user.id > 0 && user.is_active !== false);
  } catch {
    return false;
  }
}

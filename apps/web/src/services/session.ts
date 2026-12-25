// Browser side of the session. The refresh token stays in an HttpOnly cookie;
// page scripts only ever hold the short-lived access token.
const TOKEN_KEY = "auth_token";
const CLIENT_KEY = "opspecta_client";
const ENDED_KEY = "opspecta_session_ended";
const RENEW_AFTER_MS = 10 * 60 * 1000;
const CHECK_EVERY_MS = 60 * 1000;

export type SessionState = "active" | "ended" | "unavailable";

let renewal: Promise<SessionState> | null = null;
let renewedAt = 0;
const listeners = new Set<() => void>();

export function getAccessToken(): string | null {
  return typeof window === "undefined" ? null : sessionStorage.getItem(TOKEN_KEY);
}

/** Client chosen by the master account in this tab. The API checks the permission. */
export function getChosenClient(): string | null {
  return typeof window === "undefined" ? null : sessionStorage.getItem(CLIENT_KEY);
}

export function chooseClient(id: number) {
  sessionStorage.setItem(CLIENT_KEY, String(id));
}

function forget() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(CLIENT_KEY);
  // Notices quote ticket titles, so they must not reach the next person on this computer.
  localStorage.removeItem("fpconnect_notifications");
  listeners.forEach((listener) => listener());
}

async function requestRenewal(): Promise<SessionState> {
  try {
    const response = await fetch("/api/session/refresh", { method: "POST", cache: "no-store" });
    if (response.status === 401) {
      forget();
      return "ended";
    }
    if (!response.ok) return "unavailable";
    const { access_token: token } = await response.json();
    if (typeof token !== "string") return "unavailable";
    sessionStorage.setItem(TOKEN_KEY, token);
    renewedAt = Date.now();
    return "active";
  } catch {
    return "unavailable";
  }
}

/** Renews the access token; simultaneous callers share one request. */
export function renewAccess(): Promise<SessionState> {
  renewal ??= requestRenewal().finally(() => {
    renewal = null;
  });
  return renewal;
}

export async function startSession(access: string, refresh?: string): Promise<boolean> {
  const response = await fetch("/api/session", {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refresh }),
    cache: "no-store",
  });
  if (!response.ok) return false;
  sessionStorage.setItem(TOKEN_KEY, access);
  renewedAt = Date.now();
  return true;
}

export async function endSession(): Promise<void> {
  forget();
  // A renewal already on its way would otherwise restore the cookies.
  if (renewal) await renewal;
  sessionStorage.removeItem(TOKEN_KEY);
  await fetch("/api/session", { method: "DELETE", cache: "no-store" }).catch(() => undefined);
  localStorage.setItem(ENDED_KEY, String(Date.now())); // Tells the other open tabs.
}

/** Runs when this browser's session ends, by logout or by expiry. */
export function onSessionEnd(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Keeps the session alive while any tab is open, including after the computer sleeps. */
export function keepSessionAlive(onEnded: () => void): () => void {
  const check = () => {
    if (getAccessToken() && Date.now() - renewedAt >= RENEW_AFTER_MS) void renewAccess();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === ENDED_KEY) forget();
  };
  listeners.add(onEnded);
  const timer = window.setInterval(check, CHECK_EVERY_MS);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("online", check);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onEnded);
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("online", check);
    window.removeEventListener("storage", onStorage);
  };
}

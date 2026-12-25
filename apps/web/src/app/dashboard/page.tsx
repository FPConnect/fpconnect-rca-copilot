import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isValidSession, REFRESH_COOKIE, SESSION_COOKIE } from "@/lib/server-session";
import { DashboardContent } from "./DashboardContent";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const store = await cookies();
  // An expired access token is renewed in the browser while the refresh cookie exists.
  if (!store.has(REFRESH_COOKIE) && !(await isValidSession(store.get(SESSION_COOKIE)?.value))) {
    redirect("/login");
  }
  return <DashboardContent />;
}

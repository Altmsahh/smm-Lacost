import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/server-session";
import LandingPage from "@/components/LandingPage";

export default async function RootPage() {
  const session = await getSessionFromCookies("dashboard:access");

  if (session?.userId) {
    redirect(session.hasPermission("admin:manage") ? "/admin" : "/home");
  }

  return <LandingPage />;
}

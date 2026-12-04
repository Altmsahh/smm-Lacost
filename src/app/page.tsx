import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/server-session";
import LandingPage from "@/components/LandingPage";

export default async function RootPage() {
  const session = await getSessionFromCookies();

  if (session?.userId) {
    redirect("/home");
  }

  return <LandingPage />;
}

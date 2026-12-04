import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/session";

export default async function RootPage() {
  const session = await getSessionFromCookies();

  if (session?.userId) {
    redirect("/home");
  }

  redirect("/login");
}

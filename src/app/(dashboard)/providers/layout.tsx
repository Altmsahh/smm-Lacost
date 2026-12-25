import { notFound } from "next/navigation";
import { authorizeServerCookies } from "@/lib/server-session";

export default async function ProvidersProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await authorizeServerCookies("providers:manage");
  if (!admin) {
    notFound();
  }

  return <>{children}</>;
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AdminGuard from "@/components/admin/AdminGuard";
import AdminNavbar from "@/components/admin/AdminNavbar";
import { authorizeServerCookies } from "@/lib/server-session";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const adminUser = await authorizeServerCookies("admin:manage");

  if (!adminUser) {
    notFound();
  }

  return (
    <AdminGuard>
      <div
        dir="ltr"
        className="flex flex-col min-h-screen bg-[#020503] text-white text-left relative selection:bg-[#00df82] selection:text-black"
      >
        {/* Ambient Neon Green Background Glow Layers */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden>
          <div className="absolute -top-32 right-1/4 w-[650px] h-[650px] bg-[#00df82]/[0.06] rounded-full blur-[140px]" />
          <div className="absolute top-1/2 -left-48 w-[550px] h-[550px] bg-[#00df82]/[0.05] rounded-full blur-[150px]" />
          <div className="absolute -bottom-40 right-10 w-[600px] h-[600px] bg-[#00df82]/[0.06] rounded-full blur-[140px]" />
          <div className="absolute inset-0 bg-grid-pattern opacity-70" />
        </div>

        <AdminNavbar adminUsername={adminUser.username} />

        <main className="flex-1 w-full p-4 sm:p-6 lg:p-8 relative z-10">
          {children}
        </main>
      </div>
    </AdminGuard>
  );
}

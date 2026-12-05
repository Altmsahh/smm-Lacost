"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";

/**
 * Verifies admin authorization against the backend (/api/admin/verify)
 * whenever a user logs in or navigates inside admin routes.
 */
export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<"checking" | "authorized" | "denied">("checking");

  useEffect(() => {
    let active = true;

    const verifyAdminBackend = async () => {
      try {
        const res = await fetch("/api/admin/verify", {
          credentials: "same-origin",
          cache: "no-store",
        });

        if (!active) return;

        if (res.ok) {
          const json = await res.json();
          if (json?.success && json?.isAdmin) {
            setStatus("authorized");
            return;
          }
        }

        setStatus("denied");
        if (res.status === 401) {
          localStorage.removeItem("auth_user");
          window.location.href = "/";
        } else {
          window.location.href = "/home";
        }
      } catch {
        if (!active) return;
        setStatus("denied");
        window.location.href = "/home";
      }
    };

    verifyAdminBackend();

    return () => {
      active = false;
    };
  }, []);

  if (status !== "authorized") {
    return (
      <div
        dir="ltr"
        className="min-h-screen flex flex-col items-center justify-center bg-[#020503] text-white gap-4"
      >
        <div className="p-4 rounded-2xl bg-emerald-950/50 border border-[#00df82]/30 text-[#00df82] shadow-[0_0_25px_rgba(0,223,130,0.2)]">
          {status === "checking" ? (
            <Loader2 className="size-8 animate-spin" />
          ) : (
            <ShieldCheck className="size-8 text-red-400" />
          )}
        </div>
        <p className="text-sm font-bold text-gray-300">
          {status === "checking"
            ? "Verifying admin permissions from backend..."
            : "Unauthorized access to Admin Panel"}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}

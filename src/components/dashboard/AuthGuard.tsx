"use client";

import React, { useEffect } from "react";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    let active = true;
    // Remove any legacy JWT stored in localStorage
    localStorage.removeItem("auth_token");

    const verifySession = async () => {
      try {
        const res = await fetch("/api/auth/me", {
          credentials: "same-origin",
        });
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("auth_user");
          window.location.href = "/";
        }
      } catch {
        // Ignore transient network errors; server layout & proxy guard routes
      }
    };

    verifySession();

    const onStorage = (e: StorageEvent) => {
      if (e.key === "auth_user" && !e.newValue) {
        window.location.href = "/login";
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return <>{children}</>;
}

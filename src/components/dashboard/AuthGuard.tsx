"use client";

import React, { useEffect } from "react";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const checkSession = () => {
      const hasCookie = /(?:^|;\s*)(?:auth_token|token)=([^;]+)/.test(document.cookie);
      const hasLocalToken = Boolean(localStorage.getItem("auth_token"));
      if (!hasCookie && !hasLocalToken) {
        window.location.href = "/login";
      }
    };

    checkSession();
    window.addEventListener("storage", checkSession);
    return () => window.removeEventListener("storage", checkSession);
  }, []);

  return <>{children}</>;
}

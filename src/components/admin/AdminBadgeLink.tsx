"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

/**
 * Checks /api/admin/verify on the backend and renders a quick link to /admin
 * only if the logged-in user holds verified admin privileges.
 */
export default function AdminBadgeLink() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/verify", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.success && json?.isAdmin) {
          setIsAdmin(true);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  if (!isAdmin) return null;

  return (
    <Link
      href="/admin"
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/70 border border-[#00df82]/50 text-[#00df82] text-xs font-extrabold transition-all shadow-[0_0_12px_rgba(0,223,130,0.2)]"
      title="لوحة تحكم الإدارة"
    >
      <ShieldCheck className="size-3.5" />
      <span className="hidden md:inline">لوحة الأدمن</span>
      <span className="md:hidden">الأدمن</span>
    </Link>
  );
}

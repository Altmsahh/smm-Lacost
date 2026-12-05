"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Users,
  ShoppingCart,
  RotateCcw,
  XCircle,
  Layers,
  MessageSquare,
  RefreshCw,
  BarChart3,
  LogOut,
  Menu,
  X,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";
import { authService } from "@/services";

const adminNavItems = [
  { key: "user", label: "Users", ar: "المستخدمين", href: "/admin/users", icon: Users },
  { key: "order", label: "Order", ar: "الطلبات", href: "/admin/orders", icon: ShoppingCart },
  { key: "refill", label: "Refill", ar: "التعويض", href: "/admin/refill", icon: RotateCcw },
  { key: "cancel", label: "Cancel", ar: "الإلغاء", href: "/admin/cancel", icon: XCircle },
  { key: "services", label: "Services", ar: "الخدمات", href: "/admin/services", icon: Layers },
  { key: "tickets", label: "Tickets", ar: "التذاكر", href: "/admin/tickets", icon: MessageSquare },
  { key: "updates", label: "Updates", ar: "التحديثات", href: "/admin/updates", icon: RefreshCw },
  { key: "reports", label: "Reports", ar: "التقارير", href: "/admin/reports", icon: BarChart3 },
];

export default function AdminNavbar({ adminUsername }: { adminUsername?: string }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/admin/orders" && pathname === "/admin") return true;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-emerald-500/25 bg-zinc-950/95 backdrop-blur-md shadow-lg shadow-black/50">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand Logo + Admin Title */}
        <div className="flex items-center gap-3 shrink-0">
          <Link href="/admin" className="flex items-center gap-2.5 group">
            <div className="relative size-9 rounded-[12px] p-0.5 border border-emerald-500/40 bg-gradient-to-br from-zinc-800 to-zinc-950 shadow-md ring-1 ring-[#00df82]/30 group-hover:border-[#00df82] transition-all">
              <div className="relative w-full h-full rounded-[9px] overflow-hidden">
                <Image
                  src="/logo-new.png"
                  alt="SMM Lacost Admin"
                  fill
                  sizes="36px"
                  className="object-contain p-0.5"
                  priority
                />
              </div>
            </div>
            <div>
              <div className="text-sm font-black tracking-tight text-white flex items-center gap-1.5">
                <span className="text-[#00df82]">SMM</span> Lacost
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/80 border border-[#00df82]/40 text-[#00df82]">
                  ADMIN
                </span>
              </div>
              {adminUsername && (
                <p className="text-[10px] text-gray-400 flex items-center gap-1">
                  <ShieldCheck className="size-3 text-[#00df82]" />
                  <span>{adminUsername}</span>
                </p>
              )}
            </div>
          </Link>
        </div>

        {/* Desktop 8-Item Navbar */}
        <nav className="hidden xl:flex items-center gap-1.5 overflow-x-auto">
          {adminNavItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${
                  active
                    ? "bg-emerald-950/70 text-[#00df82] border-[#00df82]/50 shadow-[0_0_15px_rgba(0,223,130,0.2)]"
                    : "text-gray-300 hover:text-white hover:bg-zinc-900 border-transparent hover:border-zinc-800"
                }`}
              >
                <item.icon className={`size-3.5 ${active ? "text-[#00df82]" : "text-gray-400"}`} />
                <span>{item.label}</span>
                <span className="text-[10px] opacity-70 font-normal">({item.ar})</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/home"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-gray-300 hover:text-white text-xs font-semibold transition-all"
          >
            <LayoutDashboard className="size-3.5 text-[#00df82]" />
            <span>لوحة العميل</span>
          </Link>

          <button
            onClick={() => authService.logout()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-red-950/50 border border-zinc-800 hover:border-red-800/70 text-gray-300 hover:text-red-400 text-xs font-semibold transition-all cursor-pointer"
          >
            <LogOut className="size-3.5 text-red-400" />
            <span className="hidden sm:inline">خروج</span>
          </button>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="xl:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-white hover:bg-zinc-800 cursor-pointer"
            aria-label="قائمة الإدارة"
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Sub-Navbar Strip + Dropdown */}
      <div className="xl:hidden border-t border-zinc-800/80 bg-zinc-950/95 px-3 py-2">
        <div className={`${mobileOpen ? "grid grid-cols-2 sm:grid-cols-4 gap-2" : "flex items-center gap-1.5 overflow-x-auto pb-0.5"}`}>
          {adminNavItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all border ${
                  active
                    ? "bg-emerald-950/70 text-[#00df82] border-[#00df82]/50"
                    : "text-gray-300 hover:text-white bg-zinc-900/70 border-zinc-800/80"
                }`}
              >
                <item.icon className={`size-3.5 shrink-0 ${active ? "text-[#00df82]" : "text-gray-400"}`} />
                <span>{item.label}</span>
                <span className="text-[10px] opacity-70">({item.ar})</span>
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
}

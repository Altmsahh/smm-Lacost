"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import CurrencySwitcher from "@/components/CurrencySwitcher";
import AdminBadgeLink from "@/components/admin/AdminBadgeLink";
import PwaInstallButton from "@/components/pwa/PwaInstallButton";
import { authService } from "@/services";
import { useCurrency } from "@/providers";
import type { User } from "@/types";
import { Wallet, User as UserIcon, LogOut, Bell, ChevronDown, Settings } from "lucide-react";

export default function TopNavbar() {
  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState<string>("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const { formatAmount } = useCurrency();

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    // Instant sync from client cache
    const cached = authService.getCurrentUser();
    if (cached) {
      setUser(cached);
      const name = cached.username || (cached.email ? cached.email.split("@")[0] : "");
      if (name) setUsername(name);
    }

    // Refresh from profile API
    authService.getProfile().then((fresh) => {
      if (fresh) {
        setUser(fresh);
        const name = fresh.username || (fresh.email ? fresh.email.split("@")[0] : "");
        if (name) setUsername(name);
      }
    });
  }, []);

  const displayName = username || user?.username || (user?.email ? user.email.split("@")[0] : "");

  return (
    <header className="sticky top-0 z-30 w-full border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md">
      {/* Top Main Row */}
      <div className="h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 pe-14 lg:pe-8">
        {/* Left: Mobile Logo or Desktop Balance Badge + User info */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {/* لوجو الموقع في شاشات الموبايل بدلاً من الرصيد */}
          <Link href="/home" className="sm:hidden flex items-center gap-2 group">
            <div className="relative size-8 rounded-[11px] p-0.5 border border-emerald-500/40 bg-gradient-to-br from-zinc-800 to-zinc-950 shadow-md ring-1 ring-[#00df82]/30 group-hover:border-[#00df82] group-hover:ring-[#00df82]/60 transition-all">
              <div className="relative w-full h-full rounded-[9px] overflow-hidden flex items-center justify-center">
                <Image
                  src="/logo-new.png"
                  alt="SMM Lacost"
                  fill
                  className="object-contain p-0.5"
                  priority
                />
              </div>
            </div>
            <span dir="ltr" className="text-sm font-bold tracking-tight text-white flex items-center gap-1">
              <span className="text-[#00df82] font-black drop-shadow-[0_0_8px_rgba(0,223,130,0.45)]">Smm</span>
              <span>Lacost</span>
            </span>
          </Link>

          {/* الرصيد يظهر في الشاشات العادية (Desktop) */}
          {user && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-950 border border-[#00df82]/30 shadow-sm shadow-[#00df82]/10">
              <div className="size-6 rounded-lg bg-emerald-950/70 border border-[#00df82]/40 flex items-center justify-center text-[#00df82] shrink-0">
                <Wallet className="size-3.5" />
              </div>
              <div className="flex items-baseline gap-1 font-mono">
                <span className="text-[11px] text-gray-400 font-sans hidden sm:inline">الرصيد:</span>
                <span className="text-sm font-bold text-[#00df82] drop-shadow-[0_0_8px_rgba(0,223,130,0.3)]">
                  {formatAmount(user.balance)}
                </span>
              </div>
            </div>
          )}

          {displayName && (
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <UserIcon className="size-3.5 text-[#00df82] shrink-0" />
              <span className="hidden sm:inline">مرحباً،</span>
              <strong className="text-[#00df82] font-semibold truncate max-w-[100px] sm:max-w-none">
                {displayName}
              </strong>
            </div>
          )}
        </div>

        {/* Right Desktop: Admin Link (if admin), Install App, Currency Switcher & Logout Button */}
        <div className="hidden sm:flex items-center gap-2 sm:gap-3">
          <AdminBadgeLink />

          <PwaInstallButton variant="navbar" />

          {/* زر تحويل العملة */}
          <CurrencySwitcher compact />

          {/* فاصل جمالي */}
          <div className="h-5 w-px bg-zinc-800" />

          {/* Account Dropdown Button (includes Account & Notifications) */}
          <div ref={accountMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((prev) => !prev)}
              aria-expanded={accountMenuOpen}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                accountMenuOpen
                  ? "bg-emerald-950/60 border-[#00df82]/50 text-[#00df82]"
                  : "bg-zinc-900/90 hover:bg-zinc-800 border-zinc-800 text-gray-200 hover:text-white"
              }`}
            >
              <UserIcon className="size-3.5 text-[#00df82]" />
              <span>Account</span>
              <ChevronDown
                className={`size-3.5 transition-transform ${
                  accountMenuOpen ? "rotate-180 text-[#00df82]" : "text-gray-400"
                }`}
              />
            </button>

            {accountMenuOpen && (
              <div className="absolute left-0 top-full mt-2 z-50 w-48 rounded-2xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl space-y-1">
                <Link
                  href="/account"
                  onClick={() => setAccountMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-gray-200 hover:bg-zinc-900 hover:text-[#00df82] transition-colors"
                >
                  <Settings className="size-3.5 text-[#00df82]" />
                  <span>الحساب</span>
                </Link>
                <Link
                  href="/notifications"
                  onClick={() => setAccountMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-gray-200 hover:bg-zinc-900 hover:text-[#00df82] transition-colors"
                >
                  <Bell className="size-3.5 text-[#00df82]" />
                  <span>الإشعارات</span>
                </Link>
              </div>
            )}
          </div>

          {/* زر تسجيل الخروج */}
          <button
            onClick={() => authService.logout()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900/90 hover:bg-red-950/40 border border-zinc-800 hover:border-red-800/60 text-gray-300 hover:text-red-400 text-xs font-semibold transition-all duration-200 cursor-pointer shadow-sm group"
            title="تسجيل الخروج من الحساب"
          >
            <LogOut className="size-3.5 text-gray-400 group-hover:text-red-400 transition-colors" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>

      {/* Mobile Sub-Bar: ينزل تحت الـ nav في شاشات الموبايل */}
      <div className="sm:hidden flex items-center justify-between gap-2 px-3 py-2 border-t border-zinc-800/80 bg-zinc-950/95 overflow-x-auto">
        {/* الرصيد في الموبايل */}
        {user && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-[#00df82]/30 text-xs shrink-0">
            <Wallet className="size-3 text-[#00df82]" />
            <span className="font-mono font-bold text-[#00df82]">{formatAmount(user.balance)}</span>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <AdminBadgeLink />
          {/* العملة */}
          <CurrencySwitcher compact />
          <Link
            href="/account"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-gray-200 hover:text-[#00df82] text-xs font-bold shrink-0"
          >
            <UserIcon className="size-3 text-[#00df82]" />
            <span>Account</span>
          </Link>
          <Link
            href="/notifications"
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-gray-200 hover:text-[#00df82] text-xs font-bold shrink-0"
            title="الإشعارات"
          >
            <Bell className="size-3 text-[#00df82]" />
          </Link>
          <PwaInstallButton variant="icon" />
        </div>

        {/* زر تسجيل الخروج */}
        <button
          onClick={() => authService.logout()}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-red-950/50 border border-zinc-800 text-gray-300 hover:text-red-400 text-xs font-bold transition-all cursor-pointer shrink-0"
          title="تسجيل الخروج"
        >
          <LogOut className="size-3 text-red-400" />
          <span>خروج</span>
        </button>
      </div>
    </header>
  );
}


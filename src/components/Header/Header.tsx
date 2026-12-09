"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Home, LogIn, Menu, UserPlus, X } from "lucide-react";
import CurrencySwitcher from "@/components/CurrencySwitcher";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import PwaInstallButton from "@/components/pwa/PwaInstallButton";

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link className="flex items-center gap-3 group" href="/">
          <div className="relative size-10 rounded-[15px] p-0.5 border border-emerald-500/40 bg-gradient-to-br from-zinc-800 to-zinc-950 shadow-md ring-1 ring-[#00df82]/30 group-hover:border-[#00df82] group-hover:ring-[#00df82]/60 group-hover:shadow-[0_0_20px_rgba(0,223,130,0.35)] group-hover:scale-105 transition-all duration-300">
            <div className="relative w-full h-full rounded-[12px] overflow-hidden flex items-center justify-center">
              <Image
                src="/logo-new.png"
                alt="SMM Lacost"
                fill
                className="object-contain p-0.5"
                priority
              />
            </div>
          </div>
          <span dir="ltr" className="text-xl font-bold tracking-tight text-white">
            <span className="text-[#00df82] font-black drop-shadow-[0_0_10px_rgba(0,223,130,0.45)]">
              SMM
            </span>{" "}
            Lacost
          </span>
        </Link>

        {/* Menu Button & Dropdown */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label="القائمة"
            className={`inline-flex items-center justify-center size-10 rounded-xl border transition-all duration-200 cursor-pointer ${
              menuOpen
                ? "bg-emerald-950/60 border-[#00df82]/60 text-[#00df82] shadow-[0_0_18px_rgba(0,223,130,0.2)]"
                : "bg-zinc-900/90 hover:bg-zinc-800 border-zinc-800 hover:border-[#00df82]/40 text-gray-200 hover:text-white"
            }`}
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>

          {menuOpen && (
            <nav
              aria-label="القائمة الرئيسية"
              className="absolute end-0 top-full mt-3 z-50 w-72 rounded-2xl border border-zinc-800 bg-zinc-950/95 backdrop-blur-xl p-3 shadow-2xl shadow-black/70 space-y-3"
            >
              <div className="space-y-1.5">
                <Link
                  href="/"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-gray-200 hover:text-[#00df82] hover:bg-zinc-900/90 transition-colors"
                >
                  <Home className="size-4 text-[#00df82]" />
                  <span>الرئيسية</span>
                </Link>

                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-gray-200 hover:text-[#00df82] hover:bg-zinc-900/90 transition-colors"
                >
                  <LogIn className="size-4 text-[#00df82]" />
                  <span>تسجيل الدخول</span>
                </Link>

                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-extrabold bg-[#00df82] hover:bg-[#10e57a] text-black transition-all shadow-md shadow-[#00df82]/25"
                >
                  <UserPlus className="size-4" />
                  <span>إنشاء حساب جديد</span>
                </Link>

                <PwaInstallButton
                  variant="sidebar"
                  onClickAfter={() => setMenuOpen(false)}
                />
              </div>

              <div className="h-px bg-zinc-800/80" />

              <div className="space-y-2.5 px-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-400">العملة</span>
                  <CurrencySwitcher compact />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-400">اللغة</span>
                  <LanguageSwitcher />
                </div>
              </div>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;

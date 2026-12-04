"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ShieldAlert, LogIn, UserPlus, LayoutDashboard, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authService } from "@/services";

export default function NotFound() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let active = true;
    setMounted(true);
    setIsAuthenticated(authService.isAuthenticated());

    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((res) => {
        if (active) setIsAuthenticated(res.ok);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="relative min-h-screen flex items-center justify-center px-4 py-12 bg-[#020503] text-white overflow-hidden selection:bg-[#00df82] selection:text-black">
      {/* Ambient Neon Green Background Glow Layers */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden>
        <div className="absolute -top-32 right-1/4 w-[650px] h-[650px] bg-[#00df82]/[0.08] rounded-full blur-[140px]" />
        <div className="absolute top-1/2 -left-48 w-[550px] h-[550px] bg-[#00df82]/[0.06] rounded-full blur-[150px]" />
        <div className="absolute -bottom-40 right-10 w-[600px] h-[600px] bg-[#00df82]/[0.07] rounded-full blur-[140px]" />
        <div className="absolute inset-0 bg-grid-pattern opacity-80" />
      </div>

      {/* Main Server Card */}
      <div className="relative z-10 w-full max-w-lg rounded-3xl border border-emerald-500/25 bg-zinc-950/90 backdrop-blur-xl p-7 sm:p-10 shadow-2xl shadow-black/80 text-center space-y-7">
        {/* Top Glowing Line */}
        <div className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[#00df82]/60 to-transparent" />

        {/* Brand Logo Header */}
        <div className="flex flex-col items-center justify-center gap-3">
          <div className="relative size-20 rounded-[22px] p-1 border border-emerald-500/40 bg-gradient-to-br from-zinc-800 to-zinc-950 shadow-2xl ring-1 ring-[#00df82]/30 shadow-[#00df82]/15">
            <div className="relative w-full h-full rounded-[18px] overflow-hidden flex items-center justify-center">
              <Image
                src="/logo-new.png"
                alt="SMM Lacost Logo"
                fill
                className="object-contain p-1"
                priority
              />
            </div>
          </div>

          <div className="text-center">
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              <span className="text-[#00df82] font-black drop-shadow-[0_0_12px_rgba(0,223,130,0.45)]">
                SMM
              </span>{" "}
              <span>Lacost</span>
            </h1>
            <p className="text-[11px] text-[#00df82]/80 uppercase tracking-widest font-mono font-semibold mt-0.5">
              Luxury Panel
            </p>
          </div>
        </div>

        {/* 404 Error Display */}
        <div className="space-y-3 py-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-red-950/50 border border-red-500/30 text-red-400 text-xs font-bold">
            <ShieldAlert className="size-3.5" />
            <span>خطأ في الوصول للمسار</span>
          </div>

          <div className="relative inline-block w-full">
            <div className="text-7xl sm:text-8xl font-black font-mono tracking-tighter text-[#00df82] drop-shadow-[0_0_30px_rgba(0,223,130,0.45)] select-none">
              404
            </div>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-white">
            الصفحة غير موجودة أو محمية
          </h2>
          <p className="text-sm text-gray-400 leading-relaxed max-w-md mx-auto">
            عذراً، المسار الذي تحاول الوصول إليه غير متاح، أو يجب عليك تسجيل الدخول أو إنشاء حساب أولاً للدخول إلى لوحة تحكم سيرفر{" "}
            <span className="text-[#00df82] font-semibold">SMM Lacost</span>.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          {mounted && isAuthenticated ? (
            <>
              <Link href="/home" className="w-full sm:w-auto flex-1">
                <Button className="w-full h-11 gap-2 bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold rounded-xl shadow-lg shadow-[#00df82]/25 cursor-pointer transition-all">
                  <LayoutDashboard className="size-4" />
                  <span>العودة للوحة التحكم</span>
                </Button>
              </Link>
              <Link href="/services" className="w-full sm:w-auto flex-1">
                <Button
                  variant="outline"
                  className="w-full h-11 gap-2 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-white font-bold rounded-xl cursor-pointer transition-all"
                >
                  <Layers className="size-4 text-[#00df82]" />
                  <span>تصفح الخدمات</span>
                </Button>
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="w-full sm:w-auto flex-1">
                <Button className="w-full h-11 gap-2 bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold rounded-xl shadow-lg shadow-[#00df82]/25 cursor-pointer transition-all">
                  <LogIn className="size-4" />
                  <span>تسجيل الدخول</span>
                </Button>
              </Link>
              <Link href="/register" className="w-full sm:w-auto flex-1">
                <Button
                  variant="outline"
                  className="w-full h-11 gap-2 border-[#00df82]/40 bg-emerald-950/30 hover:bg-emerald-950/60 text-[#00df82] font-bold rounded-xl cursor-pointer transition-all"
                >
                  <UserPlus className="size-4" />
                  <span>إنشاء حساب جديد</span>
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Bottom Status Footer */}
        <div className="pt-4 border-t border-zinc-800/80 flex items-center justify-center gap-2 text-xs text-gray-500">
          <span className="size-2 rounded-full bg-[#00df82] animate-pulse" />
          <span>نظام الحماية نشط — سيرفر SMM Lacost</span>
        </div>
      </div>
    </main>
  );
}

"use client";

import React from "react";
import { Download, Smartphone } from "lucide-react";
import { usePwaInstall } from "./PwaInstallProvider";

interface PwaInstallButtonProps {
  variant?: "navbar" | "icon" | "sidebar" | "hero";
  className?: string;
  onClickAfter?: () => void;
}

export default function PwaInstallButton({
  variant = "navbar",
  className = "",
  onClickAfter,
}: PwaInstallButtonProps) {
  const { isInstalled, triggerInstall } = usePwaInstall();

  // إخفاء الزر تلقائياً إذا كان المستخدم قد فتح التطبيق المثبّت بالفعل
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    await triggerInstall();
    onClickAfter?.();
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleClick}
        title="تحميل وتثبيت التطبيق على الهاتف"
        aria-label="تحميل التطبيق"
        className={`inline-flex items-center justify-center size-8 rounded-lg border border-[#00df82]/40 bg-emerald-950/50 text-[#00df82] hover:bg-[#00df82] hover:text-black transition-all cursor-pointer shrink-0 shadow-sm shadow-[#00df82]/15 ${className}`}
      >
        <Download className="size-4" />
      </button>
    );
  }

  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-l from-emerald-950/70 to-zinc-900 border border-[#00df82]/40 text-[#00df82] hover:bg-[#00df82] hover:text-black transition-all duration-200 cursor-pointer shadow-[0_0_15px_rgba(0,223,130,0.12)] group ${className}`}
      >
        <Smartphone className="size-[18px] shrink-0" />
        <span className="flex-1 text-right">تحميل التطبيق</span>
        <Download className="size-4 shrink-0" />
      </button>
    );
  }

  if (variant === "hero") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 border border-zinc-700 bg-zinc-900/90 hover:bg-zinc-800 hover:border-[#00df82]/50 text-white font-bold rounded-xl px-6 h-12 cursor-pointer transition-all text-sm shadow-lg ${className}`}
      >
        <Download className="size-4 text-[#00df82]" />
        <span>تحميل التطبيق على الهاتف</span>
      </button>
    );
  }

  // Default: "navbar"
  return (
    <button
      type="button"
      onClick={handleClick}
      title="تحميل وتثبيت التطبيق على الهاتف"
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#00df82]/40 bg-emerald-950/40 hover:bg-[#00df82] text-[#00df82] hover:text-black text-xs font-extrabold transition-all duration-200 cursor-pointer shadow-sm shadow-[#00df82]/15 shrink-0 ${className}`}
    >
      <Download className="size-3.5 shrink-0" />
      <span>تحميل التطبيق</span>
    </button>
  );
}

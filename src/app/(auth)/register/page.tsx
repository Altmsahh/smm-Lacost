import type { Metadata } from "next";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import RegisterForm from "./RegisterForm";

export const metadata: Metadata = {
  title: "إنشاء حساب جديد",
  description: "أنشئ حسابك مجاناً في سيرفر Smm Lacost وابدأ طلب خدمات السوشيال ميديا بأفضل الأسعار.",
  alternates: {
    canonical: "/register",
  },
};

function RegisterPage() {
  return (
    <section className="my-8 flex items-center justify-center px-4 min-h-[85vh]">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-950 p-6 sm:p-10 shadow-2xl">
        <Link href="/" className="flex flex-col items-center justify-center gap-3 mb-6 group">
          <div className="relative size-20 rounded-[22px] p-1 border border-zinc-700/80 bg-gradient-to-br from-zinc-800 to-zinc-950 shadow-2xl ring-1 ring-white/10 group-hover:border-[#00df82]/60 transition-colors">
            <div className="relative w-full h-full rounded-[18px] overflow-hidden flex items-center justify-center">
              <Image
                src="/logo-new.png"
                alt="SMM Lacost Logo"
                fill
                sizes="80px"
                className="object-contain p-1"
                priority
              />
            </div>
          </div>
          <div className="text-center">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              <span className="text-gray-400">SMM</span> Lacost
            </h2>
            <p className="text-xs text-gray-500 uppercase tracking-widest font-mono mt-0.5">
              Create Your Account
            </p>
          </div>
        </Link>
        <RegisterForm />
      </div>
    </section>
  );
}

export default RegisterPage;

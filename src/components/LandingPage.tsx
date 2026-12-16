"use client";

import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import { Zap, ShieldCheck, Globe, UserPlus, LogIn } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import Header from "@/components/Header/Header";
import PwaInstallButton from "@/components/pwa/PwaInstallButton";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";

const features = [
  { icon: Zap, key: "fast" },
  { icon: ShieldCheck, key: "secure" },
  { icon: Globe, key: "global" },
] as const;

const featureDetails: Record<string, { title: string; description: string }> = {
  fast: {
    title: "سرعة فائقة",
    description: "تبدأ الطلبات بالمعالجة والتنفيذ فور تأكيدها خلال ثوانٍ معدودة.",
  },
  secure: {
    title: "أمان بنسبة 100%",
    description: "بياناتك ومعاملاتك المالية محمية ومشفرة بأعلى معايير الأمان.",
  },
  global: {
    title: "تغطية عالمية شاملة",
    description: "خدمات متكاملة لكافة منصات التواصل الاجتماعي الأكثر شهرة عالمياً.",
  },
};

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.15, duration: 0.5, ease: "easeOut" as const },
  }),
};

export default function LandingPage() {
  const t = useTranslations();

  return (
    <main className="flex min-h-screen flex-col bg-[#020503] text-white selection:bg-[#00df82] selection:text-black">
      <Header />

      {/* ── Hero ── */}
      <section className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16 sm:py-24">
        {/* Subtle Luxury Gradient glow background */}
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
          <div className="absolute left-1/2 top-0 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-br from-[#00df82]/15 via-emerald-950/20 to-transparent blur-3xl" />
          <div className="absolute inset-0 bg-grid-pattern opacity-70" />
        </div>

        <div className="mx-auto max-w-3xl text-center space-y-6">
          {/* Logo */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45 }}
            className="flex justify-center"
          >
            <div className="relative size-24 rounded-[26px] p-1 border border-emerald-500/40 bg-gradient-to-br from-zinc-800 to-zinc-950 shadow-2xl ring-1 ring-[#00df82]/30 shadow-[#00df82]/15">
              <div className="relative w-full h-full rounded-[22px] overflow-hidden flex items-center justify-center">
                <Image
                  src="/logo-new.png"
                  alt="SMM Lacost Logo"
                  fill
                  sizes="96px"
                  className="object-contain p-1"
                  priority
                />
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="inline-block text-xs font-semibold px-4 py-1.5 rounded-full bg-emerald-950/60 border border-[#00df82]/40 text-[#00df82] uppercase tracking-widest font-mono font-bold shadow-[0_0_15px_rgba(0,223,130,0.15)]">
              The Premier SMM Platform
            </span>
          </motion.div>

          <motion.h1
            className="text-4xl font-extrabold tracking-tight sm:text-6xl text-white"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            {t("app.title")}
          </motion.h1>

          <motion.p
            className="text-lg text-gray-300 sm:text-xl max-w-2xl mx-auto leading-relaxed"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
          >
            {t("app.description")}
          </motion.p>

          <motion.div
            className="pt-4 flex flex-wrap items-center justify-center gap-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.6 }}
          >
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold rounded-xl px-7 h-12 shadow-lg shadow-[#00df82]/30 cursor-pointer transition-all text-sm"
            >
              <LogIn className="h-4 w-4" />
              <span>تسجيل الدخول</span>
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 border border-[#00df82]/40 bg-emerald-950/30 hover:bg-emerald-950/60 text-[#00df82] font-bold rounded-xl px-7 h-12 cursor-pointer transition-all text-sm"
            >
              <UserPlus className="h-4 w-4" />
              <span>إنشاء حساب جديد</span>
            </Link>
            <GoogleAuthButton
              from="login"
              label="الدخول بجوجل (Gmail)"
              className="!w-auto !h-12 !px-6 !bg-white !text-black !border-white hover:!bg-gray-200 font-bold shadow-lg shadow-white/10"
            />
            <PwaInstallButton variant="hero" />
          </motion.div>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="border-t border-zinc-800/80 bg-zinc-950/60 px-4 py-16">
        <div className="mx-auto grid max-w-5xl gap-8 sm:grid-cols-3">
          {features.map(({ icon: Icon, key }, i) => (
            <motion.div
              key={key}
              custom={i}
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.3 }}
              className="group rounded-2xl border border-zinc-800 bg-zinc-950/80 p-6 shadow-md transition-all hover:border-[#00df82]/40 hover:shadow-[0_0_25px_rgba(0,223,130,0.15)]"
            >
              <div className="mb-4 inline-flex rounded-xl bg-emerald-950/60 border border-[#00df82]/30 p-3 text-[#00df82] group-hover:scale-110 transition-transform">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-white">
                {featureDetails[key].title}
              </h3>
              <p className="mt-1.5 text-sm text-gray-300 leading-relaxed">
                {featureDetails[key].description}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-zinc-800/80 bg-[#020503] px-4 py-8 text-xs text-gray-400">
        <div className="mx-auto max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-right">
            <span dir="ltr" className="font-bold text-white">
              <span className="text-[#00df82]">Smm</span> Lacost
            </span>{" "}
            <span>— منصة خدمات التسويق عبر السوشيال ميديا (تيك توك، انستغرام، فيسبوك، يوتيوب، تليجرام).</span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <Link href="/login" className="hover:text-[#00df82] transition-colors">
              تسجيل الدخول
            </Link>
            <Link href="/register" className="hover:text-[#00df82] transition-colors">
              إنشاء حساب
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

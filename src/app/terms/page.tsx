import React from "react";
import Header from "@/components/Header/Header";
import TermsContent from "@/components/TermsContent";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "شروط الاستخدام | Lacost SMM",
  description: "شروط وأحكام استخدام موقع Lacost SMM Panel",
};

export default function PublicTermsPage() {
  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#00df82] selection:text-black">
      <Header />
      <main className="px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <TermsContent />
      </main>
      <footer className="border-t border-zinc-800/80 bg-zinc-950 py-6 text-center text-xs text-gray-500">
        <p>© {new Date().getFullYear()} Lacost SMM. جميع الحقوق محفوظة.</p>
      </footer>
    </div>
  );
}

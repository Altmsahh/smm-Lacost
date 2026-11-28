import React from "react";
import TermsContent from "@/components/TermsContent";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "شروط الاستخدام | Lacost SMM",
  description: "شروط وأحكام استخدام موقع Lacost SMM Panel",
};

export default function DashboardTermsPage() {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <TermsContent />
    </div>
  );
}

import React from "react";
import TermsContent from "@/components/TermsContent";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "شروط الاستخدام | Smm Lacost",
  description: "شروط وأحكام استخدام موقع Smm Lacost",
};

export default function DashboardTermsPage() {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <TermsContent />
    </div>
  );
}

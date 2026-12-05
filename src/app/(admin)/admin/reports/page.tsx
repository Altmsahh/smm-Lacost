"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart3,
  DollarSign,
  Users,
  ShoppingCart,
  Layers,
  RotateCcw,
  RefreshCw,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminReportsPage() {
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/reports", { credentials: "same-origin" });
      const json = await res.json();
      if (json.success) setSummary(json.data?.summary);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <BarChart3 className="size-7 text-[#00df82]" />
            <span>التقارير والإحصائيات المالية (Reports)</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            ملخص الأداء المالي للسيرفر، الإيداعات، الطلبات، والعملاء في قاعدة البيانات.
          </p>
        </div>

        <Button
          onClick={loadReports}
          variant="outline"
          className="gap-2 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl cursor-pointer w-fit"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin text-[#00df82]" : ""}`} />
          <span>تحديث التقرير</span>
        </Button>
      </div>

      {loading || !summary ? (
        <div className="p-12 rounded-2xl border border-zinc-800 bg-zinc-950/80 text-center text-gray-400">
          <Clock className="size-6 animate-spin inline-block ml-2 text-[#00df82]" />
          جاري تجهيز التقارير...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl border border-[#00df82]/30 bg-zinc-950/90 space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>إجمالي مبيعات الطلبات</span>
              <DollarSign className="size-4 text-[#00df82]" />
            </div>
            <div className="text-2xl font-black font-mono text-[#00df82]">
              ${Number(summary.totalRevenueUsd).toFixed(2)}
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-950/90 space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>إجمالي الإيداعات</span>
              <DollarSign className="size-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black font-mono text-white">
              ${Number(summary.totalDepositsUsd).toFixed(2)}
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-950/90 space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>إجمالي الاستردادات</span>
              <RotateCcw className="size-4 text-purple-400" />
            </div>
            <div className="text-2xl font-black font-mono text-white">
              ${Number(summary.totalRefundsUsd).toFixed(2)}
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-950/90 space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>العملاء (نشط / الإجمالي)</span>
              <Users className="size-4 text-[#00df82]" />
            </div>
            <div className="text-2xl font-black font-mono text-white">
              {summary.activeUsers} / {summary.totalUsers}
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-950/90 space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>إجمالي الطلبات</span>
              <ShoppingCart className="size-4 text-[#00df82]" />
            </div>
            <div className="text-2xl font-black font-mono text-white">
              {summary.totalOrders}
            </div>
            <p className="text-[11px] text-gray-400">
              معلق: {summary.pendingOrders} • جاري: {summary.inProgressOrders}
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-950/90 space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>الطلبات المكتملة</span>
              <ShoppingCart className="size-4 text-[#00df82]" />
            </div>
            <div className="text-2xl font-black font-mono text-[#00df82]">
              {summary.completedOrders}
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-950/90 space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>الملغاة والمعوضة</span>
              <RotateCcw className="size-4 text-red-400" />
            </div>
            <div className="text-2xl font-black font-mono text-red-300">
              {summary.cancelledOrders + summary.refundedOrders}
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-950/90 space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>الخدمات المفعلة</span>
              <Layers className="size-4 text-[#00df82]" />
            </div>
            <div className="text-2xl font-black font-mono text-white">
              {summary.activeServices} / {summary.totalServices}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

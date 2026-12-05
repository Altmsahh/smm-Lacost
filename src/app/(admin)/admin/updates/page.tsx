"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw, Clock, Activity, ShoppingCart, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminUpdatesPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadUpdates = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/reports", { credentials: "same-origin" });
      const json = await res.json();
      if (json.success) setData(json.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUpdates();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <RefreshCw className="size-7 text-[#00df82]" />
            <span>Live Server Updates</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Monitor recent order status updates, balance adjustments, and deposit logs in real time.
          </p>
        </div>

        <Button
          onClick={loadUpdates}
          variant="outline"
          className="gap-2 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl cursor-pointer w-fit"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin text-[#00df82]" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {loading ? (
        <div className="p-12 rounded-2xl border border-zinc-800 bg-zinc-950/80 text-center text-gray-400">
          <Clock className="size-6 animate-spin inline-block mr-2 text-[#00df82]" />
          Loading updates...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-zinc-800 pb-3">
              <ShoppingCart className="size-4 text-[#00df82]" />
              <span>Recent Order Updates</span>
            </h2>
            <div className="space-y-2.5">
              {(data?.recentOrders || []).map((o: any) => (
                <div
                  key={o.id}
                  className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800/80 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      Order #{o.id} — {o.serviceName}
                    </div>
                    <div className="text-gray-400">
                      User: {o.user?.username} • Qty: {o.quantity.toLocaleString()}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-950/60 border border-[#00df82]/30 text-[#00df82] font-bold shrink-0 uppercase">
                    {o.status}
                  </span>
                </div>
              ))}
              {(!data?.recentOrders || data.recentOrders.length === 0) && (
                <p className="text-xs text-gray-500 text-center py-6">No recent order updates.</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-zinc-800 pb-3">
              <Wallet className="size-4 text-[#00df82]" />
              <span>Recent Balance & Transactions</span>
            </h2>
            <div className="space-y-2.5">
              {(data?.recentTransactions || []).map((t: any) => (
                <div
                  key={t.id}
                  className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800/80 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{t.description}</div>
                    <div className="text-gray-400 flex items-center gap-1.5 mt-0.5">
                      <Activity className="size-3 text-[#00df82]" />
                      <span>{t.user?.username} • {t.type}</span>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-[#00df82] shrink-0">
                    ${Number(t.amount).toFixed(2)}
                  </span>
                </div>
              ))}
              {(!data?.recentTransactions || data.recentTransactions.length === 0) && (
                <p className="text-xs text-gray-500 text-center py-6">No recent transactions recorded.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

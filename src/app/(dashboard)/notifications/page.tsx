"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  ShoppingCart,
  Wallet,
  Ticket,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface NotificationItem {
  id: string;
  kind: "order" | "deposit" | "ticket" | "security";
  title: string;
  body: string;
  href: string;
  createdAt: string;
}

function getKindMeta(kind: NotificationItem["kind"]) {
  switch (kind) {
    case "deposit":
      return {
        icon: Wallet,
        badge: "bg-emerald-950/60 text-[#00df82] border-[#00df82]/35",
      };
    case "ticket":
      return {
        icon: Ticket,
        badge: "bg-blue-950/60 text-blue-300 border-blue-800/40",
      };
    case "security":
      return {
        icon: ShieldCheck,
        badge: "bg-purple-950/60 text-purple-300 border-purple-800/40",
      };
    case "order":
    default:
      return {
        icon: ShoppingCart,
        badge: "bg-zinc-900 text-gray-200 border-zinc-700",
      };
  }
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", { credentials: "same-origin" });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setItems(json.data);
      }
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 text-white">
      <div className="rounded-3xl border border-zinc-800/90 bg-gradient-to-l from-emerald-950/35 via-zinc-950 to-zinc-950 p-5 sm:p-6 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5 text-white">
            <Bell className="size-7 text-[#00df82]" />
            <span>الإشعارات</span>
          </h1>
          <p className="text-xs sm:text-sm text-gray-400">
            متابعة آخر تحديثات الطلبات، الإيداعات، الردود على التذاكر، وتنبيهات الأمان
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={fetchNotifications}
            disabled={loading}
            className="h-10 px-4 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            <RefreshCw className={`size-4 ml-1.5 text-[#00df82] ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>

          <Link
            href="/account"
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-950/60 hover:bg-emerald-950/90 border border-[#00df82]/40 text-[#00df82] text-xs font-extrabold transition-colors"
          >
            <ArrowRight className="size-4" />
            <span>العودة للحساب</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-12 text-center text-gray-400 text-sm">
          <Clock className="size-5 animate-spin inline-block ml-2 text-[#00df82]" />
          جاري تحميل الإشعارات...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-14 text-center space-y-2">
          <Bell className="size-10 mx-auto text-gray-600" />
          <p className="text-base font-bold text-gray-300">لا توجد إشعارات حالياً</p>
          <p className="text-xs text-gray-500">ستظهر هنا التحديثات الخاصة بطلباتك وإيداعاتك وتذاكرك.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const meta = getKindMeta(item.kind);
            const Icon = meta.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                className="block rounded-2xl border border-zinc-800 bg-zinc-950/90 hover:border-[#00df82]/40 hover:bg-zinc-900/70 p-4 transition-all shadow-md"
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={`size-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.badge}`}
                  >
                    <Icon className="size-4" />
                  </span>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-extrabold text-white">{item.title}</h2>
                      <span className="text-[11px] font-mono text-gray-500">
                        {new Date(item.createdAt).toLocaleString("ar-EG")}
                      </span>
                    </div>
                    <p className="text-xs text-gray-300 leading-relaxed">{item.body}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

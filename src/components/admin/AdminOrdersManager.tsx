"use client";

import React, { useEffect, useState } from "react";
import {
  ShoppingCart,
  Search,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  RotateCcw,
  XCircle,
  Clock,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { sanitizeSearchInput } from "@/lib/validators";

type OrderStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "partial"
  | "cancelled"
  | "refunded";

interface AdminOrder {
  id: number;
  serviceId: number;
  serviceName: string;
  link: string;
  quantity: number;
  charge: number;
  startCount: number | null;
  remains: number | null;
  status: OrderStatus;
  createdAt: string;
  user: {
    id: string;
    username: string;
    email: string;
  };
}

const statusLabels: Record<OrderStatus, { label: string; badge: string }> = {
  pending: {
    label: "قيد الانتظار",
    badge: "bg-amber-950/50 text-amber-300 border-amber-700/50",
  },
  in_progress: {
    label: "قيد التنفيذ",
    badge: "bg-blue-950/50 text-blue-300 border-blue-700/50",
  },
  completed: {
    label: "مكتمل",
    badge: "bg-emerald-950/60 text-[#00df82] border-[#00df82]/40",
  },
  partial: {
    label: "مكتمل جزئياً",
    badge: "bg-orange-950/50 text-orange-300 border-orange-700/50",
  },
  cancelled: {
    label: "ملغي (مسترد)",
    badge: "bg-red-950/50 text-red-300 border-red-700/50",
  },
  refunded: {
    label: "تم التعويض",
    badge: "bg-purple-950/50 text-purple-300 border-purple-700/50",
  },
};

export default function AdminOrdersManager({
  mode = "all",
  title,
  subtitle,
}: {
  mode?: "all" | "refill" | "cancel";
  title: string;
  subtitle: string;
}) {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(
    mode === "cancel" ? "pending" : mode === "refill" ? "completed" : "all"
  );
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadOrders = async (q = search, st = statusFilter) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (st && st !== "all") params.set("status", st);
      if (q.trim()) params.set("q", q.trim());

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        credentials: "same-origin",
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setOrders(json.data);
      }
    } catch {
      setFeedback({ type: "err", text: "تعذر تحميل الطلبات من الخادم" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders(search, statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleUpdateOrder = async (
    orderId: number,
    patch: { status?: OrderStatus; startCount?: number; remains?: number }
  ) => {
    setUpdatingId(orderId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, ...patch }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "فشل تحديث الطلب" });
      } else {
        setFeedback({ type: "ok", text: json.message || "تم تحديث الطلب بنجاح" });
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, ...json.data } : o))
        );
      }
    } catch {
      setFeedback({ type: "err", text: "خطأ في الاتصال بالخادم" });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            {mode === "refill" ? (
              <RotateCcw className="size-7 text-[#00df82]" />
            ) : mode === "cancel" ? (
              <XCircle className="size-7 text-red-400" />
            ) : (
              <ShoppingCart className="size-7 text-[#00df82]" />
            )}
            <span>{title}</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">{subtitle}</p>
        </div>

        <Button
          onClick={() => loadOrders()}
          variant="outline"
          className="gap-2 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl cursor-pointer w-fit"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin text-[#00df82]" : ""}`} />
          <span>تحديث الطلبات</span>
        </Button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-950/50 border-[#00df82]/40 text-[#00df82]"
              : "bg-red-950/50 border-red-800 text-red-300"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="size-4 shrink-0" />
          ) : (
            <AlertCircle className="size-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadOrders();
          }}
          className="relative flex-1 flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 size-4 text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(sanitizeSearchInput(e.target.value))}
              maxLength={80}
              placeholder="ابحث برقم الطلب، اسم العميل، الخدمة، أو الرابط..."
              className="w-full h-11 pr-11 pl-4 rounded-xl border border-zinc-800 bg-zinc-950 text-white text-sm placeholder:text-gray-500 focus:outline-none focus:ring-1 focus:ring-[#00df82]"
            />
          </div>
          <Button
            type="submit"
            className="h-11 px-5 bg-[#00df82] hover:bg-[#10e57a] text-black font-bold rounded-xl cursor-pointer"
          >
            بحث
          </Button>
        </form>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-11 px-4 rounded-xl border border-zinc-800 bg-zinc-950 text-white text-sm focus:outline-none focus:ring-1 focus:ring-[#00df82]"
        >
          <option value="all">جميع الحالات</option>
          <option value="pending">قيد الانتظار (Pending)</option>
          <option value="in_progress">قيد التنفيذ (In Progress)</option>
          <option value="completed">مكتمل (Completed)</option>
          <option value="partial">جزئي (Partial)</option>
          <option value="cancelled">ملغي (Cancelled)</option>
          <option value="refunded">معوّض (Refunded)</option>
        </select>
      </div>

      {/* Orders Table */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-zinc-900/90 border-b border-zinc-800 text-xs text-gray-400">
              <tr>
                <th className="p-3.5">#</th>
                <th className="p-3.5">العميل</th>
                <th className="p-3.5">الخدمة والرابط</th>
                <th className="p-3.5">الكمية / البدء / المتبقي</th>
                <th className="p-3.5">التكلفة</th>
                <th className="p-3.5">الحالة</th>
                <th className="p-3.5">التحكم المباشر</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-gray-400">
                    <Clock className="size-5 animate-spin inline-block ml-2 text-[#00df82]" />
                    جاري تحميل الطلبات...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-gray-500">
                    لا توجد طلبات مطابقة حالياً.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const cfg = statusLabels[order.status] || statusLabels.pending;
                  const busy = updatingId === order.id;

                  return (
                    <tr key={order.id} className="hover:bg-zinc-900/40 transition-colors">
                      <td className="p-3.5 font-mono font-bold text-[#00df82]">
                        #{order.id}
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-white">{order.user?.username}</div>
                        <div className="text-[11px] text-gray-500">{order.user?.email}</div>
                      </td>
                      <td className="p-3.5 max-w-xs">
                        <div className="font-medium text-gray-200 truncate">
                          {order.serviceName}
                        </div>
                        <a
                          href={order.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#00df82]/80 hover:text-[#00df82] mt-0.5 max-w-[240px] truncate"
                          dir="ltr"
                        >
                          <ExternalLink className="size-3 shrink-0" />
                          <span className="truncate">{order.link}</span>
                        </a>
                      </td>
                      <td className="p-3.5 font-mono text-xs space-y-0.5">
                        <div className="text-white font-bold">
                          {order.quantity.toLocaleString()}
                        </div>
                        <div className="text-gray-400">
                          البدء: {order.startCount ?? 0} | المتبقي: {order.remains ?? 0}
                        </div>
                      </td>
                      <td className="p-3.5 font-mono font-bold text-[#00df82]">
                        ${order.charge.toFixed(4)}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold border ${cfg.badge}`}
                        >
                          {cfg.label}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            disabled={busy}
                            value={order.status}
                            onChange={(e) =>
                              handleUpdateOrder(order.id, {
                                status: e.target.value as OrderStatus,
                              })
                            }
                            className="h-8 px-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white focus:outline-none focus:border-[#00df82]"
                          >
                            <option value="pending">قيد الانتظار</option>
                            <option value="in_progress">قيد التنفيذ</option>
                            <option value="completed">مكتمل</option>
                            <option value="partial">جزئي</option>
                            <option value="cancelled">ملغي + استرداد</option>
                            <option value="refunded">تم التعويض + استرداد</option>
                          </select>

                          {order.status !== "completed" && (
                            <button
                              disabled={busy}
                              onClick={() =>
                                handleUpdateOrder(order.id, {
                                  status: "completed",
                                  remains: 0,
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-[#00df82]/40 text-[#00df82] text-[11px] font-bold cursor-pointer"
                            >
                              إكمال
                            </button>
                          )}

                          {order.status !== "cancelled" && order.status !== "refunded" && (
                            <button
                              disabled={busy}
                              onClick={() =>
                                handleUpdateOrder(order.id, {
                                  status: mode === "refill" ? "refunded" : "cancelled",
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-red-950/60 hover:bg-red-900/70 border border-red-800/60 text-red-300 text-[11px] font-bold cursor-pointer"
                            >
                              {mode === "refill" ? "تعويض وإرجاع" : "إلغاء واسترداد"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

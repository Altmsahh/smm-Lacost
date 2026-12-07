"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ShoppingCart,
  ExternalLink,
  Search,
  Ticket,
  RefreshCw,
  TrendingUp,
  Copy,
  CheckCircle2,
  X,
} from "lucide-react";
import { useCurrency } from "@/providers";
import { sanitizeSearchInput } from "@/lib/validators";

type OrderStatus = "pending" | "processing" | "in_progress" | "completed" | "partial" | "cancelled" | "refunded";

interface OrderItem {
  id: number;
  serviceName: string;
  link: string;
  quantity: number;
  charge: number;
  status: OrderStatus;
  startCount?: number;
  remains?: number;
  createdAt: string;
}

const statusConfig: Record<OrderStatus, { label: string; color: string }> = {
  pending: { label: "قيد الانتظار", color: "bg-zinc-800 text-gray-300 border-zinc-700" },
  in_progress: { label: "قيد التنفيذ", color: "bg-blue-950/40 text-blue-400 border-blue-800/40" },
  completed: { label: "مكتمل", color: "bg-emerald-950/40 text-emerald-400 border-emerald-800/40" },
  partial: { label: "مكتمل جزئياً", color: "bg-orange-950/40 text-orange-400 border-orange-800/40" },
  cancelled: { label: "ملغي", color: "bg-red-950/40 text-red-400 border-red-800/40" },
  processing: { label: "قيد المعالجة", color: "bg-cyan-950/40 text-cyan-400 border-cyan-800/40" },
  refunded: { label: "تم التعويض", color: "bg-purple-950/40 text-purple-400 border-purple-800/40" },
};

function getOrderProgress(order: OrderItem): {
  delivered: number;
  remaining: number;
  ratePercent: number;
  barColor: string;
} {
  const total = Math.max(0, order.quantity);
  if (order.status === "completed") {
    return {
      delivered: total,
      remaining: 0,
      ratePercent: total > 0 ? 100 : 0,
      barColor: "bg-[#00df82]",
    };
  }

  if (order.status === "cancelled" || order.status === "refunded") {
    return {
      delivered: 0,
      remaining: 0,
      ratePercent: 0,
      barColor: "bg-red-400",
    };
  }

  const isLegacyUnstartedPending =
    order.status === "pending" &&
    (order.remains ?? 0) === 0 &&
    (order.startCount ?? 0) === 0;

  const remaining = isLegacyUnstartedPending
    ? total
    : Math.min(total, Math.max(0, order.remains ?? total));
  const delivered = Math.max(0, total - remaining);
  const ratePercent = total > 0 ? Math.min(100, Math.round((delivered / total) * 100)) : 0;

  let barColor = "bg-[#00df82]";
  if (order.status === "partial") barColor = "bg-orange-400";
  else if (order.status === "processing") barColor = "bg-cyan-400";

  return { delivered, remaining, ratePercent, barColor };
}

export default function OrdersPage() {
  const { formatAmount } = useCurrency();
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [copiedIds, setCopiedIds] = useState(false);
  const [copiedSingleId, setCopiedSingleId] = useState<number | null>(null);

  const fetchOrders = useCallback(async (options?: { force?: boolean; silent?: boolean }) => {
    const force = options?.force ?? false;
    const silent = options?.silent ?? false;
    if (!silent) {
      if (force) setRefreshing(true);
      else setLoading(true);
    }
    try {
      const res = await fetch(force ? "/api/orders?refresh=1" : "/api/orders", {
        credentials: "same-origin",
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setOrders(data.data);
        setSelectedIds((prev) =>
          prev.filter((id) => data.data.some((o: OrderItem) => o.id === id))
        );
      }
    } catch (err) {
      console.error("Failed to fetch orders", err);
    } finally {
      if (!silent) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const hasActiveOrders = orders.some(
    (o) => o.status === "pending" || o.status === "processing" || o.status === "in_progress"
  );

  useEffect(() => {
    if (!hasActiveOrders) return;
    const interval = setInterval(() => {
      fetchOrders({ silent: true });
    }, 20000);
    return () => clearInterval(interval);
  }, [hasActiveOrders, fetchOrders]);

  const filtered = orders.filter((o) => {
    if (statusFilter !== "all" && o.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (q.includes(",")) {
        const tokens = q
          .split(",")
          .map((t) => t.trim().replace(/^#/, ""))
          .filter(Boolean);
        if (tokens.length > 0 && tokens.every((t) => /^\d+$/.test(t))) {
          return tokens.includes(o.id.toString());
        }
      }
      return (
        o.serviceName.toLowerCase().includes(q) ||
        o.link.toLowerCase().includes(q) ||
        o.id.toString().includes(q.replace(/^#/, ""))
      );
    }
    return true;
  });

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((o) => selectedIds.includes(o.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filtered.map((o) => o.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const next = new Set(selectedIds);
      filtered.forEach((o) => next.add(o.id));
      setSelectedIds(Array.from(next));
    }
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopySelectedIds = async () => {
    if (selectedIds.length === 0) return;
    const orderedSelection = orders
      .filter((o) => selectedIds.includes(o.id))
      .map((o) => o.id);
    const text = (orderedSelection.length > 0 ? orderedSelection : selectedIds).join(",");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIds(true);
      setTimeout(() => setCopiedIds(false), 2000);
    } catch (err) {
      console.error("Failed to copy selected IDs:", err);
    }
  };

  const handleCopySingleId = async (orderId: number) => {
    try {
      await navigator.clipboard.writeText(String(orderId));
      setCopiedSingleId(orderId);
      setTimeout(() => {
        setCopiedSingleId((prev) => (prev === orderId ? null : prev));
      }, 1800);
    } catch (err) {
      console.error("Failed to copy order ID:", err);
    }
  };

  return (
    <div className="w-full p-2 sm:p-4 lg:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2.5 text-white">
            <ShoppingCart className="size-6 text-gray-400" />
            طلباتي
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            تتبع حالة طلباتك وتاريخ تنفيذها
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => fetchOrders({ force: true })}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-gray-200 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`size-4 text-[#00df82] ${refreshing || loading ? "animate-spin" : ""}`} />
            <span>تحديث الحالة</span>
          </button>

          <Link
            href="/tickets"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-950/90 border border-[#00df82]/40 text-[#00df82] text-xs font-extrabold transition-all w-fit"
          >
            <Ticket className="size-4" />
            <span>فتح تذكرة دعم</span>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 size-4 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              const next = sanitizeSearchInput(e.target.value);
              setSearch(next);
              if (next.trim() && statusFilter !== "all") {
                setStatusFilter("all");
              }
            }}
            maxLength={500}
            placeholder="ابحث برقم الطلب (مثل 1,2,3,4)، الخدمة، أو الرابط..."
            className="w-full h-11 pr-11 pl-4 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-500/50"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as OrderStatus | "all")}
          className="h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:ring-2 focus:ring-gray-500/50"
        >
          <option value="all">جميع الحالات</option>
          {Object.entries(statusConfig).map(([key, cfg]) => (
            <option key={key} value={key}>
              {cfg.label}
            </option>
          ))}
        </select>
      </div>

      {/* Multi-Select Copy IDs Toolbar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-[#00df82]/35 bg-emerald-950/30 shadow-lg">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
            <span className="px-2.5 py-0.5 rounded-lg bg-[#00df82] text-black font-mono font-extrabold text-xs">
              {selectedIds.length}
            </span>
            <span>طلب محدد</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySelectedIds}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold transition-all cursor-pointer shadow-md shadow-[#00df82]/20"
            >
              {copiedIds ? (
                <>
                  <CheckCircle2 className="size-3.5" />
                  <span>تم نسخ الـ IDs!</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  <span>نسخ أرقام الطلبات ({selectedIds.length})</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-gray-300 hover:text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <X className="size-3.5" />
              <span>إلغاء التحديد</span>
            </button>
          </div>
        </div>
      )}

      {/* Orders Table */}
      {filtered.length === 0 ? (
        <div className="text-center py-20 rounded-2xl border border-zinc-800 bg-zinc-900/60 shadow-xl">
          <ShoppingCart className="size-12 mx-auto text-gray-600 mb-4" />
          <h3 className="text-lg font-bold text-gray-300">
            لا توجد طلبات بعد
          </h3>
          <p className="text-sm text-gray-500 mt-1.5">
            قم بإنشاء أول طلب لك من صفحة &quot;طلب جديد&quot;!
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Phone Cards View */}
          <div className="md:hidden space-y-3">
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900/70">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  aria-label="تحديد جميع الطلبات"
                  checked={allFilteredSelected}
                  onChange={toggleSelectAll}
                  className="size-4 rounded border-zinc-700 bg-zinc-950 accent-[#00df82] cursor-pointer"
                />
                <span>تحديد الكل ({filtered.length})</span>
              </label>
              <span className="text-[11px] text-gray-400">اضغط على ID للنسخ</span>
            </div>

            {filtered.map((order) => {
              const progress = getOrderProgress(order);
              const isCancelledOrRefunded =
                order.status === "cancelled" || order.status === "refunded";
              const isChecked = selectedIds.includes(order.id);
              const isCopied = copiedSingleId === order.id;

              return (
                <div
                  key={order.id}
                  className={`rounded-2xl border p-4 space-y-3 shadow-lg transition-colors ${
                    isChecked
                      ? "border-[#00df82]/50 bg-emerald-950/20"
                      : "border-zinc-800 bg-zinc-900/70"
                  }`}
                >
                  {/* Card Top Row: Checkbox + Clickable ID Copy Button + Status */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        aria-label={`تحديد الطلب ${order.id}`}
                        checked={isChecked}
                        onChange={() => toggleSelectOne(order.id)}
                        className="size-4 rounded border-zinc-700 bg-zinc-950 accent-[#00df82] cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopySingleId(order.id)}
                        title="اضغط لنسخ رقم الطلب"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono text-xs font-extrabold transition-all cursor-pointer active:scale-95 ${
                          isCopied
                            ? "bg-[#00df82] text-black border-[#00df82] shadow-md shadow-[#00df82]/25"
                            : "bg-zinc-950 hover:bg-zinc-800 text-[#00df82] border-[#00df82]/40"
                        }`}
                      >
                        <span>{order.id}</span>
                        {isCopied ? (
                          <>
                            <CheckCircle2 className="size-3.5" />
                            <span className="font-sans text-[11px]">تم النسخ</span>
                          </>
                        ) : (
                          <Copy className="size-3.5 opacity-85" />
                        )}
                      </button>
                    </div>

                    <span
                      className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        statusConfig[order.status].color
                      }`}
                    >
                      {statusConfig[order.status].label}
                    </span>
                  </div>

                  {/* Service Name & Link */}
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-white leading-snug">
                      {order.serviceName}
                    </div>
                    <a
                      href={order.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="text-xs text-gray-400 hover:text-[#00df82] flex items-center gap-1.5 font-mono truncate"
                    >
                      <ExternalLink className="size-3 shrink-0" />
                      <span className="truncate">{order.link}</span>
                    </a>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-zinc-950/90 border border-zinc-800/80">
                      <div className="text-[10px] text-gray-400">البداية</div>
                      <div className="text-xs font-mono font-bold text-gray-200 mt-0.5">
                        {(order.startCount ?? 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-zinc-950/90 border border-zinc-800/80">
                      <div className="text-[10px] text-gray-400">المطلوب</div>
                      <div className="text-xs font-mono font-bold text-white mt-0.5">
                        {order.quantity.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-zinc-950/90 border border-zinc-800/80">
                      <div className="text-[10px] text-gray-400">المتبقي</div>
                      <div
                        className={`text-xs font-mono font-bold mt-0.5 ${
                          isCancelledOrRefunded
                            ? "text-red-300"
                            : progress.remaining === 0
                              ? "text-[#00df82]"
                              : "text-amber-300"
                        }`}
                      >
                        {progress.remaining.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-zinc-950/90 border border-zinc-800/80">
                      <div className="text-[10px] text-gray-400">التكلفة</div>
                      <div className="text-xs font-mono font-bold text-white mt-0.5">
                        {formatAmount(order.charge, 2)}
                      </div>
                    </div>
                  </div>

                  {/* Rate Progress Bar */}
                  <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span
                        className={`font-bold flex items-center gap-1 ${
                          isCancelledOrRefunded ? "text-red-400" : "text-[#00df82]"
                        }`}
                      >
                        <TrendingUp className="size-3" />
                        <span>معدل الزيادة: +{progress.delivered.toLocaleString()}</span>
                      </span>
                      <span
                        className={`font-bold ${
                          isCancelledOrRefunded ? "text-red-300" : "text-gray-200"
                        }`}
                      >
                        {progress.ratePercent}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${progress.barColor}`}
                        style={{ width: `${progress.ratePercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="text-gray-500 font-mono">
                      {new Date(order.createdAt).toLocaleDateString("ar-EG")}
                    </span>
                    <Link
                      href={`/tickets?orderId=${order.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-950/50 hover:bg-emerald-900/70 border border-[#00df82]/30 text-[#00df82] text-xs font-bold transition-colors"
                    >
                      <Ticket className="size-3.5" />
                      <span>فتح تذكرة</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block rounded-2xl border border-zinc-800 overflow-hidden bg-zinc-900/60 shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-950/80 border-b border-zinc-800 text-gray-400">
                  <th className="w-px px-3 py-3.5 text-center">
                    <input
                      type="checkbox"
                      aria-label="تحديد جميع الطلبات"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      className="size-4 rounded border-zinc-700 bg-zinc-950 accent-[#00df82] cursor-pointer"
                    />
                  </th>
                  <th className="text-right px-4 py-3.5 font-medium">رقم الطلب</th>
                  <th className="text-right px-4 py-3.5 font-medium">الخدمة</th>
                  <th className="text-right px-4 py-3.5 font-medium">الرابط</th>
                  <th className="text-center px-4 py-3.5 font-medium whitespace-nowrap">عدد البداية</th>
                  <th className="text-center px-4 py-3.5 font-medium">الكمية المطلوبة</th>
                  <th className="text-center px-4 py-3.5 font-medium">المتبقي</th>
                  <th className="text-center px-4 py-3.5 font-medium">معدل الزيادة</th>
                  <th className="text-center px-4 py-3.5 font-medium">التكلفة</th>
                  <th className="text-center px-4 py-3.5 font-medium">الحالة</th>
                  <th className="text-center px-4 py-3.5 font-medium">التاريخ</th>
                  <th className="text-center px-4 py-3.5 font-medium">الدعم</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => {
                  const progress = getOrderProgress(order);
                  const isCancelledOrRefunded =
                    order.status === "cancelled" || order.status === "refunded";
                  const isChecked = selectedIds.includes(order.id);
                  return (
                    <tr
                      key={order.id}
                      className={`border-b border-zinc-800/60 transition-colors ${
                        isChecked ? "bg-emerald-950/20" : "hover:bg-zinc-800/40"
                      }`}
                    >
                      <td className="w-px px-3 py-3.5 text-center">
                        <input
                          type="checkbox"
                          aria-label={`تحديد الطلب ${order.id}`}
                          checked={isChecked}
                          onChange={() => toggleSelectOne(order.id)}
                          className="size-4 rounded border-zinc-700 bg-zinc-950 accent-[#00df82] cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs">
                        <button
                          type="button"
                          onClick={() => handleCopySingleId(order.id)}
                          title="اضغط لنسخ رقم الطلب"
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-mono text-xs font-bold transition-all cursor-pointer ${
                            copiedSingleId === order.id
                              ? "bg-[#00df82] text-black border-[#00df82]"
                              : "bg-zinc-950 hover:bg-zinc-800 text-gray-300 hover:text-white border-zinc-800"
                          }`}
                        >
                          <span>{order.id}</span>
                          {copiedSingleId === order.id ? (
                            <CheckCircle2 className="size-3" />
                          ) : (
                            <Copy className="size-3 opacity-60" />
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-gray-200 max-w-[200px] truncate">
                        {order.serviceName}
                      </td>
                      <td className="px-4 py-3.5 max-w-[150px]">
                        <a
                          href={order.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-300 hover:text-white flex items-center gap-1 truncate"
                        >
                          <ExternalLink className="size-3 shrink-0 text-gray-500" />
                          <span className="truncate">{order.link}</span>
                        </a>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono text-gray-300 whitespace-nowrap">
                        {(order.startCount ?? 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono">
                        <div className="text-white font-bold">{order.quantity.toLocaleString()}</div>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-xs font-bold border ${
                            isCancelledOrRefunded
                              ? "bg-red-950/30 text-red-300 border-red-800/40"
                              : progress.remaining === 0
                                ? "bg-emerald-950/40 text-[#00df82] border-[#00df82]/30"
                                : "bg-amber-950/30 text-amber-300 border-amber-800/40"
                          }`}
                        >
                          {progress.remaining.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 min-w-[140px]">
                        <div className="flex flex-col items-center gap-1">
                          <div className="w-full max-w-[130px] flex items-center justify-between text-[11px] font-mono">
                            <span
                              className={`font-bold flex items-center gap-1 ${
                                isCancelledOrRefunded ? "text-red-400" : "text-[#00df82]"
                              }`}
                            >
                              <TrendingUp className="size-3" />
                              +{progress.delivered.toLocaleString()}
                            </span>
                            <span
                              className={`font-bold ${
                                isCancelledOrRefunded ? "text-red-300" : "text-gray-200"
                              }`}
                            >
                              {progress.ratePercent}%
                            </span>
                          </div>
                          <div className="w-full max-w-[130px] h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${progress.barColor}`}
                              style={{ width: `${progress.ratePercent}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center text-white font-bold font-mono">
                        {formatAmount(order.charge, 4)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-xs font-medium border ${
                            statusConfig[order.status].color
                          }`}
                        >
                          {statusConfig[order.status].label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center text-gray-500 text-xs font-mono">
                        {new Date(order.createdAt).toLocaleDateString("ar-EG")}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Link
                          href={`/tickets?orderId=${order.id}`}
                          title="فتح تذكرة دعم بخصوص هذا الطلب"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-950/50 hover:bg-emerald-900/70 border border-[#00df82]/30 text-[#00df82] text-xs font-bold transition-colors"
                        >
                          <Ticket className="size-3.5" />
                          <span>تذكرة</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </div>
        </>
      )}
    </div>
  );
}

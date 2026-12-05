"use client";

import React, { useEffect, useState } from "react";
import {
  Layers,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Save,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { sanitizeSearchInput } from "@/lib/validators";

interface AdminService {
  id: number;
  name: string;
  rate: number;
  minQuantity: number;
  maxQuantity: number;
  isActive: boolean;
  category?: { id: number; name: string };
  provider?: { id: number; name: string } | null;
  _count?: { orders: number };
}

export default function AdminServicesPage() {
  const [services, setServices] = useState<AdminService[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [edits, setEdits] = useState<Record<number, { rate: string; min: string; max: string }>>({});
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadServices = async (q = search) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/services?${params.toString()}`, {
        credentials: "same-origin",
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setServices(json.data);
      }
    } catch {
      setFeedback({ type: "err", text: "تعذر جلب الخدمات" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadServices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateService = async (
    serviceId: number,
    patch: { isActive?: boolean; rate?: number; minQuantity?: number; maxQuantity?: number }
  ) => {
    setBusyId(serviceId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/services", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceId, ...patch }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "فشل تحديث الخدمة" });
      } else {
        setFeedback({ type: "ok", text: `تم تحديث الخدمة #${serviceId}` });
        setServices((prev) =>
          prev.map((s) => (s.id === serviceId ? { ...s, ...json.data } : s))
        );
      }
    } catch {
      setFeedback({ type: "err", text: "خطأ في الاتصال بالخادم" });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Layers className="size-7 text-[#00df82]" />
            <span>إدارة الخدمات (Services)</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            التحكم في أسعار الخدمات، الحدود الدنيا والقصوى، وتفعيل أو إيقاف أي خدمة فوراً.
          </p>
        </div>

        <Button
          onClick={() => loadServices()}
          variant="outline"
          className="gap-2 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl cursor-pointer w-fit"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin text-[#00df82]" : ""}`} />
          <span>تحديث</span>
        </Button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-950/50 border-[#00df82]/40 text-[#00df82]"
              : "bg-red-950/50 border-red-800 text-red-300"
          }`}
        >
          {feedback.type === "ok" ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadServices();
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 size-4 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(sanitizeSearchInput(e.target.value))}
            maxLength={80}
            placeholder="ابحث برقم الخدمة أو الاسم..."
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

      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-zinc-900/90 border-b border-zinc-800 text-xs text-gray-400">
              <tr>
                <th className="p-3.5">ID</th>
                <th className="p-3.5">الخدمة والقسم</th>
                <th className="p-3.5">السعر / 1K ($)</th>
                <th className="p-3.5">الحد الأدنى</th>
                <th className="p-3.5">الحد الأقصى</th>
                <th className="p-3.5">الحالة</th>
                <th className="p-3.5">حفظ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-gray-400">
                    <Clock className="size-5 animate-spin inline-block ml-2 text-[#00df82]" />
                    جاري تحميل الخدمات...
                  </td>
                </tr>
              ) : services.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-gray-500">
                    لا توجد خدمات مطابقة.
                  </td>
                </tr>
              ) : (
                services.map((svc) => {
                  const busy = busyId === svc.id;
                  const draft = edits[svc.id] || {
                    rate: String(svc.rate),
                    min: String(svc.minQuantity),
                    max: String(svc.maxQuantity),
                  };

                  return (
                    <tr key={svc.id} className="hover:bg-zinc-900/40 transition-colors">
                      <td className="p-3.5 font-mono font-bold text-[#00df82]">#{svc.id}</td>
                      <td className="p-3.5 max-w-xs">
                        <div className="font-bold text-white truncate">{svc.name}</div>
                        <div className="text-[11px] text-gray-400">
                          {svc.category?.name} {svc.provider ? `• ${svc.provider.name}` : ""} • {svc._count?.orders ?? 0} طلب
                        </div>
                      </td>
                      <td className="p-3.5">
                        <input
                          type="number"
                          step="0.0001"
                          value={draft.rate}
                          onChange={(e) =>
                            setEdits((p) => ({
                              ...p,
                              [svc.id]: { ...draft, rate: e.target.value },
                            }))
                          }
                          className="w-24 h-8 px-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white font-mono"
                          dir="ltr"
                        />
                      </td>
                      <td className="p-3.5">
                        <input
                          type="number"
                          value={draft.min}
                          onChange={(e) =>
                            setEdits((p) => ({
                              ...p,
                              [svc.id]: { ...draft, min: e.target.value },
                            }))
                          }
                          className="w-20 h-8 px-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white font-mono"
                          dir="ltr"
                        />
                      </td>
                      <td className="p-3.5">
                        <input
                          type="number"
                          value={draft.max}
                          onChange={(e) =>
                            setEdits((p) => ({
                              ...p,
                              [svc.id]: { ...draft, max: e.target.value },
                            }))
                          }
                          className="w-24 h-8 px-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white font-mono"
                          dir="ltr"
                        />
                      </td>
                      <td className="p-3.5">
                        <button
                          disabled={busy}
                          onClick={() => updateService(svc.id, { isActive: !svc.isActive })}
                          className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                            svc.isActive
                              ? "bg-emerald-950/60 border-[#00df82]/40 text-[#00df82]"
                              : "bg-red-950/50 border-red-800/50 text-red-300"
                          }`}
                        >
                          {svc.isActive ? "مفعلة" : "معطلة"}
                        </button>
                      </td>
                      <td className="p-3.5">
                        <button
                          disabled={busy}
                          onClick={() =>
                            updateService(svc.id, {
                              rate: Number(draft.rate),
                              minQuantity: Number(draft.min),
                              maxQuantity: Number(draft.max),
                            })
                          }
                          className="px-3 h-8 rounded-lg bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold cursor-pointer flex items-center gap-1"
                        >
                          <Save className="size-3" />
                          <span>حفظ</span>
                        </button>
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

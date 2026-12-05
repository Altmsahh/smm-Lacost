"use client";

import React, { useEffect, useState } from "react";
import {
  Users,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Wallet,
  ShieldCheck,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { sanitizeSearchInput } from "@/lib/validators";

interface AdminUser {
  id: string;
  username: string;
  email: string;
  balance: number;
  role: "user" | "admin";
  status: "active" | "suspended" | "banned";
  createdAt: string;
  _count?: {
    orders: number;
    tickets: number;
  };
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [balanceInputs, setBalanceInputs] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadUsers = async (q = search) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/users?${params.toString()}`, {
        credentials: "same-origin",
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setUsers(json.data);
      }
    } catch {
      setFeedback({ type: "err", text: "تعذر جلب المستخدمين" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateUser = async (
    userId: string,
    patch: { addBalance?: number; status?: AdminUser["status"]; role?: AdminUser["role"] }
  ) => {
    setBusyId(userId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...patch }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "فشل تحديث المستخدم" });
      } else {
        setFeedback({ type: "ok", text: json.message || "تم التحديث بنجاح" });
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, ...json.data } : u))
        );
        if (patch.addBalance !== undefined) {
          setBalanceInputs((prev) => ({ ...prev, [userId]: "" }));
        }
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
            <Users className="size-7 text-[#00df82]" />
            <span>إدارة العملاء (Users)</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            التحكم في حسابات العملاء، الأرصدة، الحالات، وصلاحيات الإدارة.
          </p>
        </div>

        <Button
          onClick={() => loadUsers()}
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
          loadUsers();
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
            placeholder="ابحث باسم المستخدم أو البريد الإلكتروني..."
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
                <th className="p-3.5">المستخدم</th>
                <th className="p-3.5">الرصيد الحالي</th>
                <th className="p-3.5">الطلبات / التذاكر</th>
                <th className="p-3.5">الصلاحية (Role)</th>
                <th className="p-3.5">الحالة (Status)</th>
                <th className="p-3.5">إضافة / خصم رصيد ($)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-gray-400">
                    <Clock className="size-5 animate-spin inline-block ml-2 text-[#00df82]" />
                    جاري تحميل المستخدمين...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-gray-500">
                    لا يوجد مستخدمون مطابقون.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const busy = busyId === u.id;
                  const amtStr = balanceInputs[u.id] || "";
                  return (
                    <tr key={u.id} className="hover:bg-zinc-900/40 transition-colors">
                      <td className="p-3.5">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{u.username}</span>
                          {u.role === "admin" && (
                            <ShieldCheck className="size-3.5 text-[#00df82]" />
                          )}
                        </div>
                        <div className="text-xs text-gray-400">{u.email}</div>
                      </td>
                      <td className="p-3.5 font-mono font-bold text-[#00df82]">
                        ${u.balance.toFixed(2)}
                      </td>
                      <td className="p-3.5 text-xs text-gray-300 font-mono">
                        {u._count?.orders ?? 0} طلب | {u._count?.tickets ?? 0} تذكرة
                      </td>
                      <td className="p-3.5">
                        <select
                          disabled={busy}
                          value={u.role}
                          onChange={(e) =>
                            updateUser(u.id, { role: e.target.value as AdminUser["role"] })
                          }
                          className="h-8 px-2.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                        >
                          <option value="user">user</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="p-3.5">
                        <select
                          disabled={busy}
                          value={u.status}
                          onChange={(e) =>
                            updateUser(u.id, { status: e.target.value as AdminUser["status"] })
                          }
                          className={`h-8 px-2.5 rounded-lg border text-xs font-bold ${
                            u.status === "active"
                              ? "bg-emerald-950/60 border-[#00df82]/40 text-[#00df82]"
                              : "bg-red-950/60 border-red-700/50 text-red-300"
                          }`}
                        >
                          <option value="active">نشط (active)</option>
                          <option value="suspended">معلق (suspended)</option>
                          <option value="banned">محظور (banned)</option>
                        </select>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.01"
                            value={amtStr}
                            onChange={(e) =>
                              setBalanceInputs((prev) => ({ ...prev, [u.id]: e.target.value }))
                            }
                            placeholder="+/- USD"
                            className="w-24 h-8 px-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white font-mono"
                            dir="ltr"
                          />
                          <button
                            disabled={busy || !amtStr || Number(amtStr) === 0}
                            onClick={() => updateUser(u.id, { addBalance: Number(amtStr) })}
                            className="px-2.5 h-8 rounded-lg bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold cursor-pointer disabled:opacity-40 flex items-center gap-1"
                          >
                            <Wallet className="size-3" />
                            <span>تعديل</span>
                          </button>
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

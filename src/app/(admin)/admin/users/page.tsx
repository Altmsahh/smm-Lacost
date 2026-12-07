"use client";

import React, { useEffect, useState } from "react";
import {
  Users,
  User as UserIcon,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Wallet,
  ShieldCheck,
  Clock,
  ExternalLink,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { sanitizeSearchInput } from "@/lib/validators";

interface AdminUser {
  id: string;
  username: string;
  email: string;
  whatsapp: string | null;
  balance: number;
  role: "user" | "admin";
  status: "active" | "suspended" | "banned";
  createdAt: string;
  _count?: {
    orders: number;
    tickets: number;
  };
}

function buildWhatsAppUrl(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const intl = /^01[0125][0-9]{8}$/.test(digits) ? `2${digits}` : digits;
  return `https://wa.me/${intl}`;
}

function WhatsAppIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5.016l-1.406 5.141 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.906-.125-.453-.141-1.031-.328-1.781-.656-3.141-1.359-5.188-4.531-5.344-4.734-.156-.203-1.281-1.703-1.281-3.25s.813-2.313 1.094-2.625c.281-.313.625-.391.828-.391.203 0 .406.016.594.016.188 0 .438-.078.688.531.25.609.859 2.109.938 2.266.078.156.125.344.031.547-.094.203-.156.328-.313.516-.156.188-.328.406-.469.547-.156.156-.328.328-.141.656.188.328.844 1.391 1.813 2.25 1.25 1.109 2.297 1.453 2.625 1.609.328.156.516.125.703-.094.188-.219.813-.938 1.031-1.266.219-.328.438-.266.734-.156.297.109 1.891.891 2.219 1.047.328.156.547.234.625.375.078.141.078.813-.172 1.516z" />
    </svg>
  );
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [balanceInputs, setBalanceInputs] = useState<Record<string, string>>({});
  const [hoverTip, setHoverTip] = useState<{
    kind: "user" | "whatsapp";
    label: string;
    value: string;
    top: number;
    left: number;
  } | null>(null);
  const [waModalUser, setWaModalUser] = useState<AdminUser | null>(null);
  const [waInput, setWaInput] = useState("");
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
      setFeedback({ type: "err", text: "Failed to fetch users" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hoverTip) return;
    const hideTip = () => setHoverTip(null);
    window.addEventListener("scroll", hideTip, true);
    return () => window.removeEventListener("scroll", hideTip, true);
  }, [hoverTip]);

  const showIconTip = (
    e: React.SyntheticEvent<HTMLButtonElement>,
    kind: "user" | "whatsapp",
    label: string,
    value: string
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoverTip({
      kind,
      label,
      value,
      top: rect.top - 8,
      left: rect.left + rect.width / 2,
    });
  };

  const updateUser = async (
    userId: string,
    patch: {
      addBalance?: number;
      status?: AdminUser["status"];
      role?: AdminUser["role"];
      whatsapp?: string | null;
    }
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
        setFeedback({ type: "err", text: json.error || "Failed to update user" });
      } else {
        setFeedback({ type: "ok", text: json.message || "User updated successfully" });
        setUsers((prev) =>
          prev.map((u) =>
            u.id === userId
              ? {
                  ...u,
                  ...json.data,
                  whatsapp:
                    patch.whatsapp !== undefined
                      ? json.data.whatsapp
                      : (json.data.whatsapp ?? u.whatsapp),
                }
              : u
          )
        );
        if (patch.addBalance !== undefined) {
          setBalanceInputs((prev) => ({ ...prev, [userId]: "" }));
        }
        if (patch.whatsapp !== undefined) {
          setWaModalUser(null);
        }
      }
    } catch {
      setFeedback({ type: "err", text: "Server connection error" });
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
            <span>Users Management</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Manage customer accounts, wallet balances, account statuses, and admin roles.
          </p>
        </div>

        <Button
          onClick={() => loadUsers()}
          variant="outline"
          className="gap-2 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl cursor-pointer w-fit"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin text-[#00df82]" : ""}`} />
          <span>Refresh</span>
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
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(sanitizeSearchInput(e.target.value))}
            maxLength={80}
            placeholder="Search by username, email, or WhatsApp..."
            className="w-full h-11 pl-11 pr-4 rounded-xl border border-zinc-800 bg-zinc-950 text-white text-sm placeholder:text-gray-500 focus:outline-none focus:ring-1 focus:ring-[#00df82]"
          />
        </div>
        <Button
          type="submit"
          className="h-11 px-5 bg-[#00df82] hover:bg-[#10e57a] text-black font-bold rounded-xl cursor-pointer"
        >
          Search
        </Button>
      </form>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-900/90 border-b border-zinc-800 text-xs text-gray-400">
              <tr>
                <th className="p-3.5">User</th>
                <th className="p-3.5">Balance</th>
                <th className="p-3.5">Orders / Tickets</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Adjust Balance (USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-gray-400">
                    <Clock className="size-5 animate-spin inline-block mr-2 text-[#00df82]" />
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-gray-500">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const busy = busyId === u.id;
                  const amtStr = balanceInputs[u.id] || "";
                  return (
                    <tr key={u.id} className="hover:bg-zinc-900/40 transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-bold text-white flex items-center gap-1.5">
                              <span>{u.username}</span>
                              {u.role === "admin" && (
                                <ShieldCheck className="size-3.5 text-[#00df82]" />
                              )}
                            </div>
                            <div className="text-xs text-gray-400">{u.email}</div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {/* User Hover Icon */}
                            <button
                              type="button"
                              aria-label="User name"
                              onMouseEnter={(e) => showIconTip(e, "user", "User", u.username)}
                              onMouseLeave={() => setHoverTip(null)}
                              onFocus={(e) => showIconTip(e, "user", "User", u.username)}
                              onBlur={() => setHoverTip(null)}
                              className="inline-flex items-center justify-center size-8 rounded-lg border border-zinc-800 bg-zinc-900/90 text-sky-400 hover:border-sky-500/60 hover:bg-sky-950/40 transition-colors cursor-default"
                            >
                              <UserIcon className="size-4" />
                            </button>

                            {/* WhatsApp Hover Icon */}
                            <button
                              type="button"
                              aria-label="WhatsApp number"
                              onMouseEnter={(e) =>
                                showIconTip(
                                  e,
                                  "whatsapp",
                                  "WhatsApp",
                                  u.whatsapp || "Not set (click to add)"
                                )
                              }
                              onMouseLeave={() => setHoverTip(null)}
                              onFocus={(e) =>
                                showIconTip(
                                  e,
                                  "whatsapp",
                                  "WhatsApp",
                                  u.whatsapp || "Not set (click to add)"
                                )
                              }
                              onBlur={() => setHoverTip(null)}
                              onClick={() => {
                                setHoverTip(null);
                                setWaModalUser(u);
                                setWaInput(u.whatsapp || "");
                              }}
                              className={`inline-flex items-center justify-center size-8 rounded-lg border transition-colors cursor-pointer ${
                                u.whatsapp
                                  ? "border-[#25D366]/40 bg-emerald-950/40 text-[#25D366] hover:border-[#25D366] hover:bg-emerald-950/70"
                                  : "border-zinc-800 bg-zinc-900/90 text-gray-500 hover:text-[#25D366] hover:border-zinc-700"
                              }`}
                            >
                              <WhatsAppIcon className="size-4" />
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 font-mono font-bold text-[#00df82]">
                        ${u.balance.toFixed(2)}
                      </td>
                      <td className="p-3.5 text-xs text-gray-300 font-mono">
                        {u._count?.orders ?? 0} orders | {u._count?.tickets ?? 0} tickets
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
                          <option value="active">Active</option>
                          <option value="suspended">Suspended</option>
                          <option value="banned">Banned</option>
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
                          />
                          <button
                            disabled={busy || !amtStr || Number(amtStr) === 0}
                            onClick={() => updateUser(u.id, { addBalance: Number(amtStr) })}
                            className="px-2.5 h-8 rounded-lg bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold cursor-pointer disabled:opacity-40 flex items-center gap-1"
                          >
                            <Wallet className="size-3" />
                            <span>Apply</span>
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
      {/* Hover-Only Floating Tooltip (never clipped by table overflow) */}
      {hoverTip && (
        <div
          role="tooltip"
          style={{ top: hoverTip.top, left: hoverTip.left }}
          className="fixed z-50 -translate-x-1/2 -translate-y-full pointer-events-none px-3 py-1.5 rounded-xl border border-zinc-700 bg-zinc-950/95 shadow-2xl whitespace-nowrap backdrop-blur-sm"
        >
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`font-bold ${
                hoverTip.kind === "whatsapp" ? "text-[#25D366]" : "text-sky-400"
              }`}
            >
              {hoverTip.label}:
            </span>
            <span dir="ltr" className="font-mono font-bold text-white">
              {hoverTip.value}
            </span>
          </div>
        </div>
      )}

      {/* WhatsApp Edit / Chat Modal */}
      {waModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center size-8 rounded-lg bg-[#25D366]/15 text-[#25D366]">
                  <WhatsAppIcon className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-white">WhatsApp Contact</h2>
                  <p className="text-xs text-gray-400">{waModalUser.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWaModalUser(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-300 block">
                WhatsApp Number
              </label>
              <input
                type="tel"
                dir="ltr"
                value={waInput}
                onChange={(e) => setWaInput(e.target.value.replace(/[^0-9+\s()-]/g, "").slice(0, 20))}
                placeholder="e.g. 01012345678 or +201012345678"
                className="w-full h-10 px-3 rounded-xl border border-zinc-800 bg-zinc-900 text-sm font-mono text-white placeholder:text-gray-500 focus:outline-none focus:ring-1 focus:ring-[#25D366]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {waInput.trim() ? (
                <a
                  href={buildWhatsAppUrl(waInput)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#25D366]/40 bg-emerald-950/40 text-[#25D366] hover:bg-emerald-950/70 text-xs font-bold transition-colors"
                >
                  <WhatsAppIcon className="size-3.5" />
                  <span>Open WhatsApp</span>
                  <ExternalLink className="size-3" />
                </a>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWaModalUser(null)}
                  className="h-9 px-3 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs text-white rounded-xl cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={busyId === waModalUser.id}
                  onClick={() =>
                    updateUser(waModalUser.id, {
                      whatsapp: waInput.replace(/[\s()-]/g, "").trim() || null,
                    })
                  }
                  className="h-9 px-4 bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold rounded-xl cursor-pointer"
                >
                  Save
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

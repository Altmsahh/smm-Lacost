"use client";

import React, { useEffect, useState } from "react";
import {
  Wallet,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Phone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { sanitizeSearchInput } from "@/lib/validators";

type DepositStatus = "pending" | "approved" | "rejected";

interface AdminDepositRequest {
  id: number;
  userId: string;
  method: string;
  senderPhone: string;
  amountEgp: number;
  transferredAmountEgp: number;
  exchangeRate: number;
  bonusUsd: number;
  creditAmountUsd: number;
  status: DepositStatus;
  adminNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    username: string;
    email: string;
    balance: number;
  };
}

const statusTabs: Array<{ key: "all" | DepositStatus; label: string }> = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
];

const statusBadges: Record<DepositStatus, { label: string; cls: string }> = {
  pending: {
    label: "Pending",
    cls: "bg-amber-950/60 text-amber-300 border-amber-700/50",
  },
  approved: {
    label: "Approved",
    cls: "bg-emerald-950/60 text-[#00df82] border-[#00df82]/40",
  },
  rejected: {
    label: "Rejected",
    cls: "bg-red-950/60 text-red-300 border-red-800/50",
  },
};

export default function AdminDepositsPage() {
  const [deposits, setDeposits] = useState<AdminDepositRequest[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [statusFilter, setStatusFilter] = useState<"all" | DepositStatus>("pending");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [adjustedUsdInputs, setAdjustedUsdInputs] = useState<Record<number, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<number, string>>({});
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadDeposits = async (st = statusFilter, q = search) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (st !== "all") params.set("status", st);
      if (q.trim()) params.set("q", q.trim());

      const res = await fetch(`/api/admin/deposits?${params.toString()}`, {
        credentials: "same-origin",
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setDeposits(json.data);
        if (json.counts) setCounts(json.counts);
      }
    } catch {
      setFeedback({ type: "err", text: "Failed to load deposit requests" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeposits(statusFilter, search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleReview = async (
    deposit: AdminDepositRequest,
    action: "approve" | "reject"
  ) => {
    const rawAdjusted = adjustedUsdInputs[deposit.id];
    const parsedAdjusted =
      rawAdjusted && rawAdjusted.trim() !== "" ? Number(rawAdjusted) : undefined;

    if (
      action === "approve" &&
      parsedAdjusted !== undefined &&
      (!Number.isFinite(parsedAdjusted) || parsedAdjusted <= 0)
    ) {
      setFeedback({ type: "err", text: "Invalid adjusted USD amount" });
      return;
    }

    const note = noteInputs[deposit.id]?.trim() || undefined;
    const confirmMsg =
      action === "approve"
        ? `Approve deposit #${deposit.id} and credit $${(
            parsedAdjusted ?? deposit.creditAmountUsd
          ).toFixed(2)} USD to ${deposit.user.username}?`
        : `Reject deposit request ${deposit.id} for ${deposit.user.username}?`;

    if (!confirm(confirmMsg)) return;

    setBusyId(deposit.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/deposits", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          depositId: deposit.id,
          action,
          ...(note ? { adminNote: note } : {}),
          ...(action === "approve" && parsedAdjusted ? { adjustedUsd: parsedAdjusted } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "Failed to review deposit request" });
      } else {
        setFeedback({ type: "ok", text: json.message });
        loadDeposits(statusFilter, search);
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
            <Wallet className="size-7 text-[#00df82]" />
            <span>Deposits Review</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Verify Vodafone Cash / InstaPay transfers before crediting customer balances.
          </p>
        </div>

        <Button
          onClick={() => loadDeposits(statusFilter, search)}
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
          {feedback.type === "ok" ? (
            <CheckCircle2 className="size-4 shrink-0" />
          ) : (
            <AlertCircle className="size-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Status Tabs + Search */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/95 p-2.5 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.key;
            const count = counts[tab.key];
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${
                  active
                    ? "bg-[#00df82] text-black border-[#00df82]"
                    : "bg-zinc-900/70 text-gray-300 border-zinc-800 hover:text-white"
                }`}
              >
                <span>{tab.label}</span>
                {typeof count === "number" && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                      active ? "bg-black/20 text-black" : "bg-zinc-800 text-gray-400"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (search.trim() && statusFilter !== "all") {
              setStatusFilter("all");
              return;
            }
            loadDeposits(statusFilter, search);
          }}
          className="flex items-center gap-2 lg:w-96"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(sanitizeSearchInput(e.target.value))}
              maxLength={120}
              placeholder="Search ID, username, email, phone..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-zinc-800 bg-zinc-900 text-xs text-white placeholder:text-gray-500 focus:outline-none focus:ring-1 focus:ring-[#00df82]"
            />
          </div>
          <Button
            type="submit"
            className="h-10 px-4 bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold rounded-xl cursor-pointer"
          >
            Search
          </Button>
        </form>
      </div>

      {/* Deposits Table */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-900/90 border-b border-zinc-800 text-xs text-gray-400">
              <tr>
                <th className="p-3.5">ID</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Method / Sender</th>
                <th className="p-3.5">EGP Transfer</th>
                <th className="p-3.5">Credit (USD)</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Review / Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-gray-400">
                    <Clock className="size-5 animate-spin inline-block mr-2 text-[#00df82]" />
                    Loading deposit requests...
                  </td>
                </tr>
              ) : deposits.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-gray-500">
                    No matching deposit requests found.
                  </td>
                </tr>
              ) : (
                deposits.map((dep) => {
                  const busy = busyId === dep.id;
                  const badge = statusBadges[dep.status];
                  const isPending = dep.status === "pending";
                  const usdVal =
                    adjustedUsdInputs[dep.id] ?? dep.creditAmountUsd.toFixed(2);
                  return (
                    <tr key={dep.id} className="hover:bg-zinc-900/40 transition-colors">
                      <td className="p-3.5 font-mono font-bold text-[#00df82] text-xs">
                        {dep.id}
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-white text-xs">{dep.user.username}</div>
                        <div className="text-[11px] text-gray-400">{dep.user.email}</div>
                        <div className="text-[10px] font-mono text-[#00df82]">
                          Bal: ${dep.user.balance.toFixed(2)}
                        </div>
                      </td>
                      <td className="p-3.5 text-xs">
                        <div className="font-bold text-white">
                          {dep.method === "instapay" ? "InstaPay" : "Vodafone Cash"}
                        </div>
                        <div className="font-mono text-gray-300 flex items-center gap-1 mt-0.5">
                          <Phone className="size-3 text-[#00df82]" />
                          <span>{dep.senderPhone}</span>
                        </div>
                      </td>
                      <td className="p-3.5 font-mono text-xs">
                        <div className="font-bold text-white">{dep.amountEgp} EGP</div>
                        <div className="text-[10px] text-gray-400">
                          Rate: {dep.exchangeRate} EGP/$
                        </div>
                      </td>
                      <td className="p-3.5 font-mono text-xs">
                        {isPending ? (
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={usdVal}
                            onChange={(e) =>
                              setAdjustedUsdInputs((prev) => ({
                                ...prev,
                                [dep.id]: e.target.value,
                              }))
                            }
                            className="w-24 h-8 px-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-[#00df82] font-bold"
                          />
                        ) : (
                          <span className="font-bold text-[#00df82]">
                            ${dep.creditAmountUsd.toFixed(2)}
                          </span>
                        )}
                        {dep.bonusUsd > 0 && (
                          <div className="text-[10px] text-gray-400">
                            incl. +${dep.bonusUsd.toFixed(2)} bonus
                          </div>
                        )}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {dep.adminNote && (
                          <div className="text-[11px] text-gray-400 mt-1 max-w-[160px] truncate">
                            {dep.adminNote}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 font-mono text-xs text-gray-400 whitespace-nowrap">
                        <div>{new Date(dep.createdAt).toLocaleDateString("en-US")}</div>
                        <div className="text-[10px] text-gray-500">
                          {new Date(dep.createdAt).toLocaleTimeString("en-US", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </td>
                      <td className="p-3.5">
                        {isPending ? (
                          <div className="flex flex-col gap-1.5 min-w-[200px]">
                            <input
                              type="text"
                              value={noteInputs[dep.id] || ""}
                              onChange={(e) =>
                                setNoteInputs((prev) => ({
                                  ...prev,
                                  [dep.id]: e.target.value,
                                }))
                              }
                              maxLength={200}
                              placeholder="Optional note / reason..."
                              className="h-8 px-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white placeholder:text-gray-500"
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleReview(dep, "approve")}
                                className="flex-1 h-8 px-2.5 rounded-lg bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1"
                              >
                                <CheckCircle2 className="size-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleReview(dep, "reject")}
                                className="flex-1 h-8 px-2.5 rounded-lg bg-red-950/60 hover:bg-red-900/70 border border-red-800/60 text-red-300 text-xs font-extrabold cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1"
                              >
                                <XCircle className="size-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-500 font-mono">
                            {dep.reviewedAt
                              ? `Reviewed ${new Date(dep.reviewedAt).toLocaleDateString("en-US")}`
                              : "Processed"}
                          </span>
                        )}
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

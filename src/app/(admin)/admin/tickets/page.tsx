"use client";

import React, { useEffect, useState } from "react";
import { MessageSquare, Send, RefreshCw, Clock, CheckCircle2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TicketMsg {
  id: number;
  body: string;
  isStaff: boolean;
  createdAt: string;
}

interface AdminTicket {
  id: number;
  subject: string;
  status: "open" | "answered" | "closed";
  createdAt: string;
  user: { username: string; email: string };
  messages: TicketMsg[];
}

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState<AdminTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/tickets", { credentials: "same-origin" });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setTickets(json.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleAction = async (
    ticketId: number,
    payload: { body?: string; status?: "open" | "answered" | "closed" }
  ) => {
    setBusyId(ticketId);
    try {
      const res = await fetch("/api/admin/tickets", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId, ...payload }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setTickets((prev) => prev.map((t) => (t.id === ticketId ? json.data : t)));
        if (payload.body) setReplies((p) => ({ ...p, [ticketId]: "" }));
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <MessageSquare className="size-7 text-[#00df82]" />
            <span>Support Tickets</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Review customer inquiries and reply directly from the Admin Panel.
          </p>
        </div>

        <Button
          onClick={loadTickets}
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
          Loading tickets...
        </div>
      ) : tickets.length === 0 ? (
        <div className="p-12 rounded-2xl border border-zinc-800 bg-zinc-950/80 text-center text-gray-400 space-y-2">
          <CheckCircle2 className="size-10 mx-auto text-[#00df82]/60" />
          <p className="font-bold text-white">No open support tickets</p>
          <p className="text-xs text-gray-500">Customer tickets will appear here as soon as submitted.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {tickets.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 space-y-4 shadow-lg"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                <div>
                  <div className="font-bold text-white text-base">
                    #{t.id} — {t.subject}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    Customer: <strong className="text-[#00df82]">{t.user.username}</strong> ({t.user.email})
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold border uppercase ${
                      t.status === "open"
                        ? "bg-amber-950/50 border-amber-700/50 text-amber-300"
                        : t.status === "answered"
                        ? "bg-emerald-950/60 border-[#00df82]/40 text-[#00df82]"
                        : "bg-zinc-800 border-zinc-700 text-gray-400"
                    }`}
                  >
                    {t.status}
                  </span>
                  {t.status !== "closed" && (
                    <button
                      disabled={busyId === t.id}
                      onClick={() => handleAction(t.id, { status: "closed" })}
                      className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs text-gray-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Lock className="size-3" />
                      <span>Close</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {t.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl text-xs leading-relaxed border ${
                      m.isStaff
                        ? "bg-emerald-950/30 border-[#00df82]/30 text-emerald-100 ml-6"
                        : "bg-zinc-900 border-zinc-800 text-gray-200 mr-6"
                    }`}
                  >
                    <div className="font-bold mb-1 text-[11px] text-[#00df82]">
                      {m.isStaff ? "Admin Staff" : t.user.username}
                    </div>
                    <p>{m.body}</p>
                  </div>
                ))}
              </div>

              {t.status !== "closed" && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replies[t.id] || ""}
                    onChange={(e) => setReplies((p) => ({ ...p, [t.id]: e.target.value }))}
                    placeholder="Write admin reply to customer..."
                    className="flex-1 h-10 px-3.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-[#00df82]"
                  />
                  <Button
                    disabled={busyId === t.id || !(replies[t.id] || "").trim()}
                    onClick={() =>
                      handleAction(t.id, { body: (replies[t.id] || "").trim(), status: "answered" })
                    }
                    className="h-10 px-4 bg-[#00df82] hover:bg-[#10e57a] text-black font-bold rounded-xl gap-1.5 cursor-pointer"
                  >
                    <Send className="size-3.5" />
                    <span>Send Reply</span>
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

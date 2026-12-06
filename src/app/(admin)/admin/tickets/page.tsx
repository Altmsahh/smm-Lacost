"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  MessageSquare,
  Send,
  RefreshCw,
  Clock,
  CheckCircle2,
  Lock,
  Plus,
  ChevronDown,
  Search,
  X,
  AlertCircle,
  UserPlus,
  MailPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { sanitizeSearchInput } from "@/lib/validators";

type TicketSearchBy = "all" | "ticket_id" | "user" | "message";
type TicketStatus = "open" | "answered" | "closed";

interface TicketMsg {
  id: number;
  body: string;
  isStaff: boolean;
  createdAt: string;
}

interface AdminTicket {
  id: number;
  subject: string;
  status: TicketStatus;
  createdAt: string;
  user: { id?: string; username: string; email: string };
  messages: TicketMsg[];
}

interface UserOption {
  id: string;
  username: string;
  email: string;
}

const ticketSearchOptions: Array<{
  value: TicketSearchBy;
  label: string;
  placeholder: string;
}> = [
  {
    value: "all",
    label: "All",
    placeholder: "Search Ticket ID, user, or message...",
  },
  {
    value: "ticket_id",
    label: "Ticket ID",
    placeholder: "Search by Ticket ID (e.g. 12)...",
  },
  {
    value: "user",
    label: "User",
    placeholder: "Search by username or email...",
  },
  {
    value: "message",
    label: "Message",
    placeholder: "Search inside subject or messages...",
  },
];

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState<AdminTicket[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Navbar search states
  const [search, setSearch] = useState("");
  const [searchBy, setSearchBy] = useState<TicketSearchBy>("all");

  // Add Ticket dropdown menu + modal states
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [newUserId, setNewUserId] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newStatus, setNewStatus] = useState<TicketStatus>("open");

  const loadTickets = async (q = search, field: TicketSearchBy = searchBy) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) {
        params.set("q", q.trim());
        params.set("searchBy", field);
      }
      const res = await fetch(`/api/admin/tickets?${params.toString()}`, {
        credentials: "same-origin",
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setTickets(json.data);
        if (json.meta && Array.isArray(json.meta.users)) {
          setUsers(json.meta.users);
        }
      }
    } catch {
      setFeedback({ type: "err", text: "Failed to load tickets" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!addMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [addMenuOpen]);

  const openCreateTicketModal = (presetStatus: TicketStatus) => {
    setAddMenuOpen(false);
    setCreateError(null);
    setNewUserId(users[0]?.id || "");
    setNewSubject("");
    setNewBody("");
    setNewStatus(presetStatus);
    setCreateOpen(true);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newUserId) {
      setCreateError("Please select a customer");
      return;
    }
    if (newSubject.trim().length < 2) {
      setCreateError("Subject must be at least 2 characters");
      return;
    }
    if (!newBody.trim()) {
      setCreateError("Message cannot be empty");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/admin/tickets", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          userId: newUserId,
          subject: newSubject.trim(),
          body: newBody.trim(),
          status: newStatus,
          isStaff: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setCreateError(json.error || "Failed to create ticket");
      } else {
        setCreateOpen(false);
        setFeedback({ type: "ok", text: json.message || "Ticket created successfully" });
        await loadTickets();
      }
    } catch {
      setCreateError("Server connection error");
    } finally {
      setCreating(false);
    }
  };

  const handleAction = async (
    ticketId: number,
    payload: { body?: string; status?: TicketStatus }
  ) => {
    setBusyId(ticketId);
    setFeedback(null);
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
        setFeedback({ type: "ok", text: json.message || `Ticket #${ticketId} updated` });
      } else {
        setFeedback({ type: "err", text: json.error || "Failed to update ticket" });
      }
    } catch {
      setFeedback({ type: "err", text: "Server connection error" });
    } finally {
      setBusyId(null);
    }
  };

  const activeSearchMeta =
    ticketSearchOptions.find((opt) => opt.value === searchBy) || ticketSearchOptions[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <MessageSquare className="size-7 text-[#00df82]" />
            <span>Support Tickets</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Review customer inquiries, create tickets, and reply directly from the Admin Panel.
          </p>
        </div>

        <Button
          onClick={() => loadTickets()}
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

      {/* Tickets Navbar: Add Ticket Menu + Search Bar & Search-By Menu */}
      <nav
        aria-label="Tickets controls and search"
        className="rounded-2xl border border-zinc-800 bg-zinc-950/95 p-2.5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-3"
      >
        {/* Add Ticket Dropdown Menu */}
        <div ref={addMenuRef} className="relative w-fit">
          <button
            type="button"
            aria-expanded={addMenuOpen}
            onClick={() => setAddMenuOpen((prev) => !prev)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold transition-all shadow-md shadow-[#00df82]/20 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>Add Ticket</span>
            <ChevronDown
              className={`size-3.5 transition-transform ${addMenuOpen ? "rotate-180" : ""}`}
            />
          </button>

          {addMenuOpen && (
            <div className="absolute left-0 top-full mt-2 z-50 w-56 rounded-2xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl shadow-black/90 text-xs space-y-0.5">
              <button
                type="button"
                onClick={() => openCreateTicketModal("open")}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:bg-zinc-900 hover:text-white transition-colors cursor-pointer text-left font-semibold"
              >
                <UserPlus className="size-3.5 text-[#00df82]" />
                <span>Create Ticket (Open)</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateTicketModal("answered")}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:bg-zinc-900 hover:text-white transition-colors cursor-pointer text-left font-semibold"
              >
                <MailPlus className="size-3.5 text-blue-400" />
                <span>Send Staff Notice</span>
              </button>
            </div>
          )}
        </div>

        {/* Search Bar + Search-By Menu (Ticket ID, User, Message) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadTickets(search, searchBy);
          }}
          className="flex items-center gap-2 shrink-0 w-full md:w-auto"
        >
          <div className="flex-1 md:w-[420px] flex items-center rounded-xl border border-zinc-800 bg-zinc-900/90 focus-within:ring-1 focus-within:ring-[#00df82] focus-within:border-[#00df82]/60">
            <Search className="size-3.5 text-gray-500 ml-3 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(sanitizeSearchInput(e.target.value))}
              maxLength={80}
              placeholder={activeSearchMeta.placeholder}
              className="w-full h-9 px-2 bg-transparent text-white text-xs placeholder:text-gray-500 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  loadTickets("", searchBy);
                }}
                title="Clear search"
                className="p-1 mr-1 text-gray-500 hover:text-white cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
            <div className="h-5 w-px bg-zinc-800 shrink-0" />
            <select
              aria-label="Ticket search field"
              value={searchBy}
              onChange={(e) => {
                const nextField = e.target.value as TicketSearchBy;
                setSearchBy(nextField);
                if (search.trim()) {
                  loadTickets(search, nextField);
                }
              }}
              className="h-9 pl-2 pr-2.5 bg-transparent text-xs font-semibold text-gray-300 hover:text-white focus:outline-none cursor-pointer"
            >
              {ticketSearchOptions.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-zinc-950 text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="submit"
            className="h-9 px-4 bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold rounded-xl cursor-pointer shrink-0"
          >
            Search
          </Button>
        </form>
      </nav>

      {loading ? (
        <div className="p-12 rounded-2xl border border-zinc-800 bg-zinc-950/80 text-center text-gray-400">
          <Clock className="size-6 animate-spin inline-block mr-2 text-[#00df82]" />
          Loading tickets...
        </div>
      ) : tickets.length === 0 ? (
        <div className="p-12 rounded-2xl border border-zinc-800 bg-zinc-950/80 text-center text-gray-400 space-y-2">
          <CheckCircle2 className="size-10 mx-auto text-[#00df82]/60" />
          <p className="font-bold text-white">No matching tickets found</p>
          <p className="text-xs text-gray-500">
            Customer tickets or admin-created inquiries will appear here.
          </p>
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

      {/* Create Ticket Modal */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          if (!open && !creating) {
            setCreateOpen(false);
            setCreateError(null);
          }
        }}
      >
        <DialogContent className="max-w-lg bg-zinc-950 border-zinc-800 p-6 rounded-2xl text-white">
          <DialogHeader className="text-left sm:text-left">
            <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
              <Plus className="size-5 text-[#00df82]" />
              <span>Add Support Ticket</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-400">
              Create a new ticket or send an inquiry message directly to a customer.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateTicket} className="space-y-3.5 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Customer *
                </label>
                <select
                  value={newUserId}
                  onChange={(e) => setNewUserId(e.target.value)}
                  required
                  className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm text-white focus:outline-none focus:border-[#00df82]"
                >
                  {users.length === 0 ? (
                    <option value="">No customers found</option>
                  ) : (
                    users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.username} ({u.email})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Initial Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as TicketStatus)}
                  className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm text-white focus:outline-none focus:border-[#00df82]"
                >
                  <option value="open">Open</option>
                  <option value="answered">Answered</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Subject *
              </label>
              <input
                type="text"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                maxLength={160}
                required
                placeholder="e.g. Order #1042 status update"
                className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Message *
              </label>
              <textarea
                rows={4}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                maxLength={2000}
                required
                placeholder="Write the ticket message..."
                className="w-full p-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
              />
            </div>

            {createError && (
              <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-800 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={creating}
                onClick={() => setCreateOpen(false)}
                className="border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-gray-300 rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creating}
                className="bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold rounded-xl cursor-pointer"
              >
                {creating ? "Creating..." : "Create Ticket"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

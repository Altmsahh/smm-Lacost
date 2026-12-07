"use client";

import React, { useEffect, useState } from "react";
import {
  Ticket,
  Send,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  PlusCircle,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { userTicketCreateSchema } from "@/lib/validators";

type TicketStatus = "open" | "answered" | "closed";

interface TicketMsg {
  id: number;
  body: string;
  isStaff: boolean;
  createdAt: string;
}

interface UserTicket {
  id: number;
  subject: string;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  messages: TicketMsg[];
}

const ticketStatusLabels: Record<TicketStatus, { label: string; color: string }> = {
  open: {
    label: "قيد المراجعة",
    color: "bg-amber-950/50 border-amber-700/50 text-amber-300",
  },
  answered: {
    label: "تم الرد من الإدارة",
    color: "bg-emerald-950/60 border-[#00df82]/40 text-[#00df82]",
  },
  closed: {
    label: "مغلقة",
    color: "bg-zinc-800 border-zinc-700 text-gray-400",
  },
};

const quickSubjects = [
  "مشكلة في تنفيذ طلب",
  "طلب تعويض لنقص الكمية",
  "تأخر بدء الطلب",
  "استفسار عن شحن الرصيد",
  "مشكلة فنية أخرى",
];

export default function UserTicketsPage() {
  const [tickets, setTickets] = useState<UserTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<number | null>(null);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/tickets", { credentials: "same-origin" });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setTickets(json.data);
      }
    } catch {
      setFeedback({ type: "err", text: "تعذر تحميل التذاكر من الخادم" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("orderId")?.trim();
    if (orderId && /^[1-9]\d{0,8}$/.test(orderId)) {
      setSubject(`مشكلة في الطلب #${orderId}`);
    }
    loadTickets();
  }, []);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parsed = userTicketCreateSchema.safeParse({
      action: "create",
      subject,
      body: messageBody,
    });

    if (!parsed.success) {
      setFeedback({
        type: "err",
        text: parsed.error.issues[0]?.message || "يرجى إدخال عنوان وتفاصيل المشكلة بشكل صحيح",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          subject: parsed.data.subject,
          body: parsed.data.body,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "فشل إرسال التذكرة" });
      } else {
        setSubject("");
        setMessageBody("");
        setFeedback({
          type: "ok",
          text: json.message || "تم فتح التذكرة وإرسالها للإدارة بنجاح",
        });
        if (json.data) {
          setTickets((prev) => [json.data, ...prev]);
        } else {
          await loadTickets();
        }
      }
    } catch {
      setFeedback({ type: "err", text: "حدث خطأ أثناء الاتصال بالخادم" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (ticketId: number) => {
    const text = (replies[ticketId] || "").trim();
    if (!text) return;
    setReplyBusyId(ticketId);
    setFeedback(null);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reply",
          ticketId,
          body: text,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "تعذر إرسال الرد" });
      } else {
        setReplies((prev) => ({ ...prev, [ticketId]: "" }));
        if (json.data) {
          setTickets((prev) => prev.map((t) => (t.id === ticketId ? json.data : t)));
        }
        setFeedback({ type: "ok", text: json.message || "تم إرسال ردك بنجاح" });
      }
    } catch {
      setFeedback({ type: "err", text: "حدث خطأ أثناء الاتصال بالخادم" });
    } finally {
      setReplyBusyId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 text-white">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5 text-white">
            <Ticket className="size-7 text-[#00df82]" />
            <span>الدعم الفني والتذاكر</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            افتح تذكرة جديدة لشرح أي مشكلة وسيتم إرسالها فوراً لفريق الإدارة لحلها.
          </p>
        </div>

        <Button
          onClick={loadTickets}
          variant="outline"
          className="gap-2 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl cursor-pointer w-fit"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin text-[#00df82]" : ""}`} />
          <span>تحديث التذاكر</span>
        </Button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-bold flex items-center gap-2.5 ${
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

      {/* Create New Ticket Form */}
      <div className="p-6 rounded-2xl border border-zinc-800 bg-zinc-900/75 shadow-xl space-y-5">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
          <PlusCircle className="size-5 text-[#00df82]" />
          <h2 className="text-lg font-bold text-white">فتح تذكرة جديدة</h2>
        </div>

        <form onSubmit={handleCreateTicket} className="space-y-4">
          {/* Quick Issue Presets */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-gray-400">
              اختر نوع المشكلة أو اكتب عنواناً مخصصاً:
            </span>
            <div className="flex flex-wrap gap-2">
              {quickSubjects.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSubject(preset)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    subject === preset
                      ? "bg-[#00df82] text-black border-[#00df82] font-bold"
                      : "bg-zinc-950 border-zinc-800 text-gray-300 hover:border-[#00df82]/40 hover:text-white"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1.5">
              عنوان المشكلة *
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={160}
              required
              placeholder="مثال: مشكلة في الطلب #125 أو استفسار عن الرصيد..."
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-700 bg-zinc-950 text-white text-sm placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1.5">
              تفاصيل المشكلة *
            </label>
            <textarea
              rows={4}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              maxLength={2000}
              required
              placeholder="اكتب شرحاً واضحاً للمشكلة (رقم الطلب، الرابط، أو أي تفاصيل تساعد الإدارة على الحل السريع)..."
              className="w-full p-3.5 rounded-xl border border-zinc-700 bg-zinc-950 text-white text-sm placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
            />
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="h-11 px-6 bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold rounded-xl gap-2 cursor-pointer shadow-lg shadow-[#00df82]/20"
          >
            <Send className="size-4" />
            <span>{submitting ? "جاري إرسال التذكرة..." : "إرسال التذكرة للإدارة"}</span>
          </Button>
        </form>
      </div>

      {/* Existing Tickets List */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <MessageSquare className="size-5 text-[#00df82]" />
          <span>تذاكري السابقة ({tickets.length})</span>
        </h2>

        {loading ? (
          <div className="p-12 rounded-2xl border border-zinc-800 bg-zinc-900/60 text-center text-gray-400">
            <Clock className="size-6 animate-spin inline-block ml-2 text-[#00df82]" />
            جاري تحميل التذاكر...
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-12 rounded-2xl border border-zinc-800 bg-zinc-900/60 text-center text-gray-400 space-y-2">
            <Ticket className="size-10 mx-auto text-gray-600" />
            <p className="font-bold text-gray-300">لا توجد تذاكر مرسلة حتى الآن</p>
            <p className="text-xs text-gray-500">
              يمكنك استخدام النموذج أعلاه لفتح تذكرة والتواصل مع إدارة <span dir="ltr">Smm Lacost</span>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {tickets.map((t) => {
              const cfg = ticketStatusLabels[t.status] || ticketStatusLabels.open;

              return (
                <div
                  key={t.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-5 space-y-4 shadow-lg"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                    <div>
                      <div className="font-bold text-white text-base flex items-center gap-2">
                        <span className="font-mono text-[#00df82]">#{t.id}</span>
                        <span>{t.subject}</span>
                      </div>
                      <div className="text-xs text-gray-400 font-mono mt-1">
                        تاريخ الإنشاء: {new Date(t.createdAt).toLocaleDateString("ar-EG")}
                      </div>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold border ${cfg.color}`}
                    >
                      {cfg.label}
                    </span>
                  </div>

                  {/* Conversation Thread */}
                  <div className="space-y-2.5 max-h-72 overflow-y-auto">
                    {t.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3.5 rounded-xl text-xs leading-relaxed border ${
                          m.isStaff
                            ? "bg-emerald-950/35 border-[#00df82]/35 text-emerald-100 mr-6"
                            : "bg-zinc-950 border-zinc-800 text-gray-200 ml-6"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-[11px] text-[#00df82]">
                            {m.isStaff ? "فريق الدعم الفني - Smm Lacost" : "أنت"}
                          </span>
                          <span className="font-mono text-[10px] text-gray-500">
                            {new Date(m.createdAt).toLocaleString("ar-EG")}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap">{m.body}</p>
                      </div>
                    ))}
                  </div>

                  {/* Reply Box */}
                  {t.status === "closed" ? (
                    <div className="flex items-center gap-2 text-xs text-gray-500 pt-1">
                      <Lock className="size-3.5" />
                      <span>تم إغلاق هذه التذكرة من قبل الإدارة.</span>
                    </div>
                  ) : (
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={replies[t.id] || ""}
                        onChange={(e) =>
                          setReplies((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        maxLength={2000}
                        placeholder="اكتب رداً إضافياً على هذه التذكرة..."
                        className="flex-1 h-10 px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                      />
                      <Button
                        type="button"
                        disabled={replyBusyId === t.id || !(replies[t.id] || "").trim()}
                        onClick={() => handleReply(t.id)}
                        className="h-10 px-4 bg-[#00df82] hover:bg-[#10e57a] text-black font-bold rounded-xl gap-1.5 cursor-pointer"
                      >
                        <Send className="size-3.5" />
                        <span>{replyBusyId === t.id ? "جاري الإرسال..." : "إرسال"}</span>
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

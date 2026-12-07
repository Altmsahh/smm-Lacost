"use client";

import React, { useEffect, useRef, useState } from "react";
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
  X,
  Server,
  Layers,
  SlidersHorizontal,
  DollarSign,
  ChevronDown,
  ChevronRight,
  Eye,
  Link2,
  Play,
  PieChart,
  Gauge,
  MoreVertical,
  Copy,
  Ban,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { httpUrlSchema, sanitizeSearchInput } from "@/lib/validators";

type OrderStatus =
  | "pending"
  | "processing"
  | "in_progress"
  | "completed"
  | "partial"
  | "cancelled"
  | "refunded";

type SearchField =
  | "all"
  | "order_id"
  | "link"
  | "username"
  | "service_id"
  | "external_id"
  | "provider"
  | "ip_address";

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
  providerOrderId: string | null;
  ipAddress: string | null;
  createdAt: string;
  updatedAt?: string;
  user: {
    id: string;
    username: string;
    email: string;
  };
  service?: {
    id: number;
    name: string;
    rate: number;
    providerId?: number | null;
    providerServiceId?: number | null;
    provider?: {
      id: number;
      name: string;
    } | null;
  } | null;
}

interface FilterProviderOption {
  id: number;
  name: string;
}

interface FilterServiceOption {
  id: number;
  name: string;
  providerId: number | null;
}

const statusNavTabs: Array<{ key: "all" | OrderStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "partial", label: "Partial" },
  { key: "cancelled", label: "Cancelled" },
  { key: "processing", label: "Processing" },
  { key: "refunded", label: "Refunded" },
];

const searchFieldOptions: Array<{
  value: SearchField;
  label: string;
  placeholder: string;
}> = [
  {
    value: "all",
    label: "All Fields",
    placeholder: "Search Order ID(s) e.g. 1,2,3,4, link, username, service ID, external ID, provider, IP...",
  },
  { value: "order_id", label: "Order ID", placeholder: "Search by Order ID(s) (e.g. 1,2,3,4)..." },
  { value: "link", label: "Link", placeholder: "Search by target URL / link..." },
  { value: "username", label: "Username", placeholder: "Search by customer username or email..." },
  { value: "service_id", label: "Service ID", placeholder: "Search by Service ID..." },
  { value: "external_id", label: "External ID", placeholder: "Search by External / Provider Order ID..." },
  { value: "provider", label: "Provider", placeholder: "Search by Provider name..." },
  { value: "ip_address", label: "IP Address", placeholder: "Search by customer IP address..." },
];

const statusLabels: Record<OrderStatus, { label: string; badge: string }> = {
  pending: {
    label: "Pending",
    badge: "bg-amber-950/50 text-amber-300 border-amber-700/50",
  },
  processing: {
    label: "Processing",
    badge: "bg-cyan-950/50 text-cyan-300 border-cyan-700/50",
  },
  in_progress: {
    label: "In Progress",
    badge: "bg-blue-950/50 text-blue-300 border-blue-700/50",
  },
  completed: {
    label: "Completed",
    badge: "bg-emerald-950/60 text-[#00df82] border-[#00df82]/40",
  },
  partial: {
    label: "Partial",
    badge: "bg-orange-950/50 text-orange-300 border-orange-700/50",
  },
  cancelled: {
    label: "Cancelled",
    badge: "bg-red-950/50 text-red-300 border-red-700/50",
  },
  refunded: {
    label: "Refunded",
    badge: "bg-purple-950/50 text-purple-300 border-purple-700/50",
  },
};

type ActionDialogMode =
  | "details"
  | "edit_link"
  | "set_start_count"
  | "set_partial"
  | "set_remains"
  | "cancel_refund";

const changeStatusChoices: Array<{ key: OrderStatus; label: string }> = [
  { key: "pending", label: "Pending" },
  { key: "in_progress", label: "In Progress" },
  { key: "processing", label: "Processing" },
  { key: "completed", label: "Complete" },
];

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
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [providerOptions, setProviderOptions] = useState<FilterProviderOption[]>([]);
  const [serviceOptions, setServiceOptions] = useState<FilterServiceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchBy, setSearchBy] = useState<SearchField>("all");
  const [statusFilter, setStatusFilter] = useState<string>(
    mode === "cancel" ? "pending" : mode === "refill" ? "completed" : "all"
  );
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [serviceMenuOpen, setServiceMenuOpen] = useState<boolean>(false);
  const [serviceMenuSearch, setServiceMenuSearch] = useState<string>("");
  const serviceMenuRef = useRef<HTMLDivElement>(null);
  const serviceSearchInputRef = useRef<HTMLInputElement>(null);
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [chargeFrom, setChargeFrom] = useState<string>("");
  const [chargeTo, setChargeTo] = useState<string>("");
  const [chargeMenuOpen, setChargeMenuOpen] = useState<boolean>(false);
  const chargeMenuRef = useRef<HTMLDivElement>(null);
  const [actionsMenu, setActionsMenu] = useState<{
    order: AdminOrder;
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);
  const [statusSubmenuOpen, setStatusSubmenuOpen] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);
  const [activeDialog, setActiveDialog] = useState<{
    mode: ActionDialogMode;
    order: AdminOrder;
  } | null>(null);
  const [dialogInput, setDialogInput] = useState<string>("");
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [bulkStatusSubmenuOpen, setBulkStatusSubmenuOpen] = useState(false);
  const [bulkCopySubmenuOpen, setBulkCopySubmenuOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [copiedSingleId, setCopiedSingleId] = useState<number | null>(null);
  const bulkMenuRef = useRef<HTMLDivElement>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const sanitizeDecimalInput = (raw: string): string => {
    const cleaned = raw.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length > 2) {
      return `${parts[0]}.${parts.slice(1).join("")}`.slice(0, 11);
    }
    return cleaned.slice(0, 11);
  };

  const loadOrders = async (
    q = search,
    st = statusFilter,
    field: SearchField = searchBy,
    prov = providerFilter,
    svc = serviceFilter,
    ordMode = modeFilter,
    cFrom = chargeFrom,
    cTo = chargeTo
  ) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (st && st !== "all") params.set("status", st);
      if (q.trim()) {
        params.set("q", q.trim());
        params.set("searchBy", field);
      }
      if (prov !== "all") params.set("providerId", prov);
      if (svc !== "all") params.set("serviceId", svc);
      if (ordMode !== "all") params.set("mode", ordMode);
      if (cFrom.trim()) params.set("chargeFrom", cFrom.trim());
      if (cTo.trim()) params.set("chargeTo", cTo.trim());

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        credentials: "same-origin",
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setOrders(json.data);
        setSelectedIds((prev) =>
          prev.filter((id) => json.data.some((o: AdminOrder) => o.id === id))
        );
        if (json.counts && typeof json.counts === "object") {
          setStatusCounts(json.counts);
        }
        if (json.filters) {
          if (Array.isArray(json.filters.providers)) {
            setProviderOptions(json.filters.providers);
          }
          if (Array.isArray(json.filters.services)) {
            setServiceOptions(json.filters.services);
          }
        }
      }
    } catch {
      setFeedback({ type: "err", text: "Failed to load orders from server" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders(
      search,
      statusFilter,
      searchBy,
      providerFilter,
      serviceFilter,
      modeFilter,
      chargeFrom,
      chargeTo
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, providerFilter, serviceFilter, modeFilter]);

  useEffect(() => {
    if (!chargeMenuOpen && !serviceMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (chargeMenuRef.current && !chargeMenuRef.current.contains(e.target as Node)) {
        setChargeMenuOpen(false);
      }
      if (serviceMenuRef.current && !serviceMenuRef.current.contains(e.target as Node)) {
        setServiceMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setChargeMenuOpen(false);
        setServiceMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [chargeMenuOpen, serviceMenuOpen]);

  useEffect(() => {
    if (serviceMenuOpen) {
      const timer = setTimeout(() => serviceSearchInputRef.current?.focus(), 0);
      return () => clearTimeout(timer);
    }
  }, [serviceMenuOpen]);

  useEffect(() => {
    if (!actionsMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target as Node)) {
        setActionsMenu(null);
        setStatusSubmenuOpen(false);
      }
    };
    const handleEscOrScroll = (e: KeyboardEvent | Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      setActionsMenu(null);
      setStatusSubmenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscOrScroll);
    window.addEventListener("scroll", handleEscOrScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscOrScroll);
      window.removeEventListener("scroll", handleEscOrScroll, true);
    };
  }, [actionsMenu]);

  useEffect(() => {
    if (!bulkMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (bulkMenuRef.current && !bulkMenuRef.current.contains(e.target as Node)) {
        setBulkMenuOpen(false);
        setBulkStatusSubmenuOpen(false);
        setBulkCopySubmenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBulkMenuOpen(false);
        setBulkStatusSubmenuOpen(false);
        setBulkCopySubmenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [bulkMenuOpen]);

  const allVisibleSelected =
    orders.length > 0 && orders.every((o) => selectedIds.includes(o.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(orders.map((o) => o.id));
    }
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedOrdersList = orders.filter((o) => selectedIds.includes(o.id));

  const handleBulkApiAction = async (
    bulkAction: "change_status" | "cancel_refund" | "request_refill" | "request_cancel",
    targetStatus?: OrderStatus
  ) => {
    if (selectedIds.length === 0) return;
    setBulkMenuOpen(false);
    setBulkStatusSubmenuOpen(false);
    setBulkCopySubmenuOpen(false);
    setBulkBusy(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderIds: selectedIds,
          bulkAction,
          ...(targetStatus ? { status: targetStatus } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "Bulk action failed" });
      } else {
        setFeedback({ type: "ok", text: json.message || "Bulk action completed" });
        setSelectedIds([]);
        await loadOrders();
      }
    } catch {
      setFeedback({ type: "err", text: "Server connection error" });
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkCopy = async (copyType: "ids" | "links" | "external_ids" | "summary") => {
    if (selectedOrdersList.length === 0) return;
    let text = "";
    if (copyType === "ids") {
      text = selectedOrdersList.map((o) => o.id).join(",");
    } else if (copyType === "links") {
      text = selectedOrdersList.map((o) => o.link).join("\n");
    } else if (copyType === "external_ids") {
      const extIds = selectedOrdersList
        .map((o) => o.providerOrderId)
        .filter(Boolean);
      text = extIds.length > 0 ? extIds.join(",") : "No external IDs on selected orders";
    } else {
      text = selectedOrdersList
        .map(
          (o) =>
            `${o.id} | ${o.user?.username} | ${o.serviceName} | ${o.link} | Qty: ${o.quantity} | ${o.status}`
        )
        .join("\n");
    }

    try {
      await navigator.clipboard.writeText(text);
      setFeedback({
        type: "ok",
        text: `Copied ${selectedOrdersList.length} selected order(s) to clipboard`,
      });
    } catch {
      setFeedback({ type: "err", text: "Could not access clipboard" });
    } finally {
      setBulkMenuOpen(false);
      setBulkStatusSubmenuOpen(false);
      setBulkCopySubmenuOpen(false);
    }
  };

  const handleCopySingleOrderId = async (orderId: number) => {
    try {
      await navigator.clipboard.writeText(String(orderId));
      setCopiedSingleId(orderId);
      setTimeout(() => {
        setCopiedSingleId((prev) => (prev === orderId ? null : prev));
      }, 1800);
    } catch {
      setFeedback({ type: "err", text: "Could not access clipboard" });
    }
  };

  const openActionsDropdown = (
    e: React.MouseEvent<HTMLButtonElement>,
    order: AdminOrder
  ) => {
    e.stopPropagation();
    if (actionsMenu?.order.id === order.id) {
      setActionsMenu(null);
      setStatusSubmenuOpen(false);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const openUp = window.innerHeight - rect.bottom < 320;
    const right = Math.max(12, window.innerWidth - rect.right);
    setStatusSubmenuOpen(false);
    setActionsMenu({
      order,
      top: openUp ? undefined : rect.bottom + 6,
      bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
      right,
    });
  };

  const openActionModal = (modalMode: ActionDialogMode, order: AdminOrder) => {
    setActionsMenu(null);
    setStatusSubmenuOpen(false);
    setDialogError(null);
    if (modalMode === "edit_link") {
      setDialogInput(order.link);
    } else if (modalMode === "set_start_count") {
      setDialogInput(String(order.startCount ?? 0));
    } else if (modalMode === "set_partial" || modalMode === "set_remains") {
      setDialogInput(String(order.remains ?? 0));
    } else {
      setDialogInput("");
    }
    setActiveDialog({ mode: modalMode, order });
  };

  const hasSecondaryFilters =
    providerFilter !== "all" ||
    serviceFilter !== "all" ||
    modeFilter !== "all" ||
    chargeFrom.trim() !== "" ||
    chargeTo.trim() !== "";

  const chargeSummary = (() => {
    const f = chargeFrom.trim();
    const t = chargeTo.trim();
    if (f && t) return `$${f} - $${t}`;
    if (f) return `From $${f}`;
    if (t) return `Up to $${t}`;
    return "All Charges";
  })();

  const filteredServiceOptions = (() => {
    const q = serviceMenuSearch.trim().toLowerCase();
    if (!q) return serviceOptions;
    return serviceOptions.filter(
      (svc) => String(svc.id).includes(q) || svc.name.toLowerCase().includes(q)
    );
  })();

  const selectedServiceSummary = (() => {
    if (serviceFilter === "all") return "All Services";
    const found = serviceOptions.find((svc) => String(svc.id) === serviceFilter);
    return found ? `${found.id} - ${found.name}` : `Service ${serviceFilter}`;
  })();

  const activeSearchMeta =
    searchFieldOptions.find((opt) => opt.value === searchBy) || searchFieldOptions[0];

  const handleUpdateOrder = async (
    orderId: number,
    patch: { status?: OrderStatus; link?: string; startCount?: number; remains?: number }
  ): Promise<boolean> => {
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
        setFeedback({ type: "err", text: json.error || "Failed to update order" });
        return false;
      }
      setFeedback({ type: "ok", text: json.message || "Order updated successfully" });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...json.data } : o))
      );
      return true;
    } catch {
      setFeedback({ type: "err", text: "Server connection error" });
      return false;
    } finally {
      setUpdatingId(null);
    }
  };

  const handleActionDialogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDialog) return;
    const { mode: modalMode, order } = activeDialog;
    setDialogError(null);

    if (modalMode === "edit_link") {
      const parsed = httpUrlSchema.safeParse(dialogInput);
      if (!parsed.success) {
        setDialogError("Please enter a valid http:// or https:// URL");
        return;
      }
      const ok = await handleUpdateOrder(order.id, { link: parsed.data });
      if (ok) setActiveDialog(null);
      return;
    }

    if (modalMode === "set_start_count" || modalMode === "set_remains" || modalMode === "set_partial") {
      const trimmed = dialogInput.trim();
      if (!/^(?:0|[1-9]\d{0,8})$/.test(trimmed)) {
        setDialogError("Please enter a valid non-negative integer");
        return;
      }
      const numVal = Number(trimmed);
      if (modalMode === "set_partial" && numVal > order.quantity) {
        setDialogError(`Remains cannot exceed order quantity (${order.quantity.toLocaleString()})`);
        return;
      }
      const patch =
        modalMode === "set_start_count"
          ? { startCount: numVal }
          : modalMode === "set_remains"
          ? { remains: numVal }
          : { status: "partial" as OrderStatus, remains: numVal };
      const ok = await handleUpdateOrder(order.id, patch);
      if (ok) setActiveDialog(null);
      return;
    }

    if (modalMode === "cancel_refund") {
      const ok = await handleUpdateOrder(order.id, { status: "cancelled" });
      if (ok) setActiveDialog(null);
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
          <span>Refresh Orders</span>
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

      {/* Orders Status Navbar + Integrated Multi-Field Search */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/95 p-2 shadow-xl flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3">
        {/* Status Tabs Navbar */}
        <nav
          aria-label="Order status navigation"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 2xl:pb-0"
        >
          {statusNavTabs.map((tab) => {
            const active = statusFilter === tab.key;
            const count = statusCounts[tab.key];

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${
                  active
                    ? "bg-[#00df82] text-black border-[#00df82] shadow-[0_0_16px_rgba(0,223,130,0.28)]"
                    : "bg-zinc-900/70 text-gray-300 border-zinc-800/90 hover:text-white hover:bg-zinc-900 hover:border-zinc-700"
                }`}
              >
                <span>{tab.label}</span>
                {typeof count === "number" && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                      active
                        ? "bg-black/20 text-black"
                        : "bg-zinc-800 text-gray-400"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Search Controls inside the Same Navbar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (search.trim() && statusFilter !== "all") {
              setStatusFilter("all");
              return;
            }
            loadOrders(search, statusFilter, searchBy);
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 2xl:min-w-[540px]"
        >
          <div className="relative flex-1 flex items-center rounded-xl border border-zinc-800 bg-zinc-900/90 focus-within:ring-1 focus-within:ring-[#00df82] focus-within:border-[#00df82]/60">
            <Search className="size-4 text-gray-500 ml-3 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(sanitizeSearchInput(e.target.value))}
              maxLength={500}
              placeholder={activeSearchMeta.placeholder}
              className="w-full h-10 px-2.5 bg-transparent text-white text-xs sm:text-sm placeholder:text-gray-500 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  loadOrders("", statusFilter, searchBy);
                }}
                title="Clear search"
                className="p-1.5 mr-1 text-gray-500 hover:text-white transition-colors cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
            <div className="h-5 w-px bg-zinc-800 shrink-0" />
            <select
              aria-label="Search field"
              value={searchBy}
              onChange={(e) => {
                const nextField = e.target.value as SearchField;
                setSearchBy(nextField);
                if (search.trim()) {
                  if (statusFilter !== "all") {
                    setStatusFilter("all");
                  } else {
                    loadOrders(search, statusFilter, nextField);
                  }
                }
              }}
              className="h-10 pl-2.5 pr-3 bg-transparent text-xs font-semibold text-gray-300 hover:text-white focus:outline-none cursor-pointer"
            >
              {searchFieldOptions.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-zinc-950 text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="submit"
            className="h-10 px-4 bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold text-xs sm:text-sm rounded-xl cursor-pointer shrink-0"
          >
            Search
          </Button>
        </form>
      </div>

      {/* Secondary Attribute Filters Navbar (Provider, Service, Mode, Charge) */}
      <nav
        aria-label="Order attribute filters"
        className="w-full rounded-2xl border border-zinc-800 bg-zinc-950/90 p-2.5 shadow-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:flex xl:items-center gap-2.5"
      >
        {/* Provider Menu */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 hover:border-zinc-700 transition-colors xl:flex-1 min-w-0">
          <Server className="size-3.5 text-[#00df82] shrink-0" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 shrink-0">
            Provider:
          </span>
          <select
            aria-label="Filter by provider"
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
          >
            <option value="all" className="bg-zinc-950 text-white">All Providers</option>
            <option value="local" className="bg-zinc-950 text-white">Local / Manual</option>
            {providerOptions.map((prov) => (
              <option key={prov.id} value={String(prov.id)} className="bg-zinc-950 text-white">
                {prov.name}
              </option>
            ))}
          </select>
        </div>

        {/* Searchable Service Menu */}
        <div ref={serviceMenuRef} className="relative xl:flex-1 min-w-0">
          <button
            type="button"
            aria-expanded={serviceMenuOpen}
            aria-label="Filter by service"
            onClick={() => setServiceMenuOpen((prev) => !prev)}
            className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border transition-colors cursor-pointer ${
              serviceMenuOpen || serviceFilter !== "all"
                ? "border-[#00df82]/50 bg-zinc-900 text-white"
                : "border-zinc-800 bg-zinc-900/80 hover:border-zinc-700 text-white"
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Layers className="size-3.5 text-[#00df82] shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 shrink-0">
                Service:
              </span>
              <span className="text-xs font-semibold text-white truncate">
                {selectedServiceSummary}
              </span>
            </span>
            <ChevronDown
              className={`size-3.5 text-gray-400 shrink-0 transition-transform ${
                serviceMenuOpen ? "rotate-180 text-[#00df82]" : ""
              }`}
            />
          </button>

          {serviceMenuOpen && (
            <div className="absolute left-0 top-full mt-2 z-50 w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-2xl border border-zinc-800 bg-zinc-950 p-2.5 shadow-2xl shadow-black/90 space-y-2">
              {/* Service Search Input (Name or ID) */}
              <div className="relative flex items-center rounded-xl border border-zinc-800 bg-zinc-900 focus-within:border-[#00df82]/60 focus-within:ring-1 focus-within:ring-[#00df82]/40">
                <Search className="size-3.5 text-gray-500 ml-2.5 shrink-0" />
                <input
                  ref={serviceSearchInputRef}
                  type="text"
                  value={serviceMenuSearch}
                  onChange={(e) => setServiceMenuSearch(sanitizeSearchInput(e.target.value))}
                  maxLength={120}
                  placeholder="Search service by ID or name..."
                  className="w-full h-9 px-2 bg-transparent text-xs text-white placeholder:text-gray-500 focus:outline-none"
                />
                {serviceMenuSearch && (
                  <button
                    type="button"
                    aria-label="Clear service search"
                    onClick={() => setServiceMenuSearch("")}
                    className="p-1.5 mr-1 text-gray-500 hover:text-white cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>

              {/* Filtered Services List */}
              <div className="max-h-64 overflow-y-auto space-y-1 pr-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setServiceFilter("all");
                    setServiceMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer text-left ${
                    serviceFilter === "all"
                      ? "bg-emerald-950/60 text-[#00df82] border border-[#00df82]/35 font-bold"
                      : "text-gray-200 hover:bg-zinc-900 border border-transparent"
                  }`}
                >
                  <span>All Services</span>
                  {serviceFilter === "all" && <Check className="size-3.5 shrink-0" />}
                </button>

                {filteredServiceOptions.length === 0 ? (
                  <div className="py-5 text-center text-xs text-gray-500">
                    No matching services found
                  </div>
                ) : (
                  filteredServiceOptions.map((svc) => {
                    const isSelected = serviceFilter === String(svc.id);
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => {
                          setServiceFilter(String(svc.id));
                          setServiceMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer text-left ${
                          isSelected
                            ? "bg-emerald-950/60 text-white border border-[#00df82]/35 font-bold"
                            : "text-gray-200 hover:bg-zinc-900 border border-transparent"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 border ${
                              isSelected
                                ? "bg-[#00df82] text-black border-[#00df82]"
                                : "bg-zinc-900 text-[#00df82] border-zinc-800"
                            }`}
                          >
                            {svc.id}
                          </span>
                          <span className="truncate">{svc.name}</span>
                        </span>
                        {isSelected && <Check className="size-3.5 text-[#00df82] shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mode Menu */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 hover:border-zinc-700 transition-colors xl:flex-1 min-w-0">
          <SlidersHorizontal className="size-3.5 text-[#00df82] shrink-0" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 shrink-0">
            Mode:
          </span>
          <select
            aria-label="Filter by mode"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
          >
            <option value="all" className="bg-zinc-950 text-white">All Modes</option>
            <option value="auto" className="bg-zinc-950 text-white">Auto (API)</option>
            <option value="manual" className="bg-zinc-950 text-white">Manual</option>
          </select>
        </div>

        {/* Charge Dropdown Menu (From - To) */}
        <div ref={chargeMenuRef} className="relative xl:flex-1 min-w-0">
          <button
            type="button"
            aria-expanded={chargeMenuOpen}
            aria-label="Filter by charge range"
            onClick={() => setChargeMenuOpen((prev) => !prev)}
            className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border transition-colors cursor-pointer ${
              chargeMenuOpen || chargeFrom.trim() || chargeTo.trim()
                ? "border-[#00df82]/50 bg-zinc-900 text-white"
                : "border-zinc-800 bg-zinc-900/80 hover:border-zinc-700 text-white"
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <DollarSign className="size-3.5 text-[#00df82] shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 shrink-0">
                Charge:
              </span>
              <span className="text-xs font-semibold text-white truncate">
                {chargeSummary}
              </span>
            </span>
            <ChevronDown
              className={`size-3.5 text-gray-400 shrink-0 transition-transform ${
                chargeMenuOpen ? "rotate-180 text-[#00df82]" : ""
              }`}
            />
          </button>

          {chargeMenuOpen && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setChargeMenuOpen(false);
                loadOrders(
                  search,
                  statusFilter,
                  searchBy,
                  providerFilter,
                  serviceFilter,
                  modeFilter,
                  chargeFrom,
                  chargeTo
                );
              }}
              className="absolute left-0 top-full mt-2 z-50 w-64 rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5 shadow-2xl shadow-black/80 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Charge Range (USD)</span>
                <span className="text-[10px] font-mono text-gray-500">From / To</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    From
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Charge from"
                    value={chargeFrom}
                    onChange={(e) => setChargeFrom(sanitizeDecimalInput(e.target.value))}
                    placeholder="0.00"
                    pattern="^(?:0|[1-9]\d{0,6})(?:\.\d{1,4})?$"
                    maxLength={11}
                    className="w-full h-9 px-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-xs font-mono text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    To
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Charge to"
                    value={chargeTo}
                    onChange={(e) => setChargeTo(sanitizeDecimalInput(e.target.value))}
                    placeholder="100.00"
                    pattern="^(?:0|[1-9]\d{0,6})(?:\.\d{1,4})?$"
                    maxLength={11}
                    className="w-full h-9 px-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-xs font-mono text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 h-8 rounded-xl bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold transition-colors cursor-pointer"
                >
                  Apply
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChargeFrom("");
                    setChargeTo("");
                    setChargeMenuOpen(false);
                    loadOrders(
                      search,
                      statusFilter,
                      searchBy,
                      providerFilter,
                      serviceFilter,
                      modeFilter,
                      "",
                      ""
                    );
                  }}
                  className="h-8 px-3 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-gray-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </form>
          )}
        </div>

        {hasSecondaryFilters && (
          <button
            type="button"
            onClick={() => {
              setProviderFilter("all");
              setServiceFilter("all");
              setModeFilter("all");
              setChargeFrom("");
              setChargeTo("");
              loadOrders(search, statusFilter, searchBy, "all", "all", "all", "", "");
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-800/60 bg-red-950/40 hover:bg-red-900/50 text-red-300 text-xs font-bold transition-colors cursor-pointer ml-auto"
          >
            <X className="size-3.5" />
            <span>Reset</span>
          </button>
        )}
      </nav>

      {/* Bulk Selection Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="rounded-2xl border border-[#00df82]/40 bg-emerald-950/20 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-2.5 py-1 rounded-lg bg-[#00df82]/15 border border-[#00df82]/40 text-[#00df82] text-xs font-extrabold font-mono">
              {selectedIds.length} selected
            </span>

            {/* Bulk Actions Dropdown Menu */}
            <div ref={bulkMenuRef} className="relative">
              <button
                type="button"
                disabled={bulkBusy}
                aria-expanded={bulkMenuOpen}
                onClick={() => {
                  setBulkMenuOpen((prev) => !prev);
                  setBulkStatusSubmenuOpen(false);
                  setBulkCopySubmenuOpen(false);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold transition-all shadow-md shadow-[#00df82]/20 cursor-pointer disabled:opacity-50"
              >
                <MoreVertical className="size-3.5" />
                <span>{bulkBusy ? "Applying..." : "Bulk Actions"}</span>
                <ChevronDown
                  className={`size-3.5 transition-transform ${bulkMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {bulkMenuOpen && (
                <div className="absolute left-0 top-full mt-2 z-50 w-64 rounded-2xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl shadow-black/90 text-xs space-y-0.5">
                  <div className="px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-gray-500 border-b border-zinc-800/80 mb-1">
                    {selectedIds.length} Selected Order(s)
                  </div>

                  {/* 1. Change Status Side Flyout Submenu */}
                  <div
                    className="relative"
                    onMouseEnter={() => {
                      setBulkStatusSubmenuOpen(true);
                      setBulkCopySubmenuOpen(false);
                    }}
                    onMouseLeave={() => setBulkStatusSubmenuOpen(false)}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setBulkStatusSubmenuOpen((p) => !p);
                        setBulkCopySubmenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl transition-colors cursor-pointer text-left font-semibold ${
                        bulkStatusSubmenuOpen
                          ? "bg-zinc-900 text-white"
                          : "text-gray-200 hover:bg-zinc-900 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <SlidersHorizontal className="size-3.5 text-cyan-400" />
                        <span>Change Status</span>
                      </span>
                      <ChevronRight
                        className={`size-3.5 transition-colors ${
                          bulkStatusSubmenuOpen ? "text-[#00df82]" : "text-gray-400"
                        }`}
                      />
                    </button>

                    {bulkStatusSubmenuOpen && (
                      <div className="absolute left-full top-0 pl-1.5 z-50">
                        <div className="w-44 rounded-2xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl shadow-black/90 space-y-0.5">
                          {(
                            [
                              { key: "pending", label: "Pending" },
                              { key: "in_progress", label: "In Progress" },
                              { key: "completed", label: "Completed" },
                              { key: "partial", label: "Partial" },
                              { key: "processing", label: "Processing" },
                            ] as Array<{ key: OrderStatus; label: string }>
                          ).map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => handleBulkApiAction("change_status", opt.key)}
                              className="w-full px-2.5 py-1.5 rounded-xl text-gray-300 hover:bg-zinc-900 hover:text-[#00df82] transition-colors cursor-pointer text-left font-medium"
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2. Cancel and Refund */}
                  <button
                    type="button"
                    onClick={() => handleBulkApiAction("cancel_refund")}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-red-400 hover:bg-red-950/50 hover:text-red-300 transition-colors cursor-pointer text-left font-semibold"
                  >
                    <XCircle className="size-3.5 shrink-0" />
                    <span>Cancel and Refund</span>
                  </button>

                  {/* 3. Copy to Clipboard Side Flyout Submenu */}
                  <div
                    className="relative"
                    onMouseEnter={() => {
                      setBulkCopySubmenuOpen(true);
                      setBulkStatusSubmenuOpen(false);
                    }}
                    onMouseLeave={() => setBulkCopySubmenuOpen(false)}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setBulkCopySubmenuOpen((p) => !p);
                        setBulkStatusSubmenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl transition-colors cursor-pointer text-left font-semibold ${
                        bulkCopySubmenuOpen
                          ? "bg-zinc-900 text-white"
                          : "text-gray-200 hover:bg-zinc-900 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Copy className="size-3.5 text-[#00df82]" />
                        <span>Copy to Clipboard</span>
                      </span>
                      <ChevronRight
                        className={`size-3.5 transition-colors ${
                          bulkCopySubmenuOpen ? "text-[#00df82]" : "text-gray-400"
                        }`}
                      />
                    </button>

                    {bulkCopySubmenuOpen && (
                      <div className="absolute left-full top-0 pl-1.5 z-50">
                        <div className="w-48 rounded-2xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl shadow-black/90 space-y-0.5">
                          <button
                            type="button"
                            onClick={() => handleBulkCopy("ids")}
                            className="w-full px-2.5 py-1.5 rounded-xl text-gray-300 hover:bg-zinc-900 hover:text-[#00df82] transition-colors cursor-pointer text-left"
                          >
                            Copy Order IDs
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBulkCopy("links")}
                            className="w-full px-2.5 py-1.5 rounded-xl text-gray-300 hover:bg-zinc-900 hover:text-[#00df82] transition-colors cursor-pointer text-left"
                          >
                            Copy Links
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBulkCopy("external_ids")}
                            className="w-full px-2.5 py-1.5 rounded-xl text-gray-300 hover:bg-zinc-900 hover:text-[#00df82] transition-colors cursor-pointer text-left"
                          >
                            Copy External IDs
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBulkCopy("summary")}
                            className="w-full px-2.5 py-1.5 rounded-xl text-gray-300 hover:bg-zinc-900 hover:text-[#00df82] transition-colors cursor-pointer text-left"
                          >
                            Copy Full Summary
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="my-1 border-t border-zinc-800/80" />

                  {/* 4. Request Refill */}
                  <button
                    type="button"
                    onClick={() => handleBulkApiAction("request_refill")}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-blue-300 hover:bg-zinc-900 hover:text-blue-200 transition-colors cursor-pointer text-left font-semibold"
                  >
                    <RotateCcw className="size-3.5 shrink-0" />
                    <span>Request Refill</span>
                  </button>

                  {/* 5. Request Canceled */}
                  <button
                    type="button"
                    onClick={() => handleBulkApiAction("request_cancel")}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-orange-300 hover:bg-zinc-900 hover:text-orange-200 transition-colors cursor-pointer text-left font-semibold"
                  >
                    <Ban className="size-3.5 shrink-0" />
                    <span>Request Canceled</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs text-gray-300 hover:text-white cursor-pointer"
          >
            <X className="size-3" />
            <span>Clear</span>
          </button>
        </div>
      )}

      {/* Mobile Phone Cards View */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-8 text-center text-gray-400 text-sm">
            <Clock className="size-5 animate-spin inline-block mr-2 text-[#00df82]" />
            Loading orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-8 text-center text-gray-500 text-sm">
            No matching orders found.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-zinc-800 bg-zinc-950/90">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  aria-label="Select all orders"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                  className="size-4 rounded border-zinc-700 bg-zinc-950 accent-[#00df82] cursor-pointer"
                />
                <span>Select All ({orders.length})</span>
              </label>
              <span className="text-[11px] text-gray-400">Tap ID to copy</span>
            </div>

            {orders.map((order) => {
              const cfg = statusLabels[order.status] || statusLabels.pending;
              const busy = updatingId === order.id;
              const providerName = order.service?.provider?.name;
              const isAutoMode = Boolean(order.providerOrderId || order.service?.providerId);
              const providerDisplayId =
                order.providerOrderId ||
                (order.service?.providerId ? String(order.service.providerId) : null);
              const menuOpenForRow = actionsMenu?.order.id === order.id;
              const isChecked = selectedIds.includes(order.id);
              const isCopied = copiedSingleId === order.id;

              return (
                <div
                  key={order.id}
                  className={`rounded-2xl border p-4 space-y-3 shadow-lg transition-colors ${
                    isChecked
                      ? "border-[#00df82]/50 bg-emerald-950/20"
                      : "border-zinc-800 bg-zinc-950/90"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label={`Select order ${order.id}`}
                        checked={isChecked}
                        onChange={() => toggleSelectOne(order.id)}
                        className="size-4 rounded border-zinc-700 bg-zinc-950 accent-[#00df82] cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopySingleOrderId(order.id)}
                        title="Tap to copy Order ID"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono text-xs font-extrabold transition-all cursor-pointer active:scale-95 ${
                          isCopied
                            ? "bg-[#00df82] text-black border-[#00df82] shadow-md shadow-[#00df82]/25"
                            : "bg-zinc-900 hover:bg-zinc-800 text-[#00df82] border-[#00df82]/40"
                        }`}
                      >
                        <span>{order.id}</span>
                        {isCopied ? (
                          <>
                            <CheckCircle2 className="size-3.5" />
                            <span className="font-sans text-[11px]">Copied</span>
                          </>
                        ) : (
                          <Copy className="size-3.5 opacity-85" />
                        )}
                      </button>
                      {providerDisplayId && (
                        <span className="text-[11px] font-mono text-gray-400">
                          {providerDisplayId}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${cfg.badge}`}
                      >
                        {cfg.label}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={(e) => openActionsDropdown(e, order)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          menuOpenForRow
                            ? "bg-[#00df82] text-black border-[#00df82]"
                            : "bg-zinc-900 border-zinc-700 text-gray-200 hover:bg-zinc-800"
                        }`}
                      >
                        <MoreVertical className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">{order.user?.username}</span>
                    <span className="text-[11px] font-mono text-gray-400">
                      {isAutoMode ? "Auto" : "Manual"}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-start gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 font-mono text-[10px] text-gray-300 shrink-0">
                        {order.serviceId}
                      </span>
                      <span className="text-xs font-semibold text-gray-200 leading-snug">
                        {order.serviceName}
                      </span>
                    </div>
                    {providerName && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/40 border border-[#00df82]/25 text-[10px] font-semibold text-[#00df82]">
                        <Server className="size-2.5" />
                        {providerName}
                      </span>
                    )}
                    <a
                      href={order.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-xs font-mono text-[#00df82]/90 hover:text-[#00df82] truncate"
                    >
                      <ExternalLink className="size-3 shrink-0" />
                      <span className="truncate">{order.link}</span>
                    </a>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-zinc-900/90 border border-zinc-800/80">
                      <div className="text-[10px] text-gray-400">Start</div>
                      <div className="text-xs font-mono font-bold text-gray-200">
                        {(order.startCount ?? 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-zinc-900/90 border border-zinc-800/80">
                      <div className="text-[10px] text-gray-400">Qty</div>
                      <div className="text-xs font-mono font-bold text-white">
                        {order.quantity.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-zinc-900/90 border border-zinc-800/80">
                      <div className="text-[10px] text-gray-400">Remains</div>
                      <div className="text-xs font-mono font-bold text-gray-200">
                        {(order.remains ?? 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-zinc-900/90 border border-zinc-800/80">
                      <div className="text-[10px] text-gray-400">Charge</div>
                      <div className="text-xs font-mono font-bold text-[#00df82]">
                        ${order.charge.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* Orders Table (Desktop) */}
      <div className="hidden md:block rounded-2xl border border-zinc-800 bg-zinc-950/90 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-900/90 border-b border-zinc-800 text-xs text-gray-400">
              <tr>
                <th className="w-px px-2.5 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all orders"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    className="size-4 rounded border-zinc-700 bg-zinc-950 accent-[#00df82] cursor-pointer"
                  />
                </th>
                <th className="w-px px-2.5 py-3 whitespace-nowrap">ID</th>
                <th className="w-px px-2.5 py-3 whitespace-nowrap">User</th>
                <th className="min-w-[240px] w-[30%] px-3.5 py-3 whitespace-nowrap">Link</th>
                <th className="w-px px-2.5 py-3 whitespace-nowrap">Start Count</th>
                <th className="w-px px-2.5 py-3 whitespace-nowrap">Quantity</th>
                <th className="min-w-[240px] w-[30%] px-3.5 py-3 whitespace-nowrap">Service</th>
                <th className="w-px px-2.5 py-3 whitespace-nowrap">Status</th>
                <th className="w-px px-2.5 py-3 whitespace-nowrap">Remains</th>
                <th className="w-px px-2.5 py-3 whitespace-nowrap">Created</th>
                <th className="w-px px-2.5 py-3 whitespace-nowrap">Mode</th>
                <th className="w-px px-2.5 py-3 whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan={12} className="p-10 text-center text-gray-400">
                    <Clock className="size-5 animate-spin inline-block mr-2 text-[#00df82]" />
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={12} className="p-10 text-center text-gray-500">
                    No matching orders found.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const cfg = statusLabels[order.status] || statusLabels.pending;
                  const busy = updatingId === order.id;
                  const providerName = order.service?.provider?.name;
                  const isAutoMode = Boolean(order.providerOrderId || order.service?.providerId);
                  const providerDisplayId =
                    order.providerOrderId ||
                    (order.service?.providerId ? String(order.service.providerId) : null);
                  const menuOpenForRow = actionsMenu?.order.id === order.id;
                  const isChecked = selectedIds.includes(order.id);

                  return (
                    <tr
                      key={order.id}
                      className={`transition-colors ${
                        isChecked ? "bg-emerald-950/20" : "hover:bg-zinc-900/40"
                      }`}
                    >
                      {/* 0. Checkbox */}
                      <td className="w-px px-2.5 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select order ${order.id}`}
                          checked={isChecked}
                          onChange={() => toggleSelectOne(order.id)}
                          className="size-4 rounded border-zinc-700 bg-zinc-950 accent-[#00df82] cursor-pointer"
                        />
                      </td>

                      {/* 1. ID */}
                      <td className="w-px px-2.5 py-3 whitespace-nowrap space-y-0.5">
                        <button
                          type="button"
                          onClick={() => handleCopySingleOrderId(order.id)}
                          title="Click to copy Order ID"
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-mono font-bold text-xs transition-colors cursor-pointer ${
                            copiedSingleId === order.id
                              ? "bg-[#00df82] text-black"
                              : "text-[#00df82] hover:bg-zinc-900"
                          }`}
                        >
                          <span>{order.id}</span>
                          {copiedSingleId === order.id ? (
                            <CheckCircle2 className="size-3" />
                          ) : (
                            <Copy className="size-2.5 opacity-60" />
                          )}
                        </button>
                        {providerDisplayId && (
                          <div
                            title={
                              order.providerOrderId
                                ? `Provider Order ID: ${order.providerOrderId}`
                                : `Provider ID: ${order.service?.providerId}`
                            }
                            className="text-[10px] font-mono text-gray-400"
                          >
                            {providerDisplayId}
                          </div>
                        )}
                      </td>

                      {/* 2. User */}
                      <td className="w-px px-2.5 py-3 whitespace-nowrap">
                        <div className="font-bold text-white text-xs">{order.user?.username}</div>
                      </td>

                      {/* 3. Link (Expanded wide column) */}
                      <td className="min-w-[240px] w-[30%] px-3.5 py-3">
                        <a
                          href={order.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={order.link}
                          className="flex items-start gap-1.5 text-xs text-[#00df82]/90 hover:text-[#00df82] group"
                        >
                          <ExternalLink className="size-3.5 shrink-0 mt-0.5" />
                          <span className="font-mono break-all line-clamp-2 group-hover:underline">
                            {order.link}
                          </span>
                        </a>
                      </td>

                      {/* 4. Start Count */}
                      <td className="w-px px-2.5 py-3 font-mono text-xs text-gray-200 whitespace-nowrap">
                        {(order.startCount ?? 0).toLocaleString()}
                      </td>

                      {/* 5. Quantity */}
                      <td className="w-px px-2.5 py-3 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-white">
                          {order.quantity.toLocaleString()}
                        </div>
                        <div className="font-mono text-[10px] text-[#00df82]/90">
                          ${order.charge.toFixed(4)}
                        </div>
                      </td>

                      {/* 6. Service (Expanded wide column) */}
                      <td className="min-w-[240px] w-[30%] px-3.5 py-3 space-y-1">
                        <div className="flex items-start gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 font-mono text-[10px] text-gray-300 shrink-0 mt-0.5">
                            {order.serviceId}
                          </span>
                          <span
                            className="text-xs font-medium text-gray-200 leading-snug line-clamp-2"
                            title={order.serviceName}
                          >
                            {order.serviceName}
                          </span>
                        </div>
                        {providerName && (
                          <div>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/40 border border-[#00df82]/25 text-[10px] font-semibold text-[#00df82]">
                              <Server className="size-2.5" />
                              {providerName}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* 7. Status */}
                      <td className="w-px px-2.5 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${cfg.badge}`}
                        >
                          {cfg.label}
                        </span>
                      </td>

                      {/* 8. Remains */}
                      <td className="w-px px-2.5 py-3 font-mono text-xs text-gray-200 whitespace-nowrap">
                        {(order.remains ?? 0).toLocaleString()}
                      </td>

                      {/* 9. Created */}
                      <td className="w-px px-2.5 py-3 whitespace-nowrap font-mono text-[11px] text-gray-400">
                        <div>{new Date(order.createdAt).toLocaleDateString("en-US")}</div>
                        <div className="text-[10px] text-gray-500">
                          {new Date(order.createdAt).toLocaleTimeString("en-US", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </td>

                      {/* 10. Mode */}
                      <td className="w-px px-2.5 py-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                            isAutoMode
                              ? "bg-blue-950/50 text-blue-300 border-blue-800/50"
                              : "bg-zinc-900 text-gray-300 border-zinc-800"
                          }`}
                        >
                          {isAutoMode ? "Auto" : "Manual"}
                        </span>
                      </td>

                      {/* 11. Actions Dropdown Menu Trigger */}
                      <td className="w-px px-2.5 py-3 whitespace-nowrap text-right">
                        <button
                          type="button"
                          disabled={busy}
                          aria-expanded={menuOpenForRow}
                          onClick={(e) => openActionsDropdown(e, order)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                            menuOpenForRow
                              ? "bg-[#00df82] text-black border-[#00df82]"
                              : "bg-zinc-900 hover:bg-zinc-800 text-white border-zinc-700"
                          }`}
                        >
                          <MoreVertical className="size-3.5" />
                          <span>{busy ? "Saving..." : "Actions"}</span>
                          <ChevronDown
                            className={`size-3.5 transition-transform ${
                              menuOpenForRow ? "rotate-180" : ""
                            }`}
                          />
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

      {/* Fixed-Position Actions Menu (Prevents clipping inside overflow-x-auto table) */}
      {actionsMenu && (
        <div
          ref={actionsMenuRef}
          style={{
            top: actionsMenu.top,
            bottom: actionsMenu.bottom,
            right: actionsMenu.right,
          }}
          className="fixed z-50 w-56 rounded-2xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl shadow-black/90 text-xs"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-gray-500 border-b border-zinc-800/80 mb-1">
            Order {actionsMenu.order.id} Actions
          </div>

          <button
            type="button"
            onClick={() => openActionModal("details", actionsMenu.order)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-zinc-900 hover:text-white transition-colors cursor-pointer text-left"
          >
            <Eye className="size-3.5 text-[#00df82]" />
            <span>Details</span>
          </button>

          <button
            type="button"
            onClick={() => openActionModal("edit_link", actionsMenu.order)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-zinc-900 hover:text-white transition-colors cursor-pointer text-left"
          >
            <Link2 className="size-3.5 text-blue-400" />
            <span>Edit Link</span>
          </button>

          <button
            type="button"
            onClick={() => openActionModal("set_start_count", actionsMenu.order)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-zinc-900 hover:text-white transition-colors cursor-pointer text-left"
          >
            <Play className="size-3.5 text-amber-400" />
            <span>Set Start Count</span>
          </button>

          <button
            type="button"
            onClick={() => openActionModal("set_partial", actionsMenu.order)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-zinc-900 hover:text-white transition-colors cursor-pointer text-left"
          >
            <PieChart className="size-3.5 text-orange-400" />
            <span>Set Partial</span>
          </button>

          <button
            type="button"
            onClick={() => openActionModal("set_remains", actionsMenu.order)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-zinc-900 hover:text-white transition-colors cursor-pointer text-left"
          >
            <Gauge className="size-3.5 text-purple-400" />
            <span>Set Remains</span>
          </button>

          <div className="my-1 border-t border-zinc-800/80" />

          {/* Change Status Side Flyout Submenu */}
          <div
            className="relative"
            onMouseEnter={() => setStatusSubmenuOpen(true)}
            onMouseLeave={() => setStatusSubmenuOpen(false)}
          >
            <button
              type="button"
              onClick={() => setStatusSubmenuOpen((prev) => !prev)}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl transition-colors cursor-pointer text-left font-semibold ${
                statusSubmenuOpen
                  ? "bg-zinc-900 text-white"
                  : "text-gray-200 hover:bg-zinc-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <SlidersHorizontal className="size-3.5 text-cyan-400" />
                <span>Change Status</span>
              </span>
              <ChevronRight
                className={`size-3.5 rotate-180 transition-colors ${
                  statusSubmenuOpen ? "text-[#00df82]" : "text-gray-400"
                }`}
              />
            </button>

            {statusSubmenuOpen && (
              <div className="absolute right-full top-0 pr-1.5 z-50">
                <div className="w-44 rounded-2xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl shadow-black/90 space-y-0.5">
                  {changeStatusChoices.map((choice) => {
                    const isCurrent = actionsMenu.order.status === choice.key;
                    return (
                      <button
                        key={choice.key}
                        type="button"
                        onClick={async () => {
                          const targetId = actionsMenu.order.id;
                          setActionsMenu(null);
                          setStatusSubmenuOpen(false);
                          await handleUpdateOrder(targetId, { status: choice.key });
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer text-left ${
                          isCurrent
                            ? "bg-emerald-950/60 text-[#00df82] font-bold"
                            : "text-gray-300 hover:bg-zinc-900 hover:text-white"
                        }`}
                      >
                        <span>{choice.label}</span>
                        {isCurrent && <CheckCircle2 className="size-3" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {actionsMenu.order.status !== "cancelled" &&
            actionsMenu.order.status !== "refunded" && (
              <>
                <div className="my-1 border-t border-zinc-800/80" />
                <button
                  type="button"
                  onClick={() => openActionModal("cancel_refund", actionsMenu.order)}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-red-400 hover:bg-red-950/50 hover:text-red-300 font-semibold transition-colors cursor-pointer text-left"
                >
                  <XCircle className="size-3.5 shrink-0" />
                  <span>Cancel and Refund</span>
                </button>
              </>
            )}
        </div>
      )}

      {/* Action Modals (Details, Edit Link, Set Start Count, Set Partial, Set Remains, Cancel & Refund) */}
      <Dialog
        open={Boolean(activeDialog)}
        onOpenChange={(open) => {
          if (!open && updatingId === null) {
            setActiveDialog(null);
            setDialogError(null);
          }
        }}
      >
        <DialogContent className="max-w-lg bg-zinc-950 border-zinc-800 p-6 rounded-2xl text-white">
          {activeDialog && (
            <>
              <DialogHeader className="text-left sm:text-left">
                <DialogTitle className="flex items-center gap-2 text-lg font-extrabold text-white">
                  {activeDialog.mode === "details" && (
                    <>
                      <Eye className="size-5 text-[#00df82]" />
                      <span>Order {activeDialog.order.id} Details</span>
                    </>
                  )}
                  {activeDialog.mode === "edit_link" && (
                    <>
                      <Link2 className="size-5 text-blue-400" />
                      <span>Edit Link — Order {activeDialog.order.id}</span>
                    </>
                  )}
                  {activeDialog.mode === "set_start_count" && (
                    <>
                      <Play className="size-5 text-amber-400" />
                      <span>Set Start Count — Order {activeDialog.order.id}</span>
                    </>
                  )}
                  {activeDialog.mode === "set_partial" && (
                    <>
                      <PieChart className="size-5 text-orange-400" />
                      <span>Set Partial — Order {activeDialog.order.id}</span>
                    </>
                  )}
                  {activeDialog.mode === "set_remains" && (
                    <>
                      <Gauge className="size-5 text-purple-400" />
                      <span>Set Remains — Order {activeDialog.order.id}</span>
                    </>
                  )}
                  {activeDialog.mode === "cancel_refund" && (
                    <>
                      <XCircle className="size-5 text-red-400" />
                      <span>Cancel & Refund — Order {activeDialog.order.id}</span>
                    </>
                  )}
                </DialogTitle>
                <DialogDescription className="text-xs text-gray-400">
                  {activeDialog.mode === "details" &&
                    "Complete customer, service, provider, and execution metadata."}
                  {activeDialog.mode === "edit_link" &&
                    "Update the target link for this order."}
                  {activeDialog.mode === "set_start_count" &&
                    "Set the initial counter recorded before execution."}
                  {activeDialog.mode === "set_partial" &&
                    "Mark this order as Partial and refund the undelivered remains proportionally."}
                  {activeDialog.mode === "set_remains" &&
                    "Set the remaining quantity left to deliver."}
                  {activeDialog.mode === "cancel_refund" &&
                    "Confirm cancellation and full balance refund back to the customer."}
                </DialogDescription>
              </DialogHeader>

              {activeDialog.mode === "details" ? (
                <div className="space-y-3 text-xs pt-2">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                      <span className="text-gray-500 block mb-0.5">Order ID</span>
                      <span className="font-mono font-bold text-[#00df82]">
                        {activeDialog.order.id}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                      <span className="text-gray-500 block mb-0.5">External ID</span>
                      <span className="font-mono font-bold text-white">
                        {activeDialog.order.providerOrderId || "—"}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                      <span className="text-gray-500 block mb-0.5">User</span>
                      <span className="font-bold text-white block">
                        {activeDialog.order.user?.username}
                      </span>
                      <span className="text-[11px] text-gray-400">
                        {activeDialog.order.user?.email}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                      <span className="text-gray-500 block mb-0.5">IP Address</span>
                      <span className="font-mono text-white">
                        {activeDialog.order.ipAddress || "Not recorded"}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                      <span className="text-gray-500 block mb-0.5">Provider</span>
                      <span className="font-semibold text-white">
                        {activeDialog.order.service?.provider?.name || "Local / Manual"}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                      <span className="text-gray-500 block mb-0.5">Mode & Charge</span>
                      <span className="font-bold text-white">
                        {activeDialog.order.providerOrderId || activeDialog.order.service?.providerId
                          ? "Auto"
                          : "Manual"}{" "}
                        •{" "}
                        <span className="font-mono text-[#00df82]">
                          ${activeDialog.order.charge.toFixed(4)}
                        </span>
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                      <span className="text-gray-500 block mb-0.5">
                        Qty / Start / Remains
                      </span>
                      <span className="font-mono font-bold text-white">
                        {activeDialog.order.quantity.toLocaleString()} /{" "}
                        {(activeDialog.order.startCount ?? 0).toLocaleString()} /{" "}
                        {(activeDialog.order.remains ?? 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                      <span className="text-gray-500 block mb-0.5">Created</span>
                      <span className="font-mono text-gray-200">
                        {new Date(activeDialog.order.createdAt).toLocaleString("en-US")}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                    <span className="text-gray-500 block mb-0.5">
                      Service ({activeDialog.order.serviceId})
                    </span>
                    <span className="font-semibold text-white">
                      {activeDialog.order.serviceName}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                    <span className="text-gray-500 block mb-0.5">Target Link</span>
                    <a
                      href={activeDialog.order.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[#00df82] hover:underline break-all"
                    >
                      {activeDialog.order.link}
                    </a>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button
                      type="button"
                      onClick={() => setActiveDialog(null)}
                      className="bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl cursor-pointer"
                    >
                      Close
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleActionDialogSubmit} className="space-y-4 pt-2">
                  {activeDialog.mode === "cancel_refund" ? (
                    <div className="p-4 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-200 space-y-1.5">
                      <p>
                        You are about to cancel order{" "}
                        <strong className="font-mono text-white">
                          {activeDialog.order.id}
                        </strong>{" "}
                        for user{" "}
                        <strong className="text-white">
                          {activeDialog.order.user?.username}
                        </strong>
                        .
                      </p>
                      <p>
                        Amount to be refunded:{" "}
                        <strong className="font-mono text-[#00df82]">
                          ${activeDialog.order.charge.toFixed(4)}
                        </strong>
                      </p>
                    </div>
                  ) : activeDialog.mode === "edit_link" ? (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-gray-300">
                        Order Link
                      </label>
                      <input
                        type="url"
                        value={dialogInput}
                        onChange={(e) => {
                          setDialogInput(e.target.value.replace(/\s+/g, ""));
                          if (dialogError) setDialogError(null);
                        }}
                        placeholder="https://..."
                        maxLength={500}
                        required
                        className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-sm font-mono text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-gray-300">
                        {activeDialog.mode === "set_start_count"
                          ? "Start Count"
                          : activeDialog.mode === "set_partial"
                          ? `Remains Count (Max: ${activeDialog.order.quantity.toLocaleString()})`
                          : "Remains Count"}
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={dialogInput}
                        onChange={(e) => {
                          setDialogInput(e.target.value.replace(/\D/g, "").slice(0, 9));
                          if (dialogError) setDialogError(null);
                        }}
                        placeholder="0"
                        required
                        className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-sm font-mono text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                      />
                      {activeDialog.mode === "set_partial" &&
                        /^(?:0|[1-9]\d{0,8})$/.test(dialogInput.trim()) &&
                        activeDialog.order.quantity > 0 && (
                          <p className="text-xs text-gray-400">
                            Estimated partial refund:{" "}
                            <strong className="font-mono text-[#00df82]">
                              $
                              {Math.min(
                                activeDialog.order.charge,
                                (activeDialog.order.charge *
                                  Math.min(
                                    Number(dialogInput),
                                    activeDialog.order.quantity
                                  )) /
                                  activeDialog.order.quantity
                              ).toFixed(4)}
                            </strong>
                          </p>
                        )}
                    </div>
                  )}

                  {dialogError && (
                    <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-800 text-red-300 text-xs flex items-center gap-2">
                      <AlertCircle className="size-4 shrink-0" />
                      <span>{dialogError}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={updatingId !== null}
                      onClick={() => setActiveDialog(null)}
                      className="border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-gray-300 rounded-xl cursor-pointer"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={updatingId !== null}
                      className={`rounded-xl font-extrabold cursor-pointer ${
                        activeDialog.mode === "cancel_refund"
                          ? "bg-red-600 hover:bg-red-500 text-white"
                          : "bg-[#00df82] hover:bg-[#10e57a] text-black"
                      }`}
                    >
                      {updatingId !== null
                        ? "Saving..."
                        : activeDialog.mode === "cancel_refund"
                        ? "Confirm Cancel & Refund"
                        : "Save Changes"}
                    </Button>
                  </div>
                </form>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

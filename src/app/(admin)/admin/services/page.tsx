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
  Plus,
  Repeat,
  FolderPlus,
  ArrowDownToLine,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { REGEX, sanitizeSearchInput } from "@/lib/validators";

type ServiceSearchBy =
  | "all"
  | "service_name"
  | "service_id"
  | "external_id"
  | "category_name";

type ActiveModal =
  | null
  | "add_service"
  | "add_subscription"
  | "create_category"
  | "import_services";

interface CategoryOption {
  id: number;
  name: string;
  slug: string;
  sortOrder: number;
}

interface ProviderOption {
  id: number;
  name: string;
  url: string;
}

interface AdminService {
  id: number;
  name: string;
  rate: number;
  minQuantity: number;
  maxQuantity: number;
  type: string;
  isActive: boolean;
  providerServiceId?: number | null;
  category?: { id: number; name: string };
  provider?: { id: number; name: string } | null;
  _count?: { orders: number };
}

const SERVICE_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "default", label: "Default" },
  { value: "package", label: "Package" },
  { value: "custom_comments", label: "Custom Comments" },
  { value: "custom_comments_package", label: "Custom Comments Package" },
  { value: "poll", label: "Poll" },
];

function formatServiceTypeLabel(rawType?: string): string {
  const normalized = (rawType || "default").toLowerCase().trim();
  const matched = SERVICE_TYPE_OPTIONS.find((opt) => opt.value === normalized);
  if (matched) return matched.label;
  if (normalized === "polls") return "Poll";
  if (normalized === "subscriptions") return "Subscription";
  return rawType || "Default";
}

const searchMenuOptions: Array<{
  value: ServiceSearchBy;
  label: string;
  placeholder: string;
}> = [
  { value: "all", label: "All", placeholder: "Search service, ID, external ID, category..." },
  { value: "service_name", label: "Services Name", placeholder: "Search by service name..." },
  { value: "service_id", label: "Services ID", placeholder: "Search by Service ID..." },
  { value: "external_id", label: "External ID", placeholder: "Search by External / Provider ID..." },
  { value: "category_name", label: "Category Name", placeholder: "Search by category name..." },
];

export default function AdminServicesPage() {
  const [services, setServices] = useState<AdminService[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [providers, setProviders] = useState<ProviderOption[]>([]);
  const [typeOptions, setTypeOptions] = useState<string[]>([
    "default",
    "package",
    "custom_comments",
    "custom_comments_package",
    "poll",
  ]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchBy, setSearchBy] = useState<ServiceSearchBy>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [providerFilter, setProviderFilter] = useState("all");
  const [rateFilter, setRateFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [edits, setEdits] = useState<Record<number, { rate: string; min: string; max: string }>>({});
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Navbar modal states
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Add Service / Subscription form state
  const [svcName, setSvcName] = useState("");
  const [svcCategoryId, setSvcCategoryId] = useState("");
  const [svcType, setSvcType] = useState("default");
  const [svcRate, setSvcRate] = useState("1.00");
  const [svcMin, setSvcMin] = useState("100");
  const [svcMax, setSvcMax] = useState("100000");
  const [svcDescription, setSvcDescription] = useState("");
  const [svcProviderId, setSvcProviderId] = useState("");
  const [svcExternalId, setSvcExternalId] = useState("");

  // Create Category form state
  const [catName, setCatName] = useState("");
  const [catSortOrder, setCatSortOrder] = useState("0");

  // Import Services form state
  const [importProviderId, setImportProviderId] = useState("");
  const [importUrl, setImportUrl] = useState("");
  const [importApiKey, setImportApiKey] = useState("");
  const [importUsername, setImportUsername] = useState("");
  const [importMarkup, setImportMarkup] = useState("30");

  const loadServices = async (
    q = search,
    field: ServiceSearchBy = searchBy,
    cat = categoryFilter,
    typ = typeFilter,
    prov = providerFilter,
    rate = rateFilter,
    st = statusFilter
  ) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) {
        params.set("q", q.trim());
        params.set("searchBy", field);
      }
      if (cat !== "all") params.set("categoryId", cat);
      if (typ !== "all") params.set("type", typ);
      if (prov !== "all") params.set("providerId", prov);
      if (rate !== "all") params.set("rateFilter", rate);
      if (st !== "all") params.set("status", st);

      const res = await fetch(`/api/admin/services?${params.toString()}`, {
        credentials: "same-origin",
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setServices(json.data);
        setSelectedIds((prev) =>
          prev.filter((id) => json.data.some((s: AdminService) => s.id === id))
        );
        if (json.meta) {
          if (Array.isArray(json.meta.categories)) {
            setCategories(json.meta.categories);
          }
          if (Array.isArray(json.meta.providers)) {
            setProviders(json.meta.providers);
          }
          if (Array.isArray(json.meta.types) && json.meta.types.length > 0) {
            setTypeOptions(json.meta.types);
          }
        }
      }
    } catch {
      setFeedback({ type: "err", text: "Failed to fetch services" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadServices(search, searchBy, categoryFilter, typeFilter, providerFilter, rateFilter, statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryFilter, typeFilter, providerFilter, rateFilter, statusFilter]);

  const allVisibleSelected =
    services.length > 0 && services.every((s) => selectedIds.includes(s.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(services.map((s) => s.id));
    }
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkStatus = async (isActive: boolean) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/services", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceIds: selectedIds, isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "Bulk update failed" });
      } else {
        setFeedback({ type: "ok", text: json.message || "Services updated" });
        setSelectedIds([]);
        await loadServices();
      }
    } catch {
      setFeedback({ type: "err", text: "Server connection error" });
    } finally {
      setBulkBusy(false);
    }
  };

  const hasBodyFilters =
    categoryFilter !== "all" ||
    typeFilter !== "all" ||
    providerFilter !== "all" ||
    rateFilter !== "all" ||
    statusFilter !== "all";

  const openModal = (modal: Exclude<ActiveModal, null>) => {
    setModalError(null);
    if (modal === "add_service" || modal === "add_subscription") {
      setSvcName("");
      setSvcCategoryId(categories[0] ? String(categories[0].id) : "");
      setSvcType(modal === "add_subscription" ? "subscriptions" : "default");
      setSvcRate("1.00");
      setSvcMin("100");
      setSvcMax("100000");
      setSvcDescription("");
      setSvcProviderId("");
      setSvcExternalId("");
    } else if (modal === "create_category") {
      setCatName("");
      setCatSortOrder("0");
    } else if (modal === "import_services") {
      setImportProviderId(providers[0] ? String(providers[0].id) : "custom");
      setImportUrl("");
      setImportApiKey("");
      setImportUsername("");
      setImportMarkup("30");
    }
    setActiveModal(modal);
  };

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
        setFeedback({ type: "err", text: json.error || "Failed to update service" });
      } else {
        setFeedback({ type: "ok", text: `Service #${serviceId} updated successfully` });
        setServices((prev) =>
          prev.map((s) => (s.id === serviceId ? { ...s, ...json.data } : s))
        );
      }
    } catch {
      setFeedback({ type: "err", text: "Server connection error" });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateServiceOrSub = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!svcCategoryId || !REGEX.POSITIVE_INT.test(svcCategoryId)) {
      setModalError("Please select a category (create one first if none exists)");
      return;
    }

    const rateNum = Number(svcRate);
    const minNum = Number(svcMin);
    const maxNum = Number(svcMax);
    if (!svcName.trim() || svcName.trim().length < 2) {
      setModalError("Service name must be at least 2 characters");
      return;
    }
    if (isNaN(rateNum) || rateNum < 0.0001) {
      setModalError("Please enter a valid rate");
      return;
    }
    if (!REGEX.POSITIVE_INT.test(svcMin) || !REGEX.POSITIVE_INT.test(svcMax) || minNum > maxNum) {
      setModalError("Please enter valid min/max quantities (min <= max)");
      return;
    }

    setModalSubmitting(true);
    try {
      const res = await fetch("/api/admin/services", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_service",
          type: activeModal === "add_subscription" ? "subscriptions" : svcType,
          name: svcName.trim(),
          categoryId: Number(svcCategoryId),
          rate: rateNum,
          minQuantity: minNum,
          maxQuantity: maxNum,
          description: svcDescription.trim() || null,
          providerId: svcProviderId ? Number(svcProviderId) : null,
          providerServiceId: svcExternalId.trim() ? Number(svcExternalId.trim()) : null,
          isActive: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setModalError(json.error || "Failed to save");
      } else {
        setActiveModal(null);
        setFeedback({ type: "ok", text: json.message || "Created successfully" });
        await loadServices();
      }
    } catch {
      setModalError("Server connection error");
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!REGEX.PROVIDER_NAME.test(catName.trim())) {
      setModalError("Category name must be 2-60 valid characters");
      return;
    }
    setModalSubmitting(true);
    try {
      const res = await fetch("/api/admin/services", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_category",
          name: catName.trim(),
          sortOrder: Number(catSortOrder) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setModalError(json.error || "Failed to create category");
      } else {
        setActiveModal(null);
        setFeedback({ type: "ok", text: json.message || "Category created" });
        await loadServices();
      }
    } catch {
      setModalError("Server connection error");
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleImportServices = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const isCustom = !importProviderId || importProviderId === "custom";
    if (isCustom) {
      if (!REGEX.HTTP_URL.test(importUrl.trim())) {
        setModalError("Please enter a valid provider API URL");
        return;
      }
      if (!REGEX.API_KEY.test(importApiKey.trim())) {
        setModalError("Please enter a valid API key (8-128 characters)");
        return;
      }
    }

    if (!REGEX.MARKUP_PERCENT.test(importMarkup.trim()) || Number(importMarkup) > 500) {
      setModalError("Markup percent must be between 0 and 500");
      return;
    }

    setModalSubmitting(true);
    try {
      const res = await fetch("/api/providers/sync", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isCustom
            ? {
                url: importUrl.trim(),
                apiKey: importApiKey.trim(),
                username: importUsername.trim() || undefined,
              }
            : { providerId: Number(importProviderId) }),
          markupPercent: Number(importMarkup) || 30,
          mode: "import",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setModalError(json.error || "Failed to import services");
      } else {
        setActiveModal(null);
        setFeedback({
          type: "ok",
          text: json.message || "Services imported successfully",
        });
        await loadServices();
      }
    } catch {
      setModalError("Server connection error while importing");
    } finally {
      setModalSubmitting(false);
    }
  };

  const activeSearchMeta =
    searchMenuOptions.find((opt) => opt.value === searchBy) || searchMenuOptions[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Layers className="size-7 text-[#00df82]" />
            <span>Services Management</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Control service pricing, min/max quantity limits, categories, subscriptions, and provider imports.
          </p>
        </div>

        <Button
          onClick={() => loadServices()}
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

      {/* Services Action Navbar + Compact Search Bar with Search-By Menu */}
      <nav
        aria-label="Services actions and search"
        className="rounded-2xl border border-zinc-800 bg-zinc-950/95 p-2.5 shadow-xl flex flex-col xl:flex-row xl:items-center justify-between gap-3"
      >
        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openModal("add_service")}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold transition-all shadow-md shadow-[#00df82]/20 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>Add Service</span>
          </button>

          <button
            type="button"
            onClick={() => openModal("add_subscription")}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-[#00df82]/40 text-white text-xs font-bold transition-all cursor-pointer"
          >
            <Repeat className="size-3.5 text-[#00df82]" />
            <span>Add Subscription</span>
          </button>

          <button
            type="button"
            onClick={() => openModal("create_category")}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-[#00df82]/40 text-white text-xs font-bold transition-all cursor-pointer"
          >
            <FolderPlus className="size-3.5 text-[#00df82]" />
            <span>Create Category</span>
          </button>

          <button
            type="button"
            onClick={() => openModal("import_services")}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/70 border border-[#00df82]/40 text-[#00df82] text-xs font-bold transition-all cursor-pointer"
          >
            <ArrowDownToLine className="size-3.5" />
            <span>Import Services</span>
          </button>
        </div>

        {/* Compact Search Bar + Field Menu */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadServices(search, searchBy);
          }}
          className="flex items-center gap-2 shrink-0 w-full xl:w-auto"
        >
          <div className="flex-1 xl:w-96 flex items-center rounded-xl border border-zinc-800 bg-zinc-900/90 focus-within:ring-1 focus-within:ring-[#00df82] focus-within:border-[#00df82]/60">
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
                  loadServices("", searchBy);
                }}
                title="Clear search"
                className="p-1 mr-1 text-gray-500 hover:text-white cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
            <div className="h-5 w-px bg-zinc-800 shrink-0" />
            <select
              aria-label="Search field"
              value={searchBy}
              onChange={(e) => {
                const nextField = e.target.value as ServiceSearchBy;
                setSearchBy(nextField);
                if (search.trim()) {
                  loadServices(search, nextField);
                }
              }}
              className="h-9 pl-2 pr-2.5 bg-transparent text-xs font-semibold text-gray-300 hover:text-white focus:outline-none cursor-pointer"
            >
              {searchMenuOptions.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-zinc-950 text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="submit"
            className="h-9 px-3.5 bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold rounded-xl cursor-pointer shrink-0"
          >
            Search
          </Button>
        </form>
      </nav>

      {/* Services Body with Integrated 9-Column Table Header Navbar */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 overflow-hidden shadow-xl">
        {(selectedIds.length > 0 || hasBodyFilters) && (
          <div className="px-3.5 py-2.5 bg-zinc-900/70 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.length > 0 && (
                <>
                  <span className="font-bold text-[#00df82]">
                    {selectedIds.length} selected
                  </span>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => handleBulkStatus(true)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-950/60 hover:bg-emerald-900 border border-[#00df82]/40 text-[#00df82] font-bold cursor-pointer"
                  >
                    Activate Selected
                  </button>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => handleBulkStatus(false)}
                    className="px-2.5 py-1 rounded-lg bg-red-950/60 hover:bg-red-900/70 border border-red-800/60 text-red-300 font-bold cursor-pointer"
                  >
                    Disable Selected
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-gray-300 font-semibold cursor-pointer"
                  >
                    Clear Selection
                  </button>
                </>
              )}
            </div>

            {hasBodyFilters && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter("all");
                  setTypeFilter("all");
                  setProviderFilter("all");
                  setRateFilter("all");
                  setStatusFilter("all");
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-800/60 bg-red-950/40 hover:bg-red-900/50 text-red-300 font-bold cursor-pointer ml-auto"
              >
                <X className="size-3" />
                <span>Reset Column Filters</span>
              </button>
            )}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-900/95 border-b border-zinc-800 text-xs text-gray-300">
              <tr>
                {/* 1. Checkbox */}
                <th className="p-3.5 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all services"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    className="size-4 rounded border-zinc-700 bg-zinc-950 accent-[#00df82] cursor-pointer"
                  />
                </th>

                {/* 2. ID */}
                <th className="p-3.5 whitespace-nowrap font-bold uppercase tracking-wider text-gray-400">
                  ID
                </th>

                {/* 3. Menu Services */}
                <th className="p-3 whitespace-nowrap">
                  <select
                    aria-label="Filter by services category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className={`h-8 px-2.5 rounded-lg border text-xs font-bold focus:outline-none cursor-pointer transition-colors ${
                      categoryFilter !== "all"
                        ? "bg-emerald-950/60 border-[#00df82]/50 text-[#00df82]"
                        : "bg-zinc-950 border-zinc-800 text-white hover:border-zinc-700"
                    }`}
                  >
                    <option value="all" className="bg-zinc-950 text-white">
                      Services (All)
                    </option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={String(cat.id)} className="bg-zinc-950 text-white">
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </th>

                {/* 4. Menu Type */}
                <th className="p-3 whitespace-nowrap">
                  <select
                    aria-label="Filter by service type"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className={`h-8 px-2.5 rounded-lg border text-xs font-bold focus:outline-none cursor-pointer transition-colors ${
                      typeFilter !== "all"
                        ? "bg-emerald-950/60 border-[#00df82]/50 text-[#00df82]"
                        : "bg-zinc-950 border-zinc-800 text-white hover:border-zinc-700"
                    }`}
                  >
                    <option value="all" className="bg-zinc-950 text-white">
                      Type (All)
                    </option>
                    {SERVICE_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-zinc-950 text-white">
                        {opt.label}
                      </option>
                    ))}
                    {typeOptions
                      .filter(
                        (t) =>
                          !SERVICE_TYPE_OPTIONS.some((o) => o.value === t.toLowerCase()) &&
                          t.toLowerCase() !== "polls"
                      )
                      .map((extra) => (
                        <option key={extra} value={extra} className="bg-zinc-950 text-white">
                          {formatServiceTypeLabel(extra)}
                        </option>
                      ))}
                  </select>
                </th>

                {/* 5. Menu Provider */}
                <th className="p-3 whitespace-nowrap">
                  <select
                    aria-label="Filter by provider"
                    value={providerFilter}
                    onChange={(e) => setProviderFilter(e.target.value)}
                    className={`h-8 px-2.5 rounded-lg border text-xs font-bold focus:outline-none cursor-pointer transition-colors ${
                      providerFilter !== "all"
                        ? "bg-emerald-950/60 border-[#00df82]/50 text-[#00df82]"
                        : "bg-zinc-950 border-zinc-800 text-white hover:border-zinc-700"
                    }`}
                  >
                    <option value="all" className="bg-zinc-950 text-white">
                      Provider (All)
                    </option>
                    <option value="local" className="bg-zinc-950 text-white">
                      Manual / Local
                    </option>
                    {providers.map((prov) => (
                      <option key={prov.id} value={String(prov.id)} className="bg-zinc-950 text-white">
                        {prov.name}
                      </option>
                    ))}
                  </select>
                </th>

                {/* 6. Menu Rate */}
                <th className="p-3 whitespace-nowrap">
                  <select
                    aria-label="Filter or sort by rate"
                    value={rateFilter}
                    onChange={(e) => setRateFilter(e.target.value)}
                    className={`h-8 px-2.5 rounded-lg border text-xs font-bold focus:outline-none cursor-pointer transition-colors ${
                      rateFilter !== "all"
                        ? "bg-emerald-950/60 border-[#00df82]/50 text-[#00df82]"
                        : "bg-zinc-950 border-zinc-800 text-white hover:border-zinc-700"
                    }`}
                  >
                    <option value="all" className="bg-zinc-950 text-white">
                      Rate / 1K ($)
                    </option>
                    <option value="rate_asc" className="bg-zinc-950 text-white">
                      Rate: Low to High
                    </option>
                    <option value="rate_desc" className="bg-zinc-950 text-white">
                      Rate: High to Low
                    </option>
                    <option value="lt_1" className="bg-zinc-950 text-white">
                      Rate: Under $1
                    </option>
                    <option value="1_5" className="bg-zinc-950 text-white">
                      Rate: $1 - $5
                    </option>
                    <option value="gt_5" className="bg-zinc-950 text-white">
                      Rate: Over $5
                    </option>
                  </select>
                </th>

                {/* 7. Min */}
                <th className="p-3.5 whitespace-nowrap font-bold uppercase tracking-wider text-gray-400">
                  Min
                </th>

                {/* 8. Max */}
                <th className="p-3.5 whitespace-nowrap font-bold uppercase tracking-wider text-gray-400">
                  Max
                </th>

                {/* 9. Menu Status */}
                <th className="p-3 whitespace-nowrap">
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className={`h-8 px-2.5 rounded-lg border text-xs font-bold focus:outline-none cursor-pointer transition-colors ${
                      statusFilter !== "all"
                        ? "bg-emerald-950/60 border-[#00df82]/50 text-[#00df82]"
                        : "bg-zinc-950 border-zinc-800 text-white hover:border-zinc-700"
                    }`}
                  >
                    <option value="all" className="bg-zinc-950 text-white">
                      Status (All)
                    </option>
                    <option value="active" className="bg-zinc-950 text-white">
                      Active
                    </option>
                    <option value="disabled" className="bg-zinc-950 text-white">
                      Disabled
                    </option>
                  </select>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-gray-400">
                    <Clock className="size-5 animate-spin inline-block mr-2 text-[#00df82]" />
                    Loading services...
                  </td>
                </tr>
              ) : services.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-gray-500">
                    No matching services found.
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
                  const checked = selectedIds.includes(svc.id);

                  return (
                    <tr
                      key={svc.id}
                      className={`transition-colors ${
                        checked ? "bg-emerald-950/20" : "hover:bg-zinc-900/40"
                      }`}
                    >
                      {/* 1. Checkbox */}
                      <td className="p-3.5">
                        <input
                          type="checkbox"
                          aria-label={`Select service #${svc.id}`}
                          checked={checked}
                          onChange={() => toggleSelectOne(svc.id)}
                          className="size-4 rounded border-zinc-700 bg-zinc-950 accent-[#00df82] cursor-pointer"
                        />
                      </td>

                      {/* 2. ID */}
                      <td className="p-3.5 font-mono font-bold text-[#00df82] whitespace-nowrap">
                        <div>#{svc.id}</div>
                        {svc.providerServiceId && (
                          <div className="text-[10px] font-normal text-gray-400">
                            Ext #{svc.providerServiceId}
                          </div>
                        )}
                      </td>

                      {/* 3. Services */}
                      <td className="p-3.5 max-w-xs">
                        <div className="font-bold text-white truncate">{svc.name}</div>
                        <div className="text-[11px] text-gray-400">
                          {svc.category?.name} • {svc._count?.orders ?? 0} orders
                        </div>
                      </td>

                      {/* 4. Type */}
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                            svc.type === "subscriptions"
                              ? "bg-blue-950/60 border-blue-800/60 text-blue-300"
                              : "bg-zinc-900 border-zinc-800 text-gray-300"
                          }`}
                        >
                          {formatServiceTypeLabel(svc.type)}
                        </span>
                      </td>

                      {/* 5. Provider */}
                      <td className="p-3.5 whitespace-nowrap text-xs">
                        {svc.provider ? (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-950/40 border border-[#00df82]/30 text-[#00df82] font-semibold">
                            {svc.provider.name}
                          </span>
                        ) : (
                          <span className="text-gray-400 font-medium">Manual</span>
                        )}
                      </td>

                      {/* 6. Rate */}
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
                        />
                      </td>

                      {/* 7. Min */}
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
                        />
                      </td>

                      {/* 8. Max */}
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
                        />
                      </td>

                      {/* 9. Status + Inline Save */}
                      <td className="p-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            disabled={busy}
                            onClick={() => updateService(svc.id, { isActive: !svc.isActive })}
                            className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                              svc.isActive
                                ? "bg-emerald-950/60 border-[#00df82]/40 text-[#00df82]"
                                : "bg-red-950/50 border-red-800/50 text-red-300"
                            }`}
                          >
                            {svc.isActive ? "Active" : "Disabled"}
                          </button>

                          <button
                            disabled={busy}
                            title="Save Rate / Min / Max changes"
                            onClick={() =>
                              updateService(svc.id, {
                                rate: Number(draft.rate),
                                minQuantity: Number(draft.min),
                                maxQuantity: Number(draft.max),
                              })
                            }
                            className="p-1.5 rounded-lg bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold cursor-pointer flex items-center justify-center"
                          >
                            <Save className="size-3.5" />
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

      {/* Action Dialogs: Add Service, Add Subscription, Create Category, Import Services */}
      <Dialog
        open={Boolean(activeModal)}
        onOpenChange={(open) => {
          if (!open && !modalSubmitting) {
            setActiveModal(null);
            setModalError(null);
          }
        }}
      >
        <DialogContent className="max-w-lg bg-zinc-950 border-zinc-800 p-6 rounded-2xl text-white">
          {(activeModal === "add_service" || activeModal === "add_subscription") && (
            <>
              <DialogHeader className="text-left sm:text-left">
                <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
                  {activeModal === "add_subscription" ? (
                    <Repeat className="size-5 text-[#00df82]" />
                  ) : (
                    <Plus className="size-5 text-[#00df82]" />
                  )}
                  <span>
                    {activeModal === "add_subscription"
                      ? "Add New Subscription"
                      : "Add New Service"}
                  </span>
                </DialogTitle>
                <DialogDescription className="text-xs text-gray-400">
                  {activeModal === "add_subscription"
                    ? "Create an auto-recurring subscription service under a category."
                    : "Create a new service directly in your panel catalog."}
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleCreateServiceOrSub} className="space-y-3.5 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    {activeModal === "add_subscription" ? "Subscription Name *" : "Service Name *"}
                  </label>
                  <input
                    type="text"
                    value={svcName}
                    onChange={(e) => setSvcName(e.target.value)}
                    maxLength={200}
                    required
                    placeholder={
                      activeModal === "add_subscription"
                        ? "Instagram Auto Likes [30 Days]"
                        : "Instagram Followers [Real - 30D]"
                    }
                    className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Category *
                    </label>
                    <select
                      value={svcCategoryId}
                      onChange={(e) => setSvcCategoryId(e.target.value)}
                      required
                      className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm text-white focus:outline-none focus:border-[#00df82]"
                    >
                      {categories.length === 0 ? (
                        <option value="">No categories — create one first</option>
                      ) : (
                        categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Rate per 1,000 ($) *
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      min="0.0001"
                      max="100000"
                      value={svcRate}
                      onChange={(e) => setSvcRate(e.target.value)}
                      required
                      className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-[#00df82]"
                    />
                  </div>
                </div>

                {activeModal === "add_service" && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Service Type *
                    </label>
                    <select
                      value={svcType}
                      onChange={(e) => setSvcType(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm text-white focus:outline-none focus:border-[#00df82]"
                    >
                      {SERVICE_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Min Quantity *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={svcMin}
                      onChange={(e) => setSvcMin(e.target.value.replace(/\D/g, "").slice(0, 8))}
                      required
                      className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-[#00df82]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Max Quantity *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={svcMax}
                      onChange={(e) => setSvcMax(e.target.value.replace(/\D/g, "").slice(0, 9))}
                      required
                      className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-[#00df82]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Provider (Optional)
                    </label>
                    <select
                      value={svcProviderId}
                      onChange={(e) => setSvcProviderId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs text-white focus:outline-none focus:border-[#00df82]"
                    >
                      <option value="">Manual / Local</option>
                      {providers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      External Service ID (Optional)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={svcExternalId}
                      onChange={(e) =>
                        setSvcExternalId(e.target.value.replace(/\D/g, "").slice(0, 9))
                      }
                      placeholder="e.g. 142"
                      className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-mono text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={svcDescription}
                    onChange={(e) => setSvcDescription(e.target.value)}
                    maxLength={1000}
                    placeholder="Speed, guarantee, or drop policy notes..."
                    className="w-full p-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                  />
                </div>

                {modalError && (
                  <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-800 text-red-300 text-xs flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={modalSubmitting}
                    onClick={() => setActiveModal(null)}
                    className="border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-gray-300 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={modalSubmitting}
                    className="bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold rounded-xl cursor-pointer"
                  >
                    {modalSubmitting ? "Saving..." : "Create"}
                  </Button>
                </div>
              </form>
            </>
          )}

          {activeModal === "create_category" && (
            <>
              <DialogHeader className="text-left sm:text-left">
                <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
                  <FolderPlus className="size-5 text-[#00df82]" />
                  <span>Create Category</span>
                </DialogTitle>
                <DialogDescription className="text-xs text-gray-400">
                  Add a new category to organize your services.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleCreateCategory} className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Category Name *
                  </label>
                  <input
                    type="text"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    maxLength={80}
                    required
                    placeholder="e.g. Instagram Followers"
                    className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Sort Order
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={catSortOrder}
                    onChange={(e) => setCatSortOrder(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-sm font-mono text-white focus:outline-none focus:border-[#00df82]"
                  />
                </div>

                {modalError && (
                  <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-800 text-red-300 text-xs flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={modalSubmitting}
                    onClick={() => setActiveModal(null)}
                    className="border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-gray-300 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={modalSubmitting}
                    className="bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold rounded-xl cursor-pointer"
                  >
                    {modalSubmitting ? "Creating..." : "Create Category"}
                  </Button>
                </div>
              </form>
            </>
          )}

          {activeModal === "import_services" && (
            <>
              <DialogHeader className="text-left sm:text-left">
                <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
                  <ArrowDownToLine className="size-5 text-[#00df82]" />
                  <span>Import Services from Provider</span>
                </DialogTitle>
                <DialogDescription className="text-xs text-gray-400">
                  Pull and sync services from a connected or custom SMM provider API.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleImportServices} className="space-y-3.5 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Select Provider *
                  </label>
                  <select
                    value={importProviderId}
                    onChange={(e) => setImportProviderId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs sm:text-sm text-white focus:outline-none focus:border-[#00df82]"
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name} ({p.url})
                      </option>
                    ))}
                    <option value="custom">+ Connect Custom Provider URL</option>
                  </select>
                </div>

                {(!importProviderId || importProviderId === "custom") && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">
                        Provider API URL *
                      </label>
                      <input
                        type="url"
                        value={importUrl}
                        onChange={(e) => setImportUrl(e.target.value.replace(/\s+/g, ""))}
                        required
                        placeholder="https://provider-domain.com/api/v2"
                        className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-mono text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-300 mb-1">
                          API Key *
                        </label>
                        <input
                          type="text"
                          value={importApiKey}
                          onChange={(e) =>
                            setImportApiKey(e.target.value.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 128))
                          }
                          required
                          placeholder="Provider API Key"
                          className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-mono text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-300 mb-1">
                          Username (Optional)
                        </label>
                        <input
                          type="text"
                          value={importUsername}
                          onChange={(e) =>
                            setImportUsername(
                              e.target.value.replace(/[^a-zA-Z0-9._@-]/g, "").slice(0, 50)
                            )
                          }
                          placeholder="Optional"
                          className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-mono text-white placeholder:text-gray-500 focus:outline-none focus:border-[#00df82]"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Profit Markup (%) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={importMarkup}
                    onChange={(e) => setImportMarkup(e.target.value.replace(/\D/g, "").slice(0, 3))}
                    required
                    placeholder="30"
                    className="w-full h-10 px-3 rounded-xl border border-zinc-700 bg-zinc-900 text-sm font-mono text-white focus:outline-none focus:border-[#00df82]"
                  />
                </div>

                {modalError && (
                  <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-800 text-red-300 text-xs flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={modalSubmitting}
                    onClick={() => setActiveModal(null)}
                    className="border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-gray-300 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={modalSubmitting}
                    className="bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold rounded-xl cursor-pointer"
                  >
                    {modalSubmitting ? "Importing..." : "Import Services"}
                  </Button>
                </div>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

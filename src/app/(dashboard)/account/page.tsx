"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User as UserIcon,
  Mail,
  Lock,
  ShieldCheck,
  Globe,
  Clock,
  Key,
  Copy,
  Check,
  RefreshCw,
  Bell,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { TIMEZONE_OPTIONS } from "@/lib/timezones";

interface AccountData {
  id: string;
  username: string;
  email: string;
  apiKey: string;
  twoFactorEnabled: boolean;
  preferredLanguage: "ar" | "en";
  timezone: string;
  emailDeliveryConfigured: boolean;
}

export default function AccountPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Profile state
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [originalEmail, setOriginalEmail] = useState("");
  const [profileCurrentPassword, setProfileCurrentPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // 2FA state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [twoFactorCurrentPassword, setTwoFactorCurrentPassword] = useState("");
  const [emailDeliveryConfigured, setEmailDeliveryConfigured] = useState(false);
  const [toggling2FA, setToggling2FA] = useState(false);

  // Language & Timezone state
  const [preferredLanguage, setPreferredLanguage] = useState<"ar" | "en">("ar");
  const [timezone, setTimezone] = useState("UTC +2:00");
  const [savingPrefs, setSavingPrefs] = useState(false);

  // API Key state
  const [apiKey, setApiKey] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);
  const [regeneratingKey, setRegeneratingKey] = useState(false);

  const loadAccount = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/account", { credentials: "same-origin" });
      const json = await res.json();
      if (json.success && json.data) {
        const d: AccountData = json.data;
        setUsername(d.username || "");
        setEmail(d.email || "");
        setOriginalEmail(d.email || "");
        setApiKey(d.apiKey || "");
        setTwoFactorEnabled(Boolean(d.twoFactorEnabled));
        setPreferredLanguage(d.preferredLanguage === "en" ? "en" : "ar");
        setTimezone(d.timezone || "UTC +2:00");
        setEmailDeliveryConfigured(Boolean(d.emailDeliveryConfigured));
      }
    } catch {
      setFeedback({ type: "err", text: "فشل جلب بيانات الحساب من الخادم" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccount();
  }, []);

  const isEmailChanged =
    email.trim().toLowerCase() !== originalEmail.trim().toLowerCase();

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isEmailChanged && !profileCurrentPassword) {
      setFeedback({
        type: "err",
        text: "يرجى إدخال كلمة المرور الحالية لتأكيد تغيير البريد الإلكتروني",
      });
      return;
    }
    setSavingProfile(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_profile",
          username: username.trim(),
          email: email.trim(),
          ...(isEmailChanged ? { currentPassword: profileCurrentPassword } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "فشل تحديث بيانات الحساب" });
      } else {
        setFeedback({ type: "ok", text: json.message || "تم تحديث بيانات الحساب بنجاح" });
        setOriginalEmail(email.trim());
        setProfileCurrentPassword("");
        if (json.data) {
          localStorage.setItem("auth_user", JSON.stringify(json.data));
        }
      }
    } catch {
      setFeedback({ type: "err", text: "حدث خطأ أثناء الاتصال بالخادم" });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setFeedback({ type: "err", text: "كلمة المرور الجديدة وتأكيدها غير متطابقتين" });
      return;
    }
    setSavingPassword(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change_password",
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "فشل تغيير كلمة المرور" });
      } else {
        setFeedback({ type: "ok", text: json.message || "تم تغيير كلمة المرور بنجاح" });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setFeedback({ type: "err", text: "حدث خطأ أثناء الاتصال بالخادم" });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleToggle2FA = async () => {
    const nextState = !twoFactorEnabled;
    if (!nextState && !twoFactorCurrentPassword) {
      setFeedback({
        type: "err",
        text: "يرجى إدخال كلمة المرور الحالية لإيقاف المصادقة الثنائية",
      });
      return;
    }
    setToggling2FA(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_2fa",
          enabled: nextState,
          ...(!nextState ? { currentPassword: twoFactorCurrentPassword } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "فشل تحديث المصادقة الثنائية" });
      } else {
        setTwoFactorEnabled(Boolean(json.twoFactorEnabled));
        setTwoFactorCurrentPassword("");
        setFeedback({ type: "ok", text: json.message });
      }
    } catch {
      setFeedback({ type: "err", text: "حدث خطأ أثناء الاتصال بالخادم" });
    } finally {
      setToggling2FA(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_preferences",
          preferredLanguage,
          timezone,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "فشل حفظ الإعدادات" });
      } else {
        setFeedback({ type: "ok", text: json.message || "تم حفظ اللغة والمنطقة الزمنية" });
        router.refresh();
      }
    } catch {
      setFeedback({ type: "err", text: "حدث خطأ أثناء الاتصال بالخادم" });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleCopyApiKey = async () => {
    if (!apiKey) return;
    try {
      await navigator.clipboard.writeText(apiKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      setFeedback({ type: "err", text: "تعذر نسخ المفتاح" });
    }
  };

  const handleRegenerateApiKey = async () => {
    if (!confirm("هل أنت متأكد من توليد مفتاح API جديد؟ سيتوقف المفتاح القديم فوراً.")) {
      return;
    }
    setRegeneratingKey(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/api-key", {
        method: "POST",
        credentials: "same-origin",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "err", text: json.error || "فشل إنشاء مفتاح جديد" });
      } else {
        setApiKey(json.apiKey);
        setFeedback({ type: "ok", text: json.message || "تم إنشاء مفتاح API جديد بنجاح" });
      }
    } catch {
      setFeedback({ type: "err", text: "حدث خطأ أثناء الاتصال بالخادم" });
    } finally {
      setRegeneratingKey(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 text-white">
      {/* Header with Notifications Button inside Account */}
      <div className="rounded-3xl border border-zinc-800/90 bg-gradient-to-l from-emerald-950/35 via-zinc-950 to-zinc-950 p-5 sm:p-6 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5 text-white">
            <UserIcon className="size-7 text-[#00df82]" />
            <span>إعدادات الحساب</span>
          </h1>
          <p className="text-xs sm:text-sm text-gray-400">
            إدارة بيانات حسابك، كلمة المرور، المصادقة الثنائية، اللغة، المنطقة الزمنية، ومفتاح API
          </p>
        </div>

        <Link
          href="/notifications"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-950/90 border border-[#00df82]/40 text-[#00df82] text-xs sm:text-sm font-extrabold transition-all w-fit shadow-lg shadow-[#00df82]/10"
        >
          <Bell className="size-4" />
          <span>الإشعارات</span>
        </Link>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-bold flex items-center gap-2.5 ${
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

      {loading ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-12 text-center text-gray-400 text-sm">
          جاري تحميل إعدادات الحساب...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Username & Email */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 sm:p-6 shadow-xl space-y-4"
          >
            <h2 className="text-base font-extrabold text-white flex items-center gap-2 border-b border-zinc-800 pb-3">
              <UserIcon className="size-4 text-[#00df82]" />
              <span>بيانات الحساب</span>
            </h2>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-300 block">
                اسم المستخدم
              </label>
              <div className="relative">
                <UserIcon className="absolute right-3.5 top-1/2 -translate-y-1/2 size-4 text-gray-500" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  minLength={3}
                  maxLength={30}
                  dir="ltr"
                  required
                  className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-zinc-800 bg-zinc-900 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00df82]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-300 block">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 size-4 text-gray-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  dir="ltr"
                  required
                  className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-zinc-800 bg-zinc-900 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00df82]"
                />
              </div>
            </div>

            {isEmailChanged && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-amber-300 block">
                  كلمة المرور الحالية (مطلوبة لتغيير البريد الإلكتروني)
                </label>
                <input
                  type="password"
                  value={profileCurrentPassword}
                  onChange={(e) => setProfileCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full h-10 px-3.5 rounded-xl border border-amber-700/60 bg-zinc-900 text-sm text-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </div>
            )}

            <Button
              type="submit"
              disabled={savingProfile}
              className="w-full h-10 bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold text-xs sm:text-sm rounded-xl cursor-pointer"
            >
              <Save className="size-4 ml-1.5" />
              <span>{savingProfile ? "جاري الحفظ..." : "حفظ بيانات الحساب"}</span>
            </Button>
          </form>

          {/* 2. Change Password */}
          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 sm:p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <Lock className="size-4 text-[#00df82]" />
                <span>كلمة المرور</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-white cursor-pointer"
              >
                {showPasswords ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                <span>{showPasswords ? "إخفاء" : "إظهار"}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-300 block">
                كلمة المرور الحالية
              </label>
              <input
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full h-10 px-3.5 rounded-xl border border-zinc-800 bg-zinc-900 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00df82]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-300 block">
                كلمة المرور الجديدة
              </label>
              <input
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                placeholder="••••••••"
                required
                className="w-full h-10 px-3.5 rounded-xl border border-zinc-800 bg-zinc-900 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00df82]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-300 block">
                تأكيد كلمة المرور الجديدة
              </label>
              <input
                type={showPasswords ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
                placeholder="••••••••"
                required
                className="w-full h-10 px-3.5 rounded-xl border border-zinc-800 bg-zinc-900 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00df82]"
              />
            </div>

            <Button
              type="submit"
              disabled={savingPassword}
              className="w-full h-10 bg-zinc-900 hover:bg-zinc-800 border border-[#00df82]/40 text-[#00df82] font-extrabold text-xs sm:text-sm rounded-xl cursor-pointer"
            >
              <span>{savingPassword ? "جاري التحديث..." : "تغيير كلمة المرور"}</span>
            </Button>
          </form>

          {/* 3. Two-Factor Authentication */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <ShieldCheck className="size-4 text-[#00df82]" />
                <span>المصادقة الثنائية</span>
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  twoFactorEnabled
                    ? "bg-emerald-950/60 text-[#00df82] border-[#00df82]/40"
                    : "bg-zinc-900 text-gray-400 border-zinc-800"
                }`}
              >
                {twoFactorEnabled ? "مفعّلة" : "معطّلة"}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
              خيار يعتمد على البريد الإلكتروني لإضافة طبقة حماية إضافية إلى حسابك. عند تسجيل الدخول، سيتعين عليك إدخال الرمز الذي تم إرساله إلى عنوان بريدك الإلكتروني.
            </p>

            {twoFactorEnabled && !emailDeliveryConfigured && (
              <p className="text-[11px] text-amber-300/90 bg-amber-950/30 border border-amber-800/40 rounded-xl p-2.5">
                ملاحظة: إرسال رموز البريد الفعلي يتطلب تفعيل خدمة البريد (<code className="font-mono">RESEND_API_KEY</code>) على الخادم.
              </p>
            )}

            {twoFactorEnabled && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-300 block">
                  كلمة المرور الحالية (مطلوبة لإيقاف المصادقة الثنائية)
                </label>
                <input
                  type="password"
                  value={twoFactorCurrentPassword}
                  onChange={(e) => setTwoFactorCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 px-3.5 rounded-xl border border-zinc-800 bg-zinc-900 text-sm text-white focus:outline-none focus:ring-1 focus:ring-red-400"
                />
              </div>
            )}

            <Button
              type="button"
              disabled={toggling2FA || (!twoFactorEnabled && !emailDeliveryConfigured)}
              onClick={handleToggle2FA}
              className={`w-full h-10 font-extrabold text-xs sm:text-sm rounded-xl cursor-pointer ${
                twoFactorEnabled
                  ? "bg-red-950/50 hover:bg-red-950/80 border border-red-800/60 text-red-300"
                  : "bg-[#00df82] hover:bg-[#10e57a] text-black"
              }`}
            >
              {toggling2FA
                ? "جاري التحديث..."
                : twoFactorEnabled
                  ? "إيقاف المصادقة الثنائية"
                  : "تفعيل المصادقة الثنائية"}
            </Button>
          </div>

          {/* 4. Language & Timezone */}
          <form
            onSubmit={handleSavePreferences}
            className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 sm:p-6 shadow-xl space-y-4"
          >
            <h2 className="text-base font-extrabold text-white flex items-center gap-2 border-b border-zinc-800 pb-3">
              <Globe className="size-4 text-[#00df82]" />
              <span>اللغة والمنطقة الزمنية</span>
            </h2>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-300 block">
                اللغة
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value === "en" ? "en" : "ar")}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-900 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00df82]"
              >
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-300 flex items-center gap-1.5">
                <Clock className="size-3.5 text-[#00df82]" />
                <span>المنطقة الزمنية</span>
              </label>
              <select
                dir="ltr"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-900 text-xs sm:text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00df82]"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>

            <Button
              type="submit"
              disabled={savingPrefs}
              className="w-full h-10 bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold text-xs sm:text-sm rounded-xl cursor-pointer"
            >
              <Save className="size-4 ml-1.5" />
              <span>{savingPrefs ? "جاري الحفظ..." : "حفظ الإعدادات"}</span>
            </Button>
          </form>

          {/* 5. API Key */}
          <div className="lg:col-span-2 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <Key className="size-4 text-[#00df82]" />
                <span>مفتاح API</span>
              </h2>
              <Link
                href="/api"
                className="text-xs font-bold text-[#00df82] hover:underline"
              >
                عرض توثيق الـ API
              </Link>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div
                dir="ltr"
                className="flex-1 h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-900 font-mono text-xs sm:text-sm text-white flex items-center overflow-x-auto"
              >
                {apiKey || "لم يتم إنشاء مفتاح بعد"}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyApiKey}
                  disabled={!apiKey}
                  className="h-11 px-4 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  {copiedKey ? (
                    <>
                      <Check className="size-4 ml-1.5 text-[#00df82]" />
                      <span className="text-[#00df82]">تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-4 ml-1.5" />
                      <span>نسخ المفتاح</span>
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  onClick={handleRegenerateApiKey}
                  disabled={regeneratingKey}
                  className="h-11 px-4 bg-[#00df82] hover:bg-[#10e57a] text-black text-xs font-extrabold rounded-xl cursor-pointer"
                >
                  <RefreshCw className={`size-4 ml-1.5 ${regeneratingKey ? "animate-spin" : ""}`} />
                  <span>توليد مفتاح جديد</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

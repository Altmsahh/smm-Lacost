"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { Mail, Lock, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GoogleAuthButton, getGoogleOAuthErrorMessage } from "@/components/auth/GoogleAuthButton";
import { loginSchema, type LoginFormData } from "@/lib/validators";

const LoginForm = () => {
  const tAuth = useTranslations("auth");
  const tNav = useTranslations("nav");
  const [showPassword, setShowPassword] = useState(false);
  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthErr = getGoogleOAuthErrorMessage(params.get("oauth_error"));
    if (oauthErr) {
      toast.error(oauthErr);
      params.delete("oauth_error");
      const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
      window.history.replaceState({}, "", cleanUrl);
    }

    let active = true;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(async (res) => {
        if (!active) return;
        if (res.ok) {
          const adminRes = await fetch("/api/admin/verify", {
            credentials: "same-origin",
          });
          if (!active) return;
          window.location.href = adminRes.ok ? "/admin" : "/home";
        } else if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("auth_user");
          localStorage.removeItem("auth_token");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    try {
      const rawRes = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: data.email.trim(),
          password: data.password,
          ...(requires2FA ? { twoFactorCode: twoFactorCode.trim() } : {}),
        }),
      });
      const json = await rawRes.json();

      if (!rawRes.ok || !json.success) {
        toast.error(json.message || "فشل تسجيل الدخول");
        return;
      }

      if (json.requires2FA) {
        setRequires2FA(true);
        toast.info(json.message || "تم إرسال رمز التحقق إلى بريدك الإلكتروني");
        return;
      }

      const user = json.user || json.data?.user;

      localStorage.removeItem("auth_token");
      if (user) {
        const { role: _ignoredRole, ...safeUser } = user;
        localStorage.setItem("auth_user", JSON.stringify(safeUser));
      }

      toast.success(tAuth("loginSuccess") || "تم تسجيل الدخول بنجاح");
      window.location.href = json.redirectTo || json.data?.redirectTo || "/home";
    } catch (error: unknown) {
      console.error("Login form error:", error);
      if (error instanceof Error) {
        toast.error(error.message);
      } else {
        toast.error("حدث خطأ غير متوقع. حاول مرة أخرى.");
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="mt-2 flex flex-col gap-5">
      <div className="text-start">
        <h3 className="text-xl font-bold text-white">{tAuth("loginTitle")}</h3>
        <p className="text-sm text-gray-400 mt-0.5">{tAuth("loginSubtitle")}</p>
      </div>

      {/* Quick Sign-In / Sign-Up with Gmail */}
      <div className="flex flex-col gap-3">
        <GoogleAuthButton from="login" disabled={isSubmitting} />
        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-zinc-800" />
          <span className="mx-3 shrink-0 text-xs text-gray-500">أو بالبريد وكلمة المرور</span>
          <div className="flex-grow border-t border-zinc-800" />
        </div>
      </div>

      {/* Email / Username Field */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-medium text-gray-300 text-start">
          اسم المستخدم أو البريد الإلكتروني
        </label>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3.5 text-gray-500">
            <Mail className="size-4" />
          </div>
          <input
            id="email"
            type="text"
            autoComplete="username email"
            placeholder="اسم المستخدم أو name@example.com"
            disabled={isSubmitting}
            {...register("email")}
            className={`w-full rounded-xl border bg-zinc-900 py-2.5 ps-10 pe-3.5 text-sm text-white placeholder-gray-500 outline-none transition-colors focus:ring-2 focus:ring-gray-500/50 ${
              errors.email
                ? "border-red-500 focus:border-red-500"
                : "border-zinc-800 hover:border-zinc-700 focus:border-zinc-500"
            }`}
          />
        </div>
        {errors.email && (
          <p className="text-xs text-red-400 text-start">{errors.email.message}</p>
        )}
      </div>

      {/* Password Field */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="text-sm font-medium text-gray-300 text-start">
            {tAuth("password")}
          </label>
        </div>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3.5 text-gray-500">
            <Lock className="size-4" />
          </div>
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            disabled={isSubmitting}
            {...register("password")}
            className={`w-full rounded-xl border bg-zinc-900 py-2.5 ps-10 pe-10 text-sm text-white placeholder-gray-500 outline-none transition-colors focus:ring-2 focus:ring-gray-500/50 ${
              errors.password
                ? "border-red-500 focus:border-red-500"
                : "border-zinc-800 hover:border-zinc-700 focus:border-zinc-500"
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 end-0 flex items-center pe-3.5 text-gray-400 hover:text-white"
            tabIndex={-1}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {errors.password && (
          <p className="text-xs text-red-400 text-start">{errors.password.message}</p>
        )}
      </div>

      {requires2FA && (
        <div className="flex flex-col gap-1.5 p-3.5 rounded-xl border border-[#00df82]/40 bg-emerald-950/30">
          <div className="flex items-center justify-between">
            <label htmlFor="twoFactorCode" className="text-xs font-bold text-[#00df82]">
              رمز التحقق (المصادقة الثنائية)
            </label>
            <button
              type="button"
              onClick={() => {
                setRequires2FA(false);
                setTwoFactorCode("");
              }}
              className="text-[11px] text-gray-400 hover:text-white underline cursor-pointer"
            >
              تغيير الحساب
            </button>
          </div>
          <input
            id="twoFactorCode"
            type="text"
            inputMode="numeric"
            maxLength={6}
            dir="ltr"
            value={twoFactorCode}
            onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 px-3.5 text-center font-mono text-base tracking-[0.4em] text-white placeholder-gray-600 outline-none focus:border-[#00df82]"
            required
          />
          <p className="text-[11px] text-gray-400">
            أدخل الرمز المكون من 6 أرقام المرسل إلى بريدك الإلكتروني.
          </p>
        </div>
      )}

      {/* Submit Button */}
      <div className="mt-2 flex flex-col gap-3">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-11 w-full cursor-pointer bg-white font-bold text-black hover:bg-gray-200 disabled:opacity-50 rounded-xl shadow-lg shadow-white/5 transition-all"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="me-2 size-4 animate-spin" />
              {tAuth("signingIn")}
            </>
          ) : (
            tNav("login")
          )}
        </Button>

        <p className="text-center text-sm text-gray-400">
          {tAuth("noAccount")}{" "}
          <Link href="/register" className="font-semibold text-white hover:underline">
            {tNav("register")}
          </Link>
        </p>
      </div>
    </form>
  );
};

export default LoginForm;

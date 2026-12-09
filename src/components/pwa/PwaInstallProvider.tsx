"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import { toast } from "react-toastify";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface PwaInstallContextValue {
  canPromptNative: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  triggerInstall: () => Promise<void>;
  openGuide: () => void;
}

const PwaInstallContext = createContext<PwaInstallContextValue>({
  canPromptNative: false,
  isInstalled: false,
  isIOS: false,
  isAndroid: false,
  triggerInstall: async () => {},
  openGuide: () => {},
});

export function usePwaInstall() {
  return useContext(PwaInstallContext);
}

export function PwaInstallProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canPromptNative, setCanPromptNative] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent || "";
    const iosDevice =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const androidDevice = /Android/i.test(ua);
    const inApp = /FBAN|FBAV|Instagram|WhatsApp|Telegram|Line|Snapchat|TikTok/i.test(
      ua
    );

    setIsIOS(iosDevice);
    setIsAndroid(androidDevice);
    setIsInAppBrowser(inApp);

    const checkStandalone = () => {
      const navWithStandalone = navigator as Navigator & {
        standalone?: boolean;
      };
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        navWithStandalone.standalone === true;
      setIsInstalled(standalone);
    };

    checkStandalone();

    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    const handleDisplayChange = () => checkStandalone();
    mediaQuery.addEventListener("change", handleDisplayChange);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // تجاهل أخطاء التسجيل في البيئات غير المدعومة
        });
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      setCanPromptNative(true);
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setCanPromptNative(false);
      setIsInstalled(true);
      setGuideOpen(false);
      toast.success("تم تثبيت تطبيق Smm Lacost على جهازك بنجاح!");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      mediaQuery.removeEventListener("change", handleDisplayChange);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    const promptEvent = deferredPromptRef.current;
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === "accepted") {
          deferredPromptRef.current = null;
          setCanPromptNative(false);
        }
        return;
      } catch {
        // المتصفح لم يسمح بفتح نافذة التثبيت التلقائية، نعرض دليل التثبيت اليدوي
      }
    }
    setGuideOpen(true);
  }, []);

  const openGuide = useCallback(() => {
    setGuideOpen(true);
  }, []);

  return (
    <PwaInstallContext.Provider
      value={{
        canPromptNative,
        isInstalled,
        isIOS,
        isAndroid,
        triggerInstall,
        openGuide,
      }}
    >
      {children}

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent
          dir="rtl"
          className="max-w-md border-zinc-800 bg-[#070b08] text-white shadow-2xl shadow-black/70"
        >
          <DialogHeader className="text-right space-y-3">
            <div className="flex items-center gap-3">
              <div className="relative size-12 shrink-0 rounded-2xl border border-[#00df82]/40 bg-zinc-900 p-1 shadow-[0_0_20px_rgba(0,223,130,0.2)]">
                <Image
                  src="/icon-192.png"
                  alt="Smm Lacost App"
                  fill
                  sizes="48px"
                  className="rounded-xl object-contain p-0.5"
                />
              </div>
              <div>
                <DialogTitle className="text-lg font-extrabold text-white">
                  تثبيت تطبيق{" "}
                  <span dir="ltr" className="text-[#00df82]">
                    Smm Lacost
                  </span>
                </DialogTitle>
                <DialogDescription className="text-xs text-gray-400">
                  احصل على وصول سريع من الشاشة الرئيسية وتجربة تطبيق كاملة بدون متصفح
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-3 pt-1 text-sm">
            {isInAppBrowser && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200 leading-relaxed">
                <ExternalLink className="size-4 shrink-0 text-amber-400 mt-0.5" />
                <span>
                  يبدو أنك تفتح الموقع من متصفح داخلي (مثل واتساب أو تليجرام). افتح
                  الرابط أولاً في{" "}
                  <strong>{isIOS ? "Safari" : "Google Chrome"}</strong> لتثبيت
                  التطبيق.
                </span>
              </div>
            )}

            {isIOS ? (
              <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[#00df82]">
                  <Smartphone className="size-4" />
                  <span>خطوات التثبيت على iPhone / iPad (Safari):</span>
                </div>
                <ol className="space-y-2.5 text-xs text-gray-200 leading-relaxed">
                  <li className="flex items-center gap-2.5">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#00df82]/20 text-[11px] font-bold text-[#00df82]">
                      1
                    </span>
                    <span className="flex items-center gap-1.5 flex-wrap">
                      اضغط على أيقونة المشاركة
                      <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                        <Share className="size-3 text-[#00df82]" />
                        Share
                      </span>
                      في شريط المتصفح
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#00df82]/20 text-[11px] font-bold text-[#00df82]">
                      2
                    </span>
                    <span className="flex items-center gap-1.5 flex-wrap">
                      اختر
                      <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                        <PlusSquare className="size-3 text-[#00df82]" />
                        إضافة إلى الشاشة الرئيسية
                      </span>
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#00df82]/20 text-[11px] font-bold text-[#00df82]">
                      3
                    </span>
                    <span>
                      اضغط <strong>إضافة (Add)</strong> ليظهر التطبيق على شاشة
                      هاتفك
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[#00df82]">
                  <Smartphone className="size-4" />
                  <span>
                    {isAndroid
                      ? "خطوات التثبيت على Android (Chrome):"
                      : "خطوات تثبيت التطبيق على جهازك:"}
                  </span>
                </div>
                <ol className="space-y-2.5 text-xs text-gray-200 leading-relaxed">
                  <li className="flex items-center gap-2.5">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#00df82]/20 text-[11px] font-bold text-[#00df82]">
                      1
                    </span>
                    <span className="flex items-center gap-1.5 flex-wrap">
                      افتح قائمة المتصفح
                      <span className="inline-flex items-center rounded-md border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-white">
                        <MoreVertical className="size-3 text-[#00df82]" />
                      </span>
                      من أعلى الشاشة
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#00df82]/20 text-[11px] font-bold text-[#00df82]">
                      2
                    </span>
                    <span className="flex items-center gap-1.5 flex-wrap">
                      اختر
                      <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                        <Download className="size-3 text-[#00df82]" />
                        تثبيت التطبيق / Install app
                      </span>
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#00df82]/20 text-[11px] font-bold text-[#00df82]">
                      3
                    </span>
                    <span>
                      اضغط <strong>تثبيت (Install)</strong> ليتم إضافته فوراً
                      بأيقونة{" "}
                      <span dir="ltr" className="text-[#00df82] font-bold">
                        Smm Lacost
                      </span>
                    </span>
                  </li>
                </ol>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-950/20 px-3.5 py-2.5 text-xs text-emerald-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-[#00df82]" />
                <span>تحديثات فورية • حجم خفيف جداً • أمان كامل</span>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </PwaInstallContext.Provider>
  );
}

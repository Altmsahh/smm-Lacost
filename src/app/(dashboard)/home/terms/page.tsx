"use client";

import React from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Scale,
  Package,
  AlertCircle,
  RotateCcw,
  BadgeDollarSign,
  Lock,
  Megaphone,
  Headphones,
  CheckCircle2,
  FileText,
} from "lucide-react";

const sections = [
  {
    id: "notice",
    icon: AlertTriangle,
    iconColor: "text-amber-400",
    iconBg: "bg-amber-950/40 border-amber-500/30",
    cardBorder: "border-amber-500/30",
    title: "⚠️ تنبيه هام قبل استخدام الموقع",
    highlight:
      "تأكد أن أي مخالفة للشروط أو محاولة للتحايل على النظام قد تؤدي إلى تعطيل حسابك تلقائيًا بشكل دائم بدون أي إنذار مسبق.",
    items: [
      "أي محتوى مخالف لقوانين الدولة غير مسموح به نهائيًا.",
      "سحب البيانات أو الخطوط (Data Extraction) غير متاح بأي شكل.",
      "التعليقات التي تحتوي على إساءة، سب، تشهير، أو ضرر بأي شخص أو جهة مرفوضة تمامًا.",
      "لا يتم التزويد لجروبات أو صفحات المراهنات أو أي محتوى متعلق بالمقامرة.",
      "بوستات الضمان أو أي محتوى مضلل أو احتيالي غير مسموح.",
      "أي طلب يحتوي على سبام أو نشر عشوائي أو مزعج يتم رفضه مباشرة.",
      "لا يتم التزويد لمحتوى +18 أو أي محتوى غير لائق أو مخالف للآداب العامة.",
      "لا يتم دعم المحتوى السياسي الحساس أو التحريضي أو المثير للفتن.",
      "أي محاولة لمخالفة الشروط تؤدي إلى إلغاء الطلب فورًا بدون استرجاع الرصيد مع تعطيل الحساب نهائيًا.",
    ],
  },
  {
    id: "general",
    icon: Scale,
    iconColor: "text-[#00df82]",
    iconBg: "bg-emerald-950/50 border-[#00df82]/30",
    cardBorder: "border-zinc-800 hover:border-[#00df82]/40",
    title: "⚖️ الشروط العامة",
    items: [
      "يُمنع استخدام الموقع لأي حساب يحتوي على محتوى سياسي، متطرف، إباحي، مقامرة، أو يثير الرأي العام.",
      "يجب الالتزام بشروط الاستخدام الخاصة بكل منصة تواصل اجتماعي (Instagram، Facebook، Twitter، YouTube، وغيرها).",
      "الأسعار قابلة للتغيير دون إشعار مسبق، وتظل سياسة الاسترجاع سارية حتى بعد تعديل الأسعار.",
      "لا يضمن الموقع وقت تسليم محدد أو معدل نقص معين، حيث أن السرعة الموضحة هي تقديرية فقط.",
      "لا يتم تعويض الطلبات التي لا تشمل فترة ضمان، حتى في حال حدوث نقص كامل.",
      "في حال طرأت تغييرات على الخدمة، نحتفظ بحق استبدالها بما يعادلها في الأداء لضمان إتمام الطلب.",
      "أي استخدام خبيث أو إساءة استخدام تؤدي إلى تعليق أو إيقاف دائم للحساب.",
      "لا يمكن استرجاع المبالغ إلى وسائل الدفع بعد الإيداع، حيث يتم تحويلها إلى رصيد داخل الموقع فقط.",
      "تقديم شكوى أو نزاع مالي (مثلاً عبر PayPal أو البنك) يؤدي إلى إغلاق الحساب وإلغاء جميع الطلبات.",
      "استخدام بطاقات مسروقة أو غير مصرح بها يؤدي إلى الإنهاء الفوري للحساب.",
    ],
  },
  {
    id: "services",
    icon: Package,
    iconColor: "text-blue-400",
    iconBg: "bg-blue-950/40 border-blue-500/30",
    cardBorder: "border-zinc-800 hover:border-blue-500/40",
    title: "📦 استخدام الخدمات",
    items: [
      "تُستخدم خدمات الموقع لتعزيز الظهور الرقمي (متابعين، إعجابات، مشاهدات، إلخ).",
      "لا نضمن تفاعل المتابعين المضافين، فقط إضافتهم حسب الكمية المطلوبة.",
      "لا نضمن أن الحسابات المضافة حقيقية بالكامل (صورة، بيانات، منشورات).",
      "الحسابات الخاصة لا تستلم الطلبات، ولن يُعاد المبلغ في هذه الحالات.",
      "لا يمكن تعديل أو تغيير الطلب بعد تقديمه إلا في حالات استثنائية نحددها نحن.",
      "إذا تم حذف المنشور، أو تغيير اسم المستخدم، أو جعل الحساب خاصًا بعد الطلب، يُعتبر الطلب مكتملًا.",
    ],
  },
  {
    id: "instructions",
    icon: AlertCircle,
    iconColor: "text-purple-400",
    iconBg: "bg-purple-950/40 border-purple-500/30",
    cardBorder: "border-zinc-800 hover:border-purple-500/40",
    title: "❗ تعليمات هامة قبل تقديم الطلب",
    items: [
      "تأكد من قراءة وصف الخدمة بعناية قبل تقديم الطلب.",
      "لا تطلب نفس الرابط من أكثر من موقع أو أكثر من خدمة في نفس الوقت.",
      "تأكد من أن الكمية المطلوبة ضمن الحدود ومضاعفات الحد الأدنى.",
      "الحسابات يجب أن تكون عامة، وعداد اللايكات/المشاهدات ظاهرًا.",
      "لا يمكن إلغاء أو تعديل الطلب بعد تقديمه.",
      "في حال حدوث نقص، لا تطلب من جديد قبل استكمال التعويض.",
      "بعض الخدمات (مثل خدمات ما بعد التفاعل) لا تعمل في الطلبات الجماعية.",
      "لا يتم تعويض النقص إذا كان العدد عند بدء التنفيذ أكبر من العدد النهائي.",
    ],
  },
  {
    id: "refill",
    icon: RotateCcw,
    iconColor: "text-cyan-400",
    iconBg: "bg-cyan-950/40 border-cyan-500/30",
    cardBorder: "border-zinc-800 hover:border-cyan-500/40",
    title: "🔁 نظام التعويض (Refill)",
    items: [
      "يُحسب التعويض بناءً على الفرق بين (عدد البدء – الكمية – العدد النهائي).",
      "لا يمكن تغيير الرابط أو اسم المستخدم في طلبات التعويض.",
      "مدة التعويض تتراوح عادةً بين 24 و72 ساعة.",
      "لا يُعوَّض النقص الناتج عن متابعين قدامى، إلا إذا ثبت أنه من خدمتنا.",
    ],
  },
  {
    id: "refund",
    icon: BadgeDollarSign,
    iconColor: "text-emerald-400",
    iconBg: "bg-emerald-950/40 border-emerald-500/30",
    cardBorder: "border-zinc-800 hover:border-emerald-500/40",
    title: "💰 سياسة الاسترداد",
    items: [
      "لا يمكن استرداد الرصيد بعد الإيداع لأي سبب كان.",
      "في حال تقديم طلب غير صحيح (رابط خاطئ، حساب خاص...) لن يتم استرداد الرصيد.",
      "تقديم نزاع مالي عبر PayPal أو البنك يؤدي إلى الحظر النهائي للحساب.",
      "الطلبات غير القابلة للتنفيذ فقط هي التي يُعاد رصيدها داخل الموقع.",
    ],
  },
  {
    id: "privacy",
    icon: Lock,
    iconColor: "text-indigo-400",
    iconBg: "bg-indigo-950/40 border-indigo-500/30",
    cardBorder: "border-zinc-800 hover:border-indigo-500/40",
    title: "🔐 سياسة الخصوصية",
    items: [
      "نلتزم بحماية معلوماتك الشخصية وعدم مشاركتها أو بيعها لأي طرف ثالث.",
      "تُستخدم المعلومات فقط لأغراض تنفيذ الطلبات ومتابعتها.",
      "تُحفظ البيانات بشكل آمن على خوادم مشفّرة بأعلى معايير الحماية.",
      "لن تتلقى أي رسائل إلا من خلال النطاق الرسمي والمصادر المعتمدة للموقع.",
    ],
  },
  {
    id: "affiliate",
    icon: Megaphone,
    iconColor: "text-pink-400",
    iconBg: "bg-pink-950/40 border-pink-500/30",
    cardBorder: "border-zinc-800 hover:border-pink-500/40",
    title: "📢 شروط التسويق ونظام الإفيلييت",
    items: [
      "يُمنع إنشاء أكثر من حساب بقصد التحايل على نظام الإفيلييت.",
      "في حال اكتشاف تلاعب أو استخدام حسابات مزيفة، يتم إيقاف جميع الحسابات المرتبطة نهائيًا دون استرجاع الرصيد.",
      "نحتفظ بحق إيقاف أي حساب مستقبلاً إذا ثبت ارتباطه بسلوك احتيالي سابق.",
      "يُمنع دعوة نفسك عبر روابط الإفيلييت للحصول على عمولات.",
    ],
  },
  {
    id: "support",
    icon: Headphones,
    iconColor: "text-[#00df82]",
    iconBg: "bg-emerald-950/50 border-[#00df82]/30",
    cardBorder: "border-[#00df82]/30",
    title: "📞 الدعم الفني والمساعدة",
    items: [
      "لأي استفسارات أو مشاكل، يرجى التواصل عبر نظام التذاكر أو عبر الدعم الفني المباشر على واتساب (01069339675).",
      "يتم الرد خلال مدة تتراوح بين 30 دقيقة إلى ساعتين (وقد تصل إلى عدة أيام عمل حسب ضغط الطلبات).",
      "يجب تزويدنا بجميع الأدلة وأرقام الطلبات عند فتح الشكوى لضمان معالجتها بالشكل المناسب.",
    ],
  },
];

export default function DashboardTermsPage() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 text-white">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-zinc-800 gap-3">
        <div>
          <h1 className="text-2xl font-black flex items-center gap-2.5 text-white">
            <FileText className="size-6 text-[#00df82]" />
            شروط وسياسات الاستخدام (Terms of Service)
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            الشروط والسياسات الرسمية المعمول بها داخل سيرفر SMM Lacost
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950/60 border border-[#00df82]/30 text-[#00df82]">
            <ShieldCheck className="size-3.5" />
            اتفاقية معتمدة 2026
          </span>
        </div>
      </div>

      {/* Preamble / تمهيد */}
      <div className="p-5 sm:p-6 rounded-2xl bg-zinc-950 border border-zinc-800/80 shadow-md space-y-2">
        <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
          <span className="text-[#00df82]">📌</span> تمهيد
        </h2>
        <p className="text-sm text-gray-300 leading-relaxed">
          عزيزي المستخدم، باستخدامك لموقع وسيرفر <strong className="text-[#00df82]">Lacost SMM</strong>، سواء بالتصفح أو شحن الرصيد أو تقديم أي طلب، فإنك توافق تلقائيًا على جميع الشروط والسياسات الموضحة أدناه. نحتفظ بحق تعديل هذه الشروط في أي وقت، وتقع على عاتقك مسؤولية مراجعتها بشكل دوري.
        </p>
      </div>

      {/* Sections List */}
      <div className="space-y-5">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <div
              key={section.id}
              className={`p-5 sm:p-6 rounded-2xl bg-zinc-950/90 border ${section.cardBorder} shadow-md transition-all`}
            >
              <div className="flex items-center gap-3 mb-3">
                <div className={`p-2 rounded-xl border ${section.iconBg} ${section.iconColor} shrink-0`}>
                  <Icon className="size-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white">
                  {section.title}
                </h3>
              </div>

              {section.highlight && (
                <div className="mb-3.5 p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-amber-300 text-xs sm:text-sm font-semibold leading-relaxed">
                  {section.highlight}
                </div>
              )}

              <ul className="space-y-2 text-xs sm:text-sm text-gray-300 leading-relaxed">
                {section.items.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="size-1.5 rounded-full bg-[#00df82] mt-1.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Final Agreement Card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-zinc-950 border border-[#00df82]/30 shadow-lg text-center space-y-2">
        <div className="inline-flex items-center justify-center size-10 rounded-xl bg-emerald-950/60 border border-[#00df82]/40 text-[#00df82] mb-1">
          <CheckCircle2 className="size-5" />
        </div>
        <h4 className="text-base font-bold text-white">
          إقرار بالالتزام بالشروط
        </h4>
        <p className="text-xs sm:text-sm text-gray-400 max-w-xl mx-auto leading-relaxed">
          باستخدامك لمنصة <strong className="text-white">Lacost SMM</strong>، فإنك تقر بأنك قرأت وفهمت وتوافق على جميع الشروط المذكورة أعلاه بالكامل.
        </p>
      </div>
    </div>
  );
}

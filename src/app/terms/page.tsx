import React from "react";
import Link from "next/link";
import Header from "@/components/Header/Header";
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
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "شروط الاستخدام | SMM Lacost",
  description: "شروط وسياسات استخدام موقع وخدمات SMM Lacost للتسويق الإلكتروني وسيرفر الخدمات.",
};

const sections = [
  {
    id: "notice",
    icon: AlertTriangle,
    iconColor: "text-amber-400",
    iconBg: "bg-amber-950/40 border-amber-500/30",
    cardBorder: "border-amber-500/30",
    title: "⚠️ تنبيه هام قبل استخدام الموقع",
    highlight: "تأكد أن أي مخالفة للشروط أو محاولة للتحايل على النظام قد تؤدي إلى تعطيل حسابك تلقائيًا بشكل دائم بدون أي إنذار مسبق.",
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
      "لأي استفسارات أو مشاكل، يرجى التواصل عبر نظام التذاكر داخل لوحة التحكم أو عبر الدعم الفني المباشر على واتساب (01069339675).",
      "يتم الرد خلال مدة تتراوح بين 30 دقيقة إلى ساعتين (وقد تصل إلى عدة أيام حسب ضغط الطلبات).",
      "يجب تزويدنا بجميع الأدلة وأرقام الطلبات عند فتح الشكوى لضمان معالجتها بالشكل المناسب.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#020503] text-white selection:bg-[#00df82] selection:text-black">
      <Header />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-10">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <Link href="/" className="hover:text-[#00df82] transition-colors">
            الرئيسية
          </Link>
          <span>/</span>
          <span className="text-gray-200 font-semibold">شروط الاستخدام</span>
        </div>

        {/* Hero Header */}
        <div className="relative overflow-hidden p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-zinc-950 via-zinc-900 to-black border border-emerald-500/25 shadow-2xl shadow-black/80">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#00df82]/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/60 border border-[#00df82]/30 text-[#00df82] text-xs font-bold font-mono">
              <ShieldCheck className="size-4" />
              <span>LACOST SMM POLICIES</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white flex items-center flex-wrap gap-3">
              <span>🛡️ شروط استخدام موقع</span>
              <span className="text-[#00df82] drop-shadow-[0_0_20px_rgba(0,223,130,0.45)]">
                Lacost SMM
              </span>
            </h1>
            <p className="text-gray-300 text-sm sm:text-base max-w-3xl leading-relaxed">
              يرجى قراءة هذه الشروط والسياسات بعناية قبل استخدام الموقع أو طلب أي من الخدمات. هذه الاتفاقية تمثل العقد الرسمي بينك وبين سيرفر Lacost SMM.
            </p>
          </div>
        </div>

        {/* Preamble / تمهيد */}
        <div className="p-6 sm:p-7 rounded-2xl bg-zinc-950/90 border border-zinc-800 shadow-xl space-y-3">
          <div className="flex items-center gap-2 text-lg font-bold text-white">
            <FileText className="size-5 text-[#00df82]" />
            <h2>📌 تمهيد</h2>
          </div>
          <p className="text-sm sm:text-base text-gray-300 leading-relaxed">
            عزيزي المستخدم، باستخدامك لموقع <strong className="text-[#00df82]">Lacost SMM</strong>، سواء بالتصفح أو التسجيل أو طلب أي خدمة، فإنك توافق تلقائيًا على جميع الشروط والسياسات الموضحة أدناه، سواء قرأتها أم لا. نحتفظ بحق تعديل هذه الشروط في أي وقت دون إشعار مسبق، وتقع على عاتقك مسؤولية مراجعتها بشكل دوري.
          </p>
        </div>

        {/* Sections Grid / List */}
        <div className="space-y-6">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <section
                key={section.id}
                id={section.id}
                className={`p-6 sm:p-7 rounded-2xl bg-zinc-950/80 border ${section.cardBorder} shadow-lg transition-all duration-200`}
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className={`p-2.5 rounded-xl border ${section.iconBg} ${section.iconColor} shrink-0`}>
                    <Icon className="size-5" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-white">
                    {section.title}
                  </h3>
                </div>

                {section.highlight && (
                  <div className="mb-4 p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/30 text-amber-300 text-xs sm:text-sm font-semibold leading-relaxed">
                    {section.highlight}
                  </div>
                )}

                <ul className="space-y-2.5 text-sm sm:text-[15px] text-gray-300 leading-relaxed">
                  {section.items.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="size-1.5 rounded-full bg-[#00df82] mt-2 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        {/* Final Agreement Card / الإقرار */}
        <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-zinc-950 to-emerald-950/40 border border-[#00df82]/40 shadow-2xl text-center space-y-4">
          <div className="inline-flex items-center justify-center size-12 rounded-2xl bg-[#00df82]/10 border border-[#00df82]/40 text-[#00df82]">
            <CheckCircle2 className="size-7" />
          </div>
          <h4 className="text-xl font-extrabold text-white">
            📝 إقرار وتعهد الاستخدام
          </h4>
          <p className="text-sm sm:text-base text-gray-300 max-w-2xl mx-auto leading-relaxed">
            باستخدامك لموقع <strong className="text-[#00df82]">Lacost SMM</strong>، فإنك تقر بأنك قرأت وفهمت وتوافق على جميع الشروط المذكورة أعلاه بالكامل، وتتعهد بالالتزام بها.
          </p>

          <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
            <Link
              href="/register"
              className="px-6 py-2.5 rounded-xl bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold text-sm shadow-lg shadow-[#00df82]/25 transition-all"
            >
              إنشاء حساب جديد
            </Link>
            <Link
              href="/home"
              className="px-6 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-700 font-semibold text-sm transition-all"
            >
              لوحة التحكم
            </Link>
          </div>
        </div>

        {/* Footer info */}
        <div className="pt-6 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-400 gap-3">
          <p>
            جميع الحقوق محفوظة &copy; {new Date().getFullYear()} <strong className="text-white">SMM Lacost</strong>
          </p>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-white transition-colors">
              الرئيسية
            </Link>
            <span>•</span>
            <Link href="/home/services" className="hover:text-white transition-colors">
              قائمة الخدمات
            </Link>
            <span>•</span>
            <Link href="/terms" className="text-[#00df82] font-semibold">
              شروط الاستخدام
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

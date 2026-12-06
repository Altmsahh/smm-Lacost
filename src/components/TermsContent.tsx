"use client";

import React from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Scale,
  Package,
  AlertCircle,
  RotateCcw,
  Wallet,
  Lock,
  Megaphone,
  Headphones,
  FileCheck,
  Sparkles,
} from "lucide-react";

export default function TermsContent() {
  return (
    <div className="max-w-5xl mx-auto space-y-8 py-4 sm:py-6 text-white text-right" dir="rtl">
      {/* Header Banner */}
      <div className="relative overflow-hidden p-6 sm:p-10 rounded-2xl bg-gradient-to-r from-zinc-950 via-zinc-900 to-zinc-950 border border-emerald-500/20 shadow-xl shadow-black/60">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#00df82]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/60 border border-[#00df82]/30 text-[#00df82] text-xs font-mono font-bold tracking-wider">
              <ShieldCheck className="size-3.5" />
              وثيقة الاستخدام الرسمية
            </span>
            <span className="text-xs text-gray-400">آخر تحديث: 2026</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white flex items-center gap-3">
            <span>شروط استخدام موقع</span>
            <span className="text-[#00df82] drop-shadow-[0_0_15px_rgba(0,223,130,0.45)]" dir="ltr">
              Smm Lacost
            </span>
          </h1>
          <p className="text-sm sm:text-base text-gray-300 leading-relaxed max-w-3xl">
            يرجى قراءة هذه الشروط والأحكام بعناية قبل استخدام الموقع أو تقديم أي طلب. استخدامك لخدماتنا يُعد موافقة صريحة وكاملة على كافة البنود الواردة أدناه.
          </p>
        </div>
      </div>

      {/* 📌 تمهيد */}
      <div className="p-6 sm:p-8 rounded-2xl bg-zinc-900/60 border border-zinc-800 backdrop-blur-sm space-y-4 shadow-lg">
        <div className="flex items-center gap-2.5 text-lg font-bold text-white border-b border-zinc-800 pb-3">
          <span className="text-xl">📌</span>
          <h2 className="text-[#00df82]">تمهيد</h2>
        </div>
        <p className="text-sm sm:text-base text-gray-300 leading-relaxed">
          عزيزي المستخدم، باستخدامك لموقع <strong className="text-[#00df82]" dir="ltr">Smm Lacost</strong>، سواء بالتصفح أو التسجيل أو طلب أي خدمة، فإنك توافق تلقائيًا على جميع الشروط والسياسات الموضحة أدناه، سواء قرأتها أم لا. نحتفظ بحق تعديل هذه الشروط في أي وقت دون إشعار مسبق، وتقع على عاتقك مسؤولية مراجعتها بشكل دوري.
        </p>
      </div>

      {/* ⚠️ تنبيه هام قبل استخدام الموقع */}
      <div className="p-6 sm:p-8 rounded-2xl bg-red-950/20 border border-red-800/40 shadow-xl shadow-red-950/10 space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold text-red-400 border-b border-red-900/40 pb-3">
          <AlertTriangle className="size-5 text-red-400 shrink-0" />
          <h2>تنبيه هام قبل استخدام الموقع</h2>
        </div>
        <p className="text-sm text-red-200 font-medium">
          تأكد أن أي مخالفة للشروط أو محاولة للتحايل على النظام قد تؤدي إلى تعطيل حسابك تلقائيًا بشكل دائم بدون أي إنذار مسبق:
        </p>
        <ul className="grid grid-cols-1 gap-2.5 text-sm text-gray-300">
          <li className="flex items-start gap-2 bg-black/40 p-3 rounded-xl border border-red-900/20">
            <span className="text-red-400 font-bold">•</span>
            <span>أي محتوى مخالف لقوانين الدولة غير مسموح به نهائيًا.</span>
          </li>
          <li className="flex items-start gap-2 bg-black/40 p-3 rounded-xl border border-red-900/20">
            <span className="text-red-400 font-bold">•</span>
            <span>سحب البيانات أو الخطوط (Data Extraction) غير متاح بأي شكل.</span>
          </li>
          <li className="flex items-start gap-2 bg-black/40 p-3 rounded-xl border border-red-900/20">
            <span className="text-red-400 font-bold">•</span>
            <span>التعليقات التي تحتوي على إساءة، سب، تشهير، أو ضرر بأي شخص أو جهة مرفوضة تمامًا.</span>
          </li>
          <li className="flex items-start gap-2 bg-black/40 p-3 rounded-xl border border-red-900/20">
            <span className="text-red-400 font-bold">•</span>
            <span>لا يتم التزويد لجروبات أو صفحات المراهنات أو أي محتوى متعلق بالمقامرة.</span>
          </li>
          <li className="flex items-start gap-2 bg-black/40 p-3 rounded-xl border border-red-900/20">
            <span className="text-red-400 font-bold">•</span>
            <span>بوستات الضمان أو أي محتوى مضلل أو احتيالي غير مسموح.</span>
          </li>
          <li className="flex items-start gap-2 bg-black/40 p-3 rounded-xl border border-red-900/20">
            <span className="text-red-400 font-bold">•</span>
            <span>أي طلب يحتوي على سبام أو نشر عشوائي أو مزعج يتم رفضه مباشرة.</span>
          </li>
          <li className="flex items-start gap-2 bg-black/40 p-3 rounded-xl border border-red-900/20">
            <span className="text-red-400 font-bold">•</span>
            <span>لا يتم التزويد لمحتوى +18 أو أي محتوى غير لائق أو مخالف للآداب العامة.</span>
          </li>
          <li className="flex items-start gap-2 bg-black/40 p-3 rounded-xl border border-red-900/20">
            <span className="text-red-400 font-bold">•</span>
            <span>لا يتم دعم المحتوى السياسي الحساس أو التحريضي أو المثير للفتن.</span>
          </li>
          <li className="flex items-start gap-2 bg-red-900/30 p-3 rounded-xl border border-red-700/40 text-red-200 font-bold">
            <span className="text-red-400 font-bold">⚠️</span>
            <span>أي محاولة لمخالفة الشروط تؤدي إلى إلغاء الطلب فورًا بدون استرجاع الرصيد مع تعطيل الحساب نهائيًا.</span>
          </li>
        </ul>
      </div>

      {/* ⚖️ الشروط العامة */}
      <div className="p-6 sm:p-8 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold text-white border-b border-zinc-800 pb-3">
          <Scale className="size-5 text-[#00df82] shrink-0" />
          <h2 className="text-[#00df82]">الشروط العامة</h2>
        </div>
        <ul className="space-y-2.5 text-sm sm:text-base text-gray-300 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>يُمنع استخدام الموقع لأي حساب يحتوي على محتوى سياسي، متطرف، إباحي، مقامرة، أو يثير الرأي العام.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>يجب الالتزام بشروط الاستخدام الخاصة بكل منصة تواصل اجتماعي (Instagram، Facebook، Twitter، YouTube، وغيرها).</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>الأسعار قابلة للتغيير دون إشعار مسبق، وتظل سياسة الاسترجاع سارية حتى بعد تعديل الأسعار.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لا يضمن الموقع وقت تسليم محدد أو معدل نقص معين، حيث أن السرعة الموضحة هي تقديرية فقط.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لا يتم تعويض الطلبات التي لا تشمل فترة ضمان، حتى في حال حدوث نقص كامل.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>في حال طرأت تغييرات على الخدمة، نحتفظ بحق استبدالها بما يعادلها في الأداء لضمان إتمام الطلب.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>أي استخدام خبيث أو إساءة استخدام تؤدي إلى تعليق أو إيقاف دائم للحساب.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لا يمكن استرجاع المبالغ إلى وسائل الدفع بعد الإيداع، حيث يتم تحويلها إلى رصيد داخل الموقع فقط.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>تقديم شكوى أو نزاع مالي (مثلاً عبر PayPal أو البنك) يؤدي إلى إغلاق الحساب وإلغاء جميع الطلبات.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>استخدام بطاقات مسروقة أو غير مصرح بها يؤدي إلى الإنهاء الفوري للحساب.</span>
          </li>
        </ul>
      </div>

      {/* 📦 استخدام الخدمات */}
      <div className="p-6 sm:p-8 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold text-white border-b border-zinc-800 pb-3">
          <Package className="size-5 text-[#00df82] shrink-0" />
          <h2 className="text-[#00df82]">استخدام الخدمات</h2>
        </div>
        <ul className="space-y-2.5 text-sm sm:text-base text-gray-300 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>تُستخدم خدمات الموقع لتعزيز الظهور الرقمي (متابعين، إعجابات، مشاهدات، إلخ).</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لا نضمن تفاعل المتابعين المضافين، فقط إضافتهم حسب الكمية المطلوبة.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لا نضمن أن الحسابات المضافة حقيقية بالكامل (صورة، بيانات، منشورات).</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>الحسابات الخاصة لا تستلم الطلبات، ولن يُعاد المبلغ في هذه الحالات.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لا يمكن تعديل أو تغيير الطلب بعد تقديمه إلا في حالات استثنائية نحددها نحن.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>إذا تم حذف المنشور، أو تغيير اسم المستخدم، أو جعل الحساب خاصًا بعد الطلب، يُعتبر الطلب مكتملًا.</span>
          </li>
        </ul>
      </div>

      {/* ❗ تعليمات هامة قبل تقديم الطلب */}
      <div className="p-6 sm:p-8 rounded-2xl bg-amber-950/20 border border-amber-800/40 space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold text-amber-400 border-b border-amber-900/40 pb-3">
          <AlertCircle className="size-5 text-amber-400 shrink-0" />
          <h2>تعليمات هامة قبل تقديم الطلب</h2>
        </div>
        <ul className="space-y-2.5 text-sm sm:text-base text-gray-300 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="text-amber-400 font-bold">!</span>
            <span>تأكد من قراءة وصف الخدمة بعناية قبل تقديم الطلب.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-amber-400 font-bold">!</span>
            <span>لا تطلب نفس الرابط من أكثر من موقع أو أكثر من خدمة في نفس الوقت.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-amber-400 font-bold">!</span>
            <span>تأكد من أن الكمية المطلوبة ضمن الحدود ومضاعفات الحد الأدنى.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-amber-400 font-bold">!</span>
            <span>الحسابات يجب أن تكون عامة، وعداد اللايكات/المشاهدات ظاهرًا.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-amber-400 font-bold">!</span>
            <span>لا يمكن إلغاء أو تعديل الطلب بعد تقديمه.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-amber-400 font-bold">!</span>
            <span>في حال حدوث نقص، لا تطلب من جديد قبل استكمال التعويض.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-amber-400 font-bold">!</span>
            <span>بعض الخدمات (مثل خدمات ما بعد التفاعل) لا تعمل في الطلبات الجماعية.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-amber-400 font-bold">!</span>
            <span>لا يتم تعويض النقص إذا كان العدد عند بدء التنفيذ أكبر من العدد النهائي.</span>
          </li>
        </ul>
      </div>

      {/* 🔁 نظام التعويض */}
      <div className="p-6 sm:p-8 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold text-white border-b border-zinc-800 pb-3">
          <RotateCcw className="size-5 text-[#00df82] shrink-0" />
          <h2 className="text-[#00df82]">نظام التعويض</h2>
        </div>
        <ul className="space-y-2.5 text-sm sm:text-base text-gray-300 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>يُحسب التعويض بناءً على الفرق بين (عدد البدء – الكمية – العدد النهائي).</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لا يمكن تغيير الرابط أو اسم المستخدم في طلبات التعويض.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>مدة التعويض تتراوح عادةً بين 24 و72 ساعة.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لا يُعوَّض النقص الناتج عن متابعين قدامى، إلا إذا ثبت أنه من خدمتنا.</span>
          </li>
        </ul>
      </div>

      {/* 💰 سياسة الاسترداد */}
      <div className="p-6 sm:p-8 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold text-white border-b border-zinc-800 pb-3">
          <Wallet className="size-5 text-[#00df82] shrink-0" />
          <h2 className="text-[#00df82]">سياسة الاسترداد</h2>
        </div>
        <ul className="space-y-2.5 text-sm sm:text-base text-gray-300 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لا يمكن استرداد الرصيد بعد الإيداع لأي سبب كان.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>في حال تقديم طلب غير صحيح (رابط خاطئ، حساب خاص...) لن يتم استرداد الرصيد.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>تقديم نزاع مالي عبر PayPal أو البنك يؤدي إلى الحظر النهائي للحساب.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>الطلبات غير القابلة للتنفيذ فقط هي التي يُعاد رصيدها داخل الموقع.</span>
          </li>
        </ul>
      </div>

      {/* 🔐 سياسة الخصوصية */}
      <div className="p-6 sm:p-8 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold text-white border-b border-zinc-800 pb-3">
          <Lock className="size-5 text-[#00df82] shrink-0" />
          <h2 className="text-[#00df82]">سياسة الخصوصية</h2>
        </div>
        <ul className="space-y-2.5 text-sm sm:text-base text-gray-300 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>نلتزم بحماية معلوماتك الشخصية وعدم مشاركتها أو بيعها لأي طرف ثالث.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>تُستخدم المعلومات فقط لأغراض تنفيذ الطلبات.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>تُحفظ البيانات بشكل آمن على خوادم مشفّرة.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لن تتلقى أي رسائل إلا من خلال النطاق الرسمي للموقع.</span>
          </li>
        </ul>
      </div>

      {/* 📢 شروط التسويق ونظام الإفيلييت */}
      <div className="p-6 sm:p-8 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold text-white border-b border-zinc-800 pb-3">
          <Megaphone className="size-5 text-[#00df82] shrink-0" />
          <h2 className="text-[#00df82]">شروط التسويق ونظام الإفيلييت</h2>
        </div>
        <ul className="space-y-2.5 text-sm sm:text-base text-gray-300 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>يُمنع إنشاء أكثر من حساب بقصد التحايل على نظام الإفيلييت.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>في حال اكتشاف تلاعب أو استخدام حسابات مزيفة، يتم إيقاف جميع الحسابات المرتبطة نهائيًا دون استرجاع الرصيد.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>نحتفظ بحق إيقاف أي حساب مستقبلاً إذا ثبت ارتباطه بسلوك احتيالي سابق.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>يُمنع دعوة نفسك عبر روابط الإفيلييت للحصول على عمولات.</span>
          </li>
        </ul>
      </div>

      {/* 📞 الدعم الفني */}
      <div className="p-6 sm:p-8 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold text-white border-b border-zinc-800 pb-3">
          <Headphones className="size-5 text-[#00df82] shrink-0" />
          <h2 className="text-[#00df82]">الدعم الفني</h2>
        </div>
        <ul className="space-y-2.5 text-sm sm:text-base text-gray-300 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>لأي استفسارات أو مشاكل، يرجى التواصل عبر نظام التذاكر فقط.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>يتم الرد خلال مدة قد تصل إلى 5 أيام عمل حسب ضغط الطلبات.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#00df82] font-bold">✓</span>
            <span>يجب تزويدنا بجميع الأدلة عند فتح الشكوى لضمان معالجتها بالشكل المناسب.</span>
          </li>
        </ul>
      </div>

      {/* 📝 إقرار الموافقة والالتزام */}
      <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-emerald-950/40 via-zinc-900 to-black border border-[#00df82]/40 shadow-xl shadow-[#00df82]/10 space-y-3">
        <div className="flex items-center gap-2.5 text-lg font-bold text-[#00df82]">
          <FileCheck className="size-5 text-[#00df82]" />
          <h2>إقرار الموافقة والالتزام</h2>
        </div>
        <p className="text-sm sm:text-base text-gray-200 leading-relaxed">
          باستخدامك لموقع <strong className="text-[#00df82] font-bold" dir="ltr">Smm Lacost</strong>، فإنك تقر بأنك قرأت وفهمت وتوافق على جميع الشروط المذكورة أعلاه بالكامل دون أي استثناء.
        </p>
      </div>
    </div>
  );
}

import { z } from "zod";

// ── Centralized Regex Patterns ──
export const REGEX = {
  /** English letters, digits, underscores (3-30 chars) */
  USERNAME: /^[a-zA-Z0-9_]{3,30}$/,
  /** Standard RFC-like email format */
  EMAIL: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  /** Password: 8-72 non-whitespace, non-control chars */
  PASSWORD: /^[^\s\x00-\x1F\x7F]{8,72}$/,
  /** Valid HTTP/HTTPS URL */
  HTTP_URL:
    /^https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?::\d{1,5})?(?:\/[^\s<>"']*)?$/i,
  /** Positive integer ID or quantity (no leading zeros, up to 9 digits) */
  POSITIVE_INT: /^[1-9]\d{0,8}$/,
  /** Egyptian mobile wallet phone number: 11 digits starting with 010, 011, 012, or 015 */
  EGYPT_PHONE: /^01[0125][0-9]{8}$/,
  /** WhatsApp phone number (8-15 digits with optional leading +) */
  WHATSAPP_PHONE: /^\+?[0-9]{8,15}$/,
  /** Vodafone Cash / transfer reference code (4-40 alphanumeric, _, -) */
  TRANSACTION_REF: /^[a-zA-Z0-9_-]{4,40}$/,
  /** Monetary amount (digits with optional up to 2 decimals) */
  AMOUNT: /^(?:[1-9]\d{0,5})(?:\.\d{1,2})?$/,
  /** Provider display name (Arabic/English letters, digits, spaces, . _ -) */
  PROVIDER_NAME: /^[\p{L}\p{N}\s._-]{2,60}$/u,
  /** External API key (8-128 safe chars) */
  API_KEY: /^[a-zA-Z0-9._-]{8,128}$/,
  /** Optional provider username */
  PROVIDER_USERNAME: /^[a-zA-Z0-9._@-]{2,50}$/,
  /** Markup percentage 0 - 500 */
  MARKUP_PERCENT: /^(?:0|[1-9]\d{0,2})$/,
  /** Safe search query (Arabic/English letters, digits, spaces, commas, common URL/IP/ID symbols) */
  SEARCH_QUERY: /^[\p{L}\p{N}\s,._:/@#+\-?=&]{0,500}$/u,
  /** Comma-separated positive integer IDs for API v2 batch status */
  ORDER_ID_LIST: /^[1-9]\d{0,8}(?:\s*,\s*[1-9]\d{0,8}){0,99}$/,
  /** Supported API v2 actions */
  API_V2_ACTION: /^(services|balance|add|status|refill|refill_status|cancel)$/,
  /** Supported UI locales */
  LOCALE: /^(ar|en)$/,
} as const;

/** Strips disallowed characters from search inputs cleanly */
export function sanitizeSearchInput(value: string): string {
  return value.replace(/[^\p{L}\p{N}\s,._:/@#+\-?=&]/gu, "").slice(0, 500);
}

// ── Common Field Schemas ──
export const emailSchema = z
  .string()
  .trim()
  .min(1, "البريد الإلكتروني مطلوب")
  .max(100, "البريد الإلكتروني طويل جداً")
  .regex(REGEX.EMAIL, "يرجى إدخال بريد إلكتروني صحيح");

export const passwordSchema = z
  .string()
  .min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل")
  .max(72, "كلمة المرور يجب ألا تتجاوز 72 حرفاً")
  .regex(
    REGEX.PASSWORD,
    "كلمة المرور لا يجب أن تحتوي على مسافات أو رموز غير صالحة"
  );

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "اسم المستخدم يجب أن يكون 3 أحرف على الأقل")
  .max(30, "اسم المستخدم يجب أن لا يتجاوز 30 حرفاً")
  .regex(
    REGEX.USERNAME,
    "اسم المستخدم يجب أن يحتوي فقط على أحرف إنجليزية وأرقام أو (_)"
  );

export const loginIdentifierSchema = z
  .string()
  .trim()
  .min(1, "يرجى إدخال اسم المستخدم أو البريد الإلكتروني")
  .max(100, "المدخل طويل جداً")
  .refine(
    (val) => REGEX.EMAIL.test(val) || REGEX.USERNAME.test(val),
    "يرجى إدخال اسم مستخدم صحيح (أحرف إنجليزية وأرقام) أو بريد إلكتروني صحيح"
  );

export const httpUrlSchema = z
  .string()
  .trim()
  .min(1, "الرابط مطلوب")
  .max(500, "الرابط طويل جداً")
  .regex(
    REGEX.HTTP_URL,
    "يرجى إدخال رابط صحيح يبدأ بـ http:// أو https://"
  );

function isClientSafePublicHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
    if (
      !host ||
      host === "localhost" ||
      host === "localhost.localdomain" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".arpa") ||
      host === "metadata" ||
      host === "metadata.google.internal" ||
      host === "169.254.169.254" ||
      host === "100.100.100.200" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "::" ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80") ||
      host.includes("::ffff:")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const httpsProviderUrlSchema = z
  .string()
  .trim()
  .min(1, "رابط المزود مطلوب")
  .max(500, "الرابط طويل جداً")
  .refine(
    isClientSafePublicHttpsUrl,
    "يجب أن يبدأ رابط المزود بـ https:// وألا يكون عنواناً محلياً أو شبكة خاصة"
  );

export const egyptPhoneSchema = z
  .string()
  .trim()
  .regex(
    REGEX.EGYPT_PHONE,
    "رقم المحفظة غير صحيح — يجب أن يكون 11 رقماً ويبدأ بـ 010 أو 011 أو 012 أو 015"
  );

export const transactionRefSchema = z
  .string()
  .trim()
  .regex(
    REGEX.TRANSACTION_REF,
    "رقم العملية المرجعي يجب أن يتكون من 4 إلى 40 حرفاً إنجليزياً أو رقماً بدون مسافات"
  );

export const depositAmountSchema = z
  .union([z.number(), z.string()])
  .transform((v) => String(v).trim())
  .refine(
    (v) => REGEX.AMOUNT.test(v),
    "المبلغ غير صالح — أدخل أرقاماً صحيحة فقط"
  )
  .transform((v) => Number(v))
  .refine((n) => n >= 10 && n <= 100000, "المبلغ يجب أن يكون بين 10 و 100,000 جنيه مصري");

export const orderSchema = z.object({
  serviceId: z
    .union([z.number(), z.string()])
    .transform((v) => String(v).trim())
    .refine((v) => REGEX.POSITIVE_INT.test(v), "رقم الخدمة غير صالح")
    .transform((v) => Number(v)),
  link: httpUrlSchema,
  quantity: z
    .union([z.number(), z.string()])
    .transform((v) => String(v).trim())
    .refine(
      (v) => REGEX.POSITIVE_INT.test(v),
      "الكمية يجب أن تكون رقماً صحيحاً موجباً"
    )
    .transform((v) => Number(v)),
});

export const vodafoneDepositSchema = z.object({
  amount: depositAmountSchema,
  phone: egyptPhoneSchema,
  transferredAmount: depositAmountSchema,
  method: z.enum(["vodafone", "instapay"]).default("vodafone"),
});

export const adminDepositReviewSchema = z.object({
  depositId: z.number().int().positive(),
  action: z.enum(["approve", "reject"]),
  adminNote: z.string().trim().max(300).optional(),
  adjustedUsd: z.number().positive().max(100000).optional(),
});

export const providerSchema = z
  .object({
    id: z
      .union([z.number(), z.string()])
      .optional()
      .nullable()
      .refine(
        (v) => v === undefined || v === null || REGEX.POSITIVE_INT.test(String(v).trim()),
        "معرف المزود غير صالح"
      ),
    name: z
      .string()
      .trim()
      .regex(
        REGEX.PROVIDER_NAME,
        "اسم المزود يجب أن يكون بين 2 و 60 حرفاً بدون رموز خاصة"
      ),
    url: httpsProviderUrlSchema,
    apiKey: z.string().trim().optional().default(""),
    username: z
      .string()
      .trim()
      .optional()
      .nullable()
      .refine(
        (v) => !v || REGEX.PROVIDER_USERNAME.test(v),
        "اسم المستخدم للمزود غير صالح"
      ),
  })
  .superRefine((data, ctx) => {
    const isUpdate = data.id !== undefined && data.id !== null && String(data.id).trim() !== "";
    const rawKey = (data.apiKey || "").trim();
    const isMasked = !rawKey || rawKey.includes("•") || rawKey.includes("*");

    if (!isUpdate && (isMasked || !REGEX.API_KEY.test(rawKey))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["apiKey"],
        message: "مفتاح الـ API غير صالح (يجب أن يكون 8 إلى 128 حرفاً/رقماً بدون مسافات)",
      });
    } else if (isUpdate && !isMasked && !REGEX.API_KEY.test(rawKey)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["apiKey"],
        message: "مفتاح الـ API غير صالح (يجب أن يكون 8 إلى 128 حرفاً/رقماً بدون مسافات)",
      });
    }
  });

// ── Auth Schemas ──
export const loginSchema = z.object({
  email: loginIdentifierSchema,
  password: z
    .string()
    .min(1, "يرجى إدخال كلمة المرور")
    .max(72, "كلمة المرور طويلة جداً"),
});

export const registerSchema = z
  .object({
    username: usernameSchema,
    email: emailSchema,
    whatsapp: z
      .string()
      .trim()
      .optional()
      .refine(
        (v) => !v || REGEX.WHATSAPP_PHONE.test(v.replace(/[\s()-]/g, "")),
        "رقم الواتساب غير صحيح (أدخل من 8 إلى 15 رقماً، مثال: 01012345678)"
      ),
    password: passwordSchema,
    confirmPassword: z.string().optional(),
  })
  .refine(
    (data) => !data.confirmPassword || data.password === data.confirmPassword,
    {
      message: "كلمات المرور غير متطابقة",
      path: ["confirmPassword"],
    }
  );

// ── Admin Schemas ──
export const adminOrderUpdateSchema = z.object({
  orderId: z.number().int().positive(),
  status: z
    .enum(["pending", "processing", "in_progress", "completed", "partial", "cancelled", "refunded"])
    .optional(),
  link: httpUrlSchema.optional(),
  startCount: z.number().int().min(0).max(100000000).optional(),
  remains: z.number().int().min(0).max(100000000).optional(),
});

export const adminOrderBulkSchema = z.object({
  orderIds: z.array(z.number().int().positive()).min(1).max(500),
  bulkAction: z.enum([
    "change_status",
    "cancel_refund",
    "request_refill",
    "request_cancel",
  ]),
  status: z
    .enum(["pending", "processing", "in_progress", "completed", "partial", "cancelled", "refunded"])
    .optional(),
});

export const adminUserUpdateSchema = z.object({
  userId: z.string().min(1),
  balance: z.number().min(0).max(1000000).optional(),
  addBalance: z.number().min(-100000).max(100000).optional(),
  status: z.enum(["active", "suspended", "banned"]).optional(),
  role: z.enum(["user", "admin"]).optional(),
  whatsapp: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine(
      (v) =>
        v === undefined ||
        v === null ||
        v === "" ||
        REGEX.WHATSAPP_PHONE.test(v.replace(/[\s()-]/g, "")),
      "Invalid WhatsApp number (must be 8-15 digits with optional +)"
    ),
});

export const SERVICE_TYPES = [
  "default",
  "package",
  "custom_comments",
  "custom_comments_package",
  "poll",
  "subscriptions",
] as const;

export const adminServiceUpdateSchema = z.object({
  serviceId: z.number().int().positive(),
  isActive: z.boolean().optional(),
  isHidden: z.boolean().optional(),
  rate: z.number().min(0.0001).max(100000).optional(),
  minQuantity: z.number().int().min(1).max(10000000).optional(),
  maxQuantity: z.number().int().min(1).max(100000000).optional(),
  name: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  categoryId: z.number().int().positive().optional(),
  providerId: z.number().int().positive().nullable().optional(),
  providerServiceId: z.number().int().positive().nullable().optional(),
  type: z.enum(SERVICE_TYPES).optional(),
});

export const adminServiceDuplicateSchema = z.object({
  action: z.literal("duplicate_service"),
  serviceId: z.number().int().positive(),
});

export const adminServiceBulkSchema = z.object({
  serviceIds: z.array(z.number().int().positive()).min(1).max(500),
  isActive: z.boolean().optional(),
  isHidden: z.boolean().optional(),
});

export const adminCategoryCreateSchema = z.object({
  action: z.literal("create_category"),
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(80, "Category name cannot exceed 80 characters")
    .regex(REGEX.PROVIDER_NAME, "Category name contains invalid characters"),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

export const adminServiceCreateSchema = z
  .object({
    action: z.literal("create_service"),
    name: z.string().trim().min(2, "Service name must be at least 2 characters").max(200),
    categoryId: z.number().int().positive("Please select a valid category"),
    type: z.enum(SERVICE_TYPES).default("default"),
    rate: z.number().min(0.0001, "Rate must be greater than 0").max(100000),
    minQuantity: z.number().int().min(1).max(10000000),
    maxQuantity: z.number().int().min(1).max(100000000),
    description: z.string().trim().max(1000).optional().nullable(),
    providerId: z.number().int().positive().optional().nullable(),
    providerServiceId: z.number().int().positive().optional().nullable(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => data.minQuantity <= data.maxQuantity, {
    message: "Min quantity cannot exceed max quantity",
    path: ["minQuantity"],
  });

export const adminTicketReplySchema = z.object({
  ticketId: z.number().int().positive(),
  body: z.string().trim().min(1).max(2000).optional(),
  status: z.enum(["open", "answered", "closed"]).optional(),
});

export const adminTicketCreateSchema = z.object({
  action: z.literal("create"),
  userId: z.string().trim().min(1, "Please select a customer"),
  subject: z.string().trim().min(2, "Subject must be at least 2 characters").max(160),
  body: z.string().trim().min(1, "Message cannot be empty").max(2000),
  status: z.enum(["open", "answered", "closed"]).default("open"),
  isStaff: z.boolean().default(true),
});

export const adminTicketBulkSchema = z.object({
  action: z.literal("bulk_status"),
  ticketIds: z.array(z.number().int().positive()).min(1).max(500),
  status: z.enum(["open", "answered", "closed"]),
});

// ── User Ticket Schemas ──
export const userTicketCreateSchema = z.object({
  action: z.literal("create"),
  subject: z
    .string()
    .trim()
    .min(2, "يرجى كتابة عنوان للمشكلة (حرفان على الأقل)")
    .max(160, "عنوان المشكلة طويل جداً"),
  body: z
    .string()
    .trim()
    .min(3, "يرجى شرح المشكلة بالتفصيل (3 أحرف على الأقل)")
    .max(2000, "الرسالة طويلة جداً (الحد الأقصى 2000 حرف)"),
});

export const userTicketReplySchema = z.object({
  action: z.literal("reply"),
  ticketId: z.number().int().positive("رقم التذكرة غير صالح"),
  body: z
    .string()
    .trim()
    .min(1, "يرجى كتابة الرد قبل الإرسال")
    .max(2000, "الرسالة طويلة جداً (الحد الأقصى 2000 حرف)"),
});

// ── Account Settings Schemas ──
export const accountProfileSchema = z.object({
  action: z.literal("update_profile"),
  username: usernameSchema,
  email: emailSchema,
  currentPassword: z.string().max(72).optional(),
});

export const accountPasswordSchema = z
  .object({
    action: z.literal("change_password"),
    currentPassword: z.string().min(1, "يرجى إدخال كلمة المرور الحالية").max(72),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "يرجى تأكيد كلمة المرور الجديدة").max(72),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "كلمة المرور الجديدة وتأكيدها غير متطابقتين",
    path: ["confirmPassword"],
  });

export const accountTwoFactorSchema = z.object({
  action: z.literal("toggle_2fa"),
  enabled: z.boolean(),
  currentPassword: z.string().max(72).optional(),
});

export const accountPreferencesSchema = z.object({
  action: z.literal("update_preferences"),
  preferredLanguage: z.enum(["ar", "en"]),
  timezone: z.string().trim().min(3).max(40),
});

// ── Type Exports ──
export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;

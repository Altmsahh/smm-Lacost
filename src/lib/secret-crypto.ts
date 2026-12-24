import crypto from "crypto";

const ENC_PREFIX = "enc:v1:";
const HMAC_PREFIX = "hmac:v1:";

function getProviderEncryptionKey(): Buffer {
  const raw =
    process.env.PROVIDER_ENCRYPTION_KEY?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    process.env.JWT_SECRET?.trim();

  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "PROVIDER_ENCRYPTION_KEY (or SESSION_SECRET) must be configured in production"
      );
    }
    return crypto
      .createHash("sha256")
      .update("dev-only-provider-encryption-key")
      .digest();
  }

  return crypto.createHash("sha256").update(`provider-key:${raw}`).digest();
}

function getApiKeyHmacSecret(): string {
  const raw =
    process.env.SESSION_SECRET?.trim() ||
    process.env.JWT_SECRET?.trim() ||
    process.env.PROVIDER_ENCRYPTION_KEY?.trim();

  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "SESSION_SECRET or JWT_SECRET must be configured in production"
      );
    }
    return "dev-only-user-api-key-hmac-secret";
  }

  return raw;
}

/**
 * Encrypts a provider API key with AES-256-GCM.
 * Idempotent: already-encrypted values are returned unchanged.
 */
export function encryptProviderApiKey(plaintext: string): string {
  const trimmed = plaintext.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith(ENC_PREFIX)) return trimmed;

  const key = getProviderEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(trimmed, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return `${ENC_PREFIX}${iv.toString("base64url")}:${tag.toString("base64url")}:${ciphertext.toString("base64url")}`;
}

/**
 * Decrypts a provider API key encrypted with encryptProviderApiKey.
 * Backwards-compatible: returns legacy plaintext values as-is.
 */
export function decryptProviderApiKey(stored: string): string {
  const trimmed = (stored || "").trim();
  if (!trimmed) return "";
  if (!trimmed.startsWith(ENC_PREFIX)) return trimmed;

  const payload = trimmed.slice(ENC_PREFIX.length);
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted provider API key format");
  }

  const [ivB64, tagB64, ctB64] = parts;
  const key = getProviderEncryptionKey();
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const ciphertext = Buffer.from(ctB64, "base64url");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return plaintext.toString("utf8");
}

/**
 * Returns a masked version of an API key showing only the last 4 characters.
 */
export function maskApiKey(stored: string | null | undefined): string {
  if (!stored) return "";
  let plain = stored;
  try {
    plain = decryptProviderApiKey(stored);
  } catch {
    return "••••••••";
  }
  if (plain.startsWith(HMAC_PREFIX)) {
    return "••••••••••••••••";
  }
  if (plain.length <= 4) {
    return "••••••••";
  }
  return `••••••••${plain.slice(-4)}`;
}

/**
 * Returns true if the submitted value is empty or looks like a masked placeholder.
 */
export function isMaskedApiKey(value: string | null | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return !trimmed || trimmed.includes("•") || trimmed.includes("*");
}

/**
 * Generates a high-entropy 32-byte (64 hex chars) user API key.
 */
export function generateUserApiKey(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Computes a keyed HMAC-SHA256 digest for storing/looking up User.apiKey safely.
 */
export function hashUserApiKey(rawKey: string): string {
  const digest = crypto
    .createHmac("sha256", getApiKeyHmacSecret())
    .update(rawKey.trim())
    .digest("hex");
  return `${HMAC_PREFIX}${digest}`;
}

export function isHashedUserApiKey(stored: string | null | undefined): boolean {
  return Boolean(stored && stored.startsWith(HMAC_PREFIX));
}

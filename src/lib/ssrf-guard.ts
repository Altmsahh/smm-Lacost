import dns from "node:dns/promises";
import type { LookupAddress } from "node:dns";
import https from "node:https";
import net from "node:net";

export class SSRFProtectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SSRFProtectionError";
  }
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata",
  "metadata.google.internal",
  "metadata.aws.internal",
  "169.254.169.254",
  "100.100.100.200",
]);

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return true;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;

  const [o0, o1, o2] = nums;
  if (o0 === 0) return true; // 0.0.0.0/8
  if (o0 === 10) return true; // 10.0.0.0/8 private
  if (o0 === 100 && o1 >= 64 && o1 <= 127) return true; // 100.64.0.0/10 CGNAT & cloud metadata
  if (o0 === 127) return true; // 127.0.0.0/8 loopback
  if (o0 === 169 && o1 === 254) return true; // 169.254.0.0/16 link-local & AWS/GCP metadata
  if (o0 === 172 && o1 >= 16 && o1 <= 31) return true; // 172.16.0.0/12 private
  if (o0 === 192 && o1 === 0 && o2 === 0) return true; // 192.0.0.0/24
  if (o0 === 192 && o1 === 0 && o2 === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (o0 === 192 && o1 === 168) return true; // 192.168.0.0/16 private
  if (o0 === 198 && (o1 === 18 || o1 === 19)) return true; // 198.18.0.0/15 benchmarking
  if (o0 === 198 && o1 === 51 && o2 === 100) return true; // 198.51.100.0/24 TEST-NET-2
  if (o0 === 203 && o1 === 0 && o2 === 113) return true; // 203.0.113.0/24 TEST-NET-3
  if (o0 >= 224) return true; // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved
  return false;
}

function parseIpv6MappedIpv4(ip: string): string | null {
  const lower = ip.toLowerCase();
  if (!lower.startsWith("::ffff:")) return null;
  const tail = lower.slice(7);
  if (net.isIPv4(tail)) return tail;

  const hexParts = tail.split(":");
  if (hexParts.length === 2) {
    const hi = parseInt(hexParts[0], 16);
    const lo = parseInt(hexParts[1], 16);
    if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
      return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
    }
  }
  return null;
}

function isBlockedIpv6(ip: string): boolean {
  let clean = ip.split("%")[0].toLowerCase();
  if (clean === "::" || clean === "::1") return true;

  const mappedIpv4 = parseIpv6MappedIpv4(clean);
  if (mappedIpv4) {
    return isBlockedIpv4(mappedIpv4);
  }

  // Convert trailing embedded IPv4 (e.g., ::127.0.0.1 or 64:ff9b::127.0.0.1) into two 16-bit hex groups
  const lastColon = clean.lastIndexOf(":");
  if (lastColon !== -1 && clean.includes(".")) {
    const ipv4Tail = clean.slice(lastColon + 1);
    if (!net.isIPv4(ipv4Tail)) return true;
    const octets = ipv4Tail.split(".").map(Number);
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    clean = `${clean.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  // Expand compressed "::" to 8 16-bit groups
  const halves = clean.split("::");
  if (halves.length > 2) return true;
  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves[1] ? halves[1].split(":").filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if (missing < 0) return true;

  const groups = [
    ...left,
    ...Array(missing).fill("0"),
    ...right,
  ].map((g) => parseInt(g, 16));

  if (groups.length !== 8 || groups.some((g) => Number.isNaN(g))) return true;

  const first = groups[0];
  const second = groups[1];

  // ::/96 (includes ::/128, ::1/128, and deprecated IPv4-compatible ::w.x.y.z)
  if (groups.slice(0, 6).every((g) => g === 0)) return true;
  // ::ffff:0:0/96 IPv4-mapped IPv6
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
    const ipv4 = `${(groups[6] >> 8) & 0xff}.${groups[6] & 0xff}.${(groups[7] >> 8) & 0xff}.${groups[7] & 0xff}`;
    return isBlockedIpv4(ipv4);
  }
  // 64:ff9b::/96 & 64:ff9b:1::/48 NAT64 translation prefixes
  if (first === 0x0064 && second === 0xff9b) return true;
  // 2002::/16 6to4 tunneling
  if (first === 0x2002) return true;
  // 2001::/32 Teredo tunneling
  if (first === 0x2001 && second === 0x0000) return true;
  // fc00::/7 Unique Local IPv6 (includes AWS IMDSv2 fd00:ec2::254)
  if ((first & 0xfe00) === 0xfc00) return true;
  // fe80::/10 Link-Local & fec0::/10 deprecated Site-Local
  if ((first & 0xffc0) === 0xfe80 || (first & 0xffc0) === 0xfec0) return true;
  // ff00::/8 Multicast
  if ((first & 0xff00) === 0xff00) return true;
  // 2001:db8::/32 Documentation
  if (first === 0x2001 && second === 0x0db8) return true;
  // 100::/64 Discard-only
  if (first === 0x0100 && groups.slice(1, 4).every((g) => g === 0)) return true;

  return false;
}

export function isBlockedIpAddress(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, "").split("%")[0].trim();
  const family = net.isIP(ip);
  if (family === 4) return isBlockedIpv4(ip);
  if (family === 6) return isBlockedIpv6(ip);
  return true;
}

/**
 * Validates provider URL syntax strictly: HTTPS only, no credentials, no localhost/private IPs/metadata hosts.
 */
export function parseAndValidateProviderUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new SSRFProtectionError("رابط المزود غير صالح");
  }

  if (parsed.protocol !== "https:") {
    throw new SSRFProtectionError("يجب أن يستخدم رابط المزود بروتوكول HTTPS الآمن فقط");
  }

  if (parsed.username || parsed.password) {
    throw new SSRFProtectionError("لا يُسمح بتضمين بيانات دخول داخل رابط المزود");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host) {
    throw new SSRFProtectionError("اسم مضيف رابط المزود غير صالح");
  }

  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa")
  ) {
    throw new SSRFProtectionError("غير مسموح باستخدام عناوين محلية أو داخلية للمزود");
  }

  if (net.isIP(host) !== 0 && isBlockedIpAddress(host)) {
    throw new SSRFProtectionError("غير مسموح باستخدام عناوين IP خاصة أو محلية للمزود");
  }

  return parsed;
}

/**
 * Resolves DNS right before connecting, verifies every returned IP is public,
 * and builds an HTTPS agent pinned to the verified IPs to prevent DNS rebinding.
 */
export async function resolveAndPinProviderHost(rawUrl: string): Promise<{
  parsedUrl: URL;
  httpsAgent: https.Agent;
}> {
  const parsedUrl = parseAndValidateProviderUrl(rawUrl);
  const host = parsedUrl.hostname.replace(/^\[|\]$/g, "");

  let records: LookupAddress[];
  if (net.isIP(host) !== 0) {
    const family = net.isIP(host) as 4 | 6;
    if (isBlockedIpAddress(host)) {
      throw new SSRFProtectionError("عنوان IP غير مسموح به");
    }
    records = [{ address: host, family }];
  } else {
    try {
      records = await dns.lookup(host, { all: true, verbatim: true });
    } catch {
      throw new SSRFProtectionError("تعذر حل اسم النطاق (DNS) لرابط المزود");
    }

    if (!records || records.length === 0) {
      throw new SSRFProtectionError("لم يتم العثور على سجلات DNS لرابط المزود");
    }

    for (const rec of records) {
      if (isBlockedIpAddress(rec.address)) {
        throw new SSRFProtectionError(
          "تم حظر الاتصال لأن نطاق المزود يشير إلى عنوان شبكة خاص أو محلي"
        );
      }
    }
  }

  const primary = records[0];
  const httpsAgent = new https.Agent({
    keepAlive: false,
    lookup: ((_hostname, opts, cb) => {
      if (opts && typeof opts === "object" && (opts as { all?: boolean }).all) {
        (cb as unknown as (err: null, addrs: LookupAddress[]) => void)(null, records);
        return;
      }
      cb(null, primary.address, primary.family);
    }) as NonNullable<https.AgentOptions["lookup"]>,
  });

  return { parsedUrl, httpsAgent };
}

/**
 * Validates provider URL syntax AND live DNS resolution before saving or calling it.
 */
export async function assertSafeProviderUrl(rawUrl: string): Promise<string> {
  const { parsedUrl } = await resolveAndPinProviderHost(rawUrl);
  return parsedUrl.toString();
}

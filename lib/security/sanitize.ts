import { createHash } from "node:crypto";

export function hashClientIp(rawIp: string): string {
  const salt = process.env.RATE_LIMIT_SALT || "tokenpilot-default-salt";
  return createHash("sha256")
    .update(`${salt}:${rawIp.trim()}`)
    .digest("hex")
    .slice(0, 32);
}

export function extractClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export function sanitizeUntrustedWorkloadText(raw: string): string {
  // Strip ASCII control characters other than newline/tab and neutralize XML boundary breakouts
  const withoutControls = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ");
  return withoutControls
    .replace(/<\/?untrusted_workload_description>/gi, "[redacted-tag]")
    .trim();
}

const SENSITIVE_KEY_PATTERN =
  /(email|company|description|key|secret|token|auth|password)/i;
const CREDENTIAL_VALUE_PATTERNS = [
  /gsk_[A-Za-z0-9]{12,}/g,
  /re_[A-Za-z0-9_]{12,}/g,
  /sb_secret_[A-Za-z0-9_-]{10,}/g,
  /sk-[A-Za-z0-9_-]{12,}/g,
  /Bearer\s+[A-Za-z0-9._-]+/gi,
];

export function redactForLog(input: Record<string, unknown>): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      copy[key] = "[REDACTED]";
    } else if (typeof value === "string") {
      if (value.includes("@")) {
        copy[key] = "[REDACTED_EMAIL]";
      } else {
        let masked = value;
        for (const pattern of CREDENTIAL_VALUE_PATTERNS) {
          masked = masked.replace(pattern, "[REDACTED_CREDENTIAL]");
        }
        copy[key] = masked;
      }
    } else {
      copy[key] = value;
    }
  }
  return copy;
}

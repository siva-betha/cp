import { z } from "zod";
import { isPublicIp } from "./ip-classifier";

const BLOCKED_HOSTNAMES = new Set(["localhost", "localhost.localdomain"]);
const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".arpa"];

export const extractRequestSchema = z.object({
  url: z.string().trim().min(1, "Enter a URL").max(2048),
});

export type UrlValidationResult =
  | { ok: true; url: URL; hostname: string; port: number }
  | { ok: false; reason: string };

/**
 * Validates that a user-supplied URL is http/https on port 80/443, has no
 * credentials, and does not target localhost or non-public IP literals.
 */
export function validateExtractUrl(raw: string): UrlValidationResult {
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw);
  const candidate = hasScheme ? raw : `https://${raw}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, reason: "Invalid URL format." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "Only http and https URLs are supported." };
  }

  if (parsed.username !== "" || parsed.password !== "") {
    return { ok: false, reason: "URLs with embedded credentials are not allowed." };
  }

  const port = parsed.port
    ? Number(parsed.port)
    : parsed.protocol === "https:"
      ? 443
      : 80;
  if (port !== 80 && port !== 443) {
    return { ok: false, reason: "Only ports 80 and 443 are allowed." };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!hostname) {
    return { ok: false, reason: "URL is missing a hostname." };
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    BLOCKED_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    return { ok: false, reason: "Local or internal hostnames are not allowed." };
  }

  // If hostname is an IP literal, verify it is public immediately.
  if (/^[\d.]+$/.test(hostname) || hostname.includes(":")) {
    if (!isPublicIp(hostname)) {
      return { ok: false, reason: "Private or reserved IP addresses are not allowed." };
    }
  }

  return { ok: true, url: parsed, hostname, port };
}

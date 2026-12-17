import { NextResponse } from "next/server";
import { extractWebsiteColors } from "@/lib/website/browser";
import { checkRateLimit } from "@/lib/website/rate-limit";
import {
  extractRequestSchema,
  validateExtractUrl,
} from "@/lib/website/url-guard";

export const maxDuration = 30;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") ?? "127.0.0.1";
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = await checkRateLimit(ip, 10, 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = extractRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid URL." },
      { status: 400 },
    );
  }

  const validated = validateExtractUrl(parsed.data.url);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.reason }, { status: 400 });
  }

  const result = await extractWebsiteColors(validated.url.toString());
  if (!result.ok) {
    const status = result.code === "TIMEOUT" ? 504 : 422;
    return NextResponse.json(
      { error: result.message, code: result.code },
      { status },
    );
  }

  return NextResponse.json(result);
}

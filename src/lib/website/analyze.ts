import {
  deltaEOk,
  fromHex,
  parseColor,
  toHex,
  toOklch,
  type Hex,
} from "@/lib/color";

export type WebsiteColorRole =
  | "background"
  | "surface"
  | "text"
  | "accent"
  | "border";

export interface RawObservedColor {
  readonly value: string;
  readonly kind: "background" | "text" | "border" | "css-var";
  readonly weight: number;
}

export interface WebsiteColorEntry {
  readonly hex: Hex;
  readonly role: WebsiteColorRole;
  readonly weight: number;
}

interface Bucket {
  hex: Hex;
  weight: number;
  kindCounts: Record<RawObservedColor["kind"], number>;
}

/**
 * Normalizes observed CSS colors, merges near-duplicates by OKLAB distance,
 * and assigns semantic roles.
 */
export function analyzeWebsiteColors(
  observations: readonly RawObservedColor[],
  maxColors = 10,
): WebsiteColorEntry[] {
  const buckets: Bucket[] = [];

  for (const obs of observations) {
    const parsed = parseColor(obs.value);
    if (!parsed || parsed.alpha < 0.15) continue;
    const hex = toHex(parsed);
    const weight = Math.max(1, obs.weight);

    const existing = buckets.find(
      (b) => deltaEOk(fromHex(b.hex), fromHex(hex)) < 0.035,
    );
    if (existing) {
      existing.weight += weight;
      existing.kindCounts[obs.kind] += weight;
    } else {
      const kindCounts: Record<RawObservedColor["kind"], number> = {
        background: 0,
        text: 0,
        border: 0,
        "css-var": 0,
      };
      kindCounts[obs.kind] = weight;
      buckets.push({ hex, weight, kindCounts });
    }
  }

  buckets.sort((a, b) => b.weight - a.weight);

  return buckets.slice(0, maxColors).map((bucket, index): WebsiteColorEntry => {
    const oklch = toOklch(fromHex(bucket.hex));
    const { background, text, border } = bucket.kindCounts;
    let role: WebsiteColorRole;
    if (text >= background && text >= border && text > 0) {
      role = "text";
    } else if (border > background && border > text) {
      role = "border";
    } else if (oklch.c >= 0.08) {
      role = "accent";
    } else if (index === 0) {
      role = "background";
    } else {
      role = "surface";
    }
    return { hex: bucket.hex, role, weight: bucket.weight };
  });
}

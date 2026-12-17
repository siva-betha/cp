import { toHex, toSrgb, type Hex, type Oklab, type Rng } from "@/lib/color";

export interface ExtractedColor {
  readonly hex: Hex;
  /** Share of sampled pixels in [0, 1]. */
  readonly share: number;
}

function distSq(a: Oklab, b: Oklab): number {
  const dl = a.l - b.l;
  const da = a.a - b.a;
  const db = a.b - b.b;
  return dl * dl + da * da + db * db;
}

/**
 * K-means++ clustering in OKLAB space. Deterministic when `rng` is seeded.
 */
export function extractPaletteKmeans(
  samples: readonly Oklab[],
  count = 5,
  rng: Rng = Math.random,
  maxIterations = 16,
): ExtractedColor[] {
  if (samples.length === 0) return [];
  const k = Math.max(1, Math.min(12, Math.floor(count), samples.length));

  // 1. K-means++ initialization
  const centroids: Oklab[] = [
    samples[Math.floor(rng() * samples.length)] ?? samples[0]!,
  ];

  const distances = new Float64Array(samples.length);
  while (centroids.length < k) {
    let sum = 0;
    for (let i = 0; i < samples.length; i += 1) {
      let minD = Infinity;
      const sample = samples[i]!;
      for (const c of centroids) {
        const d = distSq(sample, c);
        if (d < minD) minD = d;
      }
      distances[i] = minD;
      sum += minD;
    }

    if (sum === 0) {
      centroids.push(samples[centroids.length % samples.length]!);
      continue;
    }

    let target = rng() * sum;
    let chosen = samples[0]!;
    for (let i = 0; i < samples.length; i += 1) {
      target -= distances[i] ?? 0;
      if (target <= 0) {
        chosen = samples[i]!;
        break;
      }
    }
    centroids.push(chosen);
  }

  // 2. Lloyd iterations
  const assignments = new Int32Array(samples.length);
  for (let iter = 0; iter < maxIterations; iter += 1) {
    let changed = false;
    for (let i = 0; i < samples.length; i += 1) {
      const sample = samples[i]!;
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c += 1) {
        const d = distSq(sample, centroids[c]!);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      if (assignments[i] !== best) {
        assignments[i] = best;
        changed = true;
      }
    }
    if (!changed && iter > 0) break;

    const sumL = new Float64Array(k);
    const sumA = new Float64Array(k);
    const sumB = new Float64Array(k);
    const counts = new Int32Array(k);

    for (let i = 0; i < samples.length; i += 1) {
      const c = assignments[i]!;
      const sample = samples[i]!;
      sumL[c] = (sumL[c] ?? 0) + sample.l;
      sumA[c] = (sumA[c] ?? 0) + sample.a;
      sumB[c] = (sumB[c] ?? 0) + sample.b;
      counts[c] = (counts[c] ?? 0) + 1;
    }

    for (let c = 0; c < k; c += 1) {
      const n = counts[c] ?? 0;
      if (n > 0) {
        centroids[c] = {
          mode: "oklab",
          l: (sumL[c] ?? 0) / n,
          a: (sumA[c] ?? 0) / n,
          b: (sumB[c] ?? 0) / n,
          alpha: 1,
        };
      }
    }
  }

  // 3. Aggregate shares & merge duplicate hexes
  const finalCounts = new Int32Array(k);
  for (let i = 0; i < samples.length; i += 1) {
    finalCounts[assignments[i]!] = (finalCounts[assignments[i]!] ?? 0) + 1;
  }

  const byHex = new Map<Hex, number>();
  for (let c = 0; c < k; c += 1) {
    const share = (finalCounts[c] ?? 0) / samples.length;
    if (share <= 0) continue;
    const hex = toHex(toSrgb(centroids[c]!));
    byHex.set(hex, (byHex.get(hex) ?? 0) + share);
  }

  return Array.from(byHex.entries())
    .map(([hex, share]) => ({ hex, share }))
    .sort((a, b) => b.share - a.share);
}

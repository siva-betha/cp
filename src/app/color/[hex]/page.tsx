import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pipette } from "lucide-react";
import {
  FORMATS,
  HARMONIES,
  allHarmonies,
  contrastRatio,
  cssColorName,
  formatColor,
  fromHex,
  harmony,
  parseHex,
  readableTextOn,
  shades,
  tints,
  tones,
  toCss,
  type Color,
} from "@/lib/color";
import { Badge } from "@/components/ui/badge";

export function generateStaticParams() {
  return [{ hex: "3b82f6" }];
}

function normalizeHexParam(raw: string) {
  const cleaned = raw.trim().replace(/^#/, "");
  return parseHex(cleaned);
}

export async function generateMetadata({
  params,
}: PageProps<"/color/[hex]">): Promise<Metadata> {
  const { hex: raw } = await params;
  const hex = normalizeHexParam(raw);
  if (!hex) {
    return { title: "Color not found" };
  }
  const color = fromHex(hex);
  const cssName = cssColorName(color);
  const title = cssName ? `${hex} (${cssName})` : hex;
  return {
    title,
    description: `Conversions, contrast, variations, and harmonies for ${title}.`,
  };
}

function SwatchGrid({
  title,
  colors,
}: {
  title: string;
  colors: readonly Color[];
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-muted text-xs font-medium tracking-wide uppercase">
        {title}
      </h3>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {colors.map((swatch, index) => {
          const hex = formatColor(swatch, "hex");
          return (
            <Link
              key={`${title}-${index}-${hex}`}
              href={`/color/${hex.slice(1)}`}
              className="border-line relative flex min-h-12 items-end rounded-md border p-1.5 font-mono text-xs transition-transform hover:-translate-y-0.5"
              style={{
                backgroundColor: toCss(swatch),
                color: readableTextOn(swatch),
              }}
            >
              <span className="tabular">{hex}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

async function ColorDetail({
  params,
}: {
  params: Promise<{ hex: string }>;
}) {
  const { hex: raw } = await params;
  const hex = normalizeHexParam(raw);
  if (!hex) notFound();

  const color = fromHex(hex);
  const cssName = cssColorName(color);
  const onWhite = contrastRatio(color, fromHex("#ffffff"));
  const onBlack = contrastRatio(color, fromHex("#000000"));
  const tintList = tints(color, 8);
  const shadeList = shades(color, 8);
  const toneList = tones(color, 8);
  const harmonies = allHarmonies(color, "perceptual");

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="text-muted hover:text-fg inline-flex min-h-11 items-center gap-1.5 text-sm font-medium md:min-h-9"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Back to Picker</span>
        </Link>

        <Link
          href={`/?c=${hex.slice(1)}`}
          className="bg-accent text-on-accent hover:bg-accent-hover inline-flex min-h-11 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors md:min-h-9"
        >
          <Pipette aria-hidden="true" className="size-4" />
          <span>Open in Picker</span>
        </Link>
      </div>

      <section className="flex flex-col gap-4">
        <div
          className="border-line flex h-36 items-end justify-between rounded-xl border p-5"
          style={{
            backgroundColor: toCss(color),
            color: readableTextOn(color),
          }}
        >
          <div className="flex flex-col gap-1">
            <h1 className="font-mono tabular text-3xl font-semibold tracking-tight">
              {hex}
            </h1>
            {cssName ? <p className="text-sm font-medium">{cssName}</p> : null}
          </div>
          <div className="flex flex-col items-end gap-1 text-xs font-medium">
            <span className="tabular">vs White: {onWhite.toFixed(2)}:1</span>
            <span className="tabular">vs Black: {onBlack.toFixed(2)}:1</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="detail-formats-heading" className="flex flex-col gap-3">
        <h2 id="detail-formats-heading" className="text-sm font-medium">
          Formats
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {FORMATS.map((spec) => (
            <div
              key={spec.id}
              className="border-line bg-surface flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  {spec.label}
                </span>
                {spec.approximate ? (
                  <Badge variant="neutral">Approx</Badge>
                ) : null}
              </div>
              <code className="font-mono tabular text-fg truncate text-sm">
                {formatColor(color, spec.id)}
              </code>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="detail-variations-heading" className="flex flex-col gap-4">
        <h2 id="detail-variations-heading" className="text-sm font-medium">
          Variations
        </h2>
        <SwatchGrid title="Tints" colors={tintList} />
        <SwatchGrid title="Shades" colors={shadeList} />
        <SwatchGrid title="Tones" colors={toneList} />
      </section>

      <section aria-labelledby="detail-harmonies-heading" className="flex flex-col gap-4">
        <h2 id="detail-harmonies-heading" className="text-sm font-medium">
          Harmonies (Perceptual OKLCH)
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {harmonies.map((result) => {
            const spec = HARMONIES.find((h) => h.id === result.id);
            if (!spec) return null;
            const list = harmony(color, result.id, "perceptual").colors;
            return (
              <div
                key={result.id}
                className="border-line bg-surface flex flex-col gap-2.5 rounded-lg border p-3"
              >
                <h3 className="text-sm font-medium">{spec.label}</h3>
                <p className="text-muted text-xs">{spec.description}</p>
                <div className="grid grid-cols-5 gap-2">
                  {list.map((swatch, index) => {
                    const swatchHex = formatColor(swatch, "hex");
                    return (
                      <Link
                        key={`${result.id}-${index}-${swatchHex}`}
                        href={`/color/${swatchHex.slice(1)}`}
                        className="border-line relative flex min-h-11 items-end rounded-md border p-1.5 font-mono text-xs"
                        style={{
                          backgroundColor: toCss(swatch),
                          color: readableTextOn(swatch),
                        }}
                      >
                        <span className="tabular">{swatchHex}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}

export default function ColorPage({ params }: PageProps<"/color/[hex]">) {
  return (
    <Suspense fallback={null}>
      <ColorDetail params={params} />
    </Suspense>
  );
}

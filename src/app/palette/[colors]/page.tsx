import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Palette } from "lucide-react";
import {
  formatColor,
  fromHex,
  readableTextOn,
  toCss,
} from "@/lib/color";
import { decodePaletteSlug, encodePaletteSlug } from "@/lib/palette";

export function generateStaticParams() {
  return [{ colors: "264653-2a9d8f-e9c46a-f4a261-e76f51" }];
}

export async function generateMetadata({
  params,
}: PageProps<"/palette/[colors]">): Promise<Metadata> {
  const { colors: slug } = await params;
  const decoded = decodePaletteSlug(slug);
  if (!decoded) return { title: "Palette not found" };
  return {
    title: `Palette ${decoded.join(" · ")}`,
    description: `Shared ${decoded.length}-color palette: ${decoded.join(", ")}.`,
  };
}

async function SharedPaletteDetail({
  params,
}: {
  params: Promise<{ colors: string }>;
}) {
  const { colors: slug } = await params;
  const decoded = decodePaletteSlug(slug);
  if (!decoded) notFound();

  const canonicalSlug = encodePaletteSlug(decoded);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/palettes"
          className="text-muted hover:text-fg inline-flex min-h-11 items-center gap-1.5 text-sm font-medium md:min-h-9"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Curated Palettes</span>
        </Link>

        <Link
          href={`/palette?colors=${canonicalSlug}`}
          className="bg-accent text-on-accent hover:bg-accent/85 inline-flex min-h-11 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors md:min-h-9"
        >
          <Palette aria-hidden="true" className="size-4" />
          <span>Open in Generator</span>
        </Link>
      </div>

      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Shared Palette ({decoded.length} colors)
        </h1>
        <p className="text-muted font-mono tabular text-sm">
          {decoded.join(" · ")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {decoded.map((hex, index) => {
          const color = fromHex(hex);
          const fg = readableTextOn(color);
          return (
            <Link
              key={`${hex}-${index}`}
              href={`/color/${hex.slice(1)}`}
              className="border-line flex min-h-56 flex-col justify-end gap-1 rounded-xl border p-4 transition-transform hover:-translate-y-0.5"
              style={{ backgroundColor: toCss(color), color: fg }}
            >
              <span className="font-mono tabular text-lg font-semibold uppercase">
                {hex}
              </span>
              <span className="font-mono tabular text-xs">
                {formatColor(color, "rgb")}
              </span>
              <span className="font-mono tabular text-xs">
                {formatColor(color, "oklch")}
              </span>
            </Link>
          );
        })}
      </div>
    </main>
  );
}

export default function SharedPalettePage({
  params,
}: PageProps<"/palette/[colors]">) {
  return (
    <Suspense fallback={null}>
      <SharedPaletteDetail params={params} />
    </Suspense>
  );
}

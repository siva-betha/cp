import { Suspense } from "react";
import type { Metadata } from "next";
import { PaletteGenerator } from "@/components/palette/palette-generator";

export const metadata: Metadata = {
  title: "Palette Generator",
  description:
    "Generate, lock, reorder, and share color palettes by mood, harmony, or seed.",
};

export default function PalettePage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Palette Generator
        </h1>
        <p className="text-muted text-sm">
          Lock colors you want to keep, reorder swatches, and press Space to
          explore new combinations.
        </p>
      </div>
      <Suspense fallback={null}>
        <PaletteGenerator />
      </Suspense>
    </main>
  );
}

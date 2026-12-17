import type { Metadata } from "next";
import { CuratedLibrary } from "@/components/palette/curated-library";

export const metadata: Metadata = {
  title: "Curated Palettes",
  description: "Browse 200+ original color palettes filtered by use and mood.",
};

export default function PalettesPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Curated Palettes
        </h1>
        <p className="text-muted text-sm">
          Explore 224 original palettes tagged by use and mood. Click any swatch
          to open it in the picker, or edit the full palette in the generator.
        </p>
      </div>
      <CuratedLibrary />
    </main>
  );
}

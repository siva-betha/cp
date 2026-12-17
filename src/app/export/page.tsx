import type { Metadata } from "next";
import { ExportStudio } from "@/components/tools/export-studio";

export const metadata: Metadata = {
  title: "Export Palette",
  description:
    "Export color palettes to CSS, SCSS, Tailwind, JSON tokens, SVG, PNG, PDF, ASE, and GPL.",
};

export default function ExportPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Export Palette
        </h1>
        <p className="text-muted text-sm">
          Export any palette to CSS, SCSS, Tailwind, W3C design tokens, SVG,
          PNG, PDF, Adobe ASE, or GIMP GPL.
        </p>
      </div>
      <ExportStudio />
    </main>
  );
}

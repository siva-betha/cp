import type { Metadata } from "next";
import { ImageExtractor } from "@/components/image/image-extractor";

export const metadata: Metadata = {
  title: "Palette from Image",
  description:
    "Extract a color palette from any image locally in your browser using OKLAB k-means clustering.",
};

export default function ImagePage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Palette from Image
        </h1>
        <p className="text-muted text-sm">
          Drop, paste, or upload an image to extract 3 to 12 dominant colors in
          OKLAB. Everything stays in your browser.
        </p>
      </div>
      <ImageExtractor />
    </main>
  );
}

import type { Metadata } from "next";
import { WebsiteExtractor } from "@/components/website/website-extractor";

export const metadata: Metadata = {
  title: "Palette from Website",
  description:
    "Extract computed text, background, border, and CSS variable colors from any public website.",
};

export default function WebsitePage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Palette from Website
        </h1>
        <p className="text-muted text-sm">
          Enter any public URL to inspect its computed colors, semantic roles,
          and a screenshot.
        </p>
      </div>
      <WebsiteExtractor />
    </main>
  );
}

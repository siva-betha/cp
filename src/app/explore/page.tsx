import type { Metadata } from "next";
import { ExploreClient } from "@/components/explore/explore-client";

export const metadata: Metadata = {
  title: "Explore Colors",
  description:
    "Browse CSS named colors, Tailwind CSS, Material Design, and the OKLCH spectrum.",
};

export default function ExplorePage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Explore Colors
        </h1>
        <p className="text-muted text-sm">
          Browse standard color libraries and click any swatch to inspect or
          convert it in the picker.
        </p>
      </div>
      <ExploreClient />
    </main>
  );
}

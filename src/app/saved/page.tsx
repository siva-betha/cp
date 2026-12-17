import type { Metadata } from "next";
import { SavedClient } from "@/components/saved/saved-client";

export const metadata: Metadata = {
  title: "Saved Colors & Projects",
  description: "Your favorite colors, saved palettes, and local projects.",
};

export default function SavedPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Saved</h1>
        <p className="text-muted text-sm">
          Favorites and projects are stored locally in this browser.
        </p>
      </div>
      <SavedClient />
    </main>
  );
}

import type { Metadata } from "next";
import { SystemBuilder } from "@/components/tools/system-builder";

export const metadata: Metadata = {
  title: "Design System Builder",
  description: "Generate 50 to 950 OKLCH color scales and export CSS or Tailwind tokens.",
};

export default function SystemPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Design System Builder
        </h1>
        <p className="text-muted text-sm">
          Generate a perceptually balanced 50–950 OKLCH scale from any seed
          color.
        </p>
      </div>
      <SystemBuilder />
    </main>
  );
}

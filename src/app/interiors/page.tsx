import type { Metadata } from "next";
import { InteriorsPreview } from "@/components/tools/interiors-preview";

export const metadata: Metadata = {
  title: "Interiors & LRV",
  description:
    "Preview 60-30-10 room palettes and estimate Light Reflectance Value (LRV).",
};

export default function InteriorsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Interiors & LRV
        </h1>
        <p className="text-muted text-sm">
          Test the 60-30-10 rule in a room preview with estimated Light
          Reflectance Values.
        </p>
      </div>
      <InteriorsPreview />
    </main>
  );
}

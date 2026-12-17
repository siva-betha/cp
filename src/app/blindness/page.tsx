import type { Metadata } from "next";
import { BlindnessSimulator } from "@/components/tools/blindness-simulator";

export const metadata: Metadata = {
  title: "Color Blindness Simulator",
  description:
    "Simulate Protanopia, Deuteranopia, Tritanopia, and Achromatopsia on any palette.",
};

export default function BlindnessPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Color Blindness Simulator
        </h1>
        <p className="text-muted text-sm">
          Check how your palette reads under Protanopia, Deuteranopia,
          Tritanopia, and Achromatopsia.
        </p>
      </div>
      <BlindnessSimulator />
    </main>
  );
}

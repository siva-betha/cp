import type { Metadata } from "next";
import { GradientMaker } from "@/components/tools/gradient-maker";

export const metadata: Metadata = {
  title: "Gradient Maker",
  description: "Create linear, radial, conic, and layered mesh gradients with CSS and PNG export.",
};

export default function GradientPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Gradient Maker
        </h1>
        <p className="text-muted text-sm">
          Build linear, radial, conic, and CSS mesh gradients and export CSS or
          PNG.
        </p>
      </div>
      <GradientMaker />
    </main>
  );
}

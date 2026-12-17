import type { Metadata } from "next";
import { ContrastChecker } from "@/components/tools/contrast-checker";

export const metadata: Metadata = {
  title: "Contrast Checker",
  description:
    "Check WCAG 2.2 AA/AAA contrast ratios and APCA Lc with nearest passing lightness suggestions.",
};

export default function ContrastPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Contrast Checker
        </h1>
        <p className="text-muted text-sm">
          Test foreground and background pairs against WCAG 2.2 and APCA Lc.
        </p>
      </div>
      <ContrastChecker />
    </main>
  );
}

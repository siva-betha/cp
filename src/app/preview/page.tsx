import type { Metadata } from "next";
import { UiPreview } from "@/components/tools/ui-preview";

export const metadata: Metadata = {
  title: "UI Preview",
  description:
    "Preview your color palette across dashboard, landing page, and mobile layouts.",
};

export default function PreviewPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">UI Preview</h1>
        <p className="text-muted text-sm">
          Test background, surface, text, primary, and accent tokens in real UI
          layouts.
        </p>
      </div>
      <UiPreview />
    </main>
  );
}

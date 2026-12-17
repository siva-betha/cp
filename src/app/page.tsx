import { Suspense } from "react";
import { PickerWorkspace } from "@/components/picker/picker-workspace";

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Color Picker</h1>
        <p className="text-muted text-sm">
          Pick, convert, inspect harmonies, and copy any CSS color. Paste a
          color anywhere to load it.
        </p>
      </div>
      <Suspense fallback={null}>
        <PickerWorkspace />
      </Suspense>
    </main>
  );
}

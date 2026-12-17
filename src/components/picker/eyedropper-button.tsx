"use client";

import { useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import { Pipette, Upload, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { useHydrated } from "@/hooks/use-hydrated";
import { fromRgb8, parseColor } from "@/lib/color";
import { pickColor } from "@/stores/picker-store";

interface EyeDropperConstructor {
  new (): { open: () => Promise<{ sRGBHex: string }> };
}

function getEyeDropper(): EyeDropperConstructor | null {
  if (typeof window === "undefined") return null;
  const candidate = (window as unknown as { EyeDropper?: EyeDropperConstructor })
    .EyeDropper;
  return typeof candidate === "function" ? candidate : null;
}

/**
 * Picks a color from the screen via the EyeDropper API when supported, or
 * opens an image-based pixel sampler dialog as a fallback.
 */
export function EyeDropperButton() {
  const hydrated = useHydrated();
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [sampling, setSampling] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasNativeEyeDropper = hydrated && getEyeDropper() !== null;

  async function handleClick() {
    const EyeDropperApi = getEyeDropper();
    if (!EyeDropperApi) {
      setError(null);
      setFallbackOpen(true);
      return;
    }

    setSampling(true);
    try {
      const dropper = new EyeDropperApi();
      const result = await dropper.open();
      const parsed = parseColor(result.sRGBHex);
      if (parsed) pickColor(parsed);
    } catch {
      // User cancelled with Esc or browser aborted.
    } finally {
      setSampling(false);
    }
  }

  function loadImageFile(file: File) {
    setError(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        URL.revokeObjectURL(url);
        return;
      }
      const maxDim = 640;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setImageLoaded(true);
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError("Could not read that image file.");
    };
    img.src = url;
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) loadImageFile(file);
  }

  function handleCanvasClick(event: MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas || !imageLoaded) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * canvas.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const data = ctx.getImageData(
      Math.max(0, Math.min(canvas.width - 1, x)),
      Math.max(0, Math.min(canvas.height - 1, y)),
      1,
      1,
    ).data;
    const r = data[0] ?? 0;
    const g = data[1] ?? 0;
    const b = data[2] ?? 0;
    const a = (data[3] ?? 255) / 255;
    pickColor(fromRgb8({ r, g, b }, a));
    setFallbackOpen(false);
  }

  return (
    <>
      <Button
        variant="secondary"
        onClick={handleClick}
        loading={sampling}
        title={
          hasNativeEyeDropper
            ? "Pick color from screen"
            : "Sample color from an image"
        }
      >
        <Pipette aria-hidden="true" className="size-4" />
        <span>Eyedropper</span>
      </Button>

      <Dialog.Root open={fallbackOpen} onOpenChange={setFallbackOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="bg-overlay fixed inset-0 z-50" />
          <Dialog.Content
            aria-describedby={undefined}
            className="bg-surface border-line-strong fixed top-1/2 left-1/2 z-50 flex max-h-[85vh] w-[min(92vw,36rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-hidden rounded-xl border p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <Dialog.Title className="text-base font-semibold">
                Sample color from image
              </Dialog.Title>
              <Dialog.Close asChild>
                <IconButton label="Close image sampler" size="sm">
                  <X aria-hidden="true" className="size-4" />
                </IconButton>
              </Dialog.Close>
            </div>

            <p className="text-muted text-sm">
              Your browser does not support the screen EyeDropper API. Upload an
              image and click any pixel to sample its color.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload aria-hidden="true" className="size-4" />
                <span>{imageLoaded ? "Choose another image" : "Choose image"}</span>
              </Button>
            </div>

            {error ? <p className="text-error text-sm">{error}</p> : null}

            <div className="border-line bg-canvas flex min-h-48 items-center justify-center overflow-auto rounded-lg border p-2">
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                className={
                  imageLoaded
                    ? "max-h-[50vh] max-w-full cursor-crosshair rounded-sm"
                    : "hidden"
                }
              />
              {!imageLoaded ? (
                <span className="text-muted text-sm">
                  No image loaded yet.
                </span>
              ) : null}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

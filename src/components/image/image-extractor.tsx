"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type MouseEvent,
} from "react";
import Link from "next/link";
import { Bookmark, Check, ImagePlus, Palette, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  fromHex,
  fromRgb8,
  readableTextOn,
  toCss,
  toHex,
  type Hex,
} from "@/lib/color";
import {
  extractPaletteKmeans,
  sampleRgbaPixels,
  type ExtractedColor,
} from "@/lib/extract";
import { encodePaletteSlug } from "@/lib/palette";
import { useSavedStore } from "@/stores/saved-store";

export function ImageExtractor() {
  const [count, setCount] = useState(5);
  const [colors, setColors] = useState<ExtractedColor[]>([]);
  const [sampledHex, setSampledHex] = useState<Hex | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pixelDataRef = useRef<Uint8ClampedArray | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);

  const savePalette = useSavedStore((s) => s.savePalette);

  function runExtraction(pixels: Uint8ClampedArray, targetCount: number) {
    setExtracting(true);
    const id = ++requestIdRef.current;

    if (typeof Worker !== "undefined") {
      try {
        workerRef.current ??= new Worker(
          new URL("../../workers/image.worker.ts", import.meta.url),
        );
        const worker = workerRef.current;
        worker.onmessage = (
          event: MessageEvent<{ id: number; colors: ExtractedColor[] }>,
        ) => {
          if (event.data.id !== requestIdRef.current) return;
          setColors(event.data.colors);
          setExtracting(false);
        };
        worker.onerror = () => {
          const samples = sampleRgbaPixels(pixels);
          setColors(extractPaletteKmeans(samples, targetCount));
          setExtracting(false);
        };
        worker.postMessage({ id, pixels, count: targetCount });
        return;
      } catch {
        // Fall through to synchronous extraction.
      }
    }

    const samples = sampleRgbaPixels(pixels);
    setColors(extractPaletteKmeans(samples, targetCount));
    setExtracting(false);
  }

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  function loadImageFile(file: File) {
    setError(null);
    setSampledHex(null);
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
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        pixelDataRef.current = data;
        setImageLoaded(true);
        runExtraction(data, count);
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError("Could not decode that image file.");
    };
    img.src = url;
  }

  useEffect(() => {
    function handlePaste(event: ClipboardEvent) {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            loadImageFile(file);
            return;
          }
        }
      }
    }
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  });

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) loadImageFile(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      loadImageFile(file);
    }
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
    const hex = toHex(
      fromRgb8({ r: data[0] ?? 0, g: data[1] ?? 0, b: data[2] ?? 0 }, 1),
    );
    setSampledHex(hex);
  }

  function handleCountChange(nextCount: number) {
    setCount(nextCount);
    if (pixelDataRef.current) {
      runExtraction(pixelDataRef.current, nextCount);
    }
  }

  const paletteSlug =
    colors.length >= 2
      ? encodePaletteSlug(colors.map((c) => c.hex))
      : null;

  return (
    <div className="flex flex-col gap-6">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="border-line-strong bg-surface flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed p-6 text-center"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {!imageLoaded ? (
          <>
            <ImagePlus aria-hidden="true" className="text-muted size-10" />
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium">
                Drop an image here, paste from clipboard, or choose a file
              </p>
              <p className="text-muted text-xs">
                Processed locally in a Web Worker. Nothing is uploaded.
              </p>
            </div>
            <Button
              variant="primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload aria-hidden="true" className="size-4" />
              <span>Choose image</span>
            </Button>
          </>
        ) : (
          <div className="flex w-full flex-col items-center gap-4">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className="border-line max-h-[55vh] max-w-full cursor-crosshair rounded-lg border"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 self-stretch">
              <p className="text-muted text-xs">
                Click any pixel on the image to sample its exact color.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload aria-hidden="true" className="size-4" />
                <span>Choose another image</span>
              </Button>
            </div>
          </div>
        )}

        {!imageLoaded ? (
          <canvas ref={canvasRef} className="hidden" />
        ) : null}

        {error ? <p className="text-error text-sm">{error}</p> : null}
      </div>

      {sampledHex ? (
        <div className="border-line bg-surface flex items-center justify-between gap-3 rounded-xl border p-3">
          <div className="flex items-center gap-3">
            <span
              className="border-line size-10 rounded-md border"
              style={{ backgroundColor: sampledHex }}
            />
            <div>
              <p className="text-xs font-medium">Sampled pixel</p>
              <p className="font-mono tabular text-sm font-semibold">
                {sampledHex}
              </p>
            </div>
          </div>
          <Link
            href={`/?c=${sampledHex.slice(1)}`}
            className="border-line bg-raised hover:bg-hover inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium"
          >
            Open in Picker
          </Link>
        </div>
      ) : null}

      {imageLoaded ? (
        <section aria-labelledby="extracted-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 id="extracted-heading" className="text-lg font-semibold">
                Extracted Palette
              </h2>
              {extracting ? (
                <span className="text-muted text-xs">Extracting...</span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted text-xs font-medium">
                  Colors: {count}
                </span>
                <input
                  type="range"
                  min={3}
                  max={12}
                  value={count}
                  onChange={(e) => handleCountChange(Number(e.target.value))}
                  aria-label="Number of extracted colors"
                />
              </label>

              {colors.length >= 2 ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    savePalette(
                      "Image palette",
                      colors.map((c) => c.hex),
                    );
                    setSavedNotice(true);
                    window.setTimeout(() => setSavedNotice(false), 1500);
                  }}
                >
                  {savedNotice ? (
                    <Check aria-hidden="true" className="text-success size-4" />
                  ) : (
                    <Bookmark aria-hidden="true" className="size-4" />
                  )}
                  <span>{savedNotice ? "Saved" : "Save"}</span>
                </Button>
              ) : null}

              {paletteSlug ? (
                <Link
                  href={`/palette?colors=${paletteSlug}`}
                  className="bg-accent text-on-accent hover:bg-accent/85 inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium"
                >
                  <Palette aria-hidden="true" className="size-4" />
                  <span>Open in Generator</span>
                </Link>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {colors.map((item) => {
              const color = fromHex(item.hex);
              return (
                <Link
                  key={item.hex}
                  href={`/?c=${item.hex.slice(1)}`}
                  className="border-line flex min-h-28 flex-col justify-between rounded-xl border p-3 transition-transform hover:-translate-y-0.5"
                  style={{
                    backgroundColor: toCss(color),
                    color: readableTextOn(color),
                  }}
                >
                  <span className="font-mono tabular text-xs">
                    {Math.round(item.share * 100)}%
                  </span>
                  <span className="font-mono tabular text-sm font-semibold uppercase">
                    {item.hex}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}

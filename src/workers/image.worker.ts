import { extractPaletteKmeans, sampleRgbaPixels } from "@/lib/extract";

interface ExtractRequest {
  id: number;
  pixels: Uint8ClampedArray;
  count: number;
}

self.onmessage = (event: MessageEvent<ExtractRequest>) => {
  const { id, pixels, count } = event.data;
  const samples = sampleRgbaPixels(pixels);
  const colors = extractPaletteKmeans(samples, count);
  self.postMessage({ id, colors });
};

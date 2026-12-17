import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { fromHex, toRgb8 } from "@/lib/color";
import type { ExportColor } from "./formats";

/** Generates a printable PDF swatch sheet using pdf-lib. */
export async function exportPdf(
  colors: readonly ExportColor[],
  title = "Color Toolkit Palette",
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  page.drawText(title, { x: 48, y: 780, size: 18, font: bold });

  let y = 730;
  for (const entry of colors) {
    if (y < 72) break;
    const { r, g, b } = toRgb8(fromHex(entry.hex));
    page.drawRectangle({
      x: 48,
      y: y - 28,
      width: 64,
      height: 32,
      color: rgb(r / 255, g / 255, b / 255),
      borderColor: rgb(0.85, 0.85, 0.85),
      borderWidth: 1,
    });
    page.drawText(entry.name, { x: 126, y: y - 10, size: 11, font: bold });
    page.drawText(entry.hex.toUpperCase(), {
      x: 126,
      y: y - 24,
      size: 10,
      font,
    });
    y -= 48;
  }

  return doc.save();
}

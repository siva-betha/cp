import { describe, expect, it } from "vitest";
import {
  exportAse,
  exportCss,
  exportGpl,
  exportPdf,
  exportScss,
  exportSvg,
  exportTailwind,
  exportTokensJson,
  type ExportColor,
} from "./index";

const SAMPLE: readonly ExportColor[] = [
  { name: "primary", hex: "#3b82f6" },
  { name: "accent", hex: "#f97316" },
];

describe("export formats", () => {
  it("formats CSS, SCSS, Tailwind, JSON, SVG, and GPL", () => {
    expect(exportCss(SAMPLE)).toContain("--color-primary: #3b82f6;");
    expect(exportScss(SAMPLE)).toContain("$color-primary: #3b82f6;");
    expect(exportTailwind(SAMPLE)).toContain("--color-brand-primary: #3b82f6;");
    expect(exportTokensJson(SAMPLE)).toContain('"$type": "color"');
    expect(exportSvg(SAMPLE)).toContain("<svg");
    expect(exportGpl(SAMPLE)).toContain("GIMP Palette");
  });

  it("writes a valid ASE header", () => {
    const bytes = exportAse(SAMPLE);
    expect(String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!)).toBe(
      "ASEF",
    );
  });

  it("generates a PDF document", async () => {
    const pdf = await exportPdf(SAMPLE);
    expect(pdf.length).toBeGreaterThan(200);
    expect(String.fromCharCode(pdf[0]!, pdf[1]!, pdf[2]!, pdf[3]!)).toBe("%PDF");
  });
});

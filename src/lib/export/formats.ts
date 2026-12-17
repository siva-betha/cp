import { fromHex, toRgb8, type Hex } from "@/lib/color";

export interface ExportColor {
  readonly name: string;
  readonly hex: Hex;
}

export function exportCss(colors: readonly ExportColor[], prefix = "color"): string {
  const lines = colors.map((c) => `  --${prefix}-${c.name}: ${c.hex};`);
  return `:root {\n${lines.join("\n")}\n}\n`;
}

export function exportScss(colors: readonly ExportColor[], prefix = "color"): string {
  return (
    colors.map((c) => `$${prefix}-${c.name}: ${c.hex};`).join("\n") + "\n"
  );
}

export function exportTailwind(
  colors: readonly ExportColor[],
  prefix = "brand",
): string {
  const lines = colors.map((c) => `  --color-${prefix}-${c.name}: ${c.hex};`);
  return `@theme {\n${lines.join("\n")}\n}\n`;
}

export function exportTokensJson(
  colors: readonly ExportColor[],
  group = "palette",
): string {
  const entries: Record<string, { $value: string; $type: "color" }> = {};
  for (const c of colors) {
    entries[c.name] = { $value: c.hex, $type: "color" };
  }
  return JSON.stringify({ [group]: entries }, null, 2) + "\n";
}

export function exportSvg(colors: readonly ExportColor[]): string {
  const width = 120;
  const height = 160;
  const totalWidth = Math.max(width, colors.length * width);
  const rects = colors
    .map(
      (c, i) =>
        `  <rect x="${i * width}" y="0" width="${width}" height="${height}" fill="${c.hex}" />`,
    )
    .join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${height}" width="${totalWidth}" height="${height}">\n${rects}\n</svg>\n`;
}

export function exportGpl(
  colors: readonly ExportColor[],
  paletteName = "Color Toolkit",
): string {
  const header = `GIMP Palette\nName: ${paletteName}\nColumns: 0\n#\n`;
  const rows = colors.map((c) => {
    const { r, g, b } = toRgb8(fromHex(c.hex));
    return `${String(r).padStart(3)} ${String(g).padStart(3)} ${String(b).padStart(3)}\t${c.name}`;
  });
  return header + rows.join("\n") + "\n";
}

/**
 * Generates an Adobe Swatch Exchange (.ase) binary buffer.
 */
export function exportAse(colors: readonly ExportColor[]): Uint8Array {
  const blocks: Uint8Array[] = [];

  for (const c of colors) {
    const { r, g, b } = toRgb8(fromHex(c.hex));
    const nameChars = Array.from(c.name);
    const nameLen = nameChars.length + 1; // null-terminated UTF-16BE
    const dataLen = 2 + nameLen * 2 + 4 + 12 + 2;

    const block = new Uint8Array(6 + dataLen);
    const view = new DataView(block.buffer);
    let offset = 0;

    view.setUint16(offset, 0x0001, false); // Color entry
    offset += 2;
    view.setUint32(offset, dataLen, false);
    offset += 4;
    view.setUint16(offset, nameLen, false);
    offset += 2;
    for (const ch of nameChars) {
      view.setUint16(offset, ch.charCodeAt(0), false);
      offset += 2;
    }
    view.setUint16(offset, 0, false); // null terminator
    offset += 2;

    // "RGB "
    block[offset++] = 0x52;
    block[offset++] = 0x47;
    block[offset++] = 0x42;
    block[offset++] = 0x20;

    view.setFloat32(offset, r / 255, false);
    offset += 4;
    view.setFloat32(offset, g / 255, false);
    offset += 4;
    view.setFloat32(offset, b / 255, false);
    offset += 4;
    view.setUint16(offset, 2, false); // Normal color type

    blocks.push(block);
  }

  const totalSize = 12 + blocks.reduce((sum, b) => sum + b.length, 0);
  const out = new Uint8Array(totalSize);
  const header = new DataView(out.buffer);
  out[0] = 0x41; // A
  out[1] = 0x53; // S
  out[2] = 0x45; // E
  out[3] = 0x46; // F
  header.setUint16(4, 1, false); // major
  header.setUint16(6, 0, false); // minor
  header.setUint32(8, colors.length, false);

  let pos = 12;
  for (const b of blocks) {
    out.set(b, pos);
    pos += b.length;
  }
  return out;
}

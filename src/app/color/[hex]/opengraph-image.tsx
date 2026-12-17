import { ImageResponse } from "next/og";
import {
  cssColorName,
  fromHex,
  parseHex,
  readableTextOn,
} from "@/lib/color";
import { SITE_NAME } from "@/lib/site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ColorOgImage({
  params,
}: {
  params: Promise<{ hex: string }>;
}) {
  const { hex: raw } = await params;
  const hex = parseHex(raw.trim().replace(/^#/, "")) ?? "#3b82f6";
  const color = fromHex(hex);
  const fg = readableTextOn(color);
  const name = cssColorName(color);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          backgroundColor: hex,
          color: fg,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, opacity: 0.85 }}>{SITE_NAME}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style={{ fontSize: 96, fontWeight: 700 }}>{hex.toUpperCase()}</div>
          {name ? <div style={{ fontSize: 36, opacity: 0.9 }}>{name}</div> : null}
        </div>
      </div>
    ),
    size,
  );
}

import { ImageResponse } from "next/og";
import { fromHex, readableTextOn } from "@/lib/color";
import { decodePaletteSlug } from "@/lib/palette";
import { SITE_NAME } from "@/lib/site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function PaletteOgImage({
  params,
}: {
  params: Promise<{ colors: string }>;
}) {
  const { colors: slug } = await params;
  const colors = decodePaletteSlug(slug) ?? [
    "#264653",
    "#2a9d8f",
    "#e9c46a",
    "#f4a261",
    "#e76f51",
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {colors.map((hex) => (
          <div
            key={hex}
            style={{
              flex: 1,
              height: "100%",
              backgroundColor: hex,
              color: readableTextOn(fromHex(hex)),
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              paddingBottom: "48px",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            {hex.toUpperCase()}
          </div>
        ))}
        <div
          style={{
            position: "absolute",
            top: 32,
            left: 32,
            backgroundColor: "rgba(0,0,0,0.65)",
            color: "#ffffff",
            padding: "10px 18px",
            borderRadius: "8px",
            fontSize: 22,
            fontWeight: 600,
          }}
        >
          {SITE_NAME}
        </div>
      </div>
    ),
    size,
  );
}

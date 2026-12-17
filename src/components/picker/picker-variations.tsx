"use client";

import { SwatchButton } from "@/components/color/swatch-button";
import { formatHex, shades, tints, tones, type Color } from "@/lib/color";
import { pickColor, useCurrentColor } from "@/stores/picker-store";

function VariationRow({
  title,
  colors,
}: {
  title: string;
  colors: readonly Color[];
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-muted text-xs font-medium tracking-wide uppercase">
        {title}
      </h3>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {colors.map((swatch, index) => (
          <SwatchButton
            key={`${title}-${index}-${formatHex(swatch)}`}
            color={swatch}
            label={`${title} ${index + 1}`}
            onPick={pickColor}
            showValue
          />
        ))}
      </div>
    </div>
  );
}

export function PickerVariations() {
  const color = useCurrentColor();
  const tintList = tints(color, 8);
  const shadeList = shades(color, 8);
  const toneList = tones(color, 8);

  return (
    <section aria-labelledby="variations-heading" className="flex flex-col gap-4">
      <h2 id="variations-heading" className="text-sm font-medium">
        Variations
      </h2>
      <VariationRow title="Tints" colors={tintList} />
      <VariationRow title="Shades" colors={shadeList} />
      <VariationRow title="Tones" colors={toneList} />
    </section>
  );
}

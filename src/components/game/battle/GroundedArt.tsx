import type { ReactNode } from "react";
import { spriteFootprint } from "./spriteFootprint";
/** Original pixels remain intact; transparent padding is excluded from visual sizing and foot placement. */
export function GroundedArt({
  asset,
  children,
  aura,
}: {
  asset: string;
  children: ReactNode;
  aura?: ReactNode;
}) {
  const m = spriteFootprint(asset),
    height = Math.max(0.2, m.foot[1]! - m.bounds[1]!),
    rawWidth = (100 * (m.width / m.height)) / height;
  const hover = m.flying ? 0.11 : 0;
  return (
    <span
      data-grounded-sprite
      data-sprite-asset={asset}
      data-flying={m.flying}
      style={{ position: "absolute", inset: 0, display: "block" }}
    >
      {aura}
      <span
        data-sprite-raw
        style={{
          position: "absolute",
          left: "50%",
          bottom: 0,
          width: `${rawWidth}%`,
          aspectRatio: `${m.width}/${m.height}`,
          transform: `translate(${-m.foot[0]! * 100}%,${(1 - m.foot[1]! - hover * height) * 100}%)`,
          clipPath: `inset(${m.bounds[1]! * 100}% ${(1 - m.bounds[2]!) * 100}% ${(1 - m.bounds[3]!) * 100}% ${m.bounds[0]! * 100}%)`,
        }}
      >
        {children}
      </span>
    </span>
  );
}

import type { Hotspot } from "./homeLayout";
/** Match the unchanged source art's object-fit:cover, keeping visible touch targets inside the stage. */
export function homeProjection(spot: Hotspot, width: number, height: number) {
  if (!width || !height || spot.y >= 85)
    return { left: spot.x, top: spot.y, width: spot.w, height: spot.h };
  const scale = Math.max(width / 955, height / 1647),
    drawW = 955 * scale,
    drawH = 1647 * scale;
  const x = (((spot.x / 100) * drawW + (width - drawW) / 2) / width) * 100,
    y = (((spot.y / 100) * drawH + (height - drawH) / 2) / height) * 100;
  const right = Math.max(0, Math.min(100, x + (spot.w * drawW) / width)),
    bottom = Math.max(0, Math.min(100, y + (spot.h * drawH) / height));
  return {
    left: Math.max(0, x),
    top: Math.max(0, y),
    width: Math.max(0, right - Math.max(0, x)),
    height: Math.max(0, bottom - Math.max(0, y)),
  };
}

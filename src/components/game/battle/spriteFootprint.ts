import footprints from "@/game/heroes/spriteGrounding.json";
export type SpriteFootprint = {
  width: number;
  height: number;
  bounds: number[];
  foot: number[];
  flying: boolean;
};
export function spriteFootprint(asset: string | null | undefined): SpriteFootprint {
  const name = asset?.split("/").at(-1) ?? "";
  return (
    (footprints as Record<string, SpriteFootprint>)[name] ?? {
      width: 1,
      height: 1,
      bounds: [0, 0, 1, 1],
      foot: [0.5, 1],
      flying: false,
    }
  );
}

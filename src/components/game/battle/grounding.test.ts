import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import metrics from "@/game/heroes/spriteGrounding.json";
import { ALL_HEROES } from "@/game/heroes";
import { MONSTERS } from "@/game/core/monsters";
import { slotPos, depthScale } from "./arenaLayout";
import { spriteFootprint } from "./spriteFootprint";
describe("visual foot layout", () => {
  it("shares identical visual geometry between DOM, Phaser and native sources", () => {
    expect(
      JSON.parse(readFileSync("public/combat/assets/rigs/sprite-grounding.json", "utf8")),
    ).toEqual(metrics);
  });
  it("keeps the portrait formation as two front and three rear mirrored slots", () => {
    const a = Array.from({ length: 5 }, (_, i) => slotPos("ally", i, "portrait")),
      b = Array.from({ length: 5 }, (_, i) => slotPos("enemy", i, "portrait"));
    expect(a[0]!.x).toBe(a[1]!.x);
    expect(new Set(a.slice(2).map((p) => p.x)).size).toBe(1);
    expect(a[0]!.x).toBeGreaterThan(a[2]!.x);
    for (let i = 0; i < 5; i++) {
      expect(a[i]!.x + b[i]!.x).toBe(100);
      expect(a[i]!.y).toBe(b[i]!.y);
      expect(a[i]!.x).toBeLessThan(50);
    }
  });
  it("mirrors two front and three rear ground positions inside the arena", () => {
    const a = Array.from({ length: 5 }, (_, i) => slotPos("ally", i)),
      b = Array.from({ length: 5 }, (_, i) => slotPos("enemy", i));
    expect(a[0]!.x).toBe(a[1]!.x);
    expect(new Set(a.slice(2).map((p) => p.x)).size).toBe(1);
    expect(a[0]!.x).toBeGreaterThan(a[2]!.x);
    for (let i = 0; i < 5; i++) {
      expect(a[i]!.x + b[i]!.x).toBe(100);
      expect(a[i]!.y).toBe(b[i]!.y);
      expect(a[i]!.y).toBeGreaterThanOrEqual(55);
      expect(a[i]!.y).toBeLessThanOrEqual(91);
    }
    expect(b[0]!.x - a[0]!.x).toBeGreaterThanOrEqual(20);
    expect(depthScale(55)).toBeLessThan(depthScale(91));
    expect(depthScale(-50)).toBe(depthScale(55));
    expect(depthScale(500)).toBe(depthScale(91));
  });
  it("provides measured soles and visual bounds for all 256 units without replacing artwork", () => {
    for (const h of [...ALL_HEROES, ...MONSTERS]) {
      const m = spriteFootprint(h.battleAsset);
      expect(m.width).toBeGreaterThan(1);
      expect(m.height).toBeGreaterThan(1);
      expect(m.foot[1]! - m.bounds[1]!).toBeGreaterThan(0.2);
      expect(m.foot.every((v) => v >= 0 && v <= 1)).toBe(true);
    }
    expect(spriteFootprint("/combat/units/clover-enemy-60.png").flying).toBe(false);
    expect(spriteFootprint("/combat/units/clover-enemy-62.png").flying).toBe(true);
  });
});

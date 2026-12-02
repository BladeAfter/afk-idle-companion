import { describe, expect, it } from "vitest";
import { ALL_HEROES } from "@/game/heroes";
import { REGULARS, BOSS_LIST } from "@/game/core/monsters";
import { depthScale, slotPos } from "./arenaLayout";
import { effectSize, meleeApproach, palm, percent, torso } from "./combatGeometry";

describe("shared combat projection", () => {
  for (const [width, height] of [
    [360, 640],
    [390, 844],
    [412, 915],
    [540, 960],
    [1280, 720],
  ]) {
    it(`anchors every registered hero/enemy/boss at ${width}x${height}`, () => {
      const field = { width: width!, height: height! };
      for (const hero of [...ALL_HEROES, ...REGULARS, ...BOSS_LIST]) {
        for (const side of ["ally", "enemy"] as const)
          for (let slot = 0; slot < 5; slot++) {
            const layout = width! < height! ? "portrait" : "landscape";
            const p = slotPos(side, slot, layout),
              q = slotPos(side === "ally" ? "enemy" : "ally", 4 - slot, layout);
            const a = {
              feet: { x: (p.x / 100) * width!, y: (p.y / 100) * height! },
              height: height! * 0.145 * depthScale(p.y) * (layout === "portrait" ? 0.52 : 1),
            };
            const b = {
              feet: { x: (q.x / 100) * width!, y: (q.y / 100) * height! },
              height: a.height,
            };
            const origin = palm(a, side === "ally" ? 1 : -1),
              hit = torso(b),
              approach = meleeApproach(a, b, field);
            for (const point of [origin, hit, approach]) {
              expect(point.x, hero.id).toBeGreaterThan(0);
              expect(point.x, hero.id).toBeLessThan(width!);
              expect(point.y, hero.id).toBeGreaterThan(0);
              expect(point.y, hero.id).toBeLessThan(height!);
            }
            expect(approach.y).toBe(b.feet.y);
            expect(Math.abs(approach.x - b.feet.x)).toBeCloseTo((a.height + b.height) * 0.42);
            expect(percent(hit, field).y).toBeCloseTo(q.y - ((a.height * 0.55) / height!) * 100);
            expect(effectSize(a.height, field, true)).toBeLessThanOrEqual(
              Math.min(width!, height!) * 0.48,
            );
          }
      }
    });
  }
  it("preserves the same proportions when the entire arena scales", () => {
    const a = { feet: { x: 100, y: 400 }, height: 60 },
      b = { feet: { x: 300, y: 500 }, height: 70 };
    const first = meleeApproach(a, b, { width: 400, height: 800 });
    const second = meleeApproach(
      { feet: { x: 200, y: 800 }, height: 120 },
      { feet: { x: 600, y: 1000 }, height: 140 },
      { width: 800, height: 1600 },
    );
    expect(second.x).toBeCloseTo(first.x * 2);
    expect(second.y).toBeCloseTo(first.y * 2);
    expect(torso({ ...a, flying: true }).y).toBeCloseTo(torso(a).y - a.height * 0.11);
  });
});

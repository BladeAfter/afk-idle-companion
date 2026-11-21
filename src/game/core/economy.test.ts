import { describe, expect, it } from "vitest";
import { ENERGY_MAX, idleLoot, regenEnergy, IDLE_CAP_MS, stageLabel } from "./economy";
import { makeUnit, simulate } from "./battle";
import { ALL_HEROES } from "@/game/heroes";

describe("economy", () => {
  it("energy regenerates 1 per minute and caps at 240", () => {
    expect(regenEnergy(10, 0, 5 * 60_000).energy).toBe(15);
    expect(regenEnergy(239, 0, 60 * 60_000).energy).toBe(ENERGY_MAX);
  });
  it("idle loot stops growing after 12 hours", () => {
    expect(idleLoot(1, IDLE_CAP_MS * 3)).toEqual(idleLoot(1, IDLE_CAP_MS));
  });
  it("labels stages as chapter-stage", () => {
    expect(stageLabel(1)).toBe("1-1");
    expect(stageLabel(11)).toBe("2-1");
  });
  it("a much stronger team wins", () => {
    const team = ALL_HEROES.slice(0, 5);
    const r = simulate(team.map((h, i) => makeUnit(h, "ally", i, 3)), team.map((h, i) => makeUnit(h, "enemy", i, 0.5)));
    expect(r.win).toBe(true);
  });
});

import { applyProgress, emptyEquip } from "./progression";
import { starMultiplier, starSpeedMultiplier } from "./stars";
describe("progression", () => {
  const asta = ALL_HEROES[0]!;
  it("weapon level 10 gives +50% attack", () => {
    const h = applyProgress(asta, 1, { ...emptyEquip(), weapon: 10 });
    expect(h.attack).toBe(Math.round(asta.attack * 1.5 * starMultiplier(asta.stars)));
  });
  it("boots add 2 speed per level", () => {
    expect(applyProgress(asta, 1, { ...emptyEquip(), boots: 5 }).speed).toBe(Math.round(asta.speed * starSpeedMultiplier(asta.stars)) + 10);
  });
  it("upgraded skills deal more damage in battle", () => {
    const team = ALL_HEROES.slice(0, 5);
    const foes = () => team.map((h, i) => makeUnit(h, "enemy", i, 1));
    const dmg = (lvl: number) => simulate(team.map((h, i) => makeUnit({ ...h, skillLevels: { skill: lvl, ultimate: lvl } }, "ally", i, 1)), foes(), 7)
      .events.filter((e) => e.attacker.startsWith("ally")).slice(0, 10).reduce((s, e) => s + e.damage, 0);
    expect(dmg(10)).toBeGreaterThan(dmg(1));
  });
});

import { describe, it, expect } from "vitest";
import { MISSIONS, addMissionProgress, missionProgress } from "./missions";
import { gearById } from "@/game/equipment/catalog";
describe("missões da guilda", () => {
  it("dão diamantes, ouro e itens reais do Arsenal", () => {
    const g = MISSIONS.filter((m) => m.guild);
    expect(g.length).toBe(6);
    for (const m of g) { expect(m.rewards.diamonds).toBeGreaterThan(0); expect(m.rewards.gold).toBeGreaterThan(0); if (m.rewards.gear) expect(gearById(m.rewards.gear)).toBeTruthy(); }
  });
  it("dano no chefe soma ao progresso", () => {
    const m = MISSIONS.find((x) => x.id === "guild-boss-dmg")!;
    expect(missionProgress(m, addMissionProgress({}, "guildBossDamage", 1_200_000))).toBe(1_200_000);
  });
});

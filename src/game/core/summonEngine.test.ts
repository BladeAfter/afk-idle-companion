import { describe, expect, it } from "vitest";
import { initialCloudSave } from "@/lib/economy-policy";
import { legacySummonConfig } from "./summonConfig";
import { prepareSummon } from "./summonEngine";
import { emptySummonPity } from "./summonSystem";

describe("summon state integration", () => {
  it("charges Heroic once, grants shards and never grants equipment", () => {
    const pity = emptySummonPity(); pity.heroic = { sr: 2, ssr: 3, ur: 5, lr: 7 };
    const current = { ...initialCloudSave(1000), diamonds: 10000, gearInv: { gear: 3 }, summonPity: pity } as Record<string, unknown>;
    const result = prepareSummon(current, "heroic", 1, legacySummonConfig(), () => 0);
    expect(result.next["diamonds"]).toBe(0); expect(result.next["gearInv"]).toEqual({ gear: 3 });
    expect(result.next["vipExp"]).toBe(10000); expect(result.results).toHaveLength(1);
    expect((result.next["summonPity"] as ReturnType<typeof import("./summonSystem").emptySummonPity>).heroic.ur).toBe(6);
  });
  it("charges Basic gold and preserves every other balance", () => {
    const current = { ...initialCloudSave(1000), gold: 100000, diamonds: 777 };
    const result = prepareSummon(current, "basic", 1, legacySummonConfig(), () => 0);
    expect(result.next["gold"]).toBe(0); expect(result.next["diamonds"]).toBe(777); expect(result.price.cost).toBe(100000);
  });
  it("refuses insufficient funds before changing the save", () => {
    expect(() => prepareSummon(initialCloudSave(), "heroic", 1, legacySummonConfig(), () => 0)).toThrow("balance");
  });
});

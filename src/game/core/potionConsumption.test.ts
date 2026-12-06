import { describe, expect, it } from "vitest";
import { potionConsumptionQuote } from "./potionConsumption";
import { applyEconomyOps, initialCloudSave } from "@/lib/economy-policy";

describe("explicit potion consumption", () => {
  for (const [selection, xp] of [[{ basic: 10 }, 1000], [{ medium: 5 }, 2500], [{ legendary: 3 }, 30000]] as const) {
    it(`credits exactly ${xp} XP`, () => {
      expect(potionConsumptionQuote(selection, selection, 77)).toMatchObject({ valid: true, xp });
    });
  }
  it("keeps excess XP in the shared balance when consuming all types", () => {
    const outcome = applyEconomyOps({ ...initialCloudSave(1000), exp: 77, potionInv: { basic: 20, medium: 5 } }, [
      { kind: "use_potions", potionId: "basic", count: 20 }, { kind: "use_potions", potionId: "medium", count: 5 },
    ], "consume-all", 2000);
    expect(outcome.result.balances.exp).toBe(4577);
    expect(outcome.data["potionInv"]).toEqual({ basic: 0, medium: 0 });
  });
  it("rejects invalid custom quantities", () => {
    for (const count of [0, -1, 1.5, NaN, 21]) expect(potionConsumptionQuote({ basic: 20 }, { basic: count }).valid).toBe(false);
  });
  it("does not consume the first potion when a later type has insufficient stock", () => {
    const start = { ...initialCloudSave(1000), exp: 77, potionInv: { basic: 20, medium: 0 } };
    const outcome = applyEconomyOps(start, [{ kind: "use_potions", potionId: "basic", count: 20 }, { kind: "use_potions", potionId: "medium", count: 1 }], "invalid-batch", 2000);
    expect(outcome.result.ok).toBe(false);
    expect(outcome.data["potionInv"]).toEqual({ basic: 20, medium: 0 });
    expect(outcome.result.balances.exp).toBe(77);
  });
  it("rejects an unsafe total instead of losing XP", () => {
    expect(potionConsumptionQuote({ divine: Number.MAX_SAFE_INTEGER }, { divine: Number.MAX_SAFE_INTEGER }).valid).toBe(false);
  });
});
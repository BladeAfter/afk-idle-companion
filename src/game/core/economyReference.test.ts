import { describe, expect, it } from "vitest";
import { GOLD_REFERENCE_RATE, GEM_REFERENCE_RATE, referenceValue } from "./economyReference";
import { journalCurrencySnapshot } from "./currencyLedger";
import { SUMMON_COST, idleLoot, stageRewards } from "./economy";
describe("virtual balance reference", () => {
  it("defines independent gold and gem reference rates without exchanging balances", () => {
    expect(GOLD_REFERENCE_RATE).toBe(10000);
    expect(GEM_REFERENCE_RATE).toBe(10000);
    expect(referenceValue(1, "gold")).toBe(0.0001);
    expect(referenceValue(1, "gems")).toBe(0.0001);
    expect(referenceValue(10000, "gold")).toBe(1);
    expect(SUMMON_COST).toBe(10_000);
    expect(stageRewards(1).diamonds).toBe(0);
    expect(stageRewards(5).diamonds).toBe(5);
    expect(stageRewards(10).diamonds).toBe(15);
    expect(stageRewards(50).diamonds).toBe(30);
    expect(idleLoot(1, 60000).gold).toBe(60);
  });
  it("rejects negative, non-finite, fractional and unsafe balances", () => {
    for (const amount of [-1, NaN, Infinity, 0.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => referenceValue(amount, "gold")).toThrow();
      expect(() => journalCurrencySnapshot({ gold: 10 }, { gold: amount }, "a", "now")).toThrow();
    }
  });
  it("records the independent deltas, rejects forged history and adds no duplicate entry for an unchanged snapshot", () => {
    const before = { gold: 100, diamonds: 500 };
    const after = journalCurrencySnapshot(
      before,
      { gold: 90, diamonds: 520, virtualCurrencyHistory: [{ fake: true }] },
      "a",
      "now",
    );
    expect(after["gold"]).toBe(90);
    expect(after["diamonds"]).toBe(520);
    expect(after["virtualCurrencyHistory"]).toMatchObject([
      { currency: "gold", delta: -10 },
      { currency: "gems", delta: 20 },
    ]);
    expect(journalCurrencySnapshot(after, after, "b", "later")["virtualCurrencyHistory"]).toEqual(
      after["virtualCurrencyHistory"],
    );
    expect(before).toEqual({ gold: 100, diamonds: 500 });
  });
});

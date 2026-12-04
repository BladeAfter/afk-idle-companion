import { describe, expect, it } from "vitest";
import { preserveServerAscension } from "./cloudsave-policy";

describe("cloud save authority", () => {
  it("keeps server gold, gems and hero levels when an edited save arrives", () => {
    const owned = { gold: 15_000, diamonds: 15_000, walletNet: -5_000, heroLevels: { "bc-noelle": 3 }, economyOwned: true };
    const r = preserveServerAscension({ gold: 999_999_999, diamonds: 999_999_999, walletNet: 0, heroLevels: { "bc-noelle": 999 } }, owned);
    expect(r["gold"]).toBe(15_000);
    expect(r["diamonds"]).toBe(15_000);
    expect(r["walletNet"]).toBe(-5_000);
    expect(r["heroLevels"]).toEqual({ "bc-noelle": 3 });
  });

  it("takes ownership of the device values on the first server write", () => {
    const r = preserveServerAscension({ gold: 500, diamonds: 200 }, {});
    expect(r["gold"]).toBe(500);
    expect(r["economyOwned"]).toBe(true);
  });

  it("discards injected stars, calculated stats and history from a general save", () => {
    const result = preserveServerAscension(
      { gold: 500, starAscend: { yuno: 9 }, calculatedStats: { yuno: { stars: 10 } }, ascensionHistory: [{ id: "fake" }] },
      { starAscend: { yuno: 1 }, calculatedStats: { yuno: { stars: 7 } }, ascensionHistory: [{ id: "real" }] },
    );
    expect(result["gold"]).toBe(500);
    expect(result["starAscend"]).toEqual({ yuno: 1 });
    expect(result["calculatedStats"]).toEqual({ yuno: { stars: 7 } });
    expect(result["ascensionHistory"]).toEqual([{ id: "real" }]);
  });
});

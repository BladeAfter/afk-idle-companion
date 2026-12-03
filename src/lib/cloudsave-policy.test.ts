import { describe, expect, it } from "vitest";
import { preserveServerAscension } from "./cloudsave-policy";

describe("cloud ascension protection", () => {
  it("keeps a server wallet withdrawal when a stale save arrives", () => {
    const r = preserveServerAscension({ diamonds: 20_000, walletNet: 0 }, { diamonds: 15_000, walletNet: -5_000 });
    expect(r["diamonds"]).toBe(15_000);
    expect(r["walletNet"]).toBe(-5_000);
  });
  it("keeps a server deposit credit when a stale save arrives", () => {
    const r = preserveServerAscension({ diamonds: 300, walletNet: 0 }, { diamonds: 10_000, walletNet: 10_000 });
    expect(r["diamonds"]).toBe(10_300);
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

  it("discards forged market receipts injected through a general save", () => {
    const result = preserveServerAscension(
      { marketHistory: [{ requestId: "fake", diamonds: -100 }] },
      { marketHistory: [{ requestId: "real", diamonds: 100 }] },
    );
    expect(result["marketHistory"]).toEqual([{ requestId: "real", diamonds: 100 }]);
  });

  it("discards resonance changes injected through a general save", () => {
    const result = preserveServerAscension(
      { resonance: { heroIds: ["fake"], teamIds: ["fake"] } },
      { resonance: { heroIds: ["asta"], teamIds: ["yuno"] } },
    );
    expect(result["resonance"]).toEqual({ heroIds: ["asta"], teamIds: ["yuno"] });
  });
});

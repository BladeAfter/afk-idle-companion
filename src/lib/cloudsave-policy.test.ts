import { describe, expect, it } from "vitest";
import { preserveServerAscension } from "./cloudsave-policy";

describe("cloud ascension protection", () => {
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

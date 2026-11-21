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
});
